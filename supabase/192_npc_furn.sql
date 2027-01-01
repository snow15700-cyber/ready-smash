-- 192 🏠 이웃의 가구: 지각 대리의 전자시계 3개 (docs/dev/npc.md 12장 · 1/1 사용자: 코인으로 사기 · 한 개 500)
-- ⚠️ 현행 아님(P-06): pingpong__furn_npc → 193번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 136·159 다음에.
--
--  · 가구 표에 3줄 — 안대 쓴 시계 · 서류가방 시계 · 나무 시계, 모두 500 (src/games/home/rules.js FURN_PRICE와 같게)
--  · pingpong__furn_npc(가구) → 누구의 가구인가 (rules.js FURN_NPC와 같게). 이웃을 더할 때 여기에 한 줄씩
--  · pingpong_furn_buy: 136과 같음 + 그 단골의 다섯 번째 부탁까지 끝낸 사람만(아니면 locked)
--  ⚠️ 나중에 123·125·136을 다시 실행하면 이 파일도 다시.

insert into public.pingpong_furniture(id, price, sort) values ('clockMask', 500, 80), ('clockBag', 500, 81), ('clockWood', 500, 82)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

create or replace function public.pingpong__furn_npc(p_id text) returns text
language sql immutable set search_path = public as $$
  select case when p_id in ('clockMask', 'clockBag', 'clockWood') then 'late' end
$$;
revoke all on function public.pingpong__furn_npc(text) from public, anon, authenticated;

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
  -- 192 🏠 이웃의 가구: 그 단골의 다섯 번째 부탁까지 끝낸 사람만
  if pingpong__furn_npc(fu.id) is not null and not exists(select 1 from pingpong_npc where player_id = pl.id and npc_id = pingpong__furn_npc(fu.id) and step >= 5) then
    return json_build_object('status', 'locked');
  end if;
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

-- 확인: 아래 줄 → 3
select count(*) from public.pingpong_furniture where id in ('clockMask', 'clockBag', 'clockWood') and price = 500;
