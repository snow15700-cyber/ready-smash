// 🏠 내 집 — 광장에 새로 짓는 건물 3채 (docs/dev/home.md 0단계 묶음 ③): 🚗 작은 차고 · 🛋️ 가구점 · 🏢 부동산
// 참고 그림: 차고 0-4 · 가구점 0-5 (docs/dev/ref/home/) · 부동산은 그림 전(프롬프트 home-prompts.md 0-7).
// 그룹 +z = 앞(문). 바닥 = y 0. 글자 간판은 코드로(시안 그림엔 글자 없음).
import * as THREE from 'three';
import { makeCar } from '../../arena-cars.js';
import { seeded } from '../../arena-kit.js';
import { signTex } from '../../campusShops.js';
import { COL, bush, houseKit, rbox, toon, wall } from './homeBuild.js';
import { makeFurniture } from './furniture.js';
import { HOUSE_PLANS } from './plans.js';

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
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a * 6); M.compose(new THREE.Vector3(x, 0.03, z), Q, new THREE.Vector3(s, 0.05, s * 0.9)); inst.setMatrixAt(i, M);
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
export function buildGarage() {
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
  for (let i = 0; i < 5; i++) rbox(g, 2.48, 0.12, 0.04, toon(0xc3cad3), 0, B + 1.86 - i * 0.13, D / 2 + 0.02, 0.02);
  rbox(g, 0.5, 0.05, 0.06, toon(0x8a93a0), 0, B + 1.25, D / 2 + 0.06, 0.02);
  // 안: 빨간 로드스터 + 작업대·공구판
  const car = makeCar('roadster', 0xe0333c); car.scale.setScalar(0.62); car.rotation.y = Math.PI; car.position.set(-0.3, B + 0.02, 0.35); g.add(car);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); bulb.position.set(0, B + 2.3, -0.3); g.add(bulb);
  const inl = new THREE.PointLight(0xffe2b0, 2.2, 6, 1.4); inl.position.set(0, B + 2.1, 0); g.add(inl); // 안 불빛 (어두운 굴 안 같지 않게)
  g.userData.car = car;
  rbox(g, 0.9, 0.06, 0.5, toon(0x4a72b0), 1.1, B + 0.75, -1.55, 0.02);
  for (const sx of [-1, 1]) rbox(g, 0.05, 0.74, 0.05, steel, 1.1 + sx * 0.4, B + 0.37, -1.55, 0.01);
  rbox(g, 1.0, 0.7, 0.04, toon(0xe5c99a), 1.05, B + 1.4, -D / 2 + 0.12, 0.02);
  for (const [x, h, c] of [[0.8, 0.36, 0x8a93a0], [1.0, 0.3, 0xe0333c], [1.2, 0.4, 0x8a93a0], [1.38, 0.25, 0x3f6fb5]]) rbox(g, 0.05, h, 0.03, toon(c), x, B + 1.45, -D / 2 + 0.16, 0.01);
  // 바깥: 돌길 · 화단 · 화분 · 우편함
  cobbles(g, -1.35, D / 2 + 0.17, 1.35, D / 2 + 2.6, 4);
  flowerBed(g, -W / 2 - 0.6, 0.4, 0.75, 3.0, 5);
  const pl = makeFurniture('plant'); pl.scale.setScalar(1.2); pl.position.set(-W / 2 - 0.45, 0, D / 2 + 0.7); g.add(pl);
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
  const rug = makeFurniture('rug'); rug.scale.setScalar(0.9); rug.position.set(1.2, 0, 0.6); show.add(rug);
  sofa(show, 1.15, 0.35);
  const lamp = makeFurniture('lamp'); lamp.position.set(2.45, 0, 0.2); show.add(lamp);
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

/* 🏢 부동산 (그림 전 — 프롬프트 0-7 생각대로): 작은 집 모양 · 파란 기와 박공지붕 + 굴뚝 · 큰 진열창 안에 집 모형 3채(우리 집 안 1-A·2-A·3-B를 작게) · 문 위 금 열쇠 · 동그란 간판 */
export function buildRealEstate() {
  const g = new THREE.Group();
  const W = 5.2, D = 4.0, H = 2.7, B = 0.18;
  rbox(g, W + 0.3, B, D + 0.3, toon(COL.slab), 0, B / 2, 0, 0.05);
  const gi = new THREE.Group(); gi.position.y = B; g.add(gi);
  const wallC = 0xfaf0dc;
  rbox(gi, W - 0.2, 0.04, D - 0.2, toon(COL.pale), 0, 0.02, 0, 0.01);
  wall(gi, [-W / 2, -D / 2], [W / 2, -D / 2], { paint: wallC, h: H, noBase: true });
  wall(gi, [-W / 2, D / 2], [-W / 2, -D / 2], { paint: wallC, h: H, peak: 4.1, noBase: true, holes: [{ k: 'round', u: 2.0, y: 3.15, r: 0.28 }], frame: 0x6f9fd8 });
  wall(gi, [W / 2, -D / 2], [W / 2, D / 2], { paint: wallC, h: H, peak: 4.1, noBase: true, holes: [{ k: 'win', u: 2.0, w: 0.9, y0: 1.0, y1: 2.0, cols: 2, rows: 2 }], frame: 0x6f9fd8 });
  wall(gi, [-W / 2, D / 2], [W / 2, D / 2], {
    paint: wallC, h: H, noBase: true, frame: 0x6f9fd8, holes: [
      { k: 'door', u: 1.25, w: 1.05, h: 2.1, panel: 0x3f6fb5 },
      { k: 'win', u: 3.55, w: 2.4, y0: 0.6, y1: 2.15, cols: 3, rows: 1, fw: 0.1 },
    ],
  });
  rbox(gi, W + 0.02, 0.55, 0.04, toon(0xcfe3f2), 0, 0.28, D / 2 + 0.1, 0.02); // 아래 하늘색 띠
  for (const sx of [-1, 1]) rbox(gi, 0.04, 0.55, D + 0.02, toon(0xcfe3f2), sx * (W / 2 + 0.1), 0.28, 0, 0.02);
  // 진열창 안: 받침 3개 + 집 모형 (시안 1-A · 2-A · 3-B)
  const disp = new THREE.Group(); disp.position.set(-W / 2 + 3.55, 0, D / 2 - 0.55); gi.add(disp);
  [['1-A', -0.75, 0.085], ['2-A', 0, 0.055], ['3-B', 0.75, 0.045]].forEach(([id, x, s], i) => {
    cyl(disp, 0.3, 0.32, 0.55 + (i % 2) * 0.12, toon(i % 2 ? 0xfbf3e2 : 0xd8e8f5), x, (0.55 + (i % 2) * 0.12) / 2, 0, 20);
    const k = houseKit(); HOUSE_PLANS.find((p) => p.id === id).build(k);
    k.grids.forEach((m) => (m.visible = false));
    k.root.scale.setScalar(s); k.root.position.set(x, 0.55 + (i % 2) * 0.12 + 0.03, 0); k.root.rotation.y = -0.5; disp.add(k.root);
  });
  // 지붕: 파란 기와 박공 + 굴뚝
  const top = B + H, ridgeY = B + 4.1, cols = [T.roofBlue, T.roofBlue2, 0x4572b0];
  tileSlope(g, W + 0.6, D / 2 + 0.42, top - 0.2, 0, ridgeY, cols);
  tileSlope(g, W + 0.6, -D / 2 - 0.42, top - 0.2, 0, ridgeY, cols);
  const ridge = cyl(g, 0.1, 0.1, W + 0.7, toon(0x3b5f96), 0, ridgeY + 0.07, 0, 10); ridge.rotation.z = Math.PI / 2;
  rbox(g, 0.5, 1.1, 0.5, toon(0xd9825b), 1.5, ridgeY - 0.1, -0.7, 0.05); rbox(g, 0.6, 0.12, 0.6, toon(0xc96c50), 1.5, ridgeY + 0.47, -0.7, 0.04);
  // 문 위 금 열쇠 + 동그란 간판
  const key = new THREE.Group(); key.position.set(-W / 2 + 1.25, B + 2.3, D / 2 + 0.16); g.add(key);
  const gold = new THREE.MeshStandardMaterial({ color: T.gold, metalness: 0.6, roughness: 0.3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 24), gold); ring.position.x = -0.32; key.add(ring);
  const shaft = rbox(key, 0.5, 0.07, 0.07, gold, 0.03, 0, 0, 0.02); shaft.castShadow = true;
  for (const x of [0.16, 0.26]) rbox(key, 0.05, 0.13, 0.06, gold, x, -0.08, 0, 0.01);
  const plate = new THREE.Group(); plate.position.set(0, B + 3.25, D / 2 + 0.55); g.add(plate);
  const disc = cyl(plate, 0.48, 0.48, 0.08, toon(0xfbf3e2), 0, 0, 0, 32); disc.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 8, 40), toon(0x3f6fb5)); plate.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ map: signTex('부동산', ['#3f6fb5'], { w: 256, h: 256, bg: '#fbf3e2', icon: (c, w, ih) => { c.font = `${Math.round(ih * 0.8)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🏠', w / 2, ih * 0.55); }, iconH: 0.5 }) }));
  face.position.z = 0.05; plate.add(face);
  // 밖: 꽃 상자 · 화분 · 벤치 · 집 모양 우편함
  rbox(g, 2.3, 0.22, 0.32, toon(0xd9825b), -W / 2 + 3.55, B + 0.5, D / 2 + 0.3, 0.04);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), toon(i % 2 ? COL.leaf : COL.leaf2, { flatShading: true })); b.position.set(-W / 2 + 2.6 + i * 0.38, B + 0.68, D / 2 + 0.32); g.add(b); const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(i % 2 ? T.flower : T.flower2)); f.position.set(-W / 2 + 2.7 + i * 0.38, B + 0.8, D / 2 + 0.42); g.add(f); }
  const pl = makeFurniture('plant'); pl.scale.setScalar(1.15); pl.position.set(-W / 2 + 0.35, 0, D / 2 + 0.6); g.add(pl);
  const bench = new THREE.Group(); bench.position.set(W / 2 + 0.75, 0, 0.6); bench.rotation.y = -Math.PI / 2; g.add(bench);
  rbox(bench, 1.4, 0.07, 0.45, toon(T.wood), 0, 0.42, 0, 0.02); rbox(bench, 1.4, 0.35, 0.06, toon(T.wood), 0, 0.7, -0.2, 0.02);
  for (const sx of [-1, 1]) rbox(bench, 0.08, 0.42, 0.4, toon(0x3b3f48), sx * 0.6, 0.21, 0, 0.02);
  const mb = new THREE.Group(); mb.position.set(W / 2 + 0.4, 0, D / 2 + 0.7); g.add(mb);
  rbox(mb, 0.08, 0.95, 0.08, toon(T.wood), 0, 0.48, 0, 0.02);
  rbox(mb, 0.36, 0.26, 0.3, toon(0xfbf3e2), 0, 1.05, 0, 0.04);
  const mr = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 4), toon(T.roofBlue)); mr.rotation.y = Math.PI / 4; mr.position.y = 1.28; mb.add(mr);
  return g;
}
