-- 준비하시고, 스매시! — 67: 🐞 로그인한 사람의 낚시 도감을 서버에서 못 불러오던 것 (docs/dev/fishing/market.md 8장, 12/5)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (아무 때나)
--
--  · pingpong_fish_dex가 'stable'(읽기만)로 만들어져 있었는데, 안에서 로그인 확인(pingpong__session_player)이 로그인 기한·마지막 접속을 고쳐 씀(UPDATE)
--    → Supabase(PostgREST)는 stable 함수를 '읽기만 하는 거래'로 돌려서 로그인한 사람은 늘 오류(cannot execute UPDATE in a read-only transaction)
--    → 브라우저는 그동안 그 기기의 손님 도감을 대신 보여 줘서 PC·휴대폰 도감이 달랐음(12/5부터는 '못 불러옴'으로 보임)
--  · 고침: 보통(volatile) 함수로. 내용은 그대로 (잡은 기록은 처음부터 서버에 잘 쌓이고 있었음)

alter function public.pingpong_fish_dex(text) volatile;
