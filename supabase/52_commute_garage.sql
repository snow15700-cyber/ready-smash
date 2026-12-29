-- 준비하시고, 스매시! — 52: 🚗 09시 차·반려동물을 탁구 계정에 (docs/dev/commute.md 6장 2-2, 사용자 확정 11/29)
-- ⚠️ 현행 아님(P-06): pingpong_commute_adopt → 53번 / pingpong__cm_json → 54번 / pingpong__cm_pet_price → 83번 / pingpong_commute_me → 172번 / pingpong_commute_gacha → 174번 / pingpong_commute_start → 178번 / pingpong_commute_finish → 181번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 51 다음에 실행 (51을 다시 실행했다면 52도 다시).
--
--  · 09시 크레딧은 없앰 → 차 뽑기·반려동물 입양은 탁구 코인으로 (값은 원래의 절반)
--      차 뽑기 25코인 (5대 중 하나, 같은 확률) · 이미 있는 차면 10코인 돌려받음
--      입양 (조건 달성 할인가 / 바로 입양가): 치즈냥 300/600 · 햄스터 190/375 · 토끼 190/375 · 앵무새 225/450 · 거북이 375/750 (웰시코기는 처음부터)
--  · 가진 차·반려동물·이름·함께 달린 시간·입양 조건 기록은 표 pingpong_commute_save (사람마다 한 줄)
--  · 입양 조건 기록은 판이 끝날 때 서버가 쌓음 (브라우저가 알려 주는 것은 판마다 상한):
--      점프 판당 3까지 · 감속(타임 컨트롤러만) 2까지 · 새로 본 대사 1 + 3초마다 1까지 · 퇴근길 무한모드 판 수·출근길 클리어는 서버 판 기록으로
--  · pingpong_commute_start에 '태운 반려동물'이 더해지고(함께 달린 시간), 가진 차인지 확인
--  · pingpong_commute_finish에 판 기록(p_stat)이 더해짐. 51의 옛 모양 함수는 새 함수를 부르게 바꿈
--  · 규칙은 src/games/commute/rules.js(로컬 가짜 서버도 씀)와 같게

create table if not exists public.pingpong_commute_save (
  player_id  uuid primary key references public.pingpong_players(id) on delete cascade,
  cars       text[] not null default array['roadster'],
  pets       text[] not null default array['corgi'],
  pet        text default 'corgi',                -- 태운 반려동물 (null = 없이 달리기)
  pet_names  jsonb not null default '{}'::jsonb,  -- 반려동물 → 지어 준 이름
  pet_time   jsonb not null default '{}'::jsonb,  -- 반려동물 → 함께 달린 초
  jumps      int not null default 0,              -- 🐰 토끼: 누적 점프 30
  slows      int not null default 0,              -- 🐢 거북이: 감속 20
  quotes     int not null default 0,              -- 🦜 앵무새: 서로 다른 대사 20
  ee         int not null default 0,              -- 🐹 햄스터: 퇴근길 무한모드 1판
  mclear     boolean not null default false,      -- 🐱 치즈냥: 출근길 클리어
  pulls      int not null default 0,              -- 뽑은 횟수
  updated_at timestamptz not null default now()
);
alter table public.pingpong_commute_save enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
alter table public.pingpong_commute_runs add column if not exists pet text;

-- 내 줄 (없으면 만듦)
create or replace function public.pingpong__cm_save(p_player uuid) returns public.pingpong_commute_save
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_commute_save;
begin
  insert into pingpong_commute_save (player_id) values (p_player) on conflict (player_id) do nothing;
  select * into s from pingpong_commute_save where player_id = p_player;
  return s;
end $$;
revoke all on function public.pingpong__cm_save(uuid) from public, anon, authenticated;

create or replace function public.pingpong__cm_json(s public.pingpong_commute_save) returns json
language sql stable as $$
  select json_build_object('cars', s.cars, 'pets', s.pets, 'pet', s.pet, 'names', s.pet_names, 'time', s.pet_time,
    'st', json_build_object('jumps', s.jumps, 'slows', s.slows, 'quotes', s.quotes, 'ee', s.ee, 'mclear', s.mclear))
$$;
revoke all on function public.pingpong__cm_json(public.pingpong_commute_save) from public, anon, authenticated;

-- 입양 값: 조건 달성이면 할인가, 아니면 바로 입양가 (null = 없는 반려동물)
create or replace function public.pingpong__cm_pet_price(s public.pingpong_commute_save, p_pet text) returns int
language sql stable as $$
  select case p_pet
    when 'cat'     then case when s.mclear       then 300 else 600 end
    when 'hamster' then case when s.ee >= 1      then 190 else 375 end
    when 'rabbit'  then case when s.jumps >= 30  then 190 else 375 end
    when 'parrot'  then case when s.quotes >= 20 then 225 else 450 end
    when 'turtle'  then case when s.slows >= 20  then 375 else 750 end
    else null end
$$;
revoke all on function public.pingpong__cm_pet_price(public.pingpong_commute_save, text) from public, anon, authenticated;

-- 판 시작 (51의 것 + 태운 반려동물 · 가진 차인지 확인)
create or replace function public.pingpong_commute_start(p_token text, p_course text, p_mode text, p_car text, p_pet text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night') or p_mode not in ('normal', 'endless')
     or p_car not in ('roadster', 'suv', 'light', 'drift', 'time') then
    return json_build_object('status', 'bad');
  end if;
  s := pingpong__cm_save(pl.id);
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
-- 51의 옛 모양 (반려동물 없이)
create or replace function public.pingpong_commute_start(p_token text, p_course text, p_mode text, p_car text) returns json
language sql security definer set search_path = public, extensions as $$
  select public.pingpong_commute_start(p_token, p_course, p_mode, p_car, null::text)
$$;

-- 판 끝 (51의 것 + 입양 조건 기록 · 함께 달린 시간)
-- p_stat = { j: 이번 판 점프, sl: 감속, q: 새로 본 대사 수 } — 판마다 상한
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  j int; sl int; q int; pt numeric;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  sv := pingpong__cm_save(pl.id);
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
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
  -- 52: 입양 조건 기록 (판마다 상한) · 함께 달린 시간
  j  := least(greatest(coalesce((p_stat->>'j')::int, 0), 0), 3);
  sl := case when r.car = 'time' then least(greatest(coalesce((p_stat->>'sl')::int, 0), 0), 2) else 0 end;
  q  := least(greatest(coalesce((p_stat->>'q')::int, 0), 0), 1 + floor(s / 3)::int, 60);
  pt := case when r.mode = 'endless' then s else least(s, 60) end;
  update pingpong_commute_save set
    jumps = jumps + j, slows = slows + sl, quotes = least(quotes + q, 999),
    ee = ee + case when r.course = 'evening' and r.mode = 'endless' then 1 else 0 end,
    mclear = mclear or (r.course = 'morning' and s >= 60),
    pet_time = case when r.pet is not null and r.pet = any(pets)
      then jsonb_set(pet_time, array[r.pet], to_jsonb(round(coalesce((pet_time->>r.pet)::numeric, 0) + pt, 1))) else pet_time end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', 1000, 'capped', give < raw or used + give >= 1000,
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;
-- 51의 옛 모양 (판 기록 없이)
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric) returns json
language sql security definer set search_path = public, extensions as $$
  select public.pingpong_commute_finish(p_token, p_run, p_secs, '{}'::jsonb)
$$;

-- 내 정보 (51의 것 + 차·반려동물)
create or replace function public.pingpong_commute_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'day_coins', case when pl.cm_day = today then pl.cm_day_coins else 0 end,
    'day_max', 1000, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(pingpong__cm_save(pl.id)));
end $$;

-- 차 뽑기 25코인 · 이미 있으면 10 돌려받음
create or replace function public.pingpong_commute_gacha(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  car text;
  is_new boolean;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  if cardinality(s.cars) >= 5 then return json_build_object('status', 'all', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  if pl.coins < 25 then return json_build_object('status', 'coins', 'price', 25, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  car := (array['roadster', 'suv', 'light', 'drift', 'time'])[1 + floor(random() * 5)::int];
  is_new := not (car = any(s.cars));
  update pingpong_players set coins = coins - 25 + case when is_new then 0 else 10 end where id = pl.id returning * into pl;
  update pingpong_commute_save set cars = case when is_new then cars || car else cars end, pulls = pulls + 1, updated_at = now()
    where player_id = pl.id returning * into s;
  return json_build_object('status', 'ok', 'car', car, 'new', is_new, 'refund', case when is_new then 0 else 10 end,
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;
revoke all on function public.pingpong_commute_gacha(text) from public;
grant execute on function public.pingpong_commute_gacha(text) to anon, authenticated;

-- 반려동물 입양 (값은 서버가 조건을 보고 정함) → 바로 태움
create or replace function public.pingpong_commute_adopt(p_token text, p_pet text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  price int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  price := pingpong__cm_pet_price(s, p_pet);
  if price is null then return json_build_object('status', 'bad'); end if;
  if p_pet = any(s.pets) then return json_build_object('status', 'owned', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  if pl.coins < price then return json_build_object('status', 'coins', 'price', price, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  update pingpong_players set coins = coins - price where id = pl.id returning * into pl;
  update pingpong_commute_save set pets = pets || p_pet, pet = p_pet, updated_at = now() where player_id = pl.id returning * into s;
  return json_build_object('status', 'ok', 'pet', p_pet, 'price', price, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;
revoke all on function public.pingpong_commute_adopt(text, text) from public;
grant execute on function public.pingpong_commute_adopt(text, text) to anon, authenticated;

-- 반려동물 태우기(p_do 'ride', p_pet null = 내리기) · 이름 짓기(p_do 'name', 한글·영문·숫자 2~10자)
create or replace function public.pingpong_commute_pet(p_token text, p_do text, p_pet text, p_name text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  nm text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  s := pingpong__cm_save(pl.id);
  if p_pet is not null and not (p_pet = any(s.pets)) then return json_build_object('status', 'not_owned', 'save', pingpong__cm_json(s)); end if;
  if p_do = 'ride' then
    update pingpong_commute_save set pet = p_pet, updated_at = now() where player_id = pl.id returning * into s;
  elsif p_do = 'name' and p_pet is not null then
    nm := left(regexp_replace(coalesce(p_name, ''), '[^0-9A-Za-z가-힣]', '', 'g'), 10);
    if char_length(nm) < 2 then return json_build_object('status', 'bad_name', 'save', pingpong__cm_json(s)); end if;
    update pingpong_commute_save set pet_names = jsonb_set(pet_names, array[p_pet], to_jsonb(nm)), updated_at = now()
      where player_id = pl.id returning * into s;
  else return json_build_object('status', 'bad'); end if;
  return json_build_object('status', 'ok', 'save', pingpong__cm_json(s));
end $$;
revoke all on function public.pingpong_commute_pet(text, text, text, text) from public;
grant execute on function public.pingpong_commute_pet(text, text, text, text) to anon, authenticated;
