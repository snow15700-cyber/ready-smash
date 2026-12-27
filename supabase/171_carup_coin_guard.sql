-- 171 🚗 강화 보호권 → 코인 보호 (docs/dev/carup.md 5-8, 12/27 사용자 확정)
--  · 보호권·5번마다 1장·하루 3장 사기를 없애고, 5강부터 한 번 누를 때마다 코인을 내면 실패해도 단계가 그대로.
--    값(지금 단계): 5강 500 · 6강 600 · 7강 700 · 8강 800 · 9강 900 · 10강 1000 · 11강 1100 · 12강 1200 · 하루 12번까지 (성공해도 냄)
--  · 가진 보호권은 1장에 200코인으로 바꿔 줌 (여러 번 실행해도 한 번만: 바꾼 뒤엔 0장)
--  · pingpong_carup_enhance에 p_price(화면에 보인 값) 칸이 늘어남. 옛 화면(값을 안 보냄)에서 보호를 켜면 코인을 안 쓰고 거절.
--  · 확률·부품·찌그러짐·업적은 그대로. 157·158 뒤에 실행 (155·157·158을 다시 실행하면 171도 다시).
--  · ⚠️ main의 옛 강화 창에서는 보호를 못 쓰게 되므로, 새 화면이 main에 올라갈 때 같이 실행.
--  · 확인: 마지막 줄 done = 'ok 171'

alter table public.pingpong_carup_wallet add column if not exists protect_day date;
alter table public.pingpong_carup_wallet add column if not exists protect_used int not null default 0;

create or replace function public.pingpong__carup_state_json(p_player uuid) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  w pingpong_carup_wallet;
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_owned text[];
  v_cars json;
  v_recent json;
begin
  select * into w from pingpong_carup_wallet where player_id = p_player;
  select coalesce(s.cars, array['roadster']::text[]) into v_owned
    from pingpong_commute_save s where s.player_id = p_player;
  if v_owned is null then
    v_owned := array['roadster']::text[];
  end if;

  select coalesce(json_agg(
    json_build_object(
      'car_id', u.car_id,
      'lv', coalesce(c.lv, 1),
      'dented', coalesce(c.dented, false),
      'owned', (u.car_id = 'roadster' or u.car_id = any(v_owned)),
      'bonus_pct', case
        when coalesce(c.dented, false) then 0
        when coalesce(c.lv, 1) >= 11 then 20
        when coalesce(c.lv, 1) >= 8 then 15
        when coalesce(c.lv, 1) >= 5 then 10
        when coalesce(c.lv, 1) >= 3 then 5
        else 0
      end,
      'achieved_at', c.achieved_at
    ) order by u.ord
  ), '[]'::json)
  into v_cars
  from unnest(array['roadster', 'suv', 'light', 'drift', 'time']) with ordinality as u(car_id, ord)
  left join pingpong_carup_cars c on c.player_id = p_player and c.car_id = u.car_id;

  select coalesce(json_agg(
    json_build_object(
      'id', l.id,
      'car_id', l.car_id,
      'from_lv', l.from_lv,
      'to_lv', l.to_lv,
      'ok', l.ok,
      'protected', l.protected,
      'used_ticket', l.used_ticket,
      'became_dented', l.became_dented,
      'recovered', l.recovered,
      'at', l.at
    ) order by l.at desc, l.id desc
  ), '[]'::json)
  into v_recent
  from (
    select * from pingpong_carup_log
     where player_id = p_player
     order by at desc, id desc
     limit 15
  ) l;

  return json_build_object(
    'wallet', json_build_object(
      'parts', coalesce(w.parts, 0),
      'tickets', 0, 'pity', 0,   -- 171: 보호권 없음 (옛 화면이 읽는 칸만 남김)
      'pity_max', 5,
      'part_cost', 5,
      'day_parts', case when w.day = today then coalesce(w.day_parts, 0) else 0 end,
      'day_parts_max', 300,
      'day_other_parts', case when w.day = today then coalesce(w.day_other_parts, 0) else 0 end,
      'day_other_max', 300,   -- 158: 따로 한도 없음
      'ticket_bought', 3,
      'ticket_max', 3,
      'ticket_prices', json_build_array(200, 300, 500),
      'protect_costs', json_build_array(500, 600, 700, 800, 900, 1000, 1100, 1200),   -- 171: 5강 … 12강에서 한 번 보호하는 값
      'protect_used', case when w.protect_day = today then coalesce(w.protect_used, 0) else 0 end,
      'protect_max', 12
    ),
    'cars', v_cars,
    'top3', pingpong__carup_top3_json(),
    'recent', v_recent
  );
end $$;
revoke all on function public.pingpong__carup_state_json(uuid) from public, anon, authenticated;

-- 강화 (157의 것 + 코인 보호)
drop function if exists public.pingpong_carup_enhance(text, text, boolean);
create or replace function public.pingpong_carup_enhance(p_token text, p_car text, p_use_ticket boolean default false, p_price int default null) returns json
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
  v_cost int := 0;   -- 171: 이번 보호 값
  v_used int := 0;   -- 171: 오늘 보호한 번수
  today date := (now() at time zone 'Asia/Seoul')::date;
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
  v_used := case when w.protect_day = today then w.protect_used else 0 end;
  if v_use then
    if p_price is null then return json_build_object('status', 'no_ticket', 'tickets', 0); end if;   -- 옛 화면: 모르는 사이에 코인이 나가지 않게
    v_cost := (array[500, 600, 700, 800, 900, 1000, 1100, 1200])[c.lv - 4];
    if p_price <> v_cost then return json_build_object('status', 'price', 'price', v_cost); end if;   -- 화면에 보인 값과 다르면 안 함
    if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;
    if v_used >= 12 then return json_build_object('status', 'protect_limit', 'max', 12); end if;
  end if;
  if w.parts < 5 then
    return json_build_object('status', 'no_parts', 'need', 5, 'parts', w.parts);
  end if;
  if v_use and pl.coins < v_cost then
    return json_build_object('status', 'no_coins', 'price', v_cost, 'coins', pl.coins);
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
  if v_use then
    update pingpong_players set coins = coins - v_cost where id = pl.id;
  end if;
  update pingpong_carup_wallet
     set parts = v_parts,
         protect_day = case when v_use then today else protect_day end,
         protect_used = case when v_use then v_used + 1 else protect_used end,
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
    'pity_ticket', false,
    'cost', v_cost,
    'notify_success', v_notify_ok,
    'notify_fail', v_notify_fail,
    'coins', pl.coins,
    'player', pingpong__player_json(pl),
    'new', pingpong__cm_new(v_fresh)
  ) || pingpong__carup_state_json(pl.id)::jsonb)::json;
end $$;
revoke all on function public.pingpong_carup_enhance(text, text, boolean, int) from public;
grant execute on function public.pingpong_carup_enhance(text, text, boolean, int) to anon, authenticated;

-- 보호권 사기: 더 안 팖 (옛 화면에는 '오늘은 다 샀어요')
create or replace function public.pingpong_carup_buy_ticket(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'limit', 'bought', 3, 'max', 3);
end $$;
revoke all on function public.pingpong_carup_buy_ticket(text) from public;
grant execute on function public.pingpong_carup_buy_ticket(text) to anon, authenticated;

-- 가진 보호권 → 1장 200코인 (잠금 순서: players → carup_wallet)
do $$
declare r record; n int;
begin
  for r in select player_id from public.pingpong_carup_wallet where tickets > 0 or pity > 0 order by player_id loop
    perform 1 from public.pingpong_players where id = r.player_id for update;
    select tickets into n from public.pingpong_carup_wallet where player_id = r.player_id for update;
    update public.pingpong_carup_wallet set tickets = 0, pity = 0, updated_at = now() where player_id = r.player_id;
    if n > 0 then update public.pingpong_players set coins = coins + n * 200 where id = r.player_id; end if;
  end loop;
end $$;

select 'ok 171' as done;
