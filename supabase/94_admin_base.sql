-- 준비하시고, 스매시! — 94: 🛠️ 관리자 1단계 — 관리자 로그인 + 변경 기록 + 연말·목표 스위치 (docs/public-launch/HANDOVER.md A-01·A-02·A-07, D-10 ㉰ 사용자 결정 12/10)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다.
--
-- 왜 이렇게:
--  · 관리자는 탁구 계정(players)과 완전히 따로. players에 is_admin 칸을 두지 않는다(자기 승격 위험)
--  · 관리자 만들기·비밀번호 바꾸기는 SQL Editor에서만(pingpong__admin_set, 브라우저 못 부름)
--  · 비밀번호 12자 이상, bcrypt 12 · 5번 틀리면 15분 잠금 · 로그인 토큰은 sha256만 저장, 8시간 만료
--  · 관리자가 바꾼 것은 모두 pingpong_admin_log에 남김(누가·언제·무엇을·전→후·이유). 이유 없으면 안 바뀜. 지우기 함수 없음
--  · ⚠️ test 주소와 진짜 주소는 같은 DB → 관리자 스위치는 진짜 서비스에 바로 적용
--
-- 함수 (브라우저에서 부름, 관리자 토큰 필요):
--  · pingpong_admin_login(p_name, p_pass) → ok(token, name, expires) | bad | locked(wait)
--  · pingpong_admin_logout(p_token)
--  · pingpong_admin_state(p_token) → 연말 판매 중 개수·설정값·주간 목표 목록
--  · pingpong_admin_xmas_sale(p_token, p_on, p_reason) → 크리스마스 아이템(pool='xmas') 판매 켜기/끄기 (81의 오픈·종료 줄과 같음)
--  · pingpong_admin_xmas_config(p_token, p_key, p_value, p_reason) → advent_on · xmas_end · wish_reward_item_id · advent_reward_5 · advent_reward_10 · wish_hide_reports
--  · pingpong_admin_goal_approve(p_token, p_week, p_on, p_reason) → 주간 목표 보상 허락
--  · pingpong_admin_log(p_token, p_limit) → 최근 변경 기록
--  공통 결과: no_admin(토큰 없음·만료) | need_reason(이유 2자 미만) | bad(값이 이상함)

create table if not exists public.pingpong_admins (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique,
  pass_hash    text not null,
  fail_count   int not null default 0,
  locked_until timestamptz,
  created_at   timestamptz not null default now()
);
create table if not exists public.pingpong_admin_sessions (
  token_hash text primary key,
  admin_id   uuid not null references public.pingpong_admins(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists public.pingpong_admin_log (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  admin   text not null,                 -- 관리자 이름 (관리자를 지워도 기록은 남게 이름으로)
  action  text not null,
  target  text,
  before  jsonb,
  after   jsonb,
  reason  text not null
);
create index if not exists pingpong_admin_log_at on public.pingpong_admin_log(at desc);
alter table public.pingpong_admins enable row level security;
alter table public.pingpong_admin_sessions enable row level security;
alter table public.pingpong_admin_log enable row level security;
revoke all on public.pingpong_admins, public.pingpong_admin_sessions, public.pingpong_admin_log from anon, authenticated;

-- 관리자 만들기·비밀번호 바꾸기 (SQL Editor에서만). 바꾸면 그 관리자의 로그인은 모두 풀림
create or replace function public.pingpong__admin_set(p_name text, p_pass text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare n text := btrim(coalesce(p_name, '')); a pingpong_admins;
begin
  if char_length(n) < 2 or char_length(n) > 20 then return json_build_object('status', 'bad_name'); end if;
  if char_length(coalesce(p_pass, '')) < 12 then return json_build_object('status', 'short_pass', 'min', 12); end if;
  insert into pingpong_admins(name, pass_hash) values (n, crypt(p_pass, gen_salt('bf', 12)))
    on conflict (name) do update set pass_hash = excluded.pass_hash, fail_count = 0, locked_until = null
    returning * into a;
  delete from pingpong_admin_sessions where admin_id = a.id;
  insert into pingpong_admin_log(admin, action, target, reason) values ('SQL Editor', 'admin_set', n, '관리자 만들기·비밀번호 바꾸기');
  return json_build_object('status', 'ok', 'name', a.name);
end $$;
revoke all on function public.pingpong__admin_set(text, text) from public, anon, authenticated;

-- 관리자 지우기 (SQL Editor에서만)
create or replace function public.pingpong__admin_drop(p_name text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from pingpong_admins where name = btrim(coalesce(p_name, ''));
  if not found then return json_build_object('status', 'none'); end if;
  insert into pingpong_admin_log(admin, action, target, reason) values ('SQL Editor', 'admin_drop', p_name, '관리자 지우기');
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong__admin_drop(text) from public, anon, authenticated;

-- 토큰 → 관리자 (없거나 만료면 null)
create or replace function public.pingpong__admin_of(p_token text) returns public.pingpong_admins
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins;
begin
  select ad.* into a from pingpong_admin_sessions s join pingpong_admins ad on ad.id = s.admin_id
    where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and s.expires_at > now();
  return a;
end $$;
revoke all on function public.pingpong__admin_of(text) from public, anon, authenticated;

-- 변경 기록 한 줄 (이유 필수)
create or replace function public.pingpong__admin_write(p_admin text, p_action text, p_target text, p_before jsonb, p_after jsonb, p_reason text) returns void
language sql security definer set search_path = public, extensions as $$
  insert into pingpong_admin_log(admin, action, target, before, after, reason)
  values (p_admin, p_action, p_target, p_before, p_after, left(btrim(p_reason), 200));
$$;
revoke all on function public.pingpong__admin_write(text, text, text, jsonb, jsonb, text) from public, anon, authenticated;

create or replace function public.pingpong_admin_login(p_name text, p_pass text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins; tok text;
begin
  select * into a from pingpong_admins where name = btrim(coalesce(p_name, '')) for update;
  if a.id is null then
    perform crypt(coalesce(p_pass, ''), gen_salt('bf', 12));   -- 없는 이름도 같은 시간이 걸리게
    return json_build_object('status', 'bad');
  end if;
  if a.locked_until is not null and a.locked_until > now() then
    return json_build_object('status', 'locked', 'wait', ceil(extract(epoch from a.locked_until - now())));
  end if;
  if a.pass_hash <> crypt(coalesce(p_pass, ''), a.pass_hash) then
    if a.fail_count + 1 >= 5 then
      update pingpong_admins set fail_count = 0, locked_until = now() + interval '15 minutes' where id = a.id;
      insert into pingpong_admin_log(admin, action, target, reason) values (a.name, 'login_locked', a.name, '비밀번호 5번 틀림 → 15분 잠금');
      return json_build_object('status', 'locked', 'wait', 900);
    end if;
    update pingpong_admins set fail_count = fail_count + 1 where id = a.id;
    return json_build_object('status', 'bad');
  end if;
  update pingpong_admins set fail_count = 0, locked_until = null where id = a.id;
  delete from pingpong_admin_sessions where expires_at < now();
  tok := encode(gen_random_bytes(32), 'hex');
  insert into pingpong_admin_sessions(token_hash, admin_id, expires_at) values (encode(digest(tok, 'sha256'), 'hex'), a.id, now() + interval '8 hours');
  insert into pingpong_admin_log(admin, action, target, reason) values (a.name, 'login', a.name, '로그인');
  return json_build_object('status', 'ok', 'token', tok, 'name', a.name, 'expires', now() + interval '8 hours');
end $$;

create or replace function public.pingpong_admin_logout(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from pingpong_admin_sessions where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return json_build_object('status', 'ok');
end $$;

create or replace function public.pingpong_admin_state(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'admin', a.name,
    'xmas_sale', json_build_object('on', (select count(*) from pingpong_items where pool = 'xmas' and on_sale),
                                   'all', (select count(*) from pingpong_items where pool = 'xmas')),
    'xmas_config', (select coalesce(json_object_agg(key, value), '{}'::json) from pingpong_xmas_config),
    'goal_weeks', (select coalesce(json_agg(json_build_object('id', id, 'starts_at', starts_at, 'ends_at', ends_at, 'approved', approved,
                     'done', pingpong__goal_done(w), 'counts', pingpong__goal_counts(w), 'got', (select count(*) from pingpong_goal_got g where g.week_id = w.id))
                     order by starts_at), '[]'::json) from pingpong_goal_weeks w),
    'boost_pct', pingpong__boost_pct(now()),
    'xmas_ended', pingpong__xmas_ended());
end $$;

create or replace function public.pingpong_admin_xmas_sale(p_token text, p_on boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); before_n int; after_n int;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_on is null then return json_build_object('status', 'bad'); end if;
  select count(*) into before_n from pingpong_items where pool = 'xmas' and on_sale;
  update pingpong_items set on_sale = p_on where pool = 'xmas';
  select count(*) into after_n from pingpong_items where pool = 'xmas' and on_sale;
  perform pingpong__admin_write(a.name, 'xmas_sale', 'pingpong_items pool=xmas', jsonb_build_object('on_sale', before_n), jsonb_build_object('on_sale', after_n), p_reason);
  return json_build_object('status', 'ok', 'on', after_n);
end $$;

create or replace function public.pingpong_admin_xmas_config(p_token text, p_key text, p_value text, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); v text := nullif(btrim(coalesce(p_value, '')), ''); old text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  -- 키마다 값 검사 (빈 값 = null = 끄기·없음)
  if p_key = 'advent_on' then
    if coalesce(v, '') not in ('true', 'false') then return json_build_object('status', 'bad'); end if;
  elsif p_key = 'xmas_end' then
    if v is not null then
      if v !~ '^\d{4}-\d{2}-\d{2}$' then return json_build_object('status', 'bad'); end if;
      begin perform v::date; exception when others then return json_build_object('status', 'bad'); end;   -- 2026-13-45 같은 날짜
    end if;
  elsif p_key = 'wish_hide_reports' then
    if coalesce(v, '') !~ '^[1-9][0-9]?$' then return json_build_object('status', 'bad'); end if;
  elsif p_key in ('wish_reward_item_id', 'advent_reward_5', 'advent_reward_10') then
    if v is not null and not (v = 'sleigh' and p_key <> 'wish_reward_item_id') and not exists (select 1 from pingpong_items where id = v) then
      return json_build_object('status', 'bad');
    end if;
  else
    return json_build_object('status', 'bad');
  end if;
  select value into old from pingpong_xmas_config where key = p_key;
  insert into pingpong_xmas_config(key, value) values (p_key, v) on conflict (key) do update set value = excluded.value;
  perform pingpong__admin_write(a.name, 'xmas_config', p_key, jsonb_build_object('value', old), jsonb_build_object('value', v), p_reason);
  return json_build_object('status', 'ok', 'key', p_key, 'value', v);
end $$;

create or replace function public.pingpong_admin_goal_approve(p_token text, p_week text, p_on boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); w pingpong_goal_weeks;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into w from pingpong_goal_weeks where id = p_week for update;
  if w.id is null or p_on is null then return json_build_object('status', 'bad'); end if;
  update pingpong_goal_weeks set approved = p_on where id = w.id;
  perform pingpong__admin_write(a.name, 'goal_approve', w.id, jsonb_build_object('approved', w.approved), jsonb_build_object('approved', p_on), p_reason);
  return json_build_object('status', 'ok', 'week', w.id, 'approved', p_on);
end $$;

create or replace function public.pingpong_admin_log(p_token text, p_limit int default 50) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'rows', coalesce((select json_agg(row_to_json(t)) from (
    select id, at, admin, action, target, before, after, reason from pingpong_admin_log
    order by id desc limit least(greatest(coalesce(p_limit, 50), 1), 500)) t), '[]'::json));
end $$;

revoke all on function public.pingpong_admin_login(text, text) from public;
revoke all on function public.pingpong_admin_logout(text) from public;
revoke all on function public.pingpong_admin_state(text) from public;
revoke all on function public.pingpong_admin_xmas_sale(text, boolean, text) from public;
revoke all on function public.pingpong_admin_xmas_config(text, text, text, text) from public;
revoke all on function public.pingpong_admin_goal_approve(text, text, boolean, text) from public;
revoke all on function public.pingpong_admin_log(text, int) from public;
grant execute on function public.pingpong_admin_login(text, text) to anon, authenticated;
grant execute on function public.pingpong_admin_logout(text) to anon, authenticated;
grant execute on function public.pingpong_admin_state(text) to anon, authenticated;
grant execute on function public.pingpong_admin_xmas_sale(text, boolean, text) to anon, authenticated;
grant execute on function public.pingpong_admin_xmas_config(text, text, text, text) to anon, authenticated;
grant execute on function public.pingpong_admin_goal_approve(text, text, boolean, text) to anon, authenticated;
grant execute on function public.pingpong_admin_log(text, int) to anon, authenticated;

-- ───────── 처음 한 번 (SQL Editor에서, '--'를 지우고 이름·비밀번호를 바꿔 실행) ─────────
-- 비밀번호는 12자 이상, 다른 곳에 안 쓰는 것으로. (SQL Editor 기록에 남으니 실행 뒤 Supabase 계정 보안도 챙기기)
-- select public.pingpong__admin_set('운영자이름', '여기에-12자-이상-비밀번호');
-- 관리자 지우기:  select public.pingpong__admin_drop('운영자이름');
-- 변경 기록 보기: select at, admin, action, target, before, after, reason from public.pingpong_admin_log order by id desc limit 50;
