-- 🔍 금칙어에 걸리는 이미 있는 이름 찾기 (HANDOVER S-09) — 읽기만 함, 아무것도 안 바꿈. 몇 번 실행해도 됨.
-- 번호 없는 파일 = 조회용 (check.cjs가 로컬에서 돌려 봄).
-- 86부터 새 가입·손님(87)·09시 명예의 전당 이름은 금칙어를 막지만, 그 전에 만들어진 이름은 그대로 남아 있다.
-- 쓰는 법: SQL Editor에 통째로 붙여 넣고 Run. 0줄 = 걸리는 이름 없음. 줄이 나오면 복사해서 Claude에게.
--   어디: 회원 닉네임 / 09시 명예의 전당 이름 / 소원에 적힌 닉네임
--   금칙어 목록 = 86 pingpong__bad_nick (욕설 + admin·운영자·관리자 사칭)

select '회원 닉네임' as where_, p.nick as name,
       to_char(p.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as made,
       to_char(p.last_seen at time zone 'Asia/Seoul', 'YYYY-MM-DD') as last_seen,
       p.coins, (p.wins_1v1 + p.wins_2v2 + p.losses_1v1 + p.losses_2v2) as games
  from public.pingpong_players p
  where public.pingpong__bad_nick(p.nick)
union all
select '09시 명예의 전당(' || f.course || ')', f.fame_name,
       to_char(f.cleared_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'), null, null, null
  from public.pingpong_commute_fame f
  where public.pingpong__bad_nick(f.fame_name)
union all
select '소원 닉네임' || case when w.anonymous then '(익명이라 안 보임)' else '' end, w.nickname,
       to_char(w.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'), null, null, null
  from public.pingpong_xmas_wishes w
  where public.pingpong__bad_nick(w.nickname)
order by 1, 3;
