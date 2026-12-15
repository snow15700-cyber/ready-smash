-- 준비하시고, 스매시! — 127: 🎂 한 달 기념 도장판 '시작 사진' (12/16 사용자 확정: 시작일 = 오늘, 시작 전에 한 일은 도장 X)
-- ✅ 실행 완료(12/16 01:27 KST, 사용자가 '125'라는 이름으로 실행 — test의 125·126과 겹쳐 저장소에선 127). 여러 번 실행해도 처음 사진만 남음.
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 처음 찍은 사진만 남음.
--  · 고양이 하트(pingpong_cat.pts)와 눈덩이 '꽉 모아 맞혀 쓰러뜨린 수'(ach_n.snow_down)는 '지금 숫자'만 있고 지난 기록이 없음
--    → 지금 숫자를 사진 찍듯 저장해 두고, 나중에 도장판이 '이 숫자보다 늘었는지'로 도장을 찍는다.
--  · 이 사진 뒤에 가입한 사람은 줄이 없음 = 0에서 시작한 것으로 본다(도장판 SQL에서).
--  · 표만 만들고 아무도 못 읽게 잠금(RLS, 권한 없음). 게임 화면·코인·아이템은 바뀌지 않음.
create table if not exists public.pingpong_anniv_base (
  player_id uuid primary key references public.pingpong_players(id) on delete cascade,
  cats jsonb not null default '{}'::jsonb,   -- {"cheese": 23, "siam": 50, ...} 고양이별 점수(10점 = 하트 1칸)
  snow_hit int not null default 0,           -- 지금까지 눈덩이 맞힌 수(참고용)
  snow_down int not null default 0,          -- 지금까지 최대 크기(꽉 모아)로 맞혀 쓰러뜨린 수 ← 도장판 ❄️ 칸
  taken_at timestamptz not null default now()
);
alter table public.pingpong_anniv_base enable row level security;
revoke all on table public.pingpong_anniv_base from anon, authenticated;

insert into public.pingpong_anniv_base(player_id, cats, snow_hit, snow_down)
select p.id,
       coalesce((select jsonb_object_agg(c.cat_id, c.pts) from public.pingpong_cat c where c.player_id = p.id), '{}'::jsonb),
       coalesce((p.ach_n->>'snow_hit')::int, 0),
       coalesce((p.ach_n->>'snow_down')::int, 0)
from public.pingpong_players p
on conflict (player_id) do nothing;

-- 확인: 사진 찍은 시각 + 몇 명
select min(taken_at) as "사진 찍은 시각", count(*) as "계정 수",
       count(*) filter (where cats <> '{}'::jsonb) as "고양이 있는 사람",
       sum(snow_hit) as "눈덩이 맞힌 수 합계", sum(snow_down) as "꽉 모아 쓰러뜨린 수 합계"
from public.pingpong_anniv_base;
