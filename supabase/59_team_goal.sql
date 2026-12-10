-- 59: 🤝 다 같이 목표 (주간 협동 이벤트, accounts.md 8-2 — 사용자 확정 12/2)
-- ⚠️ 현행 아님(P-06): pingpong_goal_status·pingpong_goal_claim → 60번 (고칠 땐 그 번호 파일을)
-- 교육생 모두가 한 주 동안 물고기를 N마리 낚고 09시를 M번 달리면, 그 주에 한 번이라도 거든 사람 모두에게
-- 무료 뽑기 + 칭호. 숫자는 서버가 이미 있는 기록 표(pingpong_fish_log · pingpong_commute_runs)를 세서 정한다
-- (브라우저 숫자 안 믿음). 여러 번 실행해도 된다: 1주차 시작 시각은 처음 실행한 때로 고정되고 다시 안 바뀐다.
-- 규칙은 src/teamGoal.js(가짜 서버·화면)와 같게.

-- 주 목록: 새 주는 아래 insert에 한 줄 더 (보통 월 0시 ~ 다음 월 0시, 한국 시간)
create table if not exists public.pingpong_goal_weeks (
  id        text primary key,
  starts_at timestamptz not null,
  ends_at   timestamptz not null,
  fish_goal int not null,
  run_goal  int not null,
  run_secs  numeric(6,1) not null default 10,   -- 이만큼 넘게 버틴 09시 판만 1번 (1~2초짜리 반복 막기)
  pulls     int not null,                       -- 보상: 무료 뽑기 횟수
  title     text not null references public.pingpong_ach(id)
);
-- 보상 받은 사람 (주마다 한 번)
create table if not exists public.pingpong_goal_got (
  week_id   text not null references public.pingpong_goal_weeks(id) on delete cascade,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  at        timestamptz not null default now(),
  primary key (week_id, player_id)
);
alter table public.pingpong_goal_weeks enable row level security;
alter table public.pingpong_goal_got enable row level security;
revoke all on public.pingpong_goal_weeks from anon, authenticated;
revoke all on public.pingpong_goal_got from anon, authenticated;
create index if not exists pingpong_commute_runs_fin on public.pingpong_commute_runs (finished_at);

-- 칭호 [드림팀] (업적 = 칭호 하나. 코인 대신 이 이벤트 보상으로만 받음 — achievements.js 'dreamteam')
insert into public.pingpong_ach(id, grade) values ('dreamteam', 3)
on conflict (id) do update set grade = excluded.grade;

-- 1주차: 올리는 순간부터 ~ 12/6(일) 24시. 물고기 100 · 10초 넘는 주행 200 · 무료 뽑기 30 + [드림팀]
insert into public.pingpong_goal_weeks(id, starts_at, ends_at, fish_goal, run_goal, run_secs, pulls, title)
values ('2026-w1', now(), '2026-12-07 00:00:00+09', 100, 200, 10, 30, 'dreamteam')
on conflict (id) do update set ends_at = excluded.ends_at, fish_goal = excluded.fish_goal, run_goal = excluded.run_goal,
  run_secs = excluded.run_secs, pulls = excluded.pulls, title = excluded.title;   -- starts_at은 처음 그대로

-- 그 주에 센 숫자 (물고기 · 인정 주행 · 거든 사람 수)
create or replace function public.pingpong__goal_counts(w public.pingpong_goal_weeks) returns json
language sql stable security definer set search_path = public as $$
  with f as (select player_id from pingpong_fish_log where at >= w.starts_at and at < w.ends_at),
       r as (select player_id from pingpong_commute_runs
             where finished_at >= w.starts_at and finished_at < w.ends_at and not dropped and secs >= w.run_secs)
  select json_build_object('fish', (select count(*) from f), 'runs', (select count(*) from r),
    'people', (select count(distinct player_id) from (select player_id from f union all select player_id from r) x))
$$;
revoke all on function public.pingpong__goal_counts(public.pingpong_goal_weeks) from public, anon, authenticated;

-- 이 사람이 그 주에 거들었나 (물고기 1마리 또는 인정 주행 1번)
create or replace function public.pingpong__goal_in(w public.pingpong_goal_weeks, p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pingpong_fish_log where player_id = p_id and at >= w.starts_at and at < w.ends_at)
      or exists (select 1 from pingpong_commute_runs where player_id = p_id and finished_at >= w.starts_at
                 and finished_at < w.ends_at and not dropped and secs >= w.run_secs)
$$;
revoke all on function public.pingpong__goal_in(public.pingpong_goal_weeks, uuid) from public, anon, authenticated;

create or replace function public.pingpong__goal_done(w public.pingpong_goal_weeks) returns boolean
language sql stable security definer set search_path = public as $$
  select (c->>'fish')::int >= w.fish_goal and (c->>'runs')::int >= w.run_goal from (select pingpong__goal_counts(w) c) t
$$;
revoke all on function public.pingpong__goal_done(public.pingpong_goal_weeks) from public, anon, authenticated;

-- 전광판·광장: 지금 주(없으면 가장 최근에 끝난 주) + 숫자 + 내 상태 + 아직 안 받은 보상(지난 주 포함)
-- p_token은 null이어도 됨(손님 = 숫자만)
create or replace function public.pingpong_goal_status(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare
  pl pingpong_players := case when p_token is null then null else pingpong__session_player(p_token) end;
  w pingpong_goal_weeks; c json; done boolean; me json := null; todo json := '[]'::json;
begin
  select * into w from pingpong_goal_weeks where starts_at <= now() and ends_at > now() order by starts_at desc limit 1;
  if w.id is null then select * into w from pingpong_goal_weeks where ends_at <= now() order by ends_at desc limit 1; end if;
  if w.id is null then return json_build_object('status', 'ok', 'week', null, 'now', now()); end if;
  c := pingpong__goal_counts(w);
  done := (c->>'fish')::int >= w.fish_goal and (c->>'runs')::int >= w.run_goal;
  if pl.id is not null then
    me := json_build_object('in', pingpong__goal_in(w, pl.id),
      'got', exists (select 1 from pingpong_goal_got g where g.week_id = w.id and g.player_id = pl.id));
    select coalesce(json_agg(json_build_object('week', x.id, 'pulls', x.pulls, 'title', x.title) order by x.starts_at), '[]'::json) into todo
      from pingpong_goal_weeks x
      where x.starts_at <= now()
        and not exists (select 1 from pingpong_goal_got g where g.week_id = x.id and g.player_id = pl.id)
        and pingpong__goal_in(x, pl.id) and pingpong__goal_done(x);
  end if;
  return json_build_object('status', 'ok', 'now', now(),
    'week', json_build_object('id', w.id, 'starts_at', w.starts_at, 'ends_at', w.ends_at, 'fish_goal', w.fish_goal,
      'run_goal', w.run_goal, 'run_secs', w.run_secs, 'pulls', w.pulls, 'title', w.title),
    'fish', (c->>'fish')::int, 'runs', (c->>'runs')::int, 'people', (c->>'people')::int, 'done', done,
    'ended', w.ends_at <= now(), 'me', me, 'todo', todo);
end $$;

-- 보상 받기: 목표를 채운 주 + 그 주에 거든 사람 + 아직 안 받음 → 무료 뽑기 + 칭호 (코인 없음)
create or replace function public.pingpong_goal_claim(p_token text, p_week text) returns json
language plpgsql security definer set search_path = public as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  w pingpong_goal_weeks;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into w from pingpong_goal_weeks where id = p_week;
  if w.id is null or w.starts_at > now() then return json_build_object('status', 'bad'); end if;
  if not pingpong__goal_done(w) then return json_build_object('status', 'not_done'); end if;
  if not pingpong__goal_in(w, pl.id) then return json_build_object('status', 'not_in'); end if;
  insert into pingpong_goal_got(week_id, player_id) values (w.id, pl.id) on conflict do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  update pingpong_players set free_pulls = free_pulls + w.pulls where id = pl.id returning * into pl;
  insert into pingpong_ach_got(player_id, ach_id) values (pl.id, w.title) on conflict do nothing;
  return json_build_object('status', 'ok', 'week', w.id, 'pulls', w.pulls, 'title', w.title, 'new_title', found,
    'free', pl.free_pulls, 'player', pingpong__player_json(pl));
end $$;

revoke all on function public.pingpong_goal_status(text) from public;
revoke all on function public.pingpong_goal_claim(text, text) from public;
grant execute on function public.pingpong_goal_status(text) to anon, authenticated;
grant execute on function public.pingpong_goal_claim(text, text) to anon, authenticated;

-- ───────── 운영자용 (SQL Editor) ─────────
-- 지금 숫자 보기:  select public.pingpong_goal_status(null);
-- 다음 주 추가 예:  insert into public.pingpong_goal_weeks values ('2026-w2', '2026-12-07 00:00+09', '2026-12-14 00:00+09', 150, 300, 10, 10, 'dreamteam');
