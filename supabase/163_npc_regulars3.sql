-- 163 🧭 숨은 단골들 3단계 — 겨울 마을 셋: 가짜 펭귄·눈사람 아이·별 보는 사람 (docs/dev/npc.md, 12/25 사용자 요청)
-- ⚠️ 현행 아님(P-06): pingpong__npc_json → 164번 / pingpong__npc_eval·pingpong_npc_did → 186번 / pingpong__npc_goal → 189번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 161 뒤 (159나 161을 다시 실행하면 163도 다시).
--  · 보상·받기·찾기 규칙은 159 그대로. 새 사람 셋과 세는 법만 더함 (먼저 넷은 161 그대로)
--  · 마을 놀이(춤·퍽·눈썰매·눈사람·별 조각·수수께끼)는 서버에 기록이 없음 → 화면이 알려 주면(pingpong_npc_did) 서버가 셈.
--    받은 뒤 하나하나에 걸리는 최소 시간보다 빠르면 'fast'로 거절 (춤 1초 · 골 3초 · 노래 한 곡 100초 · 썰매 8초 · 눈사람 25초 · 밀기 8초 · 별 조각 2초 · 수수께끼 3초)
--  · 별 보는 사람 ⑤ = 다른 단골 중 마지막 부탁까지 끝낸 사람 3명 (전에 끝냈어도 셈)
--  · 숫자는 src/games/npc/data.js(DID·GAP·quests)와 같게
--  · 확인: 마지막 줄 done = 'ok 163' · supabase/check_l01.sql 결과 0줄.

alter table public.pingpong_npc add column if not exists did_at timestamptz;                      -- 마지막으로 센 때 (taken_at보다 앞이면 지난 부탁 것)
alter table public.pingpong_npc add column if not exists got int[] not null default '{}';         -- 이번 부탁에서 찾은 별 조각·수수께끼 번호

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('head_npc_penguin', 'char', 'head', 'rare', false), ('body_npc_penguin', 'char', 'body', 'rare', false),
  ('head_npc_snowkid', 'char', 'head', 'rare', false), ('body_npc_snowkid', 'char', 'body', 'rare', false),
  ('head_npc_star',    'char', 'head', 'rare', false), ('body_npc_star',    'char', 'body', 'rare', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = false;
insert into public.pingpong_ach(id, grade) values ('npc_penguin', 2), ('npc_snowkid', 2), ('npc_star', 2)
on conflict (id) do update set grade = excluded.grade;

-- 지금 만날 수 있는 사람 · 부탁 목표 (data.js OPEN·quests)
create or replace function public.pingpong__npc_open() returns text[] language sql immutable as $$
  select array['baker', 'late', 'angler', 'butler', 'penguin', 'snowkid', 'star'] $$;
create or replace function public.pingpong__npc_goal(p_npc text, p_step int) returns int language sql immutable as $$
  select (case p_npc when 'baker' then array[100, 500, 60, 2000, 150] when 'late' then array[60, 10, 60, 40, 164]
                     when 'angler' then array[10, 8, 3, 3, 1] when 'butler' then array[3, 10, 30, 80, 2]
                     when 'penguin' then array[60, 10, 1, 80, 4] when 'snowkid' then array[3, 2, 3, 8, 5] when 'star' then array[5, 3, 20, 5, 3] end)[p_step + 1] $$;
revoke all on function public.pingpong__npc_open(), public.pingpong__npc_goal(text, int) from public, anon, authenticated;

-- 진행 다시 세기 (줄어들지는 않음). 먼저 넷은 161 그대로, 별 보는 사람 ⑤만 더함
create or replace function public.pingpong__npc_eval(p_pid uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_npc; g int; v numeric;
begin
  for r in select * from pingpong_npc where player_id = p_pid and npc_id in ('late', 'angler', 'butler', 'star') and taken_at is not null and step < 5 order by npc_id for update loop
    g := pingpong__npc_goal(r.npc_id, r.step); v := 0;
    if r.npc_id = 'late' then   -- 🚗 부탁을 받은 뒤 시작해서 끝낸 09시 판
      select case r.step
          when 0 then max(c.secs) filter (where c.course = 'morning')
          when 1 then sum(c.secs) / 60
          when 2 then max(c.secs) filter (where c.course in ('evening', 'night'))
          when 3 then sum(c.secs) / 60
          else max(case when c.secs >= 163.4 then 164 else c.secs end) filter (where c.course = 'gaiden')   -- 노래 한 바퀴 = 163.4초 (147의 cm_neon_lap)
        end into v
        from pingpong_commute_runs c
        where c.player_id = p_pid and not c.dropped and c.finished_at is not null and c.started_at >= r.taken_at;
    elsif r.npc_id = 'angler' then   -- 🎣 부탁을 받은 뒤 잡은 물고기 (크기 점수: 월척 88 · 대물 110)
      select case r.step
          when 0 then count(*)
          when 1 then count(*) filter (where f.grade in ('rare', 'legend'))
          when 2 then count(*) filter (where coalesce(l.score, l.cm) >= 88)
          when 3 then count(*) filter (where f.grade = 'legend')
          else case when count(*) filter (where coalesce(l.score, l.cm) >= 110) >= 1 or count(*) filter (where coalesce(l.score, l.cm) >= 88) >= 12 then 1 else 0 end
        end into v
        from pingpong_fish_log l join pingpong_fish f on f.id = l.fish_id
        where l.player_id = p_pid and l.at >= r.taken_at;
    elsif r.npc_id = 'star' then   -- 🔭 ①~④는 pingpong_npc_did가 더함
      if r.step = 4 then select count(*) into v from pingpong_npc o where o.player_id = p_pid and o.npc_id <> 'star' and o.step >= 5; end if;
    elsif r.step = 0 then   -- 🐱 서로 다른 고양이 (②③④ 밥은 아래 방아쇠가 더함)
      select count(*) into v from pingpong_cat c where c.player_id = p_pid and c.touch_at >= r.taken_at;
    elsif r.step = 4 then
      select count(*) into v from pingpong_cat c where c.player_id = p_pid and c.pts >= 50;
    end if;
    update pingpong_npc set n = greatest(r.n, least(g, floor(coalesce(v, 0))::int)) where player_id = p_pid and npc_id = r.npc_id;
  end loop;
end $$;
revoke all on function public.pingpong__npc_eval(uuid) from public, anon, authenticated;

-- 화면에 보내는 모양: 161 것 + got(이번 부탁에서 찾은 별 조각·수수께끼 번호)
create or replace function public.pingpong__npc_json(p_pid uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'open', to_json(pingpong__npc_open()),
    'npc', coalesce((select json_agg(json_build_object('id', r.npc_id, 'step', r.step, 'on', r.taken_at is not null, 'n', r.n,
             'goal', pingpong__npc_goal(r.npc_id, r.step),
             'big', case when r.npc_id = 'angler' and r.step = 4 and r.taken_at is not null then
                      (select count(*) from pingpong_fish_log l where l.player_id = p_pid and l.at >= r.taken_at and coalesce(l.score, l.cm) >= 88) end,
             'got', case when r.did_at >= r.taken_at then to_json(r.got) else '[]'::json end)
             order by r.found_at) from pingpong_npc r where r.player_id = p_pid), '[]'::json),
    'player', (select pingpong__player_json(p) from pingpong_players p where p.id = p_pid))
$$;
revoke all on function public.pingpong__npc_json(uuid) from public, anon, authenticated;

-- 🏔️ 방금 한 일 (games/npc/did.js). p_kind에 맞는 부탁을 받고 있을 때만 셈. p_n = 몇 번(초) · 별 조각·수수께끼는 번호 · push는 1 완벽 / 0 빗나감 · rush는 1분 안에 넣은 골
create or replace function public.pingpong_npc_did(p_token text, p_kind text, p_n int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_npc; v_npc text; g int; gap int; since numeric; v_got int[]; k int := 1;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  v_npc := case when p_kind in ('dance', 'goal', 'song', 'rush') then 'penguin' when p_kind in ('sled', 'snowman', 'push') then 'snowkid' when p_kind in ('piece', 'riddle') then 'star' end;
  if v_npc is null or p_n is null then return json_build_object('status', 'bad'); end if;
  select * into r from pingpong_npc where player_id = pl.id and npc_id = v_npc and taken_at is not null and step < 5 for update;
  if r.player_id is null or p_kind is distinct from (case v_npc when 'penguin' then array['dance', 'goal', 'song', 'goal', 'rush']
      when 'snowkid' then array['sled', 'snowman', 'push', 'snowman', 'push'] else array['piece', 'riddle', 'piece', 'riddle', null] end)[r.step + 1] then
    return json_build_object('status', 'skip');
  end if;
  g := pingpong__npc_goal(v_npc, r.step);
  v_got := case when r.did_at >= r.taken_at then r.got else '{}'::int[] end;
  gap := case p_kind when 'dance' then 1 when 'goal' then 3 when 'song' then 100 when 'rush' then 3 when 'sled' then 8 when 'snowman' then 25 when 'push' then 8 when 'piece' then 2 else 3 end;
  since := extract(epoch from now() - greatest(r.taken_at, coalesce(r.did_at, r.taken_at)));
  if r.n < g then
    if p_kind = 'push' and p_n = 0 then   -- 빗나감: 연속(⑤)이면 처음부터
      if r.step = 4 then r.n := 0; end if; k := 0;
    elsif p_kind = 'rush' then
      if p_n < 1 or p_n > g then return json_build_object('status', 'bad'); end if;
      since := extract(epoch from now() - r.taken_at);
      if since < p_n * gap then return json_build_object('status', 'fast', 'wait', greatest(1, ceil(p_n * gap - since))::int); end if;
      r.n := greatest(r.n, p_n); r.did_at := now(); k := p_n;
    elsif p_kind in ('piece', 'riddle') then
      if p_n < 0 or p_n >= (case p_kind when 'piece' then 36 else g end) then return json_build_object('status', 'bad'); end if;
      if not (p_n = any(v_got)) then
        if since < gap then return json_build_object('status', 'fast', 'wait', greatest(1, ceil(gap - since))::int); end if;
        v_got := v_got || p_n; r.n := least(g, cardinality(v_got)); r.did_at := now();
      end if;
    else
      if p_n < 1 or p_n > 60 or (p_kind in ('push', 'song') and p_n <> 1) then return json_build_object('status', 'bad'); end if;
      if since < gap then return json_build_object('status', 'fast', 'wait', greatest(1, ceil(gap - since))::int); end if;
      k := least(p_n, floor(since / gap)::int); r.n := least(g, r.n + k); r.did_at := now();
    end if;
    update pingpong_npc set n = r.n, did_at = r.did_at, got = v_got where player_id = pl.id and npc_id = v_npc;
  end if;
  return json_build_object('status', 'ok', 'id', v_npc, 'step', r.step, 'n', r.n, 'goal', g, 'took', k, 'got', to_json(v_got));
end $$;
revoke all on function public.pingpong_npc_did(text, text, int) from public;
grant execute on function public.pingpong_npc_did(text, text, int) to anon, authenticated;

select 'ok 163' as done;
