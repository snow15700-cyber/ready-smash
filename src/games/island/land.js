// 새 광장 섬 — 땅·절벽·바다·길·계단 (docs/dev/plaza/redesign.md)
import * as THREE from 'three';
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

/* 땅 그물: 1.25m 칸, 물가 칸은 둘레선에 딱 맞춤 */
export function terrain(land, T) {
  const { C, near, heightAt } = land, st = 1.25, xs = C.map((c) => c[0]), zs = C.map((c) => c[1]);
  const x0 = Math.min(...xs) - 7, z0 = Math.min(...zs) - 7, nx = Math.ceil((Math.max(...xs) + 7 - x0) / st), nz = Math.ceil((Math.max(...zs) + 7 - z0) / st);
  const pos = [], col = [], idx = [], info = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = x0 + i * st, z = z0 + j * st, q = near(x, z); if (Math.abs(q.d) < st * 0.56) { x = q.x; z = q.z; q = { ...q, d: 0 }; }
    const y = heightAt(x, z, q); pos.push(x, y, z); info.push(q);
    const sand = Math.max(0, 1 - q.w) * S((-0.7 - y) / 0.9), nz2 = 0.5 + 0.25 * Math.sin(x * 0.23 + z * 0.11) + 0.25 * Math.sin(z * 0.31 - x * 0.09);
    c.set(T.grass).lerp(c2.set(T.grass2), nz2); if (sand) c.lerp(c2.set(y < SEA + 0.35 ? T.sandWet : T.sand), Math.min(1, sand)); col.push(c.r, c.g, c.b);
  }
  const ok = (a) => info[a].d >= -0.01 || info[a].w < 0.5;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; for (const t of (i + j) % 2 ? [[a, d, b], [b, d, e]] : [[a, d, e], [a, e, b]]) if (t.every(ok) && t.some((k) => info[k].d > -6)) idx.push(...t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tri = (pos, col, a, b, d, c) => { pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); };
const geo = (pos, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };

/* 바위 절벽(층마다 삐죽빼죽) · 돌 부두(곧은 벽 + 턱) */
export function cliffs(land, T) {
  const { C, heightAt } = land, n = C.length, r = rand(31), pos = [], col = [], c = new THREE.Color(), c2 = new THREE.Color();
  const ring = C.map((p, i) => {
    const a = C[(i - 1 + n) % n], b = C[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (land.near(p[0] + nx * 0.6, p[1] + nz * 0.6).d > 0) { nx = -nx; nz = -nz; }
    const top = heightAt(p[0], p[1], { d: 0, w: p[2], x: p[0], z: p[1] }), quay = p[2] > 1.35, k = Math.min(1, p[2]) * (quay ? 0 : 1), at = (o, y) => [p[0] + nx * o, y, p[1] + nz * o];
    return { quay, top, L: quay ? [at(0, top), at(0.02, top - 0.9), at(0.05, top - 1.7), at(0.08, SEA - 1.6)] : [at(0, top), at(k * (0.25 + r() * 0.5), top - 0.35 - k * r() * 0.5), at(k * (0.5 + r() * 1.1), top + (SEA - top) * (0.45 + r() * 0.2)), at(k * (1 + r() * 1.5), SEA - 1.6)], nx, nz, p };
  });
  for (let i = 0; i < n; i++) { const A = ring[i], B = ring[(i + 1) % n]; for (let q = 0; q < 3; q++) for (const t of [[A.L[q], A.L[q + 1], B.L[q]], [B.L[q], A.L[q + 1], B.L[q + 1]]]) { // 바깥을 보게
    c.set(A.quay ? (q === 0 ? T.quay : T.quay2) : q === 0 && T.lip ? T.lip : T.rock).lerp(c2.set(A.quay ? T.quay2 : T.rock2), A.quay ? r() * 0.4 : q === 0 && T.lip ? 0 : r()); const [a, b, d] = t, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], fx = uy * vz - uz * vy, fz = ux * vy - uy * vx; if (fx * A.nx + fz * A.nz < 0) tri(pos, col, a, d, b, c); else tri(pos, col, a, b, d, c); } }
  return { geo: geo(pos, col), ring };
}

/* 바다: 물가는 옥색, 멀수록 짙게 + 물가 거품 띠 */
export function sea(land, T) {
  const { C, near } = land, st = 3.2, R = 102, n = Math.ceil((R * 2) / st), pos = [], col = [], idx = [], deep = new THREE.Color(T.sea), mid = new THREE.Color(T.sea2), shal = new THREE.Color(T.sea3), c = new THREE.Color();
  const cx = 0, cz = 6; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = cx - R + i * st, z = cz - R + j * st, q = near(x, z), d = Math.max(0, -q.d) + q.w * 1.5, e = S((Math.hypot(x - cx, z - cz) - 66) / 30); c.copy(shal).lerp(mid, S(d / 9)).lerp(deep, Math.max(e, S((d - 6) / 26))); pos.push(x, SEA, z); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const base = pos.length / 3, ring = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, z]) => [x + cx, z + cz]), far = [[-900, -900], [900, -900], [900, 900], [-900, 900]];
  for (const [x, z] of [...ring, ...far]) { pos.push(x, SEA, z); col.push(deep.r, deep.g, deep.b); } for (let i = 0; i < 4; i++) { const a = base + i, b = base + ((i + 1) % 4), d = base + 4 + i, e = base + 4 + ((i + 1) % 4); idx.push(d, a, e, a, b, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const t = { value: 0 }, m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uT = t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float uT;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p=vW.xz; float d=length(vViewPosition), f=exp(-d*.016); vec2 q=p+vec2(sin(p.y*.21+uT*.3),cos(p.x*.17-uT*.25))*1.4; float a=sin(q.x*.55+sin(q.y*1.3+uT*.5)*1.1)*sin(q.y*1.9+sin(q.x*.43-uT*.6)*1.3); diffuseColor.rgb+=smoothstep(.7,1.,a)*f*.13; diffuseColor.rgb*=1.+.035*sin(p.x*.07+p.y*.11+uT*.15)+.03*sin(p.x*.13-p.y*.06-uT*.1); }`); };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true;
  // 거품 띠
  const fp = [], fa = [], N = C.length; for (let i = 0; i <= N; i++) { const p = C[i % N], a = C[(i - 1 + N) % N], b = C[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (near(p[0] + nx * 0.6, p[1] + nz * 0.6).d > 0) { nx = -nx; nz = -nz; } const o = p[2] > 1.35 ? 0.15 : Math.min(1, p[2]) * 1.5 + 0.35, w = p[2] > 1.35 ? 0.35 : 1.15 - Math.min(1, p[2]) * 0.3; fp.push([p[0] + nx * o, p[1] + nz * o, p[0] + nx * (o + w), p[1] + nz * (o + w), i]); }
  const P = [], A = [], F = (q, k) => { P.push(q[k * 2], SEA + 0.05, q[k * 2 + 1]); A.push(k, q[4]); }; for (let i = 0; i < N; i++) { const a = fp[i], b = fp[i + 1]; F(a, 0); F(b, 0); F(a, 1); F(b, 0); F(b, 1); F(a, 1); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(A, 2)); const k = { value: 1 };
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t, k }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,k;void main(){float e=.55+.3*sin(u.y*.9+t*.8)+.15*sin(u.y*2.3-t*1.1);float a=smoothstep(e+.12,e-.12,u.x);gl_FragColor=vec4(vec3(.93,.97,1.)*k,a*.75);}' });
  const foam = new THREE.Mesh(fg, fm); foam.renderOrder = 1; mesh.add(foam); mesh.tick = (s, night) => { t.value = s; k.value = 1 - 0.55 * night; }; return mesh;
}

/* 길: 돌 조각마다 색이 조금씩 다른 띠 + 밝은 갓돌 */
export function pathGeo(land, p, T, seed) {
  const pts = p.closed ? [...spline(p.pts, true, 0)] : spline(p.pts, false, 0), r = rand(seed), pos = [], col = [], c = new THREE.Color(), c2 = new THREE.Color(), n = pts.push(...(p.closed ? [pts[0]] : [])) && pts.length, hw = p.w / 2;
  const cols = p.road ? 6 : Math.max(4, Math.round(p.w / 0.72)), off = [-hw, -hw + 0.2]; for (let i = 1; i < cols; i++) off.push(-hw + 0.2 + ((p.w - 0.4) * i) / cols); off.push(hw - 0.2, hw);
  const nor = pts.map((_, i) => { const a = pts[i ? i - 1 : p.closed ? n - 2 : 0], b = pts[i < n - 1 ? i + 1 : p.closed ? 1 : n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const at = (i, o, e) => { const x = pts[i][0] + nor[i][0] * o, z = pts[i][1] + nor[i][1] * o; return [x, land.Y(x, z) + (e ? 0.14 : 0.1) + (p.lift || 0), z]; };
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < off.length - 1; j++) { const e = j === 0 || j === off.length - 2; c.set(e ? T.curb : p.road ? T.road : T.stone); if (!e) c.lerp(c2.set(p.road ? T.road2 : T.stone2), p.road ? 0.15 * r() : r() * r()); const a = at(i, off[j], e), b = at(i, off[j + 1], e), d = at(i + 1, off[j], e), f = at(i + 1, off[j + 1], e); tri(pos, col, a, b, d, c); tri(pos, col, b, f, d, c); }
  return geo(pos, col);
}
/* 둥근 바닥: 동심원 돌 + 밝은 띠 */
export function discGeo(land, [x, z, R], T, seed, band = true) {
  const r = rand(seed), pos = [], col = [], c = new THREE.Color(), c2 = new THREE.Color(), rings = [0]; while (rings.at(-1) < R - 0.5) rings.push(rings.at(-1) + 0.82); rings[rings.length - 1] = R - 0.32; rings.push(R);
  c.set(T.stone2); for (let i = 0; i < 48; i++) { const p = (t) => { const X = x + Math.cos(t) * (R - 0.1), Z = z + Math.sin(t) * (R - 0.1); return [X, land.Y(X, Z) + 0.075, Z]; }; tri(pos, col, [x, land.Y(x, z) + 0.075, z], p(((i + 1) / 48) * 6.28319), p((i / 48) * 6.28319), c); } // 돌 틈으로 땅이 안 비치게 밑판
  for (let k = 0; k < rings.length - 1; k++) { const a = rings[k], b = rings[k + 1], n = Math.max(8, Math.round((Math.PI * 2 * b) / 1.05)), out = k === rings.length - 2, line = band && !out && k % 5 === 4, y = out ? 0.13 : 0.09; for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.28319, t1 = ((i + 1) / n) * 6.28319, p = (q, t) => { const X = x + Math.cos(t) * q, Z = z + Math.sin(t) * q; return [X, land.Y(X, Z) + y, Z]; }; c.set(out ? T.curb : line ? T.band : T.stone).lerp(c2.set(line ? T.band : T.stone2), out ? 0 : r() * r()); const A = p(a, t0), B = p(b, t0), E = p(b, t1), F = p(a, t1); tri(pos, col, A, E, B, c); if (k) tri(pos, col, A, F, E, c); } }
  return geo(pos, col);
}
