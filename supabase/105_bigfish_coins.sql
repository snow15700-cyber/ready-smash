-- 🐋 다 같이 대어잡이 — 💰 판마다 코인 (docs/dev/bigfish.md 4장, 사용자 확정 12/13)
-- ⚠️ 현행 아님(P-06): pingpong_bf_home → 160번 / pingpong__bf_pay → 172번 / pingpong_bf_lost → 188번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 됨. 78(크기) 다음에.
--  ① 들고 돌아오면(🎣 돌아가기 · 3막까지 다 잡음): 1막 80 · 2막 180 · 3막 320 + 크기 보너스(들고 온 물고기) 🏆 월척 +20 · 🐋 대물 +50 · 👑 괴물 +100
--  ② 줄이 끊기면(실패): 출항 참여 +50 (이전 막을 걸고 갔다가 끊겨도 50)
--  ③ 한 배에 한 사람 한 번(귀항이나 실패 중 하나) · 하루(한국 날짜) 대어잡이 판 코인 합 1500까지 — 업적 코인은 따로
--  ④ 사람 2명 이상 탄 배만(손님도 셈, 73·78 막 클리어와 같게) · 손님은 코인 없음 · 쉬는 시간·이번 주 +150% 없음(낚시와 같게)
--  ⑤ 크기 등급 = 혼자 낚시 점수 s = cm × 50 ÷ 보통 크기(350·420·520), 소수 한 자리 반올림 → 88↑ 월척 · 110↑ 대물 · 150↑ 괴물
--     (src/games/bigfish/fish.js bfTierOfCm 과 같게 · 화면 숫자 = src/games/bigfish/coins.js)

create table if not exists public.pingpong_bf_pay (
  voyage_id uuid not null references public.pingpong_bf_voyages(id) on delete cascade,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  kind      text not null check (kind in ('home', 'lost')),
  act       int  not null check (act between 1 and 3),
  base      int  not null,                 -- 귀항 코인 또는 참여 50
  bonus     int  not null default 0,       -- 크기 보너스
  coins     int  not null,                 -- 실제로 준 코인(하루 한도로 잘린 뒤)
  day_kst   date not null default ((now() at time zone 'Asia/Seoul')::date),
  at        timestamptz not null default now(),
  primary key (voyage_id, player_id)
);
create index if not exists pingpong_bf_pay_day on public.pingpong_bf_pay(player_id, day_kst);
alter table public.pingpong_bf_pay enable row level security;
revoke all on public.pingpong_bf_pay from anon, authenticated;

-- 크기 등급 보너스 (act 1~3, cm)
create or replace function public.pingpong__bf_bonus(p_act int, p_cm int) returns int
language sql immutable set search_path = public, extensions as $$
  select case
    when s >= 150 then 100
    when s >= 110 then 50
    when s >= 88 then 20
    else 0 end
  from (select round(p_cm * 50.0 / (case p_act when 1 then 350 when 2 then 420 else 520 end), 1) as s) x
$$;
revoke all on function public.pingpong__bf_bonus(int, int) from public, anon, authenticated;

-- 지급(한 배 한 번 · 하루 1500): 결과 json { status:'ok', kind, act, base, bonus, coins, cut, day_coins, day_cap } + player(코인 반영)
create or replace function public.pingpong__bf_pay(p_player uuid, p_voyage uuid, p_kind text, p_act int, p_base int, p_bonus int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cap constant int := 1500;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;
  pay pingpong_bf_pay;
begin
  perform pg_advisory_xact_lock(hashtext('pingpong_bf_pay:' || p_player::text));
  select * into pay from pingpong_bf_pay where voyage_id = p_voyage and player_id = p_player;
  if pay.voyage_id is null then
    select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
    insert into pingpong_bf_pay(voyage_id, player_id, kind, act, base, bonus, coins, day_kst)
      values (p_voyage, p_player, p_kind, p_act, p_base, p_bonus, least(p_base + p_bonus, greatest(0, cap - used)), today)
      returning * into pay;
    if pay.coins > 0 then update pingpong_players set coins = coins + pay.coins where id = p_player; end if;
  end if;
  select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
  return (pingpong__ach_json(p_player, '{}'::text[])::jsonb || jsonb_build_object(
    'pay', jsonb_build_object('kind', pay.kind, 'act', pay.act, 'base', pay.base, 'bonus', pay.bonus, 'coins', pay.coins,
                              'cut', pay.coins < pay.base + pay.bonus, 'day_coins', used, 'day_cap', cap)))::json;
end $$;
revoke all on function public.pingpong__bf_pay(uuid, uuid, text, int, int, int) from public, anon, authenticated;

-- 🏠 들고 돌아왔어요 (74와 같고 + 귀항 코인). status: ok | no_session | no_catch | lost | bad
create or replace function public.pingpong_bf_home(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c pingpong_bf_catches;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  if exists (select 1 from pingpong_bf_pay where voyage_id = p_voyage and player_id = pl.id and kind = 'lost') then
    return json_build_object('status', 'lost'); -- 줄이 끊겼다고 알린 배는 못 돌아옴
  end if;
  select * into c from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and home_at is not null;
  if c.voyage_id is null then
    if not exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act = p_act)
       or exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act > p_act) then
      return json_build_object('status', 'no_catch');
    end if;
    update pingpong_bf_catches set home_at = now() where voyage_id = p_voyage and player_id = pl.id and act = p_act returning * into c;
  end if;
  return pingpong__bf_pay(pl.id, p_voyage, 'home', c.act, case c.act when 1 then 80 when 2 then 180 else 320 end, pingpong__bf_bonus(c.act, c.cm));
end $$;

-- 💥 줄이 끊겼어요: p_act = 끊긴 막(1~3). 그 앞 막은 다 잡았고 그 막부터는 안 잡았어야 함 → 출항 참여 +50
-- status: ok | no_session | no_voyage | alone | too_old | too_fast | home(이미 들고 돌아옴) | order | bad
create or replace function public.pingpong_bf_lost(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if exists (select 1 from pingpong_bf_pay where voyage_id = v.id and player_id = pl.id) then
    return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, 50, 0); -- 이미 받음 → 그 기록
  end if;
  if (select count(*) from pingpong_bf_crew where voyage_id = v.id) < 2 then return json_build_object('status', 'alone'); end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'home');
  end if;
  if (select count(*) from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act < p_act) <> p_act - 1
     or exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act >= p_act) then
    return json_build_object('status', 'order');
  end if;
  -- 막 하나는 실제로 진행돼야 함 (막 클리어와 같은 최소 시간)
  if now() < v.started_at + interval '25 seconds' then return json_build_object('status', 'too_fast'); end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, 50, 0);
end $$;

revoke all on function public.pingpong_bf_home(text, uuid, int) from public;
revoke all on function public.pingpong_bf_lost(text, uuid, int) from public;
grant execute on function public.pingpong_bf_home(text, uuid, int) to anon, authenticated;
grant execute on function public.pingpong_bf_lost(text, uuid, int) to anon, authenticated;
