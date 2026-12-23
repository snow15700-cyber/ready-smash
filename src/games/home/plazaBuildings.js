// 🏠 내 집 — 광장에 새로 짓는 건물 3채 (docs/dev/home.md 0단계 묶음 ③): 🚗 작은 차고 · 🛋️ 가구점 · 🏢 부동산
// 참고 그림: 차고 0-4 · 가구점 0-5 (docs/dev/ref/home/) · 부동산은 그림 전(프롬프트 home-prompts.md 0-7).
// 그룹 +z = 앞(문). 바닥 = y 0. 글자 간판은 코드로(시안 그림엔 글자 없음).
import * as THREE from 'three';
import { makeCar } from '../../arena-cars.js';
import { seeded } from '../../arena-kit.js';
import { signTex } from '../../campusShops.js';
import { COL, beamBetween, bush, rbox, toon, wall } from './homeBuild.js';
import { makeFurniture } from './furniture.js';
import { makeHomeCar } from './homeCars.js';

// 스탠드의 진짜 빛 대신: 바닥에 둥근 따뜻한 빛 + 갓 둘레 빛무리 (더하기 섞기, 빛 계산 없음)
let glowTex = null;
function fakeLampLight(lamp) {
  lamp.traverse((o) => { if (o.isLight) o.removeFromParent(); });
  glowTex ||= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const mat = (op) => new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffd59a, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), mat(0.35));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.03; floor.renderOrder = 1; lamp.add(floor);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd59a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(1.1); halo.position.y = 1.18; lamp.add(halo);
}

const T = { terra: 0xd9785a, terra2: 0xe08a68, terra3: 0xc96c50, mint: 0xa8d5c2, steel: 0x7f93a8, stone: 0xd8d0c2, stone2: 0xcbc1b0, flower: 0xffa8c8, flower2: 0xfff1a0, roofBlue: 0x4f7fc0, roofBlue2: 0x5f8fd0, gold: 0xf2c14e, wood: 0xc08a5a };

function cyl(p, rt, rb, h, m, x, y, z, seg = 14) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; p.add(c);
  return c;
}
function sign(p, text, cols, w, h, x, y, z, ry = 0, bg = '#fffaf0') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, cols, { w: 512, h: Math.round((512 * h) / w), bg }) }));
  m.position.set(x, y, z); m.rotation.y = ry; p.add(m);
  return m;
}
// 밤에 켜지는 가게 안 불빛 판 (창 너머 벽·진열장 뒤) — 광장 plazaSky가 userData.glow [낮, 밤]으로 밝기를 바꿈 (진짜 빛 없이 가볍게)
function nightPanel(p, w, h, x, y, z, ry = 0) {
  const m = new THREE.MeshStandardMaterial({ color: 0xf6e6c8, emissive: 0xffc878, emissiveIntensity: 0, roughness: 0.9 });
  m.userData.glow = [0, 0.85];
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pl.position.set(x, y, z); pl.rotation.y = ry; p.add(pl);
  return pl;
}
// 꽃 화단 (네모 테두리 + 덤불 + 꽃 점)
function flowerBed(p, x, z, w, d, seed = 1) {
  const r = seeded(seed);
  rbox(p, w, 0.22, d, toon(T.stone2), x, 0.11, z, 0.04);
  rbox(p, w - 0.14, 0.05, d - 0.14, toon(0x7a5538), x, 0.2, z, 0.02);
  const n = Math.max(2, Math.round((w * d) / 0.5));
  for (let i = 0; i < n; i++) {
    const bx = x + (r() - 0.5) * (w - 0.4), bz = z + (r() - 0.5) * (d - 0.4);
    bush({ add: (o) => { o.position.y += 0.18; p.add(o); } }, bx, bz, 0.55 + r() * 0.3, r() < 0.5 ? COL.leaf : COL.leaf2);
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(r() < 0.6 ? T.flower : T.flower2)); f.position.set(bx + (r() - 0.5) * 0.4, 0.42 + r() * 0.12, bz + (r() - 0.5) * 0.4); p.add(f); }
  }
}
// 돌 깔린 길 (납작한 둥근 돌을 흩어 놓음)
function cobbles(p, x0, z0, x1, z1, seed = 3) {
  const r = seeded(seed), geo = new THREE.CylinderGeometry(1, 1, 1, 7);
  const pts = [];
  for (let z = z0 + 0.22; z < z1 - 0.1; z += 0.36) for (let x = x0 + 0.22 + ((z * 3) % 0.3); x < x1 - 0.1; x += 0.4) pts.push([x + (r() - 0.5) * 0.08, z + (r() - 0.5) * 0.08, 0.15 + r() * 0.04, r()]);
  const inst = new THREE.InstancedMesh(geo, toon(0xffffff), pts.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color();
  pts.forEach(([x, z, s, a], i) => {
    // 이웃 돌끼리 살짝 겹침 → 윗면 높이를 돌마다 몇 mm씩 다르게 (같은 높이면 겹친 곳이 깜빡임 — 12/20 사용자 '차고 앞 바닥 깜빡임')
    const hy = 0.05 + ((a * 977) % 1) * 0.025;
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a * 6); M.compose(new THREE.Vector3(x, hy / 2 + 0.005, z), Q, new THREE.Vector3(s, hy, s * 0.9)); inst.setMatrixAt(i, M);
    c.set(a < 0.5 ? T.stone : T.stone2); inst.setColorAt(i, c);
  });
  inst.receiveShadow = true; p.add(inst);
  rbox(p, x1 - x0, 0.02, z1 - z0, toon(0xb9ad98), (x0 + x1) / 2, 0.005, (z0 + z1) / 2, 0.01);
}
// 기와 지붕 한쪽 (처마 eave → 용마루 ridge, 길이 방향 = x) — 둥근 기와 줄을 겹쳐 쌓음
function tileSlope(p, W, zEave, yEave, zRidge, yRidge, cols, x = 0) {
  const len = Math.hypot(zRidge - zEave, yRidge - yEave), ang = Math.atan2(yRidge - yEave, Math.abs(zRidge - zEave));
  const dir = Math.sign(zRidge - zEave), rows = Math.max(3, Math.round(len / 0.3));
  const g = new THREE.Group(); g.position.set(x, yEave, zEave); g.rotation.x = dir > 0 ? -ang : ang; p.add(g);
  rbox(g, W, 0.06, len, toon(cols[2] ?? cols[0]), 0, 0.02, (dir * len) / 2, 0.02); // 밑판 (틈 메우기)
  const tw = 0.3, n = Math.round(W / tw), rl = len / rows + 0.08;
  const geo = new THREE.CylinderGeometry(tw * 0.5, tw * 0.5, rl, 8, 1, false, -Math.PI / 2, Math.PI); // 둥근 기와 (반원통)
  geo.rotateX(Math.PI / 2);
  const inst = new THREE.InstancedMesh(geo, toon(0xffffff), rows * n);
  const M = new THREE.Matrix4(), c = new THREE.Color(), r = seeded(rows * 7 + n);
  let k = 0;
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    M.makeScale(1, 0.55, 1).setPosition(-W / 2 + (j + 0.5) * (W / n), 0.05 + (i % 2) * 0.015, dir * ((i + 0.5) / rows) * len);
    inst.setMatrixAt(k, M); c.set(cols[(i + (r() < 0.25 ? 1 : 0)) % cols.length]); inst.setColorAt(k++, c);
  }
  inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
  return g;
}

/* 🚗 작은 차고 (참고 0-4): 둥근(아치) 지붕 + 민트 갈빗대 · 크림 벽 + 민트 아랫단 · 파란 셔터 문(반쯤 열림) · 빨간 로드스터 · 우편함·화분·화단·돌길 */
export function buildGarage({ light = true, car = null, open = false, plants = true } = {}) { // plants = 화단·화분 (내 집 차고는 false, 12/20) // light = 안 불빛(PointLight) — 광장(게임)에서는 끔: 진짜 빛은 모든 재질을 무겁게 함 · car = 🚗 집 앞 차고(6-4)의 09시 차 id (없으면 광장 섬 차고의 빨간 로드스터) · open = 셔터를 끝까지 올림(차가 잘 보이게)
  const g = new THREE.Group();
  const W = 3.4, D = 4.4, H = 2.0, B = 0.16;
  rbox(g, W + 0.3, B, D + 0.3, toon(COL.slab), 0, B / 2, 0, 0.05);
  rbox(g, W - 0.2, 0.02, D - 0.2, toon(0xc9c6c0), 0, B + 0.01, 0, 0.01);
  const gi = new THREE.Group(); gi.position.y = B; g.add(gi);
  const cream = { paint: 0xf7ecd4, trim: 0xf7ecd4, noBase: true };
  wall(gi, [-W / 2, -D / 2], [W / 2, -D / 2], { ...cream, h: H, arch: 2.75 });
  wall(gi, [-W / 2, D / 2], [W / 2, D / 2], { ...cream, h: H, arch: 2.75, holes: [{ k: 'door', u: W / 2, w: 2.5, h: 1.9 }], doorTrim: 0xf7ecd4 });
  wall(gi, [-W / 2, D / 2], [-W / 2, -D / 2], { ...cream, h: H });
  wall(gi, [W / 2, -D / 2], [W / 2, D / 2], { ...cream, h: H });
  const mint = toon(T.mint);
  for (const sx of [-1, 1]) rbox(gi, 0.03, 0.75, D + 0.02, mint, sx * (W / 2 + 0.09), 0.375, 0, 0.01);
  rbox(gi, W + 0.02, 0.75, 0.03, mint, 0, 0.375, -D / 2 - 0.09, 0.01);
  for (const sx of [-1, 1]) rbox(gi, 0.45, 0.75, 0.03, mint, sx * (W / 2 - 0.22), 0.375, D / 2 + 0.09, 0.01);
  // 아치 지붕: 기와 띠 5줄 + 민트 갈빗대
  const arch = (rx, ry, th) => {
    const s = new THREE.Shape(), n = 20;
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; s.lineTo(Math.cos(a) * rx, Math.sin(a) * ry); }
    for (let i = n; i >= 0; i--) { const a = (i / n) * Math.PI; s.lineTo(Math.cos(a) * (rx - th), Math.sin(a) * (ry - th)); }
    return s;
  };
  const roofY = B + H - 0.05, rx = W / 2 + 0.32, ry = 0.88, segs = 5, L = D + 0.5;
  for (let i = 0; i < segs; i++) {
    const geo = new THREE.ExtrudeGeometry(arch(rx, ry, 0.13), { depth: L / segs - 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    const m = new THREE.Mesh(geo, toon([T.terra, T.terra2, T.terra3][i % 3])); m.position.set(0, roofY, -L / 2 + (i * L) / segs + 0.025); m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  for (let i = 1; i < segs; i++) {
    const geo = new THREE.ExtrudeGeometry(arch(rx + 0.05, ry + 0.05, 0.2), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    const m = new THREE.Mesh(geo, mint); m.position.set(0, roofY, -L / 2 + (i * L) / segs - 0.04); m.castShadow = true; g.add(m);
  }
  // 물받이 + 홈통
  const steel = toon(T.steel);
  for (const sx of [-1, 1]) { const gt = cyl(g, 0.06, 0.06, L, steel, sx * (rx + 0.02), roofY + 0.02, 0, 10); gt.rotation.x = Math.PI / 2; }
  cyl(g, 0.045, 0.045, roofY, steel, -(rx + 0.02), roofY / 2, D / 2 + 0.05, 10);
  // 셔터 문: 파란 문틀 + 말린 통 + 반쯤 내려온 판
  const blue = toon(0x4a72b0);
  for (const sx of [-1, 1]) rbox(g, 0.18, 2.05, 0.3, blue, sx * 1.33, B + 1.02, D / 2 + 0.1, 0.03);
  rbox(g, 2.9, 0.22, 0.32, blue, 0, B + 2.06, D / 2 + 0.1, 0.04);
  rbox(g, 2.66, 0.28, 0.34, blue, 0, B + 2.3, D / 2 + 0.06, 0.08);
  const slats = open ? 1 : 5; // 열림 = 말린 통 아래 한 줄만
  const shut = (g.userData.shutter = []); // 광장 섬 차고: 차가 드나들 때 올라감 (campusIsland.js에서 한 덩어리로)
  for (let i = 0; i < slats; i++) shut.push(rbox(g, 2.48, 0.12, 0.04, toon(0xc3cad3), 0, B + 1.86 - i * 0.13, D / 2 + 0.02, 0.02));
  if (!open) shut.push(rbox(g, 0.5, 0.05, 0.06, toon(0x8a93a0), 0, B + 1.25, D / 2 + 0.06, 0.02));
  // 안: 빨간 로드스터 + 작업대·공구판
  const cm = car ? makeHomeCar(car, { parked: true }) : makeCar('roadster', 0xe0333c); cm.scale.setScalar(0.62); cm.rotation.y = Math.PI; cm.position.set(-0.3, B + 0.02, 0.35); g.add(cm);
  if (car) { const bb = new THREE.Box3().setFromObject(cm); cm.position.z += D / 2 - 0.08 - bb.max.z; } // 🚗 집 앞 차고: 차 앞을 문턱까지 (어두운 안쪽에 묻히지 않게)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); bulb.position.set(0, B + 2.3, -0.3); g.add(bulb);
  if (light) { const inl = new THREE.PointLight(0xffe2b0, 2.2, 6, 1.4); inl.position.set(0, B + 2.1, 0); g.add(inl); } // 안 불빛 (어두운 굴 안 같지 않게)
  nightPanel(g, W - 0.4, 1.7, 0, B + 1.0, -D / 2 + 0.1); // 밤: 안쪽 뒷벽이 따뜻하게
  g.userData.car = cm;
  rbox(g, 0.9, 0.06, 0.5, toon(0x4a72b0), 1.1, B + 0.75, -1.55, 0.02);
  for (const sx of [-1, 1]) rbox(g, 0.05, 0.74, 0.05, steel, 1.1 + sx * 0.4, B + 0.37, -1.55, 0.01);
  rbox(g, 1.0, 0.7, 0.04, toon(0xe5c99a), 1.05, B + 1.4, -D / 2 + 0.12, 0.02);
  for (const [x, h, c] of [[0.8, 0.36, 0x8a93a0], [1.0, 0.3, 0xe0333c], [1.2, 0.4, 0x8a93a0], [1.38, 0.25, 0x3f6fb5]]) rbox(g, 0.05, h, 0.03, toon(c), x, B + 1.45, -D / 2 + 0.16, 0.01);
  // 바깥: 돌길 · 화단 · 화분 · 우편함
  cobbles(g, -1.35, D / 2 + 0.17, 1.35, D / 2 + 2.6, 4);
  if (plants) {
    flowerBed(g, -W / 2 - 0.6, 0.4, 0.75, 3.0, 5);
    const pl = makeFurniture('plant'); pl.scale.setScalar(1.2); pl.position.set(-W / 2 - 0.45, 0, D / 2 + 0.7); g.add(pl);
  }
  const mb = new THREE.Group(); mb.position.set(W / 2 + 0.5, 0, D / 2 + 0.75); g.add(mb);
  rbox(mb, 0.08, 1.0, 0.08, toon(T.wood), 0, 0.5, 0, 0.02);
  rbox(mb, 0.28, 0.24, 0.42, toon(0xc98f5c), 0, 1.08, 0, 0.1);
  rbox(mb, 0.03, 0.16, 0.08, toon(0xe0333c), 0.16, 1.18, -0.08, 0.01);
  return g;
}

/* 🛋️ 가구점 (참고 0-5): 크림 벽 + 나무 기둥·보 · 주황 기와 박공지붕 + 가운데 앞 박공 · 줄무늬 차양 · 큰 진열창(소파·스탠드·러그) · 유리 문 · 밖 의자 세트·입간판·화분 */
function sofa(p, x, z, ry = 0, col = 0xf2d6c4) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; p.add(s);
  const m = toon(col);
  rbox(s, 1.5, 0.28, 0.66, m, 0, 0.24, 0, 0.1);
  rbox(s, 1.5, 0.45, 0.2, m, 0, 0.55, -0.24, 0.09);
  for (const sx of [-1, 1]) rbox(s, 0.2, 0.36, 0.66, m, sx * 0.72, 0.42, 0, 0.09);
  for (const sx of [-1, 1]) rbox(s, 0.62, 0.1, 0.5, toon(0xfbe6d8), sx * 0.31, 0.42, 0.04, 0.05);
  rbox(s, 0.3, 0.26, 0.1, toon(0xa8d5c2), -0.45, 0.58, -0.1, 0.05).rotation.z = 0.15;
  return s;
}
export function buildFurnitureShop() {
  const g = new THREE.Group();
  const W = 6.6, D = 4.4, H = 3.0, B = 0.18;
  rbox(g, W + 0.3, B, D + 0.3, toon(COL.slab), 0, B / 2, 0, 0.05);
  const gi = new THREE.Group(); gi.position.y = B; g.add(gi);
  const cr = 0xf6e7c8, timber = toon(0xb07a4a);
  rbox(gi, W - 0.2, 0.04, D - 0.2, toon(COL.oak), 0, 0.02, 0, 0.01); // 가게 마루
  wall(gi, [-W / 2, -D / 2], [W / 2, -D / 2], { paint: cr, h: H, noBase: true });
  wall(gi, [-W / 2, D / 2], [-W / 2, -D / 2], { paint: cr, h: H, peak: 4.5, noBase: true, holes: [{ k: 'win', u: 2.2, w: 1.0, y0: 1.0, y1: 2.1, cols: 2, rows: 2 }], frame: 0x9cc1b8 });
  wall(gi, [W / 2, -D / 2], [W / 2, D / 2], { paint: cr, h: H, peak: 4.5, noBase: true, holes: [{ k: 'round', u: 2.2, y: 3.4, r: 0.3 }], frame: 0x9cc1b8 });
  wall(gi, [-W / 2, D / 2], [W / 2, D / 2], {
    paint: cr, h: H, noBase: true, frame: 0x9cc1b8, holes: [
      { k: 'win', u: 4.45, w: 2.7, y0: 0.55, y1: 2.25, cols: 3, rows: 1, fw: 0.1 },
      { k: 'door', u: 1.95, w: 1.25, h: 2.2 },
      { k: 'round', u: 0.6, y: 1.6, r: 0.28 },
    ],
  });
  // 나무 기둥·보 (반목조)
  for (const x of [-W / 2 + 0.05, -1.45 + 0.05, W / 2 - 0.05]) rbox(gi, 0.16, H, 0.12, timber, x, H / 2, D / 2 + 0.1, 0.03);
  rbox(gi, W + 0.1, 0.16, 0.14, timber, 0, H - 0.08, D / 2 + 0.11, 0.03);
  rbox(gi, 2.9, 0.42, 0.06, toon(0xb9d3c0), 1.05 + 0.4 - 0.4, 0.27, D / 2 + 0.1, 0.03); // 진열창 아래 민트 판
  // 유리 문 두 짝
  for (const sx of [-1, 1]) {
    rbox(gi, 0.58, 2.15, 0.05, toon(0x9cc1b8), -1.3 + sx * 0.31, 1.08, D / 2, 0.02);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.8), new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.4, roughness: 0.05 })); gl.position.set(-1.3 + sx * 0.31, 1.12, D / 2 + 0.03); gi.add(gl);
    rbox(gi, 0.03, 0.35, 0.05, toon(T.gold), -1.3 + sx * 0.05, 1.1, D / 2 + 0.06, 0.01);
  }
  // 벽 등 (문 양옆)
  for (const x of [-2.15, -0.45]) { rbox(gi, 0.16, 0.26, 0.16, toon(0x3b3f48), x, 2.25, D / 2 + 0.17, 0.04); const lt = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); lt.position.set(x, 2.22, D / 2 + 0.26); gi.add(lt); }
  // 진열창 안: 소파·스탠드·러그·화분·의자
  const show = new THREE.Group(); show.position.y = 0.04; gi.add(show);
  nightPanel(gi, W - 0.5, H - 0.4, 0, (H - 0.4) / 2 + 0.1, -D / 2 + 0.1); // 밤: 진열창·문 너머 가게 안이 따뜻하게
  const rug = makeFurniture('rug'); rug.scale.setScalar(0.9); rug.position.set(1.2, 0, 0.6); show.add(rug);
  sofa(show, 1.15, 0.35);
  const lamp = makeFurniture('lamp'); lamp.position.set(2.45, 0, 0.2); show.add(lamp);
  fakeLampLight(lamp); // 진짜 빛(PointLight)은 광장 재질 전부를 무겁게 함 → 바닥·갓 둘레 은은한 빛 흉내로 (12/16 optimization.md 13번)
  const plant = makeFurniture('plant'); plant.position.set(-0.05, 0, 0.9); show.add(plant);
  const chair = makeFurniture('chair'); chair.position.set(2.5, 0, 1.25); chair.rotation.y = -0.6; show.add(chair);
  const shelf = makeFurniture('deskB'); shelf.position.set(1.2, 0, -1.7); show.add(shelf);
  const fr = makeFurniture('frame'); fr.position.set(-0.5, 1.6, -D / 2 + 0.1); show.add(fr);
  // 지붕: 주황 기와 박공 (용마루 = x 방향) + 앞 가운데 작은 박공
  const top = B + H, ridgeY = B + 4.5;
  const cols = [T.terra, T.terra2, T.terra3];
  tileSlope(g, W + 0.7, D / 2 + 0.45, top - 0.2, 0, ridgeY, cols);
  tileSlope(g, W + 0.7, -D / 2 - 0.45, top - 0.2, 0, ridgeY, cols);
  const ridge = cyl(g, 0.11, 0.11, W + 0.8, toon(T.terra3), 0, ridgeY + 0.08, 0, 10); ridge.rotation.z = Math.PI / 2;
  const gx = -1.4 - 0.35 + 1.6; // 앞 박공 가운데 (문과 진열창 사이 위)
  const gb = new THREE.Group(); gb.position.set(gx, top, D / 2 - 0.2); g.add(gb);
  wall(gb, [-1.15, 0.2], [1.15, 0.2], { paint: 0xd9ead9, h: 0.05, peak: 1.35, noBase: true, holes: [{ k: 'win', u: 1.15, w: 0.8, y0: 0.15, y1: 0.85, cols: 2, rows: 2 }], frame: 0x9cc1b8 });
  const gr = new THREE.Group(); gr.position.set(gx, top, D / 2 - 1.1); gr.rotation.y = Math.PI / 2; g.add(gr); // 앞 박공 지붕 (용마루 = 앞뒤)
  tileSlope(gr, 2.9, 1.45, -0.05, 0, 1.42, cols); tileSlope(gr, 2.9, -1.45, -0.05, 0, 1.42, cols);
  rbox(gb, 1.0, 0.18, 0.3, toon(0xd9825b), 0, 0.05, 0.42, 0.04); // 창 아래 꽃 상자
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), toon(COL.leaf2, { flatShading: true })); b.position.set(-0.36 + i * 0.24, 0.2, 0.45); gb.add(b); const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(T.flower)); f.position.set(-0.3 + i * 0.24, 0.3, 0.52); gb.add(f); }
  // 줄무늬 차양 (진열창 + 문 위)
  const aw = new THREE.Group(); aw.position.set(0.55, B + 2.62, D / 2 + 0.15); aw.rotation.x = 0.42; g.add(aw);
  const AW = 4.9, stripes = 14;
  for (let i = 0; i < stripes; i++) rbox(aw, AW / stripes, 0.05, 1.15, toon(i % 2 ? 0xfbf3e2 : 0x8fb6d8), -AW / 2 + (i + 0.5) * (AW / stripes), 0, 0.57, 0.015);
  for (let i = 0; i < stripes; i++) { // 앞 끝 물결 (아래로 늘어진 반원)
    const sc = new THREE.Mesh(new THREE.CircleGeometry(AW / stripes / 2, 12, Math.PI, Math.PI), toon(i % 2 ? 0xfbf3e2 : 0x8fb6d8, { side: THREE.DoubleSide }));
    sc.position.set(-AW / 2 + (i + 0.5) * (AW / stripes), 0, 1.15); sc.rotation.x = -0.42; aw.add(sc);
  }
  // 간판 (차양 위 나무 판) + 입간판
  rbox(g, 2.2, 0.48, 0.08, toon(0xb07a4a), 0.55, B + 2.82, D / 2 + 0.2, 0.04);
  sign(g, '가구점', ['#fff4d8'], 1.95, 0.36, 0.55, B + 2.82, D / 2 + 0.25, 0, '#9a6a3e');
  const ab = new THREE.Group(); ab.position.set(-3.0, 0, D / 2 + 1.1); ab.rotation.y = 0.35; g.add(ab);
  for (const sz of [-1, 1]) { const pnl = rbox(ab, 0.62, 0.95, 0.04, toon(0xc08a5a), 0, 0.5, sz * 0.13, 0.02); pnl.rotation.x = sz * 0.22; }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshBasicMaterial({ map: signTex('🛋️', ['#2b2a33'], { w: 256, h: 184, bg: '#fbf3e2' }) })); board.position.set(0, 0.6, 0.165); board.rotation.x = 0.22; ab.add(board);
  // 밖: 꽃 화분 · 의자 세트(러그 위 소파·의자·탁자)
  flowerBed(g, -2.6, D / 2 + 0.55, 0.9, 0.5, 8);
  for (const [x, s] of [[-0.35, 1.0], [2.95, 1.1]]) { const pp = makeFurniture('plant'); pp.scale.setScalar(s); pp.position.set(x, B, D / 2 + 0.45); g.add(pp); }
  const out = new THREE.Group(); out.position.set(W / 2 + 1.3, 0, D / 2 - 0.4); g.add(out);
  rbox(out, 1.9, 0.02, 1.5, toon(0xe9c9a0), 0, 0.01, 0, 0.01);
  sofa(out, 0, -0.45, 0, 0xc98f5c).scale.setScalar(0.85);
  rbox(out, 0.7, 0.06, 0.45, toon(0xb07a4a), 0, 0.38, 0.2, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(out, 0.05, 0.36, 0.05, toon(0xb07a4a), sx * 0.3, 0.18, 0.2 + sz * 0.18, 0.01);
  const ch = makeFurniture('chair'); ch.position.set(0.7, 0, 0.55); ch.rotation.y = -2.3; out.add(ch);
  return g;
}

/* 🏢 부동산 (참고 0-7 docs/dev/ref/home/0-7-key-roof-office.jpg, 12/15 다시 만듦):
   크림 벽 + 나무 기둥·보(반목조) · 돌 받침 · 파란 비늘 기와 박공지붕(용마루 = 가로) + 앞 지붕에 **큰 금 열쇠**(머리 = 집 모양 구멍, 길이 약 3.1m)
   · 앞: 하늘/크림 줄무늬 차양 + 큰 진열창(받침 위 집 모형 3채: 통나무·네모·유리 벽) + 꽃 상자 2개 · 물받이·홈통
   · 오른쪽 옆(+x): 하늘색 문 + 작은 창 + 박공 아치 창 + 철 받침에 매단 둥근 나무 간판 · 나무 의자·발판 · 굴뚝(뒤) · 화분·집 모양 우편함 · 앞 왼쪽 탁구 원탁 + 의자 2 + 둥근 러그
   그룹 +z = 앞(진열창·열쇠가 보이는 쪽), 문은 +x 옆면. 바닥 4.9×4.0m(받침) — 밖 물건까지 x −3.4~4.3 · z −2.3~4.4 */
const RE = { cream: 0xf3e4c4, timber: 0xb07a4a, timberDk: 0x8a5a34, stone: 0xb9b2a4, door: 0x8fbcd8, frame: 0x7f9cb8, tile: [0x5d86c2, 0x6f97cf, 0x5079b6, 0x82a7d8], gold: 0xf7c843 };
// 비늘 기와 한쪽 — 아래가 둥근 납작 기와를 반 칸씩 엇갈려 겹쳐 쌓음 (tileSlope와 같은 놓는 법)
function scaleSlope(p, W, zEave, yEave, zRidge, yRidge, x = 0) {
  const len = Math.hypot(zRidge - zEave, yRidge - yEave), ang = Math.atan2(yRidge - yEave, Math.abs(zRidge - zEave));
  const dir = Math.sign(zRidge - zEave);
  const g = new THREE.Group(); g.position.set(x, yEave, zEave); g.rotation.x = dir > 0 ? -ang : ang; p.add(g);
  rbox(g, W, 0.08, len, toon(0x46689c), 0, 0.0, (dir * len) / 2, 0.02); // 밑판
  const tw = 0.38, th = 0.42, rows = Math.max(4, Math.round(len / 0.3)), n = Math.ceil(W / tw);
  const sh = new THREE.Shape(), r = 0.17;
  sh.moveTo(-tw / 2 + r, 0); sh.lineTo(tw / 2 - r, 0); sh.quadraticCurveTo(tw / 2, 0, tw / 2, r); sh.lineTo(tw / 2, th); sh.lineTo(-tw / 2, th); sh.lineTo(-tw / 2, r); sh.quadraticCurveTo(-tw / 2, 0, -tw / 2 + r, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 3 }); // 가볍게 (기와 약 300장)
  geo.rotateX(-Math.PI / 2); geo.rotateY(dir > 0 ? 0 : Math.PI); // 둥근 아래 끝 = 처마 쪽
  const inst = new THREE.InstancedMesh(geo, toon(0xffffff), rows * (n + 1));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color(), rr = seeded(rows * 13 + n);
  let k = 0;
  for (let i = 0; i < rows; i++) for (let j = 0; j <= n; j++) {
    const xx = -W / 2 + (j + (i % 2 ? 0 : 0.5)) * (W / n);
    if (xx < -W / 2 + tw * 0.3 || xx > W / 2 - tw * 0.3) continue;
    Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), dir > 0 ? 0.1 : -0.1); // 아래 끝이 살짝 들려 겹친 느낌
    M.compose(new THREE.Vector3(xx, 0.06, dir * (i / rows) * len), Q, new THREE.Vector3(1, 1, 1)); inst.setMatrixAt(k, M);
    const v = rr(); c.set(RE.tile[v < 0.5 ? 0 : v < 0.75 ? 1 : v < 0.92 ? 2 : 3]); inst.setColorAt(k++, c);
  }
  inst.count = k; inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
  return g;
}
// 진열창 집 모형 (통나무 · 네모 · 유리 벽) — 한 변 약 0.5m
function miniHouse(kind) {
  const g = new THREE.Group();
  const prism = (w, h, d, col, y) => { // 세모 지붕 (용마루 = x 방향 아님, 앞뒤 z 방향 깊이 d)
    const geo = new THREE.CylinderGeometry(1, 1, d, 3); geo.rotateX(-Math.PI / 2); geo.rotateZ(0);
    const m = new THREE.Mesh(geo, toon(col, { flatShading: true })); m.scale.set(w / 1.732, h / 1.5, 1); m.position.y = y + h / 3; m.castShadow = true; return m;
  };
  if (kind === 'log') {
    for (let i = 0; i < 5; i++) { const l = cyl(g, 0.035, 0.035, 0.52, toon(i % 2 ? 0xa46d3f : 0xb47b4a), 0, 0.035 + i * 0.065, 0, 8); l.rotation.z = Math.PI / 2; const l2 = cyl(g, 0.035, 0.035, 0.38, toon(0xa46d3f), 0, 0.035 + i * 0.065, 0, 8); l2.rotation.x = Math.PI / 2; l2.position.x = 0.23; const l3 = l2.clone(); l3.position.x = -0.23; g.add(l3); }
    rbox(g, 0.44, 0.3, 0.32, toon(0x9c6a43), 0, 0.17, 0, 0.02);
    rbox(g, 0.1, 0.1, 0.02, toon(COL.glass), 0.08, 0.17, 0.165, 0.01); rbox(g, 0.08, 0.16, 0.02, toon(0x6e4a2b), -0.1, 0.11, 0.165, 0.01);
    g.add(prism(0.6, 0.2, 0.46, 0x8a5a34, 0.32));
  } else if (kind === 'cream') {
    rbox(g, 0.46, 0.34, 0.36, toon(0xf4e6c6), 0, 0.17, 0, 0.02);
    for (const x of [-0.12, 0.12]) rbox(g, 0.09, 0.1, 0.02, toon(0x8fb6d8), x, 0.22, 0.18, 0.01);
    rbox(g, 0.08, 0.14, 0.02, toon(0xa0603a), 0, 0.08, 0.18, 0.01);
    g.add(prism(0.58, 0.22, 0.44, 0xa86040, 0.34));
    rbox(g, 0.06, 0.12, 0.06, toon(0xd9b8a0), 0.14, 0.52, -0.06, 0.01);
  } else {
    rbox(g, 0.5, 0.2, 0.38, toon(0xf6f6f2), 0, 0.1, 0, 0.02);
    rbox(g, 0.3, 0.18, 0.34, toon(0xf6f6f2), -0.08, 0.29, -0.01, 0.02);
    rbox(g, 0.42, 0.12, 0.02, toon(0x4a5866), 0.0, 0.1, 0.19, 0.01); rbox(g, 0.22, 0.1, 0.02, toon(0x4a5866), -0.08, 0.3, 0.165, 0.01);
    rbox(g, 0.18, 0.02, 0.36, toon(0x9a9a96), 0.15, 0.21, 0, 0.01);
    rbox(g, 0.56, 0.03, 0.44, toon(0x8cc46a), 0, -0.01, 0, 0.01);
  }
  return g;
}
// 큰 금 열쇠 (참고 0-7: 지붕 위 비스듬히) — 머리 = 집 모양 오각형 + 집 모양 구멍, 자루 + 이 2개. 납작하게 누운 상태(+x = 자루 끝)
function bigKey() {
  const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: RE.gold, metalness: 0.3, roughness: 0.28, emissive: 0x6a4a00, emissiveIntensity: 0.35 });
  gold.userData.glow = [0.35, 1.25]; // 밤에 조금 더 반짝 (광장 밤 불빛)
  const house = (w, h, roof) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - roof); s.lineTo(0, h / 2); s.lineTo(-w / 2, h / 2 - roof); s.lineTo(-w / 2, -h / 2); return s; };
  const head = house(1.05, 1.2, 0.42); head.holes.push(house(0.56, 0.68, 0.24));
  const hg = new THREE.ExtrudeGeometry(head, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  hg.rotateZ(Math.PI / 2); // 집 뾰족한 쪽 = −x (자루 반대)
  hg.rotateX(-Math.PI / 2); // 납작하게 눕힘
  const h = new THREE.Mesh(hg, gold); h.castShadow = true; g.add(h);
  const shaft = cyl(g, 0.11, 0.11, 1.95, gold, 0, 0, 0, 16); shaft.rotation.z = Math.PI / 2; shaft.position.set(0.55 + 0.97, 0.07, 0);
  for (const x of [0.6, 0.78]) { const r = cyl(g, 0.15, 0.15, 0.07, gold, x, 0.07, 0, 16); r.rotation.z = Math.PI / 2; }
  const end = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), gold); end.position.set(2.5, 0.07, 0); g.add(end);
  rbox(g, 0.18, 0.13, 0.42, gold, 2.28, 0.06, 0.25, 0.03); rbox(g, 0.18, 0.13, 0.3, gold, 1.98, 0.06, 0.2, 0.03); rbox(g, 0.12, 0.13, 0.14, gold, 2.28, 0.06, 0.5, 0.03); // 이 (아래쪽 = 처마 쪽으로)
  return g;
}
export function buildRealEstate() {
  const g = new THREE.Group();
  const W = 4.6, D = 3.7, H = 2.75, B = 0.3; // 벽 바깥 크기 · 벽 높이 · 돌 받침
  const timber = toon(RE.timber), timberDk = toon(RE.timberDk);
  rbox(g, W + 0.3, B, D + 0.3, toon(RE.stone), 0, B / 2, 0, 0.05); // 돌 받침
  for (let i = 0; i < 9; i++) rbox(g, 0.5, 0.012, 0.02, toon(0x9d978a), -W / 2 + 0.3 + i * 0.52, B * (i % 2 ? 0.35 : 0.65), D / 2 + 0.155, 0.003); // 받침 돌 줄눈
  const gi = new THREE.Group(); gi.position.y = B; g.add(gi);
  rbox(gi, W - 0.2, 0.04, D - 0.2, toon(COL.pale), 0, 0.02, 0, 0.01);
  const peak = H + 1.75;
  wall(gi, [W / 2, -D / 2], [-W / 2, -D / 2], { paint: RE.cream, h: H, noBase: true }); // 뒤
  wall(gi, [-W / 2, D / 2], [-W / 2, -D / 2], { paint: RE.cream, h: H, peak, noBase: true, holes: [{ k: 'win', u: D / 2, w: 0.55, y0: 3.05, y1: 3.75, cols: 1, rows: 2 }], frame: RE.frame }); // 왼쪽 박공
  wall(gi, [W / 2, -D / 2], [W / 2, D / 2], { // 오른쪽 박공: 작은 창 · 하늘색 문 · 위 아치 창
    paint: RE.cream, h: H, peak, noBase: true, frame: RE.frame, doorTrim: RE.timber,
    holes: [{ k: 'win', u: 0.95, w: 0.6, y0: 1.05, y1: 2.0, cols: 1, rows: 2 }, { k: 'door', u: 2.45, w: 0.95, h: 2.15, panel: RE.door }, { k: 'win', u: D / 2, w: 0.5, y0: 3.0, y1: 3.75, cols: 1, rows: 2 }],
  });
  wall(gi, [-W / 2, D / 2], [W / 2, D / 2], { paint: RE.cream, h: H, noBase: true, frame: RE.frame, holes: [{ k: 'win', u: 2.05, w: 3.3, y0: 0.55, y1: 2.15, cols: 1, rows: 1, fw: 0.11 }] }); // 앞 큰 진열창
  // 반목조: 모서리 기둥 · 벽 위 보 · 진열창 옆 기둥 · 박공 안 대각 보
  const T2 = 0.17;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(gi, T2, H, T2, timber, sx * (W / 2 + 0.02), H / 2, sz * (D / 2 + 0.02), 0.03);
  rbox(gi, W + 0.24, T2, T2, timber, 0, H - 0.04, D / 2 + 0.06, 0.03); rbox(gi, W + 0.24, T2, T2, timber, 0, H - 0.04, -D / 2 - 0.06, 0.03);
  for (const x of [-W / 2 + 0.3, W / 2 - 0.25]) rbox(gi, 0.15, H - 0.2, 0.12, timber, x, (H - 0.2) / 2, D / 2 + 0.07, 0.03);
  for (const sx of [-1, 1]) {
    const X = sx * (W / 2 + 0.09);
    rbox(gi, 0.12, T2, D + 0.2, timber, X, H - 0.04, 0, 0.03);
    beamBetween(gi, [X, H, -D / 2 + 0.25], [X, H + 1.05, -0.32], 0.11, 0.14, timberDk); beamBetween(gi, [X, H, D / 2 - 0.25], [X, H + 1.05, 0.32], 0.11, 0.14, timberDk);
    if (sx > 0) { rbox(gi, 0.12, H - 0.1, 0.14, timber, X, (H - 0.1) / 2, -D / 2 + 1.75, 0.03); rbox(gi, 0.12, 0.14, 1.2, timberDk, X, 1.55, -D / 2 + 0.95, 0.03); }
  }
  // 진열창 안: 나무 받침 3개 + 집 모형 3채
  nightPanel(gi, 3.4, 1.65, -W / 2 + 2.05, 1.38, D / 2 - 0.95); // 밤: 진열장 뒤 따뜻한 불빛
  ['log', 'cream', 'glass'].forEach((kind, i) => {
    const x = -W / 2 + 0.95 + i * 1.12, z = D / 2 - 0.45;
    rbox(gi, 0.86, 0.06, 0.5, toon(0xc59565), x, 0.68, z, 0.02);
    for (const sx of [-1, 1]) rbox(gi, 0.06, 0.66, 0.4, toon(0xa9784b), x + sx * 0.36, 0.33, z, 0.01);
    const m = miniHouse(kind); m.position.set(x, 0.71, z); m.rotation.y = -0.25; gi.add(m);
  });
  // 지붕: 파란 비늘 기와 (용마루 = 가로) + 박공 나무 판 + 용마루
  const top = B + H, ridgeY = B + peak, ov = 0.32;
  const front = scaleSlope(g, W + 0.7, D / 2 + ov, top - 0.3, 0, ridgeY);
  scaleSlope(g, W + 0.7, -D / 2 - ov, top - 0.3, 0, ridgeY);
  const ridge = rbox(g, W + 0.75, 0.16, 0.24, toon(0x46689c), 0, ridgeY + 0.1, 0, 0.06);
  ridge.castShadow = true;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beamBetween(g, [sx * (W / 2 + 0.33), top - 0.32, sz * (D / 2 + ov)], [sx * (W / 2 + 0.33), ridgeY + 0.05, 0], 0.1, 0.22, timber); // 박공 판
  // 물받이 + 홈통 (앞 처마, 왼쪽 모서리로 내려옴)
  const steel = toon(0x8a9098);
  const gt = cyl(g, 0.07, 0.07, W + 0.7, steel, 0, top - 0.36, D / 2 + ov + 0.04, 10); gt.rotation.z = Math.PI / 2;
  cyl(g, 0.05, 0.05, top - 0.36, steel, -W / 2 - 0.2, (top - 0.36) / 2, D / 2 + 0.3, 10);
  // 굴뚝 (뒤 지붕, 왼쪽 가운데)
  rbox(g, 0.55, 1.5, 0.55, toon(0xd8bfa6), -0.9, ridgeY - 0.35, -0.85, 0.04);
  rbox(g, 0.66, 0.14, 0.66, toon(0xbfb6a8), -0.9, ridgeY + 0.44, -0.85, 0.03);
  // 🔑 큰 금 열쇠: 앞 지붕 위에 비스듬히 누움 (머리 = 왼쪽 위 용마루 근처, 자루 끝 = 오른쪽 아래)
  const key = bigKey(); key.position.set(-1.7, 0.13, -2.15); key.rotation.y = -0.36; key.scale.setScalar(1.2); front.add(key);
  // 줄무늬 차양 (진열창 위)
  const aw = new THREE.Group(); aw.position.set(-W / 2 + 2.05, B + 2.42, D / 2 + 0.12); aw.rotation.x = 0.42; g.add(aw);
  const AW = 3.75, stripes = 11, awc = [0x9fc4e0, 0xfbf3e2];
  for (let i = 0; i < stripes; i++) rbox(aw, AW / stripes, 0.05, 1.2, toon(awc[i % 2]), -AW / 2 + (i + 0.5) * (AW / stripes), 0, 0.6, 0.015);
  for (let i = 0; i < stripes; i++) {
    const sc = new THREE.Mesh(new THREE.CircleGeometry(AW / stripes / 2, 12, Math.PI, Math.PI), toon(awc[i % 2], { side: THREE.DoubleSide }));
    sc.position.set(-AW / 2 + (i + 0.5) * (AW / stripes), 0, 1.2); sc.rotation.x = -0.42; aw.add(sc);
  }
  for (const sx of [-1, 1]) beamBetween(g, [-W / 2 + 2.05 + sx * 1.8, B + 1.95, D / 2 + 0.12], [-W / 2 + 2.05 + sx * 1.8, B + 2.0, D / 2 + 1.1], 0.035, 0.035, toon(0x3b3f48));
  // 꽃 상자 2개 (진열창 아래 땅)
  const r = seeded(77);
  for (const x of [-W / 2 + 1.15, -W / 2 + 2.95]) {
    rbox(g, 1.55, 0.42, 0.48, toon(0xb98552), x, 0.21, D / 2 + 0.5, 0.03);
    for (const dy of [0.12, 0.28]) rbox(g, 1.57, 0.02, 0.5, toon(0x9c6a43), x, dy, D / 2 + 0.5, 0.005);
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), toon(i % 2 ? COL.leaf : COL.leaf2, { flatShading: true })); b.position.set(x - 0.6 + i * 0.24, 0.48, D / 2 + 0.5); g.add(b);
      for (let k = 0; k < 2; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), toon([T.flower, T.flower2, 0xfffaf0, 0xffb07a][Math.floor(r() * 4)])); f.position.set(x - 0.65 + i * 0.24 + r() * 0.14, 0.6 + r() * 0.06, D / 2 + 0.42 + r() * 0.2); g.add(f); }
    }
  }
  // 둥근 나무 간판 (오른쪽 앞 모서리, 철 받침에 매달림 — 앞·옆 둘 다 보이게 45도)
  const sg = new THREE.Group(); sg.position.set(W / 2 + 0.1, B + 2.25, D / 2 + 0.1); sg.rotation.y = Math.PI / 4; g.add(sg);
  const iron = toon(0x2f3238);
  rbox(sg, 0.05, 0.05, 1.0, iron, 0, 0, 0.5, 0.01);
  const curl = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 16, Math.PI * 1.4), iron); curl.rotation.y = Math.PI / 2; curl.position.set(0, -0.14, 0.2); sg.add(curl);
  for (const z of [0.3, 0.85]) rbox(sg, 0.02, 0.18, 0.02, iron, 0, -0.1, z, 0.005);
  const disc = cyl(sg, 0.4, 0.4, 0.07, toon(0xc8955e), 0, -0.55, 0.58, 28); disc.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 32), toon(0x9c6a43)); rim.rotation.y = Math.PI / 2; rim.position.set(0, -0.55, 0.58); sg.add(rim);
  const st = signTex('부동산', ['#5a3a1e'], { w: 256, h: 256, bg: '#c8955e', icon: (c, w, ih) => { c.font = `${Math.round(ih * 0.8)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🔑', w / 2, ih * 0.55); }, iconH: 0.45 });
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.34, 28), new THREE.MeshBasicMaterial({ map: st })); f.position.set(sx * 0.04, -0.55, 0.58); f.rotation.y = sx * Math.PI / 2; sg.add(f); }
  // 옆(+x) 문 앞: 발판 · 나무 의자 · 화분 · 집 모양 우편함
  const doorZ = -D / 2 + 2.45;
  rbox(g, 0.55, 0.03, 0.95, toon(0xc9a46a), W / 2 + 0.45, 0.02, doorZ, 0.01);
  rbox(g, 0.45, B - 0.02, 1.1, toon(RE.stone), W / 2 + 0.3, (B - 0.02) / 2, doorZ, 0.03); // 문턱 계단
  const ch = new THREE.Group(); ch.position.set(W / 2 + 0.55, 0, D / 2 + 0.25); ch.rotation.y = -Math.PI / 2 - 0.3; g.add(ch);
  rbox(ch, 0.62, 0.07, 0.5, toon(0xb47b4a), 0, 0.45, 0, 0.02);
  for (let i = 0; i < 4; i++) rbox(ch, 0.07, 0.5, 0.04, toon(0xb47b4a), -0.24 + i * 0.16, 0.75, -0.23, 0.01);
  rbox(ch, 0.66, 0.07, 0.06, toon(0xa46d3f), 0, 1.02, -0.23, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(ch, 0.06, 0.45, 0.06, toon(0xa46d3f), sx * 0.27, 0.22, sz * 0.2, 0.01);
  for (const sx of [-1, 1]) rbox(ch, 0.06, 0.06, 0.46, toon(0xa46d3f), sx * 0.3, 0.68, 0, 0.01);
  const p1 = makeFurniture('plant'); p1.scale.setScalar(1.05); p1.position.set(W / 2 + 0.5, 0, -D / 2 + 0.45); g.add(p1);
  const p2 = makeFurniture('plant'); p2.scale.setScalar(1.2); p2.position.set(-W / 2 - 0.45, 0, D / 2 + 0.55); g.add(p2);
  const mb = new THREE.Group(); mb.position.set(W / 2 + 1.25, 0, -D / 2 + 0.2); mb.rotation.y = -Math.PI / 2; g.add(mb);
  rbox(mb, 0.09, 1.0, 0.09, toon(T.wood), 0, 0.5, 0, 0.02);
  rbox(mb, 0.42, 0.3, 0.34, toon(0xf4e6c6), 0, 1.12, 0, 0.04);
  rbox(mb, 0.24, 0.05, 0.02, toon(0xe0483e), 0, 1.06, 0.18, 0.01);
  const mr = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 3), toon(0xd27a5a, { flatShading: true })); mr.rotation.set(Math.PI / 2, 0, Math.PI / 2); mr.scale.set(0.55, 1, 1); mr.position.y = 1.33; mb.add(mr);
  // 앞 왼쪽: 탁구 원탁(파랑 + 흰 선 · 빨간 채 · 주황 공) + 나무 의자 2 + 둥근 러그
  const tt = new THREE.Group(); tt.position.set(-W / 2 + 0.2, 0, D / 2 + 2.0); g.add(tt);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), toon(0xcfae7a)); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.015; tt.add(rug);
  for (const rr2 of [0.55, 0.85]) { const ring = new THREE.Mesh(new THREE.RingGeometry(rr2, rr2 + 0.04, 32), toon(0xb8925a)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; tt.add(ring); }
  const top2 = cyl(tt, 0.55, 0.55, 0.05, toon(0x3f6fb5), 0, 0.72, 0, 28);
  rbox(tt, 1.08, 0.006, 0.025, toon(0xffffff), 0, 0.748, 0, 0.002); top2.receiveShadow = true;
  for (const a of [0.6, -0.6]) { const leg = rbox(tt, 0.05, 0.85, 0.05, toon(0x2f5a9a), 0, 0.36, 0, 0.01); leg.rotation.z = a; }
  const pad = cyl(tt, 0.11, 0.11, 0.02, toon(0xe0333c), 0.14, 0.76, -0.12, 16); pad.rotation.y = 0.5;
  rbox(tt, 0.14, 0.02, 0.04, toon(0xc08a5a), 0.3, 0.76, -0.04, 0.005).rotation.y = -0.4;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), toon(0xff8a3d)); ball.position.set(-0.12, 0.79, 0.1); tt.add(ball);
  for (const [x, z] of [[-0.85, 0.15], [0.8, 0.35]]) { const s2 = new THREE.Group(); s2.position.set(x, 0, z); tt.add(s2); cyl(s2, 0.2, 0.2, 0.07, toon(0xb47b4a), 0, 0.48, 0, 16); for (let i = 0; i < 3; i++) { const l = rbox(s2, 0.05, 0.48, 0.05, toon(0xa46d3f), Math.cos(i * 2.1) * 0.12, 0.23, Math.sin(i * 2.1) * 0.12, 0.01); l.rotation.z = Math.cos(i * 2.1) * 0.12; } }
  return g;
}
