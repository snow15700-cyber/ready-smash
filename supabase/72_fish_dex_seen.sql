-- 준비하시고, 스매시! — 72: 📖 그 기기에만 남은 도감 기록을 '예전에 잡아 봤음'으로 서버 도감에 (docs/dev/fishing/market.md 8장, 12/5 사용자 확정)
-- ⚠️ 현행 아님(P-06): pingpong_fish_dex → 110번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (71 다음에 — 도감 함수를 다시 만듦, volatile 그대로)
--
--  · 손님으로 잡은 것·연결이 끊겨 서버에 안 남은 것은 그 브라우저(localStorage fishing-dex)에만 있음 → 로그인하면 종류(id)만 한 번 보냄
--  · 브라우저가 보낸 것이라 '종류'만 인정: 잡은 수·cm 없음 → 월척 랭킹·👑 어종별 기록·코인·업적(도감 개수 업적 포함)은 그대로
--    그래서 진짜 도감 표(pingpong_fish_dex)가 아니라 따로 표(pingpong_fish_dex_seen)에. 진짜로 잡으면 그때부터 보통 기록
--  · 함수: pingpong_fish_dex_import(token, ids[]) — 서버 물고기·잡동사니 목록에 있는 것만, 한 번에 100개까지 · pingpong_fish_dex 결과에 'seen' 추가

create table if not exists public.pingpong_fish_dex_seen (
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  fish_id   text not null references public.pingpong_fish(id),
  at        timestamptz not null default now(),
  primary key (player_id, fish_id)
);
alter table public.pingpong_fish_dex_seen enable row level security;
revoke all on public.pingpong_fish_dex_seen from anon, authenticated;

-- 도감: 내 기록 + 예전에 잡아 봤음(seen, 진짜 기록에 없는 것만) + 어종별 기록(1명). volatile: 로그인 확인이 UPDATE를 함(71)
create or replace function public.pingpong_fish_dex(p_token text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  return json_build_object('status', 'ok',
    'dex', coalesce((select json_agg(json_build_object('id', x.fish_id, 'n', x.n, 'best', x.best)) from pingpong_fish_dex x where x.player_id = pl.id), '[]'::json),
    'seen', coalesce((select json_agg(s.fish_id) from pingpong_fish_dex_seen s where s.player_id = pl.id
        and not exists (select 1 from pingpong_fish_dex x where x.player_id = s.player_id and x.fish_id = s.fish_id and x.n > 0)), '[]'::json),
    'records', coalesce((select json_agg(json_build_object('id', r.fish_id, 'nick', r.nick, 'cm', r.best)) from (
        select distinct on (x.fish_id) x.fish_id, p.nick, x.best
          from pingpong_fish_dex x join pingpong_players p on p.id = x.player_id join pingpong_fish f on f.id = x.fish_id
         where f.kind = 'fish' and x.best > 0
         order by x.fish_id, x.best desc, x.best_at) r), '[]'::json));
end $$;

-- 그 기기의 도감 종류를 '예전에 잡아 봤음'으로. 결과 = pingpong_fish_dex 결과 + added(새로 들어간 수)
create or replace function public.pingpong_fish_dex_import(p_token text, p_ids text[]) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); v_n int := 0; r jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if coalesce(array_length(p_ids, 1), 0) > 100 then return json_build_object('status', 'too_many'); end if;
  with ins as (
    insert into pingpong_fish_dex_seen(player_id, fish_id)
    select distinct pl.id, f.id from pingpong_fish f
     where f.id = any(coalesce(p_ids, array[]::text[]))
       and not exists (select 1 from pingpong_fish_dex x where x.player_id = pl.id and x.fish_id = f.id and x.n > 0)
    on conflict do nothing returning 1)
  select count(*) into v_n from ins;
  r := pingpong_fish_dex(p_token)::jsonb;
  return (r || jsonb_build_object('added', v_n))::json;
end $$;

revoke all on function public.pingpong_fish_dex(text) from public;
revoke all on function public.pingpong_fish_dex_import(text, text[]) from public;
grant execute on function public.pingpong_fish_dex(text) to anon, authenticated;
grant execute on function public.pingpong_fish_dex_import(text, text[]) to anon, authenticated;
