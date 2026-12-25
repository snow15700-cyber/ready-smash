-- 164 🎉 숨은 단골들 4단계 — 겨울 잔치·완전 정복 보상 (docs/dev/npc.md 6장, 12/25 사용자 확정)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 163 뒤 (159·161·163을 다시 실행하면 164도 다시).
--  · 겨울 잔치 = 단골 모두의 세 번째 부탁까지 → 무료 뽑기 10회 + 칭호 [축제의 주인공] · 완전 정복 = 모두의 마지막 부탁까지 → 30회 + 칭호 [부탁은 저에게]. 코인 없음, 한 사람에 한 번씩
--  · 다 했는지는 서버가 pingpong_npc를 직접 셈. 받은 기록은 pingpong_npc_got에 npc_id = 'party'·'master'로 (새 표 없음)
--  · 숫자는 src/games/npc/data.js(PARTY·MASTER)와 같게
--  · 확인: 마지막 줄 done = 'ok 164' · supabase/check_l01.sql 결과 0줄.

insert into public.pingpong_ach(id, grade) values ('npc_party', 3), ('npc_master', 3)
on conflict (id) do update set grade = excluded.grade;

-- 화면에 보내는 모양: 163 것 + party(잔치·정복 보상을 받았나). 이 칸이 없으면 화면은 잔치를 안 엶
create or replace function public.pingpong__npc_json(p_pid uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'open', to_json(pingpong__npc_open()),
    'npc', coalesce((select json_agg(json_build_object('id', r.npc_id, 'step', r.step, 'on', r.taken_at is not null, 'n', r.n,
             'goal', pingpong__npc_goal(r.npc_id, r.step),
             'big', case when r.npc_id = 'angler' and r.step = 4 and r.taken_at is not null then
                      (select count(*) from pingpong_fish_log l where l.player_id = p_pid and l.at >= r.taken_at and coalesce(l.score, l.cm) >= 88) end,
             'got', case when r.did_at >= r.taken_at then to_json(r.got) else '[]'::json end)
             order by r.found_at) from pingpong_npc r where r.player_id = p_pid), '[]'::json),
    'party', json_build_object(
      'party', exists (select 1 from pingpong_npc_got g where g.player_id = p_pid and g.npc_id = 'party'),
      'master', exists (select 1 from pingpong_npc_got g where g.player_id = p_pid and g.npc_id = 'master')),
    'player', (select pingpong__player_json(p) from pingpong_players p where p.id = p_pid))
$$;
revoke all on function public.pingpong__npc_json(uuid) from public, anon, authenticated;

-- 잔치('party')·완전 정복('master') 보상 받기 — 한 번씩만
create or replace function public.pingpong_npc_party(p_token text, p_kind text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  need int := case p_kind when 'party' then 3 when 'master' then 5 end;
  f int := case p_kind when 'party' then 10 when 'master' then 30 end;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if need is null then return json_build_object('status', 'bad'); end if;
  perform 1 from pingpong_players where id = pl.id for update;
  if exists (select 1 from unnest(pingpong__npc_open()) o
              where not exists (select 1 from pingpong_npc r where r.player_id = pl.id and r.npc_id = o and r.step >= need)) then
    return json_build_object('status', 'not_yet');
  end if;
  insert into pingpong_npc_got(player_id, npc_id, step, coins, free) values (pl.id, p_kind, need, 0, f) on conflict do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  update pingpong_players set free_pulls = free_pulls + f where id = pl.id;
  insert into pingpong_ach_got(player_id, ach_id) values (pl.id, 'npc_' || p_kind) on conflict do nothing;   -- 칭호만 (업적 코인은 없음)
  return (pingpong__npc_json(pl.id)::jsonb || jsonb_build_object('got', jsonb_build_object('npc', p_kind, 'step', need, 'coins', 0, 'free', f, 'title', 'npc_' || p_kind)))::json;
end $$;
revoke all on function public.pingpong_npc_party(text, text) from public;
grant execute on function public.pingpong_npc_party(text, text) to anon, authenticated;

select 'ok 164' as done;
