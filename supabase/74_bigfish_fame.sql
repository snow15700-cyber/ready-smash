-- 🐋 다 같이 대어잡이 — 📏 크기 명예의 전당 (docs/dev/bigfish.md 8-6, 사용자 확정 12/6)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_bf_clear·pingpong_bf_home·pingpong_bf_fame → 189번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 됨. 73(배 타기·막 클리어) 다음에.
--  ① 선착장에 '들고 돌아온' 물고기만 올라감: 🎣 돌아가기로 정해지거나 3막까지 다 잡으면 각자 pingpong_bf_home(배, 막)
--     → 1막을 잡고 더 깊이 갔다가 줄이 끊기면 1막 기록도 사라짐(그만큼 위험을 걸어야 함)
--  ② 물고기 하나 = 한 칸(같은 배), 크기 순 한 줄(막 나누지 않음), 위 10칸. 이름 = 같이 들고 돌아온 로그인한 사람 모두 + '손님 N명'
--  ③ 기간 = 전체(운영 끝까지). 옛 기록(74 전에 잡은 것)은 귀항을 몰라서 안 올림
--  ④ 크기 범위 바꿈(사용자 12/6): 1막 400~750 · 2막 500~850 · 3막 600~1000 (tune.js sizeMin·sizeMax와 같게)
--  ⑤ 돌아온 뒤엔 그 배에서 다음 막을 못 잡음(pingpong_bf_clear → 'home')

alter table public.pingpong_bf_catches add column if not exists home_at timestamptz;
create index if not exists pingpong_bf_catches_home on public.pingpong_bf_catches(cm desc) where home_at is not null;

-- 막을 잡음 → 업적(+ 사장님 옷). 73과 같고 크기 범위만 바뀜 + 이미 돌아온 배면 'home'
create or replace function public.pingpong_bf_clear(p_token text, p_voyage uuid, p_act int, p_cm int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
  lo int; hi int; c int;
  fresh text[];
  out jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if (select count(*) from pingpong_bf_crew where voyage_id = v.id) < 2 then return json_build_object('status', 'alone'); end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act) then
    return json_build_object('status', 'done');
  end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'home');
  end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if prev is null then return json_build_object('status', 'order'); end if;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  if now() < v.started_at + make_interval(secs => case p_act when 1 then 25 when 2 then 55 else 95 end) then
    return json_build_object('status', 'too_fast');
  end if;
  lo := case p_act when 1 then 400 when 2 then 500 else 600 end;
  hi := case p_act when 1 then 750 when 2 then 850 else 1000 end;
  c := least(greatest(coalesce(p_cm, lo), lo), hi);
  insert into pingpong_bf_catches(voyage_id, player_id, act, cm) values (v.id, pl.id, p_act, c);
  fresh := pingpong__ach_grant(pl.id, array['bf_act' || p_act]);
  out := pingpong__ach_json(pl.id, fresh)::jsonb || jsonb_build_object('cm', c);
  return out::json;
end $$;

-- 🏠 들고 돌아왔어요: p_act = 마지막으로 잡은 막(1~3). 그 막을 잡았고 그 뒤 막은 안 잡았어야 함
-- status: ok | no_session | no_catch(그 막을 안 잡음) | bad
create or replace function public.pingpong_bf_home(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'ok'); -- 이미 알림
  end if;
  if not exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act = p_act)
     or exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act > p_act) then
    return json_build_object('status', 'no_catch');
  end if;
  update pingpong_bf_catches set home_at = now() where voyage_id = p_voyage and player_id = pl.id and act = p_act;
  return json_build_object('status', 'ok');
end $$;

-- 📏 크기 명예의 전당 (손님도 볼 수 있음). p_token은 '내 기록'용(없어도 됨)
-- 결과 { status, rows: [{ rank, cm, act, names: [닉네임…], guests, at, me }] (위 10칸), me: { rank, cm, act } | null }
create or replace function public.pingpong_bf_fame(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
begin
  return (
    with f as ( -- 물고기 하나(배 하나) = 한 칸
      select c.voyage_id, max(c.cm) as cm, max(c.act) as act, min(c.home_at) as at,
             array_agg(p.nick order by k.joined_at, p.nick) as names,
             bool_or(c.player_id = pl.id) as me
      from pingpong_bf_catches c
      join pingpong_players p on p.id = c.player_id
      left join pingpong_bf_crew k on k.voyage_id = c.voyage_id and k.who = c.player_id::text
      where c.home_at is not null
      group by c.voyage_id
    ), r as (
      select f.*, rank() over (order by f.cm desc, f.at)::int as rank,
             (select count(*) from pingpong_bf_crew g where g.voyage_id = f.voyage_id and g.player_id is null)::int as guests
      from f
    )
    select json_build_object(
      'status', 'ok',
      'rows', coalesce((select json_agg(json_build_object('rank', rank, 'cm', cm, 'act', act, 'names', names, 'guests', guests, 'at', at, 'me', coalesce(me, false)) order by rank)
                          from (select * from r order by rank limit 10) t), '[]'::json),
      'me', (select json_build_object('rank', rank, 'cm', cm, 'act', act) from r where me order by rank limit 1))
  );
end $$;

revoke all on function public.pingpong_bf_clear(text, uuid, int, int) from public;
revoke all on function public.pingpong_bf_home(text, uuid, int) from public;
revoke all on function public.pingpong_bf_fame(text) from public;
grant execute on function public.pingpong_bf_clear(text, uuid, int, int) to anon, authenticated;
grant execute on function public.pingpong_bf_home(text, uuid, int) to anon, authenticated;
grant execute on function public.pingpong_bf_fame(text) to anon, authenticated;
