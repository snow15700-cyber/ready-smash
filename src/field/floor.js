// 👟 광장 섬에서 발밑이 어떤 바닥인지 (발소리용, three 없음). 섬 지도(games/island/layouts.js)에서 바로 읽어서 길을 옮기면 같이 바뀜
//  wood = 선착장·데크·연못 다리 · road = 찻길 · stone = 돌길·광장·돌계단·아치 다리 · snow = 그 밖의 땅 (겨울이 아니면 soft = 풀밭)
import { CLIFF, DECK, onPondBridge } from '../campusLayout.js';
import { SEASON_WINTER } from '../xmas/flag.js';
import { ISLE } from '../games/island/flag.js';
import { shoreAt, stepY } from '../games/island/ground.js';
import { LAYOUT as L } from '../games/island/layouts.js';
import { nearRoad, WAY } from '../games/island/roads.js';
import { spline } from '../games/island/spline.js';

const ROUND = [L.plaza, ...L.tables.map(([x, z]) => [x, z, 5.2]), [...L.kim, 5.6], [...L.fire, 3.6]]; // 둥근 돌바닥 [x, z, 반지름]
let ways = null;
function onPath(x, z) {
  ways ||= [...L.paths.filter((p) => !p.road), L.tunnel].map((p) => ({ r: p.w / 2, q: spline(p.pts, false, 0) }));
  return ways.some(({ r, q }) => q.some((A, i) => { const B = q[i + 1]; if (!B) return false; const dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - A[0] - dx * t, z - A[1] - dz * t) < r; }));
}
/* 🌊 물가에 얼마나 가까운지 0~1 (물 바로 옆·선착장 = 1, NEAR m 안쪽부터 0) */
const NEAR = 16; // ⚙️
export const waterAt = (x, z) => (z > CLIFF.face ? 1 : ISLE ? Math.max(0, Math.min(1, 1 - (shoreAt(x, z).d - 1.5) / NEAR)) : 0.4);
export function floorAt(x, z) {
  if ((x > DECK.x0 && x < DECK.x1 && z > DECK.z0 && z < DECK.z1) || z > CLIFF.face || onPondBridge(x, z)) return 'wood';
  if (!ISLE) return 'stone';
  if (stepY(x, z) != null) return 'stone';
  const n = nearRoad(x, z); if (n && n.d < WAY.half(n.id)) return 'road';
  if (ROUND.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) || onPath(x, z)) return 'stone';
  return SEASON_WINTER ? 'snow' : 'soft';
}
