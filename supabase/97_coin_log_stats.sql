-- 준비하시고, 스매시! — 97: 💰 코인 기록 + 📊 하루 통계 (HANDOVER A-04, 사용자 결정 12/12 'B')
-- ⚠️ 현행 아님(P-06): pingpong__cleanup → 174번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 93·94 뒤에.
--
-- 어떻게 (게임 함수는 하나도 안 바꿈):
--  · pingpong_players의 coins·pieces·free_pulls가 바뀔 때마다 트리거가 한 줄씩 남김 (얼마나·누가·어느 함수가)
--    '어느 함수'는 그때 실행 중이던 요청 글에서 pingpong_ 이름을 찾아 적음 (앞의 pingpong_ 뺀 이름, 예: gacha, fish_sell, admin_coins)
--    SQL Editor에서 손으로 바꾼 것은 'sql'
--  · last_seen이 바뀌면(= 로그인한 사람이 게임 함수를 부름) 그날 들어온 사람으로 한 번 셈 (손님은 계정이 없어 안 셈)
--  · 90일 지난 기록은 93 정리 함수(pingpong__cleanup)가 같이 지움 (그 함수를 다시 만듦 → 93을 다시 실행하면 97도 다시)
--  · 기록은 계정을 지워도 남음 (통계가 안 바뀌게, 닉네임 없이 id만)
--  · ⚠️ 기록은 이 SQL을 실행한 때부터 쌓임 (예전 것은 없음)
--
-- 함수 (관리자 토큰, 공통 결과 no_admin):
--  · pingpong_admin_stats(p_token, p_days) → ok(days: [{day, active, new_players, matches, fish, coins_in, coins_out, pulls_used}],
--       sources: [{src, coins_in, coins_out, n}] (기간 합계, 어디서 코인이 생기고 사라졌나), now: {players, coins_sum, free_pulls_sum, pieces_sum})
--       p_days 1~90 (기본 14), 한국 날짜 기준
--  · pingpong_admin_coin_log(p_token, p_player_id, p_limit) → ok(rows: [{at, src, coins, pieces, free_pulls, coins_after}])  한 사람 최근 기록 (기본 50, 최대 200)

create table if not exists public.pingpong_coin_log (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  player_id   uuid not null,                -- 일부러 연결(FK) 안 함: 계정을 지워도 통계는 남게
  src         text not null,                -- 바꾼 함수 이름 (pingpong_ 뒤) 또는 'sql'
  d_coins     int not null default 0,
  d_pieces    int not null default 0,
  d_free      int not null default 0,
  coins_after int not null
);
create index if not exists pingpong_coin_log_at on public.pingpong_coin_log(at);
create index if not exists pingpong_coin_log_player on public.pingpong_coin_log(player_id, at desc);
create table if not exists public.pingpong_seen_days (
  day       date not null,
  player_id uuid not null,
  primary key (day, player_id)
);
alter table public.pingpong_coin_log enable row level security;
alter table public.pingpong_seen_days enable row level security;
revoke all on public.pingpong_coin_log, public.pingpong_seen_days from anon, authenticated;
revoke all on sequence public.pingpong_coin_log_id_seq from anon, authenticated;

-- 트리거: 코인·조각·무료 뽑기가 바뀌면 기록, last_seen이 바뀌면 그날 접속
create or replace function public.pingpong__players_track() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare src text;
begin
  if tg_op = 'INSERT' or new.last_seen is distinct from old.last_seen then
    insert into pingpong_seen_days(day, player_id) values ((coalesce(new.last_seen, now()) at time zone 'Asia/Seoul')::date, new.id)
      on conflict do nothing;
  end if;
  if tg_op = 'UPDATE' and (new.coins is distinct from old.coins or new.pieces is distinct from old.pieces or new.free_pulls is distinct from old.free_pulls) then
    src := coalesce(substring(current_query() from 'pingpong_([a-z0-9][a-z0-9_]*)"?\s*\('), 'sql');
    insert into pingpong_coin_log(player_id, src, d_coins, d_pieces, d_free, coins_after)
      values (new.id, left(src, 40), coalesce(new.coins, 0) - coalesce(old.coins, 0), coalesce(new.pieces, 0) - coalesce(old.pieces, 0),
              coalesce(new.free_pulls, 0) - coalesce(old.free_pulls, 0), coalesce(new.coins, 0));
  end if;
  return null;
exception when others then
  return null;   -- 기록이 실패해도 게임은 그대로 (코인·뽑기가 막히면 안 됨)
end $$;
revoke all on function public.pingpong__players_track() from public, anon, authenticated;

drop trigger if exists pingpong_players_track on public.pingpong_players;
create trigger pingpong_players_track after insert or update of coins, pieces, free_pulls, last_seen on public.pingpong_players
  for each row execute function public.pingpong__players_track();


-- ───────── 관리자: 통계 ─────────
create or replace function public.pingpong_admin_stats(p_token text, p_days int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  a pingpong_admins := pingpong__admin_of(p_token);
  n int := least(greatest(coalesce(p_days, 14), 1), 90);
  today date := (now() at time zone 'Asia/Seoul')::date;
  d0 date := today - (n - 1);
  t0 timestamptz := (d0::timestamp at time zone 'Asia/Seoul');
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'from', d0, 'to', today,
    'days', (select json_agg(json_build_object(
        'day', g.d,
        'active', (select count(*) from pingpong_seen_days s where s.day = g.d),
        'new_players', (select count(*) from pingpong_players p where (p.created_at at time zone 'Asia/Seoul')::date = g.d),
        'matches', (select count(*) from pingpong_matches m where (m.started_at at time zone 'Asia/Seoul')::date = g.d),
        'fish', (select count(*) from pingpong_fish_log f where (f.at at time zone 'Asia/Seoul')::date = g.d),
        'coins_in', coalesce((select sum(c.d_coins) filter (where c.d_coins > 0) from pingpong_coin_log c
                              where c.at >= (g.d::timestamp at time zone 'Asia/Seoul') and c.at < ((g.d + 1)::timestamp at time zone 'Asia/Seoul')), 0),
        'coins_out', coalesce((select -sum(c.d_coins) filter (where c.d_coins < 0) from pingpong_coin_log c
                              where c.at >= (g.d::timestamp at time zone 'Asia/Seoul') and c.at < ((g.d + 1)::timestamp at time zone 'Asia/Seoul')), 0),
        'pulls_used', coalesce((select -sum(c.d_free) filter (where c.d_free < 0) from pingpong_coin_log c
                              where c.at >= (g.d::timestamp at time zone 'Asia/Seoul') and c.at < ((g.d + 1)::timestamp at time zone 'Asia/Seoul')), 0)
      ) order by g.d) from generate_series(d0, today, interval '1 day') as g0(t), lateral (select g0.t::date as d) g),
    'sources', coalesce((select json_agg(json_build_object('src', x.src, 'coins_in', x.ci, 'coins_out', x.co, 'n', x.n) order by x.ci + x.co desc)
        from (select src, coalesce(sum(d_coins) filter (where d_coins > 0), 0) ci, coalesce(-sum(d_coins) filter (where d_coins < 0), 0) co, count(*) n
              from pingpong_coin_log where at >= t0 group by src) x), '[]'::json),
    'now', (select json_build_object('players', count(*), 'coins_sum', coalesce(sum(coins), 0),
        'free_pulls_sum', coalesce(sum(free_pulls), 0), 'pieces_sum', coalesce(sum(pieces), 0)) from pingpong_players));
end $$;

create or replace function public.pingpong_admin_coin_log(p_token text, p_player_id uuid, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'rows', coalesce((select json_agg(json_build_object('at', c.at, 'src', c.src, 'coins', c.d_coins,
      'pieces', c.d_pieces, 'free_pulls', c.d_free, 'coins_after', c.coins_after) order by c.id desc)
    from (select * from pingpong_coin_log where player_id = p_player_id order by id desc
          limit least(greatest(coalesce(p_limit, 50), 1), 200)) c), '[]'::json));
end $$;

revoke all on function public.pingpong_admin_stats(text, int) from public;
grant execute on function public.pingpong_admin_stats(text, int) to anon, authenticated;
revoke all on function public.pingpong_admin_coin_log(text, uuid, int) from public;
grant execute on function public.pingpong_admin_coin_log(text, uuid, int) to anon, authenticated;


-- ───────── 93 정리 함수에 코인·접속 기록도 (90일) ─────────
create or replace function public.pingpong__cleanup(p_days int default 90) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cut timestamptz := now() - make_interval(days => greatest(coalesce(p_days, 90), 30));   -- 30일보다 짧게는 못 함 (실수 막기)
  n_fish int; n_match int; n_bf int; n_sold int; n_sess int; n_coin int; n_seen int;   -- 97: 코인 기록·접속 기록
begin
  with keep as (
    select id from (select id from pingpong_fish_log order by cm desc, at, id limit 100) a
    union
    select id from (select id, row_number() over (partition by player_id order by cm desc, at, id) as k from pingpong_fish_log) b where k <= 10
  )
  delete from pingpong_fish_log l where l.at < cut and not exists (select 1 from keep where keep.id = l.id);
  get diagnostics n_fish = row_count;

  delete from pingpong_matches where started_at < cut;
  get diagnostics n_match = row_count;

  delete from pingpong_bf_voyages v where v.started_at < cut
    and not exists (select 1 from pingpong_bf_catches c where c.voyage_id = v.id and c.home_at is not null);
  get diagnostics n_bf = row_count;

  delete from pingpong_fish_sold where period < pingpong__fish_period(cut);
  get diagnostics n_sold = row_count;

  delete from pingpong_sessions where expires_at < now() or created_at < now() - interval '90 days';
  get diagnostics n_sess = row_count;

  delete from pingpong_coin_log where at < cut;   -- 97
  get diagnostics n_coin = row_count;
  delete from pingpong_seen_days where day < (cut at time zone 'Asia/Seoul')::date;   -- 97
  get diagnostics n_seen = row_count;

  return json_build_object('cut', cut, 'fish_log', n_fish, 'matches', n_match, 'bf_voyages', n_bf, 'fish_sold', n_sold, 'sessions', n_sess,
    'coin_log', n_coin, 'seen_days', n_seen);
end $$;

-- 확인 (실행 뒤 게임을 조금 하고):
-- select at, src, d_coins, d_free, coins_after from public.pingpong_coin_log order by id desc limit 20;
-- select day, count(*) from public.pingpong_seen_days group by day order by day desc;
