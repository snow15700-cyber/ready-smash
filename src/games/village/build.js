// ❄️ 겨울 마을 3D (docs/dev/village.md 5장 '가볍게 만드는 규칙')
// 재질은 거의 하나(꼭짓점 색) → 처음부터 구역별 한 덩어리로 쌓음 · 되풀이하는 것(나무·가로등) = InstancedMesh · 진짜 불빛 추가 0개
// buildWinterVillage(scene)은 나눠 짓기(generator): 한 번 next()마다 조금씩 → 화면이 멈추지 않게
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { ROADS, ROAD, LOTS, SPOTS, STEP_H, LAKE_R, LAKE_Y, BAY_Y, BRIDGE, PLAZA_AT, pol, S, groundY, nearRoad, shoreZ } from './map.js';

const C = {
  snow: 0xf4f7fc, snow2: 0xe6edf7, bank: 0xffffff, asphalt: 0x626b78, slush: 0xa9b3c1, walk: 0xcfd3da, curb: 0xe9ebee, line: 0xf7f3e4,
  stone: 0xa39c98, stone2: 0x8d8787, wood: 0x8a5a3c, wood2: 0xa97650, iron: 0x3a4350, ice: 0xb7dff0, ice2: 0xd8f0f8, bay: 0xa9cde0, rock: 0x8f93a3,
  pine: 0x3f6f62, pine2: 0x4d8070, glow: 0xffd48a, glow2: 0xffbf6b, dark: 0x54606f, brick: 0xb3624a, glass: 0x9cc9e2,
};
const UP = new THREE.Vector3(0, 1, 0);
const seeded = (s) => () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffffff) / 0x10000000; };

/* 모양 모으기: 구역(key)마다 한 덩어리. at = 놓는 틀(Matrix4) */
class Pile {
  constructor() { this.k = new Map(); this.m = new THREE.Matrix4(); this.at = new THREE.Matrix4(); }
  put(key, g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
    this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z).premultiply(this.at); g.applyMatrix4(this.m);
    if (color !== null) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    g.deleteAttribute('uv'); if (!this.k.has(key)) this.k.set(key, []); this.k.get(key).push(g);
  }
  box(key, w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) { this.put(key, new THREE.BoxGeometry(w, h, d), c, x, y, z, ry, rx, rz); }
  cyl(key, r0, r1, h, c, x, y, z, n = 8) { this.put(key, new THREE.CylinderGeometry(r0, r1, h, n), c, x, y, z); }
  frame(x, y, z, ry = 0) { this.at.makeRotationY(ry).setPosition(x, y, z); }
}
// 박공(세모) 기둥: 폭 w(x) · 높이 h · 길이 d(z)
function prism(w, h, d) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

/* 🏠 이웃 집 껍데기 (1단계 = 자리·크기 보기용. 자세한 모습은 2단계). 틀: 앞(+z) = 길 쪽, 땅 앞줄 = z 0 */
function gableHouse(P, k, w, d, h, rh, wall, r, x, z) { // 지붕 마루 = x 방향
  P.box(k, w + 0.3, 0.3, d + 0.3, C.stone, x, 0.1, z); P.box(k, w, h, d, wall, x, h / 2 + 0.2, z);
  P.put(k, prism(d, rh - 0.05, w - 0.02), wall, x, h + 0.2, z, Math.PI / 2);
  const L = Math.hypot(d / 2 + 0.45, rh), ang = Math.atan2(rh, d / 2);
  for (const s of [-1, 1]) { // 두꺼운 눈 지붕 두 장
    P.box(k, w + 0.7, 0.14, L, C.wood, x, h + 0.2 + rh / 2 - 0.06, z + s * (d / 4 + 0.08), 0, s * ang);
    P.box(k, w + 0.8, 0.3, L + 0.05, C.bank, x, h + 0.2 + rh / 2 + 0.17, z + s * (d / 4 + 0.08), 0, s * ang);
  }
  P.box(k, 0.6, 1.5, 0.6, C.brick, x - w * 0.3, h + rh + 0.2, z - d * 0.15); P.box(k, 0.72, 0.18, 0.72, C.bank, x - w * 0.3, h + rh + 1.02, z - d * 0.15);
}
const win = (P, k, x, y, z, w, h, c = C.glow) => { P.box(k, w + 0.2, h + 0.2, 0.08, C.bank, x, y, z); P.box('glow', w, h, 0.06, c, x, y, z + 0.04); P.box(k, 0.06, h, 0.05, C.bank, x, y, z + 0.08); };
const door = (P, k, x, z, c) => { P.box(k, 1.15, 2.2, 0.08, C.bank, x, 1.3, z); P.box(k, 0.95, 2.05, 0.1, c, x, 1.23, z + 0.03); P.box(k, 1.6, 0.16, 0.9, C.stone, x, 0.12, z + 0.5); };
function garage(P, k, x, z, w, d, wall) {
  P.box(k, w, 2.5, d, wall, x, 1.25, z); P.box(k, w + 0.4, 0.34, d + 0.4, C.bank, x, 2.66, z);
  P.box(k, w - 0.8, 2.0, 0.08, C.dark, x, 1.0, z + d / 2 + 0.02); for (let i = 1; i < 4; i++) P.box(k, w - 0.8, 0.05, 0.05, C.curb, x, i * 0.5, z + d / 2 + 0.07);
}
const WALLS = [[0xe9b48e, 0xd98f7c, 0xf0d6a4, 0xa9c3b4, 0xc7b3cf], [0xf1e2c8, 0xc98d74, 0xb8ccd8, 0xe3c58e, 0xd7d9c4], [0xf2efe9, 0xe3ddd3, 0xece6dd]];
function house(P, k, l, i) {
  const r = seeded(i * 97 + 13), wall = WALLS[l.tier][i % WALLS[l.tier].length], dc = [0x3f6fb5, 0xb5483f, 0x4c7a5e, 0x8a5a3c][i % 4];
  if (l.tier === 0) {
    gableHouse(P, k, 5.6, 5, 2.6, 1.9, wall, r, -2.6, -6.4); door(P, k, -3.7, -3.88, dc); win(P, k, -1.5, 1.6, -3.88, 1.6, 1.1); garage(P, k, 3.4, -6.6, 3.8, 4.8, wall);
    return 3.4;
  }
  if (l.tier === 1) {
    gableHouse(P, k, 9, 6.6, 2.9, 2.3, wall, r, -2.9, -7.6);
    P.box(k, 3.4, 2.7, 1.6, wall, -5.2, 1.55, -3.9); P.put(k, prism(3.4, 1.5, 1.6), wall, -5.2, 2.9, -3.9); // 앞으로 나온 방
    for (const s of [-1, 1]) P.box(k, 2.4, 0.3, 2.6, C.bank, -5.2 + s * 0.98, 3.85, -4.1, 0, 0, -s * 0.72);
    win(P, k, -5.2, 1.7, -3.08, 1.9, 1.3); door(P, k, -2.5, -4.28, dc); win(P, k, 0.1, 1.7, -4.28, 1.7, 1.2);
    P.box(k, 2.2, 0.26, 1.5, C.bank, -2.5, 2.7, -3.6); for (const s of [-0.9, 0.9]) P.box(k, 0.14, 2.5, 0.14, C.wood2, -2.5 + s, 1.35, -3.0);
    garage(P, k, 5.1, -7.2, 4.4, 5.6, wall); return 5.1;
  }
  // 쓰리룸: 낮고 넓은 현대식 2층 (통창 · 나무 판벽 · 눈 쌓인 평지붕)
  P.box(k, 13, 0.3, 8.4, C.stone, -3, 0.1, -9); P.box(k, 12.4, 3, 7.8, wall, -3, 1.7, -9); P.box(k, 8, 2.8, 6.4, wall, -4.6, 4.6, -9.4);
  P.box(k, 13.4, 0.22, 8.8, C.dark, -3, 3.3, -8.8); P.box(k, 5, 0.34, 8.6, C.bank, 1.1, 3.55, -8.8); P.box(k, 9, 0.22, 7.6, C.dark, -4.6, 6.1, -9.2); P.box(k, 8.8, 0.42, 7.4, C.bank, -4.6, 6.4, -9.2);
  P.box(k, 2.2, 2.7, 0.14, C.wood, 1.9, 1.7, -5.08); door(P, k, 1.9, -5.0, C.dark);
  for (let j = 0; j < 4; j++) { win(P, k, -8.0 + j * 2.2, 1.75, -5.08, 1.9, 2.3, j === 2 ? C.glow2 : C.glow); if (j < 3) win(P, k, -7.0 + j * 2.4, 4.6, -6.18, 2.0, 1.9, j ? C.glow : C.glow2); }
  P.box(k, 8, 0.8, 0.06, C.glass, -4.6, 3.8, -4.6);
  garage(P, k, 6.7, -8.4, 5.2, 6.4, wall); return 6.7;
}

/* 🛣️ 길: 옆 모습(가로 위치·높이·색)을 길 따라 밀어 만듦. 다른 길 찻길과 겹치는 보도·둔덕은 뺌 */
const h0 = ROAD.half, w0 = h0 + 0.18, w1 = h0 + ROAD.walk, b1 = w1 + ROAD.bank;
const HALF = [[0, 0.03, C.asphalt], [h0 - 0.55, 0.03, C.slush], [h0, 0.03, C.curb], [h0, ROAD.curb, C.curb], [w0, ROAD.curb, C.walk], [w1, ROAD.curb, C.bank], [w1 + 0.2, 0.36, C.bank], [b1, -0.35, null]];
function sweep(P, key, id, pts, cuts) {
  const pos = [], col = [], c = new THREE.Color(), n = pts.length;
  const nor = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
  if (id === 'ring') nor[0] = nor[n - 1] = [0, 1].map((k) => nor[1][k]);
  const at = (i, o, y) => [pts[i][0] + nor[i][0] * o, pts[i][2] + y, pts[i][1] + nor[i][1] * o];
  const onBridge = (z) => id === 'plaza' && z > BRIDGE[0] - 1 && z < BRIDGE[1] + 1;
  let i = 0;
  while (i < n - 1) {
    const near = nearRoad(pts[i][0], pts[i][1], id), step = near && near.d < 16 ? 1 : id === 'plaza' ? 3 : 2, j = Math.min(n - 1, i + step);
    const mx = (pts[i][0] + pts[j][0]) / 2, mz = (pts[i][1] + pts[j][1]) / 2;
    for (const s of [-1, 1]) for (let q = 0; q < HALF.length - 1; q++) {
      const A = HALF[q], B = HALF[q + 1];
      if (q >= 2) {
        const o = s * (A[0] + B[0]) / 2, x = mx + nor[i][0] * o, z = mz + nor[i][1] * o, o2 = nearRoad(x, z, id);
        if (o2 && o2.d < h0 + 0.02) continue;
        if (q >= 5 && ((o2 && o2.d < w1 + 0.2) || onBridge(z) || cuts.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2]))) continue;
      }
      const a = at(i, s * A[0], A[1]), b = at(i, s * B[0], B[1]), e = at(j, s * B[0], B[1]), f = at(j, s * A[0], A[1]);
      const v = s > 0 ? [a, b, e, a, e, f] : [a, e, b, a, f, e];
      c.set(A[2]); for (const p of v) { pos.push(...p); col.push(c.r, c.g, c.b); }
    }
    i = j;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  P.frame(0, 0, 0); P.put(key, g, null);
  for (let d = 2; d < n - 3; d += 4) { // 가운데 점선
    const o = nearRoad(pts[d][0], pts[d][1], id); if (o && o.d < 6) continue;
    const a = pts[d], b = pts[d + 1]; P.box(key, 0.14, 0.02, 1.6, C.line, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2 + 0.035, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]), -Math.atan2(b[2] - a[2], 1.5));
  }
}
function crosswalk(P, key, x, y, z, ry) { P.frame(x, y, z, ry); for (let i = -2; i <= 2; i++) P.box(key, 0.5, 0.02, 2.8, C.line, i * 0.95, 0.045, 0, 0); } // 줄은 차 가는 쪽으로

/* 땅: 호수 가운데에서 퍼지는 그물 (둥근 길과 결이 맞음) — 층 경계·길 둘레만 촘촘하게 */
function* terrain() {
  const rs = [0, 12, 20, 21, 22, 23, 24.2, 27, 30, 33, 36.5, 40, 45, 49, 51, 52, 53, 54, 55, 57, 60, 63, 66, 69.5, 73, 77, 81, 83.6, 85, 86.2, 87.4, 88.6, 91, 94, 97, 100, 105, 111, 117, 123, 130, 139, 150, 165, 185, 210, 240], N = 168;
  const pos = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (let q = 0; q < rs.length; q++) { const r = rs[q]; if (q && q % 9 === 0) yield '땅'; for (let i = 0; i <= N; i++) {
    const [x, z] = pol(r, (i / N) * 360), nr = nearRoad(x, z), y = groundY(x, z) - (nr && nr.d < 5.4 ? 0.12 : 0); pos.push(x, y, z);
    c.set(C.snow).lerp(c2.set(C.snow2), 0.5 + 0.5 * Math.sin(x * 0.21 + z * 0.13)); if (r > 135) c.lerp(c2.set(0xd4deef), Math.min(0.7, (r - 135) / 90)); col.push(c.r, c.g, c.b);
  } }
  for (let q = 0; q < rs.length - 1; q++) for (let i = 0; i < N; i++) { const a = q * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1; if (pos[a * 3 + 1] < -1.9 && pos[e * 3 + 1] < -1.9) continue; if (q) idx.push(a, b, d); idx.push(b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function pineGeo() { // 눈 얹힌 전나무 한 그루 (약 80개)
  const P = new Pile(); P.put('t', new THREE.CylinderGeometry(0.14, 0.2, 0.9, 5, 1, true), C.wood, 0, 0.45, 0);
  for (const [r, h, y, c] of [[1.35, 1.7, 1.5, C.pine], [1.08, 1.5, 2.45, C.pine2], [0.76, 1.35, 3.35, C.pine]]) {
    P.put('t', new THREE.ConeGeometry(r, h, 7, 1, false), c, 0, y, 0, y); P.put('t', new THREE.ConeGeometry(r * 0.74, h * 0.72, 7, 1, true), C.bank, 0, y + h * 0.2, 0, y);
  }
  return mergeGeometries(P.k.get('t'));
}

export function* buildWinterVillage(scene) {
  const root = new THREE.Group(); root.name = 'winter-village'; scene.add(root);
  const P = new Pile(), rnd = seeded(5);
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }), glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const landMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; o.matrixAutoUpdate = false; root.add(o); return o; };
  const boxes = []; // 걷기 막는 곳 { x, z, rot, x0, x1, z0, z1 }

  mesh(yield* terrain(), landMat); yield '땅';
  { // 얼음: 호수(둥근 결) + 바다
    const g = new THREE.CircleGeometry(LAKE_R + 0.9, 56).rotateX(-Math.PI / 2), n = g.attributes.position.count, a = [], c = new THREE.Color(), d = new THREE.Color(C.ice2);
    for (let i = 0; i < n; i++) { c.set(C.ice); if (i === 0) c.lerp(d, 0.9); else if (i % 7 < 2) c.lerp(d, 0.35); a.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); mesh(g, landMat, false).position.y = LAKE_Y;
    const b = new THREE.CircleGeometry(700, 48).rotateX(-Math.PI / 2); b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: b.attributes.position.count }, () => new THREE.Color(C.bay).toArray()).flat(), 3)); const s = mesh(b, landMat, false); s.position.y = BAY_Y;
    root.children.forEach((o) => o.updateMatrix());
    P.frame(0, LAKE_Y, 0); for (let i = 0; i < 9; i++) { const r = 4 + i * 1.9, a0 = rnd() * 6.28; P.put('civic', new THREE.RingGeometry(r, r + 0.07, 26, 1, a0, 1.2 + rnd() * 2.2).rotateX(-Math.PI / 2), C.bank, (rnd() - 0.5) * 4, 0.02, (rnd() - 0.5) * 4); } // 스케이트 자국
  }
  yield '얼음';

  // 집 (땅 틀: 앞줄 가운데 = 0,0)
  const cuts = [];
  for (let i = 0; i < LOTS.length; i++) {
    const l = LOTS[i], k = 'h' + l.tier + (l.a < 0 ? 'w' : 'e'), cs = Math.cos(l.rot), sn = Math.sin(l.rot), W = l.w / 2 - 0.25;
    P.frame(l.x, l.y, l.z, l.rot);
    const gx = house(P, k, l, i), [bx0, bx1, bz0, bz1] = [[-5.6, 5.4, -9.1, -3.8], [-7.6, 7.4, -11, -3], [-9.4, 9.4, -13.1, -5]][l.tier];
    boxes.push({ x: l.x, z: l.z, rot: l.rot, x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
    const dx = [-3.7, -2.5, 1.9][l.tier], dz = [-3.4, -3, -4.6][l.tier], gz = [-4.2, -4.4, -5.2][l.tier];
    P.box(k, 3.2, 0.05, -gz + 1, C.slush, gx, 0.03, gz / 2 + 0.4); P.box(k, 1.3, 0.05, -dz + 1, C.walk, dx, 0.03, dz / 2 + 0.4); // 차 길 · 문 길
    const wall = (a, b) => { if (b - a > 0.4) { P.box(k, b - a, 0.5, 0.3, C.stone, (a + b) / 2, 0.22, -0.1); P.box(k, b - a + 0.08, 0.14, 0.42, C.bank, (a + b) / 2, 0.53, -0.1); } }; // 앞 낮은 돌담
    const g = [[dx - 0.8, dx + 0.8], [gx - 1.8, gx + 1.8]]; wall(-W, g[0][0]); wall(g[0][1], g[1][0]); wall(g[1][1], W);
    for (const s of [-1, 1]) { P.box(k, 0.3, 0.5, l.depth * 0.7, C.stone, s * W * (l.tier ? 1 : 0.99), 0.22, -l.depth * 0.35 - 0.1); P.box(k, 0.42, 0.14, l.depth * 0.7, C.bank, s * W * (l.tier ? 1 : 0.99), 0.53, -l.depth * 0.35 - 0.1); }
    for (const [lx, rad] of [[gx, 2.1], [dx, 1.1]]) for (const zz of [0.2, 0.9]) cuts.push([l.x + lx * cs + zz * sn, l.z - lx * sn + zz * cs, rad]);
    if (i % 5 === 4) yield '집';
  }
  // 계단 앞·쉼터·전망대로 들어가는 자리도 눈 둔덕을 비움
  for (const r of [35, 54.7, 65, 88, 98]) cuts.push([...pol(r, 0), 2.6]);
  cuts.push([...pol(35, 103), 3.5], [5, 52, 4], [...pol(35, -113), 3]);

  // 🛣️ 길 + 횡단보도
  for (const [id, pts] of Object.entries(ROADS)) { sweep(P, id === 'plaza' ? 'far' : 'road', id, pts, cuts); if (id === 't1' || id === 'e2') yield '길'; }
  crosswalk(P, 'road', 0, 0, -30, Math.PI / 2); crosswalk(P, 'road', 0, STEP_H, -60, Math.PI / 2); crosswalk(P, 'road', 0, STEP_H * 2, -93, Math.PI / 2); crosswalk(P, 'road', 0, 0, 46, 0); crosswalk(P, 'road', ...[pol(30, 103)].flatMap(([x, z]) => [x, 0, z]), -103 * Math.PI / 180 + Math.PI / 2);
  yield '길';

  // 가운데 돌계단 + 층 경계 낮은 돌담
  const stair = (r0, r1, y0) => {
    const n = 12, run = (r1 - r0) / n; P.frame(0, y0, 0);
    for (let i = 0; i < n; i++) { const h = ((i + 1) * STEP_H) / n; P.box('civic', 3.6, h + 0.4, run + 0.02, i % 2 ? C.walk : C.curb, 0, h / 2 - 0.2, -(r0 + (i + 0.5) * run)); }
    for (const s of [-1, 1]) { P.box('civic', 0.4, 0.8, Math.hypot(r1 - r0, STEP_H) + 0.6, C.stone, s * 2, STEP_H / 2 + 0.35, -(r0 + r1) / 2, 0, Math.atan2(STEP_H, r1 - r0)); P.box('civic', 0.54, 0.16, Math.hypot(r1 - r0, STEP_H) + 0.7, C.bank, s * 2, STEP_H / 2 + 0.82, -(r0 + r1) / 2, 0, Math.atan2(STEP_H, r1 - r0)); }
  };
  const path = (r0, r1, y) => { P.frame(0, y, 0); P.box('civic', 3.2, 0.08, r1 - r0, C.walk, 0, 0.03, -(r0 + r1) / 2); };
  stair(50.2, 54.9, 0); stair(83, 88, STEP_H); path(34.6, 50.3, 0); path(64.6, 83.1, STEP_H); path(97.6, 117, STEP_H * 2);
  for (const [r, lim, y] of [[55.6, 94, STEP_H], [89, 47, STEP_H * 2]]) { // 비탈 위 난간 돌담 (보도 바깥)
    const da = 3.2; for (let a = -lim; a < lim; a += da) { const m = a + da / 2, [x, z] = pol(r - 0.9, m); if (Math.abs(m) * r * 0.01745 < 3) continue; const n = nearRoad(x, z); if (n && n.d < 4.9) continue; P.frame(x, groundY(x, z), z, -m * Math.PI / 180); const L = r * da * 0.01745; P.box('civic', L, 0.7, 0.34, C.stone, 0, 0.2, 0); P.box('civic', L + 0.04, 0.15, 0.46, C.bank, 0, 0.6, 0); }
  }
  // 전망대
  P.frame(0, STEP_H * 2, -120); P.box('civic', 11, 1.2, 7, C.stone2, 0, 0.5, 0); P.box('civic', 11.2, 0.16, 7.2, C.wood2, 0, 1.16, 0); for (let i = 0; i < 5; i++) P.box('civic', 3.2, 0.24 * (5 - i), 0.4, C.walk, 0, 0.12 * (5 - i), 3.7 + i * 0.4);
  for (const x of [-5.3, -3.6, -2, 2, 3.6, 5.3]) P.box('civic', 0.12, 1, 0.12, C.iron, x, 1.7, 3.4); for (const s of [-1, 1]) P.box('civic', 3.4, 0.1, 0.12, C.iron, s * 3.65, 2.2, 3.4);
  P.cyl('civic', 0.06, 0.1, 1.2, C.iron, 3.6, 1.8, 2.4, 6); P.put('civic', new THREE.CylinderGeometry(0.16, 0.22, 1, 8), C.brick, 3.6, 2.5, 2.4, 0, 1.4);
  // 호수 둘레 의자
  for (const a of [-150, -100, -60, -20, 20, 60, 100, 150]) { const [x, z] = pol(25.2, a); P.frame(x, 0, z, -a * Math.PI / 180); P.box('civic', 1.8, 0.1, 0.55, C.wood2, 0, 0.5, 0); P.box('civic', 1.8, 0.5, 0.08, C.wood2, 0, 0.85, -0.28); for (const s of [-0.7, 0.7]) P.box('civic', 0.1, 0.5, 0.5, C.iron, s, 0.25, 0); }
  // 탁구 쉼터 + 모닥불
  { const s = SPOTS.park; P.frame(s.x, 0, s.z, s.rot); P.box('civic', 13, 0.08, 10, C.walk, 0, 0.03, 0);
    P.box('civic', 2.74, 0.08, 1.52, 0x2f6fb5, -2.6, 0.78, 0.4); P.box('civic', 2.74, 0.02, 0.04, C.bank, -2.6, 0.83, 0.4); P.box('civic', 0.04, 0.16, 1.7, C.bank, -2.6, 0.9, 0.4); for (const q of [-1, 1]) P.box('civic', 0.1, 0.76, 1.2, C.iron, -2.6 + q, 0.38, 0.4);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; P.put('civic', new THREE.IcosahedronGeometry(0.28, 0), C.stone2, 3.4 + Math.cos(a) * 0.9, 0.16, Math.sin(a) * 0.9); } P.put('glow', new THREE.ConeGeometry(0.45, 1.1, 6), 0xff9a3d, 3.4, 0.65, 0); P.put('glow', new THREE.ConeGeometry(0.24, 0.8, 6), 0xffe08a, 3.4, 0.6, 0.18);
    for (const a of [0.8, 2.4, 4.4]) P.put('civic', new THREE.CylinderGeometry(0.28, 0.28, 1.8, 7), C.wood, 3.4 + Math.cos(a) * 2.3, 0.3, Math.sin(a) * 2.3, -a, 1.5708); }
  // 마을 문 + 간식 수레
  P.frame(0, 0, 58); for (const s of [-1, 1]) { P.box('civic', 0.6, 5.2, 0.6, C.wood, s * 5.7, 2.6, 0); P.box('civic', 0.9, 0.3, 0.9, C.bank, s * 5.7, 5.3, 0); boxes.push({ x: s * 5.7, z: 58, rot: 0, x0: -0.4, x1: 0.4, z0: -0.4, z1: 0.4 }); }
  P.box('civic', 13.4, 0.5, 0.5, C.wood2, 0, 5.75, 0); P.box('civic', 13.8, 0.3, 0.9, C.bank, 0, 6.13, 0);
  P.frame(SPOTS.snack.x, 0, SPOTS.snack.z, -Math.PI / 2); P.box('civic', 3, 1.1, 1.5, 0xc94f45, 0, 0.75, 0); P.box('civic', 3.2, 0.1, 1.8, C.wood2, 0, 1.34, 0); for (const s of [-1.4, 1.4]) P.box('civic', 0.1, 1.5, 0.1, C.wood, s, 2.1, 0.6); P.box('civic', 3.7, 0.16, 2.3, 0xe9a13f, 0, 2.9, 0.1, 0, 0.12); P.box('civic', 3.7, 0.2, 2.2, C.bank, 0, 3.05, 0, 0, 0.12); P.box('glow', 2.6, 0.18, 0.1, C.glow, 0, 2.6, 0.9);
  boxes.push({ x: SPOTS.snack.x, z: SPOTS.snack.z, rot: -Math.PI / 2, x0: -1.7, x1: 1.7, z0: -1, z1: 1 });
  yield '꾸밈';

  // 🌉 다리 (아치 옆벽 + 난간)
  { const [z0, z1] = BRIDGE, L = z1 - z0; 
    const sh = new THREE.Shape(); sh.moveTo(-L / 2 - 1, -2.4); sh.lineTo(-L / 2 + 2.4, -2.4); for (let i = 0; i <= 14; i++) { const t = Math.PI * (1 - i / 14); sh.lineTo(Math.cos(t) * (L / 2 - 2.4), -2.4 + Math.sin(t) * 2.1); } sh.lineTo(L / 2 + 1, -2.4); sh.lineTo(L / 2 + 1, 0); for (let i = 1; i < 12; i++) { const t = 1 - i / 12; sh.lineTo((t - 0.5) * L, 0.5 * Math.sin(Math.PI * t) ** 2); } sh.lineTo(-L / 2 - 1, 0); sh.closePath();
    P.frame(0, 0, (z0 + z1) / 2, Math.PI / 2); P.put('far', new THREE.ExtrudeGeometry(sh, { depth: 10.4, bevelEnabled: false }), C.stone, 0, -0.02, -5.2);
    for (const q of [-1, 1]) for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, y = 0.5 * Math.sin(Math.PI * t) ** 2; P.box('far', L / 8 + 0.1, 0.85, 0.4, C.stone, (t - 0.5) * L, y + 0.4, q * 5); P.box('far', L / 8 + 0.12, 0.16, 0.54, C.bank, (t - 0.5) * L, y + 0.88, q * 5); } }
  // 다리 건너 길 밑 둑
  { const p = ROADS.plaza.filter((q) => q[1] > BRIDGE[1] - 1), top = [], n = p.length; P.frame(0, 0, 0);
    for (let i = 0; i < n - 1; i += 1) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const s of [-1, 1]) { const A = [a[0] + s * nx * 5, -0.05, a[1] + s * nz * 5], B = [b[0] + s * nx * 5, -0.05, b[1] + s * nz * 5], D = [a[0] + s * nx * 11, -1.5, a[1] + s * nz * 11], E = [b[0] + s * nx * 11, -1.5, b[1] + s * nz * 11]; for (const v of s > 0 ? [A, D, B, B, D, E] : [A, B, D, B, E, D]) top.push(...v); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); g.computeVertexNormals(); P.put('far', g, C.snow); }
  // 🏛️ 멀리 광장 (겉모습만): 본관은 뒤(남쪽), 앞은 마을 쪽
  { const [x, z] = PLAZA_AT; P.frame(x, 0, z, Math.PI - 0.27); // 앞(+z) = 마을 쪽
    P.cyl('far', 40, 46, 2.4, C.snow, 0, -1.3, 0, 40); P.cyl('far', 17, 17, 0.12, 0xe6dccb, 0, 0, 4, 36);
    P.cyl('far', 3.4, 3.6, 0.7, C.bank, 0, 0.35, 4, 20); P.cyl('far', 3, 3, 0.1, C.ice2, 0, 0.7, 4, 20); P.cyl('far', 0.3, 0.6, 2.4, C.bank, 0, 1.6, 4, 8);
    for (const [tx, tz] of [[-8, 10], [8, 10], [-10, 2]]) { P.box('far', 2.7, 0.8, 1.5, 0x2f6fb5, tx, 0.45, tz); P.box('far', 0.06, 0.2, 1.6, C.bank, tx, 0.95, tz); }
    P.box('far', 34, 12, 11, C.glass, 4, 6, -20); P.box('far', 35.4, 0.9, 12.4, C.bank, 4, 12.3, -20); for (let i = 0; i <= 10; i++) P.box('far', 0.5, 12, 0.5, C.bank, -13 + i * 3.4, 6, -14.3); P.box('far', 34, 0.4, 0.5, C.bank, 4, 6, -14.3);
    for (let i = 0; i < 10; i++) for (const y of [3, 9]) if ((i * 7 + y) % 4) P.box('glow', 2.5, 4.4, 0.1, i % 3 ? C.glow : C.glow2, -11.3 + i * 3.4, y, -14.4);
    P.box('far', 18, 8, 10, C.brick, -24, 4, -12); P.box('far', 19, 0.8, 11, C.bank, -24, 8.3, -12); for (let i = 0; i < 5; i++) for (const y of [2.4, 5.8]) P.box('glow', 1.5, 1.7, 0.1, C.glow, -30.6 + i * 3.3, y, -6.95);
    P.box('far', 5, 23, 5, C.brick, -13, 11.5, -10); P.box('far', 6, 0.7, 6, C.bank, -13, 23, -10); P.put('far', new THREE.ConeGeometry(4.3, 6, 4), C.dark, -13, 26.3, -10, Math.PI / 4); P.put('far', new THREE.ConeGeometry(3, 4.2, 4), C.bank, -13, 27.5, -10, Math.PI / 4); P.put('glow', new THREE.CircleGeometry(1.7, 20), 0xfff3cf, -13, 18.6, -7.45);
    for (const [r, h, y] of [[4, 5, 4], [3, 4.4, 7], [2, 3.6, 9.8]]) P.put('far', new THREE.ConeGeometry(r, h, 9), C.pine, 13, y, 4); for (let i = 0; i < 26; i++) { const t = i / 26, a = i * 2.4; P.box('glow', 0.32, 0.32, 0.32, i % 3 ? C.glow : 0xff8a6b, 13 + Math.cos(a) * 3.7 * (1 - t), 2.2 + t * 8.6, 4 + Math.sin(a) * 3.7 * (1 - t)); } P.put('glow', new THREE.OctahedronGeometry(0.9), 0xffe9a0, 13, 12.2, 4);
  }
  // 먼 산 (안개 속)
  P.frame(0, 0, 0); for (let i = 0; i < 15; i++) { const a = 95 + i * 12.2, r = 390 + rnd() * 50, [x, z] = pol(r, a), h = 34 + rnd() * 38; P.put('far', new THREE.ConeGeometry(60 + rnd() * 34, h, 6), 0xcdd6ea, x, h / 2 - 5, z, rnd() * 3); }
  yield '광장';

  for (const [k, gs] of P.k) { const g = mergeGeometries(gs); gs.forEach((q) => q.dispose()); g.computeBoundingSphere(); mesh(g, k === 'glow' ? glowMat : mat, k !== 'glow' && k !== 'road', k !== 'glow'); yield '합치기'; }

  // 🌲 나무: 뒷산 숲 + 길가 빈 땅 (땅·길·계단·모이는 곳은 비움)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), groups = [[], [], [], []];
  const free = (x, z, pad) => { const n = nearRoad(x, z); if (n && n.d < 6.6 + pad) return false; for (const l of LOTS) { const dx = x - l.x, dz = z - l.z, c = Math.cos(l.rot), s = Math.sin(l.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < l.w / 2 + pad && lz < 1 + pad && lz > -l.depth - pad) return false; } if (Math.abs(x) < 4.5 && z < 0) return false; if (Math.hypot(x, z + 120) < 9 || Math.hypot(x, z) < 26 || z > shoreZ(x) - 7) return false; for (const s of [SPOTS.park, SPOTS.snack]) if (Math.hypot(x - s.x, z - s.z) < 8.5) return false; return Math.hypot(x - SPOTS.sled.x, z - SPOTS.sled.z) > 17; };
  const tree = (x, z, s) => { Q.setFromAxisAngle(UP, rnd() * 6.28); groups[(x > 0 ? 1 : 0) + (z > -60 ? 2 : 0)].push(M.compose(V.set(x, groundY(x, z) - 0.1, z), Q, Sc.set(s, s * (0.9 + rnd() * 0.3), s)).clone()); };
  let made = 0; for (let i = 0; i < 6000 && made < 330; i++) { const a = -128 + rnd() * 256, r = (Math.abs(a) < 48 ? 124 : Math.abs(a) < 80 ? 104 : 74) + Math.pow(rnd(), 1.5) * 85, [x, z] = pol(r, a); if (free(x, z, 1)) { tree(x, z, 1.1 + rnd() * 1.1); made++; } }
  for (let i = 0, k = 0; i < 4000 && k < 60; i++) { const [x, z] = pol(36 + rnd() * 70, -140 + rnd() * 280); if (free(x, z, 0.3)) { tree(x, z, 0.75 + rnd() * 0.45); k++; } }
  const pg = pineGeo(); for (const list of groups) { const o = new THREE.InstancedMesh(pg, mat, list.length); list.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = true; o.receiveShadow = false; o.computeBoundingSphere(); root.add(o); }
  yield '나무';

  // 🏮 가로등: 기둥·불 = 각각 한 번에 · 바닥 빛 = 더하기 그림 한 덩어리
  const lamps = []; for (const [id, pts] of Object.entries(ROADS)) { let side = 1; for (let i = 5; i < pts.length - 4; i += id === 'plaza' ? 10 : 11) { const a = pts[i - 1], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = pts[i][0] - ((b[1] - a[1]) / l) * 4.5 * side, z = pts[i][1] + ((b[0] - a[0]) / l) * 4.5 * side; side = -side; const n = nearRoad(x, z, id); if ((n && n.d < 5) || cuts.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2] + 0.8)) continue; lamps.push([x, pts[i][2] + ROAD.curb, z]); } }
  { const L = new Pile(); L.cyl('p', 0.06, 0.1, 3.7, C.iron, 0, 1.85, 0, 6); L.cyl('p', 0.42, 0.2, 0.12, C.iron, 0, 4.22, 0, 6); L.put('p', new THREE.ConeGeometry(0.42, 0.3, 6), C.bank, 0, 4.4, 0); L.cyl('g', 0.22, 0.16, 0.45, 0xffe2a6, 0, 3.94, 0, 6);
    for (const [k, m] of [['p', mat], ['g', glowMat]]) { const o = new THREE.InstancedMesh(mergeGeometries(L.k.get(k)), m, lamps.length); lamps.forEach((p, i) => o.setMatrixAt(i, M.makeTranslation(...p))); o.castShadow = k === 'p'; o.computeBoundingSphere(); root.add(o); }
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,160,70,.42)'); gr.addColorStop(0.45, 'rgba(255,145,60,.17)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    const fire = [SPOTS.park.x + 3.4 * Math.cos(SPOTS.park.rot), 0, SPOTS.park.z - 3.4 * Math.sin(SPOTS.park.rot)];
    const quads = [...lamps, fire].map(([x, y, z]) => { const g = new THREE.PlaneGeometry(8, 8, 2, 2).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(y + 0.05, groundY(p.getX(i), p.getZ(i)) + 0.1)); return g; });
    const pool = new THREE.Mesh(mergeGeometries(quads), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2 })); pool.renderOrder = 2; root.add(pool); }
  yield '가로등';
  return { root, boxes };
}

/* 🌅 해 질 무렵 하늘·빛 (하늘은 밝게) + 한 번만 그리는 그림자 */
export function duskSky(scene) {
  const fog = 0xe9c9c4; scene.fog = new THREE.Fog(fog, 110, 470); scene.background = new THREE.Color(fog);
  const g = new THREE.SphereGeometry(620, 24, 16), p = g.attributes.position, a = [], c = new THREE.Color(), st = [[-0.1, 0xe9c9c4], [0.03, 0xf6cdb4], [0.16, 0xe8b9c4], [0.38, 0xa9b0dc], [1, 0x7e97d0]].map(([h, v]) => [h, new THREE.Color(v)]);
  for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 620; let k = 0; while (k < st.length - 2 && h > st[k + 1][0]) k++; c.copy(st[k][1]).lerp(st[k + 1][1], Math.max(0, Math.min(1, (h - st[k][0]) / (st[k + 1][0] - st[k][0])))); a.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xcfdcfb, 0xdcd2de, 1.95), sun = new THREE.DirectionalLight(0xffc596, 1.75); sun.position.set(-150, 78, 105); sun.target.position.set(0, 0, -20); scene.add(hemi, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -135, right: 135, top: 95, bottom: -95, near: 10, far: 420 }); sun.shadow.normalBias = 0.32; sun.shadow.bias = -0.0008; sun.shadow.autoUpdate = false;
  return { hemi, sun, sky };
}

/* 🌨️ 내리는 눈: 점 한 덩어리, 카메라 둘레 상자 안에서 돌고 돎 (움직임은 그래픽 카드가 계산) */
export function snowfall(n = 600) {
  const a = new Float32Array(n * 3), r = seeded(9); for (let i = 0; i < n * 3; i++) a[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: 'uniform float t,px;uniform vec3 cam;varying float k;void main(){vec3 B=vec3(44.,26.,44.);vec3 q=position*B+vec3(sin(t*.5+position.y*20.)*1.2,-t*(1.1+position.x*.8),cos(t*.4+position.x*20.)*1.2);q=mod(q-cam,B)-B*.5+cam;vec4 v=viewMatrix*vec4(q,1.);k=smoothstep(22.,12.,-v.z)*smoothstep(1.,3.,-v.z);gl_PointSize=px*(.8+position.z*.7)*34./max(1.,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.2,d)*.85*k);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5;
  o.tick = (t, cam, px) => { m.uniforms.t.value = t; m.uniforms.cam.value.copy(cam.position); m.uniforms.px.value = px; };
  return o;
}
