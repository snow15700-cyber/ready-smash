-- 149 🌅 내 집 꾸미기 '창밖' 탭 (docs/dev/home.md 8단계 마법 창 · 12/21 사용자 '창밖 탭 ㄱㄱ')
-- ⚠️ 현행 아님(P-06): pingpong_home_get → 156번 (고칠 땐 그 번호 파일을)
--  · 집 안에서 창을 보면 고른 경기장 풍경이 보임(마법 창) · 밖은 그대로 마을
--  · 고를 수 있는 것 = 내가 가진 바깥 경기장(pingpong_inventory의 bg_*): 출근길·퇴근길·소풍길·해변·눈 오는 밤 · 없음(null) = 창밖도 마을
--  · pingpong_home.win (null = 없음) · wyaw = 창밖 구도(경기장을 돌린 각도, 0~345 · 15°씩) · 이사해도 그대로 (사람에게 딸림)
--      pingpong_home_get → win·wyaw도 돌려줌 (나머지는 144와 같음 · 148은 가격 함수만이라 상관없음)
--      pingpong_home_win(p_token, p_win, p_yaw) → ok(win, wyaw) | no_house | not_owned | bad | no_session
--  여러 번 실행해도 됨. 144·148 다음에.

alter table public.pingpong_home add column if not exists win text;
alter table public.pingpong_home add column if not exists wyaw int not null default 0;

create or replace function public.pingpong_home_get(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); h pingpong_home;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into h from pingpong_home where player_id = pl.id;
  return json_build_object('status', 'ok', 'house', h.house, 'moves', coalesce(h.moves, 0),
    'layout', coalesce(h.layout, '[]'::jsonb), 'lver', coalesce(h.lver, 0), 'deco', coalesce(h.deco, '[]'::jsonb),
    'car', coalesce(h.car, 'roadster'), 'cats', to_json(coalesce(h.cats, '{}'::text[])),
    'win', h.win, 'wyaw', coalesce(h.wyaw, 0));
end $$;

create or replace function public.pingpong_home_win(p_token text, p_win text, p_yaw int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_win text := nullif(p_win, '');
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_yaw is null or p_yaw < 0 or p_yaw > 345 or p_yaw % 15 <> 0 then return json_build_object('status', 'bad'); end if;
  if v_win is not null and v_win not in ('commute', 'evening', 'picnic', 'beach', 'snow') then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_home where player_id = pl.id and house is not null) then return json_build_object('status', 'no_house'); end if;
  if v_win is not null and not exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = 'bg_' || v_win) then
    return json_build_object('status', 'not_owned');
  end if;
  update pingpong_home set win = v_win, wyaw = p_yaw, updated_at = now() where player_id = pl.id;
  return json_build_object('status', 'ok', 'win', v_win, 'wyaw', p_yaw);
end $$;

revoke all on function public.pingpong_home_get(text) from public;
revoke all on function public.pingpong_home_win(text, text, int) from public;
grant execute on function public.pingpong_home_get(text) to anon, authenticated;
grant execute on function public.pingpong_home_win(text, text, int) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_home_win('', null, 0);
