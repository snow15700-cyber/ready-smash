-- 조회용(읽기만 함, 아무것도 안 바뀜): 콘텐츠마다 한 판에 실제로 걸리는 시간 (docs/dev/carup.md 강화 부품 나누기)
-- Supabase → SQL Editor → New query에 통째로 붙여 넣고 Run → 나온 표를 그대로 보내기. 닉네임·번호는 안 나옴.
--  · 한판_중간초 = 한 판 자체(시작 → 끝)의 가운데 값 / 돌아오는_중간초 = 시작 → 다음 판 시작 (기다림·준비까지, 5분 넘게 쉰 것은 뺌)
--  · 낚시는 시작 시각이 안 남아서 '물고기 → 다음 물고기' 사이만 (잡동사니·놓친 것까지 들어간 진짜 간격, 3분 넘으면 뺌)
with r as (
  -- 09시 (버린 판 빼고)
  select '1. 09시 ' || case mode when 'endless' then '무한' else '일반' end as c, player_id as p, started_at as s, finished_at as e, least(floor(secs), 60)::numeric as parts
    from public.pingpong_commute_runs where finished_at is not null and not dropped and started_at > now() - interval '14 days'
  union all
  -- 탁구 (결과를 낸 판)
  select '2. 탁구 ' || case when m.kim then '김제빵' when m.mode = '1v1' then '1대1' else '2대2' end, mp.player_id, m.started_at, mp.reported_at, 20
    from public.pingpong_matches m join public.pingpong_match_players mp on mp.match_id = m.id
    where mp.reported_at is not null and m.started_at > now() - interval '14 days'
  union all
  -- 대어잡이 (끝까지 간 배)
  select '4. 대어 ' || case b.kind when 'home' then b.act || '막 귀항' else '줄 끊김' end, b.player_id, v.started_at, b.at,
         case when b.kind = 'home' then case b.act when 1 then 15 when 2 then 25 else 35 end else 10 end
    from public.pingpong_bf_pay b join public.pingpong_bf_voyages v on v.id = b.voyage_id where v.started_at > now() - interval '14 days'
), g as (
  -- 같은 사람의 다음 판(같은 큰 갈래) 시작까지
  select *, extract(epoch from e - s) as len, extract(epoch from lead(s) over w - s) as nxt, extract(epoch from lead(s) over w - e) as rest,
         (s at time zone 'Asia/Seoul')::date as d
    from r window w as (partition by p, left(c, 1) order by s)
), f as (
  select player_id as p, (at at time zone 'Asia/Seoul')::date as d, extract(epoch from lead(at) over (partition by player_id order by at) - at) as nxt
    from public.pingpong_fish_log where at > now() - interval '14 days'
), t as (
  select c, count(*) as n, count(distinct p) as who, count(distinct (p, d)) as days,
         round(avg(len) filter (where len between 0 and 1800)::numeric, 1) as a, percentile_cont(0.5) within group (order by len) filter (where len between 0 and 1800) as m,
         percentile_cont(0.5) within group (order by nxt) filter (where rest between 0 and 300) as q, round(avg(parts), 1) as parts
    from g group by c
  union all
  select '3. 낚시 1마리', count(*), count(distinct p), count(distinct (p, d)),
         round(avg(nxt) filter (where nxt < 180)::numeric, 1), null, percentile_cont(0.5) within group (order by nxt) filter (where nxt < 180), 5
    from f
)
select c as "콘텐츠", n as "판수", who as "사람", round(n::numeric / nullif(days, 0), 1) as "한사람_하루판수", a as "한판_평균초", round(m::numeric, 1) as "한판_중간초",
       round(q::numeric, 1) as "돌아오는_중간초", parts as "지금_부품", round((parts * 60 / nullif(coalesce(q, m), 0))::numeric, 1) as "지금_1분에"
  from t order by c;
