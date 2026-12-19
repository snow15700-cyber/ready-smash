-- 134 📝 필기 노트 🕵️ 라이어 게임 — 투표 시간 30초 → 20초 (12/17 사용자: 토론·투표 각 20초)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_liar_tally → 142번 (고칠 땐 그 번호 파일을)
--  바뀌는 것: pingpong_liar_tally 하나 — 아직 투표 안 한 사람이 있어도 결과를 셀 수 있는 때를 '투표 열고 25초' → '18초'로
--  (화면 시계 20초보다 조금 일찍 = 사람마다 시계가 조금 달라도 0초에 바로 결과) · 나머지 규칙(코인·맞히기)은 132 그대로
--  여러 번 실행해도 됨 · 132·133 뒤에 실행 · 안 해도 게임은 돌아감(투표 끝에 5초쯤 '결과 세는 중'이 더 걸릴 뿐)

-- 결과 셈 (참가자 누구나 · 여러 번 불러도 됨): 투표 → (모두 했거나 18초) 한 명만 가장 많고 그게 라이어면 맞히기, 아니면 라이어 승
--   맞히기 → 28초 지나면 시민 승 · 끝났으면 결과 그대로. status: ok | no_session | no_game | not_player | wait
create or replace function public.pingpong_liar_tally(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games; mx int; tops uuid[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'vote' then
    if now() < g.vote_at + interval '18 seconds' and exists (select 1 from pingpong_liar_players where game_id = g.id and vote is null) then
      return json_build_object('status', 'wait');
    end if;
    select max(c) into mx from (select vote, count(*) c from pingpong_liar_players where game_id = g.id and vote is not null group by vote) x;
    select array_agg(vote) into tops from (select vote, count(*) c from pingpong_liar_players where game_id = g.id and vote is not null group by vote) x where c = mx;
    if mx is null or array_length(tops, 1) > 1 then perform pingpong__liar_end(g.id, 'liar', 'tie');
    elsif tops[1] <> g.liar then
      update pingpong_liar_games set top = tops[1] where id = g.id;
      perform pingpong__liar_end(g.id, 'liar', 'wrong');
    else
      update pingpong_liar_games set phase = 'guess', top = tops[1], guess_at = now() where id = g.id;
    end if;
  elsif g.phase = 'guess' then
    if now() < g.guess_at + interval '38 seconds' then return json_build_object('status', 'wait'); end if;
    perform pingpong__liar_end(g.id, 'city', 'timeout');
  elsif g.phase <> 'end' then return json_build_object('status', 'wait');
  end if;
  return pingpong__liar_json(g.id, pl.id);
end $$;

do $$ begin
  execute 'revoke all on function public.pingpong_liar_tally(text, uuid) from public';
  execute 'grant execute on function public.pingpong_liar_tally(text, uuid) to anon, authenticated';
end $$;

-- 확인용(실행 결과 맨 아래): {"status" : "no_session"}
select public.pingpong_liar_tally(null, '00000000-0000-0000-0000-000000000000');
