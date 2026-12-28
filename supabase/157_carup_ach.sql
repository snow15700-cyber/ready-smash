-- 157 🚗 강화하시고, 출발! — 자동차 강화 업적 11개 (docs/dev/carup.md 5-5)
-- ⚠️ 현행 아님(P-06): pingpong_carup_enhance → 171번 (고칠 땐 그 번호 파일을)
--  · 업적 11개 (보상 ★20 / ★★50 / ★★★150코인, pingpong__ach_grant):
--      cu_lv5 ★ 5강 · cu_lv8 ★★ 8강 · cu_lv11 ★★★ 11강 · cu_lv13 ★★★ 13강 · cu_try100 ★★ 강화 100번
--      cu_streak5 ★★ 같은 차로 5번 연달아 성공 · cu_all5 ★★ 차 5대 모두 5강 이상 · cu_guard10 ★★ 보호권으로 10번 막기
--      cu_dent ★ 처음 찌그러짐 · cu_fix ★ 찌그러진 차 고치기 · cu_zero ★★ 6강 이상에서 한 번에 1강까지
--  · 강화할 때마다 서버가 강화 기록(pingpong_carup_log)과 지금 단계를 보고 판정 → 이미 해 둔 것도 다음에 한 번 강화하면 받음.
--  · pingpong_carup_enhance (155 기반): 판정·확률·부품·보호권은 그대로, 돌려주는 칸에 new(새 업적)·player만 더함.
--  · 여러 번 실행해도 됨 · 155 뒤에 실행 (155를 다시 실행하면 157도 다시).
--  · 확인: 마지막 줄 done = 'ok 157' · supabase/check_l01.sql 결과 0줄.

insert into public.pingpong_ach(id, grade) values
  ('cu_lv5', 1), ('cu_lv8', 2), ('cu_lv11', 3), ('cu_lv13', 3), ('cu_try100', 2), ('cu_streak5', 2),
  ('cu_all5', 2), ('cu_guard10', 2), ('cu_dent', 1), ('cu_fix', 1), ('cu_zero', 2)
on conflict (id) do update set grade = excluded.grade;

-- 지금까지의 강화 기록으로 깰 수 있는 업적 → 새로 깬 것 (화면·가짜 서버 규칙 = src/games/carup/rules.js carupAch)
create or replace function public.pingpong__carup_ach(p_player uuid, p_car text) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare
  n int; guard int; best int; dent boolean; fix boolean; zero boolean; streak boolean; cars int;
  ok text[] := array[]::text[];
begin
  select count(*), count(*) filter (where l.protected), coalesce(max(l.to_lv), 1),
         coalesce(bool_or(l.became_dented), false), coalesce(bool_or(l.recovered), false), coalesce(bool_or(l.from_lv >= 6 and l.to_lv = 1), false)
    into n, guard, best, dent, fix, zero
    from pingpong_carup_log l where l.player_id = p_player;
  select count(*) = 5 and coalesce(bool_and(t.ok), false) into streak
    from (select l.ok from pingpong_carup_log l where l.player_id = p_player and l.car_id = p_car order by l.id desc limit 5) t;
  select count(*) into cars from pingpong_carup_cars c where c.player_id = p_player and c.lv >= 5;
  if best >= 5   then ok := ok || 'cu_lv5'::text; end if;
  if best >= 8   then ok := ok || 'cu_lv8'::text; end if;
  if best >= 11  then ok := ok || 'cu_lv11'::text; end if;
  if best >= 13  then ok := ok || 'cu_lv13'::text; end if;
  if n >= 100    then ok := ok || 'cu_try100'::text; end if;
  if streak      then ok := ok || 'cu_streak5'::text; end if;
  if cars >= 5   then ok := ok || 'cu_all5'::text; end if;
  if guard >= 10 then ok := ok || 'cu_guard10'::text; end if;
  if dent        then ok := ok || 'cu_dent'::text; end if;
  if fix         then ok := ok || 'cu_fix'::text; end if;
  if zero        then ok := ok || 'cu_zero'::text; end if;
  return pingpong__ach_grant(p_player, ok);
end $$;
revoke all on function public.pingpong__carup_ach(uuid, text) from public, anon, authenticated;

-- 강화 (155의 것 + 업적)
create or replace function public.pingpong_carup_enhance(p_token text, p_car text, p_use_ticket boolean default false) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  w pingpong_carup_wallet;
  c pingpong_carup_cars;
  v_owned boolean;
  v_use boolean := coalesce(p_use_ticket, false);
  v_rate int;
  v_ok boolean;
  v_from int;
  v_to int;
  v_drop int;
  v_was_dented boolean;
  v_dented boolean;
  v_protected boolean;
  v_became_dented boolean;
  v_recovered boolean;
  v_parts int;
  v_tickets int;
  v_pity int;
  v_pity_ticket boolean := false;
  v_notify_ok boolean;
  v_notify_fail boolean;
  v_fresh text[]; -- 157: 새로 깬 업적
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_car is null or p_car not in ('roadster', 'suv', 'light', 'drift', 'time') then
    return json_build_object('status', 'bad');
  end if;
  -- 잠금 순서 고정: players → carup_wallet → carup_cars
  select * into pl from pingpong_players where id = pl.id for update;
  insert into pingpong_carup_wallet(player_id) values (pl.id) on conflict (player_id) do nothing;
  select * into w from pingpong_carup_wallet where player_id = pl.id for update;

  v_owned := (p_car = 'roadster') or exists (
    select 1 from pingpong_commute_save s where s.player_id = pl.id and p_car = any(s.cars)
  );
  if not v_owned then
    return json_build_object('status', 'not_owned');
  end if;

  insert into pingpong_carup_cars(player_id, car_id) values (pl.id, p_car) on conflict (player_id, car_id) do nothing;
  select * into c from pingpong_carup_cars where player_id = pl.id and car_id = p_car for update;

  if c.lv >= 13 then
    return json_build_object('status', 'max_lv', 'lv', c.lv);
  end if;
  if v_use and c.lv < 5 then
    return json_build_object('status', 'bad_protect');
  end if;
  if v_use and w.tickets < 1 then
    return json_build_object('status', 'no_ticket', 'tickets', w.tickets);
  end if;
  if w.parts < 5 then
    return json_build_object('status', 'no_parts', 'need', 5, 'parts', w.parts);
  end if;

  v_rate := case c.lv
    when 1  then 100
    when 2  then 81
    when 3  then 64
    when 4  then 50
    when 5  then 26
    when 6  then 15
    when 7  then 7
    when 8  then 5
    when 9  then 4
    when 10 then 3
    when 11 then 2
    when 12 then 1
    else 0
  end;
  v_ok := (v_rate >= 100) or (random() * 100.0 < v_rate);

  v_from := c.lv;
  v_was_dented := c.dented;
  if v_ok then
    v_to := v_from + 1;
    v_protected := false;
    v_dented := false;
    v_became_dented := false;
    v_recovered := v_was_dented;
  elsif v_use then
    v_to := v_from;
    v_protected := true;
    v_dented := v_was_dented;
    v_became_dented := false;
    v_recovered := false;
  else
    v_to := pingpong__carup_pick_drop(v_from, random() * 100.0);
    v_protected := false;
    v_became_dented := (v_from - v_to) >= 3;
    v_dented := v_was_dented or v_became_dented;
    v_recovered := false;
  end if;
  v_drop := greatest(0, v_from - v_to);

  update pingpong_carup_cars
     set lv = v_to,
         dented = v_dented,
         achieved_at = case when v_to <> v_from then now() else achieved_at end,
         updated_at = now()
   where player_id = pl.id and car_id = p_car;

  v_parts := w.parts - 5;
  v_tickets := w.tickets - case when v_use then 1 else 0 end;
  if not v_use then
    v_pity := w.pity + 1;
    if v_pity >= 5 then
      v_pity := 0;
      v_tickets := v_tickets + 1;
      v_pity_ticket := true;
    end if;
  else
    v_pity := w.pity;
    v_pity_ticket := false;
  end if;
  update pingpong_carup_wallet
     set parts = v_parts,
         tickets = v_tickets,
         pity = v_pity,
         updated_at = now()
   where player_id = pl.id;

  insert into pingpong_carup_log(player_id, car_id, from_lv, to_lv, ok, protected, used_ticket, became_dented, recovered)
    values (pl.id, p_car, v_from, v_to, v_ok, v_protected, v_use, v_became_dented, v_recovered);

  v_fresh := pingpong__carup_ach(pl.id, p_car);          -- 157: 업적(코인도 여기서 더해짐) → 코인을 다시 읽음
  select * into pl from pingpong_players where id = pl.id;

  v_notify_ok := v_ok and v_to >= 8;
  v_notify_fail := (not v_ok) and (not v_protected) and v_from >= 6 and v_drop >= 3;

  return (jsonb_build_object(
    'status', 'ok',
    'car_id', p_car,
    'ok', v_ok,
    'from_lv', v_from,
    'to_lv', v_to,
    'drop', v_drop,
    'protected', v_protected,
    'used_ticket', v_use,
    'dented', v_dented,
    'became_dented', v_became_dented,
    'recovered', v_recovered,
    'pity_ticket', v_pity_ticket,
    'notify_success', v_notify_ok,
    'notify_fail', v_notify_fail,
    'coins', pl.coins,
    'player', pingpong__player_json(pl),
    'new', pingpong__cm_new(v_fresh)
  ) || pingpong__carup_state_json(pl.id)::jsonb)::json;
end $$;
revoke all on function public.pingpong_carup_enhance(text, text, boolean) from public;
grant execute on function public.pingpong_carup_enhance(text, text, boolean) to anon, authenticated;

select 'ok 157' as done;
