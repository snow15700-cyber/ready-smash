// 새 광장 섬 — 찻길·광장·탁구대 바닥·사람 길이 만나는 곳을 서로 잘라 맞물림 (겹쳐 그리지 않음, docs/dev/plaza/redesign.md)
// 순서: 찻길 > 둥근 바닥(광장·탁구대) > 사람 길. 앞선 것이 자리를 갖고 뒤엣것은 그 가장자리에서 끝남. 같은 것끼리 만나면 갓돌을 터서 이어짐
import * as THREE from 'three';
import { rand, spline } from './shape.js';

const EDGE = 0.2, FILL = 0.1, CURB = 0.14; // 갓돌 폭 · 바닥 높이 · 갓돌 높이
const RANK = { road: 0, disc: 1, path: 2 };
/* f(x, z) = 가장자리까지 거리 (안쪽이 −) */
function region(p) {
  if (p.R) return { ...p, kind: 'disc', box: [p.x - p.R, p.x + p.R, p.z - p.R, p.z + p.R], f: (x, z) => Math.hypot(x - p.x, z - p.z) - p.R };
  const q = spline(p.pts, !!p.closed, 0); if (p.closed) q.push(q[0]); const h = p.w / 2, xs = q.map((a) => a[0]), zs = q.map((a) => a[1]), last = q.length - 1;
  return { ...p, kind: p.road ? 'road' : 'path', q, h, box: [Math.min(...xs) - h, Math.max(...xs) + h, Math.min(...zs) - h, Math.max(...zs) + h], f: (x, z) => {
    let b = 99; for (let i = 1; i <= last; i++) { const A = q[i - 1], B = q[i], dx = B[0] - A[0], dz = B[1] - A[1], L2 = dx * dx + dz * dz || 1, t = ((x - A[0]) * dx + (z - A[1]) * dz) / L2, k = Math.max(0, Math.min(1, t)); let d = Math.hypot(x - A[0] - dx * k, z - A[1] - dz * k) - h; if (!p.closed && ((i === 1 && t < 0) || (i === last && t > 1))) d = Math.max(d, (t < 0 ? -t : t - 1) * Math.sqrt(L2)); if (d < b) b = d; } return b; } };
}
const over = (A, B) => { const a = RANK[A.kind], b = RANK[B.kind]; return a < b || (a === b && A.i < B.i); }; // A가 앞서나
const cut = (poly, f) => { // 다각형에서 f > 0인 쪽만 남김
  const v = poly.map(([x, z]) => f(x, z)); if (v.every((k) => k >= -1e-4)) return poly; if (v.every((k) => k <= 1e-4)) return null;
  const o = []; for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length, a = poly[i], b = poly[j]; if (v[i] >= 0) o.push(a); if ((v[i] >= 0) !== (v[j] >= 0)) { const t = v[i] / (v[i] - v[j]); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o.length > 2 ? o : null;
};

/* list = 찻길·길 { pts, w, road, closed } 과 둥근 바닥 { x, z, R, band } → 한 덩어리 그물 */
export function paving(land, list, T) {
  const R = list.map((p, i) => ({ ...region(p), i })), pos = [], col = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (const A of R) {
    const near = R.filter((B) => B !== A && B.box[0] < A.box[1] && B.box[1] > A.box[0] && B.box[2] < A.box[3] && B.box[3] > A.box[2]);
    const fillBy = near.filter((B) => over(B, A)).map((B) => ({ B, f: B.f }));
    const curbBy = near.flatMap((B) => (B.kind === A.kind || (A.kind === 'road' && B.kind === 'path') ? [{ B, f: (x, z) => B.f(x, z) + EDGE }] : over(B, A) ? [{ B, f: B.f }] : [])); // 같은 것끼리·횡단보도 자리는 갓돌을 틈
    const put = (quad, y, by, hex) => {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of quad) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      let P = [quad]; for (const { B, f } of by) { if (B.box[0] > x1 || B.box[1] < x0 || B.box[2] > z1 || B.box[3] < z0) continue; P = P.map((q) => cut(q, f)).filter(Boolean); if (!P.length) return; }
      c.copy(hex); for (const q of P) for (let i = 1; i < q.length - 1; i++) { const t = [q[0], q[i], q[i + 1]], s = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]); if (Math.abs(s) < 1e-5) continue; if (s > 0) t.reverse(); for (const [x, z] of t) { pos.push(x, land.Y(x, z) + y, z); col.push(c.r, c.g, c.b); } }
    };
    const r = rand(40 + A.i * 7), curb = new THREE.Color(T.curb), tone = () => (A.kind === 'road' ? c2.set(T.road).lerp(new THREE.Color(T.road2), 0.15 * r()) : c2.set(T.stone).lerp(new THREE.Color(T.stone2), r() * r()));
    if (A.kind === 'disc') {
      const rings = [0]; while (rings.at(-1) < A.R - 0.6) rings.push(rings.at(-1) + 0.82); rings[rings.length - 1] = A.R - 0.3; rings.push(A.R);
      const N = 72, at = (q, t) => [A.x + Math.cos(t) * q, A.z + Math.sin(t) * q]; // 모든 고리를 같은 칸 수로 나눠 틈이 없게, 색만 두세 칸씩 묶음
      for (let k = 0; k < rings.length - 1; k++) { const out = k === rings.length - 2, line = A.band && !out && k % 5 === 4, m = out ? 1 : Math.max(1, Math.min(9, Math.round(N / ((Math.PI * 2 * rings[k + 1]) / 1.1)))); let h = null; for (let i = 0; i < N; i++) { if (i % m === 0 || !h) h = (out ? curb : line ? c2.set(T.band).lerp(new THREE.Color(T.stone2), r() * r() * 0.35) : tone()).clone(); const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2; put(k ? [at(rings[k], a), at(rings[k + 1], a), at(rings[k + 1], b), at(rings[k], b)] : [at(0, a), at(rings[1], a), at(rings[1], b)], out ? CURB : FILL, out ? curbBy : fillBy, h); } }
      continue;
    }
    const q = A.q, n = q.length, h = A.h, nor = q.map((_, i) => { const a = q[i ? i - 1 : A.closed ? n - 2 : 0], b = q[i < n - 1 ? i + 1 : A.closed ? 1 : n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const at = (i, o) => [q[i][0] + nor[i][0] * o, q[i][1] + nor[i][1] * o], m = A.road ? 6 : Math.max(4, Math.round(A.w / 0.72)), strip = (i, a, b, y, by, hex) => put([at(i, a), at(i, b), at(i + 1, b), at(i + 1, a)], y, by, hex);
    for (let i = 0; i < n - 1; i++) { for (let j = 0; j < m; j++) strip(i, -h + (A.w * j) / m, -h + (A.w * (j + 1)) / m, FILL, fillBy, tone()); strip(i, -h, -h + EDGE, CURB, curbBy, curb); strip(i, h - EDGE, h, CURB, curbBy, curb); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
