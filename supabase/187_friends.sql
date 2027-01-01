-- 준비하시고, 스매시! — 187: 👥 친구 + 🚗 09시 친구 순위 (docs/dev/commute/endless.md 3-12, 12/31 사용자 요청)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 180·181·182 뒤에 실행.
--
--  · 친구는 서로 받아들여야 됨: ① 닉네임으로 신청 → 상대가 받기 ② 초대 링크(번호 10글자)를 열어 [친구 되기]
--  · 표 둘(pingpong_friends · pingpong_friend_codes)은 잠금, 브라우저는 함수로만. 선수 번호는 밖으로 안 나감(닉네임만)
--  · pingpong_commute_friend_rank(토큰, 길): pingpong_commute_rank와 같은 모양, 나와 친구만 (전체 기간 최고)
--  · pingpong_my_ranks: 광장 '내 순위'의 09시를 이번 주 → 전체로
--  · 순위·기록·코인·이번 주 표는 안 지움. pingpong_commute_rank도 그대로(옛 화면·관리자 화면이 씀)

-- 두 사람에 한 줄 (a < b). by_id = 신청한 사람. state: ask 신청 중 · ok 친구 · no 거절하거나 끊음(by_id가 거절당한 쪽 → 다시 신청해도 조용히 안 감)
create table if not exists public.pingpong_friends (
  a     uuid not null references public.pingpong_players(id) on delete cascade,
  b     uuid not null references public.pingpong_players(id) on delete cascade,
  by_id uuid not null,
  state text not null default 'ask' check (state in ('ask', 'ok', 'no')),
  at    timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists pingpong_friends_b on public.pingpong_friends(b);
alter table public.pingpong_friends enable row level security;
revoke all on public.pingpong_friends from anon, authenticated;

create table if not exists public.pingpong_friend_codes (
  player_id uuid primary key references public.pingpong_players(id) on delete cascade,
  code      text not null unique
);
alter table public.pingpong_friend_codes enable row level security;
revoke all on public.pingpong_friend_codes from anon, authenticated;

-- 내 친구들 번호
create or replace function public.pingpong__friend_ids(p_id uuid) returns setof uuid
language sql stable security definer set search_path = public, extensions as $$
  select case when f.a = p_id then f.b else f.a end from pingpong_friends f where f.state = 'ok' and (f.a = p_id or f.b = p_id)
$$;
revoke all on function public.pingpong__friend_ids(uuid) from public, anon, authenticated;

-- 친구로 만들기 (한 사람에 100명까지). 돌려주는 값 = ok | full
create or replace function public.pingpong__friend_make(p_me uuid, p_you uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  if (select count(*) from pingpong__friend_ids(p_me)) >= 100 or (select count(*) from pingpong__friend_ids(p_you)) >= 100 then return 'full'; end if;
  insert into pingpong_friends (a, b, by_id, state) values (least(p_me, p_you), greatest(p_me, p_you), p_you, 'ok')
    on conflict (a, b) do update set state = 'ok', at = now();
  return 'ok';
end $$;
revoke all on function public.pingpong__friend_make(uuid, uuid) from public, anon, authenticated;

-- 내 초대 번호 · 친구 · 받은 신청 · 보낸 신청
create or replace function public.pingpong_friends(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  v_code text;
begin
  if me is null then return json_build_object('status', 'no_session'); end if;
  insert into pingpong_friend_codes (player_id, code) values (me, left(translate(encode(gen_random_bytes(15), 'base64'), '+/=', 'xyz'), 10)) on conflict (player_id) do nothing;
  select code into v_code from pingpong_friend_codes where player_id = me;
  return (with l as (select f.state, f.by_id, f.at, p.nick from pingpong_friends f join pingpong_players p on p.id = case when f.a = me then f.b else f.a end where f.a = me or f.b = me)
    select json_build_object('status', 'ok', 'code', v_code,
      'friends', coalesce((select json_agg(l.nick order by l.nick) from l where l.state = 'ok'), '[]'::json),
      'asks', coalesce((select json_agg(x.nick) from (select l.nick from l where l.state = 'ask' and l.by_id <> me order by l.at desc limit 50) x), '[]'::json),
      'sent', coalesce((select json_agg(l.nick order by l.at desc) from l where l.state = 'ask' and l.by_id = me), '[]'::json)));
end $$;
revoke all on function public.pingpong_friends(text) from public;
grant execute on function public.pingpong_friends(text) to anon, authenticated;

-- 닉네임으로 신청 → sent(보냄) | ok(상대도 신청해 둬서 바로 친구) | already | self | no_user | full | many(기다리는 신청 30개)
create or replace function public.pingpong_friend_ask(p_token text, p_nick text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  you uuid;
  f pingpong_friends;
begin
  if me is null then return json_build_object('status', 'no_session'); end if;
  perform 1 from pingpong_players where id = me for update;   -- 한 사람의 신청은 차례로 (한꺼번에 보내 30개를 넘기지 못하게)
  select id into you from pingpong_players where nick_key = pingpong__nick_key(p_nick);
  if you is null then return json_build_object('status', 'no_user'); end if;
  if you = me then return json_build_object('status', 'self'); end if;
  select * into f from pingpong_friends where a = least(me, you) and b = greatest(me, you) for update;
  if f.state = 'ok' then return json_build_object('status', 'already'); end if;
  if f.state = 'ask' and f.by_id = you then return json_build_object('status', pingpong__friend_make(me, you)); end if;
  if f.by_id = me then return json_build_object('status', 'sent'); end if;   -- 이미 보냈거나 거절당함 (거절은 안 알려 줌)
  if (select count(*) from pingpong_friends x where (x.a = me or x.b = me) and x.by_id = me and x.state = 'ask') >= 30 then return json_build_object('status', 'many'); end if;
  insert into pingpong_friends (a, b, by_id) values (least(me, you), greatest(me, you), me)
    on conflict (a, b) do update set by_id = excluded.by_id, state = 'ask', at = now() where pingpong_friends.state = 'no';
  return json_build_object('status', 'sent');
end $$;
revoke all on function public.pingpong_friend_ask(text, text) from public;
grant execute on function public.pingpong_friend_ask(text, text) to anon, authenticated;

-- 받은 신청에 답하기 → ok | no | full | none
create or replace function public.pingpong_friend_answer(p_token text, p_nick text, p_yes boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  you uuid;
begin
  if me is null then return json_build_object('status', 'no_session'); end if;
  select id into you from pingpong_players where nick_key = pingpong__nick_key(p_nick);
  perform 1 from pingpong_friends where a = least(me, you) and b = greatest(me, you) and state = 'ask' and by_id = you for update;
  if not found then return json_build_object('status', 'none'); end if;
  if coalesce(p_yes, false) then return json_build_object('status', pingpong__friend_make(me, you)); end if;
  update pingpong_friends set state = 'no', at = now() where a = least(me, you) and b = greatest(me, you);
  return json_build_object('status', 'no');
end $$;
revoke all on function public.pingpong_friend_answer(text, text, boolean) from public;
grant execute on function public.pingpong_friend_answer(text, text, boolean) to anon, authenticated;

-- 친구 끊기 · 보낸 신청 거두기 → ok | none
create or replace function public.pingpong_friend_drop(p_token text, p_nick text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  you uuid;
begin
  if me is null then return json_build_object('status', 'no_session'); end if;
  select id into you from pingpong_players where nick_key = pingpong__nick_key(p_nick);
  delete from pingpong_friends where a = least(me, you) and b = greatest(me, you) and state = 'ask' and by_id = me;
  if found then return json_build_object('status', 'ok'); end if;
  update pingpong_friends set state = 'no', by_id = you, at = now() where a = least(me, you) and b = greatest(me, you) and state = 'ok';
  return json_build_object('status', case when found then 'ok' else 'none' end);
end $$;
revoke all on function public.pingpong_friend_drop(text, text) from public;
grant execute on function public.pingpong_friend_drop(text, text) to anon, authenticated;

-- 초대 링크: p_add = false면 누구 것인지만(손님도) → peek + nick · true면 친구 되기 → ok | already | self | full | no(내가 끊겼거나 거절당함) | none
create or replace function public.pingpong_friend_code(p_token text, p_code text, p_add boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  you pingpong_players;
  f pingpong_friends;
  st text;
begin
  select p.* into you from pingpong_friend_codes c join pingpong_players p on p.id = c.player_id where c.code = p_code;
  if you.id is null then return json_build_object('status', 'none'); end if;
  if you.id = me then return json_build_object('status', 'self', 'nick', you.nick); end if;
  if me is not null then select * into f from pingpong_friends where a = least(me, you.id) and b = greatest(me, you.id) for update; end if;
  if f.state = 'ok' then return json_build_object('status', 'already', 'nick', you.nick); end if;
  if not coalesce(p_add, false) then return json_build_object('status', 'peek', 'nick', you.nick); end if;
  if me is null then return json_build_object('status', 'no_session'); end if;
  if f.state = 'no' and f.by_id = me then return json_build_object('status', 'no', 'nick', you.nick); end if;
  st := pingpong__friend_make(me, you.id);
  return json_build_object('status', st, 'nick', you.nick);
end $$;
revoke all on function public.pingpong_friend_code(text, text, boolean) from public;
grant execute on function public.pingpong_friend_code(text, text, boolean) to anon, authenticated;

-- 🚗 09시 친구 순위: 나 + 친구만, 가장 멀리 간 초. friends = 친구 수
create or replace function public.pingpong_commute_friend_rank(p_token text, p_course text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
begin
  if me is null then return json_build_object('status', 'no_session'); end if;
  if p_course is null or p_course not in ('morning', 'evening', 'night', 'gaiden') then return json_build_object('status', 'bad'); end if;
  return (with r as materialized (
      select c.player_id, c.name, c.tag, c.secs, c.car, c.at, c.title, c.title_x, (rank() over (order by c.secs desc))::int as rk
        from pingpong__cm_ranks(p_course, false) c where c.player_id = me or c.player_id in (select pingpong__friend_ids(me))),
      m as (select * from r where r.player_id = me)
    select json_build_object('status', 'ok', 'course', p_course, 'friends', (select count(*) from pingpong__friend_ids(me)),
      'rows', coalesce((select json_agg(json_build_object('rank', r.rk, 'name', r.name, 'tag', r.tag, 'secs', r.secs, 'car', r.car, 'at', r.at, 'me', r.player_id = me, 'title', r.title, 'title_x', r.title_x) order by r.secs desc, r.at) from r), '[]'::json),
      'total', (select count(*) from r),
      'secs', coalesce((select json_agg(r.secs order by r.secs desc) from r where r.player_id <> me), '[]'::json),
      'me', (select json_build_object('rank', m.rk, 'secs', m.secs,
          'up', (select json_build_object('name', u.name, 'secs', u.secs) from r u where u.secs > m.secs order by u.secs, u.at desc limit 1)) from m)));
end $$;
revoke all on function public.pingpong_commute_friend_rank(text, text) from public;
grant execute on function public.pingpong_commute_friend_rank(text, text) to anon, authenticated;

-- 광장 오른쪽 위 내 순위 (180 기반): 09시는 이번 주 없이 전체만 (cm.week는 늘 false, 옛 화면이 읽는 칸)
create or replace function public.pingpong_my_ranks(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_wins int;
  v_pp json := null;
  v_since timestamptz;
  v_fish_cm int;
  v_fish json := null;
  v_cm json := null;
  v_cm2 json := null;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;

  -- 1. 탁구 (1v1 + 2v2 총 승리 순위)
  v_wins := coalesce(pl.wins_1v1, 0) + coalesce(pl.wins_2v2, 0);
  if v_wins > 0 then
    v_pp := json_build_object(
      'rank', (select count(*)::int + 1 from pingpong_players where wins_1v1 + wins_2v2 > v_wins),
      'wins', v_wins
    );
  end if;

  -- 2. 낚시 이번 주 순위 (잡은 물고기 1마리 = 1칸, 내 가장 높은 순위)
  v_since := pingpong__fish_week_start();
  select max(cm) into v_fish_cm from pingpong_fish_log where player_id = pl.id and at >= v_since;
  if v_fish_cm is not null then
    v_fish := json_build_object(
      'rank', (select count(*)::int + 1 from pingpong_fish_log where at >= v_since and cm > v_fish_cm),
      'cm', v_fish_cm
    );
  end if;

  -- 3. 09시 순위: 명예의 전당(60초 클리어) 우선, 없으면 아깝게 놓친 TOP 10
  --    4개 맵 중 순위가 가장 높은 맵 (동률이면 상위 맵: 네온 > 소풍 > 퇴근 > 출근)
  with f as (
    select course, player_id,
           row_number() over (partition by course order by coalesce(endless_best, 60) desc, endless_at asc nulls last, cleared_at, id)::int as rank
    from pingpong_commute_fame
    where course in ('morning', 'evening', 'night', 'gaiden')
  )
  select json_build_object('rank', f.rank, 'course', f.course, 'kind', 'fame')
    into v_cm
  from f
  where f.player_id = pl.id
  order by f.rank asc, array_position(array['gaiden', 'night', 'evening', 'morning'], f.course) asc
  limit 1;

  if v_cm is null then
    with t as (
      select course, player_id,
             rank() over (partition by course order by secs desc)::int as rank
      from pingpong_commute_top
      where course in ('morning', 'evening', 'night', 'gaiden')
    )
    select json_build_object('rank', t.rank, 'course', t.course, 'kind', 'top')
      into v_cm
    from t
    where t.player_id = pl.id
    order by t.rank asc, array_position(array['gaiden', 'night', 'evening', 'morning'], t.course) asc
    limit 1;
  end if;

  -- 4. 09시 순위: 길 넷 중 가장 높은 것 (전체)
  select json_build_object('rank', x.rank, 'course', x.course, 'week', false) into v_cm2 from (
    select c.course, c.n, (select r.rank from pingpong__cm_ranks(c.course, false) r where r.player_id = pl.id) as rank
      from unnest(array['gaiden', 'night', 'evening', 'morning']) with ordinality c(course, n)) x
    where x.rank is not null order by x.rank, x.n limit 1;

  return json_build_object('status', 'ok', 'pingpong', v_pp, 'fish', v_fish, 'commute', v_cm, 'cm', v_cm2);
end $$;
revoke all on function public.pingpong_my_ranks(text) from public;
grant execute on function public.pingpong_my_ranks(text) to anon, authenticated;

select 'ok 187' as done;
