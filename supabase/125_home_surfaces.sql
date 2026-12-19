-- 준비하시고, 스매시! — 125: 🎨 가구점에서 벽지·바닥 사기 (🏠 내 집 3단계 ④-2, docs/dev/home.md · 사용자 확정 12/15)
-- ⚠️ 현행 아님(P-06): pingpong_furn_buy → 136번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 123 다음에.
--
--  · 가구 표(pingpong_furniture)에 벽지 8 · 바닥 6 줄 추가 — 모두 500코인(상점 '일반' 직접 구매 값)
--      벽지: w_cream 크림 · w_mint 민트 · w_sky 하늘 · w_blush 분홍 · w_stripe 줄무늬 · w_dot 물방울 · w_plank 나무 판자 · w_pong 탁구 무늬
--      바닥: f_oak 나무 마루 · f_pale 밝은 마루 · f_walnut 짙은 마루 · f_check 체크 타일 · f_carpet 포근한 카펫 · f_table 탁구대 바닥
--      목록은 src/games/home/surfaces.js와 같게, 가격은 rules.js SURF_PRICE와 같게
--  · 벽지·바닥은 한 번 사면 모든 방에 몇 번이든 씀 → 하나만 가짐 (두 번째는 'had')
--  · pingpong_furn_buy만 바꿈 (123에서 벽지·바닥 한 개 제한만 더함, 다른 규칙 그대로) · 표 모양은 안 바꿈
--  · 방에 붙이고 저장하기는 다음 단계(④-3)
--
--  pingpong_furn_buy(p_token, p_id) → ok(furn, starter, coins, price, got) | coins | had(스타터팩·벽지·바닥 이미 가짐)
--                                     | max(가구 40개) | off | bad | shop_closed | no_session

insert into public.pingpong_furniture(id, price, sort) values
  ('w_cream', 500, 20), ('w_mint', 500, 21), ('w_sky', 500, 22), ('w_blush', 500, 23),
  ('w_stripe', 500, 24), ('w_dot', 500, 25), ('w_plank', 500, 26), ('w_pong', 500, 27),
  ('f_oak', 500, 30), ('f_pale', 500, 31), ('f_walnut', 500, 32), ('f_check', 500, 33), ('f_carpet', 500, 34), ('f_table', 500, 35)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

-- 벽지·바닥인지 (id가 w_ / f_ 로 시작)
create or replace function public.pingpong__is_surface(p_id text) returns boolean
language sql immutable set search_path = public as $$
  select p_id like 'w\_%' or p_id like 'f\_%'
$$;
revoke all on function public.pingpong__is_surface(text) from public, anon, authenticated;

create or replace function public.pingpong_furn_buy(p_token text, p_id text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  fu pingpong_furniture;
  v_got text[];
  v_max int := 40;   -- 가구마다 가질 수 있는 수 (한 집 가구 상한 rules.js FURN_MAX와 같게)
  v_id text;
  v_surf boolean;
  f json;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into fu from pingpong_furniture where id = p_id;
  if fu.id is null then return json_build_object('status', 'bad'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;
  if not fu.on_sale then return json_build_object('status', 'off'); end if;
  v_surf := pingpong__is_surface(fu.id);
  if v_surf then v_max := 1; end if; -- 🎨 벽지·바닥은 하나만
  v_got := case when fu.id = 'starter' then array['bed', 'deskB', 'chair', 'rug', 'lamp', 'plant', 'tank', 'frame'] else array[fu.id] end;
  -- 같은 사람이 두 번 동시에 눌러도 한 번만 (선수 줄을 잠그고 다시 읽음)
  select * into pl from pingpong_players where id = pl.id for update;
  if fu.id = 'starter' and exists(select 1 from pingpong_home_furn where player_id = pl.id and furn_id = 'starter' and n > 0) then
    return json_build_object('status', 'had');
  end if;
  if fu.id <> 'starter' and coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = fu.id), 0) >= v_max then
    if v_surf then return json_build_object('status', 'had'); end if;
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

revoke all on function public.pingpong_furn_buy(text, text) from public;
grant execute on function public.pingpong_furn_buy(text, text) to anon, authenticated;

-- 확인: 아래 줄 → 14
select count(*) from public.pingpong_furniture where public.pingpong__is_surface(id);
