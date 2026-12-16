-- 준비하시고, 스매시! — 96: 📢 공지 한 줄 + 🚨 상점 닫기 스위치 + ⚖️ 다툼 경기 목록 (HANDOVER A-06, 사용자 결정 12/11 'A')
-- ⚠️ 현행 아님(P-06): pingpong__shop_closed → 120번 / pingpong_buy → 126번 / pingpong_gacha → 131번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 94 뒤에.
--
-- 무엇:
--  · 설정 표 pingpong_config(key, value) — 앞으로 운영 설정을 모으는 곳(A-03 첫걸음). 지금 키: notice_text · notice_level · notice_until · shop_closed
--  · 📢 공지: 관리자가 한 줄(1~120자)을 쓰면 게임 화면 위에 뜸. 종류 info(파랑)·warn(주황). 시간(1~168시간) 지나면 저절로 사라짐, 0 = 지울 때까지
--  · 🚨 상점 닫기: 켜면 뽑기(pingpong_gacha: 캐릭터·경기장·크리스마스)와 아이템 직접 사기(pingpong_buy)가 shop_closed를 돌려줌
--     (코인·조각 안 빠짐). 장착·낚시 판매·음식·09시 뽑기는 그대로. 문제가 생긴 뽑기만 막으려면 94 크리스마스 판매 끄기나 items.on_sale
--  · ⚖️ 다툼 경기: 두 사람이 서로 이겼다고 보낸 판(matches.disputed) 목록 — 보기만(코인·전적은 이미 '참여 코인만'으로 정산됨)
--
-- 함수:
--  게임(누구나, 손님도): pingpong_notice() → ok(notice: {text, level, until} 또는 null, shop_closed)
--     화면은 들어올 때 + 5분마다 한 번 부르면 충분
--  관리자(관리자 토큰, 공통 결과 no_admin · need_reason · bad):
--   · pingpong_admin_notice(p_token, p_text, p_level, p_hours, p_reason) → ok(notice)   p_text 빈 값 = 공지 지우기
--   · pingpong_admin_shop(p_token, p_closed, p_reason) → ok(shop_closed)
--   · pingpong_admin_disputes(p_token, p_days, p_limit) → rows [{id, at, mode, kim, players:[{nick, side, claim, won}]}]  기본 14일·50개
--  변경 기록 action: notice(before/after {text, level, until}) · shop_closed(before/after {closed}) — 둘 다 되돌리기 가능
--  ⚠️ 뽑기·구매 함수를 다시 만듦 → 06·81·92를 다시 실행하면 96도 다시.

create table if not exists public.pingpong_config (
  key   text primary key,
  value text
);
alter table public.pingpong_config enable row level security;
revoke all on public.pingpong_config from anon, authenticated;
insert into public.pingpong_config(key, value) values ('shop_closed', 'false'), ('notice_text', null), ('notice_level', 'info'), ('notice_until', null)
  on conflict (key) do nothing;

create or replace function public.pingpong__cfg(p_key text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select value from pingpong_config where key = p_key;
$$;
revoke all on function public.pingpong__cfg(text) from public, anon, authenticated;

create or replace function public.pingpong__shop_closed() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(pingpong__cfg('shop_closed') = 'true', false);
$$;
revoke all on function public.pingpong__shop_closed() from public, anon, authenticated;

-- 지금 공지 (만료됐거나 없으면 null)
create or replace function public.pingpong__notice_json() returns json
language sql stable security definer set search_path = public, extensions as $$
  select case when coalesce(pingpong__cfg('notice_text'), '') = '' then null
              when pingpong__cfg('notice_until') is not null and pingpong__cfg('notice_until')::timestamptz <= now() then null
              else json_build_object('text', pingpong__cfg('notice_text'), 'level', coalesce(pingpong__cfg('notice_level'), 'info'),
                                     'until', pingpong__cfg('notice_until')::timestamptz) end;
$$;
revoke all on function public.pingpong__notice_json() from public, anon, authenticated;

create or replace function public.pingpong_notice() returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'notice', pingpong__notice_json(), 'shop_closed', pingpong__shop_closed());
$$;
revoke all on function public.pingpong_notice() from public;
grant execute on function public.pingpong_notice() to anon, authenticated;


-- ───────── 관리자 ─────────
create or replace function public.pingpong_admin_notice(p_token text, p_text text, p_level text, p_hours int, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  a pingpong_admins := pingpong__admin_of(p_token);
  t text := nullif(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')), '');
  lv text := coalesce(nullif(p_level, ''), 'info');
  u timestamptz;
  old jsonb;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if lv not in ('info', 'warn') or char_length(coalesce(t, '')) > 120 or p_hours is null or p_hours < 0 or p_hours > 168 then
    return json_build_object('status', 'bad');
  end if;
  u := case when t is null or p_hours = 0 then null else now() + make_interval(hours => p_hours) end;
  old := jsonb_build_object('text', pingpong__cfg('notice_text'), 'level', pingpong__cfg('notice_level'), 'until', pingpong__cfg('notice_until'));
  insert into pingpong_config(key, value) values ('notice_text', t), ('notice_level', lv), ('notice_until', u::text)
    on conflict (key) do update set value = excluded.value;
  perform pingpong__admin_write(a.name, 'notice', 'pingpong_config notice', old, jsonb_build_object('text', t, 'level', lv, 'until', u), p_reason);
  return json_build_object('status', 'ok', 'notice', pingpong__notice_json());
end $$;

create or replace function public.pingpong_admin_shop(p_token text, p_closed boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); was boolean := pingpong__shop_closed();
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_closed is null then return json_build_object('status', 'bad'); end if;
  insert into pingpong_config(key, value) values ('shop_closed', p_closed::text) on conflict (key) do update set value = excluded.value;
  perform pingpong__admin_write(a.name, 'shop_closed', 'pingpong_config shop_closed', jsonb_build_object('closed', was), jsonb_build_object('closed', p_closed), p_reason);
  return json_build_object('status', 'ok', 'shop_closed', p_closed);
end $$;

create or replace function public.pingpong_admin_disputes(p_token text, p_days int, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'rows', coalesce((
    select json_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', m.id, 'at', m.started_at, 'mode', m.mode, 'kim', m.kim,
        'players', coalesce((select jsonb_agg(jsonb_build_object('nick', p.nick, 'side', mp.side, 'claim', mp.claim, 'won', mp.won) order by mp.side, p.nick)
                             from pingpong_match_players mp join pingpong_players p on p.id = mp.player_id where mp.match_id = m.id), '[]'::jsonb)) x
      from pingpong_matches m
      where m.disputed and m.started_at > now() - make_interval(days => least(greatest(coalesce(p_days, 14), 1), 90))
      order by m.started_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) t), '[]'::json));
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_admin_notice(text, text, text, int, text)', 'pingpong_admin_shop(text, boolean, text)', 'pingpong_admin_disputes(text, int, int)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;


-- ───────── 🚨 상점 닫기가 막는 함수 (92·06 그대로 + 맨 앞 한 줄) ─────────
-- 92: 뽑기
create or replace function public.pingpong_gacha(p_token text, p_pool text, p_count int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  cost int := case p_count when 1 then 100 when 10 then 900 end;
  pity_max int := case when p_pool = 'xmas' then 25 else 40 end;
  use_free boolean;
  pity int;
  results json[] := array[]::json[];
  g text; r float; it text; dup boolean; got int; i int;
  gained int := 0;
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

  for i in 1..p_count loop
    r := random();
    g := case when pity + 1 >= pity_max then 'legend'   -- 92: 천장 N번째 뽑기에서 확정 (예전엔 N+1번째)
          when r < 0.05 then 'legend' when r < 0.30 then 'rare' else 'common' end;
    if not exists (select 1 from pingpong_items where pool = p_pool and grade = g and on_sale) then
      select grade into g from pingpong_items where pool = p_pool and on_sale
        order by case grade when 'common' then 1 when 'rare' then 2 else 3 end limit 1;
    end if;
    select id into it from pingpong_items where pool = p_pool and grade = g and on_sale order by random() limit 1;
    pity := case when g = 'legend' then 0 else pity + 1 end;
    insert into pingpong_inventory(player_id, item_id) values (pl.id, it) on conflict do nothing;
    dup := not found;
    got := case when dup then case g when 'common' then 2 when 'rare' then 6 else 30 end else 0 end;
    gained := gained + got;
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

-- 06: 아이템 직접 사기
create or replace function public.pingpong_buy(p_token text, p_item text, p_pay text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  itm pingpong_items;
  cost int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;   -- 96: 🚨 상점 닫기 스위치
  select * into itm from pingpong_items where id = p_item and on_sale;
  if not found or p_pay not in ('coins', 'pieces') then return json_build_object('status', 'bad'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  if exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = p_item) then
    return json_build_object('status', 'owned');
  end if;
  if p_pay = 'coins' then
    cost := case itm.grade when 'common' then 500 when 'rare' then 1500 else 5000 end;
    if pl.coins < cost then return json_build_object('status', 'no_coins'); end if;
    update pingpong_players set coins = coins - cost where id = pl.id returning * into pl;
  else
    cost := case itm.grade when 'common' then 50 when 'rare' then 150 else 500 end;
    if pl.pieces < cost then return json_build_object('status', 'no_pieces'); end if;
    update pingpong_players set pieces = pieces - cost where id = pl.id returning * into pl;
  end if;
  insert into pingpong_inventory(player_id, item_id) values (pl.id, p_item);
  return pingpong__shop_json(pl);
end $$;

revoke all on function public.pingpong_gacha(text, text, int) from public;
grant execute on function public.pingpong_gacha(text, text, int) to anon, authenticated;
revoke all on function public.pingpong_buy(text, text, text) from public;
grant execute on function public.pingpong_buy(text, text, text) to anon, authenticated;

-- 운영자 SQL (관리자 화면이 없을 때):
-- 상점 닫기/열기:  update public.pingpong_config set value = 'true' where key = 'shop_closed';   ('false' = 열기)
-- 공지 지우기:     update public.pingpong_config set value = null where key = 'notice_text';
-- 지금 상태:       select public.pingpong_notice();
