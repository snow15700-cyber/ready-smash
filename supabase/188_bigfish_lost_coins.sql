-- 🐋 다 같이 대어잡이 — 188: 줄이 끊겨도 앞 막까지 번 코인은 그대로, 기록만 안 남음 (docs/dev/bigfish.md 4장, 사용자 확정 12/31)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_bf_lost → 190번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 160·172 다음에.
--  · 2막에서 끊김 80 → 120 + 1막 물고기 크기 보너스 · 3막에서 끊김 80 → 180 + 2막 물고기 크기 보너스 · 1막에서 끊김은 그대로(80, 2분 30초 전 50)
--  · 함수 하나(pingpong_bf_lost, 160 기반)만 다시 만듦. 표·이미 받은 코인·기록은 안 건드림

create or replace function public.pingpong_bf_lost(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
  c pingpong_bf_catches;   -- 188: 끊기기 전 마지막으로 잡은 물고기
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if exists (select 1 from pingpong_bf_pay where voyage_id = v.id and player_id = pl.id) then
    return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, 50, 0); -- 이미 받음 → 그 기록
  end if;
  if (select count(*) from pingpong_bf_crew where voyage_id = v.id) < 2 then return json_build_object('status', 'alone'); end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'home');
  end if;
  if (select count(*) from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act < p_act) <> p_act - 1
     or exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act >= p_act) then
    return json_build_object('status', 'order');
  end if;
  -- 막 하나는 실제로 진행돼야 함 (막 클리어와 같은 최소 시간)
  if now() < v.started_at + interval '25 seconds' then return json_build_object('status', 'too_fast'); end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  -- 188: 2·3막에서 끊기면 앞 막을 들고 돌아온 것과 같은 코인(1막 120 · 2막 180 + 크기 보너스, 160 pingpong_bf_home과 같은 숫자).
  --      home_at은 안 적음 → 명예의 전당·도감·기념사진·귀항 업적엔 안 남음
  if p_act > 1 then
    select * into c from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, case c.act when 1 then 120 else 180 end, pingpong__bf_bonus(c.act, c.cm));
  end if;
  -- 160: 1막에서 끊기면 80. 출항한 지 2분 30초가 안 된 배는 50 (일부러 바로 끊기 막기)
  return pingpong__bf_pay(pl.id, v.id, 'lost', p_act, case when now() - v.started_at >= interval '150 seconds' then 80 else 50 end, 0);
end $$;
revoke all on function public.pingpong_bf_lost(text, uuid, int) from public;
grant execute on function public.pingpong_bf_lost(text, uuid, int) to anon, authenticated;

select 'ok 188' as done;
