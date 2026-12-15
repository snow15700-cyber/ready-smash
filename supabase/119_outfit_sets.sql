-- 준비하시고, 스매시! — 119: 👕 옷 세트 3칸 (🏠 내 집 1단계, docs/dev/home.md 4장 1단계 · 사용자 확정 12/14)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 118 다음에.
--
--  · 표 하나 + 브라우저용 함수 4개 추가만 (옛 함수·표·코인 안 바꿈)
--  · 저장: 지금 장착(서버에 있는 equip) 중 9칸(몸·머리·얼굴·악세사리·탁구채·공·탁구대·배경·스매시)을 그대로 복사
--          → 브라우저가 보낸 아이템 목록은 받지 않음(가진 것인지 따로 확인할 필요 없음). 감정표현·칭호는 세트에 안 들어감
--  · 입기: 세트의 9칸을 한 번에 장착. 지금 가진 것만 입히고, 없는 것(없어진 아이템)은 그 칸을 그대로 두고 skipped로 알려 줌
--          세트에 없는 칸 = 기본(장착 해제)
--  · 아이콘: 정해진 이모지 8개 중 하나만 (자유 글 없음)
--  · 실행 전엔 test 화면의 옷 세트 칸이 '서버 준비 중'으로만 보임

create table if not exists public.pingpong_outfit_sets (
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  slot       int  not null check (slot between 1 and 3),
  look       jsonb not null default '{}'::jsonb,
  icon       text not null default '👕',
  updated_at timestamptz not null default now(),
  primary key (player_id, slot)
);
alter table public.pingpong_outfit_sets enable row level security;
revoke all on public.pingpong_outfit_sets from anon, authenticated;

-- 세트에 들어가는 칸 (src/items.js DEFAULTS 키와 같게 — 바꾸면 src/outfitSets.js SET_CATS도)
create or replace function public.pingpong__outfit_cats() returns text[]
language sql immutable set search_path = public, extensions as $$
  select array['body', 'head', 'face', 'acc', 'paddle', 'ball', 'table', 'bg', 'smash']::text[]
$$;
-- 고를 수 있는 아이콘 (src/outfitSets.js SET_ICONS와 같게)
create or replace function public.pingpong__outfit_icons() returns text[]
language sql immutable set search_path = public, extensions as $$
  select array['👕', '😎', '⭐', '🔥', '🏓', '🎣', '🎄', '💤']::text[]
$$;
revoke all on function public.pingpong__outfit_cats() from public, anon, authenticated;
revoke all on function public.pingpong__outfit_icons() from public, anon, authenticated;

create or replace function public.pingpong__outfit_sets_json(p_player uuid) returns json
language sql stable set search_path = public, extensions as $$
  select coalesce(json_agg(json_build_object('slot', slot, 'look', look, 'icon', icon) order by slot), '[]'::json)
  from pingpong_outfit_sets where player_id = p_player
$$;
revoke all on function public.pingpong__outfit_sets_json(uuid) from public, anon, authenticated;

-- 세트 목록. { status, sets: [{ slot, look, icon }] } (빈 칸은 목록에 없음)
create or replace function public.pingpong_outfit_sets_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'sets', pingpong__outfit_sets_json(pl.id));
end $$;

-- 지금 옷을 세트 칸에 저장 (덮어쓰기). p_icon = 아이콘 목록 중 하나
create or replace function public.pingpong_outfit_set_save(p_token text, p_slot int, p_icon text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_look jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_slot is null or p_slot not between 1 and 3 or p_icon is null or not (p_icon = any(pingpong__outfit_icons())) then
    return json_build_object('status', 'bad');
  end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_look
    from jsonb_each(coalesce(pl.equip, '{}'::jsonb)) e
    where e.key = any(pingpong__outfit_cats()) and jsonb_typeof(e.value) = 'string';
  insert into pingpong_outfit_sets(player_id, slot, look, icon, updated_at) values (pl.id, p_slot, v_look, p_icon, now())
    on conflict (player_id, slot) do update set look = excluded.look, icon = excluded.icon, updated_at = now();
  return json_build_object('status', 'ok', 'sets', pingpong__outfit_sets_json(pl.id));
end $$;

-- 아이콘만 바꾸기 (옷은 그대로). 빈 칸이면 empty
create or replace function public.pingpong_outfit_set_icon(p_token text, p_slot int, p_icon text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_slot is null or p_slot not between 1 and 3 or p_icon is null or not (p_icon = any(pingpong__outfit_icons())) then
    return json_build_object('status', 'bad');
  end if;
  update pingpong_outfit_sets set icon = p_icon, updated_at = now() where player_id = pl.id and slot = p_slot;
  if not found then return json_build_object('status', 'empty'); end if;
  return json_build_object('status', 'ok', 'sets', pingpong__outfit_sets_json(pl.id));
end $$;

-- 세트 입기: 9칸을 한 번에. 가진 것만, 없는 것은 그 칸 그대로 + skipped. 결과는 상점 정보(pingpong__shop_json) + skipped
create or replace function public.pingpong_outfit_set_wear(p_token text, p_slot int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_look jsonb;
  v_equip jsonb;
  v_cat text;
  v_item text;
  v_skipped text[] := '{}';
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_slot is null or p_slot not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select look into v_look from pingpong_outfit_sets where player_id = pl.id and slot = p_slot;
  if v_look is null then return json_build_object('status', 'empty'); end if;
  v_equip := coalesce(pl.equip, '{}'::jsonb);
  foreach v_cat in array pingpong__outfit_cats() loop
    v_item := v_look->>v_cat;
    if v_item is null then
      v_equip := v_equip - v_cat; -- 세트에 없는 칸 = 기본
    elsif exists (select 1 from pingpong_inventory v join pingpong_items i on i.id = v.item_id
                  where v.player_id = pl.id and v.item_id = v_item and i.cat = v_cat) then
      v_equip := v_equip || jsonb_build_object(v_cat, v_item);
    else
      v_skipped := v_skipped || v_item; -- 지금 없는 아이템: 그 칸은 그대로
    end if;
  end loop;
  update pingpong_players set equip = v_equip where id = pl.id returning * into pl;
  return (pingpong__shop_json(pl)::jsonb || jsonb_build_object('skipped', to_jsonb(v_skipped)))::json;
end $$;

revoke all on function public.pingpong_outfit_sets_get(text) from public;
revoke all on function public.pingpong_outfit_set_save(text, int, text) from public;
revoke all on function public.pingpong_outfit_set_icon(text, int, text) from public;
revoke all on function public.pingpong_outfit_set_wear(text, int) from public;
grant execute on function public.pingpong_outfit_sets_get(text) to anon, authenticated;
grant execute on function public.pingpong_outfit_set_save(text, int, text) to anon, authenticated;
grant execute on function public.pingpong_outfit_set_icon(text, int, text) to anon, authenticated;
grant execute on function public.pingpong_outfit_set_wear(text, int) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_outfit_sets_get('');
