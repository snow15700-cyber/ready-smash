-- 185 🍞 김제빵 챌린지에서 친 랠리도 '김제빵의 부탁'(단골손님)에 셈 (docs/dev/kimch.md 5장, npc.md)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 새 함수 하나뿐이고 기존 표·함수·코인은 안 건드림. 159 뒤에.
--  · p_hits = 이번 랠리에서 내가 친 횟수. 랠리 연습(pingpong_ai_rally)과 같은 시계(ai_at)를 써서 1.2초에 1번까지만 세고, 둘을 같이 해도 두 번 안 셈
--  · 코인·최고 랠리 기록은 안 줌 (챌린지 코인은 처음 통과할 때만)
--  · 확인: 마지막 줄 done = 'ok 185' · supabase/check_l01.sql 결과 0줄.
create or replace function public.pingpong_kimch_rally(p_token text, p_hits int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  hits int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  hits := least(greatest(coalesce(p_hits, 0), 0), 9999,
    case when pl.ai_at is null then 0 else floor(extract(epoch from now() - pl.ai_at) / 1.2)::int + 1 end);
  update pingpong_players set ai_at = now() where id = pl.id;
  return json_build_object('status', 'ok', 'npc', case when hits > 0 then pingpong__npc_rally(pl.id, hits) end);
end $$;
revoke all on function public.pingpong_kimch_rally(text, int) from public;
grant execute on function public.pingpong_kimch_rally(text, int) to anon, authenticated;

select 'ok 185' as done;
