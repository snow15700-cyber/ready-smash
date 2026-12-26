// 🏛️ 6번 방 가운데 둥근 모형 '오늘의 우리 마을' (docs/dev/museum.md 5장) — 지금 광장 섬 + 다리 건너 겨울 마을
// 둘레선·찻길·길·건물 자리는 진짜 섬의 숫자(island/layouts.js)를 K배로 줄여 씀 → 섬 자리를 바꾸면 모형도 따라감. 건물·탁구대는 잘 보이게 조금 크게.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCar } from '../../arena-cars.js';
import { LAYOUT as L, BRIDGE_Z } from '../island/layouts.js';
import { makeLand } from '../island/shape.js';
import { spline } from '../island/spline.js';
import { M, box, cyl, sphere, group, rod, tube, slab, seeded } from './kit.js';
import { glowM, peg, ribbon } from './shell.js';
import { cabin, penguin, snowMan } from './room4.js';
import { boat, table } from './room3.js';

const K = 0.0236, OX = 0.52, OZ = 0.13, R = 2.1, TOP = 0.075; // 줄인 배수 · 섬을 놓는 자리 · 둥근 판 반지름 · 섬 윗면 높이
const at = (x, z) => [OX + x * K, OZ + z * K], line = (pts) => pts.map(([x, z]) => at(x, z)), face = ([x, z, a, b]) => Math.atan2(a - x, b - z);
const SNOW = 0xf4f8fb, disc = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
const cone = (p, r, h, c, x, y, z, seg = 7) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), M(c, { flatShading: true })); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
const pine = (p, x, z, s, y) => { for (let i = 0; i < 3; i++) { const r = (0.2 - i * 0.05) * s, q = y + (0.15 + i * 0.13) * s; cone(p, r, 0.22 * s, 0x3f7a5a, x, q, z); cone(p, r * 0.8, 0.15 * s, 0xf6fafc, x, q + 0.045 * s, z); } };

// 색만 다른 조각들을 꼭짓점 색으로 한 덩어리로 (물·유리·불빛·그림이 있는 것은 그대로) — 작은 모형이라 색마다 따로 그리면 그리는 횟수만 늘어남
const PLAIN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
function oneMesh(root, skip = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), list = [], geos = [];
  const walk = (o) => { if (skip.includes(o)) return; const m = o.material; if (o.isMesh && o.visible && !o.children.length && !o.isInstancedMesh && m.isMeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors && !m.emissive.getHex() && m.roughness >= 0.35 && m.side === THREE.FrontSide) list.push(o); o.children.forEach(walk); }; walk(root);
  for (const o of list) {
    const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = q.attributes.position.count, c = o.material.color, col = new Float32Array(n * 3); if (o.material.flatShading) q.computeVertexNormals(); for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    const a = new THREE.BufferGeometry(); a.setAttribute('position', q.attributes.position); a.setAttribute('normal', q.attributes.normal); a.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(a.applyMatrix4(inv.clone().multiply(o.matrixWorld))); o.removeFromParent();
  }
  if (geos.length) { const m = new THREE.Mesh(mergeGeometries(geos), PLAIN); m.castShadow = m.receiveShadow = true; root.add(m); }
}

// 가게: 나무 뼈대 산장 (아래층 색 · 위층 크림 + 갈색 기둥 · 눈 덮인 뾰족지붕), 앞 = +z
function chalet(p, put, y, { w = 0.17, h = 0.15, d = 0.15, base = 0xf0dfbf, up = 0xf3e6cc, awn, roof = SNOW, sign } = {}) {
  const g = group(p, ...[at(...put)].flatMap(([x, z]) => [x, y, z]), face(put)), wood = M(0x6b4329), win = glowM(0xffdf9a, 0.6), h1 = h * 0.52;
  box(g, w, h1, d, M(base), 0, h1 / 2, 0); box(g, w, h - h1, d, M(up), 0, h1 + (h - h1) / 2, 0);
  for (const q of [-1, 1]) { for (const s of [-1, 1]) box(g, 0.01, h, 0.01, wood, (q * w) / 2, h / 2, (s * d) / 2); box(g, w + 0.012, 0.009, 0.01, wood, 0, h1, (q * d) / 2); box(g, 0.036, 0.034, 0.008, win, q * w * 0.27, h1 + (h - h1) * 0.52, d / 2 + 0.002); box(g, 0.05, 0.05, 0.008, win, q * w * 0.25, h1 * 0.46, d / 2 + 0.002); }
  box(g, 0.03, 0.058, 0.01, wood, 0, 0.029, d / 2 + 0.003);
  if (awn) for (let i = 0; i < 6; i++) box(g, w / 6, 0.007, 0.04, M(i % 2 ? 0xfaf3e4 : awn), -w / 2 + ((i + 0.5) * w) / 6, h1 * 0.98, d / 2 + 0.02).rotation.x = 0.5;
  // 지붕: 박공이 앞을 봄 (세모 기둥 + 눈 판 둘)
  const rh = w * 0.42, tri = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, rh]].map(([a, b]) => new THREE.Vector2(a, b))), e = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }), M(up)); e.position.set(0, h, -d / 2); e.castShadow = true; g.add(e);
  const len = Math.hypot(w / 2, rh) + 0.03, tilt = Math.atan2(rh, w / 2);
  for (const q of [-1, 1]) { const o = group(g, (q * w) / 4, h + rh / 2 + 0.006, 0); o.rotation.z = -q * tilt; box(o, len, 0.008, d + 0.045, M(0x7a4c2e), q * 0.008, 0, 0); box(o, len - 0.006, 0.016, d + 0.036, M(roof), q * 0.006, 0.012, 0, 0.005); }
  sign?.(g, h + rh, d); return g;
}

export function islandModel(g, tick) {
  const cr = M(0xf0e6d3), gd = M(0xc99a4b, { metalness: 0.45, roughness: 0.35 }), wood = M(0x9a6a42), wood2 = M(0x8a5c38), stone = M(0xd9d0c0), rnd = seeded(1227), moved = [];
  // 받침
  cyl(g, R + 0.12, R + 0.2, 0.1, M(0xb98a5a), 0, 0.05, 0, 72); cyl(g, R + 0.08, R + 0.1, 0.62, cr, 0, 0.41, 0, 72); for (const y of [0.13, 0.7]) cyl(g, R + 0.13, R + 0.13, 0.05, gd, 0, y, 0, 72); cyl(g, R + 0.05, R + 0.05, 0.1, M(0x9a7a58), 0, 0.77, 0, 72);
  cyl(g, R + 0.02, R + 0.02, 0.03, M(0x3f97c4, { roughness: 0.25 }), 0, 0.83, 0, 72); // 바다
  const T = group(g, 0, 0.845, 0), land = makeLand(L), coast = spline(L.coast, true, 5);
  const grow = (m) => line(coast.map(([x, z], i) => { const a = coast.at(i - 1), b = coast[(i + 1) % coast.length], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1; return [x + (dz / n) * m, z - (dx / n) * m]; })); // 둘레를 바깥으로 m만큼
  slab(T, grow(2.6), 0.006, M(0x7cc4dd, { roughness: 0.3 }), 0); slab(T, grow(1.1), 0.006, M(0xe6f6f8), 0.004); // 얕은 물 · 물거품
  slab(T, line(coast), TOP - 0.02, M(0x8f8a8c), 0, 0); slab(T, line(coast), 0.02, M(SNOW, { roughness: 0.95 }), TOP - 0.02, 0);
  for (let i = 0; i < 260; i++) { const [x, z] = at(rnd() * 124 - 62, rnd() * 100 - 62), q = land.near((x - OX) / K, (z - OZ) / K); if (q.d > 0.3 || q.d < -2) continue; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022 + rnd() * 0.02, 0), M(0x7f7b80, { flatShading: true })); b.position.set(x, 0.012, z); b.rotation.set(rnd() * 3, rnd() * 3, 0); b.castShadow = true; T.add(b); }
  for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, k = Math.sqrt(rnd()) * 2, x = Math.cos(a) * k, z = Math.sin(a) * k; if (x < -0.75 || land.near((x - OX) / K, (z - OZ) / K).d > -4) continue; box(T, 0.06 + rnd() * 0.08, 0.002, 0.008, M(0xd6eef6), x, 0.003, z).castShadow = false; } // 물결

  // 바닥: 사람 길 → 찻길 → 가운데 줄
  const asphalt = M(0x565963), pave = M(0xcfc6b8), hill = L.hall[2] * K, hy = (x, z) => TOP + L.h(x, z, 9) * K;
  slab(T, line([[-38.5, -51.6], [38.5, -51.6], [38.5, -31.4], [-38.5, -31.4]]), hill, M(SNOW, { roughness: 0.95 }), TOP, 0.012); // 본관 언덕
  for (const q of L.paths) ribbon(T, line(q.pts), q.w * K * 1.1, q.road ? asphalt : pave, q.pts[0][1] < -30 ? TOP + hill + 0.012 : TOP + (q.road ? 0.003 : 0.001), 0.005);
  const ring = line([...L.ring, L.ring[0]]), cv = ribbon(T, ring, 5.2 * K, asphalt, TOP + 0.004, 0.006); for (let i = 0; i < 70; i++) { const u = (i + 0.5) / 70, p = cv.getPointAt(u), t = cv.getTangentAt(u), o = box(T, 0.036, 0.002, 0.006, M(0xf7e3b0), p.x, TOP + 0.011, p.z); o.rotation.y = -Math.atan2(t.z, t.x); o.castShadow = false; }
  { const [px, pz, pr] = L.plaza, [x, z] = at(px, pz); cyl(T, pr * K, pr * K, 0.01, pave, x, TOP + 0.004, z, 36); cyl(T, 0.1, 0.1, 0.022, stone, x, TOP + 0.016, z, 24); cyl(T, 0.086, 0.086, 0.006, M(0x55b3d6, { roughness: 0.2 }), x, TOP + 0.027, z, 24); cyl(T, 0.02, 0.03, 0.05, stone, x, TOP + 0.045, z, 12); cyl(T, 0.045, 0.03, 0.014, stone, x, TOP + 0.075, z, 16); sphere(T, 0.018, M(0xbfe6f4), x, TOP + 0.095, z, 8); } // 분수
  { const { a, b, w } = L.arch, [x, z0] = at(a[0], b[1]), z1 = at(...a)[1], n = 12, len = (z1 - z0) / n, up = (i) => 0.075 * Math.sin((Math.PI * i) / n); for (let i = 0; i < n; i++) { const zz = z0 + len * (i + 0.5), y0 = up(i), y1 = up(i + 1), o = group(T, x, TOP + (y0 + y1) / 2 + 0.008, zz); o.rotation.x = -Math.atan2(y1 - y0, len); box(o, w * K * 1.25, 0.016, len * 1.12, stone, 0, 0, 0); for (const s of [-1, 1]) box(o, 0.012, 0.034, len * 1.12, cr, s * w * K * 0.62, 0.02, 0); } } // 아치 돌다리

  // 본관: 검은 기둥 위 유리 건물 둘 (왼쪽이 높음) + 전광판
  { const glass = M(0x2f6f69, { roughness: 0.25, metalness: 0.1 }), glass2 = M(0x3d8279, { roughness: 0.25, metalness: 0.1 }), white = M(0xeceef0), dark = M(0x2c2c33), mass = (x0, x1, z0, z1, y0, y1) => { const [a, c] = at(x0, z0), [b, d] = at(x1, z1), W = b - a, D = d - c, X = (a + b) / 2, Z = (c + d) / 2, u = TOP + y0 * K, H = (y1 - y0) * K; box(T, W, H, D, glass, X, u + H / 2, Z); for (let f = 1; f < 3; f++) box(T, W + 0.008, 0.008, D + 0.008, white, X, u + (H * f) / 3, Z); for (let i = 0, n = Math.round(W / 0.045); i <= n; i++) box(T, 0.006, H, 0.006, glass2, a + (W * i) / n, u + H / 2, d + 0.002); box(T, W + 0.03, 0.024, D + 0.03, white, X, u, Z); box(T, W + 0.03, 0.034, D + 0.03, white, X, u + H, Z); box(T, W - 0.03, 0.01, D - 0.03, M(SNOW), X, u + H + 0.018, Z); box(T, 0.16, 0.035, 0.12, M(0xdfe3e6), b - 0.16, u + H + 0.03, Z); return [X, u + H / 2, d]; };
    for (const [x, z, w, y] of [[-33, -50, 7, 15], [-3, -47, 7, 15], [19, -44, 7, 11], [38, -44, 7, 11]]) { const [a, b] = at(x, z); box(T, w * K, y * K + 0.02, 7 * K, dark, a, TOP + (y * K) / 2, b); }
    const s = mass(-45, 7, -58.5, -42, 14.5, 32), [x, z] = at(-20, 0); mass(-2.5, 42, -51, -37.5, 10.5, 25); box(T, 0.4, 0.15, 0.014, M(0xd8813c), x, s[1], s[2] + 0.012); box(T, 0.38, 0.13, 0.016, glowM(0x1f2b4a, 0.2), x, s[1], s[2] + 0.014); for (const [dy, w, c] of [[0.025, 0.27, 0xffd48a], [-0.028, 0.2, 0x9fd8f0]]) box(T, w, 0.02, 0.004, glowM(c, 0.9), x, s[1] + dy, s[2] + 0.024); z; }
  { const st = L.stairs[0], [x, z0] = at(...st.a), z1 = at(...st.b)[1]; for (let i = 0; i < 5; i++) box(T, st.w * K * 1.3, (hill * (i + 1)) / 5 + 0.008, Math.abs(z1 - z0) / 5 + 0.002, stone, x, TOP + (hill * (i + 1)) / 10, z0 + ((z1 - z0) * (i + 0.5)) / 5); }

  // 물가의 가게들
  const P = L.put; let q;
  chalet(T, P.gacha, TOP, { base: 0xc8323a, awn: 0xd8343c, sign: (o, h) => { sphere(o, 0.034, M(0xf3c94a), 0, h + 0.03, 0, 12); sphere(o, 0.02, M(0xd8343c), 0.03, h + 0.05, 0.01, 8); sphere(o, 0.02, M(0x6f7fe0), -0.028, h + 0.045, 0.01, 8); } });
  chalet(T, P.closet, TOP, { base: 0x9fc3cf, awn: 0xe39ab8, sign: (o, h) => { tube(o, [[-0.055, h + 0.012, 0], [0, h + 0.05, 0], [0.055, h + 0.012, 0]], 0.006, wood, 10); tube(o, [[0, h + 0.05, 0], [0.012, h + 0.07, 0], [-0.004, h + 0.082, 0]], 0.005, gd, 8); } });
  chalet(T, P.fame, TOP, { base: 0x2f4478, awn: 0x3c5aa8, sign: (o, h) => { cyl(o, 0.026, 0.012, 0.04, gd, 0, h + 0.05, 0, 14); cyl(o, 0.022, 0.026, 0.016, gd, 0, h + 0.012, 0, 12); cyl(o, 0.006, 0.006, 0.03, gd, 0, h + 0.025, 0, 6); } });
  chalet(T, P.bakery, TOP, { base: 0xe0b174, awn: 0xe08a3c, sign: (o, h) => { const b = sphere(o, 0.045, M(0xe0913f), 0, h + 0.026, 0, 14); b.scale.set(1.5, 0.62, 0.9); for (const a of [-0.03, 0, 0.03]) box(o, 0.006, 0.006, 0.05, M(0xf6ddae), a, h + 0.054, 0).rotation.y = 0.5; } });
  { const m = group(T, at(...P.museum)[0], TOP, at(...P.museum)[1], face(P.museum)); box(m, 0.2, 0.075, 0.15, M(0x2f3440), 0, 0.037, 0); box(m, 0.036, 0.055, 0.01, M(0xe0633a), 0.03, 0.028, 0.077); box(m, 0.18, 0.06, 0.13, M(0x2f6a9c), 0.005, 0.105, 0); for (const s of [-1, 1]) cyl(m, 0.014, 0.014, 0.008, glowM(0xfff0c8, 0.9), s * 0.04, 0.108, 0.067, 12).rotation.x = Math.PI / 2; box(m, 0.21, 0.01, 0.16, M(SNOW), 0, 0.14, 0); cabin(m, 0, 0, 0.155, 0, 0.144); } // 역사관: 쌓인 시간 3층
  { const [x, z] = at(...P.clock), c = group(T, x, TOP, z, face(P.clock)), k = M(0x2c2c33); box(c, 0.06, 0.29, 0.06, k, 0, 0.145, 0); box(c, 0.084, 0.084, 0.076, k, 0, 0.32, 0); const f = cyl(c, 0.034, 0.034, 0.008, glowM(0xfdf8ea, 0.35), 0, 0.32, 0.04, 20); f.rotation.x = Math.PI / 2; box(c, 0.005, 0.022, 0.004, k, 0, 0.33, 0.046); box(c, 0.017, 0.005, 0.004, k, 0.007, 0.32, 0.046); box(c, 0.094, 0.014, 0.086, M(SNOW), 0, 0.368, 0); }
  // 서쪽 거리: 부동산 · 가구점 · 자동차 강화 · 주차 빌딩
  chalet(T, P.realestate, TOP, { w: 0.19, h: 0.12, base: 0xf0dfbf, roof: 0x4a78b0, sign: (o, h) => { const k = group(o, 0, h + 0.045, 0); k.rotation.z = -0.7; const t = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.007, 8, 18), gd); t.position.y = 0.022; k.add(t); box(k, 0.009, 0.06, 0.009, gd, 0, -0.026, 0); box(k, 0.02, 0.008, 0.009, gd, 0.012, -0.045, 0); } });
  chalet(T, P.furniture, TOP, { w: 0.2, h: 0.12, base: 0xf3e2c4, roof: 0xd8693f });
  q = at(...P.carshow); cyl(T, 0.115, 0.115, 0.012, M(0xe7e9ec), ...[q[0], TOP + 0.006, q[1]], 30); const car = (id, c, x, y, z, ry, s = 0.027) => { const o = makeCar(id, c); o.scale.setScalar(s); o.position.set(x, y, z); o.rotation.y = ry; T.add(o); return o; }; car('roadster', 0xf2b632, q[0], TOP + 0.013, q[1], -0.9, 0.04);
  { const [x, z] = at(...P.parking), p = group(T, x, TOP, z), w = M(0xe9ebec), W = 0.3, D = 0.3; for (const a of [-1, 1]) for (const b of [-1, 0, 1]) box(p, 0.018, 0.2, 0.018, w, (a * W) / 2, 0.1, (b * D) / 2); for (const y of [0.09, 0.18]) { box(p, W + 0.03, 0.012, D + 0.03, w, 0, y, 0); for (const b of [-1, 1]) box(p, W + 0.03, 0.022, 0.008, w, 0, y + 0.014, (b * (D + 0.026)) / 2); } for (const [id, c, a, y, b] of [['santafe', 0x3f9c6a, -0.07, 0.004, 0.05], ['roadster', 0xd8453c, 0.07, 0.004, -0.06], ['sonata', 0x4f7fe0, -0.07, 0.098, -0.05], ['santafe', 0x7a57c8, 0.07, 0.188, 0.04]]) car(id, c, x + a, TOP + y, z + b, Math.PI / 2, 0.034); }
  // 동남쪽 쉼터: 간식 트럭 · 자판기 · 모닥불 · 사진 찍는 곳
  { const c = group(T, at(...P.truck)[0], TOP, at(...P.truck)[1], face(P.truck)); box(c, 0.14, 0.075, 0.07, M(0xf4efe4), 0, 0.058, 0, 0.006); box(c, 0.05, 0.055, 0.068, M(0xd8343c), 0.09, 0.046, 0, 0.006); box(c, 0.07, 0.03, 0.008, glowM(0xffdf9a, 0.6), -0.01, 0.068, 0.036); box(c, 0.09, 0.006, 0.035, M(0xd8343c), -0.01, 0.094, 0.05); for (const a of [-0.045, 0.085]) for (const s of [-1, 1]) cyl(c, 0.016, 0.016, 0.012, M(0x2b2b33), a, 0.016, s * 0.034, 12).rotation.x = Math.PI / 2; }
  { const [x, z] = at(...P.vending), v = group(T, x, TOP, z, face(P.vending)); box(v, 0.034, 0.06, 0.026, M(0xd8343c), 0, 0.03, 0); box(v, 0.034, 0.055, 0.026, M(0x3c7fc4), 0.04, 0.028, 0); }
  { const [x, z] = at(...L.fire); cyl(T, 0.095, 0.095, 0.006, pave, x, TOP + 0.004, z, 24); for (const a of [0, 1.05, 2.1]) box(T, 0.05, 0.01, 0.01, wood2, x, TOP + 0.014, z).rotation.y = a; const f = cone(T, 0.016, 0.05, 0xffa040, x, TOP + 0.042, z, 6); f.material = glowM(0xffa040, 1.4); f.castShadow = false; moved.push(f); tick.push((t) => f.scale.set(1, 1 + 0.18 * Math.sin(t * 9) + 0.1 * Math.sin(t * 17), 1)); for (const a of [0.4, 2.5, 4.6]) box(T, 0.05, 0.016, 0.016, wood, x + Math.cos(a) * 0.066, TOP + 0.014, z + Math.sin(a) * 0.066).rotation.y = -a + Math.PI / 2; }
  { const [x, z] = at(...P.photo), o = group(T, x, TOP, z, face(P.photo)); const b = cyl(o, 0.045, 0.045, 0.012, M(0x2b2b33), 0, 0.09, 0, 24); b.rotation.x = Math.PI / 2; box(o, 0.016, 0.05, 0.014, wood, 0, 0.026, 0); sphere(o, 0.013, M(0xffffff), 0.06, 0.013, 0.01, 10); }

  // 탁구대 셋 + 김제빵 탁구대, 사람들
  for (const [i, [x, z]] of [...L.tables, L.kim].entries()) { const [a, b] = at(x, z); cyl(T, 0.115, 0.115, 0.005, pave, a, TOP + 0.004, b, 28); if (i < 3) table(T, a, b, 0, 0.042, TOP + 0.007); else { box(T, 0.115, 0.006, 0.064, M(0x2f8a4e), a, TOP + 0.04, b); for (const s of [-1, 1]) box(T, 0.008, 0.034, 0.05, M(0x33363f), a + s * 0.04, TOP + 0.02, b); box(T, 0.004, 0.012, 0.07, M(0xf4f4f2), a, TOP + 0.049, b); } }
  [[3.6, 20.8, 0xd8545c, 1.57], [14.8, 20.8, 0x3c7fc4, -1.57], [16, 20.9, 0xe9a03a, 1.57], [26.8, 20.9, 0x5aa85a, -1.57], [-8, 6, 0xb9a2e8, 0.6], [-4, 21, 0xf0c14a, 2.4], [2, 12, 0xe88aa8, 1.2], [38.8, -24.4, 0xf6f5f1, 1.57], [49, -24.4, 0xd8545c, -1.57], [45, 19, 0x3f8a8a, 3], [-39, -1.4, 0xe9a03a, 3.6], [12, -22.4, 0x5aa85a, 0]].forEach(([x, z, c, ry]) => { const [a, b] = at(x, z); peg(T, a, TOP + 0.006, b, 0.072, ry, c); });
  // 축구장
  { const [px, pz] = L.pitch, [x, z] = at(px, pz), w = 8.3 * K, d = 16.6 * K, l = M(0xf4f8f4); box(T, w, 0.006, d, M(0x58ab55), x, TOP + 0.004, z); for (const s of [-1, 1]) { box(T, w * 0.94, 0.002, 0.004, l, x, TOP + 0.008, z + s * d * 0.47); box(T, 0.004, 0.002, d * 0.94, l, x + s * w * 0.47, TOP + 0.008, z); box(T, 0.06, 0.032, 0.006, l, x, TOP + 0.02, z + s * d * 0.48); } box(T, w * 0.94, 0.002, 0.004, l, x, TOP + 0.008, z); }

  // 선착장 · 항구 · 등대 둘 · 배 (자리 = campusLayout.js PIER · ARMS · BF_DOCK)
  const deck = (x0, x1, z0, z1, m = wood, y = 0.045) => { const [a, c] = at(x0, z0), [b, d] = at(x1, z1); box(T, b - a, 0.012, d - c, m, (a + b) / 2, y, (c + d) / 2); for (const x of [a + 0.01, b - 0.01]) for (const z of [c + 0.02, d - 0.01]) cyl(T, 0.007, 0.007, 0.06, wood2, x, 0.02, z, 6); };
  deck(-6, 28, 39.4, 46.5); deck(-6, -0.5, 46.5, 56.5); deck(22.5, 28, 46.5, 56.5); for (let i = 0; i < 26; i++) { const [x, z] = at(-5 + i * 1.28, 43); box(T, 0.003, 0.002, 7 * K, wood2, x, 0.052, z).castShadow = false; }
  deck(-33, -6, 39.4, 44.5, M(0xb8b0a6)); deck(-30, -25, 44.5, 56, M(0xb8b0a6));
  for (const [x, z, c] of [[-3.2, 58.5, 0x5fd8a8], [25.2, 58.5, 0xffd48a]]) { const [a, b] = at(x, z), o = group(T, a, 0.0, b); cyl(o, 0.045, 0.055, 0.05, M(0x9b9690), 0, 0.022, 0, 8); for (let i = 0; i < 4; i++) cyl(o, 0.026 - i * 0.002, 0.028 - i * 0.002, 0.034, M(i % 2 ? 0xf6f3ec : 0xd8343c), 0, 0.064 + i * 0.034, 0, 16); cyl(o, 0.016, 0.016, 0.024, glowM(c, 1.2), 0, 0.193, 0, 12); cone(o, 0.026, 0.026, 0xd8343c, 0, 0.217, 0, 12); }
  { const o = group(T, ...((p) => [p[0], TOP - 0.02, p[1]])(at(-3.1, 40.75))); box(o, 0.12, 0.07, 0.07, M(0xe8d5b4), 0, 0.02, 0); box(o, 0.135, 0.012, 0.085, M(SNOW), 0, 0.062, 0); box(o, 0.12, 0.012, 0.03, M(0x2f6a9c), 0, 0.035, 0.045); for (const s of [-1, 1]) sphere(o, 0.012, glowM(0xe8482f, 0.9), s * 0.048, 0.02, 0.05, 8); } // 횟집
  const bob = (o, k, y = 0) => { moved.push(o); tick.push((t) => { o.position.y = y + Math.sin(t * 1.3 + k) * 0.004; o.rotation.z = Math.sin(t * 1.05 + k) * 0.05; }); }, sail = (x, z, ry, s, k) => { const o = group(T, 0, 0, 0); boat(o, 0, 0, 0, 0, s); o.position.set(...((p) => [p[0], 0, p[1]])(at(x, z))); o.rotation.y = ry; bob(o, k); return o; };
  sail(6, -8, 0.5, 0.11, 0); sail(17, -2, 2.2, 0.11, 2); sail(12, -13, -0.2, 0.11, 4); sail(12, 52, 0.2, 0.17, 1);
  { const o = sail(-34.5, 51.5, Math.PI / 2, 0.32, 3); box(o, 0.09, 0.05, 0.06, M(0xf4f4f2), -0.03, 0.08, 0); box(o, 0.095, 0.008, 0.065, M(0x3c6fae), -0.03, 0.109, 0); } // 대어잡이 배

  // 겨울 마을 가는 다리와 마을 (서쪽)
  { const [x1, z] = at(L.west + 1, BRIDGE_Z), x0 = -1.42; box(T, x1 - x0, 0.016, 0.105, stone, (x0 + x1) / 2, TOP - 0.004, z); box(T, x1 - x0, 0.004, 0.08, asphalt, (x0 + x1) / 2, TOP + 0.006, z); for (const s of [-1, 1]) box(T, x1 - x0, 0.022, 0.008, cr, (x0 + x1) / 2, TOP + 0.014, z + s * 0.05); for (let x = x0 + 0.1; x < x1; x += 0.2) box(T, 0.03, TOP, 0.08, stone, x, TOP / 2 - 0.006, z); }
  { const D = Math.PI / 180, edge = Array.from({ length: 25 }, (_, i) => { const a = (133 + (94 * i) / 24) * D; return [Math.cos(a) * (R + 0.005), Math.sin(a) * (R + 0.005)]; }), shore = [[-1.3, -1.28], [-1.17, -0.9], [-1.28, -0.5], [-1.34, -0.1], [-1.27, 0.3], [-1.2, 0.75], [-1.28, 1.2]], vil = [...edge, ...spline(shore, false, 5)];
    slab(T, vil.map(([x, z]) => [x + (Math.hypot(x, z) < 2.05 ? 0.04 : 0), z]), 0.012, M(0xe6f6f8), 0); slab(T, vil, TOP, M(SNOW, { roughness: 0.95 }), 0, 0);
    const [ix, iz] = [-1.62, -0.22]; slab(T, disc(28, (a) => [ix + Math.cos(a) * 0.2, iz + Math.sin(a) * 0.24]), 0.005, M(0x9fd3ea, { roughness: 0.12 }), TOP); penguin(T, ix - 0.05, iz - 0.03, 0.15, 0.5, TOP + 0.005); penguin(T, ix + 0.07, iz + 0.04, 0.15, -0.6, TOP + 0.005); penguin(T, ix + 0.01, iz + 0.12, 0.13, 0.1, TOP + 0.005);
    for (const [x, z, ry] of [[-1.42, -0.68, 0.4], [-1.68, -0.68, 0.1], [-1.84, 0.32, 1.1], [-1.56, 0.4, 0.2], [-1.4, 0.78, -0.3], [-1.66, 0.84, 0.3], [-1.38, -1.05, 0.2]]) cabin(T, x, z, 0.21, ry, TOP);
    for (const [x, z, s] of [[-1.55, -0.95, 0.42], [-1.68, -1.08, 0.5], [-1.5, -1.25, 0.46], [-1.86, -0.78, 0.42], [-1.95, -0.5, 0.46], [-1.96, -0.12, 0.42], [-1.99, 0.12, 0.46], [-1.92, 0.58, 0.44], [-1.76, 0.6, 0.36], [-1.42, 0.56, 0.32], [-1.5, 1.05, 0.46], [-1.32, 1.02, 0.36], [-1.64, 1.12, 0.42], [-1.8, 1.0, 0.42], [-1.27, -0.86, 0.32]]) pine(T, x, z, s, TOP);
    snowMan(T, -1.36, 0.22, 0.13, 0.5, TOP); const puff = M(0xf4f4f2, { transparent: true, opacity: 0.75 }); for (const [x, z, ry] of [[-1.42, -0.68, 0.4], [-1.56, 0.4, 0.2]]) for (let i = 0; i < 3; i++) sphere(T, 0.011 + i * 0.005, puff, x + 0.21 * (0.22 * Math.cos(ry) - 0.12 * Math.sin(ry)) + i * 0.01, TOP + 0.262 + i * 0.032, z - 0.21 * (0.22 * Math.sin(ry) + 0.12 * Math.cos(ry)), 6).castShadow = false; }

  // 나무: 길·건물·탁구대를 피해서 섬 가장자리와 숲에
  const segs = [[spline(L.ring, true, 6), 4.6], ...L.paths.map((w) => [spline(w.pts, false, 4), w.w / 2 + 1.6])], spots = [...Object.entries(P).map(([n, [x, z]]) => [x, z, n === 'parking' ? 10.5 : n === 'carshow' ? 8 : 7]), ...[...L.tables, L.kim].map(([x, z]) => [x, z, 7]), [L.plaza[0], L.plaza[1], 11], [...L.fire, 6.5], [...L.pitch.slice(0, 2), 10.5], [11, 35.4, 7]];
  let left = 74; for (let i = 0; i < 2600 && left; i++) { const wild = i % 3 === 0, x = wild ? -36 + rnd() * 24 : rnd() * 118 - 59, z = wild ? -29 + rnd() * 20 : rnd() * 100 - 61, c = land.near(x, z); if (c.d < 2.4 || (z < -31 && Math.abs(x) < 46) || Math.hypot(x - L.cove[0], z - L.cove[1]) < 17) continue; if (segs.some(([s, r]) => s.some(([a, b]) => Math.hypot(a - x, b - z) < r)) || spots.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue; spots.push([x, z, 3.1]); left--; const [a, b] = at(x, z); pine(T, a, b, 0.24 + rnd() * 0.12, TOP); }
  // 가로등: 분수 둘레와 안쪽 바다 둘레
  for (const [x, z] of [[-21, 6.5], [-3.6, 6.2], [-21.5, 21], [-3, 20.4], [-4.8, -9], [2, -18], [13, -20.4], [24, -18.4], [35, -13.4], [2.6, 8.4], [12, 11.4], [22, 9.6], [32, 3.2]]) { const [a, b] = at(x, z); cyl(T, 0.003, 0.004, 0.1, M(0x3a3f4d), a, TOP + 0.05, b, 5); sphere(T, 0.011, glowM(0xffe6a8, 1.1), a, TOP + 0.105, b, 8); }

  // 섬을 도는 차 (찻길 한 바퀴 50초 · 오른쪽 차선, 다리에서는 아치를 따라 올라감)
  const { a, b } = L.arch, za = at(0, b[1])[1], zb = at(0, a[1])[1], ax = at(a[0], 0)[0], hop = (x, z) => (Math.abs(x - ax) < 0.1 && z > za && z < zb ? 0.075 * Math.sin((Math.PI * (z - za)) / (zb - za)) + 0.01 : 0);
  for (const [id, c, u0, dir] of [['roadster', 0xe8702a, 0.12, 1], ['santafe', 0x7a57c8, 0.62, -1]]) { const o = car(id, c, 0, 0, 0, 0); moved.push(o); const go = (t) => { const u = (((u0 + (dir * t) / 50) % 1) + 1) % 1, p = cv.getPointAt(u), v = cv.getTangentAt(u).multiplyScalar(dir); o.position.set(p.x - v.z * 0.027, TOP + 0.011 + hop(p.x, p.z), p.z + v.x * 0.027); o.rotation.y = Math.atan2(-v.x, -v.z); }; go(0); tick.push(go); }
  for (const o of moved) if (o.isGroup) oneMesh(o); oneMesh(T, moved); return moved;
}
