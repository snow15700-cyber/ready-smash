// ❄️ 겨울 마을 3D (docs/dev/village.md 5장 '가볍게 만드는 규칙')
// 재질은 거의 하나(꼭짓점 색) → 처음부터 구역별 한 덩어리로 쌓음 · 되풀이하는 것(나무·가로등) = InstancedMesh · 진짜 불빛 추가 0개
// buildWinterVillage(scene)은 나눠 짓기(generator): 한 번 next()마다 조금씩 → 화면이 멈추지 않게
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { ROADS, ROAD, LOTS, SPOTS, PARKING, SHOPS, inShop, STEP_H, LAKE_R, LAKE_Y, BAY_Y, BRIDGE, pol, groundY, nearRoad, shoreZ } from './map.js';
import { liteHouse, readPlan, GARAGE_DX } from './liteHouse.js';
import { buildSpots, sledPath, snowman } from './spots.js';
import { buildShops, shopSigns, shopKey } from './shops.js';
import { halos } from './sky.js';
import { lakeBulbs } from './clubStage.js';
import { farBridge, farPlaza } from './farPlaza.js';
import { ISLE } from '../island/flag.js';
import { LOOK } from './facade.js';
import { isCap, pillow, cap, resetSnow } from './capSnow.js';
import { shopRooms } from '../island/shopDeco.js';
import { VSKIN, makeSkin, roadKind, inBox } from './vskin.js';

const C = {
  snow: 0xf4f7fc, snow2: 0xe6edf7, bank: 0xffffff, asphalt: 0x626b78, slush: 0xa9b3c1, walk: 0xcfd3da, curb: 0xe9ebee, line: 0xf7f3e4,
  stone: 0xa39c98, stone2: 0x8d8787, wood: 0x8a5a3c, wood2: 0xa97650, iron: 0x3a4350, ice: 0xb7dff0, ice2: 0xd8f0f8, bay: 0xa9cde0, rock: 0x8f93a3,
  pine: 0x3f6f62, pine2: 0x4d8070, glow: 0xffd48a, glow2: 0xffbf6b, dark: 0x54606f, brick: 0xb3624a, glass: 0x9cc9e2,
};
const UP = new THREE.Vector3(0, 1, 0);
const seeded = (s) => () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffffff) / 0x10000000; };

/* 모양 모으기: 구역(key)마다 한 덩어리. at = 놓는 틀(Matrix4) */
export class Pile {
  constructor(soft = false, look = false) { this.soft = soft; this.look = look; /* 산장 겉모습 facade.js */ this.rooms = []; /* soft = 도톰한 눈·들여다보이는 가게 (마을만 켬, 섬·열쇠 장면은 그대로) */ this.halo = []; this.pool = []; this.k = new Map(); this.m = new THREE.Matrix4(); this.at = new THREE.Matrix4(); }
  put(key, g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
    this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z).premultiply(this.at); g.applyMatrix4(this.m);
    if (color !== null) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    g.deleteAttribute('uv'); if (!this.k.has(key)) this.k.set(key, []); this.k.get(key).push(g);
  }
  box(key, w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) { this.put(key, this.soft && isCap(w, h, d, c) ? pillow(w, h, d) : new THREE.BoxGeometry(w, h, d), c, x, y, z, ry, rx, rz); } // 얇은 흰 상자 = 도톰한 눈
  cyl(key, r0, r1, h, c, x, y, z, n = 8) { this.put(key, new THREE.CylinderGeometry(r0, r1, h, n), c, x, y, z); }
  light(x, y, z) { this.halo.push(new THREE.Vector3(x, y, z).applyMatrix4(this.at)); } // 밤에 번지는 등불
  spill(x, y, z, size = 6, k = 0.5) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.at); this.pool.push([v.x, v.y, v.z, size, k]); } // 바닥에 비친 빛
  frame(x, y, z, ry = 0) { this.at.makeRotationY(ry).setPosition(x, y, z); }
}
/* 🛣️ 길: 옆 모습(가로 위치·높이·색)을 길 따라 밀어 만듦. 다른 길 찻길과 겹치는 보도·둔덕은 뺌 */
const h0 = ROAD.half, w0 = h0 + 0.18, w1 = h0 + ROAD.walk, b1 = w1 + ROAD.bank;
const HALF = [[0, 0.03, C.asphalt], [h0 - 0.55, 0.03, C.slush], [h0, 0.03, C.curb], [h0, ROAD.curb, C.curb], [w0, ROAD.curb, C.walk], [w1, ROAD.curb, C.bank], [w1 + 0.2, 0.36, C.bank], [b1, -0.35, null]];
const JOIN = { t1: ['e1', 'w1'], e1: ['t1'], w1: ['t1'], t2: ['e2', 'w2'], e2: ['t2'], w2: ['t2'] };
// 볼록한 조각에서 마지막 값이 0보다 큰 쪽만 잘라 냄 (다른 값은 고르게 이어짐)
const cutNear = (T) => { const o = []; for (let i = 0; i < T.length; i++) { const a = T[i], b = T[(i + 1) % T.length], x = a.at(-1), y = b.at(-1); if (x <= 0) o.push(a); if ((x <= 0) !== (y <= 0)) { const t = x / (x - y); o.push(a.map((n, k) => n + (b[k] - n) * t)); } } return o; };
function sweep(P, key, id, pts, cuts) {
  const pos = [], col = [], rd = [], c = new THREE.Color(), n = pts.length, len = [0]; for (let q = 1; q < n; q++) len.push(len[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]));
  const nor = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
  if (id === 'ring') nor[0] = nor[n - 1] = [0, 1].map((k) => nor[1][k]);
  // 끝과 끝이 이어지는 길(t1–e1·w1, t2–e2·w2): 이음매에서 옆 방향을 똑같이 (안 그러면 가느다란 틈으로 눈이 하얀 가시처럼 보임)
  for (const q of JOIN[id] ? (id[0] === 't' ? [0, n - 1] : [0]) : []) { const [x, z] = pts[q], l = Math.hypot(x, z), k = nor[q][0] * x + nor[q][1] * z < 0 ? -l : l; nor[q] = [x / k, z / k]; }
  const others = Object.keys(ROADS).filter((k) => k !== id && !JOIN[id]?.includes(k));
  const low = ['ring', 't1', 't2'].includes(id) ? 0 : 0.03; // 갈라지는 길은 둥근 길보다 살짝 낮게 (만나는 곳에서 같은 높이로 겹치면 깜빡임)
  const at = (i, o, y) => [pts[i][0] + nor[i][0] * o, pts[i][2] + y - (y === 0.03 ? low : y === ROAD.curb && low ? 0.004 : 0), pts[i][1] + nor[i][1] * o];
  const onBridge = (z) => id === 'plaza' && z > BRIDGE[0] - 1 && z < BRIDGE[1] + 1;
  let i = 0;
  while (i < n - 1) {
    const near = nearRoad(pts[i][0], pts[i][1], id), step = near && near.d < 16 ? 1 : id === 'plaza' ? 3 : 2, j = Math.min(n - 1, i + step);
    const mx = (pts[i][0] + pts[j][0]) / 2, mz = (pts[i][1] + pts[j][1]) / 2;
    for (const s of [-1, 1]) for (let q = 0; q < HALF.length - 1; q++) {
      const A = HALF[q], B = HALF[q + 1];
      if (q >= 5) {
        const o = s * (A[0] + B[0]) / 2, x = mx + nor[i][0] * o, z = mz + nor[i][1] * o, o2 = nearRoad(x, z, id);
        if (o2 && o2.d < h0 + 0.02) continue;
        if ((o2 && o2.d < w1 + 0.2) || onBridge(z) || cuts.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2])) continue;
      }
      const a = at(i, s * A[0], A[1]), b = at(i, s * B[0], B[1]), e = at(j, s * B[0], B[1]), f = at(j, s * A[0], A[1]);
      const v = s > 0 ? [a, b, e, a, e, f] : [a, e, b, a, f, e];
      const row = (p) => { const o = nearRoad(p[0], p[2], id), off = p === a || p === f ? A[0] : B[0]; return [...p, len[p === a || p === b ? i : j], s * off, o ? Math.max(0, Math.min(1, (h0 + 0.5 - o.d) / 0.7)) : 0]; }; // 자리 3 · 길 따라 · 옆으로 · 만나는 정도
      c.set(A[2]);
      for (let k = 0; k < 6; k += 3) {
        let V = v.slice(k, k + 3).map(row);
        // 연석·보도: 다른 길에 더 가까운 쪽은 잘라 냄 → 두 길의 보도가 만나는 선에서 딱 맞물림 (겹치면 깜빡임)
        if (q >= 2 && q < 5 && near && near.d < 16) for (const k2 of others) V = cutNear(V.map((w) => { const o = nearRoad(w[0], w[2], null, k2); return [...w.slice(0, 6), o ? Math.abs(w[4]) - o.d - 0.005 : -9]; }));
        for (let m = 1; m < V.length - 1; m++) for (const w of [V[0], V[m], V[m + 1]]) { pos.push(w[0], w[1], w[2]); col.push(c.r, c.g, c.b); if (VSKIN) rd.push(w[3], w[4], roadKind(q), w[5]); } // rd = 길 재질이 읽는 자리 (vskin.js)
      }
    }
    i = j;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (VSKIN) g.setAttribute('aRd', new THREE.Float32BufferAttribute(rd, 4)); g.computeVertexNormals();
  P.frame(0, 0, 0); P.put(key, g, null);
  for (let d = 2; d < n - 3; d += 4) { // 가운데 점선
    const o = nearRoad(pts[d][0], pts[d][1], id); if (o && o.d < 6) continue;
    const a = pts[d], b = pts[d + 1]; P.box(key, 0.14, 0.02, 1.6, C.line, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2 + 0.065, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]), -Math.atan2(b[2] - a[2], 1.5));
  }
}
function crosswalk(P, key, x, y, z, ry) { P.frame(x, y, z, ry); for (let i = -2; i <= 2; i++) P.box(key, 0.5, 0.02, 2.8, C.line, i * 0.95, 0.07, 0, 0); } // 줄은 차 가는 쪽으로 · 길보다 4~5cm 위 (더 붙이면 멀리서 깜빡임)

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

export function pineGeo() { // 눈 얹힌 전나무 한 그루 (약 80개)
  const P = new Pile(); P.put('t', new THREE.CylinderGeometry(0.14, 0.2, 0.9, 5, 1, true), C.wood, 0, 0.45, 0);
  for (const [r, h, y, c] of [[1.35, 1.7, 1.5, C.pine], [1.08, 1.5, 2.45, C.pine2], [0.76, 1.35, 3.35, C.pine]]) {
    P.put('t', new THREE.ConeGeometry(r, h, 7, 1, false), c, 0, y, 0, y); P.put('t', new THREE.ConeGeometry(r * 0.74, h * 0.72, 7, 1, true), C.bank, 0, y + h * 0.2, 0, y);
  }
  return mergeGeometries(P.k.get('t'));
}

// mine = { lot, id } → 그 땅은 이웃 집 대신 비워 둠(내 진짜 집 자리, 마당·차 길은 그대로) · 결과의 home = 집(길 쪽 틀)을 놓는 자리, homeYaw = 집이 길 쪽으로 돌아간 각
// owners = Map(땅 번호 → { house, nick }) 진짜 사람이 사는 집 (150) · 나머지 땅은 장식 집 · 결과의 posts = 우편함 자리(이름표)
export function* buildWinterVillage(scene, mine = null, owners = new Map()) {
  let home = null, homeYaw = 0;
  resetSnow(); const root = new THREE.Group(); root.name = 'winter-village'; scene.add(root);
  const P = new Pile(VSKIN, LOOK), rnd = seeded(5);
  const skin = VSKIN ? makeSkin() : null, mat = skin ? skin.mats.etc : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }), glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 }), fireMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const landMat = skin ? skin.mats.land : new THREE.MeshLambertMaterial({ vertexColors: true }), iceMat = skin ? skin.mats.ice : landMat;
  const mesh = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; o.matrixAutoUpdate = false; root.add(o); return o; };
  const farNight = { value: 0 }; // 밤 정도 0~1 (sky.js가 바꿈: 먼 광장 그림·지붕 열쇠)
  const kerb = []; // 🚗 찻길 옆에서 차만 막는 것 { x, z, r } (가로등·의자·돌담 — 걷는 사람은 그냥 지나감)
  const boxes = []; // 걷기 막는 곳 { x, z, rot, x0, x1, z0, z1 }

  const land = mesh(yield* terrain(), landMat); yield '땅';
  let ice; { // 얼음: 호수(둥근 결) + 바다
    const g = new THREE.CircleGeometry(LAKE_R + 0.9, 56).rotateX(-Math.PI / 2), n = g.attributes.position.count, a = [], c = new THREE.Color(), d = new THREE.Color(C.ice2);
    for (let i = 0; i < n; i++) { c.set(C.ice); if (i === 0) c.lerp(d, 0.9); else if (i % 7 < 2) c.lerp(d, 0.35); a.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); ice = mesh(g, iceMat, false); ice.position.y = LAKE_Y;
    const b = new THREE.CircleGeometry(700, 48).rotateX(-Math.PI / 2); b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: b.attributes.position.count }, () => new THREE.Color(C.bay).toArray()).flat(), 3)); const s = mesh(b, iceMat, false); s.position.y = BAY_Y;
    root.children.forEach((o) => o.updateMatrix());
    P.frame(0, LAKE_Y, 0); for (let i = 0; i < 9; i++) { const r = 4 + i * 1.9, a0 = rnd() * 6.28, w = 1.2 + rnd() * 2.2, x = (rnd() - 0.5) * 4, z = (rnd() - 0.5) * 4; P.put('civic', new THREE.RingGeometry(r, r + 0.07, 26, 1, a0, w).rotateX(-Math.PI / 2), C.bank, x, 0.02, z); } // 스케이트 자국
  }
  yield '얼음';

  // 집 (땅 틀: 앞줄 가운데 = 0,0)
  const cuts = [], smokes = [], posts = {}, lit = {}, fronts = {}, doors = {}, KIND = [['1-B', '1-A', '1-C'], ['2-B', '2-C', '2-A'], ['3-B', '3-A']];
  for (let i = 0; i < LOTS.length; i++) {
    const l = LOTS[i], k = 'h' + l.tier + (l.a < 0 ? 'w' : 'e'), cs = Math.cos(l.rot), sn = Math.sin(l.rot), W = l.w / 2 - 0.25, list = KIND[l.tier], own = mine?.lot === l.id, id = own ? mine.id : owners.get(l.id)?.house || list[i % list.length];
    const { box, rects, door, yaw } = readPlan(id), ox = -(box[0] - 0.4 + box[2] + 5.75) / 2, oz = -[4, 4.6, 5][l.tier] - box[3]; // 집+차고를 땅 가운데에
    P.frame(l.x, l.y, l.z, l.rot); const lot = P.at.clone(), at = lot.clone().multiply(new THREE.Matrix4().makeTranslation(ox, 0, oz)); if (own) { home = at; homeYaw = yaw; }
    const gl = () => (P.k.get('glow') || []).length, g0 = gl();
    const { smoke } = own ? {} : liteHouse(P, k, id, at, { seed: i + 1 }); if (smoke) smokes.push({ v: smoke, s: 1 }); lit[l.id] = [g0, gl()]; // 이 집 창·등 = glow 덩어리의 몇 번째부터 몇 번째
    P.at.copy(lot); { P.spill((box[0] + box[2]) / 2 + ox, 0, box[3] + oz + 1.3, 9, 0.75); P.light(door[0] + ox, 2.55, door[1] + oz + 0.2); }
    const gx = box[2] + GARAGE_DX + ox, gz = box[3] + oz + 0.1, dx = door[0] + ox, dz = door[1] + oz + 0.7; { const f = new THREE.Vector3(dx, 0, dz + 0.45).applyMatrix4(P.at); fronts[l.id] = [f.x, f.z]; const q = new THREE.Vector3(dx, 1.5, dz - 0.6).applyMatrix4(P.at); doors[l.id] = [q.x, q.y, q.z]; } // 현관문 앞
    for (const [x0, z0, x1, z1] of [...rects.map((q) => [q[0] - 0.2, q[1] - 0.2, q[2] + 0.2, q[3] + 0.2]), [gx - ox - 1.9, box[3] - 4.7, gx - ox + 1.9, box[3] + 0.1]]) boxes.push({ x: l.x, z: l.z, rot: l.rot, lot: l.id, x0: x0 + ox, x1: x1 + ox, z0: z0 + oz, z1: z1 + oz });
    P.box(k, 3.2, 0.05, -gz + 1, C.slush, gx, 0.03, gz / 2 + 0.4); P.box(k, 1.3, 0.05, -dz + 1, C.walk, dx, 0.03, dz / 2 + 0.4); // 차 길 · 문 길
    const wall = (a, b) => { if (b - a > 0.4) { P.box(k, b - a, 0.5, 0.3, C.stone, (a + b) / 2, 0.22, -0.1); P.box(k, b - a + 0.08, 0.14, 0.42, C.bank, (a + b) / 2, 0.53, -0.1); } }; // 앞 낮은 돌담
    const g = [[dx - 0.8, dx + 0.8], [gx - 1.8, gx + 1.8]]; wall(-W, g[0][0]); wall(g[0][1], g[1][0]); wall(g[1][1], W);
    for (const s of [-1, 1]) { P.box(k, 0.3, 0.5, l.depth * 0.7, C.stone, s * W * (l.tier ? 1 : 0.99), 0.22, -l.depth * 0.35 - 0.1); P.box(k, 0.42, 0.14, l.depth * 0.7, C.bank, s * W * (l.tier ? 1 : 0.99), 0.53, -l.depth * 0.35 - 0.1); }
    { const mx = gx - 2.15; posts[l.id] = new THREE.Vector3(mx, 1.95, -0.5).applyMatrix4(P.at); const c = [0xd8483f, 0x2f6fb5, 0xf2c14e, 0x4c8a68][i % 4]; P.box(k, 0.1, 1, 0.1, C.wood, mx, 0.5, -0.55); P.box(k, 0.32, 0.28, 0.5, c, mx, 1.08, -0.5); P.box(k, 0.36, 0.09, 0.54, C.bank, mx, 1.26, -0.5); } // 우편함
    if (i % 3 === 1 && gx - dx > 4.6) snowman(P, k, (gx + dx) / 2 - 0.4, -2.2, 0.2 - (i % 2) * 0.5, 0.85, i); // 마당 눈사람
    for (const [lx, rad] of [[gx, 2.1], [dx, 1.1]]) for (const zz of [0.2, 0.9]) cuts.push([l.x + lx * cs + zz * sn, l.z - lx * sn + zz * cs, rad]);
    yield '집';
  }
  // 계단 앞·쉼터·전망대로 들어가는 자리도 눈 둔덕을 비움
  for (const r of [35, 54.7, 65, 88, 98]) cuts.push([...pol(r, 0), 2.6]);
  cuts.push([PARKING.x + 5, PARKING.z, 3.9], [...pol(35, 103), 3.5], [5, 52, 4], [...pol(35, -113), 3], [...sledPath.at(-1), 2.4]);

  for (const s of Object.values(SHOPS)) { const k = Math.hypot(...s.front); cuts.push([(s.front[0] * 35.2) / k, (s.front[1] * 35.2) / k, 2.2]); } // 🛋️🏢 가게 문 앞

  // 🛣️ 길 + 횡단보도
  for (const [id, pts] of Object.entries(ROADS)) { sweep(P, id === 'plaza' && !VSKIN ? 'far' : 'road', id, pts, cuts); if (id === 't1' || id === 'e2') yield '길'; }
  crosswalk(P, 'road', 0, 0, -30, Math.PI / 2); crosswalk(P, 'road', 0, STEP_H, -60, Math.PI / 2); crosswalk(P, 'road', 0, STEP_H * 2, -93, Math.PI / 2); crosswalk(P, 'road', 0, 0, 46, 0); crosswalk(P, 'road', ...[pol(30, 103)].flatMap(([x, z]) => [x, 0, z]), -103 * Math.PI / 180 + Math.PI / 2);
  yield '길';

  // 층 경계 낮은 돌담
  for (const [r, lim, y] of [[55.6, 94, STEP_H], [89, 47, STEP_H * 2]]) { // 비탈 위 난간 돌담 (보도 바깥)
    const da = 3.2; for (let a = -lim; a < lim; a += da) { const m = a + da / 2, [x, z] = pol(r - 0.9, m); if (Math.abs(m) * r * 0.01745 < 3) continue; const n = nearRoad(x, z); if (n && n.d < 4.9) continue; P.frame(x, groundY(x, z), z, -m * Math.PI / 180); const L = r * da * 0.01745; for (let u = -L / 2; u <= L / 2 + 0.01; u += L / 8) kerb.push({ x: x + Math.cos(m * Math.PI / 180) * u, z: z + Math.sin(m * Math.PI / 180) * u, r: 0.28 }); P.box('civic', L, 0.7, 0.34, C.stone, 0, 0.2, 0); P.box('civic', L + 0.04, 0.15, 0.46, C.bank, 0, 0.6, 0); }
  }
  // 호수 둘레 의자
  for (const a of [-150, -100, -60, -20, 20, 60, 100, 150]) { const [x, z] = pol(25.2, a); for (const u of [-0.7, -0.35, 0, 0.35, 0.7]) kerb.push({ x: x + Math.cos(a * Math.PI / 180) * u, z: z + Math.sin(a * Math.PI / 180) * u, r: 0.35 }); P.frame(x, 0, z, -a * Math.PI / 180); P.box('civic', 1.8, 0.1, 0.55, C.wood2, 0, 0.5, 0); P.box('civic', 1.8, 0.5, 0.08, C.wood2, 0, 0.85, -0.28); if (skin) { P.put('civic', pillow(1.76, 0.09, 0.17), C.bank, 0, 1.14, -0.28); P.put('civic', pillow(0.75, 0.07, 0.4), C.bank, -0.48, 0.585, -0.02); } for (const s of [-0.7, 0.7]) P.box('civic', 0.1, 0.5, 0.5, C.iron, s, 0.25, 0); }
  yield* buildSpots(P, boxes, smokes); // 📍 꾸밀 곳 6군데 (spots.js)
  yield* buildShops(P, boxes, smokes); for (const o of [shopSigns(), shopKey(farNight)]) { o.matrixAutoUpdate = false; root.add(o); } // 🛋️🏢 가구점·부동산 (shops.js)
  if (skin) { yield '가게 안'; const rooms = shopRooms(P.rooms); skin.rooms(rooms); rooms.matrixAutoUpdate = false; root.add(rooms); } // 유리 너머 방 (그리기 1번)
  yield '꾸밈';

  // 🌉 마을 문 앞 돌다리 → 🏛️ 멀리 광장 (farPlaza.js)
  const farLamps = []; const pivot = farBridge(P, C, farLamps, boxes); let bar = null; root.add(farPlaza(farNight));
  // 먼 산 (안개 속)
  P.frame(0, 0, 0); for (let i = 0; i < 15; i++) { const a = 95 + i * 12.2, r = 390 + rnd() * 50, back = ISLE && Math.abs(a - 180) < 25 ? 60 : 0, [x, z] = pol(r + back, a), /* back = 새 광장 섬 그림이 넓어서 그 뒤 산만 더 뒤로 (안 그러면 섬 끝을 가림) */ h = 34 + rnd() * 38; P.put('far', new THREE.ConeGeometry(60 + rnd() * 34, h, 6), 0xcdd6ea, x, h / 2 - 5, z, rnd() * 3); }
  yield '광장';

  const at = [0]; for (const g of P.k.get('glow')) at.push(at.at(-1) + g.attributes.position.count); let glowGeo = null;
  if (skin) for (const g of P.k.get('road')) if (!g.attributes.aRd) g.setAttribute('aRd', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(-1), 4)); // 차선·횡단보도 = 종류 −1
  let road = null; const solid = []; for (const [k, gs] of P.k) { const g = mergeGeometries(gs); if (k === 'glow') glowGeo = g; gs.forEach((q) => q.dispose()); g.computeBoundingSphere(); mesh(g, k === 'glow' ? glowMat : k === 'flame' ? fireMat : k === 'road' && skin ? skin.mats.road : mat, k !== 'glow' && k !== 'flame' && k !== 'road', k !== 'glow' && k !== 'flame'); if (k === 'road') road = root.children.at(-1); else if (k !== 'glow' && k !== 'flame' && k !== 'bar') solid.push(root.children.at(-1)); if (k === 'bar') { bar = root.children.at(-1); bar.position.set(...pivot); bar.updateMatrix(); } yield '합치기'; }

  // 🌲 나무: 뒷산 숲 + 길가 빈 땅 (땅·길·계단·모이는 곳은 비움)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), groups = [[], [], [], []];
  const free = (x, z, pad) => { const n = nearRoad(x, z); if (n && n.d < 6.6 + pad) return false; for (const l of LOTS) { const dx = x - l.x, dz = z - l.z, c = Math.cos(l.rot), s = Math.sin(l.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < l.w / 2 + pad && lz < 1 + pad && lz > -l.depth - pad) return false; } if (Math.abs(x) < 4.5 && z < 0) return false; if (Math.hypot(x, z + 120) < 9 || Math.hypot(x, z) < 26 || z > shoreZ(x) - 7) return false; for (const s of [SPOTS.park, SPOTS.snack]) if (Math.hypot(x - s.x, z - s.z) < 8.5) return false; if (Math.hypot(x - SPOTS.snow.x, z - SPOTS.snow.z) < 13) return false; const q = SPOTS.sled, u = q.run * Math.PI / 180; return Math.hypot(x - q.x, z - q.z) > 17 && Math.hypot(x - q.x - Math.sin(u) * 24, z - q.z - Math.cos(u) * 24) > 11 && !sledPath.some((p) => Math.hypot(x - p[0], z - p[1]) < 2.6); };
  const tree = (x, z, s) => { Q.setFromAxisAngle(UP, rnd() * 6.28); M.compose(V.set(x, groundY(x, z) - 0.1, z), Q, Sc.set(s, s * (0.9 + rnd() * 0.3), s)); if (Math.hypot(x - PARKING.x - 1, z - PARKING.z) > 7 && !inShop(x, z, 2.2)) groups[(x > 0 ? 1 : 0) + (z > -60 ? 2 : 0)].push(M.clone()); }; // 주차장·가게 자리 나무만 뺌 (다른 나무 자리는 그대로)
  let made = 0; for (let i = 0; i < 6000 && made < 330; i++) { const a = -128 + rnd() * 256, r = (Math.abs(a) < 48 ? 124 : Math.abs(a) < 80 ? 104 : 74) + Math.pow(rnd(), 1.5) * 85, [x, z] = pol(r, a); if (free(x, z, 1)) { tree(x, z, 1.1 + rnd() * 1.1); made++; } }
  for (let i = 0, k = 0; i < 4000 && k < 60; i++) { const [x, z] = pol(36 + rnd() * 70, -140 + rnd() * 280); if (free(x, z, 0.3)) { tree(x, z, 0.75 + rnd() * 0.45); k++; } }
  const pg = pineGeo(); for (const list of groups) { const o = new THREE.InstancedMesh(pg, mat, list.length); list.forEach((m, i) => o.setMatrixAt(i, m)); o.name = 'vill-trees'; o.castShadow = true; o.receiveShadow = false; o.computeBoundingSphere(); root.add(o); solid.push(o); }
  yield '나무';

  // 🏮 가로등: 기둥·불 = 각각 한 번에 · 바닥 빛 = 더하기 그림 한 덩어리
  const lamps = [...farLamps]; for (const [id, pts] of Object.entries(ROADS)) { let side = 1; for (let i = 5; i < pts.length - 4; i += id === 'plaza' ? 10 : 11) { const a = pts[i - 1], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = pts[i][0] - ((b[1] - a[1]) / l) * 4.5 * side, z = pts[i][1] + ((b[0] - a[0]) / l) * 4.5 * side; side = -side; const n = nearRoad(x, z, id); if ((n && n.d < 5) || cuts.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2] + 0.8)) continue; lamps.push([x, pts[i][2] + ROAD.curb, z]); kerb.push({ x, z, r: 0.14 }); } }
  { const L = new Pile(); L.cyl('p', 0.06, 0.1, 3.7, C.iron, 0, 1.85, 0, 6); L.cyl('p', 0.42, 0.2, 0.12, C.iron, 0, 4.22, 0, 6); if (skin) L.put('p', cap(0.47, 0.34, 10), C.bank, 0, 4.29, 0); else L.put('p', new THREE.ConeGeometry(0.42, 0.3, 6), C.bank, 0, 4.4, 0); L.cyl('g', 0.22, 0.16, 0.45, 0xffe2a6, 0, 3.94, 0, 6);
    for (const [k, m] of [['p', mat], ['g', glowMat]]) { const o = new THREE.InstancedMesh(mergeGeometries(L.k.get(k)), m, lamps.length); lamps.forEach((p, i) => o.setMatrixAt(i, M.makeTranslation(...p))); o.castShadow = k === 'p'; o.computeBoundingSphere(); root.add(o); }
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [q, a] of [[0, 0.62], [0.25, 0.42], [0.55, 0.15], [0.8, 0.04], [1, 0]]) gr.addColorStop(q, `rgba(255,255,255,${a})`); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    const fire = [SPOTS.park.x + 3.4 * Math.cos(SPOTS.park.rot), 0, SPOTS.park.z - 3.4 * Math.sin(SPOTS.park.rot)];
    const quads = [...lamps, [...fire, 9, 1.1], ...P.pool].filter(([x, , z]) => !skin || !inBox(x, z)).map(([x, y, z, size = 8, k = 1]) => { const g = new THREE.PlaneGeometry(size, size, 2, 2).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(y + 0.05, groundY(p.getX(i), p.getZ(i)) + 0.1)); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => [1, 1, 1, k]).flat(), 4)); return g; }); // 세기 = 꼭짓점 투명도 (호박색을 섞음: 더하기로 하면 파란 눈 위에서 보라색이 됨)
    P.poolMesh = new THREE.Mesh(mergeGeometries(quads), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0xffcb88, vertexColors: true, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 })); P.poolMesh.name = 'vill-pool'; P.poolMesh.renderOrder = 2; root.add(P.poolMesh); }
  const spill = P.pool.slice(), dots = [...P.halo.map((v) => [v.x, v.z, 1]), ...lakeBulbs().map(([x, , z]) => [x, z, 0.28])], sp = [SPOTS.park.x + 3.4 * Math.cos(SPOTS.park.rot), 0, SPOTS.park.z - 3.4 * Math.sin(SPOTS.park.rot), 9, 1.1];
  const halo = halos([...lamps.map(([x, y, z]) => new THREE.Vector3(x, y + 3.94, z)), ...P.halo]); halo.name = 'vill-halo'; root.add(halo);
  yield '가로등';
  const smoke = chimneySmoke(smokes); root.add(smoke);
  // 🟡 접속한 사람 집만 창·등을 조금 더 밝게 (색만 고쳐 씀 → 그리기 그대로)
  const col = glowGeo.attributes.color, base = col.array.slice(); let was = '';
  const setLit = (list) => {
    const k = [...list].sort().join(); if (k === was) return; was = k; col.array.set(base);
    for (const id of list) if (lit[id]) brighten(col.array, at[lit[id][0]] * 3, at[lit[id][1]] * 3);
    col.needsUpdate = true;
  };
  const setBar = (t) => { bar.rotation.z = -1.38 * t * t * (3 - 2 * t); bar.updateMatrix(); bar.matrixWorldNeedsUpdate = true; }; // 🚧 다리 차단기: 0 내려짐 · 1 올라감
  const bake = skin ? (ren, alive, wait) => skin.bake(ren, { all: [land, ice, road, ...solid], ground: [land, ice, road], lamps: lamps.map(([x, , z]) => [x, z]), dots, pools: [...spill, sp] }, alive, wait) : async () => {}; // 🎨 표면 지도: 화면 그림판을 받은 뒤 한 번
  return { root, skin, mat, bake, bar: setBar, farNight, boxes, kerb, setLit, smoke, glow: glowMat, pool: P.poolMesh, halo, home, homeYaw, posts, fronts, doors, myLot: mine?.lot ?? null };
}

export function brighten(a, from = 0, to = a.length) { for (let i = from; i < to; i += 3) { a[i] = a[i] * 1.4 + 0.07; a[i + 1] = a[i + 1] * 1.36 + 0.045; a[i + 2] = a[i + 2] * 1.2; } } // 따뜻한 쪽으로 조금 밝게

/* 🌨️ 내리는 눈: 점 한 덩어리, 카메라 둘레 상자 안에서 돌고 돎 (움직임은 그래픽 카드가 계산) */
export function snowfall(n = 600) {
  const a = new Float32Array(n * 3), r = seeded(9); for (let i = 0; i < n * 3; i++) a[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: 'uniform float t,px;uniform vec3 cam;varying float k;void main(){vec3 B=vec3(44.,26.,44.);vec3 q=position*B+vec3(sin(t*.5+position.y*20.)*1.2,-t*(1.1+position.x*.8),cos(t*.4+position.x*20.)*1.2);q=mod(q-cam,B)-B*.5+cam;vec4 v=viewMatrix*vec4(q,1.);k=smoothstep(22.,12.,-v.z)*smoothstep(1.,3.,-v.z);gl_PointSize=px*(.8+position.z*.7)*34./max(1.,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.2,d)*.85*k);}' });
  const o = new THREE.Points(g, m); o.name = 'vill-snow'; o.frustumCulled = false; o.renderOrder = 5;
  o.tick = (t, cam, px) => { m.uniforms.t.value = t; m.uniforms.cam.value.copy(cam.position); m.uniforms.px.value = px; };
  return o;
}

/* 굴뚝 연기·수레 김 (s = 크기): 점 한 덩어리 (움직임은 그래픽 카드가 계산) */
export function chimneySmoke(list, per = 9) {
  const pos = [], ph = [], sz = []; list.forEach(({ v, s }, i) => { for (let j = 0; j < per; j++) { pos.push(v.x, v.y, v.z); sz.push(s); ph.push((j + (i * 0.37) % 1) / per); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1)); g.setAttribute('sz', new THREE.Float32BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 1 }, c: { value: new THREE.Color(1, 0.955, 0.95) } },
    vertexShader: 'attribute float ph,sz;uniform float t,px;varying float k;void main(){float l=fract(t*.07+ph);vec3 q=position+vec3(l*l*2.2+sin(t*.6+ph*20.)*.18*l,l*4.2,l*.7)*sz;vec4 v=viewMatrix*modelMatrix*vec4(q,1.);k=smoothstep(0.,.12,l)*(1.-l)*smoothstep(1.,4.,-v.z);gl_PointSize=min(90.*px,px*sz*(.45+l*1.5)*800./max(1.,-v.z));gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 c;varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.1,d)*.42*k);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; o.tint = (c) => m.uniforms.c.value.copy(c); o.tick = (t, px) => { m.uniforms.t.value = t; m.uniforms.px.value = px; };
  return o;
}
