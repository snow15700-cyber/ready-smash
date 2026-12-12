-- 📸 지금 상태 사진 찍기 (HANDOVER L-06) — 읽기만 함, 아무것도 안 바꿈. 몇 번 실행해도 됨.
-- 번호 없는 파일 = 서버에 '설치'하는 SQL이 아니라 결과를 보는 조회용. (check.cjs도 안 돌림)
-- 쓰는 법: Supabase SQL Editor에 통째로 붙여 넣고 Run → 결과 칸 하나(snapshot)를 복사해서 Claude에게 주기.
-- 언제: 부스트 끝나기 전(12/13) 한 번, 끝난 뒤(12/15쯤) 한 번 → 코인이 얼마나 풀렸는지 비교.

with p as (
  select coins, free_pulls, pieces, created_at, last_seen from public.pingpong_players
)
select json_build_object(
  'at_kst', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI'),
  'boost_pct', public.pingpong__boost_pct(now()),

  -- 🎄 크리스마스 판매·설정
  'xmas_items', (select json_build_object('all', count(*), 'on_sale', count(*) filter (where on_sale))
                 from public.pingpong_items where pool = 'xmas'),
  'xmas_config', (select coalesce(json_object_agg(key, value order by key), '{}'::json) from public.pingpong_xmas_config),
  'advent_opened', (select json_build_object('boxes', count(*), 'people', count(distinct player_id), 'coins', coalesce(sum(coins), 0))
                    from public.pingpong_xmas_checkin),
  'wishes', (select json_build_object('all', count(*), 'hidden', count(*) filter (where hidden))
             from public.pingpong_xmas_wishes),

  -- 🤝 주간 목표 (주마다 설정 + 보상 받은 사람 수)
  'goal_weeks', (select coalesce(json_agg(to_jsonb(w) || jsonb_build_object(
                     'got', (select count(*) from public.pingpong_goal_got g where g.week_id = w.id))
                   order by w.starts_at), '[]'::json)
                 from public.pingpong_goal_weeks w),

  -- 💰 코인 (모든 회원)
  'players', (select json_build_object(
      'count', count(*),
      'seen_7d', count(*) filter (where last_seen > now() - interval '7 days'),
      'seen_1d', count(*) filter (where last_seen > now() - interval '1 day'),
      'coins_sum', coalesce(sum(coins), 0),
      'coins_avg', round(coalesce(avg(coins), 0)),
      'coins_p50', percentile_disc(0.5) within group (order by coins),
      'coins_p90', percentile_disc(0.9) within group (order by coins),
      'coins_p99', percentile_disc(0.99) within group (order by coins),
      'coins_max', max(coins),
      'free_pulls_sum', coalesce(sum(free_pulls), 0),
      'pieces_sum', coalesce(sum(pieces), 0)) from p),
  'coins_groups', (select coalesce(json_object_agg(g, n order by g), '{}'::json) from (
      select case when coins < 1000 then '0_~1천' when coins < 5000 then '1_1천~5천'
                  when coins < 10000 then '2_5천~1만' when coins < 50000 then '3_1만~5만'
                  else '4_5만~' end g, count(*) n
      from p group by 1) t),
  'items_owned', (select count(*) from public.pingpong_inventory)
) as snapshot;
