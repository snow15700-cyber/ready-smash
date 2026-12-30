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

## 3-5단계 🛋️ 새 가구 (12/18 사용자: 생활 가구 + 테마 세트 🏓 탁구장 · ❄️ 겨울 오두막)
> 지금 가구 9개(침대·책상·의자·러그·스탠드·화분·작은 수조·액자 A·B)와 **같은 그림체**여야 함 → 같은 AI 대화창에서 이어 뽑거나, `ref/home/0-6-starter-8.jpg`를 같이 붙이고 `in the same art style as the attached image`를 앞에 덧붙이기.
> 가구 시트는 **한 장에 모아서**(같은 각도·같은 크기 느낌) → 고르기 쉬움. 방 장면은 '놓았을 때 느낌' 확인용.
> 꼬리말은 위 **공통 꼬리말** 그대로. 겨울 오두막 방 장면만 `bright cheerful daylight` → `warm cozy firelight with soft snowy daylight from the window`.

### N-1. 생활 가구 8개 (누구나 쓰는 기본)
1. (시트) `A neat game item sheet of 8 cozy home furniture pieces on a plain light cream background, evenly spaced in two rows, each shown alone from the same three-quarter top-down angle at the same scale: a plump two-seat sofa with round cushions, a low round coffee table, a tall wooden bookshelf with a few colorful books, a standing coat rack with a scarf and a cap hanging, a low TV stand with a small rounded retro TV, a chest of drawers with round knobs, a small dining table with two chairs, a round wall clock`
2. (시트, 색 다르게) `A game item sheet of 8 cute chunky furniture pieces, pastel mint, cream and warm wood colors with small red and blue accents, plain light background, same three-quarter angle and scale for all: two-seat sofa, round coffee table, bookshelf, coat rack, TV stand with a tiny TV, drawer chest, dining table set for two, wall clock`
3. (방 장면) `Interior of a cozy one-room studio seen from a three-quarter view from above with the front walls cut away like a dollhouse, a plump sofa facing a low TV stand, a round coffee table on a rug, a tall bookshelf against the back wall, a coat rack by the door, a chest of drawers, a small dining table for two by the window, a round clock on the wall, a chubby round-headed toy figure character standing in the middle, plenty of walking space`

### N-2. 🏓 탁구장 세트 (5개, 묶음 할인)
1. (시트) `A neat game item sheet of a table-tennis themed furniture set, 5 pieces on a plain light background, same three-quarter angle and scale: a low coffee table shaped like a mini blue ping-pong table with a white center line and a tiny net, a room divider screen that looks like a big table tennis net on two posts, a pendant lamp shaped like a giant glowing orange ping-pong ball, a lounge chair whose backrest is a giant red table tennis paddle, a wall clock shaped like a flip scoreboard with two number panels (blank panels, no digits)`
2. (시트, 다른 느낌) `Playful sporty furniture set inspired by table tennis, 5 pieces: a ping-pong-table coffee table, a paddle-shaped armchair in red and black, a floor lamp topped with a big glowing ball, a ball-basket side table full of orange balls, a scoreboard wall decoration, chunky rounded toy-like shapes, plain light background, same angle and scale`
3. (방 장면) `A cozy hobby room decorated with a table tennis themed furniture set, a mini ping-pong-table coffee table in the center, a red paddle-shaped lounge chair, a glowing orange ball pendant lamp, a net-shaped room divider, a scoreboard clock on the wall, blue and red accents on cream walls, three-quarter dollhouse view from above, a chubby round-headed toy figure character holding a paddle`

### N-3. ❄️ 겨울 오두막 세트 (5개, 묶음 할인)
1. (시트) `A neat game item sheet of a winter cabin furniture set, 5 pieces on a plain light background, same three-quarter angle and scale: a rounded stone fireplace with a cozy fire and a small mantel, a wooden rocking chair with a knitted red blanket, a big fluffy white fur rug shaped like a soft cloud, a neat stack of firewood logs in a little holder, a wooden wall shelf with a tiny snow globe and a mug`
2. (시트, 다른 느낌) `Cozy winter lodge furniture set, 5 pieces: a brick fireplace with flickering flames, a plaid armchair with a knitted throw, a round fluffy rug, a firewood basket, a frosty window frame decoration with tiny snowflakes, warm wood and cream colors with red plaid accents, plain light background, same angle and scale`
3. (방 장면) `A cozy winter cabin living room, a rounded stone fireplace with a warm fire, a rocking chair with a knitted blanket beside it, a fluffy white rug, a stack of firewood, a wall shelf with a snow globe, snow falling outside the window, three-quarter dollhouse view from above with front walls cut away, a chubby round-headed toy figure character warming hands by the fire` (꼬리말 빛 줄 → `warm cozy firelight with soft snowy daylight from the window`)

### 고른 그림 (3-5단계)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| N-1 생활 가구 8개 | `ref/home/N-1-living.jpg` | ❓ |
| N-2 🏓 탁구장 세트 | `ref/home/N-2-pingpong.jpg` | ❓ |
| N-3 ❄️ 겨울 오두막 세트 | `ref/home/N-3-winter.jpg` | ❓ |

---

## 6단계 🏆 전시 (12/18 사용자: 가구점에서 사기 · 🏓 탁구 전시부터 · AI 그림 먼저)
> 지금 가구와 **같은 그림체** → 같은 AI 대화창에서 이어 뽑거나, `ref/home/N-2-pingpong.jpg`를 같이 붙이고 앞에 `in the same art style as the attached image, ` 를 덧붙이기. 꼬리말은 **공통 꼬리말** 그대로.
> 전시 가구는 **내 기록이 저절로 채워지는** 가구라, 그림에선 '꽉 찬 모습'을 뽑고 비어 있을 때 모습은 코드로 만듦. 글자·숫자는 코드로 얹으니 그림에는 **빈 칸**으로.

### E-1. 🏓 탁구 전시 3개 (6-1) — 탁구채 벽걸이 · 트로피 장 · 기록 액자
1. (시트) `A neat game item sheet of 3 trophy display furniture pieces for a table tennis fan's room, plain light cream background, evenly spaced in one row, each shown alone from the same three-quarter top-down angle at the same scale: a wooden wall-mounted paddle display rack holding three table tennis paddles side by side in different colors, the middle paddle shining gold with a soft glow; a glass-front wooden trophy cabinet with three shelves holding small gold, silver and bronze trophy cups and little star plaques; a wall record frame, a framed board with three blank small panels and a tiny ribbon medal hanging at the corner (blank panels, no text)`
2. (시트, 다른 느낌) `A game item sheet of 3 cute chunky table tennis trophy furniture pieces, warm wood and cream with red, blue and gold accents, plain light background, same three-quarter angle and scale: a wall pegboard with three hanging paddles and a small ball basket, a short round-topped display cabinet with glowing glass shelves full of tiny trophies, a wall plaque board with three blank medal slots (no text)`
3. (방 장면) `A cozy table tennis fan room seen from a three-quarter view from above with the front walls cut away like a dollhouse, three paddles displayed on a wooden wall rack with one golden paddle glowing, a glass trophy cabinet full of small gold, silver and bronze cups against the wall, a framed record board with blank panels next to it, a chubby round-headed toy figure character proudly looking at the trophies`

### E-2. 🐟 큰 수조 (6-3) — 1.5×0.5m, 물고기 8마리
> 12/18 사용자: 어탁 액자는 안 만듦 · 도감 책장은 원래 책장을 바꿈(그림 없이) · 큰 수조는 새로 만듦(작은 수조는 이미 있음, 둘이 어울리게). 물고기는 낚시 물고기 모델을 코드로 넣으니 그림 속 물고기는 참고만.
1. (시트) `A neat game item sheet of 2 home aquarium furniture pieces side by side, plain light cream background, same three-quarter top-down angle and same scale: a small glass fish tank on a short wooden cabinet, and a long wide glass aquarium on a low wooden cabinet about one and a half times longer, with sand, smooth pebbles, green water plants, a little treasure chest and bubbles, a few colorful cartoon fish swimming inside, soft blue water glow, matching warm wood style`
2. (시트, 다른 느낌) `A game item of one long cute chunky aquarium furniture piece for a cozy room, rounded glass corners, warm wood cabinet with small drawers, sea blue water, white sand, coral-like plants, a tiny lighthouse ornament, eight colorful cartoon fish of different sizes, plain light background, three-quarter top-down view`
3. (방 장면) `A cozy room seen from a three-quarter view from above with the front walls cut away like a dollhouse, a long wooden aquarium cabinet against the wall glowing soft blue with many colorful fish swimming, a small fish tank on a side table, a chubby round-headed toy figure character pressing its hands to the glass watching the fish`

### E-3. 🐋 대어잡이 폴라로이드 (6-5) — 귀항 기념사진을 집 벽에
> 사진 **속 장면**(선착장·친구들·세로로 건 대어)은 게임이 기록으로 다시 그려 넣음 → 그림에서는 **액자·보드 모양**과 '벽에 걸린 느낌'만 보면 됨. 사진 칸 안은 아무 그림이어도 괜찮음(글자·날짜는 코드로).
1. (시트) `A neat game item sheet of 3 wall photo display pieces for a cozy room, plain light cream background, evenly spaced in one row, same front three-quarter angle and same scale: a single large polaroid photo in a simple light wood frame hanging from a little nail with a twine string; a cork board with five polaroid photos pinned at slightly tilted angles with colorful pushpins and a small paper fish cutout; a nautical round porthole style frame with a rope border and a tiny ship wheel ornament holding one square photo, each photo shows three chubby round-headed toy figure characters on a wooden pier posing next to a huge fish hanging upside down, blank white strip under each photo (no text)`
2. (시트, 다른 느낌) `A game item sheet of 2 cute chunky fishing trophy photo frames, warm wood and sea blue with rope and gold accents, plain light background, same three-quarter angle: a wide wooden plank board shaped like a dock sign with three polaroid photos clipped on a string with tiny wooden clothespins, and a big single polaroid in a thick driftwood frame with a small brass plaque below (blank plaque, no text), photos show cheerful toy figure friends on a pier holding up a giant fish`
3. (방 장면) `A cozy room seen from a three-quarter view from above with the front walls cut away like a dollhouse, a cork board full of tilted polaroid photos of friends with giant fish on a wooden pier hanging on the wall above a small cabinet, a long aquarium glowing blue nearby, a chubby round-headed toy figure character pointing proudly at the biggest photo`
4. (사진 속 장면만 — 사진 느낌 참고용, 꼬리말의 `16:9` → `1:1`) `A square instant photo of three chubby round-headed toy figure characters in different outfits standing on a sunny wooden pier, behind them a giant blue-green fish hanging upside down from a wooden rack on a small fishing boat, the characters doing fun poses (one cheering with both arms up, one making a peace sign, one hugging the fish), sea and seagulls in the background, slightly warm faded instant film colors`

### 고른 그림 (6단계)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| E-1 🏓 탁구 전시 3개 | `ref/home/E-1-pong-show.jpg` | 사용자가 뽑은 1장(12/18) |
| E-2 🐟 큰 수조 | `ref/home/E-2-big-tank.jpg` | ❓ |
| E-3 🐋 대어잡이 폴라로이드 | `ref/home/E-3-polaroid.jpg` | 사용자가 뽑은 1장(12/18) — 한 장 액자·코르크 보드만 씀(둥근 배 창 액자는 안 만듦) |

---

## 9단계 🧱 2단계 🏠 지붕 (12/19 — 벽 다 메우기 1단계 사용자 테스트 완료 뒤)
> 지붕이 보이는 곳 = **부동산 3D 미리보기·집 카드 그림(밖에서 본 모습)** · **1인칭 천장(안에서 올려다본 모습)**. 집 안 3인칭에선 숨김(결정됨).
> 우리 집은 **땅 위 낮은 받침 + 벽 높이 2.6m(캐릭터 키 1.35m)**, 카메라는 **앞오른쪽 위**. 집 옆(오른쪽)에 작은 차고가 붙지만 지붕 그림엔 안 넣어도 됨.
> 모양만 정하면 됨: 지붕 종류(박공·둥근·평지붕+난간·모임지붕 등) · 색 · 처마·굴뚝·천창 같은 작은 장식.

### R-1. 원룸 3채 바깥 모습 (한 장에 나란히)
`Three small cozy one-room houses side by side seen from a high front-right three-quarter view, each on a low stone base on green grass: (1) a seaside cabin with mint vertical wooden plank walls, a round porthole window and a steep gabled roof, (2) a simple square cream-walled cottage with a blue front door and a two-pane window, (3) an L-shaped blush-pink cottage with a little bay window nook sticking out on one side; each house has a different charming roof style, small eaves, a tiny chimney or skylight`

### R-2. 투룸 3채 바깥 모습 (한 장에 나란히)
`Three cozy two-room houses side by side seen from a high front-right three-quarter view, each on a low base on green grass: (1) a wide house with a living room and a bedroom next to each other, a huge floor-to-ceiling glass window wall on the left side with dark slate frames, (2) a house with the bedroom at the back and living room at the front, a big glass window wall on the back, sky-blue and cream walls, (3) a house with a living room whose two walls meeting at a corner are entirely glass, mint walls with a round porthole window on the bedroom; each house has a different charming roof, warm wooden roof beams visible under the eaves`

### R-3. 쓰리룸 2채 바깥 모습 (한 장에 나란히)
`Two spacious cozy three-room houses side by side seen from a high front-right three-quarter view, on green grass: (1) a house with a big L-shaped living room with a tall glass window wall on the left, a bedroom at the back and a hobby room on the right, (2) a long house with the living room in the middle (glass wall at the back), a bedroom on the left and a hobby room on the right; roofs made of several connected sections that show where each room is, chimney, skylights, cream and pastel walls`

### R-4. 1인칭 천장 (안에서 올려다보기)
`First-person view from inside a cozy small house looking slightly upward at the ceiling, sloped wooden ceiling with exposed warm wooden beams and rafters, a small skylight letting in daylight, a simple pendant lamp, cream walls, a window, a glimpse of furniture at the bottom of the frame`
- 💡 평평한 천장이 좋으면 첫 줄을 `flat white ceiling with a wooden beam across it`로 바꿔 한 번 더.

### 고른 그림 (9단계 2단계)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| R-1 원룸 지붕 | `ref/home/R-1-roofs-one.jpg` | 사용자가 뽑은 1장(12/19) |
| R-2 투룸 지붕 | `ref/home/R-2-roofs-two.jpg` | 사용자가 뽑은 1장(12/19) |
| R-3 쓰리룸 지붕 | `ref/home/R-3-roofs-three.jpg` | 사용자가 뽑은 1장(12/19) |
| R-4 1인칭 천장 | `ref/home/R-4-ceiling.jpg` | 사용자가 뽑은 1장(12/19, 기울어진 나무 천장 + 서까래) |

---

## 8단계 🏘️ 언덕 마을 (12/20 사용자: 비싼 집은 위, 저렴한 집은 아래 — 높이로 보이는 '계급 구도'인데 아름답게)

> ✅ 12/20 그림 7장 도착 → `docs/dev/ref/home/V-1-hillside.jpg` ~ `V-7-arrival.jpg` (언덕 마을 1단계 목표, `home.md` 8단계)
- 생각: 가파른 **언덕 계단식 마을**. **맨 위 = 쓰리룸(15,000)** 넓은 마당·큰 유리창 저택 · **가운데 = 투룸(6,000)** 아담한 가족 집 · **맨 아래 = 원룸(2,000)** 좁은 골목의 작은 집들. 긴 계단·구불구불한 길이 층을 잇고, 위에서는 아래 지붕들이 내려다보이고 아래에서는 위 저택이 올려다보임. 무겁거나 슬프지 않게, **따뜻하고 예쁜 동네**(영화 이름은 프롬프트에 안 씀 — 그림 도구가 엉뚱하게 따라 하지 않게).
- 우리 게임과 이음: 내 집 땅 = 내가 산 집 크기의 층 · 가운데 쉼터에 🏓 야외 탁구대 하나 · 빈 땅에는 글자 없는 나무 팻말.
- 🚗 **광장과 이어진 느낌**(12/20 사용자): 언덕 아래 멀리 만(바다) 건너에 **우리 광장**(유리 정면 본관·시계탑·둥근 분수·야외 탁구대·선착장)이 작게 보이고, 광장에서 출발한 **해안 도로가 다리를 건너 언덕 마을 아래로 들어와 층마다 구불구불 올라감** → '차를 타고 여기까지 왔다'. 그 길 위에 작은 차 한 대.
- 같은 대화창에서 V-1부터 차례로 뽑기 → 마음에 드는 그림을 `docs/dev/ref/home/V-1-hillside.jpg`처럼 올려 주세요.

### V-1. 마을 전체 (낮, 가장 중요)
`Wide establishing view of a beautiful steep hillside terraced village, the social hierarchy shown by height: at the very top a few spacious luxury modern villas with big glass windows, wide green lawns, hedges and a small swimming pool, in the middle tier cozy family houses with small gardens and picket fences, at the bottom along a narrow canal a dense cluster of tiny modest row houses with small windows, potted plants and laundry lines, long stone staircases and one winding road connect the tiers, a small park with an outdoor ping pong table halfway up, the top villas look down over the rooftops below, far in the background across a calm bay a small lively campus plaza with a glass-fronted main building, a clock tower, a round fountain, outdoor ping pong tables and a little pier, a coastal road with a small car leads from that plaza over a bridge into the bottom of the village and zigzags up the hill, three-quarter aerial view`

### V-2. 같은 마을 밤 (불 켠 창·가로등)
`The same hillside terraced village at night, the top luxury villas glowing with big warm-lit glass walls and garden spotlights, the middle family houses with cozy lit windows and curtains, the bottom tiny row houses with small warm windows, string lights and old street lamps along the narrow alleys and stairs, puddles reflecting the lights, the far campus plaza across the bay glowing softly, car headlights climbing the zigzag road, calm and beautiful, three-quarter aerial view` (꼬리말 빛 줄 → `warm cozy night light, deep blue sky`)

### V-3. 가운데 층 빈 땅에서 올려다보기·내려다보기
`View from an empty grassy lot in the middle tier of a hillside terraced village, a small wooden sign post with no text on the lot, above it the luxury villas on the hilltop seen from below against the sky, below it a sea of small colorful rooftops of tiny houses stepping down to a canal, a stone staircase passing beside the lot, eye-level three-quarter view`

### V-4. 맨 아래 골목 (원룸 층)
`Narrow cozy alley at the bottom of a hillside village, tiny modest one-room houses packed side by side, small windows with curtains, potted plants on the steps, a steep stone staircase climbing up toward bigger houses far above, laundry lines, a cat sleeping on a step, a street lamp, charming not gloomy, three-quarter view`

### V-5. 맨 위 저택 (쓰리룸 층)
`Hilltop luxury modern villa with a large floor-to-ceiling glass wall, a wide manicured lawn, trimmed hedges, a small infinity pool at the edge, a garage with a sports car, the whole terraced village and canal spread out far below, three-quarter view`

### V-6. 위에서 본 배치도 (만들기용)
`Top-down isometric map of a small terraced hillside village with three clear height tiers: top tier 2 large villa lots, middle tier 3 medium house lots and 1 empty lot, bottom tier 4 tiny house lots along a canal, stone staircases and one winding road connecting the tiers, a small park with a ping pong table in the middle tier, at one edge of the map a coastal road and bridge leading off toward a small campus plaza across the water, clean readable layout like a game level map`

### V-7. 🚗 도착 장면 (차를 타고 광장에서 올라옴)
`View from behind a small cute car driving up a winding road into a beautiful hillside terraced village, the road just crossed a little bridge over the water, behind and below in the distance across the bay a small campus plaza with a glass main building, a clock tower and a round fountain, ahead the village climbs the hill: tiny houses at the bottom, family houses in the middle, luxury villas at the top, street lamps along the road, warm late-afternoon light, three-quarter view from behind the car` (꼬리말 빛 줄 → `warm golden late-afternoon light`)

### 고른 그림 (8단계 마을)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| V-1 마을 전체 | (아직) | |

---

## ❄️ 겨울 마을 (12/21 사용자: 마을 재디자인 — `village.md`) — ⚠️ 12/22: 안 뽑기로 함(부동산 집 그대로)

- 언덕 마을(위 V-1~V-7)을 대신함. **W-1과 W-2가 가장 중요**, 나머지는 배치를 고른 뒤에.
- 배치 '가 호수 마을' 기준으로 씀. '나'나 '다'를 고르면 W-1·W-2의 배치 문장을 바꿔 다시 적음.
- 공통 꼬리말의 `bright cheerful daylight` → `soft golden late-afternoon winter light, warm glowing windows, sky still bright`
- 파일: `docs/dev/ref/home/W-1-winter-village.jpg`처럼 올리기.

### W-1. 마을 전체 (가장 중요)
`Wide three-quarter aerial view of a cozy snowy winter village on a very gentle slope, three low terraces only slightly higher than each other, houses arranged in half circles around a round frozen lake used as a skating rink, the inner ring has small one-room cottages, the middle ring family houses, the outer ring wide modern villas with big windows, thick soft snow on every roof, a clean plowed two-lane asphalt road with sidewalks loops smoothly around the lake and up through the terraces, low knee-high stone walls and snowy slopes instead of tall walls, snow-covered pine trees behind, on the open side of the circle a road crosses a small stone bridge over a frozen bay toward a distant campus plaza with a glass main building, a brick clock tower and a round fountain`

### W-2. 위에서 본 배치도 (만들기용)
`Top-down isometric game map of a snowy village: a round frozen lake in the center, a ring road around it, 8 small house lots in the first half circle, 8 medium lots in the second, 6 large lots in the third, two curved roads connecting the rings on both sides so there are no dead ends, one straight stone staircase through the middle, a sledding slope on one side, a small park with an outdoor ping pong table and a campfire, a lookout point at the top, a village gate and a road over a bridge leading to a small campus plaza at the corner, clean readable layout`

### W-3. 사람 눈높이 찻길 (꾸밈·길 품질)
`Eye-level view walking along a neatly plowed two-lane village road in winter, crisp curbs, sidewalks, a crosswalk, small snow banks along the edges, simple street lamps, low stone walls with snow caps, cozy snow-roofed houses with warm windows on one side, a frozen lake with a chubby round-headed toy figure character skating on the other side, the clock tower of a campus plaza far away`

### W-4. 층별 집 3채 (나란히, 겨울 모습)
`Three separate houses in a row on snow, a tiny one-room cottage, a medium family house with a porch, a wide modern villa with floor-to-ceiling windows and a small steaming outdoor hot tub, each with a small garage, thick snow on the roofs, icicles, chimney smoke, warm lit curtained windows, simple shapes that read well from far away`

### W-5. 모이는 곳 모음
`Four small winter village spots shown side by side as separate dioramas: a skating rink with a rail and benches, a gentle sledding hill with wooden sleds, a park corner with an outdoor ping pong table under a snowy pavilion next to a campfire with log seats, a lookout deck with a telescope`

### W-6. 마을 문과 광장 가는 길
`View from a wooden village gate with a small snack cart beside it, a plowed road curves down over a stone bridge across a frozen bay, at the end of the road a distant campus plaza with a glass main building, a brick clock tower, a round fountain and outdoor ping pong tables glows softly in the winter light`

### 고른 그림 (겨울 마을)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| W-1 마을 전체 | (아직) | |

---

## 🪩 얼음 클럽 (12/23 — `iceclub.md`, ✅ 분위기 = 얼음 디스코)
- 2단계(스탠딩 미러볼·DJ 자리·스피커)의 목표 그림. 지금 마을과 그림체를 맞추려면 `ref/home/winter-step4-1222.jpg`를 같이 붙이고 앞에 `in the same art style as the attached image, `를 덧붙이기.
- 공통 꼬리말의 `bright cheerful daylight` → `cozy blue winter night with colorful party lights, scene still clearly readable`
- 파일: `docs/dev/ref/home/I-1-ice-disco.jpg`처럼 올리기.

### I-1. 얼음 디스코
`An open-air round frozen lake in the middle of a cozy snowy village at night turned into an ice disco, a small carved-ice DJ booth in the center with a chubby penguin DJ wearing headphones, a standing mirror ball on a tripod floor stand next to the booth, plain natural ice floor without any glowing tiles, one group of four big chubby penguins and one group of five small fluffy gray baby penguins wandering, dancing and belly-sliding on the ice, some with bow ties, sunglasses and beanies, two small red hockey goals on the far side, two chunky speakers, string lights on wooden poles around the lake, a few chubby round-headed toy figure characters dancing on the ice, warm lit houses in the background`

### 고른 그림 (얼음 클럽)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| I-1 | (아직) | |

---

## 🔑 집 사는 순간 (12/25 — `cutscene.md` 4-5장, 5단계 집 사기 장면 · K-3으로 만듦)
- 장면 셋이 4.5초 동안 이어짐: 지붕의 금 열쇠가 떠오름 → 내 손으로 → 새 집 창문에 불이 켜짐. **K-3이 가장 중요**(하나만 뽑는다면 이것).
- 지금 마을과 그림체를 맞추려면 `ref/home/winter-step4-1222.jpg`(마을)를 같이 붙이고 앞에 `in the same art style as the attached image, `를 덧붙이기.
- 공통 꼬리말의 `bright cheerful daylight` → `cozy blue snowy evening light with warm golden glow, scene still clearly readable`
- 파일: `docs/dev/ref/home/K-3-lights-on.jpg`처럼 올리기(채팅에 붙여도 됨).

### K-1. 지붕의 금 열쇠가 떠오름
`A cute small real estate office in a snowy village at dusk, the giant shiny golden house key from its rooftop is magically lifting off and spinning up into the air, sparkling golden light trail and small star sparkles around it, snow puffs falling off the key, warm light glowing from the display window with tiny house models, soft falling snow, dynamic low camera angle looking up at the key`

### K-2. 열쇠가 내 손에
`A chubby round-headed toy figure character standing in front of a dark unlit cozy cottage in a snowy village at dusk, holding out both hands to catch a glowing golden house key floating down from above, the golden light of the key illuminating the happy face and the snow around the feet, the house behind has all its windows dark, soft falling snow, seen from the front at eye level`

### K-3. 새 집에 불이 켜짐 (가장 중요)
1. `A chubby round-headed toy figure character joyfully raising a golden house key high in the air in front of a brand new cozy cottage with snow on the roof, the windows lighting up one by one with warm golden light, smoke rising from the chimney, warm light spilling onto the snowy yard, a small ribbon bow on the front door, tiny sparkles and confetti in the air, snowy village at dusk in the background, three-quarter front view`
2. (이사·큰 집) `A chubby round-headed toy figure character seen from behind, holding a golden house key, looking up at a big beautiful two-story-feeling villa with large glass windows, half of the windows already glowing warm gold and the others still dark, a few moving boxes on the snowy path, soft falling snow, magical and proud moment, wide shot`

### 고른 그림 (집 사는 순간)
| 컷 | 파일 | 고른 까닭 |
|---|---|---|
| **K-3 새 집에 불이 켜짐** | `ref/home/K-3-lights-on.jpg` | 12/25 사용자가 고름 → `keyCut.js` 마지막 화면의 목표 (K-1·K-2는 안 뽑음) |

---

## 🪑 쓰는 가구 (12/30 — `furniture-use.md` 0단계 시안의 목표 그림)
### U-1. 불 끈 방 (어둡기·빛 정하기)
`Interior of a small cozy one-room home at night with the ceiling light turned off, deep indigo-violet ambient light, furniture still clearly readable, one floor lamp glowing warm beside a bed and a small stone fireplace casting orange light on the wooden floor, three-quarter view` (꼬리말 빛 줄 → `dim indigo night light with warm lamp pools`)
### U-2. 침대에 누운 모습
`A chubby round-headed toy figure character with no legs lying on its back on top of the blanket of a small wooden bed, head on a white pillow, mint blanket with a red stripe, peaceful sleepy face, camera from above the side of the bed` (꼬리말 빛 줄 → `warm cozy night light`)

---

## 나중 단계 (그 단계 시작할 때 프롬프트를 여기에 채움)
- **1단계 👕 옷 세트**: 기존 '탁구 색 + 유리' 화면 안의 칸 3개라 그림은 **필요 없음**(원하면 화면 시안 스크린샷으로 고르기).
- **2-2단계 🚗 차고 → 집 컷신**: 콘티 그림 5~6장(차고 문 열림 · 광장을 빠져나감 · 짧은 길 · 집 앞 도착 · 다 같이 내림).
- **6단계 🏆 전시**(남은 것, 그 차례에 위에 채움): 수조(6-3) · 집 앞 차고(6-4) · 대어잡이 폴라로이드(6-5) · 고양이와 반려동물(6-6) · 연습 탁구대(6-7).
- **7단계 🏗️ 넓히기**: 증축 전후 비교 그림.
- **8단계 🪟 통창**: 배경별(출근길·소풍길·해변·눈 오는 밤·우주·깊은 바닷속·사이버펑크) 통창 너머 풍경 — 실제 게임 배경 스크린샷을 같이 붙여 "이 장면이 창밖으로 보이게"로 뽑음.
