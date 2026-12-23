// 🏝️ 서쪽 섬 + 나무 다리 2개 + 🏠 내 집 건물 3채 (docs/dev/plaza.md 14장, 12/15 사용자 확정 W-3 · L-3)
// 자리는 campusLayout.js ISLAND·ISLAND_BRIDGES·ISLAND_BUILDINGS · 걷기 막기는 arena-plaza.js. 움직이는 것 없음 → 광장 합치기(bakeArena)에 묶임.
// 가볍게: 섬 땅 = 모양 하나 밀어내기(윗면 잔디 + 옆 바위), 울타리·갓돌은 작은 상자(합치면 재질별 몇 번), 진짜 빛 없음(밤 = 가로등 빛 웅덩이·창 불빛 판).
import { FAR_ON, FAR_ROAD } from './games/village/farVillage.js';
import { flatCar, oneMesh } from './games/village/carMesh.js';
import * as THREE from 'three';
import { addBox, std } from './arena-kit.js';
import { pathMat } from './campusFloor.js';
import { CLIFF, ISLAND, ISLAND_BRIDGES, ISLAND_BUILDINGS, ISLAND_YARD, SEA_Y } from './campusLayout.js';
import { buildFurnitureShop, buildGarage, buildRealEstate } from './games/home/plazaBuildings.js';
import { HOME_OPEN } from './games/home/rules.js';

// 둘레 점 (모서리 둥근 네모, 시계 반대 방향 상관없이 고리) — 둥근 모서리마다 7칸
export function islandLoop(step = 7) {
  const I = ISLAND, r = I.r, out = [];
  const corners = [[I.x1 - r, I.z1 - r, 0], [I.x0 + r, I.z1 - r, Math.PI / 2], [I.x0 + r, I.z0 + r, Math.PI], [I.x1 - r, I.z0 + r, Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) for (let i = 0; i <= step; i++) { const a = a0 + (i / step) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
}
const atBridge = (x, z, m = 0) => x > ISLAND.x1 - 0.8 && ISLAND_BRIDGES.some((B) => Math.abs(z - B.z) < B.w / 2 + m);

// 막돌 길 띠 (둘레길과 같은 무늬) — 점을 부드럽게 이음
function road(root, pts, w = 2.2, y = 0.03) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const P = c.getSpacedPoints(Math.ceil(c.getLength() / 0.5)), pos = [], uv = [], idx = [];
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (const sd of [-1, 1]) { const px = p.x - dz * sd * w / 2, pz = p.z + dx * sd * w / 2; pos.push(px, y, pz); uv.push(px / 5, -pz / 5); }
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, pathMat()); m.receiveShadow = true; root.add(m);
}

// 나무 다리 (섬 동쪽 끝 → 서쪽 해안): 판 · 난간 · 돌 기둥(바다 속까지)
function bridge(root, z, w) {
  const x0 = ISLAND.x1 - 0.6, x1 = CLIFF.x0 + 0.5, L = x1 - x0, cx = (x0 + x1) / 2;
  const wood = std(0xa8794a, { roughness: 0.85 }), woodDk = std(0x6e4a2b, { roughness: 0.9 }), stone = std(0xb9b4a6, { roughness: 0.85 });
  addBox(root, L, 0.22, w, wood, cx, -0.09, z).receiveShadow = true;
  for (let i = 0; i < 9; i++) addBox(root, 0.04, 0.012, w - 0.1, woodDk, x0 + 0.4 + (i * (L - 0.8)) / 8, 0.025, z); // 판자 줄
  const n = Math.max(2, Math.round(L / 2.2));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (i / n) * L;
    for (const s of [-1, 1]) {
      addBox(root, 0.16, 1.0, 0.16, woodDk, x, 0.45, z + s * (w / 2 - 0.1)).castShadow = true;
      if (i > 0 && i < n) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, -SEA_Y + 0.4, 8), stone); leg.position.set(x, SEA_Y / 2 - 0.3, z + s * (w / 2 - 0.35)); root.add(leg); }
    }
  }
  for (const s of [-1, 1]) for (const ry of [0.55, 0.92]) addBox(root, L, 0.08, 0.08, wood, cx, ry, z + s * (w / 2 - 0.1)).castShadow = true;
}

// 🚧 공사 중 차단봉 (다리 광장 쪽 끝): 다리 두 개 + 빨강·하양 줄무늬 가로대 2줄
function roadblock(root, z, w) {
  const x = CLIFF.x0 - 0.1, red = std(0xd8342c, { roughness: 0.6 }), white = std(0xf4f1ea, { roughness: 0.6 }), dk = std(0x3a3a3a, { roughness: 0.8 });
  const span = w - 0.5, n = 7, seg = span / n;
  for (const s of [-1, 1]) { addBox(root, 0.12, 1.0, 0.12, dk, x, 0.5, z + s * span / 2).castShadow = true; addBox(root, 0.4, 0.06, 0.4, dk, x, 0.03, z + s * span / 2); }
  for (const y of [0.85, 0.55]) for (let i = 0; i < n; i++) addBox(root, 0.08, 0.16, seg, (i + (y > 0.7 ? 0 : 1)) % 2 ? white : red, x, y, z - span / 2 + seg * (i + 0.5)).castShadow = true;
}

export function buildIsland(root, { groundMat, lamp, tree, rnd }) {
  const I = ISLAND, loop = islandLoop();
  const g = new THREE.Group(); g.name = 'island'; root.add(g);
  g.userData.dyn = true; // 합치기(bakeArena)를 섬 안에서만 → 섬 덩어리가 따로라 화면 밖이면 안 그림 (광장 첫 화면이 무거워지지 않게)
  g.userData.staticShadow = true; // 안 움직이는 덩어리 → 그림자 전용 모형(plazaShadow.js)에 합침
  // 땅: 윗면 잔디(광장 잔디와 같은 재질 — 눈이 오면 같이 하얗게, 합치지 않음) + 옆 바위 절벽(바다 속까지)
  const shape = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, z)));
  const top = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, -z)))), groundMat);
  top.rotation.x = -Math.PI / 2; top.position.y = -0.02; top.receiveShadow = true; top.userData.noBake = true; g.add(top);
  const side = new THREE.ExtrudeGeometry(shape, { depth: -SEA_Y + 3, bevelEnabled: false, curveSegments: 1 });
  const rock = std(0x9a958a, { roughness: 0.95, flatShading: true }), rockDk = std(0x7b7a70, { roughness: 0.95, flatShading: true });
  const sideM = new THREE.Mesh(side, [new THREE.MeshBasicMaterial({ visible: false }), rock]);
  sideM.geometry.clearGroups(); sideM.geometry.addGroup(0, Infinity, 1); // 옆면만 (윗면은 잔디 판)
  sideM.rotation.x = Math.PI / 2; sideM.position.y = -0.06; g.add(sideM);
  // 둘레 갓돌 + 낮은 나무 울타리 (다리 두 곳만 열림)
  const cap = std(0xb9b4a6, { roughness: 0.85 }), wood = std(0xa8794a, { roughness: 0.85 }), woodDk = std(0x6e4a2b, { roughness: 0.9 });
  const cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2;
  for (let i = 0; i < loop.length; i++) {
    const [x0, z0] = loop[i], [x1, z1] = loop[(i + 1) % loop.length];
    const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.05) continue;
    const a = Math.atan2(z1 - z0, x1 - x0);
    // 다리 자리는 건너뜀 (긴 동쪽 변은 다리 앞뒤로 잘라서)
    const cuts = [[0, 1]];
    if (Math.abs(x1 - x0) < 0.01 && x0 > cx) {
      const zs = ISLAND_BRIDGES.flatMap((B) => [B.z - B.w / 2, B.z + B.w / 2]).map((zz) => (zz - z0) / (z1 - z0)).filter((t) => t > 0 && t < 1).sort((p, q) => p - q);
      cuts.length = 0; const ts = [0, ...zs, 1];
      for (let k = 0; k < ts.length - 1; k++) { const tm = (ts[k] + ts[k + 1]) / 2; if (!atBridge(x0, z0 + (z1 - z0) * tm)) cuts.push([ts[k], ts[k + 1]]); }
    }
    if (FAR_ON && Math.abs(x1 - x0) < 0.01 && x0 < cx) { // 🔗 서쪽 끝: 멀리 겨울 마을로 가는 돌다리 입구만큼 울타리를 틈 (차단기는 farVillage.js)
      const [t0, t1] = [FAR_ROAD.z - FAR_ROAD.half - 0.4, FAR_ROAD.z + FAR_ROAD.half + 0.4].map((zz) => (zz - z0) / (z1 - z0)).sort((p, q) => p - q); cuts.length = 0; cuts.push([0, t0], [t1, 1]);
    }
    for (const [t0, t1] of cuts) {
      const ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0, bx = x0 + (x1 - x0) * t1, bz = z0 + (z1 - z0) * t1;
      const l = Math.hypot(bx - ax, bz - az), qx = (ax + bx) / 2, qz = (az + bz) / 2;
      const d = Math.hypot(cx - qx, cz - qz) || 1, ix = qx + ((cx - qx) / d) * 0.28, iz = qz + ((cz - qz) / d) * 0.28;
      const c1 = addBox(g, l + 0.06, 0.12, 0.46, cap, qx, 0.02, qz); c1.rotation.y = -a; c1.receiveShadow = true;
      for (const ry of [0.38, 0.74]) { const rl = addBox(g, l + 0.04, 0.08, 0.07, wood, ix, ry, iz); rl.rotation.y = -a; }
      const np = Math.max(1, Math.round(l / 1.9));
      for (let k = 0; k <= np; k++) {
        const t = k / np, px = ax + (bx - ax) * t + ((cx - qx) / d) * 0.28, pz = az + (bz - az) * t + ((cz - qz) / d) * 0.28;
        addBox(g, 0.11, 0.86, 0.11, woodDk, px, 0.45, pz).castShadow = true;
      }
    }
  }
  // 물가 바위
  for (let i = 0; i < loop.length; i += 2) {
    const [x, z] = loop[i]; if (atBridge(x, z, 1.5)) continue;
    const d = Math.hypot(x - cx, z - cz) || 1, r = 1.4 + rnd() * 1.1;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rnd() < 0.5 ? rock : rockDk);
    b.position.set(x + ((x - cx) / d) * 0.7, SEA_Y + 0.3 + rnd() * 0.8, z + ((z - cz) / d) * 0.7); b.scale.set(1.2, 0.75, 1.2); b.rotation.y = rnd() * 3; g.add(b);
  }
  // 길: 다리 사이 곧은 길 + 부동산 앞 둥근 마당 + 둘레길 → 다리 짧은 길
  const [bn, bs] = ISLAND_BRIDGES;
  road(g, [[I.x1 + 0.4, bn.z], [-50.5, bn.z + 0.4], [-51.2, 4], [-51.2, 15], [-50.5, bs.z], [I.x1 + 0.4, bs.z]]);
  if (FAR_ON) road(g, [[-51.2, FAR_ROAD.z + 0.6], [-55, FAR_ROAD.z + 0.2], [I.x0 + 0.2, FAR_ROAD.z]]);
  const yard = new THREE.Mesh(new THREE.CircleGeometry(ISLAND_YARD[2], 40), pathMat()); yard.rotation.x = -Math.PI / 2; yard.position.set(ISLAND_YARD[0], 0.035, ISLAND_YARD[1]); yard.receiveShadow = true; g.add(yard);
  road(g, [[CLIFF.x0 - 0.3, bn.z], [-36.6, bn.z - 0.2], [-35.2, bn.z - 0.6]]);
  road(g, [[CLIFF.x0 - 0.3, bs.z], [-37.2, bs.z - 0.1], [-36.3, bs.z - 0.4]]);
  for (const B of ISLAND_BRIDGES) bridge(g, B.z, B.w);
  if (!HOME_OPEN) for (const B of ISLAND_BRIDGES) roadblock(g, B.z, B.w); // 🚧 내 집 닫힘: 다리 광장 쪽 끝에 공사 중 차단봉 (걷기는 arena-plaza.js가 막음)
  // 건물 3채 (광장에선 차고 안 진짜 빛 끔)
  const make = { garage: () => buildGarage({ light: false }), realestate: buildRealEstate, furniture: buildFurnitureShop };
  for (const [id, S] of Object.entries(ISLAND_BUILDINGS)) { const b = make[id](); b.name = `home-${id}`; b.position.set(S.x, 0, S.z); b.rotation.y = S.yaw; g.add(b); if (id === 'garage') { islandGarage.shutter = oneMesh(b, b.userData.shutter); islandGarage.car = oneMesh(b, [b.userData.car]); } }
  // 가로등 4개(밤 빛 웅덩이) · 나무 · 덤불
  for (const [x, z] of ISLAND_LAMPS) { const l = lamp(); l.position.set(x, 0, z); l.rotation.y = Math.PI; g.add(l); }
  for (const [x, z, s] of [[-59, -9.3, 1.0], [-52.5, -10, 0.9], [-47.6, -9.2, 1.1], [-59.4, 25.6, 1.0], [-51.5, 26, 0.95], [-47.3, 26.2, 1.05]]) { const t = tree(s); t.position.set(x, 0, z); g.add(t); }
  return g;
}
export const islandGarage = { shutter: null, car: null, id: 'roadster' }; // 셔터 · 세운 차 · 🚗 차로 마을에 드나들 때 움직이는 것 (village/plazaDrive.js)
export function setIslandCar(id) { // 섬 차고에 세운 차 = 내 차 (집 없으면 주황 기본 로드스터)
  const G = islandGarage; if (!G.car || G.id === id) return;
  const g = flatCar(id); g.computeBoundingBox(); g.translate(0, 0, 0.35 - (g.boundingBox.min.z + g.boundingBox.max.z) / 2); g.computeBoundingSphere(); // 자리는 buildGarage의 차와 같게
  G.car.geometry.dispose(); G.car.geometry = g; G.id = id;
}
// 섬 가로등 (길 옆, 걷기 막기 arena-plaza.js에도)
export const ISLAND_LAMPS = [[-48.6, -4.2], [-49.4, 3.2], [-49.4, 16], [-48.6, 22.8]];
