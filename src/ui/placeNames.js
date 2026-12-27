// 📍 광장에서 지금 서 있는 곳의 이름 (docs/dev/design.md 4-4, 12/25 사용자 '큰 틀로 묶기') — 왼쪽 위 이름(quietHud.js)·낚시 화면(fishing.js)이 같이 씀
//  · 12/27 사용자 '조금만 더 나누기': 광장 땅을 큰 네 덩어리로 (상점 거리 · 서쪽 거리 · 탁구 마당 · 분수 광장). 가게·탁구대마다 이름 붙이지 않기
import { CLIFF, PIER } from '../campusLayout.js';
import { ISLE } from '../games/island/flag.js';

export function plazaPlace(x, z) {
  if (z > CLIFF.face) return x < PIER.x0 ? '항구' : '낚시터'; // 절벽 아래 (계단부터)
  if (!ISLE) return x < CLIFF.x0 ? '서쪽 섬' : '탁구 광장'; // 옛 광장: 나무 다리부터 섬
  if (x < -24) return '서쪽 거리'; // 부동산·자동차·가구점·주차장·축구장
  if (z < -4) return '상점 거리'; // 뽑기방 ~ 역사관·김제빵 탁구대
  return x > 2 && z > 6 ? '탁구 마당' : '분수 광장';
}
