-- 준비하시고, 스매시! — 73: 🐋 다 같이 대어잡이 막 클리어 업적 + 사장님 옷 실제로 주기 (docs/dev/bigfish.md 8-5, 사용자 확정 12/5)
-- ⚠️ 현행 아님(P-06): pingpong_bf_clear → 189번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 70 다음에.
--
-- 서버가 직접 확인하는 것 (브라우저가 보낸 숫자는 믿지 않음):
--  · 배 입장: 출항할 때 탄 사람마다 자기 PC에서 '이 배 탔어요'를 알림(pingpong_bf_join). 배 번호는 선장이 정함.
--    처음 알린 사람이 배를 만들고, 그 뒤 30초 안에만 탈 수 있음 · 한 배에 3명까지.
--    로그인한 사람은 자기 열쇠(토큰)로, 손님은 손님 표(아무 글자 6~16자)로 — 손님도 '사람 수'에 들어감(사용자 12/5), 업적은 못 받음.
--  · 막을 잡으면 각자 자기 열쇠로 알림(pingpong_bf_clear). 서버가 확인:
--      ① 이 배에 탄 사람(열쇠)인지 ② 이 배에 탄 사람이 2명 이상인지 ③ 막 순서대로인지(2막은 이 배에서 1막을 잡은 뒤)
--      ④ 시간: 배를 만든 뒤 1막 25초 · 2막 55초 · 3막 95초가 지났는지, 앞 막을 잡은 뒤 2막 20초 · 3막 35초가 지났는지
--         (모두 Perfect로 쳐도 1막 33초 · 2막 35초 · 3막 54초쯤 걸림 — 연습·장면을 다 건너뛰어도 넉넉히 아래) ⑤ 배를 만든 지 40분 안인지
--      ⑥ 크기(cm)는 막마다 범위로 자름: 1막 400~600 · 2막 500~800 · 3막 600~1000 (tune.js sizeMin·sizeMax와 같게)
--  · 끝까지 배에 있던 사람만 받음(사용자 12/5): 창을 닫고 나간 사람은 알릴 수가 없음. 잠깐 숨었다 돌아온 사람은 받음.
--  · 잡은 기록(배·사람·막·크기)은 남겨 둠 → 크기 명예의 전당에서 씀.

create table if not exists public.pingpong_bf_voyages (
  id         uuid primary key,
  started_at timestamptz not null default now()
);
create table if not exists public.pingpong_bf_crew (
  voyage_id uuid not null references public.pingpong_bf_voyages(id) on delete cascade,
  who       text not null,               -- 로그인한 사람 = 선수 번호, 손님 = 'g:' + 손님 표
  player_id uuid references public.pingpong_players(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (voyage_id, who)
);
create table if not exists public.pingpong_bf_catches (
  voyage_id uuid not null references public.pingpong_bf_voyages(id) on delete cascade,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  act       int  not null check (act between 1 and 3),
  cm        int  not null,
  caught_at timestamptz not null default now(),
  primary key (voyage_id, player_id, act)
);
create index if not exists pingpong_bf_catches_cm on public.pingpong_bf_catches(act, cm desc);
alter table public.pingpong_bf_voyages enable row level security;
alter table public.pingpong_bf_crew enable row level security;
alter table public.pingpong_bf_catches enable row level security;
revoke all on public.pingpong_bf_voyages, public.pingpong_bf_crew, public.pingpong_bf_catches from anon, authenticated;

-- 배에 타기. 결과 status: ok | bad | late(배를 만든 지 30초 지남) | full(3명)
create or replace function public.pingpong_bf_join(p_token text, p_voyage uuid, p_guest text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  k text;
begin
  if p_voyage is null then return json_build_object('status', 'bad'); end if;
  if pl.id is not null then k := pl.id::text;
  elsif p_guest ~ '^[a-z0-9]{6,16}$' then k := 'g:' || p_guest;
  else return json_build_object('status', 'bad'); end if;
  insert into pingpong_bf_voyages(id) values (p_voyage) on conflict (id) do nothing;
  select * into v from pingpong_bf_voyages where id = p_voyage for update;
  if exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = k) then return json_build_object('status', 'ok'); end if;
  if v.started_at < now() - interval '30 seconds' then return json_build_object('status', 'late'); end if;
  if (select count(*) from pingpong_bf_crew where voyage_id = v.id) >= 3 then return json_build_object('status', 'full'); end if;
  insert into pingpong_bf_crew(voyage_id, who, player_id) values (v.id, k, pl.id);
  return json_build_object('status', 'ok');
end $$;

-- 막을 잡음 → 업적(+ 사장님 옷). p_act = 1~3. 결과 = 업적 목록(10의 pingpong__ach_json) + cm
-- status: ok | no_session | no_voyage(안 탄 배) | alone(사람 2명 미만) | order(앞 막을 안 잡음) | too_fast | too_old | done(이미 알림) | bad
create or replace function public.pingpong_bf_clear(p_token text, p_voyage uuid, p_act int, p_cm int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
  lo int; hi int; c int;
  fresh text[];
  out jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if (select count(*) from pingpong_bf_crew where voyage_id = v.id) < 2 then return json_build_object('status', 'alone'); end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act) then
    return json_build_object('status', 'done');
  end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if prev is null then return json_build_object('status', 'order'); end if;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  if now() < v.started_at + make_interval(secs => case p_act when 1 then 25 when 2 then 55 else 95 end) then
    return json_build_object('status', 'too_fast');
  end if;
  lo := case p_act when 1 then 400 when 2 then 500 else 600 end;
  hi := case p_act when 1 then 600 when 2 then 800 else 1000 end;
  c := least(greatest(coalesce(p_cm, lo), lo), hi);
  insert into pingpong_bf_catches(voyage_id, player_id, act, cm) values (v.id, pl.id, p_act, c);
  fresh := pingpong__ach_grant(pl.id, array['bf_act' || p_act]);
  out := pingpong__ach_json(pl.id, fresh)::jsonb || jsonb_build_object('cm', c);
  return out::json;
end $$;

revoke all on function public.pingpong_bf_join(text, uuid, text) from public;
revoke all on function public.pingpong_bf_clear(text, uuid, int, int) from public;
grant execute on function public.pingpong_bf_join(text, uuid, text) to anon, authenticated;
grant execute on function public.pingpong_bf_clear(text, uuid, int, int) to anon, authenticated;
