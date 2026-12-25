-- 준비하시고, 스매시! — 53: 🚗 09시 업적·칭호 · 광장 소식 (docs/dev/commute.md 6장 2-3, 사용자 확정 11/29)
-- ⚠️ 현행 아님(P-06): pingpong__cm_ach → 83번 / pingpong_commute_finish → 158번 / pingpong_commute_gacha → 162번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 52 다음에 실행 (52를 다시 실행했다면 53도 다시).
--
--  · 업적 8개 (보상 ★20 / ★★50 / ★★★150코인, 11의 pingpong__ach_grant):
--      cm_morning ★ 첫 출근(출근길 클리어) · cm_evening ★★ 칼퇴(퇴근길 클리어) · cm_night ★★★ 무사히 출국(소풍길 클리어)
--      cm_endless ★★ 지각 대장(무한모드 120초) · cm_runs50 ★ 프로 출근러(50판) · cm_cars ★★ 차고 완성(차 5대)
--      cm_pets ★★★ 동물 농장(반려동물 6마리) · cm_quit3 ★ 입사 3초 퇴사(3초 안에 끝남)
--  · 판 끝(finish)이 알려 줌: first_clear(그 코스를 처음 클리어) · rec(무한모드 내 최고 기록을 깸) → 광장 모두에게 알림은 화면이 보냄
--  · pingpong_commute_today(): 전광판 '🚗 오늘의 출근왕' (오늘 한국 날짜에 가장 오래 버틴 판 1개)
--  · 저장 칸에 판 수(runs)·클리어한 코스(clears)·무한 최고 기록(eb) — 이미 한 판들은 판 기록표에서 한 번 채움

alter table public.pingpong_commute_save
  add column if not exists runs   int not null default 0,
  add column if not exists clears text[] not null default array[]::text[],
  add column if not exists eb     jsonb not null default '{}'::jsonb;

insert into public.pingpong_ach(id, grade) values
  ('cm_morning', 1), ('cm_evening', 2), ('cm_night', 3), ('cm_endless', 2),
  ('cm_runs50', 1), ('cm_cars', 2), ('cm_pets', 3), ('cm_quit3', 1)
on conflict (id) do update set grade = excluded.grade;

-- 이미 한 판들로 한 번 채우기 (여러 번 실행해도 같은 값)
update public.pingpong_commute_save s set
  runs = greatest(s.runs, (select count(*) from pingpong_commute_runs r where r.player_id = s.player_id and r.finished_at is not null)),
  clears = array(select distinct x from unnest(s.clears || coalesce((select array_agg(distinct r.course) from pingpong_commute_runs r
             where r.player_id = s.player_id and r.finished_at is not null and r.secs >= 60), array[]::text[])) x order by x),
  eb = s.eb || coalesce((select jsonb_object_agg(course, best) from (select r.course, max(r.secs) best from pingpong_commute_runs r
             where r.player_id = s.player_id and r.finished_at is not null and r.mode = 'endless' and r.secs >= 60 group by r.course) t
             where best > coalesce((s.eb->>course)::numeric, 0)), '{}'::jsonb);

-- 지금 저장 칸으로 깰 수 있는 업적 (판 하나에 달린 것은 p_extra로)
create or replace function public.pingpong__cm_ach(p_player uuid, p_extra text[]) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_commute_save; ok text[] := coalesce(p_extra, array[]::text[]);
begin
  select * into s from pingpong_commute_save where player_id = p_player;
  if s.player_id is null then return pingpong__ach_grant(p_player, ok); end if;
  if 'morning' = any(s.clears) then ok := ok || 'cm_morning'::text; end if;
  if 'evening' = any(s.clears) then ok := ok || 'cm_evening'::text; end if;
  if 'night'   = any(s.clears) then ok := ok || 'cm_night'::text; end if;
  if s.runs >= 50 then ok := ok || 'cm_runs50'::text; end if;
  if cardinality(s.cars) >= 5 then ok := ok || 'cm_cars'::text; end if;
  if cardinality(s.pets) >= 6 then ok := ok || 'cm_pets'::text; end if;
  return pingpong__ach_grant(p_player, ok);
end $$;
revoke all on function public.pingpong__cm_ach(uuid, text[]) from public, anon, authenticated;

create or replace function public.pingpong__cm_new(p_fresh text[]) returns json
language sql stable as $$
  select coalesce((select json_agg(json_build_object('id', x.id, 'coins', case x.grade when 1 then 20 when 2 then 50 else 150 end))
                   from pingpong_ach x where x.id = any(p_fresh)), '[]'::json)
$$;
revoke all on function public.pingpong__cm_new(text[]) from public, anon, authenticated;

-- 판 끝 (52의 것 + 판 수·클리어·무한 최고 기록 · 업적 · 광장 소식용 first_clear·rec)
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;  -- 53: 이 코스를 처음 클리어
  prev numeric;                  -- 53: 무한모드 전 최고 기록
  rec boolean := false;          -- 53: 무한모드 내 최고 기록을 깸
  extra text[] := array[]::text[];
  fresh text[];
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  sv := pingpong__cm_save(pl.id);
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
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
  -- 53: 처음 클리어 · 무한 최고 기록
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
    updated_at = now()
    where player_id = pl.id returning * into sv;
  -- 53: 업적 (판에 달린 것: 무한 120초 · 3초 안에 끝남)
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', 1000, 'capped', give < raw or used + give >= 1000,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- 차 뽑기 (52의 것 + 업적 '차고 완성')
create or replace function public.pingpong_commute_gacha(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  car text;
  is_new boolean;
  fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  if cardinality(s.cars) >= 5 then return json_build_object('status', 'all', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  if pl.coins < 25 then return json_build_object('status', 'coins', 'price', 25, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  car := (array['roadster', 'suv', 'light', 'drift', 'time'])[1 + floor(random() * 5)::int];
  is_new := not (car = any(s.cars));
  update pingpong_players set coins = coins - 25 + case when is_new then 0 else 10 end where id = pl.id;
  update pingpong_commute_save set cars = case when is_new then cars || car else cars end, pulls = pulls + 1, updated_at = now()
    where player_id = pl.id returning * into s;
  fresh := pingpong__cm_ach(pl.id, null);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'car', car, 'new', is_new, 'refund', case when is_new then 0 else 10 end,
    'ach', pingpong__cm_new(fresh), 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;

-- 입양 (52의 것 + 업적 '동물 농장')
create or replace function public.pingpong_commute_adopt(p_token text, p_pet text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  price int;
  fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  price := pingpong__cm_pet_price(s, p_pet);
  if price is null then return json_build_object('status', 'bad'); end if;
  if p_pet = any(s.pets) then return json_build_object('status', 'owned', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  if pl.coins < price then return json_build_object('status', 'coins', 'price', price, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  update pingpong_players set coins = coins - price where id = pl.id;
  update pingpong_commute_save set pets = pets || p_pet, pet = p_pet, updated_at = now() where player_id = pl.id returning * into s;
  fresh := pingpong__cm_ach(pl.id, null);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'pet', p_pet, 'price', price, 'ach', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;

-- 🚗 오늘의 출근왕 (전광판): 오늘(한국 날짜) 가장 오래 버틴 판 — 같으면 먼저 끝낸 사람. 로그인 없이
create or replace function public.pingpong_commute_today() returns json
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select json_build_object('nick', p.nick, 'course', r.course, 'mode', r.mode, 'secs', r.secs)
    from pingpong_commute_runs r join pingpong_players p on p.id = r.player_id
    where r.finished_at is not null and not r.dropped and r.secs > 0
      and r.finished_at >= ((now() at time zone 'Asia/Seoul')::date::timestamp at time zone 'Asia/Seoul')
    order by r.secs desc, r.finished_at asc limit 1), 'null'::json)
$$;
revoke all on function public.pingpong_commute_today() from public;
grant execute on function public.pingpong_commute_today() to anon, authenticated;
