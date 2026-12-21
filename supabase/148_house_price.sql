-- 준비하시고, 스매시! — 148: 🏢 부동산 집 가격 바꾸기 (12/21 사용자: 원룸 2,980 · 투룸 6,980 · 쓰리룸 14,980)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 122 뒤에.
--
--  · 가격 함수 pingpong__house_price 하나만 다시 만듦 (집 사기 함수·표는 그대로, 이미 산 집은 그대로)
--  · src/games/home/rules.js HOUSE_PRICE · src/localServer.js와 같게
--  · 실행 전엔 화면 가격(새 값)과 서버가 빼는 코인(옛 값 2,000·6,000·15,000)이 달라짐

create or replace function public.pingpong__house_price(p_house text) returns int
language sql immutable set search_path = public, extensions as $$
  select case when p_house = any(array['1-A', '1-B', '1-C', '2-A', '2-B', '2-C', '3-A', '3-B']) then
    case left(p_house, 1) when '1' then 2980 when '2' then 6980 when '3' then 14980 end end
$$;
revoke all on function public.pingpong__house_price(text) from public, anon, authenticated;

-- 확인: 2980 · 6980 · 14980
select pingpong__house_price('1-A') as one_room, pingpong__house_price('2-A') as two_room, pingpong__house_price('3-A') as three_room;
