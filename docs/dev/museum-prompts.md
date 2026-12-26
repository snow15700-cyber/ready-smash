# 🎨 역사관 그림 프롬프트 (건물 · 방 6개)

> 기획은 `museum.md`. 꼬리말까지 붙어 있으니 **통째로 복사**. 고른 그림은 `docs/dev/ref/museum/`에.
- 1번을 먼저 3~4장 뽑아 하나 고르고, 2~5번은 **같은 대화창에서 1번 그림을 붙여** 이어서 뽑는다(같은 건물로 나오게).
- 볼 것: 세 층이 서로 다른 시대로 읽히는지 · 장난감처럼 둥근지 · 문이 잘 보이는지. 글자·로고가 나오면 다시(간판 글자는 코드로 얹음).

## 1. 건물 전체 (가장 중요) → `1-main.jpg`
```
A charming three-story museum building where each floor represents a different era, stacked slightly offset like toy blocks. Ground floor: a dark navy asphalt-colored garage with yellow road lane markings wrapping around the wall, a warmly lit open garage bay on the left with a small orange convertible roadster peeking out, and a big orange double door on the right with a blank sign board above it. Second floor: a glossy blue table tennis table turned into a room, white edge lines, a white table tennis net used as a balcony railing, round windows like ping pong balls, and one giant red paddle leaning against the corner. Third floor: a cozy wooden winter cabin with a thick snowy gable roof, icicles, a brick chimney and glowing yellow windows. An outdoor staircase wraps around the side and connects the three floors. The building stands on a small lawn with a stone path to the door, low bushes and a street lamp, pine trees and blue sea behind it. Three-quarter front view, slightly above eye level, the whole building visible with space around it, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, bright cheerful daylight, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

## 2. 1층 입구 가까이 → `2-entrance.jpg`
```
Same building as the previous image, close-up of the ground floor entrance at eye level. Dark navy garage wall with a yellow road lane stripe, an open garage bay with warm light, old tools, stacked tires and a small orange convertible roadster with round headlights, a big orange double door with glass panels and brass handles, a blank wooden sign board above the door, a small traffic light and a blank bus-stop style sign post beside the steps, stone steps and flower pots, a chubby round-headed toy figure character standing at the door for scale, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, bright cheerful daylight, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

## 3. 2층·3층 가까이 → `3-upper.jpg`
```
Same building as the first image, close-up of the second and third floors, seen from slightly below. Second floor shaped like a glossy blue table tennis table with white edge lines, a white net balcony railing, round ping-pong-ball windows, a giant red paddle with a wooden handle, orange and white balls resting on the ledge. Third floor is a wooden log cabin with a thick soft snowy roof, small icicles, a brick chimney with a puff of smoke, warm yellow windows with tiny curtains, a string of small bulbs. Clear trim, beams and ledges where the floors meet so they look built together, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, bright cheerful daylight, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

## 4. 밤 모습 → `4-night.jpg`
```
Same building as the first image, same camera angle, early evening. Warm light glows from the garage bay, the round second-floor windows and the cabin windows, small bulbs outline the table edge and the snowy roof, a street lamp makes a soft pool of light on the stone path, deep blue sky but everything clearly visible, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm golden evening light, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

## 5. 첫 번째 방 안 '09시의 시작' → `5-room1.jpg`
```
Interior of a cozy small museum room about the beginning of a driving game, seen from the open front side like a dollhouse, three-quarter view from slightly above. A miniature asphalt road runs across the floor from the entrance on the left to a glowing doorway on the right. In the center, an orange convertible roadster on a round turntable with a glowing green ring. On the back wall, three small stage-like dioramas behind glass: a rainy blue city street, an orange sunset city street, and a green countryside road with mountains. On the left wall, a large blank framed letter lit by a small lamp. On the right, a wooden desk with an old chunky computer, a glowing blank screen and a chair. Slate blue walls, cream trim, warm spotlights, wooden floor, rope barriers, a chubby round-headed toy figure character looking at the car, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm cozy museum lighting, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

## 남은 방 5개 (12/26, 한 번에 뽑기)
- `5-room1.jpg`(첫 번째 방 그림)를 **붙이고** 한 장씩 같은 대화창에서 뽑는다 → 여섯 방이 한 건물처럼 보이게.
- 볼 것: 앞이 트인 인형의 집 모양인지 · 왼쪽 아치 입구와 오른쪽 문이 있는지 · 가운데 주인공이 하나로 읽히는지. 글자가 나와도 괜찮음(글자는 코드로 얹음).

### 6. 두 번째 방 '탁구의 시작' → `6-room2.jpg`
```
Interior of a cozy small museum room, same dollhouse-style room as the attached image: open front side, three-quarter view from slightly above, an arched entrance on the left wall, a glowing doorway on the right wall, cream wall panels, columns and trim, small ceiling spotlights, small blank plaques. The theme is the very first day of a table tennis game, set like a small school gym. Warm brick-red walls and a honey-colored gym floor with white court lines running from the entrance to the right doorway. In the center, a blue table tennis table on a low round platform with rope barriers, with two very simple white peg-doll players that have smooth blank heads and no faces, one holding a red paddle and one holding a blue paddle, and an orange ball frozen in the air on a thin wire. On the back wall, a small wooden stage with red velvet curtains, and in front of it three small stage-like dioramas behind glass: one peg doll hitting a ball against a green practice wall, two peg dolls facing each other across a tiny table, and a cheerful baker with a white chef hat holding a paddle. On the left wall, a large picture frame with four big blank square tiles like a secret door code. On the right, a wooden desk with an old chunky computer, a glowing blank screen and a chair, a chubby round-headed toy figure character looking at the exhibits, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm cozy museum lighting, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

### 7. 세 번째 방 '광장이 열리다' → `7-room3.jpg`
```
Interior of a cozy small museum room, same dollhouse-style room as the attached image: open front side, three-quarter view from slightly above, an arched entrance on the left wall, a glowing doorway on the right wall, cream wall panels, columns and trim, small ceiling spotlights, small blank plaques. The theme is a flat game menu turning into a town square you can walk in. Soft sage green walls and a sand-colored stone tile floor with a big round brown ring pattern in the middle. In the center, a large round display table holding a miniature town square: a red gumball-machine shop, a small wooden wardrobe shop with clothes hangers, a winners' podium shop with a gold trophy, three tiny table tennis tables, a little fountain and tiny toy people walking around. On the left side, a tall flat cream-colored menu board with blank rounded buttons, with a door-shaped hole cut through it and a stone path coming out of the hole toward the center. On the back wall, three small stage-like dioramas behind glass: a sunny beach, a wooden fishing pier at sunset, and a parking lot with a small orange car. On the right, a short piece of wooden pier with a fishing rod and a bucket with one fish, next to a wooden desk with an old chunky computer, a glowing blank screen and a chair, a chubby round-headed toy figure character looking at the exhibits, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm cozy museum lighting, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

### 8. 네 번째 방 '바다와 겨울' → `8-room4.jpg`
```
Interior of a cozy small museum room, same dollhouse-style room as the attached image: open front side, three-quarter view from slightly above, an arched entrance on the left wall, a glowing doorway on the right wall, cream wall panels, columns and trim, small ceiling spotlights, small blank plaques. The theme is a deep sea fishing adventure on the left half and a snowy winter village on the right half. Deep teal walls that fade into a pale snowy blue on the right side, and a floor that changes from blue wavy water tiles to soft white snow. On the left half, a small wooden fishing boat on a wave-shaped stand with three fishing rods and three round lifebuoys, and one huge shiny bluefin tuna hanging above it from the ceiling on ropes. In the middle, a tall decorated Christmas tree with warm bulbs and wrapped gifts. On the right half, a miniature snowy village on a low platform: three little cabins with thick snowy roofs and glowing windows, a round frozen lake with tiny dancing penguins, a wooden sled and a snowman. On the back wall, three round porthole windows showing the deep sea with fish silhouettes on the left, and one cabin window with falling snow on the right, a chubby round-headed toy figure character looking at the exhibits, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm cozy museum lighting, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

### 9. 다섯 번째 방 '버려진 것들의 창고' → `9-room5.jpg`
```
Interior of a cozy small museum room, same dollhouse-style room as the attached image: open front side, three-quarter view from slightly above, an arched entrance on the left wall, a glowing doorway on the right wall, cream wall panels, columns and trim, small ceiling spotlights, small blank plaques. The theme is a storage room full of ideas that were made but thrown away, funny and a little nostalgic, not scary. Dusty olive-gray walls, old wooden floorboards, tall wooden shelves on the back wall, cardboard boxes, wooden crates, half-pulled white dust sheets and small paper tags tied with string on every object. In the center, an opened wooden crate under a single warm spotlight with a big black-and-white pixel-block sword standing in straw. Around it: a big empty photo booth frame with a curtain, a rolled-up painted sky backdrop with pink and purple glowing grid lines, a stack of big blank rounded orange buttons, a cardboard model of a harbor with a small lighthouse, a tiny clock-shaped building model and a tiny glass-cabinet building model on the shelf, a shopping cart and an office chair with car wheels attached, and a mirror with a cracked wooden frame. A sleepy cat rests on one of the boxes, and a small stepladder leans on the shelf, a chubby round-headed toy figure character looking at the exhibits, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm cozy museum lighting, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

### 10. 여섯 번째 방 '오늘' → `10-room6.jpg`
```
Interior of a cozy small museum room, same dollhouse-style room as the attached image: open front side, three-quarter view from slightly above, an arched entrance on the left wall, a glowing doorway on the right wall, cream wall panels, columns and trim, small ceiling spotlights, small blank plaques. The theme is today, the bright and warm final room of the museum. Light cream walls with golden trim, a polished pale wooden floor and big windows on the back wall showing a sunny blue sea. In the center, a very large round display platform with a complete miniature world of the whole game: a town square with a clock tower and tiny shops, a wooden pier and blue sea, a small island, and a snowy winter village at the far edge, all connected by one winding road with a tiny orange car driving on it. On the back wall between the windows, three large blank golden frames like scoreboards. On the left wall, a big cork board covered with many blank colorful sticky notes and blank instant photos. On the right, a large blank framed letter lit by a small brass lamp, matching the letter frame of the first room, and a wide open door with real daylight and green grass outside instead of the glowing doorway. Several chubby round-headed toy figure characters stand together looking at the miniature world and waving, cozy low-poly 3D game art, soft rounded chunky shapes, smooth flat-shaded toy-like materials, warm cozy museum lighting, soft pastel palette with table-tennis accents (paddle red, table blue, ball orange), clean simple geometry, isometric-friendly readable shapes, no text, no logos, 16:9
```

## 고른 그림
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| 1 건물 전체 | `1-main.jpg` | 사용자가 뽑은 그림(12/26). 건물의 기준 |
| 2 1층 입구 | `2-entrance.jpg` | 차고 속·돌계단·화분·신호등 |
| 3 2층과 3층 | `3-upper.jpg` | 네트 난간·공 창·전구·연기 |
| 4 밤 | `4-night.jpg` | 켜지는 곳 |
| 5 첫 번째 방 | `5-room1.jpg` | 1번 방의 기준 |
| 6 두 번째 방 | `6-room2.jpg` | 벽돌 벽·빨간 커튼 속 유리 상자·체육관 바닥 |
| 7 세 번째 방 | `7-room3.jpg` | 둥근 옛 광장 모형, 메뉴 문에서 이어지는 돌길 |
| 8 네 번째 방 | `8-room4.jpg` | 바다와 눈이 반씩 만나는 바닥 |
| 9 다섯 번째 방 | `9-room5.jpg` | 선반과 상자 속 픽셀 검, 버린 물건들 |
| 10 마지막 방 | `10-room6.jpg` | 큰 둥근 마을 모형과 구경하는 사람들 |
