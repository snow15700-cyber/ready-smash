// 새 광장 섬 — 둘레선과 땅 높이 계산 (three 없음: 자리·걷기도 같이 씀, docs/dev/plaza/redesign.md)
import { BRIDGE_Z, SEA, S } from './layouts.js';
import { nearRoad, WAY } from './roads.js';
import { spline } from './spline.js';

export const rand = (s) => () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
export { spline };

const CUT = [1, 3.4], BANK = [3.2, 2.8]; // 찻길 가장자리에서 [평평하게 두는 폭, 비탈 폭] · 다리 앞 둑 [가운데에서 평평한 폭, 비탈 폭]
/* 찻길에 맞춰 땅을 다듬음 (12/26 사용자 '길이 솟아 있어 · 마을 가는 길이 끊어져 있어'): 언덕은 찻길 옆에서 깎고, 마을 다리 앞은 모래사장 위로 둑을 쌓음 */
function grade(x, z, y) {
  if (y > 0) { const n = nearRoad(x, z, 'town'); if (n) y *= S((n.d - WAY.half(n.id) - CUT[0]) / CUT[1]); }
  if (y < 0 && x < -48) y *= 1 - S((-48 - x) / 3) * (1 - S((Math.abs(z - BRIDGE_Z) - BANK[0]) / BANK[1]));
  return y;
}
/* 섬 모양: near(x, z) = 물가까지 거리(안쪽 +) · 높이 */
export function makeLand(L) {
  const C = spline(L.coast, true, 9), n = C.length;
  // 물가 조각을 8개씩 묶어 네모를 씌움 → 지금까지 찾은 것보다 먼 묶음은 건너뜀 (셈 결과는 하나씩 다 볼 때와 똑같음)
  const G = [];
  for (let i0 = 0; i0 < n; i0 += 8) {
    const q = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = i0; i < Math.min(n, i0 + 8); i++) {
      const A = C[(i + n - 1) % n], B = C[i], dx = B[0] - A[0], dz = B[1] - A[1]; q.push([A, B, dx, dz, dx * dx + dz * dz || 1]);
      x0 = Math.min(x0, A[0], B[0]); x1 = Math.max(x1, A[0], B[0]); z0 = Math.min(z0, A[1], B[1]); z1 = Math.max(z1, A[1], B[1]);
    }
    G.push({ q, x0, x1, z0, z1 });
  }
  const near = (x, z) => {
    let best = 1e9, bx = 0, bz = 0, w = 0, ins = false;
    for (let k = 0; k < G.length; k++) {
      const g = G[k], ox = x < g.x0 ? g.x0 - x : x > g.x1 ? x - g.x1 : 0, oz = z < g.z0 ? g.z0 - z : z > g.z1 ? z - g.z1 : 0;
      const far = ox * ox + oz * oz > best + 1e-6, side = z >= g.z0 && z <= g.z1;
      if (far && !side) continue;
      for (const [A, B, dx, dz, l2] of g.q) {
        if (!far) {
          const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / l2)), px = A[0] + dx * t, pz = A[1] + dz * t, q = (x - px) ** 2 + (z - pz) ** 2;
          if (q < best) { best = q; bx = px; bz = pz; w = A[2] + (B[2] - A[2]) * t; }
        }
        if (side && (B[1] > z) !== (A[1] > z) && x < ((A[0] - B[0]) * (z - B[1])) / (A[1] - B[1]) + B[0]) ins = !ins;
      }
    }
    return { d: Math.sqrt(best) * (ins ? 1 : -1), x: bx, z: bz, w };
  };
  const heightAt = (x, z, q) => {
    q ||= near(x, z); const base = L.h(x, z, q.d), b = Math.max(0, 1 - q.w), k = Math.max(0, q.w - 1);
    let y = base + (SEA + 0.12 - base) * b * S((7.2 - q.d) / 7.2); if (k) y += (-1.25 - y) * k * S((3.2 - q.d) / 2);
    if (q.d < 0) return SEA + 0.12 + q.d * 0.3; return grade(x, z, y);
  };
  const Y = (x, z) => heightAt(x, z);
  return { C, near, heightAt, Y, L };
}
