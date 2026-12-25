// 📍 겨울 마을에서 지금 서 있는 곳의 이름 (docs/dev/design.md 4-0 표, 12/25 사용자) — plazaHome.js 'homeOut'의 where()가 부름
//  · 자리는 map.js 숫자. homes = [{ lot, nick }] 지금 마을의 집 · me = 내 닉네임
import { BRIDGE, LAKE_R, LOTS, PARKING, RING_R, SHOPS, SPOTS, STAIRS } from './map.js';

export function villagePlace(x, z, homes = [], me = '') {
  const r = Math.hypot(x, z), S = SPOTS, by = (s, d) => Math.hypot(x - s.x, z - s.z) < d;
  if (r < LAKE_R + 1.2) return '얼음 호수';
  if (z > BRIDGE[0] - 6 && Math.abs(x) < 8) return '광장 가는 다리';
  if (by(S.view, 8)) return '전망대';
  if (by(S.park, 8)) return '탁구 쉼터';
  if (by(S.snow, 8.5)) return '눈사람 마당';
  if (by(S.sled, S.sled.r)) return '눈썰매 언덕';
  if (Math.hypot(x - SHOPS.furn.front[0], z - SHOPS.furn.front[1]) < 5.5) return '가구점 앞';
  if (Math.hypot(x - SHOPS.real.front[0], z - SHOPS.real.front[1]) < 4.5) return '부동산 앞';
  if (by(PARKING, 5.5)) return '마을 주차장';
  if (Math.abs(x) < 14 && z > 40 && z < BRIDGE[0]) return '마을 문';
  if (Math.abs(x) < 2.2 && STAIRS.some(([a, b]) => -z > a - 1 && -z < b + 1)) return '마을 돌계단';
  for (const L of LOTS) { // 땅 칸 안 + 앞길 (앞줄에서 호수 쪽 4m)
    const c = Math.cos(L.rot), n = Math.sin(L.rot), dx = x - L.x, dz = z - L.z, lx = dx * c - dz * n, lz = dx * n + dz * c;
    if (Math.abs(lx) > L.w / 2 || lz > 4 || lz < -L.depth) continue;
    const h = homes.find((q) => q.lot === L.id); if (!h) break;
    return h.nick === me ? '우리 집 앞' : `${h.nick}님 집 앞`;
  }
  return r < RING_R + 5.5 ? '호숫가 길' : z > 58 ? '마을 바닷가' : r < 52 ? '아랫마을' : r < 85 ? '가운뎃마을' : r < 124 ? '윗마을' : '뒷산';
}
