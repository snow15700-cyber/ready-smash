# Supabase SQL 실행 목록 (사용자가 SQL Editor에서 직접 실행)

모든 파일은 **여러 번 실행해도 괜찮아요**. Supabase → SQL Editor → New query → 파일 내용을 통째로 붙여넣기 → Run.

> **실행 완료**: `supabase/01`~`85` 모두 (79~85는 12/9 사용자 실행, 상세 내역은 git 기록).
> **86(12/10 사용자 실행 완료)**: 첫 버전 → 수리 SQL(저장소 밖) → **고친 86번 다시 실행**, search_path 확인 SQL 결과 0줄(사용자 확인). 86 내용: 경기 타임아웃·분쟁 = 참여 코인만, 하루 경기 코인 500(사용자 확정), 낚시 쿨다운 5초·행 잠금, PIN 누진·기존 PIN 검증·bcrypt 12, 세션 절대 만료 90일, 닉네임 금칙어, revoke·search_path 정리.
> **87·88·89·90(12/10 사용자 실행 완료)**: 손님 닉네임(N-01)·경기 결과 줄 고침(N-02)·복구 코드(N-04)·소원 금칙어·크리스마스 끝나는 날(L-12·L-13).
> **91~94(12/10 사용자 실행 완료)**: 소원 신고·뽑기 천장 고침·기록 정리 함수·관리자 1단계.
> 다음 새 SQL 번호는 **`95_...sql`**. 새 파일이 옛 함수를 다시 만들면 `node scripts/sql-superseded.cjs`로 옛 파일 머리 '현행 아님' 표시를 고친다(주석만, 실행 불필요 · 점검이 확인). ⚠️ SQL은 로컬 점검(`node scripts/check.cjs --no-browser`) 통과 + 백업 확인 뒤에만(`docs/public-launch/safety.md`).
> search_path 확인 SQL(결과 0줄이어야 정상):
> ```sql
> select p.proname, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
>  where n.nspname = 'public' and p.prosecdef and p.proname like 'pingpong%'
>    and not ('search_path=public, extensions' = any(coalesce(p.proconfig, '{}')));
> ```

## 실행할 것
- **`62_rm_skill.sql`**(12/11 발견·**실행 완료**, 점검 0줄 확인) — ⚡ 빠른 매치 짝 정할 때 쓰는 '실력' 숫자 함수 하나. 문 잠김 점검(`check_l01.sql`)에서 ② 함수_없음으로 나옴. 없으면 모두 '중간 실력'으로 짝이 정해지고(고장은 아님) 콘솔에 오류. 함수 하나 추가만, 읽기만 하는 함수, 아무 때나 실행해도 됨. search_path를 86 기준(`public, extensions`)으로 맞춤. 실행 뒤 `check_l01.sql` 0줄인지.
- **`87_guest_nick.sql`**(12/10, test, **실행 완료**) — 👤 손님 닉네임 검사(금칙어·회원 닉네임 사칭 막기, HANDOVER N-01). 함수 하나 추가만, 코드보다 먼저·나중 아무 때나 실행해도 됨(없으면 화면이 금칙어만 검사). 실행 뒤 위 search_path 확인 SQL 0줄인지.
- **`88_match_result_lines.sql`**(12/10, test, **실행 완료**) — 경기 결과 창에서 타임아웃·분쟁 판에 '같은 상대와는 하루 10판까지만 코인' 줄이 엉뚱하게 뜨던 것 고침(HANDOVER N-02). 코인·전적 계산은 86과 같음(보이는 줄만). 86 뒤에 실행(86을 다시 실행하면 88도 다시).
- **`89_recover_code.sql`**(12/10, test, **실행 완료**) — 🔑 PIN을 잊었을 때 **복구 코드**로 스스로 되찾기(HANDOVER N-04). 칸 2개 + 함수만 추가, 아무 때나 실행해도 됨(화면이 아직 안 불러도 문제없음). 실행 뒤 위 search_path 확인 SQL 0줄인지.
- **`90_xmas_guard.sql`**(12/10, test, **실행 완료**) — 🎄 소원 금칙어(욕설 소원 저장 막기·이미 달린 것 목록에서 빼기, HANDOVER L-12 일부) + 크리스마스 **끝나는 날** 칸 `xmas_end`(L-13, 기본 비어 있음 = 지금과 똑같음). 79·84 함수를 다시 만듦 → **79·84를 다시 실행하면 90 → 91도 다시**. 아무 때나 실행해도 됨.
- **`91_wish_report.sql`**(12/10, test, **실행 완료**) — 🚩 소원 신고(로그인한 사람만, 1인 1번, 내 소원 X) → **서로 다른 3명**이 신고하면 저절로 숨김(D-13 ㉯ 사용자 결정, 기준은 `wish_hide_reports`). 고쳐도 계속 숨김. 숨긴 소원 보기·되살리기·지우기 SQL은 파일 맨 아래. **90을 다시 실행하면 91도 다시**.
- **`92_gacha_pity_fix.sql`**(12/10, test, **실행 완료**) — 🎰 뽑기 천장 하나 어긋남 고침: 천장 40회(캐릭터·경기장)·25회(크리스마스)인데 실제로는 41번째·26번째에 확정되던 것 → 화면 '전설 보장까지 N번'과 같게 40번째·25번째에 확정. 함수 하나만 바꿈, 아무 때나 실행해도 됨. **81을 다시 실행하면 92도 다시**.
- **`93_cleanup_old_logs.sql`**(12/10, test, **실행 완료**) — 🧹 오래된 기록 정리 함수(90일, P-07). **실행해도 아무것도 안 지움**(함수만 만듦). 정리는 아래 '참고 SQL'의 한 줄을 한 달에 한 번, 또는 pg_cron 자동 예약.
- **`94_admin_base.sql`**(12/10, test, **실행 완료**) — 🛠️ 관리자 1단계(D-10 ㉰): 관리자 로그인(탁구 계정과 따로)·변경 기록(이유 필수)·연말 판매/선물 상자/끝나는 날/보상/주간 목표 허락 스위치. 표·함수만 추가, 아무 때나 실행. **실행 뒤 맨 아래 `pingpong__admin_set` 줄로 관리자 한 명 만들기**(비밀번호 12자 이상). 아직 관리자 화면은 없음.

> **86번 말미 revoke 규칙**: 86번 SQL 말미에는 14/33번 revoke(옛 정산 함수 5개 + `pingpong_record_rally`)가 매번 포함돼 있다. 이후 어떤 파일을 재실행해도 86번을 다시 실행하면 옛 함수가 닫힌다.
> **단일 파일 재실행 금지**: 13·18·19·24·27번을 다시 실행하면 옛 정산 함수가 다시 열린다. 그 뒤에는 반드시 14/33번(또는 86번)을 다시 실행한다. `check.cjs`는 옛 파일을 다시 실행한 뒤 `restoreFinal()`로 모든 함수를 최종 버전(처음 전체 실행 직후 찍어 둔 것)으로 되돌리고, 맨 끝에서 최종 버전이 아닌 함수가 0개인지 확인한다(E-05). **86번을 다시 실행하면 88번도 다시**(경기 결과 함수를 86이 덮음).

## 🎄 연말 오픈·종료 때 실행할 줄 (파일 맨 아래 `--`로 막아 둔 줄)
- **오픈 날만**(연말 4~5단계가 main에 합쳐진 뒤): `81` 맨 아래 `update public.pingpong_items set on_sale = true where pool = 'xmas';` — 크리스마스 뽑기 + 낚시 한정 물고기·잡동사니 + 반려동물 루돌프가 한꺼번에 열림. 먼저 켜면 main 화면이 모르는 물고기·아이템이 나옴. 종료 때는 같은 줄을 `false`로.
- **🎁 매일 선물 상자**(84): `update public.pingpong_xmas_config set value = 'true' where key = 'advent_on';` — 시험할 때 켜도 되지만 **끝나면 `'false'`로 끄고 `delete from public.pingpong_xmas_checkin;`로 출석 기록 지우기**(오픈 전에 꼭). 오픈 날 다시 켜기.
- **🛑 크리스마스 끝내기**(종료일이 정해지면, 순서대로):
  1. 미리(아무 때나): `90` 맨 아래 줄로 끝나는 날 넣기 — `update public.pingpong_xmas_config set value = '2026-12-31' where key = 'xmas_end';`(마지막 날, 다음 날 0시부터 소원·공감·선물 상자가 저절로 막힘, 소원 보기는 됨)
  2. 끝난 날: `81` 줄을 `false`로(뽑기·한정 물고기·루돌프 닫기) + `advent_on`을 `'false'`로
  3. 화면 `flag=false` 배포 → 4. 업데이트 카드로 안내
  - ⚠️ **끝낼 때 `delete from public.pingpong_xmas_checkin` 하지 않기**(그건 오픈 전 초기화용. 지우면 받은 기록이 사라짐). '원클릭 되돌리기'는 없음.
- 🎁 보상 배정(맨 마지막에 정함): `pingpong_xmas_config`의 `wish_reward_item_id`(소원 첫 보상, 79) · `advent_reward_5`·`advent_reward_10`(84, 아이템 id 또는 `'sleigh'`) — 지금은 모두 비어 있음.

## 참고 SQL (운영용)
- **🔍 금칙어 이름 찾기(S-09, 읽기만)** — `supabase/check_nicks.sql` → 0줄이면 없음. 회원 닉네임·09시 명예의 전당 이름·소원 닉네임 중 86 금칙어(욕설·admin/운영자/관리자 사칭)에 걸리는 것.
- **🔒 문 잠김 점검(L-01·L-02, 읽기만)** — `supabase/check_l01.sql` 통째로 붙여 넣고 Run → **0줄이면 정상**. 줄이 나오면 복사해서 Claude에게. 옛 정산 함수·도우미 함수가 브라우저에 열렸는지, 게임 함수가 빠졌는지, 표 잠금(RLS·권한·정책), search_path. 새 SQL 실행 뒤에도 가끔. **새 브라우저용 함수를 만들면 이 파일 목록에도 추가**(`check.cjs`가 알려 줌).
- **📸 지금 상태 사진(L-06, 읽기만)** — `supabase/snapshot_l06.sql` 통째로 붙여 넣고 Run → `snapshot` 칸 하나를 복사해 Claude에게. 크리스마스 판매·설정·선물 상자·소원·주간 목표·회원 수·코인 합계/분포. 부스트 끝나기 전(12/13)과 뒤(12/15쯤)에 한 번씩. 결과는 HANDOVER L-06 칸에 적어 둠.
- **🧹 오래된 기록 정리(93, 한 달에 한 번쯤)** — 지우기 전 백업 확인(`safety.md`):
  ```sql
  select public.pingpong__cleanup(90);
  ```
  결과에 지운 줄 수가 나옴. 낚시 랭킹 위 100칸·사람마다 큰 10마리·들고 돌아온 대어 배·전적 숫자·09시 기록은 남음. 자동으로 하려면 93 맨 아래 pg_cron 줄.
- **다 같이 목표 1주차 보상 허락**:
  ```sql
  update public.pingpong_goal_weeks set approved = true where id = '2026-w1';
  ```
- **감정표현 판매 되돌리기**:
  ```sql
  update public.pingpong_items set on_sale = false where cat = 'emote';
  ```
- **옛 09시 기록·크레딧 추가 옮기기** (옛 사이트 닫기 직전 필요 시): 09시 Supabase에서 `supabase/until09-export.sql` 실행 → 결과 칸 복사 → 탁구 Supabase에서 실행.
