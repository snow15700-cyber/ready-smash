-- 준비하시고, 스매시! — 122: 🏢 부동산에서 집 사기·이사 (🏠 내 집 7단계 7-2, docs/dev/home.md · 사용자 확정 12/15)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_home_buy → 135번 / pingpong_home_get → 144번 / pingpong__house_price → 148번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 119 다음에 (120·121과는 상관없음).
--
--  · 표 하나 + 브라우저용 함수 2개 추가만 (옛 함수·표 안 바꿈)
--  · 집 = 8채 중 하나 (id 앞 숫자가 크기: 1 원룸 · 2 투룸 · 3 쓰리룸). src/games/home/plans.js HOUSE_PLANS id와 같게
--  · 가격은 서버가 크기로 정함: 원룸 2,000 · 투룸 6,000 · 쓰리룸 15,000 (src/games/home/rules.js HOUSE_PRICE와 같게)
--  · 집은 한 채만: 다른 집을 사면 그 집으로 이사 — 옛 집은 없어지고 코인은 돌려받지 않음. 순서 없이 아무거나 바로
--  · 🚨 상점 닫기(96·120)가 켜져 있으면 못 삼 (테스트 계정은 120 규칙대로 예외)
--  · 코인 기록(97 트리거)에는 src = 'home_buy'로 저절로 남음
--
--  pingpong_home_get(p_token) → ok(house: '1-A' | null, moves)
--  pingpong_home_buy(p_token, p_house) → ok(house, coins, price, moved_from) | same | coins(price) | bad | shop_closed | no_session

create table if not exists public.pingpong_home (
  player_id  uuid primary key references public.pingpong_players(id) on delete cascade,
  house      text not null,
  moves      int  not null default 0,          -- 이사한 횟수 (처음 산 것은 0)
  bought_at  timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.pingpong_home enable row level security;
revoke all on public.pingpong_home from anon, authenticated;

-- 집 id → 가격 (모르는 id면 null)
create or replace function public.pingpong__house_price(p_house text) returns int
language sql immutable set search_path = public, extensions as $$
  select case when p_house = any(array['1-A', '1-B', '1-C', '2-A', '2-B', '2-C', '3-A', '3-B']) then
    case left(p_house, 1) when '1' then 2000 when '2' then 6000 when '3' then 15000 end end
$$;
revoke all on function public.pingpong__house_price(text) from public, anon, authenticated;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0));
end $$;

create or replace function public.pingpong_home_buy(p_token text, p_house text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_price int := pingpong__house_price(p_house);
  v_old text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if v_price is null then return json_build_object('status', 'bad'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;
  -- 같은 사람이 두 번 동시에 눌러도 한 번만 (선수 줄을 잠그고 다시 읽음)
  select * into pl from pingpong_players where id = pl.id for update;
  select house into v_old from pingpong_home where player_id = pl.id for update;
  if v_old = p_house then return json_build_object('status', 'same', 'house', v_old); end if;
  if coalesce(pl.coins, 0) < v_price then return json_build_object('status', 'coins', 'price', v_price, 'coins', coalesce(pl.coins, 0)); end if;
  update pingpong_players set coins = coins - v_price where id = pl.id returning * into pl;
  insert into pingpong_home(player_id, house) values (pl.id, p_house)
    on conflict (player_id) do update set house = excluded.house, moves = pingpong_home.moves + 1, updated_at = now();
  return json_build_object('status', 'ok', 'house', p_house, 'coins', pl.coins, 'price', v_price, 'moved_from', v_old);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_buy(text, text) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_buy(text, text) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_home_get('');
