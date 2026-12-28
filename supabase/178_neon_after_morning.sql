-- 준비하시고, 스매시! — 178: 🌃 네온 출근길은 '출근길을 깨면' 열림 (docs/dev/commute/rework.md 3-6, 사용자 12/28)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 83 다음에.
--  · 판 시작 함수 하나만 다시 만듦(83의 것 + 조건 한 줄). 표·코인·기록은 안 건드림
--  · 옛 규칙(다른 코스 2개)으로 이미 연 사람도 그대로 열려 있음
--  · 규칙은 src/games/commute/rules.js · public/until09/js/21-gaiden.js와 같게
create or replace function public.pingpong_commute_start(p_token text, p_course text, p_mode text, p_car text, p_pet text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night', 'gaiden') or p_mode not in ('normal', 'endless')
     or p_car not in ('roadster', 'suv', 'light', 'drift', 'time', 'sleigh') then
    return json_build_object('status', 'bad');
  end if;
  if p_course = 'gaiden' and p_mode <> 'endless' then return json_build_object('status', 'bad'); end if;
  s := pingpong__cm_save(pl.id);
  if p_course = 'gaiden' and not ('morning' = any(s.clears)) and (select count(*) from unnest(s.clears) c where c in ('morning', 'evening', 'night')) < 2 then
    return json_build_object('status', 'locked');
  end if;
  if not (p_car = any(s.cars)) then return json_build_object('status', 'not_owned'); end if;
  update pingpong_commute_runs set dropped = true where player_id = pl.id and finished_at is null and not dropped;
  insert into pingpong_commute_runs (player_id, course, mode, car, pet)
    values (pl.id, p_course, p_mode, p_car, case when p_pet = any(s.pets) then p_pet end) returning id into rid;
  delete from pingpong_commute_runs where player_id = pl.id and id in (
    select id from pingpong_commute_runs where player_id = pl.id order by started_at desc offset 300);
  return json_build_object('status', 'ok', 'run', rid);
end $$;
revoke all on function public.pingpong_commute_start(text, text, text, text, text) from public;
grant execute on function public.pingpong_commute_start(text, text, text, text, text) to anon, authenticated;

select 'ok 178' as done;
