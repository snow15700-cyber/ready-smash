-- 206 🔴 신화 시리즈 탁구채 4개 판매 켜기 (205 다음에, ⚠️ 새 화면이 main에 올라간 뒤에)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨.
--  · 이때부터 탁구 뽑기와 직접 구매(10,000코인 · 조각 1,000)에 나옴
--  · 다시 끄려면: update public.pingpong_items set on_sale = false where cat = 'paddle' and grade = 'myth';
--  · 확인: 마지막 줄 done = 'ok 206', on_sale 4

update public.pingpong_items set on_sale = true
 where id in ('paddle_katana', 'paddle_revolver', 'paddle_gauntlet', 'paddle_keytar');

select 'ok 206' as done, (select count(*) from public.pingpong_items where cat = 'paddle' and grade = 'myth' and on_sale) as on_sale;
