# 🧹 옛 모양 찾아 바꾸기 — '조용한 모양'이 아직 안 들어간 곳 (12/25 사용자 요청)

> 사용자(12/25): "파란 열쇠 화면을 포함해서, 아직 옛날 방식이 곳곳에 너무 많이 보여. 특히 **물건 상호작용 때 뜨는 작은 박스(문 열기 E)**, **플레이어 닉네임·칭호** 등등. 한번 시간 들여서 찾아봐야 할 것 같아."
> 모양 기준 = `design.md` 0장. 다 끝나면 이 문서는 지우고 결과만 `design.md` 4장에 남긴다.

## 1. 새 대화에 붙여 넣을 프롬프트
```
게임 화면을 '조용한 모양'(짙은 보라 + 크림색 + 고운바탕)으로 바꾸는 중인데, 아직 옛날 모양이 곳곳에 남아 있어.
특히 물건 상호작용할 때 뜨는 작은 박스(문 열기 E), 플레이어 닉네임, 칭호, 집에서 광장으로 갈 때 나오는 파란 열쇠 화면이 눈에 띄어.
시간을 들여서 남은 곳을 전부 찾아 새 모양으로 바꿔 줘.

먼저 docs/dev/quiet-sweep.md 와 docs/dev/design.md 0장을 읽고, quiet-sweep.md 3장 순서대로 진행해.
- 0단계: 게임을 실제로 켜서 화면마다 찍어 보고 2장 목록에 빠진 곳을 더 찾은 뒤, 한눈에 보이는 목록을 보여 줘.
- 닉네임·칭호·상호작용 박스·열쇠 화면은 바로 만들지 말고, 진짜 게임 화면 위에 얹은 시안을 2~3개씩 스크린샷으로 보여 줘. 내가 고를게.
- 단계마다 test에 올리고 멈춰서 내가 테스트하게 해 줘.
- 로그인 화면은 다른 대화에서 하고 있으니 건드리지 마. 휴대폰도 제외(PC만).
```

## 2. 지금까지 찾은 곳 (코드만 보고 찾음 — 화면으로는 아직 확인 안 함)
### ㉮ 3D 위에 떠 있는 것 (그림판에 직접 그려서 CSS로는 안 바뀜 — 그래서 빠졌음)
| 무엇 | 지금 | 코드 |
|---|---|---|
| **닉네임** | Jua + 알약(나 = 노랑, 남 = 회색), '손님' 표시 | `src/scene.js` `drawTag`·`drawGuestName` — 광장·경기·마을·집·관중석·대어잡이가 **모두 이 함수** |
| **칭호** | Jua + 남색 알약, 금빛 [드림팀], 눈 내리는 '퇴근 완료했습니다' | `src/scene.js` `drawTag`(기본·`gold`)·`drawLastPill`. 창 안의 칭호는 `plaza.css .tpill`, 꾸미기 칭호 탭 |
| 채팅·응원 말풍선 | 흰 알약 + Jua | `src/crowd.js` `bubble()`(광장 `plazaView.js say`도 이것) |
| 김제빵·장소 말풍선 | Jua, 빵색 테두리 | `src/plazaView.js` `spotBubble()` |
| 마을 아이·점원 말풍선 | 파란 테두리 + Jua | `src/games/village/kid.js` `talkBubble()`(`clerk.js`도 확인) |
| 가구점 가구 이름·값 | 확인 필요 | `src/games/village/store.js` '이름표' |
| '🚗 n명 출근 중' | 알약 | `src/games/commute/plazaCommute.js` `makeSign()` |
| 고양이 말풍선·야옹 | 확인 필요 | `src/games/cats/plazaCats.js`·`models.js`·`matchCat.js` |
| 푸드트럭·시계탑 등 물건 위 표시 | 확인 필요 | `src/games/props/models.js`·`clockBakery.js` |
| 탁구대·배·09시 위 안내판 | 눈꽃 판(흰 바탕) | `src/plazaSigns.js` — ⚠️ 사용자 확정(12/13), 4장 |

### ㉯ 상호작용 안내 (문 열기 E)
- 집·마을 `.hm-near`: 글 = `src/games/home/plazaHome.js` `NEAR_TXT`·`doorInfo`·`sledInfo`·`snowInfo`·`trainInfo`(글마다 이모지, `<kbd>E</kbd>`), 모양 = `home.css` 303·323·332줄. **마을(`.outside`)만** `quietWin.css` 345~347줄에서 크림색 상자로 바뀌었고, 사용자는 그것도 옛 모양으로 느낌 → 상자 없이 글자 + 작은 E를 1순위로.
- 같이 뜨는 것: `.hm-dance`(춤)·`.hm-car`(차, 속도 `.hmc-kmh`·`.hmc-pal`)·`.hm-snow`(눈사람)·`.hm-fight`·`.vs-gauge`(눈싸움)·`.hm-ride`(같이 타기)·`.hml-me`.
- 광장: 같이 타기 `.pz-ride`(`village/rideAsk.js`), 자리 화살표 `.pz-pinarrow`, `#prop-pop`(푸드트럭·자판기 카드), 망원경 `#scope-view`(`props/sights.js`), 경기 관전 판 `.pz-bub`(`plazaBubble.js`).

### ㉰ 화면을 덮는 연출
- **금 열쇠 화면**(파란 바탕 + 금 자물쇠): `home.css` 25~70줄 `.hm-key`·`.hk-*`, `plazaHome.js` `keyShut`·`keyStep`·`keyOpen`·`keyClose`. 새 접속 화면(`entry.md`)의 2안 집 그림(선으로 그린 집, 문이 열림)과 짝을 맞추는 안을 넣기.
- 차로 건널 때 안개 글자 `.hs-cap`(알약 + Jua), 건너뛰기 `#trip-skip`: `home.css`, `village/stormScreen.js`.
- 빠른 매치 3·2·1 `#rm`(유리 알약, `ui/randomMatch.js`) · 09시 '지각이다!' `.lc-say` · 집 산 순간 `.kcut`(`home/keyCut.js`) · 고양이 데려오기 `.hcut`(`cats/homeCut.js`) · 소원 연출 `#xw-cut`(`xmas.css`).

### ㉱ 창 안에 남은 조각 (Jua·유리·알약)
- 사진 찍기·앨범·네컷 전체 `photo.css`(`.pc-*`·`.pa-*`·`.fc-*`) — 큰 덩어리
- 횟집 `fishing/shop.js`(Jua 숫자) · 가방 `bag.js` · 도감 `dex.js` · 박자 맞추기 `syncCal.js` · 낚시 게시판 `board.js`
- 가구점 `furnShop.js`·부동산 `realEstate.js`의 '한정·보유' 딱지 · 대어잡이 선원 판 `plazaCrew.js` · 도장판 `ui/anniv.js` · 선물·소원 창 `xmas.css`
- 그래픽 오류 안내 `ui/crash.js` · 인터넷 끊김 `offline.js` · 공지 띠 `notice.js` · 빠른 이동 `cmdPalette.js` · 새 버전 안내 `frameGuard.js`
- 옛 뽑기 `gachaShow.css`는 `?gacha=old`에서만 나오므로 제외.

### 0단계에서 더 찾는 법
코드 찾기: `Jua` · `backdrop-filter` · `border-radius: 999px` · 캔버스 `roundRect`/`.font =` · 화면 글자의 이모지(`src/emojiIcons.js`가 선 아이콘으로 바꾸는 곳 포함).
화면으로 찾기(이쪽이 중요): `npm run build` 뒤 미리보기에서 `?debug=1&lite=1&intro=0`으로 광장·낚시터·항구·서쪽 섬·마을·가구점·호수·집 안·꾸미기·차 타기·눈싸움·경기(시작~결과)·관전·사진 찍기를 돌며 한 장씩. 집에서 시작 = `?start=home`. 페이지 안에서 보이는 요소의 계산된 글꼴·흐림·둥글기를 훑으면 빠진 것을 빨리 찾음.

## 3. 순서 (단계마다 test에 올리고 멈춤)
0. 화면을 돌며 찾기 → 2장 목록 채우기 → 사용자에게 보여 주기
1. **닉네임·칭호·말풍선**(㉮) — 시안 고르기 → 만들기
2. **상호작용 안내**(㉯) — 시안 고르기 → 만들기
3. **열쇠 화면과 덮는 연출**(㉰) — 시안 고르기 → 만들기
4. 창 안에 남은 조각(㉱) — 0장 표대로 바로 바꾸기

## 4. 지킬 것
- **건드리지 않기**: 로그인 화면(다른 대화에서 작업 중) · 휴대폰 화면 · `?hud=old`(비교용 예전 모양 그대로 나와야 함).
- **먼저 사용자에게 묻기**(예전에 확정한 모양): 금빛 칭호 [드림팀](`accounts.md` 104줄 근처) · 칭호 '퇴근 완료했습니다' · 안내판 눈꽃(`design.md` 6-4) · 열쇠가 돌아가는 연출 자체를 없앨지, 색만 바꿀지(`home.md` '들어가기 화면') · (따로 만든 페이지: 09시·필기 노트는 그대로 두기로 정함 12/25 · 대어잡이는 끝남 `design.md` 4-6).
- **그대로 두기**: 스매시 연출·전설 컷신 글자, 감정표현 글자, 옷·탁구채·간판처럼 **물건에 그려진 글자**, 등급 색, 팀 색.
- 이름표는 다음 사람 노랑(2대2)처럼 **뜻이 있는 색**이 있음(`modes.md`) → 새 모양에서도 구별되게. 밝은 눈밭·밤 광장 둘 다에서 읽히는지, 멀리서(16m) 읽히는지 확인.
- 캔버스 글꼴은 다 받은 뒤 그려야 함(`document.fonts.load`) — 안 그러면 첫 이름표가 기본 글꼴로 남음. 이름표는 사람마다 한 장이라 매 프레임 다시 그리지 않기.
- 확인 크기 1600×900 · 1366×640.
