-- 준비하시고, 스매시! — 177: 🚗 손님으로 달린 '방금 한 판'을 가입하면 랭킹에 올려 주기 (사용자 확정 12/28, docs/dev/commute/launch.md 2단계)
-- ⚠️ 현행 아님(P-06): pingpong_commute_guest_finish·pingpong_commute_guest_claim → 181번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. 172 뒤에.
--  · 새 표 하나 + 새 함수 셋. 이미 있는 표·함수·코인은 안 건드림. main 화면은 이 함수들을 안 불러서 먼저 실행해도 됨
--  · 버틴 초는 서버가 잰 시간 + 2초까지만 (회원 판과 같은 규칙) · 끝난 지 30분 안 · 계정마다 평생 한 번 (여러 판을 한꺼번에 모아 올리기 막기)
--  · 손님 판에는 누구인지 적지 않음. 안 올린 판은 하루 뒤 지움

create table if not exists public.pingpong_commute_guest_runs (
  id          uuid primary key default gen_random_uuid(),
  course      text not null,
  mode        text not null,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  secs        numeric(6,1),
  claimed_by  uuid references public.pingpong_players(id) on delete cascade
);
create unique index if not exists pingpong_commute_guest_runs_claim on public.pingpong_commute_guest_runs (claimed_by) where claimed_by is not null;
create index if not exists pingpong_commute_guest_runs_at on public.pingpong_commute_guest_runs (started_at);
alter table public.pingpong_commute_guest_runs enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_guest_runs from anon, authenticated;

-- 1. 손님 판 시작 (네온 출근길은 계정에 열려 있어야 해서 뺌)
create or replace function public.pingpong_commute_guest_start(p_course text, p_mode text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare rid uuid;
begin
  if coalesce(p_course, '') not in ('morning', 'evening', 'night') or coalesce(p_mode, '') not in ('normal', 'endless') then
    return json_build_object('status', 'bad');
  end if;
  delete from pingpong_commute_guest_runs where claimed_by is null and started_at < now() - interval '1 day';
  if (select count(*) from pingpong_commute_guest_runs where started_at > now() - interval '1 minute') >= 600 then
    return json_build_object('status', 'busy');   -- 누가 마구 불러 표를 채우는 것 막기
  end if;
  insert into pingpong_commute_guest_runs (course, mode) values (p_course, p_mode) returning id into rid;
  return json_build_object('status', 'ok', 'run', rid);
end $$;
revoke all on function public.pingpong_commute_guest_start(text, text) from public;
grant execute on function public.pingpong_commute_guest_start(text, text) to anon, authenticated;

-- 2. 손님 판 끝: 이때 서버가 초를 정해 둠 (가입하느라 흐른 시간은 안 셈)
create or replace function public.pingpong_commute_guest_finish(p_run uuid, p_secs numeric) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_commute_guest_runs; s numeric;
begin
  select * into r from pingpong_commute_guest_runs where id = p_run and claimed_by is null for update;
  if r.id is null then return json_build_object('status', 'none'); end if;
  if r.finished_at is not null then return json_build_object('status', 'done', 'secs', r.secs); end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  update pingpong_commute_guest_runs set finished_at = now(), secs = s where id = r.id;
  return json_build_object('status', 'ok', 'secs', s);
end $$;
revoke all on function public.pingpong_commute_guest_finish(uuid, numeric) from public;
grant execute on function public.pingpong_commute_guest_finish(uuid, numeric) to anon, authenticated;

-- 3. 방금 로그인·가입한 계정에 올리기: 회원 판 한 줄로 옮겨 적고 원래 정산 함수(pingpong_commute_finish)에 맡김
create or replace function public.pingpong_commute_guest_claim(p_token text, p_run uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_guest_runs;
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform 1 from pingpong_players where id = pl.id for update;   -- 같은 계정이 동시에 두 번 부르는 것 막기
  if exists (select 1 from pingpong_commute_guest_runs where claimed_by = pl.id) then return json_build_object('status', 'used'); end if;
  select * into r from pingpong_commute_guest_runs where id = p_run for update;
  if r.id is null or r.claimed_by is not null or r.finished_at is null or r.finished_at < now() - interval '30 minutes' then
    return json_build_object('status', 'none');
  end if;
  update pingpong_commute_guest_runs set claimed_by = pl.id where id = r.id;
  insert into pingpong_commute_runs (player_id, course, mode, car, started_at)
    values (pl.id, r.course, r.mode, 'roadster', now() - r.secs * interval '1 second') returning id into rid;
  return pingpong_commute_finish(p_token, rid, r.secs, '{}'::jsonb);
end $$;
revoke all on function public.pingpong_commute_guest_claim(text, uuid) from public;
grant execute on function public.pingpong_commute_guest_claim(text, uuid) to anon, authenticated;

select 'ok 177' as done;
