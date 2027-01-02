-- 195 🏠 이웃의 가구 4: 김제빵·별 보는 사람 가구 4개 + 194의 8개 (docs/dev/npc.md 12장 · 1/1 사용자: 모두 500)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 192 다음에 — 193·194가 통째로 들어 있어서 그 둘은 안 해도 된다.
--
--  · 가구 표에 12줄 — 194의 8개 + 작은 빵 오븐·소보로빵 방석(김제빵) · 별자리 무드등·별똥별 망원경(별 보는 사람) (src/games/home/rules.js FURN_PRICE와 같게)
--  · pingpong__furn_npc → 누구의 가구인가 (rules.js FURN_NPC와 같게). 사기 규칙(192 pingpong_furn_buy)은 그대로
--  ⚠️ 나중에 192·193·194를 다시 실행하면 이 파일도 다시.

insert into public.pingpong_furniture(id, price, sort) values
  ('mirrorBall', 500, 83), ('penguinRack', 500, 84), ('miniSnowman', 500, 85), ('hideBucket', 500, 86),
  ('fishChair', 500, 87), ('fishBucket', 500, 88), ('catTower', 500, 89), ('silverDish', 500, 90),
  ('breadOven', 500, 91), ('breadCushion', 500, 92), ('starLamp', 500, 93), ('starScope', 500, 94)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

create or replace function public.pingpong__furn_npc(p_id text) returns text
language sql immutable set search_path = public as $$
  select case
    when p_id in ('clockMask', 'clockBag', 'clockWood') then 'late'
    when p_id in ('mirrorBall', 'penguinRack') then 'penguin'
    when p_id in ('miniSnowman', 'hideBucket') then 'snowkid'
    when p_id in ('fishChair', 'fishBucket') then 'angler'
    when p_id in ('catTower', 'silverDish') then 'butler'
    when p_id in ('breadOven', 'breadCushion') then 'baker'
    when p_id in ('starLamp', 'starScope') then 'star'
  end
$$;
revoke all on function public.pingpong__furn_npc(text) from public, anon, authenticated;

-- 확인: 아래 줄 → 12
select count(*) from public.pingpong_furniture where price = 500 and pingpong__furn_npc(id) in ('penguin', 'snowkid', 'angler', 'butler', 'baker', 'star');
