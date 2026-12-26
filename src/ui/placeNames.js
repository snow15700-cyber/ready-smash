// 📍 광장에서 지금 서 있는 곳의 이름 (docs/dev/design.md 4-4, 12/25 사용자 '큰 틀로 묶기') — 왼쪽 위 이름(quietHud.js)·낚시 화면(fishing.js)이 같이 씀
//  · 경계는 계단·다리처럼 '다른 데로 넘어가는' 자리만 → 광장 안을 돌아다니는 동안은 안 바뀜. 가게·탁구대마다 이름 붙이지 않기
import { CLIFF, PIER } from '../campusLayout.js';
import { ISLE } from '../games/island/flag.js';

export function plazaPlace(x, z) {
  if (z > CLIFF.face) return x < PIER.x0 ? '항구' : '낚시터'; // 절벽 아래 (계단부터)
  return x < CLIFF.x0 && !ISLE ? '서쪽 섬' : '탁구 광장'; // 나무 다리부터 섬
}
