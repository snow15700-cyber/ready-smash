# 🐱 새 고양이 — AI 참고 그림 프롬프트

> **지금은 안 씀**(1/1 사용자: 지금 고양이 모습을 살리기로). 그림체 꼬리말(1-2)은 강아지 등 다른 동물 그림에 다시 쓸 수 있음.

## 쓰는 법
1. 칸을 **통째로 복사**(꼬리말까지 들어 있음)해서 그림 AI에 붙여넣기. 한 칸에 3~4장.
2. 마음에 드는 그림을 **채팅에 붙이기**. "얼굴은 A, 몸은 C"처럼 섞어도 됨. Claude가 `docs/dev/ref/cats/`에 넣고 목표로 삼음.
3. 2번·3번은 **고른 그림을 같이 첨부**해서 뽑기(같은 고양이로 나오게).
- 네 안 모두 치즈 고양이로 뽑음(털색이 같아야 생김새만 비교됨).

## 1. 생김새 첫 4안
### A. 말랑 찹쌀떡 — 볼이 통통하고 몸이 말랑한 아기 고양이
```
Character design sheet of one orange tabby cat for a cute 3D game, the same cat shown three times: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking, plain light background. Kitten-like and squishy: big wide round head with chubby cheeks like a soft rice cake, head about 45 percent of total height, small pear-shaped body, short but clearly visible soft legs with round paws, small rounded ears set wide apart, big round dark eyes placed low and wide apart with one soft highlight, tiny pink nose and tiny mouth very close to the eyes, thick soft tail with a round tip. cozy low-poly 3D game art, soft rounded chunky shapes, smooth toy-like materials, one continuous smooth body (not separate balls stuck together), clean simple geometry, fur pattern as big simple color patches, readable silhouette from far away, no whiskers, no slit pupils, no realistic fur strands, no clothes, no text, no logos, 16:9
```

### B. 동글 뚱냥이 — 느긋하고 묵직한 식빵 체형
```
Character design sheet of one orange tabby cat for a cute 3D game, the same cat shown three times: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking, plain light background. Chubby and lazy: heavy loaf-of-bread shaped body with a round belly, no visible neck, wide flat-topped head merging softly into the shoulders, head about 35 percent of total height, very short sturdy legs, small ears, round dark eyes with slightly sleepy upper eyelids, calm content little smile, big fluffy thick tail. cozy low-poly 3D game art, soft rounded chunky shapes, smooth toy-like materials, one continuous smooth body (not separate balls stuck together), clean simple geometry, fur pattern as big simple color patches, readable silhouette from far away, no whiskers, no slit pupils, no realistic fur strands, no clothes, no text, no logos, 16:9
```

### C. 날렵 장난꾸러기 — 진짜 고양이에 가장 가까운 몸, 동작이 가장 시원함
```
Character design sheet of one orange tabby cat for a cute 3D game, the same cat shown three times: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking, plain light background. Playful and agile but still cute: soft bean-shaped flexible body, head about 30 percent of total height, short-to-medium rounded legs with soft paws, slightly larger triangular ears with rounded tips, large round amber eyes with big round dark pupils, small muzzle, curious cheeky expression, long thick expressive tail. cozy low-poly 3D game art, soft rounded chunky shapes, smooth toy-like materials, one continuous smooth body (not separate balls stuck together), clean simple geometry, fur pattern as big simple color patches, readable silhouette from far away, no whiskers, no slit pupils, no realistic fur strands, no clothes, no text, no logos, 16:9
```

### D. 그림책 고양이 — 눈이 작고 담백한 얼굴
```
Character design sheet of one orange tabby cat for a cute 3D game, the same cat shown three times: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking, plain light background. Minimal picture-book style: smooth egg-shaped head and body flowing into each other in one simple shape, head about 40 percent of total height, short stubby legs, small simple black dot eyes set wide apart, tiny nose and a tiny simple mouth, soft pink cheeks, small rounded ears, simple thick tail, charming plain deadpan expression. cozy low-poly 3D game art, soft rounded chunky shapes, smooth toy-like materials, one continuous smooth body (not separate balls stuck together), clean simple geometry, fur pattern as big simple color patches, readable silhouette from far away, no whiskers, no slit pupils, no realistic fur strands, no clothes, no text, no logos, 16:9
```

## 1-2. 우리 그림체에 더 맞춘 안 (1/1 사용자 요청 — **지금 쓸 것**)
1번 네 안(A~D)에는 게임의 **짙은 테두리 · 두 단계 만화 명암 · 납작한 색**이 빠져 있었음 → 넣고, **`ref/cats/our-style.jpg`(우리 게임 모형을 모아 찍은 기준 그림)를 같이 첨부**해서 뽑기.

### 고치기용 — 이미 뽑은 그림을 우리 그림체로 (첫째 = 마음에 드는 고양이 그림, 둘째 = our-style.jpg)
```
Redraw the cat from the first attached image in the art style of the second attached image. Keep the cat's face, body proportions, colors and personality the same, and change only the rendering style. Show the same cat three times side by side: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking. Do not draw the characters from the second image. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```

### E. 병아리 친구 — 기준 그림의 병아리와 한 식구. 점눈, 가장 단순함
```
Use the attached image only as the art style reference (outline, flat toon shading, simple faces, chubby proportions). Do not draw the characters in it. Draw one orange tabby cat with a cream belly that could live in the same game, the same cat shown three times side by side: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking. Very simple and plump like the yellow chick: egg-shaped head melting into a round body without a neck, small solid dark oval eyes with one tiny white highlight set wide apart, tiny pink nose, tiny mouth, big pink blush, small rounded ears, three short darker orange stripes on the forehead, short stubby legs, thick round-tipped tail. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```

### F. 반짝 눈 아기 고양이 — 물고기처럼 크고 반짝이는 눈
```
Use the attached image only as the art style reference (outline, flat toon shading, simple faces, chubby proportions). Do not draw the characters in it. Draw one orange tabby cat with a cream belly that could live in the same game, the same cat shown three times side by side: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking. Baby kitten with a big wide head about 45 percent of total height and chubby cheeks, large round dark eyes with one big and one small white highlight like the fish, eyes placed low on the face, tiny nose and a small happy mouth, small rounded ears, soft pear-shaped body with short but clearly visible legs, thick tail. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```

### G. 말랑 장난꾸러기 (추천) — 통통한 얼굴 + 잘 휘는 몸
```
Use the attached image only as the art style reference (outline, flat toon shading, simple faces, chubby proportions). Do not draw the characters in it. Draw one orange tabby cat with a cream belly that could live in the same game, the same cat shown three times side by side: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking. Big soft round head about 38 percent of total height with chubby cheeks, medium-sized solid dark round eyes with one white highlight, cheeky little smile, rounded triangle ears, flexible bean-shaped body with a visible waist, short rounded legs long enough to stretch and run, soft round paws, long thick expressive tail. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```

### H. 찐빵 고양이 — 넓적한 얼굴, 느긋한 표정
```
Use the attached image only as the art style reference (outline, flat toon shading, simple faces, chubby proportions). Do not draw the characters in it. Draw one orange tabby cat with a cream belly that could live in the same game, the same cat shown three times side by side: front view sitting, side view standing on four legs with tail straight up, three-quarter view walking. Steamed-bun cat: very wide flat round face wider than the body, small solid dark oval eyes set very far apart, sleepy relaxed expression, tiny nose and mouth close together in the middle of the face, tiny rounded ears, low heavy body with a round belly, very short sturdy legs, short fat tail. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```

## 2. 털 6종 (생김새를 고른 뒤, 고른 그림 첨부)
```
Using the attached cat design, keep exactly the same face, body shape and art style. Lineup of six cats sitting side by side, front view, evenly spaced, plain light background, same pose and same body, only the fur colors differ: (1) orange tabby with cream belly and darker orange stripes, (2) grey-brown mackerel tabby with dark stripes and white belly, (3) calico, white with big orange and black patches, (4) tuxedo, black with white chest, white muzzle and white paws, (5) solid black with yellow eyes, (6) siamese, cream body with dark brown face, ears, paws and tail tip, and blue eyes. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```

## 3. 동작 (생김새를 고른 뒤, 고른 그림 첨부)
### 3-1. 광장에서
```
Using the attached cat design, keep exactly the same face, body shape and art style. Pose sheet of the same cat in six separate poses, evenly spaced, plain light background: (1) trotting happily toward the viewer with tail straight up, (2) big stretch with front legs reaching far forward, chest low and hips high, (3) loaf pose with all paws tucked under the body, eyes closed, (4) sitting and licking one front paw, (5) big yawn, (6) curled up asleep with tail around the body. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```
### 3-2. 탁구 응원
```
Using the attached cat design, keep exactly the same face, body shape and art style. Pose sheet of the same cat cheering at a table tennis match, six separate poses, evenly spaced, plain light background: (1) sitting and watching intently with head turned to the side, (2) standing on hind legs with both front paws raised in joy, (3) jumping high in the air, (4) crouching low with hips up, ready to pounce, (5) front paws pressed together as if praying, (6) disappointed with flat ears and drooping tail. cute cel-shaded 3D cartoon game style, thick dark navy outline around the whole silhouette, flat bright solid colors with only two-tone toon shading (one light tone, one slightly darker tone with a clean edge), simple chubby toy shapes, one continuous smooth body, pink oval blush on the cheeks, fur pattern as a few big flat color patches, plain warm beige background, no fur texture, no realistic lighting, no glossy clay or plastic render, no whiskers, no slit pupils, no clothes, no text, no logos, 16:9
```
