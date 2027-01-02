# 🌑 밤의 김제빵·흑막 김제빵 — 차림 다시 만들기 (1/2 기획)

> 챌린지 9·10단계 상대의 옷·머리·얼굴·탁구채를 고퀄로. 목적 ① 9·10단계를 더 섬뜩하게 ② 나중에 아이템으로.
> 지금 모양 = `src/games/kimch/look.js`, 장치·연출 = `kimch.md` 4장. ⚠️ **9·10단계는 비밀**(업데이트 내역·안내에 안 적음).

## 1. 지금 안 무서운 까닭 (1/2 게임 화면으로 확인)
1. **둘이 같은 사람으로 보임**: 같은 모자·몸에 색만 다름(잿빛 / 검붉은).
2. **얼굴이 귀여움**: 하얀 공 얼굴 + 빨간 점 눈 + 이모티콘 입.
3. **검은 옷이 검은 방에 묻힘**: 경기 거리에서는 몸이 안 보이고 얼굴만 작게 떠 있음.
4. **이마가 찢어져 보임**: 모자와 머리 사이로 흰 머리가 톱니처럼 비침(고칠 것).
5. 경기 내내 하는 짓이 보통 김제빵과 같음.

→ 옷의 자세함은 **가까운 장면(시작·결말)과 옷장**에서, 경기 중에는 **윤곽·눈빛·몸짓**만 보인다. 둘을 따로 설계한다.

## 2. 차림 (안은 사용자 확정 1/2 · 모양은 시안 확인 중)
목표 그림 `ref/kimch/night.webp`(맨 오른쪽) · `ref/kimch/mastermind.webp`(맨 왼쪽). 코드 `src/games/kimch/darkLook.js`, 시안 `/kimch-mock.html`. 피·상처 없음(`kimch.md` 4장).
- **9단계 밤의 김제빵 = C 덜 된 반죽**: 손가락 자국 두 개가 눈인 반죽 얼굴, 주저앉은 잿빛 모자, 얼룩진 조리복, 타서 해진 긴 앞치마, 녹슨 팬.
- **10단계 흑막 김제빵 = A 접시 가면**: 웃는 도자기 접시. 눈·입은 진짜 구멍이고 붉은 눈은 그 뒤 어둠 속에 떨어져 있음. 높고 곧은 주름 모자, 깃 높은 검은 예복, 검붉은 앞치마, 닦인 팬. 이기면 이름 접시와 가면이 같이 깨짐.
- **둘은 같은 존재의 전과 후**(1/2 사용자: 비슷한 결이어야 함): 반죽(9)이 구워져 접시(10)가 됨.
  - 같게: 하얀 얼굴 · 같은 자리의 붉은 눈빛 · 단추 2줄×3 · 검붉은 띠(모자·허리) · 같은 모양의 무쇠 팬.
  - 다르게: 윤곽(주저앉음 ↔ 곧음) · 낡음 ↔ 새것 · 밝은 옷 ↔ 검은 옷.
- 그림의 장갑 낀 손은 안 만듦: 떠 있는 하얀 공 손 그대로(`hands.md`).

## 3. 경기 중 섬뜩함 (판정·공·타이밍은 그대로)
- **윤곽 빛**: 등 뒤 화덕의 붉은 빛이 어깨·모자 테두리를 따라 그려짐(`RIM.value`, 어두운 빵집 0.5 · 밝은 곳 0.04).
- **시선**: 공이 아니라 **나를 계속 봄**. 눈은 안 깜박임.
- **고개**: 점수가 날 때마다 조금씩 더 기울어짐(불이 깜박이는 사이에 바뀌어 있음).
- **얼굴이 무너짐**: 내가 1점 딸 때마다 9단계는 얼굴이 더 흘러내리고, 10단계는 금이 가다가 4점에 이마 조각이 떨어짐(`level`).
- **끝나고 광장**(밤 → 아침, 김제빵은 모르는 척 — `kimch.md` 1장)은 그대로. 차림이 무서울수록 이 대비가 커짐.
- 갑자기 튀어나오는 깜짝 놀람은 없음. 소리에 기대지 않음(교육생은 거의 무음).

## 4. 아이템으로 나누기
- 단계마다 4개: 머리(모자) · 악세사리(반죽/가면 — 얼굴 칸은 '그리는 것만'이 규칙) · 몸 · 탁구채. 처음부터 사람이 입는 것까지 생각해 만듦(내 쪽 반투명·광장 밝은 낮·목록 그림).
- **내놓는 방법은 나중에 사용자가 정함.** 걸리는 것: 뽑기에 그냥 넣으면 비밀이 새고, '깬 뒤 남는 흔적 없음'(사용자 확정)과도 부딪힘. 후보 = ① 깬 사람만 받음 ② 깬 사람에게만 상점에 보임 ③ 시간이 지난 뒤 모두에게.

## 5. 순서 (단계마다 사용자 확인)
1. ~~그림 뽑기 → 안 고르기~~ (1/2)
2. **시안 페이지** ← 사용자 확인 차례. 정할 것: 9단계 눈 = 붉은 눈 / 그림처럼 빈 눈
3. 게임에 넣기(`brain.js` 9·10단계 `look` 바꾸기, 옛 `look.js` 지우기) + 경기 중 섬뜩함(3장)
4. 아이템으로 내놓기(목록·SQL·그림)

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
