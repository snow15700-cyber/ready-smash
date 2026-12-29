-- 준비하시고, 스매시! — 179: 🚗 09시 유령 차 1대1 (사용자 확정 12/29, docs/dev/commute/endless.md 3-5)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. 177 뒤에(손님 판 표를 읽음).
--  · 새 표 하나 + 새 함수 둘. 이미 있는 표·함수·코인·순위는 안 건드림
--  · 도전장을 보낼 때만 그 판의 자취(언제 차선을 바꾸고 뛰었는지)를 적어 둠. 초·길·차·이름은 서버가 가진 판에서 가져옴(브라우저 말 안 믿음)
--  · 60일 동안 아무도 안 열면 지움 · 계정마다 100개까지 · 계정을 지우면 같이 지움

create table if not exists public.pingpong_commute_ghosts (
  code       text primary key,
  run_id     uuid not null unique,
  player_id  uuid references public.pingpong_players(id) on delete cascade,
  name       text not null,
  course     text not null,
  car        text not null,
  secs       numeric(6,1) not null,
  seed       int not null,
  trail      text not null,
  created_at timestamptz not null default now(),
  used_at    timestamptz not null default now()
);
create index if not exists pingpong_commute_ghosts_used on public.pingpong_commute_ghosts (used_at);
create index if not exists pingpong_commute_ghosts_player on public.pingpong_commute_ghosts (player_id, created_at desc);
alter table public.pingpong_commute_ghosts enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_ghosts from anon, authenticated;

-- 1. 끝난 판 하나를 도전장으로. 같은 판을 또 부르면 같은 번호
create or replace function public.pingpong_commute_ghost_save(p_token text, p_run uuid, p_seed int, p_trail text, p_name text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  who uuid; nm text; co text; ca text; s numeric; c text;
begin
  -- 자취 글자 규칙은 public/until09/js/10a-ghost.js Trail과 같게
  if p_run is null or p_seed is null or p_seed < 0 or p_trail is null or length(p_trail) > 12000
     or p_trail !~ '^[1-9a-z]([LRJDST][0-9a-z]{1,5})*X[0-9a-z]{1,6}$' then
    return json_build_object('status', 'bad');
  end if;
  if pl.id is not null then
    select course, car, secs into co, ca, s from pingpong_commute_runs where id = p_run and player_id = pl.id and finished_at is not null;
    if co is not null then who := pl.id; nm := pl.nick; end if;
  end if;
  if co is null then   -- 손님 판 (가입한 뒤 보내도 됨 · 손님은 기본 차만)
    select course, 'roadster', secs into co, ca, s from pingpong_commute_guest_runs where id = p_run and finished_at is not null;
    nm := coalesce(pingpong__cm_fame_name(p_name), '친구');
  end if;
  if co is null or s is null or s < 1 then return json_build_object('status', 'none'); end if;
  select code into c from pingpong_commute_ghosts where run_id = p_run;
  if c is not null then return json_build_object('status', 'ok', 'code', c); end if;
  delete from pingpong_commute_ghosts where used_at < now() - interval '60 days';
  if (select count(*) from pingpong_commute_ghosts where created_at > now() - interval '1 minute') >= 300 then
    return json_build_object('status', 'busy');   -- 누가 마구 불러 표를 채우는 것 막기
  end if;
  c := left(translate(encode(gen_random_bytes(15), 'base64'), '+/=', 'xyz'), 10);
  insert into pingpong_commute_ghosts (code, run_id, player_id, name, course, car, secs, seed, trail)
    values (c, p_run, who, nm, co, ca, s, p_seed, p_trail) on conflict (run_id) do nothing;
  if not found then select code into c from pingpong_commute_ghosts where run_id = p_run; end if;   -- 두 번 눌러 겹쳤을 때
  if who is not null then
    delete from pingpong_commute_ghosts where code in (
      select code from pingpong_commute_ghosts where player_id = who order by created_at desc offset 100);
  end if;
  return json_build_object('status', 'ok', 'code', c);
end $$;
revoke all on function public.pingpong_commute_ghost_save(text, uuid, int, text, text) from public;
grant execute on function public.pingpong_commute_ghost_save(text, uuid, int, text, text) to anon, authenticated;

-- 2. 번호로 열기 (손님도) — 누구 계정인지는 안 알려 주고 이름만
create or replace function public.pingpong_commute_ghost_get(p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare g pingpong_commute_ghosts;
begin
  update pingpong_commute_ghosts set used_at = now() where code = p_code returning * into g;
  if g.code is null then return json_build_object('status', 'none'); end if;
  return json_build_object('status', 'ok', 'name', g.name, 'course', g.course, 'car', g.car, 'secs', g.secs, 'seed', g.seed, 'trail', g.trail);
end $$;
revoke all on function public.pingpong_commute_ghost_get(text) from public;
grant execute on function public.pingpong_commute_ghost_get(text) to anon, authenticated;

select 'ok 179' as done;
