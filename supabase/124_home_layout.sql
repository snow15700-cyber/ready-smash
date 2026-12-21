-- 준비하시고, 스매시! — 124: ✏️ 내 집 꾸미기 저장 (🏠 내 집 3단계 ③, docs/dev/home.md · 사용자 확정 12/15)
-- ⚠️ 현행 아님(P-06): pingpong_home_buy → 135번 / pingpong_home_save → 141번 / pingpong_home_get → 148번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 122·123 다음에.
--
--  · 표 pingpong_home에 칸 2개 추가(layout = 놓은 가구 목록, lver = 저장 번호) + 함수 1개 새로 + 122 함수 2개 바꿈
--      pingpong_home_get  → layout·lver도 돌려줌
--      pingpong_home_buy  → 이사하면 놓은 가구를 모두 비움(= 가진 가구로 돌아감, R15) — 나머지는 122와 같음
--  · 놓은 가구 한 개 = {"f": 가구 id, "x": 정수, "z": 정수, "r": 0~3, "t": 0|1}
--      x·z = 0.25m 단위 정수(가구 가운데 · 벽 가구는 벽 가운데 줄 위) · r = 90도 돌린 횟수 · t = 1이면 책상 위(액자 B)
--  · 서버가 확인하는 것: 집이 있는지 · 40개까지(rules.js FURN_MAX) · 가구마다 가진 개수 안 · 아는 가구 id만
--                       · 그 집 바닥 네모 안(+벽 두께만큼) · 글자 수 상한. 겹침·벽 통과는 화면이 막음(보기만 다름 — 판정과 상관없음)
--  · 저장하면 서버가 다시 정리한 목록을 적음(모르는 칸은 버림)
--
--  pingpong_home_save(p_token, p_layout jsonb) → ok(layout, lver) | no_house | too_many(max) | not_owned(f) | bad | no_session

alter table public.pingpong_home add column if not exists layout jsonb not null default '[]'::jsonb;
alter table public.pingpong_home add column if not exists lver int not null default 0;

-- 집 id → 바닥 네모 [x0, z0, x1, z1] (0.25m 단위, plans.js 방 네모를 모두 감싼 것)
create or replace function public.pingpong__house_box(p_house text) returns int[]
language sql immutable set search_path = public, extensions as $$
  select case p_house
    when '1-A' then array[-10, -9, 10, 9]
    when '1-B' then array[-10, -10, 10, 10]
    when '1-C' then array[-10, -9, 14, 9]
    when '2-A' then array[-20, -10, 20, 10]
    when '2-B' then array[-16, -16, 12, 14]
    when '2-C' then array[-20, -10, 20, 10]
    when '3-A' then array[-20, -14, 20, 14]
    when '3-B' then array[-26, -14, 26, 14]
  end
$$;
revoke all on function public.pingpong__house_box(text) from public, anon, authenticated;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0));
end $$;

-- 122와 같음 + 이사하면 layout 비움
create or replace function public.pingpong_home_buy(p_token text, p_house text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_price int := pingpong__house_price(p_house);
  v_old text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if v_price is null then return json_build_object('status', 'bad'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select house into v_old from pingpong_home where player_id = pl.id for update;
  if v_old = p_house then return json_build_object('status', 'same', 'house', v_old); end if;
  if coalesce(pl.coins, 0) < v_price then return json_build_object('status', 'coins', 'price', v_price, 'coins', coalesce(pl.coins, 0)); end if;
  update pingpong_players set coins = coins - v_price where id = pl.id returning * into pl;
  insert into pingpong_home(player_id, house) values (pl.id, p_house)
    on conflict (player_id) do update set house = excluded.house, moves = pingpong_home.moves + 1,
      layout = '[]'::jsonb, lver = pingpong_home.lver + 1, updated_at = now();
  return json_build_object('status', 'ok', 'house', p_house, 'coins', pl.coins, 'price', v_price, 'moved_from', v_old);
end $$;

create or replace function public.pingpong_home_save(p_token text, p_layout jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  h pingpong_home;
  v_max int := 40;   -- 한 집 가구 상한 (rules.js FURN_MAX와 같게)
  b int[];
  e jsonb;
  v_f text; v_x int; v_z int; v_r int; v_t int;
  v_out jsonb := '[]'::jsonb;
  v_need jsonb := '{}'::jsonb;
  k text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_layout is null or jsonb_typeof(p_layout) <> 'array' or octet_length(p_layout::text) > 8000 then return json_build_object('status', 'bad'); end if;
  select * into h from pingpong_home where player_id = pl.id for update;
  if h.house is null then return json_build_object('status', 'no_house'); end if;
  if jsonb_array_length(p_layout) > v_max then return json_build_object('status', 'too_many', 'max', v_max); end if;
  b := pingpong__house_box(h.house);
  if b is null then return json_build_object('status', 'bad'); end if;
  for e in select value from jsonb_array_elements(p_layout) loop
    if jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e->'f') <> 'string' or jsonb_typeof(e->'x') <> 'number' or jsonb_typeof(e->'z') <> 'number'
       or coalesce(jsonb_typeof(e->'r'), 'number') <> 'number' or coalesce(jsonb_typeof(e->'t'), 'number') <> 'number' then
      return json_build_object('status', 'bad');
    end if;
    v_f := e->>'f';
    if v_f = 'starter' or not exists(select 1 from pingpong_furniture where id = v_f) then return json_build_object('status', 'bad'); end if;
    -- 정수만 (1.5 같은 값은 bad)
    if (e->>'x')::numeric <> trunc((e->>'x')::numeric) or (e->>'z')::numeric <> trunc((e->>'z')::numeric)
       or coalesce((e->>'r')::numeric, 0) <> trunc(coalesce((e->>'r')::numeric, 0))
       or abs((e->>'x')::numeric) > 1000 or abs((e->>'z')::numeric) > 1000 or abs(coalesce((e->>'r')::numeric, 0)) > 10 or abs(coalesce((e->>'t')::numeric, 0)) > 10 then
      return json_build_object('status', 'bad');
    end if;
    v_x := (e->>'x')::numeric; v_z := (e->>'z')::numeric;
    v_r := coalesce((e->>'r')::numeric, 0); v_t := case when coalesce((e->>'t')::numeric, 0) = 1 then 1 else 0 end;
    if v_r < 0 or v_r > 3 or v_x < b[1] or v_x > b[3] or v_z < b[2] or v_z > b[4] then return json_build_object('status', 'bad'); end if;
    v_need := jsonb_set(v_need, array[v_f], to_jsonb(coalesce((v_need->>v_f)::int, 0) + 1));
    v_out := v_out || jsonb_build_array(jsonb_build_object('f', v_f, 'x', v_x, 'z', v_z, 'r', v_r, 't', v_t));
  end loop;
  -- 가구마다 가진 개수 안인지
  for k in select jsonb_object_keys(v_need) loop
    if (v_need->>k)::int > coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = k), 0) then
      return json_build_object('status', 'not_owned', 'f', k);
    end if;
  end loop;
  update pingpong_home set layout = v_out, lver = lver + 1, updated_at = now() where player_id = pl.id returning * into h;
  return json_build_object('status', 'ok', 'layout', h.layout, 'lver', h.lver);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_buy(text, text) from public;
revoke all on function public.pingpong_home_save(text, jsonb) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_buy(text, text) to anon, authenticated;
grant execute on function public.pingpong_home_save(text, jsonb) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_home_save('', '[]'::jsonb);
