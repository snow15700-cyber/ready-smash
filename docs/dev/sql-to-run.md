# Supabase SQL 실행 목록 (사용자가 SQL Editor에서 직접 실행)

모든 파일은 **여러 번 실행해도 괜찮아요**. Supabase → SQL Editor → New query → 파일 내용을 통째로 붙여넣기 → Run.

> **실행 완료**: `supabase/01`~`85` 모두 (79~85는 12/9 사용자 실행, 상세 내역은 git 기록).
> **86(12/10 사용자 실행 완료)**: 첫 버전 → 수리 SQL(저장소 밖) → **고친 86번 다시 실행**, search_path 확인 SQL 결과 0줄(사용자 확인). 86 내용: 경기 타임아웃·분쟁 = 참여 코인만, 하루 경기 코인 500(사용자 확정), 낚시 쿨다운 5초·행 잠금, PIN 누진·기존 PIN 검증·bcrypt 12, 세션 절대 만료 90일, 닉네임 금칙어, revoke·search_path 정리.
> **87·88·89·90(12/10 사용자 실행 완료)**: 손님 닉네임(N-01)·경기 결과 줄 고침(N-02)·복구 코드(N-04)·소원 금칙어·크리스마스 끝나는 날(L-12·L-13).
> **91~94(12/10 사용자 실행 완료)**: 소원 신고·뽑기 천장 고침·기록 정리 함수·관리자 1단계.
> 다음 새 SQL 번호는 **`120_...sql`**. (파일 이름은 숫자 순서로 실행 — `100`은 `99` 뒤, 점검 스크립트도 숫자 순) 새 파일이 옛 함수를 다시 만들면 `node scripts/sql-superseded.cjs`로 옛 파일 머리 '현행 아님' 표시를 고친다(주석만, 실행 불필요 · 점검이 확인). ⚠️ SQL은 로컬 점검(`node scripts/check.cjs --no-browser`) 통과 + 백업 확인 뒤에만(`docs/public-launch/safety.md`).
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
- **`95_admin_users.sql`**(12/11, test, **실행 완료**) — 🛠️ 관리자 사람 관리 + 🚩 신고(A-05·E-08·E-14, 사용자 결정 '추천대로'): 닉네임 찾기·자세히 · 코인 주기/빼기(1~10,000, 이유) · 정지(하루·일주일·무기한, 들어와 있던 기기 바로 로그아웃) · 임시 PIN(4자리) · 계정 지우기(닉네임 다시 입력) · 신고 목록·처리 · 게임에서 부를 `pingpong_report`. 칸 2개(`banned_until`·`ban_reason`)·표 1개 추가 + **로그인·복구 코드·토큰 확인 함수를 다시 만듦**(정지된 사람만 막힘, 나머지는 똑같음). 94 뒤에, 아무 때나 실행. **86·89를 다시 실행하면 95도 다시.** 실행 뒤 `check_l01.sql` 0줄인지.
- **`96_notice_shop_switch.sql`**(12/11, test, **실행 완료**, 점검 0줄) — 📢 게임 공지 한 줄 + 🚨 상점 닫기 스위치 + ⚖️ 다툼 경기 목록(A-06, 사용자 결정 'A'). 설정 표 `pingpong_config` 추가, **뽑기·아이템 사기 함수를 다시 만듦**(상점이 닫혔을 때만 `shop_closed`, 평소엔 똑같음 — 처음엔 공지 없음·상점 열림). 94 뒤에, 아무 때나. **06·81·92를 다시 실행하면 96도 다시.** 실행 뒤 `check_l01.sql` 0줄인지.
- **`97_coin_log_stats.sql`**(12/12, test, **실행 완료**, 점검 0줄) — 💰 코인 기록 + 📊 하루 통계(A-04, 사용자 결정 'B'). **게임 함수는 안 바꿈**: 회원 표에 트리거 하나 — 코인·조각·무료 뽑기가 바뀌면 '어느 함수에서 얼마' 한 줄, 로그인한 사람이 들어오면 그날 접속 1번. 관리자 `pingpong_admin_stats`(날마다 접속·새 회원·경기·물고기·코인 생김/사라짐·무료 뽑기 + 어디서 코인이 났나)·`pingpong_admin_coin_log`(한 사람 기록). 93 정리 함수를 다시 만듦(90일 지난 코인·접속 기록도 지움) → **93을 다시 실행하면 97도 다시.** 기록은 실행한 때부터 쌓임. 실행 뒤 `check_l01.sql` 0줄인지.
- **`98_admin_item_sale.sql`**(12/12, test, **실행 완료**) — 🏷️ 관리자 아이템 하나씩 판매 중지(HANDOVER A-01). 관리자 함수 2개(`pingpong_admin_items`·`pingpong_admin_item_sale`, 이유 필수·변경 기록·되돌리기) 추가 + **상점 정보 함수(`pingpong__shop_json`)를 다시 만듦**(판매 중지 목록 `off`만 더함, 평소엔 똑같음 — 아직 아무것도 판매 중지 안 됨). 🎄 크리스마스 통·🏆 업적 보상 옷은 하나씩 못 바꿈. 94 뒤에, 아무 때나(코드보다 먼저 실행해도 옛 화면은 `off`를 모른 척할 뿐). **06·25·81을 다시 실행하면 98도 다시.** 실행 뒤 `check_l01.sql` 0줄인지.
- **`99_smash_fx_items.sql`**(12/12, **실행 완료**) — 💥 스매시 연출 고급 3종(`smash_fire`·`smash_bolt`·`smash_comic`, 캐릭터 뽑기, 카테고리 `smash`)을 아이템 표에 넣기만 함. **처음엔 판매 안 함**(`on_sale = false`) → 실행해도 지금 뽑기·상점은 그대로. 함수는 안 바뀜. 아무 때나. **판매 시작은 main에 올린 뒤** 관리자 화면 🏷️ 아이템 탭에서 하나씩 켜거나 99 맨 아래 줄(`update … set on_sale = true where cat = 'smash';`). 먼저 켜면 main 화면이 모르는 아이템이 뽑힘.
- **`124_home_layout.sql`**(12/15, test, **실행 완료**(12/15, 사용자)) — ✏️ 내 집 꾸미기 저장(🏠 내 집 3단계 ③, `home.md`): 표 `pingpong_home`에 칸 2개(`layout` 놓은 가구 목록 · `lver` 저장 번호) 추가 + 새 함수 `pingpong_home_save` + **122 함수 2개 바꿈**(`pingpong_home_get`이 배치도 돌려줌 · `pingpong_home_buy`는 이사하면 놓은 가구를 비움 = 가진 가구로, R15). 서버가 확인: 집이 있는지 · 40개까지 · 가구마다 가진 개수 안 · 그 집 바닥 네모 안 · 0.25m 단위 정수만 · 글자 수 상한(겹침은 화면이 막음 — 보기만 다름). 122·123 다음에. 실행 전엔 test 집 [✏️ 꾸미기] → [✅ 완료]가 '저장하지 못했어요'(main 화면은 이 함수를 안 부름, `home_get`에 칸이 늘 뿐). 확인: 맨 아래 줄 `{"status" : "no_session"}` · `check_l01.sql` 0줄.
- **`123_home_furn.sql`**(12/15, test, **실행 완료**(12/15, 사용자)) — 🛋️ 가구점에서 가구 사기(🏠 내 집 3단계 ②, `home.md`): 표 `pingpong_furniture`(가구 9개 + 스타터팩 가격·판매 중지)·`pingpong_home_furn`(가진 가구 개수) 추가 + 함수 `pingpong_furn_get`·`pingpong_furn_buy` 새로(옛 함수·표 안 바꿈). 가격은 서버(침대 500·수조 400·책상 350·러그·스탠드 250·의자·화분·액자 A·B 150) · 🎁 스타터팩 1,500(8개, 한 사람 한 번만) · 같은 가구 여러 개(40까지) · 🚨 상점 닫기면 못 삼 · 코인 기록 `furn_buy`. 아무 때나 실행해도 됨(실행 전엔 test 가구점 창이 '서버 준비 중', main 화면은 이 함수를 안 부름). ⚠️ 같은 DB라 test에서 사도 진짜 코인이 빠짐. 확인: 맨 아래 줄 `{"status" : "no_session"}` · `check_l01.sql` 0줄.
- **`122_home_buy.sql`**(12/15, test, **실행 완료**(12/15, 사용자)) — 🏢 부동산에서 집 사기·이사(🏠 내 집 7단계 7-2, `home.md`): 표 `pingpong_home`(선수마다 집 한 채) 추가 + 함수 `pingpong_home_get`·`pingpong_home_buy` 새로(옛 함수·표 안 바꿈). 가격은 서버가 크기로(원룸 2,000·투룸 6,000·쓰리룸 15,000) · 다른 집을 사면 이사(코인 안 돌려줌) · 🚨 상점 닫기면 못 삼 · 코인 기록 `home_buy`. 아무 때나 실행해도 됨(실행 전엔 test 부동산 창이 '서버 준비 중', main 화면은 이 함수를 안 부름). ⚠️ 같은 DB라 test에서 사도 진짜 코인이 빠짐. 확인: 맨 아래 줄 `{"status" : "no_session"}` · `check_l01.sql` 0줄.
- **`121_gift_free10.sql`**(12/15, main, **실행 완료**(12/15, 사용자)) — 🎁 지금 있는 모든 계정 무료 뽑기 +10회(뽑기 중 3D 오류 사과·선물). 여러 번 실행해도 한 번만(`pingpong_config` `gift_1215_free10` 표시). 확인: 맨 아래 줄 '지급 시각'이 찍힘. 따로 그 플레이어 1500코인은 관리자 화면 코인 지급(이유 기록)으로.
- **`120_shop_testers.sql`**(12/15, **실행 전**) — 🧪 🚨 상점 닫기를 켜도 **명단 계정만** 뽑기·구매 가능(사용자 요청 12/15, test·main이 같은 DB라 '테스트 사이트만'은 불가 → 계정으로). 명단 = `pingpong_config` `shop_testers`(선수 id 쉼표). `pingpong__session_player`(95 + 한 줄: 이번 요청 동안 선수 id 기억, **95를 다시 실행하면 120도 다시**) · `pingpong__shop_closed()`(96 + 명단 예외). 뽑기·구매 함수는 안 바꿈. ⚠️ 테스트로 뽑아도 진짜 코인·아이템 · 명단 계정은 main에서도 뽑힘. 실행 뒤: 파일 아래 '➕ 명단에 넣기' 두 줄의 `--`를 지우고 닉네임 넣어 실행 → '🔎 지금 명단 보기'에 닉네임이 나오면 끝. 확인: `check_l01.sql` 0줄.
- **`119_outfit_sets.sql`**(12/14, test, **실행 완료**(12/14, 사용자)) — 👕 옷 세트 3칸(🏠 내 집 1단계, `home.md`): 표 `pingpong_outfit_sets` 추가 + 함수 `pingpong_outfit_sets_get`·`_set_save`·`_set_icon`·`_set_wear` 새로(옛 함수·표·코인 안 바꿈). 저장 = 서버의 지금 장착을 복사(브라우저가 보낸 목록 안 받음) · 입기 = 가진 것만, 없는 것은 그 칸 그대로. 아무 때나 실행해도 됨(실행 전엔 test 옷장의 '옷 세트' 줄이 '불러오지 못했어요'로만 보임, main 화면은 이 함수를 안 부름). 확인: 맨 아래 줄 `{"status" : "no_session"}` · `check_l01.sql` 0줄.
- **`101_pong_pool.sql`**(12/12, **실행 완료**) — 🗂️ 뽑기 통 바꾸기(`shop.md` 8장 ③): 탁구채·스매시 연출을 캐릭터 뽑기(`char`)에서 🏓 탁구 뽑기(예전 경기장, 키 `arena` 그대로)로 옮김(`update … set pool = 'arena' where cat in ('paddle','smash') and pool = 'char'`). 크리스마스 탁구채는 그대로. 함수·판매 여부·천장 숫자는 안 바뀜. **test와 main이 같은 DB라 먼저 실행하면 main 화면의 뽑기 안내 글과 실제가 어긋남** → main 합친 직후 실행. 실행하면 맨 아래 확인 표에서 `char` 줄에 paddle·smash가 없어야 함. **07·08·09·99를 다시 실행하면 101도 다시.**
- **`100_xmas_rewards.sql`**(12/12, test, **실행 완료**) — 🎄 크리스마스 선물 정하기(사용자 확정 12/12): 출석 5번째 = 산타 흰 수염(`acc_xmas_beard`) · 10번째 = 산타 선물 뿌리기(`emote_xmas_santa`) · 첫 소원 = 눈 오는 밤(`bg_snow`)을 설정에 넣고, **이미 가진 사람은 대신 코인**(일반 100 · 고급 300 · 전설 1,000, 눈썰매 1,000). 소원 저장·선물 상자 열기 함수 2개를 다시 만듦(90 그대로 + 코인). 옛 화면은 새 칸을 모른 척할 뿐이라 코드보다 먼저 실행해도 됨. **79·84·90을 다시 실행하면 100도 다시.** 선물은 관리자 화면에서도 바꿀 수 있음. 실행 뒤 `check_l01.sql` 0줄인지.
- **`102_mask_to_acc.sql`**(12/12, **실행 완료** — main 합치기 전에 실행해서, 합칠 때까지 main 화면에선 가면이 안 보이고 머리 칸에 못 씀) — 🦸 영웅 가면 머리 칸 → 악세사리 칸(`shop.md` 7장): 아이템 id `head_mask` 그대로 칸만 `acc` · 머리 칸에 쓴 사람은 악세사리 칸으로 옮김 · `pingpong__set_of`에 동네 히어로만 '망토 + 가면(악세사리)'. **test와 main이 같은 DB라 먼저 실행하면 main 화면에서 가면을 못 씀** → main 합친 직후 실행. 확인 줄 = `acc` · `0` · `hero`. **23을 다시 실행하면 102도 다시.**
- **`103_wish_many.sql`**(12/13, **실행 완료** — 확인 줄 `0 · 5 · t` 정상) — 🎄 소원 여러 개 달기(`xmas.md` 6단계 옆 '소원 여러 개'): 한 사람 1개 제한(`player_id` unique) 풀기 · 늘 새 소원(고치기 없음) · 한국 날짜 하루 `wish_daily_max`(기본 5)개 · 30초 간격(`limit`·`wait`) · 첫 소원 선물은 처음 한 번 그대로 · 목록에 `my_today`·`my_max`·`my_wait`·`my_hidden`·`my_count` · 관리자 🎄 소원 탭 함수 4개(`pingpong_admin_wishes`·`_wish_edit`·`_wish_hide`·`_wish_delete`, 이유 필수·기록). **test와 main이 같은 DB라 실행 뒤 main 화면의 '소원 고치기'는 고쳐지지 않고 새 소원이 하나 더 달림**(main 합치면 해결). 확인 줄 = `0` · `5` · `t`.
- **`104_xmas_snow_ach.sql`**(12/13, **실행 완료**) — ❄️ 광장 눈싸움 업적 5개(`snowball.md` 2-2, 사용자 확정): 업적 줄 5개 + 함수 `pingpong_xmas_snow` 하나 추가만(옛 함수 안 바꿈). 맞힘·맞음 수는 브라우저가 묶어 보내고 서버가 1.5초에 1번·하루 각 100번으로 자름. 크리스마스가 끝나면(90 `xmas_end`) 안 셈. 실행 전엔 test 화면에서 업적이 안 쌓임(조용히 실패). 확인 줄 = `5`.

- **`105_bigfish_coins.sql`**(12/13, test, **실행 완료**) — 🐋 대어잡이 💰 판마다 코인(`bigfish.md` 4장, 사용자 확정 12/13): 들고 돌아오면 80·180·320 + 크기 보너스 · 줄 끊기면 50 · 하루 1500. 표 `pingpong_bf_pay` 추가 + `pingpong_bf_home` 다시 만듦 + `pingpong_bf_lost` 새로. 아무 때나 실행해도 됨(옛 화면은 `bf_lost`를 안 부를 뿐, 귀항 코인은 바로 나감 — **실행하는 순간 main 화면에서도 귀항하면 코인이 들어감**). 확인: `supabase/check_l01.sql` 0줄.
- **`106_bigfish_ach2.sql`**(12/13, test, **실행 완료**) — 🐋 대어잡이 🏅 업적 8개 + 칭호(`bigfish.md` 4장, 사용자 확정 12/13): 업적 8줄 추가 + `pingpong__bf_pay` 다시 만듦(105 것을 덮음) + `pingpong__bf_ach` 새로. 아무 때나 실행해도 됨. 확인: 맨 아래 줄 결과 `11` · `supabase/check_l01.sql` 0줄.
- **`107_coin_rules.sql`**(12/13, test, **실행 완료**) — 🪙 코인 새 규칙(사용자 확정 12/13): 1대1·2대2 참여 30·승리 +50/패배 +30·퍼펙트 15씩(한 판 100까지)·랠리 10씩(한 판 100까지)·2·4·6연승 +15·하루 1500 · 🏃 경기 중 나가면 그때 점수로 정산(5점 미만이면 기록 없음, 나간 사람 패배) · 김제빵 2번에 1·하루 1000 · 09시 1.5초에 1·하루 1500 · 보너스는 모두 기본 코인에 더하기. 경기 결과·혼자 하기·09시 판 끝·09시 오늘 코인 함수 4개를 다시 만듦(표는 그대로). **⚠️ test와 진짜가 같은 DB라 실행하는 순간 진짜 서비스 코인도 새 규칙**(옛 화면도 서버 숫자를 그대로 보여 줌, '나가면 정산'만 새 화면이 있어야 됨). **77·83·86·88을 다시 실행하면 107도 다시.** 실행 뒤 `check_l01.sql` 0줄인지.

- **`108_boost_end_early.sql`**(12/13, **실행 완료**) — 🎉 이번 주 코인 +150% 조기 종료(사용자 요청 12/13): `pingpong__boost_pct`를 늘 0으로(함수 하나만). 107과 순서 상관없음, 아무 때나 실행해도 됨(실행하는 순간 main·test 모두 기본 코인 + 쉬는 시간 +50%). 확인: `select public.pingpong__boost_pct(now());` → `0`.
- **`109_wish_photo.sql`**(12/13, test, **실행 완료**) — 🎄📷 소원에 사진 붙이기(`xmas.md`, 사용자 확정 12/13): 표 `pingpong_xmas_wish_photos` 추가 + 함수 `pingpong_xmas_wish_photo_add`·`pingpong_xmas_wish_photo`·`pingpong_admin_wish_photo`·`pingpong_admin_wish_photo_delete` 새로 + `pingpong_xmas_wishes_list`·`pingpong_admin_wishes` 다시(사진 있음 표시 `has_photo`만 더함). 아무 때나 실행해도 됨(옛 화면은 `has_photo`를 모를 뿐). 실행 전엔 test 화면에서 사진이 안 붙음('사진은 붙이지 못했어요' 알림, 소원은 달림). 확인: 맨 아래 줄 `t · t` · `check_l01.sql` 0줄.
- **`110_fish_dex_bigfish.sql`**(12/13, test, **실행 완료**) — 📖 도감에 🐋 대어잡이 3종 줄(`fishing/market.md` 8장): `pingpong_fish_dex` 다시 만듦(72 것 + `bigfish` 목록만 더함, 읽기만). 표·코인·업적 안 바뀜. 아무 때나 실행해도 됨(실행 전엔 test 도감의 대어잡이 칸이 늘 그림자, 옛 화면은 `bigfish`를 모를 뿐). 확인: `select public.pingpong_fish_dex('')::jsonb->'bigfish';` → `[]` · `check_l01.sql` 0줄.
- **`111_xmas_auto_open.sql`**(12/13, **아직 실행 안 함 — 12/14 09:00 전에**) — 🎄 크리스마스 서버 스위치 자동 오픈(사용자 요청 12/13): 12/14(월) 09:00(한국)에 pg_cron이 `pingpong__xmas_open()`을 한 번 부름 → ① 선물 상자가 아직 꺼져 있었으면 출석 기록(시험 기록) 지우기 ② 크리스마스 판매 `on_sale` 켜기(81 줄) ③ 선물 상자 `advent_on` 켜기(84 줄) ④ 관리자 변경 기록에 '자동 예약(111)' ⑤ 예약 스스로 지움. 함수는 12/14 09:00~12/21 사이에만 움직임(브라우저에선 못 부름). Run하면 NOTICE '예약 완료'가 떠야 함 — **'예약 못 함'이 뜨면** 대시보드 → Database → Extensions → `pg_cron` 켜고 다시 Run. 확인: `select jobname, schedule, active from cron.job where jobname = 'pingpong-xmas-open';` → `0 0 14 12 *`(UTC = 한국 9시) 한 줄. 취소: `select cron.unschedule('pingpong-xmas-open');`. 9시 지나서 확인: 관리자 화면 크리스마스 칸이 켜짐 + 변경 기록. 혹시 안 켜졌으면 관리자 화면에서 손으로 켜거나 `select public.pingpong__xmas_open();`.
- **`112_xmas_star_set.sql`**(12/13, test, **실행 완료**(12/13 — rare·판매 false·false·세트 15·완전 30 확인)) — 🎄 인간 트리를 머리·몸으로 나눔: ⭐ 별 모자 `head_xmas_star`(🎄 뽑기 고급, 판매 여부 = 인간 트리 몸과 같게) + 세트 '인간 트리'(별 모자 + 인간 트리, 완전 = + 선물 상자 탁구채, 하루 첫 접속 +15 · 완전 +30, `pingpong__set_of` = 102 + 한 줄) + 칭호 `set_xmastree` ★ '걸어 다니는 트리' · `setfull_xmastree` ★★ '트리 밑 선물'. 확인: 맨 아래 3줄 — `rare`·판매 둘이 같음 / `xmastree 15` / `xmastree 30 true`.
- **`113_break_bonus_off.sql`**(12/14, test, **실행 완료**(12/14, 사용자)) — ☕ 쉬는 시간 코인 +50% 폐기(사용자 12/14, `accounts.md` 7장): 1대1·2대2(`pingpong_match_result` 7칸·5칸)·혼자 하기(`pingpong_ai_rally`)를 107과 똑같이 다시 만들고 쉬는 시간 확인만 `pingpong__break_bonus_on`(늘 false)으로. 쉬는 시간 물고기(`pingpong__is_break`)는 그대로. 확인: `select public.pingpong__break_bonus_on(now());` → `false`.
- **`114_vacation_set_coin.sql`**(12/14, test, **실행 완료**(12/14, 사용자)) — 🏖️ '휴가 중' 세트 = 탁구 코인 +25%(완전 +50%, 사용자 12/14 — 113으로 쉬는 시간 보너스가 없어져 효과가 사라졌던 것): `pingpong__set_of`(112와 같고 vacation kind만 'coin') + 경기·혼자 하기(113과 같고 'coin' 한 줄씩). 확인: `select kind, amount from public.pingpong__set_of('{"head":"head_straw","body":"body_hawaii","face":"face_happy"}'::jsonb);` → `coin 50`.
- **`115_missions_v2.sql`**(12/14, main, **실행 완료**(12/14, 사용자 · `check_l01.sql` 0줄 확인)) — 📋 오늘의 미션 개편(사용자 확정 12/14): 기본 3개(09시·탁구·낚시 각 1개, 네온 출근길 해금자는 네온 미션 높은 비중) + 크리스마스 기간(`2026-12-14` ~ `xmas_end`) 🎄 2개 추가 = 총 5개 · 사람마다 매일 다른 미션 · B안 보상(개당 +30 · 기본 3개 올클 +50 · 🎄 2개 올클 +50 · 곰돌이 세트 보너스 유지) · DB 자동 동기화(`pingpong_mission_sync`) + 광장 이벤트(`pingpong_mission_event`) 추가. 확인: `check_l01.sql` 0줄.
- **`117_dev_fish.sql`**(12/14, test, **실행 완료**(12/14, 사용자)) — 👨‍💻 개발자 물고기(사용자 확정 12/14): 전설이 뽑히면 그 안에서 **15%**(나머지 85% = 황금 탁구공·경주 용왕 반반) + **연말이 끝나도 낚임** + 🏅 업적 `fish_dev` ★★★ '개발자를 낚아보았습니다' / 칭호 '난여기서개발자를낚는선택을해버려'. `pingpong_fish_cast`·`pingpong_fish_finish`를 86에서 옮겨 두 곳만 바꿈(**86을 다시 실행하면 117도 다시**). 아무 때나 실행해도 됨. 확인: 맨 아래 줄 → `fish_dev 3` · `check_l01.sql` 0줄.
- **`116_my_ranks.sql`**(12/14, test, **실행 완료**(12/14, 사용자)) — 🏆 광장 오른쪽 위 내 순위 3칸(탁구 총 승리 순위 · 낚시 이번 주 순위 · 09시 제일 높은 순위 맵): 읽기 전용 함수 `pingpong_my_ranks` 하나 추가만(표·코인·기존 함수 안 바꿈). 아무 때나 실행해도 됨(실행 전엔 test 화면 3칸이 `-`로만 보임). 확인: `select public.pingpong_my_ranks('');` → `{"status" : "no_session"}` · `check_l01.sql` 0줄.
- **`118_rally_record_up.sql`**(12/14, test, **실행 완료**(12/14, 사용자 — +500으로 바꿔 실행, 1028회 기록도 고침)) — 🏓 김제빵 최고 랠리 기록 규칙(사용자 확정 12/14): 랠리 한 번 인정 1000 → **9999**, 한 번 저장할 때 오르는 폭 +100 → **+500**(86 S-15 완화). `pingpong_ai_rally` 다시 만듦(114 것 + 두 줄만). 시간 검사·하루 코인 상한은 그대로. 맨 아래 `--` 줄 = 12/14 1028회 친 사람 기록 고치기(닉네임 넣고 한 번). 확인: `check_l01.sql` 0줄.

> **86번 말미 revoke 규칙**: 86번 SQL 말미에는 14/33번 revoke(옛 정산 함수 5개 + `pingpong_record_rally`)가 매번 포함돼 있다. 이후 어떤 파일을 재실행해도 86번을 다시 실행하면 옛 함수가 닫힌다.
> **단일 파일 재실행 금지**: 13·18·19·24·27번을 다시 실행하면 옛 정산 함수가 다시 열린다. 그 뒤에는 반드시 14/33번(또는 86번)을 다시 실행한다. `check.cjs`는 옛 파일을 다시 실행한 뒤 `restoreFinal()`로 모든 함수를 최종 버전(처음 전체 실행 직후 찍어 둔 것)으로 되돌리고, 맨 끝에서 최종 버전이 아닌 함수가 0개인지 확인한다(E-05). **86번을 다시 실행하면 88번도 다시**(경기 결과 함수를 86이 덮음).

## 🎄 연말 오픈·종료 때 실행할 줄 (파일 맨 아래 `--`로 막아 둔 줄)
- **오픈 날만**(연말 4~5단계가 main에 합쳐진 뒤): `81` 맨 아래 `update public.pingpong_items set on_sale = true where pool = 'xmas';` — 크리스마스 뽑기 + 낚시 한정 물고기·잡동사니 + 반려동물 루돌프가 한꺼번에 열림. 먼저 켜면 main 화면이 모르는 물고기·아이템이 나옴. 종료 때는 같은 줄을 `false`로.
- **🎁 매일 선물 상자**(84): `update public.pingpong_xmas_config set value = 'true' where key = 'advent_on';` — 시험할 때 켜도 되지만 **끝나면 `'false'`로 끄고 `delete from public.pingpong_xmas_checkin;`로 출석 기록 지우기**(오픈 전에 꼭). 오픈 날 다시 켜기.
- **🛑 크리스마스 끝내기**(종료일이 정해지면, 순서대로):
  1. 미리(아무 때나): `90` 맨 아래 줄로 끝나는 날 넣기 — `update public.pingpong_xmas_config set value = '2026-12-31' where key = 'xmas_end';`(마지막 날, 다음 날 0시부터 소원·공감·선물 상자가 저절로 막힘, 소원 보기는 됨)
  2. 끝난 날: `81` 줄을 `false`로(뽑기·한정 물고기·루돌프 닫기) + `advent_on`을 `'false'`로
  3. 화면 `src/xmas/flag.js`의 `SEASON_XMAS_DEFAULT = false` 배포 → 4. 업데이트 카드로 안내
  - ⚠️ **끝낼 때 `delete from public.pingpong_xmas_checkin` 하지 않기**(그건 오픈 전 초기화용. 지우면 받은 기록이 사라짐). '원클릭 되돌리기'는 없음.
- 🎁 보상 배정: **100번 SQL이 넣음**(5번째 산타 흰 수염 · 10번째 산타 선물 뿌리기 · 첫 소원 눈 오는 밤, 이미 가졌으면 코인). 바꾸려면 관리자 화면 '🎄 크리스마스 설정' 또는 `pingpong_xmas_config`의 `wish_reward_item_id`·`advent_reward_5`·`advent_reward_10`.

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
