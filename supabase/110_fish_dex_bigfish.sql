-- 준비하시고, 스매시! — 110: 📖 도감에 🐋 대어잡이 물고기 3종(참치·개복치·핑퐁 고래) 줄 추가
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_fish_dex → 189번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. (72·74 다음에)
--
--  · pingpong_fish_dex 결과에 'bigfish': [{ act, n, best }] 를 더함 (나머지는 72와 똑같음)
--    act = 막(1 참치 · 2 개복치 · 3 핑퐁 고래) · n = 들고 돌아온 횟수 · best = 가장 큰 cm
--    '잡았다' = 들고 돌아옴(home_at 있음, 사용자 12/13) — 명예의 전당과 같음. 더 깊이 가다 줄이 끊기면 안 셈
--  · pingpong_fish_dex_import는 이 함수를 그대로 부르므로 고칠 것 없음
--  · 표·업적·코인은 바뀌지 않음 (보기만)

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
         order by x.fish_id, x.best desc, x.best_at) r), '[]'::json),
    'bigfish', coalesce((select json_agg(json_build_object('act', b.act, 'n', b.n, 'best', b.best) order by b.act) from (
        select c.act, count(*)::int as n, max(c.cm)::int as best
          from pingpong_bf_catches c where c.player_id = pl.id and c.home_at is not null group by c.act) b), '[]'::json));
end $$;

revoke all on function public.pingpong_fish_dex(text) from public;
grant execute on function public.pingpong_fish_dex(text) to anon, authenticated;
