-- 준비하시고, 스매시! — 136: 🛋️ 새 가구 18개 + 🏓·❄️ 테마 세트 묶음 (🏠 내 집 3-5단계, docs/dev/home.md · 사용자 확정 12/18)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 125·135 다음에.
--
--  · 가구 표(pingpong_furniture)에 20줄 추가 — 값은 src/games/home/rules.js FURN_PRICE·SETS와 같게
--      생활 8: 소파 450 · 낮은 탁자 200 · 책장 350 · 옷걸이 150 · TV장 400 · 서랍장 250 · 식탁 세트 500 · 벽시계 150
--      🏓 탁구장(생활의 2배): 탁구대 탁자 900 · 네트 칸막이 600 · 탁구공 등 500 · 탁구채 의자 700 · 점수판 시계 400
--      ❄️ 겨울 오두막(2.5배): 벽난로 1,250 · 흔들의자 875 · 털 러그 625 · 장작 500 · 벽 선반 625
--      세트 묶음: set_pong 2,200(따로 3,100) · set_winter 2,700(따로 3,875) — 스타터팩처럼 한 사람 한 번만
--  · 묶음(스타터팩·세트)을 한 함수(pingpong__furn_pack)로 — 산 기록은 묶음 id 한 줄(n = 1)
--  · pingpong_furn_get·pingpong_furn_buy → 'sets'(산 세트 id 목록)도 돌려줌 · 나머지 규칙은 125와 같음
--  · pingpong_home_save → 묶음 id는 가구로 못 놓음 (나머지는 135와 같음)
--
--  pingpong_furn_get(p_token) → ok(furn, starter, sets, off)
--  pingpong_furn_buy(p_token, p_id) → ok(furn, starter, sets, coins, price, got) | coins | had(묶음·벽지·바닥 이미 가짐)
--                                     | max(가구 40개) | off | bad | shop_closed | no_session

insert into public.pingpong_furniture(id, price, sort) values
  ('sofa', 450, 40), ('coffeeTable', 200, 41), ('bookshelf', 350, 42), ('coatRack', 150, 43),
  ('tvStand', 400, 44), ('drawers', 250, 45), ('dining', 500, 46), ('wallClock', 150, 47),
  ('set_pong', 2200, 50), ('ppTable', 900, 51), ('netDivider', 600, 52), ('ballLamp', 500, 53), ('paddleChair', 700, 54), ('scoreClock', 400, 55),
  ('set_winter', 2700, 60), ('fireplace', 1250, 61), ('rockingChair', 875, 62), ('furRug', 625, 63), ('firewood', 500, 64), ('wallShelf', 625, 65)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

-- 묶음 id → 들어 있는 가구 (묶음이 아니면 null)
create or replace function public.pingpong__furn_pack(p_id text) returns text[]
language sql immutable set search_path = public as $$
  select case p_id
    when 'starter' then array['bed', 'deskB', 'chair', 'rug', 'lamp', 'plant', 'tank', 'frame']
    when 'set_pong' then array['ppTable', 'netDivider', 'ballLamp', 'paddleChair', 'scoreClock']
    when 'set_winter' then array['fireplace', 'rockingChair', 'furRug', 'firewood', 'wallShelf']
  end
$$;
revoke all on function public.pingpong__furn_pack(text) from public, anon, authenticated;

-- 한 사람 가진 가구 → {furn, starter, sets} (묶음 줄은 furn에서 뺌)
create or replace function public.pingpong__furn_of(p_player uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object(
    'furn', coalesce((select json_object_agg(furn_id, n) from pingpong_home_furn where player_id = p_player and pingpong__furn_pack(furn_id) is null and n > 0), '{}'::json),
    'starter', exists(select 1 from pingpong_home_furn where player_id = p_player and furn_id = 'starter' and n > 0),
    'sets', coalesce((select json_agg(furn_id order by furn_id) from pingpong_home_furn where player_id = p_player and furn_id like 'set\_%' and n > 0), '[]'::json))
$$;
revoke all on function public.pingpong__furn_of(uuid) from public, anon, authenticated;

create or replace function public.pingpong_furn_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); f json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  f := pingpong__furn_of(pl.id);
  return json_build_object('status', 'ok', 'furn', f->'furn', 'starter', f->'starter', 'sets', f->'sets',
    'off', coalesce((select json_agg(id order by sort) from pingpong_furniture where not on_sale), '[]'::json));
end $$;
revoke all on function public.pingpong_furn_get(text) from public;
grant execute on function public.pingpong_furn_get(text) to anon, authenticated;

create or replace function public.pingpong_furn_buy(p_token text, p_id text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  fu pingpong_furniture;
  v_pack text[];
  v_got text[];
  v_max int := 40;   -- 가구마다 가질 수 있는 수 (한 집 가구 상한 rules.js FURN_MAX와 같게)
  v_id text;
  v_surf boolean;
  f json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into fu from pingpong_furniture where id = p_id;
  if fu.id is null then return json_build_object('status', 'bad'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;
  if not fu.on_sale then return json_build_object('status', 'off'); end if;
  v_surf := pingpong__is_surface(fu.id);
  if v_surf then v_max := 1; end if; -- 🎨 벽지·바닥은 하나만
  v_pack := pingpong__furn_pack(fu.id);
  v_got := coalesce(v_pack, array[fu.id]);
  -- 같은 사람이 두 번 동시에 눌러도 한 번만 (선수 줄을 잠그고 다시 읽음)
  select * into pl from pingpong_players where id = pl.id for update;
  if v_pack is not null and exists(select 1 from pingpong_home_furn where player_id = pl.id and furn_id = fu.id and n > 0) then
    return json_build_object('status', 'had');
  end if;
  if v_pack is null and coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = fu.id), 0) >= v_max then
    if v_surf then return json_build_object('status', 'had'); end if;
    return json_build_object('status', 'max', 'max', v_max);
  end if;
  if coalesce(pl.coins, 0) < fu.price then return json_build_object('status', 'coins', 'price', fu.price, 'coins', coalesce(pl.coins, 0)); end if;
  update pingpong_players set coins = coins - fu.price where id = pl.id returning * into pl;
  foreach v_id in array v_got loop
    insert into pingpong_home_furn(player_id, furn_id, n) values (pl.id, v_id, 1)
      on conflict (player_id, furn_id) do update set n = least(pingpong_home_furn.n + 1, v_max), updated_at = now();
  end loop;
  if v_pack is not null then
    insert into pingpong_home_furn(player_id, furn_id, n) values (pl.id, fu.id, 1)
      on conflict (player_id, furn_id) do update set n = 1, updated_at = now();
  end if;
  f := pingpong__furn_of(pl.id);
  return json_build_object('status', 'ok', 'furn', f->'furn', 'starter', f->'starter', 'sets', f->'sets', 'coins', pl.coins, 'price', fu.price, 'got', to_json(v_got));
end $$;
revoke all on function public.pingpong_furn_buy(text, text) from public;
grant execute on function public.pingpong_furn_buy(text, text) to anon, authenticated;

-- 135와 같음 + 세트 묶음 id(set_*)도 가구로 못 놓음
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
    if pingpong__furn_pack(v_f) is not null or pingpong__is_surface(v_f) or not exists(select 1 from pingpong_furniture where id = v_f) then return json_build_object('status', 'bad'); end if;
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

revoke all on function public.pingpong_home_save(text, jsonb) from public;
grant execute on function public.pingpong_home_save(text, jsonb) to anon, authenticated;

-- 확인: 아래 줄 → 20
select count(*) from public.pingpong_furniture where id in ('sofa', 'coffeeTable', 'bookshelf', 'coatRack', 'tvStand', 'drawers', 'dining', 'wallClock',
  'set_pong', 'ppTable', 'netDivider', 'ballLamp', 'paddleChair', 'scoreClock', 'set_winter', 'fireplace', 'rockingChair', 'furRug', 'firewood', 'wallShelf');
