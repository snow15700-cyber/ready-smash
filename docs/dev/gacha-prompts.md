# 뽑기 공 깨는 장면 다시 디자인 — 참고 그림 프롬프트 (12/25 — ⏸️ 사용자가 원하는 모습을 직접 알려 주기로 함, 그 전엔 만들지 않기)

목표 = 화면 모양 기준(`design.md` 0장)에 맞는 뽑기 장면. 뽑은 그림은 `docs/dev/ref/gacha/`에 두고, 고른 한 장을 목표로 만든다.

**바꾸지 않는 것(사용자 확정, `shop.md` 2장)**: 탁구공을 3번 두드려 깨기 · 두드릴 때 색으로 등급 예고 · 10회 = 공 10개, '모두 깨기'는 금빛 공만 남김 · 전설 = 섬광 → 고요 → 빛기둥 · 신화 = 컷신 · 건너뛰기 없음.
**바꿀 것**: 파란 그라데이션 배경 · 납작한 탁구대 · 번지는 빛 · 알약 단추 · 등급 딱지.
**조심**: 이 화면은 내장 그래픽 노트북에서 꺼진 적이 있음(`shop.md` 2장) → 배경은 그림 한 장, 빛은 미리 만든 그림으로. 매 프레임 그라데이션·흐림 금지.

## 안 3개
| 안 | 장소 | 등급을 알리는 방법 |
|---|---|---|
| **A. 불 꺼진 탁구장** (추천) | 밤의 낡은 탁구장, 나무 탁구대 위 전등 하나 | 전등 빛이 등급 색으로 → 전설이면 탁구장 불이 차례로 다 켜짐 |
| B. 뽑기방 작업대 | 해 질 녘 창가의 나무 작업대, 천을 깐 쟁반 위 공 | 창밖 하늘과 램프가 등급 색으로 → 전설이면 창으로 금빛이 쏟아짐 |
| C. 해 질 녘 언덕 | 메인 메뉴 목표 그림 같은 들판에 놓인 탁구대 | 하늘 색이 바뀜 → 전설이면 해가 다시 떠오름 |

A를 추천하는 까닭: 어두워서 뽑은 아이템이 가장 잘 보이고, '불이 켜진다'는 한 가지로 등급이 전해지며, 그림 한 장 + 빛 그림이라 느린 컴퓨터에도 가볍다.

## 공통 꼬리말 (모든 프롬프트 뒤에 붙이기)
```
, stylized 3D adventure game screenshot, soft painterly shading, muted natural colors with warm cream highlights, quiet and grounded mood, gentle film-like lighting, clean empty space around the center, no characters, no people, no text, no logos, no UI, no glassmorphism, no neon, no lens flare, no watermark, 16:9
```

## A. 불 꺼진 탁구장
A-1 (공이 놓인 순간)
```
Interior of an old small-town table tennis hall at night, all lights off except one hanging metal lamp casting a soft warm cone of light onto a worn wooden-framed dark green table tennis table, a single oversized white table tennis ball resting at the center of the table, dusty floorboards, stacked folding chairs and closed curtains fading into deep plum shadows, faint moonlight through high windows, camera slightly above table height
```
A-2 (전설이 나온 순간)
```
The same old table tennis hall at night, now every hanging lamp in the hall is lit in rows into the distance, warm golden light filling the wooden room, a cracked open white table tennis ball shell in two halves on the dark green table, tiny golden dust particles floating upward, empty glowing space above the table where a prize will appear, camera slightly above table height
```

## B. 뽑기방 작업대
B-1
```
A cozy toy repair shop workbench by a window at dusk, a single oversized white table tennis ball sitting in a shallow wooden tray lined with dark plum felt, a small wooden mallet beside it, brass desk lamp glowing softly, shelves with blurred paddles and boxes behind, purple-orange evening sky outside the window, camera slightly above bench height
```
B-2
```
The same workbench by the window, golden evening light pouring through the window across the wooden bench, a white table tennis ball cracked open in two clean halves in the felt tray, small paper confetti and golden dust drifting in the light beam, empty glowing space above the tray where a prize will appear
```

## C. 해 질 녘 언덕
C-1
```
A lone table tennis table standing on a grassy hill at dusk, long golden grass moving in the wind, a single oversized white table tennis ball resting at the center of the table, distant layered mountains and a deep blue to orange sky, a few fireflies, camera slightly above table height
```
C-2
```
The same table on the grassy hill, the sun breaking over the distant mountains with wide golden light across the grass, a white table tennis ball cracked open in two halves on the table, grass seeds and golden dust lifting into the air, empty glowing space above the table where a prize will appear
```
