-- 준비하시고, 스매시! — 80: 🏆 명예의 전당 🐟 월척 · 🐋 대어 = 한 사람이 여러 칸 (사용자 요청 12/8)
-- ⚠️ 현행 아님(P-06): pingpong_bf_fame_all → 189번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 79 다음에.
--
--  · 월척: 사람마다 가장 큰 한 마리(39) → 잡은 물고기 한 마리 = 한 칸, 위 100칸 (이번 주 / 역대)
--  · 대어: 들고 돌아온 물고기 한 마리 = 한 칸(74 그대로), 위 10칸 → 100칸
--  · 맨 아래 '내 순위' = 내 칸 중 가장 높은 것 (100칸 밖이어도 순위를 알려 줌)
--  · 예전 함수(pingpong_fish_rank · pingpong_bf_fame)는 그대로 둔다 (main 화면·대어잡이 시작 창 TOP 10이 씀)

-- 🐟 월척: 결과 { status, rows: [{ rank, nick, title, title_x, value(cm), x(배율), fish, at, me }], me: { rank, value } | null }
create or replace function public.pingpong_fish_rank_all(p_kind text, p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  since timestamptz := case when p_kind = 'week' then pingpong__fish_week_start() else '-infinity'::timestamptz end;
begin
  if p_kind not in ('week', 'all') then return json_build_object('status', 'bad'); end if;
  return (
    with r as (
      select l.player_id, l.fish_id, l.cm, coalesce(l.score, l.cm) as score, l.at,
             rank() over (order by l.cm desc)::int as rank,
             row_number() over (order by l.cm desc, l.at, l.id) as n
      from pingpong_fish_log l where l.at >= since
    )
    select json_build_object(
      'status', 'ok',
      'rows', coalesce((select json_agg(json_build_object(
                  'rank', r.rank, 'nick', p.nick, 'title', p.title,
                  'title_x', case when p.title = 'nemesis' then p.ach_n->>'nemesis' end,
                  'value', r.cm, 'x', round(r.score / 50.0, 1), 'fish', r.fish_id, 'at', r.at,
                  'me', r.player_id = pl.id) order by r.n)
                from r join pingpong_players p on p.id = r.player_id where r.n <= 100), '[]'::json),
      'me', (select json_build_object('rank', r.rank, 'value', r.cm) from r where pl.id is not null and r.player_id = pl.id order by r.n limit 1))
  );
end $$;

-- 🐋 대어: 74 pingpong_bf_fame과 같고 위 100칸
create or replace function public.pingpong_bf_fame_all(p_token text) returns json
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
                          from (select * from r order by rank limit 100) t), '[]'::json),
      'me', (select json_build_object('rank', rank, 'cm', cm, 'act', act) from r where me order by rank limit 1))
  );
end $$;

revoke all on function public.pingpong_fish_rank_all(text, text) from public;
revoke all on function public.pingpong_bf_fame_all(text) from public;
grant execute on function public.pingpong_fish_rank_all(text, text) to anon, authenticated;
grant execute on function public.pingpong_bf_fame_all(text) to anon, authenticated;
