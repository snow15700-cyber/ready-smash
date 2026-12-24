// 🌊 바다 톡 → 어디에 서서(x, z) 던지면 거기에 닿나 (fishing/pier.md 3장) · 누른 바다 점 → 방향(aim)
//   화면 전용 계산(three 없음). 서버에는 예전과 똑같이 '선 자리·aim·power'만 가고, 찌 자리는 서버도 rules.js landingPoint로 직접 계산 → SQL 그대로.
import { CLIFF, LH_BASES, PIER, STAIRS, onBfDock, onWood, stairAt } from '../../campusLayout.js';
import { CAST_MAX, CAST_MIN, STANDS, WOOD, aimAngle, castHeading, clampStand, dryCorner, landingPoint } from './rules.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// 낚시할 수 있는 바다 (선착장 앞·옆). 대어잡이 부두·배 둘레(x −23 서쪽)와 섬 둘레는 아직 아님
export const SEA_X0 = -23, SEA_X1 = 45, SEA_Z1 = 63;
const northOf = (x) => (x < PIER.x0 ? 46.2 : x > PIER.x1 ? 43.2 : PIER.z1 + 0.6); // 서쪽 = 부두 연결로 남쪽부터 · 동쪽 = 절벽 앞 · 가운데 = 앞 판 앞
// 누른 바닥 점이 바다인지 (판·계단·부두·등대 받침 빼고 절벽 남쪽)
export const isSea = (x, z) => z > CLIFF.face && x > SEA_X0 - 1.2 && !onWood(x, z, 0.1) && !stairAt(x, z) && !onBfDock(x, z, 0.4)
  && !STAIRS.some((S) => x > S.x0 - 0.3 && x < S.x1 + 0.3 && z < S.z1) && !LH_BASES.some((B) => x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1);

// 그 자리(sx, sz)에서 (tx, tz)로 던지면: { aim, power, x, z(찌가 떨어지는 곳), err(누른 곳과 거리), turn(정면에서 튼 각) }
export function aimFor(sx, sz, tx, tz) {
  const h = castHeading(sx, sz), diff = wrap(Math.atan2(tx - sx, tz - sz) - h);
  const lim = Math.abs(aimAngle(sx, sz, diff > 0 ? -1 : 1)) || 1; // 팔에서 북쪽(절벽 쪽)은 부채꼴이 좁음
  const aim = clamp(-diff / lim, -1, 1), power = clamp((dist(sx, sz, tx, tz) - CAST_MIN) / (CAST_MAX - CAST_MIN), 0, 1);
  const p = landingPoint(sx, aim, power, sz);
  return { aim, power, x: p.x, z: p.z, err: dist(p.x, p.z, tx, tz), turn: aimAngle(sx, sz, aim), diff };
}

// 설 수 있는 자리 후보: 앞 판(앞줄 + 가까운 물에 던지려고 뒤로 물러선 줄) · 양 팔(바깥 줄 + 안쪽)
const SPOTS = [];
for (const z of [45.6, 44.1, 42.6, 41.1, 39.6]) for (let x = STANDS[0].x0; x <= STANDS[0].x1; x += 0.8) if (!dryCorner(x, z)) SPOTS.push([x, z]);
for (const [R, xs] of [[STANDS[1], [-5.3, -4, -2.7]], [STANDS[2], [27.3, 26, 24.7]]]) for (const x of xs) for (let z = 46.4; z <= R.z1; z += 0.8) SPOTS.push([x, z]);

// 걷는 거리 어림 (m): 같은 판이면 곧장, 다른 판이면 모서리로, 광장에서면 가까운 계단으로
const plank = (x, z) => (z <= STANDS[0].z1 + 0.6 ? 0 : x < 11 ? 1 : 2);
const corner = [null, [-3.8, 45], [25.8, 45]];
function woodLen(ax, az, bx, bz) {
  const a = plank(ax, az), b = plank(bx, bz);
  if (a === b) return dist(ax, az, bx, bz);
  const via = [a && corner[a], b && corner[b]].filter(Boolean);
  let d = 0, x = ax, z = az;
  for (const [cx, cz] of via) { d += dist(x, z, cx, cz); x = cx; z = cz; }
  return d + dist(x, z, bx, bz);
}
function walkLen(ax, az, bx, bz) {
  if (onWood(ax, az, 0.5)) return woodLen(ax, az, bx, bz);
  return Math.min(...STAIRS.map((S) => { const c = (S.x0 + S.x1) / 2; return dist(ax, az, c, Math.min(S.z0, az)) + woodLen(clamp(c, PIER.x0, PIER.x1), S.z1, bx, bz) + Math.max(0, PIER.x0 - c); }));
}
// 던지는 줄이 내 판이 아닌 다른 팔(나무 판·등대)을 가로지르나
function crosses(sx, sz, x, z) {
  const mine = plank(sx, sz);
  for (let i = 1; i < 14; i++) {
    const px = sx + (x - sx) * (i / 14), pz = sz + (z - sz) * (i / 14);
    for (let k = 1; k < WOOD.length; k++) { const W = WOOD[k], arm = k < 3 ? k : k - 2; if (arm !== mine && px > W.x0 && px < W.x1 && pz > W.z0 && pz < W.z1) return true; }
  }
  return false;
}

// 어디에 서서 던질까: 누른 곳에 가장 가깝게 떨어지면서 덜 걷는 자리.
//   from = 지금 내 자리 [x, z] · taken = 다른 낚시꾼 자리들 [[x, z]…] · free(x, z) = 거기 설 수 있나(횟집·칠판 등에 안 막힘)
//   here = true면 설 수 있는 한 지금 자리에서 (안내 단추)
//   → { x, z(설 자리), tx, tz(노리는 바다 점), stay(안 걷고 여기서) }
export function planCast(tx, tz, from, { taken = [], free = () => true, here: keep = false } = {}) {
  const [fx, fz] = from, here = onWood(fx, fz, 0.5) ? clampStand(fx, fz) : null, canHere = here && dist(here[0], here[1], fx, fz) < 0.8 && !dryCorner(here[0], here[1]);
  if (keep && canHere) return { x: here[0], z: here[1], tx, tz, stay: true, err: 0 };
  tz = Math.max(tz, northOf(tx));
  const best = (gx, gz) => {
    let b = null, bc = Infinity;
    const tryAt = (x, z, stay) => {
      const a = aimFor(x, z, gx, gz);
      if (Math.abs(a.diff - a.turn) < 0.03 && dist(x, z, gx, gz) < CAST_MAX) a.err = 0; // 방향이 맞고 닿는 거리면 됨 (세기는 꾹 누르는 만큼)
      const cost = Math.max(0, a.err - 0.3) * 4 + (stay ? 0 : walkLen(fx, fz, x, z) + 0.6 + Math.max(0, 45.6 - z) * 1.6) + Math.abs(a.turn) // 새 자리는 되도록 앞줄 (뒤쪽은 계단이 카메라를 가림)
       
        + (crosses(x, z, a.x, a.z) ? 6 : 0) + (taken.some((q) => dist(q[0], q[1], x, z) < 1.1) ? 9 : 0);
      if (cost < bc) { bc = cost; b = { x, z, tx: gx, tz: gz, stay, err: a.err }; }
    };
    if (canHere) tryAt(here[0], here[1], true);
    for (const [x, z] of SPOTS) if (free(x, z)) tryAt(x, z, false);
    return b;
  };
  const near = best(tx, tz);
  if (near && near.err < 1.5) return near;
  // 어디서도 안 닿는 먼 바다(수평선 쪽): 지금 자리에서 그쪽으로 던질 수 있으면 끝까지 던지고, 아니면 닿는 데까지 당겨서 다시
  if (canHere) {
    const a = aimFor(here[0], here[1], tx, tz);
    if (Math.abs(a.diff - a.turn) < 0.05 && !crosses(here[0], here[1], a.x, a.z)) return { x: here[0], z: here[1], tx: a.x, tz: a.z, stay: true, err: 0 };
  }
  let k = 1;
  const dx = tx - fx, dz = tz - fz;
  if (tx > SEA_X1 && dx > 0) k = Math.min(k, Math.max(0, (SEA_X1 - fx) / dx));
  if (tx < SEA_X0 && dx < 0) k = Math.min(k, Math.max(0, (SEA_X0 - fx) / dx));
  if (tz > SEA_Z1 && dz > 0) k = Math.min(k, Math.max(0, (SEA_Z1 - fz) / dz));
  const gx = clamp(fx + dx * k, SEA_X0, SEA_X1), gz = clamp(fz + dz * k, northOf(gx), SEA_Z1);
  return best(gx, gz) || near;
}
