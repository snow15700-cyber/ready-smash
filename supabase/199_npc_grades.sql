-- 199 👗 단골 네 사람의 머리·옷 = 전설 (docs/dev/npc-fine.md 4장, 1/2 사용자 결정)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 159·161·163을 실행해 둔 상태여야 함(198과는 순서 상관없음).
--  · 김제빵 · 고양이 집사 · 눈사람 아이 · 별 보는 사람의 머리와 옷(8개)을 전설로. 나머지 셋(낚시 영감·지각 대리·가짜 펭귄)은 고급 그대로
--  · 등급 칸만 바꿈: 가진 아이템·코인·뽑기 확률은 안 건드림(단골 것은 원래 뽑기에 안 나옴)
--  · 159·161·163을 다시 실행하면 고급으로 돌아갈 수 있으니 그때는 199도 다시
--  · 확인: 마지막 줄 done = 'ok 199', legend = 8

update public.pingpong_items set grade = case
    when id in ('head_npc_baker', 'body_npc_baker', 'head_npc_butler', 'body_npc_butler',
                'head_npc_snowkid', 'body_npc_snowkid', 'head_npc_star', 'body_npc_star') then 'legend' else 'rare' end
  where id like 'head\_npc\_%' or id like 'body\_npc\_%';

select 'ok 199' as done, count(*) filter (where grade = 'legend') as legend
  from public.pingpong_items where id like 'head\_npc\_%' or id like 'body\_npc\_%';
