// 🏘️ 언덕 마을 (home.md 8단계 — 12/20 사용자: 영화 '기생충'처럼 비싼 집은 위, 싼 집은 아래 + 멀리 우리 광장 + 차 타고 올라온 느낌)
// 목표 그림 docs/dev/ref/home/V-1~V-7 (V-6 배치도). 주소 ?village=1 (평지 마을 비교 = ?village=flat)
// 3층 계단 땅: 0 = 맨 아래 바닷가 골목(원룸) · 1 = 가운데 주택(투룸) · 2 = 맨 위 저택(쓰리룸) — 내 집은 집 크기 층에 (12/20 사용자 확정)
// 길: 맨 위 길 → 동쪽 굽은 길 → 가운데 길 → 서쪽 굽은 길 → 맨 아래 바닷가 길 → 돌다리 → 멀리 광장 (지그재그 = 차로 올라온 길)
// 좌표: 집 앞 = +z(바다 쪽·내리막) · 내 집 층 땅 높이 = 0. 노트북: 진짜 불빛 0개 · 마지막에 통째 합치기(finishVillage)
import * as THREE from 'three';
import { toon, rbox, lowTree, bush, COL } from './homeBuild.js';
import { HOUSE_PLANS } from './plans.js';
import { HOME_CARS, makeHomeCar } from './homeCars.js';
import { garageSpotRoad } from './homeGarage.js';
import { modernMansion, rowHouse, ROW_D } from './homeHouses.js'; // rowHouse = 운하 골목집
import { neighborHouse, driveway, roadBox, fence, mailbox, lamp, seeded, finishVillage, ROAD_W, WALK_W, GAP } from './homeVillage.js';

const H = 7; // 층 높이 (옹벽)
const BD = 27; // 층 하나 앞뒤 길이 (땅 + 길)
const EDGE = 1.4; // 찻길 앞 보도(옹벽 위)
const PAD = [4.5, 6, 11]; // 층별 땅 여유 (아래는 다닥다닥 · 위는 넓게)
const COUNT = [7, 5, 3]; // 층별 집 수 (가운데 = 내 땅이 될 수 있는 자리)
const TIER_PLANS = [['1-B', '1-C', '1-A'], ['2-A', '2-C', '2-B'], ['3-A', '3-B']];

/* 돌 벽 그림 (옹벽·계단·다리) — 한 장을 3m마다 되풀이 */
let STONE = null;
function stoneM() {
  if (STONE) return STONE;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#8c8270'; g.fillRect(0, 0, 256, 256);
  const r = seeded(11);
  for (let y = 0; y < 256; y += 32) {
    let x = -r() * 40;
    while (x < 256) {
      const w = 30 + r() * 44, c = (160 + r() * 40) | 0;
      g.fillStyle = `rgb(${c + 10},${c + 2},${c - 14})`;
      for (const ox of [0, -256, 256]) g.fillRect(x + ox + 2, y + 2, w - 4, 28);
      x += w;
    }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  STONE = toon(0xffffff, { map: t });
  return STONE;
}
// 상자 면마다 그림 크기를 m에 맞춤 (늘어나지 않게)
function boxUV(g, w, h, d, T = 3) {
  const uv = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, (uv.getX(k) * S[f][0]) / T, (uv.getY(k) * S[f][1]) / T); }
}
function sbox(p, w, h, d, m, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d); boxUV(g, w, h, d);
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.receiveShadow = true; p.add(mesh);
  return mesh;
}

/* 굽은 길 (3D 점 줄 → 찻길 판 + 양옆 돌벽(아래 땅까지) + 가드레일 + 가운데 점선) */
function ribbon(p, pts, { w = ROAD_W, base = -3, rail = true, dash = true } = {}) {
  const road = toon(0x5d636b), railM = toon(0xd9dde2, { side: THREE.DoubleSide }), line = toon(0xf4f1e6);
  const n = pts.length, L = [], R = [], len = [0];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const t = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
    const s = new THREE.Vector3(-t.y, 0, t.x).multiplyScalar(w / 2);
    L.push(pts[i].clone().add(s)); R.push(pts[i].clone().sub(s));
    if (i) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  const top = [], skirt = [], skirtUV = [], rl = [];
  const quad = (arr, A, B, C, D) => arr.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, A.x, A.y, A.z, C.x, C.y, C.z, D.x, D.y, D.z);
  for (let i = 0; i < n - 1; i++) {
    { // 윗면은 늘 위를 보게 (길 방향에 따라 감기는 순서가 뒤집혀 광장 길 아스팔트가 안 보였음)
      const A = L[i], B = R[i], C = R[i + 1], up = (B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z);
      if (up >= 0) quad(top, A, B, C, L[i + 1]); else quad(top, L[i + 1], C, B, A);
    }
    for (const [E, flip] of [[L, false], [R, true]]) {
      const A = E[i], B = E[i + 1], A0 = new THREE.Vector3(A.x, base, A.z), B0 = new THREE.Vector3(B.x, base, B.z);
      if (flip) quad(skirt, A, A0, B0, B); else quad(skirt, A, B, B0, A0);
      const u0 = len[i] / 3, u1 = len[i + 1] / 3;
      const uv = flip ? [u0, A.y / 3, u0, base / 3, u1, base / 3, u0, A.y / 3, u1, base / 3, u1, B.y / 3] : [u0, A.y / 3, u1, B.y / 3, u1, base / 3, u0, A.y / 3, u1, base / 3, u0, base / 3];
      skirtUV.push(...uv);
      if (rail) { const up = new THREE.Vector3(0, 0.55, 0); quad(rl, A.clone().add(up), B.clone().add(up), B.clone().add(up).setY(B.y + 0.25), A.clone().add(up).setY(A.y + 0.25)); }
    }
  }
  const mk = (arr, m, uv) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; p.add(mesh); return mesh;
  };
  mk(top, road); mk(skirt, stoneM(), skirtUV); if (rail) mk(rl, railM);
  if (dash) for (let d = 1.5; d < len[n - 1] - 1; d += 3) {
    let i = 0; while (len[i + 1] < d) i++;
    const f = (d - len[i]) / (len[i + 1] - len[i]), P = pts[i].clone().lerp(pts[i + 1], f);
    const m = rbox(p, 1.4, 0.02, 0.14, line, P.x, P.y + 0.02, P.z, 0.005); m.castShadow = false;
    m.rotation.y = -Math.atan2(pts[i + 1].z - pts[i].z, pts[i + 1].x - pts[i].x);
  }
  return { len: len[n - 1] };
}
// 굽은 길 점: 끝 (x0, 높이 ya, za) → 바깥(dir = +1 동쪽 / −1 서쪽)으로 반원 → (x0, yb, zb). 양 끝은 평평하게
function hairpin(x0, ya, za, yb, zb, dir, straight = 4) {
  const R = Math.abs(zb - za) / 2, zc = (za + zb) / 2, pts = [], N = 40;
  const seg = [];
  for (let i = 0; i <= 6; i++) seg.push([x0 + (dir * straight * i) / 6, za]);
  for (let i = 1; i < N; i++) { const a = (i / N) * Math.PI; seg.push([x0 + dir * (straight + Math.sin(a) * R), zc - Math.cos(a) * R * Math.sign(zb - za)]); }
  for (let i = 0; i <= 6; i++) seg.push([x0 + (dir * straight * (6 - i)) / 6, zb]);
  const ease = (t) => t * t * (3 - 2 * t);
  for (let i = 0; i < seg.length; i++) { const t = i / (seg.length - 1); pts.push(new THREE.Vector3(seg[i][0], ya + (yb - ya) * ease(t), seg[i][1])); }
  return { pts, R, zc };
}

/* 계단 (옹벽 앞, x 방향으로 오름): (x0, yLow) → x0 + dir·run, yHigh · z = 벽 앞 띠 */
function stairs(p, x0, yLow, yHigh, z, dir, strings) {
  const S = stoneM(), rise = 0.2, run = 0.32, n = Math.round((yHigh - yLow) / rise), dw = 1.7;
  for (let i = 0; i < n; i++) { const hh = (i + 1) * rise; sbox(p, run, hh, dw, S, x0 + dir * (i + 0.5) * run, yLow + hh / 2, z); }
  // 바깥 난간 (비스듬한 쇠 막대 + 기둥)
  const iron = toon(0x3d4652), RUN = n * run, ang = Math.atan2(yHigh - yLow, RUN);
  const bar = rbox(p, Math.hypot(RUN, yHigh - yLow), 0.06, 0.06, iron, x0 + (dir * RUN) / 2, (yLow + yHigh) / 2 + 0.95, z + dw / 2 - 0.08, 0.01);
  bar.rotation.z = dir * ang;
  for (let i = 0; i <= 4; i++) { const t = i / 4; rbox(p, 0.06, 0.95, 0.06, iron, x0 + dir * RUN * t, yLow + (yHigh - yLow) * t + 0.47 + 0.2, z + dw / 2 - 0.08, 0.01); }
  // 💡 난간 위 줄전구 (기둥마다 작은 쇠 막대에 걸어 기둥 사이로 처짐)
  if (strings) for (let i = 0; i <= 4; i++) {
    const t = i / 4, x = x0 + dir * RUN * t, y = yLow + (yHigh - yLow) * t + 2.05, zz = z + dw / 2 - 0.08;
    rbox(p, 0.04, 0.95, 0.04, iron, x, y - 0.4, zz, 0);
    if (i < 4) strings.push([x, y, zz, x + (dir * RUN) / 4, y + (yHigh - yLow) / 4, zz, 0.28]);
  }
  return RUN;
}

/* 🌴 나무 종류 (그림 V-1·V-5·V-7): 야자수 · 우산 소나무 · 사이프러스 · 옹벽 덩굴 덩이 */
const smooth01 = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function palm(p, x, z, s = 1, seed = 1) {
  const r = seeded(seed), g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = r() * 6.28; p.add(g);
  const lean = 0.12 + r() * 0.12, Ht = 4.2;
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, Ht, 7), toon(0x9a7b55, { flatShading: true })); tr.rotation.z = lean; tr.position.set(-Math.sin(lean) * Ht / 2, Math.cos(lean) * Ht / 2, 0); g.add(tr);
  const top = new THREE.Vector3(-Math.sin(lean) * Ht, Math.cos(lean) * Ht, 0), lm = toon(0x4f9a48, { flatShading: true });
  for (let i = 0; i < 8; i++) {
    const lg = new THREE.Group(); lg.position.copy(top); lg.rotation.y = (i / 8) * Math.PI * 2 + r() * 0.3; g.add(lg);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.5), lm); leaf.position.set(1.0, -0.25, 0); leaf.rotation.z = -0.45 - r() * 0.2; lg.add(leaf);
  }
  return g;
}
function umbrellaPine(p, x, z, s = 1, seed = 1) {
  const r = seeded(seed), g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.4, 7), toon(COL.trunk)); tr.position.y = 1.7; tr.rotation.z = (r() - 0.5) * 0.2; g.add(tr);
  const lm = toon(0x4e7f3f, { flatShading: true });
  for (const [bx, by, sx] of [[0, 3.6, 1.9], [0.9, 3.35, 1.1], [-0.9, 3.4, 1.2]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), lm); b.scale.set(sx, 0.5, sx * 0.85); b.position.set(bx, by, (r() - 0.5) * 0.6); g.add(b); }
  return g;
}
function cypress(p, x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g);
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.6, 7), toon(0x3f6e3a, { flatShading: true })); c.position.y = 2.2; g.add(c);
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 0), toon(0x3f6e3a, { flatShading: true })); b.position.y = 0.75; b.scale.y = 1.4; g.add(b);
  return g;
}
const VINE = [0x5f9a4a, 0x6fb35a, 0x4f8a42, 0x7cb85a];
function vineClump(p, x, y, z, r, drop) {
  const n = 3 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), toon(VINE[(r() * 4) | 0], { flatShading: true }));
    const sz = 0.35 + r() * 0.55; b.scale.set(sz * 1.3, sz, sz * 0.35);
    b.position.set(x + (r() - 0.5) * 1.6, y - r() * drop, z); b.rotation.z = r() * 3; p.add(b);
  }
}

/* 멀리 보이는 우리 광장 (겉모습만): 유리 본관 · 벽돌 건물 + 시계탑 · 둥근 분수 · 탁구대 · 나무 다리 */
function distantPlaza(p, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const pave = toon(0xe9dcc4), white = toon(0xf6f3ea), brick = toon(0xb3624a), glass = toon(0x9fd0e6), dark = toon(0x5b4a44);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.12, 40), pave); disc.position.y = 0.04; disc.receiveShadow = true; g.add(disc);
  // 분수
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 28), white); ring.position.y = 0.35; g.add(ring);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.1, 28), toon(0x7cc6e6)); water.position.y = 0.68; g.add(water);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.8, 12), white); col.position.y = 1.4; g.add(col);
  const spray = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.6, 14), toon(0xd8f1fb)); spray.position.y = 3.3; g.add(spray);
  // 탁구대 3개 (파랑 + 흰 줄)
  for (const [tx, tz] of [[-8, 6], [-4, 9], [7, 7]]) {
    rbox(g, 2.7, 0.08, 1.5, toon(0x2f6fb5), tx, 0.78, tz, 0.01); rbox(g, 2.7, 0.01, 0.04, white, tx, 0.83, tz, 0); rbox(g, 0.04, 0.16, 1.6, white, tx, 0.9, tz, 0);
    for (const sx of [-1, 1]) rbox(g, 0.08, 0.74, 1.2, toon(0x333333), tx + sx * 1.0, 0.37, tz, 0.01);
  }
  // 유리 본관 (뒤) — 흰 기둥 줄
  rbox(g, 30, 11, 13, glass, -4, 5.5, -24, 0.05); rbox(g, 31, 0.6, 14, white, -4, 11.2, -24, 0.05);
  for (let i = 0; i <= 10; i++) rbox(g, 0.35, 11, 0.4, white, -19 + i * 3, 5.5, -17.4, 0.01);
  for (const yy of [3.7, 7.4]) rbox(g, 30, 0.3, 0.4, white, -4, yy, -17.4, 0.01);
  // 벽돌 건물 + 시계탑 (오른쪽)
  rbox(g, 20, 8, 11, brick, 20, 4, -12, 0.05); rbox(g, 21, 0.5, 12, white, 20, 8.1, -12, 0.05);
  for (let i = 0; i < 6; i++) for (const yy of [2.5, 5.6]) rbox(g, 1.3, 1.6, 0.1, glass, 12.5 + i * 3, yy, -6.45, 0.01);
  rbox(g, 4.4, 20, 4.4, brick, 9, 10, -8, 0.05); rbox(g, 5, 0.5, 5, white, 9, 17.2, -8, 0.05);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 4.5, 4), dark); roof.rotation.y = Math.PI / 4; roof.position.set(9, 22.3, -8); g.add(roof);
  for (const [fx, fz, ry] of [[0, 2.24, 0], [2.24, 0, Math.PI / 2], [0, -2.24, 0], [-2.24, 0, Math.PI / 2]]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), white); face.position.set(9 + fx, 15, -8 + fz); face.rotation.y = ry; if (fz < 0 || fx < 0) face.rotation.y += Math.PI; g.add(face);
  }
  // 나무·가로등 둘레 + 바다 쪽 나무 잔교
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; lowTree(g, Math.cos(a) * 19, Math.sin(a) * 19 + 2, 1.9, 300 + i); }
  for (let i = 0; i < 6; i++) rbox(g, 3, 0.3, 2.4, toon(0x9a6b45), -2, 0.1, 18 + i * 3, 0.02);
  return g;
}

/* kit = 내 집(차고 포함) · myPlan = 내 집 계획 id */
export function buildHillVillage(kit, myPlan) {
  const root = new THREE.Group(); root.name = 'village-hill';
  let canalSpot = null;
  const wins = [], pools = [], strings = [], glows = []; // 💡 줄전구 · 밤 바닥 빛 (④ 밤 골목)
  const r = seeded(17);
  const S = stoneM(), grassM = toon(0x9fcf7c), walk = toon(0xd8d2c6), road = toon(0x5d636b), line = toon(0xf4f1e6), white = toon(0xfbf7ee), curb = toon(0xc9c2b4), hedge = toon(0x4f8f45), paveM = toon(0xcdbfa5);
  const my = HOUSE_PLANS.find((p) => p.id === myPlan) || HOUSE_PLANS[0];
  const ti = Math.max(0, Math.min(2, (my.size || 1) - 1)); // 내 층
  const mine = roadBox(kit); // 마을은 길 쪽 틀(길 = +z)로 짓고 끝에 돌림
  const cx = (mine.min.x + mine.max.x) / 2;
  const front = mine.max.z + GAP;
  const T = [0, 1, 2].map((k) => {
    const d = k - ti, y = d * H, f = front - d * BD;
    return { k, y, front: f, zr: f + WALK_W + ROAD_W / 2, edge: f + WALK_W + ROAD_W + EDGE };
  });
  const yBase = T[0].y - 3, sea = T[0].y - 1.3;

  // 1) 이웃 집 먼저 지어 크기 재기 → 층마다 땅 폭
  let hk = 0;
  const built = T.map((t) => {
    const n = COUNT[t.k], list = [];
    for (let i = 0; i < n; i++) {
      const slot = i - (n - 1) / 2;
      if (t.k === ti && slot === 0) { list.push(null); continue; } // 내 땅
      if (t.k === 2) { hk++; list.push(modernMansion(wins, hk * 17 + 5)); continue; } // 맨 위 = 유리 현대 저택
      const plans = TIER_PLANS[t.k].filter((id) => id !== myPlan);
      const plan = HOUSE_PLANS.find((p) => p.id === plans[hk % plans.length]);
      const car = HOME_CARS[(hk * 3 + 1) % HOME_CARS.length].id;
      hk++;
      list.push(neighborHouse(plan, car, wins, hk * 31 + 3));
    }
    let maxW = t.k === ti ? mine.max.x - mine.min.x : t.k === 0 ? 11 : 0;
    for (const h of list) if (h) maxW = Math.max(maxW, h.box.max.x - h.box.min.x);
    return { list, lw: maxW + PAD[t.k] };
  });
  const span = Math.max(...built.map((b, k) => b.lw * COUNT[k])) + 6;
  const W = cx - span / 2, E = cx + span / 2;

  // 2-0) 계단 자리 먼저 (구불한 옹벽은 계단 둘레에선 곧게) · 옹벽 구불(bulge): 층 1·2 앞 옹벽이 아래층 쪽으로 0~BMAX m 불룩
  const RISE = 0.2, RUNW = 0.32, BMAX = 2.6;
  const stairPlan = [];
  for (const k of [1, 2]) for (const [fx, dir] of [[-0.3, 1], [0.3, -1]]) {
    const x0 = cx + span * fx + (k === 2 ? 8 : -6) * dir, RUN = Math.round(H / RISE) * RUNW;
    stairPlan.push({ k, x0, dir, a: Math.min(x0, x0 + dir * RUN), b: Math.max(x0, x0 + dir * RUN) });
  }
  const bulge = (k, x) => {
    if (k === 0) return 0;
    let v = (0.55 + 0.27 * Math.sin(x * 0.13 + k * 2.1) + 0.2 * Math.sin(x * 0.051 + k * 0.7)) * BMAX;
    for (const st of stairPlan) if (st.k === k) v *= smooth01((Math.max(st.a - 1.5 - x, x - st.b - 1.5, 0)) / 5);
    return v * smooth01((x - W) / 6) * smooth01((E - x) / 6);
  };

  // 2) 층 땅 (구불한 판을 위로 밀어 올린 돌 덩어리 — 윗면 잔디) + 옹벽 위 난간 · 찻길 · 보도
  const tiers = T.map((t) => { const g = new THREE.Group(); g.position.y = t.y; root.add(g); return g; });
  const stairX = []; // 층마다 계단 자리 (난간 틈)
  const stairFoot = [[], [], []]; // 층마다 계단 아래 끝 x (골목집 줄은 그 자리를 골목으로 비움)
  for (const t of T) {
    const z0 = t.edge - BD, z1 = t.edge, top = t.y - 0.06;
    {
      const sh = new THREE.Shape(); sh.moveTo(W, -z0); sh.lineTo(E, -z0);
      for (let x = E; x >= W - 0.01; x -= 1) sh.lineTo(x, -(z1 + bulge(t.k, x)));
      sh.lineTo(W, -z0);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: top - yBase, bevelEnabled: false });
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      geo.rotateX(-Math.PI / 2); geo.translate(0, yBase, 0);
      const blk = new THREE.Mesh(geo, [t.k === 0 ? paveM : grassM, S]); blk.receiveShadow = true; root.add(blk);
    }
    const g = tiers[t.k];
    rbox(g, span, 0.06, ROAD_W, road, cx, -0.03, t.zr, 0.01);
    for (let x = W + 1.5; x < E - 1; x += 3) rbox(g, 1.4, 0.02, 0.14, line, x, 0.01, t.zr, 0.005);
    rbox(g, span, 0.1, WALK_W, walk, cx, 0, t.front + WALK_W / 2, 0.01);
    rbox(g, span, 0.1, EDGE, walk, cx, 0, t.edge - EDGE / 2, 0.01);
    for (const z of [t.front + WALK_W, t.edge - EDGE]) rbox(g, span, 0.14, 0.14, curb, cx, 0.02, z, 0.01);
  }
  // 계단: 층 k(1·2)의 옹벽 앞 (아래층 땅 뒤쪽 띠) — 두 군데 (2-0에서 정한 자리)
  for (const st of stairPlan) {
    const t = T[st.k], lower = T[st.k - 1];
    const RUN = stairs(root, st.x0, lower.y - 0.06, t.y, t.edge + 0.85, st.dir, strings);
    (stairX[st.k] ||= []).push(st.x0 + st.dir * RUN); stairFoot[st.k - 1].push(st.x0);
  }
  // 옹벽 위 낮은 돌 난간 (계단 꼭대기 자리는 비움) · 맨 아래는 바닷가 쇠 울타리
  for (const t of T) {
    const g = tiers[t.k], gaps = (stairX[t.k] || []).map((x) => [x - 1.2, x + 1.2]).sort((a, b) => a[0] - b[0]);
    let x = W;
    for (const [a, b] of [...gaps, [E, E]]) {
      if (a - x > 0.3) {
        if (t.k === 0) { fence(g, [x, t.edge - 0.15], [a, t.edge - 0.15], toon(0x3d4652)); }
        else for (let u = x; u < a - 0.05; u += 1.2) { // 구불한 옹벽 따라 조각조각
          const u1 = Math.min(a, u + 1.2), za = t.edge + bulge(t.k, u) - 0.2, zb = t.edge + bulge(t.k, u1) - 0.2;
          const m = sbox(g, Math.hypot(u1 - u, zb - za) + 0.06, 0.6, 0.4, S, (u + u1) / 2, 0.3, (za + zb) / 2); m.rotation.y = -Math.atan2(zb - za, u1 - u);
        }
      }
      x = b;
    }
  }

  // 3) 집·땅 꾸미기 (층마다 다르게: 위 = 생울타리·수영장 · 가운데 = 하얀 울타리·텃밭 · 아래 = 화분·빨랫줄)
  for (const t of T) {
    const g = tiers[t.k], { list, lw } = built[t.k], n = COUNT[t.k];
    const prevRight = [];
    for (let i = 0; i < n; i++) {
      let slot = i - (n - 1) / 2, x = cx + slot * lw, xl = x - lw / 2 + 0.2, xr = x + lw / 2 - 0.2, zB = t.edge - BD + 0.3, zF = t.front;
      const h = list[i];
      let hb; // 집 상자 (층 좌표)
      if (h) {
        const hx = (h.box.min.x + h.box.max.x) / 2;
        const shift = t.k === 0 ? (i % 2 ? 1 : -1) * Math.min(1.8, (lw - (h.box.max.x - h.box.min.x)) / 2 - 0.6) : 0; // 아래 층: 집을 한쪽으로 → 반대쪽 마당 넓게 (꾸미기 자리)
        h.g.position.set(x - hx + shift, 0, zF - GAP - h.box.max.z); g.add(h.g);
        hb = h.box.clone().translate(h.g.position);
      } else { driveway(g, kit, zF); hb = mine.clone(); }
      const rr = seeded(t.k * 50 + i * 7 + 3);
      if (t.k === 1) { let mb = 0; for (let u = xl; u <= xr; u += 1) mb = Math.max(mb, bulge(2, u)); zB = Math.min(zB + mb + 0.3, hb.min.z - 0.8); } // 위 옹벽 불룩한 만큼 뒤 울타리 앞으로
      const backGap = hb.min.z - zB, treeZ = () => zB + backGap * (0.35 + rr() * 0.3); // 나무 = 뒤 울타리와 집 사이 (내 땅엔 안 심음 — 3인칭 카메라 가림)
      if (t.k === 2) {
        for (const xx of [xl, xr]) rbox(g, 0.7, 0.95, zF - zB - 0.6, hedge, xx, 0.47, (zF + zB) / 2 - 0.3, 0.12);
        rbox(g, lw - 0.4, 0.95, 0.7, hedge, x, 0.47, zB + 0.4, 0.12);
        // 수영장: 집 옆 빈 곳이 넓은 쪽
        const fl = hb.min.x - xl, fr = xr - hb.max.x;
        const side = fr > fl ? 1 : -1, free = Math.max(fl, fr);
        if (free > 4.4) {
          const pw = Math.min(4.2, free - 1.2), pd = Math.min(8, hb.max.z - hb.min.z - 1), px = side > 0 ? hb.max.x + free / 2 : hb.min.x - free / 2, pz = (hb.min.z + hb.max.z) / 2;
          rbox(g, pw + 0.8, 0.14, pd + 0.8, white, px, 0.05, pz, 0.03);
          rbox(g, pw, 0.06, pd, toon(0x56c3e6), px, 0.13, pz, 0.01);
          glows.push([px, t.y + 0.2, pz, pw + 1.6, pd + 1.6, 0x5fd8ff]); // 🌙 밤 = 물속 조명처럼 파랗게
          for (let j = 0; j < 2; j++) rbox(g, 0.7, 0.2, 1.8, white, px - side * (pw / 2 + 0.2) + side * 0, 0.2, pz - pd / 2 + 1.4 + j * 2.2, 0.05);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), toon(0x8a5a36)); pole.position.set(px + side * (pw / 2 + 0.5), 1.1, pz + pd / 2 - 0.6); g.add(pole);
          const umb = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.5, 10), toon(0xf6efe0)); umb.position.set(pole.position.x, 2.3, pole.position.z); g.add(umb);
        }
        if (h && backGap > 1.8) for (let j = 0; j < 3; j++) lowTree(g, xl + 2 + j * ((lw - 4) / 2) + (rr() - 0.5), treeZ(), 1.3 + rr() * 0.4, t.k * 9 + i * 3 + j);
        // 저택 앞 모서리 사이프러스 · 뒤 모서리 야자수 (그림 V-5)
        for (const xx of [xl + 0.9, xr - 0.9]) { cypress(g, xx, zF - 0.9, 0.9 + rr() * 0.3); glows.push([xx, t.y + 0.08, zF - 0.9, 3.2, 3.2, 0xffd08a]); } // 나무 밑 정원 조명
        if (h) palm(g, rr() < 0.5 ? xl + 1.6 : xr - 1.6, Math.min(hb.min.z - 1, zB + 2), 0.9 + rr() * 0.3, t.k * 31 + i);
      } else if (t.k === 1) {
        fence(g, [xl, zF - 0.3], [xl, zB], white); fence(g, [xr, zF - 0.3], [xr, zB], white); fence(g, [xl, zB], [xr, zB], white);
        // 텃밭: 넓은 쪽 옆
        const fl = hb.min.x - xl, fr = xr - hb.max.x, side = fr > fl ? 1 : -1, free = Math.max(fl, fr);
        if (free > 2.4) {
          const bx = side > 0 ? hb.max.x + free / 2 : hb.min.x - free / 2;
          for (let j = 0; j < 3; j++) {
            const bz = hb.min.z + 1 + j * 1.6;
            rbox(g, Math.min(2.4, free - 0.6), 0.25, 1.0, toon(0x8a5a36), bx, 0.12, bz, 0.03);
            for (let q = -1; q <= 1; q++) bush(g, bx + q * 0.6, bz, 0.55, j % 2 ? COL.leaf : 0x7cb85a);
          }
        }
        if (h && backGap > 1.6) for (let j = 0; j < 3; j++) lowTree(g, xl + 1.6 + j * ((lw - 3.2) / 2) + (rr() - 0.5), treeZ(), 1.0 + rr() * 0.35, t.k * 9 + i * 3 + j);
        if (h) mailbox(g, x - 3.6, zF - 0.35, [0xe7c35a, 0x7fb5a8, 0xd98c7a, 0x8fb0de][i % 4]);
      } else {
        // 아래 원룸 층 (12/20 사용자: 이웃 = 원룸): 이웃 땅 양옆 낮은 회반죽 담 + 우편함 · 내 땅은 울타리 없음 · 문 앞 화분
        // 🌱 땅 꾸미기 (12/20 사용자: 원룸 이웃 땅이 휑함): 뒤뜰·옆 마당 잔디 + 땅마다 하나씩(텃밭 / 벤치·파라솔 / 빨래 건조대 / 작은 나무)
        {
          const lawnM = toon(i % 2 ? 0x9fcf7c : 0x93c56f), fl = hb.min.x - xl, fr = xr - hb.max.x, side = fr > fl ? 1 : -1, free = Math.max(fl, fr);
          const lawn = (x0, x1, z0, z1) => { if (x1 - x0 > 0.6 && z1 - z0 > 0.6) { const m = rbox(g, x1 - x0, 0.06, z1 - z0, lawnM, (x0 + x1) / 2, 0.0, (z0 + z1) / 2, 0.02); m.castShadow = false; } }; // 윗면 0.03 (차 길 0.015·보도 0.05와 안 겹침)
          lawn(xl + 0.2, xr - 0.2, zB + 0.2, hb.min.z - 0.3);
          const sx0 = side > 0 ? hb.max.x + 0.3 : xl + 0.35, sx1 = side > 0 ? xr - 0.35 : hb.min.x - 0.3;
          lawn(sx0, sx1, hb.min.z - 0.3, zF - 1.3);
          if (h && free > 2.2) {
            const bx = (sx0 + sx1) / 2, bz = (hb.min.z + zF) / 2 - 0.6, kind = (i + ti) % 4, wd = toon(0x8a5a36);
            if (kind === 0) for (let j = 0; j < 2; j++) { // 텃밭 상자
              const zz = bz - 0.9 + j * 1.6; rbox(g, Math.min(2.2, free - 0.8), 0.25, 1.0, wd, bx, 0.12, zz, 0.03);
              for (let q = -1; q <= 1; q++) bush(g, bx + q * 0.55, zz, 0.5, j ? COL.leaf : 0x7cb85a);
            } else if (kind === 1) { // 벤치 + 파라솔 + 화분
              rbox(g, 1.5, 0.1, 0.5, wd, bx, 0.45, bz, 0.03); rbox(g, 1.5, 0.45, 0.08, wd, bx, 0.75, bz - 0.24, 0.03);
              for (const dx of [-0.6, 0.6]) rbox(g, 0.08, 0.42, 0.42, toon(0x3d4652), bx + dx, 0.21, bz, 0.01);
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), wd); pole.position.set(bx + 1.1, 1.1, bz + 0.6); g.add(pole);
              const umb = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.45, 10), toon([0xe0614f, 0x4f8fc0, 0xf2c94c][i % 3])); umb.position.set(bx + 1.1, 2.25, bz + 0.6); g.add(umb);
            } else if (kind === 2) { // 빨래 건조대
              const iron2 = toon(0x9aa0a6), cols = [0xffffff, 0x7fa8de, 0xf2c7c0, 0xf3e2b0, 0x9fd3b0];
              for (const dx of [-0.9, 0.9]) rbox(g, 0.05, 1.5, 0.05, iron2, bx + dx, 0.75, bz, 0.01);
              rbox(g, 1.8, 0.03, 0.03, iron2, bx, 1.5, bz, 0);
              for (let c = -0.7; c < 0.75; c += 0.35) rbox(g, 0.3, 0.4 + rr() * 0.25, 0.02, toon(cols[(rr() * cols.length) | 0], { side: THREE.DoubleSide }), bx + c, 1.25, bz, 0);
            } else { lowTree(g, bx, bz - 0.4, 1.1 + rr() * 0.3, 600 + i); bush(g, bx + 0.9, bz + 1.0, 0.6, 0xd96a7a); }
          }
          if (h && hb.min.z - zB > 2.2) lowTree(g, side > 0 ? xl + 1.2 : xr - 1.2, (zB + hb.min.z) / 2, 1.0 + rr() * 0.3, 620 + i); // 뒤뜰 나무 (내 땅엔 안 심음 — 3인칭 카메라)
        }
        if (h) {
          const wallM = toon([0xeadcc0, 0xe3c07a, 0xd99a8a, 0xb9c4a0][i % 4]);
          for (const xx of [xl, xr]) rbox(g, 0.3, 0.7, zF - 0.3 - (hb.min.z - 0.5), wallM, xx, 0.35, (zF - 0.3 + hb.min.z - 0.5) / 2, 0.04);
          mailbox(g, x + (hb.max.x - hb.min.x) * 0.25, zF - 0.35, [0xe7c35a, 0x7fb5a8, 0xd98c7a, 0x8fb0de][i % 4]);
        }
        for (let j = 0; j < 3; j++) {
          const px = hb.min.x + 0.5 + rr() * (hb.max.x - hb.min.x - 1), pz = zF - 0.7 - rr() * 1.2;
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 10), toon(0xc66b3d)); pot.position.set(px, 0.18, pz); g.add(pot);
          bush(g, px, pz, 0.45, rr() < 0.5 ? COL.leaf : 0xd96a7a);
        }
      }
    }
    // 3-b) 💡 맨 아래 길 줄전구 (그림 V-2): 바닷가 쪽 기둥 ↔ 집 쪽 보도 기둥을 찻길 위로 지그재그 (12/20 사용자: 길가 줄 = 원룸 이웃이라 기둥끼리)
    if (t.k === 0) {
      const zP = t.edge - 0.35, zH = t.front + 0.35, wood = toon(0x6b4a30), myGap = ti === 0 ? lw / 2 + 5 : -1;
      const post = (x, z) => { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.8, 6), wood); pole.position.set(x, 2.4, z); pole.castShadow = true; g.add(pole); };
      let prev = null;
      for (let x = W + 6, k = 0; x < E - 6; x += 7, k++) {
        if (Math.abs(x - cx) < myGap) { prev = null; continue; } // 내 땅 앞 (3인칭 카메라 가림)
        const z = k % 2 ? zH : zP; post(x, z);
        if (prev) strings.push([prev[0], t.y + 4.7, prev[1], x, t.y + 4.7, z, 1.0]);
        prev = [x, z];
      }
    }
    // 층 끝 남는 땅: 나무·덤불
    const used = n * lw / 2;
    for (const sx of [-1, 1]) for (let j = 0; j < Math.floor((span / 2 - used) / 3.5); j++) lowTree(g, cx + sx * (used + 2 + j * 3.5), t.edge - BD + 4 + r() * 8, 1.3 + r() * 0.6, 500 + t.k * 40 + j * 2 + (sx > 0 ? 1 : 0));
    // 가로등: 찻길 앞 보도 (옹벽 쪽)
    for (let x = W + 8; x < E - 4; x += 16) lamp(g, x, t.edge - EDGE / 2, pools, t.y);
  }

  // 3-c) 🌿 옹벽 덩굴 · 벽 밑 덤불 · 옹벽 위 풀섶 (그림 V-1·V-3) — 작은 덩이들을 많이, 마지막에 통째 합침
  {
    const rv = seeded(123);
    const nearStair = (k, x) => stairPlan.some((st) => st.k === k && x > st.a - 1.2 && x < st.b + 1.2);
    for (const k of [1, 2]) {
      const t = T[k], lowG = tiers[k - 1];
      const myHalf = built[ti].lw / 2 + 1;
      for (let x = W + 1.5; x < E - 1.5; x += 1.3 + rv() * 0.8) {
        const zf = t.edge + bulge(k, x);
        if (k === ti + 1 && Math.abs(x - cx) < myHalf) { rv(); rv(); rv(); continue; } // 내 땅 바로 뒤 옹벽은 비움 (3인칭 카메라 가림)
        if (!nearStair(k, x) && rv() < 0.62) vineClump(root, x, t.y - 0.05, zf + 0.12, rv, 1.5 + rv() * 3.5); // 위에서 늘어진 덩굴
        if (rv() < 0.25) vineClump(tiers[k], x, 0.75, zf - 0.15, rv, 0.3); // 난간 위로 넘친 풀섶
        if (!nearStair(k, x) && rv() < 0.5) bush(lowG, x, zf + 0.6, 0.8 + rv() * 0.5, rv() < 0.5 ? COL.leaf : COL.leaf2); // 벽 밑 덤불
        if (bulge(k, x) > 1.4 && rv() < 0.18) cypress(tiers[k], x, zf - 0.9, 0.8 + rv() * 0.3); // 불룩한 자리(옹벽 위 풀밭)에 나무
      }
    }
    // 바닷가 옹벽에도 드문드문
    for (let x = W + 3; x < E - 3; x += 4 + rv() * 5) vineClump(root, x, T[0].y - 0.2, T[0].edge + 0.1, rv, 1.0);
  }

  // 4) 지그재그 길: 맨 위 → 동쪽 굽은 길 → 가운데 → 서쪽 굽은 길 → 맨 아래
  const hp1 = hairpin(E, T[2].y, T[2].zr, T[1].y, T[1].zr, 1);
  const hp0 = hairpin(W, T[1].y, T[1].zr, T[0].y, T[0].zr, -1);
  for (const [hp, x, dir, lo] of [[hp1, E, 1, T[1]], [hp0, W, -1, T[0]]]) {
    ribbon(root, hp.pts, { base: yBase });
    // 굽은 길 안쪽 바위 언덕 (반원 기둥) + 바깥 밑 땅
    const rIn = hp.R - ROAD_W / 2 - 0.3, hTop = lo.y + H * 0.5;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rIn, rIn + 1.2, hTop - yBase, 28, 1, false, dir > 0 ? 0 : Math.PI, Math.PI), S);
    cyl.position.set(x + dir * 4, (hTop + yBase) / 2, hp.zc); cyl.receiveShadow = true; root.add(cyl);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(rIn, 28, dir > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), grassM); cap.rotation.x = -Math.PI / 2; cap.position.set(x + dir * 4, hTop, hp.zc); root.add(cap);
    sbox(root, 4.2, hTop - yBase, rIn * 2, [S, S, grassM, S, S, S], x + dir * 2, (hTop + yBase) / 2, hp.zc);
    for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI, rr2 = rIn * 0.55; (j % 2 ? umbrellaPine : lowTree)(root, x + dir * (4 + Math.sin(a) * rr2), hp.zc - Math.cos(a) * rr2, j % 2 ? 1.2 : 1.6, 700 + j).position.y = hTop; }
    sbox(root, hp.R + 12, T[0].y - 0.06 - yBase, hp.R * 2 + 14, [S, S, grassM, S, S, S], x + dir * (hp.R + 12) / 2, (T[0].y - 0.06 + yBase) / 2, hp.zc + 2);
  }
  // 막다른 맨 위 길 서쪽 끝 · 맨 아래 길 동쪽 → 바닷가 길 → 돌다리 → 광장
  rbox(tiers[2], 0.4, 0.9, ROAD_W, toon(0xe0333c), W + 0.5, 0.45, T[2].zr, 0.05);
  const y0 = T[0].y, bank = E + hp1.R + 12;
  const coast = [];
  for (let i = 0; i <= 20; i++) coast.push(new THREE.Vector3(E + ((bank - E) * i) / 20, y0, T[0].zr));
  ribbon(root, coast, { base: yBase, rail: false });
  // 돌다리 (아치 구멍) — 강 폭 16m
  const RIVER = 16, bw = ROAD_W + 1.4;
  {
    const arch = new THREE.Shape(); arch.moveTo(0, -3.2); arch.lineTo(2, -3.2); arch.absellipse(RIVER / 2, -3.2, RIVER / 2 - 2, 2.4, Math.PI, 0, true); // 아치 구멍 = 다리 아래 (예전엔 길 위로 돌 언덕이 솟았음) arch.lineTo(RIVER, -3.2); arch.lineTo(RIVER, 0.05); arch.lineTo(0, 0.05); arch.lineTo(0, -3.2);
    const geo = new THREE.ExtrudeGeometry(arch, { depth: bw, bevelEnabled: false, curveSegments: 16 });
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    const br = new THREE.Mesh(geo, S); br.position.set(bank, y0 - 0.05, T[0].zr - bw / 2); br.receiveShadow = true; root.add(br);
    rbox(root, RIVER, 0.06, ROAD_W, road, bank + RIVER / 2, y0 - 0.02, T[0].zr, 0.01);
    for (const s of [-1, 1]) sbox(root, RIVER, 0.7, 0.45, S, bank + RIVER / 2, y0 + 0.35, T[0].zr + s * (bw / 2 - 0.22));
  }
  // 광장 땅 (강 건너 곶) + 광장 길 + 멀리 광장
  const px0 = bank + RIVER, plazaW = 120;
  sbox(root, plazaW, y0 - 0.06 - yBase, 90, [S, S, grassM, S, S, S], px0 + plazaW / 2, (y0 - 0.06 + yBase) / 2, T[0].zr + 10);
  const tail = [];
  for (let i = 0; i <= 30; i++) { const tt = i / 30; tail.push(new THREE.Vector3(px0 + tt * 52, y0, T[0].zr + (1 - Math.cos(tt * Math.PI * 0.5)) * 22)); } // 다리 쪽 끝은 곧게 (⑤ 차가 꺾이지 않게)
  ribbon(root, tail, { base: yBase, rail: false });
  distantPlaza(root, px0 + 74, y0, T[0].zr + 30);

  // 🛶 운하 + 건너편 골목집 줄 (home.md 8단계 언덕 마을 ③, 12/20 사용자: A '돌다리 옆에서 안쪽으로', 그림 V-2 오른쪽·V-6)
  //  돌다리 밑 물길(x = bank ~ px0)을 마을 안쪽(−z)으로 이음 · 양쪽 돌 부두 + 물을 마주 보는 골목집 · 배 · 계단 · 운하 위 줄전구
  {
    const UPV = new THREE.Vector3(0, 1, 0), QUAY = 2.6, iron = toon(0x3d4652), rc = seeded(303);
    const zMouth = T[0].zr - bw / 2 - 0.4; // 다리 북쪽 끝
    const zEnd = T[1].zr - 8; // 운하 막힌 끝
    canalSpot = [bank + RIVER / 2, (zMouth + zEnd) / 2]; // 시험용 (카메라 옮기기)
    // 서쪽 땅 (굽은 길 밑 땅과 바닷가 길 사이 빈 물을 메움) + 운하 끝 땅
    sbox(root, bank - E, y0 - 0.06 - yBase, T[0].zr - ROAD_W / 2 - 0.05 - (zEnd - 12), [S, S, paveM, S, S, S], (E + bank) / 2, (y0 - 0.06 + yBase) / 2, (T[0].zr - ROAD_W / 2 - 0.05 + zEnd - 12) / 2);
    // 운하 끝: 돌판 부두 4m + 그 뒤 풀밭 (물이 탁 트여 보이지 않게, 굽은 길 밑 땅 ~ 광장 땅 뒤까지)
    sbox(root, RIVER + 0.2, y0 - 0.06 - yBase, 4, [S, S, paveM, S, S, S], bank + RIVER / 2, (y0 - 0.06 + yBase) / 2, zEnd - 2);
    sbox(root, RIVER + 40, y0 - 0.1 - yBase, 40, [S, S, grassM, S, S, S], bank + (RIVER + 40) / 2, (y0 - 0.1 + yBase) / 2, zEnd - 4 - 20);
    for (let i = 0; i < 14; i++) { const x = bank + 2 + rc() * (RIVER + 34), z = zEnd - 7 - rc() * 30; (i % 3 ? lowTree : umbrellaPine)(root, x, z, i % 3 ? 1.4 + rc() * 0.6 : 1.2, 1300 + i).position.y = y0 - 0.1; }
    // 부두 길 (돌판) · 쇠 난간 · 기둥 (물가)
    for (const [qx, sgn] of [[bank, -1], [px0, 1]]) {
      rbox(root, QUAY + 0.4, 0.08, zMouth - zEnd, paveM, qx + sgn * (QUAY / 2 + 0.2), y0, (zMouth + zEnd) / 2, 0.01);
      fence(root, [qx + sgn * 0.25, zMouth - 0.3], [qx + sgn * 0.25, zEnd + 0.3], iron);
      for (let z = zEnd + 3; z < zMouth - 2; z += 6) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), iron); b.position.set(qx + sgn * 0.7, y0 + 0.25, z); root.add(b); }
    }
    fence(root, [bank + 0.25, zEnd + 0.25], [px0 - 0.25, zEnd + 0.25], iron);
    // 물로 내려가는 돌계단 (부두 벽에 붙여) — 양쪽 한 곳씩
    for (const [qx, sgn, z0] of [[bank, -1, zEnd + 6], [px0, 1, zMouth - 10]]) {
      for (let i = 0; i < 7; i++) { const hh = 1.5 - i * 0.2; if (hh <= 0) break; sbox(root, 1.2, hh, 0.36, S, qx - sgn * 0.6, sea - 0.3 + hh / 2, z0 + i * 0.36); }
    }
    // 골목집: 물을 마주 봄 (서쪽 = +x 쪽, 동쪽 = −x 쪽)
    const canalRow = [[], []];
    const rowAlong = (side, zA, zB) => {
      const rot = side ? -Math.PI / 2 : Math.PI / 2, fx = side ? px0 + QUAY : bank - QUAY;
      let z = zA, q = side * 40 + 600;
      while (z - 4.2 > zB) {
        const w = Math.min(4.2 + rc() * 1.8, z - zB), zc = z - w / 2;
        const rh = rowHouse(wins, ++q, w), cxh = fx + (side ? 1 : -1) * (ROW_D / 2 + rc() * 0.3);
        rh.g.position.set(cxh, y0, zc); rh.g.rotation.y = rot; root.add(rh.g);
        const face = fx + (side ? 1 : -1) * 0.05;
        canalRow[side].push({ z: zc, w, H: rh.H, x: face });
        if (rh.lantern) { const v = new THREE.Vector3(rh.lantern[0], 0, rh.lantern[1] + 1.0).applyAxisAngle(UPV, rot); pools.push([cxh + v.x, zc + v.z, y0]); }
        if (rc() < 0.6) { const px = fx + (side ? 1 : -1) * 0.5, pz = zc + (rc() - 0.5) * (w - 1); const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 10), toon(0xc66b3d)); pot.position.set(px, y0 + 0.18, pz); root.add(pot); const bg = new THREE.Group(); bg.position.y = y0; root.add(bg); bush(bg, px, pz, 0.45, rc() < 0.5 ? COL.leaf : 0xd96a7a); }
        z -= w + (rc() < 0.15 ? 0.8 : 0);
      }
    };
    rowAlong(0, zMouth - 2.5, Math.max(zEnd, T[1].zr + 3.5)); // 서쪽: 위 굽은 길 밑(벽)까지만
    rowAlong(1, zMouth - 2.5, zEnd - 1);
    // 운하 가로지르는 줄전구 (마주 보는 집 2층 앞 지그재그) + 집 사이 빨랫줄 하나씩
    {
      const [Wr, Er] = canalRow, near = (arr, z) => arr.reduce((b, h) => (Math.abs(h.z - z) < Math.abs(b.z - z) ? h : b), arr[0]);
      if (Wr.length && Er.length) {
        let flip = 0;
        for (let z = zMouth - 4; z > zEnd + 2; z -= 5.5) {
          const a = near(Wr, z), b = near(Er, z - 2.75);
          if (Math.abs(a.z - z) > a.w || Math.abs(b.z - (z - 2.75)) > b.w) continue;
          const ya = y0 + Math.min(a.H - 0.6, 5.2), yb = y0 + Math.min(b.H - 0.6, 5.2);
          strings.push(flip ? [b.x, yb, b.z, a.x, ya, a.z, 1.3] : [a.x, ya, a.z, b.x, yb, b.z, 1.3]); flip ^= 1;
        }
      }
      const cols = [0xffffff, 0x7fa8de, 0xf2c7c0, 0xf3e2b0, 0x9fd3b0];
      for (const arr of canalRow) for (let i = 0; i < arr.length - 1; i += 2) {
        const A = arr[i], B = arr[i + 1], ly = y0 + 4.9, lx = A.x + (arr === Wr ? 0.5 : -0.5); // 집 앞 0.5m (물 쪽)
        if (Math.abs(A.z - B.z) > 9) continue;
        rbox(root, 0.02, 0.02, Math.abs(A.z - B.z), toon(0x555555), lx, ly, (A.z + B.z) / 2, 0);
        for (let c = Math.min(A.z, B.z) + 0.4; c < Math.max(A.z, B.z) - 0.3; c += 0.55 + rc() * 0.2) rbox(root, 0.02, 0.45 + rc() * 0.3, 0.36, toon(cols[(rc() * cols.length) | 0], { side: THREE.DoubleSide }), lx, ly - 0.3, c, 0);
      }
    }
    // 가로등 (부두) · 묶어 둔 작은 배
    for (let z = zMouth - 6; z > zEnd + 3; z -= 12) { lamp(root, bank - 1.2, z, pools, y0); lamp(root, px0 + 1.2, z - 6, pools, y0); }
    for (let i = 0; i < 5; i++) {
      const sx = i % 2 ? 1 : -1, bx = bank + RIVER / 2 + sx * (RIVER / 2 - 1.6), bz = zMouth - 4 - i * 5.5 - rc() * 2;
      if (bz < zEnd + 2) break;
      const boat = rbox(root, 1.2, 0.45, 3.4, toon([0xf6f3ea, 0x8a5a36, 0x6fa3c8, 0xd9644a][i % 4]), bx, sea + 0.2, bz, 0.15); boat.rotation.y = (rc() - 0.5) * 0.25;
      rbox(root, 0.9, 0.06, 0.5, toon(0x8a5a36), bx, sea + 0.45, bz + 0.6, 0.01);
    }
  }
  // 지나가는 차 한 대 (멈춘 모습, 동쪽 굽은 길 위) — 차로 올라온 느낌
  {
    const i = Math.floor(hp1.pts.length * 0.62), P = hp1.pts[i], Q = hp1.pts[i + 1];
    const sx = -(Q.z - P.z), sz = Q.x - P.x, sl = Math.hypot(sx, sz) || 1; // 내려가는 쪽 오른 차선 (⑤ 올라오는 차와 안 부딪게)
    const car = makeHomeCar('roadster', { parked: true }); car.position.set(P.x - (sx / sl) * 1.5, P.y + 0.02, P.z - (sz / sl) * 1.5); car.rotation.y = -Math.atan2(Q.z - P.z, Q.x - P.x) + Math.PI / 2; car.scale.setScalar(1); root.add(car);
  }

  // 🚗 ⑤ 도착 장면 길 (그림 V-7, 길 쪽 틀 = 이 root 안 좌표): 광장 길 끝 → 돌다리 → 바닷가 길 → (지그재그) → 내 층 길 → 내 땅 8m 앞
  //  차선 = 가는 쪽 오른쪽(1.5m) · 차 길로 꺾어 차고에 넣는 끝 부분은 homeView가 (차고 속 차 자리를 알아서)
  const arrive = (() => {
    const C = [], add = (x, y, z) => C.push(new THREE.Vector3(x, y, z));
    const run = (x0, x1, y, z) => { const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 4)); for (let i = 1; i <= n; i++) add(x0 + ((x1 - x0) * i) / n, y, z); };
    for (let i = 18; i >= 0; i--) add(tail[i].x, tail[i].y, tail[i].z);
    run(px0, E, y0, T[0].zr);
    const gx = garageSpotRoad(kit)[0];
    let dir = -1;
    if (ti === 0) run(E, gx + 8, y0, T[0].zr);
    else {
      run(E, W, y0, T[0].zr);
      for (let i = hp0.pts.length - 2; i >= 0; i--) C.push(hp0.pts[i].clone());
      if (ti === 1) { dir = 1; run(W, gx - 8, T[1].y, T[1].zr); }
      else {
        run(W, E, T[1].y, T[1].zr);
        for (let i = hp1.pts.length - 2; i >= 0; i--) C.push(hp1.pts[i].clone());
        run(E, gx + 8, T[2].y, T[2].zr);
      }
    }
    const pts = C.map((P, i) => { // 오른 차선으로 밀기
      const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
      return new THREE.Vector3(P.x - (tz / l) * 1.5, P.y + 0.02, P.z + (tx / l) * 1.5);
    });
    return { pts, dir, y: T[ti].y + 0.02, laneZ: T[ti].zr + dir * 1.5, front: T[ti].front };
  })();

  // 5) 바다 · 배 · 뒷산 · 건너편 먼 해안
  const seaM = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), toon(COL.sea)); seaM.rotation.x = -Math.PI / 2; seaM.position.set(cx, sea, T[0].edge + 200); seaM.userData.noBake = true; root.add(seaM);
  for (let i = 0; i < 6; i++) {
    const bx = W + 10 + i * (span / 6) + r() * 4, bz = T[0].edge + 3 + r() * 5;
    rbox(root, 1.2, 0.45, 3.2, toon([0xf6f3ea, 0x8a5a36, 0x6fa3c8][i % 3]), bx, sea + 0.2, bz, 0.15).rotation.y = (r() - 0.5) * 0.6;
  }
  // ⛰️ 뒷산: 낮은 다각형 언덕 한 장 (맨 위 층 뒤에서 위로 솟음) + 바위 + 나무 (그림 V-1·V-5)
  const far = toon(0x8fb5a0, { flatShading: true });
  const zBack = T[2].edge - BD, HW = span + 280, HD = 120;
  const hillY = (x, z) => {
    const dz = Math.max(0, zBack - z - 6), f = Math.min(1, dz / 55); // 맨 위 층 뒤 6m는 평평 (3인칭 카메라 자리)
    return T[2].y - 1.6 + Math.pow(f, 1.3) * 40 + (Math.sin(x * 0.045) * 6 + Math.sin(x * 0.11 + z * 0.07) * 2.5) * f;
  };
  {
    const geo = new THREE.PlaneGeometry(HW, HD, 70, 24); geo.rotateX(-Math.PI / 2); geo.translate(cx, 0, zBack - HD / 2 + 0.5);
    const pos = geo.attributes.position, col = [], c = new THREE.Color(), rh = seeded(77);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = hillY(x, z); pos.setY(i, y);
      const steep = Math.sin(x * 0.09 + z * 0.13) > 0.55 && zBack - z > 12;
      c.set(steep ? 0xa49a88 : rh() < 0.5 ? 0x86b862 : 0x76a957); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const hm = new THREE.Mesh(geo, toon(0xffffff, { vertexColors: true, flatShading: true })); hm.receiveShadow = true; hm.userData.noBake = true; root.add(hm);
  }
  for (let i = 0; i < 90; i++) {
    const x = cx - HW / 2 + 20 + r() * (HW - 40), z = zBack - 14 - Math.pow(r(), 1.4) * 62, kind = r(); // 집 뒤 14m 안엔 큰 나무 없음 (카메라 가림)
    const tr = kind < 0.3 ? umbrellaPine(root, x, z, 1.4 + r() * 0.6, 900 + i) : kind < 0.5 ? cypress(root, x, z, 1.2 + r() * 0.5) : lowTree(root, x, z, 2 + r() * 1.0, 900 + i);
    tr.position.y = hillY(x, z) - 0.2;
  }
  for (let i = 0; i < 10; i++) { // 바위 벼랑
    const x = cx - HW / 2 + 30 + r() * (HW - 60), z = zBack - 8 - r() * 40;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), toon(0xa49a88, { flatShading: true })); m.scale.set(4 + r() * 5, 3 + r() * 4, 3 + r() * 3); m.position.set(x, hillY(x, z), z); m.rotation.y = r() * 3; root.add(m);
  }
  // 🌴 야자수: 바닷가 길 끝·광장 곶·굽은 길 아래
  for (let i = 0; i < 6; i++) palm(root, E + 4 + i * 4.5, T[0].zr + ROAD_W / 2 + 1.6, 1.0 + r() * 0.3, 950 + i);
  for (let i = 0; i < 10; i++) { // 광장 곶 야자수 — 광장 길(⑤ 도착 장면 카메라 길)에서 5m 안은 비킴
    const x = px0 + 6 + r() * 60, z = T[0].zr + 4 + r() * 40, sc = 1.1 + r() * 0.4;
    if (tail.some((q) => Math.hypot(q.x - x, q.z - z) < 5)) continue;
    palm(root, x, z, sc, 970 + i).position.y = y0;
  }
  for (let i = 0; i < 5; i++) palm(root, W - 6 - r() * 16, T[0].zr + ROAD_W / 2 + 2 + r() * 2, 1.0 + r() * 0.3, 990 + i).position.y = y0;
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), far);
    m.scale.set(60 + r() * 30, 14 + r() * 10, 30); m.position.set(cx - 260 + i * 90, sea - 4, T[0].edge + 230 + r() * 40); m.userData.noBake = true; root.add(m);
  }

  root.traverse((m) => { if (m.isMesh && !m.castShadow) m.receiveShadow = true; });
  const v = finishVillage(root, wins, pools, { strings, glows });
  const ry = kit.roadYaw || 0; root.rotation.y = ry; // 🛣️ 길 쪽이 내 집 큰 창·문 쪽에 오게
  if (canalSpot) canalSpot = [canalSpot[0] * Math.cos(ry) + canalSpot[1] * Math.sin(ry), -canalSpot[0] * Math.sin(ry) + canalSpot[1] * Math.cos(ry)];
  return { ...v, arrive, canalSpot, fogFar: 300, camFar: 700, tier: ti };
}
