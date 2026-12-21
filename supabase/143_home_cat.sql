-- 143 🐱 내 집 6-6 우리 집 고양이 (docs/dev/home.md 6-6, cats.md ♥6)
-- ⚠️ 현행 아님(P-06): pingpong_home_get → 148번 (고칠 땐 그 번호 파일을)
--  · 고양이 하트 ♥6 새로 = 60점 (10점마다 ♥ — 하트는 원래 ♥5에서 멈춰 보였지만 점수는 계속 쌓여 왔음)
--  · ♥6인 고양이 한 마리를 '우리 집 고양이'로 → 내 집에 들어가면 집 안에 있음 (광장에선 전처럼 따라옴, 12/19 사용자)
--  · pingpong_home.cat (null = 없음) · 이사해도 그대로
--      pingpong_home_get → cat도 돌려줌 (나머지는 139와 같음)
--      pingpong_home_cat(p_token, p_cat) → ok(cat) | locked(need) | no_house | bad | no_session   (p_cat = null → 집 고양이 없음)
--  여러 번 실행해도 됨. 139 다음에.

alter table public.pingpong_home add column if not exists cat text;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb),
    'car', coalesce(h.car, 'roadster'), 'cat', h.cat);
end $$;

create or replace function public.pingpong_home_cat(p_token text, p_cat text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_pts int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_cat is not null and p_cat not in ('cheese', 'mackerel', 'calico', 'tuxedo', 'black', 'siamese') then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_home where player_id = pl.id and house is not null) then return json_build_object('status', 'no_house'); end if;
  if p_cat is not null then
    select pts into v_pts from pingpong_cat where player_id = pl.id and cat_id = p_cat;
    if coalesce(v_pts, 0) < 60 then return json_build_object('status', 'locked', 'need', 6); end if;   -- ♥6 = 60점 (rules.js HOME_CAT_HEART)
  end if;
  update pingpong_home set cat = p_cat, updated_at = now() where player_id = pl.id;
  return json_build_object('status', 'ok', 'cat', p_cat);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_cat(text, text) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_cat(text, text) to anon, authenticated;

select 1;
