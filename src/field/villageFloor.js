// ❄️ 겨울 마을에서 발밑이 어떤 바닥인지 (발소리용, three 없음). 마을 지도(games/village/map.js)에서 바로 읽음
//  ice = 얼음 호수(스케이트라 발소리 없음) · wood = 전망대 마루 · road = 찻길·주차장 · stone = 보도·돌다리·돌계단·쉼터·가게 앞 · snow = 그 밖의 눈밭
import { BRIDGE, LAKE_R, nearRoad, PARKING, parkIn, PARK_TT, ROAD, SHOP_BAY, SHOPS, shoreZ, STAIRS } from '../games/village/map.js';

const clamp = (v) => Math.max(0, Math.min(1, v)), into = (o, x, z) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.rot), n = Math.sin(o.rot); return [dx * c - dz * n, dx * n + dz * c]; }; // 마을 → 그 물건의 틀
export function villageFloor(x, z) {
  if (Math.hypot(x, z) < LAKE_R) return 'ice';
  if (z < -116.4 && z > -123.6 && Math.abs(x) < 5.6) return 'wood';
  if (Math.abs(x) < 1.9 && (STAIRS.some(([a, b]) => -z > a && -z < b) || (z < -114.2 && z > -116.5))) return 'stone';
  const n = nearRoad(x, z); if (n && n.id === 'plaza' && z > BRIDGE[0]) return 'stone';
  if (n && n.d < ROAD.half) return 'road'; if (n && n.d < ROAD.half + ROAD.walk) return 'stone';
  const [a, b] = into(PARKING, x, z); if (Math.abs(a) < PARKING.w / 2 && b > PARKING.z0 && b < PARKING.z1) return 'road';
  const [u, v] = parkIn(x, z); if (Math.abs(u + PARK_TT[0]) < 6.5 && Math.abs(v + PARK_TT[1]) < 5) return 'stone';
  for (const s of Object.values(SHOPS)) { const [p, q] = into(s, x, z); if (Math.abs(p - s.door[0]) < 1.1 && q > 0 && q < SHOP_BAY + 0.2 + s.path) return 'stone'; }
  return 'snow';
}
/* 배경 소리: 바다(남쪽 물가·다리)로 갈수록 물결, 언덕 위로 갈수록 바람 (얼음 호수에는 물결 없음) */
export function villageAir(x, z) { const wet = clamp(1 - (shoreZ(x) - z) / 18), up = clamp((Math.hypot(x, z) - 30) / 90) * clamp((40 - z) / 40); return { wet, wind: 0.5 + 0.5 * up - 0.25 * wet }; }
