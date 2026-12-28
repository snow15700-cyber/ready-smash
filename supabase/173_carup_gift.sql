-- 173 🎁 강화 부품 선물 — 가입한 모두에게 기본 40 + 플레이한 만큼, 최대 200 (12/28 사용자 확정, docs/dev/carup.md 5-6)
--  · 탁구 1판 2 · 대어잡이 1번 2 · 09시 1판 1 · 낚시 5마리 2(소수점 버림). 지금 가진 부품에 더해 줌(하루 300 한도와 따로).
--  · 딱 한 번만: 누가 몇 개 받았는지 표에 남기고, 그 표에 줄이 있으면 다시 실행해도 아무도 더 안 받음(나중에 가입한 사람 포함).
--  · 155 뒤에 실행. 확인: 마지막 줄 done = 'ok 173', people = 받은 사람 수, parts = 나눠 준 부품 합
begin;

create table if not exists public.pingpong_carup_gift (
  player_id uuid primary key references public.pingpong_players(id) on delete cascade,
  parts     int not null check (parts between 0 and 200),
  at        timestamptz not null default now()
);
alter table public.pingpong_carup_gift enable row level security;
revoke all on public.pingpong_carup_gift from public, anon, authenticated;

do $$
begin
  lock table public.pingpong_carup_gift in exclusive mode;   -- 두 번 눌러도 차례로
  if exists (select 1 from public.pingpong_carup_gift) then return; end if;

  insert into public.pingpong_carup_gift(player_id, parts)
  select p.id, least(200, 40
    + 2 * (select count(*) from public.pingpong_match_players m where m.player_id = p.id and m.reported_at is not null)
    + 1 * (select count(*) from public.pingpong_commute_runs r where r.player_id = p.id and r.finished_at is not null and not r.dropped)
    + 2 * (select count(*) from public.pingpong_fish_log f where f.player_id = p.id) / 5
    + 2 * (select count(*) from public.pingpong_bf_pay b where b.player_id = p.id))
  from public.pingpong_players p;

  insert into public.pingpong_carup_wallet as w (player_id, parts)
  select player_id, parts from public.pingpong_carup_gift
  on conflict (player_id) do update set parts = w.parts + excluded.parts, updated_at = now();
end $$;

commit;

select 'ok 173' as done, count(*) as people, coalesce(sum(parts), 0) as parts from public.pingpong_carup_gift;
