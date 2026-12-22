-- 152 ❄️ 09시 5번째 코스 '마지막 퇴근길' — 엔딩 기록·코인·업적 (docs/dev/commute/lastride.md 11장 · 12/22 사용자 확정)
--  · 누구나 바로(열리는 조건 없음). 엔딩 4개마다 '처음 본 한 번만' 200코인 (하루 4000 한도와 따로, 모두 합쳐 800)
--  · 업적 7개: 엔딩 ①~④ 각 ★ · 첫 엔딩 ★ · 엔딩 4개 모두 ★★★ · 무사고 도착 ★★★
--  · 서버가 확인하는 것: 로그인 · 시작한 판 한 번에 하나 · 시작하고 4분은 지나야 엔딩 인정(가장 빠른 길이 6분 남짓) · 엔딩 번호 1~4 · 한 판 한 번
--    (어느 엔딩인지·부딪힌 횟수는 이야기라 브라우저가 알려 줌 → 그래서 평생 한 번씩만 줌)
--  · 랭킹·미션·'다 같이 목표'에 쓰는 pingpong_commute_runs와는 섞지 않음(표 따로)
--  · 규칙은 src/games/commute/rules.js(CM_STORY_*) · src/localServer.js와 같게. 53 다음이면 되고, 여러 번 실행해도 됨. 옛 화면(main)은 안 부름.

create table if not exists public.pingpong_story_runs (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.pingpong_players(id) on delete cascade,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  ending      int,
  hits        int,
  coins       int not null default 0
);
create index if not exists pingpong_story_runs_player on public.pingpong_story_runs(player_id, started_at desc);
create table if not exists public.pingpong_story_ends (
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  ending    int not null check (ending between 1 and 4),
  first_at  timestamptz not null default now(),
  primary key (player_id, ending)
);
alter table public.pingpong_story_runs enable row level security;
alter table public.pingpong_story_ends enable row level security;
revoke all on public.pingpong_story_runs, public.pingpong_story_ends from anon, authenticated;

insert into public.pingpong_ach(id, grade) values
  ('cm_last_1', 1), ('cm_last_2', 1), ('cm_last_3', 1), ('cm_last_4', 1),
  ('cm_last_first', 1), ('cm_last_all', 3), ('cm_last_clean', 3)
on conflict (id) do update set grade = excluded.grade;

-- 본 엔딩 번호들
create or replace function public.pingpong__story_ends(p_player uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select json_agg(e.ending order by e.ending) from pingpong_story_ends e where e.player_id = p_player), '[]'::json)
$$;
revoke all on function public.pingpong__story_ends(uuid) from public, anon, authenticated;

create or replace function public.pingpong_commute_story_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'ends', pingpong__story_ends(pl.id));
end $$;
revoke all on function public.pingpong_commute_story_me(text) from public;
grant execute on function public.pingpong_commute_story_me(text) to anon, authenticated;

create or replace function public.pingpong_commute_story_start(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform 1 from pingpong_players where id = pl.id for update;                              -- 두 번 눌러도 한 판만
  delete from pingpong_story_runs where player_id = pl.id and finished_at is null;           -- 하다 만 판은 버림
  insert into pingpong_story_runs(player_id) values (pl.id) returning id into rid;
  delete from pingpong_story_runs where id in (
    select id from pingpong_story_runs where player_id = pl.id order by started_at desc offset 50);
  return json_build_object('status', 'ok', 'run', rid);
end $$;
revoke all on function public.pingpong_commute_story_start(text) from public;
grant execute on function public.pingpong_commute_story_start(text) to anon, authenticated;

create or replace function public.pingpong_commute_story_finish(p_token text, p_run uuid, p_ending int, p_hits int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_story_runs;
  got int; give int := 0;
  ok text[]; fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_ending is null or p_ending not between 1 and 4 or p_hits is null or p_hits < 0 then return json_build_object('status', 'bad'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_story_runs where id = p_run and player_id = pl.id for update;
  if r.id is null then return json_build_object('status', 'none'); end if;
  if r.finished_at is not null then                                                          -- 연결이 끊겨 다시 보낸 것
    return json_build_object('status', 'done', 'ending', r.ending, 'coins', r.coins, 'ends', pingpong__story_ends(pl.id),
      'new', '[]'::json, 'player', pingpong__player_json(pl));
  end if;
  if now() - r.started_at < interval '240 seconds' then return json_build_object('status', 'short'); end if;
  insert into pingpong_story_ends(player_id, ending) values (pl.id, p_ending) on conflict do nothing;
  get diagnostics got = row_count;
  if got > 0 then
    give := 200;
    update pingpong_players set coins = coins + give where id = pl.id;
  end if;
  update pingpong_story_runs set finished_at = now(), ending = p_ending, hits = least(p_hits, 999), coins = give where id = r.id;
  ok := array['cm_last_first', 'cm_last_' || p_ending];
  if (select count(*) from pingpong_story_ends where player_id = pl.id) >= 4 then ok := ok || 'cm_last_all'::text; end if;
  if p_hits = 0 then ok := ok || 'cm_last_clean'::text; end if;
  fresh := pingpong__ach_grant(pl.id, ok);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'ending', p_ending, 'first', got > 0, 'coins', give, 'ends', pingpong__story_ends(pl.id),
    'new', pingpong__cm_new(fresh), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_commute_story_finish(text, uuid, int, int) from public;
grant execute on function public.pingpong_commute_story_finish(text, uuid, int, int) to anon, authenticated;
