// 🌊 바다 톡 → 어디에 서서(x, z) 던지면 거기에 닿나 (fishing/pier.md 3장) · 누른 바다 점 → 방향(aim)
//   화면 전용 계산(three 없음). 서버에는 예전과 똑같이 '선 자리·aim·power'만 가고, 찌 자리는 서버도 rules.js landingPoint로 직접 계산 → SQL 그대로.
import { BF_DOCK, CLIFF, LH_BASES, PIER, STAIRS, onBfDock, onWood, stairAt } from '../../campusLayout.js';
import { CAST_MIN, HARBOR0, STANDS, aimAngle, castHeading, castMax, clampStand, dryCorner, landingPoint } from './rules.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// 낚시할 수 있는 바다 (선착장·항구 앞·옆). 묶인 배 둘레(x −30 서쪽)와 섬 둘레는 아님
export const SEA_X0 = -30, SEA_X1 = 45, SEA_Z1 = 63;
const YARD = BF_DOCK[1]; // 항구 마당
const northOf = (x) => (x < YARD.x1 ? YARD.z1 + 0.6 : x < PIER.x0 ? 46.2 : x > PIER.x1 ? 43.2 : PIER.z1 + 0.6); // 서쪽 = 부두 연결로 남쪽부터 · 동쪽 = 절벽 앞 · 가운데 = 앞 판 앞
// 누른 바닥 점이 바다인지 (판·계단·부두·등대 받침 빼고 절벽 남쪽)
export const isSea = (x, z) => z > CLIFF.face && x > SEA_X0 - (z > YARD.z1 + 1 ? 1.2 : 0) && !onWood(x, z, 0.1) && !stairAt(x, z) && !onBfDock(x, z, 0.4)
  && !STAIRS.some((S) => x > S.x0 - 0.3 && x < S.x1 + 0.3 && z < S.z1) && !LH_BASES.some((B) => x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1);

// 그 자리(sx, sz)에서 (tx, tz)로 던지면: { aim, power, x, z(찌가 떨어지는 곳), err(누른 곳과 거리), turn(정면에서 튼 각) }
export function aimFor(sx, sz, tx, tz) {
  const h = castHeading(sx, sz), diff = wrap(Math.atan2(tx - sx, tz - sz) - h);
  const lim = Math.abs(aimAngle(sx, sz, diff > 0 ? -1 : 1)) || 1; // 팔에서 북쪽(절벽 쪽)은 부채꼴이 좁음
  const aim = clamp(-diff / lim, -1, 1), power = clamp((dist(sx, sz, tx, tz) - CAST_MIN) / (castMax(sx, sz) - CAST_MIN), 0, 1);
  const p = landingPoint(sx, aim, power, sz);
  return { aim, power, x: p.x, z: p.z, err: dist(p.x, p.z, tx, tz), turn: aimAngle(sx, sz, aim), diff };
}

// 설 수 있는 자리: 앞 판 앞줄(남쪽 바다) · 양 팔 바깥줄(서쪽·동쪽 바다) · ⚓ 항구 세 줄 — 물 바로 앞 가장자리만
const FRONT_Z = 45.6, WEST_X = -5.3, EAST_X = 27.3, ARM_Z0 = 46.4;
const SPOTS = [];
for (let x = STANDS[0].x0; x <= STANDS[0].x1; x += 0.4) if (!dryCorner(x, FRONT_Z)) SPOTS.push([x, FRONT_Z]);
for (const [R, x] of [[STANDS[1], WEST_X], [STANDS[2], EAST_X]]) for (let z = ARM_Z0; z <= R.z1; z += 0.4) SPOTS.push([x, z]);
const HARBOR = STANDS.slice(HARBOR0); // 남쪽을 보는 줄은 z1, 동쪽을 보는 줄은 x1이 물가
for (const R of HARBOR) { if (R.h) for (let z = R.z0; z <= R.z1; z += 0.4) SPOTS.push([R.x1, z]); else for (let x = R.x0; x <= R.x1; x += 0.4) SPOTS.push([x, R.z1]); }

// 어디에 설까: 누른 바다 점에서 판 가장자리로 수직으로 내린 곳 = 바로 정면에 누른 곳이 오는 가장 가까운 자리 (사용자 확정 12/24).
//   얼마나 걷는지는 안 봄. 그 자리에 다른 낚시꾼이 있으면 바로 옆으로
//   from = 지금 내 자리 [x, z] · taken = 다른 낚시꾼 자리들 [[x, z]…] · free(x, z) = 거기 설 수 있나(횟집·칠판 등에 안 막힘)
//   here = true면 설 수 있는 한 지금 자리에서 (안내 단추 — 항구 안쪽에 서 있으면 가장 가까운 물가로)
//   → { x, z(설 자리), tx, tz(노리는 바다 점) }
export function planCast(tx, tz, from, { taken = [], free = () => true, here: keep = false } = {}) {
  const [fx, fz] = from;
  if (keep && (onWood(fx, fz, 0.5) || onBfDock(fx, fz, 0.3))) { const [x, z] = clampStand(fx, fz); if (free(x, z) && !dryCorner(x, z)) return { x, z, tx, tz }; }
  // 수평선처럼 먼 바다는 내가 있는 쪽으로 당겨서 낚시할 수 있는 바다 안으로
  let k = 1;
  const dx = tx - fx, dz = tz - fz;
  if (tx > SEA_X1 && dx > 0) k = Math.min(k, Math.max(0, (SEA_X1 - fx) / dx));
  if (tx < SEA_X0 && dx < 0) k = Math.min(k, Math.max(0, (SEA_X0 - fx) / dx));
  if (tz > SEA_Z1 && dz > 0) k = Math.min(k, Math.max(0, (SEA_Z1 - fz) / dz));
  const gx = clamp(fx + dx * k, SEA_X0, SEA_X1), gz = clamp(fz + dz * k, northOf(gx), SEA_Z1);
  const spots = [...SPOTS, [clamp(gx, STANDS[0].x0, STANDS[0].x1), FRONT_Z], [WEST_X, clamp(gz, ARM_Z0, STANDS[1].z1)], [EAST_X, clamp(gz, ARM_Z0, STANDS[2].z1)],
    ...HARBOR.map((R) => (R.h ? [R.x1, clamp(gz, R.z0, R.z1)] : [clamp(gx, R.x0, R.x1), R.z1]))]; // 뒤의 여섯 = 딱 수직인 자리
  let best = null, bc = Infinity;
  for (const [x, z] of spots) {
    if (dryCorner(x, z) || !free(x, z)) continue;
    const h = castHeading(x, z), a = aimFor(x, z, gx, gz), ux = Math.sin(h), uz = Math.cos(h);
    const ahead = (gx - x) * ux + (gz - z) * uz, side = Math.abs((gx - x) * uz - (gz - z) * ux); // 정면 거리 · 옆으로 벗어난 거리
    const ok = Math.abs(a.diff - a.turn) < 0.03 && dist(x, z, gx, gz) < castMax(x, z) + 0.01; // 부채꼴 안이고 닿는 거리 (세기는 꾹 누르는 만큼)
    const cost = Math.abs(ahead) + side + (ok ? 0 : a.err * 4) + (taken.some((q) => dist(q[0], q[1], x, z) < 1.1) ? 4 : 0);
    if (cost < bc) { bc = cost; best = { x, z, tx: gx, tz: gz }; }
  }
  return best;
}
