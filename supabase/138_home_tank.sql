-- 준비하시고, 스매시! — 138: 🎒 가방이 물고기를 한 마리씩(cm) 기억 + 🐟 수조에 잡은 물고기 넣기 (🏠 내 집 6-3, docs/dev/home.md · 사용자 확정 12/18)
-- ⚠️ 현행 아님(P-06): pingpong_home_save → 141번 / pingpong_fish_sell_one → 147번 / pingpong_fish_finish → 155번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 137 다음에.
-- ⚠️ 117(또는 86·61)을 나중에 다시 실행했다면 138도 다시 실행 (잡기·바꾸기 함수를 이 파일이 덮어씀)
--
-- 🎒 한 마리씩 크기 (12/18 다시 기획)
--  · 새 표 pingpong_fish_one: 가방 속 물고기 한 마리 = 한 줄(cm·잡은 때). 가방 칸(종류×별)의 n은 그대로 '몇 마리'
--  · 138 전에 잡은 물고기는 줄이 없음 → '크기 모름' (= 칸의 n − 줄 수)
--  · 가방에서 저절로 빠질 때(모두 팔기 한도·꽉 찬 가방 바꾸기·고양이 밥·칸 비우기) 트리거가 정리:
--      '크기 모름'이 먼저 빠지고, 그다음 그 칸의 가운데 크기부터 (가장 큰 것·가장 작은 것이 마지막까지 남음)
--  · 잡기(117 것)·바꾸기(61 것)를 옮겨 와서 cm 줄을 넣는 줄만 더함 (-- 138)
--  · pingpong__fish_bag_json: 칸마다 one = [{i, cm, at}] (큰 것부터)
--  · pingpong_fish_sell_one(p_token, p_id, p_fish, p_q): 한 마리만 골라 팔기 (p_id = 그 물고기 · 없으면 그 칸의 '크기 모름' 1마리)
--      하루 한도·🛒 시세 기록·🐟 붕어빵 보너스는 모두 팔기와 같게 → ok | capped | no_fish | no_session
--
-- 🐟 수조
--  · 가구 표에 🐠 큰 수조(tankBig) 2,000 (src/games/home/rules.js FURN_PRICE와 같게)
--  · 수조 한 개에 작은 수조 1마리 · 큰 수조 3마리 (rules.js TANK_CAP, 12/18 사용자 — 전: 3·8)
--  · 가방에서 넣으면 가방에서 빠짐(= 팔 수 없음) · 다시 가방으로는 못 뺌 · 빼면 '놓아주기'만(코인 없음, 사용자 R7)
--  · 수조마다 번호 n(같은 종류끼리 1부터)을 layout에 저장 — 물고기는 (종류, 번호)에 삶
--      → 이사(가구 비움)·수조를 잠깐 넣어 두어도 물고기는 그대로, 같은 번호 수조를 다시 놓으면 돌아옴
--  · pingpong_home_save: 137과 같음 + 수조 줄의 n (없거나 겹치면 빈 번호를 줌)
--
--  pingpong_home_tank(p_token, p_op, p_kind, p_n, p_fish, p_q, p_id)
--    p_op = 'list'                         → ok(fish: [{id, k, n, f, q, cm, c(잡은 때), top(👑 내 최고), wk(🏆 이번 주 순위)}])
--    p_op = 'put'  (p_kind, p_n, p_id | p_fish·p_q) → ok(fish, bag) | no_tank | full(max) | no_fish | bad | no_session
--    p_op = 'free' (p_id)                  → ok(fish) | no_fish | no_session
--    put: p_id = 가방 속 그 물고기(cm 함께 옮김) · 없으면 p_fish·p_q 칸의 '크기 모름' 1마리

-- ───────── 🎒 한 마리씩 ─────────
create table if not exists public.pingpong_fish_one (
  id         bigserial primary key,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  fish_id    text not null references public.pingpong_fish(id),
  q          smallint not null check (q between 0 and 3),
  cm         numeric(5, 1) not null,
  at         timestamptz not null default now()
);
create index if not exists pingpong_fish_one_cell on public.pingpong_fish_one(player_id, fish_id, q);
alter table public.pingpong_fish_one enable row level security;
revoke all on public.pingpong_fish_one from anon, authenticated;

-- 칸의 n이 줄면 남는 줄을 정리: 크기 모름 먼저(= 줄은 그대로), 그다음 가운데 크기부터
create or replace function public.pingpong__fish_one_trim() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_n int; v_rows int; v_mid float8;
begin
  v_n := case when tg_op = 'DELETE' then 0 else greatest(0, new.n) end;
  select count(*), percentile_cont(0.5) within group (order by cm) into v_rows, v_mid
    from pingpong_fish_one where player_id = old.player_id and fish_id = old.fish_id and q = old.q;
  if v_rows > v_n then
    delete from pingpong_fish_one where id in (
      select id from pingpong_fish_one where player_id = old.player_id and fish_id = old.fish_id and q = old.q
       order by abs(cm - v_mid), id desc limit v_rows - v_n);
  end if;
  return null;
end $$;
revoke all on function public.pingpong__fish_one_trim() from public, anon, authenticated;
drop trigger if exists pingpong_fish_bag_one on public.pingpong_fish_bag;
create trigger pingpong_fish_bag_one after update of n or delete on public.pingpong_fish_bag
  for each row execute function public.pingpong__fish_one_trim();

create or replace function public.pingpong__fish_bag_json(p_player uuid) returns json
language sql stable set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', b.fish_id, 'q', b.q, 'n', b.n,
           'one', (select coalesce(json_agg(json_build_object('i', o.id, 'cm', o.cm, 'at', o.at) order by o.cm desc, o.id), '[]'::json)
                     from pingpong_fish_one o where o.player_id = b.player_id and o.fish_id = b.fish_id and o.q = b.q))
         order by b.fish_id, b.q desc), '[]'::json)
    from pingpong_fish_bag b where b.player_id = p_player and b.n > 0
$$;
revoke all on function public.pingpong__fish_bag_json(uuid) from public, anon, authenticated;

-- ───────── 낚시 잡기 (117 그대로 + -- 138 줄) ─────────
create or replace function public.pingpong_fish_finish(p_token text, p_cast text, p_ok boolean, p_perfect boolean, p_q int default 1) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c jsonb; v_kind text; v_item text; v_grade text; v_cm numeric(5, 1); v_s numeric(5, 1);
  stage text; min_sec int; el float8;
  base int := 0; brk int := 0; brk_pct int := 50; total int;
  dx pingpong_fish_dex; v_first boolean := false; v_rec boolean := false; v_pieces int := 0;
  run int; ok text[] := array[]::text[]; fresh text[];
  nfish int; njunk int; nfish_base int; njunk_base int;
  v_bagn int := 0; v_bagged boolean := false; v_sold boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date; used int; v_capped boolean := false;
  v_swap json; v_cheap record; v_inp int;
  v_dn int; v_nx int;
  v_q smallint := least(3, greatest(0, coalesce(p_q, 1)));
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 86: 동시 잡기 중복 방지 (행 잠금)
  c := pl.fish_cast;
  if c is null or c->>'id' is distinct from p_cast then return json_build_object('status', 'no_cast'); end if;
  update pingpong_players set fish_cast = null, fish_swap = null where id = pl.id;
  v_kind := c->>'kind'; v_item := c->>'item'; v_grade := c->>'grade'; v_cm := (c->>'cm')::numeric;
  v_s := coalesce((c->>'s')::numeric, v_cm);
  run := coalesce((pl.ach_n->>'fish_pr')::int, 0);
  if not coalesce(p_ok, false) then
    update pingpong_players set ach_n = ach_n || jsonb_build_object('fish_pr', 0) where id = pl.id returning * into pl;
    return json_build_object('status', 'ok', 'caught', false, 'player', pingpong__player_json(pl));
  end if;
  stage := case when v_kind = 'junk' then 'junk' else v_grade end;
  min_sec := case stage when 'junk' then 4 when 'common' then 6 else 11 end;
  el := extract(epoch from clock_timestamp()) - (c->>'at')::float8;
  if el < min_sec then return json_build_object('status', 'too_fast'); end if;

  if v_kind = 'fish' then
    select coalesce(sum(n), 0) into v_bagn from pingpong_fish_bag where player_id = pl.id;
    if v_bagn < 30 then
      insert into pingpong_fish_bag(player_id, fish_id, q, n) values (pl.id, v_item, v_q, 1)
        on conflict (player_id, fish_id, q) do update set n = pingpong_fish_bag.n + 1;
      insert into pingpong_fish_one(player_id, fish_id, q, cm) values (pl.id, v_item, v_q, v_cm);   -- 138 한 마리씩 크기
      v_bagged := true; v_bagn := v_bagn + 1;
    else
      base := pingpong__fish_qprice(v_item, now(), v_q) / 10;
      used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
      if used + base > 1000 then base := 0; v_capped := true;
        v_inp := pingpong__fish_qprice(v_item, now(), v_q);
        select b.fish_id, b.q, pingpong__fish_qprice(b.fish_id, now(), b.q) as p into v_cheap
          from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0
          order by 3, b.fish_id collate "C", b.q limit 1;
        if found and v_cheap.p < v_inp then
          update pingpong_players set fish_swap = jsonb_build_object('item', v_item, 'q', v_q, 'cm', v_cm, 'cast', c->>'id', 'at', extract(epoch from now())) where id = pl.id;
          v_swap := json_build_object('id', v_cheap.fish_id, 'q', v_cheap.q, 'p', v_cheap.p, 'p_in', v_inp);
        end if;
      else
        v_sold := true;
        update pingpong_players set fish_day = today, fish_day_coins = used + base where id = pl.id;
        perform pingpong__fish_sold_add(pl.id, v_item, 1);
      end if;
    end if;
  end if;
  total := base + brk;

  if v_kind = 'paddle' then
    if exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = v_item) then v_pieces := 30;
    else insert into pingpong_inventory(player_id, item_id) values (pl.id, v_item) on conflict do nothing; end if;
  else
    select * into dx from pingpong_fish_dex where player_id = pl.id and fish_id = v_item;
    v_first := not found;
    v_rec := v_kind = 'fish' and (v_first or v_cm > dx.best);
    insert into pingpong_fish_dex(player_id, fish_id, n, best, best_at) values (pl.id, v_item, 1, v_cm, case when v_kind = 'fish' then now() end)
      on conflict (player_id, fish_id) do update set n = pingpong_fish_dex.n + 1,
        best = greatest(pingpong_fish_dex.best, excluded.best),
        best_at = case when excluded.best > pingpong_fish_dex.best then now() else pingpong_fish_dex.best_at end;
    if v_kind = 'fish' then insert into pingpong_fish_log(player_id, fish_id, cm, score) values (pl.id, v_item, v_cm, v_s); end if;
    if v_kind = 'fish' then
      select case when p.fish_day = today then p.fish_day_n else 0 end,
             case when p.fish_luck->>'d' = today::text then (p.fish_luck->>'next')::int end
        into v_dn, v_nx from pingpong_players p where id = pl.id;
      update pingpong_players set fish_day = today, fish_day_n = v_dn + 1 where id = pl.id;
      if v_nx is not null and v_dn >= v_nx then
        while v_nx <= v_dn loop v_nx := v_nx + pingpong__fish_luck_gap(); end loop;
        update pingpong_players set fish_luck = jsonb_build_object('d', today, 'next', v_nx) where id = pl.id;
      end if;
    end if;
  end if;
  run := case when coalesce(p_perfect, false) then run + 1 else 0 end;
  update pingpong_players set coins = coins + total, pieces = pingpong_players.pieces + v_pieces,
         ach_n = ach_n || jsonb_build_object('fish_pr', run)
    where id = pl.id returning * into pl;

  select count(*) filter (where f.kind = 'fish'),
         count(*) filter (where f.kind = 'fish' and coalesce(f.cond, '') <> 'xmas'),
         count(*) filter (where f.kind = 'junk' and coalesce(f.cond, '') <> 'xmas')
    into nfish, nfish_base, njunk_base
    from pingpong_fish_dex x join pingpong_fish f on f.id = x.fish_id where x.player_id = pl.id;
  if nfish >= 10 then ok := ok || 'fish10'::text; end if;
  if nfish_base >= (select count(*) from pingpong_fish where kind = 'fish' and coalesce(cond, '') <> 'xmas') then ok := ok || 'fish_all'::text; end if;
  if njunk_base >= (select count(*) from pingpong_fish where kind = 'junk' and coalesce(cond, '') <> 'xmas') then ok := ok || 'junk_all'::text; end if;
  if v_item = 'baguette' then ok := ok || 'fish_bread'::text; end if;
  if v_kind = 'fish' and v_s >= 88 then ok := ok || 'fish_big'::text; end if;
  if v_kind = 'fish' and v_grade = 'legend' then ok := ok || 'fish_legend'::text; end if;
  if v_kind = 'fish' and v_item = 'xm_dev' then ok := ok || 'fish_dev'::text; end if;   -- 117
  if run >= 10 then ok := ok || 'fish_perf10'::text; end if;
  fresh := pingpong__ach_grant(pl.id, ok);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'caught', true, 'cast', c - 'at', 'q', case when v_kind = 'fish' then v_q end, 'coins', total, 'bonus', least(brk, total), 'bonus_pct', brk_pct,
    'capped', v_capped, 'day_coins', (select case when fish_day = today then fish_day_coins else 0 end from pingpong_players where id = pl.id), 'day_cap', 1000, 'bagged', v_bagged, 'sold', v_sold, 'bag', pingpong__fish_bag_json(pl.id), 'first', v_first, 'rec', v_rec, 'best', greatest(coalesce(dx.best, 0), v_cm), 'big', v_kind = 'fish' and v_s >= 88,
    'pieces', v_pieces, 'swap', v_swap,
    'new', coalesce((select json_agg(json_build_object('id', x.id, 'coins', case x.grade when 1 then 20 when 2 then 50 else 150 end))
                     from pingpong_ach x where x.id = any(fresh)), '[]'::json),
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_finish(text, text, boolean, boolean, int) from public;
grant execute on function public.pingpong_fish_finish(text, text, boolean, boolean, int) to anon, authenticated;

-- ───────── 🎒 꽉 찬 가방 바꾸기 (61 그대로 + -- 138 줄) ─────────
create or replace function public.pingpong_fish_swap(p_token text, p_yes boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s jsonb; v_item text; v_q smallint; v_p int; v_bagn int; r record; v_out json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  s := pl.fish_swap;
  update pingpong_players set fish_swap = null where id = pl.id;
  -- 기다림이 없거나, 이미 다음 낚싯대를 던졌거나, 10분이 지났으면 그냥 놓아준 것으로
  if s is null or pl.fish_cast is not null or extract(epoch from now()) - (s->>'at')::float8 > 600 then
    return json_build_object('status', 'none', 'bag', pingpong__fish_bag_json(pl.id));
  end if;
  if not coalesce(p_yes, false) then return json_build_object('status', 'ok', 'kept', false, 'bag', pingpong__fish_bag_json(pl.id)); end if;
  v_item := s->>'item'; v_q := (s->>'q')::smallint;
  v_p := pingpong__fish_qprice(v_item, now(), v_q);
  select coalesce(sum(n), 0) into v_bagn from pingpong_fish_bag where player_id = pl.id;
  if v_bagn >= 30 then
    select b.fish_id, b.q, pingpong__fish_qprice(b.fish_id, now(), b.q) as p into r
      from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0
      order by 3, b.fish_id collate "C", b.q limit 1;
    if r.p >= v_p then -- 그사이 시세가 바뀌어 더 싸졌으면 안 바꿈
      return json_build_object('status', 'not_cheaper', 'bag', pingpong__fish_bag_json(pl.id));
    end if;
    update pingpong_fish_bag set n = n - 1 where player_id = pl.id and fish_id = r.fish_id and q = r.q;
    delete from pingpong_fish_bag where player_id = pl.id and n <= 0;
    v_out := json_build_object('id', r.fish_id, 'q', r.q);
  end if; -- (그사이 고양이 밥으로 자리가 났으면 그냥 넣음)
  insert into pingpong_fish_bag(player_id, fish_id, q, n) values (pl.id, v_item, v_q, 1)
    on conflict (player_id, fish_id, q) do update set n = pingpong_fish_bag.n + 1;
  if jsonb_typeof(s->'cm') = 'number' then   -- 138 한 마리씩 크기 (138 전에 물어본 것은 '크기 모름')
    insert into pingpong_fish_one(player_id, fish_id, q, cm) values (pl.id, v_item, v_q, (s->>'cm')::numeric);
  end if;
  return json_build_object('status', 'ok', 'kept', true, 'out', v_out,
    'bag', pingpong__fish_bag_json(pl.id));
end $$;
revoke all on function public.pingpong_fish_swap(text, boolean) from public;
grant execute on function public.pingpong_fish_swap(text, boolean) to anon, authenticated;

-- ───────── 🍣 한 마리만 골라 팔기 ─────────
create or replace function public.pingpong_fish_sell_one(p_token text, p_id bigint default null, p_fish text default null, p_q int default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date; used int;
  o pingpong_fish_one; v_fish text; v_q smallint; v_cnt int; v_rows int; v_p int; v_coins int; fp int; fb int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
  if p_id is not null then
    select * into o from pingpong_fish_one where id = p_id and player_id = pl.id;
    if o.id is null then return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id)); end if;
    v_fish := o.fish_id; v_q := o.q;
  else
    if p_fish is null or p_q is null or p_q < 0 or p_q > 3 then return json_build_object('status', 'bad'); end if;
    v_fish := p_fish; v_q := p_q;
  end if;
  select n into v_cnt from pingpong_fish_bag where player_id = pl.id and fish_id = v_fish and q = v_q;
  select count(*) into v_rows from pingpong_fish_one where player_id = pl.id and fish_id = v_fish and q = v_q;
  if coalesce(v_cnt, 0) <= 0 or (p_id is null and v_cnt <= v_rows) then
    return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id));
  end if;
  v_p := pingpong__fish_qprice(v_fish, now(), v_q);
  v_coins := floor(v_p / 10.0);
  if v_p <= 0 or used + v_coins > 1000 then
    return json_build_object('status', 'capped', 'bag', pingpong__fish_bag_json(pl.id), 'day_coins', used, 'day_cap', 1000);
  end if;
  if p_id is not null then delete from pingpong_fish_one where id = p_id; end if;   -- 먼저 지워야 트리거가 다른 것을 안 건드림
  update pingpong_fish_bag set n = n - 1 where player_id = pl.id and fish_id = v_fish and q = v_q;
  delete from pingpong_fish_bag where player_id = pl.id and n <= 0;
  perform pingpong__fish_sold_add(pl.id, v_fish, 1);
  fp := pingpong__food_pct(pl.food, pl.food_until, 'fish', now(), false);
  if fp > 0 then fb := least((v_coins * fp + 99) / 100, greatest(0, 1000 - used - v_coins)); end if;
  v_coins := v_coins + fb;
  update pingpong_players set coins = coins + v_coins, fish_day = today, fish_day_coins = used + v_coins where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', v_coins, 'food', case when fb > 0 then pl.food end, 'food_coins', fb, 'food_pct', fp,
    'sold', json_build_array(json_build_object('id', v_fish, 'q', v_q, 'n', 1, 'price', v_p, 'cm', o.cm)), 'kept', 0,
    'day_coins', used + v_coins, 'day_cap', 1000, 'bag', pingpong__fish_bag_json(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_sell_one(text, bigint, text, int) from public;
grant execute on function public.pingpong_fish_sell_one(text, bigint, text, int) to anon, authenticated;

-- ───────── 🐟 수조 ─────────
insert into public.pingpong_furniture(id, price, sort) values ('tankBig', 2000, 73)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

create table if not exists public.pingpong_home_fish (
  id         bigserial primary key,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  kind       text not null check (kind in ('tank', 'tankBig')),
  n          int not null check (n between 1 and 40),
  fish_id    text not null references public.pingpong_fish(id),
  q          int not null default 1 check (q between 0 and 3),
  cm         numeric(5, 1),          -- 크기 (가방에서 '크기 모름'이던 것은 null)
  caught     timestamptz,            -- 잡은 때 (명패)
  at         timestamptz not null default now()
);
alter table public.pingpong_home_fish add column if not exists cm numeric(5, 1);
alter table public.pingpong_home_fish add column if not exists caught timestamptz;
create index if not exists pingpong_home_fish_player on public.pingpong_home_fish(player_id, kind, n);
alter table public.pingpong_home_fish enable row level security;
revoke all on public.pingpong_home_fish from anon, authenticated;

create or replace function public.pingpong_home_save(p_token text, p_layout jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  h pingpong_home;
  v_max int := 40;   -- 한 집 가구 상한 (rules.js FURN_MAX와 같게)
  b int[];
  e jsonb;
  v_f text; v_x int; v_z int; v_r int; v_t int;
  v_out jsonb := '[]'::jsonb;
  v_need jsonb := '{}'::jsonb;
  k text;
  v_p jsonb; v_pi jsonb; v_pid text;
  v_n int; v_used jsonb := '{}'::jsonb; v_fix jsonb := '[]'::jsonb; v_i int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_layout is null or jsonb_typeof(p_layout) <> 'array' or octet_length(p_layout::text) > 8000 then return json_build_object('status', 'bad'); end if;
  select * into h from pingpong_home where player_id = pl.id for update;
  if h.house is null then return json_build_object('status', 'no_house'); end if;
  if jsonb_array_length(p_layout) > v_max then return json_build_object('status', 'too_many', 'max', v_max); end if;
  b := pingpong__house_box(h.house);
  if b is null then return json_build_object('status', 'bad'); end if;
  for e in select value from jsonb_array_elements(p_layout) loop
    if jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e->'f') <> 'string' or jsonb_typeof(e->'x') <> 'number' or jsonb_typeof(e->'z') <> 'number'
       or coalesce(jsonb_typeof(e->'r'), 'number') <> 'number' or coalesce(jsonb_typeof(e->'t'), 'number') <> 'number' then
      return json_build_object('status', 'bad');
    end if;
    v_f := e->>'f';
    if pingpong__furn_pack(v_f) is not null or pingpong__is_surface(v_f) or not exists(select 1 from pingpong_furniture where id = v_f) then return json_build_object('status', 'bad'); end if;
    -- 정수만 (1.5 같은 값은 bad)
    if (e->>'x')::numeric <> trunc((e->>'x')::numeric) or (e->>'z')::numeric <> trunc((e->>'z')::numeric)
       or coalesce((e->>'r')::numeric, 0) <> trunc(coalesce((e->>'r')::numeric, 0))
       or abs((e->>'x')::numeric) > 1000 or abs((e->>'z')::numeric) > 1000 or abs(coalesce((e->>'r')::numeric, 0)) > 10 or abs(coalesce((e->>'t')::numeric, 0)) > 10 then
      return json_build_object('status', 'bad');
    end if;
    v_x := (e->>'x')::numeric; v_z := (e->>'z')::numeric;
    v_r := coalesce((e->>'r')::numeric, 0); v_t := case when coalesce((e->>'t')::numeric, 0) = 1 then 1 else 0 end;
    if v_r < 0 or v_r > 3 or v_x < b[1] or v_x > b[3] or v_z < b[2] or v_z > b[4] then return json_build_object('status', 'bad'); end if;
    v_need := jsonb_set(v_need, array[v_f], to_jsonb(coalesce((v_need->>v_f)::int, 0) + 1));
    -- 🏓 탁구채 벽걸이: p = 걸 탁구채 3칸(빈 칸 null) · 가진 탁구채만(기본 빨강은 누구나) · 다른 가구의 p는 버림
    v_p := null;
    if v_f = 'paddleRack' and e ? 'p' and jsonb_typeof(e->'p') <> 'null' then
      if jsonb_typeof(e->'p') <> 'array' or jsonb_array_length(e->'p') > 3 then return json_build_object('status', 'bad'); end if;
      v_p := '[]'::jsonb;
      for v_pi in select value from jsonb_array_elements(e->'p') loop
        if jsonb_typeof(v_pi) = 'null' then v_p := v_p || jsonb_build_array(null); continue; end if;
        if jsonb_typeof(v_pi) <> 'string' then return json_build_object('status', 'bad'); end if;
        v_pid := v_pi #>> '{}';
        if v_pid not like 'paddle\_%' or length(v_pid) > 40 then return json_build_object('status', 'bad'); end if;
        if v_pid <> 'paddle_red' and not exists(select 1 from pingpong_inventory where player_id = pl.id and item_id = v_pid) then
          return json_build_object('status', 'not_owned', 'f', v_pid);
        end if;
        v_p := v_p || jsonb_build_array(v_pid);
      end loop;
    end if;
    -- 🐟 138 수조 번호 n (같은 종류끼리 1부터, 겹치거나 없으면 아래에서 빈 번호를 줌)
    v_n := null;
    if v_f in ('tank', 'tankBig') and jsonb_typeof(e->'n') = 'number' and (e->>'n')::numeric = trunc((e->>'n')::numeric)
       and (e->>'n')::numeric between 1 and 40 and not coalesce(v_used->v_f, '[]'::jsonb) @> to_jsonb((e->>'n')::int) then
      v_n := (e->>'n')::int;
      v_used := jsonb_set(v_used, array[v_f], coalesce(v_used->v_f, '[]'::jsonb) || to_jsonb(v_n));
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('f', v_f, 'x', v_x, 'z', v_z, 'r', v_r, 't', v_t)
      || case when v_p is null then '{}'::jsonb else jsonb_build_object('p', v_p) end
      || case when v_n is null then '{}'::jsonb else jsonb_build_object('n', v_n) end);
  end loop;
  -- 번호 없는 수조에 빈 번호 (작은 것부터)
  for e in select value from jsonb_array_elements(v_out) loop
    if e->>'f' in ('tank', 'tankBig') and not e ? 'n' then
      v_i := 1;
      while coalesce(v_used->(e->>'f'), '[]'::jsonb) @> to_jsonb(v_i) loop v_i := v_i + 1; end loop;
      v_used := jsonb_set(v_used, array[e->>'f'], coalesce(v_used->(e->>'f'), '[]'::jsonb) || to_jsonb(v_i));
      e := e || jsonb_build_object('n', v_i);
    end if;
    v_fix := v_fix || jsonb_build_array(e);
  end loop;
  v_out := v_fix;
  -- 가구마다 가진 개수 안인지
  for k in select jsonb_object_keys(v_need) loop
    if (v_need->>k)::int > coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = k), 0) then
      return json_build_object('status', 'not_owned', 'f', k);
    end if;
  end loop;
  update pingpong_home set layout = v_out, lver = lver + 1, updated_at = now() where player_id = pl.id returning * into h;
  return json_build_object('status', 'ok', 'layout', h.layout, 'lver', h.lver);
end $$;

revoke all on function public.pingpong_home_save(text, jsonb) from public;
grant execute on function public.pingpong_home_save(text, jsonb) to anon, authenticated;


-- 수조 물고기 목록 · 명패용: top = 그 물고기 종류의 내 최고 기록(도감)과 같음 · wk = 이번 주에 잡았으면 이번 주 월척 순위(월척 랭킹처럼 cm로)
create or replace function public.pingpong__home_fish_json(p_player uuid) returns json
language sql stable set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', h.id, 'k', h.kind, 'n', h.n, 'f', h.fish_id, 'q', h.q, 'cm', h.cm, 'c', h.caught,
           'top', h.cm is not null and h.cm >= coalesce((select d.best from pingpong_fish_dex d where d.player_id = h.player_id and d.fish_id = h.fish_id), 0),
           'wk', case when h.cm is not null and h.caught >= pingpong__fish_week_start()
                      then 1 + (select count(*) from pingpong_fish_log l where l.at >= pingpong__fish_week_start() and l.cm > h.cm)::int end)
         order by h.id), '[]'::json)
    from pingpong_home_fish h where h.player_id = p_player
$$;
revoke all on function public.pingpong__home_fish_json(uuid) from public, anon, authenticated;

create or replace function public.pingpong_home_tank(p_token text, p_op text, p_kind text default null, p_n int default null,
  p_fish text default null, p_q int default null, p_id bigint default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  h pingpong_home;
  v_max int; v_cnt int; v_left int; v_rows int;
  o pingpong_fish_one; v_fish text; v_q int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_op = 'list' then
    return json_build_object('status', 'ok', 'fish', pingpong__home_fish_json(pl.id));
  elsif p_op = 'put' then
    v_max := case p_kind when 'tank' then 1 when 'tankBig' then 3 end;
    if v_max is null or p_n is null then return json_build_object('status', 'bad'); end if;
    if p_id is null and (p_fish is null or p_q is null or p_q < 0 or p_q > 3) then return json_build_object('status', 'bad'); end if;
    select * into h from pingpong_home where player_id = pl.id for update;
    -- 저장된 집에 그 수조(종류·번호)가 놓여 있어야
    if h.house is null or not exists(select 1 from jsonb_array_elements(h.layout) e where e->>'f' = p_kind and (e->>'n')::int = p_n) then
      return json_build_object('status', 'no_tank');
    end if;
    select count(*) into v_cnt from pingpong_home_fish where player_id = pl.id and kind = p_kind and n = p_n;
    if v_cnt >= v_max then return json_build_object('status', 'full', 'max', v_max); end if;
    -- p_id = 가방 속 그 물고기 · 없으면 그 칸의 '크기 모름' 1마리
    if p_id is not null then
      select * into o from pingpong_fish_one where id = p_id and player_id = pl.id;
      if o.id is null then return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id)); end if;
      v_fish := o.fish_id; v_q := o.q;
    else
      v_fish := p_fish; v_q := p_q;
      select count(*) into v_rows from pingpong_fish_one where player_id = pl.id and fish_id = v_fish and q = v_q;
      if coalesce((select n from pingpong_fish_bag where player_id = pl.id and fish_id = v_fish and q = v_q), 0) <= v_rows then
        return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id));
      end if;
    end if;
    if p_id is not null then delete from pingpong_fish_one where id = p_id; end if;   -- 먼저 지워야 트리거가 다른 것을 안 건드림
    update pingpong_fish_bag set n = n - 1 where player_id = pl.id and fish_id = v_fish and q = v_q and n > 0 returning n into v_left;
    if v_left is null then return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id)); end if;
    delete from pingpong_fish_bag where player_id = pl.id and n <= 0;
    insert into pingpong_home_fish(player_id, kind, n, fish_id, q, cm, caught) values (pl.id, p_kind, p_n, v_fish, v_q, o.cm, o.at);
    return json_build_object('status', 'ok', 'fish', pingpong__home_fish_json(pl.id), 'bag', pingpong__fish_bag_json(pl.id));
  elsif p_op = 'free' then
    delete from pingpong_home_fish where id = p_id and player_id = pl.id;
    if not found then return json_build_object('status', 'no_fish', 'fish', pingpong__home_fish_json(pl.id)); end if;
    return json_build_object('status', 'ok', 'fish', pingpong__home_fish_json(pl.id));
  end if;
  return json_build_object('status', 'bad');
end $$;
revoke all on function public.pingpong_home_tank(text, text, text, int, text, int, bigint) from public;
grant execute on function public.pingpong_home_tank(text, text, text, int, text, int, bigint) to anon, authenticated;
-- 확인: 아래 줄 → 1 (큰 수조가 들어감)
select count(*) from public.pingpong_furniture where id = 'tankBig';
