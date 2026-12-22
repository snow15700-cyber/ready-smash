-- 준비하시고, 스매시! — 135: 🎨 내 집 방마다 벽지·바닥 붙이기 저장 (🏠 내 집 3단계 ④-3, docs/dev/home.md · 사용자 확정 12/15)
-- ⚠️ 현행 아님(P-06): pingpong_home_save → 141번 / pingpong_home_get → 150번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 124·125 다음에.
--
--  · 표 pingpong_home에 칸 1개 추가(deco = 방마다 고른 벽지·바닥) + 새 함수 1개 + 124 함수 3개 바꿈
--      pingpong_home_get  → deco도 돌려줌
--      pingpong_home_buy  → 이사하면 deco도 비움(새 집은 처음 모습, 산 벽지·바닥은 그대로 가짐)
--      pingpong_home_save → 놓는 가구에 벽지·바닥 id(w_*·f_*)는 못 넣게 (나머지는 124와 같음)
--  · deco = [방0, 방1, 방2] 차례 = 그 집의 방 차례(src/games/home/homeBuild.js kit.zones) · 방 하나 = {"w": 벽지 id, "f": 바닥 id} (없으면 처음 모습)
--  · 서버가 확인하는 것: 집이 있는지 · 방 수 안(pingpong__house_rooms) · w는 w_*, f는 f_* 이고 가진 것만 · 모르는 칸은 버림
--
--  pingpong_home_deco(p_token, p_deco jsonb) → ok(deco) | no_house | not_owned(id) | bad | no_session

alter table public.pingpong_home add column if not exists deco jsonb not null default '[]'::jsonb;

-- 집 id → 방 수 (plans.js: 이름 있는 방 차례, 3-A ㄱ자 거실의 이름 빈 칸은 거실에 붙음)
create or replace function public.pingpong__house_rooms(p_house text) returns int
language sql immutable set search_path = public as $$
  select case p_house
    when '1-A' then 1 when '1-B' then 1 when '1-C' then 2
    when '2-A' then 2 when '2-B' then 2 when '2-C' then 2
    when '3-A' then 3 when '3-B' then 3
  end
$$;
revoke all on function public.pingpong__house_rooms(text) from public, anon, authenticated;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb));
end $$;

-- 124와 같음 + 이사하면 deco도 비움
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
      layout = '[]'::jsonb, deco = '[]'::jsonb, lver = pingpong_home.lver + 1, updated_at = now();
  return json_build_object('status', 'ok', 'house', p_house, 'coins', pl.coins, 'price', v_price, 'moved_from', v_old);
end $$;

-- 124와 같음 + 벽지·바닥 id는 가구로 못 놓음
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
    if v_f = 'starter' or pingpong__is_surface(v_f) or not exists(select 1 from pingpong_furniture where id = v_f) then return json_build_object('status', 'bad'); end if;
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

create or replace function public.pingpong_home_deco(p_token text, p_deco jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  h pingpong_home;
  e jsonb;
  v_out jsonb := '[]'::jsonb;
  v_one jsonb;
  v_id text;
  k text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_deco is null or jsonb_typeof(p_deco) <> 'array' or octet_length(p_deco::text) > 1000 then return json_build_object('status', 'bad'); end if;
  select * into h from pingpong_home where player_id = pl.id for update;
  if h.house is null then return json_build_object('status', 'no_house'); end if;
  if jsonb_array_length(p_deco) > coalesce(pingpong__house_rooms(h.house), 0) then return json_build_object('status', 'bad'); end if;
  for e in select value from jsonb_array_elements(p_deco) loop
    v_one := '{}'::jsonb;
    if jsonb_typeof(e) = 'object' then
      foreach k in array array['w', 'f'] loop
        if e ? k and jsonb_typeof(e->k) <> 'null' then
          if jsonb_typeof(e->k) <> 'string' then return json_build_object('status', 'bad'); end if;
          v_id := e->>k;
          if v_id not like (k || '\_%') or not exists(select 1 from pingpong_furniture where id = v_id) then return json_build_object('status', 'bad'); end if;
          if coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = v_id), 0) < 1 then
            return json_build_object('status', 'not_owned', 'id', v_id);
          end if;
          v_one := v_one || jsonb_build_object(k, v_id);
        end if;
      end loop;
    elsif jsonb_typeof(e) <> 'null' then
      return json_build_object('status', 'bad');
    end if;
    v_out := v_out || jsonb_build_array(v_one);
  end loop;
  update pingpong_home set deco = v_out, lver = lver + 1, updated_at = now() where player_id = pl.id returning * into h;
  return json_build_object('status', 'ok', 'deco', h.deco, 'lver', h.lver);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_buy(text, text) from public;
revoke all on function public.pingpong_home_save(text, jsonb) from public;
revoke all on function public.pingpong_home_deco(text, jsonb) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_buy(text, text) to anon, authenticated;
grant execute on function public.pingpong_home_save(text, jsonb) to anon, authenticated;
grant execute on function public.pingpong_home_deco(text, jsonb) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_home_deco('', '[]'::jsonb);
