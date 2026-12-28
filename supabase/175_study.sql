-- 📖 175 집중하시고, 스터디! 공부 시간 재기 (docs/dev/study.md) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 95(정지·세션) 뒤에.
-- ⚠️ 현행 아님(P-06): pingpong__study_json → 176번 (고칠 땐 그 번호 파일을)
--
-- 무엇:
--  · 새 표 pingpong_study_now(지금 앉아 있는 사람, 한 사람 한 줄) · pingpong_study_log(인정된 공부 구간) — 둘 다 RLS 잠금, 함수로만
--  · 게임(회원 토큰): pingpong_study_me · pingpong_study_start(p_kind, p_label) · pingpong_study_check · pingpong_study_stop
-- 시간은 모두 서버 시계로만 셈(브라우저가 보낸 시간은 받지 않음):
--  · 앉으면 시작 · 마지막 확인(앉은 때도 확인으로 침)에서 60분이 되면 '계속하고 있어요'를 물음(55분부터 받음)
--  · 마지막 확인에서 90분이 지나도록 확인이 없으면 그 구간(마지막 확인 뒤)은 버리고 일어난 것으로 함
--  · 확인하거나 일어나면 그때까지가 한 구간으로 쌓임 (한국 시각 자정에 걸치면 둘로 나눔 · 1분이 안 되는 자투리만 있으면 안 쌓음)
-- 코인은 안 줌. 기존 표·함수·코인은 안 건드림. 계정을 지우면 기록도 같이 지워짐.

create table if not exists public.pingpong_study_now (
  player_id  uuid primary key references public.pingpong_players(id) on delete cascade,
  kind       text not null check (kind in ('task', 'cert', 'review', 'etc')),
  label      text not null default '',
  start_at   timestamptz not null default now(),
  ok_at      timestamptz not null default now(),
  secs       int not null default 0
);
create table if not exists public.pingpong_study_log (
  id         bigserial primary key,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  day_kst    date not null,
  kind       text not null,
  label      text not null default '',
  from_at    timestamptz not null,
  to_at      timestamptz not null,
  secs       int not null check (secs >= 0 and secs <= 5400)
);
create index if not exists pingpong_study_log_player on public.pingpong_study_log(player_id, day_kst);
create index if not exists pingpong_study_log_day on public.pingpong_study_log(day_kst);
alter table public.pingpong_study_now enable row level security;
alter table public.pingpong_study_log enable row level security;
revoke all on public.pingpong_study_now, public.pingpong_study_log from anon, authenticated;
revoke all on sequence public.pingpong_study_log_id_seq from anon, authenticated;

-- ───────── 안쪽 함수 (브라우저가 못 부름) ─────────
-- 구간 하나를 쌓음 → 쌓은 초
create or replace function public.pingpong__study_add(p_pid uuid, p_kind text, p_label text, p_from timestamptz, p_to timestamptz) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  mid timestamptz := ((p_to at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul';  -- 끝난 날의 0시
  a int := 0; b int;
begin
  if p_to - p_from < interval '60 seconds' then return 0; end if;
  if p_from < mid then
    a := floor(extract(epoch from mid - p_from));
    if a > 0 then
      insert into pingpong_study_log(player_id, day_kst, kind, label, from_at, to_at, secs)
      values (p_pid, (p_from at time zone 'Asia/Seoul')::date, p_kind, p_label, p_from, mid, a);
    end if;
    p_from := mid;
  end if;
  b := floor(extract(epoch from p_to - p_from));
  if b > 0 then
    insert into pingpong_study_log(player_id, day_kst, kind, label, from_at, to_at, secs)
    values (p_pid, (p_to at time zone 'Asia/Seoul')::date, p_kind, p_label, p_from, p_to, b);
  end if;
  return a + b;
end $$;

-- 확인을 놓쳐 끝난 자리를 치움 → 버린 초 (없으면 0)
create or replace function public.pingpong__study_settle(p_pid uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_study_now;
begin
  select * into r from pingpong_study_now where player_id = p_pid for update;
  if r.player_id is null or now() <= r.ok_at + interval '90 minutes' then return 0; end if;
  delete from pingpong_study_now where player_id = p_pid;
  return 5400;
end $$;

-- 화면에 보여 줄 것: 지금 자리 · 오늘/이번 주(월~일)/전체 · 하고 있는 일별 · 이어서 공부한 날 (시각은 1970년부터의 밀리초)
create or replace function public.pingpong__study_json(p_pid uuid, p_extra jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  r pingpong_study_now;
  today date := (now() at time zone 'Asia/Seoul')::date;
  mon date := date_trunc('week', now() at time zone 'Asia/Seoul')::date;
  d date; n int := 0;
begin
  select * into r from pingpong_study_now where player_id = p_pid;
  d := today;
  if not exists (select 1 from pingpong_study_log where player_id = p_pid and day_kst = d) then d := d - 1; end if;  -- 오늘 아직이면 어제부터 셈
  while exists (select 1 from pingpong_study_log where player_id = p_pid and day_kst = d) loop n := n + 1; d := d - 1; end loop;
  return (jsonb_build_object('status', 'ok',
    'now', floor(extract(epoch from now()) * 1000)::bigint,
    'run', case when r.player_id is null then null else jsonb_build_object('kind', r.kind, 'label', r.label, 'secs', r.secs,
      'start', floor(extract(epoch from r.start_at) * 1000)::bigint, 'ok', floor(extract(epoch from r.ok_at) * 1000)::bigint) end,
    'today', (select coalesce(sum(secs), 0) from pingpong_study_log where player_id = p_pid and day_kst = today),
    'week', (select jsonb_agg(coalesce(s, 0) order by i) from generate_series(0, 6) i
      left join (select day_kst, sum(secs) s from pingpong_study_log where player_id = p_pid and day_kst >= mon group by 1) q on q.day_kst = mon + i),
    'kinds', (select coalesce(jsonb_object_agg(kind, s), '{}'::jsonb) from (select kind, sum(secs) s from pingpong_study_log where player_id = p_pid and day_kst >= mon group by 1) q),
    'total', (select coalesce(sum(secs), 0) from pingpong_study_log where player_id = p_pid),
    'days', n,
    'last', (select jsonb_build_object('kind', kind, 'label', label) from pingpong_study_log where player_id = p_pid order by id desc limit 1)
  ) || coalesce(p_extra, '{}'::jsonb))::json;
end $$;

-- ───────── 게임이 부르는 함수 ─────────
create or replace function public.pingpong_study_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); lost int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  lost := pingpong__study_settle(pl.id);
  return pingpong__study_json(pl.id, case when lost > 0 then jsonb_build_object('lost', true) end);
end $$;

-- 앉기: 이미 재고 있으면 그대로 이어감(PC ↔ 휴대폰). 다른 일을 골랐으면 그때까지를 쌓고 새 일로
create or replace function public.pingpong_study_start(p_token text, p_kind text, p_label text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_study_now; got int;
  t text := btrim(regexp_replace(coalesce(p_label, ''), '[[:cntrl:]]', ' ', 'g'));
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if coalesce(p_kind, '') not in ('task', 'cert', 'review', 'etc') or char_length(t) > 30 then return json_build_object('status', 'bad'); end if;
  perform 1 from pingpong_players where id = pl.id for update;   -- 두 화면이 한꺼번에 눌러도 하나씩
  perform pingpong__study_settle(pl.id);
  select * into r from pingpong_study_now where player_id = pl.id for update;
  if r.player_id is null then
    insert into pingpong_study_now(player_id, kind, label) values (pl.id, p_kind, t);
  elsif r.kind <> p_kind or r.label <> t then
    got := pingpong__study_add(pl.id, r.kind, r.label, r.ok_at, now());
    update pingpong_study_now set kind = p_kind, label = t, secs = secs + got, ok_at = now() where player_id = pl.id;
  end if;
  return pingpong__study_json(pl.id, null);
end $$;

-- '계속하고 있어요'
create or replace function public.pingpong_study_check(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); r pingpong_study_now; got int; lost int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  lost := pingpong__study_settle(pl.id);
  select * into r from pingpong_study_now where player_id = pl.id for update;
  if r.player_id is not null and now() >= r.ok_at + interval '55 minutes' then
    got := pingpong__study_add(pl.id, r.kind, r.label, r.ok_at, now());
    update pingpong_study_now set secs = secs + got, ok_at = now() where player_id = pl.id;
  end if;
  return pingpong__study_json(pl.id, case when lost > 0 then jsonb_build_object('lost', true) end);
end $$;

-- 일어나기: got = 이번에 앉아서 쌓은 초
create or replace function public.pingpong_study_stop(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); r pingpong_study_now; lost int; got int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  lost := pingpong__study_settle(pl.id);
  delete from pingpong_study_now where player_id = pl.id returning * into r;
  if r.player_id is not null then got := r.secs + pingpong__study_add(pl.id, r.kind, r.label, r.ok_at, now()); end if;
  return pingpong__study_json(pl.id, jsonb_build_object('got', got) || case when lost > 0 then jsonb_build_object('lost', true) else '{}'::jsonb end);
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong__study_add(uuid, text, text, timestamptz, timestamptz)', 'pingpong__study_settle(uuid)', 'pingpong__study_json(uuid, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['pingpong_study_me(text)', 'pingpong_study_start(text, text, text)', 'pingpong_study_check(text)', 'pingpong_study_stop(text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 175' as done;
