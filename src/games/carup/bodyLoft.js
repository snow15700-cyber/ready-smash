// 🚗 '광장 톤의 실차' 차체 도구 (docs/dev/carup.md 3-2): 앞뒤로 단면을 이어 차체를 철판 한 장처럼 만듦
//  앞 = -z, 바퀴 바닥 = y 0. 그림(텍스처) 없이 꼭짓점 색만 써서 광장·마을에서 합쳐 그리기(idleCar·tunedMesh)에 그대로 들어감
import * as THREE from 'three';

export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
// [[z, 값], …] 를 부드럽게 잇는 함수 (단조 3차 — 넘치지 않음)
export function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (z) => {
    if (z <= pts[0][0]) return pts[0][1]; if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (z > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (z - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

const SEG = 12; // 조종점 사이를 나누는 수
/* spec: { z0, z1, W(z), yC(z) 가운데 높이, yF(z) 펜더 높이, yB(z) 바닥, nose/tail { len, y, w }, arches [{ z, y, r }], open(z) 조종석 구멍 반폭(0 = 없음), openEnds [z, z] } */
export function makeLoft(spec) {
  const { z0, z1, arches, nose, tail, p: ep = 2.3, box: bx = 0 } = spec; // p 클수록 앞뒤가 납작 · box 클수록 어깨가 각짐
  const end = (z) => { // 앞뒤 끝을 둥글게 오므림 → [정도, 모일 높이, 끝 폭]
    const f = (d, len) => (d >= len ? 1 : Math.pow(Math.max(0, 1 - Math.pow(1 - d / len, ep)), 1 / ep));
    const a = f(z - z0, nose.len), b = f(z1 - z, tail.len); return a < 1 ? [a, nose.y, nose.w] : [b, tail.y, tail.w];
  };
  const memo = new Map();
  function sect(z) { // 가운데 위 → 옆 → 아래 (오른쪽 반) 촘촘한 줄
    const key = Math.round(z * 1e5); let c = memo.get(key); if (c) return c;
    const [e, ey, ew] = end(z), W = spec.W(z) * mix(ew, 1, e), yc = mix(ey, spec.yC(z), e), yf = mix(ey, spec.yF(z), e), yb = mix(ey, spec.yB(z), e), ym = mix(yb, yf, 0.56);
    const P = [[0, yc], [0.3 * W, mix(yc, yf, 0.06)], [mix(0.56, 0.66, bx) * W, mix(yc, yf, 0.62)], [mix(0.8, 0.93, bx) * W, yf + 0.012 * e], [mix(0.975, 1.005, bx) * W, mix(yf, ym, mix(0.22, 0.14, bx))], [1.012 * W, ym], [0.995 * W, mix(ym, yb, 0.55)], [0.93 * W, yb]];
    const n = P.length, at = (i) => (i < 0 ? [-P[1][0], P[1][1]] : i >= n ? [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]] : P[i]);
    const xs = [], ys = [], len = [0];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < SEG + (i === n - 2 ? 1 : 0); j++) {
      const t = j / SEG, a = at(i - 1), b = at(i), q = at(i + 1), d = at(i + 2), w0 = (1 - t) ** 3 / 6, w1 = (3 * t ** 3 - 6 * t * t + 4) / 6, w2 = (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, w3 = t ** 3 / 6;
      xs.push(a[0] * w0 + b[0] * w1 + q[0] * w2 + d[0] * w3); ys.push(a[1] * w0 + b[1] * w1 + q[1] * w2 + d[1] * w3);
      const k = xs.length - 1; if (k) len.push(len[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]));
    }
    c = { xs, ys, len, crown: 3 * SEG, n: xs.length }; memo.set(key, c); return c;
  }
  const cut = (arr, v, up, from = 0) => { for (let i = Math.max(1, from); i < arr.length; i++) if (up ? arr[i] >= v : arr[i] <= v) { const d = arr[i] - arr[i - 1]; return i - 1 + (Math.abs(d) < 1e-9 ? 0 : (v - arr[i - 1]) / d); } return arr.length - 1; };
  const pick = (c, f) => { const i = Math.min(c.n - 2, Math.max(0, Math.floor(f))), t = f - i; return [mix(c.xs[i], c.xs[i + 1], t), mix(c.ys[i], c.ys[i + 1], t)]; };
  const lenAt = (c, f) => { const i = Math.min(c.n - 2, Math.floor(f)); return mix(c.len[i], c.len[i + 1], f - i); };
  const byLen = (c, L) => cut(c.len, L, true);
  const bottom = (z) => { let y = -9; for (const a of arches) { const d = Math.abs(z - a.z); if (d < a.r) y = Math.max(y, a.y + Math.sqrt(a.r * a.r - d * d)); } return y; };
  // 겉면 위의 점: 위쪽은 x로, 옆쪽은 y로 찾음
  const topAt = (z, x) => { const c = sect(z), p = pick(c, cut(c.xs, Math.abs(x), true)); return new THREE.Vector3(x, p[1], z); };
  const sideAt = (z, y, sd = 1) => { const c = sect(z), p = pick(c, cut(c.ys, y, false, c.crown - SEG)); return new THREE.Vector3(sd * p[0], y, z); };
  const face = (x, y, rear = false) => { // 앞(뒤)에서 본 자리 (x, y)가 겉면에 닿는 z
    const s = rear ? -1 : 1; let z = rear ? z1 : z0;
    for (let i = 0; i < 260; i++, z += s * 0.004) { const c = sect(z); if (c.xs[c.crown + SEG * 2] < Math.abs(x)) continue; const t = pick(c, cut(c.xs, Math.abs(x), true))[1]; if (t >= y && c.ys[c.n - 1] <= y) return z; }
    return z;
  };
  const faceAt = (x, y, rear) => new THREE.Vector3(x, y, face(x, y, rear));
  const normal = (fn, a, b) => { const h = 0.012, u = fn(a + h, b).sub(fn(a - h, b)), v = fn(a, b + h).sub(fn(a, b - h)); return u.cross(v).normalize(); };

  // 찌그러진 자리 (spec.dents = [{ x, y, z, r, d }]): 점을 안으로 밀고 정도 0~1을 돌려줌
  function dent(p) {
    let m = 0; for (const D of spec.dents || []) { if (p.x * D.x < 0) continue; const q = Math.hypot((p.x - D.x) * 0.4, p.y - D.y, p.z - D.z) / D.r; if (q >= 1) continue; const k = (1 - q * q) ** 2 * (0.82 + 0.36 * Math.sin(p.y * 31 + p.z * 23)); p.x -= Math.sign(D.x) * D.d * k; m = Math.max(m, k); }
    return m;
  }

  function body({ up = 9, down = 13, color, shade }) { // color = THREE.Color, shade(p) → [어둡기 0~1, 흙 0~1]
    const zs = new Set(), add = (z) => { if (z > z0 && z < z1) zs.add(+z.toFixed(4)); };
    zs.add(+(z0 + 0.0006).toFixed(4)); zs.add(+(z1 - 0.0006).toFixed(4));
    for (let i = 1; i <= 9; i++) { const k = 1 - Math.cos((i / 9) * Math.PI / 2); add(z0 + nose.len * k); add(z1 - tail.len * k); }
    for (let z = z0 + nose.len; z < z1 - tail.len; z += 0.11) add(z);
    for (const a of arches) { for (let i = 0; i <= 14; i++) add(a.z + (a.r - 0.0008) * Math.cos((i / 14) * Math.PI)); add(a.z + a.r + 0.0008); add(a.z - a.r - 0.0008); }
    if (spec.openEnds) for (const [e, s] of [[spec.openEnds[0], 1], [spec.openEnds[1], -1]]) for (const d of [-0.001, 0.001, 0.012, 0.035, 0.07, 0.12]) add(e + s * d);
    const Z = [...zs].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.0009), rows = up + down + 1, half = [], edge = [], arch = [];
    for (const z of Z) {
      const c = sect(z), o = spec.open ? spec.open(z) : 0, s = o > 0 ? Math.min(c.crown - 2, cut(c.xs, o, true)) : 0, yb = bottom(z), e = yb > c.ys[c.n - 1] ? cut(c.ys, yb, false, c.crown) : c.n - 1;
      const L0 = lenAt(c, s), L1 = lenAt(c, c.crown), L2 = lenAt(c, e), col = [];
      for (let i = 0; i <= up; i++) col.push(pick(c, byLen(c, mix(L0, L1, i / up)))); for (let i = 1; i <= down; i++) col.push(pick(c, byLen(c, mix(L1, L2, i / down))));
      if (o > 0) col[0][0] = Math.max(col[0][0], Math.min(o, c.xs[c.crown])); half.push(col);
      if (o > 0) edge.push([col[0][0], col[0][1], z]); if (yb > -9 && yb > c.ys[c.n - 1]) arch.push([col[rows - 1][0], col[rows - 1][1], z]);
    }
    const pos = [], cols = [], idx = [], dirt = new THREE.Color(0xa79d8f), D = new THREE.Vector3(), q = new THREE.Color(), n = Z.length;
    for (const sd of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i < n; i++) for (const [x, y] of half[i]) { let [a, b] = shade(x, y, Z[i]); D.set(sd * x, y, Z[i]); const k = dent(D); if (k) { a = Math.max(a, 0.42 * k); b = Math.max(b, 0.3 * k); } pos.push(D.x, D.y, D.z); q.copy(color).lerp(dirt, b).multiplyScalar(1 - a); cols.push(q.r, q.g, q.b); }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = base + i * rows + j, b = a + 1, c = a + rows, d = c + 1; if (sd > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
    const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.abs(pos[i * 3]) < 1e-6) { const l = Math.hypot(N.getY(i), N.getZ(i)) || 1; N.setXYZ(i, 0, N.getY(i) / l, N.getZ(i) / l); }
    return { g, edge, arch };
  }
  return { body, dent, topAt, sideAt, faceAt, face, normal, sect };
}

// 점들을 따라 가는 관 (범퍼·창틀·롤바·몰딩)
export function tube(pts, r, { seg = 0, round = 6, closed = false, flat = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), g = new THREE.TubeGeometry(c, seg || pts.length * 3, r, round, closed);
  if (flat !== 1) { const p = g.attributes.position, n = seg || pts.length * 3, v = new THREE.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, v); for (let j = 0; j <= round; j++) { const k = i * (round + 1) + j; p.setY(k, v.y + (p.getY(k) - v.y) * flat); } } g.computeVertexNormals(); }
  return g;
}
// 겉면에 딱 붙는 얇은 띠 (문·보닛 틈, 가는 줄). list = [{ p, n }]
export function ribbon(list, width, lift = 0.006, closed = false) {
  const pos = [], nor = [], idx = [], n = list.length, t = new THREE.Vector3(), s = new THREE.Vector3(), a = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const A = list[closed ? (i + n - 1) % n : Math.max(0, i - 1)].p, B = list[closed ? (i + 1) % n : Math.min(n - 1, i + 1)].p, { p, n: N } = list[i];
    t.copy(B).sub(A).normalize(); s.crossVectors(N, t).normalize();
    for (const k of [-1, 1]) { a.copy(p).addScaledVector(s, (k * width) / 2).addScaledVector(N, lift); pos.push(a.x, a.y, a.z); nor.push(N.x, N.y, N.z); }
  }
  for (let i = 0; i < (closed ? n : n - 1); i++) { const q = i * 2, r = ((i + 1) % n) * 2; idx.push(q, r, q + 1, q + 1, r, r + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
// 네모 격자 겉면: f(u, v) → Vector3
export function sheet(f, nu, nv) {
  const pos = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
