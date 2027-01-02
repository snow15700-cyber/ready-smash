# 준비하시고, 스매시! — 개발 안내 (Claude용)

교육생(10~20명)이 쉬는 시간에 하는 웹 3D 탁구 게임 + 걸어 다니는 광장 + 낚시. 계속 운영(공개 배포 고려 중). 처음 기획은 `docs/기획서.md`(필요한 장만).
이 파일은 대화마다 통째로 읽히므로 **짧게 유지**(15KB 이하)한다. **진행 상황·날짜·단계·커밋 이야기는 여기 적지 않는다** → `docs/dev/status.md`의 그 주제 칸(지금 상태만), 자세한 결정은 주제 문서. 이 파일은 규칙·문서 지도가 바뀔 때만 고친다.

## 사용자와 일하는 방식
- 사용자는 코딩을 잘 모름. **한국어로, 쉬운 말로** 설명하고 실행·테스트 방법은 단계별로 안내.
- 큰 기능은 단계로 나누고, **단계마다 멈추고 사용자가 테스트**. 디자인·조작 결정은 사용자가 내린다(여러 안이면 스크린샷으로 고르게).
- 🖼️ **AI 참고 그림을 적극 활용**(12/14 사용자): 모양·연출을 만드는 단계에서 그림이 도움 되면 **영어 프롬프트(공통 꼬리말 포함)를 그 주제의 `*-prompts.md`에 써 주고**, 사용자가 뽑은 그림(`docs/dev/ref/`)을 목표로 만들어 나란히 비교.
- 애매하면 만들기 전에 확인. **'사용자 확정'이라고 적힌 것은 바꾸기 전에 사용자에게 확인.**
- **기능 하나마다 새 대화**. 정한 것은 주제 문서, 진행 상황은 `status.md`에 적어 새 대화가 이어받게. 스크린샷은 고르기·중요 확인 때만.
- 새 게임은 같은 프로젝트에서: 코드 `src/games/<게임>/`, 문서 `docs/dev/<게임>.md`, 광장엔 `registerAddon`으로 꽂기(`cleanup.md` 12번).

## 문서 지도 (작업 주제에 맞는 파일만 읽는다)
큰 주제는 요약 파일 + 폴더(장 번호 그대로, 필요한 장 파일만 읽기). 주제 문서는 **지금 모습만** 적는다(바뀌면 그 자리를 고쳐 쓰기, 과정은 git 기록에). 버린 것은 그 문서 맨 아래 **'안 하기로 한 것'에 한 줄**, 할 일은 '남은 일'에.
| 주제 | 파일 |
|---|---|
| **게임 만들기 대원칙**(기획·디자인 전에 읽기) | `docs/dev/principles.md` · 재미 장치 20가지(참고) `game-mechanics.md` |
| 경기 규칙·조작·판정·찬스볼·동기화·WebRTC/TURN | `docs/dev/gameplay.md` · 🌀 조작·공 종류(스핀·톡·팡!·블록) `gameplay-spin.md` |
| 🏓 충전 서브(꾹 눌러 높이 띄우기·줌 연출) | `docs/dev/serve.md` |
| 🍞 김제빵을 이겨라(수업 4 + 10단계 챌린지, 9·10단계는 비밀) | `docs/dev/kimch.md` · 🌑 9·10단계 새 차림(시안 `/kimch-mock.html`)·그림 프롬프트 `kimch-dark.md` |
| 💥 스매시 멈췄다 날아가기·스매시 연출 아이템(전설·신화) | `docs/dev/smash.md` · 전설 아이디어 `smash-legend.md` · 그림 프롬프트 `smash-prompts.md` |
| 🏓 탁구 단독 공개(09시보다 먼저, 입구 `/pingpong/` = `src/solo/`)·휴대폰 조작 | `docs/dev/pingpong-solo.md` · 숏폼·강좌 영상 `shorts.md` |
| 2v2·혼자 하기(김제빵)·휴대폰·관중석·응원·⚡ 빠른 매치(옛 🔀 랜덤 매칭 대신) | `docs/dev/modes.md` |
| 계정·전적·랭킹·코인·보안·업적·칭호·🤝 다 같이 목표(주간 이벤트) | `docs/dev/accounts.md` |
| 📮 건의·버그 제보(게임 메뉴 창·관리자 탭) | `docs/dev/feedback.md` |
| 상점·꾸미기·탁구채·몸·머리·얼굴·세트·뽑기 연출 | `docs/dev/shop.md` · 🔴 신화 시리즈 탁구채(칼·리볼버…) `paddle-myth.md` · 🎰 뽑기 화면(가챠샵, 연습 `/gacha-mock.html`) `gacha-shop.md` |
| 탁구공 / 탁구대 / 배경(경기장) | `balls.md` / `tables.md` / `arenas.md` |
| 광장 로비(탁구대·김제빵·거품 관전·화면 전환·캠퍼스 디자인·🏝️ 서쪽 섬 14장) | `docs/dev/plaza.md`(요약·장→파일 표) → `plaza/*.md` |
| 🗺️ 지도(M, 조감도에서 골라 걸어가기). 건물 모양·자리를 바꾸면 그림 다시 찍기 = `scripts/map-pics.cjs` | `docs/dev/map.md` |
| 낚시(리듬·물고기·도감·가방·횟집·선착장) | `docs/dev/fishing.md`(요약·장→파일 표) → `fishing/*.md` |
| 📦 '쉿, 낚시 금지'(회 배달 잠입, 스토리 10편) | `docs/dev/stealth-fishing.md` · 그림 프롬프트 `stealth-prompts.md` · 👮 광장 경비원 3명·차 한마디 `guards.md` |
| 🐋 다 같이 대어잡이(2~3인 협동 리듬 낚시) | `docs/dev/bigfish.md` |
| ⚽ 몸 축구(로켓 리그식, 1대1~4대4) | `docs/dev/soccer.md` |
| 🚗 '강화하시고, 출발!' 자동차 강화(13강·피파온라인 확률, 옛 검 강화를 바꾼 것) | `docs/dev/carup.md` · 그림 프롬프트 `carup-prompts.md` · 옛 검 강화 기획·코드 설명 `docs/dev/sword.md` |
| 🎼 심해 합주(가제, 셋이 드럼·베이스·멜로디로 노래 한 곡 완성하는 리듬게임, 12/23 기획 — 대어잡이와 따로 추천 · 1단계 노래 시안 `/song-mock.html` A 오케스트라 록·B 네온 신스 test, 사용자가 들어 보기 전) | `docs/dev/bigfish-song.md` |
| 📖 '집중하시고, 스터디!' 독서실(본관 위층, 열품타식 같이 공부하기 + 나중에 키우기 — 12/28 기획) | `docs/dev/study.md`(코드 `src/games/study/`, 시안 `/study-mock.html`) · 그림 프롬프트 `study-prompts.md` |
| 고양이 친구 | `docs/dev/cats.md` · 그림 프롬프트 `cats-prompts.md` |
| 🧭 숨은 단골들(숨은 NPC·5단계 부탁·보상, **위치 힌트는 절대 안 줌**, 시안 `/npc-mock.html`) | `docs/dev/npc.md` · 👗 새 옷(고퀄리티·가볍게·등급) `npc-fine.md` · 그림 프롬프트 `npc-prompts.md` |
| 🏘️ AI 주민(광장·마을에 사는 주민 8명 + NPC와 AI 자유 대화, 시안 `/residents-mock.html`, AI 대답 비교 `/resident-ai-mock.html`) | `docs/dev/residents.md` · 그림 프롬프트 `residents-prompts.md` |
| 👩‍🍳 일하는 사장님들(김제빵·횟집·푸드트럭) | `docs/dev/shopkeepers.md` · 그림 프롬프트 `shopkeepers-prompts.md` |
| 🏛️ 역사관(09시부터 지금까지 시대별 방 + 옛 버전 직접 켜 보기, 광장 시계탑 뒤, 코드 `src/games/museum/`) | `docs/dev/museum.md` · 그림 프롬프트 `museum-prompts.md` |
| 📝 필기 노트(`/memo.html`, 수업 중 위장)·🕵️ 라이어 게임 | `docs/dev/memo.md` |
| 🎨 빈 문서 텔레스트레이션(그림 이어그리기) | `docs/dev/tele.md` |
| 🏠 내 집(집·부동산·가구점·꾸미기·전시·놀러 가기·집 고양이) — **본 서비스에도 열림**(12/24, 닫는 스위치 = `src/games/home/rules.js`의 `HOME_SWITCH`) | `docs/dev/home.md`(가장 긴 문서 — 제목을 grep해 필요한 장만) · 그림 프롬프트 `home-prompts.md` |
| 🪑 쓰는 가구(앉기·눕기·불 끄기) | `docs/dev/furniture-use.md` |
| ❄️ 겨울 마을(내 집 바깥: 걷기·눈썰매·눈사람·얼음 호수·광장 ↔ 마을). 모양을 바꾸면 먼 그림 다시 찍기: 마을 = `scripts/village-far-pic.cjs`, 광장·섬 = `scripts/plaza-far-pic.cjs` | `docs/dev/village.md`(필요한 장만) |
| 🪩 얼음 클럽(마을 가운데 호수에 노래·춤추며 돌아다니는 펭귄, 시안 `/village-mock.html?v=rink`) | `docs/dev/iceclub.md` · 그림 프롬프트 `home-prompts.md` |
| 🎬 이동·기능 연출(가구점·집 문 열고 들어가기, 계단, 출근길, 집 사기 — 5단계 순서 확정) | `docs/dev/cutscene.md` |
| 🦴 몸 움직임(허리 휘기·스윙·시선, 나중에 인사·악수·배구, 코드 `src/motion/`, 시안 `/motion-mock.html`) | `docs/dev/motion.md` |
| 🤝 경기 시작 인사·악수, 🎬 경기 끝 명장면(다시 보기) — 12/31 기획 | `docs/dev/match-show.md` |
| ✋ 떠 있는 손(탁구채·음식·낚싯대·쓰다듬기·포즈) | `docs/dev/hands.md` |
| ❄️ 광장 눈싸움·경기 중 탁구대 보호막 (마을 눈싸움·기차 끊기 = `village.md` 28장) | `docs/dev/snowball.md` |
| 😀 감정표현·🏆 승리 포즈(목록 = `emotes.xlsx`) | `docs/dev/emotes.md` |
| 🔴 신화급 감정표현(12/24 기획 — 1호 🎤 월드 투어·100초에 한 번·[같이 하기] 확정, 장면표 초안 사용자 확인 전 · 뽑기 확률은 나중에) | `docs/dev/emotes-myth.md` · 그림 프롬프트 `emotes-prompts.md` |
| 💬 빠른 채팅(로켓 리그식 숫자 두 번)·콜 단추·가리키기 | `docs/dev/chat.md` |
| 🚗 09시까지 출근하세요(`public/until09/`)·광장 주차장·❄️ 5번째 코스 '마지막 퇴근길' | `docs/dev/commute.md`(요약·장→파일 표) → `commute/*.md`(마지막 퇴근길 = 새 방식 `lastride-warm.md`·소리 `lastride-sounds.md` · 지금 게임 `lastride.md`·`lastride-review.md`·`lastride-music-prompts.md`) |
| 📖 튜토리얼 창(광장 이동·탁구·낚시·09시 탭) | `docs/dev/tutorial.md` |
| 📖 팁 구조물(놀이 옆 길잡이 책 + 초·중·고급 팁 창) | `docs/dev/tips.md` |
| 📦 무료 3D 모델(GLB) 쓰기·코드 모형과 비교 | `docs/dev/glb.md` |
| ✨ 특수효과 도구(`src/vfx/`) | `docs/dev/vfx.md` |
| 🚪 접속 화면(1안·2안 랜덤, 광장용·집용)·집에서 시작하기 | `docs/dev/entry.md` |
| 화면 디자인(🌙 광장·마을 PC 메인 메뉴 '조용한 HUD' = 4장, **화면 모양 기준 = 0장**)·업데이트 내역(`src/updates.js`) | `docs/dev/design.md` |
| 🧹 옛 모양 찾아 바꾸기(닉네임·칭호·말풍선·상호작용 E 박스·열쇠 화면) | `docs/dev/quiet-sweep.md` |
| 🎨 가성비 그래픽(빛과 재질까지 진짜처럼·모양은 그대로, 경기 화면부터) | `docs/dev/graphics.md`(공용 도구·동시 작업 규칙 = 5-3장) · 경기장별 `docs/dev/graphics/*.md` |
| 코드 정리 / 최적화 순서표 | `cleanup.md` / `optimization.md` |
| 🎂 오픈 한 달 기념 도장판(12/16~12/25) | `docs/dev/anniversary.md` |
| 🎄 연말(크리스마스) 업데이트(`src/xmas/flag.js`, 끝내는 순서는 `sql-to-run.md`) | `docs/dev/xmas.md` |
| 🌟 소원 별자리(트리 소원을 밤하늘 별로, 시안 `/star-mock.html`) | `docs/dev/stars.md` |
| 🚀 공개 출시 준비(보안·법무·운영 점검·할 일 ID표, 공개 범위는 아직 미정) | `docs/public-launch/HANDOVER.md`(세부 = 같은 폴더 감사 3종) |
| 🖥️ 사용자 PC에서 게임 켜기(`게임 켜기.bat`, 로컬 확인·렉 재기) | `docs/dev/local.md` |
| **진행 상황**(무엇이 test/main에 있고 무엇이 테스트 전인지, 주제별 칸) | `docs/dev/status.md` |
| **실행할 서버 SQL 목록**(맨 위 = 아직 실행 안 한 것 · 다음 번호) | `docs/dev/sql-to-run.md` |
| 한 번에 테스트할 목록 | `docs/dev/test-checklist.md` |

**지금 상태** (작업을 시작할 때 `docs/dev/status.md`에서 **그 주제 칸만** 읽는다 — `grep -n "^## "`로 찾기)
- 12/31에 `test`를 통째로 `main`에 올림(사용자 요청). 그 뒤 무엇이 어디까지 갔는지는 `status.md`와 git으로 확인.
- 서버 SQL의 **실행 안 한 번호·다음 번호는 `sql-to-run.md` 맨 위 한 곳에만** 적는다(여기나 다른 문서에 번호를 또 적지 않기).

## 어디서나 지킬 규칙
- 🌙 **화면 모양은 '조용한 모양'으로**(12/25 사용자 확정, `docs/dev/design.md` 0장 표: 글꼴·색·창·단추·아이콘). 새 화면·창을 만들거나 고칠 때 **0장을 먼저 읽고** 그대로. 유리·알약 단추·네온·이모지 장식 금지. 휴대폰은 나중에 한꺼번에.
- 매 프레임 순서 `game.decideHit` → `match.update` → `game.update`. 판정·물리는 결정론적(같은 입력 → 같은 결과).
- 꾸미기 아이템은 **보기만 다름**(판정·네트워크 메시지 그대로). 예외: 💥 스매시 연출의 멈춤 시간(모두 0.7~1.1초 안, 🎬 전설 컷신은 4점+·랠리 30회+일 때 최대 4초, `smash.md`).
- 브라우저가 보낸 숫자는 믿지 않는다(코인·전적·기록은 서버가 계산하거나 상한).
- 서버 SQL: 새 번호 파일(다음 번호 = `sql-to-run.md` 맨 위)로 추가, 여러 번 실행해도 되게, `sql-to-run.md`에 적기. 이름은 `pingpong_` 접두어(Supabase를 다른 게임과 공유). 표는 RLS로 잠그고 security definer 함수만 anon에. 로컬 PostgreSQL 16으로 먼저 시험(`service postgresql start`, `extensions` 스키마·`anon` 역할 흉내).
- 서버 규칙을 바꾸면 **로컬 가짜 서버**(`src/localServer.js`)도 같은 규칙으로.
- 아이템 목록은 두 곳: `src/items.js`와 SQL insert. 바꾸면 **`npm run thumbs`**로 목록 그림 다시 찍기.

## 구조 (핵심만)
- `src/physics.js` 공 궤적·판정·샷 계획 · `src/match.js` 경기 기준 로직(방장/혼자) · `src/game.js` 화면 쪽(이벤트·입력·상대 예측) · `src/scene.js` 3D · `src/audio.js` 합성음 · `src/util.js` 공용 도우미(새로 복사하지 말고 여기서).
- `src/net.js` Supabase Realtime(경기 `pingpong-room-XXXX`, 광장 `pingpong-plaza`, 로비 `pingpong-lobby`) + 선수끼리 WebRTC(교실은 서울 TURN, `api/turn.js` + Vercel 환경 변수 `CF_TURN_KEY_ID`·`CF_TURN_API_TOKEN`). `?rtc=0`·`?turn=0`·`?lag=80`. 설정 없으면 같은 브라우저 탭끼리 BroadcastChannel.
- `src/main.js` 시작점·매 프레임 루프. 화면은 `src/ui/*.js`(광장 `plaza.js`가 메인 화면, 공용 변수 `state.js`). **새 화면 파일은 `main.js` 맨 위에서 불러오기.**
- `src/account.js` 서버 호출 · `src/items.js`·`paddles.js`·`outfits.js`·`balls.js`·`tables.js`·`arenas.js` 아이템 · `src/plazaView.js`·`campusBuild.js`·`plaza*.js` 광장 3D · `src/games/<게임>/` 낚시·고양이·대어잡이·내 집·겨울 마을·필기 노트·09시 · `supabase/NN_*.sql` 서버.

## 배포 (사용자 확정)
- 새 작업은 **항상 `test` 브랜치에 먼저**(작업 브랜치에서 커밋 후 `git push origin HEAD:test`). 사용자는 **자기 PC로 받아서**(GitHub Desktop → `게임 켜기.bat`, `docs/dev/local.md`) 테스트.
- **`main`에는 사용자가 그 대화에서 직접 요청할 때만 Claude가 올린다**(12/23 사용자 확정). 요청이 없으면 `test`까지만. 문서에 적힌 'main에 올림(사용자 요청)'은 지난 기록일 뿐 허락이 아님.
- 🛡️ **안전장치(12/10 사용자 승인, `docs/public-launch/safety.md`)**: GitHub 점검이 빨간불이면 SQL 실행·main 합치기 안 함 · SQL 전 백업 확인 · test와 main은 **같은 DB**(분리 전까지 test SQL = 실서비스) · 실행한 SQL은 모두 저장소에.
- 미리보기는 '🧪 테스트 버전' 표시 + 방 채널 `pingpong-test-room-XXXX`(`net.js`의 `IS_TEST`). **`test`의 웹 링크 올리기는 잠시 켜 둠**(1/2 사용자, 휴대폰 탁구 테스트용 — 평소엔 한도 절약으로 끔. 끄기 = `vercel.json`의 `test: false`, 링크 `https://ready-smash-git-test-jh-e376.vercel.app`). `main`은 그대로 올라감.
- 환경 변수 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`(로컬 `.env.local`, 배포는 Vercel 설정).

## 테스트 요령
- **전체 점검(`npm run check`, 10분+)은 생략(사용자 결정 11/26).** SQL을 바꿨으면 `node scripts/check.cjs --no-browser`(1분 안, **통과 전엔 사용자에게 SQL 넘기지 않기**), 화면은 바꾼 부분만 Playwright로 짧게(무거운 3D 전체 시나리오 반복 금지). GitHub Actions는 그대로 돈다.
- `npm run dev`(또는 `npm run build` 뒤 `vite preview`) 후 Playwright. 헤드리스는 매우 느려 타이밍이 흔들림 → 판정은 페이지 안에서 `PointerEvent`를 직접 쏘기.
- **헤드리스 Chrome 빠르게 쓰기(GPU 없는 VM)**: 첫 화면 인트로는 `?intro=0`으로 건너뛰기 · `--no-sandbox --disable-dev-shm-usage --enable-unsafe-swiftshader --use-angle=swiftshader --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`, `/?lite=1&acct=1|2` + `devicePixelRatio=0.4`, `localStorage['smash-howto-seen']='1'`, 손님 입장은 `#login-nick` 입력 후 `#btn-guest` DOM `.click()`. 외부 폰트(`fonts.googleapis.com`/`fonts.gstatic.com`)만 route로 빈 200 응답, sync Python에선 `time.sleep` 대신 `wait_for_timeout` 사용.
- 1v1·2인 로컬 테스트: 같은 context에서 탭 2개는 백그라운드 rAF가 멈추므로 동시 진행이 필요하면 `window.open(..., 'width=640,height=480,left=660,top=0')` 별도 창으로. 디버그 훅 `window.__smash.{world, game, match, room, plaza, bfBoat, bfCrew}` — 86부터 `?debug=1`(또는 `npm run dev`)일 때만 있음.
