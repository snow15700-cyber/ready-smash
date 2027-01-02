-- 165 🎣 낚시 아이템(낚싯대 10 · 찌 8) 해금 + 구매 (docs/dev/fishing/items.md 5·7장, 12/26 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong__shop_json·pingpong_buy → 198번 / pingpong_gacha → 204번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 131·158 뒤.
--  · 낚시 아이템은 뽑기에 안 나옴(pool 'fish'). 해금 조건을 채우면 '살 수 있게' 되고, 코인이나 조각으로 삼 (값은 등급대로 — 다른 아이템과 같음)
--  · 해금 조건 = 표 pingpong_gear_unlock: fish(낚은 물고기 누적) · combo(한 마리 줄다리기 Perfect 연속) · home3(대어잡이 3막 귀항 번) · ach(업적)
--  · 새 함수 pingpong_fish_finish_c: 잡기(153 _ws와 같음) + 그 한 마리의 Perfect 최고 연속(p_combo)을 기록 → ach_n.fish_combo. 등급에서 나올 수 있는 음표 수로 자름
--  · 바꾸는 함수: pingpong_gacha(131 그대로 + 낚시 신화는 뽑기에서 빼기 · '신화 가진 사람 0.5%'에도 안 셈) · pingpong_buy(126 그대로 + 해금 확인 'locked') · pingpong__shop_json(98 그대로 + gear)
--  · 옛 화면(main)은 그대로 됨: 옛 화면엔 낚시 아이템이 안 보이고, 잡기 함수(fish_finish·_ws)도 그대로 있음
--  · 확인: 마지막 줄 done = 'ok 165'

-- 1) 아이템
alter table public.pingpong_items drop constraint if exists pingpong_items_pool_check;
alter table public.pingpong_items add constraint pingpong_items_pool_check check (pool in ('char', 'arena', 'xmas', 'fish', 'earn'));

-- ⚠️ 뽑기 함수를 먼저 바꾸고(아래) 아이템을 넣어야 그 사이에 핑퐁 고래가 뽑히지 않음 → 아이템 insert는 3)에

-- 2) 해금 조건 표와 진행
create table if not exists public.pingpong_gear_unlock (
  item_id text primary key,
  kind    text not null check (kind in ('fish', 'combo', 'home3', 'ach')),
  need    int  not null check (need > 0),
  ach_id  text
);
alter table public.pingpong_gear_unlock enable row level security;
revoke all on table public.pingpong_gear_unlock from anon, authenticated;
insert into public.pingpong_gear_unlock(item_id, kind, need, ach_id) values
  ('rod_scallion', 'fish', 100, null),
  ('rod_selfie', 'ach', 1, 'meet5'),
  ('rod_broom', 'ach', 1, 'junk_all'),
  ('rod_skewer', 'ach', 1, 'perf500'),
  ('rod_bamboo', 'ach', 1, 'fish10'),
  ('rod_guitar', 'combo', 25, null),
  ('rod_eq', 'ach', 1, 'cm_neon_lap'),
  ('rod_galaxy', 'fish', 800, null),
  ('rod_coral', 'ach', 1, 'fish_all'),
  ('rod_whale', 'home3', 5, null),
  ('bob_carrot', 'fish', 30, null),
  ('bob_duck', 'ach', 1, 'duck10'),
  ('bob_shrimp', 'fish', 200, null),
  ('bob_pong', 'ach', 1, 'games50'),
  ('bob_lolli', 'ach', 1, 'days5'),
  ('bob_octo', 'ach', 1, 'fish_legend'),
  ('bob_light', 'fish', 500, null),
  ('bob_mirror', 'ach', 1, 'bf_mates10')
on conflict (item_id) do update set kind = excluded.kind, need = excluded.need, ach_id = excluded.ach_id;

-- 내 진행: 낚은 물고기 수(잡동사니 빼고) · Perfect 최고 연속 · 3막 귀항 수 · 관련 업적 중 깬 것
create or replace function public.pingpong__gear_prog(p_id uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object(
    'fish', (select coalesce(sum(x.n), 0)::int from pingpong_fish_dex x join pingpong_fish f on f.id = x.fish_id where x.player_id = p_id and f.kind = 'fish'),
    'combo', coalesce((select (p.ach_n->>'fish_combo')::int from pingpong_players p where p.id = p_id), 0),
    'home3', (select count(*)::int from pingpong_bf_catches c where c.player_id = p_id and c.act = 3 and c.home_at is not null),
    'ach', coalesce((select json_agg(g.ach_id order by g.ach_id) from pingpong_ach_got g
                      where g.player_id = p_id and g.ach_id in (select u.ach_id from pingpong_gear_unlock u where u.kind = 'ach')), '[]'::json))
$$;
revoke all on function public.pingpong__gear_prog(uuid) from public, anon, authenticated;

create or replace function public.pingpong__gear_open(p_id uuid, p_item text) returns boolean
language plpgsql stable security definer set search_path = public, extensions as $$
declare u pingpong_gear_unlock; g jsonb;
begin
  select * into u from pingpong_gear_unlock where item_id = p_item;
  if not found then return false; end if;
  if u.kind = 'ach' then return exists (select 1 from pingpong_ach_got a where a.player_id = p_id and a.ach_id = u.ach_id); end if;
  g := pingpong__gear_prog(p_id)::jsonb;
  return coalesce((g->>u.kind)::int, 0) >= u.need;
end $$;
revoke all on function public.pingpong__gear_open(uuid, text) from public, anon, authenticated;

-- 상점 정보 (98 본문 + gear)
create or replace function public.pingpong__shop_json(p public.pingpong_players) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'player', pingpong__player_json(p),
    'owned', coalesce((select json_agg(item_id) from pingpong_inventory where player_id = p.id), '[]'::json),
    'pity', json_build_object('char', p.pity_char, 'arena', p.pity_arena, 'xmas', p.pity_xmas),
    'free', p.free_pulls,
    'gear', pingpong__gear_prog(p.id),   -- 165
    'off', coalesce((select json_agg(id order by id) from pingpong_items where not on_sale and pool <> 'xmas'), '[]'::json))   -- 98
$$;
revoke all on function public.pingpong__shop_json(public.pingpong_players) from public, anon, authenticated;

-- 3) 뽑기 (131 본문 그대로 + 낚시 신화 빼기)
create or replace function public.pingpong_gacha(p_token text, p_pool text, p_count int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  cost int := case p_count when 1 then 100 when 10 then 900 end;
  pity_max int := case when p_pool = 'xmas' then 25 else 40 end;
  use_free boolean;
  pity int;
  results json[] := array[]::json[];
  g text; r float; it text; dup boolean; got int; i int;
  gained int := 0;
  mr float;   -- 131: 신화 확률 (신화 가진 사람 0.5%, 아니면 2%)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;   -- 96: 🚨 상점 닫기 스위치
  if p_pool not in ('char', 'arena', 'xmas') or cost is null then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_items where pool = p_pool and on_sale) then
    return json_build_object('status', 'empty');
  end if;
  -- 일반 아이템이 없으면 잠시 닫힘
  if not exists (select 1 from pingpong_items where pool = p_pool and grade = 'common' and on_sale) then
    return json_build_object('status', 'closed');
  end if;
  select * into pl from pingpong_players where id = pl.id for update;
  use_free := pl.free_pulls >= p_count;
  if use_free then cost := 0; end if;
  if pl.coins < cost then return json_build_object('status', 'no_coins'); end if;
  pity := case p_pool when 'char' then pl.pity_char when 'arena' then pl.pity_arena else pl.pity_xmas end;
  mr := case when exists (select 1 from pingpong_inventory v join pingpong_items m on m.id = v.item_id
                          where v.player_id = pl.id and m.grade = 'myth' and m.pool <> 'fish') then 0.005 else 0.02 end;

  for i in 1..p_count loop
    r := random();
    -- 126: 신화 (일반에서 뺌) — 일반 68 · 고급 25 · 전설 5 · 신화 2. 천장은 '전설 이상'(그때도 신화 확률 그대로)
    -- 131: 신화를 가진 사람은 신화 0.5% → 일반 69.5
    g := case when r < mr then 'myth'
          when pity + 1 >= pity_max then 'legend'   -- 92: 천장 N번째 뽑기에서 확정 (예전엔 N+1번째)
          when r < mr + 0.05 then 'legend' when r < mr + 0.30 then 'rare' else 'common' end;
    -- 126: 신화는 모든 통에서 같이 (아이템의 pool과 상관없이 판매 중인 신화 전부, 165: 낚시 신화만 빼고) — 판매 중인 신화가 없으면 천장이면 전설, 아니면 일반
    if g = 'myth' then
      if exists (select 1 from pingpong_items where grade = 'myth' and pool <> 'fish' and on_sale) then
        select id into it from pingpong_items where grade = 'myth' and pool <> 'fish' and on_sale order by random() limit 1;
      else
        g := case when pity + 1 >= pity_max then 'legend' else 'common' end;
      end if;
    end if;
    if g <> 'myth' and not exists (select 1 from pingpong_items where pool = p_pool and grade = g and on_sale) then
      select grade into g from pingpong_items where pool = p_pool and on_sale
        order by case grade when 'common' then 1 when 'rare' then 2 else 3 end limit 1;
    end if;
    if g <> 'myth' then
      select id into it from pingpong_items where pool = p_pool and grade = g and on_sale order by random() limit 1;
    end if;
    pity := case when g in ('legend', 'myth') then 0 else pity + 1 end;
    if g = 'myth' then mr := 0.005; end if;   -- 131: 이번 10연 안에서도 다음 뽑기부터 0.5%
    insert into pingpong_inventory(player_id, item_id) values (pl.id, it) on conflict do nothing;
    dup := not found;
    got := case when dup then case g when 'common' then 2 when 'rare' then 6 when 'legend' then 30 else 60 end else 0 end;
    gained := gained + got;
    results := results || json_build_object('item', it, 'grade', g, 'dup', dup, 'pieces', got);
  end loop;

  update pingpong_players set
    coins = coins - cost, pieces = pieces + gained,
    free_pulls = free_pulls - case when use_free then p_count else 0 end,
    pity_char  = case when p_pool = 'char'  then pity else pity_char end,
    pity_arena = case when p_pool = 'arena' then pity else pity_arena end,
    pity_xmas  = case when p_pool = 'xmas'  then pity else pity_xmas end
  where id = pl.id returning * into pl;
  return (pingpong__shop_json(pl)::jsonb || jsonb_build_object('results', array_to_json(results), 'used_free', use_free))::json;
end $$;
revoke all on function public.pingpong_gacha(text, text, int) from public;
grant execute on function public.pingpong_gacha(text, text, int) to anon, authenticated;

-- 다시 실행해도 관리자가 꺼 둔 판매 중지(98)는 그대로 (on_sale은 처음 넣을 때만)
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('rod_scallion', 'fish', 'rod', 'rare', true),
  ('rod_selfie', 'fish', 'rod', 'rare', true),
  ('rod_broom', 'fish', 'rod', 'rare', true),
  ('rod_skewer', 'fish', 'rod', 'rare', true),
  ('rod_bamboo', 'fish', 'rod', 'rare', true),
  ('rod_guitar', 'fish', 'rod', 'legend', true),
  ('rod_eq', 'fish', 'rod', 'legend', true),
  ('rod_galaxy', 'fish', 'rod', 'legend', true),
  ('rod_coral', 'fish', 'rod', 'legend', true),
  ('rod_whale', 'fish', 'rod', 'myth', true),
  ('bob_carrot', 'fish', 'bob', 'rare', true),
  ('bob_duck', 'fish', 'bob', 'rare', true),
  ('bob_shrimp', 'fish', 'bob', 'rare', true),
  ('bob_pong', 'fish', 'bob', 'rare', true),
  ('bob_lolli', 'fish', 'bob', 'rare', true),
  ('bob_octo', 'fish', 'bob', 'legend', true),
  ('bob_light', 'fish', 'bob', 'legend', true),
  ('bob_mirror', 'fish', 'bob', 'legend', true)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- 4) 직접 구매 (126 본문 그대로 + 해금 확인)
create or replace function public.pingpong_buy(p_token text, p_item text, p_pay text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  itm pingpong_items;
  cost int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;   -- 96: 🚨 상점 닫기 스위치
  select * into itm from pingpong_items where id = p_item and on_sale;
  if not found or p_pay not in ('coins', 'pieces') then return json_build_object('status', 'bad'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  if exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = p_item) then
    return json_build_object('status', 'owned');
  end if;
  if itm.pool = 'fish' and not pingpong__gear_open(pl.id, p_item) then return json_build_object('status', 'locked'); end if;   -- 165: 🎣 해금해야 살 수 있음
  if p_pay = 'coins' then
    cost := case itm.grade when 'common' then 500 when 'rare' then 1500 when 'legend' then 5000 else 10000 end;   -- 126: 신화 10,000
    if pl.coins < cost then return json_build_object('status', 'no_coins'); end if;
    update pingpong_players set coins = coins - cost where id = pl.id returning * into pl;
  else
    cost := case itm.grade when 'common' then 50 when 'rare' then 150 when 'legend' then 500 else 1000 end;   -- 126: 신화 조각 1,000
    if pl.pieces < cost then return json_build_object('status', 'no_pieces'); end if;
    update pingpong_players set pieces = pieces - cost where id = pl.id returning * into pl;
  end if;
  insert into pingpong_inventory(player_id, item_id) values (pl.id, p_item);
  return pingpong__shop_json(pl);
end $$;
revoke all on function public.pingpong_buy(text, text, text) from public;
grant execute on function public.pingpong_buy(text, text, text) to anon, authenticated;

-- 5) 잡기 + Perfect 최고 연속. 음표 수 한도 = 일반 15 · 희귀 45 · 전설 75 (한 마리에서 나올 수 있는 가장 많은 수)
create or replace function public.pingpong_fish_finish_c(p_token text, p_cast text, p_ok boolean, p_perfect boolean, p_q int default 1, p_combo int default 0) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c jsonb; r json; n int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  c := pl.fish_cast;   -- 잡기가 끝나면 지워지므로 먼저 봐 둠
  r := pingpong_fish_finish_ws(p_token, p_cast, p_ok, p_perfect, p_q);
  if r->>'status' is distinct from 'ok' or r->>'caught' is distinct from 'true' then return r; end if;
  n := case when c->>'kind' = 'fish' then least(greatest(coalesce(p_combo, 0), 0), case c->>'grade' when 'common' then 15 when 'rare' then 45 else 75 end) else 0 end;
  if n > 0 then
    update pingpong_players set ach_n = ach_n || jsonb_build_object('fish_combo', n)
      where id = pl.id and coalesce((ach_n->>'fish_combo')::int, 0) < n;
  end if;
  return (r::jsonb || jsonb_build_object('gear', pingpong__gear_prog(pl.id)))::json;
end $$;
revoke all on function public.pingpong_fish_finish_c(text, text, boolean, boolean, int, int) from public;
grant execute on function public.pingpong_fish_finish_c(text, text, boolean, boolean, int, int) to anon, authenticated;

select 'ok 165' as done;
