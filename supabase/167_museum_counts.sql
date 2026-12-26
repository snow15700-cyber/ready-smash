-- 🏛️ 167 역사관 6번 방 숫자 (docs/dev/museum.md 5장) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 13(경기)·28(낚시) 뒤에.
--
-- 무엇: 새 함수 1개 pingpong_museum_counts() — 역사관에 들어갈 때 부름. 읽기만 하고 합계만 돌려줌(누구 것인지는 안 나감)
--  · games = 결과가 난 탁구 경기 수 · fish = 모두가 낚은 물고기 수(도감의 마릿수 합, 잡동사니 빼고)
-- 표·코인·기존 함수는 안 건드림. ⚠️ 93의 기록 정리(90일 지난 경기 지우기)를 하면 경기 수가 그만큼 줄어 보임.

create or replace function public.pingpong_museum_counts() returns json
language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('status', 'ok',
    'games', (select count(*) from pingpong_matches where winner is not null),
    'fish', (select coalesce(sum(d.n), 0) from pingpong_fish_dex d join pingpong_fish f on f.id = d.fish_id where f.kind = 'fish'));
$$;
revoke all on function public.pingpong_museum_counts() from public;
grant execute on function public.pingpong_museum_counts() to anon, authenticated;

select 'ok 167' as done;
