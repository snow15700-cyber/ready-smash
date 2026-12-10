# Supabase SQL 실행 목록 (사용자가 SQL Editor에서 직접 실행)

모든 파일은 **여러 번 실행해도 괜찮아요**. Supabase → SQL Editor → New query → 파일 내용을 통째로 붙여넣기 → Run.

> **실행 완료**: `supabase/01`~`85` 모두 (79~85는 12/9 사용자 실행, 상세 내역은 git 기록).
> **86(12/10, 사용자 확인)**: `supabase/86_security_patch.sql` **첫 버전 + 따로 만든 수리 SQL만 실행**됨. 첫 버전의 search_path 따옴표 버그로 함수 25개(상점·랭킹·낚시·고양이·주간 목표)가 잠시 멈췄고 수리 SQL로 되살림 — 수리 SQL 내용은 저장소에 없음. 고친 86번(1ff64f0)은 **아직 실행 전**.
> 86 내용: 경기 타임아웃·분쟁 = 참여 코인만, 하루 경기 코인 500(사용자 확정 12/10), 낚시 쿨다운 5초·행 잠금, PIN 누진·기존 PIN 검증·bcrypt 12, 세션 절대 만료 90일, 닉네임 금칙어, revoke·search_path 정리. 코드는 main에 배포됨(PR #42·#43).
> 다음 새 SQL 번호는 **`87_...sql`**.

## 실행할 것
- `supabase/86_security_patch.sql` (고친 버전) **한 번 더** — 여러 번 실행해도 되고, 첫 버전에서 깨진 search_path가 남아 있으면 함께 고친다. 실행 뒤 아래 확인 SQL로 남은 함수가 없는지(결과 0줄) 본다:
  ```sql
  select p.proname, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef and p.proname like 'pingpong%'
     and not ('search_path=public, extensions' = any(coalesce(p.proconfig, '{}')));
  ```
- ⚠️ **SQL은 라이브에 돌리기 전에 꼭 로컬 점검**(`node scripts/check.cjs --no-browser`, 지금 약 2분) — 12/10 86 첫 버전의 고장은 GitHub 자동 점검이 실행 전에 이미 잡아 놓았는데(빨간불) 그대로 실행돼서 생긴 일.

> **86번 말미 revoke 규칙**: 86번 SQL 말미에는 14/33번 revoke(옛 정산 함수 5개 + `pingpong_record_rally`)가 매번 포함돼 있다. 이후 어떤 파일을 재실행해도 86번을 다시 실행하면 옛 함수가 닫힌다.
> **단일 파일 재실행 금지**: 13·18·19·24·27번을 다시 실행하면 옛 정산 함수가 다시 열린다. 그 뒤에는 반드시 14/33번(또는 86번)을 다시 실행한다. `check.cjs`도 32·77번을 다시 실행한 뒤에는 86번을 다시 실행한다.

## 🎄 연말 오픈·종료 때 실행할 줄 (파일 맨 아래 `--`로 막아 둔 줄)
- **오픈 날만**(연말 4~5단계가 main에 합쳐진 뒤): `81` 맨 아래 `update public.pingpong_items set on_sale = true where pool = 'xmas';` — 크리스마스 뽑기 + 낚시 한정 물고기·잡동사니 + 반려동물 루돌프가 한꺼번에 열림. 먼저 켜면 main 화면이 모르는 물고기·아이템이 나옴. 종료 때는 같은 줄을 `false`로.
- **🎁 매일 선물 상자**(84): `update public.pingpong_xmas_config set value = 'true' where key = 'advent_on';` — 시험할 때 켜도 되지만 **끝나면 `'false'`로 끄고 `delete from public.pingpong_xmas_checkin;`로 출석 기록 지우기**(오픈 전에 꼭). 오픈 날 다시 켜기.
- 🎁 보상 배정(맨 마지막에 정함): `pingpong_xmas_config`의 `wish_reward_item_id`(소원 첫 보상, 79) · `advent_reward_5`·`advent_reward_10`(84, 아이템 id 또는 `'sleigh'`) — 지금은 모두 비어 있음.

## 참고 SQL (운영용)
- **다 같이 목표 1주차 보상 허락**:
  ```sql
  update public.pingpong_goal_weeks set approved = true where id = '2026-w1';
  ```
- **감정표현 판매 되돌리기**:
  ```sql
  update public.pingpong_items set on_sale = false where cat = 'emote';
  ```
- **옛 09시 기록·크레딧 추가 옮기기** (옛 사이트 닫기 직전 필요 시): 09시 Supabase에서 `supabase/until09-export.sql` 실행 → 결과 칸 복사 → 탁구 Supabase에서 실행.
