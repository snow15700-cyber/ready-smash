-- 205 🔴 신화 시리즈 탁구채 4개 등록 (docs/dev/paddle-myth.md)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 204 다음에.
--  · 적뢰도 · 선다운 .45 · 황금 건틀렛 · 미드나이트 132 — 탁구 뽑기(arena), 신화 등급(값·확률은 지금 신화와 같음)
--  · 처음엔 **안 파는 상태**(on_sale = false)로 이름만 올림 → 뽑기·직접 구매에 안 나옴. 파는 것은 206번이 켬
--  · 206으로 켠 뒤 205를 다시 실행해도 꺼지지 않음. 다른 표·함수·코인·가진 아이템은 안 건드림
--  · 확인: 마지막 줄 done = 'ok 205', paddles 4

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('paddle_katana',   'arena', 'paddle', 'myth', false),
  ('paddle_revolver', 'arena', 'paddle', 'myth', false),
  ('paddle_gauntlet', 'arena', 'paddle', 'myth', false),
  ('paddle_keytar',   'arena', 'paddle', 'myth', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

select 'ok 205' as done, (select count(*) from public.pingpong_items where cat = 'paddle' and grade = 'myth') as paddles;
