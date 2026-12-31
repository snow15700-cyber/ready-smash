-- 🐋 다 같이 대어잡이 — 189: 🎣 혼자 출항하기 (연습) (docs/dev/bigfish.md 9장, 사용자 확정 12/31)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 172 다음에. (188 내용도 들어 있어서 188을 건너뛰고 이것만 실행해도 됨)
--  · 혼자 탄 배도 막 클리어·귀항·줄 끊김을 받아 줌 (전엔 'alone'으로 거절)
--  · 혼자 코인 = 귀항 80 · 130 · 220 (+ 크기 보너스 같음) · 2·3막에서 끊기면 앞 막 귀항값 80 · 130 · 1막에서 끊기면 20
--  · 막 클리어 업적·사장님 옷은 2명 이상만 · 명예의 전당·도감엔 혼자 배를 안 올림 (출항 업적·부품·미션은 셈)
--  · 혼자인지는 서버가 탄 사람 수(pingpong_bf_crew)로 정함. 2명 이상 배의 코인은 그대로. 표·지난 기록은 안 건드림

-- 그 배에 탄 사람 수 (손님도 셈)
create or replace function public.pingpong__bf_crew_n(p_voyage uuid) returns int
language sql stable security definer set search_path = public, extensions as $$
  select count(*)::int from pingpong_bf_crew where voyage_id = p_voyage
$$;
revoke all on function public.pingpong__bf_crew_n(uuid) from public, anon, authenticated;

-- 막 p_act을 들고 돌아온 값 (src/games/bigfish/coins.js bfHomeCoins와 같은 숫자)
create or replace function public.pingpong__bf_base(p_voyage uuid, p_act int) returns int
language sql stable security definer set search_path = public, extensions as $$
  select case when pingpong__bf_crew_n(p_voyage) < 2
    then case p_act when 1 then 80 when 2 then 130 else 220 end
    else case p_act when 1 then 120 when 2 then 180 else 320 end end
$$;
revoke all on function public.pingpong__bf_base(uuid, int) from public, anon, authenticated;

-- 🏆 막 클리어 (78 기반)
create or replace function public.pingpong_bf_clear(p_token text, p_voyage uuid, p_act int, p_cm int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
  lo int; hi int; c int;
  fresh text[] := array[]::text[];
  out jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act) then
    return json_build_object('status', 'done');
  end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'home');
  end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if prev is null then return json_build_object('status', 'order'); end if;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  if now() < v.started_at + make_interval(secs => case p_act when 1 then 25 when 2 then 55 else 95 end) then
    return json_build_object('status', 'too_fast');
  end if;
  lo := case p_act when 1 then 140 when 2 then 168 else 208 end;
  hi := case p_act when 1 then 7000 when 2 then 8400 else 10400 end;
  c := least(greatest(coalesce(p_cm, lo), lo), hi);
  insert into pingpong_bf_catches(voyage_id, player_id, act, cm) values (v.id, pl.id, p_act, c);
  -- 189: 막 클리어 업적·사장님 옷은 2명 이상 탄 배만
  if pingpong__bf_crew_n(v.id) >= 2 then fresh := pingpong__ach_grant(pl.id, array['bf_act' || p_act]); end if;
  out := pingpong__ach_json(pl.id, fresh)::jsonb || jsonb_build_object('cm', c);
  return out::json;
end $$;

-- 🏠 귀항 (160 기반)
create or replace function public.pingpong_bf_home(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c pingpong_bf_catches;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  if exists (select 1 from pingpong_bf_pay where voyage_id = p_voyage and player_id = pl.id and kind = 'lost') then
    return json_build_object('status', 'lost'); -- 줄이 끊겼다고 알린 배는 못 돌아옴
  end if;
  select * into c from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and home_at is not null;
  if c.voyage_id is null then
    if not exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act = p_act)
       or exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act > p_act) then
      return json_build_object('status', 'no_catch');
    end if;
    update pingpong_bf_catches set home_at = now() where voyage_id = p_voyage and player_id = pl.id and act = p_act returning * into c;
  end if;
  perform pingpong__bf_look_snap(p_voyage); -- 140 📸
  -- 160: 1막 80 → 120
  return pingpong__bf_pay(pl.id, p_voyage, 'home', c.act, pingpong__bf_base(p_voyage, c.act), pingpong__bf_bonus(c.act, c.cm));
end $$;

-- 💥 줄 끊김 (188 기반)
create or replace function public.pingpong_bf_lost(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
  c pingpong_bf_catches;   -- 188: 끊기기 전 마지막으로 잡은 물고기
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if exists (select 1 from pingpong_bf_pay where voyage_id = v.id and player_id = pl.id) then
    return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, 50, 0); -- 이미 받음 → 그 기록
  end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'home');
  end if;
  if (select count(*) from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act < p_act) <> p_act - 1
     or exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act >= p_act) then
    return json_build_object('status', 'order');
  end if;
  -- 막 하나는 실제로 진행돼야 함 (막 클리어와 같은 최소 시간)
  if now() < v.started_at + interval '25 seconds' then return json_build_object('status', 'too_fast'); end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  -- 188: 2·3막에서 끊기면 앞 막을 들고 돌아온 것과 같은 코인(1막 120 · 2막 180 + 크기 보너스, 160 pingpong_bf_home과 같은 숫자).
  --      home_at은 안 적음 → 명예의 전당·도감·기념사진·귀항 업적엔 안 남음
  if p_act > 1 then
    select * into c from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, pingpong__bf_base(v.id, c.act), pingpong__bf_bonus(c.act, c.cm));
  end if;
  if pingpong__bf_crew_n(v.id) < 2 then return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, 20, 0); end if; -- 189: 혼자는 1막에서 끊기면 20
  -- 160: 1막에서 끊기면 80. 출항한 지 2분 30초가 안 된 배는 50 (일부러 바로 끊기 막기)
  return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, case when now() - v.started_at >= interval '150 seconds' then 80 else 50 end, 0);
end $$;

-- 📏 크기 명예의 전당 위 10칸 (74 기반)
create or replace function public.pingpong_bf_fame(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
begin
  return (
    with f as ( -- 물고기 하나(배 하나) = 한 칸
      select c.voyage_id, max(c.cm) as cm, max(c.act) as act, min(c.home_at) as at,
             array_agg(p.nick order by k.joined_at, p.nick) as names,
             bool_or(c.player_id = pl.id) as me
      from pingpong_bf_catches c
      join pingpong_players p on p.id = c.player_id
      left join pingpong_bf_crew k on k.voyage_id = c.voyage_id and k.who = c.player_id::text
      where c.home_at is not null and pingpong__bf_crew_n(c.voyage_id) >= 2 -- 189: 혼자 출항(연습)은 뺌
      group by c.voyage_id
    ), r as (
      select f.*, rank() over (order by f.cm desc, f.at)::int as rank,
             (select count(*) from pingpong_bf_crew g where g.voyage_id = f.voyage_id and g.player_id is null)::int as guests
      from f
    )
    select json_build_object(
      'status', 'ok',
      'rows', coalesce((select json_agg(json_build_object('rank', rank, 'cm', cm, 'act', act, 'names', names, 'guests', guests, 'at', at, 'me', coalesce(me, false)) order by rank)
                          from (select * from r order by rank limit 10) t), '[]'::json),
      'me', (select json_build_object('rank', rank, 'cm', cm, 'act', act) from r where me order by rank limit 1))
  );
end $$;

-- 📏 위 100칸 (80 기반)
create or replace function public.pingpong_bf_fame_all(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
begin
  return (
    with f as ( -- 물고기 하나(배 하나) = 한 칸
      select c.voyage_id, max(c.cm) as cm, max(c.act) as act, min(c.home_at) as at,
             array_agg(p.nick order by k.joined_at, p.nick) as names,
             bool_or(c.player_id = pl.id) as me
      from pingpong_bf_catches c
      join pingpong_players p on p.id = c.player_id
      left join pingpong_bf_crew k on k.voyage_id = c.voyage_id and k.who = c.player_id::text
      where c.home_at is not null and pingpong__bf_crew_n(c.voyage_id) >= 2 -- 189: 혼자 출항(연습)은 뺌
      group by c.voyage_id
    ), r as (
      select f.*, rank() over (order by f.cm desc, f.at)::int as rank,
             (select count(*) from pingpong_bf_crew g where g.voyage_id = f.voyage_id and g.player_id is null)::int as guests
      from f
    )
    select json_build_object(
      'status', 'ok',
      'rows', coalesce((select json_agg(json_build_object('rank', rank, 'cm', cm, 'act', act, 'names', names, 'guests', guests, 'at', at, 'me', coalesce(me, false)) order by rank)
                          from (select * from r order by rank limit 100) t), '[]'::json),
      'me', (select json_build_object('rank', rank, 'cm', cm, 'act', act) from r where me order by rank limit 1))
  );
end $$;

-- 📖 도감 (110 기반)
create or replace function public.pingpong_fish_dex(p_token text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  return json_build_object('status', 'ok',
    'dex', coalesce((select json_agg(json_build_object('id', x.fish_id, 'n', x.n, 'best', x.best)) from pingpong_fish_dex x where x.player_id = pl.id), '[]'::json),
    'seen', coalesce((select json_agg(s.fish_id) from pingpong_fish_dex_seen s where s.player_id = pl.id
        and not exists (select 1 from pingpong_fish_dex x where x.player_id = s.player_id and x.fish_id = s.fish_id and x.n > 0)), '[]'::json),
    'records', coalesce((select json_agg(json_build_object('id', r.fish_id, 'nick', r.nick, 'cm', r.best)) from (
        select distinct on (x.fish_id) x.fish_id, p.nick, x.best
          from pingpong_fish_dex x join pingpong_players p on p.id = x.player_id join pingpong_fish f on f.id = x.fish_id
         where f.kind = 'fish' and x.best > 0
         order by x.fish_id, x.best desc, x.best_at) r), '[]'::json),
    'bigfish', coalesce((select json_agg(json_build_object('act', b.act, 'n', b.n, 'best', b.best) order by b.act) from (
        select c.act, count(*)::int as n, max(c.cm)::int as best
          from pingpong_bf_catches c where c.player_id = pl.id and c.home_at is not null and pingpong__bf_crew_n(c.voyage_id) >= 2 group by c.act) b), '[]'::json));
end $$;

revoke all on function public.pingpong_bf_clear(text, uuid, int, int) from public;
grant execute on function public.pingpong_bf_clear(text, uuid, int, int) to anon, authenticated;
revoke all on function public.pingpong_bf_home(text, uuid, int) from public;
grant execute on function public.pingpong_bf_home(text, uuid, int) to anon, authenticated;
revoke all on function public.pingpong_bf_lost(text, uuid, int) from public;
grant execute on function public.pingpong_bf_lost(text, uuid, int) to anon, authenticated;
revoke all on function public.pingpong_bf_fame(text) from public;
grant execute on function public.pingpong_bf_fame(text) to anon, authenticated;
revoke all on function public.pingpong_bf_fame_all(text) from public;
grant execute on function public.pingpong_bf_fame_all(text) to anon, authenticated;
revoke all on function public.pingpong_fish_dex(text) from public;
grant execute on function public.pingpong_fish_dex(text) to anon, authenticated;

select 'ok 189' as done;
