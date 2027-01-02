-- 159 🧭 숨은 단골들 1단계 — 김제빵·지각 대리의 단계별 부탁 (docs/dev/npc.md, 12/25 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong__npc_open → 163번 / pingpong__npc_json → 164번 / pingpong_npc_claim → 168번 / pingpong_ai_rally → 172번 / pingpong__npc_eval → 186번 / pingpong__npc_goal → 189번 / pingpong__item_lock → 198번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 147·158 뒤 (147을 다시 실행하면 159도 다시).
--  · 한 사람(NPC)마다 부탁 5개. 말을 걸어 '받은 뒤에 한 것'부터 셈. 다 하면 돌아가 말을 걸어 보상을 받고 다음 부탁.
--  · 보상: 찾음 100(숨은 사람만) · ① 200 · ② 500+뽑기 3 · ③ 1000+5+머리 · ④ 1600+7+칭호 · ⑤ 2800+15+옷 — src/games/npc/data.js와 같게
--  · 세는 법: 김제빵 = pingpong_ai_rally가 랠리마다 더함(그 함수를 147에서 그대로 옮기고 한 줄만 더함) ·
--             지각 대리 = 09시 판 기록(pingpong_commute_runs)에서 부탁을 받은 뒤 시작한 판
--  · 함수: pingpong_npc_me(토큰) · pingpong_npc_meet/take/claim(토큰, 사람) — 찾음 · 부탁 받기 · 보상 받기
--  · 확인: 마지막 줄 done = 'ok 159' · supabase/check_l01.sql 결과 0줄.

create table if not exists public.pingpong_npc (
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  npc_id    text not null,
  found_at  timestamptz not null default now(),
  step      int  not null default 0 check (step between 0 and 5),   -- 끝낸 부탁 수
  taken_at  timestamptz,                                            -- 지금 부탁을 받은 때 (null = 아직 안 받음)
  n         int  not null default 0,                                -- 지금 부탁 진행
  primary key (player_id, npc_id)
);
create table if not exists public.pingpong_npc_got (   -- 준 보상 기록 (한 번씩만)
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  npc_id    text not null,
  step      int  not null check (step between 0 and 5),   -- 0 = 찾음 · 1~5 = 부탁
  coins     int  not null,
  free      int  not null,
  at        timestamptz not null default now(),
  primary key (player_id, npc_id, step)
);
alter table public.pingpong_npc enable row level security;
alter table public.pingpong_npc_got enable row level security;
revoke all on table public.pingpong_npc, public.pingpong_npc_got from anon, authenticated;

-- 보상 아이템(뽑기·구매 X, 다시 실행해도 늘 false)과 칭호
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('head_npc_baker', 'char', 'head', 'rare', false), ('body_npc_baker', 'char', 'body', 'rare', false),
  ('head_npc_late',  'char', 'head', 'rare', false), ('body_npc_late',  'char', 'body', 'rare', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = false;
insert into public.pingpong_ach(id, grade) values ('npc_baker', 2), ('npc_late', 2)
on conflict (id) do update set grade = excluded.grade;

-- 관리자 화면에서 단골 보상 옷도 판매 켜기를 못 하게 (98의 것 + npc)
create or replace function public.pingpong__item_lock(p_id text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select case
    when exists (select 1 from pingpong_items where id = p_id and pool = 'xmas') then 'xmas'
    when exists (select 1 from pingpong_ach_items where item_id = p_id) then 'ach'
    when p_id like 'head\_npc\_%' or p_id like 'body\_npc\_%' then 'ach'
  end
$$;
revoke all on function public.pingpong__item_lock(text) from public, anon, authenticated;

-- 지금 만날 수 있는 사람 · 부탁 목표 (data.js quests)
create or replace function public.pingpong__npc_open() returns text[] language sql immutable as $$ select array['baker', 'late'] $$;
create or replace function public.pingpong__npc_goal(p_npc text, p_step int) returns int language sql immutable as $$
  select (case p_npc when 'baker' then array[100, 500, 60, 2000, 150] when 'late' then array[60, 10, 60, 40, 164] end)[p_step + 1] $$;
revoke all on function public.pingpong__npc_open(), public.pingpong__npc_goal(text, int) from public, anon, authenticated;

-- 🏓 김제빵: 랠리 하나가 끝날 때마다 (pingpong_ai_rally 안에서만 부름). ①②④ = 합 · ③⑤ = 한 랠리
create or replace function public.pingpong__npc_rally(p_pid uuid, p_hits int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_npc; g int;
begin
  select * into r from pingpong_npc where player_id = p_pid and npc_id = 'baker' and taken_at is not null and step < 5 for update;
  if r.player_id is null then return null; end if;
  g := pingpong__npc_goal('baker', r.step);
  update pingpong_npc set n = least(g, case when r.step in (2, 4) then greatest(r.n, p_hits) else r.n + p_hits end)
    where player_id = p_pid and npc_id = 'baker' returning * into r;
  return json_build_object('id', 'baker', 'n', r.n, 'goal', g);
end $$;
revoke all on function public.pingpong__npc_rally(uuid, int) from public, anon, authenticated;

-- 🚗 지각 대리: 부탁을 받은 뒤 시작해서 끝낸 09시 판을 다시 셈 (줄어들지는 않음)
create or replace function public.pingpong__npc_eval(p_pid uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_npc; g int; v numeric;
begin
  select * into r from pingpong_npc where player_id = p_pid and npc_id = 'late' and taken_at is not null and step < 5 for update;
  if r.player_id is null then return; end if;
  g := pingpong__npc_goal('late', r.step);
  select case r.step
      when 0 then max(c.secs) filter (where c.course = 'morning')
      when 1 then sum(c.secs) / 60
      when 2 then max(c.secs) filter (where c.course in ('evening', 'night'))
      when 3 then sum(c.secs) / 60
      else max(case when c.secs >= 163.4 then 164 else c.secs end) filter (where c.course = 'gaiden')   -- 노래 한 바퀴 = 163.4초 (147의 cm_neon_lap)
    end into v
    from pingpong_commute_runs c
    where c.player_id = p_pid and not c.dropped and c.finished_at is not null and c.started_at >= r.taken_at;
  update pingpong_npc set n = greatest(r.n, least(g, floor(coalesce(v, 0))::int)) where player_id = p_pid and npc_id = 'late';
end $$;
revoke all on function public.pingpong__npc_eval(uuid) from public, anon, authenticated;

create or replace function public.pingpong__npc_json(p_pid uuid) returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok', 'open', to_json(pingpong__npc_open()),
    'npc', coalesce((select json_agg(json_build_object('id', r.npc_id, 'step', r.step, 'on', r.taken_at is not null, 'n', r.n,
             'goal', pingpong__npc_goal(r.npc_id, r.step)) order by r.found_at) from pingpong_npc r where r.player_id = p_pid), '[]'::json),
    'player', (select pingpong__player_json(p) from pingpong_players p where p.id = p_pid))
$$;
revoke all on function public.pingpong__npc_json(uuid) from public, anon, authenticated;

create or replace function public.pingpong_npc_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform pingpong__npc_eval(pl.id);
  return pingpong__npc_json(pl.id);
end $$;

-- 처음 말을 걺 (= 찾음). 숨은 사람이면 100코인
create or replace function public.pingpong_npc_meet(p_token text, p_npc text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); c int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_npc is null or not (p_npc = any(pingpong__npc_open())) then return json_build_object('status', 'bad'); end if;
  perform 1 from pingpong_players where id = pl.id for update;
  insert into pingpong_npc(player_id, npc_id) values (pl.id, p_npc) on conflict do nothing;
  if p_npc <> 'baker' then
    insert into pingpong_npc_got(player_id, npc_id, step, coins, free) values (pl.id, p_npc, 0, 100, 0) on conflict do nothing;
    if found then c := 100; update pingpong_players set coins = coins + c where id = pl.id; end if;
  end if;
  perform pingpong__npc_eval(pl.id);
  return (pingpong__npc_json(pl.id)::jsonb || jsonb_build_object('got', case when c > 0 then jsonb_build_object('npc', p_npc, 'step', 0, 'coins', c, 'free', 0) end))::json;
end $$;

-- 부탁 받기 (이때부터 셈)
create or replace function public.pingpong_npc_take(p_token text, p_npc text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform 1 from pingpong_players where id = pl.id for update;
  update pingpong_npc set taken_at = now(), n = 0 where player_id = pl.id and npc_id = p_npc and taken_at is null and step < 5;
  if not found and not exists (select 1 from pingpong_npc where player_id = pl.id and npc_id = p_npc) then return json_build_object('status', 'not_found'); end if;
  perform pingpong__npc_eval(pl.id);
  return pingpong__npc_json(pl.id);
end $$;

-- 보상 받기 (다 했을 때만, 한 부탁에 한 번)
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
  c := (array[200, 500, 1000, 1600, 2800])[r.step + 1];
  f := (array[0, 3, 5, 7, 15])[r.step + 1];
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

revoke all on function public.pingpong_npc_me(text), public.pingpong_npc_meet(text, text), public.pingpong_npc_take(text, text), public.pingpong_npc_claim(text, text) from public;
grant execute on function public.pingpong_npc_me(text), public.pingpong_npc_meet(text, text), public.pingpong_npc_take(text, text), public.pingpong_npc_claim(text, text) to anon, authenticated;

-- ───────── 혼자 하기 코인 (147에서 그대로 옮기고 'npc' 한 줄만 더함) ─────────
create or replace function public.pingpong_ai_rally(p_token text, p_hits int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  allowed int;
  hits int;
  total int;
  got int;
  brk int := 0;
  st record;
  sb int := 0;
  brk_pct int := 50;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;        -- 32: 오늘 이미 받은 혼자 하기 코인
  raw int;         -- 32: 상한 전 이번 코인
  give int;        -- 32: 실제로 주는 코인
  fp int;          -- 49: 음식 효과 %
  fb int := 0;     -- 49: 음식 효과 코인
  bp int := pingpong__boost_pct(now());   -- 77: 🎉 이번 주 +150% (쉬는 시간 대신)
  cap int := 4000;   -- 147: 하루 4000 (이벤트 때도 같음) · 107~146: 1000 (이벤트 2500)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 32: 동시에 여러 번 불러도 상한이 새지 않게
  allowed := case when pl.ai_at is null then 0
                  else floor(extract(epoch from now() - pl.ai_at) / 1.2)::int + 1 end;   -- 32: 1초 → 1.2초에 1번
  hits := least(greatest(coalesce(p_hits, 0), 0), allowed, 9999);   -- 118: 랠리 한 번 최대 9999 (86~114: 1000)
  total := pl.ai_rem + hits;
  got := total / 2;  -- 107: 2번 칠 때마다 1코인 (26: 3번)
  -- 19: 쉬는 시간 보너스 (랠리가 끝난 시각이 평일 쉬는 시간이면 이번 코인 +50%, 올림)
  -- 24: 세트 보너스 ('꿀잠' 세트 = 혼자 하기 코인 +15%, 완전 +30% / '휴가 중' = 쉬는 시간 +75%, 완전 +100%)
  select * into st from pingpong__set_of(pl.equip);
  if st.kind in ('ai', 'coin') and got > 0 then sb := (got * st.amount + 99) / 100; end if;   -- 114: 휴가 중도
  if st.kind = 'break' then brk_pct := 50 + st.amount; end if;
  if bp > 0 then brk_pct := bp; end if;   -- 77: 이벤트 동안은 쉬는 시간 +50% 대신 +150% (언제나)
  if got > 0 and (bp > 0 or pingpong__break_bonus_on(now())) then brk := (got * brk_pct + 99) / 100; end if;   -- 107: 더하기 (세트 보너스에 또 붙지 않음)
  -- 49: 🥤 에이드 +30% · 🥫 캔 +15% (쉬는 시간·세트와 더하기 · 107: 모두 got에 붙음)
  fp := pingpong__food_pct(pl.food, pl.food_until, 'ai', now(), false);
  if got > 0 and fp > 0 then fb := (got * fp + 99) / 100; end if;   -- 107: 더하기
  -- 107: 하루 1000코인까지 · 이벤트 동안 2500
  used := case when pl.ai_day = today then pl.ai_day_coins else 0 end;
  raw := got + sb + brk + fb;
  give := least(raw, greatest(cap - used, 0));
  update pingpong_players set coins = coins + give, ai_rem = total % 2, ai_at = now(),
    best_rally = least(greatest(coalesce(pl.best_rally, 0), hits), coalesce(pl.best_rally, 0) + 500), ai_day = today, ai_day_coins = used + give   -- 118: 1회 호출당 best_rally 증가 +500까지 (86: +100 · 사용자가 실행하며 300 → 500으로 정함)
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', give, 'bonus', case when give < raw then 0 else brk end, 'bonus_pct', brk_pct,
    'set', case when sb > 0 and give = raw then st.label else null end, 'set_coins', case when give = raw then sb else 0 end,
    'food', case when fb > 0 and give = raw then pl.food else null end, 'food_coins', case when give = raw then fb else 0 end, 'food_pct', fp,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp,
    'npc', pingpong__npc_rally(pl.id, hits),   -- 159 🧭 김제빵 부탁 진행
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_ai_rally(text, int) from public;
grant execute on function public.pingpong_ai_rally(text, int) to anon, authenticated;

select 'ok 159' as done;
