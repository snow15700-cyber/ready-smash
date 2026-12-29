-- 183 🍞 김제빵을 이겨라 챌린지 (docs/dev/kimch.md 5장)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 앞 번호와 겹치는 함수 없음.
--  · 수업 4개(들으면 20코인씩) · 5점 내기 10단계(처음 통과할 때만 60·60·100·100·140·140·200·200·300·400) · 10단계 = 칭호 '뒷문을 연 자'
--  · 경기는 브라우저 혼자 하므로 서버는 순서(앞 단계를 깼는지)·시작한 단계·걸린 시간만 확인. 한 사람이 받을 수 있는 코인은 다 합쳐 1780뿐
--  · 숫자는 src/games/kimch/brain.js(STAGES coins · LESSON_COINS)와 같게
--  · 확인: 마지막 줄 done = 'ok 183' · supabase/check_l01.sql 결과 0줄.

create table if not exists public.pingpong_kimch (
  player_id   uuid primary key references public.pingpong_players(id) on delete cascade,
  stage       int not null default 0,      -- 깬 가장 높은 단계 (0~10)
  lessons     int not null default 0,      -- 들은 수업 (1·2·4·8을 더한 값)
  cur         int,                         -- 지금 겨루는 단계
  started_at  timestamptz,
  done_at     timestamptz                  -- 10단계를 깬 때
);
alter table public.pingpong_kimch enable row level security;
revoke all on public.pingpong_kimch from public, anon, authenticated;

insert into public.pingpong_ach(id, grade) values ('kim_door', 3) on conflict (id) do update set grade = excluded.grade;

-- act: me 진행 보기 · start 단계 시작 · win 이김 · lesson 수업 끝 (n = 단계 또는 수업 번호)
create or replace function public.pingpong_kimch(p_token text, p_act text, p_n int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_kimch;
  c int := 0;
  ttl text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act not in ('me', 'start', 'win', 'lesson') or p_n is null then return json_build_object('status', 'bad'); end if;
  insert into pingpong_kimch(player_id) values (pl.id) on conflict do nothing;
  select * into r from pingpong_kimch where player_id = pl.id for update;
  if p_act = 'lesson' then
    if p_n not between 1 and 4 then return json_build_object('status', 'bad'); end if;
    if r.lessons & (1 << (p_n - 1)) = 0 then c := 20; end if;
    update pingpong_kimch set lessons = lessons | (1 << (p_n - 1)) where player_id = pl.id;
  elsif p_act in ('start', 'win') then
    if p_n not between 1 and 10 then return json_build_object('status', 'bad'); end if;
    if p_n > r.stage + 1 then return json_build_object('status', 'locked'); end if;
    if p_act = 'start' then
      update pingpong_kimch set cur = p_n, started_at = now() where player_id = pl.id;
    else
      if r.cur is distinct from p_n or r.started_at is null then return json_build_object('status', 'not_started'); end if;
      if r.started_at > now() - interval '15 seconds' then return json_build_object('status', 'fast'); end if;   -- 5점을 따는 데 아무리 빨라도 이보다 걸림
      if p_n = r.stage + 1 then
        c := (array[60, 60, 100, 100, 140, 140, 200, 200, 300, 400])[p_n];
        if p_n = 10 then
          insert into pingpong_ach_got(player_id, ach_id) values (pl.id, 'kim_door') on conflict do nothing;   -- 칭호만 (업적 코인은 없음)
          ttl := 'kim_door';
        end if;
      end if;
      update pingpong_kimch set stage = greatest(stage, p_n), cur = null, started_at = null,
        done_at = case when p_n = 10 then coalesce(done_at, now()) else done_at end where player_id = pl.id;
    end if;
  end if;
  if c > 0 then update pingpong_players set coins = coins + c where id = pl.id; end if;
  select * into r from pingpong_kimch where player_id = pl.id;
  return json_build_object('status', 'ok', 'stage', r.stage, 'lessons', r.lessons, 'got', json_build_object('coins', c, 'title', ttl),
    'player', (select pingpong__player_json(p) from pingpong_players p where p.id = pl.id));
end $$;
revoke all on function public.pingpong_kimch(text, text, int) from public;
grant execute on function public.pingpong_kimch(text, text, int) to anon, authenticated;

select 'ok 183' as done;
