-- 194 🏠 이웃의 가구 3: 낚시 영감·고양이 집사 가구 4개 + 193의 4개 (docs/dev/npc.md 12장 · 1/1 사용자: 모두 500)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__furn_npc → 195번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 192 다음에 — 193이 통째로 들어 있어서 193은 안 해도 된다.
--
--  · 가구 표에 8줄 — 미러볼·펭귄 옷걸이(가짜 펭귄) · 안 녹는 눈사람·숨바꼭질 양동이(눈사람 아이) · 낚시 의자·물고기 양동이(낚시 영감) · 캣타워·은쟁반 밥상(고양이 집사) (src/games/home/rules.js FURN_PRICE와 같게)
--  · pingpong__furn_npc → 누구의 가구인가 (rules.js FURN_NPC와 같게). 사기 규칙(192 pingpong_furn_buy)은 그대로
--  ⚠️ 나중에 192·193을 다시 실행하면 이 파일도 다시.

insert into public.pingpong_furniture(id, price, sort) values
  ('mirrorBall', 500, 83), ('penguinRack', 500, 84), ('miniSnowman', 500, 85), ('hideBucket', 500, 86),
  ('fishChair', 500, 87), ('fishBucket', 500, 88), ('catTower', 500, 89), ('silverDish', 500, 90)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

create or replace function public.pingpong__furn_npc(p_id text) returns text
language sql immutable set search_path = public as $$
  select case
    when p_id in ('clockMask', 'clockBag', 'clockWood') then 'late'
    when p_id in ('mirrorBall', 'penguinRack') then 'penguin'
    when p_id in ('miniSnowman', 'hideBucket') then 'snowkid'
    when p_id in ('fishChair', 'fishBucket') then 'angler'
    when p_id in ('catTower', 'silverDish') then 'butler'
  end
$$;
revoke all on function public.pingpong__furn_npc(text) from public, anon, authenticated;

-- 확인: 아래 줄 → 8
select count(*) from public.pingpong_furniture where price = 500 and pingpong__furn_npc(id) in ('penguin', 'snowkid', 'angler', 'butler');
