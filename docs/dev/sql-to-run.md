# Supabase SQL 실행 목록 (사용자가 SQL Editor에서 직접 실행)

모든 파일은 **여러 번 실행해도 괜찮아요**. Supabase → SQL Editor → New query → 파일 내용을 통째로 붙여넣기 → Run.

> **실행 완료**: `supabase/01`~`73`, `75`~`78` (상세 내역은 git 기록). 새 SQL 다음 번호는 **`79_...sql`**.

## 실행할 것
- **`74_bigfish_fame.sql`** (12/6, test) — 🐋 대어잡이 📏 **크기 명예의 전당**(`bigfish.md`): 잡은 기록에 `home_at` 칸 추가 · `pingpong_bf_home` · `pingpong_bf_fame` 함수. (`73` 다음에 실행, `78`을 이미 실행했다면 `74` 실행 후 `78`을 한 번 더 실행해 크기 상한을 맞춰 주세요.)
  - 안 하면 test에서 대어잡이 명예의 전당이 '불러오지 못했어요'로 표시됨(게임은 그대로 동작).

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
