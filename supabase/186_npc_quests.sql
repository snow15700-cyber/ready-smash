-- 186 🧭 숨은 단골 부탁 바꾸기 (docs/dev/npc.md 3장, 사용자 확정 12/30)
-- ⚠️ 현행 아님(P-06): pingpong__npc_goal → 189번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 168 뒤에 (159·161·163을 다시 실행하면 186도 다시).
--  · 김제빵 ④ 랠리 합쳐 2000 → 1000번 · ⑤ 한 랠리 150 → 200번
--  · 지각 대리 ④ 09시 합쳐 40 → 20분 · ⑤ 네온 노래 한 바퀴 → 두 바퀴(한 판 306초 = 163.4 + 1.1배 142.6)
--  · 가짜 펭귄 ④ 퍽 80골 → 얼음 호수에서 3명 기차 만들기 (소식 'train' = 내 기차 인원, 나까지 셈)
--  · 보상·이미 끝낸 단계는 그대로. 옛 목표를 다 채우고 보상만 안 받은 사람은 채운 것으로 인정, 펭귄 ④를 하던 중이면 골 수는 0부터(새 부탁이라)
--  · ⚠️ 옛 화면은 새 부탁을 몰라서(글이 옛날 것, 기차를 안 셈) 새 화면을 main에 올릴 때 같이 실행
--  · 숫자는 src/games/npc/data.js(quests·DID·GAP)와 같게
--  · 확인: 마지막 줄 done = 'ok 186' · supabase/check_l01.sql 결과 0줄.

-- 하던 사람 옮기기: 목표가 아직 옛날 것일 때(= 처음 실행할 때) 한 번만
do $$
declare p uuid;
begin
  if pingpong__npc_goal('baker', 4) <> 150 then return; end if;
  for p in select player_id from pingpong_npc where npc_id = 'late' and step in (3, 4) and taken_at is not null loop perform pingpong__npc_eval(p); end loop;
  update pingpong_npc set n = case
      when npc_id = 'baker' and step = 3 then least(n, 1000)
      when npc_id = 'baker' then 200
      when npc_id = 'late' and step = 3 then least(n, 20)
      when npc_id = 'late' then 306
      when n >= 80 then 3 else 0 end
    where taken_at is not null and ((npc_id in ('baker', 'late', 'penguin') and step = 3)
      or (npc_id = 'baker' and step = 4 and n >= 150) or (npc_id = 'late' and step = 4 and n >= 164));
end $$;

create or replace function public.pingpong__npc_goal(p_npc text, p_step int) returns int language sql immutable as $$
  select (case p_npc when 'baker' then array[100, 500, 60, 1000, 200] when 'late' then array[60, 10, 60, 20, 306]
                     when 'angler' then array[10, 8, 3, 3, 1] when 'butler' then array[3, 10, 30, 80, 2]
                     when 'penguin' then array[60, 10, 1, 3, 4] when 'snowkid' then array[3, 2, 3, 8, 5] when 'star' then array[5, 3, 20, 5, 3] end)[p_step + 1] $$;
revoke all on function public.pingpong__npc_goal(text, int) from public, anon, authenticated;

-- 진행 다시 세기: 163 그대로, 지각 대리 ⑤만 바뀜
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
          else max(c.secs) filter (where c.course = 'gaiden')   -- 노래 두 바퀴 = 306초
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

-- 방금 한 일: 163 그대로 + 'train'
create or replace function public.pingpong_npc_did(p_token text, p_kind text, p_n int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_npc; v_npc text; g int; gap int; since numeric; v_got int[]; k int := 1;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  v_npc := case when p_kind in ('dance', 'goal', 'song', 'train', 'rush') then 'penguin' when p_kind in ('sled', 'snowman', 'push') then 'snowkid' when p_kind in ('piece', 'riddle') then 'star' end;
  if v_npc is null or p_n is null then return json_build_object('status', 'bad'); end if;
  select * into r from pingpong_npc where player_id = pl.id and npc_id = v_npc and taken_at is not null and step < 5 for update;
  if r.player_id is null or p_kind is distinct from (case v_npc when 'penguin' then array['dance', 'goal', 'song', 'train', 'rush']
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
    elsif p_kind in ('rush', 'train') then   -- 1분 안에 넣은 골 · 기차 인원: 가장 잘한 것만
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

select 'ok 186' as done;
