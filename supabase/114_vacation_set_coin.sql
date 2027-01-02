-- 준비하시고, 스매시! — 114: 🏖️ '휴가 중' 세트 효과 바꾸기 (사용자 12/14, shop.md 세트)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_match_result·pingpong_ai_rally → 172번 / pingpong__set_of → 207번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 113 다음에.
--  · 113에서 쉬는 시간 +50%를 없애 '휴가 중'(쉬는 시간 +75%) 효과가 사라짐 → 탁구 코인 +25% (완전 세트 +50%)
--  · 1대1·2대2: 이 판 코인 합에 +25% (다른 세트 %처럼, 타임아웃·분쟁 판은 없음) · 혼자 하기: 꿀잠처럼 이번 코인에 +25%
--  · pingpong__set_of = 112와 같고 vacation 줄의 kind만 'break' → 'coin'
--  · 경기·혼자 하기 함수 = 113과 같고 'coin' 한 줄씩 더함
--  · 규칙은 src/sets.js·src/localServer.js와 같게

-- ───────── 0. 세트 찾기 (112와 같음, 휴가 중 = 'coin') ─────────
create or replace function public.pingpong__set_of(e jsonb)
returns table(set_id text, kind text, amount int, full boolean, label text)
language sql immutable set search_path = public as $$
  select s.id, s.kind, s.amt * case when e->>s.cat = s.third then 2 else 1 end, coalesce(e->>s.cat = s.third, false),
         '✨ 세트 「' || s.nm || '」' || case when e->>s.cat = s.third then ' 완전' else '' end
    from (values
      ('korea', 'head', 'head_band', 'body_uniform', 'face', 'face_glare', 'win', 15, '국가대표'),
      ('chef', 'head', 'head_chef', 'body_apron', 'paddle', 'paddle_pan', 'perfect', 25, '오늘의 셰프'),
      ('safety', 'head', 'head_hardhat', 'body_vest', 'face', 'face_sweat', 'lose', 8, '안전제일'),
      ('vacation', 'head', 'head_straw', 'body_hawaii', 'face', 'face_happy', 'coin', 25, '휴가 중'),
      ('exam', 'head', 'head_pass', 'body_padding', 'paddle', 'paddle_book', 'rally', 15, '수험생'),
      ('hiker', 'head', 'head_hiking', 'body_hiking', 'face', 'face_mustache', 'streak', 15, '등산왕'),
      ('granny', 'head', 'head_scarf', 'body_monpe', 'paddle', 'paddle_scoop', 'daily', 15, '동네 할매'),
      ('sleepy', 'head', 'head_nightcap', 'body_starpj', 'face', 'face_sleepy', 'ai', 15, '꿀잠'),
      ('knight', 'head', 'head_helm', 'body_knight', 'paddle', 'paddle_board', 'win', 15, '원탁의 기사'),
      ('hero', 'acc', 'head_mask', 'body_cape', 'paddle', 'paddle_hammer', 'win', 15, '동네 히어로'),
      ('bear', 'head', 'head_bear', 'body_bear', 'paddle', 'paddle_duck', 'mission', 15, '곰돌이'),
      ('xmastree', 'head', 'head_xmas_star', 'body_xmas_tree', 'paddle', 'paddle_xmas_gift', 'daily', 15, '인간 트리')
    ) as s(id, hcat, head, body, cat, third, kind, amt, nm)
   where e->>s.hcat = s.head and e->>'body' = s.body
   limit 1
$$;
revoke all on function public.pingpong__set_of(jsonb) from public, anon, authenticated;

-- ───────── 1. 경기 결과 (113과 같음 + 114 휴가 중) ─────────
create or replace function public.pingpong_match_result(
  p_token text, p_match uuid, p_won boolean, p_perfect3 int, p_rally10 int, p_quit boolean, p_pts int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  m pingpong_matches;
  me pingpong_match_players;
  opp uuid;
  okey text;
  has_opp boolean;
  kim boolean;     -- 27: 김제빵 낀 2대2 (전적·랭킹·연승 X, 코인은 보통 2대2와 같게)
  v_won boolean;   -- 32: 내가 처음 말한 결과 (p_won 대신 이걸 씀, 엇갈리면 false)
  conflict boolean := false;  -- 32: 이 경기에서 누군가 나와 다른 승자를 말함
  agreed boolean := false;    -- 32: 상대 쪽 누군가가 나와 같은 승자를 말함
  disputed boolean := false;  -- 32: 결과가 엇갈림 → 승패 없이 (승리 보상 X)
  rec boolean;     -- 27: 전적에 넣을 판인지
  played int;
  full_coins boolean;
  join_coins boolean;
  n_perf int := least(greatest(coalesce(p_perfect3, 0), 0), 7);    -- 107: 15코인씩, 한 판 100까지 (7번 = 105 → 100)
  n_rally int := least(greatest(coalesce(p_rally10, 0), 0), 10);   -- 107: 10코인씩, 한 판 100까지
  quit boolean := coalesce(p_quit, false);   -- 107: 경기 중 누가 나가서 끝난 판 (그때 점수로 정산)
  forfeit boolean := false;  -- 107: 1대1에서 나간 상대가 결과를 안 보내 → 남은 사람 말대로 승패 (타임아웃과 달리 승리 인정)
  lp record;       -- 107: 나간 사람 (패배로 적음)
  lkey text;
  my_side_won int;
  won_n boolean;   -- 승수에 넣을 승리 (상대가 손님이면 false)
  streak int;
  items json[] := array[]::json[];
  total int := 0;
  brk int;
  st record;       -- 24: 입은 세트
  sb int := 0;     -- 24: 세트 보너스
  brk_pct int := 50;
  base int;        -- 49: 세트까지 더한 이 판 코인 (쉬는 시간·음식 %가 같이 여기에 붙음 = 더하기)
  fp int;          -- 49: 음식 효과 %
  fb int := 0;
  day_start timestamptz := ((now() at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul';
  today date := (now() at time zone 'Asia/Seoul')::date;   -- 86: 하루 경기 코인 상한용
  timeout_settle boolean := false;   -- 86: 상대 무보고 20초 타임아웃 정산
  match_used int := 0;   -- 86: 오늘 이미 받은 경기 코인
  capped boolean := false;   -- 107: 하루 1500 상한에 걸림 (86: 500)
  day_max int := 1500;       -- 107: 계정당 하루 경기 코인 상한
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_won is null then return json_build_object('status', 'bad'); end if;
  if p_pts is not null and (p_pts < 0 or p_pts > 200) then return json_build_object('status', 'bad'); end if;
  select * into m from pingpong_matches where id = p_match for update;
  if m.id is null then return json_build_object('status', 'no_match'); end if;
  select * into me from pingpong_match_players where match_id = m.id and player_id = pl.id;
  if me.player_id is null then return json_build_object('status', 'no_match'); end if;
  if me.reported_at is not null then return json_build_object('status', 'done'); end if;
  if m.started_at > now() - interval '25 seconds' then return json_build_object('status', 'too_fast'); end if;
  if m.started_at < now() - interval '1 hour' then return json_build_object('status', 'too_old'); end if;
  -- 107: 나가서 끝난 판인데 둘이 합쳐 5점도 안 했으면 기록·코인 없음 (계정 두 개로 바로 나가 승리 쌓기 막기)
  if quit and coalesce(p_pts, 0) < 5 then
    update pingpong_match_players set reported_at = now() where match_id = m.id and player_id = pl.id;
    return json_build_object('status', 'short');
  end if;
  if me.claim is null then
    -- 이 경기 뒤에 다른 경기에 또 입장했으면 이 경기는 결과를 낼 수 없다 (동시에 여러 경기 막기)
    -- 32: 이미 결과를 말해 두고 확인을 기다리던 중이면 (그사이 '한 판 더'로 새 경기에 들어가도) 그대로 정산
    if exists (select 1 from pingpong_match_players o
                where o.player_id = pl.id and o.match_id <> m.id and o.joined_at > me.joined_at) then
      return json_build_object('status', 'stale');
    end if;
    -- 32: 내 말(이겼다/졌다)을 먼저 적어 둔다. 처음 말한 것만 쓴다 (상대 말을 보고 바꿀 수 없게)
    update pingpong_match_players set claim = p_won, claimed_at = now()
      where match_id = m.id and player_id = pl.id returning * into me;
  end if;
  v_won := me.claim;

  -- 서로 "이겼다"고 하면 표시해 둔다 (운영자 확인)
  my_side_won := case when v_won then me.side else 1 - me.side end;
  if m.winner is null then update pingpong_matches set winner = my_side_won where id = m.id;
  elsif m.winner <> my_side_won then update pingpong_matches set disputed = true where id = m.id;
  end if;

  -- 같은 상대 열쇠: 모드 + 상대 쪽 선수 번호(정렬). 상대 쪽에 로그인한 사람이 없으면 'guest'
  select string_agg(player_id::text, ',' order by player_id::text) into okey
    from pingpong_match_players where match_id = m.id and side <> me.side;
  has_opp := okey is not null;

  -- 32: 상대 쪽에 로그인한 사람이 있으면 서로 말이 맞아야 승리 보상을 준다
  --  · 상대 쪽 누군가가 같은 승자를 말함 → 그대로 정산
  --  · 누군가(상대·팀원) 다른 승자를 말함 → 승패 없이 (아무도 승리 보상 X, 참여 코인 등은 그대로)
  --  · 아직 아무도 말 안 함 → 'wait' (화면이 잠시 뒤 다시 부름). 내가 말한 지 20초가 지나면 내 말대로 (상대가 창을 닫은 경우)
  if has_opp then
    conflict := exists (select 1 from pingpong_match_players x
      where x.match_id = m.id and x.claim is not null and (case when x.claim then x.side else 1 - x.side end) <> my_side_won);
    agreed := exists (select 1 from pingpong_match_players x
      where x.match_id = m.id and x.side <> me.side and x.claim is not null and (case when x.claim then x.side else 1 - x.side end) = my_side_won);
    if not conflict and not agreed and me.claimed_at > now() - interval '20 seconds' then
      return json_build_object('status', 'wait', 'left', ceil(20 - extract(epoch from now() - me.claimed_at)));
    end if;
    disputed := conflict;
  end if;
  -- 86: 상대가 20초 안에 보고하지 않아 타임아웃으로 정산되면 승패·연승·랭킹 없이 참여 코인만
  -- 107: 나가서 끝난 판이면 타임아웃 대신 '기권' — 남은 사람 말대로 승패·코인 다 (나간 사람은 아래에서 패배로)
  forfeit := quit and has_opp and not conflict and not agreed;
  timeout_settle := has_opp and not conflict and not agreed and not forfeit;
  -- 27: 김제빵 판 = 표시가 있고, 로그인해서 입장한 사람이 3명 이하 (사람 4명이 다 입장한 판은 표시가 있어도 보통 판)
  kim := m.kim and (select count(*) from pingpong_match_players where match_id = m.id) <= 3;
  rec := (agreed or forfeit) and not kim and not disputed;   -- 86: agreed 판만 전적·랭킹·연승에 · 107: 기권 판도
  okey := m.mode || ':' || coalesce(okey, 'guest');
  select count(*) into played from pingpong_match_players
    where player_id = pl.id and opp_key = okey and reported_at >= day_start;

  if has_opp then
    full_coins := played < 5;
    join_coins := played < 10;
  else
    full_coins := played < 5;
    join_coins := played < 5;
  end if;
  -- 86: 타임아웃·분쟁 판은 참여 코인만 (퍼펙트·랠리·연승 보너스 제외)
  if timeout_settle or disputed then full_coins := false; end if;
  if disputed or timeout_settle then v_won := false; end if;   -- 86: 엇갈린 판·타임아웃 판은 '이긴 것'으로 치지 않음 (승리 코인·업적·미션 X)
  won_n := v_won and rec;
  streak := case when not rec then pl.win_streak when v_won then pl.win_streak + 1 else 0 end;

  -- 107: 참여 30 · 승리 +50 / 패배 +30 · 퍼펙트 3연속 15씩(한 판 100까지) · 랠리 10회 10씩(한 판 100까지) · 2·4·6…연승 +15
  if join_coins then
    items := items || json_build_object('label', '경기 참여', 'coins', 30); total := total + 30;
  end if;
  if full_coins then
    if v_won then items := items || json_build_object('label', '승리', 'coins', 50); total := total + 50;
    else items := items || json_build_object('label', '패배', 'coins', 30); total := total + 30; end if;
    if n_perf > 0 then
      items := items || json_build_object('label', '퍼펙트 3연속 ×' || n_perf, 'coins', least(15 * n_perf, 100)); total := total + least(15 * n_perf, 100);
    end if;
    if n_rally > 0 then
      items := items || json_build_object('label', '랠리 10회 이상 ×' || n_rally, 'coins', least(10 * n_rally, 100)); total := total + least(10 * n_rally, 100);
    end if;
    if won_n and streak % 2 = 0 then
      items := items || json_build_object('label', streak || '연승', 'coins', 15); total := total + 15;
    end if;
  elsif join_coins then   -- 88: 참여 코인을 받은 판. 타임아웃·분쟁 판은 아래 '⏰'·'⚠️' 줄이 이유를 알려 주므로 여기 줄은 없음
    if not timeout_settle and not disputed then
      items := items || json_build_object('label', '같은 상대 오늘 6판째부터는 참여 코인만', 'coins', 0);
    end if;
  elsif has_opp then
    items := items || json_build_object('label', '같은 상대와는 하루 10판까지만 코인', 'coins', 0);
  else
    items := items || json_build_object('label', '손님 상대는 하루 5판까지만 코인', 'coins', 0);
  end if;
  if disputed then
    items := items || json_build_object('label', '⚠️ 서로 이겼다고 해서 승패 없이 끝났어요', 'coins', 0);
  elsif quit then   -- 107: 나가서 끝난 판
    items := items || json_build_object('label', case when v_won then '🏃 상대가 나가서 그때 점수로 정산했어요' else '🏃 우리 팀이 나가서 그때 점수로 정산했어요' end, 'coins', 0);
  elsif timeout_settle then   -- 86: 타임아웃 정산임을 표시
    items := items || json_build_object('label', '⏰ 상대가 결과를 보내지 않아 참여 코인만 받았어요', 'coins', 0);
  elsif kim then
    items := items || json_build_object('label', '🤖 김제빵 낀 판은 전적·랭킹에 안 들어가요', 'coins', 0);
  elsif not has_opp then
    items := items || json_build_object('label', '손님 상대 경기는 승수에 안 들어가요', 'coins', 0);
  end if;

  -- 107: 보너스는 모두 '더하기' — 세트 %·음식 %·쉬는 시간 %·이벤트 %가 다 같은 기본 코인(base)에 붙는다 (세트 보너스에 또 붙지 않음)
  base := total;
  -- 24: 세트 보너스 (src/sets.js와 같은 규칙). 퍼센트는 이 판 코인 합에 붙고 올림, 완전 세트 = 2배
  select * into st from pingpong__set_of(pl.equip);
  if st.set_id is not null and not timeout_settle and not disputed then   -- 86: 타임아웃·분쟁 판은 세트 보너스도 없음
    if st.kind = 'win' and v_won and total > 0 then sb := (total * st.amount + 99) / 100;
    elsif st.kind = 'coin' and total > 0 then sb := (total * st.amount + 99) / 100;   -- 114: 휴가 중 = 탁구 코인 +25% (완전 +50%)
    elsif st.kind = 'perfect' and full_coins and n_perf > 0 and total > 0 then sb := (total * st.amount + 99) / 100;
    elsif st.kind = 'rally' and full_coins and n_rally > 0 and total > 0 then sb := (total * st.amount + 99) / 100;
    elsif st.kind = 'lose' and not v_won and not disputed and join_coins then sb := st.amount;
    elsif st.kind = 'streak' and full_coins and won_n and streak % 2 = 0 then sb := st.amount;   -- 107: 2연승마다
    elsif st.kind = 'break' then brk_pct := 50 + st.amount;
    end if;
    if sb > 0 then
      items := items || json_build_object('label', st.label || case when st.kind in ('lose', 'streak') then '' else ' +' || st.amount || '%' end, 'coins', sb);
      total := total + sb;
    end if;
  end if;

  -- 19: 쉬는 시간 보너스 — 경기 시작이나 끝이 평일 쉬는 시간이면 이 판 코인 +50% (올림). 시각은 서버 시계
  -- 24: '휴가 중' 세트면 +75% (완전 세트 +100%)
  -- 49: 🚚 음식 효과 (☕ 커피 +30% · 🥫 캔 +15% · 🌭 핫도그 이긴 판만 +60%) — 경기 시작이나 끝에 효과가 남아 있으면. 쉬는 시간과 더하기
  fp := greatest(pingpong__food_pct(pl.food, pl.food_until, 'match', m.started_at, v_won),
                 pingpong__food_pct(pl.food, pl.food_until, 'match', now(), v_won));
  if base > 0 and fp > 0 and not timeout_settle and not disputed then   -- 86: 타임아웃·분쟁 판은 음식 보너스도 없음
    fb := (base * fp + 99) / 100;
    items := items || json_build_object('label', pingpong__food_label(pl.food) || ' +' || fp || '%', 'coins', fb);
  end if;
  -- 77: 🎉 이번 주 +150% — 경기 시작이나 끝이 이벤트 기간이면, 쉬는 시간 +50% 대신 (언제나)
  if base > 0 and not timeout_settle and not disputed and greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) > 0 then   -- 86: 타임아웃·분쟁 판은 부스트도 없음
    brk := (base * greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) + 99) / 100;
    items := items || json_build_object('label', '🎉 이번 주 +' || greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) || '%', 'coins', brk);
    total := total + brk;
  elsif base > 0 and not timeout_settle and not disputed and (pingpong__break_bonus_on(m.started_at) or pingpong__break_bonus_on(now())) then   -- 86: 타임아웃·분쟁 판은 쉬는 시간 보너스도 없음
    brk := (base * brk_pct + 99) / 100;
    items := items || json_build_object('label', '☕ 쉬는 시간 +' || brk_pct || '%', 'coins', brk);
    total := total + brk;
  end if;
  total := total + fb;
  -- 86: 계정당 하루 경기 코인 총상한 (한국 날짜, 부스트·세트·음식까지 더한 total에 적용) · 107: 500 → 1500
  match_used := case when pl.match_day = today then coalesce(pl.match_day_coins, 0) else 0 end;
  if total > greatest(day_max - match_used, 0) then
    total := greatest(day_max - match_used, 0);
    capped := true;
  end if;

  update pingpong_match_players set reported_at = now(), won = v_won, opp_key = okey
    where match_id = m.id and player_id = pl.id;
  update pingpong_players set
    wins_1v1   = wins_1v1   + case when rec and m.mode = '1v1' and v_won then 1 else 0 end,
    losses_1v1 = losses_1v1 + case when rec and m.mode = '1v1' and not v_won then 1 else 0 end,
    wins_2v2   = wins_2v2   + case when rec and m.mode = '2v2' and v_won then 1 else 0 end,
    losses_2v2 = losses_2v2 + case when rec and m.mode = '2v2' and not v_won then 1 else 0 end,
    win_streak = streak,
    coins = coins + total,
    match_day = today,   -- 86: 하루 경기 코인 상한용
    match_day_coins = match_used + total,
    last_match_at = now()
  where id = pl.id returning * into pl;

  -- 107: 나가서 끝난 판이 전적에 들어가면, 진 쪽에서 결과를 안 보낸 사람(= 나간 사람)을 패배로 적는다 (코인 없음, 연승 끊김)
  --     1대1은 20초 기다려도 상대가 안 보냈을 때(기권)만, 2대2는 나간 사람의 팀원이 '졌다'고 같이 말했을 때
  if quit and rec then
    select m.mode || ':' || string_agg(player_id::text, ',' order by player_id::text) into lkey
      from pingpong_match_players where match_id = m.id and side = case when v_won then me.side else 1 - me.side end;
    for lp in select player_id from pingpong_match_players
               where match_id = m.id and player_id <> pl.id and claim is null and reported_at is null
                 and side = case when v_won then 1 - me.side else me.side end loop
      update pingpong_match_players set claim = false, claimed_at = now(), reported_at = now(), won = false, opp_key = coalesce(lkey, m.mode || ':guest')
        where match_id = m.id and player_id = lp.player_id;
      update pingpong_players set
        losses_1v1 = losses_1v1 + case when m.mode = '1v1' then 1 else 0 end,
        losses_2v2 = losses_2v2 + case when m.mode = '2v2' then 1 else 0 end,
        win_streak = 0
        where id = lp.player_id;
      if m.mode = '1v1' then
        insert into pingpong_h2h(player_id, opp_id, wins, losses) values (lp.player_id, pl.id, 0, 1)
        on conflict (player_id, opp_id) do update set losses = pingpong_h2h.losses + 1;
      end if;
    end loop;
  end if;

  -- 1대1 상대 전적: 상대가 실제로 이 경기에 입장했을 때만
  if m.mode = '1v1' and not disputed and not timeout_settle then   -- 86: 타임아웃 정산도 상대 전적에 안 셈
    select player_id into opp from pingpong_match_players where match_id = m.id and side <> me.side;
    if opp is not null then
      insert into pingpong_h2h(player_id, opp_id, wins, losses)
        values (pl.id, opp, case when v_won then 1 else 0 end, case when v_won then 0 else 1 end)
      on conflict (player_id, opp_id) do update set
        wins = pingpong_h2h.wins + excluded.wins, losses = pingpong_h2h.losses + excluded.losses;
    end if;
  end if;

  return json_build_object('status', 'ok', 'disputed', disputed, 'timeout', timeout_settle, 'quit', quit, 'capped', capped, 'match_day_coins', match_used + total, 'match_day_max', day_max, 'player', pingpong__player_json(pl),
    'h2h', case when opp is null then null else pingpong__h2h_json(pl.id, opp) end,
    'coins', json_build_object('total', total, 'items', array_to_json(items)));
end $$;
revoke all on function public.pingpong_match_result(text, uuid, boolean, int, int, boolean, int) from public;
grant execute on function public.pingpong_match_result(text, uuid, boolean, int, int, boolean, int) to anon, authenticated;

-- 옛 5칸짜리 (나가기 없음) → 7칸짜리로 (107과 같음 — 점검이 함수 이름별 마지막 파일로 되돌려서 같이 둠)
create or replace function public.pingpong_match_result(
  p_token text, p_match uuid, p_won boolean, p_perfect3 int, p_rally10 int) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  return pingpong_match_result(p_token, p_match, p_won, p_perfect3, p_rally10, false, null::int);
end $$;
revoke all on function public.pingpong_match_result(text, uuid, boolean, int, int) from public;
grant execute on function public.pingpong_match_result(text, uuid, boolean, int, int) to anon, authenticated;

-- ───────── 2. 혼자 하기 (113과 같음 + 114 휴가 중) ─────────
create or replace function public.pingpong_ai_rally(p_token text, p_hits int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  allowed int;
  hits int;
  total int;
  got int;
  brk int := 0;
  st record;
  sb int := 0;
  brk_pct int := 50;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;        -- 32: 오늘 이미 받은 혼자 하기 코인
  raw int;         -- 32: 상한 전 이번 코인
  give int;        -- 32: 실제로 주는 코인
  fp int;          -- 49: 음식 효과 %
  fb int := 0;     -- 49: 음식 효과 코인
  bp int := pingpong__boost_pct(now());   -- 77: 🎉 이번 주 +150% (쉬는 시간 대신)
  cap int := case when bp > 0 then 2500 else 1000 end;   -- 107: 하루 1000 (이벤트 동안 2500) · 77·86: 250/625
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 32: 동시에 여러 번 불러도 상한이 새지 않게
  allowed := case when pl.ai_at is null then 0
                  else floor(extract(epoch from now() - pl.ai_at) / 1.2)::int + 1 end;   -- 32: 1초 → 1.2초에 1번
  hits := least(greatest(coalesce(p_hits, 0), 0), allowed, 1000);
  total := pl.ai_rem + hits;
  got := total / 2;  -- 107: 2번 칠 때마다 1코인 (26: 3번)
  -- 19: 쉬는 시간 보너스 (랠리가 끝난 시각이 평일 쉬는 시간이면 이번 코인 +50%, 올림)
  -- 24: 세트 보너스 ('꿀잠' 세트 = 혼자 하기 코인 +15%, 완전 +30% / '휴가 중' = 쉬는 시간 +75%, 완전 +100%)
  select * into st from pingpong__set_of(pl.equip);
  if st.kind in ('ai', 'coin') and got > 0 then sb := (got * st.amount + 99) / 100; end if;   -- 114: 휴가 중도
  if st.kind = 'break' then brk_pct := 50 + st.amount; end if;
  if bp > 0 then brk_pct := bp; end if;   -- 77: 이벤트 동안은 쉬는 시간 +50% 대신 +150% (언제나)
  if got > 0 and (bp > 0 or pingpong__break_bonus_on(now())) then brk := (got * brk_pct + 99) / 100; end if;   -- 107: 더하기 (세트 보너스에 또 붙지 않음)
  -- 49: 🥤 에이드 +30% · 🥫 캔 +15% (쉬는 시간·세트와 더하기 · 107: 모두 got에 붙음)
  fp := pingpong__food_pct(pl.food, pl.food_until, 'ai', now(), false);
  if got > 0 and fp > 0 then fb := (got * fp + 99) / 100; end if;   -- 107: 더하기
  -- 107: 하루 1000코인까지 · 이벤트 동안 2500
  used := case when pl.ai_day = today then pl.ai_day_coins else 0 end;
  raw := got + sb + brk + fb;
  give := least(raw, greatest(cap - used, 0));
  update pingpong_players set coins = coins + give, ai_rem = total % 2, ai_at = now(),
    best_rally = least(greatest(coalesce(pl.best_rally, 0), hits), coalesce(pl.best_rally, 0) + 100), ai_day = today, ai_day_coins = used + give   -- 86: 1회 호출당 best_rally 증가 +100까지
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', give, 'bonus', case when give < raw then 0 else brk end, 'bonus_pct', brk_pct,
    'set', case when sb > 0 and give = raw then st.label else null end, 'set_coins', case when give = raw then sb else 0 end,
    'food', case when fb > 0 and give = raw then pl.food else null end, 'food_coins', case when give = raw then fb else 0 end, 'food_pct', fp,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp,
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_ai_rally(text, int) from public;
grant execute on function public.pingpong_ai_rally(text, int) to anon, authenticated;
