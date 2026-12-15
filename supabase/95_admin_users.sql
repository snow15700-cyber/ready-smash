-- 준비하시고, 스매시! — 95: 🛠️ 관리자 2단계 서버 — 사람 관리 + 🚩 신고 (HANDOVER A-05·E-08·E-14, 사용자 결정 12/11 '추천대로')
-- ⚠️ 현행 아님(P-06): pingpong__session_player → 120번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 94 뒤에.
--
-- 정한 것 (12/11 사용자 확정):
--  ① 정지 = 로그인 못 함 + 이미 들어와 있던 기기 바로 로그아웃. 기간 하루·일주일·무기한. 화면엔 '이용이 정지됐어요(~까지)'
--     (정지 이유는 관리자만 봄. 로그인 결과 banned는 PIN이 맞을 때만 알려 줌 → 남이 닉네임만으로 정지 여부를 못 알아냄)
--  ② PIN 분실 = 관리자가 '임시 PIN 만들기' → 4자리 숫자를 본인에게 알려 주고, 본인이 로그인 뒤 바꿈 (임시 PIN은 기록에 안 남김)
--  ③ 코인 주기·빼기 = 이유 필수, 한 번에 1~10,000개, 0 아래로는 안 내려감. 기록의 before/after로 되돌리기 가능
--  ④ 계정 지우기 = 완전히 지움(되돌릴 수 없음, 같은 닉네임 다시 쓸 수 있음). 닉네임을 한 번 더 똑같이 입력해야 지워짐
--  ⑤ 신고 = 로그인한 사람만, 같은 사람은 하루 1번, 하루 10명까지, 사유(욕설·도배·사칭·기타) + 한 줄. 자동 정지 없음, 관리자가 보고 '처리함'
--
-- 함수 (브라우저에서 부름):
--  게임(회원 토큰): pingpong_report(p_token, p_target_nick, p_kind, p_text)
--     → ok | already(오늘 이미) | own(나 자신) | bad(사유·대상 이상) | too_many(오늘 10명 넘음) | no_session(손님·로그아웃)
--     p_kind: 'swear' 욕설 · 'spam' 도배 · 'fake' 사칭 · 'etc' 기타 / p_text 0~100자 / 손님도 신고 대상이 될 수 있음(닉네임으로 남김)
--  관리자(관리자 토큰, 공통 결과 no_admin · need_reason · bad · not_found):
--   · pingpong_admin_players(p_token, p_q)       → rows (닉네임 검색 30명, 빈 값 = 최근 접속 30명)
--   · pingpong_admin_player(p_token, p_id)       → player (자세히 + 그 사람에 대한 신고 20개)
--   · pingpong_admin_coins(p_token, p_id, p_delta, p_reason)      → ok(coins, delta)
--   · pingpong_admin_ban(p_token, p_id, p_days, p_reason)         → ok(until, forever)   p_days 1 | 7 | 0(무기한)
--   · pingpong_admin_unban(p_token, p_id, p_reason)               → ok
--   · pingpong_admin_pin_reset(p_token, p_id, p_reason)           → ok(pin)  4자리, 잠금 풀림 + 모든 기기 로그아웃
--   · pingpong_admin_delete(p_token, p_id, p_confirm_nick, p_reason) → ok | bad(닉네임이 다름)
--   · pingpong_admin_reports(p_token, p_open_only, p_limit)       → rows, open(안 본 신고 수)
--   · pingpong_admin_report_done(p_token, p_id, p_reason)         → ok | already
--  변경 기록(94 pingpong_admin_log) action: player_coins · player_ban · player_unban · player_pin_reset · player_delete · report_done
--   되돌리기(화면): player_coins → delta 반대로 / player_ban ↔ player_unban. pin_reset·delete·report_done은 되돌리기 없음
--
-- 게임 쪽 바뀌는 것: pingpong_login·pingpong_recover가 정지된 사람에게 banned(until, forever) — PIN·코드가 맞을 때만.
--  정지된 사람의 토큰은 모든 함수에서 no_session (pingpong__session_player).

-- ───────── 1. 칸·표 ─────────
alter table public.pingpong_players
  add column if not exists banned_until timestamptz,   -- 이 시각까지 정지 ('infinity' = 무기한), null = 정지 아님
  add column if not exists ban_reason   text;          -- 관리자만 봄

create table if not exists public.pingpong_reports (
  id           bigserial primary key,
  at           timestamptz not null default now(),
  day_kst      date not null default ((now() at time zone 'Asia/Seoul')::date),
  reporter_id  uuid not null references public.pingpong_players(id) on delete cascade,
  target_key   text not null,                -- 신고당한 닉네임 (pingpong__nick_key) — 손님도 됨
  target_nick  text not null,
  target_id    uuid references public.pingpong_players(id) on delete set null,   -- 회원이면
  kind         text not null check (kind in ('swear', 'spam', 'fake', 'etc')),
  text         text not null default '',
  status       text not null default 'open' check (status in ('open', 'done')),
  done_by      text,
  done_at      timestamptz,
  note         text,
  unique (reporter_id, target_key, day_kst)
);
create index if not exists pingpong_reports_open on public.pingpong_reports(status, at desc);
create index if not exists pingpong_reports_target on public.pingpong_reports(target_key);
alter table public.pingpong_reports enable row level security;
revoke all on public.pingpong_reports from anon, authenticated;
revoke all on sequence public.pingpong_reports_id_seq from anon, authenticated;


-- ───────── 2. 정지된 사람 막기 (86 기반) ─────────
create or replace function public.pingpong__session_player(p_token text) returns public.pingpong_players
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_sessions; pl pingpong_players;
begin
  select * into s from pingpong_sessions
    where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now()
    and created_at > now() - interval '90 days';   -- 86: 절대 만료 90일 (슬라이딩 30일 연장과 별개)
  if not found then return null; end if;
  if exists (select 1 from pingpong_players where id = s.player_id and banned_until > now()) then return null; end if;   -- 95: 정지
  update pingpong_sessions set expires_at = now() + interval '30 days' where token_hash = s.token_hash;
  update pingpong_players set last_seen = now() where id = s.player_id returning * into pl;
  return pl;
end $$;
revoke all on function public.pingpong__session_player(text) from public, anon, authenticated;

-- 정지 결과 (until = 무기한이면 null)
create or replace function public.pingpong__banned_json(pl public.pingpong_players) returns json
language sql immutable as $$
  select json_build_object('status', 'banned', 'forever', pl.banned_until = 'infinity'::timestamptz,
    'until', case when pl.banned_until = 'infinity'::timestamptz then null else pl.banned_until end);
$$;
revoke all on function public.pingpong__banned_json(public.pingpong_players) from public, anon, authenticated;

create or replace function public.pingpong_login(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players; lock_min int;   -- 86: 잠금 누진제용
begin
  select * into pl from pingpong_players where nick_key = pingpong__nick_key(p_nick) for update;
  if not found then return json_build_object('status', 'no_user'); end if;
  if pl.locked_until is not null and pl.locked_until > now() then
    return json_build_object('status', 'locked', 'wait', ceil(extract(epoch from pl.locked_until - now())));
  end if;
  if pl.pin_hash <> crypt(coalesce(p_pin, ''), pl.pin_hash) then
    if pl.fail_count + 1 >= 5 then
      -- 86: 잠금 누진제 (1번째 5분 · 2번째 30분 · 3번째 이상 60분)
      lock_min := case when coalesce(pl.lock_count, 0) = 0 then 5 when coalesce(pl.lock_count, 0) = 1 then 30 else 60 end;
      update pingpong_players set fail_count = 0, locked_until = now() + (lock_min || ' minutes')::interval, lock_count = coalesce(pl.lock_count, 0) + 1 where id = pl.id;
      return json_build_object('status', 'locked', 'wait', lock_min * 60);
    end if;
    update pingpong_players set fail_count = fail_count + 1 where id = pl.id;
    return json_build_object('status', 'wrong_pin', 'left', 5 - (pl.fail_count + 1));
  end if;
  if pl.banned_until > now() then   -- 95: PIN이 맞을 때만 정지라고 알려 줌
    update pingpong_players set fail_count = 0, lock_count = 0, locked_until = null where id = pl.id;
    return pingpong__banned_json(pl);
  end if;
  update pingpong_players set fail_count = 0, lock_count = 0, locked_until = null, last_seen = now() where id = pl.id   -- 86: 성공 시 lock_count 리셋
    returning * into pl;
  return json_build_object('status', 'ok', 'token', pingpong__new_session(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_login(text, text) from public;
grant execute on function public.pingpong_login(text, text) to anon, authenticated;

create or replace function public.pingpong_recover(p_nick text, p_code text, p_new_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players; lock_min int; c text;
begin
  select * into pl from pingpong_players where nick_key = pingpong__nick_key(p_nick) for update;
  if not found then return json_build_object('status', 'no_user'); end if;
  if pl.locked_until is not null and pl.locked_until > now() then
    return json_build_object('status', 'locked', 'wait', ceil(extract(epoch from pl.locked_until - now())));
  end if;
  if pl.recover_hash is null then return json_build_object('status', 'no_code'); end if;
  if coalesce(p_new_pin, '') !~ '^[0-9]{4}$' then return json_build_object('status', 'bad_pin'); end if;
  if pl.recover_hash <> crypt(pingpong__recover_norm(p_code), pl.recover_hash) then
    if pl.fail_count + 1 >= 5 then
      lock_min := case when coalesce(pl.lock_count, 0) = 0 then 5 when coalesce(pl.lock_count, 0) = 1 then 30 else 60 end;
      update pingpong_players set fail_count = 0, locked_until = now() + (lock_min || ' minutes')::interval, lock_count = coalesce(pl.lock_count, 0) + 1 where id = pl.id;
      return json_build_object('status', 'locked', 'wait', lock_min * 60);
    end if;
    update pingpong_players set fail_count = fail_count + 1 where id = pl.id;
    return json_build_object('status', 'wrong_code', 'left', 5 - (pl.fail_count + 1));
  end if;
  if pl.banned_until > now() then   -- 95: 정지 중엔 아무것도 안 바꿈 (코드도 그대로)
    update pingpong_players set fail_count = 0 where id = pl.id;
    return pingpong__banned_json(pl);
  end if;
  -- 맞음: 새 PIN, 잠금 풀기, 모든 기기 로그아웃, 쓴 코드 버리고 새 코드
  c := pingpong__recover_new();
  update pingpong_players set pin_hash = crypt(p_new_pin, gen_salt('bf', 12)), fail_count = 0, lock_count = 0, locked_until = null,
      recover_hash = crypt(c, gen_salt('bf', 10)), recover_at = now(), last_seen = now()
    where id = pl.id returning * into pl;
  delete from pingpong_sessions where player_id = pl.id;
  return json_build_object('status', 'ok', 'token', pingpong__new_session(pl.id), 'player', pingpong__player_json(pl),
    'code', substr(c, 1, 4) || '-' || substr(c, 5, 4));
end $$;
revoke all on function public.pingpong_recover(text, text, text) from public;
grant execute on function public.pingpong_recover(text, text, text) to anon, authenticated;


-- ───────── 3. 🚩 신고 (게임 화면) ─────────
create or replace function public.pingpong_report(p_token text, p_target_nick text, p_kind text, p_text text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  tn text := btrim(coalesce(p_target_nick, ''));
  tk text;
  tid uuid;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if char_length(tn) < 1 or char_length(tn) > 20 or coalesce(p_kind, '') not in ('swear', 'spam', 'fake', 'etc')
     or char_length(coalesce(p_text, '')) > 100 then
    return json_build_object('status', 'bad');
  end if;
  tk := pingpong__nick_key(tn);
  if tk = pl.nick_key then return json_build_object('status', 'own'); end if;
  if exists (select 1 from pingpong_reports where reporter_id = pl.id and target_key = tk and day_kst = today) then
    return json_build_object('status', 'already');
  end if;
  if (select count(*) from pingpong_reports where reporter_id = pl.id and day_kst = today) >= 10 then
    return json_build_object('status', 'too_many');
  end if;
  select id into tid from pingpong_players where nick_key = tk;
  insert into pingpong_reports(day_kst, reporter_id, target_key, target_nick, target_id, kind, text)
    values (today, pl.id, tk, tn, tid, p_kind, btrim(coalesce(p_text, '')))
    on conflict (reporter_id, target_key, day_kst) do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong_report(text, text, text, text) from public;
grant execute on function public.pingpong_report(text, text, text, text) to anon, authenticated;


-- ───────── 4. 관리자: 사람 찾기·보기 ─────────
create or replace function public.pingpong__admin_player_row(p public.pingpong_players) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', p.id, 'nick', p.nick, 'coins', p.coins, 'created_at', p.created_at, 'last_seen', p.last_seen,
    'games', p.wins_1v1 + p.wins_2v2 + p.losses_1v1 + p.losses_2v2,
    'banned', coalesce(p.banned_until > now(), false),
    'banned_until', case when p.banned_until = 'infinity'::timestamptz then null else p.banned_until end,
    'ban_forever', coalesce(p.banned_until = 'infinity'::timestamptz, false),
    'open_reports', (select count(*) from pingpong_reports r where r.target_key = p.nick_key and r.status = 'open'));
$$;
revoke all on function public.pingpong__admin_player_row(public.pingpong_players) from public, anon, authenticated;

create or replace function public.pingpong_admin_players(p_token text, p_q text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); q text := lower(btrim(coalesce(p_q, '')));
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'rows', coalesce((
    select json_agg(pingpong__admin_player_row(p) order by p.last_seen desc)
    from (select * from pingpong_players
          where q = '' or position(q in nick_key) > 0
          order by (nick_key = q) desc, last_seen desc limit 30) p), '[]'::json));
end $$;

create or replace function public.pingpong_admin_player(p_token text, p_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); p pingpong_players;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  select * into p from pingpong_players where id = p_id;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  return json_build_object('status', 'ok', 'player', pingpong__admin_player_row(p) || jsonb_build_object(
    'free_pulls', p.free_pulls, 'pieces', p.pieces,
    'wins_1v1', p.wins_1v1, 'losses_1v1', p.losses_1v1, 'wins_2v2', p.wins_2v2, 'losses_2v2', p.losses_2v2,
    'items', (select count(*) from pingpong_inventory i where i.player_id = p.id),
    'sessions', (select count(*) from pingpong_sessions s where s.player_id = p.id and s.expires_at > now()),
    'locked_until', p.locked_until, 'has_recover', p.recover_hash is not null, 'ban_reason', p.ban_reason,
    'reports', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
        select jsonb_build_object('id', r.id, 'at', r.at, 'from', rp.nick, 'kind', r.kind, 'text', r.text, 'status', r.status) x
        from pingpong_reports r join pingpong_players rp on rp.id = r.reporter_id
        where r.target_key = p.nick_key order by r.at desc limit 20) t), '[]'::jsonb),
    'reported_by_me', (select count(*) from pingpong_reports r where r.reporter_id = p.id)));
end $$;


-- ───────── 5. 관리자: 코인·정지·임시 PIN·지우기 ─────────
create or replace function public.pingpong_admin_coins(p_token text, p_id uuid, p_delta int, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); p pingpong_players; after_c int;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 10000 then return json_build_object('status', 'bad'); end if;
  select * into p from pingpong_players where id = p_id for update;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  after_c := greatest(0, p.coins + p_delta);
  update pingpong_players set coins = after_c where id = p.id;
  perform pingpong__admin_write(a.name, 'player_coins', p.nick, jsonb_build_object('id', p.id, 'coins', p.coins),
    jsonb_build_object('id', p.id, 'coins', after_c, 'delta', after_c - p.coins), p_reason);
  return json_build_object('status', 'ok', 'coins', after_c, 'delta', after_c - p.coins);
end $$;

create or replace function public.pingpong_admin_ban(p_token text, p_id uuid, p_days int, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); p pingpong_players; u timestamptz;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_days is null or p_days not in (0, 1, 7) then return json_build_object('status', 'bad'); end if;
  select * into p from pingpong_players where id = p_id for update;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  u := case when p_days = 0 then 'infinity'::timestamptz else now() + make_interval(days => p_days) end;
  update pingpong_players set banned_until = u, ban_reason = left(btrim(p_reason), 200) where id = p.id;
  delete from pingpong_sessions where player_id = p.id;   -- 들어와 있던 기기 바로 로그아웃
  perform pingpong__admin_write(a.name, 'player_ban', p.nick,
    jsonb_build_object('id', p.id, 'banned_until', p.banned_until, 'ban_reason', p.ban_reason),
    jsonb_build_object('id', p.id, 'banned_until', u, 'days', p_days), p_reason);
  return json_build_object('status', 'ok', 'forever', p_days = 0, 'until', case when p_days = 0 then null else u end);
end $$;

create or replace function public.pingpong_admin_unban(p_token text, p_id uuid, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); p pingpong_players;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into p from pingpong_players where id = p_id for update;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  update pingpong_players set banned_until = null, ban_reason = null where id = p.id;
  perform pingpong__admin_write(a.name, 'player_unban', p.nick,
    jsonb_build_object('id', p.id, 'banned_until', p.banned_until, 'ban_reason', p.ban_reason),
    jsonb_build_object('id', p.id, 'banned_until', null), p_reason);
  return json_build_object('status', 'ok');
end $$;

create or replace function public.pingpong_admin_pin_reset(p_token text, p_id uuid, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); p pingpong_players; pin text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into p from pingpong_players where id = p_id for update;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  pin := lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint & 2147483647) % 10000)::text, 4, '0');
  update pingpong_players set pin_hash = crypt(pin, gen_salt('bf', 12)), fail_count = 0, lock_count = 0, locked_until = null where id = p.id;
  delete from pingpong_sessions where player_id = p.id;
  perform pingpong__admin_write(a.name, 'player_pin_reset', p.nick, jsonb_build_object('id', p.id), jsonb_build_object('id', p.id), p_reason);   -- 임시 PIN은 안 남김
  return json_build_object('status', 'ok', 'pin', pin);
end $$;

create or replace function public.pingpong_admin_delete(p_token text, p_id uuid, p_confirm_nick text, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); p pingpong_players;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into p from pingpong_players where id = p_id for update;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  if btrim(coalesce(p_confirm_nick, '')) is distinct from p.nick then return json_build_object('status', 'bad'); end if;
  perform pingpong__admin_write(a.name, 'player_delete', p.nick,
    jsonb_build_object('id', p.id, 'nick', p.nick, 'coins', p.coins, 'created_at', p.created_at,
      'games', p.wins_1v1 + p.wins_2v2 + p.losses_1v1 + p.losses_2v2), null, p_reason);
  delete from pingpong_players where id = p.id;   -- 세션·아이템·전적·낚시·09시·소원 등은 모두 같이 지워짐(cascade), 신고 기록의 target_id만 비움
  return json_build_object('status', 'ok');
end $$;


-- ───────── 6. 관리자: 신고 목록·처리 ─────────
create or replace function public.pingpong_admin_reports(p_token text, p_open_only boolean, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok',
    'open', (select count(*) from pingpong_reports where status = 'open'),
    'rows', coalesce((select json_agg(x order by (x->>'id')::bigint desc) from (
      select jsonb_build_object('id', r.id, 'at', r.at, 'from', rp.nick, 'target_nick', r.target_nick, 'target_id', r.target_id,
        'target_guest', r.target_id is null, 'kind', r.kind, 'text', r.text, 'status', r.status,
        'done_by', r.done_by, 'done_at', r.done_at, 'note', r.note,
        'target_open', (select count(*) from pingpong_reports r2 where r2.target_key = r.target_key and r2.status = 'open'),
        'target_banned', coalesce((select tp.banned_until > now() from pingpong_players tp where tp.id = r.target_id), false)) x
      from pingpong_reports r join pingpong_players rp on rp.id = r.reporter_id
      where not coalesce(p_open_only, true) or r.status = 'open'
      order by r.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) t), '[]'::json));
end $$;

create or replace function public.pingpong_admin_report_done(p_token text, p_id bigint, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); r pingpong_reports;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into r from pingpong_reports where id = p_id for update;
  if r.id is null then return json_build_object('status', 'not_found'); end if;
  if r.status = 'done' then return json_build_object('status', 'already'); end if;
  update pingpong_reports set status = 'done', done_by = a.name, done_at = now(), note = left(btrim(p_reason), 200) where id = r.id;
  perform pingpong__admin_write(a.name, 'report_done', r.target_nick, jsonb_build_object('report', r.id, 'status', 'open'),
    jsonb_build_object('report', r.id, 'status', 'done'), p_reason);
  return json_build_object('status', 'ok');
end $$;


-- ───────── 7. 권한: 관리자 함수는 anon에 열되(토큰으로 막음), 도우미는 닫음 ─────────
do $$
declare f text;
begin
  foreach f in array array[
    'pingpong_admin_players(text, text)', 'pingpong_admin_player(text, uuid)', 'pingpong_admin_coins(text, uuid, int, text)',
    'pingpong_admin_ban(text, uuid, int, text)', 'pingpong_admin_unban(text, uuid, text)', 'pingpong_admin_pin_reset(text, uuid, text)',
    'pingpong_admin_delete(text, uuid, text, text)', 'pingpong_admin_reports(text, boolean, int)', 'pingpong_admin_report_done(text, bigint, text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

-- 확인 (결과가 나오면 정상):
-- select id, at, kind, target_nick, status from public.pingpong_reports order by id desc limit 20;
-- select nick, banned_until, ban_reason from public.pingpong_players where banned_until > now();
