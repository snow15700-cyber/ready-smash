-- 준비하시고, 스매시! — 99: 💥 스매시 연출 아이템 (docs/dev/smash.md 3단계, 사용자 확정 12/12)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(06 뒤).
--
--  · 카테고리 'smash'(예전 '궤적' 자리 — 궤적 아이템은 서버에 하나도 없었음). 캐릭터 뽑기 통.
--  · 기본 스매시(smash_basic)는 모두 가진 기본 아이템이라 표에 넣지 않음(다른 카테고리의 기본과 같음).
--  · 고급 3종 = src/items.js와 같게. 처음엔 판매 안 함(on_sale = false):
--    test에서만 보이는 아이템이 실서비스(main) 뽑기에서 먼저 나오지 않게. main에 올린 뒤 관리자 화면
--    '🏷️ 아이템 판매'(98)에서 하나씩 켜거나 맨 아래 줄을 실행. 다시 실행해도 on_sale은 건드리지 않음.
--  · 장착은 원래 함수 그대로(pingpong_equip(p_token, 'smash', 아이템 id) — 가진 것만, 카테고리 맞는 것만).
--  · 보기만 다름 + 멈춤 시간만 연출마다 0.7~1.1초 안에서 조금 다름(판정·코인·전적과 상관없음).

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('smash_fire',  'char', 'smash', 'rare', false),
  ('smash_bolt',  'char', 'smash', 'rare', false),
  ('smash_comic', 'char', 'smash', 'rare', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- (main에 올린 뒤, 판매 시작할 때만) 뽑기·직접 구매에 넣기:
-- update public.pingpong_items set on_sale = true where cat = 'smash';
