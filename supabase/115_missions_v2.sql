-- 준비하시고, 스매시! — 115: 오늘의 미션 개편 (09시·탁구·낚시 각 1개 + 🎄 크리스마스 2개 = 총 5개)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다.
-- (21_missions · 24_sets · 75_commute_neon · 82_xmas_fish · 84_xmas_advent · 90_xmas_guard · 105_bigfish_coins 뒤에 실행)
--
-- 규칙 (사용자 확정 12/14):
--  · 평소 3개: 🚗 09시 1개 + 🏓 탁구 1개 + 🎣 낚시 1개
--  · 크리스마스 기간(2026-12-14 ~ xmas_end): 🎄 크리스마스 전용 2개 추가 → 총 5개 (종료 시 자동 3개 복귀)
--  · 사람마다 매일(한국 날짜) 다른 미션 배정 (player_id + 날짜 FNV-1a 해시, src/missions.js와 100% 동일)
--  · 네온 출근길 해금자(출근·퇴근·소풍 중 2개 클리어)는 09시 칸에서 네온 출근길 미션이 높은 비중(2/3)으로 등장
--  · 보상(B안): 개당 +30코인 · 기본 3개 다 깨면 +50코인 · 🎄 크리스마스 2개 다 깨면 따로 +50코인 (+ 곰돌이 세트 보너스)
--  · 09시·낚시·대어잡이·소원·선물상자는 서버 DB 기록을 직접 확인(pingpong_mission_sync / pingpong_missions)
--  · 광장 활동(눈싸움·둘레길·사진·모닥불)은 pingpong_mission_event(p_token, p_kind)로 확인 (오늘 내 목록에 있을 때만)

-- 1) 31비트 FNV-1a 해시 (src/missions.js missionHash와 비트 단위 동일)
create or replace function public.pingpong__mission_hash(p_key text) returns int
language plpgsql immutable set search_path = public as $$
declare
  h bigint := 2166136261;
  i int;
  c int;
begin
  for i in 1..length(coalesce(p_key, '')) loop
    c := ascii(substr(p_key, i, 1));
    h := ((h # c) * 16777619) & 4294967295;
  end loop;
  return (h & 2147483647)::int;
end $$;
revoke all on function public.pingpong__mission_hash(text) from public, anon, authenticated;

-- 2) 크리스마스 미션 활성 여부 (2026-12-14부터 xmas_end까지)
create or replace function public.pingpong__xmas_missions_on(d date) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select d >= date '2026-12-14' and not pingpong__xmas_ended();
$$;
revoke all on function public.pingpong__xmas_missions_on(date) from public, anon, authenticated;

-- 3) 네온 출근길 해금 여부 (출근·퇴근·소풍 중 2개 이상 클리어)
create or replace function public.pingpong__player_has_neon(p_id uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((
    select (select count(*) from unnest(s.clears) c where c in ('morning', 'evening', 'night')) >= 2
      from pingpong_commute_save s where s.player_id = p_id
  ), false);
$$;
revoke all on function public.pingpong__player_has_neon(uuid) from public, anon, authenticated;

-- 4) 개인별 오늘의 미션 목록 (src/missions.js missionsFor와 동일)
create or replace function public.pingpong__missions_for(
  p_id uuid,
  d date,
  p_neon boolean default false,
  p_xmas boolean default null
) returns text[]
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  v_xmas boolean := coalesce(p_xmas, pingpong__xmas_missions_on(d));
  seed text := coalesce(p_id::text, 'guest') || ':' || d::text;
  cm_gen text[] := array['cm_run1', 'cm_run2', 'cm_30s', 'cm_60s'];
  cm_neon text[] := array['cm_neon1', 'cm_neon2', 'cm_neon30', 'cm_neon60'];
  cm_pool text[];
  tt_pool text[] := array['new_opp', 'duo', 'win1', 'rally10', 'perf3', 'cheer3'];
  fish_pool text[];
  xm_pool text[] := array['xm_snow2', 'xm_snow3', 'xm_snow5', 'xm_snowdown', 'xm_trail', 'xm_wish', 'xm_photo', 'xm_campfire', 'xm_gift'];
  m_cm text;
  m_tt text;
  m_fish text;
  i int;
  j int;
begin
  cm_pool := case when coalesce(p_neon, false) then cm_neon || cm_neon || cm_gen else cm_gen end;
  m_cm := cm_pool[1 + (pingpong__mission_hash(seed || ':cm') % array_length(cm_pool, 1))];
  m_tt := tt_pool[1 + (pingpong__mission_hash(seed || ':tt') % array_length(tt_pool, 1))];
  fish_pool := case when v_xmas
    then array['fish_3', 'fish_5', 'fish_sell', 'bf_play', 'fish_xmas']
    else array['fish_3', 'fish_5', 'fish_sell', 'bf_play']
  end;
  m_fish := fish_pool[1 + (pingpong__mission_hash(seed || ':fish') % array_length(fish_pool, 1))];

  if not v_xmas then
    return array[m_cm, m_tt, m_fish];
  end if;

  i := pingpong__mission_hash(seed || ':xm1') % 9;
  j := pingpong__mission_hash(seed || ':xm2') % 8;
  if j >= i then j := j + 1; end if;
  -- 눈덩이 2명 동시(0)와 3명 동시(1)는 같은 날 겹치지 않게
  if (i = 0 and j = 1) or (i = 1 and j = 0) then j := 2; end if;

  return array[m_cm, m_tt, m_fish, xm_pool[i + 1], xm_pool[j + 1]];
end $$;
revoke all on function public.pingpong__missions_for(uuid, date, boolean, boolean) from public, anon, authenticated;

-- 호환용 (날짜만 넘길 때)
create or replace function public.pingpong__missions_of(d date) returns text[]
language sql stable security definer set search_path = public, extensions as $$
  select pingpong__missions_for(null, d, false, null);
$$;
revoke all on function public.pingpong__missions_of(date) from public, anon, authenticated;

-- 5) 오늘 미션 상태 (날짜가 바뀌었거나 옛 형식이면 새로 초기화)
create or replace function public.pingpong__mission_today(p pingpong_players) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_xmas boolean := pingpong__xmas_missions_on(today);
begin
  if p.mission->>'d' = today::text and (p.mission ? 'v') and (p.mission->>'v')::int = 2 then
    -- 크리스마스가 중간에 켜지거나 꺼졌으면 반영
    if coalesce((p.mission->>'xmas')::boolean, false) <> v_xmas then
      return p.mission || jsonb_build_object('xmas', v_xmas);
    end if;
    return p.mission;
  end if;
  return jsonb_build_object(
    'v', 2,
    'd', today::text,
    'done', '[]'::jsonb,
    'cheer', 0,
    'snow', 0,
    'neon', pingpong__player_has_neon(p.id),
    'xmas', v_xmas
  );
end $$;
revoke all on function public.pingpong__mission_today(pingpong_players) from public, anon, authenticated;

-- 선수 상태 기준 오늘의 미션 ID 배열
create or replace function public.pingpong__mission_list(p_id uuid, ms jsonb) returns text[]
language sql stable security definer set search_path = public, extensions as $$
  select pingpong__missions_for(
    p_id,
    (ms->>'d')::date,
    coalesce((ms->>'neon')::boolean, false),
    coalesce((ms->>'xmas')::boolean, pingpong__xmas_missions_on((ms->>'d')::date))
  );
$$;
revoke all on function public.pingpong__mission_list(uuid, jsonb) from public, anon, authenticated;

-- 6) 화면용 JSON (진행도 cur / goal 포함)
create or replace function public.pingpong__mission_json(p_id uuid, ms jsonb) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  today date := (ms->>'d')::date;
  day_start timestamptz := today::timestamp at time zone 'Asia/Seoul';
  arr text[] := pingpong__mission_list(p_id, ms);
  v_xmas boolean := array_length(arr, 1) >= 5;
  n_cm int := 0;
  n_neon int := 0;
  n_fish int := 0;
  n_like int := 0;
  n_cheer int := coalesce((ms->>'cheer')::int, 0);
  n_snow int := coalesce((ms->>'snow')::int, 0);
  v_list json;
begin
  if 'cm_run2' = any(arr) then
    select count(*) into n_cm from pingpong_commute_runs where player_id = p_id and finished_at >= day_start;
  end if;
  if 'cm_neon2' = any(arr) then
    select count(*) into n_neon from pingpong_commute_runs where player_id = p_id and course = 'gaiden' and finished_at >= day_start;
  end if;
  if 'fish_3' = any(arr) or 'fish_5' = any(arr) then
    select count(*) into n_fish from pingpong_fish_log where player_id = p_id and at >= day_start;
  end if;
  if 'xm_wish' = any(arr) then
    select count(*) into n_like from pingpong_xmas_wish_likes where player_id = p_id and created_at >= day_start;
  end if;

  select json_agg(json_build_object(
    'id', id,
    'done', (ms->'done') ? id,
    'xmas', n > 3,
    'cur', case id
      when 'cm_run2' then least(n_cm, 2)
      when 'cm_neon2' then least(n_neon, 2)
      when 'fish_3' then least(n_fish, 3)
      when 'fish_5' then least(n_fish, 5)
      when 'cheer3' then least(n_cheer, 3)
      when 'xm_snow5' then least(n_snow, 5)
      when 'xm_wish' then least(n_like, 3)
      else null end,
    'goal', case id
      when 'cm_run2' then 2
      when 'cm_neon2' then 2
      when 'fish_3' then 3
      when 'fish_5' then 5
      when 'cheer3' then 3
      when 'xm_snow5' then 5
      when 'xm_wish' then 3
      else null end
  ) order by n) into v_list
  from unnest(arr) with ordinality as x(id, n);

  return json_build_object(
    'day', ms->>'d',
    'xmas', v_xmas,
    'list', coalesce(v_list, '[]'::json),
    'cheer', n_cheer,
    'snow', n_snow
  );
end $$;
revoke all on function public.pingpong__mission_json(uuid, jsonb) from public, anon, authenticated;

-- 7) 미션 달성 지급 (B안: 개당 +30 · 기본 3개 올클 +50 · 🎄 2개 올클 +50 · 곰돌이 세트 보너스)
create or replace function public.pingpong__mission_grant(p_id uuid, ms jsonb, ids text[]) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  today_list text[] := pingpong__mission_list(p_id, ms);
  fresh text[] := array[]::text[];
  v_id text;
  v_coins int := 0;
  had_base boolean := false;
  had_xmas boolean := false;
  base_now boolean := false;
  xmas_now boolean := false;
  has_xmas boolean := array_length(today_list, 1) >= 5;
  st record;
  v_set int := 0;
begin
  had_base := (ms->'done') ? today_list[1] and (ms->'done') ? today_list[2] and (ms->'done') ? today_list[3];
  if has_xmas then
    had_xmas := (ms->'done') ? today_list[4] and (ms->'done') ? today_list[5];
  end if;

  foreach v_id in array ids loop
    if v_id = any(today_list) and not (ms->'done') ? v_id and not v_id = any(fresh) then
      fresh := fresh || v_id;
    end if;
  end loop;

  if array_length(fresh, 1) is not null then
    ms := jsonb_set(ms, '{done}', (ms->'done') || to_jsonb(fresh));
    v_coins := 30 * array_length(fresh, 1);
    if not had_base and (ms->'done') ? today_list[1] and (ms->'done') ? today_list[2] and (ms->'done') ? today_list[3] then
      base_now := true;
      v_coins := v_coins + 50;
    end if;
    if has_xmas and not had_xmas and (ms->'done') ? today_list[4] and (ms->'done') ? today_list[5] then
      xmas_now := true;
      v_coins := v_coins + 50;
    end if;
    -- 24: '곰돌이' 세트 = 미션 코인 +15% (완전 +30%), 올림
    select s.* into st from pingpong_players p, pingpong__set_of(p.equip) s where p.id = p_id;
    if st.kind = 'mission' then
      v_set := (v_coins * st.amount + 99) / 100;
      v_coins := v_coins + v_set;
    end if;
  end if;

  update pingpong_players set mission = ms, coins = coins + v_coins where id = p_id;
  return json_build_object(
    'new', to_json(fresh),
    'all', base_now,
    'xmas_all', xmas_now,
    'coins', v_coins,
    'set_coins', v_set
  );
end $$;
revoke all on function public.pingpong__mission_grant(uuid, jsonb, text[]) from public, anon, authenticated;

-- 8) 서버 DB 기반 미션 자동 확인 (09시 · 낚시 · 대어잡이 · 소원/공감 · 선물 상자)
create or replace function public.pingpong__mission_sync_inner(pl pingpong_players) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  ms jsonb := pingpong__mission_today(pl);
  today date := (ms->>'d')::date;
  day_start timestamptz := today::timestamp at time zone 'Asia/Seoul';
  arr text[] := pingpong__mission_list(pl.id, ms);
  ok text[] := array[]::text[];
  v_id text;
  n int;
begin
  foreach v_id in array arr loop
    continue when (ms->'done') ? v_id;

    -- 🚗 09시 (pingpong_commute_runs)
    if v_id = 'cm_run1' then
      if exists (select 1 from pingpong_commute_runs where player_id = pl.id and finished_at >= day_start) then ok := ok || v_id; end if;
    elsif v_id = 'cm_run2' then
      select count(*) into n from pingpong_commute_runs where player_id = pl.id and finished_at >= day_start;
      if n >= 2 then ok := ok || v_id; end if;
    elsif v_id = 'cm_30s' then
      if exists (select 1 from pingpong_commute_runs where player_id = pl.id and finished_at >= day_start and secs >= 30) then ok := ok || v_id; end if;
    elsif v_id = 'cm_60s' then
      if exists (select 1 from pingpong_commute_runs where player_id = pl.id and finished_at >= day_start and secs >= 60) then ok := ok || v_id; end if;
    elsif v_id = 'cm_neon1' then
      if exists (select 1 from pingpong_commute_runs where player_id = pl.id and course = 'gaiden' and finished_at >= day_start) then ok := ok || v_id; end if;
    elsif v_id = 'cm_neon2' then
      select count(*) into n from pingpong_commute_runs where player_id = pl.id and course = 'gaiden' and finished_at >= day_start;
      if n >= 2 then ok := ok || v_id; end if;
    elsif v_id = 'cm_neon30' then
      if exists (select 1 from pingpong_commute_runs where player_id = pl.id and course = 'gaiden' and finished_at >= day_start and secs >= 30) then ok := ok || v_id; end if;
    elsif v_id = 'cm_neon60' then
      if exists (select 1 from pingpong_commute_runs where player_id = pl.id and course = 'gaiden' and finished_at >= day_start and secs >= 60) then ok := ok || v_id; end if;

    -- 🎣 낚시 · 대어잡이
    elsif v_id = 'fish_3' then
      select count(*) into n from pingpong_fish_log where player_id = pl.id and at >= day_start;
      if n >= 3 then ok := ok || v_id; end if;
    elsif v_id = 'fish_5' then
      select count(*) into n from pingpong_fish_log where player_id = pl.id and at >= day_start;
      if n >= 5 then ok := ok || v_id; end if;
    elsif v_id = 'fish_xmas' then
      if exists (
        select 1 from pingpong_fish_log l join pingpong_fish f on f.id = l.fish_id
         where l.player_id = pl.id and l.at >= day_start and f.cond = 'xmas'
      ) then ok := ok || v_id; end if;
    elsif v_id = 'fish_sell' then
      if pl.fish_day = today and coalesce(pl.fish_day_coins, 0) > 0 then ok := ok || v_id; end if;
    elsif v_id = 'bf_play' then
      if exists (select 1 from pingpong_bf_pay where player_id = pl.id and day_kst = today) then ok := ok || v_id; end if;

    -- 🎄 크리스마스 (DB 확인 가능)
    elsif v_id = 'xm_wish' then
      if exists (select 1 from pingpong_xmas_wishes where player_id = pl.id and created_at >= day_start)
         or (select count(*) from pingpong_xmas_wish_likes where player_id = pl.id and created_at >= day_start) >= 3 then
        ok := ok || v_id;
      end if;
    elsif v_id = 'xm_gift' then
      if exists (select 1 from pingpong_xmas_checkin where player_id = pl.id and day_kst = today) then ok := ok || v_id; end if;
    end if;
  end loop;

  return pingpong__mission_grant(pl.id, ms, ok);
end $$;
revoke all on function public.pingpong__mission_sync_inner(pingpong_players) from public, anon, authenticated;

-- 9) 오늘의 미션 불러오기 (+ DB 미션 자동 동기화)
create or replace function public.pingpong_missions(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  g json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  g := pingpong__mission_sync_inner(pl);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object(
    'status', 'ok',
    'new', g->'new', 'all', g->'all', 'xmas_all', g->'xmas_all', 'coins', g->'coins', 'set_coins', g->'set_coins',
    'missions', pingpong__mission_json(pl.id, pl.mission),
    'player', pingpong__player_json(pl)
  );
end $$;

-- 10) DB 미션 즉시 확인 (09시·낚시·판매·대어잡이·소원·공감·선물상자 직후 호출)
create or replace function public.pingpong_mission_sync(p_token text) returns json
language sql security definer set search_path = public, extensions as $$
  select pingpong_missions(p_token);
$$;

-- 11) 탁구 경기 미션 확인 (21_missions + v2 목록/B안)
create or replace function public.pingpong_mission_match(p_token text, p_match uuid, p_perfect3 int, p_rally10 int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  m pingpong_matches;
  me pingpong_match_players;
  day_start timestamptz := ((now() at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul';
  ms jsonb;
  ok text[] := array[]::text[];
  n_opp int;
  g json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into m from pingpong_matches where id = p_match;
  select * into me from pingpong_match_players where match_id = p_match and player_id = pl.id for update;
  if m.id is null or me.player_id is null or me.reported_at is null or me.reported_at < day_start then
    return json_build_object('status', 'no_match');
  end if;
  if me.mission_done then return json_build_object('status', 'done'); end if;
  update pingpong_match_players set mission_done = true where match_id = m.id and player_id = pl.id;
  select * into pl from pingpong_players where id = pl.id for update;

  if exists (select 1 from pingpong_match_players where match_id = m.id and side <> me.side) then
    if exists (
      select 1 from pingpong_match_players o where o.match_id = m.id and o.side <> me.side
        and not exists (
          select 1 from pingpong_match_players mine
            join pingpong_match_players x on x.match_id = mine.match_id and x.side <> mine.side and x.player_id = o.player_id
           where mine.player_id = pl.id and mine.match_id <> m.id and mine.reported_at >= day_start)) then
      ok := ok || 'new_opp'::text;
    end if;
    select count(distinct x.player_id) into n_opp
      from pingpong_match_players mine
      join pingpong_match_players x on x.match_id = mine.match_id and x.side <> mine.side
     where mine.player_id = pl.id and mine.reported_at >= day_start;
    if n_opp >= 3 then ok := ok || 'opp3'::text; end if;
    if m.mode = '2v2' then ok := ok || 'duo'::text; end if;
    if me.won then ok := ok || 'win1'::text; end if;
    if coalesce(p_rally10, 0) > 0 then ok := ok || 'rally10'::text; end if;
    if coalesce(p_perfect3, 0) > 0 then ok := ok || 'perf3'::text; end if;
  end if;

  ms := pingpong__mission_today(pl);
  g := pingpong__mission_grant(pl.id, ms, ok);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object(
    'status', 'ok',
    'new', g->'new', 'all', g->'all', 'xmas_all', g->'xmas_all', 'coins', g->'coins', 'set_coins', g->'set_coins',
    'missions', pingpong__mission_json(pl.id, pl.mission),
    'player', pingpong__player_json(pl)
  );
end $$;

-- 12) 관전 응원 한 번 (21_missions + v2 목록/B안)
create or replace function public.pingpong_mission_cheer(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  ms jsonb;
  t double precision := extract(epoch from now());
  n int;
  g json := json_build_object('new', '[]'::json, 'all', false, 'xmas_all', false, 'coins', 0, 'set_coins', 0);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  ms := pingpong__mission_today(pl);
  if 'cheer3' = any(pingpong__mission_list(pl.id, ms)) and not (ms->'done') ? 'cheer3'
     and t - coalesce((ms->>'cheer_at')::double precision, 0) >= 1.5 then
    n := coalesce((ms->>'cheer')::int, 0) + 1;
    ms := ms || jsonb_build_object('cheer', n, 'cheer_at', t);
    if n >= 3 then g := pingpong__mission_grant(pl.id, ms, array['cheer3']);
    else update pingpong_players set mission = ms where id = pl.id;
    end if;
    select * into pl from pingpong_players where id = pl.id;
  end if;
  return json_build_object(
    'status', 'ok',
    'new', g->'new', 'all', g->'all', 'xmas_all', g->'xmas_all', 'coins', g->'coins', 'set_coins', g->'set_coins',
    'missions', pingpong__mission_json(pl.id, pingpong__mission_today(pl)),
    'player', pingpong__player_json(pl)
  );
end $$;

-- 13) 광장 크리스마스 미션 이벤트 (눈싸움·둘레길·사진·모닥불)
--     오늘 내 미션 목록에 있고 아직 안 깬 것만 처리. 눈덩이 5번 맞히기는 1.2초 간격 제한.
create or replace function public.pingpong_mission_event(p_token text, p_kind text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  ms jsonb;
  today_list text[];
  t double precision := extract(epoch from now());
  n int;
  g json := json_build_object('new', '[]'::json, 'all', false, 'xmas_all', false, 'coins', 0, 'set_coins', 0);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_kind not in ('xm_snow2', 'xm_snow3', 'xm_snow5', 'xm_snowdown', 'xm_trail', 'xm_photo', 'xm_campfire') then
    return json_build_object('status', 'bad');
  end if;
  select * into pl from pingpong_players where id = pl.id for update;
  ms := pingpong__mission_today(pl);
  today_list := pingpong__mission_list(pl.id, ms);
  if p_kind = any(today_list) and not (ms->'done') ? p_kind then
    if p_kind = 'xm_snow5' then
      if t - coalesce((ms->>'snow_at')::double precision, 0) >= 1.2 then
        n := coalesce((ms->>'snow')::int, 0) + 1;
        ms := ms || jsonb_build_object('snow', n, 'snow_at', t);
        if n >= 5 then g := pingpong__mission_grant(pl.id, ms, array['xm_snow5']);
        else update pingpong_players set mission = ms where id = pl.id;
        end if;
      end if;
    else
      g := pingpong__mission_grant(pl.id, ms, array[p_kind]);
    end if;
    select * into pl from pingpong_players where id = pl.id;
  end if;
  return json_build_object(
    'status', 'ok',
    'new', g->'new', 'all', g->'all', 'xmas_all', g->'xmas_all', 'coins', g->'coins', 'set_coins', g->'set_coins',
    'missions', pingpong__mission_json(pl.id, pingpong__mission_today(pl)),
    'player', pingpong__player_json(pl)
  );
end $$;

revoke all on function public.pingpong_missions(text) from public;
grant execute on function public.pingpong_missions(text) to anon, authenticated;
revoke all on function public.pingpong_mission_sync(text) from public;
grant execute on function public.pingpong_mission_sync(text) to anon, authenticated;
revoke all on function public.pingpong_mission_match(text, uuid, int, int) from public;
grant execute on function public.pingpong_mission_match(text, uuid, int, int) to anon, authenticated;
revoke all on function public.pingpong_mission_cheer(text) from public;
grant execute on function public.pingpong_mission_cheer(text) to anon, authenticated;
revoke all on function public.pingpong_mission_event(text, text) from public;
grant execute on function public.pingpong_mission_event(text, text) to anon, authenticated;
