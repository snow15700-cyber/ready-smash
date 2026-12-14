-- 준비하시고, 스매시! — 102: 🦸 영웅 가면을 머리 칸 → 악세사리 칸으로 (docs/dev/shop.md 7장, 사용자 확정 12/12)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__set_of → 114번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(101 뒤).
--
--  · 아이템 id는 그대로 'head_mask' (가진 사람 목록 pingpong_inventory·뽑기 기록은 안 건드림). 칸(cat)만 'head' → 'acc'.
--  · 지금 머리 칸에 쓰고 있던 사람은 악세사리 칸으로 옮겨 씌움 (원래 끼던 악세사리는 빠지고, 머리 칸은 비움).
--  · '동네 히어로' 세트: 망토(몸) + 가면(악세사리) = 세트, 뿅망치까지 = 완전 세트. 다른 세트는 그대로 머리 + 몸.
--    (pingpong__set_of = 24 정의에 '머리 자리 칸(hcat)'만 더함 — src/sets.js headCat과 같게)
--  · ⚠️ test와 main은 같은 DB: 실행하는 순간 main 화면(가면 = 머리 칸)에서는 가면을 못 씀/안 보임.
--    **test → main 합칠 때 바로 실행.**
--  · ⚠️ 23_heads_faces.sql을 다시 실행하면 가면이 'head'로 돌아가므로 그 뒤 102도 다시.

-- ① 아이템 칸 바꾸기
update public.pingpong_items set cat = 'acc' where id = 'head_mask' and cat <> 'acc';

-- ② 머리 칸에 쓰고 있던 사람 → 악세사리 칸으로
update public.pingpong_players
   set equip = (equip - 'head') || jsonb_build_object('acc', 'head_mask')
 where equip->>'head' = 'head_mask';

-- ③ 세트 목록 (24와 같고, 동네 히어로만 머리 자리 = 악세사리 칸)
create or replace function public.pingpong__set_of(e jsonb)
returns table(set_id text, kind text, amount int, full boolean, label text)
language sql immutable set search_path = public as $$
  select s.id, s.kind, s.amt * case when e->>s.cat = s.third then 2 else 1 end, coalesce(e->>s.cat = s.third, false),
         '✨ 세트 「' || s.nm || '」' || case when e->>s.cat = s.third then ' 완전' else '' end
    from (values
      ('korea', 'head', 'head_band', 'body_uniform', 'face', 'face_glare', 'win', 15, '국가대표'),
      ('chef', 'head', 'head_chef', 'body_apron', 'paddle', 'paddle_pan', 'perfect', 25, '오늘의 셰프'),
      ('safety', 'head', 'head_hardhat', 'body_vest', 'face', 'face_sweat', 'lose', 8, '안전제일'),
      ('vacation', 'head', 'head_straw', 'body_hawaii', 'face', 'face_happy', 'break', 25, '휴가 중'),
      ('exam', 'head', 'head_pass', 'body_padding', 'paddle', 'paddle_book', 'rally', 15, '수험생'),
      ('hiker', 'head', 'head_hiking', 'body_hiking', 'face', 'face_mustache', 'streak', 15, '등산왕'),
      ('granny', 'head', 'head_scarf', 'body_monpe', 'paddle', 'paddle_scoop', 'daily', 15, '동네 할매'),
      ('sleepy', 'head', 'head_nightcap', 'body_starpj', 'face', 'face_sleepy', 'ai', 15, '꿀잠'),
      ('knight', 'head', 'head_helm', 'body_knight', 'paddle', 'paddle_board', 'win', 15, '원탁의 기사'),
      ('hero', 'acc', 'head_mask', 'body_cape', 'paddle', 'paddle_hammer', 'win', 15, '동네 히어로'),
      ('bear', 'head', 'head_bear', 'body_bear', 'paddle', 'paddle_duck', 'mission', 15, '곰돌이')
    ) as s(id, hcat, head, body, cat, third, kind, amt, nm)
   where e->>s.hcat = s.head and e->>'body' = s.body
   limit 1
$$;
revoke all on function public.pingpong__set_of(jsonb) from public, anon, authenticated;

-- 확인: 첫 줄 cat = acc, 둘째 줄 0 (머리 칸에 가면 쓴 사람 없음), 셋째 줄 = hero
select (select cat from public.pingpong_items where id = 'head_mask') as mask_cat,
       (select count(*) from public.pingpong_players where equip->>'head' = 'head_mask') as still_on_head,
       (select set_id from public.pingpong__set_of('{"acc":"head_mask","body":"body_cape"}'::jsonb)) as hero_set;
