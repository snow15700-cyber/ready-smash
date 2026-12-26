// 새 광장 섬 — 땅·절벽·바다·길·계단 (docs/dev/plaza/redesign.md)
import * as THREE from 'three';
import { SEA, S } from './layouts.js';
import { rand, spline, makeLand } from './shape.js';

export { rand, spline, makeLand };

const tint = (T, x, z, c, c2) => c.set(T.grass).lerp(c2.set(T.grass2), 0.5 + 0.25 * Math.sin(x * 0.23 + z * 0.11) + 0.25 * Math.sin(z * 0.31 - x * 0.09)); // 땅 색 (자리마다 조금씩)
/* 땅 그물: 1.25m 칸, 물가 칸은 둘레선에 딱 맞춤 */
export function terrain(land, T) {
  const { C, near, heightAt } = land, st = 1.25, xs = C.map((c) => c[0]), zs = C.map((c) => c[1]);
  const x0 = Math.min(...xs) - 7, z0 = Math.min(...zs) - 7, nx = Math.ceil((Math.max(...xs) + 7 - x0) / st), nz = Math.ceil((Math.max(...zs) + 7 - z0) / st);
  const pos = [], col = [], idx = [], info = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = x0 + i * st, z = z0 + j * st, q = near(x, z); if (Math.abs(q.d) < st * 0.56) { x = q.x; z = q.z; q = { ...q, d: 0 }; }
    const y = heightAt(x, z, q); pos.push(x, y, z); info.push(q);
    const sand = Math.max(0, 1 - q.w) * S((-0.7 - y) / 0.9);
    tint(T, x, z, c, c2); if (sand) c.lerp(c2.set(y < SEA + 0.35 ? T.sandWet : T.sand), Math.min(1, sand)); col.push(c.r, c.g, c.b);
  }
  const ok = (a) => info[a].d >= -0.01 || info[a].w < 0.5;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; for (const t of (i + j) % 2 ? [[a, d, b], [b, d, e]] : [[a, d, e], [a, e, b]]) if (t.every(ok) && t.some((k) => info[k].d > -6)) idx.push(...t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tri = (pos, col, a, b, d, c) => { pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); };
const geo = (pos, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };

/* 바위 절벽(층마다 삐죽빼죽) · 돌 부두(곧은 벽 + 턱) */
export function cliffs(land, T) {
  const { C, heightAt } = land, n = C.length, r = rand(31), pos = [], col = [], sk = [], arc = [0], // sk = [둘레 따라 m, 높이(꼭대기 0), 1 돌벽 · 2 땅 띠] (돌 무늬용, skin.js)
    c = new THREE.Color(), c2 = new THREE.Color();
  const ring = C.map((p, i) => {
    const a = C[(i - 1 + n) % n], b = C[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (land.near(p[0] + nx * 0.6, p[1] + nz * 0.6).d > 0) { nx = -nx; nz = -nz; }
    const top = heightAt(p[0], p[1], { d: 0, w: p[2], x: p[0], z: p[1] }), quay = p[2] > 1.35, k = Math.min(1, p[2]) * (quay ? 0 : 1), at = (o, y) => [p[0] + nx * o, y, p[1] + nz * o];
    return { quay, top, L: quay ? [at(0, top), at(0.02, top - 0.9), at(0.05, top - 1.7), at(0.08, SEA - 1.6)] : [at(0, top), at(k * (0.25 + r() * 0.5), top - 0.35 - k * r() * 0.5), at(k * (0.5 + r() * 1.1), top + (SEA - top) * (0.45 + r() * 0.2)), at(k * (1 + r() * 1.5), SEA - 1.6)], nx, nz, p };
  });
  for (let i = 0; i < n; i++) arc.push(arc[i] + Math.hypot(C[(i + 1) % n][0] - C[i][0], C[(i + 1) % n][1] - C[i][1]));
  for (let i = 0; i < n; i++) { const A = ring[i], B = ring[(i + 1) % n], sq = (p) => sk.push(p === A.L[0] || p === A.L[1] || p === A.L[2] || p === A.L[3] ? arc[i] : arc[i + 1], p[1] - A.top, A.quay ? 1 : 0); for (let q = 0; q < 3; q++) for (const t of [[A.L[q], A.L[q + 1], B.L[q]], [B.L[q], A.L[q + 1], B.L[q + 1]]]) { // 바깥을 보게
    c.set(A.quay ? (q === 0 ? T.quay : T.quay2) : q === 0 && T.lip ? T.lip : T.rock).lerp(c2.set(A.quay ? T.quay2 : T.rock2), A.quay ? r() * 0.4 : q === 0 && T.lip ? 0 : r()); const [a, b, d] = t, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], fx = uy * vz - uz * vy, fz = ux * vy - uy * vx; if (fx * A.nx + fz * A.nz < 0) { tri(pos, col, a, d, b, c); sq(a); sq(d); sq(b); } else { tri(pos, col, a, b, d, c); sq(a); sq(b); sq(d); } } }
  // 땅 그물(네모 칸)이 둥근 물가까지 다 못 덮는 세모 틈을 막는 띠: 땅보다 5cm 아래, 안쪽으로 1.8m (12/26 사용자 '빈 공간으로 물이 보임')
  const lip = ring.map((q) => [0, 0.6, 1.2, 1.8].map((o) => { const x = q.p[0] - q.nx * o, z = q.p[1] - q.nz * o; return [x, (o ? heightAt(x, z) : q.top) - 0.05, z]; }));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (Math.min(C[i][2], C[j][2]) < 0.4) continue; for (let k = 0; k < 3; k++) for (const t of [[lip[i][k], lip[j][k], lip[i][k + 1]], [lip[j][k], lip[j][k + 1], lip[i][k + 1]]]) { tint(T, t[0][0], t[0][2], c, c2); const [a, b, d] = t, up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); if (up < 0) tri(pos, col, a, d, b, c); else tri(pos, col, a, b, d, c); sk.push(0, 0, 2, 0, 0, 2, 0, 0, 2); } }
  const g = geo(pos, col); g.setAttribute('aSk', new THREE.Float32BufferAttribute(sk, 3)); return { geo: g, ring };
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
