# 🚗 자동차 강화 — AI 참고 그림 프롬프트

> 쓰는 법·흐름은 `home-prompts.md` 맨 위와 같음(같은 AI 대화창에서 이어 뽑기, 글자 없음). 고른 그림은 `docs/dev/ref/carup/<번호>-<이름>.jpg`. 단계 표는 `carup.md` 3장.
> **v2 수정 (12/25)**: 기존 프롬프트가 곡선형 스포츠카·유럽 동화 마을 쪽으로 나와, 실제 게임 차 모양(`docs/dev/ref/village-car-seats.jpg`: 각지고 뭉툭한 로우폴리 토이 블록 스타일)·서로 다른 차종 전시대·단순한 장난감 캐릭터에 맞게 전면 수정.

## 공통 꼬리말
```
, chunky boxy low-poly 3D indie game art, simple flat-shaded geometric blocks and cylinders like a stylized toy diorama, clean minimal surfaces, no realistic sculpted sports car curves or high-poly textures, readable silhouette, no text, no logos, 16:9
```

## 1. 등급별 모습 한 줄로 (제일 먼저, 참고: 주황 로드스터 글자 없는 크롭)
`A lineup of five versions of the exact chunky boxy low-poly orange open-top roadster from the reference image on a simple snowy low-poly seaside plaza at dusk, from left to right gradually more tuned while keeping the same flat rectangular hood, boxy body, rectangular headlights, flat slanted windshield and chrome U-bar rollbar: 1) plain stock boxy orange roadster exactly like the reference, 2) lowered boxy orange roadster with two bold racing stripes on the flat hood, shiny bronze-chrome spoke wheels and faint colored tire tracks on snow, 3) boxy orange roadster with angular front splitter and side skirts, dark tinted flat windshield, glowing cyan underglow neon lighting the snow underneath and a small puff of colorful tire smoke, 4) boxy orange roadster (keep orange body color) with chunky wide boxy fenders, a big angular rear spoiler wing with gold trim and bright orange-gold flames from rear exhaust pipes, 5) glossy platinum-white boxy roadster with subtle orange accent stripes, angular side door panels lifted upward like scissor doors, glowing wheels and clean glowing light trail ribbons behind, three-quarter front view, evenly spaced, simple geometric snow-covered pine trees and warm streetlamps in background, soft evening light`

## 2. 13강 변신 (참고: 1번 결과)
`The fifth boxy low-poly platinum-white open-top roadster from the reference image in its ultimate transformed form driving on a snowy low-poly winter village road at night, keeping the exact chunky flat-shaded boxy roadster shape with subtle orange accent stripes, clean angular glowing low-poly side aero wings unfolded horizontally from the sides, glowing neon edge strips along the body, bright blue stylized booster flames shooting from twin rear exhausts, long glowing ribbon light trails behind, colorful glowing tire tracks on the snow road, dynamic low three-quarter rear view, simple cozy low-poly winter village houses, snow-covered cone pine trees and warm streetlamps under a starry deep blue night sky`

## 3. 섬 전시대 (차고를 없앤 자리, 참고: 1번 결과 + SUV·드리프트·해치백 글자 없는 크롭)
`A spacious open-air car showroom terrace on a bright sunny snowy seaside plaza island with no garage building, no roof and no walls, wooden seaside railing overlooking calm blue sea and low-poly snow-capped mountains, front center has a wide low round tiered display platform with warm glowing floor ring holding the tuned boxy orange open-top roadster with big rear wing from the first reference image, a small boxy red tool cart and stacked chunky tires beside it, behind it on a wide paved terrace stand three slightly raised rectangular display pads in a row holding three DIFFERENT boxy low-poly cars matching the second reference image: left is a platinum-white tuned boxy SUV with roof rack and glowing wheels, middle is a gold-trimmed tuned boxy purple drift car with big rear wing, right is a silver-trimmed tuned boxy green hatchback with aero skirts and underglow neon, minimalist chubby round-headed toy pawn characters (simple solid-colored sphere heads and smooth rounded pill bodies with no detailed faces or clothes) gathered around watching excitedly, light snow on the ground and simple low-poly snow-topped pine trees, bright cheerful daylight, three-quarter view from above`

## 4. 찌그러진 내 차 (참고: 1번 결과)
`Two versions of the same chunky boxy low-poly tuned orange open-top roadster (with wide boxy fenders and big angular rear wing) from the reference image parked side by side on a simple snowy low-poly plaza at dusk: left car is shiny and pristine with straight wing, clean flat panels and both headlights glowing bright; right car is the exact same boxy toy car comically battered using simple stylized 3D shapes: front bumper visibly crooked and dangling down on one side, big rear spoiler wing noticeably tilted crookedly to one side, one headlight broken and dark while the other flickers with cute cartoon sparks, side door panel pushed inward as a clean blocky dent, flat hood slightly popped open with cute puffy low-poly white-gray smoke spheres rising up, comical and cute toy-like damage, NOT realistic scratches or scary wreckage, three-quarter front view, soft evening light`

## 고른 그림
- `docs/dev/ref/carup/1-lineup.jpg` — v2 등급별 5대 나란히(각진 토이 블록 스타일·4번 주황 유지·5번 백금+주황 포인트+위로 열리는 문, ✅ 12/25 사용자 확정)
- `docs/dev/ref/carup/2-lv13.jpg` — v2 13강 변신 주행 모습(각진 옆 날개·파란 불꽃·빛 꼬리·색 바퀴 자국·겨울 마을 밤, ✅ 12/25 사용자 확정)
- `docs/dev/ref/carup/3-showroom.jpg` — v2 광장 섬 열린 전시대(가운데 로드스터 + 뒤 백금 SUV·금빛 드리프트·은빛 해치백 + 단순한 장난감 캐릭터, ✅ 12/25 사용자 확정)
- `docs/dev/ref/carup/4-dented.jpg` — v2 멀쩡한 차 vs 찌그러진 내 차 비교(들뜬 보닛·각진 연기·떨어진 범퍼 조각·전조등 스파크·움푹 들어간 문, ✅ 12/25 사용자 확정)
