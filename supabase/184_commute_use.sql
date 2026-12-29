-- 184 🚗 09시 이용 기록 + 오류 모으기 (docs/dev/commute/endless.md 3-11)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 앞 번호와 겹치는 함수 없음 (177~182 없이도 됨).
--  · 새 표 하나 + 새 함수 둘. 이미 있는 표·함수·코인·순위는 안 건드림
--  · 누구인지 안 적음: 계정 번호·닉네임·접속 주소 없음. 브라우저가 만든 무작위 번호(vid)로 '같은 기기가 또 왔나'만 앎
--  · 브라우저가 보낸 것이라 꾸밀 수 있음 → 참고용. 코인·순위에는 절대 쓰지 않기
--  · 90일 지나면 저절로 지움 (public/privacy.html과 같게)
--  · 확인: 마지막 줄 done = 'ok 184'.

create table if not exists public.pingpong_commute_use (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  day    date not null default (now() at time zone 'Asia/Seoul')::date,
  vid    uuid not null,
  kind   text not null,          -- open 열었음 · ready 첫 화면이 나옴(secs = 걸린 초) · go 출발 · run 한 판 끝 · signup 가입 · send 보내기 · err 오류
  test   boolean not null default false,
  pf     text, app text,         -- 기기 ios·android·pc·etc / 앱 안 브라우저 kakao·insta·naver·etc
  src    text,                   -- 들어온 길: plaza 광장 · challenge 도전장 · ?from= 에 적은 이름
  v      text,
  course text, secs numeric(6,1), fps int, gfx int, hit text,
  msg    text
);
create index if not exists pingpong_commute_use_day on public.pingpong_commute_use (day);
create index if not exists pingpong_commute_use_at on public.pingpong_commute_use (at);
create index if not exists pingpong_commute_use_vid on public.pingpong_commute_use (vid, at);
alter table public.pingpong_commute_use enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_use from anon, authenticated;

-- 글은 정해진 글자만, 숫자는 범위 안만
create or replace function public.pingpong__use_word(p text, n int) returns text language sql immutable set search_path = public as $$
  select nullif(left(regexp_replace(lower(coalesce(p, '')), '[^a-z0-9_.-]', '', 'g'), n), '') $$;
create or replace function public.pingpong__use_num(p text, hi numeric) returns numeric language sql immutable set search_path = public as $$
  select case when p ~ '^[0-9]{1,6}(\.[0-9]{1,6})?$' then least(p::numeric, hi) end $$;
revoke all on function public.pingpong__use_word(text, int) from public, anon, authenticated;
revoke all on function public.pingpong__use_num(text, numeric) from public, anon, authenticated;

create or replace function public.pingpong_commute_log(p_vid uuid, p_kind text, p_info jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare i jsonb := case when jsonb_typeof(p_info) = 'object' then p_info else '{}'::jsonb end;
begin
  if p_vid is null or coalesce(p_kind, '') not in ('open', 'ready', 'go', 'run', 'signup', 'send', 'err') then return json_build_object('status', 'bad'); end if;
  -- 마구 불러 표를 채우는 것 막기
  if (select count(*) from pingpong_commute_use where vid = p_vid and at > now() - interval '1 minute') >= 40
     or (select count(*) from pingpong_commute_use where at > now() - interval '1 minute') >= 1500 then return json_build_object('status', 'busy'); end if;
  if p_kind = 'open' and random() < 0.02 then delete from pingpong_commute_use where at < now() - interval '90 days'; end if;
  insert into pingpong_commute_use (vid, kind, test, pf, app, src, v, course, secs, fps, gfx, hit, msg) values (
    p_vid, p_kind, coalesce(i->>'test', '') in ('1', 'true'),
    case when i->>'pf' in ('ios', 'android', 'pc') then i->>'pf' else 'etc' end,
    pingpong__use_word(i->>'app', 12), pingpong__use_word(i->>'src', 24), pingpong__use_word(i->>'v', 20),
    case when i->>'course' in ('morning', 'evening', 'night', 'gaiden') then i->>'course' end,
    round(pingpong__use_num(i->>'secs', 3600), 1), pingpong__use_num(i->>'fps', 240)::int, pingpong__use_num(i->>'gfx', 2)::int,
    pingpong__use_word(i->>'hit', 20), case when p_kind = 'err' then left(coalesce(i->>'msg', ''), 240) end);
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong_commute_log(uuid, text, jsonb) from public;
grant execute on function public.pingpong_commute_log(uuid, text, jsonb) to anon, authenticated;

-- 관리자 '09시 이용' 칸 (보기만). p_test = 시험으로 켠 것만
create or replace function public.pingpong_admin_commute_use(p_token text, p_days int, p_test boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  a pingpong_admins := pingpong__admin_of(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
  d0 date := today - (least(greatest(coalesce(p_days, 7), 1), 90) - 1);
  t boolean := coalesce(p_test, false);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok',
    'days', coalesce((with f as (select vid, min(day) as d from pingpong_commute_use where test = t group by vid),
      p as (select u.day, u.vid, bool_or(kind in ('go', 'run')) as go, count(*) filter (where kind = 'run') as runs, bool_or(kind = 'signup') as su, bool_or(kind = 'send') as se
            from pingpong_commute_use u where test = t and day >= d0 group by u.day, u.vid)
      select json_agg(x order by x.day desc) from (
        select p.day, count(*) as people, count(*) filter (where f.d = p.day) as fresh, count(*) filter (where p.go) as went, count(*) filter (where p.runs >= 1) as ran,
          count(*) filter (where p.runs >= 3) as ran3, sum(p.runs) as runs, count(*) filter (where p.su) as signups, count(*) filter (where p.se) as sends,
          case when p.day < today - 1 then count(*) filter (where exists (select 1 from pingpong_commute_use n where n.vid = p.vid and n.test = t and n.day = p.day + 1)) end as back
        from p join f on f.vid = p.vid group by p.day) x), '[]'::json),
    'courses', coalesce((select json_agg(x order by x.runs desc) from (
      select course, count(*) as runs, count(distinct vid) as people, round((percentile_cont(0.5) within group (order by secs))::numeric, 1) as mid,
        count(*) filter (where secs < 6) as early, count(*) filter (where secs >= 60) as over60, count(*) filter (where hit = 'left') as gone
      from pingpong_commute_use where test = t and day >= d0 and kind = 'run' and course is not null and secs is not null group by course) x), '[]'::json),
    'devices', coalesce((select json_agg(x order by x.people desc) from (
      select pf, app, count(distinct vid) as people, round(avg(fps) filter (where kind = 'run')) as fps,
        count(*) filter (where kind = 'run' and fps is not null) as runs, count(*) filter (where kind = 'run' and fps < 30) as slow,
        round((percentile_cont(0.5) within group (order by secs) filter (where kind = 'ready'))::numeric, 1) as load,
        count(distinct vid) filter (where kind = 'open') as opened, count(distinct vid) filter (where kind = 'ready') as ready
      from pingpong_commute_use where test = t and day >= d0 group by pf, app) x), '[]'::json),
    'sources', coalesce((select json_agg(x order by x.people desc) from (
      -- 처음 들어온 길 하나로 셈
      select s.src, count(*) as people, count(*) filter (where s.runs >= 1) as ran, count(*) filter (where s.runs >= 3) as ran3, count(*) filter (where s.su) as signups from (
        select vid, (array_agg(src order by at) filter (where kind = 'open'))[1] as src, count(*) filter (where kind = 'run') as runs, bool_or(kind = 'signup') as su
        from pingpong_commute_use where test = t and day >= d0 group by vid) s group by s.src order by 2 desc limit 30) x), '[]'::json),
    'errors', coalesce((select json_agg(x) from (
      select msg, count(*) as n, count(distinct vid) as people, max(at) as last, string_agg(distinct pf || coalesce(' ' || app, ''), ', ') as pf, max(v) as v
      from pingpong_commute_use where test = t and day >= d0 and kind = 'err' group by msg order by count(distinct vid) desc, max(at) desc limit 40) x), '[]'::json));
end $$;
revoke all on function public.pingpong_admin_commute_use(text, int, boolean) from public;
grant execute on function public.pingpong_admin_commute_use(text, int, boolean) to anon, authenticated;

select 'ok 184' as done;
