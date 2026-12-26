// 새 광장 섬 — 둘레선과 땅 높이 계산 (three 없음: 자리·걷기도 같이 씀, docs/dev/plaza/redesign.md)
import { SEA, S } from './layouts.js';

export const rand = (s) => () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
export const spline = (pts, closed, per) => { // 점을 부드럽게 이음 (Catmull-Rom). 셋째 값(물가)도 같이
  const n = pts.length, o = [], at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = per || Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]))); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)).concat((b[2] ?? 0) + ((c[2] ?? 0) - (b[2] ?? 0)) * t)); } }
  if (!closed) o.push(pts[n - 1].slice()); return o;
};

/* 섬 모양: near(x, z) = 물가까지 거리(안쪽 +) · 높이 */
export function makeLand(L) {
  const C = spline(L.coast, true, 9), n = C.length;
  const near = (x, z) => {
    let best = 1e9, bx = 0, bz = 0, w = 0, ins = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const A = C[j], B = C[i], dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1))), px = A[0] + dx * t, pz = A[1] + dz * t, q = (x - px) ** 2 + (z - pz) ** 2;
      if (q < best) { best = q; bx = px; bz = pz; w = A[2] + (B[2] - A[2]) * t; }
      if ((B[1] > z) !== (A[1] > z) && x < ((A[0] - B[0]) * (z - B[1])) / (A[1] - B[1]) + B[0]) ins = !ins;
    }
    return { d: Math.sqrt(best) * (ins ? 1 : -1), x: bx, z: bz, w };
  };
  const heightAt = (x, z, q) => {
    q ||= near(x, z); const base = L.h(x, z, q.d), b = Math.max(0, 1 - q.w), k = Math.max(0, q.w - 1);
    let y = base + (SEA + 0.12 - base) * b * S((7.2 - q.d) / 7.2); if (k) y += (-1.25 - y) * k * S((3.2 - q.d) / 2);
    if (q.d < 0) y = SEA + 0.12 + q.d * 0.3; return y;
  };
  const Y = (x, z) => heightAt(x, z);
  return { C, near, heightAt, Y, L };
}
