# 📖 팁 구조물 (놀이마다 옆에 서 있는 길잡이)

놀이하는 곳 옆에 똑같이 생긴 구조물을 세우고, 누르면(E) 초급·중급·고급 팁 창이 뜬다. 튜토리얼(`tutorial.md`)은 '처음 온 사람용 전체 설명', 이건 '그 자리에서 보는 팁'.

## 1. 지금 (1안 '펼친 책' 사용자 확정, 10곳 모두 세움 — 사용자 테스트 전)
| 광장 6곳 (물건 id) | 마을 4곳 |
|---|---|
| 탁구대 `tipTable` · 낚시터 `fishBoard` · 대어잡이 배 `tipBoat` · 09시 주차장 · 자동차 강화 전시대 · 눈싸움 (id·자리 = `island/layouts.js`의 `tips`, `campusLayout.js`의 `TIPS`) | 얼음 호수 · 눈썰매 · 눈사람 마당 · 탁구 쉼터 (`village/tipBooks.js`) |

- 누르거나 앞에서 E → 팁 창. 겨울이 아니면(`SEASON_WINTER` 끔) 눈싸움 책은 안 세움.
- 모형 `src/games/tips/stand.js` `book(상징)`: 상징은 `EMBLEM`, 밤이면 등불과 책장이 은은하게 켜짐(`userData.glow`·`nightFx`), 책엔 눈이 안 덮임(`noSnow`).
- 글·그림 `tipsText.js`, 창 `tipsWin.js`·`tipsWin.css`: 초급·중급·고급, 한 탭에 팁 3개. 크림 단추 = '중급 보기' → '고급 보기' → '다 봤어요'. 낚시만 끝에 '고양이' 덤 탭. 마지막 장 맨 아래엔 가짜 팁 한 줄(`ui/funLines.js`의 `book:<묶음>` — 새 책을 만들면 거기에도 추가). 열린 동안 걷기 글쇠 막힘, 빠른 매치가 잡히면 닫힘.
- 광장 연결 `plazaTips.js`의 `BOOK`(물건 id → 팁 묶음)·`openBook(묶음)`(튜토리얼·대단장에서도 부름) + `ui/plazaNearE.js`의 E 글. 모형 보기 `/tips-mock.html?v=book|three`.
- 팁 글은 넣기 전에 그 놀이 문서·코드의 숫자와 맞는지 확인. 놀이 규칙이 바뀌면 여기 글과 튜토리얼도 같이. 책 자리를 옮기면 지도 그림 다시 찍기(`map.md`).
- **광장 게시판(업데이트·미션·치는 방법 종이)은 없앰**(12/28 사용자) — 업데이트·튜토리얼은 메뉴에서.

## 4. 참고 그림 프롬프트 (모양을 더 다듬고 싶을 때)
```
A giant open storybook on a carved wooden lectern with an octagonal stone base, standing outdoors on a snowy seaside plaza at dusk. Cream pages with a simple ink drawing of a fishing bobber and a fish, burgundy leather cover with small gold corners, a red ribbon bookmark hanging over the front edge. Behind the book a slim black iron post rises, topped with a big red-and-white fishing bobber on a gold cap, and a curved iron arm holds a small glowing hexagonal lantern. Small pillows of snow on the base and lantern. About as tall as one and a half persons. Stylized low-poly 3D game prop, soft rounded shapes, toon shading, warm lantern light against a pink and blue winter sky, clean composition, three-quarter front view, no text, no people, no watermark.
```

## 안 하기로 한 것
- 물음표 등 · 칠판 모양(12/28, 펼친 책으로).
