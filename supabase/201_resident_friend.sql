-- 💛 201 주민이 나를 기억하고 친해지기 (docs/dev/residents.md 7-7) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 200 바로 뒤에. 200을 다시 실행하면 201도 다시.
--
-- 무엇:
--  · pingpong_res_friends 만난 날 수(하루에 한 번만 셈)·별명 · pingpong_res_memos 짧은 메모(주민마다 다섯 줄, 마지막 대화 뒤 60일이면 지움)
--  · 게임(회원 토큰): pingpong_res_friend — 보기·만남·별명·꺼냈음·한 줄 지우기·모두 잊기
--  · 서버 함수 api/resident.js만(서버 비밀): pingpong_res_memo — 대답 하나에 메모 하나
--  · 관리자: pingpong_admin_res_memos — 누구에게 메모가 있나 보기 · 한 사람 것 펴 보기(편 것은 바꾼 기록에 남음)
--  · 다시 만드는 함수: pingpong_res_me·_agree(메모를 적고 운영자도 볼 수 있다는 새 동의를 받은 사람만 '동의함') · pingpong_res_begin(아는 메모·만난 날 수를 같이 줌)
-- 기존 회원 정보·코인은 안 건드림. AI는 계속 꺼진 채. 계정을 지우면 메모·만난 날도 같이 지워짐.

alter table public.pingpong_res_agrees add column if not exists ver int not null default 1;
create table if not exists public.pingpong_res_friends (
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  res       text not null,
  days      int not null default 0,
  last_day  date,
  talk_at   timestamptz not null default now(),
  pet       text check (pet in ('', '에이스')),
  primary key (player_id, res)
);
create table if not exists public.pingpong_res_memos (
  id        bigserial primary key,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  res       text not null,
  turn_id   uuid not null unique,
  memo      text not null check (char_length(memo) between 1 and 30),
  line      text not null check (char_length(line) between 1 and 80),
  day_kst   date not null,
  told      boolean not null default false
);
create index if not exists pingpong_res_memos_player on public.pingpong_res_memos(player_id, res, id);
create index if not exists pingpong_res_friends_talk on public.pingpong_res_friends(talk_at);
alter table public.pingpong_res_friends enable row level security;
alter table public.pingpong_res_memos enable row level security;
revoke all on public.pingpong_res_friends, public.pingpong_res_memos from anon, authenticated;
revoke all on sequence public.pingpong_res_memos_id_seq from anon, authenticated;

-- ───────── 1. 안에서만 쓰는 것 ─────────
-- 마지막 대화 뒤 60일이 지난 메모 지우기 (만난 날 수·별명은 남음). 누구든 주민을 만나면 모두의 것을 정리함
create or replace function public.pingpong__res_forget_old() returns void
language sql security definer set search_path = public, extensions as $$
  delete from pingpong_res_memos m using pingpong_res_friends f where f.player_id = m.player_id and f.res = m.res and f.talk_at < now() - interval '60 days';
$$;
create or replace function public.pingpong__res_friends(p_player uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(json_object_agg(f.res, json_build_object('days', f.days, 'gap', (now() at time zone 'Asia/Seoul')::date - f.last_day, 'pet', f.pet,
    'memos', coalesce((select json_agg(json_build_object('id', m.id, 'memo', m.memo, 'line', m.line, 'told', m.told, 'old', m.day_kst < (now() at time zone 'Asia/Seoul')::date) order by m.id)
      from pingpong_res_memos m where m.player_id = f.player_id and m.res = f.res), '[]'::json))), '{}'::json)
  from pingpong_res_friends f where f.player_id = p_player;
$$;
revoke all on function public.pingpong__res_forget_old() from public, anon, authenticated;
revoke all on function public.pingpong__res_friends(uuid) from public, anon, authenticated;

-- ───────── 2. 게임 (회원 토큰) ─────────
create or replace function public.pingpong_res_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); today date := (now() at time zone 'Asia/Seoul')::date; b record;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into b from pingpong__res_budget(today);
  return json_build_object('status', 'ok',
    'on', (select is_on and secret_hash is not null from pingpong_res_config where id = 1) and b.used_today < b.today_cap,
    'agreed', exists (select 1 from pingpong_res_agrees where player_id = pl.id and ver >= 3),
    'left', greatest(30 - pingpong__res_used(pl.id, today), 0));
end $$;
create or replace function public.pingpong_res_agree(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  insert into pingpong_res_agrees(player_id, ver) values (pl.id, 3) on conflict (player_id) do update set ver = 3, at = now() where pingpong_res_agrees.ver < 3;
  return json_build_object('status', 'ok');
end $$;
-- p_act: me 보기 · meet 오늘 만남(하루 한 번만 셈) · pet 별명(p_val = 'yes'|'no', 만난 날 10일부터) · told 메모를 꺼냈음(p_val = 번호) · del 한 줄 지우기(p_val = 번호) · forget 모두 잊기
create or replace function public.pingpong_res_friend(p_token text, p_act text, p_res text default null, p_val text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); today date := (now() at time zone 'Asia/Seoul')::date; n bigint;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not in ('me', 'meet', 'pet', 'told', 'del', 'forget') then return json_build_object('status', 'bad'); end if;
  if p_act <> 'me' and (p_res is null or p_res not in ('caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet')) then return json_build_object('status', 'bad'); end if;
  if p_act in ('told', 'del') then
    if coalesce(p_val, '') !~ '^[0-9]{1,15}$' then return json_build_object('status', 'bad'); end if;
    n := p_val::bigint;
  end if;
  if p_act in ('me', 'meet') then perform pingpong__res_forget_old(); end if;
  if p_act = 'meet' then
    insert into pingpong_res_friends(player_id, res, days, last_day) values (pl.id, p_res, 1, today)
      on conflict (player_id, res) do update set days = pingpong_res_friends.days + 1, last_day = today where pingpong_res_friends.last_day is distinct from today;
  elsif p_act = 'pet' then
    if p_val is null or p_val not in ('yes', 'no') then return json_build_object('status', 'bad'); end if;
    update pingpong_res_friends set pet = case p_val when 'yes' then '에이스' else '' end where player_id = pl.id and res = p_res and days >= 10;
    if not found then return json_build_object('status', 'not_yet'); end if;
  elsif p_act = 'told' then
    update pingpong_res_memos set told = true where id = n and player_id = pl.id and res = p_res;
  elsif p_act = 'del' then
    delete from pingpong_res_memos where id = n and player_id = pl.id and res = p_res;
  elsif p_act = 'forget' then
    delete from pingpong_res_memos where player_id = pl.id and res = p_res;
    delete from pingpong_res_friends where player_id = pl.id and res = p_res;
  end if;
  return json_build_object('status', 'ok', 'friends', pingpong__res_friends(pl.id));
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
  if not exists (select 1 from pingpong_res_agrees where player_id = pl.id and ver >= 3) then return json_build_object('status', 'agree'); end if;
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
  perform pingpong__res_forget_old();
  insert into pingpong_res_friends(player_id, res, talk_at) values (pl.id, p_res, now()) on conflict (player_id, res) do update set talk_at = now();
  return json_build_object('status', 'ok', 'ticket', tid, 'left', 29 - used,
    'days', (select days from pingpong_res_friends where player_id = pl.id and res = p_res),
    'known', coalesce((select json_agg(m.memo order by m.id) from pingpong_res_memos m where m.player_id = pl.id and m.res = p_res), '[]'::json));
end $$;
-- 방금 한 대답에서 나온 메모 하나 (대답 하나에 한 번, 다섯 줄이 넘으면 오래된 것부터 지움)
create or replace function public.pingpong_res_memo(p_key text, p_ticket uuid, p_memo text, p_line text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t pingpong_res_turns; m text := btrim(coalesce(p_memo, '')); l text := btrim(coalesce(p_line, ''));
begin
  if not exists (select 1 from pingpong_res_config where id = 1 and secret_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex')) then return json_build_object('status', 'bad_key'); end if;
  select * into t from pingpong_res_turns where id = p_ticket and state = 'ok' and at > now() - interval '10 minutes';
  if t.id is null then return json_build_object('status', 'not_found'); end if;
  if char_length(m) not between 1 and 30 or char_length(l) not between 1 and 80 then return json_build_object('status', 'bad'); end if;
  if exists (select 1 from pingpong_res_memos where player_id = t.player_id and res = t.res and memo = m) then return json_build_object('status', 'already'); end if;
  insert into pingpong_res_memos(player_id, res, turn_id, memo, line, day_kst) values (t.player_id, t.res, t.id, m, l, t.day_kst) on conflict (turn_id) do nothing;
  delete from pingpong_res_memos where player_id = t.player_id and res = t.res
    and id not in (select id from pingpong_res_memos where player_id = t.player_id and res = t.res order by id desc limit 5);
  return json_build_object('status', 'ok');
end $$;

-- ───────── 4. 관리자 ─────────
-- p_player 없이 = 메모가 있는 사람 목록(글은 안 줌, p_find = 닉네임 일부) · p_player = 그 사람의 메모(누가 폈는지 기록)
create or replace function public.pingpong_admin_res_memos(p_token text, p_player uuid default null, p_find text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); who text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if p_player is null then
    return json_build_object('status', 'ok', 'rows', coalesce((select json_agg(x order by x.last desc) from (
      select p.id, p.nick, count(*) as n, max(f.talk_at) as last from pingpong_res_memos m join pingpong_players p on p.id = m.player_id
        join pingpong_res_friends f on f.player_id = m.player_id and f.res = m.res
      where coalesce(btrim(p_find), '') = '' or strpos(lower(p.nick), lower(btrim(p_find))) > 0 group by p.id, p.nick order by max(f.talk_at) desc limit 200) x), '[]'::json));
  end if;
  select nick into who from pingpong_players where id = p_player;
  if who is null then return json_build_object('status', 'not_found'); end if;
  perform pingpong__admin_write(a.name, 'res_memo_view', who, null, null, '주민의 기억 보기');
  return json_build_object('status', 'ok', 'nick', who, 'friends', pingpong__res_friends(p_player));
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_res_me(text)', 'pingpong_res_agree(text)', 'pingpong_res_begin(text, text, text, numeric)', 'pingpong_res_friend(text, text, text, text)', 'pingpong_res_memo(text, uuid, text, text)', 'pingpong_admin_res_memos(text, uuid, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 201' as done;
