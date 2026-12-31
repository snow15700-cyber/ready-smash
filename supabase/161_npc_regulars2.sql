-- 161 🧭 숨은 단골들 2단계 — 낚시 영감·고양이 집사 (docs/dev/npc.md, 12/25 사용자 요청)
-- ⚠️ 현행 아님(P-06): pingpong__npc_open → 163번 / pingpong__npc_json → 164번 / pingpong__npc_eval → 186번 / pingpong__npc_goal → 189번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 159 뒤 (159나 58을 다시 실행하면 161도 다시).
--  · 보상·받기·찾기 규칙은 159 그대로(찾음 100 · 200/500/1000/1600/2800 · 뽑기 0/3/5/7/15). 새 사람 둘과 세는 법만 더함
--  · 낚시 영감 = 잡은 물고기 기록(pingpong_fish_log)에서 부탁을 받은 뒤 잡은 것: 10마리 · 희귀 이상 8 · 월척(점수 88) 3 · 전설 3 · 대물(110) 1 또는 월척 12
--  · 고양이 집사 = 서로 다른 고양이 쓰다듬기 3 (1시간이 안 지나 친밀도가 안 올라도 셈) · 밥 10·30·80번 · 단짝(♥5 = 50점) 2마리(전부터 단짝이면 인정)
--  · 밥은 고양이 표의 방아쇠(trigger)로 셈 → pingpong_cat_feed는 안 바꿈. pingpong_cat_pet은 58에서 그대로 옮기고 touch_at만 더함
--  · 코인·친밀도·가방 계산은 안 바뀜. main 화면도 그대로 됨
--  · 확인: 마지막 줄 done = 'ok 161' · supabase/check_l01.sql 결과 0줄.

alter table public.pingpong_cat add column if not exists touch_at timestamptz;   -- 마지막으로 쓰다듬은 때 (친밀도와 상관없이)

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('head_npc_angler', 'char', 'head', 'rare', false), ('body_npc_angler', 'char', 'body', 'rare', false),
  ('head_npc_butler', 'char', 'head', 'rare', false), ('body_npc_butler', 'char', 'body', 'rare', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = false;
insert into public.pingpong_ach(id, grade) values ('npc_angler', 2), ('npc_butler', 2)
on conflict (id) do update set grade = excluded.grade;

-- 지금 만날 수 있는 사람 · 부탁 목표 (data.js OPEN·quests)
create or replace function public.pingpong__npc_open() returns text[] language sql immutable as $$ select array['baker', 'late', 'angler', 'butler'] $$;
create or replace function public.pingpong__npc_goal(p_npc text, p_step int) returns int language sql immutable as $$
  select (case p_npc when 'baker' then array[100, 500, 60, 2000, 150] when 'late' then array[60, 10, 60, 40, 164]
                     when 'angler' then array[10, 8, 3, 3, 1] when 'butler' then array[3, 10, 30, 80, 2] end)[p_step + 1] $$;
revoke all on function public.pingpong__npc_open(), public.pingpong__npc_goal(text, int) from public, anon, authenticated;

-- 진행 다시 세기 (줄어들지는 않음). 지각 대리 = 159 그대로
create or replace function public.pingpong__npc_eval(p_pid uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_npc; g int; v numeric;
begin
  for r in select * from pingpong_npc where player_id = p_pid and npc_id in ('late', 'angler', 'butler') and taken_at is not null and step < 5 order by npc_id for update loop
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
    elsif r.step = 0 then   -- 🐱 서로 다른 고양이 (②③④ 밥은 아래 방아쇠가 더함)
      select count(*) into v from pingpong_cat c where c.player_id = p_pid and c.touch_at >= r.taken_at;
    elsif r.step = 4 then
      select count(*) into v from pingpong_cat c where c.player_id = p_pid and c.pts >= 50;
    end if;
    update pingpong_npc set n = greatest(r.n, least(g, floor(coalesce(v, 0))::int)) where player_id = p_pid and npc_id = r.npc_id;
  end loop;
end $$;
revoke all on function public.pingpong__npc_eval(uuid) from public, anon, authenticated;

-- 🐱 밥 한 번 = 하나 (fed_at이 바뀔 때만 — 생선을 실제로 준 때)
create or replace function public.pingpong__npc_fed() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.fed_at is null or (tg_op = 'UPDATE' and new.fed_at is not distinct from old.fed_at) then return null; end if;
  update pingpong_npc set n = least(pingpong__npc_goal('butler', step), n + 1)
    where player_id = new.player_id and npc_id = 'butler' and taken_at is not null and step between 1 and 3;
  return null;
end $$;
revoke all on function public.pingpong__npc_fed() from public, anon, authenticated;
drop trigger if exists pingpong_npc_fed on public.pingpong_cat;
create trigger pingpong_npc_fed after insert or update of fed_at on public.pingpong_cat for each row execute function public.pingpong__npc_fed();

-- 화면에 보내는 모양: 159 것 + big(낚시 영감 ⑤에서 지금까지 모은 월척)
create or replace function public.pingpong__npc_json(p_pid uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'open', to_json(pingpong__npc_open()),
    'npc', coalesce((select json_agg(json_build_object('id', r.npc_id, 'step', r.step, 'on', r.taken_at is not null, 'n', r.n,
             'goal', pingpong__npc_goal(r.npc_id, r.step),
             'big', case when r.npc_id = 'angler' and r.step = 4 and r.taken_at is not null then
                      (select count(*) from pingpong_fish_log l where l.player_id = p_pid and l.at >= r.taken_at and coalesce(l.score, l.cm) >= 88) end)
             order by r.found_at) from pingpong_npc r where r.player_id = p_pid), '[]'::json),
    'player', (select pingpong__player_json(p) from pingpong_players p where p.id = p_pid))
$$;
revoke all on function public.pingpong__npc_json(uuid) from public, anon, authenticated;

-- ✋ 쓰다듬기 (58에서 그대로 옮기고 touch_at만 더함)
create or replace function public.pingpong_cat_pet(p_token text, p_cat text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c pingpong_cat; v_before int; r pingpong_cat;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_cat is null or p_cat not in ('cheese', 'mackerel', 'calico', 'tuxedo', 'black', 'siamese') then return json_build_object('status', 'bad_cat'); end if;
  perform 1 from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  select * into c from pingpong_cat where player_id = pl.id and cat_id = p_cat;
  if c.pet_at is not null and c.pet_at > now() - interval '1 hour' then
    update pingpong_cat set touch_at = now() where player_id = pl.id and cat_id = p_cat;   -- 161: 친밀도는 그대로, 집사 부탁의 인사로만 셈
    return json_build_object('status', 'wait', 'wait', ceil(extract(epoch from (c.pet_at + interval '1 hour' - now())))::int, 'cats', pingpong__cat_json(pl.id));
  end if;
  v_before := coalesce(c.pts, 0);
  insert into pingpong_cat(player_id, cat_id, pts, pet_at, pet_half, touch_at) values (pl.id, p_cat, 0, now(), true, now())
    on conflict (player_id, cat_id) do update
      set pts = pingpong_cat.pts + case when pingpong_cat.pet_half then 1 else 0 end,
          pet_half = not pingpong_cat.pet_half, pet_at = now(), touch_at = now()
    returning * into r;
  return json_build_object('status', 'ok', 'pts', r.pts, 'half', r.pet_half,
    'up', least(5, r.pts / 10) > least(5, v_before / 10), 'cats', pingpong__cat_json(pl.id));
end $$;
revoke all on function public.pingpong_cat_pet(text, text) from public;
grant execute on function public.pingpong_cat_pet(text, text) to anon, authenticated;

select 'ok 161' as done;
