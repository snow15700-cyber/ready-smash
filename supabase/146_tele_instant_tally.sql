-- 🎨 텔레스트레이션 — 결과 화면 18초 대기 없이 즉시 코인 정산 (docs/dev/tele.md 5장, 12/19)
-- 145_memo_tele.sql 실행 뒤에 한 번 실행. 여러 번 실행해도 됨.
-- 바뀌는 것: pingpong_tele_tally 하나 — vote_open(이미 인원수×4초 대기 검증됨) 뒤 2초만 지나면 전원 표가 덜 차도 바로 집계·지급

create or replace function public.pingpong_tele_tally(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_tele_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_tele_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_tele_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'vote' then
    if now() < g.vote_at + interval '2 seconds'
       and exists (select 1 from pingpong_tele_players where game_id = g.id and (vote_draw is null or vote_guess is null)) then
      return json_build_object('status', 'wait');
    end if;
    perform pingpong__tele_end(g.id, 'ok');
  elsif g.phase <> 'end' then
    return json_build_object('status', 'wait');
  end if;
  return pingpong__tele_json(g.id, pl.id);
end $$;

do $$
begin
  execute 'revoke all on function public.pingpong_tele_tally(text, uuid) from public';
  execute 'grant execute on function public.pingpong_tele_tally(text, uuid) to anon, authenticated';
end $$;

-- 점검 (빈 토큰 → no_session)
select public.pingpong_tele_tally(null, '00000000-0000-0000-0000-000000000000');
