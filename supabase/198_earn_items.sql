-- 198 🌑 획득 전용 아이템 + 밤·흑막 김제빵 차림 8개 (docs/dev/kimch-dark.md 4장)
-- ⚠️ 현행 아님(P-06): pingpong_gacha → 204번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 165·174·183·191을 실행해 둔 상태여야 함.
--  · 새 분류 pool 'earn' = 뽑기에서 안 나오는 것: 사장님 옷(70) · 단골 옷(159~) · 활어 상자 모자(191) · 김제빵 차림(여기)
--  · 김제빵 차림: 챌린지 9단계를 깨면 4개(500코인씩), 10단계를 깨면 4개(1,000코인씩)를 살 수 있음. 조각으로는 못 삼
--  · 'earn' 신화(반죽·접시)는 뽑기에 안 나오고, 가져도 뽑기 신화 확률(2%)이 안 내려감
--  · 70·159·161·163·191을 다시 실행하면 그 옷의 분류만 'char'로 돌아가니 198도 다시
--  · 확인: 마지막 줄 done = 'ok 198'

alter table public.pingpong_items drop constraint if exists pingpong_items_pool_check;
alter table public.pingpong_items add constraint pingpong_items_pool_check check (pool in ('char', 'arena', 'xmas', 'fish', 'earn'));

-- on_sale = false: 뽑기·보통 구매에서 절대 안 나옴 (사기는 아래 pingpong_kimch_items로)
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('kd_hat9',  'earn', 'head', 'legend', false), ('kd_dough', 'earn', 'acc',    'myth',   false),
  ('kd_rag',   'earn', 'body', 'legend', false), ('kd_pan9',  'earn', 'paddle', 'legend', false),
  ('kd_hat10', 'earn', 'head', 'legend', false), ('kd_plate', 'earn', 'acc',    'myth',   false),
  ('kd_tail',  'earn', 'body', 'legend', false), ('kd_pan10', 'earn', 'paddle', 'legend', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = false;

update public.pingpong_items set pool = 'earn' where pool = 'char'
  and (id in (select item_id from public.pingpong_ach_items) or id like 'head\_npc\_%' or id like 'body\_npc\_%' or id = 'head_stealth_box');

-- 몇 단계를 깨야 · 얼마 (src/games/kimch/darkItems.js와 같게)
create table if not exists public.pingpong_kimch_items (
  item_id text primary key references public.pingpong_items(id) on delete cascade,
  stage   int not null,
  price   int not null check (price > 0)
);
alter table public.pingpong_kimch_items enable row level security;
revoke all on public.pingpong_kimch_items from public, anon, authenticated;
insert into public.pingpong_kimch_items(item_id, stage, price) values
  ('kd_hat9', 9, 500), ('kd_dough', 9, 500), ('kd_rag', 9, 500), ('kd_pan9', 9, 500),
  ('kd_hat10', 10, 1000), ('kd_plate', 10, 1000), ('kd_tail', 10, 1000), ('kd_pan10', 10, 1000)
on conflict (item_id) do update set stage = excluded.stage, price = excluded.price;

-- 관리자 화면에서 판매 켜기를 못 하게 (159의 것 + earn)
create or replace function public.pingpong__item_lock(p_id text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case
    when exists (select 1 from pingpong_items where id = p_id and pool = 'xmas') then 'xmas'
    when exists (select 1 from pingpong_kimch_items where item_id = p_id) then 'kimch'
    when exists (select 1 from pingpong_ach_items where item_id = p_id) then 'ach'
    when exists (select 1 from pingpong_items where id = p_id and pool = 'earn') then 'ach'
    when p_id like 'head\_npc\_%' or p_id like 'body\_npc\_%' then 'ach'
  end
$$;
revoke all on function public.pingpong__item_lock(text) from public, anon, authenticated;

-- 상점 정보 (165 본문 + kim)
create or replace function public.pingpong__shop_json(p public.pingpong_players) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'player', pingpong__player_json(p),
    'owned', coalesce((select json_agg(item_id) from pingpong_inventory where player_id = p.id), '[]'::json),
    'pity', json_build_object('char', p.pity_char, 'arena', p.pity_arena, 'xmas', p.pity_xmas),
    'free', p.free_pulls,
    'gear', pingpong__gear_prog(p.id),   -- 165
    'kim', coalesce((select k.stage from pingpong_kimch k where k.player_id = p.id), 0),   -- 198: 깬 챌린지 단계 (옷장의 ??? 를 여는 데 씀)
    'off', coalesce((select json_agg(id order by id) from pingpong_items where not on_sale and pool not in ('xmas', 'earn')), '[]'::json))   -- 98
$$;
revoke all on function public.pingpong__shop_json(public.pingpong_players) from public, anon, authenticated;

-- 직접 사기 (165 본문 + 김제빵 차림)
create or replace function public.pingpong_buy(p_token text, p_item text, p_pay text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  itm pingpong_items;
  k pingpong_kimch_items;   -- 198
  cost int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;   -- 96: 🚨 상점 닫기 스위치
  -- 198: 🌑 밤·흑막 김제빵 차림 = 그 단계를 깬 사람만, 코인으로만, 값은 표에서
  select * into k from pingpong_kimch_items where item_id = p_item;
  if found then
    if p_pay is distinct from 'coins' then return json_build_object('status', 'bad'); end if;
    if coalesce((select c.stage from pingpong_kimch c where c.player_id = pl.id), 0) < k.stage then return json_build_object('status', 'locked'); end if;
    select * into pl from pingpong_players where id = pl.id for update;
    if exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = p_item) then return json_build_object('status', 'owned'); end if;
    if pl.coins < k.price then return json_build_object('status', 'no_coins'); end if;
    update pingpong_players set coins = coins - k.price where id = pl.id returning * into pl;
    insert into pingpong_inventory(player_id, item_id) values (pl.id, p_item);
    return pingpong__shop_json(pl);
  end if;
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

-- 뽑기 (174 본문 그대로, 신화를 셀 때 'earn'만 더 뺌)
create or replace function public.pingpong_gacha(p_token text, p_pool text, p_count int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  cost int := case p_count when 1 then 100 when 10 then 900 end;
  pity_max int := case when p_pool = 'xmas' then 25 else 40 end;
  use_free boolean;
  pity int;
  hit_pity boolean;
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
                          where v.player_id = pl.id and m.grade = 'myth' and m.pool not in ('fish', 'earn')) then 0.005 else 0.02 end;

  for i in 1..p_count loop
    r := random();
    hit_pity := (pity + 1 >= pity_max);   -- 174: 천장 도달 여부 기록
    -- 126: 신화 (일반에서 뺌) — 일반 68 · 고급 25 · 전설 5 · 신화 2. 천장은 '전설 이상'(그때도 신화 확률 그대로)
    -- 131: 신화를 가진 사람은 신화 0.5% → 일반 69.5
    g := case when r < mr then 'myth'
          when hit_pity then 'legend'   -- 92: 천장 N번째 뽑기에서 확정 (예전엔 N+1번째)
          when r < mr + 0.05 then 'legend' when r < mr + 0.30 then 'rare' else 'common' end;
    -- 126: 신화는 모든 통에서 같이 (아이템의 pool과 상관없이 판매 중인 신화 전부, 165: 낚시 신화만 빼고) — 판매 중인 신화가 없으면 천장이면 전설, 아니면 일반
    if g = 'myth' then
      if exists (select 1 from pingpong_items where grade = 'myth' and pool not in ('fish', 'earn') and on_sale) then
        select id into it from pingpong_items where grade = 'myth' and pool not in ('fish', 'earn') and on_sale order by random() limit 1;
      else
        g := case when hit_pity then 'legend' else 'common' end;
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
    insert into pingpong_gacha_log(player_id, pool, item_id, grade, is_dup, used_free, pity_hit)
      values (pl.id, p_pool, it, g, dup, use_free, hit_pity);   -- 174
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

select 'ok 198' as done;
