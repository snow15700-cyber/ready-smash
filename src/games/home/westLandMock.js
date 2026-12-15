// 🏗️ 광장 서쪽 넓히기 시안 (plaza.md 14장 · home-mock.html ?v=W-1 · W-2 · W-3) — 보기만, 게임과 연결 없음.
// 서쪽 해안 절벽(CLIFF.x0 = −38.7) 바깥 바다에 새 땅을 붙이는 3가지 모양. 건물 3채 크기 자리(회색 점선 네모)도 같이 보여 줌.
import * as THREE from 'three';
import { buildCampus } from '../../campusBuild.js';
import { CLIFF, SEA_Y, TRAIL } from '../../campusLayout.js';
import { pathMat } from '../../campusFloor.js';
import { buildFurnitureShop, buildGarage, buildRealEstate } from './plazaBuildings.js';

const GRASS = 0x86b96a;
const mat = {
  grass: () => new THREE.MeshLambertMaterial({ color: GRASS }),
  rock: () => new THREE.MeshStandardMaterial({ color: 0x77786c, roughness: 0.95, flatShading: true }),
  cap: () => new THREE.MeshStandardMaterial({ color: 0xb9b4a6, roughness: 0.85 }),
  wood: () => new THREE.MeshStandardMaterial({ color: 0xa8794a, roughness: 0.85 }),
  woodDark: () => new THREE.MeshStandardMaterial({ color: 0x6e4a2b, roughness: 0.9 }),
};

// 둥글게 이은 고리 점 (x, z) → 0.6m 간격
function smoothLoop(pts, step = 0.6) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  return c.getSpacedPoints(Math.ceil(c.getLength() / step)).slice(0, -1).map((p) => [p.x, p.z]);
}
function smoothLine(pts, step = 0.5) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  return c.getSpacedPoints(Math.ceil(c.getLength() / step)).map((p) => [p.x, p.z]);
}

// 땅 덩어리: 윗면 잔디 + 옆면 바위 절벽(바다 속까지) + 갓돌 + 바다 쪽 낮은 나무 울타리 (open = 울타리 안 치는 구간: 원래 땅과 붙는 쪽)
function landMass(root, loop, { open = () => false } = {}) {
  const sh = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, z)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: -SEA_Y + 3, bevelEnabled: false, curveSegments: 1 });
  const m = new THREE.Mesh(geo, [mat.grass(), mat.rock()]);
  m.rotation.x = Math.PI / 2; m.position.y = -0.02; m.receiveShadow = true; root.add(m); // 모양 y → 광장 z, 두께는 아래로
  const cap = mat.cap(), wd = mat.wood(), wdd = mat.woodDark();
  const n = loop.length;
  // 둘레 갓돌 + 울타리 (안쪽으로 0.3m)
  const cx = loop.reduce((a, p) => a + p[0], 0) / n, cz = loop.reduce((a, p) => a + p[1], 0) / n;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = loop[i], [x1, z1] = loop[(i + 1) % n];
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (open(mx, mz)) continue;
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(L + 0.05, 0.12, 0.45), cap); b.position.set(mx, 0.02, mz); b.rotation.y = -a; root.add(b);
    const d = Math.hypot(cx - mx, cz - mz) || 1, ix = mx + (cx - mx) / d * 0.3, iz = mz + (cz - mz) / d * 0.3;
    for (const ry of [0.38, 0.74]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L + 0.05, 0.08, 0.07), wd); r.position.set(ix, ry, iz); r.rotation.y = -a; r.castShadow = true; root.add(r); }
    if (i % 3 === 0) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.11), wdd); p.position.set(ix, 0.45, iz); p.castShadow = true; root.add(p); }
  }
  // 물가 바위 몇 개
  const rk = mat.rock();
  for (let i = 0; i < n; i += 7) {
    const [x, z] = loop[i]; if (open(x, z)) continue;
    const d = Math.hypot(x - cx, z - cz) || 1, r = 1.3 + ((i * 37) % 10) / 10;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rk); b.position.set(x + (x - cx) / d * 0.6, SEA_Y + 0.4, z + (z - cz) / d * 0.6); b.scale.set(1.2, 0.8, 1.2); root.add(b);
  }
  return m;
}

// 막돌 길 띠 (둘레길과 같은 무늬)
function road(root, pts, w = 2.2, y = 0.035) {
  const P = smoothLine(pts), pos = [], uv = [], idx = [];
  P.forEach(([x, z], i) => {
    const [ax, az] = P[Math.max(0, i - 1)], [bx, bz] = P[Math.min(P.length - 1, i + 1)];
    let dx = bx - ax, dz = bz - az; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (const sd of [-1, 1]) { const px = x - dz * sd * w / 2, pz = z + dx * sd * w / 2; pos.push(px, y, pz); uv.push(px / 5, -pz / 5); }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, pathMat()); m.receiveShadow = true; root.add(m);
}

// 나무 다리 (섬 안) — 두 점 사이, 폭 w
function bridge(root, [x0, z0], [x1, z1], w = 3) {
  const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), g = new THREE.Group();
  g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.rotation.y = -a; root.add(g);
  const wd = mat.wood(), wdd = mat.woodDark(), st = mat.cap();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(L, 0.22, w), wd); deck.position.y = -0.08; deck.receiveShadow = true; deck.castShadow = true; g.add(deck);
  for (let i = 0; i <= Math.round(L / 2.4); i++) {
    const t = -L / 2 + (i / Math.round(L / 2.4)) * L;
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), wdd); p.position.set(t, 0.45, s * (w / 2 - 0.1)); g.add(p);
      if (i > 0 && i < Math.round(L / 2.4)) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, -SEA_Y + 0.5, 8), st); leg.position.set(t, SEA_Y / 2 - 0.3, s * (w / 2 - 0.3)); g.add(leg); }
    }
  }
  for (const s of [-1, 1]) for (const ry of [0.55, 0.92]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, 0.08), wd); r.position.set(0, ry, s * (w / 2 - 0.1)); g.add(r); }
}

// 건물 3채 크기 자리 (회색 판 + 글자) — 크기 가늠용. 차고 3.4×4.4 · 가구점 6.6×4.4(+밖 의자 2m) · 부동산 5.2×4.0
function footprint(root, x, z, w, d, label, tag) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x3a3f4a, transparent: true, opacity: 0.35, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, z); m.renderOrder = 3; root.add(m);
  const t = tag(label); t.scale.multiplyScalar(0.75); t.position.set(x, 3.2, z); root.add(t);
}

// 지금 서쪽 절벽·울타리(넓힌 땅과 붙는 구간)를 숨김 — 시안에서만. 실제 게임은 3단계에서 코드로 바꿈
function hideOldWest(campus, z0, z1) {
  campus.updateMatrixWorld(true);
  const box = new THREE.Box3(), hide = [];
  campus.traverse((o) => {
    if (!o.isMesh || o.name === 'grass') return;
    box.setFromObject(o);
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    if (c.x < CLIFF.x0 + 0.6 && c.x > CLIFF.x0 - 6 && s.x < 6 && c.z > z0 && c.z < z1) hide.push(o);
  });
  for (const o of hide) o.visible = false;
}

// ── 3가지 땅 모양 (광장 좌표 m, 위 = 북쪽 −z)
export const WEST_LANDS = {
  // ① 반듯하게 넓힘: 서쪽 해안선을 통째로 x −57까지 옮김(북 z −20 ~ 남 절벽 z 39). 남쪽 절벽·울타리도 서쪽으로 이어짐.
  1: {
    name: '반듯하게 넓힘 (18m)', note: '서쪽 해안을 통째로 18m 밀어냄 · 남쪽 절벽이 그대로 서쪽으로 이어짐 · 둘레길 바깥에 남북 새 거리 1줄',
    loop: [[CLIFF.x0 + 0.4, -20], [-57, -20], [-57, CLIFF.face], [CLIFF.x0 + 0.4, CLIFF.face]], rect: true,
    open: (x) => x > CLIFF.x0 - 0.5,
    hide: [-30, 39.5],
    roads: [[[-34.8, -6], [-41, -6.5], [-47.5, -4], [-48, 8], [-48, 22], [-47, 30], [-41, 31], [-36.4, 29]]],
    spots: [[-52.6, -1, 4.4, 3.4, '🚗 차고'], [-53, 12, 4.4, 8.6, '🛋️ 가구점'], [-52.8, 25, 4.0, 5.2, '🏢 부동산']],
    eye: { ct: [-50, 1.2, 12], cd: [1, 0.16, 0.25], cr: 16 },
  },
  // ② 둥근 곶: 축구장 옆에서 바다로 둥글게 튀어나온 언덕(남쪽 주차 빌딩 뒤 해안·항구 계단은 그대로)
  2: {
    name: '둥근 곶 (바다로 튀어나온 땅)', note: '축구장 옆에서 둥글게 튀어나온 땅 · 주차 빌딩 뒤 해안은 그대로 · 둘레길에서 갈라져 곶을 한 바퀴 도는 고리 길',
    loop: smoothLoop([[CLIFF.x0 + 0.4, -14], [-44, -15.5], [-51, -12], [-56.5, -4], [-58, 6], [-56.5, 16], [-52, 24], [-45.5, 28.5], [CLIFF.x0 + 0.4, 29.5]]),
    open: (x) => x > CLIFF.x0 - 0.5,
    hide: [-16, 30],
    roads: [[[-35.2, -8], [-41, -9], [-48, -7], [-52.5, 1], [-53, 10], [-50.5, 18], [-45, 23], [-39.5, 24.5], [-36.5, 22]]],
    spots: [[-46.5, -2.5, 4.4, 3.4, '🚗 차고'], [-46.2, 9.5, 4.4, 8.6, '🛋️ 가구점'], [-43, 18.5, 5.2, 4.0, '🏢 부동산']],
    eye: { ct: [-49, 1.2, 8], cd: [1, 0.16, 0.35], cr: 15 },
  },
  // ③ 작은 섬 + 나무 다리 2개: 해안선은 그대로, 6m 바다 건너 섬
  3: {
    name: '작은 섬 + 나무 다리 2개', note: '지금 해안은 그대로 · 폭 6m 바다 건너 섬(약 16×38m) · 둘레길에서 나무 다리 2개로 건너감',
    loop: smoothLoop([[-45, -10], [-50, -14], [-56.5, -12.5], [-61, -5], [-62, 8], [-61, 20], [-57, 27], [-50.5, 28.5], [-45.5, 24], [-44.6, 12], [-44.8, 0]]),
    open: () => false,
    hide: null,
    roads: [[[-44, -2], [-49, -3], [-53.5, 1], [-54.5, 10], [-53.5, 19], [-49, 21.5], [-44.5, 20.5]]],
    bridges: [[[CLIFF.x0 + 0.2, -2], [-45.3, -2]], [[CLIFF.x0 + 0.2, 20.5], [-45.1, 20.5]]],
    links: [[[-35.2, -2.5], [CLIFF.x0 + 0.3, -2]], [[-36.4, 20], [CLIFF.x0 + 0.3, 20.5]]],
    spots: [[-58.2, -1, 4.4, 3.4, '🚗 차고'], [-58.4, 10.5, 4.4, 8.6, '🛋️ 가구점'], [-56.5, 22.5, 5.2, 4.0, '🏢 부동산']],
    eye: { ct: [-53, 1.2, 10], cd: [1, 0.15, 0.32], cr: 22 },
  },
};

export function westLandView(k, id, tag) {
  const L = WEST_LANDS[id];
  const { root } = buildCampus(); k.root.add(root); root.getObjectByName('island')?.removeFromParent(); // 시안은 자기 땅을 그림 (실제 섬은 campusIsland.js)
  if (L.hide) hideOldWest(root, ...L.hide);
  landMass(k.root, L.loop, { open: L.open });
  for (const r of L.roads) road(k.root, r);
  for (const r of L.links || []) road(k.root, r);
  for (const b of L.bridges || []) bridge(k.root, ...b);
  for (const [x, z, w, d, label] of L.spots) footprint(k.root, x, z, w, d, label, tag);
  return { noChar: true, cam: { target: [-44, 0, 9], dir: [0.02, 2.4, 1], dist: 105 } };
}
export { TRAIL };

// ── 2단계: W-3 섬(사용자 확정 12/15) 위 건물 3채 배치 3안 (home-mock.html ?v=L-1 · L-2 · L-3)
// yaw: 그룹 +z(문)가 보는 쪽 — 0 = 남, π/2 = 동(광장 쪽), π = 북
const E = Math.PI / 2;
export const WEST_LAYOUTS = {
  1: {
    name: '섬 서쪽에 한 줄 (모두 광장 쪽을 봄)', note: '북→남 차고 · 가구점 · 부동산 · 문이 모두 동쪽(광장·다리 쪽) · 고리 길 하나로 셋을 지나감',
    roads: [WEST_LANDS[3].roads[0]],
    b: [['garage', -58.4, 0.2, E], ['furniture', -58.6, 9.6, E], ['realestate', -58.2, 19.2, E]],
  },
  2: {
    name: '가운데 둥근 마당을 둘러쌈', note: '차고 = 북쪽(마당을 봄) · 가구점 = 서쪽 · 부동산 = 남쪽 · 다리 2개 길이 마당으로 모임',
    roads: [[[-44, -2], [-48.5, -1.5], [-51, 4.6]], [[-44.5, 20.5], [-48.5, 19.5], [-51, 14.4]]],
    plaza: [-53.2, 9.6, 5.2],
    b: [['garage', -54.6, -4.6, 0], ['furniture', -58.8, 9.6, E], ['realestate', -53.6, 22.2, Math.PI]],
  },
  3: {
    name: '부동산이 가운데 + 앞마당', note: '부동산이 섬 가운데에서 광장을 봄(지붕 금 열쇠가 바다 건너로 보임) · 차고 = 북쪽 다리 옆 · 가구점 = 남쪽 다리 옆 · 다리 사이 곧은 길',
    roads: [[[-44, -2], [-50.5, -1.5], [-51.2, 4], [-51.2, 15], [-50.5, 20.5], [-44.5, 20.5]]],
    plaza: [-52.6, 9.6, 3.4],
    b: [['garage', -56.6, -3.2, E], ['realestate', -57.2, 9.6, E], ['furniture', -56.4, 20.4, E]],
  },
};
const MAKERS = { garage: buildGarage, furniture: buildFurnitureShop, realestate: buildRealEstate };
const NAMES = { garage: '🚗 차고', furniture: '🛋️ 가구점', realestate: '🏢 부동산' };
export function westLayoutView(k, id, tag) {
  const L = WEST_LANDS[3], P = WEST_LAYOUTS[id];
  const { root } = buildCampus(); k.root.add(root); root.getObjectByName('island')?.removeFromParent(); // 시안은 자기 땅을 그림 (실제 섬은 campusIsland.js)
  landMass(k.root, L.loop, { open: L.open });
  for (const r of P.roads) road(k.root, r);
  for (const b of L.bridges) bridge(k.root, ...b);
  if (P.plaza) {
    const [x, z, r] = P.plaza, c = new THREE.Mesh(new THREE.CircleGeometry(r, 40), pathMat());
    c.rotation.x = -Math.PI / 2; c.position.set(x, 0.04, z); c.receiveShadow = true; k.root.add(c);
  }
  for (const [kind, x, z, yaw] of P.b) {
    const g = MAKERS[kind](); g.position.set(x, 0, z); g.rotation.y = yaw; k.root.add(g);
    const t = tag(NAMES[kind]); t.scale.multiplyScalar(0.6); t.position.set(x, 9, z); k.root.add(t);
  }
  return { noChar: true, cam: { target: [-52, 0, 8.5], dir: [0.02, 2.4, 1], dist: 72 } };
}
