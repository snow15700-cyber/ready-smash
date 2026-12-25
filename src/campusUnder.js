// 🏛️ 본관 아래(두 검은 기둥 사이 빈 잔디, 약 20×11m) 꾸미기 — 시안 3개 (docs/dev/plaza.md 12 북서쪽 ③). 고르기 전이라 주소 ?under=a|b|c 일 때만 보임(보기만, 걷기·앉기는 고른 뒤)
//   a = 🪑 돌마당 쉼터 · b = 🌿 연못 정원 · c = ⚽ 축구장 관람석
// 가볍게: 전부 안 움직임(광장 합치기에 묶임), 나무·덤불·꽃·벤치 = 무료 모델 자리(InstancedMesh), 진짜 빛 없음(밤 = userData.glow)
import * as THREE from 'three';
import { floorMesh, pathMat, pathMesh } from './campusFloor.js';
import { seeded } from './util.js';

export const UNDER = new URLSearchParams(location.search).get('under');
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const M = {
  stone: lam(0xbdb9b1), stoneDk: lam(0x8f8c86), curb: lam(0xc9c6bf), soil: lam(0x4a3828), wood: lam(0xb8854f), wood2: lam(0xa8794a), woodDk: lam(0x6e4a2b), iron: lam(0x2f343a),
  orange: lam(0xff8a3d), blue: lam(0x3d8bff), cream: lam(0xf4ead2), hedge: lam(0x4f8f45, { flatShading: true }), hedge2: lam(0x5fa452, { flatShading: true }),
};
const glow = (c, day, night) => { const m = lam(c, { emissive: 0xffc878, emissiveIntensity: day }); m.userData.glow = [day, night]; return m; };
M.light = glow(0xfff0cf, 0.25, 1.7);

const add = (g, geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
const box = (g, w, h, d, m, x, y, z, cast = true) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, cast);
const cyl = (g, r0, r1, h, m, x, y, z, seg = 16, cast = true) => add(g, new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z, cast);
// 무료 모델 자리 (campusModels.js): seed 0.1 소나무 · 0.7 옆으로 퍼진 나무 · 0.9 키 큰 나무
const prop = (g, kind, x, z, { s = 1, ry = 0, y = 0, seed = 0.5 } = {}) => { const e = new THREE.Group(); e.userData.prop = kind; e.userData.extra = true; e.userData.seed = seed; e.position.set(x, y, z); e.rotation.y = ry; e.scale.setScalar(s); g.add(e); };

function curbRect(g, x0, x1, z0, z1, gap = null) { // 둘레 연석 (남쪽 변은 gap [x0, x1]만큼 비움)
  const T = 0.24, H = 0.1, X = (a, b, z) => box(g, b - a, H, T, M.curb, (a + b) / 2, H / 2, z, false);
  X(x0 - T / 2, x1 + T / 2, z0);
  if (gap) { X(x0 - T / 2, gap[0], z1); X(gap[1], x1 + T / 2, z1); } else X(x0 - T / 2, x1 + T / 2, z1);
  for (const x of [x0, x1]) box(g, T, H, z1 - z0 - T, M.curb, x, H / 2, (z0 + z1) / 2, false);
}
function bollard(g, x, z) { cyl(g, 0.09, 0.11, 0.62, M.iron, x, 0.31, z, 10); cyl(g, 0.1, 0.1, 0.13, M.light, x, 0.685, z, 10, false); cyl(g, 0.13, 0.13, 0.05, M.iron, x, 0.775, z, 10, false); }
function hedge(g, x, z, w, d, rnd, { h = 0.45, bench = 0 } = {}) { // 돌 화단 + 둥근 덤불 줄 (bench: ±1 = 그쪽(x) 옆에 나무 걸터앉기)
  box(g, w, h, d, M.stone, x, h / 2, z); box(g, w - 0.22, 0.04, d - 0.22, M.soil, x, h, z, false);
  const along = Math.max(w, d), n = Math.round(along / 0.72), short = Math.min(w, d);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5, r = short * (0.36 + rnd() * 0.08), b = add(g, new THREE.IcosahedronGeometry(r, 1), rnd() < 0.5 ? M.hedge : M.hedge2, x + (w >= d ? t * (w - 0.3) : 0), h + r * 0.6, z + (w >= d ? 0 : t * (d - 0.3)));
    b.scale.y = 0.85; b.rotation.y = rnd() * 6;
  }
  if (bench) for (let k = 0; k < 3; k++) box(g, 0.17, 0.07, d - 0.3, k % 2 ? M.wood2 : M.wood, x + bench * (w / 2 + 0.12 + k * 0.19), h - 0.02, z);
  if (bench) for (const t of [-0.36, 0, 0.36]) box(g, 0.5, h - 0.08, 0.12, M.stoneDk, x + bench * (w / 2 + 0.28), (h - 0.08) / 2, z + t * d);
}
function tableSet(g, x, z, a0 = 0) { // 둥근 탁자 + 의자 3개
  cyl(g, 0.62, 0.62, 0.06, M.wood, x, 0.74, z, 24); cyl(g, 0.05, 0.05, 0.72, M.iron, x, 0.36, z, 8); cyl(g, 0.3, 0.34, 0.05, M.iron, x, 0.03, z, 16, false);
  for (let i = 0; i < 3; i++) { const a = a0 + (i * Math.PI * 2) / 3, sx = x + Math.cos(a) * 1.05, sz = z + Math.sin(a) * 1.05; cyl(g, 0.24, 0.24, 0.07, [M.orange, M.cream, M.blue][i], sx, 0.47, sz, 16); cyl(g, 0.15, 0.2, 0.43, M.iron, sx, 0.215, sz, 12); }
}
const ringBench = (g, x, z, r0, r1) => { // 화분을 빙 두른 나무 의자
  const pts = [[r0, 0.4], [r1, 0.4], [r1, 0.48], [r0, 0.48], [r0, 0.4]].map(([a, b]) => new THREE.Vector2(a, b));
  add(g, new THREE.LatheGeometry(pts, 40), lam(0xb8854f, { flatShading: true, side: THREE.DoubleSide }), x, 0, z);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, q = box(g, r1 - r0, 0.006, 0.03, M.woodDk, x + Math.cos(a) * (r0 + r1) / 2, 0.485, z + Math.sin(a) * (r0 + r1) / 2, false); q.rotation.y = -a; }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, q = box(g, 0.4, 0.4, 0.1, M.stoneDk, x + Math.cos(a) * (r1 - 0.28), 0.2, z + Math.sin(a) * (r1 - 0.28), false); q.rotation.y = -a; }
};
function ribbon(g, P3, w, y = 0.025) { // 구불구불 막돌 길
  const P = new THREE.CatmullRomCurve3(P3.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(60), pos = [], uv = [], idx = [];
  P.forEach((p, i) => {
    const d = new THREE.Vector3().subVectors(P[Math.min(60, i + 1)], P[Math.max(0, i - 1)]).normalize();
    for (const s of [-1, 1]) { const x = p.x - d.z * s * w / 2, z = p.z + d.x * s * w / 2; pos.push(x, y, z); uv.push(x / 5, -z / 5); }
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  add(g, geo, pathMat(), 0, 0, 0, false);
}

// ── A 🪑 돌마당 쉼터: 막돌 마당 가운데 큰 나무 + 둥근 의자, 양옆 덤불 화단 의자, 탁자 2개
function planA(g, lamp, rnd) {
  const X0 = -28.4, X1 = -8.6, Z0 = -28.8, Z1 = -18, cx = -18.5, cz = -23.4;
  g.add(floorMesh(X1 - X0, Z1 - Z0, (X0 + X1) / 2, (Z0 + Z1) / 2)); curbRect(g, X0, X1, Z0, Z1, [cx - 1.7, cx + 1.7]);
  g.add(pathMesh([cx - 1.6, -20.2, cx + 1.6, -15.3], 0.02));
  const ring = add(g, new THREE.RingGeometry(3.15, 3.75, 48), pathMat(), cx, 0.022, cz, false); ring.rotation.x = -Math.PI / 2; // 나무 둘레 갈색 돌 띠
  const lr = add(g, new THREE.RingGeometry(3.8, 3.88, 64), M.light, cx, 0.024, cz, false); lr.rotation.x = -Math.PI / 2; // 바닥 빛 줄
  cyl(g, 1.75, 1.85, 0.55, M.stone, cx, 0.275, cz, 32); cyl(g, 1.55, 1.55, 0.04, M.soil, cx, 0.555, cz, 32, false);
  ringBench(g, cx, cz, 1.88, 2.55);
  prop(g, 'tree', cx, cz, { s: 1.4, y: 0.5, seed: 0.7 });
  for (let i = 0; i < 7; i++) { const a = i * 0.9; prop(g, 'flower', cx + Math.cos(a) * 1.1, cz + Math.sin(a) * 1.1, { s: 0.75, y: 0.55, ry: a }); }
  hedge(g, -27.2, -23.4, 1.3, 7.6, rnd, { bench: 1 }); hedge(g, -9.9, -23.4, 1.3, 7.6, rnd, { bench: -1 });
  for (const x of [-24.6, -18.5, -12.4]) hedge(g, x, -28, 4.6, 1.0, rnd);
  tableSet(g, -23.6, -26, 0.4); tableSet(g, -13.4, -26, 1.2); tableSet(g, -13.2, -20.4, 2.2);
  for (const [x, z] of [[-20.6, -18.5], [-16.4, -18.5], [-23.4, -20], [-24.2, -23.4], [-12.8, -23.4]]) bollard(g, x, z);
  lamp(-25.6, -19.2, 0); lamp(-11.2, -19.2, Math.PI);
}

// ── B 🌿 연못 정원: 구불구불 길 + 나무다리 건너는 연못, 바위·수련·꽃·나무
function planB(g, lamp, rnd) {
  const cx = -18.2, cz = -23.6, N = 28, R = (a) => { const e = 1 + 0.13 * Math.sin(a * 2 + 0.7) + 0.09 * Math.sin(a * 3 + 2); return [Math.cos(a) * 4.9 * e, Math.sin(a) * 2.9 * e]; };
  const shape = (k) => new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: N * 2 }, (_, i) => { const [x, z] = R((i / N) * Math.PI); return new THREE.Vector2(x * k, -z * k); })));
  const flat = (k, m, y) => { const o = add(g, shape(k), m, cx, y, cz, false); o.rotation.x = -Math.PI / 2; return o; };
  flat(1.1, lam(0xa99f88), 0.012); flat(1.0, lam(0x7cc7d6), 0.02); flat(0.93, lam(0x4aa3c4), 0.028); flat(0.68, lam(0x3587ad), 0.036); // 모래 테두리 → 얕은 물 → 깊은 물
  const rock = [lam(0x9a958a, { flatShading: true }), lam(0x7f7d74, { flatShading: true })];
  for (let i = 0; i < N; i++) { // 물가 돌 (다리 자리는 비움)
    const a = ((i + rnd() * 0.5) / N) * Math.PI * 2, [x, z] = R(a), r = 0.24 + rnd() * 0.26; if (Math.abs(x) < 1.15) continue;
    const b = add(g, new THREE.IcosahedronGeometry(r, 0), rock[i % 2], cx + x * 1.05, r * 0.25, cz + z * 1.05); b.scale.set(1.25, 0.75, 1); b.rotation.y = rnd() * 6;
  }
  for (const [x, z, r] of [[-3.4, -0.6, 0.42], [-2.6, 0.5, 0.34], [-3.9, 0.35, 0.28], [2.4, -0.9, 0.4], [3.3, 0.1, 0.36], [2.6, 0.8, 0.27]]) { // 수련 잎 + 꽃
    const l = add(g, new THREE.CircleGeometry(r, 14, 0.3, Math.PI * 2 - 0.6), lam(0x5cab4f), cx + x, 0.05, cz + z, false); l.rotation.set(-Math.PI / 2, 0, x * 2);
    if (r > 0.35) for (let k = 0; k < 6; k++) { const p = add(g, new THREE.ConeGeometry(0.07, 0.2, 4), k % 2 ? lam(0xffd3e2) : lam(0xff9fc0), cx + x + Math.cos(k * 1.05) * 0.08, 0.14, cz + z + Math.sin(k * 1.05) * 0.08, false); p.rotation.set(Math.sin(k * 1.05) * 0.6, 0, -Math.cos(k * 1.05) * 0.6); }
  }
  // 살짝 솟은 나무다리 (남북)
  const L = 8.2, top = (t) => 0.1 + 0.62 * Math.sin(Math.PI * t), n = 24;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, b = box(g, 1.7, 0.07, L / n - 0.03, i % 2 ? M.wood : M.wood2, cx, top(t), cz - L / 2 + t * L); b.rotation.x = -Math.atan((0.62 * Math.PI * Math.cos(Math.PI * t)) / L); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8, y = top(t), z = cz - L / 2 + t * L, x = cx + s * 0.82; box(g, 0.1, 0.8, 0.1, M.woodDk, x, y + 0.4, z);
    if (i < 7) { const t2 = (i + 1.5) / 8, y2 = top(t2), dz = L / 8, r = box(g, 0.08, 0.08, Math.hypot(dz, y2 - y) + 0.03, M.wood2, x, (y + y2) / 2 + 0.76, z + dz / 2); r.rotation.x = -Math.atan((y2 - y) / dz); }
  }
  ribbon(g, [[-19.4, -15.3], [-18.6, -17.4], [cx, -19.4]], 1.8); // 둘레길 → 다리
  ribbon(g, [[cx, -27.6], [-20.6, -28.6], [-25, -27.6], [-26.9, -23.6], [-25.6, -19.4], [-23.2, -15.4]], 1.6); // 다리 뒤 → 서쪽으로 돌아 나옴
  ribbon(g, [[cx, -27.6], [-14.6, -28.6], [-11, -27], [-9.8, -23.4], [-10.6, -19.2], [-12.4, -15.9]], 1.6); // 동쪽
  prop(g, 'bench', -24.9, -24.2, { ry: -Math.PI / 2 }); prop(g, 'bench', -11.5, -23.2, { ry: Math.PI / 2 });
  for (const [x, z, s, seed] of [[-23.4, -29.4, 1.15, 0.7], [-13.6, -26.6, 0.8, 0.1], [-28.2, -28.6, 1.1, 0.1], [-9.3, -29.4, 1.1, 0.7], [-22.8, -18.6, 0.85, 0.9], [-28.6, -23.4, 0.8, 0.7]]) prop(g, 'tree', x, z, { s, seed });
  for (const [x, z] of [[-23.7, -27], [-24.2, -21], [-13, -20.4], [-12.4, -26.4], [-21.4, -18.3], [-15.4, -18.2], [-28, -25.6], [-28.2, -21.6]]) prop(g, 'bush', x, z, { ry: x });
  for (const [x, z] of [[-23.9, -21.9], [-23.2, -26.2], [-22.2, -18], [-20.8, -18.9], [-15.9, -19], [-14.8, -17.8], [-13.4, -21.3], [-12.9, -25.5], [-28, -23.6], [-21.8, -27.4], [-15, -27.3]]) prop(g, 'flower', x, z, { ry: z, s: 1.1 });
  lamp(-26.9, -19.4, 0); lamp(-9.2, -20.6, Math.PI);
  for (const [x, z] of [[-19.5, -18.9], [-16.9, -18.9], [-19.5, -28.1], [-16.9, -28.1]]) bollard(g, x, z);
}

// ── C ⚽ 축구장 관람석: 북쪽 골대 뒤 나무 계단 의자 + 응원 깃발, 옆은 돌마당(탁자·자전거 거치대)
function planC(g, lamp, rnd) {
  const x0 = -28.5, x1 = -19.7, W = x1 - x0, zf = -18.2, D = 0.85, H = 0.42, n = 4, ax = (x0 + x1) / 2;
  for (let k = 0; k < n; k++) { // 계단 의자 (남쪽 축구장을 봄)
    const h = H * (k + 1), z = zf - D * (k + 0.5); box(g, W, h - 0.07, D, k % 2 ? M.stoneDk : M.stone, ax, (h - 0.07) / 2, z);
    for (const s of [-1, 1]) { const w = W / 2 - 0.75, x = ax + s * (0.75 + w / 2); for (let q = 0; q < 3; q++) box(g, w - 0.08, 0.07, 0.24, (q + k) % 2 ? M.wood : M.wood2, x, h - 0.02, z + 0.27 - q * 0.265); }
    box(g, 1.3, H / 2, D * 0.45, M.curb, ax, h - 0.07 - H / 4, zf - D * k + D * 0.22); // 가운데 오르는 계단
  }
  [[-27.2, 0, 0], [-25.9, 1, 1], [-22, 0, 1], [-20.7, 2, 0], [-26.8, 2, 1], [-21.6, 3, 1], [-27.6, 3, 0], [-22.4, 1, 0]].forEach(([x, k, c]) => box(g, 0.52, 0.07, 0.46, c ? M.orange : M.blue, x, H * (k + 1) + 0.05, zf - D * (k + 0.5), false)); // 방석
  const zb = zf - D * n + 0.08; // 뒤 난간 + 깃발
  for (let i = 0; i <= 6; i++) box(g, 0.08, 1.0, 0.08, M.iron, x0 + 0.1 + (i * (W - 0.2)) / 6, H * n + 0.5, zb);
  for (const y of [0.55, 0.98]) box(g, W - 0.1, 0.06, 0.06, M.iron, ax, H * n + y, zb);
  [0, 2, 4, 6].forEach((i, k) => {
    const x = x0 + 0.1 + (i * (W - 0.2)) / 6; cyl(g, 0.035, 0.045, 4.4, M.cream, x, 2.2, zb - 0.16, 8); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(1.25, 0.36); sh.lineTo(0, 0.78); sh.closePath();
    const f = add(g, new THREE.ShapeGeometry(sh), lam(k % 2 ? 0x3d8bff : 0xff8a3d, { side: THREE.DoubleSide }), x + 0.04, 3.55, zb - 0.16, true); f.rotation.y = 0.35;
  });
  const X0 = -18.4, X1 = -8.6, Z0 = -28, Z1 = -17.9; // 옆 돌마당
  g.add(floorMesh(X1 - X0, Z1 - Z0, (X0 + X1) / 2, (Z0 + Z1) / 2)); curbRect(g, X0, X1, Z0, Z1, [-15.2, -11.8]);
  g.add(pathMesh([-15.1, -18.6, -11.9, -15.4], 0.02)); g.add(pathMesh([x0, zf, x1, -14.6], 0.004)); // 관람석 앞 길
  tableSet(g, -16.3, -21.4, 0.4); tableSet(g, -10.9, -21, 1.3); tableSet(g, -13.6, -24, 2.1);
  hedge(g, -13.5, -27.3, 8.6, 1.0, rnd);
  const bike = (x, z, col) => { // 자전거 (바퀴 2 · 뼈대 · 안장 · 손잡이), 앞 = −x
    const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b); const c = lam(col), rod = (a, e, r = 0.025, m = c) => { const A = new THREE.Vector3(...a), E = new THREE.Vector3(...e), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(E), 6), m); o.position.copy(A).add(E).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), E.sub(A).normalize()); b.add(o); };
    for (const wx of [-0.52, 0.52]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 6, 20), M.iron); t.position.set(wx, 0.34, 0); b.add(t); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; rod([wx - Math.cos(a) * 0.3, 0.34 - Math.sin(a) * 0.3, 0], [wx + Math.cos(a) * 0.3, 0.34 + Math.sin(a) * 0.3, 0], 0.006, M.curb); } }
    rod([-0.52, 0.34, 0], [-0.4, 0.9, 0]); rod([-0.42, 0.76, 0], [0.02, 0.32, 0]); rod([-0.42, 0.78, 0], [0.2, 0.74, 0]); rod([0.02, 0.32, 0], [0.22, 0.86, 0]); rod([0.02, 0.32, 0], [0.52, 0.34, 0]); rod([0.2, 0.74, 0], [0.52, 0.34, 0]);
    rod([-0.4, 0.9, -0.24], [-0.4, 0.9, 0.24], 0.022, M.iron); const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.14), M.woodDk); s.position.set(0.22, 0.89, 0); b.add(s);
  };
  for (let i = 0; i < 5; i++) { const z = -23.2 - i * 0.72, a = add(g, new THREE.TorusGeometry(0.32, 0.03, 6, 16, Math.PI), M.iron, -17.6, 0.42, z); box(g, 0.05, 0.42, 0.05, M.iron, -17.92, 0.21, z); box(g, 0.05, 0.42, 0.05, M.iron, -17.28, 0.21, z); a.rotation.y = 0; }
  bike(-17.3, -23.02, 0xe0433a); bike(-17.35, -24.46, 0x3d8bff); bike(-17.25, -25.9, 0xf2c14e);
  prop(g, 'tree', -24.4, -25.4, { s: 1.05, seed: 0.7 }); prop(g, 'tree', -27.6, -26.6, { s: 0.9, seed: 0.1 }); prop(g, 'tree', -21.2, -26.8, { s: 0.95, seed: 0.1 });
  for (const [x, z] of [[-26, -26.8], [-22.8, -26.4], [-28.2, -24.6], [-20.4, -24.8]]) prop(g, 'bush', x, z, { ry: x });
  lamp(-19, -18.9, 0); lamp(-9.4, -18.8, Math.PI); for (const [x, z] of [[-15.7, -18.4], [-11.3, -18.4]]) bollard(g, x, z);
}

export function buildUnder(lampOf) {
  const g = new THREE.Group(); g.name = 'under-hall';
  const lamp = (x, z, ry) => { const l = lampOf(); l.position.set(x, 0, z); l.rotation.y = ry; g.add(l); };
  ({ a: planA, b: planB, c: planC })[UNDER]?.(g, lamp, seeded(1226));
  return g;
}
