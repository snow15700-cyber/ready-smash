-- 준비하시고, 스매시! — 108: 🎉 이번 주 코인 +150% 조기 종료 (12/13 사용자 요청, accounts.md 7-1)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 107과 순서 상관없음 (107은 이 함수를 부르기만 함).
--
--  · 77의 기간(2026-12-14 00:00까지)을 끝냄: 이제 언제든 0 → 경기·혼자 하기·09시 모두 기본 규칙 + 쉬는 시간 +50%가 다시 돌아옴
--  · 화면은 src/breaks.js BOOST.end (12/13 0시로 당겨 둠, 띠·안내 숨김) · 로컬 가짜 서버도 같은 BOOST를 씀
--  · 다음 이벤트를 열 때는 이 함수만 다시 (기간을 넣어서)

create or replace function public.pingpong__boost_pct(p_at timestamptz) returns int
language sql immutable as $$
  select 0
$$;
revoke all on function public.pingpong__boost_pct(timestamptz) from public, anon, authenticated;

-- 확인 (0이 나오면 끝)
-- select public.pingpong__boost_pct(now());
