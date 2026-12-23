# 📦 무료 3D 모델(GLB) 쓰기 — 코드 모형과 비교

목적: 가구·물고기를 코드로 좌표를 쌓아 만드는 대신 받은 모델을 써서 토큰·시간을 줄인다. **아직 비교 시안만, 게임에는 안 들어감.**

**✅ 사용자 확정(12/23): 새로 만드는 가구만 GLB로.** 물고기는 지금처럼 코드로(더 귀여움). 이미 만든 가구는 그대로 두고, 데이터에 따라 모습이 바뀌는 가구(수조·도감 책장 등)도 코드로.

- 시안: `/glb-mock.html`(`src/dev/glbMock.js`) — 참돔·2인 소파를 ① 지금 코드 / ② GLB 그대로 / ③ GLB + 우리 그림체로 나란히.
- 모델: 파일은 `public/models/`(출처 `CREDITS-glb.md`). 구할 곳 = `trebeljahr/quaternius-showcase` 저장소의 `public/glb/cute_fish_pack`(물고기 30여 종, 헤엄 동작 포함)·`house_interior_pack`(실내 가구 100여 개).
- ⚠️ 라이선스: Quaternius **새 묶음은 CC0가 아닐 수 있음**(QAL = 파일 재배포 금지, 이 저장소는 공개라 못 씀). 모델마다 CC0인지 확인하고 출처를 적는다.

| | 삼각형 | 그리기 | 파일 |
|---|---|---|---|
| 참돔 ① / ② / ③ | 15,956 / 1,416 / 5,126 | 24 / 4 / 18 | 0 / 151KB / 151KB |
| 소파 ① / ② / ③ | 2,940 / 1,012 / 1,012 | 15 / 2 / 2 | 0 / 22KB / 22KB |

우리 그림체로 맞추는 법(`glbMock.js`): 재질 이름별로 색 바꾸기 + 만화 재질, 물고기는 테두리(`addOutline`, 뼈대 모형도 됨)·지느러미 양면·게임 눈·볼터치·입 붙이기(`face`).

## 남은 일
- ❓ 사용자가 고를 것: 첫 GLB 가구. 후보 그림 `ref/home/glb-candidates-1223.jpg`(색은 임시), 번호 = `house_interior_pack` 파일:
  1 Bed_King · 2 Bed_Bunk · 3 Couch_L · 4 Couch_Medium2 · 5 Couch_Small1 · 6 Chair_2 · 7 Stool · 8 Table_RoundLarge · 9 Drawer_1 · 10 Drawer_4 · 11 NightStand_2 · 12 Shelf_Large · 13 Shelf_Small2 · 14 Kitchen_Fridge · 15 Kitchen_Oven · 16 Kitchen_Sink · 17 Bathroom_Bathtub · 18 Bathroom_WashingMachine · 19 Bathroom_Mirror1 · 20 Houseplant_3 · 21 Houseplant_7 · 22 Light_Floor2 · 23 Light_Chandelier · 24 Curtains_Double
- 게임에 넣게 되면: 파일을 받는 동안 보일 모습, 목록 그림(`npm run thumbs`), 실제 렉 재기.
