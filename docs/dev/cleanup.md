# 코드 정리(리팩터링) 순서표

> 11/27 정리: 끝난 1~6·12번은 한 줄로 줄임(자세한 건 git 기록). 남은 7~11번만 자세히.
> **12/3 사용자: 10번까지 하고 잠깐 대기.** 남은 7·8·9번은 사용자가 하라고 할 때(순서도 사용자가).
> 고칠 때는 **항목 하나마다 새 대화**, 고친 뒤 빌드 + 바꾼 부분만 짧게 확인 → test → 사용자 테스트. 끝나면 표에 ✓.

**지킬 것(모든 항목 공통)**: 판정·물리 결과(`physics.js`·`match.js`), 네트워크 메시지 모양, 서버 SQL 규칙은 그대로. 게임이 **겉으로 똑같이** 동작해야 함(속만 바꾸는 일).
아이템 모양 파일(`outfits.js`·`hats.js`·`items.js`·`tables-*.js`)은 길어도 괜찮음(아이템 하나 = 함수 하나).

## 순서표
| 순서 | 할 일 | 좋아지는 정도 | 고장 위험 | 진행 |
|---|---|---|---|---|
| 1 | 안 쓰는 큰 파일 지우기 | 중간 | 거의 없음 | ✓ |
| 2 | 안 쓰는 작은 코드 지우기 | 작음 | 거의 없음 | ✓ |
| 3 | 옛 관전 화면 카메라 지우기 | 중간 | 낮음 | ✓ |
| 4 | 반복되는 도우미 함수를 `src/util.js` 한곳에 | 중간 | 낮음 | ✓ |
| 5 | 로컬 가짜 서버를 `src/localServer.js`로 떼기 | 중간 | 낮음 | ✓ |
| 6 | 안 쓰는 CSS(옛 화면 꾸밈) 지우기 | 중간 | 낮음~중간 | ✓ |
| 12 | 광장 '콘텐츠 콘센트'(`ui/plazaAddons.js`) — 낚시·고양이를 `registerAddon`으로 | 큼 | 중간 | ✓ (12-1·12-2) |
| 7 | 탁구채 모양을 `items.js`에서 떼기 | 중간 | 낮음~중간 | |
| 8 | 헷갈리는 파일 이름 바꾸기 | 중간 | 낮음 | |
| 9 | 옛 로비 카메라 정리 (`main.js`) | 중간 | 중간 | |
| 10 | 광장 화면 파일(`ui/plaza.js`) 나누기 | 큼 | 중간 | ✓ 10-1·10-2·10-3 (12/3 test) |
| 11 | (나중에) `game.js` 공 소식 처리 나누기 | 중간 | 중간~높음 | |

## 7. 탁구채 모양을 `items.js`에서 떼기
- **무엇**: `src/items.js`(1,406줄)에 ① 아이템 목록 ② 탁구채 3D 모양(약 940줄) ③ 목록 그림 그리기가 같이 있어요.
  머리(`hats.js`)·몸(`outfits.js`)·공(`balls.js`)은 이미 따로 있는데 탁구채만 섞여 있어요.
- 할 일: 탁구채 모양(`PADDLE_MODELS`·`makePaddle`과 그 도우미)을 `src/paddles.js`로 옮기기(내용 그대로).
- **좋아지는 정도**: 중간. 아이템 목록을 고칠 때 1,400줄 대신 400줄만 보면 돼요.
- **고장 위험**: 낮음~중간(옮기는 양이 많음). `npm run thumbs` 그림 비교 + 꾸미기에서 탁구채 몇 개 보기.
- **크기**: 큰 덩어리 이동.

## 8. 헷갈리는 파일 이름 바꾸기
- `src/plaza.js`(광장 3D 그림)와 `src/ui/plaza.js`(광장 화면·채널) 이름이 같아요 → 예: `src/plazaView.js`.
- `src/campusMock.js`는 이름이 '시안(mock)'인데 **실제 광장**이 이걸로 만들어져요(`arena-plaza.js`가 불러씀) → 예: `src/campusBuild.js`.
- **좋아지는 정도**: 중간(새 대화의 Claude도 덜 헷갈려요).
- **고장 위험**: 낮음(불러오는 줄만 바꿈, 빌드가 틀리면 바로 알려 줌). 문서(CLAUDE.md·plaza.md)의 이름도 같이 고쳐야 해요.
- **크기**: 파일 이름 2개 + 불러오는 곳 약 15군데.

## 9. 옛 로비 카메라 정리 (`main.js`)
- **무엇**: `main.js`의 매 프레임 `loop` 안에 옛 로비(체육관에서 두 캐릭터가 랠리) 카메라 코드가 약 60줄 있어요.
  지금 메인 화면은 광장이라, 이 부분은 거의 **꾸미기에서 배경·탁구대·탁구공을 입어 볼 때**만 쓰여요.
  옛 로비가 흔들리며 보던 카메라(`LOBBY_CAM`)는 이제 거의 안 보이는 것 같아요(확인 필요).
- 할 일: 먼저 "이 부분이 언제 보이는지"를 확인하고, 꾸미기 입어 보기 카메라만 남겨 따로 함수(`dressCam` 등)로 빼기.
- **좋아지는 정도**: 중간. `loop`가 짧아져서 매 프레임 순서(`decideHit` → `match.update` → `game.update`)가 한눈에 보여요.
- **고장 위험**: 중간. 꾸미기 → 배경/탁구대/탁구공 입어 보기 → 얼굴 고르기(앞으로 도는 카메라)를 꼭 테스트.
- **크기**: 약 60줄 정리.

## 10. 광장 화면 파일(`ui/plaza.js`) 나누기
- **무엇**: 940줄 한 파일이 너무 많은 일을 해요: 광장 채널 연결 · 걷기 · 탁구대 자리·준비 · 모집 알림·초대 · 김제빵 부르기 · 패널 그리기 · 채팅 · 창(랭킹·꾸미기) 카메라 · 뽑기 기계 캡슐 연출.
- 할 일(덩어리 단위로, 한 번에 하나씩):
  - 10-1 ✓ (12/3 test, 사용자 테스트 전) 뽑기 기계 캡슐 연출 → `ui/plazaGacha.js`(95줄). 광장은 `gachaIntro`(광장이 보일 때만)·`gachaFrame`·`gachaFocus`만 부름. `plaza.js` 1,058 → 978줄
  - 10-2 ✓ (12/3 test, 사용자 테스트 전) 창 카메라(`WIN_CAM`·`windowFrame`·`shopPt`) → `ui/plazaWinCam.js`(74줄). `plaza.js`가 매 프레임 `windowFrame(p, { view, pz, myFig, myLook, busy, gacha })`로 넘겨 줌(`busy` = 콘텐츠가 화면을 맡는 중, `gacha` = `gachaFocus()`), 광장이 막 보일 때 `winFresh(true)`. `check.cjs`의 `WIN_CAM`도 새 파일에서. `plaza.js` 978 → 918줄
  - 10-3 ✓ (12/3 test, 사용자 테스트 전) 모집 알림('사람 구해요')·콕 집어 초대·👥 사람 목록(초대 버튼이 있어서 같이)·김제빵 부르기 → `ui/plazaCall.js`(199줄). `plaza.js`가 처음에 `initCall({ pz, view, tableState, renderTables, onTable, walkTo, say, sendInfo, rsvOf, faceOf, kimLocal })`로 넘겨 주고, 옮긴 코드는 글자 그대로. 안 쓰던 `need`·`show` 지움. `plaza.js` 918 → 731줄
- ⚠️ 광장 상태(`pz`)는 `plaza.js`에 두고, 떼어 낸 파일에는 `plaza.js`가 넘겨 줌(`initCall`·`windowFrame`의 인자). 새로 뗄 때도 같은 방법으로(떼어 낸 파일이 `plaza.js`를 불러오지 않게). 광장 메시지 모양은 **그대로**.
- **좋아지는 정도**: 큼. 앞으로 광장 기능(⑥ 등)을 넣을 때 고칠 곳이 금방 보여요.
- **고장 위험**: 중간. 광장 1대1(탭 두 개)·모집 알림·초대·김제빵·뽑기·랭킹/꾸미기 창을 모두 테스트해야 해요.
- **크기**: 큼(덩어리 3개, 대화 2~3번으로 나눠서).

## 11. (나중에) `game.js` 공 소식 처리 나누기
- **무엇**: `game.js`의 `onEvent`(약 160줄, 서브·토스·샷·실수·득점 등을 한 곳에서)와 `update`(약 135줄)가 길어요.
  특히 'shot' 처리 한 덩어리가 60줄이에요.
- 할 일: 처리마다 작은 함수로 나누기(`onShot` 등). 내용 순서는 그대로.
- **고장 위험**: 중간~높음. 판정·예측과 바로 붙어 있어서, 순서가 한 줄만 바뀌어도 늦은 스윙·예측 취소가 달라질 수 있어요.
- **추천**: 지금은 **하지 않기**. 경기 쪽을 크게 고칠 일이 생기면 그때 같이.

## 12. 광장 '콘텐츠 콘센트' (✓ 11/27)
- 새 콘텐츠는 **자기 폴더 안에서 `registerAddon({...})` 한 번**으로 광장에 붙음. 광장(`ui/plaza.js`)에는 낚시·고양이 이름이 하나도 없음(`fishHooks`·`catHooks` 없앰).
- `src/ui/plazaAddons.js`: `registerAddon`·`addons()`(order → 등록 순서)·`addon(id)`·`plazaApi`(콘텐츠가 `ui/plaza.js`를 직접 안 불러오게). 넣을 수 있는 것: `key`+`state()`+`clean()`(내 상태 칸 — 낚시 `fi`, 고양이 `ct`) · `msgKind`+`onMsg`(낚시 `fish`) · `onSay` · `spots` · `takesOver()` · `face(p)` · `frame` · `hidden` · `order`(고양이 −1 → 낚시보다 먼저).
- 본보기: `ui/fishing.js` 맨 아래 · `games/cats/plazaCats.js`. 콘텐츠끼리는 `addon('fishing')?.spot?.()`·`addon('cats')?.fishEvent?.(ev)`.
- **지킬 것**: 광장 메시지 모양(`fi`·`ct`·`k:'fish'`) 그대로, 프레임 순서 고양이 → 낚시.

### 🧩 새 콘텐츠 붙이는 법 (체크리스트, 12번으로 생김)
낚시(`ui/fishing.js`)·고양이(`games/cats/plazaCats.js`)가 본보기예요.
1. **문서** `docs/dev/<게임>.md` 하나 — 기획·정한 것·진행. `CLAUDE.md` 지도 표에 한 줄.
2. **폴더** `src/games/<게임>/` — 규칙·모형·화면. 서버와 같아야 하는 규칙은 `rules.js`처럼 three 없이 한 파일에(자동 점검이 Node에서 불러 서버와 비교).
3. **광장에 꽂기**: 그 게임의 광장 연결 파일(작으면 `games/<게임>/plaza<게임>.js`, 크면 `ui/<게임>.js`) 맨 아래 `registerAddon({...})` 한 번 (`src/ui/plazaAddons.js` 맨 위 설명).
   - 광장 기능은 `plazaApi`로(걷기 `walkTo`·`walkNear`, 3D `view`, 메시지 `send`·`sendInfo`, 사람들 `people()`). **`ui/plaza.js`를 직접 불러오지 않기.**
   - 다른 사람에게 보일 내 상태는 `key`+`state()`+`clean()` — 칸 이름은 짧게(2글자), 다른 콘텐츠와 겹치지 않게, 한 번 정하면 안 바꿈. 자주 바뀌는 것은 `state`에 넣지 말고 바뀔 때만 `plazaApi.sendInfo()`.
   - 한 번씩 알릴 일은 `msgKind` 메시지(`plazaApi.send({ k: msgKind, ... })`). 받는 쪽은 `onMsg`에서 너무 잦은 것은 무시.
   - 콘텐츠끼리는 `addon('<id>')?.함수?.()` (없어도 안 깨지게 `?.`).
4. **`main.js` 맨 위에서 불러오기**(불러올 때 등록됨). 디버그 훅은 `window.__smash.<게임>`.
5. **광장 3D 건물·자리**: 자리 숫자는 `src/campusLayout.js`, 그리기는 `src/arena-plaza.js`. 누를 수 있는 곳은 `arena-plaza.js`의 `spots`에 `{ id, ... }`를 넣고 `registerAddon`의 `spots: { <id>: (sp, at) => ... }`로 받기.
6. **서버**: 새 SQL `supabase/NN_...sql`(`pingpong_` 접두어, RLS, security definer) + `docs/dev/sql-to-run.md` + **로컬 가짜 서버** `src/localServer.js`도 같은 규칙. 코인·기록은 서버가 계산.
7. **점검**: `scripts/check.cjs`에 서버 규칙·화면 점검 추가, test에 올릴 때 `docs/dev/test-checklist.md`에 추가.

## 손대지 않아도 되는 것 (조사해 보니 괜찮음)
- **아이템 모양 데이터**(`outfits.js`·`hats.js`·`faces.js`·`balls.js`·`tables-*.js`·`arena-*.js`): 길지만 아이템 하나 = 함수 하나로 잘 나뉘어 있어요. 문제는 4번(도우미 함수 복사)뿐이에요.
- **`physics.js`·`match.js`**: 짧고 깔끔해요. 판정이 바뀔 위험 때문에 정리하지 않아요.
- **`net.js`**: 길지만(`makeP2P` 165줄) 연결 단계 순서대로 적혀 있어요. 연결 문제는 테스트가 어려워서 그대로 두는 게 좋아요.
- **낚시(`games/fishing/session.js`의 `createFishing` 약 590줄)**: 길지만 지금 한창 만드는 중이라 정리는 낚시가 끝난 뒤에.
- **시안 페이지들**(`*.html` + `*-page.js`): 디자인 고를 때 쓰고 `npm run check`도 확인하니 남겨요.
- `console.log`·`TODO` 같은 흔적은 없어요.
