# 준비하시고, 스매시! — 개발 안내 (Claude용)

교육생(10~20명)이 쉬는 시간에 하는 웹 3D 탁구 게임 + 걸어 다니는 광장 + 낚시. 운영은 1월 말까지. 처음 기획은 `docs/기획서.md`(필요한 장만).
이 파일은 대화마다 통째로 읽히므로 **짧게 유지**한다. 자세한 결정·진행은 아래 주제 문서에 적고, 여기에는 한 줄만.

## 사용자와 일하는 방식
- 사용자는 코딩을 잘 모름. **한국어로, 쉬운 말로** 설명하고 실행·테스트 방법은 단계별로 안내.
- 큰 기능은 단계로 나누고, **단계마다 멈추고 사용자가 테스트**. 디자인·조작 결정은 사용자가 내린다(여러 안이면 스크린샷으로 고르게).
- 애매하면 만들기 전에 확인. **'사용자 확정'이라고 적힌 것은 바꾸기 전에 사용자에게 확인.**
- **기능 하나마다 새 대화**. 정한 것·진행 상황은 주제 문서에 적어 새 대화가 이어받게. 스크린샷은 고르기·중요 확인 때만.
- 새 게임은 같은 프로젝트에서: 코드 `src/games/<게임>/`, 문서 `docs/dev/<게임>.md`, 광장엔 `registerAddon`으로 꽂기(`cleanup.md` 12번).

## 문서 지도 (작업 주제에 맞는 파일만 읽는다)
큰 주제는 요약 파일 + 폴더(장 번호 그대로, 필요한 장 파일만 읽기). 주제 문서는 **지금 모습만** 적는다(바뀌면 그 자리를 고쳐 쓰기, 과정은 git 기록에). 버린 것은 그 문서 맨 아래 **'안 하기로 한 것'에 한 줄**, 할 일은 '남은 일'에.
| 주제 | 파일 |
|---|---|
| **게임 만들기 대원칙**(기획·디자인 전에 읽기) | `docs/dev/principles.md` |
| 경기 규칙·조작·판정·찬스볼·동기화·WebRTC/TURN | `docs/dev/gameplay.md` |
| 💥 스매시 멈췄다 날아가기·스매시 연출 아이템(궤적 대신, 12/12 기획) | `docs/dev/smash.md` |
| 2v2·혼자 하기(김제빵)·휴대폰·관중석·응원·⚡ 빠른 매치(옛 🔀 랜덤 매칭 대신) | `docs/dev/modes.md` |
| 계정·전적·랭킹·코인·보안·업적·칭호·쉬는 시간 보너스·🤝 다 같이 목표(주간 이벤트) | `docs/dev/accounts.md` |
| 상점·꾸미기·탁구채·몸·머리·얼굴·세트·뽑기 연출 | `docs/dev/shop.md` |
| 탁구공 / 탁구대 / 배경(경기장) | `balls.md` / `tables.md` / `arenas.md` |
| 광장 로비(탁구대·김제빵·거품 관전·화면 전환·캠퍼스 디자인) | `docs/dev/plaza.md`(요약·장→파일 표) → `plaza/*.md` |
| 낚시(리듬·물고기·도감·가방·횟집·선착장) | `docs/dev/fishing.md`(요약·장→파일 표) → `fishing/*.md` |
| 🐋 다 같이 대어잡이(2~3인 협동 리듬 낚시, 1단계 시안) | `docs/dev/bigfish.md` |
| 고양이 친구 | `docs/dev/cats.md` |
| ✋ 떠 있는 손(탁구채·음식·낚싯대·쓰다듬기·포즈) | `docs/dev/hands.md` |
| 😀 감정표현·🏆 승리 포즈(목록 = `emotes.xlsx`) | `docs/dev/emotes.md` |
| 🚗 09시까지 출근하세요 옮겨 오기(`public/until09/`)·광장 주차장 | `docs/dev/commute.md`(요약·장→파일 표) → `commute/*.md` |
| 📖 튜토리얼 창(광장 이동·탁구·낚시·09시 탭) | `docs/dev/tutorial.md` |
| ✨ 특수효과 도구(`src/vfx/`) | `docs/dev/vfx.md` |
| 화면 디자인('탁구 색 + 유리')·업데이트 내역(`src/updates.js`) | `docs/dev/design.md` |
| 코드 정리 / 최적화 순서표 | `cleanup.md`(1~10·12번 끝, 11번은 나중으로 보류) / `optimization.md`(낚시 다음 3번 사용자 확인 먼저 · 광장 사람 많을 때 6번 ①~④ test, ⑤ 보류 · **7번 A 박자 친구들 합치기 · B 색보정 재질 안에서(기본 켬, `?grade=post` = 예전) — 12/7 사용자 요청으로 main에 바로, 사용자 테스트 전**) |
| 🎄 연말(크리스마스) 업데이트 기획·단계별 순서표(`?xmas=1` 숨김 스위치) | `docs/dev/xmas.md` |
| 🚀 공개 출시 준비(보안·법무·운영 점검·할 일 ID표, 공개 범위는 아직 미정) | `docs/public-launch/HANDOVER.md`(세부 = 같은 폴더 감사 3종) |
| **실행할 서버 SQL 목록** | `docs/dev/sql-to-run.md` |
| 한 번에 테스트할 목록 | `docs/dev/test-checklist.md` |

**지금 상태(12/12)**: **`main` = `test`**(12/12 사용자 테스트 완료 후 합침 — 12/10~12/12 묶음 전부: 관리자·복구 코드·손님 닉네임·소원 신고·공지·안내 화면·약관·첫 로그인 안내·💥 스매시 1~3단계·🎄 오픈 준비). 🎄 연말은 **12/14(월) 09:00에 저절로 켜짐**(`src/xmas/flag.js` `'auto'`), 9시에 관리자 화면에서 판매·선물 상자 켜기(사람). GitHub 점검 ✅(12/12). 서버 SQL `01`~`100` 모두 실행 완료(99 = 💥 스매시 연출 고급 3종, 판매는 관리자 🏷️에서 켜기 — 사용자) · **`101`(뽑기 통 바꾸기) 아직 — main 합칠 때** · 다음 번호 `102`(파일은 숫자 순 실행).

**진행 중 / 남은 할 일** (자세한 내용은 각 주제 문서):
- 👤 **손님 닉네임 검사 + 이름표 '손님'**(HANDOVER N-01, 12/10 **test**, A안·광장만, SQL 87 실행 완료, 사용자 테스트 전)
- 📖🏆✨ **12/8 묶음(main에 올림(사용자 요청), 사용자 테스트 전)**: 튜토리얼 🐋 대어잡이 탭·탁구 '위로 밀면서 누르기' 그림·휠 1인칭 / 하루 첫 입장 은은한 깜빡임(`design.md` 6-3) / 랭킹 월척·대어 한 사람 여러 칸·위 100칸·탭 순서(SQL 80) — `updates.js` 12-09 항목에 합침
- 🎄 **연말(크리스마스) 업데이트**(`docs/dev/xmas.md`, 12/8 기획 확정, 1~8단계 — `?xmas=1` 숨김 스위치로 개발, **1~6단계 ✅ test**(6단계 매일 코인 N×100·10일, **선물 12/12 확정: 5회 산타 흰 수염·10회 산타 선물 뿌리기·첫 소원 눈 오는 밤·이미 가졌으면 코인 = SQL 100**) · **🎄 스위치 `'auto'` = 12/14 09:00 저절로 켜짐 + 오픈 업데이트 카드(12/12 test)** · SQL `79`~`85` 실행 완료(켜는 줄만 오픈 날) · **7단계 📸 사진 찍기 + 🖼️ 네컷(7-1 저장/복사 · 7-2 셀카·포즈·타이머·이름표 · 7-3a 후면 1인칭+망원 줌·앨범 30장 · 7-3b 네컷 만들기(1×4·2×2, 프레임 6종) · 7-4 📱 찍는 동안 폰 들기(친구에게도, 상태 칸 `ph`)) ✅ test, 사용자 테스트 전** · 7-3c 연속 4장 보류 · 🪞 거울 폐기(12/10) · 그 뒤 8단계(후순위) · **🎁 오픈 전 예고편(오픈 12/14 09시 확정, 업데이트 창 예고 카드 + 분수 위 포장 상자·D-day, `xmas.md` 7장) ✅ test, 사용자 테스트 전** · 🌨️ `bg_snow` 비주얼 재디자인(마을 큰길 + 오로라) **1단계 + 2단계 스매시 득점 연출 + 3단계 🎵 배경음악 통로(`src/music.js`, 곡은 나중에 다른 대화 — `LOBBY_TRACKS`) ✅ test, 사용자 테스트 전**(`arenas.md`, `&snowfx=1`·`&musictest=1`) · 세트/업적/칭호·보상 배정은 추후)
- 🔍 **화면 글자·창 80%**(12/8 기획 확정, `design.md` 6-2 — **1~3단계 main**(광장·경기·낚시·고양이·대어잡이·꾸미기·랭킹·로그인, `src/styles/uiScale.css` + 캔버스 `util.js uiScale()`, `?ui=1` 비교), 남은 것: 09시는 사용자에게 물어보기)
- 🐋 **대어잡이**(`bigfish.md`): 12/8 피드백 3단계(7장): 1단계 난이도·릴레이 길게 · 2단계 원 알아보기 · 3단계 💪 끌어올려 연타 — **main에 올림(12/8 사용자 요청), 사용자 테스트 전** · 그 뒤 **👥 여러 명 '!'(2막 2명·3막 3명, 마지막 = 모두) + 📣 응원하기(우정 충전 이름 바꿈) + 헛 누르기 응원 뺌** — 이것도 **main에 올림(12/8 사용자 요청), 사용자 테스트 전**
- 🔑 **복구 코드 화면 + PIN을 잊었어요**(12/12 사용자 확정, `accounts.md` 1-1, 서버 89·95는 실행 완료, HANDOVER N-04·L-19) — **test, 사용자 테스트 전**
- 💥 **스매시 연출**(`smash.md`): 12/12 **1단계(멈춤 0.8~1.0초 + 간단한 기본 효과 + 날아가는 시간 0.35~0.5초·톱스핀 + 느린 인터넷 대비) ✅ test, 사용자 테스트 전** · 멈춤은 연출마다 조금 다르게(0.7~1.1초 안, 원칙 예외) · **2-1 🐢 슬로모션 스윙('나' 확정) + 궤적(타점 높으면 일직선·튀어오름) + 받는 원은 출발 뒤에 ✅ test, 사용자 테스트 전** · **3단계 아이템 = 기본(하양·금빛, 모두 가짐) + 고급 3종(🔥불꽃·⚡번개·💢만화, 공통 '세상 느려짐', `&smashfx=`) ✅ main, 사용자 테스트 완료 · SQL 99 실행 완료(판매는 관리자 🏷️에서 켜기)** · 4단계 🎬 전설 컷신은 **계획만**(12/12 만든 것 되돌림, 규칙·방법·조사는 `smash.md` 4단계)
- 🗂️ **뽑기·옷장 재배열**(12/12 기획 확정, `shop.md` 8장 — 묶음 👤 캐릭터 / 🏓 탁구(크리스마스는 각 칸 맨 위·뽑기 🎄 탭), 뽑기 통도 바꿈(SQL), 칭호 큰 탭 5개) — **① 옷장 큰 탭·크리스마스 맨 위·칭호 탭 · ② 🏓 전부 랠리 화면·스매시 보기(화면 당김) · ③ 🏓 탁구 뽑기(탁구채·스매시 옮김) ✅ test, 사용자 테스트 전 · SQL 101은 main 합칠 때** · ④ 🎄 정리(옷장 🎄 탭 없앰·🎄 뽑기 안내 글) ✅ test — 4단계 모두 만듦
- 🏓 **랠리 단계 10·20·30회 + 스매시 실패 모습 3종(네트·길게·하늘, 내가 친 대로)**(12/12 사용자 확정, `gameplay.md` 3·4장) — **test, 사용자 테스트 전** · 🎯 엣지 시스템은 나중에(기획 안 정함)
- 🧹 **코드 정리**(`cleanup.md`): 1~10·12번 완료 · 11번은 나중으로 보류
- ⚡ **최적화**(`optimization.md`): 낚시 3번(도장 페이드인, 사용자 확인 먼저) · 광장 `?fps=1` 실측 비교
- 👥 **경기·대어잡이 중인 사람도 광장 N명에**(12/9 만듦, **main에 올림(12/9 사용자 요청), 사용자 테스트 전**, `plaza/basics.md` 5장 — 탁구 = 'vs OO와 탁구 중' + 👀 관전하기 · 대어잡이 = 🐋 대어잡이 중 + 선착장 가기)
- 🎨 **기타 예정**: 🌊 **해안 라인 완성도 높이기**(`docs/dev/plaza/coast-polish.md`, **1~3단계 main에 올림(12/8 사용자 요청)** · 광장 안쪽은 추후 목록) · 🤝 다 같이 목표 1주차 보상 허락(`accounts.md` 8-2) & 2주차 목표 정하기 · ✨ 특수효과 업그레이드(`vfx.md` A·C부터) · 📖 튜토리얼 2단계(움직이는 그림) · ⚡ **빠른 매치**(12/8 기획, 랜덤 매칭을 대신함, `modes.md` 6-0 — ① 시안 B+동그라미 확정 · **②~④ main에 올림(12/8 사용자 요청, 옛 🔀 랜덤 매칭 없앰)**, 실제 경기 시작·'⚡ 다시 빠른 매치' 사용자 확인 전) · 🌃 사이버펑크 배경 색 확정

## 어디서나 지킬 규칙
- 매 프레임 순서 `game.decideHit` → `match.update` → `game.update`. 판정·물리는 결정론적(같은 입력 → 같은 결과).
- 꾸미기 아이템은 **보기만 다름**(판정·네트워크 메시지 그대로). 예외: 💥 스매시 연출의 멈춤 시간(모두 0.7~1.1초 안, 🎬 전설 컷신은 한 포인트에 한 번 최대 4초, `smash.md`).
- 브라우저가 보낸 숫자는 믿지 않는다(코인·전적·기록은 서버가 계산하거나 상한).
- 서버 SQL: 새 번호 파일(`41_...sql`부터)로 추가, 여러 번 실행해도 되게, `sql-to-run.md`에 적기. 이름은 `pingpong_` 접두어(Supabase를 다른 게임과 공유). 표는 RLS로 잠그고 security definer 함수만 anon에. 로컬 PostgreSQL 16으로 먼저 시험(`service postgresql start`, `extensions` 스키마·`anon` 역할 흉내).
- 서버 규칙을 바꾸면 **로컬 가짜 서버**(`src/localServer.js`)도 같은 규칙으로.
- 아이템 목록은 두 곳: `src/items.js`와 SQL insert. 바꾸면 **`npm run thumbs`**로 목록 그림 다시 찍기.

## 구조 (핵심만)
- `src/physics.js` 공 궤적·판정·샷 계획 · `src/match.js` 경기 기준 로직(방장/혼자) · `src/game.js` 화면 쪽(이벤트·입력·상대 예측) · `src/scene.js` 3D · `src/audio.js` 합성음 · `src/util.js` 공용 도우미(새로 복사하지 말고 여기서).
- `src/net.js` Supabase Realtime(경기 `pingpong-room-XXXX`, 광장 `pingpong-plaza`, 로비 `pingpong-lobby`) + 선수끼리 WebRTC(교실은 서울 TURN, `api/turn.js` + Vercel 환경 변수 `CF_TURN_KEY_ID`·`CF_TURN_API_TOKEN`). `?rtc=0`·`?turn=0`·`?lag=80`. 설정 없으면 같은 브라우저 탭끼리 BroadcastChannel.
- `src/main.js` 시작점·매 프레임 루프. 화면은 `src/ui/*.js`(광장 `plaza.js`가 메인 화면, 공용 변수 `state.js`). **새 화면 파일은 `main.js` 맨 위에서 불러오기.**
- `src/account.js` 서버 호출 · `src/items.js`·`paddles.js`·`outfits.js`·`balls.js`·`tables.js`·`arenas.js` 아이템 · `src/plazaView.js`·`campusBuild.js`·`plaza*.js` 광장 3D · `src/games/` 낚시·고양이 · `supabase/NN_*.sql` 서버.

## 배포 (사용자 확정)
- 새 작업은 **항상 `test` 브랜치에 먼저**(작업 브랜치에서 커밋 후 `git push origin HEAD:test`). Vercel 미리보기 주소에서 사용자가 테스트.
- **`main` 합치기는 사용자가 직접.** Claude는 `main`에 push·merge하지 않는다.
- 🛡️ **안전장치(12/10 사용자 승인, `docs/public-launch/safety.md`)**: GitHub 점검이 빨간불이면 SQL 실행·main 합치기 안 함 · SQL 전 백업 확인 · test와 main은 **같은 DB**(분리 전까지 test SQL = 실서비스) · 실행한 SQL은 모두 저장소에.
- 미리보기는 '🧪 테스트 버전' 표시 + 방 채널 `pingpong-test-room-XXXX`(`net.js`의 `IS_TEST`). 미리보기 주소는 `test` 브랜치만 생김(Vercel 무료 하루 100번 한도 — 한도 중 push는 나중에 저절로 배포 안 됨).
- 환경 변수 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`(로컬 `.env.local`, 배포는 Vercel 설정).

## 테스트 요령
- **전체 점검(`npm run check`, 10분+)은 생략(사용자 결정 11/26).** SQL을 바꿨으면 `node scripts/check.cjs --no-browser`(약 2분, **통과 전엔 사용자에게 SQL 넘기지 않기**), 화면은 바꾼 부분만 Playwright로 짧게(무거운 3D 전체 시나리오 반복 금지). GitHub Actions는 그대로 돈다.
- `npm run dev`(또는 `npm run build` 뒤 `vite preview`) 후 Playwright. 헤드리스는 매우 느려 타이밍이 흔들림 → 판정은 페이지 안에서 `PointerEvent`를 직접 쏘기.
- **헤드리스 Chrome 빠르게 쓰기(GPU 없는 VM)**: 첫 화면 인트로는 `?intro=0`으로 건너뛰기 · `--no-sandbox --disable-dev-shm-usage --enable-unsafe-swiftshader --use-angle=swiftshader --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`, `/?lite=1&acct=1|2` + `devicePixelRatio=0.4`, `localStorage['smash-howto-seen']='1'`, 손님 입장은 `#login-nick` 입력 후 `#btn-guest` DOM `.click()`. 외부 폰트(`fonts.googleapis.com`/`fonts.gstatic.com`)만 route로 빈 200 응답, sync Python에선 `time.sleep` 대신 `wait_for_timeout` 사용.
- 1v1·2인 로컬 테스트: 같은 context에서 탭 2개는 백그라운드 rAF가 멈추므로 동시 진행이 필요하면 `window.open(..., 'width=640,height=480,left=660,top=0')` 별도 창으로. 디버그 훅 `window.__smash.{world, game, match, room, plaza, bfBoat, bfCrew}` — 86부터 `?debug=1`(또는 `npm run dev`)일 때만 있음.
