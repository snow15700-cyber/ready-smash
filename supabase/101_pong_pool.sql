-- 준비하시고, 스매시! — 101: 🗂️ 뽑기 통 바꾸기 (docs/dev/shop.md 8장 ③, 사용자 확정 12/12)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(99 뒤).
--
--  · '경기장 뽑기'(pool 'arena')가 화면에서 '🏓 탁구 뽑기'가 된다. 통 이름(키)은 그대로 'arena'.
--  · 탁구채·스매시 연출을 캐릭터 통('char')에서 탁구 통('arena')으로 옮긴다.
--    크리스마스 탁구채(pool 'xmas')·업적 보상(on_sale 상관없음)은 그대로 — 'char'인 것만 옮김.
--  · 천장 게이지는 숫자 그대로 이어 감: pity_char → 캐릭터 뽑기, pity_arena → 탁구 뽑기 (칸 이름 안 바꿈).
--  · 함수는 안 바뀜(뽑기 함수는 pool 칸으로 고름). 판매 여부(on_sale)도 안 건드림.
--  · ⚠️ test와 main은 같은 DB: 실행하는 순간 실서비스 뽑기도 바뀐다. main 화면이 아직 옛 안내('캐릭터 뽑기 = 탁구채…')면
--    안내 글과 실제가 어긋나므로 **test → main 합칠 때 바로 실행**.
--  · ⚠️ 07·08·09·99를 다시 실행하면 탁구채·스매시가 'char'로 돌아가므로 그 뒤 101도 다시.

update public.pingpong_items set pool = 'arena'
where cat in ('paddle', 'smash') and pool = 'char';

-- 확인 (char 칸에 paddle·smash가 0줄이면 끝)
select pool, cat, count(*) as n, count(*) filter (where on_sale) as on_sale
from public.pingpong_items group by pool, cat order by pool, cat;
