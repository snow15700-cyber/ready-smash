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

## 고른 그림
| 전설 | 저장 경로 | 상태 |
|---|---|---|
| ⚔️ 무사 일섬 | `public/smash-bg/samurai.webp` | ✅ 적용 완료 (70KB) |
| ❄️ 영원한 겨울 | `public/smash-bg/winter.webp` | ✅ 적용 완료 (66KB) |
| 🤠 황야의 한 발 | `public/smash-bg/western.webp` | ✅ 적용 완료 (69KB) |
| 🍳 반숙 후라이 스매시 | `public/smash-bg/bakery.webp` | ✅ 적용 완료 (86KB, 사용자 그림) |
| 🎣 냥냥 월척 토스! | `public/smash-bg/fishing.webp` | ✅ 적용 완료 (75KB, 사용자 그림) |
| 🌃 네온 출근 특급! | `public/smash-bg/neon.webp` | ✅ 적용 완료 (75KB, 사용자 그림) |
