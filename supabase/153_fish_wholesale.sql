-- 153 🎒 가방 = 도매가 · 🍣 횟집 = 시세 (docs/dev/fishing/market.md 7장, 사용자 확정 12/23)
-- ⚠️ 현행 아님(P-06): pingpong_fish_wholesale·pingpong_fish_finish → 172번 (고칠 땐 그 번호 파일을)
--  · 도매가 = 기본값의 60%, 늘 같은 값(0.1코인 단위: 일반 30 · 희귀 120 · 전설 240 / 연말 고정가 물고기 36 · 150 · 300)
--    → src/games/fishing/market.js wsPrice와 같게. 시세·소식·별·🛒·간식 보너스와 상관없음. 하루 4000코인 한도는 횟집과 같이 씀
--  · 새 함수 pingpong_fish_wholesale: 가방에서(어디서나) 도매로 팔기
--  · 새 함수 pingpong_fish_finish_ws: 새 화면의 잡기 = 가방이 꽉 차 저절로 팔릴 때 도매가. 표시(pingpong.ws)만 켜고 pingpong_fish_finish를 부름
--  · pingpong_fish_finish는 모양(받는 값) 그대로: 옛 화면(main)이 부르면 전처럼 시세 → main은 그대로
--  · 여러 번 실행해도 됨 · 147 뒤에 실행 (147을 다시 실행하면 꽉 찬 가방만 다시 시세로 → 이 파일을 다시)

-- ───────── 1. 도매가 (0.1코인 단위) ─────────
create or replace function public.pingpong__fish_ws(p_fish text) returns int
language sql stable set search_path = public as $$
  select coalesce((select (case when cond = 'xmas' then case grade when 'common' then 60 when 'rare' then 250 else 500 end
                                else case grade when 'common' then 50 when 'rare' then 200 else 400 end end) * 6 / 10
                     from pingpong_fish where id = p_fish and kind = 'fish'), 0) $$;
revoke all on function public.pingpong__fish_ws(text) from public, anon, authenticated;

-- ───────── 2. 🎒 도매로 팔기 ─────────
-- p_fish = 종류(null = 모두) · p_n = 몇 마리(null = 다). 비싼 종류부터, 같은 종류는 별 적은 것부터(어느 크기가 빠지는지는 138 트리거: 크기 모름 → 가운데 크기)
create or replace function public.pingpong_fish_wholesale(p_token text, p_fish text default null, p_n int default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date; used int; left10 bigint;
  want bigint; t10 bigint := 0; k int; m int; v_kept int := 0; v_any boolean := false; v_coins int; v_sold jsonb := '[]'::jsonb; r record;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_n is not null and p_n < 1 then return json_build_object('status', 'bad'); end if;
  select * into pl from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
  left10 := greatest(0, 4000 - used) * 10;
  want := coalesce(p_n, 1000000);
  for r in select b.fish_id, b.q, b.n, pingpong__fish_ws(b.fish_id) as p
             from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0 and (p_fish is null or b.fish_id = p_fish)
             order by 4 desc, b.fish_id collate "C", b.q loop
    exit when want <= 0;
    v_any := true;
    continue when r.p <= 0;
    m := least(r.n, want);
    k := least(m, floor((left10 - t10)::float8 / r.p)::int);
    if k > 0 then
      update pingpong_fish_bag set n = n - k where player_id = pl.id and fish_id = r.fish_id and q = r.q;
      t10 := t10 + k * r.p;
      v_sold := v_sold || jsonb_build_array(jsonb_build_object('id', r.fish_id, 'q', r.q, 'n', k, 'price', r.p));
    end if;
    v_kept := v_kept + m - k;
    want := want - m;
  end loop;
  if not v_any then return json_build_object('status', 'empty', 'bag', pingpong__fish_bag_json(pl.id), 'day_coins', used, 'day_cap', 4000); end if;
  delete from pingpong_fish_bag where player_id = pl.id and n <= 0;
  if t10 = 0 then return json_build_object('status', 'capped', 'kept', v_kept, 'bag', pingpong__fish_bag_json(pl.id), 'day_coins', used, 'day_cap', 4000); end if;
  v_coins := floor(t10 / 10.0);
  update pingpong_players set coins = coins + v_coins, fish_day = today, fish_day_coins = used + v_coins where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', v_coins, 'sold', v_sold, 'kept', v_kept,
    'day_coins', used + v_coins, 'day_cap', 4000, 'bag', pingpong__fish_bag_json(pl.id), 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_wholesale(text, text, int) from public;
grant execute on function public.pingpong_fish_wholesale(text, text, int) to anon, authenticated;

-- ───────── 3. 🎣 잡기: 꽉 찬 가방 저절로 팔기에 도매가 (147에서 그대로 옮기고 -- 153 줄만 바꿈) ─────────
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
  v_ws boolean := coalesce(current_setting('pingpong.ws', true), '') = '1';   -- 153: pingpong_fish_finish_ws로 불렀나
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
      base := (case when v_ws then pingpong__fish_ws(v_item) else pingpong__fish_qprice(v_item, now(), v_q) end) / 10;   -- 153 도매가
      used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
      if used + base > 4000 then base := 0; v_capped := true;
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
        if not v_ws then perform pingpong__fish_sold_add(pl.id, v_item, 1); end if;   -- 153: 도매는 🛒 팔린 수에 안 셈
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
    'capped', v_capped, 'day_coins', (select case when fish_day = today then fish_day_coins else 0 end from pingpong_players where id = pl.id), 'day_cap', 4000, 'bagged', v_bagged, 'sold', v_sold, 'ws', v_sold and v_ws, 'bag', pingpong__fish_bag_json(pl.id), 'first', v_first, 'rec', v_rec, 'best', greatest(coalesce(dx.best, 0), v_cm), 'big', v_kind = 'fish' and v_s >= 88,
    'pieces', v_pieces, 'swap', v_swap,
    'new', coalesce((select json_agg(json_build_object('id', x.id, 'coins', case x.grade when 1 then 20 when 2 then 50 else 150 end))
                     from pingpong_ach x where x.id = any(fresh)), '[]'::json),
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_fish_finish(text, text, boolean, boolean, int) from public;
grant execute on function public.pingpong_fish_finish(text, text, boolean, boolean, int) to anon, authenticated;

create or replace function public.pingpong_fish_finish_ws(p_token text, p_cast text, p_ok boolean, p_perfect boolean, p_q int default 1) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r json;
begin
  perform set_config('pingpong.ws', '1', true);   -- 이 요청 안에서만
  r := pingpong_fish_finish(p_token, p_cast, p_ok, p_perfect, p_q);
  perform set_config('pingpong.ws', '', true);
  return r;
end $$;
revoke all on function public.pingpong_fish_finish_ws(text, text, boolean, boolean, int) from public;
grant execute on function public.pingpong_fish_finish_ws(text, text, boolean, boolean, int) to anon, authenticated;
