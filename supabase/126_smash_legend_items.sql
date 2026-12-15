-- 준비하시고, 스매시! — 126: 🌟 전설 스매시 연출 8종 (docs/dev/smash-legend.md, 12/15 사용자 이름 확정)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(99·101 뒤).
--
--  · 카테고리 'smash', 🏓 탁구 뽑기 통('arena' — 101에서 스매시 연출이 옮겨 간 통), 등급 전설.
--  · src/items.js smash_winter … smash_triangle 와 같게.
--  · ⚠️ 처음엔 판매 안 함(on_sale = false): test와 main은 같은 DB라, main 화면에 아직 없는 아이템이
--    실서비스 뽑기에서 나오면 안 됨. test → main 합친 뒤 관리자 '🏷️ 아이템 판매'(98)에서 켜거나 맨 아래 줄 실행.
--    다시 실행해도 on_sale은 건드리지 않음.
--  · 보기만 다름 + 멈춤 시간만 다름(짧은 버전 1.0~1.1초 · 컷신 3.2초 — 매치 포인트(4점+)·랠리 30회+일 때, match.js smashCut).

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('smash_winter',   'arena', 'smash', 'legend', false),
  ('smash_samurai',  'arena', 'smash', 'legend', false),
  ('smash_western',  'arena', 'smash', 'legend', false),
  ('smash_bakery',   'arena', 'smash', 'legend', false),
  ('smash_fishing',  'arena', 'smash', 'legend', false),
  ('smash_neon',     'arena', 'smash', 'legend', false),
  ('smash_meteor',   'arena', 'smash', 'legend', false),
  ('smash_triangle', 'arena', 'smash', 'legend', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- 확인 (8줄)
-- select id, pool, grade, on_sale from public.pingpong_items where id like 'smash_%' order by id;

-- (main에 올린 뒤, 판매 시작할 때만) 뽑기·직접 구매에 넣기:
-- update public.pingpong_items set on_sale = true where cat = 'smash' and grade = 'legend';
