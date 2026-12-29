-- 158 ⚙️ 강화 부품 다시 나누기 — 실제로 걸리는 시간 기준 (docs/dev/carup.md 5-6, 사용자 확정 12/26)
-- ⚠️ 현행 아님(P-06): pingpong__carup_state_json → 171번 / pingpong_match_result·pingpong_fish_finish·pingpong__bf_pay → 172번 / pingpong_commute_finish → 180번 (고칠 땐 그 번호 파일을)
--  · 09시 1분에 약 15개, 나머지는 1분에 약 10개 (최근 14일 기록 = snapshot_play.sql로 잰 시간):
--      09시 3초에 1개(일반 60초 = 20 · 무한 3분 = 60까지, 강화 덤은 그대로) · 탁구 한 판 50(2분 30초 안 된 판은 3초에 1개)
--      낚시 한 마리 7 · 대어잡이 귀항 30·50·70(1·2·3막) / 줄이 끊겨도 배를 탄 시간만큼 1분에 10개(10~60)
--  · 하루 300은 그대로, '탁구·낚시·대어잡이 합쳐 100'은 없앰. 코인·확률·보호권·이미 모은 부품은 안 바뀜.
--  · 함수 6개를 155에서 그 숫자만 바꿔 다시 만듦. 표는 안 바꿈. main과 같은 DB지만 main 화면이 받는 값(코인 등)은 그대로.
--  · 여러 번 실행해도 됨 · 155 뒤에 실행 (155를 다시 실행하면 157·158도 다시).
--  · 확인: 마지막 줄 done = 'ok 158'

create or replace function public.pingpong__carup_grant_parts(p_player uuid, p_amount int, p_source text) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  w pingpong_carup_wallet;
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_day int;
  v_other int;
  v_rem int;
  v_give int;
  v_is_other boolean := coalesce(p_source, 'other') <> 'commute';
begin
  if p_player is null or coalesce(p_amount, 0) <= 0 then
    return 0;
  end if;
  insert into pingpong_carup_wallet(player_id) values (p_player) on conflict (player_id) do nothing;
  select * into w from pingpong_carup_wallet where player_id = p_player for update;
  v_day := case when w.day = today then w.day_parts else 0 end;
  v_other := case when w.day = today then w.day_other_parts else 0 end;
  v_rem := greatest(0, 300 - v_day);   -- 158: 하루 300만 (탁구·낚시·대어잡이 합쳐 100은 없앰)
  v_give := least(p_amount, v_rem);
  if v_give > 0 or w.day is distinct from today then
    update pingpong_carup_wallet
       set parts = parts + v_give,
           day = today,
           day_parts = v_day + v_give,
           day_other_parts = v_other + case when v_is_other then v_give else 0 end,
           updated_at = now()
     where player_id = p_player;
  end if;
  return v_give;
end $$;
revoke all on function public.pingpong__carup_grant_parts(uuid, int, text) from public, anon, authenticated;

create or replace function public.pingpong__carup_state_json(p_player uuid) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  w pingpong_carup_wallet;
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_owned text[];
  v_cars json;
  v_recent json;
begin
  select * into w from pingpong_carup_wallet where player_id = p_player;
  select coalesce(s.cars, array['roadster']::text[]) into v_owned
    from pingpong_commute_save s where s.player_id = p_player;
  if v_owned is null then
    v_owned := array['roadster']::text[];
  end if;

  select coalesce(json_agg(
    json_build_object(
      'car_id', u.car_id,
      'lv', coalesce(c.lv, 1),
      'dented', coalesce(c.dented, false),
      'owned', (u.car_id = 'roadster' or u.car_id = any(v_owned)),
      'bonus_pct', case
        when coalesce(c.dented, false) then 0
        when coalesce(c.lv, 1) >= 11 then 20
        when coalesce(c.lv, 1) >= 8 then 15
        when coalesce(c.lv, 1) >= 5 then 10
        when coalesce(c.lv, 1) >= 3 then 5
        else 0
      end,
      'achieved_at', c.achieved_at
    ) order by u.ord
  ), '[]'::json)
  into v_cars
  from unnest(array['roadster', 'suv', 'light', 'drift', 'time']) with ordinality as u(car_id, ord)
  left join pingpong_carup_cars c on c.player_id = p_player and c.car_id = u.car_id;

  select coalesce(json_agg(
    json_build_object(
      'id', l.id,
      'car_id', l.car_id,
      'from_lv', l.from_lv,
      'to_lv', l.to_lv,
      'ok', l.ok,
      'protected', l.protected,
      'used_ticket', l.used_ticket,
      'became_dented', l.became_dented,
      'recovered', l.recovered,
      'at', l.at
    ) order by l.at desc, l.id desc
  ), '[]'::json)
  into v_recent
  from (
    select * from pingpong_carup_log
     where player_id = p_player
     order by at desc, id desc
     limit 15
  ) l;

  return json_build_object(
    'wallet', json_build_object(
      'parts', coalesce(w.parts, 0),
      'tickets', coalesce(w.tickets, 0),
      'pity', coalesce(w.pity, 0),
      'pity_max', 5,
      'part_cost', 5,
      'day_parts', case when w.day = today then coalesce(w.day_parts, 0) else 0 end,
      'day_parts_max', 300,
      'day_other_parts', case when w.day = today then coalesce(w.day_other_parts, 0) else 0 end,
      'day_other_max', 300,   -- 158: 따로 한도 없음
      'ticket_bought', case when w.ticket_day = today then coalesce(w.ticket_bought, 0) else 0 end,
      'ticket_max', 3,
      'ticket_prices', json_build_array(200, 300, 500)
    ),
    'cars', v_cars,
    'top3', pingpong__carup_top3_json(),
    'recent', v_recent
  );
end $$;
revoke all on function public.pingpong__carup_state_json(uuid) from public, anon, authenticated;

create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  bp int; cap int;
  cb int := 0; car_coin int := 0; p_base int := 0; p_raw int := 0; cp int := 0; -- 155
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
      'car_bonus_pct', 0, 'car_coins', 0, 'car_parts', 0,
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor((case when r.mode = 'endless' then s else least(s, 60) end) / 1.5)::int;   -- 107: 1.5초에 1코인 (일반 60초 = 40)
  if r.car in ('roadster', 'sleigh') then base := floor(base * 1.2)::int; end if;   -- 83: 루돌프 눈썰매도 +20%
  cb := pingpong__carup_bonus_pct(pl.id, r.car);   -- 155: 강화 덤(동 +5 · 은 +10 · 금 +15 · 백금 +20, 찌그러지면 0)
  car_coin := case when cb > 0 and base > 0 then (base * cb + 99) / 100 else 0 end;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  bp := pingpong__boost_pct(now());
  cap := 4000;   -- 147: 하루 4000 (이벤트 때도 같음) · 107~146: 1500 (이벤트 3750)
  raw := base + (base * bp + 99) / 100 + car_coin;
  give := least(raw, greatest(cap - used, 0));
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
  p_base := least(floor((case when r.mode = 'endless' then s else least(s, 60) end) / 3)::int, 60);   -- 158: 3초에 1부품 (일반 60초 = 20 · 무한 3분 = 60까지) + 강화 덤
  p_raw := p_base + case when cb > 0 and p_base > 0 then (p_base * cb + 99) / 100 else 0 end;
  cp := pingpong__carup_grant_parts(pl.id, p_raw, 'commute');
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
    'car_bonus_pct', cb, 'car_coins', car_coin, 'car_parts', cp,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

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
  cp int := 0;               -- 155: 자동차 강화 부품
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

  -- 155: 자동차 강화 부품 (참여 코인 지급·분쟁 아님)
  if join_coins and not disputed then
    -- 158: 한 판 50 · 2분 30초가 안 된 판은 3초에 1개 (빨리 져 주고 받아 가기 막기)
    cp := pingpong__carup_grant_parts(pl.id, least(50, floor(extract(epoch from coalesce(me.claimed_at, now()) - m.started_at) / 3)::int), 'match');
  end if;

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

  return json_build_object('status', 'ok', 'disputed', disputed, 'timeout', timeout_settle, 'quit', quit, 'capped', capped, 'match_day_coins', match_used + total, 'match_day_max', day_max, 'car_parts', cp, 'player', pingpong__player_json(pl),
    'h2h', case when opp is null then null else pingpong__h2h_json(pl.id, opp) end,
    'coins', json_build_object('total', total, 'items', array_to_json(items)));
end $$;
revoke all on function public.pingpong_match_result(text, uuid, boolean, int, int, boolean, int) from public;
grant execute on function public.pingpong_match_result(text, uuid, boolean, int, int, boolean, int) to anon, authenticated;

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
  v_ws boolean := coalesce(current_setting('pingpong.ws', true), '') = '1';   -- 153: pingpong_fish_finish_ws로 불렀나
  cp int := 0;   -- 155: 자동차 강화 부품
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

  if v_kind in ('fish', 'paddle') then
    cp := pingpong__carup_grant_parts(pl.id, 7, 'fish');   -- 158 (155: 5)
  end if;

  if v_kind = 'fish' then
    select coalesce(sum(n), 0) into v_bagn from pingpong_fish_bag where player_id = pl.id;
    if v_bagn < 30 then
      insert into pingpong_fish_bag(player_id, fish_id, q, n) values (pl.id, v_item, v_q, 1)
        on conflict (player_id, fish_id, q) do update set n = pingpong_fish_bag.n + 1;
      insert into pingpong_fish_one(player_id, fish_id, q, cm) values (pl.id, v_item, v_q, v_cm);   -- 138 한 마리씩 크기
      v_bagged := true; v_bagn := v_bagn + 1;
    else
      base := (case when v_ws then pingpong__fish_ws(v_item) else pingpong__fish_qprice(v_item, now(), v_q) end) / 10;   -- 153 도매가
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
        if not v_ws then perform pingpong__fish_sold_add(pl.id, v_item, 1); end if;   -- 153: 도매는 🛒 팔린 수에 안 셈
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
    'capped', v_capped, 'day_coins', (select case when fish_day = today then fish_day_coins else 0 end from pingpong_players where id = pl.id), 'day_cap', 4000, 'bagged', v_bagged, 'sold', v_sold, 'ws', v_sold and v_ws, 'bag', pingpong__fish_bag_json(pl.id), 'first', v_first, 'rec', v_rec, 'best', greatest(coalesce(dx.best, 0), v_cm), 'big', v_kind = 'fish' and v_s >= 88,
    'pieces', v_pieces, 'swap', v_swap, 'car_parts', cp,
    'new', coalesce((select json_agg(json_build_object('id', x.id, 'coins', case x.grade when 1 then 20 when 2 then 50 else 150 end))
                     from pingpong_ach x where x.id = any(fresh)), '[]'::json),
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_finish(text, text, boolean, boolean, int) from public;
grant execute on function public.pingpong_fish_finish(text, text, boolean, boolean, int) to anon, authenticated;

create or replace function public.pingpong__bf_pay(p_player uuid, p_voyage uuid, p_kind text, p_act int, p_base int, p_bonus int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cap constant int := 4000;   -- 147: 하루 4000 (105~146: 1500)
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;
  pay pingpong_bf_pay;
  fresh text[] := array[]::text[];
  cp int := 0;   -- 155: 자동차 강화 부품
begin
  perform pg_advisory_xact_lock(hashtext('pingpong_bf_pay:' || p_player::text));
  select * into pay from pingpong_bf_pay where voyage_id = p_voyage and player_id = p_player;
  if pay.voyage_id is null then
    select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
    insert into pingpong_bf_pay(voyage_id, player_id, kind, act, base, bonus, coins, day_kst)
      values (p_voyage, p_player, p_kind, p_act, p_base, p_bonus, least(p_base + p_bonus, greatest(0, cap - used)), today)
      returning * into pay;
    if pay.coins > 0 then update pingpong_players set coins = coins + pay.coins where id = p_player; end if;
    cp := pingpong__carup_grant_parts(p_player, case when p_kind = 'home' then case p_act when 1 then 30 when 2 then 50 else 70 end
      else (select greatest(10, least(60, floor(extract(epoch from now() - v.started_at) / 6)::int)) from pingpong_bf_voyages v where v.id = p_voyage) end, 'bigfish');   -- 158: 귀항 30·50·70 / 줄이 끊겨도 배를 탄 시간만큼 1분에 10개(10~60)
    fresh := pingpong__bf_ach(p_player, p_voyage, pay.kind, pay.act, pay.bonus);
  end if;
  select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
  return (pingpong__ach_json(p_player, fresh)::jsonb || jsonb_build_object(
    'car_parts', cp,
    'pay', jsonb_build_object('kind', pay.kind, 'act', pay.act, 'base', pay.base, 'bonus', pay.bonus, 'coins', pay.coins,
                              'cut', pay.coins < pay.base + pay.bonus, 'day_coins', used, 'day_cap', cap)))::json;
end $$;
revoke all on function public.pingpong__bf_pay(uuid, uuid, text, int, int, int) from public, anon, authenticated;

select 'ok 158' as done;
