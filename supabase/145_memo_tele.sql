-- 📝 빈 문서 속 🎨 텔레스트레이션 — 💰 서버 코인 + 투표 보너스 (docs/dev/tele.md 5장, 사용자 확정 12/19)
-- ⚠️ 현행 아님(P-06): pingpong_tele_tally → 146번 / pingpong__tele_json·pingpong__tele_end → 147번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 됨. 01(계정)·95(정지) 다음 아무 때나.
--  ① 코인: n = 그 판 참가 인원(3명 이상) · 모두 30 + 5n
--     · 투표 보너스: 🎨 최고의 그림 +15 / 😂 최고의 오답 +15 (동점 공동 수상, 본인 투표 불가)
--     · 한 사람 하루(한국 날짜) 30판까지 코인(31판째부터 완주·보너스 모두 0) · 손님은 참가 못 함(로그인만)
--  ② 너무 빠른 판 막기: 투표 열기 = 나눠 주고 n × 4초 뒤부터 · 집계 = 모두 투표했거나 투표 연 뒤 18초
--  ③ 그림·제시어·채팅 글은 서버에 저장 안 함(Realtime으로만). 서버는 판 참가자·투표·코인 지급만 관리
--  흐름: start(방장 자동 참가) → join(로그인 참가자 각자) → deal(2초 뒤, 3명 이상) → vote_open → vote → tally → end(코인 지급)
--  상태 json 공통: { status:'ok', game, phase, n, players:[닉네임], voted_draw, voted_guess, (끝나면) why, best_draw:[닉], best_guess:[닉], draw_votes:[{nick,n}], guess_votes:[{nick,n}], me:{coins, bonus, day_games, day_cap}, coins }

create table if not exists public.pingpong_tele_games (
  id         uuid primary key default gen_random_uuid(),
  phase      text not null default 'join' check (phase in ('join', 'play', 'vote', 'end')),
  n          int not null default 0,
  why        text,
  best_draw  text[],
  best_guess text[],
  created_at timestamptz not null default now(),
  dealt_at   timestamptz,
  vote_at    timestamptz,
  ended_at   timestamptz
);
create index if not exists pingpong_tele_games_at on public.pingpong_tele_games(created_at);
alter table public.pingpong_tele_games enable row level security;
revoke all on public.pingpong_tele_games from anon, authenticated;

create table if not exists public.pingpong_tele_players (
  game_id    uuid not null references public.pingpong_tele_games(id) on delete cascade,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  vote_draw  uuid,
  vote_guess uuid,
  coins      int,               -- 받은 총 코인(끝난 뒤, 하루 30판 초과 시 0)
  bonus      int,               -- 투표 보너스 코인(0 / 15 / 30)
  paid_day   date,              -- 코인 계산한 날(한국) — 하루 30판 세기
  primary key (game_id, player_id)
);
create index if not exists pingpong_tele_players_day on public.pingpong_tele_players(player_id, paid_day);
alter table public.pingpong_tele_players enable row level security;
revoke all on public.pingpong_tele_players from anon, authenticated;

-- 상태 json (p_me = 묻는 사람, 참가자면 me 칸)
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
        'day_cap', 30
      ),
      'coins', (select coins from pingpong_players where id = p_me)
    );
  end if;
  return r::json;
end $$;
revoke all on function public.pingpong__tele_json(uuid, uuid) from public, anon, authenticated;

-- 판 끝내기 + 완주 코인(20 + 3n) + 투표 보너스(최고의 그림 +15 / 최고의 오답 +15, 동점 공동 수상)
create or replace function public.pingpong__tele_end(p_game uuid, p_why text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_tele_games;
  tp pingpong_tele_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
  mx_d int; mx_g int;
  win_d uuid[]; win_g uuid[];
  nick_d text[]; nick_g text[];
  used int; b int; pay int;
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
    select count(*) into used from pingpong_tele_players where player_id = tp.player_id and paid_day = today;
    if used >= 30 then
      b := 0; pay := 0;
    else
      b := (case when win_d is not null and tp.player_id = any(win_d) then 15 else 0 end)
         + (case when win_g is not null and tp.player_id = any(win_g) then 15 else 0 end);
      pay := 30 + 5 * g.n + b;
    end if;
    update pingpong_tele_players set coins = pay, bonus = b, paid_day = today where game_id = g.id and player_id = tp.player_id;
    if pay > 0 then update pingpong_players set coins = coins + pay where id = tp.player_id; end if;
  end loop;
end $$;
revoke all on function public.pingpong__tele_end(uuid, text) from public, anon, authenticated;

-- 새 판 (만든 사람 자동 참가). status: ok | no_session
create or replace function public.pingpong_tele_start(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); gid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  insert into pingpong_tele_games default values returning id into gid;
  insert into pingpong_tele_players(game_id, player_id) values (gid, pl.id);
  return pingpong__tele_json(gid, pl.id);
end $$;

-- 참가 (나눠 주기 전만). status: ok | no_session | no_game | late
create or replace function public.pingpong_tele_join(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_tele_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return pingpong__tele_json(g.id, pl.id); end if;
  if g.phase <> 'join' or now() > g.created_at + interval '60 seconds' then return json_build_object('status', 'late'); end if;
  insert into pingpong_tele_players(game_id, player_id) values (g.id, pl.id);
  return pingpong__tele_json(g.id, pl.id);
end $$;

-- 판 확정 (참가자 누구나, 만들고 2초 뒤): 3명 이상이면 play, 미만이면 끝(코인 없음 why 'few')
create or replace function public.pingpong_tele_deal(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_tele_games; cnt int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'join' then
    if now() < g.created_at + interval '2 seconds' then return json_build_object('status', 'wait'); end if;
    select count(*) into cnt from pingpong_tele_players where game_id = g.id;
    if cnt < 3 then
      perform pingpong__tele_end(g.id, 'few');
    else
      update pingpong_tele_games set phase = 'play', n = cnt, dealt_at = now() where id = g.id;
    end if;
  end if;
  return pingpong__tele_json(g.id, pl.id);
end $$;

-- 투표 열기 (참가자 누구나, 나눠 주고 n × 4초 뒤). status: ok | no_session | no_game | not_player | too_fast
create or replace function public.pingpong_tele_vote_open(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_tele_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'play' then
    if now() < g.dealt_at + (g.n * 4) * interval '1 second' then return json_build_object('status', 'too_fast'); end if;
    update pingpong_tele_games set phase = 'vote', vote_at = now() where id = g.id;
  end if;
  return pingpong__tele_json(g.id, pl.id);
end $$;

-- 투표 (최고의 그림 / 최고의 오답, 본인 제외). 빈 값이면 해당 항목만 유지
create or replace function public.pingpong_tele_vote(p_token text, p_game uuid, p_best_draw text, p_best_guess text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  g pingpong_tele_games;
  td pingpong_players;
  tg pingpong_players;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase <> 'vote' then return json_build_object('status', 'phase'); end if;

  if nullif(trim(coalesce(p_best_draw, '')), '') is not null then
    select * into td from pingpong_players where lower(nick) = lower(trim(p_best_draw)) limit 1;
    if td.id is null or td.id = pl.id or not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = td.id) then
      return json_build_object('status', 'bad');
    end if;
    update pingpong_tele_players set vote_draw = td.id where game_id = g.id and player_id = pl.id;
  end if;

  if nullif(trim(coalesce(p_best_guess, '')), '') is not null then
    select * into tg from pingpong_players where lower(nick) = lower(trim(p_best_guess)) limit 1;
    if tg.id is null or tg.id = pl.id or not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = tg.id) then
      return json_build_object('status', 'bad');
    end if;
    update pingpong_tele_players set vote_guess = tg.id where game_id = g.id and player_id = pl.id;
  end if;

  return pingpong__tele_json(g.id, pl.id);
end $$;

-- 집계 + 코인 지급 (모두 투표 완료 또는 투표 열고 18초 경과)
create or replace function public.pingpong_tele_tally(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_tele_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'vote' then
    if now() < g.vote_at + interval '18 seconds'
       and exists (select 1 from pingpong_tele_players where game_id = g.id and (vote_draw is null or vote_guess is null)) then
      return json_build_object('status', 'wait');
    end if;
    perform pingpong__tele_end(g.id, 'ok');
  elsif g.phase <> 'end' then
    return json_build_object('status', 'wait');
  end if;
  return pingpong__tele_json(g.id, pl.id);
end $$;

-- 판 취소 (코인 없음, join·play 중에만)
create or replace function public.pingpong_tele_abort(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_tele_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase in ('join', 'play') then perform pingpong__tele_end(g.id, 'left'); end if;
  return pingpong__tele_json(g.id, pl.id);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'pingpong_tele_start(text)',
    'pingpong_tele_join(text, uuid)',
    'pingpong_tele_deal(text, uuid)',
    'pingpong_tele_vote_open(text, uuid)',
    'pingpong_tele_vote(text, uuid, text, text)',
    'pingpong_tele_tally(text, uuid)',
    'pingpong_tele_abort(text, uuid)'
  ] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end $$;

-- 점검 (빈 토큰 → no_session)
select public.pingpong_tele_start(null);
