-- 168 🧭 숨은 단골 보상 조정 (docs/dev/npc.md 6장, 사용자 확정 12/27)
--  · 코인 ① 200 → 300 · ② 500 → 700 · ③ 1000 그대로 · ④ 1600 → 1400 · ⑤ 2800 → 2200, ⑤ 무료 뽑기 15 → 10회 (찾기 100 · 나머지 뽑기 그대로)
--  · 159의 pingpong_npc_claim을 숫자만 바꿔 다시 만듦. 이미 받은 코인·뽑기·진행은 안 바뀜
--  · 여러 번 실행해도 됨 · 159 뒤에 (159를 다시 실행하면 168도 다시). 확인: 마지막 줄 done = 'ok 168'

create or replace function public.pingpong_npc_claim(p_token text, p_npc text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_npc; c int; f int; v_item text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform 1 from pingpong_players where id = pl.id for update;
  perform pingpong__npc_eval(pl.id);
  select * into r from pingpong_npc where player_id = pl.id and npc_id = p_npc for update;
  if r.player_id is null then return json_build_object('status', 'not_found'); end if;
  if r.taken_at is null or r.step >= 5 or r.n < pingpong__npc_goal(p_npc, r.step) then return json_build_object('status', 'not_yet'); end if;
  c := (array[300, 700, 1000, 1400, 2200])[r.step + 1];
  f := (array[0, 3, 5, 7, 10])[r.step + 1];
  insert into pingpong_npc_got(player_id, npc_id, step, coins, free) values (pl.id, p_npc, r.step + 1, c, f) on conflict do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  update pingpong_npc set step = r.step + 1, taken_at = null, n = 0 where player_id = pl.id and npc_id = p_npc;
  update pingpong_players set coins = coins + c, free_pulls = free_pulls + f where id = pl.id;
  if r.step = 2 then v_item := 'head_npc_' || p_npc; elsif r.step = 4 then v_item := 'body_npc_' || p_npc; end if;
  if v_item is not null then insert into pingpong_inventory(player_id, item_id) values (pl.id, v_item) on conflict do nothing; end if;
  if r.step = 3 then insert into pingpong_ach_got(player_id, ach_id) values (pl.id, 'npc_' || p_npc) on conflict do nothing; end if;   -- 칭호만 (업적 코인은 없음)
  return (pingpong__npc_json(pl.id)::jsonb || jsonb_build_object('got', jsonb_build_object('npc', p_npc, 'step', r.step + 1, 'coins', c, 'free', f, 'item', v_item,
    'title', case when r.step = 3 then 'npc_' || p_npc end)))::json;
end $$;

revoke all on function public.pingpong_npc_claim(text, text) from public;
grant execute on function public.pingpong_npc_claim(text, text) to anon, authenticated;

select 'ok 168' as done;
