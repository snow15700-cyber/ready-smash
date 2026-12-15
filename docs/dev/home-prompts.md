# 🏠 내 집 — AI 참고 그림 프롬프트

> `home.md`의 단계별 **참고 그림(목표 그림)** 프롬프트 모음(`principles.md` 1장: 말 말고 그림으로 먼저 정하기).
> **흐름**: Claude가 단계 시작 때 프롬프트를 여기에 적음 → 사용자가 AI 도구로 뽑아 마음에 드는 것을 `docs/dev/ref/home/<단계>-<이름>.jpg`로 올림(또는 채팅에 붙임) → Claude가 그 그림을 보고 3D(코드로 만든 낮은 폴리곤 모델)·화면을 만들어 **나란히 비교 스크린샷**.
> AI 그림은 **목표 느낌**이지 그대로 옮기는 게 아님: 우리 게임은 코드로 만든 낮은 폴리곤 3D라 아주 자잘한 무늬·글자는 못 따라감 → 프롬프트도 그쪽으로 씀.

## 쓰는 법
- 컷마다 **프롬프트 + 공통 꼬리말**. 같은 AI 도구의 **같은 대화창에서 이어서** 뽑으면 그림체가 맞음.
- 그림에 **글자 없음**(간판·이름은 코드로 얹음).
- 사람이 나오면 우리 캐릭터처럼: `a chubby round-headed toy figure character`(2~3등신, 얼굴 단순).
- 한 장면에 3~4장 뽑아 고르기. 고른 그림 파일 이름과 고른 까닭 한 줄을 아래 '고른 그림' 칸에 적음.

## 공통 꼬리말 (집·가구·건물)
```
, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, bright cheerful daylight, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```
- 컷신·밤 장면은 `bright cheerful daylight` 대신 `warm golden evening light` 등으로 바꿔 씀(바꾼 줄을 적어 두기).

---

## 0단계 🎨 시안 — 집 모양 · 차고 · 가구점 (지금 필요)

### 0-1. 원룸 (저렴)
1. `Interior of a small cozy one-room studio apartment seen from a three-quarter view behind a toy character, wooden floor, one bed, a small desk and chair, a round rug, a potted plant, a small fish tank, one window with daylight, plenty of empty floor space for furniture`
2. `Small cozy seaside cabin one-room interior, wooden plank walls, a round window looking at the sea, a bed, a small table, a hanging lamp, a fishing rod leaning on the wall, three-quarter view`
3. `Small cozy campus dormitory room, single bed, study desk with a lamp, a bookshelf, a cork board, a window with trees outside, three-quarter view`

### 0-2. 투룸 (비쌈) — **통창 벽**이 생김(8단계)
1. `Cozy two-room apartment interior, a living room and a bedroom connected by an open doorway, the living room has a huge floor-to-ceiling panoramic window wall looking out over a sunny beach, a sofa facing the window, a small table, three-quarter view`
2. `Two-room modern loft interior with a large glass window wall showing a snowy village street at night with warm street lamps, cozy warm lights inside, a sofa, a rug, a fish tank, three-quarter view` (꼬리말 빛 줄 → `warm cozy night light`)

### 0-3. 쓰리룸 (더 비쌈)
1. `Spacious cozy three-room home interior, living room with a giant panoramic window wall, a bedroom, and a hobby room with a table tennis paddle display wall and a trophy shelf, open doorways between rooms, three-quarter view from above`
2. `Cutaway dollhouse view of a cozy three-room house, roof removed, living room with big aquarium, bedroom, hobby room with fishing trophies, warm and playful`

### 0-4. 🚗 작은 차고 (광장, 09시 주차 빌딩과 다른 곳)
1. `A small cute single-car garage building in a sunny campus plaza, rounded roof, a big roll-up door half open with a small red roadster inside, a little potted plant and a mailbox, a stone path leading to it`
2. `A tiny cozy detached garage with a pastel blue door and a round lamp above it, a small car peeking out, standing at the edge of a plaza next to trees`

### 0-5. 🛋️ 가구점 (광장)
1. `A small cozy furniture shop building in a sunny campus plaza, big display window showing a sofa, a lamp and a rug, a striped awning, a wooden sign board without text, potted plants by the door`
2. `A cute low-poly furniture store with an outdoor display of chairs and a small table on the sidewalk, warm wooden facade, round windows`

### 0-7. 🏢 부동산 (광장 — 집 사기·넓히기, 12/15 사용자: **지붕 위에 큰 열쇠**)
1. `A small cute real estate office building in a sunny campus plaza, a giant shiny golden house key sculpture standing proudly on top of the roof as the shop's landmark (the key is as big as half the building), a big front window showing tiny house models on little display stands (a wooden cabin, a square cottage, a two-room house with a big glass wall), a light blue door, potted plants and a small bench by the door, a round sign board without text`
2. `A cozy low-poly real estate agency shaped like a little house with a steep blue tiled roof, a huge golden key lying diagonally across the roof ridge like a giant rooftop sign, a striped awning over a display window full of tiny house models, flower boxes under the window, a mailbox shaped like a tiny house`
3. `Front three-quarter view of a cheerful little real estate shop, its rooftop topped with an oversized golden key standing upright on a small round pedestal, the key's round head has a house-shaped cutout, warm cream walls, blue window frames, a display window with miniature houses, stone path in front`
- 공통 꼬리말 그대로(`bright cheerful daylight` …). 열쇠가 작게 나오면 `the key must be clearly visible from far away` 를 덧붙이기.

### 0-6. 기본 가구 8개 (스타터팩) — 한 장에 모아 보기
1. `A neat game item sheet of 8 cozy furniture pieces on a plain light background, evenly spaced: a single bed, a small desk, a chair, a round rug, a floor lamp, a potted plant, a small fish tank, a picture frame, each shown from the same three-quarter angle`

### 고른 그림
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| 0-1 원룸 (프롬프트 2 바닷가 오두막) | `ref/home/0-1-seaside-cabin.jpg` | ❓ 사용자에게 묻는 중 |
| 0-2 투룸 (프롬프트 2 눈 오는 밤 통창) | `ref/home/0-2-snowy-loft.jpg` | ❓ 사용자에게 묻는 중 |
| 0-3 쓰리룸 (프롬프트 1 취미방) | `ref/home/0-3-hobby-room.jpg` | ❓ 사용자에게 묻는 중 |
| 0-4 차고 (프롬프트 1 빨간 로드스터) | `ref/home/0-4-garage.jpg` | ❓ 사용자에게 묻는 중 |
| 0-5 가구점 (프롬프트 1 줄무늬 차양) | `ref/home/0-5-furniture-shop.jpg` | ❓ 사용자에게 묻는 중 |
| 0-6 기본 가구 8개 (프롬프트 1) | `ref/home/0-6-starter-8.jpg` | ❓ 사용자에게 묻는 중 |
| 0-7 부동산 (프롬프트 2 지붕 위 큰 금 열쇠, 12/15) | `ref/home/0-7-key-roof-office.jpg` | ✅ 지붕 위에 큰 열쇠(사용자 요청 그대로) |

---

## 나중 단계 (그 단계 시작할 때 프롬프트를 여기에 채움)
- **1단계 👕 옷 세트**: 기존 '탁구 색 + 유리' 화면 안의 칸 3개라 그림은 **필요 없음**(원하면 화면 시안 스크린샷으로 고르기).
- **2-2단계 🚗 차고 → 집 컷신**: 콘티 그림 5~6장(차고 문 열림 · 광장을 빠져나감 · 짧은 길 · 집 앞 도착 · 다 같이 내림).
- **3단계 🛋️ 가구점 창·꾸미기**: 가구점 안 모습, 가구 더 그리기(카테고리별 시트).
- **6단계 🏆 전시**: 수조(물고기가 헤엄치는) · 도감 책장 · 어탁 액자 · 대어잡이 폴라로이드 액자 · 탁구채 벽걸이 · 트로피 장 · 기록 액자 · 연습 탁구대 · 집 앞 차고 · 고양이와 반려동물이 집에서 노는 모습.
- **7단계 🏗️ 넓히기**: 증축 전후 비교 그림.
- **8단계 🪟 통창**: 배경별(출근길·소풍길·해변·눈 오는 밤·우주·깊은 바닷속·사이버펑크) 통창 너머 풍경 — 실제 게임 배경 스크린샷을 같이 붙여 "이 장면이 창밖으로 보이게"로 뽑음.
