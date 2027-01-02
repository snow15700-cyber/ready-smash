# 🎨 가성비 그래픽 — 사양은 조금, 보기는 크게 (12/26 기획)

> **상태: 방향 A+ '빛과 재질까지' 사용자 확정(12/26). 1·2단계 끝 — 새 체육관(⑤ 물건까지 + 그림자 아끼기) 실제 경기에 넣고 노트북 확인 후 사용자 확정(12/26), test.** **3단계: 교실·빵집 test, 사용자 테스트 전(5-4장). 나머지 7개는 대화마다 하나씩 동시에(7장).** '사용자 확정'이라고 적힌 것 말고는 모두 제안.
> 같이 볼 것: `principles.md` 2장(그림체) · `optimization.md` 8·9번(그림자·렉 찾기 판) · `plaza/sky.md`(광장 분위기) · `arenas.md`

## 0. 한 줄 요약
**안 보이는 낭비(매 프레임 그림자 다시 그리기)를 줄여 여유를 만들고, 그 여유를 빛·그늘·반사에 쓴다.**
- 사용자 목표(12/26): 가성비 · 노트북에서 잘 돌아감 · 사양은 조금만 · 실사 같거나 화려하게.
- 시작은 **경기 화면**, 잘 되면 내 집·마을로.

## 1. '실사'의 정도 — ✅ A+ '빛과 재질까지' 사용자 확정 (12/26, 처음엔 A → 노트북에 여유가 있어 한 칸 올림)
| 안 | 모습 | 사양 | 할 일 |
|---|---|---|---|
| **A+. 빛과 재질까지** (✅ 확정) | 둥근 장난감 모양·캐릭터는 그대로. 빛·그늘·반사에 더해 **배경과 물건의 표면**(마룻바닥 나뭇결·돌·천·칠한 벽·탁구대)이 진짜 재질처럼 — 잘 만든 미니어처를 가까이서 찍은 사진 느낌 | 조금 늘어남 | 순서표 1~4번 + 7번 |
| A. 빛만 진짜처럼 | 둥근 장난감 모양 그대로, 빛·그늘·반사는 진짜 같게 (미니어처 사진 느낌) | 거의 그대로 | 아래 순서표 |
| B. 배경만 실사 재질 | 바닥·벽은 사진 같은 나무·돌, 캐릭터는 지금 그대로 | 조금 늘어남 | 경기장마다 재질 그림. 캐릭터만 떠 보일 수 있음 |
| C. 전부 실사 | 캐릭터·옷·물고기까지 사진처럼 | 많이 늘어남 | 거의 모든 모형을 새로 만들어야 함 |

- 재질의 선: 나뭇결·천 짜임은 **잔잔하게**(무늬가 커서 사진을 붙인 것처럼 보이면 안 됨), 색은 지금 색을 지키고 결만 얹음. 캐릭터·옷·공은 재질을 안 바꿈 → 캐릭터만 떠 보이지 않는지 시안에서 꼭 같이 확인(B안이 걱정하던 것).

- **경기장은 물건을 더해도 됨**(12/26 사용자 '5번 물건까지 결정'): 방 크기·무대·탁구대 자리는 그대로 두고 목표 그림처럼 물건을 더함. 캐릭터·공 모양은 그대로.

까닭: 사양을 많이 먹는 건 '잘게 만든 모양'이고, 진짜 같다고 느끼게 하는 건 '빛과 그늘'이라 A가 가장 가성비가 좋다. 모양을 그대로 두므로 원칙 '하나의 그림체'(`principles.md` 2장)도 지킨다. **B·C로 가면 그 원칙부터 바꿔야 한다.**

## 2. 지금 상태 (12/26 `test` 코드에서 확인)
| 화면 | 색보정 | 그림자 | 느린 PC 대비 |
|---|---|---|---|
| 광장 | 있음 (분위기 C) + 벽 밑동 그늘 | 해·카메라가 움직일 때만 다시 그림 | 저절로 0~4단계 |
| **경기** | 체육관만 있음(5-2장), 다른 경기장은 없음 | 매 프레임 다시 그림 (`main.js`의 `sm.autoUpdate = true`). 체육관은 **움직이는 것(선수·공)만** | 광장에서 정해진 단계를 그대로 씀. 경기 중엔 안 잼 |
| **내 집·마을** | **없음** | 집 안 = 움직일 때만 · 마을 = 때가 바뀔 때만 (5-5장) | 저절로 0~4단계(집·마을만 따로 기억), 선명도 최대 1.5배 |

- 구운 그늘을 쓰는 곳은 체육관뿐(5-2장).
- 경기장 재질은 대부분 가벼운 종류(Lambert·Basic)라 반짝임·반사가 거의 없다 → 밋밋해 보이는 까닭 중 하나.

## 2-1. 화질 0~4단계 (`plazaLook.js` `lite.step`) — 그대로 두고 새 그래픽을 끼워 넣는다
> 여기 '화질 단계'는 느린 PC에서 화질을 낮추는 장치. 5장의 '0~5단계'는 **작업 순서**라 다른 말.

| 화질 단계 | 지금 달라지는 것 (앞 단계에 더해짐) | 새 그래픽 (경기 화면, 계획) |
|---|---|---|
| **0** 최상 | 선명도 최대 1.5배 · 그림자 2048 · 광장 분위기 C(색보정) | 색감 + 구운 그늘 + 재질 그림 + 가짜 반사 + 순간 효과 |
| **1** 상 | 그림자 1024 · 꾸미기 아이템의 늘 움직이는 효과 멈춤 · 경기 시작 물결 가볍게 · 연말 장식 줄이기 시작 | 0과 같음 |
| **2** 중(기본, 1/2 사용자 확정) | 선명도 0.8배(1~1.2배 사이) | 0과 같음 |
| **3** 하 | 광장 분위기 B(색보정·벽 밑동 그늘 끔) · 선명도 1배 | 색감 + 구운 그늘만 |
| **4** 최하 | 그림자 512 · (⚙️에서 고르면) 창 뒤 유리 흐림도 끔 | 색감 + 구운 그늘만 |

- **저절로 내려감**: 광장(낚시 포함)에서만 잼. 2초씩 세 번 연달아(6초, 가장 느린 몇 장은 빼고) 44fps 아래면 한 단계 내리고 그 브라우저에 기억. **저절로 올라가지는 않음**.
- **직접 고르기**(12/27 사용자 확정): 설정의 최상·상·중·하·최하. 한 번 고르면(`smash-qual`) 광장·집·흐림 모두 저절로 낮추지 않고 그대로. 새 버전에서 모든 기기를 한 번 기본 '중'으로 맞춤(직접 골랐던 것도, `smash-qual-v2`) — 그 뒤 고른 것은 그대로 지킴.
- 경기 화면은 광장에서 정해진 단계를 따름. 내 집·마을은 광장 단계와 자기 단계 중 더 가벼운 쪽(5-5장).
- **새 그래픽 원칙**: 거의 공짜인 색감·구운 그늘은 4단계까지 남겨 저사양도 예쁘게. 무거울 수 있는 가짜 반사·순간 효과는 3단계부터 끔. 0단계에서 잰 숫자에 따라 끄는 단계는 바꿀 수 있음.
- 체육관의 결·반사는 재질을 새로 만들지 않고 값 하나로 끄므로(`src/look/build.js` `uTex`·`uGloss`) 경기 도중 단계가 바뀌어도 멈칫하지 않음.
- **잴 때·비교할 때**: 지금 단계 그대로 한 번, ⚙️ 최상으로 한 번. `?lite=0~4`로 고정해 볼 수도 있음(`?lite=0`은 기억된 단계도 지움). 지금 단계는 ⚙️ 설정과 `?fps=1` 복사 글에 나옴.

## 3. 우선순위
순서 기준 = 보기 효과 ÷ (사양 + 위험). 사양 칸은 **예상**이며 1단계마다 노트북에서 재서 확인한다.

| 순서 | 할 일 | 보기 | 사양(예상) | 고장 위험 |
|---|---|---|---|---|
| **1** | 경기 화면 색감·빛 | ★★★ | 거의 0 | 낮음 |
| **2** | 경기 그림자 아끼기 | 그대로 | **줄어듦** | 중간 |
| **3** | 경기장 그늘 굽기 | ★★★ | 거의 0 (2번과 함께면 줄어듦) | 중간 |
| **4** | 가짜 반사 (바닥·탁구대·공) | ★★★ | 조금 | 중간 |
| **5** | 내 집·마을: 아끼기 + 색감 | ★★ | **줄어듦** | 중간 |
| **7** | 재질 그림 (나뭇결·돌·천·칠한 벽) — **1단계 시안부터 같이**(12/26) | ★★★ | 조금 (메모리) | 낮음 |
| 6 | 화려함은 '순간'에만 | ★★ | 그 순간만 조금 | 낮음 |
| 8 | 먼 풍경을 그림 한 장으로 | 그대로 | **줄어듦** | 중간 |

**1~3번이 핵심 묶음.** 여기까지만 해도 목표의 대부분. 4번부터는 보고 정한다.

### 1. 경기 화면 색감·빛
- 광장 색보정(밝은 곳 따뜻하게·그늘 차갑게·가장자리 살짝 어둡게)을 경기 화면에도. 물체를 그리는 자리에서 바로 계산하는 방식이 이미 있어 화면을 한 번 더 그리지 않는다.
- 경기장마다 값을 따로: 해 색 / 그늘 색 / 밝기 / 안개. 첫 대상 = **체육관**(기본이라 모두가 봄).
- ⚠️ 공·득점판·내 차례 테두리·스매시 연출은 색이 바뀌지 않게 뺀다(`toneMapped = false`). 광장 → 경기 물결 전환 중 색이 '툭' 바뀌지 않는지 확인.

### 2. 경기 그림자 아끼기
- 지금은 가만히 있는 배경 물건까지 매 프레임 그림자에 다시 그린다.
- 바꿀 것: 매 프레임 그림자는 **움직이는 것(선수·탁구채·공)** 만. 배경·탁구대 그림자는 3번에서 바닥에 구워 둔다.
- 그러면 그림자 칸을 탁구대 둘레로 좁힐 수 있어, 같은 크기로도 선수 그림자가 더 또렷해진다.
- ⚠️ 차·반려동물처럼 움직이는 배경 물건은 남겨야 함(`arena-bake.js`가 움직이는 것을 이미 가려냄). 2번만 먼저 내보내면 배경 그림자가 사라지므로 **3번과 같이 올린다.**

### 3. 경기장 그늘 굽기
- **굽기** = 그늘을 미리 계산해 그림으로 칠해 두는 것. 경기 중 계산이 없다.
- 무엇을: 벽과 바닥이 만나는 구석 · 탁구대 아래 · 의자·상자 밑 · 전등 아래 밝은 웅덩이 · 창으로 든 햇빛.
- 어떻게: 바닥·벽 같은 큰 면 = 그늘 그림 한 장(경기장마다 512~1024), 작은 물건 = 꼭짓점 색(지금도 배경을 합칠 때 쓰는 방식이라 그리기 횟수가 안 늘어남).
- 그늘 그림은 개발할 때 스크립트로 찍어 파일로 저장(게임을 켤 때 계산하지 않음 → 로딩이 길어지지 않게).
- 경기장은 해가 안 움직여서 굽기에 가장 잘 맞는다. 광장(해가 움직임)과 내 집(가구를 옮김)은 이 방법이 잘 안 맞는다.
- 아쉬운 점: 선수가 그늘에 들어가도 몸은 어두워지지 않음(탁구에선 거의 티 안 남).

### 4. 가짜 반사
- 진짜 거울 반사는 화면을 한 번 더 그려서 무겁다 → **미리 찍은 흐린 배경 그림**을 비스듬한 각도에서만 옅게 비춘다(광장 바다와 같은 생각).
- 체육관 마루 = 전등이 길게 비침 · 탁구대 = 은은한 광택 · 공 = 작은 하이라이트. '사진 같다'는 느낌을 가장 크게 주는 부분.
- ⚠️ 탁구대 반짝임이 흰 공과 겹치면 안 됨 → 세기 상한을 두고 공이 지나는 화면으로 확인.

### 5. 내 집·마을
- 먼저 아끼기: 그림자는 무언가 움직였을 때만 · 선명도 상한 2 → 1.5 · 느리면 저절로 낮추기(광장 `liteGuard` 방식).
- 그다음 1번 색감을 방·마을에(내 집은 따로 그리는 화면이라 켜는 코드가 따로 필요).
- 내 집 가구 밑 = 가구마다 부드러운 둥근 그늘 한 장(가구를 옮기면 따라감).

### 6. 화려함은 '순간'에만
- 늘 화려하면 사양도 먹고 눈도 금방 익숙해진다. **득점·긴 랠리·찬스볼** 순간 1초 안팎만: 전등 번쩍 → 바닥에 비친 빛이 퍼짐 → 돌아옴(`principles.md` 3장의 3박자).
- 전설 배경 '눈 오는 밤'의 불 켜지는 물결이 본보기. 스매시 연출 아이템보다 튀지 않게.

### 7. 재질 그림
- 이음매 없는 그림 몇 장(나뭇결·돌·천·칠한 벽, 512 크기)을 여러 경기장이 **같이 쓴다**. AI로 뽑거나 CC0 무료 그림(출처 기록).
- 색 그림보다 **결(밝고 어두운 정도)만 담은 흑백 그림**을 지금 색에 곱하면 색이 안 바뀌고 여러 경기장이 같이 쓰기 쉬움. 멀리서 자글거리지 않게 밉맵·비등방 필터.
- 화질 3·4단계는 재질 그림을 뺀다(2-1장).

### 8. 먼 풍경을 그림으로
- 마을은 이미 먼 그림을 쓰고 있다(`scripts/plaza-far-pic.cjs`). 같은 방법을 경기장 창밖·먼 건물에. 움직이는 차·동물은 그대로 둔다.

## 4. 지킬 것
- **목표 숫자(제안)**: 사용자 노트북 경기 중 55fps 이상 · 고치기 전보다 느려지지 않음 · 그리기 횟수 +10회 안 · 경기장 하나당 추가 파일 1MB 안.
- 공이 배경보다 늘 또렷하게. 색감 때문에 공이 묻히면 그 색감은 버린다.
- 판정·물리·네트워크·서버 SQL은 그대로(보기만 바꿈).
- 느린 PC에서 무엇을 끄는지는 2-1장 표대로.
- 단계마다 스위치를 둬서 지금 모습과 바로 비교하고 되돌릴 수 있게.

## 5. 진행 순서 (단계마다 멈추고 사용자가 확인, 단계 하나 = 새 대화)
(화질 0~4단계와 다른 말 — 2-1장)

| 작업 단계 | 하는 일 | 사용자가 할 일 |
|---|---|---|
| 0 | 렉 찾기 판(`?fps=1`)을 경기 화면에서도 쓸 수 있게 넓히고 **지금 숫자** 기록 | 노트북(되면 느린 교육생 PC도)에서 한 판 치고 📋 복사 — 지금 화질 단계로 한 번, 고사양으로 한 번 |
| 1 ✅ | 체육관 시안 5가지 → ⑤ 물건까지 | 골랐음(12/26, 노트북에서 렉 없음) |
| 2 ✅ | 고른 모습을 체육관에 넣기 + 그림자 아끼기 | 한 판 치며 공이 잘 보이는지 · 0단계와 숫자 비교 |
| 3 | 나머지 경기장으로 넓히기(2~3개씩, 많이 쓰는 것부터) | 경기장마다 한 번씩 보기 |
| 4 | 내 집·마을(순서표 5번) | 걸어 다니며 렉 비교 |
| 5 | 순간 효과·먼 풍경(6·8번) 중 고른 것 | 고르기 |

### 5-1. 0단계 — 지금 숫자
- **재는 판**(`?fps=1`, `src/ui/perfPanel.js`): 경기 중엔 왼쪽 아래 한 줄로 작아지고, **한 판의 평균을 저절로 적음**(최근 6판, 새로고침해도 남음. 3·2·1·결과 화면·껐다 켠 동안은 뺌). 📋 복사하면 맨 위에 나옴.
  - 적는 것: 평균 fps · 느린 5%·1% 프레임 · 끊김과 까닭 · 계산/그리기 명령/그래픽카드 ms · 그리기 횟수와 **그중 그림자 몫** · 화질 단계(재는 중 바뀌면 `0→2`) · 선명도 · 배경.
  - **[고사양으로 재기]** = `?lite=0`으로 다시 열기. 기억된 단계는 안 지움(`?fps=1`과 같이 쓸 때만). 다시 누르면 원래대로.
  - 경기에서의 껐다 켜기: 경기장 배경·탁구대·선수·관중석·그림자 끔·**그림자 매번 다시 그리기만 멈춤**(순서표 2번으로 아낄 수 있는 최대치)·선명도 절반.
- **재는 조건**: 노트북 충전기 꽂고, 체육관 배경, 김제빵 경기 1분 넘게. 지금 단계로 한 판, 고사양으로 한 판.
- 그래픽카드 없는 시험 환경(참고만, 김제빵·체육관·4단계): 그리기 228회, **그중 그림자 85회(37%)**, 삼각형 58k. '그림자만 멈춤' = 그리기 143회.

**사용자 노트북(12/26, Intel Iris Xe, 1699×935 배율 1.5, 체육관·김제빵)** — 경기 중에 복사해서 한 판 평균이 아니라 그 순간(0.5초) 숫자:
| 화면 | 화질 | fps | 가장 느린 프레임 | 계산 | 그리기 명령 | 그래픽카드 | 그리기 횟수 | 선명도 |
|---|---|---|---|---|---|---|---|---|
| 광장 | 4 | 61 | 23ms | 1.5 | 6.1 | 8.2ms | 105 | ×1.00 |
| 광장 | **0(고사양)** | 60 | 21ms | 1.6 | 12.3 | 9.2ms | 357 | ×1.50 |
| 경기 | 4 | 60 | 18ms | 0.4 | 6.8 | 6.3ms | 222 | ×1.00 |
| 경기 | **0(고사양)** | 59 | 23ms | 0.4 | 6.4 | 6.3ms | 224 | ×1.50 |
- **경기 화면은 여유가 있음**: 고사양에서도 60fps 가까이, 그래픽카드 6.3ms(60fps 한도 16.7ms). 경기가 시작된 뒤 35~40초 동안 끊김 0번. 끊김은 시작 순간 물결 때 1번(95ms).
- 화질을 올려도 그래픽카드 ms가 그대로인 건 카드가 한가할 때 스스로 느리게 돌기 때문일 수 있음 → ms만으로 남은 여유를 딱 잘라 말하지 않기. 1단계부터는 같은 조건에서 앞뒤 비교.
- 광장은 평소 60fps인데 몇 초마다 80~130ms 끊김— 눌러서 걸을 때 길 찾기였음, 고침(`optimization.md` 9장, 노트북에서 확인).
- **이 노트북은 고사양 광장도 60fps인데 저절로 4단계까지 내려가 있었음.** 까닭은 확인 못 함(배터리 절약 등일 수도). `liteGuard`가 툭 끊긴 몇 장은 빼고 '늘 느린지'만 보게 고침(12/26 test). 내려가면 렉 판에 적힘. 이미 내려간 PC는 저절로 안 올라감 → ⚙️ 설정에서 고사양.

### 5-2. 체육관 — ✅ 사용자 확정 (12/26 '이대로 확정')
목표 그림 = `ref/graphics/gym-goal.jpg`(사용자가 12/26에 뽑음). 고를 때 본 그림 = `gym-1.jpg`~`gym-5.jpg`.
- **모습**: 무대 틀·주름 커튼·묶은 커튼·갓등·천장 보·늑목·긴 의자·매트·농구대·문. 방 크기·무대·탁구대 자리는 예전 그대로.
- **파일**: 모양 = `src/look/rooms/gym/parts.js`, 그늘 = 같은 폴더 `light.webp`, 나머지는 공용 도구(5-3장). 빛·색감 값 = `scene.js` `gymArena()`.
- **반사** = 방 안을 처음 한 번만 찍은 작은 그림을 방 상자에 맞춰 비춤. 선수·공은 안 비침. 그림이 오기 전엔 고른 밝기로 보임.
- **그림자**: 움직이는 것(선수·공)만 매 프레임. 탁구대 그늘은 바닥에 구워 둠 → 모양이 다른 탁구대(오락실 게임기 등)도 바닥 그늘은 기본 탁구대 모양.
- **색감**: 공·잔상은 뺌(`toneMapped = false`). 광장 ↔ 경기 물결 동안은 두 색감을 섞음(`plazaGrade.js` `mixGrade`, `plazaBubble.js` `mixEnv`). 컷신 무대는 색감 없음. 다른 경기장에 색감을 넣으려면 그 배경이 `grade: { amt, exposure, vig, shade, high }`를 돌려주면 됨.
- **탁구대 광택**: 색만 다른 기본 모양(7종)만, 체육관일 때만(`uOn`). 고급·전설 탁구대는 그대로.
- **물결**: 바닥·벽은 원으로 잘리고 물건은 하나씩 솟음(꼭짓점의 `piv`, `parts.js`의 `thing()`이 물건 단위). 방 바깥에서 보면 벽·천장이 비침. 지금 광장·새 광장(지금 기본)·가벼운 물결(1단계↑) 모두 시험 화면에서 확인.
- **화질 3단계↑**: 결·반사 끔, 그늘·색감은 그대로.
- **숫자**: 그리기(시험 환경, 김제빵 경기) 231 → 182회, 삼각형 58k → 69k, 추가 파일 약 220KB. 사용자 노트북 시안 ⑤에서 '렉 1도 안 걸려'(12/26, fps 숫자는 안 적음). 
  - **사용자 노트북 실제 경기(12/26, 새 광장 `?isle=1`, 고사양 0단계, 김제빵 28초)**: 평균 59.9fps · 느린 1% 19ms · 경기 중 끊김 0번 · 그래픽카드 9.8ms(한도 16.7ms, 예전 체육관은 6.3ms — 그때는 그 순간 값) · 그리기 184회(예전 224), 그중 그림자 69회.
  - 남은 끊김은 경기 밖(**새 광장에서 잰 것**, 지금 광장은 안 잼): 경기 시작 물결 80ms 1번(예전 95ms) · 김제빵 탁구대를 누른 순간 226ms·209ms(까닭 아직 모름) · 걸어가는 동안 263ms(연말 모닥불 `xmas/cozy.js`의 셰이더 1개를 그 자리에서 만듦). 첫 준비 때만 생기는지는 한 판 더 재야 앎.
- 남은 일: 고급·전설 탁구대 바닥 그늘을 모양에 맞추기(티 나면).

### 5-3. 공용 도구 `src/look/` (체육관 방식을 모든 경기장이 같이 씀)
- **`kit.js`** 모양 도구(상자·막대·돌려 만든 것·둥근 덩어리·벽 기준으로 놓기 `onWall`·옮기고 돌리기 `at`). **`floors.js`** 바닥 무늬. **`build.js`** 재질·반사·탁구대 광택(`roomLook`). **`grain.webp`** 결(나무·천·흙벽, `scripts/look-grain.py`).
- **경기장마다** `src/look/rooms/<id>/parts.js`(모양 목록 + `room` 값) + `light.webp`(구운 그늘). 본보기 = `rooms/classroom/`(창으로 해가 드는 방), 배경 파일 `src/arena-classroom.js`.
  - `room` 값: 크기 `W·D·H` · 바닥 `floor`·`floorTint`(굽기용 바닥색)·`floorGloss` · `bright`(전체 밝기) · `sun`(해 방향·세기 1~2쯤·흐림) · `sky(y)`(바깥: 하늘빛) · `table: false`(탁구대 그늘 빼기) · `reflect: false`(반사 끔). **첫 조각은 꼭 바닥**(원점 가운데 W×D).
  - 빛을 안 막아야 하는 것(등 앞의 형광등 관) = `ghost: true`(안 쓰면 벽에 하얀 점이 튐). 빛나는 것 = `glow`(방을 비추는 세기)·`view`(눈에 보이는 밝기, 창은 1쯤). 옆으로 비추면 `emit: true`. 창 = `K.view` + `pane: true`, 그 벽 조각에 `holes`(햇빛이 지나갈 자리).
- **배경 파일이 돌려줄 것**: `look: true`(탁구대 광택·탁구대 그림자 끔) · `grade`(색감) · `walls`(걸을 수 있는 범위, 꼭 적기) · 관중 줄이 물건과 겹치면 `crowd`. 글씨 판·움직이는 것만 three로 따로 넣음.
- **굽기** `node scripts/look-bake.mjs <id> 0.05`(미리보기, 1~2분, 오돌토돌함) → 마지막에 `0.6`. 컴퓨터를 다 쓰니 하나씩.
- **찍기** `node scripts/look-shot.mjs <id> <저장할 이름>`(20초쯤, 경기장만 4방향, 자리도 정할 수 있음). 마지막엔 `?bg=<id>`로 김제빵 경기 한 번 확인.
- **바깥 경기장(출근길·소풍길·해변·눈 오는 밤)**: 탁구대 둘레 땅과 가까운 물건만 새 도구로 굽고, 먼 산·건물·바다·차·동물은 지금 코드를 그대로 두고 색감만 맞춤(이음매가 안 보이게).
- **여러 대화가 동시에 할 때 규칙**
  1. 내 경기장 파일만 고침: `src/look/rooms/<id>/`, `src/arena-<id>.js`(출근길은 `arenas.js`의 `buildCommute`를 `arena-commute.js`로 옮겨서), `ref/graphics/<id>-*.jpg`, 상점 그림 `public/arenas/<id>.jpg`.
  2. 공용 파일(`kit.js`·`build.js`·`floors.js`·`look-bake.mjs`·`look-shot.*`)은 **더하기만**. 있던 것의 결과가 바뀌면 다른 방의 그늘이 어긋남. 더했으면 체육관도 한 번 찍어 확인.
  3. 문서는 `docs/dev/graphics/<id>.md`에 새로 적음(이 파일·`status.md`는 안 고침 → 서로 안 부딪힘).
  4. 올리기 전에 `git fetch origin test && git merge origin/test`, 그다음 `git push origin HEAD:test`. 강제 push 금지.
  5. 목표 그림이 없으면 만들지 말고 6장 프롬프트를 안내.

### 5-4. 교실·빵집 — test(12/26), 사용자 테스트 전
목표 그림 = `ref/graphics/classroom-goal.jpg`·`bakery-goal.jpg`(사용자가 12/26에 뽑음). 방 크기·탁구대 자리·한글 글씨는 예전 그대로.
- **교실**: 오른쪽 큰 창으로 든 햇빛이 바닥에 창 모양으로(구움), 나무 창틀·커튼·화분, 교단·교탁·나무 장·책장·지구본·빗자루, 책상은 양옆 벽을 따라 10개(예전 네 구석 24개). 예전 교사 책상·라디에이터는 그림에 없어 뺌.
- **빵집**: 벽돌 화덕(불빛도 구움, 불꽃만 움직임)·빵 바구니 선반·작업대·구리 냄비·빵 진열 선반·창가 탁자 4개·진열장, 나무 천장과 초록 갓등. 바닥 = 타일 바둑판. 예전 화덕 앞 진짜 불빛(PointLight)은 구운 불빛으로 바꿔 뺌.
- 확인: 김제빵 경기(보통·가장 가벼운 단계)로 오류 없음, 배경만 그리기 교실 34번·빵집 약 50번, 그늘 그림 약 160·220KB. 진짜 노트북 부드러움은 아직 안 잼. 만든 결과 = `ref/graphics/classroom-done.jpg`·`bakery-done.jpg`.
- 커튼은 이제 안 흔들림(구운 그늘이 붙어 있어서).

### 5-5. 내 집·마을 — 아끼기 + 재는 법 (12/26, test, 사용자 노트북 측정 전)
겨울 마을을 새 광장 섬과 같은 그래픽으로 올리기 전 준비. 순서·진행은 `village.md` 32장.
- **재기**: `?fps=1`이 내 집·마을·가구점 안도 잼(그림판이 따로라 `homeView.js`가 `perfProbe.js probe.panel`로 매 프레임 알림). 장소 이름 `집 안/마을/가구점` · 마을용 껐다 켜기(눈·나무·바닥 빛·하늘·마을 전체).
- **📍 같은 자리에서 재기**(마을에서만, 30초): 정해 둔 네 자리(`village/lookSpots.js`)에 카메라를 세우고 6초씩 평균 → 📋 복사 글에 최근 4번. 찍기도 같은 자리 = `node scripts/village-shot.cjs <폴더> [자리] [때] [꼬리표]`. 자리는 바꾸지 말고 더하기만.
- **아끼기**(`home/homeLite.js`, 예전 그대로 비교 `?save=0`): 선명도 상한 2 → 1.5 · 집 그림자는 드리우는 것이 움직였을 때만(가만히 있으면 그리기 154 → 104회, 걸을 때는 같음, 모습 같음. 숨쉬기 같은 작은 흔들림은 1초에 8번까지) · 느리면 저절로 한 단계씩(6초 동안 44fps 아래). 낮춘 단계는 `smash-lite-home`에 따로 기억 → 광장 화질은 안 내려감, ⚙️ 고사양을 고르면 같이 처음부터.
- 마을은 원래 그림자를 때가 바뀔 때만 다시 그림(`village/sky.js`) → 여기서 더 줄일 것은 없음.

## 6. 목표 그림 프롬프트 (`docs/dev/ref/graphics/`에)
### 체육관
체육관 경기 화면 **`ref/graphics/gym-now.jpg`** 를 같이 붙이고:
> In the same composition and rounded low-poly toy style as the attached image, a cozy school gym with a table tennis table in the center, red stage curtain and wooden stage at the far end, warm ceiling lights, no windows, soft baked ambient occlusion in corners and under the table, realistic fine wood grain on the polished floor planks with long blurry light reflections, soft velvet fabric texture on the curtain, subtly textured painted walls, subtle satin sheen on the blue table, warm highlights and slightly cool shadows, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes and characters simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no new people, no logo

### 교실 — `ref/graphics/classroom-now.jpg`를 같이 붙이고 (뽑은 그림은 `classroom-goal.jpg`로)
> In the same composition, room layout and rounded low-poly toy style as the attached image, a cozy old Korean school classroom with a blue table tennis table in the center, green chalkboard in a wooden frame on the far wall, wooden teacher's podium, small wooden student desks with chairs stacked upside down pushed into the corners, big windows with soft cream curtains on the right wall, warm late-morning sunlight falling through the windows and making long soft window-shaped light patches on the floor, long fluorescent ceiling lights and white ceiling fans, soft baked ambient occlusion in corners and under the table and desks, realistic fine wood grain on the worn polished floor planks with long blurry window reflections, subtly textured cream walls with a soft sage-green painted lower half, matte chalk-dusted chalkboard surface, soft woven fabric texture on the curtains, a few cozy props such as potted plants on the windowsill, books, a globe and a broom cabinet, subtle satin sheen on the blue table, warm highlights and slightly cool shadows, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 빵집 — `ref/graphics/bakery-now.jpg`를 같이 붙이고 (뽑은 그림은 `bakery-goal.jpg`로)
> In the same composition, room layout and rounded low-poly toy style as the attached image, a cozy small-town bakery with a blue table tennis table in the center, round red-brick wood-fired oven with a gently glowing fire on the far wall, blank chalkboard menu in a wooden frame, tall wooden shelves full of rounded golden breads on the left wall, small cafe tables and windows with potted plants on the right wall, dark wooden ceiling beams, dark green pendant lamps casting warm pools of light, warm orange oven light spilling onto the floor, soft baked ambient occlusion in corners, under the shelves and under the table, realistic glazed ceramic checkerboard floor tiles in cream and warm brown with thin grout lines and long blurry reflections of the lamps and oven, realistic fine wood grain on the shelves, beams and wall panels, rough handmade brick texture, subtly textured cream plaster walls, crusty matte bread surfaces, a few cozy props such as linen flour sacks, wicker baskets and copper pans, subtle satin sheen on the blue table, warm highlights and slightly cool shadows, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 교육장 — `ref/graphics/training-now.jpg`를 같이 붙이고 (뽑은 그림은 `training-goal.jpg`로)
> In the same composition, room layout and rounded low-poly toy style as the attached image, a cozy modern corporate training room with a blue table tennis table in the center, large dark navy blank presentation screen on the far wall, rows of white desks with rounded blue office chairs, closed laptops, books and paper cups on both sides, bright windows with half-open white blinds on the right wall casting soft striped sunlight onto the floor, square ceiling light panels glowing softly, light wood slat accent panels beside the screen, soft baked ambient occlusion in corners, under the desks and under the table, realistic short-pile carpet tile texture in cool blue-gray with subtle weave, soft fabric texture on the chairs, subtly textured warm white walls, a few cozy props such as potted plants, a small lectern, a whiteboard and a snack table, warm highlights and slightly cool shadows, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 지하 주차장 — `ref/graphics/parking-now.jpg`를 같이 붙이고 (뽑은 그림은 `parking-goal.jpg`로)
> In the same composition, room layout and rounded low-poly toy style as the attached image, a clean and surprisingly cozy underground parking garage with a blue table tennis table in the center, glossy green epoxy floor with slightly worn yellow parking lines and long blurry reflections of the ceiling lights, thick rounded concrete pillars with colored bands and yellow-black striped bumpers, small rounded toy cars parked on both sides, a bright exit ramp with soft daylight coming in at the far end, long fluorescent ceiling lights making clear pools of light, red pipes and silver ducts on the ceiling, soft baked ambient occlusion around the pillars, under the cars and under the table, realistic smooth concrete texture with faint formwork lines, satin car paint, a few cozy props such as traffic cones, a round convex mirror and a fire extinguisher box, warm light near the ramp and cool shadows, not dark, well lit, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 퇴근길 — `ref/graphics/evening-now.jpg`를 같이 붙이고 (뽑은 그림은 `evening-goal.jpg`로)
> In the same composition, room layout and rounded low-poly toy style as the attached image, a cozy office lounge used as a company table tennis room at golden sunset with a blue table tennis table in the center, floor-to-ceiling windows with slim dark frames on the left wall, outside a street with yellow ginkgo trees and softly blurred buildings with lit windows, strong warm orange sunset light pouring in and drawing long window-frame shadows across the floor, warm wooden floor planks with realistic fine grain and long blurry golden reflections, blank whiteboard and round wall clock on the far wall, soft baked ambient occlusion in corners and under the table, subtly textured warm walls, a small round side table with a tiny hamster in a teacup and a small parrot on a wooden perch near the window, a few cozy props such as a fabric sofa, a bookshelf, a water cooler and a big potted plant, warm golden highlights and soft purple-blue shadows, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 출근길 — `ref/graphics/commute-now.jpg`를 같이 붙이고 (뽑은 그림은 `commute-goal.jpg`로)
> In the same composition, layout and rounded low-poly toy style as the attached image, a rainy early morning city sidewalk with a blue table tennis table in the center, wide wet stone pavement with realistic smooth granite texture, thin joints, small shallow puddles and long blurry reflections of street lamps and car headlights, a four-lane wet asphalt road on the left with small rounded toy cars, tall rounded office buildings fading into soft morning mist with some warm lit windows, glowing street lamps, a traffic light, soft baked ambient occlusion under the table and along the curb, a wooden bench with a sleeping orange tabby cat and a corgi sitting beside it, a few cozy props such as a bus stop shelter, street trees in planters, a small coffee cart and an umbrella stand, fine light rain, fresh cool blue-gray mood with warm light accents, bright enough and not gloomy, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 소풍길 — `ref/graphics/picnic-now.jpg`를 같이 붙이고 (뽑은 그림은 `picnic-goal.jpg`로)
> In the same composition, layout and rounded low-poly toy style as the attached image, a sunny spring riverside meadow with a blue table tennis table in the center, soft short grass with realistic fine velvety miniature-lawn texture and small rounded wildflowers, a calm clear blue river with a sandy bank on the left, a small country road on the right, rounded trees casting soft dappled shade on the grass, soft layered snow-capped mountains in light haze, colorful fabric bunting flags between wooden poles, a red checkered cloth picnic blanket with visible fabric weave, wicker basket and lunch boxes, a small rabbit and a turtle on the blanket, soft baked ambient occlusion under the table, the trees and the blanket, a few cozy props such as a wooden fence, smooth river stones and a small rowboat, warm sunlight and slightly cool shadows, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 해변 — `ref/graphics/beach-now.jpg`를 같이 붙이고 (뽑은 그림은 `beach-goal.jpg`로)
> In the same composition, layout and rounded low-poly toy style as the attached image, a sunny summer beach with a blue table tennis table in the center, realistic fine sand texture with gentle wind ripples and a few footprints, darker wet sand with soft reflections near the water, clear turquoise shallow sea with soft white foam on the left, red and white fabric parasols casting soft round shade, wooden deck chairs with striped fabric, a colorful beach ball, a sandcastle with a bucket, rounded palm trees casting long feathered shadows on the right, a small red lifeguard tower in the distance, soft baked ambient occlusion under the table, chairs and parasols, a few cozy props such as a surfboard, seashells, a cooler box and a wooden boardwalk, puffy soft clouds, bright warm sunlight and slightly cool turquoise shadows, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 눈 오는 밤 — `ref/graphics/snow-now.jpg`를 같이 붙이고 (뽑은 그림은 `snow-goal.jpg`로)
> In the same composition, layout and rounded low-poly toy style as the attached image, a magical snowy night in a small European village street with a blue table tennis table in the center, wet dark cobblestone road with realistic stone texture and long warm blurry reflections of lamps and shop windows, cozy brick shops with striped awnings and glowing windows on the right, thick soft sparkling snow with subtle fine texture on the ground, roofs and awnings, snow-covered pine trees and round trees wrapped in warm string lights, a big decorated Christmas tree with a glowing star at the end of the street, black iron street lamps with warm pools of light on snow and stone, deep blue night sky with a crescent moon, stars and a soft teal aurora, soft baked ambient occlusion under the table and along the buildings, a few cozy props such as a snowman, wooden crates and a small bench, gentle falling snow, warm golden light against cool blue shadows, bright enough to see every object clearly, subtle satin sheen on the blue table, looks like a macro photo of a beautifully crafted handmade miniature, keep all object shapes simple and rounded, clean and bright, high contrast white ball clearly visible, 16:9, no text, no people, no logo

### 새 광장 섬 — 낮·밤 두 장 (목표 그림 받음 12/26 = `island-day-goal.jpg`·`island-night-goal.jpg`, 만든 모습 = `island-*-done.jpg`, 방법은 `plaza/redesign.md` 4-1장)
**낮**: `ref/graphics/island-day-now.jpg`를 같이 붙이고 (뽑은 그림은 `island-day-goal.jpg`로)
> In the same composition, camera angle, building layout and rounded low-poly toy style as the attached image, a cozy snowy seaside village plaza on a clear late winter afternoon, a red capsule-toy shop on the left, a curved stone path leading past small pastel shops, a calm round harbor cove with small wooden rowboats, a low wooden fence, iron street lamps and string light bulbs, a large modern glass building on dark stone pillars in the background, thick soft fresh snow with realistic fine powdery grain, tiny sparkling crystals, gently rounded edges and soft cool blue shadows, small snowdrifts gathering along the walls, fence posts and path edges, slightly wet stone paving with subtle natural stone texture and thin joints, fine realistic wood grain on the fence and boats, subtly textured painted plaster walls, clean glass windows with soft sky reflections, soft baked ambient occlusion under the eaves, trees, benches and along the building bases so everything feels firmly grounded, low warm golden sunlight with long soft shadows, calm clear teal water with gentle ripples, looks like a macro photo of a beautifully crafted handmade miniature, keep all buildings and object shapes simple and rounded and in the same positions, keep the original colors, clean and bright, uncluttered walkable path, 16:9, leave the signs as they are, no new text, no people, no logo, no Christmas tree

**밤**: `ref/graphics/island-night-now.jpg`를 같이 붙이고 (뽑은 그림은 `island-night-goal.jpg`로)
> In the same composition, camera angle, building layout and rounded low-poly toy style as the attached image, the same cozy snowy seaside village plaza on a clear winter night, warm golden light spilling out of the shop windows and doors onto the snow and stone path in soft window-shaped pools, iron street lamps and small lanterns casting round warm glows that fade gently into cool blue snow, string light bulbs with small soft halos, thick soft fresh snow with realistic fine powdery grain and tiny sparkling crystals near the lights, small snowdrifts gathering along the walls, fence posts and path edges, slightly wet stone paving with subtle natural stone texture and long blurry warm reflections, calm dark teal harbor water with soft vertical reflections of the lamps and shops, fine realistic wood grain on the fence and boats, subtly textured painted plaster walls, soft baked ambient occlusion under the eaves, trees and along the building bases, deep blue starry sky, bright enough to walk around and not gloomy, looks like a macro photo of a beautifully crafted handmade miniature, keep all buildings and object shapes simple and rounded and in the same positions, keep the original colors, uncluttered walkable path, 16:9, leave the signs as they are, no new text, no people, no logo, no Christmas tree

### 겨울 마을 — 낮·밤 두 장 (12/26, 뽑은 그림은 `village-day-goal.jpg`·`village-night-goal.jpg`로)
같은 자리 다시 찍기 = `node scripts/village-shot.cjs <폴더> street day,night` (5-5장).
**낮**: `ref/graphics/village-day-now.jpg`를 같이 붙이고:
> In the same composition, camera angle, building layout and rounded low-poly toy style as the attached image, a cozy snowy lakeside village on a clear late winter afternoon, a two-story furniture shop with an orange tiled roof, wooden sign and striped awning on the left, a curved dark asphalt road with sidewalks leading along a round frozen skating lake on the right, a wooden bench, an iron street lamp and wooden poles with string light bulbs, rows of small pastel houses and snowy pine trees on gentle hills in the background, thick soft fresh snow with realistic fine powdery grain, tiny sparkling crystals, plump rounded snow caps on the roofs, lamp, bench, poles and awning, soft cool blue shadows, small snowdrifts gathering along the curbs, walls and tree trunks, slightly wet road with subtle fine asphalt texture and thin patches of packed snow and soft tire tracks along its edges, stone-paved sidewalks with subtle natural stone texture and thin joints half covered by snow, fine realistic wood grain on the bench, sign and window frames, subtly textured painted walls, clear shop windows with visible depth showing beds, sofas and shelves inside the room, closed curtains in the small houses, pale turquoise lake ice with faint frosty scratches and soft sky reflections, soft baked ambient occlusion under the eaves, bench, trees and along the building bases so everything feels firmly grounded, low warm golden sunlight with long soft shadows, looks like a macro photo of a beautifully crafted handmade miniature, keep all buildings and object shapes simple and rounded and in the same positions, keep the original colors, clean and bright, uncluttered road, 16:9, leave the sign as it is, no new text, no people, no cars, no logo, no Christmas tree

**밤**(마을 기본 시간): `ref/graphics/village-night-now.jpg`를 같이 붙이고:
> In the same composition, camera angle, building layout and rounded low-poly toy style as the attached image, the same cozy snowy lakeside village on a clear winter night, warm golden light spilling out of the furniture shop windows onto the snow and sidewalk in soft window-shaped pools, clear shop windows with visible depth showing beds, sofas and shelves inside a warmly lit room, iron street lamps casting round warm glows that fade gently into cool blue snow, string light bulbs with small soft halos over the lake, rows of small houses in the background with closed curtains softly glowing from inside, thick soft fresh snow with realistic fine powdery grain and tiny sparkling crystals near the lights, plump rounded snow caps on the roofs, lamp, bench, poles and awning, small snowdrifts gathering along the curbs and walls, slightly wet dark asphalt road with subtle fine texture and long blurry warm reflections of the lamps and shop, stone-paved sidewalks half covered by snow, frozen lake ice with faint frosty scratches and soft blurry reflections of the string lights, fine realistic wood grain on the bench, sign and window frames, subtly textured painted walls, soft baked ambient occlusion under the eaves, bench, trees and along the building bases, deep blue starry sky with a soft teal aurora, bright enough to walk around and not gloomy, looks like a macro photo of a beautifully crafted handmade miniature, keep all buildings and object shapes simple and rounded and in the same positions, keep the original colors, uncluttered road, 16:9, leave the sign as it is, no new text, no people, no cars, no logo, no Christmas tree

## 7. 나머지 경기장을 여러 대화에서 동시에 (12/26 사용자)
경기장 하나 = 대화 하나. **목표 그림 7장은 다 받음(12/26)** = `ref/graphics/<id>-goal.jpg` (교육장 `training` · 지하 주차장 `parking` · 퇴근길 `evening` · 출근길 `commute` · 소풍길 `picnic` · 해변 `beach` · 눈 오는 밤 `snow`). 새 대화에 보낼 글(이름만 바꿈):
> `test` 브랜치를 받아서 docs/dev/graphics.md 5-3장(공용 도구와 동시에 작업할 때 규칙)을 읽고, 교육장 `training` 경기장을 새 그래픽으로 만들어 줘. 목표 그림은 docs/dev/ref/graphics/training-goal.jpg야. 체육관·교실·빵집과 같은 방식으로 하고, 다른 경기장 작업이 동시에 진행 중이니 규칙을 꼭 지켜 줘. 다 되면 목표 그림과 나란히 보여 주고 test까지만 올려 줘.
- **사용자 PC 폴더에서 다른 AI로 할 때**: 폴더 하나에 AI 하나만(동시에 하려면 저장소를 다른 폴더에 하나 더 받기). 올리기는 사용자가 GitHub Desktop으로. 굽기엔 python + Pillow 필요, `look-shot`은 playwright가 없으면 `npx vite` 켜고 `/?bg=<id>`로 눈으로 확인.
- 사이버펑크 옥상은 아직 상점에 없는 시안이라 뺌.

## 안 하기로 한 것 (제안, 까닭)
- 진짜 구석 그늘(SSAO) — 노트북에 무거움(11/29 사용자 확인).
- 화면 전체 빛 번짐(bloom)·배경 흐림 — 화면을 여러 번 그림(번짐은 `vfx.md`에서도 안 씀).
- 진짜 거울 반사 · 실시간 전등 늘리기 — 경기장 전체 계산이 늘어남.
- 해상도만 올리기 · 모양을 잘게 쪼개기 — 사양에 비해 티가 안 남.
