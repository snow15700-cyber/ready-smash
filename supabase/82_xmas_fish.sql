-- 준비하시고, 스매시! — 82: 🎄 연말 4단계(마지막 조각) 낚시 겨울 한정 물고기 6종 · 잡동사니 2종
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_fish_cast → 117번 / pingpong_fish_finish → 158번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. (66·81 다음에)
--
--  · 연말 한정 물고기 6종 + 잡동사니 2종 (cond = 'xmas'):
--    pingpong_items에 pool = 'xmas' 이고 on_sale = true 인 항목이 있을 때만 자동으로 등장!
--    → 오픈 날 `update public.pingpong_items set on_sale = true where pool = 'xmas';` 한 줄로 뽑기·낚시 동시 오픈,
--      종료 날 `on_sale = false` 한 줄로 뽑기·낚시 동시 종료!
--  · 4-5 ④ 안전장치: '도감 완성'(fish_all)·'바다 지킴이'(junk_all) 업적은 cond = 'xmas'를 제외하고 셈
--    (연말 이후 가입자도 영구적으로 깰 수 있게).

-- 0. 물고기 표 cond 검사에 'xmas' 허락 (28_fishing.sql은 break·night·rain만 허락)
alter table public.pingpong_fish drop constraint if exists pingpong_fish_cond_check;
alter table public.pingpong_fish add constraint pingpong_fish_cond_check check (cond in ('break', 'night', 'rain', 'xmas'));

-- 1. 연말 한정 물고기 6종 + 잡동사니 2종 등록
insert into public.pingpong_fish(id, kind, grade, cond, base_cm, genre) values
  ('xm_smelt',   'fish', 'common', 'xmas',  75, 'ballad'),
  ('xm_atka',    'fish', 'common', 'xmas',  90, 'jazz'),
  ('xm_eel',     'fish', 'rare',   'xmas', 115, 'ballad'),
  ('xm_rudolph', 'fish', 'rare',   'xmas', 105, 'rock'),
  ('xm_cod',     'fish', 'rare',   'xmas', 120, 'jazz'),
  ('xm_dev',     'fish', 'legend', 'xmas', 191, null),
  ('xm_sock',    'junk', 'common', 'xmas',   0, null),
  ('xm_giftbox', 'junk', 'common', 'xmas',   0, null)
on conflict (id) do update set kind = excluded.kind, grade = excluded.grade, cond = excluded.cond, base_cm = excluded.base_cm, genre = excluded.genre;

-- 2. 던지기(66 기반): 연말 활성화 시 한정 물고기 6종·잡동사니 2종·크리스마스 전설 탁구채 2종 포함
create or replace function public.pingpong_fish_cast(p_token text, p_x float8, p_z float8, p_aim float8, p_power float8, p_rain boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  lx float8; lz float8;
  near int; r float8; odds int[];
  v_kind text; v_item text; v_grade text; v_dup boolean := false; v_cm numeric(5, 1) := 0; v_s numeric(5, 1) := 0;
  h int := extract(hour from now() at time zone 'Asia/Seoul');
  today date := (now() at time zone 'Asia/Seoul')::date;
  day_n int; dice int; u float8; v_nx int;
  v_xmas boolean := exists (select 1 from pingpong_items where pool = 'xmas' and on_sale);
  paddles text[] := case when v_xmas
    then array['paddle_pan', 'paddle_guitar', 'paddle_keyboard', 'paddle_mouse', 'paddle_phone', 'paddle_duck', 'paddle_hammer', 'paddle_xmas_cane', 'paddle_xmas_gift']
    else array['paddle_pan', 'paddle_guitar', 'paddle_keyboard', 'paddle_mouse', 'paddle_phone', 'paddle_duck', 'paddle_hammer']
  end;
  c jsonb;
  v_genre text := pingpong__fish_genre(p_x, p_z);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select l.x, l.z into lx, lz from pingpong__fish_land(p_x, p_z, p_aim, p_power) l;
  near := pingpong__fish_near(now(), lx, lz);
  if random() < 0.01 then
    v_kind := 'paddle'; v_grade := 'rare';
    select pid into v_item from unnest(paddles) pid
      where not exists (select 1 from pingpong_inventory v where v.player_id = pl.id and v.item_id = pid) order by random() limit 1;
    if v_item is null then v_dup := true; v_item := paddles[1 + floor(random() * array_length(paddles, 1))::int]; end if;
  else
    odds := case near when 2 then array[25, 55, 20] when 1 then array[45, 43, 12] else array[72, 25, 3] end;
    r := random() * 100;
    if r < odds[1] then
      v_grade := 'common';
      v_kind := case when random() < 0.13 then 'junk' else 'fish' end;
      if v_kind = 'junk' then
        select f.id into v_item from pingpong_fish f
          where f.kind = 'junk' and f.grade = 'common' and (f.cond is null or (f.cond = 'xmas' and v_xmas))
          order by random() limit 1;
      else
        v_item := pingpong__fish_zone_pick(array(
          select f.id from pingpong_fish f
          where f.kind = 'fish' and f.grade = 'common' and (f.cond is null or (f.cond = 'xmas' and v_xmas))
        ), v_genre);
      end if;
    elsif r < odds[1] + odds[2] then
      v_grade := 'rare'; v_kind := 'fish';
      if random() < 0.4 then
        v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.grade = 'rare' and f.cond is not null
          and ((f.cond = 'break' and pingpong__is_break(now())) or (f.cond = 'night' and (h >= 19 or h < 6)) or (f.cond = 'rain' and coalesce(p_rain, false)) or (f.cond = 'xmas' and v_xmas))), v_genre);
      end if;
      if v_item is null then v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.kind = 'fish' and f.grade = 'rare' and f.cond is null), v_genre); end if;
    else
      v_grade := 'legend'; v_kind := 'fish';
      select f.id into v_item from pingpong_fish f
        where f.grade = 'legend' and (f.cond is null or (f.cond = 'xmas' and v_xmas))
        order by random() limit 1;
    end if;
    if v_kind = 'fish' then
      day_n := case when pl.fish_day = today then pl.fish_day_n else 0 end;
      v_nx := case when pl.fish_luck->>'d' = today::text then (pl.fish_luck->>'next')::int end;
      if v_nx is null then
        v_nx := 2 + pingpong__fish_luck_gap();
        update pingpong_players set fish_luck = jsonb_build_object('d', today, 'next', v_nx) where id = pl.id;
      end if;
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

-- 3. 잡기(66 기반): fish_all·junk_all 업적은 cond = 'xmas'를 제외하고 셈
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
          update pingpong_players set fish_swap = jsonb_build_object('item', v_item, 'q', v_q, 'cast', c->>'id', 'at', extract(epoch from now())) where id = pl.id;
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
