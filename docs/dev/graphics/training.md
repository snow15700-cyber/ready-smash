# 🎨 교육장 새 그래픽
상태: `test`에 있음, 사용자 테스트 전. 방식은 `../graphics.md` 5장과 같음(구운 그늘 + 재질 결 + 비침 + 색감).

- 목표 `../ref/graphics/training-goal.jpg` · 전 `training-now.jpg` · 완성 `training-done.jpg`
- 모양 `src/look/rooms/training/parts.js` · 그늘 `light.webp`(품질 0.5, 약 4분 30초) · 글씨·타이머 `src/arena-training.js` · 바닥 `floors.js`의 `training`(파란 카펫 타일, 비침 없음)
- 쉬는 시간 10:00 타이머가 줄어드는 것은 전과 같음.
- 모양·색·순서를 바꾸면 다시 굽기: `node scripts/look-bake.mjs training 0.5`

## 남은 일
- HINT 로고: 코드가 `public/arenas/hint-logo.png`를 부르지만 저장소에 파일이 없음(`.gitignore`의 `*.png` 때문에 처음부터 안 올라감). 로고 그림을 받아 webp로 넣기.
