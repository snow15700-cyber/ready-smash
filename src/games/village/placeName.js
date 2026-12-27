// 📍 겨울 마을에서 지금 서 있는 곳의 이름 (docs/dev/design.md 4-4, 12/25 사용자 '큰 틀로 묶기') — plazaHome.js 'homeOut'의 where()가 부름
//  · 큰 덩어리 여섯만(12/27 사용자 '조금만 더'): 쉼터 · 전망대 · 호수(둘레 길까지) · 북쪽 집 있는 언덕 · 남쪽 들머리(문·주차장·눈사람·다리) · 눈썰매. 집마다 이름 붙이지 않기
import { RING_R, SPOTS } from './map.js';

export function villagePlace(x, z) {
  if (Math.hypot(x - SPOTS.sled.x, z - SPOTS.sled.z) < SPOTS.sled.r) return '눈썰매 언덕';
  if (Math.hypot(x, z) < RING_R + 5.5) return '얼음 호수';
  if (Math.hypot(x - SPOTS.park.x, z - SPOTS.park.z) < 8) return '탁구 쉼터';
  if (z < -108) return '전망대';
  return z > 20 ? '마을 입구' : '언덕 마을';
}
