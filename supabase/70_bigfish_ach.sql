-- 준비하시고, 스매시! — 70: 🐋 다 같이 대어잡이 막 클리어 업적 3개 + 사장님 옷 6개 (docs/dev/bigfish.md 2d, 사용자 확정 12/5)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(06·10·11 뒤).
--
--  · 업적 bf_act1~3 = achievements.js와 같게 (★ 20 · ★★ 50 · ★★★ 150코인 + 칭호)
--  · 업적을 깨면 그 막 사장님 옷(몸 + 머리)도 같이 받음 = 표 pingpong_ach_items (items.js BOSS_SETS와 같게)
--  · 옷 6개는 뽑기·직접 구매 X (on_sale = false, 다시 실행해도 늘 false)
--  · 지금은 아무도 이 업적을 줄 수 없음 — 대어잡이가 광장·계정에 연결될 때 '사람 2명 이상 탄 배' 확인과 함께 지급 함수를 만든다

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('body_boss_uncle',  'char', 'body', 'rare', false),
  ('head_boss_bandana','char', 'head', 'rare', false),
  ('body_boss_market', 'char', 'body', 'rare', false),
  ('head_boss_towel',  'char', 'head', 'rare', false),
  ('body_boss_sushi',  'char', 'body', 'rare', false),
  ('head_boss_hachi',  'char', 'head', 'rare', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = false;

insert into public.pingpong_ach(id, grade) values ('bf_act1', 1), ('bf_act2', 2), ('bf_act3', 3)
on conflict (id) do update set grade = excluded.grade;

-- 업적과 같이 주는 아이템
create table if not exists public.pingpong_ach_items (
  ach_id  text not null references public.pingpong_ach(id),
  item_id text not null references public.pingpong_items(id),
  primary key (ach_id, item_id)
);
alter table public.pingpong_ach_items enable row level security;
revoke all on public.pingpong_ach_items from anon, authenticated;
insert into public.pingpong_ach_items(ach_id, item_id) values
  ('bf_act1', 'body_boss_uncle'), ('bf_act1', 'head_boss_bandana'),
  ('bf_act2', 'body_boss_market'), ('bf_act2', 'head_boss_towel'),
  ('bf_act3', 'body_boss_sushi'), ('bf_act3', 'head_boss_hachi')
on conflict do nothing;

-- 업적 지급 (11의 것 + 새로 깬 업적의 아이템도 가방에). 돌려주는 값·코인은 그대로
create or replace function public.pingpong__ach_grant(p_id uuid, p_ids text[]) returns text[]
language plpgsql security definer set search_path = public as $$
declare fresh text[]; total int;
begin
  with ins as (
    insert into pingpong_ach_got(player_id, ach_id)
      select p_id, x from unnest(p_ids) x where exists (select 1 from pingpong_ach a where a.id = x)
    on conflict do nothing
    returning ach_id
  ) select coalesce(array_agg(ach_id), array[]::text[]) into fresh from ins;
  select coalesce(sum(case a.grade when 1 then 20 when 2 then 50 else 150 end), 0)::int into total
    from pingpong_ach a where a.id = any(fresh);
  if total > 0 then update pingpong_players set coins = coins + total where id = p_id; end if;
  insert into pingpong_inventory(player_id, item_id)
    select p_id, ai.item_id from pingpong_ach_items ai where ai.ach_id = any(fresh)
  on conflict do nothing;
  return fresh;
end $$;
revoke all on function public.pingpong__ach_grant(uuid, text[]) from public, anon, authenticated;
