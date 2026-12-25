# 🚗 09시 — 옮겨 붙이기·광장 주차장·만든 사람 (자세히)

> `commute.md`에서 나눈 자세한 부분. 요약·남은 일·안 하기로 한 것은 `commute.md`. **장 번호는 그대로**. 지금 모습만 적고, 바뀌면 그 자리를 고쳐 쓴다.

## 2. 지금 모습 (1단계)
- 파일: `public/until09/` = until09_new의 `index.html`·`css/`·`js/`(`js/lib/three.min.js` r128 포함)·`audio/`·`og-image.jpg` **그대로 복사**(README·git 기록은 원래 저장소에). Vite가 손대지 않는 `public/`이라 빌드 때 그대로 `dist/until09/`로 감.
- 주소: **`/until09/`**(끝 `/` 꼭 — 파일들이 상대 주소라서). `/until09`로 오면 `/until09/`로 보냄: 배포는 `vercel.json` `redirects`, 개발 서버는 `vite.config.js`의 `until09Dev`.
- 원래 파일에서 고친 곳(이것만):
  - `index.html` 링크 미리보기(`og:url`·`og:image`) → `https://ready-smash.vercel.app/until09/…`
  - 로비 '"준비하시고, 스매시!" 플레이 ↗'(새 탭, 옛 주소) → **'← 🏓 광장으로'**(같은 탭, `/`) — 12/2 사용자 확정(A안): 왼쪽 위 코인 알약 아래 탁구 주황 통통 버튼(`index.html .lb-back` + `css/game.css`), 그만큼 제목(`.lb-logo`)을 아래로.
  - 로비 제목 아래 만든 사람 알약·🏓 닉네임 알약(`#smashWho`)은 **12/2 사용자 요청으로 지움**.
- 광장 왼쪽 아래 '"09시까지 출근하세요" 플레이' 바로가기는 **12/1 사용자 요청으로 지움** — 입구는 주차 빌딩 하나(옥상 간판 '▶ 누르면 바로 출발!' + 처음 한 번 빛나는 화살표, `plaza.md` 10-2장).
- (1단계 때는 랭킹·명예의 전당·통계가 09시 Supabase 서버(`hfqolkpghockqytdjjfn`)로 갔음 → 2-4부터 탁구 서버, 옛 서버는 관리자 화면만 — 6장)
- 브라우저 저장 칸(탁구와 안 겹침 — 탁구는 `smash-…` 등): `localStorage` `racingGameData`(크레딧·차·반려동물·기록 전부)·`racingMuted`·`racingHiMode`, `sessionStorage` `racingChallenge`·`adminKey`.
- 카톡 도전장·기록 카드 주소는 `location`에서 만들어서 저절로 `…/until09/`가 됨.
- 점검(11/29, Playwright): PC·휴대폰(iPhone 13 흉내) 둘 다 오류 없이 로비 → 출발 → 주행. 휴대폰 ◀ ▶ JUMP 버튼 보임(스킬 버튼은 타임 컨트롤러 차일 때만 — 원래 그대로).

## 3. 광장 주차장 (사용자 확정 11/29: 2층 주차 빌딩 · 같은 화면에서 열기 · **재건축 ④** = 사용자가 준 레퍼런스 그림대로)
- 모습(④ `rebuilt()`, 11/29 사용자 '이대로 좋아'): 옅은 콘크리트 **3단 데크**(1층·2층·옥상) — 바닥판 + 가장자리 잔디·낮은 폴리곤 덤불(꼭짓점 흔든 상자·둥근 나무), 사각 기둥 6개(옥상 위로 솟고 모자), 두꺼운 테두리 보, 가는 난간 3줄, 노란 연석, 흰 T자 주차선, 노란 차 멈춤 턱, 1층·2층·옥상에 09시 차 5종(`src/arena-cars.js`, 1층은 광장에서 보이게 앞쪽 칸), 2층 앞 보에 작은 '🚗 09시 주차 빌딩' 띠, 앞 모서리 회색 정산소 + 빨강·흰 차단기, 입구 왼쪽 **만든 사람 판**(HINT 2조 6명). 건물 12 × 8.5m, 층 높이 2.9m.
  - **경사로 두 칸을 북쪽 안에 나란히**(11/29 사용자: 예전엔 X자로 엇갈려 못 올라감): 바깥 칸 = 1층 → 2층, 안쪽 칸 = 2층 → 옥상. 둘 다 뒤(바다)에서 앞(광장)으로 오르고, 그 층 판은 경사로 칸만 비워 앞쪽 띠에 딱 닿음. 노란 테두리·흰 화살표, 구멍 옆 낮은 벽. 뒤쪽은 건물이 바닥판 끝까지라 덤불 없음.
- 자리: `src/campusLayout.js` `PARKING`(가운데 x −28.6, z 25, 16 × 11.5m, 앞 = 동쪽) — 광장 서쪽 밖 풀밭, 축구장 남쪽·바다 앞. 광장 걷는 곳(x ≥ −21.5) 밖이라 막는 칸은 없음. 탁구대 1·3번 관전 원(6m) 밖. 그 자리 서쪽 소나무는 `campusBuild.js`에서 뺌.
- 그리기: `src/games/commute/parkingLot.js` `buildParkingLot()` → `campusBuild.js buildCampus`가 넣음. 카메라 막기 `arena-plaza.js camBlocks` 한 줄.
- 누르기: `arena-plaza.js PLAZA.spots`의 `parking`(주차장 전체 상자) → `src/games/commute/plazaCommute.js` `registerAddon({ id: 'commute', key: 'cm', … })` → 정산소 앞(`PARKING.gate`)까지 걸어가서 🎬 '지각이다!' 연출 약 2.4초(`cutscene.md` 4-4장) → **같은 화면에 덮개(iframe `/until09/`)**. 광장 페이지는 안 떠남(11/29 사용자 요청: 돌아오면 주차장 앞 · 다른 사람에게 '하는 중' 보이기).
  - 덮개가 있는 동안 `body.cover-on` → `main.js`가 광장 3D를 쉼(뽑기 연출 `gacha-on`과 같은 방식). 광장 채널은 그대로.
  - 돌아오기: 09시 로비 '🏓 광장으로 돌아가기'가 iframe 안이면 `postMessage({ smash: 'until09-back' })` → 덮개 걷기 → **주차장 앞 그 자리**. (`/until09/`를 따로 열었을 때는 그냥 `/`로 감)
  - **남들에게 보이기**: 내 상태 칸 **`cm`**(1 = 출근 중, ⚠️ 이름 바꾸지 않기). 다른 사람 화면엔 주차 빌딩 입구 위 말풍선 **'🚗 n명 출근 중!'**(n > 0일 때만, 멀리서도 같은 크기, 건물에 안 가려짐). 하는 사람의 캐릭터는 정산소 앞에 서 있음.
  - 로그인 화면 링크로 바로 연 사람(광장 밖)은 숫자에 안 들어감.
  - 11/29 사용자 미리보기 확인: 돌아오면 주차장 앞 · '🚗 n명 출근 중!' 정상.
- 시안 페이지 `parking.html`(`parkingPage.js`)은 비교용으로 남김(`?look=open|under|garage|deck&cam=plaza|near|top|iso|ramp|side`, 기본 `deck` = ④).
- 디버그 `window.__smash.commute`(`go`·`open`·`close`·`playing`·`signN`).

## 5. 만든 사람 이름 (사용자 확정 11/29, 12/2 로비 알약 지움 → 한 곳)
- 주차 빌딩 입구 왼쪽 만든 사람 판. (09시 로비 제목 아래 알약은 12/2 사용자 요청으로 뺌 · 📢 업데이트 내역 카드는 11/29에 뺌)
