# 📦 쉿, 낚시 금지 — 그림 프롬프트 (3단계)

> `stealth-fishing.md` 3장 '사장님 연출'의 그림. 급한 순서 = ① → ② → ③. 다 안 뽑아도 됨: 없는 표정은 진지한 얼굴로, 없는 컷신은 검은 화면에 글만 나옴.

## 쓰는 법
1. 칸을 **통째로 복사**해서 그림 AI에 붙여넣기(꼬리말까지 들어 있음). `docs/dev/ref/stealth/`의 참고 사진도 같이 넣기.
2. **같은 대화창에서 이어서** 뽑아야 얼굴이 맞음. 한 칸에 3~4장 뽑아 하나 고르기.
3. 고른 그림을 **파일 이름과 함께 채팅에 붙이기**(예: 'boss-calm'). 배경 지우기·크기 줄이기·게임에 넣기는 Claude가 함.
- 넣는 곳: `src/games/stealth/pics/<이름>.webp`(넣기만 하면 나옴. 표정은 배경을 지운 그림, 높이 1100 · 컷신은 1600×900). 원본은 `docs/dev/ref/stealth/`.
- 그림 안에 글자 없음(대사는 코드로).

## ① 사장님 표정 6장
**제일 먼저.** 참고 사진 `boss.jpg`를 같이 넣기. 첫 장(진지)이 마음에 들 때까지 뽑고, 나머지는 같은 대화창에서 이어서.

### `boss-calm` 진지 (기본)
```
Waist-up character portrait of the same seafood restaurant owner as the reference photo, redrawn as a full human character: a stocky Korean man in his late fifties, tanned weathered face, thick dark eyebrows, a curled brown moustache, a navy blue bandana with a white wave pattern tied on his head, white sleeveless undershirt, a worn navy waterproof apron with a simple cream fish emblem, strong forearms. Expression and pose: deadly serious spy-chief look, arms crossed, chin lowered, one eyebrow slightly raised. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

### `boss-glint` 눈 번뜩
```
Waist-up character portrait of the same seafood restaurant owner as the reference photo, redrawn as a full human character: a stocky Korean man in his late fifties, tanned weathered face, thick dark eyebrows, a curled brown moustache, a navy blue bandana with a white wave pattern tied on his head, white sleeveless undershirt, a worn navy waterproof apron with a simple cream fish emblem, strong forearms. Expression and pose: leaning forward with a sharp intense stare, a bright star-like glint in one eye, half of the face in shadow, holding a gleaming sashimi knife upright beside the face. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

### `boss-proud` 만족
```
Waist-up character portrait of the same seafood restaurant owner as the reference photo, redrawn as a full human character: a stocky Korean man in his late fifties, tanned weathered face, thick dark eyebrows, a curled brown moustache, a navy blue bandana with a white wave pattern tied on his head, white sleeveless undershirt, a worn navy waterproof apron with a simple cream fish emblem, strong forearms. Expression and pose: eyes closed with a deeply satisfied smirk, one thumb up, slow approving nod. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

### `boss-sweat` 식은땀
```
Waist-up character portrait of the same seafood restaurant owner as the reference photo, redrawn as a full human character: a stocky Korean man in his late fifties, tanned weathered face, thick dark eyebrows, a curled brown moustache, a navy blue bandana with a white wave pattern tied on his head, white sleeveless undershirt, a worn navy waterproof apron with a simple cream fish emblem, strong forearms. Expression and pose: trying to stay cool but clearly nervous, one big drop of sweat on the temple, eyes glancing sideways, stiff crooked smile. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

### `boss-miss` 그리움
```
Waist-up character portrait of the same seafood restaurant owner as the reference photo, redrawn as a full human character: a stocky Korean man in his late fifties, tanned weathered face, thick dark eyebrows, a curled brown moustache, a navy blue bandana with a white wave pattern tied on his head, white sleeveless undershirt, a worn navy waterproof apron with a simple cream fish emblem, strong forearms. Expression and pose: quiet wistful look, eyes looking far away to the side, soft sad smile, holding the bandana in one hand against the chest. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

### `boss-laugh` 큰 웃음
```
Waist-up character portrait of the same seafood restaurant owner as the reference photo, redrawn as a full human character: a stocky Korean man in his late fifties, tanned weathered face, thick dark eyebrows, a curled brown moustache, a navy blue bandana with a white wave pattern tied on his head, white sleeveless undershirt, a worn navy waterproof apron with a simple cream fish emblem, strong forearms. Expression and pose: huge open-mouthed hearty laugh, head tilted back, eyes squeezed shut, one hand on the belly. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

## ② 경비 아저씨 2장
잡혔을 때 창 옆에 크게 나옴. 참고 사진 `guard.jpg`를 같이 넣기.

### `guard-proud` 잡았다
```
Waist-up character portrait of a round middle-aged lake security guard, sleepy droopy eyes, a long drooping catfish-like moustache, a navy uniform with gold buttons, a peaked cap sitting slightly crooked, a flashlight. Expression and pose: triumphant smug grin, holding up an empty cardboard box in one hand like a trophy, pointing the flashlight at the viewer. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

### `guard-angry` 호루라기
```
Waist-up character portrait of a round middle-aged lake security guard, sleepy droopy eyes, a long drooping catfish-like moustache, a navy uniform with gold buttons, a peaked cap sitting slightly crooked, a flashlight. Expression and pose: blowing a whistle furiously with puffed red cheeks, moustache flying, pointing at the viewer. Body turned slightly to the right, looking toward the viewer, head and both shoulders fully inside the frame with empty space around them, plain flat light gray background. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, portrait orientation 4:5
```

## ③ 컷신 9장
장면마다 첫 장의 사장님·경비 그림을 같이 넣으면 얼굴이 맞음.

### `cut-1a` 칼 가는 새벽
```
Cinematic wide movie still. Extreme close-up of weathered hands sharpening a long sashimi knife on a wet whetstone, sparks and water droplets, a dark small harbor kitchen at dawn, a thin blue light from the window, a pair of narrowed eyes reflected on the blade. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-1b` 빈 상자
```
Cinematic wide movie still. A single ordinary upside-down cardboard box standing alone in the middle of a dark restaurant floor, lit by one dramatic heavenly spotlight from above with floating dust, treated like a legendary sacred weapon. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-1c` 첫 물고기
```
Cinematic wide movie still. Low angle shot, a small round orange fish leaping out of a tin bucket in front of a humble harbor seafood restaurant at golden sunrise, sparkling water drops frozen in the air, the restaurant owner's silhouette watching with a tear of pride. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-2a` 3년 만의 전화
```
Cinematic wide movie still. An old dusty red rotary telephone shaking violently on a wooden counter as it rings, motion lines, cobwebs breaking off, a tanned hand reaching for it in extreme slow-motion drama. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-2b` 늘어난 손전등
```
Cinematic wide movie still. Night at a snowy lake plaza with a wooden fence, three round security guards with long drooping moustaches sweeping flashlight beams through the fog, and in the foreground, a plain brown cardboard box turned upside down with a small handle-hole slot in the front, two round white eyes peeking out of the dark slot, hiding next to wooden barrels. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-2c` 감동한 빵집 주인
```
Cinematic wide movie still. A baker in a very tall white chef hat with a small curled moustache tasting one slice of raw fish in a cozy bakery, overwhelmed by the flavor, tears streaming, golden light and dreamy ocean waves exploding behind him, loaves of bread floating in the air. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-3a` 찻길을 건너는 상자
```
Cinematic wide movie still. Dramatic low angle from the asphalt of a snowy town road, a plain brown cardboard box turned upside down with a small handle-hole slot in the front, two round white eyes peeking out of the dark slot, sitting in the middle of a crosswalk, frozen in the blinding headlights of a small approaching truck, long shadow, red traffic light glow. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-3b` 미지근한 회
```
Cinematic wide movie still. A tragic operatic close-up of a single slice of sashimi on a white plate under a cold lonely spotlight, a tiny wisp of warm steam rising from it, one drop falling like a tear, rain on a dark window behind. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `cut-3c` 빈 접시
```
Cinematic wide movie still. A perfectly clean empty white plate on a fancy office desk beside small model houses, moonlight through the blinds, a pair of chopsticks laid down respectfully, a well-dressed hand sliding the plate into a drawer. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

## ④ 순자 (9편에 씀, 급하지 않음)
9편 반전의 주인공. 지금은 모습만 정해 두기.

### `sunja` 순자
```
Cinematic wide movie still. A magnificent golden koi fish with long flowing silk-like fins and gentle old wise eyes, gliding just under the surface of a moonlit lake, soft golden glow, a few drifting snowflakes, mysterious and noble like a legend. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```

### `sunja-old` 옛날 사진
```
Cinematic wide movie still. An old faded sepia photograph look: two young men laughing side by side at the edge of a lake, one wearing a bandana with a wave pattern and one wearing a peaked guard cap with a small thin moustache, holding together a small glass fishbowl with a tiny golden baby koi inside. Keep the important subject in the upper two thirds, and keep the bottom fifth dark and simple. Painterly stylized cartoon game cutscene art with dramatic cinematic lighting, bold confident shapes, rich warm highlights against deep navy and purple shadows, exaggerated comedic seriousness, clean edges, original character design, no text, no letters, no logos, no watermark, 16:9
```
