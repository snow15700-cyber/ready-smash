# Supabase SQL 실행 목록 (사용자가 SQL Editor에서 직접 실행)

모든 파일은 **여러 번 실행해도 괜찮아요**. Supabase → SQL Editor → New query → 파일 내용을 통째로 붙여넣기 → Run.

> **실행 완료**: `supabase/01`~`85` 모두 (79~85는 12/9 사용자 실행, 상세 내역은 git 기록). 새 SQL 다음 번호는 **`86_...sql`**.

## 실행할 것
- (없음)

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
