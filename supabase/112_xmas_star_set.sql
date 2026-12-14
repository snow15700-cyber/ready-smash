-- 준비하시고, 스매시! — 112: 🎄 인간 트리를 머리·몸으로 나눔 → ⭐ 별 모자(새 아이템) + 세트 '인간 트리' (docs/dev/xmas.md 남은 일, 사용자 확정 12/13)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__set_of → 114번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (81·102 뒤)
--
--  · 새 아이템 head_xmas_star (🎄 크리스마스 뽑기 · 고급). 판매(on_sale)는 인간 트리 몸과 같게 맞춤
--    → 12/14 09:00 자동 오픈(111) 전에 실행하면 그때 같이 켜지고, 뒤에 실행해도 이미 켜진 상태로 들어감
--  · 세트 '인간 트리' = 별 모자 + 인간 트리(몸) · 완전 세트 = + 선물 상자 탁구채. 보너스 = 하루 첫 접속 +15 (완전 +30)
--    (pingpong__set_of = 102 정의에 한 줄만 더함 — src/sets.js와 같게)
--  · 칭호 set_xmastree ★ '걸어 다니는 트리' · setfull_xmastree ★★ '트리 밑 선물' (src/achievements.js와 같게)
--  · ⚠️ test와 main은 같은 DB: 실행하면 main 화면에서도 뽑기에 별 모자가 나올 수 있음(main에 그림이 없으면 이름만 보임)
--    → **화면(코드)을 main에 합칠 때 같이 실행.**

-- ① 별 모자 아이템 (판매 여부 = 인간 트리 몸과 같게)
insert into public.pingpong_items(id, pool, cat, grade, on_sale)
select 'head_xmas_star', 'xmas', 'head', 'rare', coalesce((select on_sale from public.pingpong_items where id = 'body_xmas_tree'), false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- ② 세트 목록 (102와 같고, 맨 아래 인간 트리 한 줄 더)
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
      ('bear', 'head', 'head_bear', 'body_bear', 'paddle', 'paddle_duck', 'mission', 15, '곰돌이'),
      ('xmastree', 'head', 'head_xmas_star', 'body_xmas_tree', 'paddle', 'paddle_xmas_gift', 'daily', 15, '인간 트리')
    ) as s(id, hcat, head, body, cat, third, kind, amt, nm)
   where e->>s.hcat = s.head and e->>'body' = s.body
   limit 1
$$;
revoke all on function public.pingpong__set_of(jsonb) from public, anon, authenticated;

-- ③ 세트 칭호
insert into public.pingpong_ach(id, grade) values ('set_xmastree', 1), ('setfull_xmastree', 2)
on conflict (id) do update set grade = excluded.grade;

-- 확인: 첫 줄 = rare · 판매가 몸과 같음(true/false 둘이 같아야), 둘째 줄 = xmastree · 15, 셋째 줄 = xmastree · 30 · true
select (select grade from public.pingpong_items where id = 'head_xmas_star') as star_grade,
       (select on_sale from public.pingpong_items where id = 'head_xmas_star') as star_sale,
       (select on_sale from public.pingpong_items where id = 'body_xmas_tree') as tree_sale;
select set_id, amount from public.pingpong__set_of('{"head":"head_xmas_star","body":"body_xmas_tree"}'::jsonb);
select set_id, amount, "full" from public.pingpong__set_of('{"head":"head_xmas_star","body":"body_xmas_tree","paddle":"paddle_xmas_gift"}'::jsonb);
