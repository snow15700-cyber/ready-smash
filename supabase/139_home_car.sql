-- 139 🚗 내 집 6-4 집 앞 차고: 차고에 세울 09시 차 한 대 고르기 (docs/dev/home.md 6-4 ②)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_home_get·pingpong_home_car → 156번 (고칠 땐 그 번호 파일을)
--  · 차고는 집에 딸려 공짜(가구 아님) · 차 = 09시에서 가진 차만(pingpong_commute_save.cars, 로드스터는 누구나)
--  · pingpong_home.car (null = 기본 로드스터) · 이사해도 그대로 (차는 집이 아니라 사람에게)
--      pingpong_home_get → car도 돌려줌 (나머지는 135와 같음)
--      pingpong_home_car(p_token, p_car) → ok(car) | no_house | not_owned | bad | no_session
--  여러 번 실행해도 됨. 135 다음에.

alter table public.pingpong_home add column if not exists car text;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb),
    'car', coalesce(h.car, 'roadster'));
end $$;

create or replace function public.pingpong_home_car(p_token text, p_car text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_cars text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_car is null or p_car not in ('roadster', 'suv', 'light', 'drift', 'time', 'sleigh') then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_home where player_id = pl.id and house is not null) then return json_build_object('status', 'no_house'); end if;
  select cars into v_cars from pingpong_commute_save where player_id = pl.id;
  if p_car <> 'roadster' and not (p_car = any(coalesce(v_cars, array['roadster']))) then return json_build_object('status', 'not_owned'); end if;
  update pingpong_home set car = p_car, updated_at = now() where player_id = pl.id;
  return json_build_object('status', 'ok', 'car', p_car);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_car(text, text) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_car(text, text) to anon, authenticated;

select 1;
