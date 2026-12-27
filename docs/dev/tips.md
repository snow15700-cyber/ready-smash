# 📖 팁 구조물 (놀이마다 옆에 서 있는 길잡이)

놀이하는 곳 옆에 똑같이 생긴 구조물을 세우고, 누르면(E) 초급·중급·고급 팁 창이 뜬다. 튜토리얼(`tutorial.md`)은 '처음 온 사람용 전체 설명', 이건 '그 자리에서 보는 팁'.

## 1. 지금 (12/28)
- **시안만 있음 — 게임에는 아직 없음.** `/tips-mock.html`(`?v=book|lamp|easel|three&time=day|dusk|night&win=1&lv=0~2&far=1`), 진짜 광장의 낚시 게시판 자리에 세워 봄. **모양은 사용자가 고르기 전.**
- 1안 펼친 책(추천) · 2안 물음표 등 · 3안 칠판. 모형 = `src/games/tips/stand.js`(`EMBLEM` = 위에 올리는 상징, 진짜 불빛 없이 빛 번짐 그림) · 창 = `tipsWin.js`·`tipsWin.css`('조용한 모양', 휴대폰도 같음).
- 창: 한 단계에 팁 3개(그림 + 제목 + 한 줄). 크림 단추 = '중급 보기' → '고급 보기' → '다 봤어요'.

## 2. 놓을 곳 (제안 — 사용자 확인 전)
| 광장 6곳 | 마을 4곳 |
|---|---|
| 탁구대 · 낚시터(옛 낚시 게시판과 바꿈) · 대어잡이 배 · 09시 주차장 · 자동차 강화 전시대 · 눈싸움 | 얼음 호수 · 눈썰매 · 눈사람 마당 · 탁구 쉼터 |

## 3. 만드는 순서
1. 모양 고르기(시안) → 2. 낚시터 한 곳만 게임에 넣고 사용자 테스트(옛 게시판의 🐱 고양이 글도 옮기기, `fishing/board.js`) → 3. 나머지 광장 5곳 글·그림 → 4. 마을 4곳
- 팁 글은 넣기 전에 그 놀이 문서·코드의 숫자와 맞는지 확인. 넣은 뒤 지도 그림 다시 찍기(`map.md`).

## 4. 참고 그림 프롬프트 (모양을 더 다듬고 싶을 때)
```
A giant open storybook on a carved wooden lectern with an octagonal stone base, standing outdoors on a snowy seaside plaza at dusk. Cream pages with a simple ink drawing of a fishing bobber and a fish, burgundy leather cover with small gold corners, a red ribbon bookmark hanging over the front edge. Behind the book a slim black iron post rises, topped with a big red-and-white fishing bobber on a gold cap, and a curved iron arm holds a small glowing hexagonal lantern. Small pillows of snow on the base and lantern. About as tall as one and a half persons. Stylized low-poly 3D game prop, soft rounded shapes, toon shading, warm lantern light against a pink and blue winter sky, clean composition, three-quarter front view, no text, no people, no watermark.
```

## 안 하기로 한 것
(아직 없음)
