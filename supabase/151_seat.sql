-- 151 🪑 중복 접속 막기 1단계: 같은 아이디는 '나중 접속만 남기기' (docs/dev/accounts.md 1-2 · 12/22 사용자 확정)
--  · 사람마다 '지금 게임을 켠 화면' 번호 하나만 기억. 새로 켠 화면이 자리를 가져가고(take), 먼저 켠 화면은 물어봤을 때 'taken'을 받고 멈춤
--  · env = 'main' | 'test' (본 서비스와 테스트 버전은 같은 DB라 따로 셈)
--      pingpong_seat(p_token, p_env, p_seat, p_take) → ok | taken | bad | no_session
--  · 물어보기만 할 때(take 아님)는 마지막 접속 시각(last_seen)·로그인 기간을 안 건드림 → 켜 두기만 한 화면이 접속 통계에 안 잡힘
--  여러 번 실행해도 됨. 옛 화면(main)은 이 함수를 안 부르므로 먼저 실행해도 아무 변화 없음.

create table if not exists public.pingpong_seats (
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  env        text not null,
  seat       text not null,
  taken_at   timestamptz not null default now(),
  primary key (player_id, env)
);
alter table public.pingpong_seats enable row level security;
revoke all on public.pingpong_seats from anon, authenticated;

create or replace function public.pingpong_seat(p_token text, p_env text, p_seat text, p_take boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players; v_id uuid; v_seat text;
begin
  if p_env is null or p_env not in ('main', 'test') or p_seat is null or p_seat !~ '^[a-z0-9]{8,40}$' then
    return json_build_object('status', 'bad');
  end if;
  if coalesce(p_take, false) then
    pl := pingpong__session_player(p_token);
    if pl.id is null then return json_build_object('status', 'no_session'); end if;
    insert into pingpong_seats(player_id, env, seat) values (pl.id, p_env, p_seat)
      on conflict (player_id, env) do update set seat = excluded.seat, taken_at = now();
    return json_build_object('status', 'ok');
  end if;
  select s.player_id into v_id from pingpong_sessions s
    where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
      and s.expires_at > now() and s.created_at > now() - interval '90 days';
  if v_id is null then return json_build_object('status', 'no_session'); end if;
  select seat into v_seat from pingpong_seats where player_id = v_id and env = p_env;
  return json_build_object('status', case when v_seat is null or v_seat = p_seat then 'ok' else 'taken' end);
end $$;

revoke all on function public.pingpong_seat(text, text, text, boolean) from public;
grant execute on function public.pingpong_seat(text, text, text, boolean) to anon, authenticated;

-- 확인: 아래 줄 → {"status" : "no_session"}
select public.pingpong_seat('', 'test', 'abcdefgh', true);
