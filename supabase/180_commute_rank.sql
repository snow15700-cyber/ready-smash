-- 준비하시고, 스매시! — 180: 🚗 09시 순위 하나로 · 이번 주 순위 · 차 정가 (docs/dev/commute/endless.md 3-6, 사용자 확정 12/29)
-- ⚠️ 현행 아님(P-06): pingpong_commute_finish → 181번 / pingpong_my_ranks → 187번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 172·174·177·178 뒤에 실행.
--
--  · 순위 하나: 길마다 한 사람 한 줄, 가장 멀리 간 초. 60초를 넘겼든 못 넘겼든 같은 표에 섞여 보임
--      저장은 전처럼 두 표(pingpong_commute_fame = 60초부터 · _top = 60초 전) — 옛 화면(main)과 09시 이사(57)가 그대로 돌게. 읽을 때 합침
--      60초를 넘기면 이름을 따로 안 적어도 닉네임으로 저절로 올라감
--  · 이번 주 순위: 새 표 pingpong_commute_week (월요일 0시부터 새로, 한국 시간)
--  · pingpong_commute_rank(토큰 또는 null, 길, 이번 주?) → rows 100줄 · total · secs(남의 초 1000개까지, 달리는 중 'n위' 계산) · me(순위·초·바로 위 사람)
--  · pingpong_commute_buy_car(토큰, 차) → ok | owned | coins | bad : 정가 SUV 300 · 해치백 350 · 드리프트 400 · 타임 500 (규칙 = rules.js CM_CAR_PRICE)
--      옛 뽑기 pingpong_commute_gacha는 main 화면이 아직 써서 그대로 둠
--  · pingpong_commute_finish(172 기반): 끝없이 달린 판이 60초를 못 넘겨도 최고 기록·순위에 · 이번 주 최고
--  · pingpong_my_ranks(116 기반): 광장 '내 순위'에 새 순위(cm) 칸 더함
--  · 맨 아래: 지금까지의 판(pingpong_commute_runs, 서버가 확인한 것)으로 빠진 순위 채우기

create table if not exists public.pingpong_commute_week (
  week      date not null,          -- 그 주 월요일 (한국 날짜)
  course    text not null,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  secs      numeric(7,1) not null,
  car       text,
  at        timestamptz not null default now(),
  primary key (week, course, player_id)
);
alter table public.pingpong_commute_week enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_week from anon, authenticated;

create or replace function public.pingpong__cm_week() returns date
language sql stable set search_path = public as $$
  select date_trunc('week', now() at time zone 'Asia/Seoul')::date
$$;
revoke all on function public.pingpong__cm_week() from public, anon, authenticated;

-- 순위를 새로 시작한 때 (182가 적음, 아직이면 처음부터 다 셈). 네온은 안 비움
create or replace function public.pingpong__cm_since(p_course text) returns timestamptz
language sql stable security definer set search_path = public, extensions as $$
  select case when p_course = 'gaiden' then '-infinity' else coalesce((select value from pingpong_config where key = 'cm_since')::timestamptz, '-infinity') end
$$;
revoke all on function public.pingpong__cm_since(text) from public, anon, authenticated;

create or replace function public.pingpong__cm_ranks(p_course text, p_week boolean)
returns table(rank int, player_id uuid, name text, tag text, secs numeric, car text, at timestamptz, title text, title_x text)
language sql stable security definer set search_path = public, extensions as $$
  with a as (
    select f.player_id, f.old_nick, f.old_tag, coalesce(f.endless_best, 60) as secs, f.car, coalesce(f.endless_at, f.cleared_at) as at
      from pingpong_commute_fame f where f.course = p_course and not p_week
    union all
    select t.player_id, t.old_nick, t.old_tag, t.secs, t.car, t.at from pingpong_commute_top t
      where t.course = p_course and not p_week
        and not exists (select 1 from pingpong_commute_fame f where f.course = p_course and (f.player_id = t.player_id or f.old_dev = t.old_dev))
    union all
    select w.player_id, null, null, w.secs, w.car, w.at from pingpong_commute_week w
      where p_week and w.week = pingpong__cm_week() and w.course = p_course
  )
  select rank() over (order by a.secs desc)::int, a.player_id, coalesce(p.nick, a.old_nick), a.old_tag, a.secs, a.car, a.at,
         p.title, case when p.title = 'nemesis' then p.ach_n->>'nemesis' end
    from a left join pingpong_players p on p.id = a.player_id
$$;
revoke all on function public.pingpong__cm_ranks(text, boolean) from public, anon, authenticated;

create or replace function public.pingpong_commute_rank(p_token text, p_course text, p_week boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  wk boolean := coalesce(p_week, false);
begin
  if p_course is null or p_course not in ('morning', 'evening', 'night', 'gaiden') then return json_build_object('status', 'bad'); end if;
  return (with r as materialized (select * from pingpong__cm_ranks(p_course, wk)), m as (select * from r where me is not null and r.player_id = me)
    select json_build_object('status', 'ok', 'course', p_course, 'week', wk,
      'rows', coalesce((select json_agg(x order by x.secs desc, x.at) from (
          select r.rank, r.name, r.tag, r.secs, r.car, r.at, (me is not null and r.player_id is not distinct from me) as me, r.title, r.title_x
            from r order by r.secs desc, r.at limit 100) x), '[]'::json),
      'total', (select count(*) from r),
      'secs', coalesce((select json_agg(y.secs order by y.secs desc) from (
          select r.secs from r where me is null or r.player_id is distinct from me order by r.secs desc limit 1000) y), '[]'::json),
      'me', (select json_build_object('rank', m.rank, 'secs', m.secs,
          'up', (select json_build_object('name', u.name, 'secs', u.secs) from r u where u.secs > m.secs order by u.secs, u.at desc limit 1)) from m)));
end $$;
revoke all on function public.pingpong_commute_rank(text, text, boolean) from public;
grant execute on function public.pingpong_commute_rank(text, text, boolean) to anon, authenticated;

create or replace function public.pingpong_commute_buy_car(p_token text, p_car text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  v_price int := case p_car when 'suv' then 300 when 'light' then 350 when 'drift' then 400 when 'time' then 500 end;
  fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if v_price is null then return json_build_object('status', 'bad'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  if p_car = any(s.cars) then return json_build_object('status', 'owned', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  if pl.coins < v_price then return json_build_object('status', 'coins', 'price', v_price, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  update pingpong_players set coins = coins - v_price where id = pl.id;
  update pingpong_commute_save set cars = cars || p_car, updated_at = now() where player_id = pl.id returning * into s;
  fresh := pingpong__cm_ach(pl.id, null);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'car', p_car, 'price', v_price, 'ach', pingpong__cm_new(fresh), 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;
revoke all on function public.pingpong_commute_buy_car(text, text) from public;
grant execute on function public.pingpong_commute_buy_car(text, text) to anon, authenticated;

-- 판 끝 (172 기반)
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  bp int;
  cb int := 0; car_coin int := 0; p_base int := 0; p_raw int := 0; cp int := 0; -- 155
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;
  prev numeric;
  rec boolean := false;
  extra text[] := array[]::text[];
  fresh text[];
  top_new boolean := false;
  fame_up boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  sv := pingpong__cm_save(pl.id);
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'course', r.course, 'mode', r.mode,
      'car_bonus_pct', 0, 'car_coins', 0, 'car_parts', 0,
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor((case when r.mode = 'endless' then s else least(s, 60) end) / 1.5)::int;   -- 107: 1.5초에 1코인 (일반 60초 = 40)
  if r.car in ('roadster', 'sleigh') then base := floor(base * 1.2)::int; end if;   -- 83: 루돌프 눈썰매도 +20%
  cb := pingpong__carup_bonus_pct(pl.id, r.car);   -- 155: 강화 덤(동 +5 · 은 +10 · 금 +15 · 백금 +20, 찌그러지면 0)
  car_coin := case when cb > 0 and base > 0 then (base * cb + 99) / 100 else 0 end;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  bp := pingpong__boost_pct(now());
  raw := base + (base * bp + 99) / 100 + car_coin;
  give := raw;   -- 172: 하루 한도 없음
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
  p_base := least(floor((case when r.mode = 'endless' then s else least(s, 60) end) / 3)::int, 60);   -- 158: 3초에 1부품 (일반 60초 = 20 · 무한 3분 = 60까지) + 강화 덤
  p_raw := p_base + case when cb > 0 and p_base > 0 then (p_base * cb + 99) / 100 else 0 end;
  cp := pingpong__carup_grant_parts(pl.id, p_raw, 'commute');
  j  := least(greatest(coalesce((p_stat->>'j')::int, 0), 0), 3);
  sl := case when r.car = 'time' then least(greatest(coalesce((p_stat->>'sl')::int, 0), 0), 2) else 0 end;
  q  := least(greatest(coalesce((p_stat->>'q')::int, 0), 0), 1 + floor(s / 3)::int, 60);
  pt := case when r.mode = 'endless' then s else least(s, 60) end;
  first_clear := s >= 60 and not (r.course = any(sv.clears));
  prev := coalesce((sv.eb->>r.course)::numeric, 0);
  rec := r.mode = 'endless' and s >= 60 and s > prev;
  update pingpong_commute_save set
    jumps = jumps + j, slows = slows + sl, quotes = least(quotes + q, 999),
    ee = ee + case when r.course = 'evening' and r.mode = 'endless' then 1 else 0 end,
    mclear = mclear or (r.course = 'morning' and s >= 60),
    pet_time = case when r.pet is not null and r.pet = any(pets)
      then jsonb_set(pet_time, array[r.pet], to_jsonb(round(coalesce((pet_time->>r.pet)::numeric, 0) + pt, 1))) else pet_time end,
    runs = runs + 1,
    clears = case when first_clear then clears || r.course else clears end,
    eb = case when rec then jsonb_set(eb, array[r.course], to_jsonb(s)) else eb end,
    best = case when least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  if s >= 0.1 and s < 60 then   -- 180: 끝없이 달리는 판도
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, now())
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  -- 180: 60초를 넘기면 이름을 따로 안 적어도 닉네임으로 저절로 · 이미 있으면 더 멀리 간 판일 때만
  if s >= 60 then
    insert into pingpong_commute_fame (course, player_id, fame_name, car, endless_best, endless_at, rename_until)
      values (r.course, pl.id, coalesce(pingpong__cm_fame_name(pl.nick), left(pl.nick, 10)), r.car,
              case when r.mode = 'endless' then s end, case when r.mode = 'endless' then now() end, now() + interval '30 minutes')
    on conflict (course, player_id) do update set endless_best = excluded.endless_best, endless_at = excluded.endless_at, car = excluded.car, rename_until = excluded.rename_until
      where excluded.endless_best is not null and coalesce(pingpong_commute_fame.endless_best, 0) < excluded.endless_best
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  -- 180: 이번 주 최고
  if s >= 0.1 then
    insert into pingpong_commute_week (week, course, player_id, secs, car, at) values (pingpong__cm_week(), r.course, pl.id, s, r.car, now())
    on conflict (week, course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_week.secs < excluded.secs;
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  if r.course = 'gaiden' and s >= 163.4 then extra := extra || 'cm_neon_lap'::text; end if;
  if r.course = 'gaiden' and s >= 436.8 then extra := extra || 'cm_neon_max'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', null, 'capped', false, 'boost', bp, 'base', base,
    'car_bonus_pct', cb, 'car_coins', car_coin, 'car_parts', cp,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- 광장 오른쪽 위 내 순위 (116 기반)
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

  -- 4. 180: 09시 순위 하나로 — 이번 주에 달렸으면 이번 주, 아니면 전체. 길 넷 중 가장 높은 것 ('commute'는 옛 화면용으로 그대로)
  select json_build_object('rank', x.rank, 'course', x.course, 'week', x.wk) into v_cm2 from (
    select c.course, w.wk, (select r.rank from pingpong__cm_ranks(c.course, w.wk) r where r.player_id = pl.id) as rank
      from unnest(array['gaiden', 'night', 'evening', 'morning']) with ordinality c(course, n), (values (true), (false)) w(wk)
      order by w.wk desc, 3 nulls last, c.n) x
    where x.rank is not null order by x.wk desc, x.rank limit 1;

  return json_build_object('status', 'ok', 'pingpong', v_pp, 'fish', v_fish, 'commute', v_cm, 'cm', v_cm2);
end $$;
revoke all on function public.pingpong_my_ranks(text) from public;
grant execute on function public.pingpong_my_ranks(text) to anon, authenticated;

-- ───────── 지금까지의 판으로 채우기 (더 좋을 때만이라 여러 번 실행해도 같음) ─────────
insert into public.pingpong_commute_week (week, course, player_id, secs, car, at)
  select distinct on (r.course, r.player_id) pingpong__cm_week(), r.course, r.player_id, r.secs, r.car, r.finished_at
    from public.pingpong_commute_runs r
   where r.finished_at >= (pingpong__cm_week()::timestamp at time zone 'Asia/Seoul') and not r.dropped and r.secs >= 0.1 and r.finished_at >= pingpong__cm_since(r.course)
   order by r.course, r.player_id, r.secs desc, r.finished_at
on conflict (week, course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
  where pingpong_commute_week.secs < excluded.secs;

insert into public.pingpong_commute_top (course, player_id, secs, car, at)
  select distinct on (r.course, r.player_id) r.course, r.player_id, r.secs, r.car, r.finished_at
    from public.pingpong_commute_runs r
   where r.finished_at is not null and not r.dropped and r.secs >= 0.1 and r.secs < 60 and r.finished_at >= pingpong__cm_since(r.course)
   order by r.course, r.player_id, r.secs desc, r.finished_at
on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
  where pingpong_commute_top.secs < excluded.secs;

-- 60초를 넘겼는데 명단에 이름을 안 적었던 회원
insert into public.pingpong_commute_fame (course, player_id, fame_name, car, cleared_at, endless_best, endless_at)
  select distinct on (r.course, r.player_id) r.course, r.player_id, coalesce(pingpong__cm_fame_name(p.nick), left(p.nick, 10)), r.car,
         min(r.finished_at) over (partition by r.course, r.player_id),
         case when r.mode = 'endless' then r.secs end, case when r.mode = 'endless' then r.finished_at end
    from public.pingpong_commute_runs r join public.pingpong_players p on p.id = r.player_id
   where r.finished_at is not null and not r.dropped and r.secs >= 60 and r.finished_at >= pingpong__cm_since(r.course)
   order by r.course, r.player_id, (case when r.mode = 'endless' then r.secs else 60 end) desc, r.finished_at
on conflict (course, player_id) do nothing;

-- 내 최고(첫 화면): 끝없이 달린 판이 60초를 못 넘긴 것도
update public.pingpong_commute_save s set best = s.best || t.b
  from (select player_id, jsonb_object_agg(course, b) as b from (
          select r.player_id, r.course, max(least(r.secs, 60)) as b from public.pingpong_commute_runs r
           where r.finished_at is not null and not r.dropped group by r.player_id, r.course) x
          join public.pingpong_commute_save v using (player_id)
         where x.b > coalesce((v.best->>x.course)::numeric, 0) group by player_id) t
 where t.player_id = s.player_id;

select 'ok 180' as done;
