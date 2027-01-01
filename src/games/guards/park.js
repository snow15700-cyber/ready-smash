// 🅿️ 세워 둔 차가 이상한 자리에 있나 (docs/dev/guards.md 3장) — three 없음, 점검: node src/games/guards/checkPark.mjs
import { CROSS, WAY, lengthOf, nearRoad, pointAt } from '../island/roads.js';

const { abs, hypot, sin, cos, acos, min, PI } = Math, J = pointAt('town', CROSS), END = pointAt('town', lengthOf('town'));
export const PARK = { turn: (40 * PI) / 180, mid: 0.8, neat: (25 * PI) / 180 }; // ⚙️ 길과 이만큼 틀어지면 가로막음 · 가운데 줄에서 이 안이면 한가운데 · 이만큼 나란하면 반듯함
// 들머리 [id, x, z, 이만큼(m) 안] — 사람 길이 찻길을 건너는 곳 · 다리 · 찻길끼리 만나는 곳
export const MOUTHS = [['harbor', -27.7, 35.4, 3], ['market', 2.1, 30, 3], ['east', 20, 29.9, 3], ['walk', -25.8, 6.7, 3], ['gate', -56, 2.4, 4], ['meet', J.x, J.z, 4], ['meet', END.x, END.z, 4]];
/* (차 가운데 x, z, 방향) → 이상한 자리면 'harbor'…'meet'·'across'·'middle' · 길 밖으로 잘 비켜 세웠으면 'neat' · 그냥 괜찮으면 null */
export function judge(x, z, yaw) {
  for (const [id, mx, mz, r] of MOUTHS) if (hypot(x - mx, z - mz) < r) return id;
  const n = nearRoad(x, z); if (!n) return null; const dx = n.B[0] - n.A[0], dz = n.B[1] - n.A[1], a = acos(min(1, abs((dx * -sin(yaw) + dz * -cos(yaw)) / (hypot(dx, dz) || 1)))), on = n.d < WAY.half(n.id);
  if (on && a > PARK.turn) return 'across'; if (n.d < PARK.mid) return 'middle'; return !on && a < PARK.neat ? 'neat' : null;
}

/* 🚶 세워 둔 차를 뚫고 걷지 않게: 걸어갈 점들 사이에 차가 있으면 모서리로 돌아감. b = { x, z, yaw, half, nose } */
export const spotBy = (b, side, ahead) => [b.x + cos(b.yaw) * side - sin(b.yaw) * ahead, b.z - sin(b.yaw) * side - cos(b.yaw) * ahead]; // 차 기준 오른쪽·앞쪽 m → 자리
const local = (b, p) => { const x = p[0] - b.x, z = p[1] - b.z; return [x * cos(b.yaw) - z * sin(b.yaw), -x * sin(b.yaw) - z * cos(b.yaw)]; };
export function blocks(b, p, q) {
  const A = local(b, p), B = local(b, q), H = [b.half + 0.3, b.nose + 0.3]; let t0 = 0, t1 = 1;
  for (const i of [0, 1]) { const d = B[i] - A[i]; if (abs(d) < 1e-6) { if (abs(A[i]) >= H[i]) return false; continue; } const u = (-H[i] - A[i]) / d, v = (H[i] - A[i]) / d; t0 = Math.max(t0, min(u, v)); t1 = min(t1, Math.max(u, v)); } return t0 < t1;
}
export function around(b, from, path) {
  const w = b.half + 0.55, n = b.nose + 0.55, C = [[w, n], [w, -n], [-w, -n], [-w, n]].map(([s, a]) => spotBy(b, s, a)), D = (p, q) => hypot(p[0] - q[0], p[1] - q[1]), out = []; let a = from;
  for (const q of path) {
    if (blocks(b, a, q)) { let best = null, bl = 1e9; for (let i = 0; i < 4; i++) for (const k of [0, 1, 3]) { const P = k ? [C[i], C[(i + k) % 4]] : [C[i]], L = [a, ...P, q]; let l = 0, ok = true; for (let j = 1; j < L.length; j++) { l += D(L[j - 1], L[j]); if (blocks(b, L[j - 1], L[j])) ok = false; } if (ok && l < bl) { bl = l; best = P; } } if (best) out.push(...best); }
    out.push(q); a = q;
  }
  return out;
}
