-- 준비하시고, 스매시! — 93: 🧹 오래된 기록 정리 90일 (docs/public-launch/HANDOVER.md P-07, 사용자 결정 12/10: 90일)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__cleanup → 174번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 이 파일은 함수만 만들고 아무것도 지우지 않는다.
-- 지우기는 맨 아래 '쓰는 법' 줄을 따로 실행 (한 달에 한 번쯤, 또는 자동 예약).
--
-- 무엇을 지우나 (90일 = 한국 시간 기준이 아니라 지금으로부터 90×24시간 전)
--   · 낚시 기록 pingpong_fish_log: 90일 지난 것. 단 남기는 것 —
--       ① 전체 기간 월척 랭킹 위 100칸(80 pingpong_fish_rank_all 'all'과 같은 순서: cm 큰 순·먼저 잡은 순)
--       ② 사람마다 가장 큰 10마리 (내 최고 기록·내 순위, 그리고 '처음 10마리 행운 주사위'(39 fish_dice)가 다시 생기지 않게)
--   · 경기 기록 pingpong_matches(+ 선수 줄 match_players는 같이 지워짐): 시작한 지 90일 지난 것
--       전적 숫자(승·패·연승)·상대 전적(h2h)·업적은 다른 표에 있어서 그대로. 빠른 매치 실력 추정(62)은 최근 90일 판으로만 셈
--   · 대어잡이 배 pingpong_bf_voyages(+ 선원·잡은 기록): 90일 지난 배 중 '들고 돌아온 물고기'가 없는 배만
--       (크기 명예의 전당 74·80은 들고 돌아온 배를 읽으므로 그런 배는 끝까지 남김)
--   · 물고기 팔린 수 pingpong_fish_sold: 90일보다 오래된 회차 (값 매기기는 지난 9회차만 봄)
--   · 끝난 로그인 pingpong_sessions: 만료됐거나 90일 절대 만료(86)를 넘은 것
-- 지우지 않는 것: 09시 판 기록(이미 사람마다 300판까지만 남김, 명예의 전당 첫 클리어 시각에 씀) · 계정·가방·도감·업적·소원·출석 등
--
-- 결과: { fish_log, matches, bf_voyages, fish_sold, sessions } 지운 줄 수

create or replace function public.pingpong__cleanup(p_days int default 90) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cut timestamptz := now() - make_interval(days => greatest(coalesce(p_days, 90), 30));   -- 30일보다 짧게는 못 함 (실수 막기)
  n_fish int; n_match int; n_bf int; n_sold int; n_sess int;
begin
  with keep as (
    select id from (select id from pingpong_fish_log order by cm desc, at, id limit 100) a
    union
    select id from (select id, row_number() over (partition by player_id order by cm desc, at, id) as k from pingpong_fish_log) b where k <= 10
  )
  delete from pingpong_fish_log l where l.at < cut and not exists (select 1 from keep where keep.id = l.id);
  get diagnostics n_fish = row_count;

  delete from pingpong_matches where started_at < cut;
  get diagnostics n_match = row_count;

  delete from pingpong_bf_voyages v where v.started_at < cut
    and not exists (select 1 from pingpong_bf_catches c where c.voyage_id = v.id and c.home_at is not null);
  get diagnostics n_bf = row_count;

  delete from pingpong_fish_sold where period < pingpong__fish_period(cut);
  get diagnostics n_sold = row_count;

  delete from pingpong_sessions where expires_at < now() or created_at < now() - interval '90 days';
  get diagnostics n_sess = row_count;

  return json_build_object('cut', cut, 'fish_log', n_fish, 'matches', n_match, 'bf_voyages', n_bf, 'fish_sold', n_sold, 'sessions', n_sess);
end $$;
-- 운영자만 (SQL Editor·예약 작업). 브라우저(anon)는 못 부름
revoke all on function public.pingpong__cleanup(int) from public, anon, authenticated;

-- ───────── 쓰는 법 (필요할 때 '--'를 지우고 실행) ─────────
-- 지금 정리하기 (한 달에 한 번쯤):
-- select public.pingpong__cleanup(90);
--
-- 자동으로 매달 2일 새벽 4시(한국)에 정리 — Supabase 대시보드 → Database → Extensions에서 pg_cron을 켠 뒤 한 번만:
-- select cron.schedule('pingpong-cleanup', '0 19 1 * *', $$select public.pingpong__cleanup(90)$$);   -- 19시 UTC = 다음 날 4시 KST
-- 자동 예약 끄기:  select cron.unschedule('pingpong-cleanup');
