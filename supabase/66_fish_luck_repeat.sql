-- 준비하시고, 스매시! — 66: 🍀 오늘의 행운을 '잡은' 물고기로 세기 + 10~19마리마다 반복 (docs/dev/fishing.md 6장, 12/3 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong_fish_cast → 117번 / pingpong_fish_finish → 155번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (65 다음에)
--
--  · 행운 = 크기 주사위 2번(큰 쪽). 오늘(한국 날짜, 00시에 바뀜) '잡은' 물고기 첫 3마리 + 그 뒤 10~19마리 중 무작위 간격마다 1번씩 반복
--    예: 1·2·3번째 → (간격 14) 17번째 → (간격 11) 28번째 → … 놓친 물고기는 안 셈 → 행운으로 걸린 걸 놓치면 다음 던지기에 또 행운
--  · fish_day_n = 오늘 '잡은' 물고기 수(전: 던질 때 셈). 다음 행운 번호는 새 칸 fish_luck = { d: 날짜, next: 몇 번째(0부터) }
--  · 바뀐 함수: pingpong_fish_cast(48 + 날짜 칸을 안 건드림) · pingpong_fish_finish(65 + 잡으면 셈)
--  · 초보자 행운(처음 10마리 주사위 3번)·바다 술렁임은 그대로
-- ⚠️ 61·65를 다시 실행하면 잡기 함수가 옛것이 되니 66도 다시. 바꾸면 rules.js LUCK·luckDice·nextLuck, src/localServer.js도 같이.

alter table public.pingpong_players add column if not exists fish_luck jsonb; -- { d: 한국 날짜, next: 다음 반복 행운이 몇 번째 물고기(0부터) }

-- 다음 반복 행운까지 간격: 10~19마리 (rules.js LUCK.gap)
create or replace function public.pingpong__fish_luck_gap() returns int
language sql volatile set search_path = public as $$ select 10 + floor(random() * 10)::int $$;
revoke all on function public.pingpong__fish_luck_gap() from public, anon, authenticated;

-- 던지기: 행운인지 보고 크기를 정하기만 (오늘 수는 안 셈)
create or replace function public.pingpong_fish_cast(p_token text, p_x float8, p_z float8, p_aim float8, p_power float8, p_rain boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  lx float8; lz float8;
  near int; r float8; odds int[];
  v_kind text; v_item text; v_grade text; v_dup boolean := false; v_cm numeric(5, 1) := 0; v_s numeric(5, 1) := 0;
  h int := extract(hour from now() at time zone 'Asia/Seoul');
  today date := (now() at time zone 'Asia/Seoul')::date;
  day_n int; dice int; u float8; v_nx int; -- 66 🍀 다음 행운 번호
  paddles text[] := array['paddle_pan', 'paddle_guitar', 'paddle_keyboard', 'paddle_mouse', 'paddle_phone', 'paddle_duck', 'paddle_hammer'];
  c jsonb;
  v_genre text := pingpong__fish_genre(p_x, p_z); -- 48: 선 자리 장르
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select l.x, l.z into lx, lz from pingpong__fish_land(p_x, p_z, p_aim, p_power) l; -- 36: ㄷ자 선착장
  near := pingpong__fish_near(now(), lx, lz);
  if random() < 0.01 then
    v_kind := 'paddle'; v_grade := 'rare';
    select pid into v_item from unnest(paddles) pid
      where not exists (select 1 from pingpong_inventory v where v.player_id = pl.id and v.item_id = pid) order by random() limit 1;
    if v_item is null then v_dup := true; v_item := paddles[1 + floor(random() * 7)::int]; end if;
  else
    odds := case near when 2 then array[25, 55, 20] when 1 then array[45, 43, 12] else array[72, 25, 3] end;
    r := random() * 100;
    if r < odds[1] then
      v_grade := 'common';
      v_kind := case when random() < 0.13 then 'junk' else 'fish' end;
      if v_kind = 'junk' then
        select f.id into v_item from pingpong_fish f where f.kind = 'junk' and f.grade = 'common' order by random() limit 1;
      else
        v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.kind = 'fish' and f.grade = 'common'), v_genre);
      end if;
    elsif r < odds[1] + odds[2] then
      v_grade := 'rare'; v_kind := 'fish';
      if random() < 0.4 then
        v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.cond is not null
          and ((f.cond = 'break' and pingpong__is_break(now())) or (f.cond = 'night' and (h >= 19 or h < 6)) or (f.cond = 'rain' and coalesce(p_rain, false)))), v_genre);
      end if;
      if v_item is null then v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.kind = 'fish' and f.grade = 'rare' and f.cond is null), v_genre); end if;
    else
      v_grade := 'legend'; v_kind := 'fish';
      select f.id into v_item from pingpong_fish f where f.grade = 'legend' order by random() limit 1;
    end if;
    if v_kind = 'fish' then -- 34: 행운 주사위 → 점수 → 그 물고기 cm
      day_n := case when pl.fish_day = today then pl.fish_day_n else 0 end; -- 오늘 '잡은' 물고기 수 (66: 잡을 때 셈)
      v_nx := case when pl.fish_luck->>'d' = today::text then (pl.fish_luck->>'next')::int end;
      if v_nx is null then -- 오늘 처음: 첫 3마리(0·1·2번째) 뒤 10~19마리 지나서 첫 반복 행운
        v_nx := 2 + pingpong__fish_luck_gap();
        update pingpong_players set fish_luck = jsonb_build_object('d', today, 'next', v_nx) where id = pl.id;
      end if;
      -- 66: 행운이면 '오늘 첫 3마리'와 같게(주사위 2번) — __fish_dice는 두 번째 값이 3 미만이면 행운으로 봄
      dice := pingpong__fish_dice(pl.id, case when day_n < 3 or day_n = v_nx then 0 else 3 end);
      select max(random()) into u from generate_series(1, dice);
      v_s := round(pingpong__fish_cm(u)::numeric, 1);
      v_cm := round(v_s * (select f.base_cm from pingpong_fish f where f.id = v_item) / 50.0, 1);
    end if;
  end if;
  c := jsonb_build_object('id', md5(random()::text || clock_timestamp()::text), 'kind', v_kind, 'item', v_item, 'grade', v_grade,
                          'cm', v_cm, 's', v_s, 'dup', v_dup, 'near', near, 'at', extract(epoch from clock_timestamp()));
  update pingpong_players set fish_cast = c where id = pl.id;
  return json_build_object('status', 'ok', 'cast', c - 'at');
end $$;
revoke all on function public.pingpong_fish_cast(text, float8, float8, float8, float8, boolean) from public;
grant execute on function public.pingpong_fish_cast(text, float8, float8, float8, float8, boolean) to anon, authenticated;

-- 잡기: 물고기를 잡으면 오늘 수 +1, 반복 행운을 썼으면 다음 번호
create or replace function public.pingpong_fish_finish(p_token text, p_cast text, p_ok boolean, p_perfect boolean, p_q int default 1) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c jsonb; v_kind text; v_item text; v_grade text; v_cm numeric(5, 1); v_s numeric(5, 1);
  stage text; min_sec int; el float8;
  base int := 0; brk int := 0; brk_pct int := 50; total int; 
  st record; dx pingpong_fish_dex; v_first boolean := false; v_rec boolean := false; v_pieces int := 0;
  run int; ok text[] := array[]::text[]; fresh text[];
  nfish int; njunk int; v_bagn int := 0; v_bagged boolean := false; v_sold boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date; used int; v_capped boolean := false;
  v_swap json; v_cheap record; v_inp int; -- 61 🎒 바꿔 넣기 물어보기
  v_dn int; v_nx int; -- 66 🍀 오늘 잡은 수 · 다음 행운 번호
  v_q smallint := least(3, greatest(0, coalesce(p_q, 1))); -- 별은 브라우저가 알려 줌 → 범위만 자름(배율 차이가 작고 하루 한도 1000)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  c := pl.fish_cast;
  if c is null or c->>'id' is distinct from p_cast then return json_build_object('status', 'no_cast'); end if;
  update pingpong_players set fish_cast = null, fish_swap = null where id = pl.id; -- 한 번만 (61: 지난번 물어보던 것은 놓아줌)
  v_kind := c->>'kind'; v_item := c->>'item'; v_grade := c->>'grade'; v_cm := (c->>'cm')::numeric;
  v_s := coalesce((c->>'s')::numeric, v_cm); -- 34 전에 던진 것은 cm = 점수
  run := coalesce((pl.ach_n->>'fish_pr')::int, 0);
  if not coalesce(p_ok, false) then
    update pingpong_players set ach_n = ach_n || jsonb_build_object('fish_pr', 0) where id = pl.id returning * into pl;
    return json_build_object('status', 'ok', 'caught', false, 'player', pingpong__player_json(pl));
  end if;
  stage := case when v_kind = 'junk' then 'junk' else v_grade end;
  min_sec := case stage when 'junk' then 4 when 'common' then 6 else 11 end; -- 65: 전설도 희귀와 같은 11초
  el := extract(epoch from clock_timestamp()) - (c->>'at')::float8;
  if el < min_sec then return json_build_object('status', 'too_fast'); end if;

  if v_kind = 'fish' then
    select coalesce(sum(n), 0) into v_bagn from pingpong_fish_bag where player_id = pl.id;
    if v_bagn < 30 then -- 가방에 (market.js BAG_MAX)
      insert into pingpong_fish_bag(player_id, fish_id, q, n) values (pl.id, v_item, v_q, 1)
        on conflict (player_id, fish_id, q) do update set n = pingpong_fish_bag.n + 1;
      v_bagged := true; v_bagn := v_bagn + 1;
    else -- 가방이 꽉 참 → 바로 지금 시세로 (한 마리 값 내림, 쉬는 시간 보너스 없음). 오늘 한도(1000)를 넘으면 못 팔고 놓아줌
      base := pingpong__fish_qprice(v_item, now(), v_q) / 10;
      used := case when pl.fish_day = today then pl.fish_day_coins else 0 end;
      if used + base > 1000 then base := 0; v_capped := true;
        -- 61: 가방에서 가장 싼 칸보다 비싸면 놓아주기 전에 물어봄 (pingpong_fish_swap)
        v_inp := pingpong__fish_qprice(v_item, now(), v_q);
        select b.fish_id, b.q, pingpong__fish_qprice(b.fish_id, now(), b.q) as p into v_cheap
          from pingpong_fish_bag b where b.player_id = pl.id and b.n > 0
          order by 3, b.fish_id collate "C", b.q limit 1;
        if found and v_cheap.p < v_inp then
          update pingpong_players set fish_swap = jsonb_build_object('item', v_item, 'q', v_q, 'cast', c->>'id', 'at', extract(epoch from now())) where id = pl.id;
          v_swap := json_build_object('id', v_cheap.fish_id, 'q', v_cheap.q, 'p', v_cheap.p, 'p_in', v_inp);
        end if;
      else
        v_sold := true;
        update pingpong_players set fish_day = today, fish_day_coins = used + base where id = pl.id;
        perform pingpong__fish_sold_add(pl.id, v_item, 1); -- 44 🛒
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
    if v_kind = 'fish' then -- 66 🍀: 행운은 '잡은' 물고기만 셈 (전엔 던질 때 셈 → 놓쳐도 행운이 없어짐)
      select case when p.fish_day = today then p.fish_day_n else 0 end,
             case when p.fish_luck->>'d' = today::text then (p.fish_luck->>'next')::int end
        into v_dn, v_nx from pingpong_players p where id = pl.id;
      update pingpong_players set fish_day = today, fish_day_n = v_dn + 1 where id = pl.id; -- (날짜가 바뀌면 64 트리거가 판 코인을 0으로)
      if v_nx is not null and v_dn >= v_nx then -- 방금 것이 반복 행운이었음 → 다음 행운은 10~19마리 뒤
        while v_nx <= v_dn loop v_nx := v_nx + pingpong__fish_luck_gap(); end loop;
        update pingpong_players set fish_luck = jsonb_build_object('d', today, 'next', v_nx) where id = pl.id;
      end if;
    end if;
  end if;
  run := case when coalesce(p_perfect, false) then run + 1 else 0 end;
  update pingpong_players set coins = coins + total, pieces = pingpong_players.pieces + v_pieces,
         ach_n = ach_n || jsonb_build_object('fish_pr', run)
    where id = pl.id returning * into pl;

  select count(*) filter (where f.kind = 'fish'), count(*) filter (where f.kind = 'junk') into nfish, njunk
    from pingpong_fish_dex x join pingpong_fish f on f.id = x.fish_id where x.player_id = pl.id;
  if nfish >= 10 then ok := ok || 'fish10'::text; end if;
  if nfish >= (select count(*) from pingpong_fish where kind = 'fish') then ok := ok || 'fish_all'::text; end if;
  if njunk >= (select count(*) from pingpong_fish where kind = 'junk') then ok := ok || 'junk_all'::text; end if;
  if v_item = 'baguette' then ok := ok || 'fish_bread'::text; end if;
  if v_kind = 'fish' and v_s >= 88 then ok := ok || 'fish_big'::text; end if;
  if v_kind = 'fish' and v_grade = 'legend' then ok := ok || 'fish_legend'::text; end if;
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
