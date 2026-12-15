-- 준비하시고, 스매시! — 129: 🎂 도장판 🚗 칸 '퇴근길·소풍길 완주(60초)' → '퇴근길·소풍길 45초 버티기' (12/16 사용자 요청, docs/dev/anniversary.md)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. **128 다음에** 실행.
--  · 칸 이름(cm_ride)은 그대로, 목표 1 → 45(초). 진행 = 기간 안 퇴근길·소풍길에서 한 판에 가장 오래 버틴 초(버린 판 빼고)
--  · 이미 찍힌 도장은 그대로. 바꾸는 것: pingpong__anniv_goal · pingpong__anniv_eval (128과 나머지는 같음)

create or replace function public.pingpong__anniv_goal(p_sid text) returns int language sql immutable as $$
  select case p_sid when 'ai20' then 20 when 'cheer3' then 3 when 'like3' then 3 when 'snow5' then 5
                    when 'cm_ride' then 45 when 'neon60' then 60 when 'bf_act3' then 3 when 'rally30' then 30 else 1 end $$;
revoke all on function public.pingpong__anniv_goal(text) from public, anon, authenticated;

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
  -- 🚗 퇴근길·소풍길 가장 오래 버틴 초(129: 완주 60초 → 45초 버티기) · 🌃 네온 가장 오래 달린 초
  select coalesce(floor(max(secs)), 0) into v from pingpong_commute_runs where player_id = p_pid and course in ('evening', 'night')
    and not dropped and finished_at >= t0 and finished_at < t1;
  cur := cur || jsonb_build_object('cm_ride', least(v, 45));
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

-- 확인: cm_ride 목표가 45면 OK
select public.pingpong__anniv_goal('cm_ride') as "퇴근길·소풍길 목표(초)";
