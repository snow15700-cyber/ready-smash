-- 준비하시고, 스매시! — 182: 🚗 09시 순위 새로 시작 + 순위 이름은 닉네임만 (docs/dev/commute/endless.md 3-9, 사용자 확정 12/29)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 177~181 뒤, ⚠️ 새 09시가 main에 올라간 바로 뒤에 실행 (먼저 하면 옛 화면으로 달린 기록이 새 순위에 섞임).
--
--  · 출근길·퇴근길·여행길 순위(이번 주 + 전체)를 비움. 네온 출근길은 규칙이 안 바뀌어서 그대로. 코인·차·반려동물·업적·내 최고 초도 그대로
--      지우기 전에 잠긴 표 pingpong_commute_old_ranks에 옮겨 둠
--  · 비운 때를 pingpong_config 'cm_since'에 적음 → 180·181을 다시 돌려도 그 전 판은 순위에 안 돌아옴 (pingpong__cm_since, 180)
--  · 여러 번 실행해도 순위는 처음 한 번만 비움. 정말 또 비우려면 먼저: delete from pingpong_config where key = 'cm_since';
--  · 명예의 전당에 이름을 따로 적던 함수 둘(pingpong_commute_fame_join · _rename)을 없앰 → 순위 이름은 늘 탁구 계정 닉네임

create table if not exists public.pingpong_commute_old_ranks (
  id        bigserial primary key,
  kind      text not null,   -- fame | top | week
  player_id uuid references public.pingpong_players(id) on delete cascade,   -- 계정을 지우면 같이 지움 (null = 옛 09시 기기 기록)
  data      jsonb not null,
  at        timestamptz not null default now()
);
alter table public.pingpong_commute_old_ranks enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_old_ranks from anon, authenticated;

do $$
declare c text[] := array['morning', 'evening', 'night'];
begin
  insert into pingpong_config (key, value) values ('cm_since', now()::text) on conflict (key) do nothing;
  if not found then return; end if;   -- 이미 비웠음
  insert into pingpong_commute_old_ranks (kind, player_id, data)
    select 'fame', player_id, to_jsonb(t) from pingpong_commute_fame t where course = any(c)
    union all select 'top', player_id, to_jsonb(t) from pingpong_commute_top t where course = any(c)
    union all select 'week', player_id, to_jsonb(t) from pingpong_commute_week t where course = any(c);
  delete from pingpong_commute_fame where course = any(c);
  delete from pingpong_commute_top where course = any(c);
  delete from pingpong_commute_week where course = any(c);
end $$;

drop function if exists public.pingpong_commute_fame_join(text, text, text);
drop function if exists public.pingpong_commute_fame_rename(text, text, text);
update public.pingpong_commute_fame f set fame_name = left(p.nick, 10), rename_until = null
  from public.pingpong_players p where p.id = f.player_id and (f.fame_name <> left(p.nick, 10) or f.rename_until is not null);

select 'ok 182' as done;
