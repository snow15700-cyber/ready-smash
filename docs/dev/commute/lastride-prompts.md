# ❄️ '마지막 퇴근길' 엔딩 컷 — AI 그림 프롬프트 (2단계, 12/17 · 12/19 간접 원칙으로 고침)

> `lastride.md` 10장(컷씬 A = 그림 한 장씩 + 천천히 확대 + 자막)용. 사용자가 뽑은 그림은 `docs/dev/ref/lastride/`에 넣어 주면, 그걸 목표로 맞춤. 대본 = `lastride-script.md`.

## 🕯️ 원칙: 사람 대신 흔적 (12/19 사용자 확정)
- 그림에 **사람·손·몸·얼굴은 하나도 안 나온다.** 사람이 *있었던* 흔적만: 물건(신발·컵·폰), 자국(발자국·손자국·눌린 쿠션), 빛(문틈 불빛·창), 빈자리.
- 행동과 감정은 **자막이 말하고**, 그림은 공간과 흔적만 보여 준다(겹치면 설명이 됨). 빈자리에 플레이어 자신이 들어가게.
- 그래서 공통 꼬리말에 `no people, no hands, no human figures`를 넣었다. 그래도 손이 나오면 다시 뽑기.

## 0. 그림체 — ✅ **1 붓결 유화로 확정(12/17 사용자)**
- 장면 글 뒤에 붙는 꼬리: `, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9`
- (고르기 때 버린 것: 2 잔잔한 애니메이션 배경, 3 낮은 폴리곤)

**공통 꼬리말 (모든 프롬프트 끝에 붙이기)**
```
, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

## ✂️ 바로 붙여넣기 (그림 1장 = 아래 한 칸 통째로 복사)
> 아래 칸 하나가 그림 한 장이에요. 칸 안의 글을 **통째로 복사해서 그대로** 붙여넣으면 돼요(장면 + 붓결 유화 + 공통 꼬리말이 이미 다 합쳐져 있음). 뽑은 그림 이름은 칸 제목처럼 `1-1.png`, `2-4.png` … 로 저장해 주세요.
> 🔁 = 간접 원칙으로 바뀐 장면(12/19). 엔딩 ③은 **3-2·3-3만 다시 뽑기**(3-1·3-4·3-5는 받은 그림 그대로).

### ① 같은 담요

**1-1.png** 🔁
```
a snowy apartment hallway at night, a single line of fresh footprints in the snow ending at a closed front door, a thin line of warm yellow light glowing under the door, empty and quiet, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**1-2.png** 🔁
```
an apartment entryway floor, a pair of wet snow-covered women's boots placed right next to a pair of men's indoor slippers, a small puddle of melting snow, warm indoor light, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**1-3.png** 🔁
```
a windowsill at night with two mugs side by side, two thin threads of steam rising and merging into one, the edge of a knitted blanket, a snowy city with many warm lit windows outside, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**1-4.png** 🔁
```
a large window at night, outside the snowy city lights are going out one by one into darkness, in the glass only the reflection of one small warm lamp inside the room remains, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**1-5.png** 🔁
```
macro shot of a window pane with frost slowly spreading across it, two faint handprints on the glass fading under the frost, soft white light behind, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

### ② 내일 봐

**2-1.png** 🔁
```
an apartment door half open with warm light inside, a pair of snowy women's boots just taken off at the threshold, melting snow on the doormat, empty hallway, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**2-2.png**
```
two bowls of overcooked instant ramen on a small table, steam gone, two pairs of chopsticks, warm lamp light, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**2-3.png** 🔁
```
an empty sofa at night seen from the side, one knitted blanket draped across both seats, two indentations in the cushions close together with a small gap between them, cold blue snow light from a window, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**2-4.png** 🔁
```
two glasses of water on a low table at night, the surface of one glass trembling with tiny ripples while the other is perfectly still, warm lamp light from the left, cold blue snow light from a window on the right, a knitted blanket edge, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**2-5.png** 🔁
```
a smartphone lying face up on a coffee table in a dark room, the screen glowing, a messaging app with a long typed message left unsent in the input box, blurred text, a blanket falling off the sofa edge, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**2-6.png** 🔁
```
a second smartphone lying on the other end of a dark sofa, its screen glowing faintly, a very short typed message left unsent in the input box, blurred text, the two screens' glows facing away from each other, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

### ③ 닿지 않는 길

**3-1.png** ✅ 받음
```
a small car half buried in snow on an empty dark road at night, only a faint interior light glowing inside, heavy blizzard, lonely and tragic, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**3-2.png** 🔁
```
a smartphone in a dashboard holder inside a dark car, the map screen shows two dots on a white snowy map with a dotted line between them, distance label, a frosted windshield behind, blurred text, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**3-3.png** 🔁
```
the inside of a frosted car windshield, a small clear patch wiped earlier with faint finger streaks, frost slowly creeping back over it, outside only a white wall of snow, desperate and quiet, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**3-4.png** ✅ 받음
```
a smartphone lying on a car seat during an active phone call that has lasted a long time, the in-call screen shows only a large call duration timer at the top and a single red end-call button at the bottom, no green answer button, no incoming call screen, the screen is the only light in a dark freezing car, frost creeping on the screen edges, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**3-5.png** ✅ 받음
```
a smartphone map screen, two dots far apart on a white map, one dot no longer moving, cold blue light, deeply sad, blurred text, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

### ④ 식탁의 불빛

**4-1.png** 🔁
```
a family home entryway, a father's leather shoes, a mother's slippers and a young woman's snowy boots placed together side by side, warm light, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**4-2.png**
```
a Korean family dinner table with a pot of kimchi stew, three spoons, a TV remote put down beside a dark TV, warm kitchen light, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**4-3.png** 🔁
```
close-up of a rice bowl at a family dinner table with one extra piece of rolled omelette placed on top of the rice, a pair of chopsticks resting on the bowl edge, warm and tender, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**4-4.png** 🔁
```
a smartphone lying face up on a dinner table beside a rice bowl, a few messages glowing on the screen, warm light from above, blurred text, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**4-5.png**
```
a small house seen from outside in heavy snow at night, one warm yellow kitchen window glowing, quiet and safe, soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```


## 🖍️ 그림체 시안 2: 거친 크레파스 + 꿈틀거리는 선 (12/19 사용자 제안 — 0장 '붓결 유화' 확정을 바꿀지 시험 중)
> 사용자가 본 인스타 릴스 느낌: 크레파스·파스텔로 거칠게 칠한 털실(러그) 같은 질감, 굵고 삐죽한 검은 테두리, 색 4~5개만 쓴 강한 대비, 선과 질감이 1초에 8~12번 다시 그려진 듯 **꿈틀거림(라인 보일)**, 종이 조각에 손글씨 자막.
- **먼저 3장만 시험**(아래 칸 통째로 복사) → 유화 그림과 나란히 보고 바꿀지 정하기. 받은 그림은 `docs/dev/ref/lastride/crayon-1-1.png`처럼.
- 바꾸기로 하면: 위 '바로 붙여넣기' 칸마다 유화 부분(`soft oil painting with visible brush strokes, warm and melancholic, muted palette with amber and pale blue,`)을 아래 크레파스 부분으로 바꾼 것을 Claude가 모두 다시 써 줌. 엔딩 ③에서 받은 유화 3장(3-1·3-4·3-5)도 다시 뽑아야 함.
- 크레파스 부분: `gritty hand-drawn animation frame, rough oil pastel and crayon strokes with a fuzzy tufted-rug texture, heavy grain and speckled noise over every surface, thick jagged black outlines, posterized flat color blocks using only four or five colors, deep navy and pale blue shadows with warm amber lights, high contrast, rotoscoped indie music video look,`
- **꿈틀거림·종이 자막은 게임 코드로**(그림 AI는 멈춘 그림만 만듦): 그림을 0.1초마다 살짝 일렁이게(그림 한 장으로 가능, 무겁지 않음) + 자막을 찢은 종이 조각 위 손글씨로. 그림 안에는 글자 없음 그대로.

**crayon-1-1.png**
```
a snowy apartment hallway at night, a single line of fresh footprints in the snow ending at a closed front door, a thin line of warm yellow light glowing under the door, empty and quiet, gritty hand-drawn animation frame, rough oil pastel and crayon strokes with a fuzzy tufted-rug texture, heavy grain and speckled noise over every surface, thick jagged black outlines, posterized flat color blocks using only four or five colors, deep navy and pale blue shadows with warm amber lights, high contrast, rotoscoped indie music video look, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**crayon-2-3.png**
```
an empty sofa at night seen from the side, one knitted blanket draped across both seats, two indentations in the cushions close together with a small gap between them, cold blue snow light from a window, gritty hand-drawn animation frame, rough oil pastel and crayon strokes with a fuzzy tufted-rug texture, heavy grain and speckled noise over every surface, thick jagged black outlines, posterized flat color blocks using only four or five colors, deep navy and pale blue shadows with warm amber lights, high contrast, rotoscoped indie music video look, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

**crayon-3-1.png**
```
a small car half buried in snow on an empty dark road at night, only a faint interior light glowing inside, heavy blizzard, lonely and tragic, gritty hand-drawn animation frame, rough oil pastel and crayon strokes with a fuzzy tufted-rug texture, heavy grain and speckled noise over every surface, thick jagged black outlines, posterized flat color blocks using only four or five colors, deep navy and pale blue shadows with warm amber lights, high contrast, rotoscoped indie music video look, cinematic composition, 16:9, no people, no hands, no human figures, no text, no letters, no watermark, no visible faces, 16:9 aspect ratio, high detail
```

## 장면 글만 모아 보기

## 1. 엔딩 ① 같은 담요 (5컷)
1. `a snowy apartment hallway at night, a single line of fresh footprints in the snow ending at a closed front door, a thin line of warm yellow light glowing under the door, empty and quiet`
2. `an apartment entryway floor, a pair of wet snow-covered women's boots placed right next to a pair of men's indoor slippers, a small puddle of melting snow, warm indoor light`
3. `a windowsill at night with two mugs side by side, two thin threads of steam rising and merging into one, the edge of a knitted blanket, a snowy city with many warm lit windows outside`
4. `a large window at night, outside the snowy city lights are going out one by one into darkness, in the glass only the reflection of one small warm lamp inside the room remains`
5. `macro shot of a window pane with frost slowly spreading across it, two faint handprints on the glass fading under the frost, soft white light behind`

## 2. 엔딩 ② 내일 봐 (6컷)
1. `an apartment door half open with warm light inside, a pair of snowy women's boots just taken off at the threshold, melting snow on the doormat, empty hallway`
2. `two bowls of overcooked instant ramen on a small table, steam gone, two pairs of chopsticks, warm lamp light`
3. `an empty sofa at night seen from the side, one knitted blanket draped across both seats, two indentations in the cushions close together with a small gap between them, cold blue snow light from a window`
4. `two glasses of water on a low table at night, the surface of one glass trembling with tiny ripples while the other is perfectly still, warm lamp light from the left, cold blue snow light from a window on the right, a knitted blanket edge`
5. `a smartphone lying face up on a coffee table in a dark room, the screen glowing, a messaging app with a long typed message left unsent in the input box, blurred text, a blanket falling off the sofa edge`
6. `a second smartphone lying on the other end of a dark sofa, its screen glowing faintly, a very short typed message left unsent in the input box, blurred text, the two screens' glows facing away from each other`

## 3. 엔딩 ③ 닿지 않는 길 (5컷)
1. `a small car half buried in snow on an empty dark road at night, only a faint interior light glowing inside, heavy blizzard, lonely and tragic`
2. `a smartphone in a dashboard holder inside a dark car, the map screen shows two dots on a white snowy map with a dotted line between them, distance label, a frosted windshield behind, blurred text`
3. `the inside of a frosted car windshield, a small clear patch wiped earlier with faint finger streaks, frost slowly creeping back over it, outside only a white wall of snow, desperate and quiet`
4. `a smartphone lying on a car seat during an active phone call that has lasted a long time, the in-call screen shows only a large call duration timer at the top and a single red end-call button at the bottom, no green answer button, no incoming call screen, the screen is the only light in a dark freezing car, frost creeping on the screen edges`
5. `a smartphone map screen, two dots far apart on a white map, one dot no longer moving, cold blue light, deeply sad, blurred text`

## 4. 엔딩 ④ 식탁의 불빛 (5컷)
1. `a family home entryway, a father's leather shoes, a mother's slippers and a young woman's snowy boots placed together side by side, warm light`
2. `a Korean family dinner table with a pot of kimchi stew, three spoons, a TV remote put down beside a dark TV, warm kitchen light`
3. `close-up of a rice bowl at a family dinner table with one extra piece of rolled omelette placed on top of the rice, a pair of chopsticks resting on the bowl edge, warm and tender`
4. `a smartphone lying face up on a dinner table beside a rice bowl, a few messages glowing on the screen, warm light from above, blurred text`
5. `a small house seen from outside in heavy snow at night, one warm yellow kitchen window glowing, quiet and safe`

## 받은 그림 (`docs/dev/ref/lastride/`)
- ✅ **엔딩 ③ 5장 `3-1`~`3-5.webp`**(12/19, 2000×1125). 게임에 넣을 때 할 일: 오른쪽 아래 ✦ 표시 가리기(살짝 확대·잘라 내기) · 폰 화면 속 흐린 글자 자리 위에 진짜 글자를 코드로 얹기(3-2·3-5 지도 = '2.4km'·'1.2km', 3-4 통화 = 시간 숫자가 올라감) · 웹용으로 줄이기(한 장 150KB 이하).
  - 3-2(엄지손가락)·3-3(손)은 사람이 나와서 **다시 뽑기**(12/19 간접 원칙).
  - 3-1 차 안 불빛이 촛불 — 대본의 '실내등'을 '촛불 하나'로 바꿔도 좋음(사용자 확인).
  - 3-4 ✅ 다시 뽑음(12/19): 통화 중 화면(빨간 끊기 단추 하나 + `00:48:12`). ✦ 표시가 오른쪽 아래에 **2개**(하나는 조금 위) — 둘 다 가리기. 통화 시간은 그림 숫자 자리에 코드로 **48:12부터 1초씩 올라가게**(🎬 5에서도 계속, 사용자와 정함 12/19).

## 남은 일
- 엔딩 ①·②·④ 뽑기 + ③ 3-2·3-3 다시 뽑기(사용자, 간접 원칙 프롬프트로).
