// 🏘️ 가게 새 모양 — 나무 뼈대 산장 (새 광장 섬 전용, 12/26 사용자 확정 'B'). docs/dev/plaza/redesign.md 4-2장
// 1층(문 자리·진열장·가게 안)·바닥 크기·상징은 옛 가게(campusShops.js·campusProps.js) 그대로, 지붕·2층·간판만 겨울 마을에 맞게. ?shops=0 = 옛 모양(비교용)
import * as THREE from 'three';
import { seeded, std } from '../../arena-kit.js';
import { BAND, CAP_COLS, F2, HW, MAT, ROOF_Y, SHOP_D, SHOP_W, Y2, YB, YT, box, closetShop, cyl, face, fameShop, flat, gachaShop, shell, signPlate, signTex, sphere, win, winGlass } from '../../campusShops.js';
import { bakery } from '../../campusProps.js';
import { ISLE } from './flag.js';
import { SKIN } from './skin.js';

export const LOOK2 = ISLE && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('shops') === '0');
const FZ = SHOP_D / 2, { atan2, hypot, PI, max, round } = Math;
// 지붕 숫자 [처마 높이, 꼭대기 높이, 옆으로 나온 만큼, 앞으로 나온 만큼, 꼭대기 평평한 반 폭] — 눈(shopDeco.js)도 같은 숫자를 씀
export const ROOF = { gacha: [YT + 0.02, YT + 1.95, 0.46, 0.55, 0], closet: [YT + 0.02, YT + 2.05, 0.46, 0.55, 0], fame: [YT + 0.02, YT + 1.2, 0.46, 0.55, 1.05], bakery: [YT + 0.02, YT + 1.9, 0.46, 0.55, 0] };

/* 용마루가 좌우로 뻗은 뾰족 지붕: 판 + 비늘 기와 + 박공 벽 + 박공 판 */
function gable(g, [ye, yr, ox, oz, zr], cols, wallM, trim) {
  const X = HW + ox, Z = FZ + oz, slope = (yr - ye) / (Z - zr), len = hypot(Z - zr, yr - ye), ang = atan2(yr - ye, Z - zr), r = seeded(41);
  const tile = flat(0xffffff); tile.userData.noSnow = true; const tw = 0.42, rows = round(len / 0.34), n = round((X * 2) / tw);
  const sh = new THREE.Shape(), a = tw * 0.48; sh.moveTo(-a + 0.14, 0); sh.lineTo(a - 0.14, 0); sh.quadraticCurveTo(a, 0, a, 0.14); sh.lineTo(a, 0.44); sh.lineTo(-a, 0.44); sh.lineTo(-a, 0.14); sh.quadraticCurveTo(-a, 0, -a + 0.14, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false, curveSegments: 3 }); geo.rotateX(-PI / 2);
  // 겨울엔 처마 쪽 3줄만: 그 위는 눈 이불(shopDeco.js quilt)에 다 가려짐
  for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(0, ye, s * Z); p.rotation.order = 'YXZ'; p.rotation.y = s > 0 ? 0 : PI; p.rotation.x = ang; g.add(p); // 안쪽(−z)으로 갈수록 올라감
    box(p, X * 2, 0.12, len, trim, 0, -0.03, -len / 2, 0);
    const I = new THREE.InstancedMesh(geo, tile, rows * (n + 1)), M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.07), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < (SKIN ? 3 : rows); i++) for (let j = 0; j <= n; j++) { const x = -X + (j + (i % 2 ? 0.5 : 0)) * ((X * 2) / n); if (Math.abs(x) > X - tw * 0.3) continue; I.setMatrixAt(k, M.compose(new THREE.Vector3(x, 0.05, -(i * len) / rows), Q, new THREE.Vector3(1, 1, 1))); I.setColorAt(k++, c.set(cols[r() < 0.55 ? 0 : r() < 0.6 ? 1 : 2])); }
    I.count = k; I.castShadow = I.receiveShadow = true; p.add(I);
    for (const sx of [-1, 1]) box(p, 0.12, 0.26, len + 0.1, trim, sx * (X + 0.02), 0.0, -len / 2); // 박공 판
    box(p, X * 2 + 0.1, 0.16, 0.1, trim, 0, -0.03, 0.03); // 처마 끝
  }
  // 박공 벽 (세모): 벽 자리에서 지붕 밑면까지
  const y0 = ye + (Z - FZ) * slope - 0.1, T = new THREE.Shape([[-FZ, 0], [FZ, 0], [FZ, y0 - (ye - 0.2)], [zr, yr - ye + 0.02], [-zr, yr - ye + 0.02], [-FZ, y0 - (ye - 0.2)]].map(([x, y]) => new THREE.Vector2(x, y)));
  const w = new THREE.Mesh(new THREE.ExtrudeGeometry(T, { depth: SHOP_W, bevelEnabled: false }), wallM); if (zr) box(g, X * 2, 0.12, zr * 2 + 0.1, trim, 0, yr - 0.05, 0); w.rotation.y = PI / 2; w.position.set(-HW, ye - 0.2, 0); w.castShadow = w.receiveShadow = true; g.add(w);
}
/* 지붕 위로 솟은 거대 뽑기 기계 (굴뚝 자리) */
function machine(g, x, y, z, s, trim) {
  const m = new THREE.Group(); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); const red = flat(0xe23a3f), yel = flat(0xffcf2e), dk = flat(0x2b2a33);
  box(m, 1.9, 1.5, 1.9, trim, 0, -0.75, 0); cyl(m, 0.95, 1.15, 0.85, red, 0, 0.42, 0, 14); box(m, 0.62, 0.62, 0.1, yel, 0, 0.42, 1.03, 0.03); const k = cyl(m, 0.17, 0.17, 0.1, MAT.alu, 0, 0.52, 1.1, 14); k.rotation.x = PI / 2; box(m, 0.28, 0.16, 0.06, dk, 0, 0.24, 1.09);
  cyl(m, 1.04, 1.04, 0.14, flat(0xf4ead6), 0, 0.92, 0, 18); const C = 1.95; [[-0.42, -0.5, 0.15], [0.4, -0.5, -0.18], [0, -0.55, 0.45], [0.05, -0.1, -0.36], [-0.48, -0.05, 0.28], [0.5, -0.05, 0.3], [-0.2, 0.36, 0], [0.32, 0.36, 0], [0, 0.1, 0.5]].forEach(([a, b, c], i) => sphere(m, 0.33, flat(CAP_COLS[i % 7]), a, C + b, c, 12));
  const gl = new THREE.Mesh(new THREE.SphereGeometry(1.02, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false })); gl.position.set(0, C, 0); m.add(gl);
  cyl(m, 0.5, 0.62, 0.24, red, 0, C + 1.02, 0, 14);
}
/* 지붕창: 창 + 작은 뾰족 지붕 */
function dormer(g, x, y, z, wallM, frame, glass, roofM, depth) {
  const d = new THREE.Group(); d.position.set(x, y, z); g.add(d); const W = 1.3, H = 1.08, P = 0.55;
  const T = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H], [0, H + P], [-W / 2, H]].map(([a, b]) => new THREE.Vector2(a, b))), w = new THREE.Mesh(new THREE.ExtrudeGeometry(T, { depth, bevelEnabled: false }), wallM); w.position.z = -depth; w.castShadow = true; d.add(w);
  win(d, 0, 0.68, 0.72, 0.74, frame, glass, { cols: 2, rows: 2, sill: frame }); const L = hypot(W / 2 + 0.2, P + 0.17), t = atan2(P + 0.17, W / 2 + 0.2);
  for (const s of [-1, 1]) { const b = box(d, L, 0.1, depth + 0.3, roofM, s * (W / 4 + 0.09), H + P / 2 + 0.02, -depth / 2 + 0.12); b.rotation.z = -s * t; }
}
function lantern(g, x, y, z, dk) { box(g, 0.05, 0.05, 0.36, dk, x, y + 0.34, z - 0.14); box(g, 0.24, 0.05, 0.24, dk, x, y + 0.26, z); box(g, 0.2, 0.05, 0.2, dk, x, y - 0.03, z); const m = std(0xffe2a8, { emissive: 0xffc068, roughness: 0.8 }); m.userData.glow = [0.35, 1.4]; m.emissiveIntensity = 0.35; box(g, 0.16, 0.24, 0.16, m, x, y + 0.11, z); }
const drop = (g, y) => { for (const o of [...g.children]) if (o.position.y > y) g.remove(o); };
/* 옛 가게에서 그대로 쓰는 것을 골라냄: goods 진열장 안 물건 · side 왼쪽 세로 간판 · yard 문 앞 물건 · top 지붕 위 상징 */
function pick(old, zf, xr) {
  const B = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), out = { goods: [], side: [], yard: [], top: [] }; old.updateMatrixWorld(true);
  for (const o of old.children) {
    B.setFromObject(o).getCenter(c); B.getSize(s); if (s.y > 2.3 && c.y < YB) continue; const mesh = o.isMesh || o.children.some((q) => q.isMesh); if (!mesh) continue;
    if (c.y > YT + 0.32) out.top.push(o); else if (o.geometry?.type === 'IcosahedronGeometry' && o.material.transparent) out.top.push(o); // 굴뚝 연기
    else if (c.y < YB - 0.1 && max(s.x, s.z) < 3 && ((c.z > zf + 0.03 && c.z < FZ - 0.15) || (c.x > xr + 0.03 && c.x < HW - 0.15 && c.z < FZ - 0.15))) out.goods.push(o);
    else if (c.x < -HW - 0.05 && c.y > 1.2 && c.y < YB + 0.6 && s.z < 1) out.side.push(o); else if (c.z > FZ + 0.4 && c.y < 1.6 && c.x > 1.5 && s.x < 1) out.yard.push(o);
  }
  return out;
}

// 가게마다 색: wall 1층 벽 · up 2층 벽 · tile 기와 셋 · acc 덧문 · aw 차양 두 색 · door 문틀 · sign 글자색
const KIND = {
  gacha: { old: (r) => gachaShop(r), text: '뽑기방', wall: 0xd8393c, up: 0xf5e6c8, tile: [0xc4363b, 0xd44a48, 0xa92d35], acc: 0xd8393c, aw: [0xd8393c, 0xf5e6c8], door: 0xf2b92e, sign: ['#ff6a5e', '#fff4d8', '#ffd23f'], inside: 0xf6efff, mull: [0.2, 1.4], mullR: [-0.3] },
  closet: { old: () => closetShop(), text: '옷장', wall: 0x8fbbe0, up: 0xf4eee4, tile: [0x5f8fc0, 0x74a3d0, 0x4f7cab], acc: 0xef86ae, aw: [0xef86ae, 0xfaf1e6], door: 0xef86ae, sign: ['#ffd3e2', '#fff4e4'], inside: 0xfff3ee, floor: 0xf2e6dc, mull: [0.9], mullR: [0] },
  fame: { old: () => fameShop(), text: '명예의 전당', wall: 0xf3eee2, up: 0xf6f1e6, tile: [0x2c3d74, 0x384b88, 0x243262], acc: 0x2f4180, aw: [0x2f4180, 0xf3e6c4], door: 0xe2ad35, sign: ['#ffe08a'], inside: 0xeef3ff, floor: 0xe9edf5, doorX: -0.9, doorW: 1.4, mull: [0.55, 1.55], mullR: [-1.0, 0, 1.0], portal: true },
  bakery: { old: (r, anim) => bakery(anim), text: '김제빵 빵집', wall: 0xe0a268, up: 0xf7e8c9, tile: [0xa9683c, 0xba7a49, 0x935631], acc: 0x7f9f4a, aw: [0xe8924a, 0xfaeccd], door: 0x9c673a, sign: ['#ffe9c2'], inside: 0xfff1d8, floor: 0xefe0c8, mull: [0.95], mullR: [-0.25] },
};
export function lodge(kind, rnd, anim) {
  const K = KIND[kind], R = ROOF[kind], wall = flat(K.wall), up = flat(K.up), acc = flat(K.acc), aw = K.aw.map((c) => flat(c)), wood = flat(0x8a5a34), woodD = flat(0x6b4226), dk = flat(0x3a2a22), roofD = flat(K.tile[2]), gold = std(0xe2ad35, { metalness: 0.45, roughness: 0.4, flatShading: true }), G = winGlass();
  const g = new THREE.Group(), doorX = K.doorX ?? -1.55, doorW = K.doorW ?? 1.15, { xr, zf } = shell(g, { wall1: wall, wall2: up, band: wood, rim: wood, roof: wood, post: wood, frame: woodD, doorFrame: flat(K.door), portal: K.portal ? gold : null, inside: K.inside, floor: K.floor, doorX, doorW, mull: K.mull, mullR: K.mullR });
  drop(g, YT + 0.05); const P = pick(K.old(rnd, anim), zf, xr); for (const o of [...P.goods, ...P.side, ...P.yard]) g.add(o);
  gable(g, R, K.tile, up, woodD);
  const fF = face(g, 'front'), fR = face(g, 'right'), fL = face(g, 'left'), yM = Y2 + F2 / 2, sy = YB + BAND / 2, sw = kind === 'fame' || kind === 'bakery' ? 3.9 : 3.3, sx = 2.7 - sw / 2 - 0.3;
  // 나무 간판
  box(fF, sw, 0.74, 0.12, woodD, sx, sy, 0.24, 0.04); box(fF, sw - 0.18, 0.58, 0.04, kind === 'fame' ? flat(0x2a3a70) : wood, sx, sy, 0.31); signPlate(g, signTex(K.text, K.sign, { w: sw > 3.5 ? 860 : 640, h: 200, outline: kind === 'fame' ? '#141c3c' : '#3a2417' }), sw - 0.5, ((sw - 0.5) * 200) / (sw > 3.5 ? 860 : 640), sx, sy + 0.01, FZ + 0.36);
  // 줄무늬 차양 (문은 비우고 진열장 위만)
  const a0 = doorX + doorW / 2 + (K.portal ? 0.45 : 0.1), a1 = 2.62, n = round((a1 - a0) / 0.36), w = (a1 - a0) / n, A = new THREE.Group(); A.position.set(0, YB - 0.16, FZ + 0.06); A.rotation.x = 0.5; g.add(A);
  for (let i = 0; i < n; i++) { const m = aw[i % 2], x = a0 + (i + 0.5) * w; box(A, w, 0.05, 0.85, m, x, 0, 0.42); const c = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.04, 12, 1, false, -PI / 2, PI), m); c.rotation.x = PI / 2; c.position.set(x, 0, 0.85); A.add(c); }
  for (const s of [-1, 1]) lantern(g, doorX + s * (doorW / 2 + (K.portal ? 0.3 : 0.28)), 2.05, FZ + (K.portal ? 0.5 : 0.32), dk);
  // 2층: 나무 뼈대 + 창
  const flower = (f, x, y, W) => { box(f, W, 0.2, 0.26, wood, x, y, 0.2, 0.02); for (let i = 0; i < 5; i++) sphere(f, 0.11, flat(i % 2 ? 0x3f7a52 : 0x4d8f5e), x - W / 2 + 0.14 + (i * (W - 0.28)) / 4, y + 0.13, 0.2, 7); };
  const beams = (f, W, at) => { for (const y of [Y2 + 0.07, YT - 0.07]) box(f, W + 0.14, 0.16, 0.12, wood, 0, y, 0.03); for (const x of at) box(f, 0.16, F2, 0.12, wood, x * W, yM, 0.03); }, T = [-0.5, -1 / 6, 1 / 6, 0.5];
  const brace = (f, x, h, t) => { const d = box(f, 0.12, h, 0.09, wood, x, yM, 0.025); d.rotation.z = t; }, pane = (f, x, W, cols = 2, sh = true) => { win(f, x, yM + 0.05, W, 1.05, dk, G, { cols, rows: 2 }); if (sh) for (const s of [-1, 1]) box(f, 0.24, 1.1, 0.07, acc, x + s * (W / 2 + 0.2), yM + 0.05, 0.05); };
  beams(fR, SHOP_D, T); beams(fL, SHOP_D, T); pane(fR, 0, 0.95, 2, false); pane(fL, 0, 0.95, 2, false);
  if (kind === 'gacha') { beams(fF, SHOP_W, T); for (const t of [-1, 1]) brace(fF, 0, 1.9, t * 0.72); for (const x of [-1.87, 1.87]) { pane(fF, x, 0.9); flower(fF, x, Y2 + 0.32, 1.1); } }
  else if (kind === 'closet') { beams(fF, SHOP_W, [-0.5, -0.27, 0.27, 0.5]); pane(fF, 0, 1.9, 4); flower(fF, 0, Y2 + 0.32, 2.3); for (const s of [-1, 1]) brace(fF, s * 2.15, 1.75, s * 0.55); } // 가운데 큰 창
  else if (kind === 'fame') { beams(fF, SHOP_W, T); for (const x of [-1.87, 0, 1.87]) pane(fF, x, 0.8); for (const y of [Y2 + 0.17, YT - 0.17]) box(fF, SHOP_W + 0.1, 0.05, 0.05, gold, 0, y, 0.09); } // 창 셋 + 금 줄
  else { beams(fF, SHOP_W, [-0.5, -0.06, 0.5]); pane(fF, -1.5, 1.1); flower(fF, -1.5, Y2 + 0.32, 1.3); pane(fF, 1.25, 1.1); flower(fF, 1.25, Y2 + 0.32, 1.3); for (const [x, y] of [[-0.05, 0.5], [0.12, 0.38], [2.3, -0.55], [-2.45, -0.5]]) box(fF, 0.3, 0.1, 0.03, flat(0xc77a4e), x + 0.1, yM + y, 0.02); }
  // 지붕 위 상징
  const slope = (R[1] - R[0]) / (FZ + R[3] - R[4]);
  if (kind === 'gacha') { dormer(g, -1.25, YT + 0.38, FZ + 0.08, up, dk, G, roofD, 1.5); machine(g, 1.3, R[1] - 0.25, 0, 0.98, roofD); }
  if (kind === 'closet') { // 큰 나무 옷걸이는 앞 지붕에 기대고, 야구 모자는 용마루 끝에
    const [hg, cap] = P.top.filter((o) => o.isGroup), z = 2.0; hg.position.set(-0.75, R[0] + (FZ + R[3] - z) * slope + 0.42, z); hg.rotation.set(-0.5, 0, 0.06); hg.scale.setScalar(1.12); hg.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.userData.noSnow = true; } }); cap.position.set(1.75, R[1] + 0.12, 0.1); cap.rotation.set(0.1, 0.35, -0.1); g.add(hg, cap);
  }
  if (kind === 'fame') { // 꼭대기 평평한 전망대 + 시상대 (2·3위 자리는 비워 둠 — campusShops.js PODIUM)
    const y = R[1] + 0.42; box(g, 4.7, 0.5, 2.0, up, 0, y - 0.33, -0.2); box(g, 4.95, 0.12, 2.2, woodD, 0, y - 0.04, -0.2); box(g, 5.0, 0.05, 2.25, gold, 0, y - 0.12, -0.2); const q = new THREE.Group(); q.position.y = y + 0.02 - ROOF_Y; for (const o of P.top) q.add(o); g.add(q);
  }
  if (kind === 'bakery') { // 거대 바게트는 용마루에, 굴뚝은 뒤 지붕에서 올라옴
    const q = new THREE.Group(), bg = P.top.find((o) => o.isGroup), rest = P.top.filter((o) => o !== bg); bg.position.set(0.35, R[1] + 0.78, 0.05); bg.rotation.y = 0.2; g.add(bg); q.position.y = R[1] - 0.25 - ROOF_Y; for (const o of rest) q.add(o); const b = rest.find((o) => o.geometry?.parameters?.height > 0.9); if (b) box(q, 0.5, 1.2, 0.5, b.material, b.position.x, b.position.y - 1.0, b.position.z); g.add(q);
  }
  return g;
}
