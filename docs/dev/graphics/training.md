# 🎨 교육장 새 그래픽
상태: `test`에 있음, 사용자 테스트 전. 방식은 `../graphics.md` 5장과 같음(구운 그늘 + 재질 결 + 비침 + 색감).

- 목표 `../ref/graphics/training-goal.jpg` · 전 `training-now.jpg` · 완성 `training-done.jpg`
- 모양 `src/look/rooms/training/parts.js` · 그늘 `light.webp`(품질 0.5, 약 4분 30초) · 글씨·타이머 `src/arena-training.js` · 바닥 `floors.js`의 `training`(파란 카펫 타일, 비침 없음)
- 쉬는 시간 10:00 타이머가 줄어드는 것은 전과 같음.
- 모양·색·순서를 바꾸면 다시 굽기: `node scripts/look-bake.mjs training 0.5`
- HINT 로고 `public/arenas/hint-logo.webp`(앞벽 강사 탁자 위 + 뒷벽)·모집 포스터 `hint-poster.jpg`(뒷벽 정사각형 액자) = 사용자가 준 원본. `*.png`는 `.gitignore`에 걸려 저장소에 안 올라가므로 webp·jpg로 넣기.
