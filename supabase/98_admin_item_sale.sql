-- 준비하시고, 스매시! — 98: 🛠️ 관리자 🏷️ 아이템 하나씩 판매 중지 (HANDOVER A-01 '아이템 개별 판매 중지', 94 관리자 로그인 위에)
-- ⚠️ 현행 아님(P-06): pingpong__item_lock → 159번 / pingpong__shop_json → 165번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 94를 먼저 실행해 둔 상태여야 한다.
--
--  · 판매 중지 = 뽑기에서 안 나오고 직접 사기·조각 교환도 안 됨(pingpong_items.on_sale = false, 06부터 쓰던 칸).
--    이미 가진 사람은 그대로(장착도 그대로).
--  · 하나씩 못 바꾸는 것: 🎄 크리스마스 통(pool 'xmas' — 운영 탭 '크리스마스 판매 모두 켜기/끄기'로만) ·
--    🏆 업적 보상 옷(pingpong_ach_items, 원래 안 팖)
--  · 상점 정보(pingpong__shop_json, 81 본문)에 'off' = 판매 중지된 아이템 id(xmas 통 제외)를 더 보냄
--    → 게임이 뽑기 목록·사기 단추에서 뺌. (06·25·81을 다시 실행하면 'off'가 빠지니 그 뒤 98도 다시 실행)
--
-- 함수 (관리자 토큰 필요, 공통 결과 no_admin · need_reason · bad · not_found):
--  · pingpong_admin_items(p_token) → ok(items: [{ id, pool, cat, grade, on_sale, owners, lock }])  lock = 'xmas' | 'ach' | null
--  · pingpong_admin_item_sale(p_token, p_item, p_on, p_reason) → ok(id, on_sale) | item_locked(lock)
--  변경 기록 action: item_sale (target = 아이템 id, before/after {on_sale}) — 되돌리기 가능

-- 하나씩 못 바꾸는 아이템인가: 'xmas' | 'ach' | null
create or replace function public.pingpong__item_lock(p_id text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case
    when exists (select 1 from pingpong_items where id = p_id and pool = 'xmas') then 'xmas'
    when exists (select 1 from pingpong_ach_items where item_id = p_id) then 'ach'
  end
$$;
revoke all on function public.pingpong__item_lock(text) from public, anon, authenticated;

create or replace function public.pingpong_admin_items(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'items', coalesce((
    select json_agg(json_build_object('id', i.id, 'pool', i.pool, 'cat', i.cat, 'grade', i.grade, 'on_sale', i.on_sale,
                                      'owners', coalesce(o.n, 0), 'lock', pingpong__item_lock(i.id)) order by i.pool, i.cat, i.id)
    from pingpong_items i
    left join (select item_id, count(*) n from pingpong_inventory group by item_id) o on o.item_id = i.id), '[]'::json));
end $$;

create or replace function public.pingpong_admin_item_sale(p_token text, p_item text, p_on boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); itm pingpong_items; lk text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_on is null then return json_build_object('status', 'bad'); end if;
  select * into itm from pingpong_items where id = p_item for update;
  if itm.id is null then return json_build_object('status', 'not_found'); end if;
  lk := pingpong__item_lock(itm.id);
  if lk is not null then return json_build_object('status', 'item_locked', 'lock', lk); end if;
  update pingpong_items set on_sale = p_on where id = itm.id;
  perform pingpong__admin_write(a.name, 'item_sale', itm.id, jsonb_build_object('on_sale', itm.on_sale), jsonb_build_object('on_sale', p_on), p_reason);
  return json_build_object('status', 'ok', 'id', itm.id, 'on_sale', p_on);
end $$;

revoke all on function public.pingpong_admin_items(text) from public;
revoke all on function public.pingpong_admin_item_sale(text, text, boolean, text) from public;
grant execute on function public.pingpong_admin_items(text) to anon, authenticated;
grant execute on function public.pingpong_admin_item_sale(text, text, boolean, text) to anon, authenticated;

-- 상점 정보 + 'off' (81 본문 그대로에 off만 더함)
create or replace function public.pingpong__shop_json(p public.pingpong_players) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'player', pingpong__player_json(p),
    'owned', coalesce((select json_agg(item_id) from pingpong_inventory where player_id = p.id), '[]'::json),
    'pity', json_build_object('char', p.pity_char, 'arena', p.pity_arena, 'xmas', p.pity_xmas),
    'free', p.free_pulls,
    'off', coalesce((select json_agg(id order by id) from pingpong_items where not on_sale and pool <> 'xmas'), '[]'::json))   -- 98
$$;
revoke all on function public.pingpong__shop_json(public.pingpong_players) from public, anon, authenticated;
