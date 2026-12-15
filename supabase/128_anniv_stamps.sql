-- 준비하시고, 스매시! — 128: 🎂 오픈 한 달 기념 도장판 (docs/dev/anniversary.md, 12/16 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong__anniv_goal·pingpong__anniv_eval → 129번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. **127(시작 사진)을 먼저** 실행해 둘 것(12/16 실행 완료).
--  · 기간 12/16 0시 ~ 12/25 24시(한국) · 보상 받기는 12/28 24시까지 · 시작 전에 한 일은 안 셈
--  · 16칸. 세는 법 Ⓐ 서버 기록(언제 했는지 남음) · Ⓑ 시작 사진(127)보다 늘었는지 · Ⓒ 화면이 알림(pingpong_anniv_event, 서버가 조건 확인·상한)
--  · 한 번 찍힌 도장은 그대로 남음(표 pingpong_anniv_stamp). 보상 4·8·12·16칸 = 코인 500·1000·1500·2000 + 무료 뽑기 5·10·15·20
--  · 함수: pingpong_anniv(토큰) 지금 도장판 · pingpong_anniv_event(토큰, 종류, 값) Ⓒ 칸 · pingpong_anniv_claim(토큰, 단계 1~4) 보상 받기
--  · 게임의 다른 함수·표는 바꾸지 않음(읽기만).

create table if not exists public.pingpong_anniv_stamp (
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  sid        text not null,                     -- 칸 이름 (아래 pingpong__anniv_sids)
  n          int  not null default 0,           -- Ⓒ 칸 진행(가장 긴 랠리·응원 수 등)
  done_at    timestamptz,                       -- 찍힌 시각 (null = 아직)
  updated_at timestamptz not null default now(),
  primary key (player_id, sid)
);
create table if not exists public.pingpong_anniv_got (
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  tier      int  not null check (tier between 1 and 4),
  coins     int  not null,
  free      int  not null,
  at        timestamptz not null default now(),
  primary key (player_id, tier)
);
alter table public.pingpong_anniv_stamp enable row level security;
alter table public.pingpong_anniv_got enable row level security;
revoke all on table public.pingpong_anniv_stamp, public.pingpong_anniv_got from anon, authenticated;

-- 기간 (한국 시간) — 바꿀 일이 생기면 여기 한 곳만
create or replace function public.pingpong__anniv_start() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-16 00:00:00+09' $$;
create or replace function public.pingpong__anniv_end() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-26 00:00:00+09' $$;
create or replace function public.pingpong__anniv_claim_end() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-29 00:00:00+09' $$;
-- 칸 16개(4×4 순서 그대로)와 목표
create or replace function public.pingpong__anniv_sids() returns text[] language sql immutable as $$
  select array['ai20','cat_care','food','fish_sell', 'duo','cheer3','wish','like3', 'cm_ride','snow5','netcut','bf_home', 'neon60','bf_act3','rally30','cat_heart'] $$;
create or replace function public.pingpong__anniv_goal(p_sid text) returns int language sql immutable as $$
  select case p_sid when 'ai20' then 20 when 'cheer3' then 3 when 'like3' then 3 when 'snow5' then 5
                    when 'neon60' then 60 when 'bf_act3' then 3 when 'rally30' then 30 else 1 end $$;
revoke all on function public.pingpong__anniv_start(), public.pingpong__anniv_end(), public.pingpong__anniv_claim_end(),
  public.pingpong__anniv_sids(), public.pingpong__anniv_goal(text) from public, anon, authenticated;

-- Ⓐ·Ⓑ 칸 진행을 서버 기록에서 다시 세고, 다 된 칸은 도장(done_at)을 찍는다. 기간 밖이면 세지 않음.
-- 돌려줌: 이번에 새로 찍힌 칸 이름들
create or replace function public.pingpong__anniv_eval(p_pid uuid) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare
  t0 timestamptz := pingpong__anniv_start();
  t1 timestamptz := least(now(), pingpong__anniv_end());
  pl pingpong_players;
  b  pingpong_anniv_base;
  cur jsonb := '{}'::jsonb;   -- {sid: 진행}
  k text; v int; fresh text[] := array[]::text[]; before text[];
begin
  if now() < t0 then return fresh; end if;
  select * into pl from pingpong_players where id = p_pid;
  if pl.id is null then return fresh; end if;
  select * into b from pingpong_anniv_base where player_id = p_pid;   -- 127 시작 사진 (없으면 0에서 시작)
  select coalesce(array_agg(sid), array[]::text[]) into before from pingpong_anniv_stamp where player_id = p_pid and done_at is not null;

  -- 🐱 고양이 밥·쓰다듬기
  cur := cur || jsonb_build_object('cat_care', (exists (select 1 from pingpong_cat where player_id = p_pid
    and ((fed_at >= t0 and fed_at < t1) or (pet_at >= t0 and pet_at < t1))))::int);
  -- 🍢 푸드트럭 음식 (분수 동전 -1 · 행운 캔 0원은 빼고 -3·-10) · 지금 먹고 있는 음식을 기간 안에 샀으면
  cur := cur || jsonb_build_object('food', (exists (select 1 from pingpong_coin_log where player_id = p_pid and src = 'plaza_buy'
    and d_coins <= -3 and at >= t0 and at < t1)
    or (pl.food in ('coffee', 'ade', 'bungeo', 'hotdog', 'can')
        and pl.food_until - case when pl.food = 'can' then interval '5 minutes' else interval '10 minutes' end between t0 and t1))::int);
  -- 🐟 횟집에 팔기 (오늘 판 코인이 있으면 — 하루 한도에 막혀도 그날 판 기록이 있음)
  cur := cur || jsonb_build_object('fish_sell', (exists (select 1 from pingpong_coin_log where player_id = p_pid and src = 'fish_sell'
    and d_coins > 0 and at >= t0 and at < t1)
    or (now() < pingpong__anniv_end() and pl.fish_day = (now() at time zone 'Asia/Seoul')::date and coalesce(pl.fish_day_coins, 0) > 0))::int);
  -- 🏓 2대2 한 판 (결과를 낸 판 — 5점도 안 하고 나간 판은 결과가 없음)
  cur := cur || jsonb_build_object('duo', (exists (select 1 from pingpong_match_players mp join pingpong_matches m on m.id = mp.match_id
    where mp.player_id = p_pid and m.mode = '2v2' and mp.claim is not null and mp.claimed_at >= t0 and mp.claimed_at < t1))::int);
  -- 🎄 소원 · 💗 공감 3번
  cur := cur || jsonb_build_object('wish', (exists (select 1 from pingpong_xmas_wishes where player_id = p_pid and created_at >= t0 and created_at < t1))::int);
  select count(*) into v from pingpong_xmas_wish_likes where player_id = p_pid and created_at >= t0 and created_at < t1;
  cur := cur || jsonb_build_object('like3', least(v, 3));
  -- 🚗 퇴근길·소풍길 클리어(60초) · 🌃 네온 가장 오래 달린 초
  cur := cur || jsonb_build_object('cm_ride', (exists (select 1 from pingpong_commute_runs where player_id = p_pid and course in ('evening', 'night')
    and not dropped and secs >= 60 and finished_at >= t0 and finished_at < t1))::int);
  select coalesce(floor(max(secs)), 0) into v from pingpong_commute_runs where player_id = p_pid and course = 'gaiden'
    and not dropped and finished_at >= t0 and finished_at < t1;
  cur := cur || jsonb_build_object('neon60', least(v, 60));
  -- 🐋 대어잡이 귀항 · 가장 늦은 막까지 들고 돌아온 것(3 = 3막 클리어)
  select coalesce(max(act), 0) into v from pingpong_bf_pay where player_id = p_pid and kind = 'home' and at >= t0 and at < t1;
  cur := cur || jsonb_build_object('bf_home', least(v, 1), 'bf_act3', v);
  -- Ⓑ ❄️ 꽉 모은 눈덩이로 맞혀 쓰러뜨림 (시작 사진보다 늘어난 수)
  cur := cur || jsonb_build_object('snow5', least(greatest(coalesce((pl.ach_n->>'snow_down')::int, 0) - coalesce(b.snow_down, 0), 0), 5));
  -- Ⓑ 🐱 하트 한 칸: 어느 고양이든 하트(10점 = 1칸, 최대 5)가 시작 사진보다 많음 · 또는 6마리 모두 ♥5(올릴 칸이 없음)
  cur := cur || jsonb_build_object('cat_heart', (
    exists (select 1 from pingpong_cat c where c.player_id = p_pid
      and least(5, c.pts / 10) > least(5, coalesce((b.cats->>c.cat_id)::int, 0) / 10))
    or (select count(*) from pingpong_cat c where c.player_id = p_pid and c.pts >= 50) >= 6)::int);

  -- 진행 적기 + 다 된 칸 도장 (한 번 찍힌 도장은 그대로)
  for k, v in select key, coalesce(value::int, 0) from jsonb_each_text(cur) loop   -- 빈 값(null) = 0
    insert into pingpong_anniv_stamp(player_id, sid, n, done_at, updated_at)
      values (p_pid, k, v, case when v >= pingpong__anniv_goal(k) then now() end, now())
    on conflict (player_id, sid) do update
      set n = greatest(pingpong_anniv_stamp.n, excluded.n),
          done_at = coalesce(pingpong_anniv_stamp.done_at, excluded.done_at),
          updated_at = now()
      where pingpong_anniv_stamp.done_at is null and (excluded.n > pingpong_anniv_stamp.n or excluded.done_at is not null);
  end loop;
  select coalesce(array_agg(sid), array[]::text[]) into fresh from pingpong_anniv_stamp
    where player_id = p_pid and done_at is not null and not (sid = any(before));
  return fresh;
end $$;
revoke all on function public.pingpong__anniv_eval(uuid) from public, anon, authenticated;

-- 도장판 json
create or replace function public.pingpong__anniv_json(p_pid uuid, p_new text[]) returns json
language sql security definer set search_path = public, extensions as $$
  select json_build_object(
    'status', 'ok',
    'start', pingpong__anniv_start(), 'end', pingpong__anniv_end(), 'claim_end', pingpong__anniv_claim_end(), 'now', now(),
    'stamps', (select json_agg(json_build_object('id', s, 'goal', pingpong__anniv_goal(s),
                 'cur', least(coalesce(st.n, 0), pingpong__anniv_goal(s)), 'done', st.done_at is not null, 'at', st.done_at) order by i)
               from unnest(pingpong__anniv_sids()) with ordinality as u(s, i)
               left join pingpong_anniv_stamp st on st.player_id = p_pid and st.sid = u.s),
    'count', (select count(*) from pingpong_anniv_stamp where player_id = p_pid and done_at is not null),
    'got', coalesce((select json_agg(tier order by tier) from pingpong_anniv_got where player_id = p_pid), '[]'::json),
    'tiers', json_build_array(json_build_object('need', 4, 'coins', 500, 'free', 5), json_build_object('need', 8, 'coins', 1000, 'free', 10),
                              json_build_object('need', 12, 'coins', 1500, 'free', 15), json_build_object('need', 16, 'coins', 2000, 'free', 20)),
    'new', to_json(coalesce(p_new, array[]::text[])),
    'player', (select pingpong__player_json(p) from pingpong_players p where p.id = p_pid))
$$;
revoke all on function public.pingpong__anniv_json(uuid, text[]) from public, anon, authenticated;

-- 1) 지금 도장판 (부를 때마다 서버 기록을 다시 셈)
create or replace function public.pingpong_anniv(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform pg_advisory_xact_lock(hashtext('anniv:' || pl.id::text));
  fresh := pingpong__anniv_eval(pl.id);
  return pingpong__anniv_json(pl.id, fresh);
end $$;

-- 2) Ⓒ 화면이 알리는 칸: p_kind 'ai20'(김제빵 랠리 수) · 'cheer'(응원 1번) · 'netcut'(네컷 만듦) · 'rally30'(방금 경기 가장 긴 랠리)
create or replace function public.pingpong_anniv_event(p_token text, p_kind text, p_val int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_sid text; val int := least(greatest(coalesce(p_val, 0), 0), 9999);
  st pingpong_anniv_stamp; nv int; fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if now() < pingpong__anniv_start() then return json_build_object('status', 'not_yet'); end if;
  if now() >= pingpong__anniv_end() then return json_build_object('status', 'ended'); end if;
  v_sid := case p_kind when 'ai20' then 'ai20' when 'cheer' then 'cheer3' when 'netcut' then 'netcut' when 'rally30' then 'rally30' end;
  if v_sid is null then return json_build_object('status', 'bad_kind'); end if;
  perform pg_advisory_xact_lock(hashtext('anniv:' || pl.id::text));
  select * into st from pingpong_anniv_stamp where player_id = pl.id and sid = v_sid;
  if st.done_at is null then
    if p_kind = 'ai20' then
      -- 김제빵: 방금(2분 안) 랠리를 기록한 사람만, 한 번 랠리 수
      if pl.ai_at is null or pl.ai_at < now() - interval '2 minutes' then return json_build_object('status', 'stale'); end if;
      nv := greatest(coalesce(st.n, 0), val);
    elsif p_kind = 'rally30' then
      -- 사람과 랠리: 방금(5분 안) 결과를 낸 경기가 있는 사람만
      if not exists (select 1 from pingpong_match_players where player_id = pl.id and claimed_at > now() - interval '5 minutes') then
        return json_build_object('status', 'stale');
      end if;
      nv := greatest(coalesce(st.n, 0), least(val, 500));
    elsif p_kind = 'cheer' then
      if st.updated_at > now() - interval '1.5 seconds' then return json_build_object('status', 'busy'); end if;   -- 응원은 1.5초에 한 번만 셈
      nv := coalesce(st.n, 0) + 1;
    else
      nv := 1;   -- netcut
    end if;
    insert into pingpong_anniv_stamp(player_id, sid, n, done_at, updated_at)
      values (pl.id, v_sid, nv, case when nv >= pingpong__anniv_goal(v_sid) then now() end, now())
    on conflict (player_id, sid) do update set n = excluded.n, done_at = excluded.done_at, updated_at = now();
  end if;
  fresh := pingpong__anniv_eval(pl.id);
  if st.done_at is null and nv >= pingpong__anniv_goal(v_sid) then fresh := array_append(fresh, v_sid); end if;
  return pingpong__anniv_json(pl.id, fresh);
end $$;

-- 3) 보상 받기: 단계 1~4 (4·8·12·16칸) · 12/28 24시까지 · 한 단계 한 번
create or replace function public.pingpong_anniv_claim(p_token text, p_tier int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  need int; c int; f int; have int; fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_tier is null or p_tier not between 1 and 4 then return json_build_object('status', 'bad'); end if;
  if now() >= pingpong__anniv_claim_end() then return json_build_object('status', 'ended'); end if;
  perform pg_advisory_xact_lock(hashtext('anniv:' || pl.id::text));
  fresh := pingpong__anniv_eval(pl.id);
  need := p_tier * 4; c := p_tier * 500; f := p_tier * 5;
  select count(*) into have from pingpong_anniv_stamp where player_id = pl.id and done_at is not null;
  if have < need then return json_build_object('status', 'not_enough', 'have', have, 'need', need); end if;
  insert into pingpong_anniv_got(player_id, tier, coins, free) values (pl.id, p_tier, c, f) on conflict do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  update pingpong_players set coins = coins + c, free_pulls = free_pulls + f where id = pl.id;
  return (pingpong__anniv_json(pl.id, fresh)::jsonb || jsonb_build_object('claimed', json_build_object('tier', p_tier, 'coins', c, 'free', f)))::json;
end $$;

revoke all on function public.pingpong_anniv(text), public.pingpong_anniv_event(text, text, int), public.pingpong_anniv_claim(text, int) from public;
grant execute on function public.pingpong_anniv(text), public.pingpong_anniv_event(text, text, int), public.pingpong_anniv_claim(text, int) to anon, authenticated;

-- 확인: 표 2개 + 지금까지 도장 수(사람별 상위 5)
select (select count(*) from public.pingpong_anniv_stamp where done_at is not null) as "찍힌 도장",
       (select count(*) from public.pingpong_anniv_got) as "받은 보상";
