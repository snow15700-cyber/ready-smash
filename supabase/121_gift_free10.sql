-- 준비하시고, 스매시! — 121: 🎁 전원 무료 뽑기 +10회 (12/15 사용자 결정, 뽑기 중 3D 오류 사과·크리스마스 선물)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. **여러 번 실행해도 한 번만 들어감**(pingpong_config 'gift_1215_free10'에 표시).
--  · 지금 있는 모든 계정의 free_pulls +10 (= 10연 뽑기 한 번, 캐릭터·탁구·🎄 어느 뽑기 통에서나 같이 씀)
--  · 손님(계정 없음)은 대상 아님. 지급 뒤에 가입한 사람도 대상 아님.
--  · 코인 기록(97)에 src 'sql', 무료 횟수 +10으로 한 사람씩 남음
do $$
begin
  if not exists (select 1 from public.pingpong_config where key = 'gift_1215_free10') then
    update public.pingpong_players set free_pulls = free_pulls + 10;
    insert into public.pingpong_config(key, value) values ('gift_1215_free10', now()::text);
  end if;
end $$;

-- 확인: 언제 줬는지 + 남은 무료 뽑기 합계
select (select value from public.pingpong_config where key = 'gift_1215_free10') as "지급 시각",
       count(*) as "계정 수", sum(free_pulls) as "남은 무료 뽑기 합계"
from public.pingpong_players;
