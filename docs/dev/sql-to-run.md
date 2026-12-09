# Supabase SQL 실행 목록 (사용자가 SQL Editor에서 직접 실행)

모든 파일은 **여러 번 실행해도 괜찮아요**. Supabase → SQL Editor → New query → 파일 내용을 통째로 붙여넣기 → Run.

> **실행 완료**: `supabase/01`~`78` 모두 (상세 내역은 git 기록). 새 SQL 다음 번호는 **`86_...sql`**.

## 실행할 것
> **지금 미리 실행해도 본섭(main)에 영향 없음**(12/9 확인): 79~85는 새 표·새 함수를 더하거나, 기존 함수를 '연말 것은 꺼져 있으면 안 나오게' 바꾼 것. **단, 아래 '켜는 줄'은 오픈 날까지 실행하지 말 것** — ① 81 맨 아래 `on_sale = true`(뽑기 + 낚시 한정 물고기 + 반려동물 루돌프가 같이 열림, main 화면이 모르는 물고기·아이템이 나옴) ② 84 맨 아래 `advent_on = 'true'`(시험하려면 켜도 되지만 끝나면 끄고 출석 기록 지우기).
- `supabase/79_xmas_wishes.sql` — 🎄 연말 2단계: 광장 크리스마스 트리 소원 달기·보기·공감 (표 `pingpong_xmas_wishes` · `pingpong_xmas_wish_likes` · `pingpong_xmas_config`, 함수 3개)
- **`supabase/80_rank_all_catches.sql`** — 🏆 명예의 전당 🐟 월척·🐋 대어를 한 사람 여러 칸 · 위 100칸 · 내 가장 높은 순위 (12/8). **test 화면의 랭킹 월척·대어 탭은 이걸 실행해야 보여요**(옛 함수는 그대로라 main은 영향 없음).
- `supabase/81_xmas_gacha.sql` — 🎄 연말 4단계: 크리스마스 전용 뽑기 통(`pool = 'xmas'`, 천장 25회 `pity_xmas`, 무료 뽑기 사용 가능) + 한정 아이템 **32종 전원** 등록(악세사리 3 · 얼굴 1 · 머리 5 · 몸 6 · 탁구채 5 · 탁구공 4 · 탁구대 4 · 배경 1 · 감정표현 3종, 기본 `on_sale = false`, 오픈/시험 시 파일 맨 아래 한 줄로 열기).
- `supabase/82_xmas_fish.sql` — 🎄 연말 4단계(낚시): 겨울 한정 물고기 6종 + 잡동사니 2종 등록(`cond = 'xmas'`, `pingpong_items`의 `pool='xmas' on_sale=true`와 자동 연동) + `fish_all`/`junk_all` 업적에서 한정 항목 제외. (12/9 고침: 물고기 표의 `cond` 검사에 `'xmas'` 허락 줄 추가 — 전에는 실행하면 오류)
- `supabase/83_xmas_commute.sql` — 🎄 연말 5단계(09시): 루돌프 눈썰매(`sleigh`, +20% 코인 · 차 뽑기/차고 완성 제외) + 반려동물 루돌프(`rudolph`, 연말 한정 입양 · 동물 농장 제외) + 6단계 지급용 도우미.
- `supabase/84_xmas_advent.sql` — 🎄 연말 6단계: 트리 아래 매일 선물 상자(표 `pingpong_xmas_checkin`, 함수 `pingpong_xmas_gift_status`·`pingpong_xmas_gift_open`). 하루 1번 · N번째 = N×100코인 · 10번까지. **기본은 꺼져 있음**(`advent_on = 'false'`) → 시험·오픈 때 파일 맨 아래 한 줄로 켜기, 시험 뒤 오픈 전에 출석 기록 지우는 줄도 있음. 5·10번째 특별 보상 칸(`advent_reward_5`·`advent_reward_10`)은 비어 있음(보상 정한 뒤 채움).
- `supabase/85_xmas_fish_price.sql` — 🎄 연말 한정 물고기 **고정 가격**(일반 6 · 희귀 25 · 전설 50코인, 시세 영향 없음). 82 다음에. 다른 물고기 값은 그대로.
- (참고) `supabase/68_emotes_on_sale.sql`도 한 줄 고침(다시 실행해도 크리스마스 감정표현은 안 열리게) — 이미 실행했으니 **다시 실행할 필요 없음**.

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
