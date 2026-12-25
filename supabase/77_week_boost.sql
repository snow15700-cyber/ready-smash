-- 준비하시고, 스매시! — 77: 🎉 이번 주 탁구·09시 코인 +150% (12/13까지) · 그동안 쉬는 시간 +50%는 쉼 (accounts.md 7장, 사용자 확정 12/6)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__boost_pct → 108번 / pingpong_commute_me → 147번 / pingpong_commute_finish → 158번 / pingpong_ai_rally → 159번 / pingpong_match_result → 160번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 76 다음에.
--
--  · 76의 '2.5배'를 이벤트로 바꿈: 기본 코인은 원래대로(참여·승리 10 · 퍼펙트·랠리 5 · 연승 15 · 혼자 하기 3번에 1 · 하루 250)
--    + 이벤트 기간(지금 ~ 2026-12-14 00:00 한국 시각 = 12/13 일요일 밤까지)에는 그 판 코인 +150% (올림)
--      - 1대1·2대2: 경기 시작이나 끝이 기간 안이면 '🎉 이번 주 +150%' 줄 (쉬는 시간 +50% 자리, 그동안 쉬는 시간 보너스는 없음)
--      - 혼자 하기: +150%, 하루 625
--      - 🚗 09시: 판 코인 +150% (60초 = 75, 로드스터 90), 하루 2500
--  · 기간이 끝나면 저절로 원래대로 (쉬는 시간 +50%·하루 250·1000 다시). 09시 무한모드가 60초 넘어도 코인 받는 것(76)은 그대로
--  · 기간은 pingpong__boost_pct 하나에만 — 바꾸려면 이 함수만 다시. 화면은 src/breaks.js BOOST (같은 날짜)
--  · 규칙은 src/localServer.js(로컬 가짜 서버)와 같게

create or replace function public.pingpong__boost_pct(p_at timestamptz) returns int
language sql immutable as $$
  select case when p_at is not null and p_at < timestamptz '2026-12-14 00:00:00+09' then 150 else 0 end
$$;
revoke all on function public.pingpong__boost_pct(timestamptz) from public, anon, authenticated;

-- ① 혼자 하기 (76의 것 + 77)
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
  cap int := case when bp > 0 then 625 else 250 end;   -- 77: 이벤트 동안 하루 625
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 32: 동시에 여러 번 불러도 상한이 새지 않게
  allowed := case when pl.ai_at is null then 0
                  else floor(extract(epoch from now() - pl.ai_at) / 1.2)::int + 1 end;   -- 32: 1초 → 1.2초에 1번
  hits := least(greatest(coalesce(p_hits, 0), 0), allowed, 1000);
  total := pl.ai_rem + hits;
  got := total / 3;  -- 26: 4 → 3 (77: 76의 6번에 5코인은 되돌리고 이벤트 +150%로)
  -- 19: 쉬는 시간 보너스 (랠리가 끝난 시각이 평일 쉬는 시간이면 이번 코인 +50%, 올림)
  -- 24: 세트 보너스 ('꿀잠' 세트 = 혼자 하기 코인 +15%, 완전 +30% / '휴가 중' = 쉬는 시간 +75%, 완전 +100%)
  select * into st from pingpong__set_of(pl.equip);
  if st.kind = 'ai' and got > 0 then sb := (got * st.amount + 99) / 100; end if;
  if st.kind = 'break' then brk_pct := 50 + st.amount; end if;
  if bp > 0 then brk_pct := bp; end if;   -- 77: 이벤트 동안은 쉬는 시간 +50% 대신 +150% (언제나)
  if got > 0 and (bp > 0 or pingpong__is_break(now())) then brk := ((got + sb) * brk_pct + 99) / 100; end if;
  -- 49: 🥤 에이드 +30% · 🥫 캔 +15% (쉬는 시간·세트와 더하기: 같은 got + sb에 붙음)
  fp := pingpong__food_pct(pl.food, pl.food_until, 'ai', now(), false);
  if got > 0 and fp > 0 then fb := ((got + sb) * fp + 99) / 100; end if;
  -- 32: 하루 250코인까지 · 77: 이벤트 동안 625
  used := case when pl.ai_day = today then pl.ai_day_coins else 0 end;
  raw := got + sb + brk + fb;
  give := least(raw, greatest(cap - used, 0));
  update pingpong_players set coins = coins + give, ai_rem = total % 3, ai_at = now(),
    best_rally = greatest(best_rally, hits), ai_day = today, ai_day_coins = used + give
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', give, 'bonus', case when give < raw then 0 else brk end, 'bonus_pct', brk_pct,
    'set', case when sb > 0 and give = raw then st.label else null end, 'set_coins', case when give = raw then sb else 0 end,
    'food', case when fb > 0 and give = raw then pl.food else null end, 'food_coins', case when give = raw then fb else 0 end, 'food_pct', fp,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp,
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_ai_rally(text, int) from public;
grant execute on function public.pingpong_ai_rally(text, int) to anon, authenticated;

-- ② 1대1·2대2 결과 (76의 것 + 77)
create or replace function public.pingpong_match_result(
  p_token text, p_match uuid, p_won boolean, p_perfect3 int, p_rally10 int) returns json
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
  n_perf int := least(greatest(coalesce(p_perfect3, 0), 0), 3);
  n_rally int := least(greatest(coalesce(p_rally10, 0), 0), 3);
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
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_won is null then return json_build_object('status', 'bad'); end if;
  select * into m from pingpong_matches where id = p_match for update;
  if m.id is null then return json_build_object('status', 'no_match'); end if;
  select * into me from pingpong_match_players where match_id = m.id and player_id = pl.id;
  if me.player_id is null then return json_build_object('status', 'no_match'); end if;
  if me.reported_at is not null then return json_build_object('status', 'done'); end if;
  if m.started_at > now() - interval '25 seconds' then return json_build_object('status', 'too_fast'); end if;
  if m.started_at < now() - interval '1 hour' then return json_build_object('status', 'too_old'); end if;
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
  -- 27: 김제빵 판 = 표시가 있고, 로그인해서 입장한 사람이 3명 이하 (사람 4명이 다 입장한 판은 표시가 있어도 보통 판)
  kim := m.kim and (select count(*) from pingpong_match_players where match_id = m.id) <= 3;
  rec := has_opp and not kim and not disputed;   -- 32: 결과가 엇갈린 판도 전적·랭킹·연승 X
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
  if disputed then v_won := false; end if;   -- 32: 엇갈린 판은 '이긴 것'으로 치지 않음 (승리 코인·업적·미션 X)
  won_n := v_won and rec;
  streak := case when not rec then pl.win_streak when v_won then pl.win_streak + 1 else 0 end;

  if join_coins then
    items := items || json_build_object('label', '경기 참여', 'coins', 10); total := total + 10;
  end if;
  if full_coins then
    if v_won then items := items || json_build_object('label', '승리', 'coins', 10); total := total + 10; end if;
    if n_perf > 0 then
      items := items || json_build_object('label', '퍼펙트 3연속 ×' || n_perf, 'coins', 5 * n_perf); total := total + 5 * n_perf;
    end if;
    if n_rally > 0 then
      items := items || json_build_object('label', '랠리 10회 이상 ×' || n_rally, 'coins', 5 * n_rally); total := total + 5 * n_rally;
    end if;
    if won_n and streak % 3 = 0 then
      items := items || json_build_object('label', streak || '연승', 'coins', 15); total := total + 15;
    end if;
  elsif join_coins then
    items := items || json_build_object('label', '같은 상대 오늘 6판째부터는 참여 코인만', 'coins', 0);
  elsif has_opp then
    items := items || json_build_object('label', '같은 상대와는 하루 10판까지만 코인', 'coins', 0);
  else
    items := items || json_build_object('label', '손님 상대는 하루 5판까지만 코인', 'coins', 0);
  end if;
  if disputed then
    items := items || json_build_object('label', '⚠️ 서로 이겼다고 해서 승패 없이 끝났어요', 'coins', 0);
  elsif kim then
    items := items || json_build_object('label', '🤖 김제빵 낀 판은 전적·랭킹에 안 들어가요', 'coins', 0);
  elsif not has_opp then
    items := items || json_build_object('label', '손님 상대 경기는 승수에 안 들어가요', 'coins', 0);
  end if;

  -- 24: 세트 보너스 (src/sets.js와 같은 규칙). 퍼센트는 이 판 코인 합에 붙고 올림, 완전 세트 = 2배
  select * into st from pingpong__set_of(pl.equip);
  if st.set_id is not null then
    if st.kind = 'win' and v_won and total > 0 then sb := (total * st.amount + 99) / 100;
    elsif st.kind = 'perfect' and full_coins and n_perf > 0 and total > 0 then sb := (total * st.amount + 99) / 100;
    elsif st.kind = 'rally' and full_coins and n_rally > 0 and total > 0 then sb := (total * st.amount + 99) / 100;
    elsif st.kind = 'lose' and not v_won and not disputed and join_coins then sb := st.amount;
    elsif st.kind = 'streak' and full_coins and won_n and streak % 3 = 0 then sb := st.amount;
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
  base := total;
  fp := greatest(pingpong__food_pct(pl.food, pl.food_until, 'match', m.started_at, v_won),
                 pingpong__food_pct(pl.food, pl.food_until, 'match', now(), v_won));
  if base > 0 and fp > 0 then
    fb := (base * fp + 99) / 100;
    items := items || json_build_object('label', pingpong__food_label(pl.food) || ' +' || fp || '%', 'coins', fb);
  end if;
  -- 77: 🎉 이번 주 +150% — 경기 시작이나 끝이 이벤트 기간이면, 쉬는 시간 +50% 대신 (언제나)
  if base > 0 and greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) > 0 then
    brk := (base * greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) + 99) / 100;
    items := items || json_build_object('label', '🎉 이번 주 +' || greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) || '%', 'coins', brk);
    total := total + brk;
  elsif base > 0 and (pingpong__is_break(m.started_at) or pingpong__is_break(now())) then
    brk := (base * brk_pct + 99) / 100;
    items := items || json_build_object('label', '☕ 쉬는 시간 +' || brk_pct || '%', 'coins', brk);
    total := total + brk;
  end if;
  total := total + fb;

  update pingpong_match_players set reported_at = now(), won = v_won, opp_key = okey
    where match_id = m.id and player_id = pl.id;
  update pingpong_players set
    wins_1v1   = wins_1v1   + case when rec and m.mode = '1v1' and v_won then 1 else 0 end,
    losses_1v1 = losses_1v1 + case when rec and m.mode = '1v1' and not v_won then 1 else 0 end,
    wins_2v2   = wins_2v2   + case when rec and m.mode = '2v2' and v_won then 1 else 0 end,
    losses_2v2 = losses_2v2 + case when rec and m.mode = '2v2' and not v_won then 1 else 0 end,
    win_streak = streak,
    coins = coins + total,
    last_match_at = now()
  where id = pl.id returning * into pl;

  -- 1대1 상대 전적: 상대가 실제로 이 경기에 입장했을 때만
  if m.mode = '1v1' and not disputed then   -- 32: 결과가 엇갈린 판은 상대 전적에 안 셈
    select player_id into opp from pingpong_match_players where match_id = m.id and side <> me.side;
    if opp is not null then
      insert into pingpong_h2h(player_id, opp_id, wins, losses)
        values (pl.id, opp, case when v_won then 1 else 0 end, case when v_won then 0 else 1 end)
      on conflict (player_id, opp_id) do update set
        wins = pingpong_h2h.wins + excluded.wins, losses = pingpong_h2h.losses + excluded.losses;
    end if;
  end if;

  return json_build_object('status', 'ok', 'disputed', disputed, 'player', pingpong__player_json(pl),
    'h2h', case when opp is null then null else pingpong__h2h_json(pl.id, opp) end,
    'coins', json_build_object('total', total, 'items', array_to_json(items)));
end $$;
revoke all on function public.pingpong_match_result(text, uuid, boolean, int, int) from public;
grant execute on function public.pingpong_match_result(text, uuid, boolean, int, int) to anon, authenticated;

-- ③ 🚗 09시 판 끝 (76의 것 + 77)
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  bp int; cap int;   -- 77
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;
  prev numeric;
  rec boolean := false;
  extra text[] := array[]::text[];
  fresh text[];
  top_new boolean := false;      -- 54: TOP 10용 내 기록을 깸
  fame_up boolean := false;      -- 54: 명예의 전당 무한 기록이 바뀜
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
  base := floor((case when r.mode = 'endless' then s else least(s, 60) end) / 2)::int;   -- 76: 무한모드는 60초 넘어도 2초에 1코인
  if r.car = 'roadster' then base := floor(base * 1.2)::int; end if;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  bp := pingpong__boost_pct(now());   -- 77: 🎉 이번 주 +150% · 하루 2500
  cap := case when bp > 0 then 2500 else 1000 end;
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
    -- 54: 코스별 최고 기록 (일반 모드, 60초까지 · 75: 네온 출근길은 무한모드 판으로)
    best = case when (r.mode = 'normal' or r.course = 'gaiden') and least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  -- 54: 😭 아깝게 놓친 TOP 10 (일반 모드 · 0.1초 ~ 59.9초) — 내 줄을 더 좋을 때만 · 75: 네온 출근길은 무한모드만이라 60초 전에 끝난 판
  if (r.mode = 'normal' or r.course = 'gaiden') and s >= 0.1 and s < 60 then
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, now())
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  -- 54: 👑 명예의 전당 무한 기록 (이미 이름을 남긴 코스만, 더 좋을 때만) → 30분 동안 이름 바꾸기 가능
  if rec then
    update pingpong_commute_fame set endless_best = s, endless_at = now(), car = r.car, rename_until = now() + interval '30 minutes'
      where course = r.course and player_id = pl.id and coalesce(endless_best, 0) < s
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  -- 75: 네온 출근길 곡 바퀴 (곡 2바퀴째 = 163.4초 · 1.3배 4바퀴째 = 436.8초, gaiden.md 3-10)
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


-- ④ 🚗 09시 오늘 받은 코인 (52의 것 + 77: 이벤트 동안 한도 2500)
create or replace function public.pingpong_commute_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'day_coins', case when pl.cm_day = today then pl.cm_day_coins else 0 end,
    'day_max', case when pingpong__boost_pct(now()) > 0 then 2500 else 1000 end,
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(pingpong__cm_save(pl.id)));
end $$;
revoke all on function public.pingpong_commute_me(text) from public;
grant execute on function public.pingpong_commute_me(text) to anon, authenticated;
