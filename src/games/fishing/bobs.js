// 🔴 찌 8개 (docs/dev/fishing/items.md 3장) — 목표 그림 docs/dev/ref/fish/5~6
// 게임 신호라서 기본 찌와 같은 것: 원점 = 물 높이 · 빛나는 끝 y 0.8 · 잠기는 깊이 0.95면 모두 물속(맨 위 0.84 아래) · 스스로 위아래로 움직이지 않음
import * as THREE from 'three';
import { SPR, at, ball, box, buildSolid, disc, glowSprite, lathe, mix, motes, taper, tube } from './gearKit.js';

export const BOB_LIST = [
  ['bob_carrot', '당근', 'rare'], ['bob_duck', '고무 오리', 'rare'], ['bob_shrimp', '새우튀김', 'rare'], ['bob_pong', '탁구공', 'rare'], ['bob_lolli', '막대사탕', 'rare'],
  ['bob_octo', '아기 문어', 'legend'], ['bob_light', '작은 등대', 'legend'], ['bob_mirror', '미러볼', 'legend'],
].map(([id, name, grade]) => ({ id, name, grade }));

const TIP = [lathe([[0, 0.744], [0.022, 0.744], [0.022, 0.81], [0.016, 0.828], [0, 0.836]], 10), 0xfff3b0, { glow: 1.3, smooth: 1 }];
const stick = (y1 = 0.75, c = [0xb5652f, 0xe3c08a]) => [[taper(-0.15, y1, 0.02, 0.016, 8, 9, true), (x, y) => mix(y < 0.05 || (y > 0.17 && y < 0.3) || y > 0.66 ? c[0] : c[1], 0, 0)]];
const tone = (g) => g.map(([a, c, o]) => [a.clone(), c, o]);
const poolGlow = (color) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: SPR.soft(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.userData.fx = true; return m; }; // 물 위에 비친 불빛
const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

const BUILD = {
  bob_carrot() {
    const L = [...stick(0.77)];
    L.push([lathe([[0, 0.14], [0.03, 0.17], [0.065, 0.27], [0.092, 0.4], [0.098, 0.48], [0.08, 0.53], [0.03, 0.55], [0, 0.55]], 10), (x, y, z) => mix(0xff8a26, 0xec6a14, (Math.sin(Math.atan2(z, x) * 5) + 1) / 2)]);
    for (const [a, y, r] of [[1.2, 0.46, 0.09], [2.6, 0.38, 0.082], [0.2, 0.33, 0.076], [4, 0.44, 0.09], [5.2, 0.3, 0.068], [3.3, 0.25, 0.055]]) L.push([at(box(0.055, 0.009, 0.012), Math.cos(a) * r * 0.965, y, Math.sin(a) * r * 0.965, 0, Math.PI / 2 - a), 0xc9550c]);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, s = i % 2 ? 1 : 0.8; L.push([tube([[Math.cos(a) * 0.015, 0.53, Math.sin(a) * 0.015], [Math.cos(a) * 0.04 * s, 0.6, Math.sin(a) * 0.04 * s], [Math.cos(a) * 0.075 * s, 0.655 * (0.94 + s * 0.06), Math.sin(a) * 0.075 * s]], [0.012, 0.02, 0.013], { sides: 5 }), i % 2 ? 0x5cb63c : 0x46992f]); }
    return { list: L };
  },
  bob_duck() {
    const L = [...stick(0.77)], Y = (x, y) => mix(0xffe04a, 0xf2bf22, (0.42 - y) * 5), o = { rough: 0.45 };
    const body = ball(0.115, 12, 8).scale(1.25, 0.72, 0.95).translate(-0.015, 0.32, 0); L.push([body, Y, o]);
    L.push([tube([[-0.11, 0.33, 0], [-0.155, 0.375, 0], [-0.175, 0.42, 0]], [0.06, 0.038, 0.008], { sides: 6, flat: 0.8, ref: [0, 0, 1] }), Y, o]);
    L.push([at(ball(0.082, 12, 9), 0.055, 0.46, 0), Y, o]);
    for (const s of [-1, 1]) { L.push([at(ball(0.06, 9, 6).scale(1.15, 0.55, 0.35), -0.04, 0.335, s * 0.105, 0, 0, -0.25), 0xf5c82c, o]); L.push([at(ball(0.018, 9, 7), 0.103, 0.482, s * 0.051), 0x20242c, { smooth: 1, rough: 0.2 }], [at(ball(0.006, 6, 5), 0.116, 0.49, s * 0.058), 0xffffff, { glow: 1 }]); }
    L.push([at(ball(0.042, 8, 6).scale(1.3, 0.36, 1), 0.147, 0.452, 0, 0, 0, 0.12), 0xff8a26], [at(ball(0.034, 8, 6).scale(1.2, 0.32, 1), 0.142, 0.436, 0, 0, 0, -0.15), 0xe86e14]);
    return { list: L };
  },
  bob_shrimp() {
    const L = [...stick(0.77)], R = rnd(5), P = [[-0.12, 0.2, 0], [-0.075, 0.215, 0], [-0.015, 0.27, 0], [0.04, 0.36, 0], [0.075, 0.46, 0], [0.095, 0.53, 0]], w = [0.03, 0.062, 0.07, 0.062, 0.05, 0.03];
    L.push([tube(P, w, { sides: 9, ref: [0, 0, 1] }), (x, y, z) => mix(0xe9a43a, 0xc97f22, (Math.sin(x * 140 + y * 170 + z * 120) + 1) / 2), { rough: 0.95 }]);
    for (let i = 0; i < 130; i++) { const q = R() * 4.6 + 0.2, j = Math.floor(q), f = q - j, a = R() * 6.28, r = (w[j] + (w[j + 1] - w[j]) * f), x = P[j][0] + (P[j + 1][0] - P[j][0]) * f, y = P[j][1] + (P[j + 1][1] - P[j][1]) * f; L.push([at(new THREE.TetrahedronGeometry(0.016 + R() * 0.013), x + Math.cos(a) * r * 0.75, y - Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.96, a, q), [0xf6bd54, 0xe39a30, 0xffcf74, 0xd48a26][i % 4], { rough: 0.95 }]); }
    for (const s of [-1, 1]) L.push([tube([[0.09, 0.52, 0], [0.1 + s * 0.022, 0.585, s * 0.012], [0.11 + s * 0.055, 0.665, s * 0.026]], [0.018, 0.032, 0.006], { sides: 5, flat: 0.35, ref: [1, 0, 0.2] }), (x, y) => mix(0xf0583c, 0xff8a66, (y - 0.55) * 8), { rough: 0.35 }]);
    return { list: L };
  },
  bob_pong() {
    return { list: [...stick(0.77), [at(ball(0.115, 22, 16), 0, 0.44, 0), 0xff9a2a, { smooth: 1, rough: 0.5, glow: 0.06 }], [at(new THREE.TorusGeometry(0.1152, 0.0022, 5, 36), 0, 0.44, 0, 0.3, 0.6), 0xffb968, { smooth: 1 }]] };
  },
  bob_lolli() {
    const W = 0.135, L = [...stick(0.77, [0xe9d6b8, 0xe9d6b8])], T = 5.2;
    const pos = [], n = 50, m = 8; // 소용돌이 무늬: 원판을 잘게 나눠 면마다 색
    const pt = (i, j, f) => { const r = (i / m) * W, a = (j / n) * 6.2832 - f * (i / m) * T * 0.6283; return [Math.cos(a) * r, 0.44 + Math.sin(a) * r, f * (0.03 * Math.sqrt(Math.max(0, 1 - (r / W) ** 4)) + 0.004)]; };
    for (const f of [1, -1]) for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const A = pt(i, j, f), B = pt(i + 1, j, f), C = pt(i + 1, j + 1, f), D = pt(i, j + 1, f); pos.push(...(f > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]).flat()); }
    const sw = new THREE.BufferGeometry(); sw.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const pal = [0xe8465a, 0xfff6ee, 0xe8465a, 0xf6d765, 0xfff6ee].map((c) => new THREE.Color(c));
    L.push([sw, (x, y, z) => { const r = Math.hypot(x, y - 0.44) / W, a = Math.atan2(y - 0.44, x) + (z < 0 ? -1 : 1) * r * T * 0.6283, k = ((a / 6.2832) % 1 + 1) % 1; return pal[Math.floor(k * 10) % 5]; }, { rough: 0.25 }]);
    return { list: L };
  },
  bob_octo() {
    const L = [...stick(0.75, [0xd4605a, 0xdcb98e])], PK = (x, y, z) => mix(0xffa3b4, 0xf47f98, (Math.sin(x * 55 + y * 48 + z * 40) + 1) / 2), o = { rough: 0.55 };
    const hx = 0.1, hy = 0.47; L.push([ball(0.115, 11, 9).scale(1, 1.05, 1).rotateZ(-0.45).translate(hx, hy, 0), PK, o]);
    for (const [y, ph] of [[0.36, 0], [0.295, 0.4]]) { const p = []; for (let i = 0; i <= 14; i++) { const a = ph + (i / 14) * 7; p.push([Math.cos(a) * 0.043, y + i * 0.0045 - 0.012, Math.sin(a) * 0.043]); } L.push([tube([[hx - 0.03, y + 0.04, 0.03], ...p], [0.034, ...p.map((_, i) => 0.027 - i * 0.0011)], { sides: 6 }), PK, o]); }
    for (let i = 0; i < 6; i++) { const a = -1.3 + i * 0.62, dx = Math.cos(a), dz = Math.sin(a), s = 0.85 + (i % 2) * 0.25; L.push([tube([[hx * 0.8, 0.385, dz * 0.03], [hx * 0.8 + dx * 0.05, 0.29, dz * 0.07], [hx * 0.8 + dx * 0.075 * s, 0.225, dz * 0.1 * s], [hx * 0.8 + dx * 0.115 * s, 0.195, dz * 0.14 * s], [hx * 0.8 + dx * 0.14 * s, 0.21, dz * 0.165 * s]], [0.042, 0.034, 0.026, 0.019, 0.008], { sides: 6 }), PK, o]); }
    // 얼굴: 감은 눈 ↔ 번쩍 뜬 눈
    const face = (dx, dy, out) => { const d = new THREE.Vector3(dx, dy, 1).normalize(); return [hx + d.x * 0.115 * out, hy + d.y * 0.119 * out, d.z * 0.115 * out]; };
    const shut = [], open = [];
    for (const s of [-1, 1]) {
      shut.push([tube([-1, -0.5, 0, 0.5, 1].map((q) => face(-0.12 + s * 0.42 + q * 0.17, -0.1 - (1 - q * q) * 0.1, 1.01)), 0.0055, { sides: 5 }), 0x4a2f38]);
      const p = face(-0.12 + s * 0.42, -0.06, 0.97), q = face(-0.12 + s * 0.42 + 0.03, -0.0, 1.17);
      open.push([at(ball(0.027, 12, 10), ...p), 0xffffff, { smooth: 1, glow: 0.35 }], [at(ball(0.015, 10, 8), ...face(-0.12 + s * 0.42, -0.06, 1.14)), 0x20151a, { smooth: 1 }], [at(ball(0.005, 6, 5), ...q), 0xffffff, { glow: 1 }]);
      L.push([at(ball(0.017, 8, 6).scale(1.2, 0.7, 0.5), ...face(-0.12 + s * 0.68, -0.32, 0.97)), 0xf0566e]);
    }
    open.push([at(ball(0.014, 8, 6).scale(1, 1.2, 0.6), ...face(-0.12, -0.36, 1.0)), 0x7a2638]); 
    return { list: L, extra(g) {
      const a = buildSolid(shut), b = buildSolid(open), m = glowSprite(0xff9fb4, 0.5); m.position.set(hx, hy, 0); g.add(a, b, m); let on = false;
      return { alert: (x) => { on = x; a.visible = !x; b.visible = x; }, tick: (t) => { m.material.opacity = on ? 0.8 : 0.16 + Math.sin(t * 1.3) * 0.04; b.scale.setScalar(1); } }; } };
  },
  bob_light() {
    const L = [[taper(-0.15, 0.2, 0.02, 0.02, 8, 1, true), 0xdcb98e]], o = { rough: 0.6 };
    L.push([taper(0.18, 0.215, 0.092, 0.096, 8, 1, true), 0x9b9189, o]);
    const y0 = 0.215, h = 0.052; for (let i = 0; i < 5; i++) L.push([taper(y0 + i * h, y0 + (i + 1) * h, 0.079 - i * 0.0065, 0.079 - (i + 1) * 0.0065, 8, 1), i % 2 ? 0xf6f0e8 : 0xdb3b33, o]);
    for (let q = 0; q < 4; q++) { const a = (q / 4) * 6.283 + Math.PI / 8 + 0.39; L.push([at(box(0.026, 0.045, 0.01), Math.cos(a) * 0.074, 0.24, Math.sin(a) * 0.074, 0, Math.PI / 2 - a), 0x4d3a33]); for (const y of [0.33, 0.405]) L.push([at(box(0.015, 0.022, 0.01), Math.cos(a) * (0.066 - (y - 0.33) * 0.1), y, Math.sin(a) * (0.066 - (y - 0.33) * 0.1), 0, Math.PI / 2 - a), 0x4d3a33]); }
    L.push([taper(0.475, 0.495, 0.062, 0.074, 8, 1, true), 0x9b9189, o]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; L.push([at(box(0.006, 0.036, 0.006), Math.cos(a) * 0.07, 0.512, Math.sin(a) * 0.07), 0x857a72]); L.push([at(box(0.006, 0.07, 0.006), Math.cos(a) * 0.043, 0.535, Math.sin(a) * 0.043), 0xa62c27]); }
    L.push([at(new THREE.TorusGeometry(0.071, 0.004, 5, 8), 0, 0.53, 0, Math.PI / 2, Math.PI / 8 * 0), 0x857a72]);
    L.push([taper(0.495, 0.572, 0.038, 0.038, 8, 1), 0xffd98a, { glow: 1.1 }], [taper(0.496, 0.571, 0.0385, 0.0385, 8, 1), 0xfff0b0, { glow: 2.2, ch: 1 }]);
    L.push([at(new THREE.ConeGeometry(0.068, 0.07, 8), 0, 0.605, 0), 0xdb3b33, o], [at(ball(0.014), 0, 0.645, 0), 0xb62f29], [taper(0.64, 0.76, 0.006, 0.006, 6, 1), 0x8b8078]);
    return { list: L, extra(g, main) {
      const gl = glowSprite(0xffd06a, 0.55), pool = poolGlow(0xffc85a); gl.position.y = 0.535; g.add(gl, pool); // 빛은 늘 일정(깜빡이면 입질로 헷갈림), 맞출 때만 환하게
      let k = 0; return { hit: (p) => { k = p ? 1 : 0.5; }, alert: (x) => { if (x) k = 1; }, tick: (t, dt, sink) => { k = Math.max(0, k - dt * 1.8); main.userData.ch[1] = k; pool.position.y = 0.04 + sink; pool.scale.setScalar(0.8 + k * 1.3); pool.material.opacity = 0.28 + k * 0.6; gl.scale.setScalar(0.5 + k * 1.1); gl.material.opacity = 0.55 + k * 0.4; } }; } };
  },
  bob_mirror() {
    const L = [[taper(-0.15, 0.32, 0.02, 0.018, 8, 1, true), 0xc48a5a], [taper(-0.1, 0.05, 0.0205, 0.02, 8), 0xe9cfa2], [at(disc(0.022, 0.03, 10), 0, 0.585, 0), 0x9a8f86, { metal: 0.3 }], [taper(0.59, 0.76, 0.006, 0.006, 6, 1), 0x8b8078]];
    const R = rnd(31), r = 0.128, rows = 13, tiles = [], pal = [0xdfe6f2, 0xaab4c6, 0x8b95a8, 0xc6bfe6, 0xf6d3a8, 0x9fe0ea, 0xf3b3d6, 0xffffff, 0x737d92];
    tiles.push([ball(r * 0.965, 16, 12), 0x5b6376, { metal: 0.3 }]);
    for (let i = 0; i < rows; i++) { const ph = ((i + 0.5) / rows) * Math.PI, w = Math.sin(ph) * r, n = Math.max(4, Math.round((w * 6.283) / 0.0315)); for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + (i % 2) * 0.05, s = new THREE.PlaneGeometry(0.0285, 0.0285).rotateX(ph - Math.PI / 2).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * w, Math.cos(ph) * r, Math.sin(a) * w); const c = Math.floor(R() * pal.length), hot = R() < 0.16; tiles.push([s, pal[c], { metal: 0.25, rough: 0.12, glow: hot ? 0.9 : 0.16, ch: hot ? 2 + Math.floor(R() * 4) : 0 }]); } }
    return { list: L, extra(g) {
      const m = buildSolid(tiles); m.position.y = 0.45; m.castShadow = true; g.add(m);
      const gl = glowSprite(0xd9c8ff, 0.65); gl.position.y = 0.45; gl.material.opacity = 0.25; g.add(gl);
      const cols = [[1, 0.55, 0.9], [0.45, 1, 0.95], [1, 0.85, 0.45], [0.75, 0.6, 1]];
      const pool = poolGlow(0xc9a8ff); g.add(pool);
      const dots = motes(26, { size: 0.085, born: (o) => { o.a = Math.random() * 6.28; o.r = 0.16 + Math.random() * 0.62; o.h = Math.random() < 0.7 ? 0.035 : 0.05 + Math.random() * 0.3; o.c = cols[o.i % 4]; }, move: (o, dt, t) => { o.a += dt * 0.35; o.x = Math.cos(o.a) * o.r; o.z = Math.sin(o.a) * o.r; o.y = o.h; o.k = 0.6 + 0.4 * Math.sin(t * 2 + o.i); return true; } }); g.add(dots); // 물 위 색 점
      let k = 0; return { hit: (p) => { k = p ? 1 : 0.5; }, tick: (t, dt, sink) => { dots.position.y = sink; pool.position.y = 0.03 + sink; pool.scale.setScalar(0.9 + k * 1.2); pool.material.opacity = 0.16 + k * 0.45; k = Math.max(0, k - dt * 1.6); m.rotation.y += dt * (0.6 + k * 7); for (let i = 0; i < 4; i++) m.userData.ch[2 + i] = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.4 + i * 1.6)) + k; gl.material.opacity = 0.22 + k * 0.5; dots.userData.tick(t, dt); } }; } };
  },
};
export const hasBob = (id) => !!BUILD[id];
export function buildBobItem(id) {
  const g = new THREE.Group(), S = BUILD[id](), main = buildSolid([...S.list, tone([TIP])[0]]);
  main.castShadow = true; g.add(main);
  const e = S.extra?.(g, main) || {};
  e.alert?.(false);
  const glow = glowSprite(0xfff36a, 0.38); glow.position.y = 0.8; g.add(glow);
  Object.assign(g.userData, { id, glow, alert: (x) => e.alert?.(x), hit: (p) => e.hit?.(p), tick: (t, dt, sink = 0) => e.tick?.(t, dt, sink) }); // sink = 물속으로 잠긴 깊이(m) — 물 위 불빛은 수면에 남음
  return g;
}
