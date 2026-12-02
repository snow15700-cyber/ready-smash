-- 60: 🤝 다 같이 목표 보상은 운영자가 허락한 뒤에 (accounts.md 8-2 — 사용자 확정 12/2, 1주차만)
-- 주 목록에 '허락함(approved)' 칸을 더한다. 허락 전에는 달성해도 '🎁 보상 받기' 창이 안 뜨고 받기 함수도 'wait'로 거절.
-- 2주차부터는 기본값 = 허락함(지금처럼 달성하면 바로). 1주차만 처음 실행할 때 '아직'으로.
-- 여러 번 실행해도 된다: 칸이 이미 있으면 허락 상태는 건드리지 않는다. 59 다음에.

do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'pingpong_goal_weeks' and column_name = 'approved') then
    alter table public.pingpong_goal_weeks add column approved boolean not null default true;
    update public.pingpong_goal_weeks set approved = false where id = '2026-w1';
  end if;
end $$;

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
        and x.approved and pingpong__goal_in(x, pl.id) and pingpong__goal_done(x);
  end if;
  return json_build_object('status', 'ok', 'now', now(),
    'week', json_build_object('id', w.id, 'starts_at', w.starts_at, 'ends_at', w.ends_at, 'fish_goal', w.fish_goal,
      'run_goal', w.run_goal, 'run_secs', w.run_secs, 'pulls', w.pulls, 'title', w.title, 'approved', w.approved),
    'fish', (c->>'fish')::int, 'runs', (c->>'runs')::int, 'people', (c->>'people')::int, 'done', done,
    'ended', w.ends_at <= now(), 'me', me, 'todo', todo);
end $$;

-- 보상 받기: 목표를 채운 주 + 그 주에 거든 사람 + 운영자가 허락함(60) + 아직 안 받음 → 무료 뽑기 + 칭호 (코인 없음)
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
  if not w.approved then return json_build_object('status', 'wait'); end if;   -- 60: 운영자가 허락하기 전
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
-- 보상 허락하기(1분 안에 광장에 받기 창이 뜸):  update public.pingpong_goal_weeks set approved = true where id = '2026-w1';
-- 허락 상태 보기:  select id, approved from public.pingpong_goal_weeks;
-- 다음 주를 '허락 뒤에 주기'로 만들려면 insert 뒤에:  update public.pingpong_goal_weeks set approved = false where id = '2026-w2';
