-- 147 💰 놀이마다 하루 코인 한도 → 각각 4000 (12/20 사용자 요청)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_match_result·pingpong_ai_rally·pingpong_commute_me·pingpong_fish_finish·pingpong_fish_sell_one·pingpong_fish_sell·pingpong_fish_bag·pingpong__bf_pay·pingpong__liar_end·pingpong__liar_json·pingpong__tele_end·pingpong__tele_json → 172번 / pingpong_commute_finish → 181번 (고칠 땐 그 번호 파일을)
--  · 🏓 탁구 1대1·2대2 1500 → 4000 · 🤖 김제빵 1000(이벤트 2500) → 4000 · 🚗 09시 1500(이벤트 3750) → 4000
--  · 🎣 낚시 판매 1000 → 4000 · 🐋 대어잡이 1500 → 4000
--  · 🕵️ 라이어 · 🎨 텔레스트레이션: '하루 30판' → '하루 4000코인'(그 게임에서 오늘 받은 코인 합)
--  · 그대로: 탁구 한 판 안 퍼펙트·랠리 보너스 100까지, 같은 상대 하루 10판·손님 상대 5판, 혼자 하기 1.2초 1번 인정
--  · 함수 몸은 각 최신 파일 그대로 옮기고 한도 숫자만 바꿈(권한은 create or replace라 그대로).
--  · 여러 번 실행해도 됨 · 146 뒤에 실행.

-- ───────── 1. 🏓 탁구 1대1·2대2 하루 1500 → 4000 (114_vacation_set_coin.sql에서 그대로 옮기고 한도만 바꿈) ─────────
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
  day_max int := 4000;       -- 147: 계정당 하루 경기 코인 상한 (107~146: 1500)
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

-- ───────── 1-1. 🏓 옛 5칸 입구(바뀐 것 없음, 같은 이름이라 함께 옮김) (114_vacation_set_coin.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_match_result(
  p_token text, p_match uuid, p_won boolean, p_perfect3 int, p_rally10 int) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  return pingpong_match_result(p_token, p_match, p_won, p_perfect3, p_rally10, false, null::int);
end $$;
revoke all on function public.pingpong_match_result(text, uuid, boolean, int, int) from public;
grant execute on function public.pingpong_match_result(text, uuid, boolean, int, int) to anon, authenticated;

-- ───────── 2. 🤖 김제빵(혼자 하기) 하루 1000 → 4000 (118_rally_record_up.sql에서 그대로 옮기고 한도만 바꿈) ─────────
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
  cap int := 4000;   -- 147: 하루 4000 (이벤트 때도 같음) · 107~146: 1000 (이벤트 2500)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 32: 동시에 여러 번 불러도 상한이 새지 않게
  allowed := case when pl.ai_at is null then 0
                  else floor(extract(epoch from now() - pl.ai_at) / 1.2)::int + 1 end;   -- 32: 1초 → 1.2초에 1번
  hits := least(greatest(coalesce(p_hits, 0), 0), allowed, 9999);   -- 118: 랠리 한 번 최대 9999 (86~114: 1000)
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
    best_rally = least(greatest(coalesce(pl.best_rally, 0), hits), coalesce(pl.best_rally, 0) + 500), ai_day = today, ai_day_coins = used + give   -- 118: 1회 호출당 best_rally 증가 +500까지 (86: +100 · 사용자가 실행하며 300 → 500으로 정함)
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', give, 'bonus', case when give < raw then 0 else brk end, 'bonus_pct', brk_pct,
    'set', case when sb > 0 and give = raw then st.label else null end, 'set_coins', case when give = raw then sb else 0 end,
    'food', case when fb > 0 and give = raw then pl.food else null end, 'food_coins', case when give = raw then fb else 0 end, 'food_pct', fp,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp,
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_ai_rally(text, int) from public;
grant execute on function public.pingpong_ai_rally(text, int) to anon, authenticated;

-- ───────── 3. 🚗 09시 판 끝 하루 1500 → 4000 (107_coin_rules.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  bp int; cap int;
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;
  prev numeric;
  rec boolean := false;
  extra text[] := array[]::text[];
  fresh text[];
  top_new boolean := false;
  fame_up boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  sv := pingpong__cm_save(pl.id);
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'course', r.course, 'mode', r.mode,
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor((case when r.mode = 'endless' then s else least(s, 60) end) / 1.5)::int;   -- 107: 1.5초에 1코인 (일반 60초 = 40)
  if r.car in ('roadster', 'sleigh') then base := floor(base * 1.2)::int; end if;   -- 83: 루돌프 눈썰매도 +20%
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  bp := pingpong__boost_pct(now());
  cap := 4000;   -- 147: 하루 4000 (이벤트 때도 같음) · 107~146: 1500 (이벤트 3750)
  raw := base + (base * bp + 99) / 100;
  give := least(raw, greatest(cap - used, 0));
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
  j  := least(greatest(coalesce((p_stat->>'j')::int, 0), 0), 3);
  sl := case when r.car = 'time' then least(greatest(coalesce((p_stat->>'sl')::int, 0), 0), 2) else 0 end;
  q  := least(greatest(coalesce((p_stat->>'q')::int, 0), 0), 1 + floor(s / 3)::int, 60);
  pt := case when r.mode = 'endless' then s else least(s, 60) end;
  first_clear := s >= 60 and not (r.course = any(sv.clears));
  prev := coalesce((sv.eb->>r.course)::numeric, 0);
  rec := r.mode = 'endless' and s >= 60 and s > prev;
  update pingpong_commute_save set
    jumps = jumps + j, slows = slows + sl, quotes = least(quotes + q, 999),
    ee = ee + case when r.course = 'evening' and r.mode = 'endless' then 1 else 0 end,
    mclear = mclear or (r.course = 'morning' and s >= 60),
    pet_time = case when r.pet is not null and r.pet = any(pets)
      then jsonb_set(pet_time, array[r.pet], to_jsonb(round(coalesce((pet_time->>r.pet)::numeric, 0) + pt, 1))) else pet_time end,
    runs = runs + 1,
    clears = case when first_clear then clears || r.course else clears end,
    eb = case when rec then jsonb_set(eb, array[r.course], to_jsonb(s)) else eb end,
    best = case when (r.mode = 'normal' or r.course = 'gaiden') and least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  if (r.mode = 'normal' or r.course = 'gaiden') and s >= 0.1 and s < 60 then
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, now())
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  if rec then
    update pingpong_commute_fame set endless_best = s, endless_at = now(), car = r.car, rename_until = now() + interval '30 minutes'
      where course = r.course and player_id = pl.id and coalesce(endless_best, 0) < s
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  if r.course = 'gaiden' and s >= 163.4 then extra := extra || 'cm_neon_lap'::text; end if;
  if r.course = 'gaiden' and s >= 436.8 then extra := extra || 'cm_neon_max'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp, 'base', base,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- ───────── 4. 🚗 09시 오늘 받은 코인 (한도 글자) → 4000 (107_coin_rules.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_commute_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'day_coins', case when pl.cm_day = today then pl.cm_day_coins else 0 end,
    'day_max', 4000,
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(pingpong__cm_save(pl.id)));
end $$;
revoke all on function public.pingpong_commute_me(text) from public;
grant execute on function public.pingpong_commute_me(text) to anon, authenticated;

-- ───────── 5. 🎣 낚시 (가방이 꽉 차서 저절로 팔 때) 하루 1000 → 4000 (138_home_tank.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_fish_finish(p_token text, p_cast text, p_ok boolean, p_perfect boolean, p_q int default 1) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c jsonb; v_kind text; v_item text; v_grade text; v_cm numeric(5, 1); v_s numeric(5, 1);
  stage text; min_sec int; el float8;
  base int := 0; brk int := 0; brk_pct int := 50; total int;
  dx pingpong_fish_dex; v_first boolean := false; v_rec boolean := false; v_pieces int := 0;
  run int; ok text[] := array[]::text[]; fresh text[];
  nfish int; njunk int; nfish_base int; njunk_base int;
  v_bagn int := 0; v_bagged boolean := false; v_sold boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date; used int; v_capped boolean := false;
  v_swap json; v_cheap record; v_inp int;
  v_dn int; v_nx int;
  v_q smallint := least(3, greatest(0, coalesce(p_q, 1)));
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 86: 동시 잡기 중복 방지 (행 잠금)
  c := pl.fish_cast;
  if c is null or c->>'id' is distinct from p_cast then return json_build_object('status', 'no_cast'); end if;
  update pingpong_players set fish_cast = null, fish_swap = null where id = pl.id;
  v_kind := c->>'kind'; v_item := c->>'item'; v_grade := c->>'grade'; v_cm := (c->>'cm')::numeric;
  v_s := coalesce((c->>'s')::numeric, v_cm);
  run := coalesce((pl.ach_n->>'fish_pr')::int, 0);
  if not coalesce(p_ok, false) then
    update pingpong_players set ach_n = ach_n || jsonb_build_object('fish_pr', 0) where id = pl.id returning * into pl;
    return json_build_object('status', 'ok', 'caught', false, 'player', pingpong__player_json(pl));
  end if;
  stage := case when v_kind = 'junk' then 'junk' else v_grade end;
  min_sec := case stage when 'junk' then 4 when 'common' then 6 else 11 end;
  el := extract(epoch from clock_timestamp()) - (c->>'at')::float8;
  if el < min_sec then return json_build_object('status', 'too_fast'); end if;

  if v_kind = 'fish' then
    select coalesce(sum(n), 0) into v_bagn from pingpong_fish_bag where player_id = pl.id;
    if v_bagn < 30 then
      insert into pingpong_fish_bag(player_id, fish_id, q, n) values (pl.id, v_item, v_q, 1)
        on conflict (player_id, fish_id, q) do update set n = pingpong_fish_bag.n + 1;
      insert into pingpong_fish_one(player_id, fish_id, q, cm) values (pl.id, v_item, v_q, v_cm);   -- 138 한 마리씩 크기
      v_bagged := true; v_bagn := v_bagn + 1;
    else
      base := pingpong__fish_qprice(v_item, now(), v_q) / 10;
      used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
      if used + base > 4000 then base := 0; v_capped := true;
        v_inp := pingpong__fish_qprice(v_item, now(), v_q);
        select b.fish_id, b.q, pingpong__fish_qprice(b.fish_id, now(), b.q) as p into v_cheap
          from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0
          order by 3, b.fish_id collate "C", b.q limit 1;
        if found and v_cheap.p < v_inp then
          update pingpong_players set fish_swap = jsonb_build_object('item', v_item, 'q', v_q, 'cm', v_cm, 'cast', c->>'id', 'at', extract(epoch from now())) where id = pl.id;
          v_swap := json_build_object('id', v_cheap.fish_id, 'q', v_cheap.q, 'p', v_cheap.p, 'p_in', v_inp);
        end if;
      else
        v_sold := true;
        update pingpong_players set fish_day = today, fish_day_coins = used + base where id = pl.id;
        perform pingpong__fish_sold_add(pl.id, v_item, 1);
      end if;
    end if;
  end if;
  total := base + brk;

  if v_kind = 'paddle' then
    if exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = v_item) then v_pieces := 30;
    else insert into pingpong_inventory(player_id, item_id) values (pl.id, v_item) on conflict do nothing; end if;
  else
    select * into dx from pingpong_fish_dex where player_id = pl.id and fish_id = v_item;
    v_first := not found;
    v_rec := v_kind = 'fish' and (v_first or v_cm > dx.best);
    insert into pingpong_fish_dex(player_id, fish_id, n, best, best_at) values (pl.id, v_item, 1, v_cm, case when v_kind = 'fish' then now() end)
      on conflict (player_id, fish_id) do update set n = pingpong_fish_dex.n + 1,
        best = greatest(pingpong_fish_dex.best, excluded.best),
        best_at = case when excluded.best > pingpong_fish_dex.best then now() else pingpong_fish_dex.best_at end;
    if v_kind = 'fish' then insert into pingpong_fish_log(player_id, fish_id, cm, score) values (pl.id, v_item, v_cm, v_s); end if;
    if v_kind = 'fish' then
      select case when p.fish_day = today then p.fish_day_n else 0 end,
             case when p.fish_luck->>'d' = today::text then (p.fish_luck->>'next')::int end
        into v_dn, v_nx from pingpong_players p where id = pl.id;
      update pingpong_players set fish_day = today, fish_day_n = v_dn + 1 where id = pl.id;
      if v_nx is not null and v_dn >= v_nx then
        while v_nx <= v_dn loop v_nx := v_nx + pingpong__fish_luck_gap(); end loop;
        update pingpong_players set fish_luck = jsonb_build_object('d', today, 'next', v_nx) where id = pl.id;
      end if;
    end if;
  end if;
  run := case when coalesce(p_perfect, false) then run + 1 else 0 end;
  update pingpong_players set coins = coins + total, pieces = pingpong_players.pieces + v_pieces,
         ach_n = ach_n || jsonb_build_object('fish_pr', run)
    where id = pl.id returning * into pl;

  select count(*) filter (where f.kind = 'fish'),
         count(*) filter (where f.kind = 'fish' and coalesce(f.cond, '') <> 'xmas'),
         count(*) filter (where f.kind = 'junk' and coalesce(f.cond, '') <> 'xmas')
    into nfish, nfish_base, njunk_base
    from pingpong_fish_dex x join pingpong_fish f on f.id = x.fish_id where x.player_id = pl.id;
  if nfish >= 10 then ok := ok || 'fish10'::text; end if;
  if nfish_base >= (select count(*) from pingpong_fish where kind = 'fish' and coalesce(cond, '') <> 'xmas') then ok := ok || 'fish_all'::text; end if;
  if njunk_base >= (select count(*) from pingpong_fish where kind = 'junk' and coalesce(cond, '') <> 'xmas') then ok := ok || 'junk_all'::text; end if;
  if v_item = 'baguette' then ok := ok || 'fish_bread'::text; end if;
  if v_kind = 'fish' and v_s >= 88 then ok := ok || 'fish_big'::text; end if;
  if v_kind = 'fish' and v_grade = 'legend' then ok := ok || 'fish_legend'::text; end if;
  if v_kind = 'fish' and v_item = 'xm_dev' then ok := ok || 'fish_dev'::text; end if;   -- 117
  if run >= 10 then ok := ok || 'fish_perf10'::text; end if;
  fresh := pingpong__ach_grant(pl.id, ok);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'caught', true, 'cast', c - 'at', 'q', case when v_kind = 'fish' then v_q end, 'coins', total, 'bonus', least(brk, total), 'bonus_pct', brk_pct,
    'capped', v_capped, 'day_coins', (select case when fish_day = today then fish_day_coins else 0 end from pingpong_players where id = pl.id), 'day_cap', 4000, 'bagged', v_bagged, 'sold', v_sold, 'bag', pingpong__fish_bag_json(pl.id), 'first', v_first, 'rec', v_rec, 'best', greatest(coalesce(dx.best, 0), v_cm), 'big', v_kind = 'fish' and v_s >= 88,
    'pieces', v_pieces, 'swap', v_swap,
    'new', coalesce((select json_agg(json_build_object('id', x.id, 'coins', case x.grade when 1 then 20 when 2 then 50 else 150 end))
                     from pingpong_ach x where x.id = any(fresh)), '[]'::json),
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_finish(text, text, boolean, boolean, int) from public;
grant execute on function public.pingpong_fish_finish(text, text, boolean, boolean, int) to anon, authenticated;

-- ───────── 6. 🎣 횟집 한 마리 팔기 하루 1000 → 4000 (138_home_tank.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_fish_sell_one(p_token text, p_id bigint default null, p_fish text default null, p_q int default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date; used int;
  o pingpong_fish_one; v_fish text; v_q smallint; v_cnt int; v_rows int; v_p int; v_coins int; fp int; fb int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
  if p_id is not null then
    select * into o from pingpong_fish_one where id = p_id and player_id = pl.id;
    if o.id is null then return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id)); end if;
    v_fish := o.fish_id; v_q := o.q;
  else
    if p_fish is null or p_q is null or p_q < 0 or p_q > 3 then return json_build_object('status', 'bad'); end if;
    v_fish := p_fish; v_q := p_q;
  end if;
  select n into v_cnt from pingpong_fish_bag where player_id = pl.id and fish_id = v_fish and q = v_q;
  select count(*) into v_rows from pingpong_fish_one where player_id = pl.id and fish_id = v_fish and q = v_q;
  if coalesce(v_cnt, 0) <= 0 or (p_id is null and v_cnt <= v_rows) then
    return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id));
  end if;
  v_p := pingpong__fish_qprice(v_fish, now(), v_q);
  v_coins := floor(v_p / 10.0);
  if v_p <= 0 or used + v_coins > 4000 then
    return json_build_object('status', 'capped', 'bag', pingpong__fish_bag_json(pl.id), 'day_coins', used, 'day_cap', 4000);
  end if;
  if p_id is not null then delete from pingpong_fish_one where id = p_id; end if;   -- 먼저 지워야 트리거가 다른 것을 안 건드림
  update pingpong_fish_bag set n = n - 1 where player_id = pl.id and fish_id = v_fish and q = v_q;
  delete from pingpong_fish_bag where player_id = pl.id and n <= 0;
  perform pingpong__fish_sold_add(pl.id, v_fish, 1);
  fp := pingpong__food_pct(pl.food, pl.food_until, 'fish', now(), false);
  if fp > 0 then fb := least((v_coins * fp + 99) / 100, greatest(0, 4000 - used - v_coins)); end if;
  v_coins := v_coins + fb;
  update pingpong_players set coins = coins + v_coins, fish_day = today, fish_day_coins = used + v_coins where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', v_coins, 'food', case when fb > 0 then pl.food end, 'food_coins', fb, 'food_pct', fp,
    'sold', json_build_array(json_build_object('id', v_fish, 'q', v_q, 'n', 1, 'price', v_p, 'cm', o.cm)), 'kept', 0,
    'day_coins', used + v_coins, 'day_cap', 4000, 'bag', pingpong__fish_bag_json(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_sell_one(text, bigint, text, int) from public;
grant execute on function public.pingpong_fish_sell_one(text, bigint, text, int) to anon, authenticated;

-- ───────── 7. 🎣 횟집 여러 마리 팔기 하루 1000 → 4000 (49_plaza_food.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_fish_sell(p_token text, p_fish text, p_q int default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date; used int; left10 bigint;
  t10 bigint := 0; k int; v_kept int := 0; v_any boolean := false; v_coins int; v_sold jsonb := '[]'::jsonb; r record;
  fp int; fb int := 0; -- 49: 🐟 붕어빵 +30% · 🥫 캔 +15% (하루 4000 한도 안에서, 147)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
  left10 := greatest(0, 4000 - used) * 10;
  for r in select b.fish_id, b.q, b.n, pingpong__fish_qprice(b.fish_id, now(), b.q) as p
             from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0 and (p_fish is null or b.fish_id = p_fish) and (p_q is null or b.q = p_q)
             order by 4 desc, b.fish_id collate "C", b.q desc loop
    v_any := true;
    continue when r.p <= 0;
    k := least(r.n, floor((left10 - t10)::float8 / r.p)::int);
    if k > 0 then
      update pingpong_fish_bag set n = n - k where player_id = pl.id and fish_id = r.fish_id and q = r.q;
      t10 := t10 + k * r.p;
      perform pingpong__fish_sold_add(pl.id, r.fish_id, k); -- 44 🛒
      v_sold := v_sold || jsonb_build_array(jsonb_build_object('id', r.fish_id, 'q', r.q, 'n', k, 'price', r.p));
    end if;
    v_kept := v_kept + r.n - k;
  end loop;
  if not v_any then return json_build_object('status', 'empty', 'bag', pingpong__fish_bag_json(pl.id), 'day_coins', used, 'day_cap', 4000); end if;
  delete from pingpong_fish_bag where player_id = pl.id and n <= 0;
  if t10 = 0 then return json_build_object('status', 'capped', 'kept', v_kept, 'bag', pingpong__fish_bag_json(pl.id), 'day_coins', used, 'day_cap', 4000); end if;
  v_coins := floor(t10 / 10.0);
  fp := pingpong__food_pct(pl.food, pl.food_until, 'fish', now(), false);
  if fp > 0 then fb := least((v_coins * fp + 99) / 100, greatest(0, 4000 - used - v_coins)); end if;
  v_coins := v_coins + fb;
  update pingpong_players set coins = coins + v_coins, fish_day = today, fish_day_coins = used + v_coins where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', v_coins, 'bonus', 0, 'bonus_pct', 0, 'food', case when fb > 0 then pl.food end, 'food_coins', fb, 'food_pct', fp, 'sold', v_sold, 'kept', v_kept,
    'day_coins', used + v_coins, 'day_cap', 4000, 'bag', pingpong__fish_bag_json(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_sell(text, text, int) from public;
grant execute on function public.pingpong_fish_sell(text, text, int) to anon, authenticated;

-- ───────── 8. 🎣 가방 보기 (한도 글자) → 4000 (40_fish_price_cap.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong_fish_bag(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'bag', pingpong__fish_bag_json(pl.id),
    'day_coins', case when pl.fish_day = (now() at time zone 'Asia/Seoul')::date then pl.fish_day_coins else 0 end, 'day_cap', 4000);
end $$;
revoke all on function public.pingpong_fish_bag(text) from public;
grant execute on function public.pingpong_fish_bag(text) to anon, authenticated;

-- ───────── 9. 🐋 대어잡이 하루 1500 → 4000 (106_bigfish_ach2.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong__bf_pay(p_player uuid, p_voyage uuid, p_kind text, p_act int, p_base int, p_bonus int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cap constant int := 4000;   -- 147: 하루 4000 (105~146: 1500)
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;
  pay pingpong_bf_pay;
  fresh text[] := array[]::text[];
begin
  perform pg_advisory_xact_lock(hashtext('pingpong_bf_pay:' || p_player::text));
  select * into pay from pingpong_bf_pay where voyage_id = p_voyage and player_id = p_player;
  if pay.voyage_id is null then
    select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
    insert into pingpong_bf_pay(voyage_id, player_id, kind, act, base, bonus, coins, day_kst)
      values (p_voyage, p_player, p_kind, p_act, p_base, p_bonus, least(p_base + p_bonus, greatest(0, cap - used)), today)
      returning * into pay;
    if pay.coins > 0 then update pingpong_players set coins = coins + pay.coins where id = p_player; end if;
    fresh := pingpong__bf_ach(p_player, p_voyage, pay.kind, pay.act, pay.bonus);
  end if;
  select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
  return (pingpong__ach_json(p_player, fresh)::jsonb || jsonb_build_object(
    'pay', jsonb_build_object('kind', pay.kind, 'act', pay.act, 'base', pay.base, 'bonus', pay.bonus, 'coins', pay.coins,
                              'cut', pay.coins < pay.base + pay.bonus, 'day_coins', used, 'day_cap', cap)))::json;
end $$;
revoke all on function public.pingpong__bf_pay(uuid, uuid, text, int, int, int) from public, anon, authenticated;

-- ───────── 10. 🕵️ 라이어 하루 30판 → 하루 4000코인 (132_memo_liar.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong__liar_end(p_game uuid, p_win text, p_why text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_liar_games;
  lp pingpong_liar_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;
  pay int;
  raw int;
begin
  update pingpong_liar_games set phase = 'end', win = p_win, why = p_why, ended_at = now()
    where id = p_game and phase <> 'end' returning * into g;
  if g.id is null or p_win = 'none' then return; end if;
  for lp in select * from pingpong_liar_players where game_id = g.id order by player_id loop
    perform pg_advisory_xact_lock(hashtext('pingpong_liar_pay:' || lp.player_id::text));
    -- 147: 하루 30판 → 하루 4000코인까지 (오늘 이 게임에서 받은 코인 합)
    select coalesce(sum(coins), 0) into used from pingpong_liar_players where player_id = lp.player_id and paid_day = today;
    raw := 30 + 10 * g.n + case when (lp.player_id = g.liar) = (p_win = 'liar') then 20 + 5 * g.n else 0 end;
    pay := least(raw, greatest(4000 - used, 0));
    update pingpong_liar_players set coins = pay, paid_day = today where game_id = g.id and player_id = lp.player_id;
    if pay > 0 then update pingpong_players set coins = coins + pay where id = lp.player_id; end if;
  end loop;
end $$;
revoke all on function public.pingpong__liar_end(uuid, text, text) from public, anon, authenticated;

-- ───────── 11. 🕵️ 라이어 상태 (한도 글자) → 4000코인 (133_liar_fool.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong__liar_json(p_game uuid, p_me uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_liar_games;
  r jsonb;
  mine pingpong_liar_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select * into g from pingpong_liar_games where id = p_game;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  r := jsonb_build_object('status', 'ok', 'game', g.id, 'phase', g.phase, 'cat', g.cat, 'n', g.n, 'mode', g.mode,
    'order', coalesce((select jsonb_agg(p.nick order by lp.ord, p.nick) from pingpong_liar_players lp join pingpong_players p on p.id = lp.player_id where lp.game_id = g.id), '[]'::jsonb),
    'top', (select nick from pingpong_players where id = g.top),
    'voted', (select count(*) from pingpong_liar_players where game_id = g.id and vote is not null));
  if g.phase = 'end' then
    r := r || jsonb_build_object('win', g.win, 'why', g.why, 'word', g.word, 'guess', g.guess, 'fool', g.fool, 'fake', case when g.fool then g.fake_word end,
      'liar', (select nick from pingpong_players where id = g.liar),
      'votes', coalesce((select jsonb_agg(jsonb_build_object('nick', p.nick, 'n', c.n) order by c.n desc, p.nick)
        from (select vote, count(*) n from pingpong_liar_players where game_id = g.id and vote is not null group by vote) c
        join pingpong_players p on p.id = c.vote), '[]'::jsonb));
  end if;
  select * into mine from pingpong_liar_players where game_id = g.id and player_id = p_me;
  if mine.game_id is not null then
    r := r || jsonb_build_object('joined', true,
      'me', jsonb_build_object('coins', mine.coins,
        'day_games', (select count(*) from pingpong_liar_players where player_id = p_me and paid_day = today),
        'day_coins', (select coalesce(sum(coins), 0) from pingpong_liar_players where player_id = p_me and paid_day = today),
        'day_cap', 4000),   -- 147: 하루 4000코인 (132~146: 30판)
      'coins', (select coins from pingpong_players where id = p_me));
  end if;
  return r::json;
end $$;
revoke all on function public.pingpong__liar_json(uuid, uuid) from public, anon, authenticated;

-- ───────── 12. 🎨 텔레스트레이션 하루 30판 → 하루 4000코인 (145_memo_tele.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong__tele_end(p_game uuid, p_why text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_tele_games;
  tp pingpong_tele_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
  mx_d int; mx_g int;
  win_d uuid[]; win_g uuid[];
  nick_d text[]; nick_g text[];
  used int; b int; pay int;   -- 147: used = 오늘 이 게임에서 받은 코인 합
begin
  update pingpong_tele_games set phase = 'end', why = p_why, ended_at = now()
    where id = p_game and phase <> 'end' returning * into g;
  if g.id is null or p_why in ('few', 'left') then return; end if;

  select max(c) into mx_d from (select vote_draw, count(*) c from pingpong_tele_players where game_id = g.id and vote_draw is not null group by vote_draw) x;
  if coalesce(mx_d, 0) > 0 then
    select array_agg(x.vote_draw) into win_d from (select vote_draw, count(*) c from pingpong_tele_players where game_id = g.id and vote_draw is not null group by vote_draw) x where x.c = mx_d;
    select array_agg(p.nick order by p.nick) into nick_d from pingpong_players p where p.id = any(win_d);
  end if;

  select max(c) into mx_g from (select vote_guess, count(*) c from pingpong_tele_players where game_id = g.id and vote_guess is not null group by vote_guess) x;
  if coalesce(mx_g, 0) > 0 then
    select array_agg(x.vote_guess) into win_g from (select vote_guess, count(*) c from pingpong_tele_players where game_id = g.id and vote_guess is not null group by vote_guess) x where x.c = mx_g;
    select array_agg(p.nick order by p.nick) into nick_g from pingpong_players p where p.id = any(win_g);
  end if;

  update pingpong_tele_games set best_draw = coalesce(nick_d, array[]::text[]), best_guess = coalesce(nick_g, array[]::text[]) where id = g.id;

  for tp in select * from pingpong_tele_players where game_id = g.id order by player_id loop
    perform pg_advisory_xact_lock(hashtext('pingpong_tele_pay:' || tp.player_id::text));
    -- 147: 하루 30판 → 하루 4000코인까지
    select coalesce(sum(coins), 0) into used from pingpong_tele_players where player_id = tp.player_id and paid_day = today;
    b := (case when win_d is not null and tp.player_id = any(win_d) then 15 else 0 end)
       + (case when win_g is not null and tp.player_id = any(win_g) then 15 else 0 end);
    pay := least(30 + 5 * g.n + b, greatest(4000 - used, 0));
    if pay = 0 then b := 0; end if;
    update pingpong_tele_players set coins = pay, bonus = b, paid_day = today where game_id = g.id and player_id = tp.player_id;
    if pay > 0 then update pingpong_players set coins = coins + pay where id = tp.player_id; end if;
  end loop;
end $$;
revoke all on function public.pingpong__tele_end(uuid, text) from public, anon, authenticated;

-- ───────── 13. 🎨 텔레스트레이션 상태 (한도 글자) → 4000코인 (145_memo_tele.sql에서 그대로 옮기고 한도만 바꿈) ─────────
create or replace function public.pingpong__tele_json(p_game uuid, p_me uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_tele_games;
  r jsonb;
  mine pingpong_tele_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select * into g from pingpong_tele_games where id = p_game;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  r := jsonb_build_object(
    'status', 'ok', 'game', g.id, 'phase', g.phase, 'n', g.n,
    'players', coalesce((select jsonb_agg(p.nick order by p.nick) from pingpong_tele_players tp join pingpong_players p on p.id = tp.player_id where tp.game_id = g.id), '[]'::jsonb),
    'voted_draw', (select count(*) from pingpong_tele_players where game_id = g.id and vote_draw is not null),
    'voted_guess', (select count(*) from pingpong_tele_players where game_id = g.id and vote_guess is not null)
  );
  if g.phase = 'end' then
    r := r || jsonb_build_object(
      'why', g.why,
      'best_draw', coalesce(to_jsonb(g.best_draw), '[]'::jsonb),
      'best_guess', coalesce(to_jsonb(g.best_guess), '[]'::jsonb),
      'draw_votes', coalesce((select jsonb_agg(jsonb_build_object('nick', p.nick, 'n', c.n) order by c.n desc, p.nick)
        from (select vote_draw as pid, count(*) n from pingpong_tele_players where game_id = g.id and vote_draw is not null group by vote_draw) c
        join pingpong_players p on p.id = c.pid), '[]'::jsonb),
      'guess_votes', coalesce((select jsonb_agg(jsonb_build_object('nick', p.nick, 'n', c.n) order by c.n desc, p.nick)
        from (select vote_guess as pid, count(*) n from pingpong_tele_players where game_id = g.id and vote_guess is not null group by vote_guess) c
        join pingpong_players p on p.id = c.pid), '[]'::jsonb)
    );
  end if;
  select * into mine from pingpong_tele_players where game_id = g.id and player_id = p_me;
  if mine.game_id is not null then
    r := r || jsonb_build_object(
      'joined', true,
      'me', jsonb_build_object(
        'coins', mine.coins,
        'bonus', mine.bonus,
        'day_games', (select count(*) from pingpong_tele_players where player_id = p_me and paid_day = today),
        'day_coins', (select coalesce(sum(coins), 0) from pingpong_tele_players where player_id = p_me and paid_day = today),
        'day_cap', 4000   -- 147: 하루 4000코인 (145~146: 30판)
      ),
      'coins', (select coins from pingpong_players where id = p_me)
    );
  end if;
  return r::json;
end $$;
revoke all on function public.pingpong__tele_json(uuid, uuid) from public, anon, authenticated;

select 'ok 147' as done;
