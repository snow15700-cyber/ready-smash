-- 140 🐋 내 집 6-5 대어잡이 폴라로이드 ① 귀항 기념사진 기록 (docs/dev/home.md 6-5, R12)
-- ⚠️ 현행 아님(P-06): pingpong_bf_home → 160번 (고칠 땐 그 번호 파일을)
--  사진 파일은 올리지 않음 → '누구와 · 어떤 대어(막) · 크기 · 그때 꾸미기 · 포즈'만 적고 집에서 이 기록으로 장면을 다시 그림.
--  · 새 표 pingpong_bf_look: 배마다 탄 사람 한 줄(이름 · 꾸미기 equip · 포즈). 배가 지워지면 같이 지워짐(93 정리 = 귀항한 배는 남음)
--  · 처음 누군가 귀항(pingpong_bf_home)할 때 그 배에 탄 사람 모두의 '그때 모습'을 찍어 둠 (먼저 나간 사람도)
--      손님('g:')은 이름 '손님' · 꾸미기 없음
--  · pingpong_bf_pose(p_token, p_voyage, p_pose) → ok | no_session | no_voyage | bad : 📸 기념사진에서 고른 포즈(감정표현 id)
--  · pingpong_bf_photos(p_token) → { status, rows: [{ v, act, cm, at, crew: [{ nick, equip, pose, me, g }] }] }
--      내가 들고 돌아온 배만(최근 60) · 140 전 귀항은 기록이 없어 그 사람 '지금 모습'(사용자 12/18 '지난 귀항도 보이게')
--  pingpong_bf_home = 105와 같고 + 모습 찍기 한 줄. 여러 번 실행해도 됨. 139 다음에.

create table if not exists public.pingpong_bf_look (
  voyage_id uuid not null references public.pingpong_bf_voyages(id) on delete cascade,
  who       text not null,               -- pingpong_bf_crew.who 와 같음 (선수 번호 / 'g:' + 손님 표)
  nick      text not null,
  equip     jsonb not null default '{}'::jsonb,
  pose      text,
  at        timestamptz not null default now(),
  primary key (voyage_id, who)
);
alter table public.pingpong_bf_look enable row level security;
revoke all on public.pingpong_bf_look from anon, authenticated;

-- 그 배에 탄 사람 모두의 지금 모습을 (아직 없으면) 적어 둠
create or replace function public.pingpong__bf_look_snap(p_voyage uuid) returns void
language sql security definer set search_path = public, extensions as $$
  insert into pingpong_bf_look(voyage_id, who, nick, equip)
  select c.voyage_id, c.who, coalesce(p.nick, '손님'), coalesce(p.equip, '{}'::jsonb)
    from pingpong_bf_crew c left join pingpong_players p on p.id = c.player_id
   where c.voyage_id = p_voyage
  on conflict (voyage_id, who) do nothing
$$;
revoke all on function public.pingpong__bf_look_snap(uuid) from public, anon, authenticated;

-- 🏠 들고 돌아왔어요 (105와 같고 + 📸 모습 찍기). status: ok | no_session | no_catch | lost | bad
create or replace function public.pingpong_bf_home(p_token text, p_voyage uuid, p_act int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c pingpong_bf_catches;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  if exists (select 1 from pingpong_bf_pay where voyage_id = p_voyage and player_id = pl.id and kind = 'lost') then
    return json_build_object('status', 'lost'); -- 줄이 끊겼다고 알린 배는 못 돌아옴
  end if;
  select * into c from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and home_at is not null;
  if c.voyage_id is null then
    if not exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act = p_act)
       or exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and act > p_act) then
      return json_build_object('status', 'no_catch');
    end if;
    update pingpong_bf_catches set home_at = now() where voyage_id = p_voyage and player_id = pl.id and act = p_act returning * into c;
  end if;
  perform pingpong__bf_look_snap(p_voyage); -- 140 📸
  return pingpong__bf_pay(pl.id, p_voyage, 'home', c.act, case c.act when 1 then 80 when 2 then 180 else 320 end, pingpong__bf_bonus(c.act, c.cm));
end $$;

-- 📸 기념사진 포즈 (꾸미기처럼 보기만 → 감정표현 id 모양만 확인 (paddleUp처럼 대문자도)). 귀항한 배에서만
create or replace function public.pingpong_bf_pose(p_token text, p_voyage uuid, p_pose text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_pose is null or p_pose !~ '^[A-Za-z0-9_]{1,32}$' then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_bf_catches where voyage_id = p_voyage and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'no_voyage');
  end if;
  perform pingpong__bf_look_snap(p_voyage);
  update pingpong_bf_look set pose = p_pose where voyage_id = p_voyage and who = pl.id::text;
  return json_build_object('status', 'ok');
end $$;

-- 🖼️ 내 귀항 기념사진 목록 (최근 60)
create or replace function public.pingpong_bf_photos(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'rows', coalesce((
    select json_agg(json_build_object('v', h.voyage_id, 'act', h.act, 'cm', h.cm, 'at', h.home_at, 'crew', (
        select coalesce(json_agg(json_build_object(
                 'nick', coalesce(lk.nick, p.nick, '손님'),
                 'equip', coalesce(lk.equip, p.equip, '{}'::jsonb),
                 'pose', lk.pose,
                 'me', c.player_id = pl.id,
                 'g', c.player_id is null) order by c.joined_at, c.who), '[]'::json)
          from pingpong_bf_crew c
          left join pingpong_bf_look lk on lk.voyage_id = c.voyage_id and lk.who = c.who
          left join pingpong_players p on p.id = c.player_id
         where c.voyage_id = h.voyage_id))
      order by h.home_at desc)
    from (select voyage_id, act, cm, home_at from pingpong_bf_catches
           where player_id = pl.id and home_at is not null order by home_at desc limit 60) h
  ), '[]'::json));
end $$;

revoke all on function public.pingpong_bf_home(text, uuid, int) from public;
revoke all on function public.pingpong_bf_pose(text, uuid, text) from public;
revoke all on function public.pingpong_bf_photos(text) from public;
grant execute on function public.pingpong_bf_home(text, uuid, int) to anon, authenticated;
grant execute on function public.pingpong_bf_pose(text, uuid, text) to anon, authenticated;
grant execute on function public.pingpong_bf_photos(text) to anon, authenticated;

select 1;
