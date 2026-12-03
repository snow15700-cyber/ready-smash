-- 준비하시고, 스매시! — 64: 🐞 낚시 하루 판매 한도가 아침부터 꽉 차 있던 것 고침 (12/3)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (언제든, 40·34 뒤)
--
-- 원인: '오늘 날짜' 칸(players.fish_day) 하나를 두 숫자가 같이 씀
--   · fish_day_n     = 오늘 잡은 마리 수(34 행운 주사위, 던질 때 pingpong_fish_cast)
--   · fish_day_coins = 오늘 팔아 받은 코인(40 하루 한도 1000, 팔 때 pingpong_fish_sell·꽉 찬 가방)
-- 어제 1000을 다 팔고 → 오늘 첫 물고기를 던지면 fish_day만 오늘로 바뀌고 fish_day_coins(어제 1000)는 그대로
--   → 서버는 '오늘 이미 1000 팔았음'으로 봄 → 한 마리도 못 팖. (반대로 오늘 먼저 팔면 '오늘 첫 3마리' 행운이 어제 숫자로 사라짐)
-- 고침: 한 쪽이 날짜를 오늘로 바꿀 때 다른 쪽 숫자를 0으로 (트리거 — 잡기·팔기 함수는 그대로 둠)
--   · UPDATE ... SET 에 그 칸이 적혀 있을 때만 도는 트리거(update of 칸)라서 어느 쪽이 바꿨는지 정확히 앎
-- ⚠️ 로컬 가짜 서버(src/localServer.js)도 같이 고침.

create or replace function public.pingpong__fish_day_by_n() returns trigger
language plpgsql set search_path = public as $$
begin -- 던지기(fish_day_n)가 날짜를 바꿈 → 판 코인은 새 날이니 0
  if new.fish_day is distinct from old.fish_day then new.fish_day_coins := 0; end if;
  return new;
end $$;

create or replace function public.pingpong__fish_day_by_coins() returns trigger
language plpgsql set search_path = public as $$
begin -- 팔기(fish_day_coins)가 날짜를 바꿈 → 오늘 잡은 마리 수는 새 날이니 0
  if new.fish_day is distinct from old.fish_day then new.fish_day_n := 0; end if;
  return new;
end $$;

revoke all on function public.pingpong__fish_day_by_n() from public, anon, authenticated;
revoke all on function public.pingpong__fish_day_by_coins() from public, anon, authenticated;

drop trigger if exists pingpong_fish_day_by_n on public.pingpong_players;
create trigger pingpong_fish_day_by_n before update of fish_day_n on public.pingpong_players
  for each row execute function public.pingpong__fish_day_by_n();

drop trigger if exists pingpong_fish_day_by_coins on public.pingpong_players;
create trigger pingpong_fish_day_by_coins before update of fish_day_coins on public.pingpong_players
  for each row execute function public.pingpong__fish_day_by_coins();

-- 이미 꼬인 사람 바로잡기: 날짜는 오늘인데 오늘 판 기록(44 🛒 pingpong_fish_sold, 회차 번호 ÷ 10 = 한국 날짜 번호)이 없으면 오늘 판 코인 = 0
-- (오늘 판 적이 있는 사람은 그대로 — 그 숫자가 맞는지 알 수 없어서 건드리지 않음)
update public.pingpong_players p set fish_day_coins = 0
 where p.fish_day = (now() at time zone 'Asia/Seoul')::date and p.fish_day_coins > 0
   and not exists (select 1 from public.pingpong_fish_sold s
                    where s.player_id = p.id and (s.period / 10 = floor((extract(epoch from now()) * 1000 + 32400000) / 86400000)::bigint
                           or s.period = public.pingpong__fish_period(now()))); -- 주말·첫 쉬는 시간 전에 판 것은 지난 평일 회차로 적힘
