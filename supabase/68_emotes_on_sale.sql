-- 준비하시고, 스매시! — 68: 😀 감정표현 25개를 캐릭터 뽑기 통·직접 구매에 넣기 (docs/dev/emotes.md 5단계)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 67 다음에.
--
--  · 뽑기 확률은 다른 아이템과 같음(일반 70 / 고급 25 / 전설 5%, 등급 안에서 고르게) — 06_shop.sql 그대로
--  · ⚠️ main(진짜 사이트)에 감정표현 화면이 들어간 뒤에 실행: 먼저 실행하면 옛 화면에서 '이름 없는 아이템'이 뽑힘
--  · 다시 빼려면: update public.pingpong_items set on_sale = false where cat = 'emote';

update public.pingpong_items set on_sale = true where cat = 'emote' and pool <> 'xmas' and not on_sale; -- 🎄 연말 감정표현(81)은 오픈 날 따로
