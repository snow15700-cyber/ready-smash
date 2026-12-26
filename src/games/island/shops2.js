// 🏘️ 가게 새 모양 시안 (새 광장 섬 전용, ?shops=a|b|c — 안 붙이면 지금 모양). docs/dev/plaza/redesign.md 4-2장
// 1층(문 자리·진열장·가게 안)·바닥 크기·간판·상징은 그대로, 지붕과 벽만 겨울 마을에 맞게
//  a = 지금 벽 + 뾰족한 눈 지붕 · b = 나무 뼈대 산장(2층) · c = 큰 지붕 오두막(2층이 지붕 속)
import * as THREE from 'three';
import { seeded, std } from '../../arena-kit.js';
import { BAND, CAP_COLS, F2, HW, MAT, SHOP_D, SHOP_W, Y2, YB, YT, box, cyl, face, flat, gachaShop, shell, signPlate, signTex, sphere, win, winGlass } from '../../campusShops.js';

const q = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('shops') || '';
export const LOOK2 = /^[abc]$/.test(q) ? q : '';
const FZ = SHOP_D / 2, { atan2, hypot, PI, max, round } = Math;
// 지붕 숫자 [처마 높이, 용마루 높이, 옆으로 나온 만큼, 앞으로 나온 만큼] — 눈(shopDeco.js)도 같은 숫자를 씀
export const ROOF = { a: [YT + 0.02, YT + 1.75, 0.42, 0.5], b: [YT + 0.02, YT + 1.95, 0.46, 0.55], c: [Y2 + 0.42, Y2 + 3.45, 0.46, 0.42] };

/* 용마루가 좌우로 뻗은 뾰족 지붕: 판 + 비늘 기와 + 박공 벽 + 박공 판 */
function gable(g, [ye, yr, ox, oz], cols, wallM, trim) {
  const X = HW + ox, Z = FZ + oz, slope = (yr - ye) / Z, len = hypot(Z, yr - ye), ang = atan2(yr - ye, Z), r = seeded(41);
  const tile = flat(0xffffff); tile.userData.noSnow = true; const tw = 0.42, rows = round(len / 0.34), n = round((X * 2) / tw);
  const sh = new THREE.Shape(), a = tw * 0.48; sh.moveTo(-a + 0.14, 0); sh.lineTo(a - 0.14, 0); sh.quadraticCurveTo(a, 0, a, 0.14); sh.lineTo(a, 0.44); sh.lineTo(-a, 0.44); sh.lineTo(-a, 0.14); sh.quadraticCurveTo(-a, 0, -a + 0.14, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false, curveSegments: 3 }); geo.rotateX(-PI / 2);
  for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(0, ye, s * Z); p.rotation.order = 'YXZ'; p.rotation.y = s > 0 ? 0 : PI; p.rotation.x = ang; g.add(p); // 안쪽(−z)으로 갈수록 올라감
    box(p, X * 2, 0.12, len, trim, 0, -0.03, -len / 2, 0);
    const I = new THREE.InstancedMesh(geo, tile, rows * (n + 1)), M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.07), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j <= n; j++) { const x = -X + (j + (i % 2 ? 0.5 : 0)) * ((X * 2) / n); if (Math.abs(x) > X - tw * 0.3) continue; I.setMatrixAt(k, M.compose(new THREE.Vector3(x, 0.05, -(i * len) / rows), Q, new THREE.Vector3(1, 1, 1))); I.setColorAt(k++, c.set(cols[r() < 0.55 ? 0 : r() < 0.6 ? 1 : 2])); }
    I.count = k; I.castShadow = I.receiveShadow = true; p.add(I);
    for (const sx of [-1, 1]) box(p, 0.12, 0.26, len + 0.1, trim, sx * (X + 0.02), 0.0, -len / 2); // 박공 판
    box(p, X * 2 + 0.1, 0.16, 0.1, trim, 0, -0.03, 0.03); // 처마 끝
  }
  // 박공 벽 (세모): 벽 자리에서 지붕 밑면까지
  const y0 = ye + (Z - FZ) * slope - 0.1, T = new THREE.Shape([[-FZ, 0], [FZ, 0], [FZ, y0 - (ye - 0.2)], [0, yr - ye + 0.02], [-FZ, y0 - (ye - 0.2)]].map(([x, y]) => new THREE.Vector2(x, y)));
  const w = new THREE.Mesh(new THREE.ExtrudeGeometry(T, { depth: SHOP_W, bevelEnabled: false }), wallM); w.rotation.y = PI / 2; w.position.set(-HW, ye - 0.2, 0); w.castShadow = w.receiveShadow = true; g.add(w);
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
  const d = new THREE.Group(); d.position.set(x, y, z); g.add(d); const W = 1.3, H = 1.0, P = 0.55;
  const T = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H], [0, H + P], [-W / 2, H]].map(([a, b]) => new THREE.Vector2(a, b))), w = new THREE.Mesh(new THREE.ExtrudeGeometry(T, { depth, bevelEnabled: false }), wallM); w.position.z = -depth; w.castShadow = true; d.add(w);
  win(d, 0, 0.58, 0.72, 0.74, frame, glass, { cols: 2, rows: 2, sill: frame }); const L = hypot(W / 2 + 0.2, P + 0.17), t = atan2(P + 0.17, W / 2 + 0.2);
  for (const s of [-1, 1]) { const b = box(d, L, 0.1, depth + 0.3, roofM, s * (W / 4 + 0.09), H + P / 2 + 0.02, -depth / 2 + 0.12); b.rotation.z = -s * t; }
}
function lantern(g, x, y, z, dk) { box(g, 0.05, 0.05, 0.36, dk, x, y + 0.34, z - 0.14); box(g, 0.24, 0.05, 0.24, dk, x, y + 0.26, z); box(g, 0.2, 0.05, 0.2, dk, x, y - 0.03, z); const m = std(0xffe2a8, { emissive: 0xffc068, roughness: 0.8 }); m.userData.glow = [0.35, 1.4]; m.emissiveIntensity = 0.35; box(g, 0.16, 0.24, 0.16, m, x, y + 0.11, z); }
const drop = (g, y) => { for (const o of [...g.children]) if (o.position.y > y) g.remove(o); };

export function gacha2(rnd, k = LOOK2) {
  const red = flat(0xd8393c), redD = flat(0x9c2a30), yel = flat(0xf2b92e), cream = flat(0xf5e6c8), wood = flat(0x8a5a34), woodD = flat(0x6b4226), dk = flat(0x3a2a22), cols = [0xc4363b, 0xd44a48, 0xa92d35], G = winGlass(), R = ROOF[k];
  if (k === 'a') { const g = gachaShop(rnd); drop(g, YT + 0.05); gable(g, R, cols, flat(0xf7f4ee), woodD); machine(g, 1.2, R[1] - 0.25, 0, 0.98, redD); return g; }
  const g = new THREE.Group(), { xr, zf } = shell(g, { wall1: k === 'b' ? red : cream, wall2: cream, band: wood, rim: wood, roof: wood, post: wood, frame: woodD, doorFrame: yel, inside: 0xf6efff, doorX: -1.55, doorW: 1.15, mull: [0.2, 1.4], mullR: [-0.3] });
  drop(g, k === 'b' ? YT + 0.05 : Y2 + 0.1);
  // 진열장 안 작은 기계 + 문 앞 노란 기계 = 지금 가게 것을 그대로
  { const old = gachaShop(rnd), cut = new THREE.Box3(); old.updateMatrixWorld(true); for (const o of [...old.children]) { cut.setFromObject(o); const c = cut.getCenter(new THREE.Vector3()); const s = cut.getSize(new THREE.Vector3()); if (max(s.x, s.y, s.z) < 0.72 && cut.max.y < 1.5 && ((c.z > zf + 0.1 && c.z < FZ - 0.15) || (c.x > xr + 0.1 && c.x < HW - 0.15))) g.add(o); else if (c.z > FZ + 0.4 && c.x > 2 && cut.max.y < 1.8 && s.x < 0.8) g.add(o); } }
  gable(g, R, cols, cream, woodD);
  // 간판: 나무 판 + 입체 글자 '뽑기방' + 빨강·크림 줄무늬 차양
  const fF = face(g, 'front'), fR = face(g, 'right'), fL = face(g, 'left'), yM = Y2 + F2 / 2;
  box(fF, 3.3, 0.74, 0.12, woodD, 0.7, YB + BAND / 2, 0.24, 0.04); box(fF, 3.12, 0.58, 0.04, wood, 0.7, YB + BAND / 2, 0.31); signPlate(g, signTex('뽑기방', ['#ff6a5e', '#fff4d8', '#ffd23f'], { w: 640, h: 200, outline: '#3a2417' }), 2.75, 0.86, 0.7, YB + BAND / 2 + 0.01, FZ + 0.36);
  const aw = new THREE.Group(); aw.position.set(0.8, YB - 0.16, FZ + 0.06); aw.rotation.x = 0.5; g.add(aw); for (let i = 0; i < 10; i++) { const m = i % 2 ? cream : red, x = -1.8 + (i + 0.5) * 0.36; box(aw, 0.36, 0.05, 0.85, m, x, 0, 0.42); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12, 1, false, -PI / 2, PI), m); c.rotation.x = PI / 2; c.position.set(x, 0.0, 0.85); aw.add(c); }
  lantern(g, -2.45, 2.05, FZ + 0.32, dk); lantern(g, -0.72, 2.05, FZ + 0.32, dk);
  const flower = (f, x, y, w) => { box(f, w, 0.2, 0.26, wood, x, y, 0.2, 0.02); for (let i = 0; i < 5; i++) sphere(f, 0.11, flat(i % 2 ? 0x3f7a52 : 0x4d8f5e), x - w / 2 + 0.14 + (i * (w - 0.28)) / 4, y + 0.13, 0.2, 7); };
  if (k === 'b') { // 2층 나무 뼈대 + 창 둘 + 덧문 + 꽃 상자
    const beams = (f, W) => { for (const y of [Y2 + 0.07, YT - 0.07]) box(f, W + 0.14, 0.16, 0.12, wood, 0, y, 0.03); const n = 3; for (let i = 0; i <= n; i++) box(f, 0.16, F2, 0.12, wood, -W / 2 + (i * W) / n, yM, 0.03); };
    beams(fF, SHOP_W); beams(fR, SHOP_D); beams(fL, SHOP_D); for (const t of [-1, 1]) { const d = box(fF, 0.12, 1.9, 0.09, wood, 0, yM, 0.025); d.rotation.z = t * 0.72; }
    for (const x of [-1.87, 1.87]) { win(fF, x, yM + 0.05, 0.9, 1.05, dk, G, { cols: 2, rows: 2 }); flower(fF, x, Y2 + 0.32, 1.1); for (const s of [-1, 1]) box(fF, 0.24, 1.1, 0.07, red, x + s * 0.65, yM + 0.05, 0.05); }
    win(fR, 0, yM, 0.95, 1.05, dk, G, { cols: 2, rows: 2 }); win(fL, 0, yM, 0.95, 1.05, dk, G, { cols: 2, rows: 2 }); dormer(g, -1.25, YT + 0.38, FZ + 0.08, cream, dk, G, redD, 1.5); machine(g, 1.3, R[1] - 0.25, 0, 0.98, redD);
  } else { // 큰 지붕: 지붕창 둘 + 옆 박공 창
    const s = (R[1] - R[0]) / (FZ + R[3]), z = FZ - 0.12, y = R[0] + (FZ + R[3] - z) * s + 0.12; dormer(g, -1.55, y, z, cream, dk, G, redD, 1.5); dormer(g, 0.35, y, z, cream, dk, G, redD, 1.5);
    for (const f of [fR, fL]) { win(f, 0, Y2 + 1.15, 0.95, 1.05, dk, G, { cols: 2, rows: 2 }); box(f, SHOP_D + 0.1, 0.18, 0.12, wood, 0, Y2 + 0.12, 0.03); box(f, 0.14, 0.9, 0.1, wood, 0, Y2 + 2.25, 0.03); for (const t of [-1, 1]) { const d = box(f, 0.13, 1.55, 0.1, wood, t * 1.25, Y2 + 0.8, 0.03); d.rotation.z = t * 0.5; } }
    machine(g, 1.55, R[1] - 0.3, 0, 0.98, redD);
  }
  return g;
}
