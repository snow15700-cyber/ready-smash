-- 준비하시고, 스매시! — 170: 🚗 09시 계정 연동을 했는지 알려 주기 (사용자 요청 12/27, docs/dev/commute/move.md 8장)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. 57 뒤 아무 때나.
--  · 읽기만 하는 새 함수 하나. 표·코인·기존 함수는 안 건드림. main 화면은 이 함수를 안 불러서 먼저 실행해도 됨
--  · 연동(옛 09시 이사 링크)을 한 번도 안 한 계정에만 메뉴에 빨간 '09시 계정 연동'이 보임. 실행 전에는 빨간 표시만 안 나옴

create or replace function public.pingpong_commute_linked(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'linked', exists (select 1 from pingpong_commute_moves where player_id = pl.id));
end $$;
revoke all on function public.pingpong_commute_linked(text) from public;
grant execute on function public.pingpong_commute_linked(text) to anon, authenticated;

select 'ok 170' as done;
