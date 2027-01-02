# 🌑 밤의 김제빵·흑막 김제빵 — 차림 다시 만들기 (1/2 기획)

> 챌린지 9·10단계 상대의 옷·머리·얼굴·탁구채를 고퀄로. 목적 ① 9·10단계를 더 섬뜩하게 ② 나중에 아이템으로.
> 차림·얼굴 장치 = `src/games/kimch/darkLook.js`, 경기 중 움직임·결말 = `run.js`(`stare`·`ending`), 빵집 장치 = `kimch.md` 4장. ⚠️ **9·10단계는 비밀**(업데이트 내역·안내에 안 적음).

## 1. 만드는 원칙
옷의 자세함은 **가까운 장면(시작·결말)과 옷장**에서, 경기 거리에서는 **윤곽·눈빛·몸짓**만 보인다. 둘을 따로 설계한다.
옛 차림이 안 무서웠던 까닭: 둘이 색만 다름 · 이모티콘 같은 얼굴 · 검은 옷이 검은 방에 묻힘 · 경기 중 하는 짓이 보통 김제빵과 같음.

## 2. 차림 (안은 사용자 확정 1/2)
목표 그림 `ref/kimch/night.webp`(맨 오른쪽) · `ref/kimch/mastermind.webp`(맨 왼쪽). 코드 `src/games/kimch/darkLook.js`, 시안 `/kimch-mock.html`. 피·상처 없음(`kimch.md` 4장).
- **9단계 밤의 김제빵 = C 덜 된 반죽**: 손가락 자국 두 개가 눈인 반죽 얼굴(속에 붉은 눈빛 — 1/2 사용자 확정), 주저앉은 잿빛 모자, 얼룩진 조리복, 타서 해진 긴 앞치마, 녹슨 팬.
- **10단계 흑막 김제빵 = A 접시 가면**: 웃는 도자기 접시. 눈·입은 진짜 구멍이고 붉은 눈은 그 뒤 어둠 속에 떨어져 있음. 높고 곧은 주름 모자, 깃 높은 검은 예복, 검붉은 앞치마, 닦인 팬. 이기면 이름 접시가 깨지고 이어서 가면도 깨짐(`shatter`).
- **둘은 같은 존재의 전과 후**(1/2 사용자: 비슷한 결이어야 함): 반죽(9)이 구워져 접시(10)가 됨.
  - 같게: 하얀 얼굴 · 같은 자리의 붉은 눈빛 · 단추 2줄×3 · 검붉은 띠(모자·허리) · 같은 모양의 무쇠 팬.
  - 다르게: 윤곽(주저앉음 ↔ 곧음) · 낡음 ↔ 새것 · 밝은 옷 ↔ 검은 옷.
- 그림의 장갑 낀 손은 안 만듦: 떠 있는 하얀 공 손 그대로(`hands.md`).

## 3. 경기 중 섬뜩함 (판정·공·타이밍은 그대로)
- **윤곽 빛**: 등 뒤 화덕의 붉은 빛이 어깨·모자 테두리를 따라 그려짐(`RIM.value`, 어두운 빵집 0.5 · 밝은 곳 0.04).
- **시선**: 공이 아니라 **나를 계속 봄**. 눈은 안 깜박임.
- **고개**: 점수가 날 때마다 조금씩 더 기울어짐. 9와 10은 서로 반대쪽.
- **얼굴이 무너짐**: 내가 1점 딸 때마다 9단계는 얼굴이 더 흘러내리고, 10단계는 금이 가다가 4점에 이마 조각이 떨어짐(`level`).
- **끝나고 광장**(밤 → 아침, 김제빵은 모르는 척 — `kimch.md` 1장)은 그대로. 차림이 무서울수록 이 대비가 커짐.
- 갑자기 튀어나오는 깜짝 놀람은 없음. 소리에 기대지 않음(교육생은 거의 무음).

## 4. **아이템으로 내놓기**(4장): 규칙 확정, 이름·수수께끼 확인 뒤 만들기
- **깬 사람만 코인으로 산다**: 9단계를 깨면 밤의 김제빵 4개(하나 **500**), 10단계를 깨면 흑막 김제빵 4개(하나 **1,000**)를 살 자격. **하나씩 따로** 팖. 전부 6,000코인. 이미 깬 사람도 됨(서버의 `pingpong_kimch.stage`).
- 뽑기에는 안 나옴. 조각으로는 못 삼. 스매시 연출(블랙아웃)은 안 팖.
- **못 깬 사람의 옷장**: 까만 윤곽 + `???` + 수수께끼 한 줄. 이름·값·몇 단계인지는 안 보임. 깨면 진짜 그림·이름·값이 나옴. 업데이트 내역·안내에는 안 적음.
- 산 사람은 광장·경기 어디서나 입음. '깬 뒤 남는 흔적 없음'(`kimch.md` 5장)은 이 옷만 예외.
- **얼굴 효과**: 입은 사람이 **점수를 잃을 때마다** 반죽이 흘러내리고 접시에 금이 감(4점이면 끝까지). 새 판이면 말끔. 보기만 다름. 가면이 산산이 깨지는 장면은 10단계 결말에만.

| 칸 | 9단계 이름 · 수수께끼 | 10단계 이름 · 수수께끼 |
|---|---|---|
| 머리 | 주저앉은 모자 · '문 닫은 가게에서 누군가 아직 쓰고 있다.' | 곧은 검은 모자 · '가장 높은 모자는 가장 늦게까지 남는다.' |
| 악세사리 | 덜 된 반죽 · '굽기 전에도 눈은 있다.' | 웃는 접시 · '빈 접시가 먼저 웃었다.' |
| 몸 | 해진 조리복 · '밀가루가 아니라 재가 묻어 있다.' | 검은 예복 · '주인은 따로 있었다.' |
| 탁구채 | 녹슨 무쇠 팬 · '밤마다 오븐에서 공 소리가 났다.' | 길든 무쇠 팬 · '오래 쓴 팬은 주인을 닮는다.' |

**등급(초안, 사용자 확인 전)** — 값은 등급과 따로(500·1,000). 등급 = 카드 색 + 효과의 양(`shop.md` 3장 '전설 느낌').
| 칸 | 9단계 = 고급 | 10단계 = 전설 |
|---|---|---|
| 머리 | 고급 · 효과 없음 | 전설 · 검붉은 띠가 잉걸불처럼 은은히 밝아짐(있음) |
| 악세사리 | 고급 · 흘러내림(있음) | 전설 · 금이 감 + 어둠 속 눈(있음) |
| 몸 | 고급 · 효과 없음 | 전설 · 단추가 숨 쉬듯 달아오름(있음) |
| 탁구채 | 고급 · 프라이팬 소리 | 전설 · 프라이팬 소리 + 칠 때 붉은 불티(있음, `fx.js` `kd_pan10`) |

**시안 = `/kimch-items.html`**(아이템 8개 하나씩: 아이템만·입은 모습·한 벌·섞어 입기, 밝은 곳·어두운 빵집, 잃은 점수, 쳐 보기, 못 깬 사람의 `???`). 이름·등급·값·수수께끼 = `src/games/kimch/darkItems.js` 한 곳. 사용자가 보고 결정할 차례.

만들 때:
- 서버(새 SQL): 아이템 8개 + `pingpong_buy`에 자격(단계)·값 따로. 뽑기 통에 안 섞이게 `pool`을 따로(낚시 도구 165와 같은 방식). 로컬 가짜 서버도 같게.
- 화면: `items.js` 8개 · 옷장의 `???` 카드 · `npm run thumbs`(까만 윤곽은 그 그림을 어둡게) · 얼굴 효과는 `react('miss')`, 챌린지의 김제빵은 지금처럼 `run.js`가 정함(둘이 겹치지 않게).
- 볼 것: 다른 모자·안경·몸과 섞어 입기, 내 쪽 반투명, 광장 밝은 낮, 반죽 얼굴로 눕기·감정표현.

## 5. 순서 (단계마다 사용자 확인)
1. ~~그림 뽑기 → 안 고르기~~ (1/2)
2. ~~시안 페이지~~ (1/2)
3. **게임에 넣기 + 경기 중 섬뜩함** ← 사용자 테스트 차례(고개 기울기·무너지는 정도·결말 빠르기)
4. **아이템으로 내놓기**(4장): 규칙 확정, 이름·수수께끼 확인 뒤 만들기

## 6. 그림 프롬프트
통째로 복사, 한 칸에 3~4장. 고른 그림은 채팅에 번호와 함께 붙이면 `docs/dev/ref/kimch/`에 넣음.
그림에 팔다리가 나오면 옷·가면만 참고. 마음에 드는 부분만 골라도 됨("모자는 이 그림").

### 1. 밤의 김제빵 세 안
```
A character lineup sheet of 3 alternative designs of the same eerie night baker, standing side by side, front view, full body, evenly spaced on a plain mid-grey background, subtle dark red rim light from behind. Every design has the same simple body: a capsule-shaped body with no arms and no legs, a round ball head floating just above it, tiny floating pale ball hands, one hand holding a soot-blackened frying pan. All wear a slumped, bent, soot-stained tall chef hat, a worn ash-grey double-breasted chef jacket and a very long black apron with a frayed burnt hem. (1) the head is covered by an old burlap flour sack tied at the neck with rough twine, a crooked mouth stitched with thick black thread, two ragged eye holes with only a faint red glow deep inside. (2) the head is a loaf of bread burnt to black crust, with deep cracks glowing like embers, two hollow eyes. (3) the head is smooth pale unbaked dough with no features except two deep thumb-pressed dents for eyes, slowly sagging to one side. unsettling and quiet mood, uncanny, no blood, no gore, no wounds, stylized low-poly 3D game art, soft rounded shapes, rich fabric and material detail, clean readable silhouettes, no text, no logos, no watermark, 16:9
```

### 2. 흑막 김제빵 세 안
```
A character lineup sheet of 3 alternative designs of the same sinister mastermind baker, standing side by side, front view, full body, evenly spaced on a plain mid-grey background, subtle crimson rim light from behind. Every design has the same simple body: a capsule-shaped body with no arms and no legs, a round ball head floating just above it, tiny floating white-gloved ball hands, one hand holding a polished black frying pan. All are immaculate and perfectly symmetrical: an extremely tall, straight, pleated black chef hat with a thin dark red band, a formal black double-breasted chef coat with a high stiff collar, glowing ember buttons and a deep crimson waist apron. (1) the face is a smiling mask made from a round white porcelain dinner plate, a thin painted smile, fine cracks, pure darkness and two small red eyes behind the eye holes. (2) the chest is a cast-iron oven door with a small glass window, fire burning inside, the head a plain white ball with a wide thin smile. (3) a long black cape covered in rows of small sleeping white bread-roll faces, a few of them with their eyes open, the head hidden in shadow under the hat with only a smile visible. elegant, calm, deeply unsettling, no blood, no gore, no wounds, stylized low-poly 3D game art, soft rounded shapes, rich fabric and porcelain material detail, clean readable silhouettes, no text, no logos, no watermark, 16:9
```

## 7. 안 하기로 한 것
- 9단계 밀가루 자루·탄 빵 껍질, 10단계 오븐 몸·빵 얼굴 망토(1/2 그림 보고 고름).
