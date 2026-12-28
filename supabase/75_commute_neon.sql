-- 준비하시고, 스매시! — 75: 🌃 09시 새 코스 '네온 출근길'(코스 키 gaiden) 서버 연결 (docs/dev/commute/gaiden.md 3-10, 사용자 12/6)
-- ⚠️ 현행 아님(P-06): pingpong__cm_ach → 83번 / pingpong_commute_finish → 172번 / pingpong_commute_start → 178번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 74 다음에 (51~54가 먼저 실행돼 있어야 함).
--
--  · 판 시작: 'gaiden' 코스 받음 — 무한모드만, 출근길·퇴근길·소풍길 중 2개를 서버에서 클리어했어야 함(아니면 status 'locked')
--  · 판 끝: 코인·판 수·업적·무한 최고 기록·명예의 전당은 다른 코스와 같은 규칙(2초에 1코인·60초까지·하루 1000 · 60초 버티면 '클리어')
--      다른 점: 무한모드만 있으니 😭 아깝게 놓친 TOP 10 = 60초 전에 끝난 판 · 코스별 최고 기록(best)도 무한모드 판으로
--  · 랭킹(board)·명예의 전당 이름 남기기(fame_join)도 'gaiden' 받음
--  · 규칙은 src/games/commute/rules.js · src/localServer.js(로컬 가짜 서버)와 같게

-- 판 시작 (52의 것 + 75: 네온 출근길)
create or replace function public.pingpong_commute_start(p_token text, p_course text, p_mode text, p_car text, p_pet text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night', 'gaiden') or p_mode not in ('normal', 'endless')
     or p_car not in ('roadster', 'suv', 'light', 'drift', 'time') then
    return json_build_object('status', 'bad');
  end if;
  if p_course = 'gaiden' and p_mode <> 'endless' then return json_build_object('status', 'bad'); end if;   -- 75: 무한모드만
  s := pingpong__cm_save(pl.id);
  if p_course = 'gaiden' and (select count(*) from unnest(s.clears) c where c in ('morning', 'evening', 'night')) < 2 then
    return json_build_object('status', 'locked');   -- 75: 다른 코스 2개 클리어해야 열림
  end if;
  if not (p_car = any(s.cars)) then return json_build_object('status', 'not_owned'); end if;
  update pingpong_commute_runs set dropped = true where player_id = pl.id and finished_at is null and not dropped;
  insert into pingpong_commute_runs (player_id, course, mode, car, pet)
    values (pl.id, p_course, p_mode, p_car, case when p_pet = any(s.pets) then p_pet end) returning id into rid;
  delete from pingpong_commute_runs where player_id = pl.id and id in (
    select id from pingpong_commute_runs where player_id = pl.id order by started_at desc offset 300);
  return json_build_object('status', 'ok', 'run', rid);
end $$;
revoke all on function public.pingpong_commute_start(text, text, text, text, text) from public;
grant execute on function public.pingpong_commute_start(text, text, text, text, text) to anon, authenticated;

-- 판 끝 (54의 것 + 75: 네온 출근길 TOP 10·최고 기록)
-- 75: 네온 출근길 업적 3개 (사용자 확정 12/6 — 칭호도 사용자가 정함)
--   cm_neon ★ 네온 출근(60초 클리어) · cm_neon_lap ★★ 한 바퀴 더(곡 한 바퀴) · cm_neon_max ★★★ 네온 질주왕(곡 1.3배 구간)
insert into public.pingpong_ach(id, grade) values ('cm_neon', 1), ('cm_neon_lap', 2), ('cm_neon_max', 3)
on conflict (id) do update set grade = excluded.grade;

create or replace function public.pingpong__cm_ach(p_player uuid, p_extra text[]) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_commute_save; ok text[] := coalesce(p_extra, array[]::text[]);
begin
  select * into s from pingpong_commute_save where player_id = p_player;
  if s.player_id is null then return pingpong__ach_grant(p_player, ok); end if;
  if 'morning' = any(s.clears) then ok := ok || 'cm_morning'::text; end if;
  if 'evening' = any(s.clears) then ok := ok || 'cm_evening'::text; end if;
  if 'night'   = any(s.clears) then ok := ok || 'cm_night'::text; end if;
  if 'gaiden'  = any(s.clears) then ok := ok || 'cm_neon'::text; end if;  -- 75
  if s.runs >= 50 then ok := ok || 'cm_runs50'::text; end if;
  if cardinality(s.cars) >= 5 then ok := ok || 'cm_cars'::text; end if;
  if cardinality(s.pets) >= 6 then ok := ok || 'cm_pets'::text; end if;
  return pingpong__ach_grant(p_player, ok);
end $$;
revoke all on function public.pingpong__cm_ach(uuid, text[]) from public, anon, authenticated;

create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;
  prev numeric;
  rec boolean := false;
  extra text[] := array[]::text[];
  fresh text[];
  top_new boolean := false;      -- 54: TOP 10용 내 기록을 깸
  fame_up boolean := false;      -- 54: 명예의 전당 무한 기록이 바뀜
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  sv := pingpong__cm_save(pl.id);
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'course', r.course, 'mode', r.mode,
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor(least(s, 60) / 2)::int;
  if r.car = 'roadster' then base := floor(base * 1.2)::int; end if;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  raw := base;
  give := least(raw, greatest(1000 - used, 0));
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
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
    -- 54: 코스별 최고 기록 (일반 모드, 60초까지 · 75: 네온 출근길은 무한모드 판으로)
    best = case when (r.mode = 'normal' or r.course = 'gaiden') and least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  -- 54: 😭 아깝게 놓친 TOP 10 (일반 모드 · 0.1초 ~ 59.9초) — 내 줄을 더 좋을 때만 · 75: 네온 출근길은 무한모드만이라 60초 전에 끝난 판
  if (r.mode = 'normal' or r.course = 'gaiden') and s >= 0.1 and s < 60 then
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, now())
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  -- 54: 👑 명예의 전당 무한 기록 (이미 이름을 남긴 코스만, 더 좋을 때만) → 30분 동안 이름 바꾸기 가능
  if rec then
    update pingpong_commute_fame set endless_best = s, endless_at = now(), car = r.car, rename_until = now() + interval '30 minutes'
      where course = r.course and player_id = pl.id and coalesce(endless_best, 0) < s
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  -- 75: 네온 출근길 곡 바퀴 (곡 2바퀴째 = 163.4초 · 1.3배 4바퀴째 = 436.8초, gaiden.md 3-10)
  if r.course = 'gaiden' and s >= 163.4 then extra := extra || 'cm_neon_lap'::text; end if;
  if r.course = 'gaiden' and s >= 436.8 then extra := extra || 'cm_neon_max'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', 1000, 'capped', give < raw or used + give >= 1000,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- 👑 명예의 전당 이름 남기기 (54의 것 + 75: 'gaiden')
create or replace function public.pingpong_commute_fame_join(p_token text, p_course text, p_name text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  sv pingpong_commute_save;
  nm text := pingpong__cm_fame_name(p_name);
  first_at timestamptz; c text; eb numeric; eb_at timestamptz;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night', 'gaiden') then return json_build_object('status', 'bad'); end if;
  if nm is null then return json_build_object('status', 'bad_name'); end if;
  sv := pingpong__cm_save(pl.id);
  if not (p_course = any(sv.clears)) then return json_build_object('status', 'not_cleared'); end if;
  if exists (select 1 from pingpong_commute_fame where course = p_course and player_id = pl.id) then
    return json_build_object('status', 'exists');
  end if;
  select min(finished_at) into first_at from pingpong_commute_runs
    where player_id = pl.id and course = p_course and finished_at is not null and secs >= 60;
  select car into c from pingpong_commute_runs
    where player_id = pl.id and course = p_course and finished_at is not null and secs >= 60 order by finished_at desc limit 1;
  eb := nullif(coalesce((sv.eb->>p_course)::numeric, 0), 0);
  if eb is not null then
    select finished_at, car into eb_at, c from pingpong_commute_runs
      where player_id = pl.id and course = p_course and mode = 'endless' and finished_at is not null and secs = eb order by finished_at limit 1;
  end if;
  insert into pingpong_commute_fame (course, player_id, fame_name, car, cleared_at, endless_best, endless_at, rename_until)
    values (p_course, pl.id, nm, c, coalesce(first_at, now()), eb, case when eb is not null then coalesce(eb_at, now()) end, now() + interval '30 minutes')
    on conflict (course, player_id) do nothing;
  return json_build_object('status', 'ok', 'name', nm);
end $$;
revoke all on function public.pingpong_commute_fame_join(text, text, text) from public;
grant execute on function public.pingpong_commute_fame_join(text, text, text) to anon, authenticated;

-- 🏆 TOP 10 · 명예의 전당 · 내 순위 (54의 것 + 75: 'gaiden')
create or replace function public.pingpong_commute_board(p_token text, p_course text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  mt pingpong_commute_top;
  mf pingpong_commute_fame;
  sv pingpong_commute_save;
begin
  if p_course not in ('morning', 'evening', 'night', 'gaiden') then return json_build_object('status', 'bad'); end if;
  if me is not null then
    select * into mt from pingpong_commute_top where course = p_course and player_id = me;
    select * into mf from pingpong_commute_fame where course = p_course and player_id = me;
    select * into sv from pingpong_commute_save where player_id = me;
  end if;
  return json_build_object('status', 'ok', 'course', p_course,
    'top', coalesce((select json_agg(x order by x.rank, x.at) from (
        select rank() over (order by t.secs desc)::int as rank, coalesce(p.nick, t.old_nick) as name, t.old_tag as tag,
               t.player_id is null as old, t.secs, t.car, t.at, (me is not null and t.player_id = me) as me,
               p.title, case when p.title = 'nemesis' then p.ach_n->>'nemesis' end as title_x
        from pingpong_commute_top t left join pingpong_players p on p.id = t.player_id
        where t.course = p_course order by t.secs desc, t.at limit 10) x), '[]'::json),
    'fame', coalesce((select json_agg(x order by x.rank) from (
        select row_number() over (order by coalesce(f.endless_best, 60) desc, f.endless_at asc nulls last, f.cleared_at, f.id)::int as rank,
               f.fame_name, coalesce(p.nick, f.old_nick) as name, f.old_tag as tag, f.player_id is null as old, f.car,
               f.cleared_at, f.endless_best, f.endless_at, (me is not null and f.player_id = me) as me,
               p.title, case when p.title = 'nemesis' then p.ach_n->>'nemesis' end as title_x
        from pingpong_commute_fame f left join pingpong_players p on p.id = f.player_id
        where f.course = p_course order by rank limit 1000) x), '[]'::json),
    'top_total', (select count(*) from pingpong_commute_top where course = p_course),
    'me_top', case when mt.id is null then null else json_build_object('secs', mt.secs,
        'rank', (select count(*) + 1 from pingpong_commute_top t where t.course = p_course and t.secs > mt.secs)) end,
    'me_fame', case when mf.id is null then null else json_build_object('fame_name', mf.fame_name, 'endless_best', mf.endless_best,
        'rename', mf.rename_until > now()) end,
    'cleared', coalesce(p_course = any(sv.clears), false));
end $$;
revoke all on function public.pingpong_commute_board(text, text) from public;
grant execute on function public.pingpong_commute_board(text, text) to anon, authenticated;
