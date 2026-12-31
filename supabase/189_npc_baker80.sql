-- 189 🧭 김제빵 ⑤ 한 랠리 200 → 80번 (docs/dev/npc.md 3장, 사용자 확정 12/31)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 186 뒤에 (159·161·163·186을 다시 실행하면 189도 다시).
--  · 목표 숫자 하나만 바뀜. 다른 부탁·보상·이미 끝낸 단계는 그대로
--  · 김제빵 ⑤를 하던 중이고 이미 한 랠리 80번을 넘긴 사람은 다 한 것으로 인정 (말을 걸면 보상)
--  · 숫자는 src/games/npc/data.js(quests)와 같게
--  · 확인: 마지막 줄 done = 'ok 189' · supabase/check_l01.sql 결과 0줄.
create or replace function public.pingpong__npc_goal(p_npc text, p_step int) returns int language sql immutable as $$
  select (case p_npc when 'baker' then array[100, 500, 60, 1000, 80] when 'late' then array[60, 10, 60, 20, 306]
                     when 'angler' then array[10, 8, 3, 3, 1] when 'butler' then array[3, 10, 30, 80, 2]
                     when 'penguin' then array[60, 10, 1, 3, 4] when 'snowkid' then array[3, 2, 3, 8, 5] when 'star' then array[5, 3, 20, 5, 3] end)[p_step + 1] $$;
revoke all on function public.pingpong__npc_goal(text, int) from public, anon, authenticated;

update public.pingpong_npc set n = 80 where npc_id = 'baker' and step = 4 and taken_at is not null and n > 80;   -- 수첩에 '150/80'으로 안 보이게

select 'ok 189' as done;
