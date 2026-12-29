-- 준비하시고, 스매시! — 51: 🚗 09시까지 출근하세요 → 탁구 코인 (docs/dev/commute.md 6장, 사용자 확정 11/29)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_commute_me → 172번 / pingpong_commute_start → 178번 / pingpong_commute_finish → 180번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 50 다음에 실행 (01·18이 먼저 실행돼 있어야 함).
--
--  · pingpong_commute_start(토큰, 코스, 모드, 차): 판 번호를 줌. 시작 시각은 서버 시계. 끝나지 않은 내 옛 판은 버림(한 번에 한 판만)
--  · pingpong_commute_finish(토큰, 판, 버틴 초): 서버가 정산
--      - 버틴 초는 '시작 후 실제로 흐른 시간 + 2초'까지만 인정 (브라우저 숫자는 안 믿음), 한 판은 한 번만
--      - 2초에 1코인, 60초까지만(무한모드도) = 판당 최대 30 · 기본 로드스터는 +20%(내림, 최대 36)
--      - 하루(한국 날짜) 1000코인까지 · 쉬는 시간·세트·음식·행운 보너스 없음
--  · 판 기록은 표 pingpong_commute_runs에 남김 (2-3 업적·2-4 랭킹에 씀)
--  · 규칙은 src/localServer.js(로컬 가짜 서버)·public/until09/js/smash-link.js(화면 미리 계산)와 같게

create table if not exists public.pingpong_commute_runs (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.pingpong_players(id) on delete cascade,
  course      text not null,              -- morning(출근길) | evening(퇴근길) | night(소풍길)
  mode        text not null,              -- normal | endless
  car         text not null,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  secs        numeric(6,1),               -- 서버가 인정한 버틴 초
  coins       int,
  dropped     boolean not null default false   -- 끝나기 전에 새 판을 시작해서 버린 판
);
create index if not exists pingpong_commute_runs_player on public.pingpong_commute_runs (player_id, started_at desc);
alter table public.pingpong_commute_runs enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀

alter table public.pingpong_players
  add column if not exists cm_day       date,              -- 09시 코인을 받은 한국 날짜
  add column if not exists cm_day_coins int not null default 0;

create or replace function public.pingpong_commute_start(p_token text, p_course text, p_mode text, p_car text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night') or p_mode not in ('normal', 'endless')
     or p_car not in ('roadster', 'suv', 'light', 'drift', 'time') then
    return json_build_object('status', 'bad');
  end if;
  update pingpong_commute_runs set dropped = true where player_id = pl.id and finished_at is null and not dropped;
  insert into pingpong_commute_runs (player_id, course, mode, car) values (pl.id, p_course, p_mode, p_car) returning id into rid;
  -- 오래된 판 기록 정리 (사람마다 최근 300판만)
  delete from pingpong_commute_runs where player_id = pl.id and id in (
    select id from pingpong_commute_runs where player_id = pl.id order by started_at desc offset 300);
  return json_build_object('status', 'ok', 'run', rid);
end $$;
revoke all on function public.pingpong_commute_start(text, text, text, text) from public;
grant execute on function public.pingpong_commute_start(text, text, text, text) to anon, authenticated;

create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  s numeric;
  base int; raw int; give int; used int;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 동시에 여러 번 불러도 상한이 새지 않게
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  if r.finished_at is not null then   -- 이미 정산한 판: 같은 답을 다시
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'player', pingpong__player_json(pl));
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor(least(s, 60) / 2)::int;
  if r.car = 'roadster' then base := floor(base * 1.2)::int; end if;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  raw := base;
  give := least(raw, greatest(1000 - used, 0));
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', 1000, 'capped', give < raw or used + give >= 1000,
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric) to anon, authenticated;

-- 오늘 받은 09시 코인 (로비 알약 '오늘 n / 1000')
create or replace function public.pingpong_commute_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'day_coins', case when pl.cm_day = today then pl.cm_day_coins else 0 end,
    'day_max', 1000, 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_commute_me(text) from public;
grant execute on function public.pingpong_commute_me(text) to anon, authenticated;
