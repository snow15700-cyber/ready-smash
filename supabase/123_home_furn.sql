-- 준비하시고, 스매시! — 123: 🛋️ 가구점에서 가구 사기 (🏠 내 집 3단계 ②, docs/dev/home.md · 사용자 확정 12/15)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__furn_of·pingpong_furn_get → 136번 / pingpong_furn_buy → 192번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 122 다음에.
--
--  · 표 2개 + 브라우저용 함수 2개 추가만 (옛 함수·표 안 바꿈)
--  · 가구 9개 + 🎁 스타터팩 가격은 서버 표(pingpong_furniture)에서 — src/games/home/rules.js FURN_PRICE·STARTER와 같게
--      침대 500 · 수조 400 · 책상 350 · 러그 250 · 스탠드 250 · 의자 150 · 화분 150 · 액자 A 150 · 액자 B 150
--      스타터팩 1,500 = 침대·책상·의자·러그·스탠드·화분·작은 수조·액자 A 하나씩 (한 사람 한 번만)
--  · 같은 가구는 여러 개 살 수 있음 (가구마다 40개까지 = 한 집 가구 상한)
--  · 집이 없어도 미리 사 둘 수 있음. 이사해도 가진 가구는 그대로 (놓기·저장은 3단계 ③)
--  · 🚨 상점 닫기(96·120)가 켜져 있으면 못 삼 · 판매 중지(on_sale = false)한 것도 못 삼
--  · 코인 기록(97 트리거)에는 src = 'furn_buy'로 저절로 남음
--
--  pingpong_furn_get(p_token) → ok(furn: {id: 개수}, starter: 샀는지, off: [판매 중지 id])
--  pingpong_furn_buy(p_token, p_id) → ok(furn, starter, coins, price, got: [받은 id]) | coins(price, coins) | had(스타터팩 이미 삼)
--                                     | max(그 가구 40개) | off(판매 중지) | bad | shop_closed | no_session

create table if not exists public.pingpong_furniture (
  id       text primary key,
  price    int  not null check (price > 0),
  on_sale  boolean not null default true,
  sort     int  not null default 0
);
alter table public.pingpong_furniture enable row level security;
revoke all on public.pingpong_furniture from anon, authenticated;

-- 가격은 다시 실행하면 이 값으로 (판매 중지 on_sale은 건드리지 않음)
insert into public.pingpong_furniture(id, price, sort) values
  ('starter', 1500, 0),
  ('bed', 500, 1), ('deskB', 350, 2), ('chair', 150, 3), ('rug', 250, 4), ('lamp', 250, 5),
  ('plant', 150, 6), ('tank', 400, 7), ('frame', 150, 8), ('frameB', 150, 9)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

-- 가진 가구 (스타터팩을 산 것도 furn_id = 'starter', n = 1 한 줄로 기록)
create table if not exists public.pingpong_home_furn (
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  furn_id    text not null,
  n          int  not null default 0 check (n >= 0),
  updated_at timestamptz not null default now(),
  primary key (player_id, furn_id)
);
alter table public.pingpong_home_furn enable row level security;
revoke all on public.pingpong_home_furn from anon, authenticated;

-- 한 사람 가진 가구 → {furn, starter}
create or replace function public.pingpong__furn_of(p_player uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object(
    'furn', coalesce((select json_object_agg(furn_id, n) from pingpong_home_furn where player_id = p_player and furn_id <> 'starter' and n > 0), '{}'::json),
    'starter', exists(select 1 from pingpong_home_furn where player_id = p_player and furn_id = 'starter' and n > 0))
$$;
revoke all on function public.pingpong__furn_of(uuid) from public, anon, authenticated;

create or replace function public.pingpong_furn_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); f json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  f := pingpong__furn_of(pl.id);
  return json_build_object('status', 'ok', 'furn', f->'furn', 'starter', f->'starter',
    'off', coalesce((select json_agg(id order by sort) from pingpong_furniture where not on_sale), '[]'::json));
end $$;

create or replace function public.pingpong_furn_buy(p_token text, p_id text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  fu pingpong_furniture;
  v_got text[];
  v_max int := 40;   -- 가구마다 가질 수 있는 수 (한 집 가구 상한 rules.js FURN_MAX와 같게)
  v_id text;
  f json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into fu from pingpong_furniture where id = p_id;
  if fu.id is null then return json_build_object('status', 'bad'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;
  if not fu.on_sale then return json_build_object('status', 'off'); end if;
  v_got := case when fu.id = 'starter' then array['bed', 'deskB', 'chair', 'rug', 'lamp', 'plant', 'tank', 'frame'] else array[fu.id] end;
  -- 같은 사람이 두 번 동시에 눌러도 한 번만 (선수 줄을 잠그고 다시 읽음)
  select * into pl from pingpong_players where id = pl.id for update;
  if fu.id = 'starter' and exists(select 1 from pingpong_home_furn where player_id = pl.id and furn_id = 'starter' and n > 0) then
    return json_build_object('status', 'had');
  end if;
  if fu.id <> 'starter' and coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = fu.id), 0) >= v_max then
    return json_build_object('status', 'max', 'max', v_max);
  end if;
  if coalesce(pl.coins, 0) < fu.price then return json_build_object('status', 'coins', 'price', fu.price, 'coins', coalesce(pl.coins, 0)); end if;
  update pingpong_players set coins = coins - fu.price where id = pl.id returning * into pl;
  foreach v_id in array v_got loop
    insert into pingpong_home_furn(player_id, furn_id, n) values (pl.id, v_id, 1)
      on conflict (player_id, furn_id) do update set n = least(pingpong_home_furn.n + 1, v_max), updated_at = now();
  end loop;
  if fu.id = 'starter' then
    insert into pingpong_home_furn(player_id, furn_id, n) values (pl.id, 'starter', 1)
      on conflict (player_id, furn_id) do update set n = 1, updated_at = now();
  end if;
  f := pingpong__furn_of(pl.id);
  return json_build_object('status', 'ok', 'furn', f->'furn', 'starter', f->'starter', 'coins', pl.coins, 'price', fu.price, 'got', to_json(v_got));
end $$;

revoke all on function public.pingpong_furn_get(text) from public;
revoke all on function public.pingpong_furn_buy(text, text) from public;
grant execute on function public.pingpong_furn_get(text) to anon, authenticated;
grant execute on function public.pingpong_furn_buy(text, text) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_furn_get('');
