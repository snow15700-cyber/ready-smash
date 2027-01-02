-- 196 📦 쉿, 낚시 금지 — 다음에 물 물고기는 낚아야만 바뀜 (리세마라 방지, docs/dev/stealth-fishing.md 2장)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 191 다음에 실행 (191을 다시 실행했으면 이것도 다시).
--  · 지금까지: 시작할 때마다 다섯 마리를 새로 뽑아서, 룰렛만 보고 그만뒀다 다시 하면 등급이 바뀌었음
--  · 이제: 다음 다섯 마리(pend)를 사람마다 기억. 낚아 올린 자리만 새로 뽑고 나머지는 작전·주문을 바꿔도 그대로
--  · 확률·코인·보상은 191과 같음. 확인: 마지막 줄 done = 'ok 196' · supabase/check_l01.sql 결과 0줄.

alter table public.pingpong_stealth add column if not exists pend jsonb not null default '[]';   -- 다음에 물 다섯 마리

-- 앞에서부터 n자리만 새로 뽑음 (아직 없으면 모두)
create or replace function public.pingpong__stealth_next(p_old jsonb, p_n int) returns jsonb language sql volatile as $$
  with q as materialized (select public.pingpong__stealth_roll() as r)
  select jsonb_agg(case when i <= p_n or jsonb_array_length(coalesce(p_old, '[]')) <> 5 then q.r->(i - 1) else p_old->(i - 1) end order by i) from q, generate_series(1, 5) i $$;
revoke all on function public.pingpong__stealth_next(jsonb, int) from public, anon, authenticated;

-- act: me 보기 · start 시작 · win 끝냄. key = 's1'~'s10' 또는 주문 이름 · n = 가져온 마릿수 (start에서는 지난 판에 낚아 올린 마릿수) · star = 신선도 별 1~3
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
    -- 지난 판에 낚아 올린 만큼만 새로 뽑음. 한 마리에 5초보다 빨리 낚았다는 말은 안 믿음
    r.pend := pingpong__stealth_next(r.pend, case when jsonb_array_length(r.run) = 5 and r.started_at is not null then least(greatest(coalesce(p_n, 0), 0), 5, floor(extract(epoch from clock_timestamp() - r.started_at) / 5)::int) else 0 end);
    r.run := case when ep = 9 then '["st_sunja"]'::jsonb when need > 0 then r.pend else '[]'::jsonb end;
    update pingpong_stealth set cur = p_key, run = r.run, pend = r.pend, started_at = clock_timestamp() where player_id = pl.id;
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
      r.jobs := r.jobs + 1; r.earned := r.earned + c; r.best := greatest(r.best, c);
    end if;
    if jsonb_array_length(r.run) = 5 then r.pend := pingpong__stealth_next(r.pend, p_n); end if;
    update pingpong_stealth set pend = r.pend, stars = r.stars, orders = r.orders, fish = r.fish, jobs = r.jobs, earned = r.earned, best = r.best, cur = null, run = '[]', started_at = null where player_id = pl.id;
    if c > 0 then update pingpong_players set coins = coins + c where id = pl.id; end if;
  end if;

  return json_build_object('status', 'ok', 'stars', r.stars, 'orders', r.orders, 'fish', r.fish, 'jobs', r.jobs, 'best', r.best,
    'gold', (select coalesce(sum(s), 0) = 30 from unnest(r.stars) s), 'run', case when p_act = 'start' then r.run end, 'keep', true,
    'got', json_build_object('coins', c, 'title', ttl, 'item', itm), 'player', (select pingpong__player_json(p) from pingpong_players p where p.id = pl.id));
end $$;
revoke all on function public.pingpong_stealth(text, text, text, int, int) from public;
grant execute on function public.pingpong_stealth(text, text, text, int, int) to anon, authenticated;

select 'ok 196' as done;
