-- 준비하시고, 스매시! — 83: 🎄 연말 5단계 09시 루돌프 눈썰매(sleigh) + 반려동물 루돌프(rudolph)
-- ⚠️ 현행 아님(P-06): pingpong_commute_finish → 172번 / pingpong_commute_gacha → 174번 / pingpong_commute_start → 178번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. (75·77·81 다음에)
--
--  · 차량 'sleigh'(루돌프 눈썰매):
--    - 판 시작(start)에서 허용 · 판 끝(finish)에서 로드스터와 동일하게 탁구 코인 +20% 보너스.
--    - 차 뽑기(gacha)에서는 제외(원래 5대만 뽑힘) · '다 모음' 체크와 cm_cars 업적도 원래 5대 기준.
--  · 반려동물 'rudolph'(루돌프):
--    - pingpong_items에 pool='xmas' and on_sale=true 인 항목이 있을 때만 입양 가능
--      (바로 입양 500코인 · 루돌프 눈썰매 보유 시 할인가 250코인).
--    - 이미 입양한 유저는 연말 종료 후에도 영구 보유·탑승 가능.
--    - cm_pets 업적('동물 농장')도 원래 6마리 기준으로 셈.
--  · 6단계(출석/소원 보상)에서 썰매를 지급할 때 쓸 내부 도우미 pingpong__cm_grant_sleigh 추가.

-- 1. 판 시작 (75 기반 + 'sleigh' 허용)
create or replace function public.pingpong_commute_start(p_token text, p_course text, p_mode text, p_car text, p_pet text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night', 'gaiden') or p_mode not in ('normal', 'endless')
     or p_car not in ('roadster', 'suv', 'light', 'drift', 'time', 'sleigh') then
    return json_build_object('status', 'bad');
  end if;
  if p_course = 'gaiden' and p_mode <> 'endless' then return json_build_object('status', 'bad'); end if;
  s := pingpong__cm_save(pl.id);
  if p_course = 'gaiden' and (select count(*) from unnest(s.clears) c where c in ('morning', 'evening', 'night')) < 2 then
    return json_build_object('status', 'locked');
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

-- 2. 반려동물 입양가 (52 기반 + 'rudolph' 연말 한정)
create or replace function public.pingpong__cm_pet_price(s public.pingpong_commute_save, p_pet text) returns int
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  v_xmas boolean;
begin
  case p_pet
    when 'cat'     then return case when s.mclear       then 300 else 600 end;
    when 'hamster' then return case when s.ee >= 1      then 190 else 375 end;
    when 'rabbit'  then return case when s.jumps >= 30  then 190 else 375 end;
    when 'parrot'  then return case when s.quotes >= 20 then 225 else 450 end;
    when 'turtle'  then return case when s.slows >= 20  then 375 else 750 end;
    when 'rudolph' then
      select exists (select 1 from pingpong_items where pool = 'xmas' and on_sale) into v_xmas;
      if not v_xmas then return null; end if;
      return case when 'sleigh' = any(s.cars) then 250 else 500 end;
    else return null;
  end case;
end $$;
revoke all on function public.pingpong__cm_pet_price(public.pingpong_commute_save, text) from public, anon, authenticated;

-- 3. 업적 판정 (75 기반 + 4-5 ⑤: 차고 완성은 원래 5대, 동물 농장은 원래 6마리 기준)
create or replace function public.pingpong__cm_ach(p_player uuid, p_extra text[]) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_commute_save; ok text[] := coalesce(p_extra, array[]::text[]);
begin
  select * into s from pingpong_commute_save where player_id = p_player;
  if s.player_id is null then return pingpong__ach_grant(p_player, ok); end if;
  if 'morning' = any(s.clears) then ok := ok || 'cm_morning'::text; end if;
  if 'evening' = any(s.clears) then ok := ok || 'cm_evening'::text; end if;
  if 'night'   = any(s.clears) then ok := ok || 'cm_night'::text; end if;
  if 'gaiden'  = any(s.clears) then ok := ok || 'cm_neon'::text; end if;
  if s.runs >= 50 then ok := ok || 'cm_runs50'::text; end if;
  if (select count(distinct c) from unnest(s.cars) c where c in ('roadster', 'suv', 'light', 'drift', 'time')) >= 5 then
    ok := ok || 'cm_cars'::text;
  end if;
  if (select count(distinct p) from unnest(s.pets) p where p in ('corgi', 'cat', 'hamster', 'rabbit', 'parrot', 'turtle')) >= 6 then
    ok := ok || 'cm_pets'::text;
  end if;
  return pingpong__ach_grant(p_player, ok);
end $$;
revoke all on function public.pingpong__cm_ach(uuid, text[]) from public, anon, authenticated;

-- 4. 차 뽑기 (53 기반 + 4-5 ⑤: 원래 5대 기준으로 다 모음 판정, 썰매 제외)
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
  if (select count(distinct c) from unnest(s.cars) c where c in ('roadster', 'suv', 'light', 'drift', 'time')) >= 5 then
    return json_build_object('status', 'all', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
  end if;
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
revoke all on function public.pingpong_commute_gacha(text) from public;
grant execute on function public.pingpong_commute_gacha(text) to anon, authenticated;

-- 5. 판 끝 (77 기반 + 'sleigh' 탁구 코인 +20% 보너스)
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  bp int; cap int;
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
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor((case when r.mode = 'endless' then s else least(s, 60) end) / 2)::int;
  if r.car in ('roadster', 'sleigh') then base := floor(base * 1.2)::int; end if;   -- 83: 루돌프 눈썰매도 +20%
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  bp := pingpong__boost_pct(now());
  cap := case when bp > 0 then 2500 else 1000 end;
  raw := base + (base * bp + 99) / 100;
  give := least(raw, greatest(cap - used, 0));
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
    best = case when (r.mode = 'normal' or r.course = 'gaiden') and least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  if (r.mode = 'normal' or r.course = 'gaiden') and s >= 0.1 and s < 60 then
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, now())
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  if rec then
    update pingpong_commute_fame set endless_best = s, endless_at = now(), car = r.car, rename_until = now() + interval '30 minutes'
      where course = r.course and player_id = pl.id and coalesce(endless_best, 0) < s
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  if r.course = 'gaiden' and s >= 163.4 then extra := extra || 'cm_neon_lap'::text; end if;
  if r.course = 'gaiden' and s >= 436.8 then extra := extra || 'cm_neon_max'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp, 'base', base,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- 6. 6단계(출석/소원 보상)용 내부 도우미: 루돌프 눈썰매 지급 (이미 보유 시 false)
create or replace function public.pingpong__cm_grant_sleigh(p_player uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_commute_save;
begin
  s := pingpong__cm_save(p_player);
  if 'sleigh' = any(s.cars) then return false; end if;
  update pingpong_commute_save set cars = cars || 'sleigh'::text, updated_at = now() where player_id = p_player;
  return true;
end $$;
revoke all on function public.pingpong__cm_grant_sleigh(uuid) from public, anon, authenticated;
