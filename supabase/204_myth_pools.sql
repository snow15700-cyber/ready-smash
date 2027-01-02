-- 204 🔴 신화는 자기 뽑기 통에서만 (1/2 사용자)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 198을 실행해 둔 상태여야 함.
--  · 탁구 뽑기 = 신화 스매시 연출(나중에 탁구채도) · 캐릭터 뽑기 = 신화 감정표현(승리 포즈, 나중에 몸 · 머리 · 악세사리도)
--  · 예전엔 신화 16종이 모든 통에서 같이 나왔음. 확률(신화 2%, 가진 사람 0.5%) · 값 · 천장 · 가진 아이템은 그대로
--  · 함수 pingpong_gacha 하나만 다시 만듦 (198 기반). 198을 다시 실행하면 204도 다시
--  · 확인: 마지막 줄 done = 'ok 204', smash_arena 8 · emote_char 8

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
    -- 204: 신화도 그 통의 것만 (탁구 = 스매시 연출 · 탁구채, 캐릭터 = 감정표현 · 몸 · 머리 · 악세사리) — 판매 중인 신화가 없으면 천장이면 전설, 아니면 일반
    if g = 'myth' then
      if exists (select 1 from pingpong_items where grade = 'myth' and pool = p_pool and on_sale) then
        select id into it from pingpong_items where grade = 'myth' and pool = p_pool and on_sale order by random() limit 1;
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

select 'ok 204' as done,
  (select count(*) from public.pingpong_items where grade = 'myth' and cat = 'smash' and pool = 'arena' and on_sale) as smash_arena,
  (select count(*) from public.pingpong_items where grade = 'myth' and cat = 'emote' and pool = 'char' and on_sale) as emote_char;
