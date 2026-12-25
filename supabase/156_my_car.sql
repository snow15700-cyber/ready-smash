-- 156 🚗 내 차 고르기를 집 없이도 (docs/dev/carup.md 5-2, 12/25 사용자): 광장 섬 전시대에서 고름 = 타고 다니는 차 · 전시대에 서는 차 · 집 옆 차고 차
--  · 고른 차 = pingpong_commute_save.ride (null = 예전에 집에서 고른 차 pingpong_home.car, 그것도 없으면 로드스터)
--      pingpong_home_get → car만 새 칸을 먼저 봄 (나머지는 150과 같음)
--      pingpong_home_car(p_token, p_car) → ok(car) | not_owned | bad | no_session (no_house 없어짐 · 가진 차만은 그대로)
--  코인·기록은 안 건드림. 여러 번 실행해도 됨. 150·155 다음에.

alter table public.pingpong_commute_save add column if not exists ride text;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home; v_ride text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  select ride into v_ride from pingpong_commute_save where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb),
    'car', coalesce(v_ride, h.car, 'roadster'), 'cats', to_json(coalesce(h.cats, '{}'::text[])),
    'win', h.win, 'wyaw', coalesce(h.wyaw, 0), 'dong', h.dong, 'lot', h.lot);
end $$;

create or replace function public.pingpong_home_car(p_token text, p_car text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_cars text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_car is null or p_car not in ('roadster', 'suv', 'light', 'drift', 'time', 'sleigh') then return json_build_object('status', 'bad'); end if;
  select cars into v_cars from pingpong_commute_save where player_id = pl.id;
  if p_car <> 'roadster' and not (p_car = any(coalesce(v_cars, array['roadster']))) then return json_build_object('status', 'not_owned'); end if;
  insert into pingpong_commute_save (player_id, ride) values (pl.id, p_car) on conflict (player_id) do update set ride = excluded.ride;
  update pingpong_home set car = p_car, updated_at = now() where player_id = pl.id;
  return json_build_object('status', 'ok', 'car', p_car);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_car(text, text) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_car(text, text) to anon, authenticated;

-- 확인: ride 칸이 생겼으면 1
select count(*) as ok from information_schema.columns where table_schema = 'public' and table_name = 'pingpong_commute_save' and column_name = 'ride';
