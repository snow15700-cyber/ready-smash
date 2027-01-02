-- 준비하시고, 스매시! — 126: 🔴 신화 등급 + 신화 스매시 연출 8종 (docs/dev/smash-legend.md · shop.md, 12/15 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong_buy → 198번 / pingpong_gacha → 204번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(96·99·101 뒤).
--
--  · 새 등급 'myth'(신화, 전설 위). 확률 2% = 일반에서 뺌 → 일반 68 · 고급 25 · 전설 5 · 신화 2.
--  · 신화 아이템 = 스매시 연출 8종(컷신 있는 것). 🎽 캐릭터 · 🏓 탁구 · 🎄 크리스마스 **모든 뽑기 통**에서 같이 나옴
--    (pool 칸은 'arena'로 두지만 뽑기는 pool을 안 봄). 천장(40·크리스마스 25)은 '전설 이상' 그대로, 신화가 나와도 천장이 처음부터.
--  · 직접 구매 10,000코인 · 조각 1,000 · 중복이면 조각 60.
--  · 업적 '전설 아이템 갖기'(legend1)는 신화도 셈.
--  · ⚠️ 처음엔 판매 안 함(on_sale = false): test와 main은 같은 DB라, main 화면에 아직 없는 아이템·등급이
--    실서비스 뽑기에서 나오면 안 됨. 판매 중인 신화가 없으면 그 2%는 일반(천장이면 전설)으로 → main은 지금과 똑같음.
--    test → main 합친 뒤 관리자 '🏷️ 아이템 판매'(98)에서 켜거나 맨 아래 줄 실행. 다시 실행해도 on_sale은 안 건드림.
--  · 바꾸는 함수: pingpong_gacha · pingpong_buy(96 본문 그대로 + 신화) · pingpong__ach_check(12 본문 그대로 + 신화).

-- 1) 등급에 'myth' 허용
do $$
declare c text;
begin
  for c in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.pingpong_items'::regclass and con.contype = 'c' and pg_get_constraintdef(con.oid) ilike '%grade%'
  loop
    execute format('alter table public.pingpong_items drop constraint %I', c);
  end loop;
end $$;
alter table public.pingpong_items add constraint pingpong_items_grade_check check (grade in ('common', 'rare', 'legend', 'myth'));

-- 2) 신화 스매시 8종 (src/items.js smash_* 와 같게)
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('smash_winter',   'arena', 'smash', 'myth', false),
  ('smash_samurai',  'arena', 'smash', 'myth', false),
  ('smash_western',  'arena', 'smash', 'myth', false),
  ('smash_bakery',   'arena', 'smash', 'myth', false),
  ('smash_fishing',  'arena', 'smash', 'myth', false),
  ('smash_neon',     'arena', 'smash', 'myth', false),
  ('smash_meteor',   'arena', 'smash', 'myth', false),
  ('smash_triangle', 'arena', 'smash', 'myth', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- 3) 뽑기 (96 본문 + 신화)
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

  for i in 1..p_count loop
    r := random();
    -- 126: 신화 2% (일반에서 뺌) — 일반 68 · 고급 25 · 전설 5 · 신화 2. 천장은 '전설 이상'(그때도 신화 2%)
    g := case when r < 0.02 then 'myth'
          when pity + 1 >= pity_max then 'legend'   -- 92: 천장 N번째 뽑기에서 확정 (예전엔 N+1번째)
          when r < 0.07 then 'legend' when r < 0.32 then 'rare' else 'common' end;
    -- 126: 신화는 모든 통에서 같이 (아이템의 pool과 상관없이 판매 중인 신화 전부) — 판매 중인 신화가 없으면 천장이면 전설, 아니면 일반
    if g = 'myth' then
      if exists (select 1 from pingpong_items where grade = 'myth' and on_sale) then
        select id into it from pingpong_items where grade = 'myth' and on_sale order by random() limit 1;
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

-- 4) 직접 사기 (96 본문 + 신화)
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

-- 5) 업적 확인 (12 본문 + 신화도 '전설 이상')
create or replace function public.pingpong__ach_check(p_id uuid) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare
  p pingpong_players;
  wins int; losses int;
  meet int; beat int; rival int; own int; legend int; gag int;
  n jsonb;
  ok text[] := array[]::text[];
begin
  select * into p from pingpong_players where id = p_id for update;
  if not found then return array[]::text[]; end if;
  wins := p.wins_1v1 + p.wins_2v2;
  losses := p.losses_1v1 + p.losses_2v2;
  n := p.ach_n;
  select count(*), count(*) filter (where h.wins > 0), coalesce(max(h.wins + h.losses), 0)
    into meet, beat, rival from pingpong_h2h h where h.player_id = p.id;
  select count(*), count(*) filter (where i.grade in ('legend', 'myth')),   -- 126: 신화도 '전설 이상'
         count(*) filter (where v.item_id in ('paddle_toast', 'paddle_baguette', 'paddle_donut', 'paddle_pizza', 'paddle_melon',
           'paddle_waffle', 'paddle_mackerel', 'paddle_scoop', 'paddle_slipper', 'paddle_swatter', 'paddle_fan',
           'paddle_sponge', 'paddle_book', 'paddle_eraser', 'paddle_board'))
    into own, legend, gag
    from pingpong_inventory v join pingpong_items i on i.id = v.item_id where v.player_id = p.id;

  if wins >= 1 then ok := ok || 'win1'::text; end if;
  if wins >= 30 then ok := ok || 'win30'::text; end if;
  if wins >= 100 then ok := ok || 'win100'::text; end if;
  if wins + losses >= 50 then ok := ok || 'games50'::text; end if;
  if wins >= 10 and losses >= 10 then ok := ok || 'wl10'::text; end if;
  if p.win_streak >= 5 then ok := ok || 'streak5'::text; end if;
  if p.win_streak >= 10 then ok := ok || 'streak10'::text; end if;
  if meet >= 5 then ok := ok || 'meet5'::text; end if;
  if beat >= 10 then ok := ok || 'beat10'::text; end if;
  if rival >= 10 then ok := ok || 'rival10'::text; end if;
  if p.best_rally >= 20 then ok := ok || 'ai20'::text; end if;
  if p.best_rally >= 50 then ok := ok || 'ai50'::text; end if;
  if p.best_rally >= 100 then ok := ok || 'ai100'::text; end if;
  if own >= 10 then ok := ok || 'own10'::text; end if;
  if legend >= 1 then ok := ok || 'legend1'::text; end if;
  if gag >= 15 then ok := ok || 'gag15'::text; end if;
  if coalesce((n->>'perfects')::int, 0) >= 500 then ok := ok || 'perf500'::text; end if;
  if coalesce((n->>'centers')::int, 0) >= 300 then ok := ok || 'center300'::text; end if;
  if coalesce((n->>'smash_pts')::int, 0) >= 30 then ok := ok || 'smash30'::text; end if;
  if coalesce((n->>'chance_run')::int, 0) >= 10 then ok := ok || 'chance10'::text; end if;
  if coalesce((n->>'quick')::int, 0) >= 5 then ok := ok || 'quick5'::text; end if;
  if coalesce((n->>'aces')::int, 0) >= 20 then ok := ok || 'ace20'::text; end if;
  if coalesce((n->>'deuce_wins')::int, 0) >= 5 then ok := ok || 'deuce5'::text; end if;
  if coalesce((n->>'aizero')::int, 0) >= 5 then ok := ok || 'aizero'::text; end if;
  if coalesce((n->>'duck_wins')::int, 0) >= 10 then ok := ok || 'duck10'::text; end if;
  if coalesce((n->>'bread_perf')::int, 0) >= 100 then ok := ok || 'bread100'::text; end if;
  if coalesce((n->>'day_n')::int, 0) >= 20 then ok := ok || 'day20'::text; end if;
  if coalesce((n->>'dt_n')::int, 0) >= 50 then
    if (n->>'dt_sum')::numeric / (n->>'dt_n')::numeric < -50 then ok := ok || 'early'::text; end if;
    if (n->>'dt_sum')::numeric / (n->>'dt_n')::numeric > 50 then ok := ok || 'late'::text; end if;
  end if;
  -- 3단계
  if coalesce((n->>'gacha')::int, 0) >= 100 then ok := ok || 'gacha100'::text; end if;
  if coalesce((n->>'days_run')::int, 0) >= 5 then ok := ok || 'days5'::text; end if;
  if coalesce((n->>'days')::int, 0) >= 20 then ok := ok || 'days20'::text; end if;
  if exists (select 1 from jsonb_each_text(case when jsonb_typeof(n->'duo') = 'object' then n->'duo' else '{}'::jsonb end) d
             where d.value ~ '^[0-9]+$' and d.value::int >= 5) then ok := ok || 'duo5'::text; end if;
  return pingpong__ach_grant(p.id, ok);
end $$;

revoke all on function public.pingpong_gacha(text, text, int) from public;
grant execute on function public.pingpong_gacha(text, text, int) to anon, authenticated;
revoke all on function public.pingpong_buy(text, text, text) from public;
grant execute on function public.pingpong_buy(text, text, text) to anon, authenticated;
revoke all on function public.pingpong__ach_check(uuid) from public, anon, authenticated;

-- 확인 (8줄, grade = myth)
-- select id, pool, grade, on_sale from public.pingpong_items where grade = 'myth' order by id;

-- (main에 올린 뒤, 판매 시작할 때만) 뽑기·직접 구매에 넣기:
-- update public.pingpong_items set on_sale = true where grade = 'myth';
