-- 174 🛠️ 관리자 모니터링 확장 — 🎰 뽑기 기록·피드 + 🎒 회원 상세(보유 아이템·강화·집·낚시·단골) + 🌍 광장·마을 현황·이상 알림
-- ⚠️ 현행 아님(P-06): pingpong_gacha → 204번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 162·165·173 뒤에.
--  · 새 표 pingpong_gacha_log (RLS 잠금 · anon/authenticated 권한 회수 · 시퀀스 권한 회수)
--    ⚠️ 뽑기 기록은 이 SQL을 실행한 때부터 쌓임 (이전 뽑기는 pingpong_inventory의 got_at으로 확인)
--  · 기존 함수 업데이트 (받는 인자·기존 반환 JSON 100% 그대로):
--    - pingpong_gacha (165 기반)         : 뽑기 1회마다 pingpong_gacha_log에 기록 (천장 여부 pity_hit 포함)
--    - pingpong_commute_gacha (162 기반) : 차량 뽑기마다 pool='car', grade='car'로 기록
--    - pingpong__cleanup (97 기반)       : 90일 지난 pingpong_gacha_log·pingpong_carup_log도 정리
--  · 새 관리자 함수 3개 (관리자 토큰 확인 → 아니면 no_admin):
--    - pingpong_admin_player_extra(p_token, p_id)
--    - pingpong_admin_gacha_feed(p_token, p_grade, p_limit)
--    - pingpong_admin_world(p_token, p_days)
--  · 확인: 마지막 줄 done = 'ok 174' · supabase/check_l01.sql 결과 0줄.

-- ───────── 1. 🎰 뽑기 기록 표 (잠금) ─────────
create table if not exists public.pingpong_gacha_log (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  player_id uuid not null,                -- 일부러 FK 안 함: 계정을 지워도 통계는 남게
  pool      text not null,
  item_id   text not null,
  grade     text not null,
  is_dup    boolean not null default false,
  used_free boolean not null default false,
  pity_hit  boolean not null default false
);
create index if not exists pingpong_gacha_log_at on public.pingpong_gacha_log(at desc);
create index if not exists pingpong_gacha_log_player on public.pingpong_gacha_log(player_id, at desc);
alter table public.pingpong_gacha_log enable row level security;
revoke all on public.pingpong_gacha_log from anon, authenticated;
revoke all on sequence public.pingpong_gacha_log_id_seq from anon, authenticated;


-- ───────── 2. 🎰 뽑기 함수에 기록 추가 (165·162 기반, 동작·반환 100% 그대로) ─────────
create or replace function public.pingpong_gacha(p_token text, p_pool text, p_count int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  cost int := case p_count when 1 then 100 when 10 then 900 end;
  pity_max int := case when p_pool = 'xmas' then 25 else 40 end;
  use_free boolean;
  pity int;
  hit_pity boolean;
  results json[] := array[]::json[];
  g text; r float; it text; dup boolean; got int; i int;
  gained int := 0;
  mr float;   -- 131: 신화 확률 (신화 가진 사람 0.5%, 아니면 2%)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;   -- 96: 🚨 상점 닫기 스위치
  if p_pool not in ('char', 'arena', 'xmas') or cost is null then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_items where pool = p_pool and on_sale) then
    return json_build_object('status', 'empty');
  end if;
  -- 일반 아이템이 없으면 잠시 닫힘
  if not exists (select 1 from pingpong_items where pool = p_pool and grade = 'common' and on_sale) then
    return json_build_object('status', 'closed');
  end if;
  select * into pl from pingpong_players where id = pl.id for update;
  use_free := pl.free_pulls >= p_count;
  if use_free then cost := 0; end if;
  if pl.coins < cost then return json_build_object('status', 'no_coins'); end if;
  pity := case p_pool when 'char' then pl.pity_char when 'arena' then pl.pity_arena else pl.pity_xmas end;
  mr := case when exists (select 1 from pingpong_inventory v join pingpong_items m on m.id = v.item_id
                          where v.player_id = pl.id and m.grade = 'myth' and m.pool <> 'fish') then 0.005 else 0.02 end;

  for i in 1..p_count loop
    r := random();
    hit_pity := (pity + 1 >= pity_max);   -- 174: 천장 도달 여부 기록
    -- 126: 신화 (일반에서 뺌) — 일반 68 · 고급 25 · 전설 5 · 신화 2. 천장은 '전설 이상'(그때도 신화 확률 그대로)
    -- 131: 신화를 가진 사람은 신화 0.5% → 일반 69.5
    g := case when r < mr then 'myth'
          when hit_pity then 'legend'   -- 92: 천장 N번째 뽑기에서 확정 (예전엔 N+1번째)
          when r < mr + 0.05 then 'legend' when r < mr + 0.30 then 'rare' else 'common' end;
    -- 126: 신화는 모든 통에서 같이 (아이템의 pool과 상관없이 판매 중인 신화 전부, 165: 낚시 신화만 빼고) — 판매 중인 신화가 없으면 천장이면 전설, 아니면 일반
    if g = 'myth' then
      if exists (select 1 from pingpong_items where grade = 'myth' and pool <> 'fish' and on_sale) then
        select id into it from pingpong_items where grade = 'myth' and pool <> 'fish' and on_sale order by random() limit 1;
      else
        g := case when hit_pity then 'legend' else 'common' end;
      end if;
    end if;
    if g <> 'myth' and not exists (select 1 from pingpong_items where pool = p_pool and grade = g and on_sale) then
      select grade into g from pingpong_items where pool = p_pool and on_sale
        order by case grade when 'common' then 1 when 'rare' then 2 else 3 end limit 1;
    end if;
    if g <> 'myth' then
      select id into it from pingpong_items where pool = p_pool and grade = g and on_sale order by random() limit 1;
    end if;
    pity := case when g in ('legend', 'myth') then 0 else pity + 1 end;
    if g = 'myth' then mr := 0.005; end if;   -- 131: 이번 10연 안에서도 다음 뽑기부터 0.5%
    insert into pingpong_inventory(player_id, item_id) values (pl.id, it) on conflict do nothing;
    dup := not found;
    got := case when dup then case g when 'common' then 2 when 'rare' then 6 when 'legend' then 30 else 60 end else 0 end;
    gained := gained + got;
    insert into pingpong_gacha_log(player_id, pool, item_id, grade, is_dup, used_free, pity_hit)
      values (pl.id, p_pool, it, g, dup, use_free, hit_pity);   -- 174
    results := results || json_build_object('item', it, 'grade', g, 'dup', dup, 'pieces', got);
  end loop;

  update pingpong_players set
    coins = coins - cost, pieces = pieces + gained,
    free_pulls = free_pulls - case when use_free then p_count else 0 end,
    pity_char  = case when p_pool = 'char'  then pity else pity_char end,
    pity_arena = case when p_pool = 'arena' then pity else pity_arena end,
    pity_xmas  = case when p_pool = 'xmas'  then pity else pity_xmas end
  where id = pl.id returning * into pl;
  return (pingpong__shop_json(pl)::jsonb || jsonb_build_object('results', array_to_json(results), 'used_free', use_free))::json;
end $$;
revoke all on function public.pingpong_gacha(text, text, int) from public;
grant execute on function public.pingpong_gacha(text, text, int) to anon, authenticated;

create or replace function public.pingpong_commute_gacha(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  car text;
  is_new boolean;
  fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  if (select count(distinct c) from unnest(s.cars) c where c in ('roadster', 'suv', 'light', 'drift', 'time')) >= 5 then
    return json_build_object('status', 'all', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
  end if;
  if pl.coins < 200 then return json_build_object('status', 'coins', 'price', 200, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  car := (array['roadster', 'suv', 'light', 'drift', 'time'])[1 + floor(random() * 5)::int];
  is_new := not (car = any(s.cars));
  update pingpong_players set coins = coins - 200 + case when is_new then 0 else 80 end where id = pl.id;
  update pingpong_commute_save set cars = case when is_new then cars || car else cars end, pulls = pulls + 1, updated_at = now()
    where player_id = pl.id returning * into s;
  insert into pingpong_gacha_log(player_id, pool, item_id, grade, is_dup, used_free, pity_hit)
    values (pl.id, 'car', car, 'car', not is_new, false, false);   -- 174
  fresh := pingpong__cm_ach(pl.id, null);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'car', car, 'new', is_new, 'refund', case when is_new then 0 else 80 end,
    'ach', pingpong__cm_new(fresh), 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;
revoke all on function public.pingpong_commute_gacha(text) from public;
grant execute on function public.pingpong_commute_gacha(text) to anon, authenticated;


-- ───────── 3. 🧹 정리 함수에 뽑기·자동차 강화 기록도 (97 기반) ─────────
create or replace function public.pingpong__cleanup(p_days int default 90) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cut timestamptz := now() - make_interval(days => greatest(coalesce(p_days, 90), 30));   -- 30일보다 짧게는 못 함 (실수 막기)
  n_fish int; n_match int; n_bf int; n_sold int; n_sess int; n_coin int; n_seen int;
  n_gacha int; n_carup int;   -- 174: 뽑기 기록·자동차 강화 기록
begin
  with keep as (
    select id from (select id from pingpong_fish_log order by cm desc, at, id limit 100) a
    union
    select id from (select id, row_number() over (partition by player_id order by cm desc, at, id) as k from pingpong_fish_log) b where k <= 10
  )
  delete from pingpong_fish_log l where l.at < cut and not exists (select 1 from keep where keep.id = l.id);
  get diagnostics n_fish = row_count;

  delete from pingpong_matches where started_at < cut;
  get diagnostics n_match = row_count;

  delete from pingpong_bf_voyages v where v.started_at < cut
    and not exists (select 1 from pingpong_bf_catches c where c.voyage_id = v.id and c.home_at is not null);
  get diagnostics n_bf = row_count;

  delete from pingpong_fish_sold where period < pingpong__fish_period(cut);
  get diagnostics n_sold = row_count;

  delete from pingpong_sessions where expires_at < now() or created_at < now() - interval '90 days';
  get diagnostics n_sess = row_count;

  delete from pingpong_coin_log where at < cut;   -- 97
  get diagnostics n_coin = row_count;
  delete from pingpong_seen_days where day < (cut at time zone 'Asia/Seoul')::date;   -- 97
  get diagnostics n_seen = row_count;

  delete from pingpong_gacha_log where at < cut;   -- 174
  get diagnostics n_gacha = row_count;
  delete from pingpong_carup_log where at < cut;   -- 174
  get diagnostics n_carup = row_count;

  return json_build_object('cut', cut, 'fish_log', n_fish, 'matches', n_match, 'bf_voyages', n_bf, 'fish_sold', n_sold, 'sessions', n_sess,
    'coin_log', n_coin, 'seen_days', n_seen, 'gacha_log', n_gacha, 'carup_log', n_carup);
end $$;
revoke all on function public.pingpong__cleanup(int) from public, anon, authenticated;


-- ───────── 4. 🛠️ 관리자 RPC 3개 ─────────

-- 4-1) 한 사람의 보유 아이템·장착·차량·뽑기 기록·자동차 강화·내 집·낚시·숨은 단골
create or replace function public.pingpong_admin_player_extra(p_token text, p_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  a pingpong_admins := pingpong__admin_of(p_token);
  p pingpong_players;
  w pingpong_carup_wallet;
  h pingpong_home;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  select * into p from pingpong_players where id = p_id;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  select * into w from pingpong_carup_wallet where player_id = p.id;
  select * into h from pingpong_home where player_id = p.id;

  return json_build_object(
    'status', 'ok',
    'owned', coalesce((
      select json_agg(json_build_object(
        'id', i.item_id, 'pool', m.pool, 'cat', m.cat, 'grade', m.grade, 'got_at', i.got_at
      ) order by i.got_at desc, i.item_id asc)
      from pingpong_inventory i
      join pingpong_items m on m.id = i.item_id
      where i.player_id = p.id
    ), '[]'::json),
    'equip', coalesce(p.equip, '{}'::jsonb),
    'cars', coalesce((select to_json(s.cars) from pingpong_commute_save s where s.player_id = p.id), '["roadster"]'::json),
    'gacha_log', coalesce((
      select json_agg(json_build_object(
        'at', g.at, 'pool', g.pool, 'item_id', g.item_id, 'grade', g.grade,
        'is_dup', g.is_dup, 'used_free', g.used_free, 'pity_hit', g.pity_hit
      ) order by g.id desc)
      from (select * from pingpong_gacha_log where player_id = p.id order by id desc limit 100) g
    ), '[]'::json),
    'carup', json_build_object(
      'parts', coalesce(w.parts, 0),
      'pity', coalesce(w.pity, 0),
      'cars', coalesce((
        select json_agg(json_build_object(
          'car_id', c.car_id, 'lv', c.lv, 'dented', c.dented, 'achieved_at', c.achieved_at
        ) order by c.lv desc, c.achieved_at asc, c.car_id asc)
        from pingpong_carup_cars c
        where c.player_id = p.id
      ), '[]'::json),
      'log', coalesce((
        select json_agg(json_build_object(
          'at', l.at, 'car_id', l.car_id, 'from_lv', l.from_lv, 'to_lv', l.to_lv,
          'ok', l.ok, 'protected', l.protected, 'became_dented', l.became_dented, 'recovered', l.recovered
        ) order by l.id desc)
        from (select * from pingpong_carup_log where player_id = p.id order by id desc limit 30) l
      ), '[]'::json)
    ),
    'home', case when h.house is null then null else json_build_object(
      'house', h.house,
      'dong', h.dong,
      'lot', h.lot,
      'furn_count', coalesce((select sum(f.n)::int from pingpong_home_furn f where f.player_id = p.id and pingpong__furn_pack(f.furn_id) is null and f.n > 0), 0),
      'tank_fish', (select count(*)::int from pingpong_home_fish tf where tf.player_id = p.id),
      'cats_count', coalesce(array_length(h.cats, 1), 0),
      'win', h.win
    ) end,
    'fish', json_build_object(
      'total_caught', coalesce((select sum(x.n)::int from pingpong_fish_dex x join pingpong_fish f on f.id = x.fish_id where x.player_id = p.id and f.kind = 'fish'), 0),
      'dex_count', (select count(*)::int from pingpong_fish_dex x join pingpong_fish f on f.id = x.fish_id where x.player_id = p.id and f.kind = 'fish' and x.n > 0),
      'home3', (select count(*)::int from pingpong_bf_catches c where c.player_id = p.id and c.act = 3 and c.home_at is not null),
      'gear_owned', (select count(*)::int from pingpong_inventory i join pingpong_items m on m.id = i.item_id where i.player_id = p.id and m.pool = 'fish')
    ),
    'npc', json_build_object(
      'met', (select count(*)::int from pingpong_npc r where r.player_id = p.id),
      'claimed', (select count(*)::int from pingpong_npc_got r where r.player_id = p.id)
    )
  );
end $$;
revoke all on function public.pingpong_admin_player_extra(text, uuid) from public;
grant execute on function public.pingpong_admin_player_extra(text, uuid) to anon, authenticated;

-- 4-2) 전체 뽑기 피드 + 최근 7일 등급별 요약
create or replace function public.pingpong_admin_gacha_feed(p_token text, p_grade text, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_a pingpong_admins := pingpong__admin_of(p_token);
  v_grade text := lower(btrim(coalesce(p_grade, '')));
  v_lim int := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_t7 timestamptz := (((now() at time zone 'Asia/Seoul')::date - 6)::timestamp at time zone 'Asia/Seoul');
begin
  if v_a.id is null then return json_build_object('status', 'no_admin'); end if;
  if v_grade not in ('', 'high', 'myth', 'legend', 'rare', 'common', 'car') then
    return json_build_object('status', 'bad');
  end if;

  return json_build_object(
    'status', 'ok',
    'rows', coalesce((
      select json_agg(json_build_object(
        'id', x.id, 'at', x.at, 'player_id', x.player_id, 'nick', coalesce(x.nick, '(탈퇴)'),
        'pool', x.pool, 'item_id', x.item_id, 'grade', x.grade,
        'is_dup', x.is_dup, 'used_free', x.used_free, 'pity_hit', x.pity_hit
      ) order by x.id desc)
      from (
        select l.*, p.nick
        from pingpong_gacha_log l
        left join pingpong_players p on p.id = l.player_id
        where (v_grade = '' or (v_grade = 'high' and l.grade in ('myth', 'legend')) or (v_grade <> 'high' and l.grade = v_grade))
        order by l.id desc
        limit v_lim
      ) x
    ), '[]'::json),
    'summary_7d', coalesce((
      select json_agg(json_build_object('grade', s.grade, 'n', s.n, 'dup_n', s.dup_n)
        order by case s.grade when 'myth' then 1 when 'legend' then 2 when 'rare' then 3 when 'common' then 4 when 'car' then 5 else 6 end)
      from (
        select l.grade, count(*)::int as n, count(*) filter (where l.is_dup)::int as dup_n
        from pingpong_gacha_log l
        where l.at >= v_t7
        group by l.grade
      ) s
    ), '[]'::json)
  );
end $$;
revoke all on function public.pingpong_admin_gacha_feed(text, text, int) from public;
grant execute on function public.pingpong_admin_gacha_feed(text, text, int) to anon, authenticated;

-- 4-3) 광장·마을 활동 현황 + 이상 징후 알림
create or replace function public.pingpong_admin_world(p_token text, p_days int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_a pingpong_admins := pingpong__admin_of(p_token);
  v_days int := least(greatest(coalesce(p_days, 7), 1), 90);
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_d0 date := v_today - (v_days - 1);
  v_t0 timestamptz := (v_d0::timestamp at time zone 'Asia/Seoul');
begin
  if v_a.id is null then return json_build_object('status', 'no_admin'); end if;

  return json_build_object(
    'status', 'ok',
    'days', v_days,
    'carup', json_build_object(
      'top_cars', coalesce((
        select json_agg(json_build_object(
          'player_id', x.player_id, 'nick', x.nick, 'car_id', x.car_id,
          'lv', x.lv, 'dented', x.dented, 'achieved_at', x.achieved_at
        ) order by x.lv desc, x.achieved_at asc, x.car_id asc, x.player_id asc)
        from (
          select c.player_id, p.nick, c.car_id, c.lv, c.dented, c.achieved_at
          from pingpong_carup_cars c
          join pingpong_players p on p.id = c.player_id
          where c.lv >= 2
          order by c.lv desc, c.achieved_at asc, c.car_id asc, c.player_id asc
          limit 15
        ) x
      ), '[]'::json),
      'attempts', (select count(*)::int from pingpong_carup_log l where l.at >= v_t0),
      'successes', (select count(*)::int from pingpong_carup_log l where l.at >= v_t0 and l.ok),
      'parts_sum', (select coalesce(sum(w.parts), 0)::bigint from pingpong_carup_wallet w),
      'gift_claimed', (select count(*)::int from pingpong_carup_gift)
    ),
    'home', json_build_object(
      'owners', (select count(*)::int from pingpong_home h where h.house is not null),
      'by_house', coalesce((
        select json_agg(json_build_object('house', x.house, 'n', x.n) order by x.house)
        from (select h.house, count(*)::int as n from pingpong_home h where h.house is not null group by h.house) x
      ), '[]'::json),
      'furn_total', (select coalesce(sum(f.n), 0)::bigint from pingpong_home_furn f where pingpong__furn_pack(f.furn_id) is null and f.n > 0),
      'cats_total', (select coalesce(sum(coalesce(array_length(h.cats, 1), 0)), 0)::int from pingpong_home h where h.house is not null),
      'tank_total', (select count(*)::int from pingpong_home_fish)
    ),
    'fishing', json_build_object(
      'catches', (select count(*)::int from pingpong_fish_log fl where fl.at >= v_t0),
      'wholesale_n', (select count(*)::int from pingpong_coin_log cl where cl.at >= v_t0 and cl.src = 'fish_wholesale'),
      'sell_n', (select count(*)::int from pingpong_coin_log cl where cl.at >= v_t0 and cl.src in ('fish_sell', 'fish_sell_one')),
      'bf_voyages', (select count(*)::int from pingpong_bf_voyages v where v.started_at >= v_t0),
      'bf_home3', (select count(*)::int from pingpong_bf_catches c where c.act = 3 and c.home_at is not null and c.home_at >= v_t0)
    ),
    'npc', json_build_object(
      'active_players', (select count(distinct r.player_id)::int from pingpong_npc r),
      'total_claims', (select count(*)::int from pingpong_npc_got)
    ),
    'minigames', json_build_object(
      'liar_games', (select count(*)::int from pingpong_liar_games g where g.created_at >= v_t0 and g.dealt_at is not null),
      'tele_games', (select count(*)::int from pingpong_tele_games g where g.created_at >= v_t0 and g.dealt_at is not null)
    ),
    'alerts', json_build_object(
      'top_coin_earners_24h', coalesce((
        select json_agg(json_build_object(
          'player_id', x.player_id, 'nick', coalesce(x.nick, '(탈퇴)'),
          'coins_in', x.coins_in, 'coins_out', x.coins_out, 'n', x.n
        ) order by x.coins_in desc, x.n desc, x.player_id asc)
        from (
          select c.player_id, p.nick,
            coalesce(sum(c.d_coins) filter (where c.d_coins > 0), 0)::bigint as coins_in,
            coalesce(-sum(c.d_coins) filter (where c.d_coins < 0), 0)::bigint as coins_out,
            count(*)::int as n
          from pingpong_coin_log c
          left join pingpong_players p on p.id = c.player_id
          where c.at >= now() - interval '24 hours'
          group by c.player_id, p.nick
          having coalesce(sum(c.d_coins) filter (where c.d_coins > 0), 0) > 0
          order by coins_in desc, n desc, c.player_id asc
          limit 10
        ) x
      ), '[]'::json),
      'recent_multi_reports', coalesce((
        select json_agg(json_build_object(
          'target_key', x.target_key, 'target_nick', x.target_nick, 'target_id', x.target_id, 'cnt', x.cnt
        ) order by x.cnt desc, x.target_key asc)
        from (
          select r.target_key,
            (array_agg(r.target_nick order by r.at desc))[1] as target_nick,
            (array_agg(r.target_id order by r.at desc))[1] as target_id,
            count(*)::int as cnt
          from pingpong_reports r
          where r.at >= now() - interval '24 hours'
          group by r.target_key
          having count(*) >= 2
        ) x
      ), '[]'::json),
      'recent_disputes_7d', (select count(*)::int from pingpong_matches m where m.disputed and m.started_at >= now() - interval '7 days')
    )
  );
end $$;
revoke all on function public.pingpong_admin_world(text, int) from public;
grant execute on function public.pingpong_admin_world(text, int) to anon, authenticated;

select 'ok 174' as done;
