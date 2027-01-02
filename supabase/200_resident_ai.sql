-- 💬 200 AI 주민과 대화 (docs/dev/residents.md 7-5) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 95(관리자·신고) 뒤에.
-- ⚠️ 현행 아님(P-06): pingpong_res_me·pingpong_res_agree → 201번 / pingpong_res_begin → 203번 (고칠 땐 그 번호 파일을)
--
-- 무엇:
--  · 설정 한 줄 pingpong_res_config: 켜짐(처음엔 꺼짐) · 한 달 한도 10달러 · 서버 비밀(알아볼 수 없게 바꿔서)
--  · pingpong_res_agrees 동의한 사람 · pingpong_res_turns 마디 기록(글은 저장 안 함, 8일 뒤 지움) · pingpong_res_days 하루에 쓴 금액 · pingpong_res_reports 신고한 대화만
--  · 게임(회원 토큰): pingpong_res_me(보기) · pingpong_res_agree(동의) · pingpong_res_report(대답 신고)
--  · 서버 함수 api/resident.js만(서버 비밀): pingpong_res_begin(횟수·한도 확인) · pingpong_res_end(진짜 금액)
--  · 관리자: pingpong_admin_res(금액·신고) · pingpong_admin_res_switch(끄고 켜기) · pingpong_admin_res_done(신고 처리)
-- 기존 표·함수·코인은 안 건드림. 계정을 지우면 동의·마디·신고도 같이 지워짐(하루 금액은 누구 것인지 없이 남음).
-- 실행 뒤 한 번: select public.pingpong__res_secret_new();  ← 나온 글을 Vercel의 RES_AI_SECRET에. 다시 부르면 새로 만들어져 옛것은 못 씀

create table if not exists public.pingpong_res_config (
  id          int primary key default 1 check (id = 1),
  is_on       boolean not null default false,
  month_usd   numeric not null default 10 check (month_usd >= 0),
  secret_hash text
);
insert into public.pingpong_res_config(id) values (1) on conflict (id) do nothing;
create table if not exists public.pingpong_res_agrees (
  player_id uuid primary key references public.pingpong_players(id) on delete cascade,
  at        timestamptz not null default now()
);
create table if not exists public.pingpong_res_turns (
  id        uuid primary key default gen_random_uuid(),
  at        timestamptz not null default now(),
  day_kst   date not null,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  res       text not null,
  est       numeric not null,
  state     text not null default 'open' check (state in ('open', 'ok', 'fail')),
  hash      text
);
create index if not exists pingpong_res_turns_player on public.pingpong_res_turns(player_id, day_kst);
create index if not exists pingpong_res_turns_at on public.pingpong_res_turns(at);
create table if not exists public.pingpong_res_days (
  day_kst date primary key,
  usd     numeric not null default 0,
  turns   int not null default 0,
  fails   int not null default 0
);
create table if not exists public.pingpong_res_reports (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  turn_id   uuid not null unique,
  res       text not null,
  q         text not null,
  a         text not null,
  status    text not null default 'open' check (status in ('open', 'done')),
  done_by   text,
  done_at   timestamptz,
  note      text
);
create index if not exists pingpong_res_reports_open on public.pingpong_res_reports(status, id desc);

do $$
declare t text;
begin
  foreach t in array array['config', 'agrees', 'turns', 'days', 'reports'] loop
    execute format('alter table public.pingpong_res_%s enable row level security', t);
    execute format('revoke all on public.pingpong_res_%s from anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.pingpong_res_reports_id_seq from anon, authenticated;

-- ───────── 1. 안에서만 쓰는 것 ─────────
-- 서버 비밀 새로 만들기 (SQL Editor에서만). DB에는 바꾼 값만 남으니 나온 글은 이때만 보임
create or replace function public.pingpong__res_secret_new() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s text := encode(gen_random_bytes(24), 'hex');
begin
  update pingpong_res_config set secret_hash = encode(digest(s, 'sha256'), 'hex') where id = 1;
  return s;
end $$;
-- 이번 달 쓴 것 · 오늘 쓴 것 · 오늘 몫 = (한도 - 어제까지 쓴 것) ÷ 오늘부터 말일까지 남은 날 → 덜 쓴 날의 몫은 뒤로 나눠짐
create or replace function public.pingpong__res_budget(p_day date, out used_month numeric, out used_today numeric, out today_cap numeric)
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(sum(d.usd), 0), coalesce(sum(d.usd) filter (where d.day_kst = p_day), 0),
    greatest((select month_usd from pingpong_res_config where id = 1) - coalesce(sum(d.usd) filter (where d.day_kst < p_day), 0), 0)
      / ((date_trunc('month', p_day) + interval '1 month')::date - p_day)
  from pingpong_res_days d where d.day_kst >= date_trunc('month', p_day)::date and d.day_kst <= p_day;
$$;
create or replace function public.pingpong__res_used(p_player uuid, p_day date) returns int
language sql stable security definer set search_path = public, extensions as $$
  -- 대답을 못 한 마디는 안 셈. 다만 일부러 실패만 시켜 돈을 쓰지 못하게 하루 10번까지만 봐줌
  select (count(*) filter (where state <> 'fail') + greatest(count(*) filter (where state = 'fail') - 10, 0))::int
  from pingpong_res_turns where player_id = p_player and day_kst = p_day;
$$;
revoke all on function public.pingpong__res_secret_new() from public, anon, authenticated;
revoke all on function public.pingpong__res_budget(date) from public, anon, authenticated;
revoke all on function public.pingpong__res_used(uuid, date) from public, anon, authenticated;

-- ───────── 2. 게임 (회원 토큰) ─────────
create or replace function public.pingpong_res_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); today date := (now() at time zone 'Asia/Seoul')::date; b record;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into b from pingpong__res_budget(today);
  return json_build_object('status', 'ok',
    'on', (select is_on and secret_hash is not null from pingpong_res_config where id = 1) and b.used_today < b.today_cap,
    'agreed', exists (select 1 from pingpong_res_agrees where player_id = pl.id),
    'left', greatest(30 - pingpong__res_used(pl.id, today), 0));
end $$;
create or replace function public.pingpong_res_agree(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  insert into pingpong_res_agrees(player_id) values (pl.id) on conflict (player_id) do nothing;
  return json_build_object('status', 'ok');
end $$;
-- 글은 저장해 두지 않으므로 브라우저가 다시 보냄 → 그때 적어 둔 지문(hash)과 같을 때만 받음 (지어낸 대화 신고 막기)
create or replace function public.pingpong_res_report(p_token text, p_ticket uuid, p_q text, p_a text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); t pingpong_res_turns; n int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if char_length(coalesce(p_q, '')) > 200 or char_length(coalesce(p_a, '')) > 400 then return json_build_object('status', 'bad'); end if;
  select * into t from pingpong_res_turns where id = p_ticket and player_id = pl.id and state = 'ok';
  if t.id is null or t.hash is distinct from encode(digest(convert_to(coalesce(p_q, '') || chr(10) || coalesce(p_a, ''), 'UTF8'), 'sha256'), 'hex') then
    return json_build_object('status', 'bad');
  end if;
  insert into pingpong_res_reports(player_id, turn_id, res, q, a) values (pl.id, t.id, t.res, p_q, p_a) on conflict (turn_id) do nothing;
  get diagnostics n = row_count;
  return json_build_object('status', case when n = 1 then 'ok' else 'already' end);
end $$;

-- ───────── 3. 서버 함수 api/resident.js만 (서버 비밀) ─────────
create or replace function public.pingpong_res_begin(p_key text, p_token text, p_res text, p_est numeric) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  c pingpong_res_config; pl pingpong_players; b record; used int; tid uuid;
  today date := (now() at time zone 'Asia/Seoul')::date;
  est numeric := least(greatest(coalesce(p_est, 0.004), 0.0001), 0.05);
begin
  select * into c from pingpong_res_config where id = 1;
  if c.secret_hash is null or c.secret_hash is distinct from encode(digest(coalesce(p_key, ''), 'sha256'), 'hex') then return json_build_object('status', 'bad_key'); end if;
  pl := pingpong__session_player(p_token);
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if coalesce(p_res, '') !~ '^[a-z]{2,20}$' then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_res_agrees where player_id = pl.id) then return json_build_object('status', 'agree'); end if;
  -- 한 줄로 세움: 여럿이 한꺼번에 말해도 하루 30마디·한도를 안 넘게
  select * into c from pingpong_res_config where id = 1 for update;
  if not c.is_on then return json_build_object('status', 'off'); end if;
  used := pingpong__res_used(pl.id, today);
  if used >= 30 then return json_build_object('status', 'daily'); end if;
  select * into b from pingpong__res_budget(today);
  if b.used_today + est > b.today_cap then return json_build_object('status', 'budget'); end if;
  delete from pingpong_res_turns where at < now() - interval '8 days';
  insert into pingpong_res_turns(day_kst, player_id, res, est) values (today, pl.id, p_res, est) returning id into tid;
  insert into pingpong_res_days(day_kst, usd, turns) values (today, est, 1)
    on conflict (day_kst) do update set usd = pingpong_res_days.usd + excluded.usd, turns = pingpong_res_days.turns + 1;
  return json_build_object('status', 'ok', 'ticket', tid, 'left', 29 - used);
end $$;
-- p_usd = 진짜 쓴 금액(모르면 null → 미리 잡은 값 그대로) · p_hash = 대답 지문(대답을 못 했으면 null → 마디 수를 돌려줌)
create or replace function public.pingpong_res_end(p_key text, p_ticket uuid, p_usd numeric, p_hash text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t pingpong_res_turns; usd_now numeric;
begin
  if not exists (select 1 from pingpong_res_config where id = 1 and secret_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex')) then return json_build_object('status', 'bad_key'); end if;
  select * into t from pingpong_res_turns where id = p_ticket and state = 'open' for update;
  if t.id is null then return json_build_object('status', 'not_found'); end if;
  usd_now := least(greatest(coalesce(p_usd, t.est), 0), 1);
  update pingpong_res_turns set state = case when p_hash is null then 'fail' else 'ok' end, hash = p_hash where id = t.id;
  update pingpong_res_days set usd = greatest(usd - t.est + usd_now, 0), fails = fails + case when p_hash is null then 1 else 0 end where day_kst = t.day_kst;
  return json_build_object('status', 'ok');
end $$;

-- ───────── 4. 관리자 ─────────
create or replace function public.pingpong_admin_res(p_token text, p_open_only boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); c pingpong_res_config; b record; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  select * into c from pingpong_res_config where id = 1;
  select * into b from pingpong__res_budget(today);
  return json_build_object('status', 'ok', 'on', c.is_on, 'ready', c.secret_hash is not null, 'month_usd', c.month_usd,
    'used_month', b.used_month, 'used_today', b.used_today, 'today_cap', b.today_cap,
    'turns_today', coalesce((select turns - fails from pingpong_res_days where day_kst = today), 0),
    'fails_today', coalesce((select fails from pingpong_res_days where day_kst = today), 0),
    'people_today', (select count(distinct player_id) from pingpong_res_turns where day_kst = today and state = 'ok'),
    'open', (select count(*) from pingpong_res_reports where status = 'open'),
    'rows', coalesce((select json_agg(x order by (x->>'id')::bigint desc) from (
      select jsonb_build_object('id', r.id, 'at', r.at, 'from', p.nick, 'from_id', r.player_id, 'res', r.res, 'q', r.q, 'a', r.a,
        'status', r.status, 'done_by', r.done_by, 'done_at', r.done_at, 'note', r.note) x
      from pingpong_res_reports r join pingpong_players p on p.id = r.player_id
      where not coalesce(p_open_only, true) or r.status = 'open' order by r.id desc limit 200) q), '[]'::json));
end $$;
create or replace function public.pingpong_admin_res_switch(p_token text, p_on boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); old boolean;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if p_on is null then return json_build_object('status', 'bad'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select is_on into old from pingpong_res_config where id = 1 for update;
  update pingpong_res_config set is_on = p_on where id = 1;
  perform pingpong__admin_write(a.name, 'res_switch', null, jsonb_build_object('ai_on', old), jsonb_build_object('ai_on', p_on), p_reason);
  return json_build_object('status', 'ok');
end $$;
create or replace function public.pingpong_admin_res_done(p_token text, p_id bigint, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); r pingpong_res_reports; who text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into r from pingpong_res_reports where id = p_id for update;
  if r.id is null then return json_build_object('status', 'not_found'); end if;
  if r.status = 'done' then return json_build_object('status', 'already'); end if;
  update pingpong_res_reports set status = 'done', done_by = a.name, done_at = now(), note = left(btrim(p_reason), 200) where id = r.id;
  select nick into who from pingpong_players where id = r.player_id;
  perform pingpong__admin_write(a.name, 'res_done', who, jsonb_build_object('res_report', r.id, 'status', 'open'), jsonb_build_object('res_report', r.id, 'status', 'done'), p_reason);
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_res_me(text)', 'pingpong_res_agree(text)', 'pingpong_res_report(text, uuid, text, text)', 'pingpong_res_begin(text, text, text, numeric)', 'pingpong_res_end(text, uuid, numeric, text)',
    'pingpong_admin_res(text, boolean)', 'pingpong_admin_res_switch(text, boolean, text)', 'pingpong_admin_res_done(text, bigint, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 200' as done;
