# 🎨 지하 주차장 새 그래픽
상태: `test`에 있음, 사용자 테스트 전. 방식은 `../graphics.md` 5장과 같음(구운 그늘 + 재질 결 + 비침 + 색감).

- 목표 `../ref/graphics/parking-goal.jpg` · 전 `parking-now.jpg` · 완성 `parking-done.jpg`
- 모양 `src/look/rooms/parking/parts.js`(차 13대도 같은 자리·종류로 함께 구움) · 그늘 `light.webp`(품질 0.5) · 글씨·형광등 `src/arena-parking.js` · 바닥 `floors.js`의 `parking`(초록 에폭시 + 닳은 노란 선)
- **몰입 연출 유지**: 먼 형광등부터 깜빡이며 꺼지고 탁구대 위 셋은 남음, 낡은 등 하나는 가끔 지지직. 구운 그늘은 등마다 따로 끌 수 없어서, 꺼진 등 아래에 어두운 얼룩판(`gloom`)을 깔고 전체는 게임의 몰입 어둡기가 낮춤.
- 등 자리는 `parts.js`의 `LIGHTS` 한 곳. 바꾸면 다시 굽기: `node scripts/look-bake.mjs parking 0.5`
