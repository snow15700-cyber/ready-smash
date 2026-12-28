-- 📖 176 독서실 같이 앉기 (docs/dev/study.md 3단계) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 175 뒤에.
--
-- 무엇:
--  · pingpong_study_now에 자리 번호 칸 seat(0~71 = 한 층 24자리 × 3층, 한 자리에 한 사람)
--  · 새 표 pingpong_study_gifts(책상에 놓인 커피·쪽지) — RLS 잠금, 함수로만
--  · 게임: pingpong_study_sit(회원, 자리를 정해 앉기) · pingpong_study_room(누구나, 지금 앉은 사람·이번 주 1~3등·내 등수) · pingpong_study_gift(회원, 커피·쪽지 놓기)
--  · 안쪽 함수 pingpong__study_json을 다시 만듦(지금 자리에 seat 한 칸만 늘어남)
-- 남에게 보이는 것: 닉네임·꾸미기·자리·할 일 종류(과제 등)·오늘 공부한 시간. 자세히 적은 글은 본인만.
-- 시간은 서버 시계로만 셈. 4등부터는 내 등수를 나만. 코인은 안 줌. 기존 표·코인은 안 건드림.

alter table public.pingpong_study_now add column if not exists seat smallint check (seat between 0 and 71);
create unique index if not exists pingpong_study_now_seat on public.pingpong_study_now(seat) where seat is not null;

create table if not exists public.pingpong_study_gifts (
  to_id    uuid not null references public.pingpong_players(id) on delete cascade,
  from_id  uuid not null references public.pingpong_players(id) on delete cascade,
  kind     text not null check (kind in ('coffee', 'note')),
  stamp    smallint not null default 0 check (stamp between 0 and 3),
  at       timestamptz not null default now(),
  primary key (to_id, from_id, kind)
);
create index if not exists pingpong_study_gifts_from on public.pingpong_study_gifts(from_id);
alter table public.pingpong_study_gifts enable row level security;
revoke all on public.pingpong_study_gifts from anon, authenticated;

-- ───────── 안쪽 함수 (브라우저가 못 부름) ─────────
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
    'run', case when r.player_id is null then null else jsonb_build_object('kind', r.kind, 'label', r.label, 'secs', r.secs, 'seat', r.seat,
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

-- 지금 방의 모습. 확인을 놓친 자리(90분)·정지된 사람은 빼고, 재는 중인 시간까지 더해서 보여 줌
create or replace function public.pingpong__study_room(p_me uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  with t as (
    select (now() at time zone 'Asia/Seoul')::date as today,
      ((now() at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul' as day0,
      date_trunc('week', now() at time zone 'Asia/Seoul')::date as mon,
      date_trunc('week', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' as mon0
  ), live as (
    select n.*, p.nick, p.equip from pingpong_study_now n join pingpong_players p on p.id = n.player_id
     where now() <= n.ok_at + interval '90 minutes' and coalesce(p.banned_until, '-infinity') <= now()
  ), logs as (
    select l.player_id, sum(l.secs) as week, coalesce(sum(l.secs) filter (where l.day_kst = t.today), 0) as day
      from pingpong_study_log l, t where l.day_kst >= t.mon group by l.player_id
  ), sums as (
    select p.id, p.nick, coalesce(g.day, 0) + coalesce(floor(extract(epoch from now() - greatest(v.ok_at, t.day0))), 0)::bigint as day,
      coalesce(g.week, 0) + coalesce(floor(extract(epoch from now() - greatest(v.ok_at, t.mon0))), 0)::bigint as week
      from (select player_id from logs union select player_id from live) i
      join pingpong_players p on p.id = i.player_id and coalesce(p.banned_until, '-infinity') <= now()
      left join logs g on g.player_id = i.player_id left join live v on v.player_id = i.player_id cross join t
  ), ranked as (select s.*, rank() over (order by week desc) as r from sums s where week >= 60)
  select json_build_object('status', 'ok', 'now', floor(extract(epoch from now()) * 1000)::bigint,
    'seats', (select coalesce(json_agg(json_build_object('nick', v.nick, 'seat', v.seat, 'kind', v.kind, 'today', s.day, 'look', coalesce(v.equip, '{}'::jsonb),
        'gifts', (select coalesce(json_agg(json_build_object('kind', g.kind, 'stamp', g.stamp, 'from', f.nick) order by g.at), '[]'::json)
          from pingpong_study_gifts g join pingpong_players f on f.id = g.from_id where g.to_id = v.player_id and g.at >= v.start_at)) order by v.seat), '[]'::json)
      from live v join sums s on s.id = v.player_id where v.seat is not null),
    'top', (select coalesce(json_agg(json_build_object('nick', q.nick, 'secs', q.week, 'r', q.r) order by q.r, q.nick), '[]'::json) from (select * from ranked order by r, nick limit 3) q),
    'mine', (select json_build_object('r', r, 'secs', week) from ranked where id = p_me));
$$;

-- ───────── 게임이 부르는 함수 ─────────
create or replace function public.pingpong_study_room(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players;
begin
  if coalesce(p_token, '') <> '' then pl := pingpong__session_player(p_token); end if;   -- 손님도 볼 수 있음(내 등수만 없음)
  return pingpong__study_room(pl.id);
end $$;

-- 자리를 정해 앉기. 이미 다른 사람이 앉은 자리면 taken
create or replace function public.pingpong_study_sit(p_token text, p_kind text, p_label text, p_seat int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); res json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_seat is null or p_seat not between 0 and 71 then return json_build_object('status', 'bad'); end if;
  update pingpong_study_now set seat = null where seat = p_seat and player_id <> pl.id and now() > ok_at + interval '90 minutes';  -- 확인을 놓친 사람 자리는 비움(그 사람 시간 정리는 175 그대로)
  if exists (select 1 from pingpong_study_now where seat = p_seat and player_id <> pl.id) then return json_build_object('status', 'taken'); end if;
  begin
    res := pingpong_study_start(p_token, p_kind, p_label);
    if res->>'status' <> 'ok' then return res; end if;
    update pingpong_study_now set seat = p_seat where player_id = pl.id;
  exception when unique_violation then return json_build_object('status', 'taken');   -- 같은 순간에 둘이 눌렀을 때 (앉기도 되돌아감)
  end;
  return pingpong__study_json(pl.id, null);
end $$;

-- 앉아 있는 사람 책상에 놓기: 한 사람에게 커피 한 잔(그 사람이 앉아 있는 동안) · 쪽지 한 장(다시 놓으면 바뀜). 받은 사람에게 알리지 않음
create or replace function public.pingpong_study_gift(p_token text, p_nick text, p_kind text, p_stamp int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); r pingpong_study_now;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if coalesce(p_kind, '') not in ('coffee', 'note') or coalesce(p_stamp, -1) not between 0 and 3 then return json_build_object('status', 'bad'); end if;
  select n.* into r from pingpong_study_now n join pingpong_players p on p.id = n.player_id where p.nick = p_nick and n.seat is not null and now() <= n.ok_at + interval '90 minutes';
  if r.player_id is null then return json_build_object('status', 'gone'); end if;
  if r.player_id = pl.id then return json_build_object('status', 'own'); end if;
  if p_kind = 'coffee' and exists (select 1 from pingpong_study_gifts where to_id = r.player_id and from_id = pl.id and kind = 'coffee' and at >= r.start_at) then return json_build_object('status', 'already'); end if;
  insert into pingpong_study_gifts(to_id, from_id, kind, stamp) values (r.player_id, pl.id, p_kind, case when p_kind = 'note' then p_stamp else 0 end)
    on conflict (to_id, from_id, kind) do update set stamp = excluded.stamp, at = now();
  return pingpong__study_room(pl.id);
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong__study_json(uuid, jsonb)', 'pingpong__study_room(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['pingpong_study_room(text)', 'pingpong_study_sit(text, text, text, int)', 'pingpong_study_gift(text, text, text, int)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 176' as done;
