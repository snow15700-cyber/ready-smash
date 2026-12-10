# Ready-smash 공개 출시 준비 감사 (Launch Readiness Audit)

- **대상:** `snow15700-cyber/Ready-smash`, `test` 브랜치, HEAD `b19adea` (2026-12-10 10:56 KST, "1인칭에서 데리고 다니는 고양이가 사라지던 것" 수정)
- **조사일:** 2026-12-10
- **방법:** 읽기 전용. 코드 수정·커밋 없음. 로컬 클론(`/tmp/ready-smash`, `git fetch`로 최신 확인 — HEAD 변경 없음)에서 파일 직접 확인 + 3개 영역별 병렬 조사 합성. 빌드는 실행하지 않음(`node_modules` 없음)이라 번들 실측 크기는 미확인.
- **범위:** 배포 / 성능·안정성 / 브라우저 호환 / 법무·정책 / 분석·모니터링 / SEO·공유 / 백업·복구. 관리자 프로그램·보안 모델은 별도 조사(`~/workspace/ready-smash-admin-investigation.md (저장소에 포함되지 않은 별도 작업 파일)`, 동일 HEAD 기준)와 교차 확인했으며, 본 문서에서는 출시와 직접 관련된 부분만 요약한다.
- **표기:** `미확인`은 코드·설정에서 확인할 수 없어 별도 확인이 필요한 항목. 추측성 수치는 쓰지 않음(특히 Supabase/Vercel 무료 플랜 한도 — 공식 문서 확인 필요).
- **규모 참고:** `src/` 379개 파일(썸네일 180개 포함, JS 약 54,000줄), `public/` 7.1MB, `supabase/` SQL 86개(01~85 + `until09-export.sql`).

## 요약 — 출시 전 반드시 해결할 P0 (10건)

| # | 항목 | 근거 |
|---|---|---|
| 1 | `IS_TEST`가 프리뷰에서 동작하지 않을 가능성 — test 프리뷰가 운영 방·로비·광장과 섞임 | `src/net.js:11-14` |
| 2 | WebGL 실패 시 빈 화면(전역 에러 핸들러 없음, 스플래시 그대로 멈춤) | `src/ui/state.js:6`, `src/scene.js:133` |
| 3 | 백업·복구·롤백 절차 전무 + test/main이 같은 Supabase DB 공유 | 전수 grep 0건, `src/net.js:14-15` |
| 4 | 에러 추적(Sentry 등)·이용 통계·코인 장부 없음 — 장애를 알 수 없음 | `package.json`, 전수 grep 0건 |
| 5 | 개인정보처리방침·이용약관·문의처 전무 | 전수 grep 0건 |
| 6 | 연령 확인·게임물 등급 관련 내용 전무(의무 여부는 미확인, 별도 확인 필요) | 전수 grep 0건 |
| 7 | 소원 UGC 무방비 공개 — 금칙어·신고·삭제 없음 | `supabase/79_xmas_wishes.sql:49-119` |
| 8 | 시안 페이지 3개(`bigfish/fishing/outfits`)가 공개 URL로 노출, noindex 없음 | `vite.config.js:27-36` |
| 9 | `robots.txt`·`sitemap.xml` 없음 | `public/` 전수 확인 |
| 10 | `60_team_goal_approve.sql:9` 재실행 불가 + 함수 재정의 순서 함정(33/14 재실행 규칙) | `supabase/60_team_goal_approve.sql:9`, `supabase/33_close_old_finish.sql:5-6` |

---

## 1. 배포

### P0 — `IS_TEST`가 Vercel 프리뷰에서 동작하지 않을 가능성 (프리뷰↔운영 방 섞임)
- **근거:** `src/net.js:11-14` — `import.meta.env.VITE_VERCEL_ENV`를 읽어 `IS_TEST`를 정하고 방·로비·광장·관전 채널 접두사(`pingpong-test-` vs `pingpong-`)를 가름. 주석은 "Vercel이 자동으로 넣어 준다"고 하지만, Vercel 시스템 변수는 `VERCEL_ENV`이고 Vite는 `VITE_` 접두사 변수만 클라이언트 번들에 노출한다. `vercel.json`·`.env.example`에 `VITE_VERCEL_ENV` 등록이 없고, 대시보드 설정 여부는 레포에서 **미확인**. 등록돼 있지 않다면 항상 `undefined` → `IS_TEST=false`.
- **파급:** 프리뷰에서도 `src/main.js:66-72`의 "🧪 테스트 버전" 배지가 안 뜨고, 방·로비·광장 채널이 운영과 동일해진다(`src/net.js:14,342,350,357`). Supabase도 같은 env 이름이라 DB 자체는 원래 공유 설계(`src/net.js:6-7`)이지만, 채널 분리마저 무너지면 테스트 유저가 운영 방에 들어갈 수 있다.
- **수정 방향:** Vercel 대시보드에 환경별 `VITE_VERCEL_ENV` 등록 여부를 확인하고, 없으면 등록하거나 `location.hostname`(예: `*-git-test-*.vercel.app`) 기반 판정으로 변경. 프리뷰에서 실제 방 코드로 운영 방과 섞이지 않는지 테스트.

### P1 — 테스트용 페이지가 운영 빌드에 그대로 포함됨
- **근거:** `vite.config.js:27-36` — 빌드 입력에 `outfits.html`(썸네일 생성용), `fishing.html`(낚시 점검용)이 포함돼 `/outfits.html`, `/fishing.html`이 운영 도메인에서 열림. 링크된 곳은 없으나 직접 URL 접근 가능, 인증·robots 제한 없음. `fishing.html:36`에는 "기록은 이 브라우저에만"이라는 시안 문구도 있음.
- **수정 방향:** 운영 빌드 입력에서 제외하고 dev 전용으로 이동. 단 `scripts/check.cjs:762`·`scripts/make-thumbs.cjs`가 이 페이지들을 필요로 하는지는 **미확인** — 제외 전 의존 확인 필요.

### P1 — 오래된 `index.html` 캐시 + 해시 자산 교체 시 깨진 페이지 위험
- **근거:** `vercel.json`은 `/assets/(.*)`에만 `Cache-Control: public, max-age=31536000, immutable`을 둔다. `index.html`·`*.html`에 대한 헤더가 없어 Vercel 기본값에 의존(실제 응답 헤더 **미확인**). `vite.config.js`에 커스텀 파일명 설정이 없어 Vite 기본 해시 파일명이라 `/assets` immutable 자체는 안전하나, 캐시된 구 `index.html`이 새 배포에서 사라진 구 해시 JS를 가리키면 404로 빈 화면이 된다.
- **수정 방향:** `vercel.json`에 `/`·`*.html`용 `Cache-Control: public, max-age=0, must-revalidate` 명시.

### P1 — `/api/turn`이 인증·속도 제한 없이 TURN 자격증명 발급
- **근거:** `api/turn.js:6,8` — TTL 4시간, `CF_TURN_KEY_ID`·`CF_TURN_API_TOKEN`은 환경변수에만 둠(양호). 그러나 `GET /api/turn`은 누구나 호출 가능하고 코드 내 rate limit·타임아웃(`AbortSignal` 없음)도 없음. 실패 시 503/502를 반환하고 게임은 중계 없이 계속됨(`src/net.js:363-366`의 `.catch(()=>{})`) — 가용성보다 남용·비용 리스크.
- **수정 방향:** TTL 단축 검토, 호출량 모니터링, 가능하면 Vercel/Cloudflare 단 rate limit 추가.

### P1 — 프리뷰 URL 공개 노출 여부 미확인
- **근거:** `vercel.json` — `git.deploymentEnabled`가 `**`: false, `main`·`test`만 true라 다른 브랜치는 배포 안 됨(양호). 다만 test 프리뷰 URL이 기본 공개인지, Deployment Protection이 켜져 있는지는 레포에서 **미확인**. 프리뷰에도 `window.__smash` 디버그 콘솔(`src/main.js:266`, `shop.testCoins` 등)이 그대로 노출됨. 단 테스트 코인 버튼은 온라인일 때 숨김(`src/ui/dress.js:516`, `index.html:188`)이고, `testCoins`는 로컬 가짜 서버에서만 동작(`src/account.js:265-267`, `src/localServer.js:936`).
- **수정 방향:** Vercel Deployment Protection(비밀번호/Vercel 인증) 적용 여부 확인.

### P2 — SPA 폴백·404·보안 헤더 없음
- **근거:** `vercel.json`에 `rewrites` 없음, `redirects`는 `/until09 → /until09/` 하나뿐, `public/404.html` 없음. 멀티페이지 앱이라 직접 URL은 동작하지만 없는 경로는 Vercel 기본 404 페이지가 뜬다. 보안 헤더(CSP 등)도 없음.
- **수정 방향:** 필요 시 `public/404.html` 추가, CSP 등 헤더 검토.

### P2 — 빌드 게이트 부재 + Node 버전 미고정
- **근거:** `package.json` — `vite ^8.3.8`, `three ^0.187.0`, `engines`·`.nvmrc` 없음. `scripts/check.cjs:43-44`는 `vite build`를 돌리지만 `.github/workflows/check.yml` 머리말에 "실패해도 배포는 막지 않는다"고 명시 — Vercel 배포와 별개. Vercel 기본 Node 버전은 **미확인**(Vite 8은 Node ^20.19 || >=22.12 필요).
- **수정 방향:** Vercel 프로젝트 설정에서 Node 버전 고정, 빌드 실패 시 알림 경로 확보.

### 양호 — VITE_ 노출 범위
- 클라이언트에 들어가는 `VITE_` 변수는 Supabase URL + anon key뿐(`src/net.js:6-7`, `.env.example`). anon key는 공개용 설계라 문제없고, service_role 키 흔적 없음.

---

## 2. 성능·안정성

### P0 — WebGL 실패 시 앱 전체가 빈 화면으로 멈춤
- **근거:** `src/ui/state.js:6` — `export const world = createWorld($('c'))`가 모듈 최상위에서 try/catch 없이 실행. `src/scene.js:133`의 `new THREE.WebGLRenderer({canvas, antialias:true})`는 WebGL 미지원 시 예외를 던져 모듈 그래프 전체가 실패하고, `index.html:39-55`의 entry splash("광장 문을 여는 중…")가 그대로 남는다. `webglcontextlost`/`webglcontextrestored` 리스너는 레포 전체에 0건. 동일 패턴이 `src/games/fishing/page.js:29`, `src/games/bigfish/page.js:29`, `src/outfits-page.js:30`, `src/items.js:234`, `src/gachaShow.js:429`에도 있음.
- **수정 방향:** 렌더러 생성 전 `canvas.getContext('webgl2')` 프로브 + try/catch로 폴백 안내 화면 표시, `webglcontextlost` 시 "새로고침" 안내 추가.

### P0 — 전역 에러 핸들러 없음 (청크 로드 실패 시 무음 멈춤)
- **근거:** `window.onerror`·`unhandledrejection`이 레포 전체에 0건(발견된 `onerror`는 이미지 로드용 `src/ui/photoAlbum.js:22,32`뿐). 동적 import 실패 처리는 제각각: `src/main.js:91-93`(rank, warn만), `src/ui/login.js:59-60`(tutorial, warn), `src/ui/fishing.js:85`(상점, 토스트 있음 — 양호), `src/scene.js:170-176`(arenas, warn만), `src/account.js:10`(localServer, rethrow). 배포 직후 구 탭의 지연 로드 실패가 대표 시나리오.
- **수정 방향:** `window.onerror`/`unhandledrejection`에서 토스트 + 새로고침 유도, 청크 로드 실패 시 1회 재시도.

### P1 — Supabase/Realtime 장애 시 런타임 폴백 없음
- **근거:** `ONLINE`은 빌드 시점 env 유무만 본다(`src/net.js:8`). `localServer`는 env가 없을 때만 사용(`src/localServer.js:1`, `src/account.js:37`, `src/net.js:54`) — 운영 중 Supabase가 죽으면 로컬 폴백으로 전환되지 않는다. RPC 실패는 `{status:'error'}` 반환만(`src/account.js:41-44`, 재시도 없음). Realtime은 `CHANNEL_ERROR`·`TIMED_OUT` 시 토스트만 띄우고 재구독·백오프 없음(`src/net.js:273-275`, `joinSupabase`에 재시도 루프 없음). 경기 중 메시지는 WebRTC P2P가 부분 백업(`src/net.js:38-40,56-62`)이나 계정·로비·광장 presence는 Supabase 의존.
- **수정 방향:** RPC·채널 구독에 지수 백오프 재시도 + "다시 연결 중" UI, 장기 장애 시 읽기 전용 저하 모드 검토.

### P1 — 초기 번들이 큼 (정확한 빌드 크기 미확인)
- **근거:** `src` 4.6MB·181개 JS 파일, 소스 합계 약 3.1MB. `src/main.js:4-58`이 약 50개 모듈을 정적 import하고 `game.js`·`match.js`도 초기 번들에 포함. 동적 import는 rank/tutorial/updates/gacha/상점/arenas/localServer뿐. three는 별도 청크로 분리됨(`vite.config.js:38-40`, 양호). 정확한 압축 후 크기는 `node_modules`가 없고 빌드를 돌리지 않아 **미확인**(three 0.187 minified ESM은 통상 600~700KB대이나 실측 아님).
- **수정 방향:** 빌드 후 번들 분석으로 실측하고, fishing/bigfish/광장 서브게임의 추가 코드 스플리팅 검토.

### P2 — 썸네일 eager glob
- **근거:** `src/items.js:402` — `import.meta.glob('./thumbs/*.webp', {eager:true, query:'?no-inline'})`. `?no-inline` 덕에 파일이 JS에 인라인되지는 않으나 약 736KB 분량의 썸네일 URL 맵이 초기 JS에 포함됨(파일 자체는 사용 시에만 fetch되는 구조로 보임).
- **수정 방향:** 실측 후 필요 시 lazy glob으로 전환.

### P2 — `public/` 7.1MB 중 `until09`가 6.1MB
- **근거:** `public/until09` 6.1MB(오디오 4.7MB mp3 — `gaiden.mp3` 1.6MB, `lobby.mp3` 1.1MB 등, 구버전 `three.min.js` 590KB 중복, JS/CSS 약 1.4MB). `/until09` 방문 시에만 로드되나 배포 크기를 키운다. 캠퍼스 GLB는 총 644KB(최대 155KB)이고 `loadAsync` 캐시로 지연 로드됨(`src/campusModels.js:19`, 양호). 아레나 이미지 164KB.
- **수정 방향:** until09 오디오 압축·구 three 제거 검토(단 until09는 별도 게임이라 함부로 건드리지 말 것).

### P2 — 오프라인 대응 없음
- **근거:** manifest는 있으나(`public/manifest.webmanifest`, `display:standalone`), Service Worker 파일이 없음. `navigator.onLine`은 날씨용으로만 사용(`src/plazaSky.js:167`). `src/main.js:73-74`의 "테스트 모드" 배너는 env 부재 시에만 뜨고 실제 네트워크 단절과는 구분되지 않음.
- **수정 방향:** SW 프리캐시 또는 최소한 오프라인 안내 페이지, "네트워크 끊김"과 "테스트 모드" 구분 표시.

### 양호 — 성능 가드·오디오
- 픽셀 비율 최대 2(`src/plazaLook.js:33`), 그림자 2048→1024 liteGuard(`src/plazaLook.js:53-70`, `src/scene.js:150`), arenas 지연 로드(`src/scene.js:170-176`, idle 콜백 + 3초 타임아웃), 인트로 최대 대기 4.8/6.5초(`src/ui/entrySplash.js:26-31`). 오디오는 첫 pointerdown/keydown에 초기화하고 suspended면 resume(`src/main.js:63-65`, `src/audio.js:19`), `webkitAudioContext` 폴백 있음(`src/audio.js:22` 등). 낚시 화면은 `visibilitychange` 재개 처리 있음(`src/ui/fishing.js:250-254`).

---

## 3. 브라우저 호환

### P1 — 노치/세이프에어리어 미대응 (메인 페이지)
- **근거:** `index.html:5`·`bigfish.html:5` 등 어느 곳에도 `viewport-fit=cover` 없음(grep 0건). 세이프에어리어 처리는 낚시 모달류에만 있음(`src/games/fishing/shop.js:16`, `dex.js:112`, `board.js:61`, `src/games/cats/myCats.js:17` — `100dvh` + `env(safe-area-inset-*)`). 메인 캔버스는 `position:fixed; inset:0`(`src/styles/base.css:17`)이라 노치·Dynamic Island 영역 아래로 HUD가 들어갈 수 있음.
- **수정 방향:** `viewport-fit=cover` 추가 + HUD 상하단에 `env(safe-area-inset-*)` 패딩.

### P1 — 모바일 PvP 차단(설계상)은 있으나 줌 정책이 페이지마다 다름
- **근거:** 모바일 판정은 UA + `userAgentData.mobile` + `pointer:coarse` + 아이패드(MacIntel+터치)로(`src/ui/state.js:16-27`), 모바일은 PvP 자리 불가·광장/혼자하기/관전만 허용(`src/ui/state.js:24`). `index.html:5`는 줌 허용(`initial-scale=1.0`만)이나 `bigfish.html:5`·`fishing.html:5`는 `maximum-scale=1.0, user-scalable=no`로 줌 차단 — 접근성 측면에서 일관성 없음.
- **수정 방향:** 게임 조작에 지장이 없는 범위에서 줌 차단 해제 또는 `touch-action` 조작으로 대체.

### P2 — iOS/Safari 대응은 대체로 갖춰져 있으나 구형 Safari는 미검증
- **근거:** iOS 설치 안내(`src/ui/install.js:15-16,25-47`, `navigator.standalone` 포함), webkit 전체화면(`src/ui/fullscreen.js:12-13,29-30`), `-webkit-backdrop-filter` 병기 및 `@supports` 폴백(`src/styles/lobby.css:18`), `lite-glass` 저사양 모드(`src/styles/lobby.css:17`, `login.css:207`) — 단 `lite-glass` 활성화 조건은 **미확인**. `vite.config.js`에 `build.target`이 없어 Vite 8 기본값에 의존(구형 iOS Safari에서 파싱 실패 가능, **미확인**).
- **수정 방향:** `build.target` 명시 + iOS Safari 16/17 실기 테스트.

### P2 — 포인터/터치
- **근거:** 게임 입력은 `pointermove`/`pointerdown`(`src/game.js:115-116`, `src/plazaView.js:539-590`)으로 마우스·터치 통합. `touch-action:none`은 모바일 캔버스(`src/styles/hud.css:69`)와 bigfish/fishing 페이지(`bigfish.html:11`)에만 있고 데스크톱 캔버스에는 별도 규칙 없음 — 터치 노트북에서 스크롤·제스처 간섭 가능성은 낮으나 존재.
- **수정 방향:** 게임 캔버스에 `touch-action:none` 일괄 적용.

### 양호 — 폰트 로딩
- Jua는 `media="print" onload` 비차단 로딩 + noscript 폴백(`index.html:24-27`). 폰트 CDN 차단 시 시스템 폰트 폴백. `scripts/check.cjs:752`의 콘솔 에러 무시 목록에 `fonts.g`가 있어 이미 알려진 불안정 요소로 관리됨.

---

## 4. 법무·정책

### P0 — 개인정보처리방침·이용약관·문의처 전무
- **근거:** 전수 grep(`개인정보처리방침|이용약관|privacy|terms`, `문의|contact|mailto`, 이메일 주소 패턴) 결과 **0건**. `<footer>` 태그도 4개 HTML + `public/until09/index.html` 전부 없음. `docs/기획서.md` 목차(1.개요 ~ 11.업적·칭호)에도 법무·약관·개인정보 섹션 없음. `README.md`, `CLAUDE.md`에도 문의처 없음.
- **수정 방향:** `/privacy`, `/terms` 페이지 신설 + 모든 페이지 푸터에 링크·운영자 문의 이메일. 수집 항목은 실재하는 것만 명시해야 함 — 닉네임+4자리 PIN 계정(`supabase/01_accounts.sql:15-16`), 로그인 토큰 30일 보관(`docs/기획서.md:211`), Supabase Realtime·DB 저장 전적/코인, localStorage 설정값.

### P0 — 연령 제한·게임물 등급: 아무것도 없음 (미확인)
- **근거:** grep `14세|미성년|청소년|연령|만 14` → 유효 적중 0건(적중은 `language plpgsql`, `max-age=31536000` 등 오탐). 가입 시 연령 확인·생년월일 입력 없음(`src/account.js:27-28`, `supabase/01_accounts.sql:104-112`는 닉네임+PIN만 검사). grep `등급|심의|GRAC|전체이용가` → 적중은 전부 아이템 등급(일반/고급/전설)뿐.
- **수정 방향:** 게임물 등급 관련 내용은 레포·문서 어디에도 없어 **미확인** — 법적 등급 의무 여부는 본 감사에서 단정하지 않음. 별도 확인 필요. 연령 정책(가입 가능 연령, 보호자 동의 등)도 출시 전 결정해야 함.

### P0 — UGC(소원) 무방비 공개: 필터·신고·삭제 없음
- **근거:** 크리스마스 소원은 로그인 유저가 1~60자 자유 텍스트를 달고 손님 포함 전원에게 최신 200개가 노출됨(`supabase/79_xmas_wishes.sql:13-22` 테이블, `:49-79` list, `:88-119` save). `pingpong_xmas_wish_save` 검사는 길이(1~60자)·개행 제거뿐, **금칙어 검사 없음**. 신고/삭제 RPC 없음 — 있는 것은 공감 토글뿐(`:158-188` like). 프론트도 길이만 검사(`src/xmas/wishes.js:188-189,282-292`).
- **수정 방향:** 소원 저장 시 명예의 전당 금칙어 재사용 + 신고 버튼·신고 테이블·관리자 숨김(삭제) RPC 추가. 공개 전 검수 또는 신고 시 즉시 블라인드 중 하나를 정해야 함.

### P1 — 닉네임 금칙어는 명예의 전당에만, 본계정 닉네임은 무방비
- **근거(있는 것, 유일한 금칙어):** 명예의 전당 이름 검사 — 2~10자, 한글·영문·숫자·공백·`_.-`만, 24개 단어 차단(`시발, 씨발, ㅅㅂ, 병신, ㅂㅅ, 좆, 존나, 개새, 새끼, 미친놈, 미친년, 지랄, 닥쳐, 꺼져, 섹스, 보지, 자지, fuck, shit, bitch, sex, admin, 운영자, 관리자`). 서버 `supabase/54_commute_rank.sql:60-78`, 프론트 미러 `src/games/commute/rules.js:61-72`(`CM_BAD`, `cmFameName`). 서버·클라이언트 일치 확인됨.
- **근거(없는 것):** 본계정 닉네임은 길이 1~10자만 검사, 금칙어 없음 — 서버 `supabase/01_accounts.sql:106-112`, 클라이언트 `src/account.js:27`(`cleanNick`은 trim+10자 자르기만). 반려동물 이름도 문자종류·길이만 정리, 금칙어 없음(`src/games/commute/rules.js:44` `cmCleanName`).
- **수정 방향:** `pingpong_signup`에 명예의 전당과 같은 차단 로직 적용(단 기존 닉네임 소급 처리 방침 필요). 우회(유사 문자·공백 삽입)까지 막으려면 정규화 강화도 검토.

### P2 — 채팅: 자유 채팅 없음 (확인됨, 대응 불필요)
- **근거:** 자유 텍스트 채팅 기능 없음. `account.chat`은 전적 통계 객체일 뿐(`src/account.js:157-164` `chatMe`). 대인 커뮤니케이션은 이모트(미리 정해진 동작)뿐(`src/emotes.js`, `src/account.js:255-262`). 신고 대상이 될 자유 채팅 채널이 없으므로 채팅 모더레이션은 해당 없음.

### P2 — 쿠키·분석: 추적 도구 없음, 고지도 없음
- **근거:** grep `gtag|google-analytics|sentry|amplitude|mixpanel|plausible|umami|hotjar|clarity` → **0건**. `cookie` 적중은 전부 3D 쿠키 색상(`src/xmas/tables.js:152-153`, `src/paddles.js:1084-1094`)과 포춘쿠키 이모지뿐. `document.cookie` 사용 없음.
- **수정 방향:** 실제 저장소는 localStorage(설정·토큰·튜토리얼 기독 여부 등, `src/ui/login.js:65,121`, `src/volume.js:10` 등)와 Supabase DB. 서드파티 추적이 없다는 점은 방침문에 "분석 도구 미사용"으로 명시하면 되고, 쿠키 배너는 현 상태에선 불필요(단 추후 GA 등 도입 시 고지 추가).

---

## 5. 분석·모니터링

### P0 — 프로덕션 에러가 어디에도 기록되지 않음 (눈먼 운영)
- **근거:** `package.json` 의존성은 `@supabase/supabase-js ^2.119.0`, `pretendard`, `three`뿐. Sentry/`@vercel/analytics`/`@vercel/speed-insights`/PostHog/Mixpanel/GA 등 **없음**. `vercel.json`에도 Analytics/Speed Insights 설정 없음. `src/`, `api/`, 루트 HTML에서 `sentry|analytics|gtag|posthog|mixpanel` 검색 0건. `window.onerror`/`unhandledrejection`/전역 에러 핸들러 0건(`src/ui/photoAlbum.js:22,32`의 이미지 `onerror`만 있음). `src/` + `api/`에 `console.error` 0건, `console.warn` 17건. 에러가 콘솔에만 남고 서버로 안 감(`sendBeacon`/로그 전송 `fetch` 없음).
- **근거(에러 삼키기 패턴):** `src/account.js:38-44` — 모든 RPC를 감싸는 `call()`이 `catch` 후 `console.warn('[account]', fn, e)` + `{status:'error'}` 반환. `src/net.js:99-105` `loadTurn()`도 `.catch(() => {})`. 사용자는 "안 돼요"만 보고 운영자는 원인을 알 수 없음.
- **수정 방향:** Sentry(또는 동등품) + `window.onerror`/`unhandledrejection` 수집, `call()`에서 실패한 RPC명·status를 서버로 전송. 최소 P0는 에러 수집부터.

### P1 — 이용 통계/DAU/코인 장부가 없음 (운영 숫자 없음)
- **근거:** 코인 거래 장부(`coin_log`/`ledger`) 검색 0건, DAU/통계 테이블 0건. `supabase/`의 34개 테이블은 모두 게임 상태·기록용(`pingpong_players/sessions/matches/fish_log/commute_runs/bf_voyages` 등). 유일한 통계 수집은 별도 게임 until09용: `public/until09/js/stats-collect.js:63` `rpc('snap_player', …)` — 단 서버 SQL(`stats_v2.sql`)이 이 레포에 없음(아래 관리자 항목 참조).
- **수정 방향:** 일별 접속·판 수·코인 발행/소각을 집계하는 RPC+테이블(또는 Supabase Dashboard 의존 명시). 없으면 "얼마나 쓰이는지"를 답할 수 없음.

### P1 — Supabase 사용 패턴: 대체로 절제돼 있으나 동시접속·행 증가는 주시 필요
- **근거(양호):** Realtime `src/net.js:18` 클라이언트 `eventsPerSecond: 40`; `src/net.js:260-264` 경기 채널은 `broadcast {self:false, ack:false}` + presence. 공 위치를 매 프레임 보내지 않고 이벤트만 전송(`src/game.js:172,190,224` toss/swing, `:440` late 보고). Presence 쓰로틀링이 코드에 박혀 있음: `src/net.js:365` `TRACK_MIN = 4000`, `:379` 4초 간격 묶음, `:387-393` 5초 간격 heal, `src/ui/plaza.js:716-717` 15초마다 상태 재전송. 주석에 "12초 안에 6번째 track에서 CLOSED" 실측 기록 있음(`src/net.js:362-364`).
- **근거(주의):** 한 유저가 광장(`pingpong-plaza`) + 로비(`pingpong-lobby`) + 방(`pingpong-room-XXXX`) + 관중(`pingpong-watch-`) + 대어잡이(`pingpong-bigfish-`) 채널을 동시에 열 수 있음. 각 채널이 presence+broadcast라 동접자 증가 시 채널·메시지 수가 곱으로 늘어남. 수치 한도는 **미확인**. Bigfish 폴링: `src/games/bigfish/online.js:18` `HB = 2`초 heartbeat, `:166` 대기실 seats 2초마다, `:19` `ASK_EVERY = 2`초·최대 8회 재접속 시도, `src/games/bigfish/game.js:651` 연타(mash) 전송 0.5초 쓰로틀 — 합리적이나 방당 메시지량 감안 필요.
- **근거(RPC·행 증가):** 모든 DB 호출이 `src/account.js:38` `getClient().rpc(fn, args)` 단일 래퍼 경유, 서로 다른 `pingpong_*` 함수 약 60개. 액션당 1 RPC가 기본이고 배치·디바운스 없음(단 `ai_rally`는 서버 시간으로 횟수 제한). `src/account.js:359` 서버 시계 동기화용 `pingpong_now`도 있음. 행 증가(삭제·보관 정책 없음): 낚을 때마다 `supabase/82_xmas_fish.sql:175` `pingpong_fish_log` 1행, 출근할 때마다 `pingpong_commute_runs` 1행, 경기마다 `pingpong_matches`+`pingpong_match_players` 행, 대어잡이 `bf_voyages`/`bf_catches`. `supabase/` 내 `delete from`은 이사·되돌리기·가방 정리 등 개별 기능용뿐(`52/57/61/75/83`)이고 로그 테이블 정리·보관(Retention) SQL은 없음. DB 용량·행 수 한도는 **미확인**.
- **수정 방향:** 출시 전 Supabase 사용량 대시보드 기준선 측정(동접·채널·메시지·DB 크기), 로그 테이블 보관 정책 결정. 숫자 한도는 공식 문서로 확인 후 임계치 설정.

### P2 — Vercel 쪽 관측도 없음
- **근거:** `vercel.json`은 `git.deploymentEnabled`(`main`/`test`만), `/assets` 캐시, `/until09` 리다이렉트뿐. Analytics·Cron·로그 드레인 없음. 서버 함수는 `api/turn.js` 하나(Cloudflare TURN 자격증명 발급, TTL 4시간, 키는 환경변수)뿐.
- **수정 방향:** Vercel Analytics/Speed Insights 추가 여부 결정(무료 범위 **미확인**), `/api/turn` 실패율이라도 로그로 남기기.

---

## 6. SEO·공유

### P0 — robots.txt · sitemap.xml 없음
- **근거:** `public/robots.txt`, `public/sitemap.xml` 모두 없음(`find` 전수 확인). `vercel.json`에는 리다이렉트(`/until09`→`/until09/`)와 `/assets/` 캐시 헤더만 있음.
- **수정 방향:** `public/robots.txt` + `public/sitemap.xml` 추가(메인 `/`, `/until09/`만 포함).

### P0 — 시안 페이지 3개가 검색·공유에 그대로 노출됨 (1장 P1과 동일 사안의 SEO 측면)
- **근거:** `bigfish.html`, `fishing.html`, `outfits.html`은 Vite 빌드 입력이라 배포 후 공개 URL로 접근 가능(`vite.config.js` `input: main/bigfish/outfits/fishing`). 그런데 3개 모두 **description·OG·Twitter·favicon·canonical 전무**, 제목도 `🐋 다 같이 대어잡이 시안` / `낚시 손맛 시안` / `몸 꾸미기 시안`(`bigfish.html:5`, `fishing.html:5`, `outfits.html:5`) — "시안"이 검색 결과에 그대로 뜬다.
- **수정 방향:** 세 페이지에 `noindex, nofollow` 추가가 최우선. 정식 공개 페이지가 아니라면 빌드 입력에서 빼는 것도 검토.

### P1 — index.html 설명문 부실 + 태그 누락
- **근거:** `index.html:6-17` — title `준비하시고, 스매시!`, description `월척을 낚고, 복식을 하고, 출근길까지 !` — 19자 단편, 문장 미완성("~까지 !"로 끝남), 핵심어(3D 탁구·무료·온라인 1v1·마우스 조작) 없음. OG는 `og:type/url/title/description/image(1200×630 명시)`까지 있으나 `og:site_name`, `og:locale`, `twitter:title`, `twitter:description` 없음. `canonical` 없음. `og:url`/`og:image`가 `https://ready-smash.vercel.app/` 하드코딩 — 커스텀 도메인 전환 시 stale됨.
- **근거(좋은 점):** `public/og.jpg` 존재 — 1200×630 JPEG, 120,912 bytes(OG 권장 크기 충족). `public/manifest.webmanifest` 존재(한글 설명 `쉬는 시간 3D 탁구 · 광장 · 낚시`, 아이콘 192/512/maskable 실존 확인), `apple-touch-icon`, `theme-color #1F4E9C`, 파비콘은 인라인 🏓 SVG data URI(`index.html:18-24`).
- **수정 방향:** description을 "마우스 하나로 즐기는 3D 탁구 게임 — 혼자 벽치기, 온라인 1v1, 광장·낚시·출근길 미니게임" 식의 완결 문장(~100자)으로 교체하고 OG/Twitter description과 통일. `canonical`, `og:site_name`, `og:locale=ko_KR`, `twitter:title/description` 추가.

### P1 — public/until09/index.html: OG는 있으나 파비콘·매니페스트·canonical 없음
- **근거:** `public/until09/index.html:6-19` — description `출근길 60초를 버티세요. 지각하지 않도록 하세요`(어색한 명령형 2연속), OG 풀세트(`og:site_name`, `og:locale=ko_KR` 포함, `og:image`는 `public/until09/og-image.jpg` 1200×630, 74,774 bytes) 있으나 `twitter:title/description`, `canonical`, favicon/manifest/theme-color 링크 없음.
- **수정 방향:** description을 "60초 출근길 러닝 게임 — 장애물을 피하고 9시까지 출근하세요" 식으로 다듬고 favicon·`twitter:title/description`·`canonical` 추가.

### P2 — 공유용 스크린샷 없음
- **근거:** 공유 썸네일용 스크린샷 파일 없음. `public/arenas/*.jpg`는 게임 내 아레나 텍스처, `public/until09/js/15-screenshot.js`는 인게임 캡처 기능일 뿐. OG 이미지는 `og.jpg`/`og-image.jpg` 2종만 존재(둘 다 1200×630 확인됨).
- **수정 방향:** 실제 게임 화면 스크린샷 1~2장을 찍어 `og.jpg` 교체 여부 검토(현재 이미지가 일러스트인지 실화면인지 **미확인** — 파일 내용 미검증).

---

## 7. 백업·복구

### P0 — 백업·복구·롤백이 어디에도 없음
- **근거:** `README.md`·`CLAUDE.md`·`docs/dev/sql-to-run.md`·`docs/dev/cleanup.md`·`.github/workflows/check.yml`·`scripts/check.cjs`에서 `백업|복구|rollback|backup|복원|스냅샷|pg_dump` 검색 결과 **0건**. 덤프 스크립트, Supabase PITR/백업 문서, 되돌리기(down) 마이그레이션, 복구 절차서 모두 없음. DB는 수동 SQL Editor 붙여넣기 방식으로만 관리됨(`docs/dev/sql-to-run.md`).
- **수정 방향:** 출시 전 최소 (1) 정기 `pg_dump`/Supabase 백업 절차 문서화 + 복구 리허설, (2) 파괴적 SQL 실행 전 스냅샷 규칙. 백업 보관·복원 소요시간은 **미확인**.

### P0 — test와 main이 같은 Supabase DB를 씀 + 적용 상태 추적 없음
- **근거:** `docs/dev/sql-to-run.md` — "01~85 모두 실행 완료(79~85는 12/9 사용자 실행)". 적용 여부를 git 기록과 이 md 파일에만 의존하고, DB 안에 적용된 마이그레이션 목록 테이블은 없음. 누가·언제·어느 DB에 실행했는지 코드로 검증 불가. `src/net.js:14-15`는 테스트 배포에서 Realtime 채널명만 `pingpong-test-` 접두어로 분리할 뿐 DB는 분리되지 않음. `supabase/14_close_old.sql:1-2`·`33_close_old_finish.sql:1-2`도 "test를 main에 합친 뒤에 실행(먼저 하면 main 배포본 경기 기록이 안 남음)"이라고 명시 — 순서 실수 시 운영 장애 직결.
- **수정 방향:** 적용 이력 테이블(파일명+해시+실행일) 추가, 또는 Supabase 마이그레이션/CLI 방식으로 전환. 당장 어렵다면 `sql-to-run.md`에 "실행자·일시·DB" 기록란 추가.

### P1 — 재실행(멱등성): 대체로 안전하나 예외 1건 + 순서 함정 다수
- **근거(안전 확인):** `CREATE TABLE` 34건 전부 `IF NOT EXISTS`; `CREATE OR REPLACE FUNCTION` 251건(대소문자 무시 집계); 시드 `INSERT`(items/fish/ach 등)는 문장 끝 `ON CONFLICT`로 모두 멱등 — 스캔 결과 `ON CONFLICT` 없는 시드 INSERT 0건. 트리거는 `DROP IF EXISTS` 후 재생성(`supabase/12_ach_people.sql:36-37`, `64_fish_day_fix.sql:30-35`). 유일한 평문 `CREATE FUNCTION`인 `supabase/01_accounts.sql:45`도 `to_regprocedure` 검사 `DO` 블록(`:43-49`)으로 감싸져 있음. `docs/dev/sql-to-run.md`도 "모든 파일은 여러 번 실행해도 괜찮아요"라고 명시.
- **근거(예외):** `supabase/60_team_goal_approve.sql:9` — `alter table … add column approved …`에 `IF NOT EXISTS` 없음. 두 번째 실행 시 에러. (`check.cjs`가 파일을 두 번 실행하므로 이 파일은 CI에서 실패해야 함 — 실제 CI 결과는 **미확인**.)
- **근거(순서 함정 — 실패는 안 하지만 되돌림):** 같은 함수를 여러 파일이 재정의 — `pingpong_match_finish`는 13→18→19→24→27, `pingpong_ai_rally`는 18→19→76→77, `pingpong_commute_finish`는 77→83 등. "마지막 실행 파일이 이김" 구조라 낡은 파일 하나만 다시 실행하면 이후 수정이 사라진다. `scripts/check.cjs:215,250-254`도 19·21·24·26·27을 특정 순서로 다시 실행해 복원할 정도. `supabase/33_close_old_finish.sql:5-6` — "13·18·19·24·27을 다시 실행하면 옛 함수가 다시 열리니, 그 뒤에는 이 파일도 다시 실행" — 명시된 함정. 14도 동일 구조.
- **수정 방향:** (1) 60번에 `ADD COLUMN IF NOT EXISTS` 추가, (2) `sql-to-run.md`에 "단일 파일 재실행 금지, 전체 순서대로만" 경고 + 33/14 재실행 체크리스트, (3) 장기적으로 함수 재정의 대신 단일 정의 파일로 통합.

### P1 — 수동 토글(운영 실수 유발)
- **근거:** `docs/dev/sql-to-run.md` 전문 확인 — 파일 전체가 짧은 목록. "실행할 것: (없음)", "실행 완료: 01~85", "새 SQL 다음 번호는 86". 연말 오픈·종료 시 수동 실행 항목이 주석 해제 방식으로만 존재: `81` 맨 아래 `update pingpong_items set on_sale = true where pool='xmas'`(종료 시 `false`로), `84`의 `update pingpong_xmas_config set value='true' where key='advent_on'` + 종료 후 `delete from pingpong_xmas_checkin`(오픈 전 출석 기록 삭제 필수), 보상 배정 `wish_reward_item_id`·`advent_reward_5/10`은 "지금은 모두 비어 있음". 참고 SQL로 팀 목표 승인·감정표현 판매 되돌리기·옛 09시 기록 이관(`until09-export.sql`)도 수동.
- **수정 방향:** 오픈/종료 체크리스트를 날짜·담당·확인란 포함 문서로 분리하고, `delete checkin` 같은 파괴적 단계는 실행 전 백업(P0)과 묶기.

### P2 — `scripts/check.cjs`와 CI는 검증용이지 복구가 아님
- **근거:** `scripts/check.cjs` 헤더(`:1-12`) — 빌드 + "빈 DB에 01부터 차례로 두 번 실행" + anon 권한 기능 확인 + 브라우저 점검. `sqlCheck`(`:70`~)는 `CHECK_PG` 환경변수 또는 로컬 `su postgres`로 일회용 DB `smash_check`를 만들고(`:74-75`), 01~85를 2라운드 실행(`:83-86`), anon 역할로 가입·로그인·상점·뽑기·랭킹을 확인한 뒤 마지막에 DB를 **삭제**(`:1425` `drop database if exists smash_check`). 즉 검증용 DB는 휘발성이고 운영 DB 백업이 아님. Postgres가 없으면 SQL 점검은 건너뜀(`--no-sql` 또는 자동 skip).
- **근거:** `.github/workflows/check.yml` — `test`/`main` push·PR 시 `postgres:16` 서비스 + `npm ci` + Playwright + `npm run check`(타임아웃 20분). 단 파일 내 주석대로 "배포(Vercel)와는 따로라 실패해도 배포는 막지 않는다" — 체크 실패가 배포를 막지 않음.
- **근거:** `supabase/until09-export.sql`(49줄) — 01~85 순서에 포함되지 않음(`check.cjs`는 `^\d+_.*\.sql$`만 읽음). 옛 09시 Supabase(`hfqolkpghockqytdjjfn`)에서 실행해 결과를 복사 → 탁구 DB에 붙여넣는 이관용으로, `pg_temp.smash_snap()` 임시 함수만 만들고 원본 표는 안 바꿈. 복사 글에 기기 ID가 포함된다는 경고 있음. 이것도 백업이 아님.
- **수정 방향:** 체크 실패 시 배포 차단 여부를 출시 전에 결정(지금은 차단 안 함). `check.cjs`의 2회 실행 검증을 살리려면 60번 파일(P1)부터 고쳐야 함.

---

## 8. 관리자 프로그램·보안 — 출시 관련 교차 확인 (상세는 별도 조사 참조)

### P1 — 정정: 메인 게임에는 admin이 없고, until09 admin은 서버 SQL이 레포에 없음
- **근거:** 메인 게임(`src/`·`index.html`·`bigfish.html`·`api/`)에서 `admin` 검색 — 욕설 차단 목록(`src/games/commute/rules.js:62`, `supabase/54_commute_rank.sql:69`의 `'admin','운영자','관리자'` 금칙어)만 있음. **메인용 admin 화면·RPC 없음** — 기존 파악과 일치.
- **근거:** 단 until09 서브게임에는 admin 화면이 있음: `public/until09/js/04-admin.js` — 비밀 입구(로비 제목 3초 안에 7번 탭, `:6-20`), `sessionStorage`에 `adminKey` 저장(`:33,60`), `rpc('admin_stats', {p_key, p_days})`(`:59`), `public/until09/js/admin-explore.js:24` `rpc('admin_runs', …)`. 그런데 `admin_stats`·`admin_runs`·`admin_config`·`stats_v2.sql`·`anticheat_stats.sql`을 `supabase/`·`docs/` 전체에서 검색해도 **정의가 없음**. `04-admin.js:54` 스스로 "서버에 stats_v2.sql을 아직 실행하지 않았어요"라는 오류 문구를 갖고 있음. 즉 until09 admin 프론트엔드는 있으나 백엔드 SQL이 이 레포에 없어 동작하지 않는(또는 별도 관리되는 — **미확인**) 상태.
- **수정 방향:** until09 admin용 SQL을 레포에 포함시키거나, 포함하지 않기로 했다면 admin 프론트엔드·`stats-collect.js:63`의 `snap_player` 호출을 정리. 메인 게임용 admin(밸런스·통계)은 여전히 없음 — 별도 과제로 추진 필요. (상세: `~/workspace/ready-smash-admin-investigation.md (저장소에 포함되지 않은 별도 작업 파일)` 6~7장)

### 보안 자세 요약 (grep으로 확인된 것만)
- RLS: `enable row level security` 34건, `create policy` **0건** — 정책이 없는 "잠금" 방식. 다수 테이블에 "정책 없음 = anon은 직접 못 읽고 못 씀" 주석(`supabase/51_commute_coins.sql:25`, `52:29`, `54:39`, `55:18`, `56:24`, `57:33` 등) + `revoke all … from anon, authenticated`(예: `supabase/01_accounts.sql:33-34`, `13_match_check.sql:38-40`).
- 모든 게임 로직은 `SECURITY DEFINER` RPC 경유(해당 문구 181건), `grant execute … to anon, authenticated`로 함수 단위 개방, `set search_path = public, extensions` 지정. 구조상 의도된 설계로 보임.
- 운영자용 수동 확인 쿼리는 주석으로만 존재: `supabase/13_match_check.sql` 말미(패작·disputed 경기 조회 3종), `18_security.sql` 말미(최장 랠리 이상자 조회) — 실행 UI·자동화 없음. `disputed` 플래그는 표시만 하고 자동 조치 없음(`13_match_check.sql`의 "운영자 확인용").
- **수정 방향:** RLS "정책 없음"이 의도된 것임을 문서화하고 `check.cjs`의 anon 직접 읽기 차단 테스트를 유지. disputed/이상자 확인은 admin(P1)과 함께 묶어 처리.

---

## 9. 출시 전 체크리스트 (우선순위 순)

### P0 — 출시 전 반드시
1. `VITE_VERCEL_ENV` 대시보드 등록 여부 확인 및 `IS_TEST` 실동작 검증 (1장 P0)
2. WebGL 미지원·전역 에러 시 안내 화면 + `window.onerror`/`unhandledrejection` (2장 P0)
3. Supabase 백업 절차 문서화 + 복구 리허설 1회, 파괴적 SQL 전 스냅샷 규칙 (7장 P0)
4. 에러 추적(Sentry 등) 도입 (5장 P0)
5. 개인정보처리방침·이용약관·문의처 페이지 + 푸터 링크 (4장 P0)
6. 연령 정책 + 게임물 등급 별도 확인 (4장 P0 — 의무 여부는 본 감사에서 단정하지 않음)
7. 소원 UGC 금칙어·신고·삭제 (4장 P0)
8. 시안 3페이지 noindex(또는 빌드 입력에서 제외) + `robots.txt`·`sitemap.xml` (1·6장 P0)
9. `60_team_goal_approve.sql`에 `IF NOT EXISTS` 추가 + "단일 파일 재실행 금지" 규칙 문서화 (7장 P1이나, 재실행 시 CI·운영이 깨지는 지점이라 P0에 준해 처리 권장)

### P1 — 출시 전 가급적
10. `index.html`·`*.html` 캐시 헤더 명시, `/api/turn` 남용 대책, 프리뷰 Deployment Protection 확인 (1장)
11. Supabase/Realtime 장애 시 재시도·재연결 UI, 번들 실측 후 코드 스플리팅 검토 (2장)
12. 노치 세이프에어리어 대응, 줌 정책 통일, `build.target` 명시 + iOS 실기 테스트 (3장)
13. 본계정 닉네임 금칙어 적용, index/until09 메타·OG 보완 (4·6장)
14. DAU·코인 장부·통계 RPC, until09 admin SQL 레포 포함 여부 결정, 수동 오픈·종료 체크리스트 문서화 (5·7·8장)
15. CI 실패 시 배포 차단 여부 결정 (7장 P2)

### P2 — 출시 후 순차
16. `public/404.html`, 보안 헤더(CSP), Vercel Analytics 여부, 오프라인 안내, 썸네일 lazy glob, until09 에셋 정리, 공유 스크린샷 교체 검토
17. 로그 테이블 보관(Retention) 정책, Supabase 사용량 기준선·임계치 설정 (수치 한도는 공식 문서 확인 후)

## 미확인 사항 목록 (후속 확인 필요)
- Vercel 대시보드: `VITE_VERCEL_ENV` 등록 여부, Deployment Protection, Node 버전, env 스코프(preview/prod 동일 Supabase 프로젝트인지), 실제 `index.html` 캐시 헤더
- Supabase/Vercel 무료 플랜의 모든 수치 한도(동접·메시지·DB 용량·함수 호출 등)
- 빌드 후 번들 크기·청크 구성, Pretendard 폰트 파일 실측 크기
- `lite-glass` 활성화 조건, `make-thumbs`/`check`가 `outfits.html`·`fishing.html` 빌드 입력을 필요로 하는지
- 게임물 등급 의무 여부, `og.jpg`/`og-image.jpg`의 실제 이미지 내용(크기만 확인), 커스텀 도메인 사용 계획
- 60번 파일의 실제 CI 실패 여부, until09 admin SQL의 별도 보관 여부
- `supabase/` 34개 테이블 수 기준: `enable row level security` 34건과 테이블 수 일치 여부는 별도 확인 안 함(테이블 수는 자식 감사 기준)

## 부록: 확인한 주요 파일
- `vercel.json`, `vite.config.js`, `package.json`, `.env.example`, `api/turn.js`, `.github/workflows/check.yml`
- `index.html`, `bigfish.html`, `fishing.html`, `outfits.html`, `public/manifest.webmanifest`, `public/og.jpg`, `public/until09/index.html`
- `src/net.js`, `src/main.js`, `src/account.js`, `src/localServer.js`, `src/scene.js`, `src/ui/state.js`, `src/items.js`, `src/xmas/wishes.js`, `src/games/commute/rules.js`, `src/games/bigfish/online.js`
- `supabase/01_accounts.sql`, `13_match_check.sql`, `14_close_old.sql`, `18_security.sql`, `33_close_old_finish.sql`, `54_commute_rank.sql`, `60_team_goal_approve.sql`, `79_xmas_wishes.sql`, `81_xmas_gacha.sql`, `82_xmas_fish.sql`, `84_xmas_advent.sql`, `until09-export.sql`
- `docs/dev/sql-to-run.md`, `docs/기획서.md`, `scripts/check.cjs`, `public/until09/js/04-admin.js`, `public/until09/js/admin-explore.js`, `public/until09/js/stats-collect.js`
