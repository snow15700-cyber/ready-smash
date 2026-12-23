# 💥 전설 스매시 연출 — AI 배경 그림 프롬프트

> `smash.md` 4단계 · `smash-legend.md` 전설 스매시 **전용 무대 배경(16:9)** 프롬프트 모음.
> **노트북(i5-1340P · Intel Iris Xe) 최적화 하이브리드 방식**: 배경은 고퀄리티 2D 그림 1장(WebP, 약 100~200KB)으로 극장판 밀도를 내고, 캐릭터·베기·얼음 폭발·컷인·임팩트 프레임은 60fps 코드 애니메이션으로 얹는다.

## 쓰는 법
- 컷마다 **프롬프트 + 공통 꼬리말**을 붙여서 생성.
- 그림 **가운데 아래(캐릭터가 설 자리)는 비워 두고**, 사람·얼굴·글자는 넣지 않는다(우리 게임 캐릭터와 컷인 글자가 코드로 올라감).
- 고른 그림은 `public/smash-bg/<이름>.webp` (또는 `.jpg`)로 저장하면 코드가 자동으로 불러온다. (파일이 없으면 업그레이드된 코드 배경이 대신 표시됨)
  - ⚔️ 무사 일섬: `public/smash-bg/samurai.webp`
  - ❄️ 영원한 겨울: `public/smash-bg/winter.webp`
  - 🤠 황야의 한 발: `public/smash-bg/western.webp`

## 공통 꼬리말 (전설 스매시 전용 무대)
```
, stylized anime film background art, dramatic lighting, crisp painterly brushwork, bold color contrast, wide cinematic composition with clean open center space for a foreground character, no characters, no people, no text, no logos, no watermark, 16:9
```

---

## 1. ⚔️ 무사 일섬 — 핏빛 보름달 & 검은 대나무 숲 (`public/smash-bg/samurai.webp`)
1. `A giant glowing crimson full moon rising low behind a dark silhouette bamboo forest and tall swaying silver grass field, deep indigo and blood-red twilight sky, drifting red autumn maple leaves and subtle ink-wash mist near the ground, dramatic anime sword duel atmosphere`
2. `Dramatic crimson sunset over layered dark mountains and silhouetted bamboo groves, an enormous glowing vermilion sun near the horizon with thin dark clouds cutting across it, windswept red maple leaves floating in the air, sumi-e ink brush aesthetic`
3. `Nighttime crimson blood moon illuminating a misty Japanese hilltop clearing framed by dark bamboo stalks on the left and right edges, center horizon wide open and glowing red-gold, swirling ink smoke and crimson petals`

---

## 2. ❄️ 영원한 겨울 — 수정 빙하 협곡 & 오로라 (`public/smash-bg/winter.webp`)
1. `A breathtaking frozen crystal canyon at midnight under a massive swirling emerald and sapphire aurora borealis, jagged translucent glowing ice glaciers and crystal spires framing the left and right edges, starry deep navy sky, sparkling snow flurries in the air, wide open icy horizon in the center`
2. `Dramatic sub-zero arctic ice palace valley under brilliant cyan and violet northern lights, towering faceted blue crystal formations on the sides reflecting icy light, shimmering frost mist across the low horizon, epic fantasy anime magic atmosphere`
3. `Frozen abyssal glacier vista at night, giant glowing crystalline ice pillars jutting from both sides, vibrant turquoise aurora ribbons arching across a starry midnight sky, glowing frost dust and crisp snowflake bokeh`

---

## 3. 🤠 황야의 한 발 — 한낮의 붉은 사막 협곡 (`public/smash-bg/western.webp`)
*(황야의 한 발 제작 시 사용)*
1. `High-noon blazing sun over a vast stylized western desert canyon, dramatic orange-red mesa rock formations and tall saguaro cactus silhouettes framing the left and right sides, shimmering heat haze and golden dust wind across an open dusty horizon, classic spaghetti western showdown sky`
2. `Scorching golden afternoon western frontier desert plain, dramatic towering red sandstone buttes in the distance, harsh dramatic sun glare in the upper sky, swirling dust clouds low on the ground, wide empty center stage for a duel`

---

## 4. 🗿 거신강림 : 딱밤 — 구름 위 거대 석조 신전 (`public/smash-bg/titan.webp`)
1. `Colossal ancient floating stone temple arena above a vast sea of dramatic storm clouds, towering monolithic pillars framing the left and right edges, blinding golden divine sunbeams piercing down through dark slate-blue clouds onto an open marble platform center, epic mythical anime atmosphere`
2. `Monumental sky sanctuary of weathered giant stone ruins and broken obelisks flanking the far sides, dramatic low-angle sky with massive golden-lit cumulus clouds parting behind a glowing pale horizon, floating dust motes and shockwave wind streaks, clean open center foreground`

---

## 5. 👁️ 최후의 섬광 — 빛의 성당 & 성층권 궤도 (`public/smash-bg/prism.webp`)
1. `High-altitude celestial marble cathedral balcony overlooking a glowing horizon between twilight indigo space and radiant gold-white dawn clouds, symmetrical tall crystalline prism arches framing the left and right edges, faint crimson and rainbow light refractions radiating from the distant horizon, wide clean open center space`
2. `Dramatic orbital energy citadel platform suspended above a curved sunlit planet rim, glowing gold and prism-colored light rings far in the background flanked by sleek dark-crimson and marble geometric pylons on both sides, epic sci-fi fantasy anime climax sky, crisp volumetric god rays, open center stage`

## 6. 🤫 블랙아웃 — 결승전 대형 실내 아레나 (`public/smash-bg/blackout.webp`) + 일본 애니 사선 컷인 (`public/smash-bg/blackout-cutin.webp`)
1. `Massive dark indoor championship dome arena before a grand finale, towering steel roof trusses overhead lined with glowing rows of crisp white-silver stadium floodlights, symmetrical sweeping shadowed empty grandstand tiers on the left and right edges, cool misty spotlight beams converging downward onto a sleek dark polished center floor, deep navy and charcoal shadows, hushed tense cinematic atmosphere`
2. `Dramatic grand esports and indoor sports coliseum viewed from a low center-stage angle, cavernous steel ceiling packed with luminous cool-white overhead light banks casting volumetric haze cones into darkness, vast darkened tiered seating fading into midnight blue shadow on both sides, minimal pale rim lights along curved upper balconies, wide empty dark glossy floor in the center`
3. *(v3 일본 애니 컷인 — 눈 없는 동글이 안경 번쩍 + '쉿', 3색 셀 셰이딩)* `Japanese anime sakuga keyframe cut-in illustration, Jujutsu Kaisen and Persona 5 style, stark 3-color cel shading using ONLY jet black, vivid crimson red (#E4002B), and stark pure white, sharp hard-edged ink shadows and manga halftone screentone, an enigmatic dark silhouetted anime figure with head slightly tilted down, upper face completely submerged in deep pitch-black ink shadow so NO eyes are visible at all, wearing thin silver-framed round eyeglasses whose circular lenses are 100% solid blinding opaque pure-white light reflection with a sharp four-point anime star glint on the left lens, raising one right hand with the index finger clearly held upright in front of the lips in an unmistakable quiet 'shh' gesture while the other three fingers are curled into the fist, dramatic crimson-red and black hand-drawn sumi-e ink speedlines bursting behind, no pupils, no visible eyes, no text, no logos, no watermark, 16:9`

---

## 고른 그림
| 전설 | 저장 경로 | 상태 |
|---|---|---|
| ⚔️ 무사 일섬 | `public/smash-bg/samurai.webp` | ✅ 적용 완료 (70KB) |
| ❄️ 영원한 겨울 | `public/smash-bg/winter.webp` | ✅ 적용 완료 (66KB) |
| 🤠 황야의 한 발 | `public/smash-bg/western.webp` | ✅ 적용 완료 (69KB) |
| 🍳 반숙 후라이 스매시 | `public/smash-bg/bakery.webp` | ✅ 적용 완료 (86KB, 사용자 그림) |
| 🎣 냥냥 월척 토스! | `public/smash-bg/fishing.webp` | ✅ 적용 완료 (75KB, 사용자 그림) |
| 🌃 네온 출근 특급! | `public/smash-bg/neon.webp` | ✅ 적용 완료 (75KB, 사용자 그림) |
| 🗿 타이탄 핑거 스냅 | `public/smash-bg/titan.webp` | ✅ 적용 완료 (108KB, 사용자 그림) |
| 👁️ 파이널 프리즘 버스터 (배경) | `public/smash-bg/prism.webp` | ✅ 적용 완료 (115KB, 사용자 그림) |
| 👁️ 파이널 프리즘 버스터 (애니 컷인) | `public/smash-bg/prism-cutin.webp` | ✅ 적용 완료 (123KB) |
| 🤫 블랙아웃 (아레나) | `public/smash-bg/blackout.webp` | ✅ 적용 완료 (58KB, 사용자 그림) |
| 🤫 블랙아웃 (애니 컷인) | `public/smash-bg/blackout-cutin.webp` | ✅ 적용 완료 (99KB, 2번 시안 확정) |
| 🌀 종말의 인커전 (배경) | `public/smash-bg/incursion.webp` | ✅ 적용 완료 (80KB) |
| 🌀 종말의 인커전 (애니 컷인) | `public/smash-bg/incursion-cutin.webp` | ✅ 적용 완료 (110KB) |
