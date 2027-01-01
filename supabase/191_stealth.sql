-- 191 📦 쉿, 낚시 금지 — 이야기 진행·자유 배송·보상 (docs/dev/stealth-fishing.md 5장)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 앞 번호와 겹치는 함수 없음.
--  · 이야기 10편: 앞 편을 깨야 다음 편. 처음 깰 때만 100·150·200·250·300·300·350·400·450·500코인(모두 3000) · 5편·10편 = 칭호 · 10편 = 활어 상자 모자
--  · 자유 배송: 10편을 깬 뒤. 주문 3장(쉬움·보통·어려움)은 서버가 정하고, 끝낸 주문 자리만 새로 바뀜. 코인 = (주문 값 + 물고기 값) × 신선도 별 몫
--  · 무엇이 몇 번째로 걸리는지는 시작할 때 서버가 정함(run). 브라우저는 '몇 마리 · 별 몇 개'만 말하고, 걸린 시간보다 빠르면 거절
--  · 자유 배송 코인은 하루(한국 날짜) 500까지 (경기 코인과 같은 기준)
--  · 숫자는 src/games/stealth/rules.js(STORY_COINS·ORDERS·FISH·GREED·PAY)와 같게
--  · 확인: 마지막 줄 done = 'ok 191' · supabase/check_l01.sql 결과 0줄.

create table if not exists public.pingpong_stealth (
  player_id   uuid primary key references public.pingpong_players(id) on delete cascade,
  stars       int[] not null default '{}',          -- 편마다 별 (길이 = 깬 편 수)
  orders      text[] not null default '{}',         -- 지금 주문판 [쉬움, 보통, 어려움]
  cur         text,                                 -- 지금 하는 것: 's1'~'s10' 또는 주문 이름
  run         jsonb not null default '[]',          -- 이번에 차례로 걸릴 물고기
  started_at  timestamptz,
  fish        jsonb not null default '{}',          -- 가져온 물고기 { 이름: 마리 }
  jobs        int not null default 0,               -- 끝낸 자유 배송
  earned      int not null default 0,               -- 자유 배송으로 번 코인
  best        int not null default 0,               -- 한 번에 가장 많이 번 코인
  day         date,                                 -- 오늘 번 코인을 세는 날 (한국)
  day_coins   int not null default 0
);
alter table public.pingpong_stealth enable row level security;
revoke all on public.pingpong_stealth from public, anon, authenticated;

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values ('head_stealth_box', 'char', 'head', 'rare', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = false;
insert into public.pingpong_ach(id, grade) values ('stealth5', 2), ('stealth10', 3) on conflict (id) do update set grade = excluded.grade;

-- 주문: 급(1 쉬움 · 2 보통 · 3 어려움) · 값 · 낚아야 하는 마릿수(0 = 배달만)
create or replace function public.pingpong__stealth_orders() returns table(id text, tier int, pay int, need int) language sql immutable as $$
  values ('bread', 1, 50, 0), ('closet', 1, 50, 0), ('catch1', 1, 40, 1),
         ('estate', 2, 80, 0), ('hall', 2, 80, 0), ('catch2', 2, 60, 2),
         ('museum', 3, 100, 1), ('gacha', 3, 110, 0), ('double', 3, 140, 0), ('post', 3, 130, 0) $$;
-- 차례로 걸릴 다섯 마리: n번째가 큰 놈일 확률 0·25·40·55·75%
create or replace function public.pingpong__stealth_roll() returns jsonb language sql volatile as $$
  select jsonb_agg(case when random() < p then (array['st_eel', 'st_cat', 'st_betta', 'st_koi'])[1 + floor(random() * 4)::int]
                        else (array['st_box', 'st_mask', 'st_hush', 'st_gold', 'st_guppy'])[1 + floor(random() * 5)::int] end order by i)
  from unnest(array[0, 0.25, 0.4, 0.55, 0.75]) with ordinality as t(p, i) $$;
-- 앞에서부터 n마리의 값 (일반 12 · 희귀 30 · 순자 80) × 마릿수 배수
create or replace function public.pingpong__stealth_worth(p_run jsonb, p_n int) returns int language sql immutable as $$
  select coalesce(round(sum(case when k = 'st_sunja' then 80 when k in ('st_eel', 'st_cat', 'st_betta', 'st_koi') then 30 else 12 end) * (array[1, 1.25, 1.6, 2.1, 3])[p_n]), 0)::int
  from jsonb_array_elements_text(p_run) with ordinality as t(k, i) where i <= p_n $$;
revoke all on function public.pingpong__stealth_orders(), public.pingpong__stealth_roll(), public.pingpong__stealth_worth(jsonb, int) from public, anon, authenticated;

-- act: me 보기 · start 시작 · win 끝냄. key = 's1'~'s10' 또는 주문 이름 · n = 가져온 마릿수 · star = 신선도 별 1~3
create or replace function public.pingpong_stealth(p_token text, p_act text, p_key text, p_n int, p_star int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_stealth;
  o record;
  ep int;          -- 이야기 편 (주문이면 null)
  need int := 0;
  done int;
  c int := 0;
  ttl text;
  itm text;
  i int;
  today date := (now() at time zone 'Asia/Seoul')::date;
  cap boolean := false;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not in ('me', 'start', 'win') then return json_build_object('status', 'bad'); end if;
  insert into pingpong_stealth(player_id) values (pl.id) on conflict do nothing;
  select * into r from pingpong_stealth where player_id = pl.id for update;
  done := coalesce(array_length(r.stars, 1), 0);
  if done >= 10 and coalesce(array_length(r.orders, 1), 0) <> 3 then
    select array_agg(x.id order by x.tier) into r.orders from (select distinct on (q.tier) q.id, q.tier from pingpong__stealth_orders() q order by q.tier, random()) x;
    update pingpong_stealth set orders = r.orders where player_id = pl.id;
  end if;

  if p_act <> 'me' then
    if p_key ~ '^s([1-9]|10)$' then
      ep := substr(p_key, 2)::int; need := (array[1, 0, 0, 2, 0, 1, 0, 0, 1, 0])[ep];
      if ep > done + 1 then return json_build_object('status', 'locked'); end if;
    else
      select * into o from pingpong__stealth_orders() q where q.id = p_key;
      if o.id is null then return json_build_object('status', 'bad'); end if;
      if done < 10 or not (p_key = any(r.orders)) then return json_build_object('status', 'locked'); end if;
      need := o.need;
    end if;
  end if;

  if p_act = 'start' then
    r.run := case when ep = 9 then '["st_sunja"]'::jsonb when need > 0 then pingpong__stealth_roll() else '[]'::jsonb end;
    update pingpong_stealth set cur = p_key, run = r.run, started_at = clock_timestamp() where player_id = pl.id;
  elsif p_act = 'win' then
    if p_n is null or p_star is null or p_star not between 1 and 3 or p_n < need or p_n > jsonb_array_length(r.run) then return json_build_object('status', 'bad'); end if;
    if r.cur is distinct from p_key or r.started_at is null then return json_build_object('status', 'not_started'); end if;
    if clock_timestamp() < r.started_at + make_interval(secs => 8 + 5 * p_n) then return json_build_object('status', 'fast'); end if;   -- 가장 가까운 곳도 50m(5m/초), 한 마리 감는 데 6초
    for i in 1..p_n loop r.fish := jsonb_set(r.fish, array[r.run->>(i - 1)], to_jsonb(coalesce((r.fish->>(r.run->>(i - 1)))::int, 0) + 1)); end loop;
    if ep is not null then
      if ep = done + 1 then
        c := (array[100, 150, 200, 250, 300, 300, 350, 400, 450, 500])[ep]; r.stars := r.stars || p_star;
        if ep in (5, 10) then ttl := 'stealth' || ep; insert into pingpong_ach_got(player_id, ach_id) values (pl.id, ttl) on conflict do nothing; end if;   -- 칭호만 (업적 코인은 없음)
        if ep = 10 then
          itm := 'head_stealth_box'; insert into pingpong_inventory(player_id, item_id) values (pl.id, itm) on conflict do nothing;
          select array_agg(x.id order by x.tier) into r.orders from (select distinct on (q.tier) q.id, q.tier from pingpong__stealth_orders() q order by q.tier, random()) x;
        end if;
      else r.stars[ep] := greatest(r.stars[ep], p_star); end if;
    else
      c := round((o.pay + pingpong__stealth_worth(r.run, p_n)) * (array[0.6, 0.8, 1])[p_star])::int;
      r.orders[o.tier] := (select q.id from pingpong__stealth_orders() q where q.tier = o.tier and q.id <> p_key order by random() limit 1);
      r.best := greatest(r.best, c); if r.day is distinct from today then r.day := today; r.day_coins := 0; end if;
      cap := c > 500 - r.day_coins; c := least(c, 500 - r.day_coins); r.day_coins := r.day_coins + c; r.jobs := r.jobs + 1; r.earned := r.earned + c;
    end if;
    update pingpong_stealth set stars = r.stars, orders = r.orders, fish = r.fish, jobs = r.jobs, earned = r.earned, best = r.best, day = r.day, day_coins = r.day_coins, cur = null, run = '[]', started_at = null where player_id = pl.id;
    if c > 0 then update pingpong_players set coins = coins + c where id = pl.id; end if;
  end if;

  return json_build_object('status', 'ok', 'stars', r.stars, 'orders', r.orders, 'fish', r.fish, 'jobs', r.jobs, 'best', r.best,
    'gold', (select coalesce(sum(s), 0) = 30 from unnest(r.stars) s), 'run', case when p_act = 'start' then r.run end,
    'got', json_build_object('coins', c, 'title', ttl, 'item', itm, 'cap', cap), 'player', (select pingpong__player_json(p) from pingpong_players p where p.id = pl.id));
end $$;
revoke all on function public.pingpong_stealth(text, text, text, int, int) from public;
grant execute on function public.pingpong_stealth(text, text, text, int, int) to anon, authenticated;

select 'ok 191' as done;
