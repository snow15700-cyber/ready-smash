-- 62 🔀 랜덤 매칭 3단계 (docs/dev/modes.md 6장): 줄 선 사람들의 '실력'을 꺼내는 함수 하나.
--  · 실력 = 전체 승률(2승 2패를 미리 깐 값) 반 + 최근 10판 승률(1승 1패를 미리 깐 값) 반 → 0~1, 판이 없으면 0.5
--  · 패도 셈(화면엔 안 보임) · 김제빵 낀 판은 빼고 · 결과를 낸 판만
--  · 짝 정하는 PC(줄 맨 앞)가 한 번에 8명까지 부름. 숫자만 돌려줌(이름·전적 X). 표는 그대로 잠금, 이 함수만 anon에
-- 여러 번 실행해도 됨. 다른 파일과 순서 상관없음(13·27 뒤).
create or replace function public.pingpong_rm_skill(p_ids uuid[]) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'skill', coalesce(json_object_agg(s.id, s.sk), '{}'::json))
  from (
    select q.id,
      round(((coalesce(a.w, 0) + 2)::numeric / (coalesce(a.n, 0) + 4)) * 0.5
          + ((coalesce(r.w, 0) + 1)::numeric / (coalesce(r.n, 0) + 2)) * 0.5, 3) as sk
    from (select distinct u.id from unnest((coalesce(p_ids, '{}'::uuid[]))[1:8]) as u(id) where u.id is not null) q
    left join lateral (
      select count(*) as n, count(*) filter (where mp.won) as w
      from pingpong_match_players mp join pingpong_matches m on m.id = mp.match_id
      where mp.player_id = q.id and mp.won is not null and not m.kim
    ) a on true
    left join lateral (
      select count(*) as n, count(*) filter (where z.won) as w from (
        select mp.won from pingpong_match_players mp join pingpong_matches m on m.id = mp.match_id
        where mp.player_id = q.id and mp.won is not null and not m.kim
        order by mp.reported_at desc nulls last limit 10
      ) z
    ) r on true
  ) s
$$;
revoke all on function public.pingpong_rm_skill(uuid[]) from public;
grant execute on function public.pingpong_rm_skill(uuid[]) to anon, authenticated;
