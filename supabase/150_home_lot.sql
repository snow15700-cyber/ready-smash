-- 150 🏘️ 사람마다 다른 땅 + '동' (docs/dev/village.md 16장 · 12/22 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong_home_get → 156번 (고칠 땐 그 번호 파일을)
--  · 겨울 마을 하나 = 22칸 (원룸 1-1~1-8 · 투룸 2-1~2-8 · 쓰리룸 3-1~3-6, src/games/village/map.js LOTS와 같게)
--  · 집을 사면 1동부터 그 크기의 빈 땅을 받음. 그 크기가 다 차면 2동, 3동 … (끝없이)
--  · 크기가 다른 집으로 이사하면 땅도 바뀌고 옛 땅은 빔 · 같은 크기 안에서 집만 바꾸면 땅은 그대로
--  · 이미 집이 있는 사람은 산 순서대로 한 번에 나눠 줌
--  · 집 사기 함수(135)는 그대로: 표의 트리거가 땅을 정함 → 두 명이 동시에 사도 같은 땅이 안 나옴(잠금 + 고유 색인)
--      pingpong_home_get → dong·lot도 돌려줌 (나머지는 149와 같음)
--      pingpong_home_village(p_dong) → ok(dong, dongs, homes: [{lot, house, nick}]) | bad   ← 그 동에 누가 사는지 (닉네임은 랭킹처럼 누구나 볼 수 있음)
--  여러 번 실행해도 됨 (받은 땅은 안 바뀜). 149 다음에.

alter table public.pingpong_home add column if not exists dong int;
alter table public.pingpong_home add column if not exists lot text;
create unique index if not exists pingpong_home_lot_uq on public.pingpong_home (dong, lot);

create or replace function public.pingpong__home_lot_trg() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_size text := left(new.house, 1); v_max int;
begin
  if new.house is null then new.dong := null; new.lot := null; return new; end if;
  if new.lot is not null and new.dong is not null and left(new.lot, 1) = v_size then return new; end if; -- 같은 크기 = 땅 그대로
  perform pg_advisory_xact_lock(hashtext('pingpong_home_lot'));
  v_max := case v_size when '3' then 6 else 8 end;
  -- 1동부터 빈 땅 (가운데 번호부터 채움: 5 4 6 3 7 2 8 1 / 쓰리룸 4 3 5 2 6 1)
  select d, v_size || '-' || i into new.dong, new.lot
    from generate_series(1, (select coalesce(max(dong), 0) + 1 from pingpong_home)) d, generate_series(1, v_max) i
   where not exists (select 1 from pingpong_home h where h.dong = d and h.lot = v_size || '-' || i and h.player_id <> new.player_id)
   order by d, abs(i - (v_max / 2 + 1)), i
   limit 1;
  return new;
end $$;
revoke all on function public.pingpong__home_lot_trg() from public, anon, authenticated;

drop trigger if exists pingpong_home_lot on public.pingpong_home;
create trigger pingpong_home_lot before insert or update of house on public.pingpong_home
  for each row execute function public.pingpong__home_lot_trg();

-- 이미 집이 있는 사람: 산 순서대로
do $$
declare r record;
begin
  for r in select player_id from public.pingpong_home where house is not null and (lot is null or dong is null) order by bought_at, player_id loop
    update public.pingpong_home set house = house where player_id = r.player_id;
  end loop;
end $$;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb),
    'car', coalesce(h.car, 'roadster'), 'cats', to_json(coalesce(h.cats, '{}'::text[])),
    'win', h.win, 'wyaw', coalesce(h.wyaw, 0), 'dong', h.dong, 'lot', h.lot);
end $$;

create or replace function public.pingpong_home_village(p_dong int) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if p_dong is null or p_dong < 1 or p_dong > 9999 then return json_build_object('status', 'bad'); end if;
  return json_build_object('status', 'ok', 'dong', p_dong,
    'dongs', (select coalesce(max(dong), 1) from pingpong_home),
    'homes', (select coalesce(json_agg(json_build_object('lot', h.lot, 'house', h.house, 'nick', p.nick) order by h.lot), '[]'::json)
                from pingpong_home h join pingpong_players p on p.id = h.player_id where h.dong = p_dong));
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_village(int) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_village(int) to anon, authenticated;

-- 확인: 집이 있는 사람 수(homes) = 땅을 받은 사람 수(lots)
select count(*) filter (where house is not null) as homes, count(lot) as lots, max(dong) as dongs from public.pingpong_home;
