-- 준비하시고, 스매시! — 61: 🎒 꽉 찬 가방 바꿔 넣기 (docs/dev/fishing.md 7장, 12/2 사용자 확정)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_fish_swap → 138번 / pingpong_fish_finish → 158번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (44_fish_demand.sql 다음)
--
-- 가방이 꽉 차고 오늘 판매 한도(1000)도 끝났는데, 방금 잡은 물고기가 가방에서 가장 싼 칸보다 비싸면
-- 바로 놓아주지 않고 '기다림'(players.fish_swap)에 적어 두고 물어본다 → pingpong_fish_swap(true) = 가장 싼 1마리를 놓아주고 넣기.
--  · 대답 안 하면(false · 창 닫기 · 다음에 던지기) 지금처럼 방금 잡은 것을 놓아줌. 다음 fish_finish가 기다림을 지움
--  · 가장 싼 칸 = 고양이 밥과 같은 순서(시세 × 별, 같으면 id · 별 적은 것) — market.js cheapestIn
--  · 놓아준 것은 판 게 아니라서 🛒 팔린 수에 안 더함. 도감·월척 기록은 잡는 순간 이미 남음
-- ⚠️ 바꾸면 src/localServer.js(pingpong_fish_finish·pingpong_fish_swap)도 같이.

alter table public.pingpong_players add column if not exists fish_swap jsonb; -- { item, q, cast, at } 물어보는 중인 물고기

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
  min_sec := case stage when 'junk' then 4 when 'common' then 6 when 'rare' then 11 else 16 end;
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

-- 🎒 대답: p_yes = 가방에서 가장 싼 1마리를 놓아주고 넣기 · 아니면 방금 잡은 것을 놓아줌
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
  return json_build_object('status', 'ok', 'kept', true, 'out', v_out,
    'bag', pingpong__fish_bag_json(pl.id));
end $$;
revoke all on function public.pingpong_fish_swap(text, boolean) from public;
grant execute on function public.pingpong_fish_swap(text, boolean) to anon, authenticated;
