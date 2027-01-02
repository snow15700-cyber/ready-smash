-- 💛 201 주민과 친해지기 (docs/dev/residents.md 7-7) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 200 바로 뒤에. 200을 다시 실행하면 201도 다시.
-- ⚠️ 현행 아님(P-06): pingpong_res_friend·pingpong_res_begin·pingpong_res_box → 203번 (고칠 땐 그 번호 파일을)
--
-- 무엇:
--  · pingpong_res_friends 만난 날 수(하루에 한 번만 셈)·별명·box(주민이 기억하는 이야기 다섯 줄을 잠근 글자). 잠그고 푸는 것은 api/resident.js만, 열쇠는 Vercel에만 있음(DB에는 없음) → 표를 열어도 못 읽음. 마지막 대화 뒤 60일이면 지움
--  · 게임(회원 토큰): pingpong_res_friend — 보기·만남·별명·모두 잊기
--  · 서버 함수 api/resident.js만(서버 비밀): pingpong_res_box — 잠긴 기억 꺼내기·바꾸기
--  · 다시 만드는 함수: pingpong_res_me·_agree(메모를 잠가서 계정에 둔다는 새 동의를 받은 사람만 '동의함') · pingpong_res_begin(만난 날 수를 같이 줌)
--  · 지우는 것: 1/2에 잠깐 있던 이 파일의 첫 모양(메모를 안 잠그고 두던 표 pingpong_res_memos와 함수들). 이미 실행했어도 이걸 다시 실행하면 없어짐
-- 기존 회원 정보·코인은 안 건드림. AI는 계속 꺼진 채. 계정을 지우면 만난 날과 기억도 같이 지워짐.

drop function if exists public.pingpong_admin_res_memos(text, uuid, text);
drop function if exists public.pingpong_res_memo(text, uuid, text, text);
drop table if exists public.pingpong_res_memos;
drop function if exists public.pingpong__res_forget_old();

alter table public.pingpong_res_agrees add column if not exists ver int not null default 1;
create table if not exists public.pingpong_res_friends (
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  res       text not null,
  days      int not null default 0,
  last_day  date,
  pet       text check (pet in ('', '에이스')),
  primary key (player_id, res)
);
alter table public.pingpong_res_friends add column if not exists box text;
alter table public.pingpong_res_friends add column if not exists box_at timestamptz;
alter table public.pingpong_res_friends enable row level security;
revoke all on public.pingpong_res_friends from anon, authenticated;

-- ───────── 1. 안에서만 쓰는 것 ─────────
create or replace function public.pingpong__res_friends(p_player uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(json_object_agg(f.res, json_build_object('days', f.days, 'gap', (now() at time zone 'Asia/Seoul')::date - f.last_day, 'pet', f.pet, 'has', f.box is not null)), '{}'::json)
  from pingpong_res_friends f where f.player_id = p_player;
$$;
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
    'agreed', exists (select 1 from pingpong_res_agrees where player_id = pl.id and ver >= 4),
    'left', greatest(30 - pingpong__res_used(pl.id, today), 0));
end $$;
create or replace function public.pingpong_res_agree(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  insert into pingpong_res_agrees(player_id, ver) values (pl.id, 4) on conflict (player_id) do update set ver = 4, at = now() where pingpong_res_agrees.ver < 4;
  return json_build_object('status', 'ok');
end $$;
-- p_act: me 보기 · meet 오늘 만남(하루 한 번만 셈) · pet 별명(p_val = 'yes'|'no', 만난 날 10일부터) · forget 모두 잊기
create or replace function public.pingpong_res_friend(p_token text, p_act text, p_res text default null, p_val text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not in ('me', 'meet', 'pet', 'forget') then return json_build_object('status', 'bad'); end if;
  if p_act <> 'me' and (p_res is null or p_res not in ('caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet')) then return json_build_object('status', 'bad'); end if;
  if p_act = 'meet' then
    insert into pingpong_res_friends(player_id, res, days, last_day) values (pl.id, p_res, 1, today)
      on conflict (player_id, res) do update set days = pingpong_res_friends.days + 1, last_day = today where pingpong_res_friends.last_day is distinct from today;
  elsif p_act = 'pet' then
    if p_val is null or p_val not in ('yes', 'no') then return json_build_object('status', 'bad'); end if;
    update pingpong_res_friends set pet = case p_val when 'yes' then '에이스' else '' end where player_id = pl.id and res = p_res and days >= 10;
    if not found then return json_build_object('status', 'not_yet'); end if;
  elsif p_act = 'forget' then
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
  if not exists (select 1 from pingpong_res_agrees where player_id = pl.id and ver >= 4) then return json_build_object('status', 'agree'); end if;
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
  update pingpong_res_friends set box_at = now() where player_id = pl.id and res = p_res and box is not null;
  return json_build_object('status', 'ok', 'ticket', tid, 'left', 29 - used,
    'days', coalesce((select days from pingpong_res_friends where player_id = pl.id and res = p_res), 0));
end $$;
-- p_res 없이 = 이 사람의 잠긴 기억 모두(60일 지난 것은 지움) · p_res = 바꾸기(p_old = 아까 읽은 것과 같을 때만, 아니면 busy · p_new 없으면 비움)
create or replace function public.pingpong_res_box(p_key text, p_token text, p_res text default null, p_old text default null, p_new text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players;
begin
  if not exists (select 1 from pingpong_res_config where id = 1 and secret_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex')) then return json_build_object('status', 'bad_key'); end if;
  pl := pingpong__session_player(p_token);
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_res is null then
    update pingpong_res_friends set box = null, box_at = null where box_at < now() - interval '60 days';
    return json_build_object('status', 'ok', 'pid', pl.id, 'boxes', coalesce((select json_object_agg(res, box) from pingpong_res_friends where player_id = pl.id and box is not null), '{}'::json));
  end if;
  if p_res not in ('caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet') or length(coalesce(p_new, '')) > 8000 then return json_build_object('status', 'bad'); end if;
  if p_old is null then
    insert into pingpong_res_friends(player_id, res, box, box_at) values (pl.id, p_res, p_new, now())
      on conflict (player_id, res) do update set box = excluded.box, box_at = now() where pingpong_res_friends.box is null;
  else
    update pingpong_res_friends set box = p_new, box_at = now() where player_id = pl.id and res = p_res and box = p_old;
  end if;
  if not found then return json_build_object('status', 'busy'); end if;
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_res_me(text)', 'pingpong_res_agree(text)', 'pingpong_res_begin(text, text, text, numeric)', 'pingpong_res_friend(text, text, text, text)', 'pingpong_res_box(text, text, text, text, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 201' as done;
