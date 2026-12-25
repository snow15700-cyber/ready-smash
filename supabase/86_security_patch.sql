-- 준비하시고, 스매시! — 86: 🔒 공개 출시 보안 패치 1차 (77·82·01 현행 본문에서 최소 수정만)
-- ⚠️ 현행 아님(P-06): pingpong_login → 95번 / pingpong_fish_cast → 117번 / pingpong__session_player → 120번 / pingpong_fish_finish → 158번 / pingpong_ai_rally → 159번 / pingpong_match_result → 160번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다 (멱등).
--  · 경기 타임아웃 정산: 승패·연승·랭킹 없이 참여 코인만 (rec는 agreed일 때만)
--  · 분쟁 판: 참여 코인만 (퍼펙트·랠리·승리 코인 제외, 기존과 동일)
--  · 계정당 하루 경기 코인 총상한 500 (한국 날짜, 부스트·세트·음식까지 더한 total에 적용)
--  · 혼자 하기 best_rally: 1회 호출당 증가 +100까지
--  · 낚시 던지기 쿨다운 5초, 잡기 행 잠금 (동시 잡기 중복 방지)
--  · PIN 잠금 누진제 (5분 → 30분 → 60분), PIN 변경 시 기존 PIN 검증, 전체 세션 무효화 RPC
--  · 세션 절대 만료 90일, bcrypt cost 8 → 12, 닉네임 금칙어 (54번 목록 재사용)
--  · commute 6개 테이블 revoke, pingpong__count_gacha revoke, search_path 통일
--  · ⚠️ 실행 순서: 코드(클라이언트) 배포를 먼저 하고 이 SQL을 실행한다.
--    구 클라이언트(2인자 change_pin)는 need_old_pin을 받아 PIN 변경이 안 되므로,
--    SQL을 먼저 실행하면 구 클라이언트에서 PIN 변경이 막힌다 (로그인·경기는 그대로 된다).
--  · 말미 14/33 revoke를 매번 포함한다. 이후 어떤 파일을 재실행해도 86번을 다시 실행하면 옛 함수가 닫힌다.

-- 0. 새 컬럼 (없으면 추가)
alter table public.pingpong_players add column if not exists match_day date;
alter table public.pingpong_players add column if not exists match_day_coins int not null default 0;
alter table public.pingpong_players add column if not exists fish_cast_at timestamptz;
alter table public.pingpong_players add column if not exists lock_count int not null default 0;


-- ───────── 1. 닉네임 금칙어 헬퍼 (54번 목록 재사용) ─────────
-- 86: 닉네임 금칙어 검사 (54_commute_rank.sql의 pingpong__cm_fame_name 목록 재사용)
create or replace function public.pingpong__bad_nick(p text) returns boolean
language plpgsql immutable as $$
declare flat text;
begin
  flat := regexp_replace(lower(coalesce(p, '')), '[\s_.\-0-9]', '', 'g');
  return exists (select 1 from unnest(array['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져',
                                        '섹스', '보지', '자지', 'fuck', 'shit', 'bitch', 'sex', 'admin', '운영자', '관리자']) w where position(w in flat) > 0);
end $$;
revoke all on function public.pingpong__bad_nick(text) from public, anon, authenticated;


-- ───────── 2. 세션 (01 기반, 절대 만료 90일) ─────────
create or replace function public.pingpong__session_player(p_token text) returns public.pingpong_players
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_sessions; pl pingpong_players;
begin
  select * into s from pingpong_sessions
    where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now()
    and created_at > now() - interval '90 days';   -- 86: 절대 만료 90일 (슬라이딩 30일 연장과 별개)
  if not found then return null; end if;
  update pingpong_sessions set expires_at = now() + interval '30 days' where token_hash = s.token_hash;
  update pingpong_players set last_seen = now() where id = s.player_id returning * into pl;
  return pl;
end $$;

revoke all on function public.pingpong__nick_key(text) from public, anon, authenticated;
revoke all on function public.pingpong__player_json(public.pingpong_players) from public, anon, authenticated;
revoke all on function public.pingpong__new_session(uuid) from public, anon, authenticated;
revoke all on function public.pingpong__session_player(text) from public, anon, authenticated;


-- ───────── 3. 로그인 (01 기반, 잠금 누진제) ─────────
create or replace function public.pingpong_login(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players; lock_min int;   -- 86: 잠금 누진제용
begin
  select * into pl from pingpong_players where nick_key = pingpong__nick_key(p_nick) for update;
  if not found then return json_build_object('status', 'no_user'); end if;
  if pl.locked_until is not null and pl.locked_until > now() then
    return json_build_object('status', 'locked', 'wait', ceil(extract(epoch from pl.locked_until - now())));
  end if;
  if pl.pin_hash <> crypt(coalesce(p_pin, ''), pl.pin_hash) then
    if pl.fail_count + 1 >= 5 then
      -- 86: 잠금 누진제 (1번째 5분 · 2번째 30분 · 3번째 이상 60분)
      lock_min := case when coalesce(pl.lock_count, 0) = 0 then 5 when coalesce(pl.lock_count, 0) = 1 then 30 else 60 end;
      update pingpong_players set fail_count = 0, locked_until = now() + (lock_min || ' minutes')::interval, lock_count = coalesce(pl.lock_count, 0) + 1 where id = pl.id;
      return json_build_object('status', 'locked', 'wait', lock_min * 60);
    end if;
    update pingpong_players set fail_count = fail_count + 1 where id = pl.id;
    return json_build_object('status', 'wrong_pin', 'left', 5 - (pl.fail_count + 1));
  end if;
  update pingpong_players set fail_count = 0, lock_count = 0, locked_until = null, last_seen = now() where id = pl.id   -- 86: 성공 시 lock_count 리셋
    returning * into pl;
  return json_build_object('status', 'ok', 'token', pingpong__new_session(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_login(text, text) from public;
grant execute on function public.pingpong_login(text, text) to anon, authenticated;


-- ───────── 4. 가입 (01 기반, 금칙어 + bcrypt 12) ─────────
create or replace function public.pingpong_signup(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare n text := btrim(coalesce(p_nick, '')); pl pingpong_players;
begin
  if char_length(n) < 1 or char_length(n) > 10 then return json_build_object('status', 'bad_nick'); end if;
  if pingpong__bad_nick(n) then return json_build_object('status', 'bad_nick'); end if;   -- 86: 54번 금칙어 목록 재사용
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then return json_build_object('status', 'bad_pin'); end if;
  begin
    insert into pingpong_players(nick, nick_key, pin_hash)
      values (n, pingpong__nick_key(n), crypt(p_pin, gen_salt('bf', 12)))
      returning * into pl;
  exception when unique_violation then
    return json_build_object('status', 'taken');
  end;
  return json_build_object('status', 'ok', 'token', pingpong__new_session(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_signup(text, text) from public;
grant execute on function public.pingpong_signup(text, text) to anon, authenticated;


-- ───────── 5. PIN 변경 (01 기반, 기존 PIN 검증 + bcrypt 12) ─────────
create or replace function public.pingpong_change_pin(p_token text, p_old_pin text, p_new_pin text) returns json   -- 86: 기존 PIN 검증 필수
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pl.pin_hash <> crypt(coalesce(p_old_pin, ''), pl.pin_hash) then return json_build_object('status', 'wrong_pin'); end if;   -- 86: 기존 PIN이 틀리면 변경 불가
  if coalesce(p_new_pin, '') !~ '^[0-9]{4}$' then return json_build_object('status', 'bad_pin'); end if;
  update pingpong_players set pin_hash = crypt(p_new_pin, gen_salt('bf', 12)), fail_count = 0, lock_count = 0, locked_until = null   -- 86: 성공 시 잠금 카운터 리셋
    where id = pl.id;
  delete from pingpong_sessions
    where player_id = pl.id and token_hash <> encode(digest(p_token, 'sha256'), 'hex');
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong_change_pin(text, text, text) from public;
grant execute on function public.pingpong_change_pin(text, text, text) to anon, authenticated;

-- 86: 구 클라이언트용 2인자 스텁. PIN을 바꾸지 않고 need_old_pin만 반환한다.
-- 구 버전 클라이언트가 조용히 PIN을 바꾸는 일을 막는다 (새 클라이언트는 3인자 버전을 부른다).
create or replace function public.pingpong_change_pin(p_token text, p_new_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  return json_build_object('status', 'need_old_pin');
end $$;
revoke all on function public.pingpong_change_pin(text, text) from public;
grant execute on function public.pingpong_change_pin(text, text) to anon, authenticated;

-- 86: 모든 세션 무효화 (로그아웃 화면 '모든 기기에서 로그아웃' 버튼용)
create or replace function public.pingpong_logout_all(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  delete from pingpong_sessions where player_id = pl.id;
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong_logout_all(text) from public;
grant execute on function public.pingpong_logout_all(text) to anon, authenticated;


-- ───────── 6. 혼자 하기 (77 기반, best_rally +100) ─────────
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

-- ───────── 7. 경기 결과 (77 기반, 타임아웃·분쟁·하루 500 상한) ─────────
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
  today date := (now() at time zone 'Asia/Seoul')::date;   -- 86: 하루 경기 코인 상한용
  timeout_settle boolean := false;   -- 86: 상대 무보고 20초 타임아웃 정산
  match_used int := 0;   -- 86: 오늘 이미 받은 경기 코인
  capped boolean := false;   -- 86: 하루 500 상한에 걸림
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
  -- 86: 상대가 20초 안에 보고하지 않아 타임아웃으로 정산되면 승패·연승·랭킹 없이 참여 코인만
  timeout_settle := has_opp and not conflict and not agreed;
  -- 27: 김제빵 판 = 표시가 있고, 로그인해서 입장한 사람이 3명 이하 (사람 4명이 다 입장한 판은 표시가 있어도 보통 판)
  kim := m.kim and (select count(*) from pingpong_match_players where match_id = m.id) <= 3;
  rec := agreed and not kim and not disputed;   -- 86: 상대가 '졌다'고 보고한 agreed 판만 전적·랭킹·연승에 넣는다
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
  elsif join_coins and not timeout_settle and not disputed then   -- 86: 타임아웃·분쟁 판은 이 라벨이 붙지 않게
    items := items || json_build_object('label', '같은 상대 오늘 6판째부터는 참여 코인만', 'coins', 0);
  elsif has_opp then
    items := items || json_build_object('label', '같은 상대와는 하루 10판까지만 코인', 'coins', 0);
  else
    items := items || json_build_object('label', '손님 상대는 하루 5판까지만 코인', 'coins', 0);
  end if;
  if disputed then
    items := items || json_build_object('label', '⚠️ 서로 이겼다고 해서 승패 없이 끝났어요', 'coins', 0);
  elsif timeout_settle then   -- 86: 타임아웃 정산임을 표시
    items := items || json_build_object('label', '⏰ 상대가 결과를 보내지 않아 참여 코인만 받았어요', 'coins', 0);
  elsif kim then
    items := items || json_build_object('label', '🤖 김제빵 낀 판은 전적·랭킹에 안 들어가요', 'coins', 0);
  elsif not has_opp then
    items := items || json_build_object('label', '손님 상대 경기는 승수에 안 들어가요', 'coins', 0);
  end if;

  -- 24: 세트 보너스 (src/sets.js와 같은 규칙). 퍼센트는 이 판 코인 합에 붙고 올림, 완전 세트 = 2배
  select * into st from pingpong__set_of(pl.equip);
  if st.set_id is not null and not timeout_settle and not disputed then   -- 86: 타임아웃·분쟁 판은 세트 보너스도 없음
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
  if base > 0 and fp > 0 and not timeout_settle and not disputed then   -- 86: 타임아웃·분쟁 판은 음식 보너스도 없음
    fb := (base * fp + 99) / 100;
    items := items || json_build_object('label', pingpong__food_label(pl.food) || ' +' || fp || '%', 'coins', fb);
  end if;
  -- 77: 🎉 이번 주 +150% — 경기 시작이나 끝이 이벤트 기간이면, 쉬는 시간 +50% 대신 (언제나)
  if base > 0 and not timeout_settle and not disputed and greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) > 0 then   -- 86: 타임아웃·분쟁 판은 부스트도 없음
    brk := (base * greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) + 99) / 100;
    items := items || json_build_object('label', '🎉 이번 주 +' || greatest(pingpong__boost_pct(m.started_at), pingpong__boost_pct(now())) || '%', 'coins', brk);
    total := total + brk;
  elsif base > 0 and not timeout_settle and not disputed and (pingpong__is_break(m.started_at) or pingpong__is_break(now())) then   -- 86: 타임아웃·분쟁 판은 쉬는 시간 보너스도 없음
    brk := (base * brk_pct + 99) / 100;
    items := items || json_build_object('label', '☕ 쉬는 시간 +' || brk_pct || '%', 'coins', brk);
    total := total + brk;
  end if;
  total := total + fb;
  -- 86: 계정당 하루 경기 코인 총상한 500 (한국 날짜, 부스트·세트·음식까지 더한 total에 적용)
  match_used := case when pl.match_day = today then coalesce(pl.match_day_coins, 0) else 0 end;
  if total > greatest(500 - match_used, 0) then
    total := greatest(500 - match_used, 0);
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

  return json_build_object('status', 'ok', 'disputed', disputed, 'timeout', timeout_settle, 'capped', capped, 'match_day_coins', match_used + total, 'match_day_max', 500, 'player', pingpong__player_json(pl),
    'h2h', case when opp is null then null else pingpong__h2h_json(pl.id, opp) end,
    'coins', json_build_object('total', total, 'items', array_to_json(items)));
end $$;
revoke all on function public.pingpong_match_result(text, uuid, boolean, int, int) from public;
grant execute on function public.pingpong_match_result(text, uuid, boolean, int, int) to anon, authenticated;

-- ───────── 8. 낚시 던지기 (82 기반, 쿨다운 5초) ─────────
create or replace function public.pingpong_fish_cast(p_token text, p_x float8, p_z float8, p_aim float8, p_power float8, p_rain boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  lx float8; lz float8;
  near int; r float8; odds int[];
  v_kind text; v_item text; v_grade text; v_dup boolean := false; v_cm numeric(5, 1) := 0; v_s numeric(5, 1) := 0;
  h int := extract(hour from now() at time zone 'Asia/Seoul');
  today date := (now() at time zone 'Asia/Seoul')::date;
  day_n int; dice int; u float8; v_nx int;
  v_xmas boolean := exists (select 1 from pingpong_items where pool = 'xmas' and on_sale);
  paddles text[] := case when v_xmas
    then array['paddle_pan', 'paddle_guitar', 'paddle_keyboard', 'paddle_mouse', 'paddle_phone', 'paddle_duck', 'paddle_hammer', 'paddle_xmas_cane', 'paddle_xmas_gift']
    else array['paddle_pan', 'paddle_guitar', 'paddle_keyboard', 'paddle_mouse', 'paddle_phone', 'paddle_duck', 'paddle_hammer']
  end;
  c jsonb;
  v_genre text := pingpong__fish_genre(p_x, p_z);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 86: 동시 던지기 직렬화 + 쿨다운 검사
  if pl.fish_cast_at is not null and pl.fish_cast_at > now() - interval '5 seconds' then
    return json_build_object('status', 'too_soon', 'wait', ceil(extract(epoch from pl.fish_cast_at + interval '5 seconds' - now())));
  end if;
  select l.x, l.z into lx, lz from pingpong__fish_land(p_x, p_z, p_aim, p_power) l;
  near := pingpong__fish_near(now(), lx, lz);
  if random() < 0.01 then
    v_kind := 'paddle'; v_grade := 'rare';
    select pid into v_item from unnest(paddles) pid
      where not exists (select 1 from pingpong_inventory v where v.player_id = pl.id and v.item_id = pid) order by random() limit 1;
    if v_item is null then v_dup := true; v_item := paddles[1 + floor(random() * array_length(paddles, 1))::int]; end if;
  else
    odds := case near when 2 then array[25, 55, 20] when 1 then array[45, 43, 12] else array[72, 25, 3] end;
    r := random() * 100;
    if r < odds[1] then
      v_grade := 'common';
      v_kind := case when random() < 0.13 then 'junk' else 'fish' end;
      if v_kind = 'junk' then
        select f.id into v_item from pingpong_fish f
          where f.kind = 'junk' and f.grade = 'common' and (f.cond is null or (f.cond = 'xmas' and v_xmas))
          order by random() limit 1;
      else
        v_item := pingpong__fish_zone_pick(array(
          select f.id from pingpong_fish f
          where f.kind = 'fish' and f.grade = 'common' and (f.cond is null or (f.cond = 'xmas' and v_xmas))
        ), v_genre);
      end if;
    elsif r < odds[1] + odds[2] then
      v_grade := 'rare'; v_kind := 'fish';
      if random() < 0.4 then
        v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.grade = 'rare' and f.cond is not null
          and ((f.cond = 'break' and pingpong__is_break(now())) or (f.cond = 'night' and (h >= 19 or h < 6)) or (f.cond = 'rain' and coalesce(p_rain, false)) or (f.cond = 'xmas' and v_xmas))), v_genre);
      end if;
      if v_item is null then v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.kind = 'fish' and f.grade = 'rare' and f.cond is null), v_genre); end if;
    else
      v_grade := 'legend'; v_kind := 'fish';
      select f.id into v_item from pingpong_fish f
        where f.grade = 'legend' and (f.cond is null or (f.cond = 'xmas' and v_xmas))
        order by random() limit 1;
    end if;
    if v_kind = 'fish' then
      day_n := case when pl.fish_day = today then pl.fish_day_n else 0 end;
      v_nx := case when pl.fish_luck->>'d' = today::text then (pl.fish_luck->>'next')::int end;
      if v_nx is null then
        v_nx := 2 + pingpong__fish_luck_gap();
        update pingpong_players set fish_luck = jsonb_build_object('d', today, 'next', v_nx) where id = pl.id;
      end if;
      dice := pingpong__fish_dice(pl.id, case when day_n < 3 or day_n = v_nx then 0 else 3 end);
      select max(random()) into u from generate_series(1, dice);
      v_s := round(pingpong__fish_cm(u)::numeric, 1);
      v_cm := round(v_s * (select f.base_cm from pingpong_fish f where f.id = v_item) / 50.0, 1);
    end if;
  end if;
  c := jsonb_build_object('id', md5(random()::text || clock_timestamp()::text), 'kind', v_kind, 'item', v_item, 'grade', v_grade,
                          'cm', v_cm, 's', v_s, 'dup', v_dup, 'near', near, 'at', extract(epoch from clock_timestamp()));
  update pingpong_players set fish_cast = c, fish_cast_at = now() where id = pl.id;   -- 86: 던지기 쿨다운 5초
  return json_build_object('status', 'ok', 'cast', c - 'at');
end $$;
revoke all on function public.pingpong_fish_cast(text, float8, float8, float8, float8, boolean) from public;
grant execute on function public.pingpong_fish_cast(text, float8, float8, float8, float8, boolean) to anon, authenticated;

-- ───────── 9. 낚시 잡기 (82 기반, 행 잠금) ─────────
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
      v_bagged := true; v_bagn := v_bagn + 1;
    else
      base := pingpong__fish_qprice(v_item, now(), v_q) / 10;
      used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
      if used + base > 1000 then base := 0; v_capped := true;
        v_inp := pingpong__fish_qprice(v_item, now(), v_q);
        select b.fish_id, b.q, pingpong__fish_qprice(b.fish_id, now(), b.q) as p into v_cheap
          from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0
          order by 3, b.fish_id collate "C", b.q limit 1;
        if found and v_cheap.p < v_inp then
          update pingpong_players set fish_swap = jsonb_build_object('item', v_item, 'q', v_q, 'cast', c->>'id', 'at', extract(epoch from now())) where id = pl.id;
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
  if run >= 10 then ok := ok || 'fish_perf10'::text; end if;
  fresh := pingpong__ach_grant(pl.id, ok);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'caught', true, 'cast', c - 'at', 'q', case when v_kind = 'fish' then v_q end, 'coins', total, 'bonus', least(brk, total), 'bonus_pct', brk_pct,
    'capped', v_capped, 'day_coins', (select case when fish_day = today then fish_day_coins else 0 end from pingpong_players where id = pl.id), 'day_cap', 1000, 'bagged', v_bagged, 'sold', v_sold, 'bag', pingpong__fish_bag_json(pl.id), 'first', v_first, 'rec', v_rec, 'best', greatest(coalesce(dx.best, 0), v_cm), 'big', v_kind = 'fish' and v_s >= 88,
    'pieces', v_pieces, 'swap', v_swap,
    'new', coalesce((select json_agg(json_build_object('id', x.id, 'coins', case x.grade when 1 then 20 when 2 then 50 else 150 end))
                     from pingpong_ach x where x.id = any(fresh)), '[]'::json),
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_finish(text, text, boolean, boolean, int) from public;
grant execute on function public.pingpong_fish_finish(text, text, boolean, boolean, int) to anon, authenticated;


-- ───────── search_path 통일: security definer 함수 중 search_path=public만인 것을 public, extensions로 ─────────
-- 존재하지 않는 함수나 시그니처 오류가 있어도 전체 파일이 실패하지 않게, 함수마다 예외 처리한다.
-- 2026-12-10 수정: 예전 버전이 format %L로 'public, extensions'를 따옴표 문자열로 넣어
-- search_path가 스키마 두 개가 아니라 이름이 literally "public, extensions"인 스키마 하나로 깨졌다
-- (함수 25개 — 상점·랭킹·낚시·고양이·주간 목표 — 가 동작하지 않음, 라이브 수리 SQL 별도 실행됨).
-- 따옴표 없는 목록으로 고치고, 이미 깨진 형태도 함께 찾아서 고친다.
do $$
declare r record;
begin
  for r in
    select n.nspname as schema_name, p.proname,
           pg_get_function_identity_arguments(p.oid) as args
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prosecdef
       and p.proconfig is not null
       and ('search_path=public' = any(p.proconfig)
         or 'search_path="public, extensions"' = any(p.proconfig))
  loop
    begin
      execute format('alter function %I.%I(%s) set search_path to public, extensions',
                     r.schema_name, r.proname, r.args);
    exception when others then
      continue;
    end;
  end loop;
end $$;


-- ───────── 권한 정리 ─────────
-- commute 6개 테이블: RLS는 있으나 명시적 revoke 누락 (방어 깊이)
revoke all on public.pingpong_commute_runs, public.pingpong_commute_save, public.pingpong_commute_top,
  public.pingpong_commute_fame, public.pingpong_commute_moves, public.pingpong_commute_oldcredit
  from anon, authenticated;
-- 내부 트리거 함수 (grant도 revoke도 없던 것)
revoke all on function public.pingpong__count_gacha() from public, anon, authenticated;

-- ───────── 옛 정산 함수 폐쇄 (14/33 + record_rally) — 86번 SQL 말미에 매번 포함 ─────────
-- 13·18·19·24·27을 다시 실행하면 옛 함수가 다시 열리니, 그 뒤에는 반드시 86번을 다시 실행한다.
revoke execute on function public.pingpong_record_match(text, text, boolean, uuid) from anon, authenticated;
revoke execute on function public.pingpong_finish_match(text, text, boolean, uuid, int, int) from anon, authenticated;
revoke execute on function public.pingpong_ach_match(text, text, boolean, jsonb) from anon, authenticated;
revoke execute on function public.pingpong_ach_people(text, text, boolean, uuid, uuid) from anon, authenticated;
revoke execute on function public.pingpong_match_finish(text, uuid, boolean, int, int) from public, anon, authenticated;
revoke execute on function public.pingpong_record_rally(text, int) from public, anon, authenticated;
