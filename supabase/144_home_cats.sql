-- 144 🐱 내 집 6-6 우리 집 고양이 여러 마리 (docs/dev/home.md 6-6, 12/19 사용자: "여러 마리로 하자 전부 다")
-- ⚠️ 현행 아님(P-06): pingpong_home_get → 148번 (고칠 땐 그 번호 파일을)
--  · ♥6(60점)인 고양이는 몇 마리든 '우리 집 고양이'로 → 내 집 안에 같이 삶
--  · pingpong_home.cats text[] (143의 cat 한 마리는 cats로 옮김 · cat 칸은 남겨 두지만 이제 안 씀)
--      pingpong_home_get → cats도 돌려줌 (나머지는 143과 같음)
--      pingpong_home_cats(p_token, p_cat, p_on) → ok(cats) | locked(need) | no_house | bad | no_session
--        p_on = true → 집에 들이기(♥6 필요) · false → 빼기
--  여러 번 실행해도 됨. 143 다음에.

alter table public.pingpong_home add column if not exists cats text[] not null default '{}';
update public.pingpong_home set cats = array[cat] where cat is not null and cats = '{}';

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb),
    'car', coalesce(h.car, 'roadster'), 'cats', to_json(coalesce(h.cats, '{}'::text[])));
end $$;

create or replace function public.pingpong_home_cats(p_token text, p_cat text, p_on boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_pts int;
  v_cats text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_cat is null or p_on is null or p_cat not in ('cheese', 'mackerel', 'calico', 'tuxedo', 'black', 'siamese') then return json_build_object('status', 'bad'); end if;
  select cats into v_cats from pingpong_home where player_id = pl.id and house is not null for update;
  if not found then return json_build_object('status', 'no_house'); end if;
  if p_on then
    select pts into v_pts from pingpong_cat where player_id = pl.id and cat_id = p_cat;
    if coalesce(v_pts, 0) < 60 then return json_build_object('status', 'locked', 'need', 6); end if;   -- ♥6 = 60점 (rules.js HOME_CAT_HEART)
    if not (p_cat = any(coalesce(v_cats, '{}'))) then v_cats := coalesce(v_cats, '{}') || p_cat; end if;
  else
    v_cats := array_remove(coalesce(v_cats, '{}'), p_cat);
  end if;
  update pingpong_home set cats = v_cats, cat = null, updated_at = now() where player_id = pl.id;
  return json_build_object('status', 'ok', 'cats', to_json(v_cats));
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_cats(text, text, boolean) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_cats(text, text, boolean) to anon, authenticated;
-- 143의 한 마리 함수는 이제 안 씀 → 지움
drop function if exists public.pingpong_home_cat(text, text);

select 1;
