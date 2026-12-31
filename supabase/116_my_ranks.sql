-- 준비하시고, 스매시! — 116: 광장 오른쪽 위 내 순위 3칸 (탁구 승수 · 낚시 이번 주 · 09시 제일 높은 순위 맵)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_my_ranks → 187번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 115 다음에.
--
--  · 읽기 전용 함수 하나 추가 (표·코인·기존 함수 안 바꿈)
--  · 탁구: 1v1 + 2v2 총 승리 합계 순위 (pingpong_ranking 'wins'와 같은 기준)
--  · 낚시: 이번 주(월요일마다 초기화) 월척 순위 중 내 가장 높은 순위 (80 pingpong_fish_rank_all 'week'와 같은 기준)
--  · 09시: 명예의 전당(60초 클리어) 우선, 없으면 아깝게 놓친 TOP 10 중 내 순위가 제일 높은 맵 (동률이면 네온 > 소풍 > 퇴근 > 출근)

create or replace function public.pingpong_my_ranks(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_wins int;
  v_pp json := null;
  v_since timestamptz;
  v_fish_cm int;
  v_fish json := null;
  v_cm json := null;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;

  -- 1. 탁구 (1v1 + 2v2 총 승리 순위)
  v_wins := coalesce(pl.wins_1v1, 0) + coalesce(pl.wins_2v2, 0);
  if v_wins > 0 then
    v_pp := json_build_object(
      'rank', (select count(*)::int + 1 from pingpong_players where wins_1v1 + wins_2v2 > v_wins),
      'wins', v_wins
    );
  end if;

  -- 2. 낚시 이번 주 순위 (잡은 물고기 1마리 = 1칸, 내 가장 높은 순위)
  v_since := pingpong__fish_week_start();
  select max(cm) into v_fish_cm from pingpong_fish_log where player_id = pl.id and at >= v_since;
  if v_fish_cm is not null then
    v_fish := json_build_object(
      'rank', (select count(*)::int + 1 from pingpong_fish_log where at >= v_since and cm > v_fish_cm),
      'cm', v_fish_cm
    );
  end if;

  -- 3. 09시 순위: 명예의 전당(60초 클리어) 우선, 없으면 아깝게 놓친 TOP 10
  --    4개 맵 중 순위가 가장 높은 맵 (동률이면 상위 맵: 네온 > 소풍 > 퇴근 > 출근)
  with f as (
    select course, player_id,
           row_number() over (partition by course order by coalesce(endless_best, 60) desc, endless_at asc nulls last, cleared_at, id)::int as rank
    from pingpong_commute_fame
    where course in ('morning', 'evening', 'night', 'gaiden')
  )
  select json_build_object('rank', f.rank, 'course', f.course, 'kind', 'fame')
    into v_cm
  from f
  where f.player_id = pl.id
  order by f.rank asc, array_position(array['gaiden', 'night', 'evening', 'morning'], f.course) asc
  limit 1;

  if v_cm is null then
    with t as (
      select course, player_id,
             rank() over (partition by course order by secs desc)::int as rank
      from pingpong_commute_top
      where course in ('morning', 'evening', 'night', 'gaiden')
    )
    select json_build_object('rank', t.rank, 'course', t.course, 'kind', 'top')
      into v_cm
    from t
    where t.player_id = pl.id
    order by t.rank asc, array_position(array['gaiden', 'night', 'evening', 'morning'], t.course) asc
    limit 1;
  end if;

  return json_build_object('status', 'ok', 'pingpong', v_pp, 'fish', v_fish, 'commute', v_cm);
end $$;

revoke all on function public.pingpong_my_ranks(text) from public;
grant execute on function public.pingpong_my_ranks(text) to anon, authenticated;
