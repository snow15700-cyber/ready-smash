// 🛋️🏢 마을 가구점·부동산 겉모습 (docs/dev/village.md 30장) — 자리·크기 숫자는 map.js SHOPS
// 광장 섬 가게(plazaBuildings.js, 6만~7만 개)와 같은 색·표시(주황 기와 / 파란 기와 + 금 열쇠)를 이웃 집처럼 가볍게 다시 만든 것. 글자 간판만 그림 한 장(그리기 1번)
// 틀: 가게 앞벽 가운데 = (0, 0) · +z = 앞(호수 쪽) · 진열창은 앞벽에서 BAY만큼 나옴
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bigKey } from '../home/realKey.js';
import { quilt } from './capSnow.js';
import { SHOP_C, bayBase, dressShop, shopHood, roofStyle, tiles } from './facade.js';
import { SHOPS, SHOP_BAY as BAY, groundY } from './map.js';

const K = 'shops', PI = Math.PI;
const C0 = { cream: 0xf6e7c8, cream2: 0xead7b2, wood: 0x8a5a3c, wood2: 0xb07a4a, wood3: 0xc98f5c, stone: 0xa39c98, snow: 0xffffff, snow2: 0xeaf0fa, mint: 0x9cc1b8, mint2: 0xb9d3c0, sky: 0x8fb6d8, white: 0xfbf3e2, terra: 0xd9785a, terra2: 0xc96c50, blue: 0x3f6fb0, blue2: 0x35609c, tile: 0x5d86c2, tile2: 0x5079b6, gold: 0xf2b63c, gold2: 0xd99a26, iron: 0x3a4350, warm: 0xffd48a, warm2: 0xffe4b0, leaf: 0x3f6f62, red: 0xd8483f, coral: 0xe8705c, night: 0x6e7f97 }; let C = C0; // C = 5단계 시안이면 facade.js SHOP_C 색으로 갈아 끼움
const tri = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };

// 불 켜진 진열창 안 물건: 'glow'는 빛을 안 받으므로 면 방향으로 명암을 직접 칠함
const c0 = new THREE.Color();
function lit(P, g, color, x, y, z, ry = 0) {
  const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); const n = q.attributes.normal, a = [];
  for (let i = 0; i < n.count; i++) { const k = n.getY(i) > 0.5 ? 1 : n.getY(i) < -0.5 ? 0.6 : Math.abs(n.getX(i)) > 0.7 ? 0.74 : 0.88; c0.set(color).multiplyScalar(k); a.push(c0.r, c0.g, c0.b); }
  q.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); P.put('glow', q, null, x, y, z, ry);
}
const lb = (P, w, h, d, c, x, y, z, ry = 0) => lit(P, new THREE.BoxGeometry(w, h, d), c, x, y, z, ry);
const lc = (P, r0, r1, h, c, x, y, z, n = 8) => lit(P, new THREE.CylinderGeometry(r0, r1, h, n), c, x, y, z);

// 용마루가 x 방향인 박공지붕: w = 벽 폭, d = 벽 깊이, 앞뒤로 기와 + 눈 (아래 처마 쪽 기와는 드러남)
function gable(P, x, y, z, w, d, h, tile, tile2, wallC, { ov = 0.45, snow: snow0 = P.soft ? 0.97 : 0.72, front = snow0 } = {}) {
  const a = Math.atan2(h, d / 2), L = Math.hypot(h, d / 2) + ov / Math.cos(a) * 0.9, W = w + ov * 2;
  for (const s of [-1, 1]) P.put(K, tri(d, h, 0.16), wallC, x + s * (w / 2 - 0.08), y, z, PI / 2);
  for (const s of [-1, 1]) {
    const snow = s > 0 ? front : snow0; // 앞 지붕은 눈을 덜 덮을 수 있음 (열쇠 자리)
    const at = (u, up) => [y + h - Math.sin(a) * u + Math.cos(a) * up, z + s * (Math.cos(a) * u + Math.sin(a) * up)];
    const rows = 6; for (let i = 0; i < rows; i++) { const [yy, zz] = at(((i + 0.5) * L) / rows, 0.07 + (i % 2) * 0.012); P.box(K, W, 0.13, L / rows + 0.05, i % 2 ? tile2 : tile, x, yy, zz, 0, s * (a + 0.03)); }
    if (P.look) { const S = roofStyle(P.look, tile, tile2, wallC), keep = P.at.clone(), [yy, zz] = at(L / 2, 0.13); P.at.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, s > 0 ? 0 : PI, 0, 'YXZ')).setPosition(x, yy, zz)); tiles(P, K, 0, W, L, tile, tile2, 2); for (const e of [-1, 1]) P.box(K, 0.12, 0.34, L + 0.06, S.edge, e * (W / 2 + 0.02), -0.06, 0); P.box(K, W + 0.1, 0.2, 0.1, S.edge, 0, -0.12, L / 2 - 0.02); P.at.copy(keep); }
    if (P.soft) { const big = snow > 0.2, l = big ? L * snow : 0.62, [yy, zz] = at(l / 2, 0.13); P.put(K, quilt(-W / 2 - 0.04, W / 2 + 0.04, -l / 2, l / 2, big ? { h: 0.3, step: 0.5, bare: 0.3 } : { h: 0.13, step: 0.4, bare: 0.14 }), C.snow, x, yy, zz, s > 0 ? 0 : PI, a); continue; }
    { const [yy, zz] = at((L * snow) / 2, 0.21); P.box(K, W + 0.06, 0.2, L * snow, C.snow, x, yy, zz, 0, s * a); }
    for (let i = 0, n = Math.round(W / 1.1); i < n; i++) { const w1 = W / n, l1 = 0.3 + ((i * 37) % 7) * 0.09, [yy, zz] = at(L * snow + l1 / 2 - 0.05, 0.18); P.box(K, w1 * 0.86, 0.15, l1, C.snow, x - W / 2 + (i + 0.5) * w1, yy, zz, 0, s * a); } // 눈 끝이 들쭉날쭉
  }
  P.box(K, W + 0.06, 0.16, 0.5, C.snow, x, y + h + 0.24, z);
}
// 🎨 유리 너머 방 자리를 적어 둠 → build.js가 한 덩어리로 (island/shopDeco.js shopRooms). kind = 'furniture' | 'realestate' 진열창 · 'pane' 커튼 친 위층 창
function room(P, kind, x, z, y, w, h, ry = 0) {
  const g = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.01), new THREE.MeshBasicMaterial()); o.material.userData[kind === 'pane' ? 'pane' : 'inside'] = true;
  o.position.set(x, y, z); o.rotation.y = ry; g.add(o); P.at.decompose(g.position, g.quaternion, g.scale); P.rooms.push([kind === 'pane' ? 'furniture' : kind, g]);
}
// 벽 창 (밖 틀 + 노란 불빛 + 살) · ry = 바깥쪽
function win(P, x, y, z, w, h, ry = 0, frame = C.mint) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], put = (key, a, b, d, col, u, yy, v) => { const [X, Z] = at(u, v); P.box(key, a, b, d, col, X, yy, Z, ry); };
  put(K, w + 0.24, h + 0.24, 0.1, frame, 0, y, 0.03); if (P.soft) room(P, 'pane', ...at(0, 0.09), y, w, h, ry); else { put('glow', w, h, 0.04, C.warm, 0, y, 0.075); put('glow', w * 0.24, h, 0.03, 0xf3b878, -w * 0.38, y, 0.09); put('glow', w * 0.24, h, 0.03, 0xf3b878, w * 0.38, y, 0.09); }
  put(K, 0.07, h, 0.06, frame, 0, y, 0.11); put(K, w, 0.07, 0.06, frame, 0, y, 0.11); put(K, w + 0.4, 0.09, 0.3, C.wood2, 0, y - h / 2 - 0.14, 0.12); put(K, w + 0.36, 0.1, 0.26, C.snow, 0, y - h / 2 - 0.05, 0.12);
}
// 진열창: 앞벽에서 튀어나온 유리 방 (안 = 따뜻한 벽·마루, 물건은 부르는 쪽이 놓음)
function bay(P, x, w, base, panel, frame, kind) {
  const y0 = 0.62, y1 = 2.72; P.box(K, w, y0, BAY, base, x, y0 / 2, BAY / 2); P.box(K, w + 0.14, 0.1, BAY + 0.12, C.wood2, x, y0, BAY / 2 + 0.03);
  if (P.soft) room(P, kind, x, 0.05, (y0 + y1) / 2, w - 0.1, y1 - y0); else lb(P, w - 0.1, y1 - y0, 0.04, panel, x, (y0 + y1) / 2, 0.03); lb(P, w - 0.1, 0.05, BAY - 0.1, 0xd9a468, x, y0 + 0.08, BAY / 2);
  P.box(K, w + 0.1, 0.16, BAY + 0.06, frame, x, y1 + 0.06, BAY / 2);
  for (const s of [-1, 1]) { P.box(K, 0.12, y1 - y0, 0.12, frame, x + s * (w / 2 - 0.06), (y0 + y1) / 2, BAY - 0.06); P.box(K, 0.08, y1 - y0, 0.08, frame, x + s * (w / 2 - 0.04), (y0 + y1) / 2, 0.06); }
  for (let i = 1, n = Math.round(w / 1.5); i < n; i++) P.box(K, 0.06, y1 - y0, 0.06, frame, x - w / 2 + (w * i) / n, (y0 + y1) / 2, BAY - 0.05);
  if (P.look) bayBase(P, K, x, w, y0, BAY + 0.006, base);
  P.spill(x, 0, BAY + 1.1, w + 2.4, 0.9); return y0 + 0.1;
}
// 줄무늬 차양 + 앞 끝 물결 + 위에 얹힌 눈
function awning(P, x, w, y, c1, c2, z0 = 0.05, len = 1.55, drop = 0.42) {
  const a = Math.atan2(drop, len), L = Math.hypot(len, drop), n = Math.round(w / 0.42) | 1, u = w / n;
  for (let i = 0; i < n; i++) { const X = x - w / 2 + (i + 0.5) * u, c = i % 2 ? c1 : c2; P.box(K, u, 0.06, L, c, X, y - drop / 2, z0 + len / 2, 0, a); P.put(K, new THREE.CylinderGeometry(u / 2, u / 2, 0.05, 8, 1, false, -PI / 2, PI).rotateX(PI / 2), c, X, y - drop, z0 + len, 0); }
  P.box(K, w + 0.04, 0.16, L * 0.5, C.snow, x, y - drop * 0.25 + 0.09, z0 + len * 0.25, 0, a);
  for (let i = 0; i < 4; i++) P.box(K, w * 0.17, 0.12, 0.3, C.snow, x - w * 0.36 + i * w * 0.24, y - drop * 0.5 + 0.02, z0 + len * 0.52, 0, a);
}
function wallLamp(P, x, y, z) { P.box(K, 0.08, 0.08, 0.26, C.iron, x, y + 0.2, z + 0.1); P.box(K, 0.26, 0.06, 0.26, C.iron, x, y + 0.16, z + 0.24); P.box('glow', 0.17, 0.26, 0.17, 0xffe0a0, x, y, z + 0.24); P.light(x, y, z + 0.28); }
function pot(P, x, z, s = 1) { P.cyl(K, 0.3 * s, 0.22 * s, 0.46 * s, C.terra, x, 0.23 * s, z, 8); for (const [r, h, y] of [[0.42, 0.75, 0.8], [0.3, 0.6, 1.25]]) { P.put(K, new THREE.ConeGeometry(r * s, h * s, 7), C.leaf, x, y * s, z); P.put(K, new THREE.ConeGeometry(r * 0.72 * s, h * 0.7 * s, 7), C.snow, x, (y + 0.14) * s, z); } }
const edge = (P, x0, x1, z0, z1) => { for (const [x, z, w, d] of [[(x0 + x1) / 2, z0 - 0.15, x1 - x0 + 0.7, 0.75], [x0 - 0.15, (z0 + z1) / 2, 0.75, z1 - z0], [x1 + 0.15, (z0 + z1) / 2, 0.75, z1 - z0]]) P.put(K, new THREE.SphereGeometry(1, 10, 5, 0, PI * 2, 0, PI / 2).scale(w / 2 + 0.25, 0.42, d / 2 + 0.2), C.snow, x, -0.02, z); }; // 벽 아래 쌓인 눈

/* 🛋️ 가구점: 2층 (아래 11.5×7.7m + 뒤로 물러난 위층) */
function furnShop(P, s, puffs) {
  const { w: W, d: DP } = s, H = 3.3, x0 = -W / 2, W2 = 7.6, D2 = 5.4, X2 = 0.6, Z2 = -DP / 2 - 0.35, H2 = 2.5, dx = s.door[0];
  P.box(K, W + 0.4, 0.3, DP + 0.3, C.stone, 0, 0.1, -DP / 2); P.box(K, W, H, DP, C.cream, 0, H / 2 + 0.1, -DP / 2);
  for (const x of [x0 + 0.09, dx - 1.25, dx + 1.25, -x0 - 0.09]) P.box(K, 0.2, H, 0.14, C.wood2, x, H / 2 + 0.1, 0.04); P.box(K, W + 0.12, 0.22, 0.2, C.wood2, 0, H, 0.05);
  // 아래층 지붕 = 눈 덮인 처마 + 낮은 기와 띠
  P.box(K, W + 0.7, 0.18, DP + 0.7, C.terra2, 0, H + 0.2, -DP / 2); P.box(K, W + 0.5, 0.26, DP + 0.5, C.snow, 0, H + 0.38, -DP / 2);
  if (!P.look) for (let i = 0; i < 11; i++) P.box(K, 0.8, 0.24, 0.24 + (i % 3) * 0.08, C.snow, x0 + 0.55 + i * 1.04, H + 0.33, 0.33);
  // 위층
  const y2 = H + 0.45, zf = Z2 + D2 / 2; P.box(K, W2, H2, D2, C.cream, X2, y2 + H2 / 2, Z2); for (const q of [-1, 1]) P.box(K, 0.2, H2, 0.2, C.wood2, X2 + q * (W2 / 2 - 0.08), y2 + H2 / 2, zf - 0.04); P.box(K, W2 + 0.1, 0.18, 0.18, C.wood2, X2, y2 + H2 - 0.09, zf);
  for (const q of [-2.55, 0, 2.55]) win(P, X2 + q, y2 + 1.3, zf, 1.35, 1.3);
  gable(P, X2, y2 + H2, Z2, W2, D2, 1.9, C.terra, C.terra2, C.cream2);
  P.box(K, 0.7, 1.5, 0.7, C.stone, X2 + 2.7, y2 + H2 + 1.5, Z2 - 1.1); P.box(K, 0.84, 0.16, 0.84, C.snow, X2 + 2.7, y2 + H2 + 2.3, Z2 - 1.1); puffs.push({ v: new THREE.Vector3(X2 + 2.7, y2 + H2 + 2.4, Z2 - 1.1).applyMatrix4(P.at), s: 1 });
  // 진열창 둘: 왼쪽 = 침실(침대·스탠드) · 오른쪽 = 거실(소파·탁자·책장)
  const L = [(x0 + 0.25 + dx - 1.35) / 2, dx - 1.35 - x0 - 0.25], R = [(-x0 - 0.25 + dx + 1.35) / 2, -x0 - 0.25 - dx - 1.35];
  let y = bay(P, L[0], L[1], C.mint2, 0xffd9a0, C.mint, 'furniture');
  { const x = L[0] - 0.25; lb(P, 1.75, 0.26, 0.66, 0xb9814f, x, y + 0.18, 0.5); lb(P, 1.7, 0.18, 0.64, 0xfff3dc, x, y + 0.4, 0.5); lb(P, 1.08, 0.2, 0.68, 0x7fbfa8, x + 0.32, y + 0.42, 0.5); lb(P, 0.36, 0.14, 0.5, 0xffffff, x - 0.6, y + 0.55, 0.5); lb(P, 0.1, 0.95, 0.7, 0xa8713f, x - 0.92, y + 0.47, 0.5);
    lc(P, 0.025, 0.025, 1.3, 0x7a5334, L[0] + L[1] / 2 - 0.42, y + 0.65, 0.4, 5); lc(P, 0.13, 0.27, 0.3, 0xfff6cf, L[0] + L[1] / 2 - 0.42, y + 1.4, 0.4); }
  y = bay(P, R[0], R[1], C.mint2, 0xffdca6, C.mint, 'furniture');
  { const x = R[0] - 0.5; lb(P, 1.75, 0.3, 0.6, C.coral, x, y + 0.28, 0.42); lb(P, 1.75, 0.5, 0.18, 0xd9604e, x, y + 0.6, 0.16); for (const q of [-1, 1]) { lb(P, 0.2, 0.48, 0.62, 0xd9604e, x + q * 0.86, y + 0.36, 0.42); lb(P, 0.36, 0.34, 0.12, 0xffe9b8, x + q * 0.42, y + 0.6, 0.32, q * 0.2); }
    lc(P, 0.34, 0.34, 0.06, 0xc98f5c, x + 1.6, y + 0.42, 0.55, 12); lc(P, 0.05, 0.12, 0.4, 0xa8713f, x + 1.6, y + 0.2, 0.55, 6); lc(P, 0.07, 0.05, 0.12, 0xffffff, x + 1.6, y + 0.51, 0.55, 6);
    const b = R[0] + R[1] / 2 - 0.55; lb(P, 0.8, 1.5, 0.3, 0xa8713f, b, y + 0.75, 0.22); for (let i = 0; i < 3; i++) { lb(P, 0.68, 0.38, 0.04, 0x6e4526, b, y + 0.32 + i * 0.47, 0.37); for (let j = 0; j < 4; j++) lb(P, 0.1, 0.24 + ((i + j) % 3) * 0.04, 0.06, [0xd8483f, 0x4f86c6, 0xf2c14e, 0x5aa07c][(i + j) % 4], b - 0.23 + j * 0.15, y + 0.26 + i * 0.47, 0.4); } }
  // 유리 문 두 짝 + 발판
  P.box(K, 2.0, 2.5, 0.12, C.wood2, dx, 1.35, 0.04); for (const q of [-1, 1]) { P.box(K, 0.84, 2.26, 0.08, C.mint, dx + q * 0.44, 1.25, 0.1); if (P.look) room(P, 'furniture', dx + q * 0.44, 0.145, 1.34, 0.58, 1.8); else P.box('glow', 0.58, 1.8, 0.05, C.warm2, dx + q * 0.44, 1.34, 0.13); P.box(K, 0.05, 0.42, 0.09, C.gold, dx + q * 0.1, 1.2, 0.19); }
  P.box(K, 2.4, 0.12, 0.9, C.stone, dx, 0.12, 0.45); P.box(K, 1.5, 0.05, 0.62, C.red, dx, 0.2, 0.5);
  if (P.look && P.look !== 'a') { for (const q of [L, R]) awning(P, q[0], q[1] + 0.1, 3.22, C.sky, C.white); shopHood(P, K, 'furn', C, dx); } else awning(P, 0, W - 0.3, 3.22, C.sky, C.white);
  for (const q of [-1.1, 1.1]) wallLamp(P, dx + q, 2.25, 0.12); P.spill(dx, 0, 1.4, 6, 0.8);
  // 간판 판 (글자·그림은 signs) — 아래층 처마 위에 세움
  P.box(K, 4.5, 1.05, 0.14, C.wood, X2 - 0.6, H + 1.1, 0.12); P.box(K, 4.7, 0.16, 0.36, C.snow, X2 - 0.6, H + 1.69, 0.12); for (const q of [-1.9, 1.9]) P.box(K, 0.12, 0.5, 0.12, C.wood, X2 - 0.6 + q, H + 0.5, 0.06);
  for (const x of [dx - 1.55, dx + 1.55]) pot(P, x, BAY + 0.35, 0.8);
  // 옆·뒤 창 (광장·찻길에서 보이는 쪽)
  for (const q of [-1, 1]) win(P, q * W / 2, 1.75, -DP / 2, 1.8, 1.2, q * PI / 2); for (const x of [-3.4, 0, 3.4]) win(P, x, 1.75, -DP, 1.6, 1.2, PI); for (const q of [-1.9, 1.9]) win(P, X2 + q, y2 + 1.3, Z2 - D2 / 2, 1.3, 1.1, PI);
  edge(P, x0, -x0, -DP, -0.4);
}

/* 🏢 부동산: 파란 지붕에 큰 금 열쇠(shopKey) */
const RH = 3.0, RR = 2.35; // 벽 높이 · 지붕 높이
const SX = -1.55; // 간판 가운데
export function realShop(P, s, puffs) {
  const { w: W, d: DP } = s, H = RH, dx = s.door[0], h = RR;
  P.box(K, W + 0.36, 0.3, DP + 0.3, C.stone, 0, 0.1, -DP / 2); P.box(K, W, H, DP, C.cream, 0, H / 2 + 0.1, -DP / 2);
  for (const x of [-W / 2 + 0.09, dx - 0.78, W / 2 - 0.09]) P.box(K, 0.18, H, 0.14, C.wood2, x, H / 2 + 0.1, 0.04); P.box(K, W + 0.1, 0.2, 0.18, C.wood2, 0, H, 0.05);
  gable(P, 0, H + 0.08, -DP / 2, W, DP, h, C.tile, C.tile2, C.cream2, { snow: 0.45, front: 0.07 });
  P.box(K, 0.6, 1.3, 0.6, C.stone, W / 2 - 0.9, H + h - 0.1, -DP / 2 - 0.9); P.box(K, 0.74, 0.15, 0.74, C.snow, W / 2 - 0.9, H + h + 0.6, -DP / 2 - 0.9); puffs.push({ v: new THREE.Vector3(W / 2 - 0.9, H + h + 0.7, -DP / 2 - 0.9).applyMatrix4(P.at), s: 0.8 });
  // 진열창: 작은 집 모형 셋
  const x0 = -W / 2 + 0.22, bw = dx - 0.9 - x0, bx = x0 + bw / 2, y = bay(P, bx, bw, C.base ?? 0xb9c9dc, 0xffdfae, C.frame ?? 0xf3ead6, 'realestate');
  [[0x7fbfa8, 0xd9785a], [0xf3d9a0, 0x4f86c6], [0xf0a898, 0x6f7f96]].forEach(([wc, rc], i) => { const x = bx + (i - 1) * (bw / 3 - 0.02), q = 0.86 + (i === 1 ? 0.2 : 0); lb(P, 0.86, 0.12, 0.6, 0xffffff, x, y + 0.08, 0.5); lb(P, 0.62 * q, 0.5 * q, 0.44, wc, x, y + 0.14 + 0.25 * q, 0.5); lit(P, tri(0.82 * q, 0.42 * q, 0.56), rc, x, y + 0.14 + 0.5 * q, 0.5); lb(P, 0.14, 0.28 * q, 0.03, 0x6e4526, x - 0.1, y + 0.14 + 0.14 * q, 0.735); lb(P, 0.13, 0.13, 0.03, 0xfff6cf, x + 0.14, y + 0.14 + 0.28 * q, 0.735); });
  // 문
  P.box(K, 1.3, 2.36, 0.12, C.wood2, dx, 1.28, 0.04); P.box(K, 1.04, 2.16, 0.08, C.blue, dx, 1.2, 0.1); if (P.look) room(P, 'realestate', dx, 0.145, 1.68, 0.62, 0.72); else P.box('glow', 0.62, 0.72, 0.05, C.warm2, dx, 1.68, 0.13); P.box(K, 0.05, 0.72, 0.06, C.white, dx, 1.68, 0.16); P.box(K, 0.1, 0.1, 0.12, C.gold, dx - 0.38, 1.15, 0.17);
  P.box(K, 1.5, 0.12, 0.8, C.stone, dx, 0.12, 0.4); P.box(K, 0.95, 0.05, 0.5, C.red, dx, 0.2, 0.45);
  if (P.look && P.look !== 'a') { awning(P, bx, bw + 0.1, 2.98, 0x5f8fd0, C.white, 0.05, 1.45, 0.4); shopHood(P, K, 'real', C, dx); } else awning(P, 0, W - 0.2, 2.98, 0x5f8fd0, C.white, 0.05, 1.45, 0.4); wallLamp(P, dx + 0.72, 2.1, 0.12); P.spill(dx, 0, 1.2, 5, 0.8);
  // 간판 판 — 처마 위 왼쪽 (열쇠 자루를 안 가리게)
  P.box(K, 2.6, 0.7, 0.12, C.wood, SX, H + 0.42, 0.78); P.box(K, 2.76, 0.13, 0.3, C.snow, SX, H + 0.83, 0.78);
  // 집 그림 알림판
  { const x = -W / 2 - 0.55, z = 0.9; for (const q of [-0.55, 0.55]) P.box(K, 0.09, 1.7, 0.09, C.wood, x + q * 0.8, 0.85, z + q * 0.45, -0.5); P.box(K, 1.3, 0.86, 0.07, C.wood3, x, 1.25, z, -0.5); P.box(K, 1.46, 0.12, 0.26, C.snow, x, 1.74, z, -0.5);
    const cs = Math.cos(-0.5), sn = Math.sin(-0.5); for (let i = 0; i < 2; i++) { const u = -0.31 + i * 0.62, v = 0.045, X = (a, b) => x + a * cs + b * sn, Z = (a, b) => z - a * sn + b * cs; P.box(K, 0.52, 0.64, 0.02, C.white, X(u, v), 1.25, Z(u, v), -0.5); P.box(K, 0.28, 0.2, 0.02, i ? C.coral : C.mint, X(u, v + 0.015), 1.24, Z(u, v + 0.015), -0.5); P.put(K, new THREE.CircleGeometry(0.21, 3, PI / 2), i ? C.blue : C.terra, X(u, v + 0.03), 1.42, Z(u, v + 0.03), -0.5); } }
  pot(P, W / 2 + 0.45, 0.45, 0.8);
  win(P, W / 2, 1.7, -DP / 2, 1.3, 1.1, PI / 2, 0xf3ead6); win(P, -W / 2, 1.7, -DP / 2, 1.3, 1.1, -PI / 2, 0xf3ead6); for (const x of [-1.6, 1.6]) win(P, x, 1.7, -DP, 1.2, 1.1, PI, 0xf3ead6);
  edge(P, -W / 2, W / 2, -DP, -0.4);
}

export function* buildShops(P, boxes, puffs) {
  for (const [id, build] of [['furn', furnShop], ['real', realShop]]) {
    const s = SHOPS[id], y = groundY(s.x, s.z); P.frame(s.x, y, s.z, s.rot); if (P.look) C = { ...C0, ...SHOP_C[P.look], ...(P.look === 'c' && id === 'real' ? { cream: 0xd8ac62, cream2: 0xd8ac62 } : {}) }; build(P, s, puffs); if (P.look) dressShop(P, K, id, s, C, room); C = C0;
    P.box(K, 2.2, P.soft ? 0.25 : 0.05, s.path, 0xcfd3da, s.door[0], P.soft ? -0.07 : 0.03, BAY + 0.2 + s.path / 2); // 보도에서 문까지 눈 치운 길
    const at = { x: s.x, z: s.z, rot: s.rot, shop: id, h: s.h };
    boxes.push({ ...at, x0: -s.w / 2 - 0.15, x1: s.w / 2 + 0.15, z0: -s.d - 0.15, z1: 0.1 });
    for (const [a, b] of s.bays) boxes.push({ ...at, h: 3.6, x0: a, x1: b, z0: 0, z1: BAY + 0.05 });
    for (const [a, b, c, d] of s.extra) boxes.push({ ...at, h: 1.8, x0: a, x1: b, z0: c, z1: d }); // 화분·알림판
    yield '가게';
  }
}

/* 간판 글자: 두 가게를 그림 한 장·한 덩어리로 (그리기 1번) */
export function shopSigns() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
  const row = (y, h, text, bg, draw) => { c.fillStyle = bg; c.fillRect(0, y, 512, h); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; c.strokeRect(9, y + 9, 494, h - 18); c.fillStyle = '#fff4d8'; c.font = `${Math.round(h * 0.56)}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 300, y + h * 0.53); draw(96, y + h / 2); };
  const paint = () => {
    c.clearRect(0, 0, 512, 256);
    row(0, 116, '가구점', '#8c5230', (x, y) => { c.fillStyle = '#ef8068'; const r = (a, b, w, h, q) => { c.beginPath(); c.roundRect(x + a, y + b, w, h, q); c.fill(); }; r(-40, -26, 80, 36, 10); c.fillStyle = '#d9604e'; r(-52, -6, 104, 30, 9); r(-58, -14, 20, 38, 9); r(38, -14, 20, 38, 9); c.fillStyle = '#ffe9b8'; r(-30, -18, 26, 20, 5); r(6, -18, 26, 20, 5); });
    row(116, 140, '부동산', '#2f5a94', (x, y) => { c.fillStyle = '#ffcf5a'; c.beginPath(); c.moveTo(x - 50, y - 2); c.lineTo(x, y - 46); c.lineTo(x + 50, y - 2); c.closePath(); c.fill(); c.fillStyle = '#fff4d8'; c.fillRect(x - 36, y - 2, 72, 44); c.fillStyle = '#2f5a94'; c.fillRect(x - 10, y + 14, 20, 28); });
  };
  paint();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  document.fonts?.load?.('60px Jua', '가구점부동산').then(() => { paint(); tex.needsUpdate = true; }).catch(() => {}); // 글씨체가 늦게 오면 다시 그림
  const pos = [], uv = [], v = new THREE.Vector3();
  for (const [id, x, y, z, w, h, v0, v1] of [['furn', 0, 4.4, 0.2, 4.2, 0.92, 1 - 116 / 256, 1], ['real', SX, 3.42, 0.85, 2.42, 0.62, 0, 1 - 116 / 256]]) {
    const s = SHOPS[id], M = new THREE.Matrix4().makeRotationY(s.rot).setPosition(s.x, groundY(s.x, s.z), s.z), q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of q) { v.set(x + (a * w) / 2, y + (b * h) / 2, z).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push((a + 1) / 2, b < 0 ? v0 : v1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex })); o.name = 'shop-signs'; return o;
}

/* 🔑 부동산 지붕 열쇠 = 광장 섬 부동산과 같은 모형·같은 금색, 같은 자세(머리 = 왼쪽 위 용마루, 자루 = 오른쪽 아래). 한 덩어리로 합침(그리기 1번) · night = 밤이면 더 반짝(광장과 같은 값)
   마을 해는 이 지붕을 비껴가서 광장처럼 번쩍이지 않음 → 열쇠에만 비치는 가짜 햇빛 하나를 재질 안에서 더함(진짜 불빛 추가 0) */
const SUN = [1.7, 1.5]; // 가짜 햇빛 세기 [낮, 밤]
export function shopKey(night) {
  const s = SHOPS.real, k = bigKey(), slope = new THREE.Group(), g = new THREE.Group(), list = []; let mat = null;
  g.position.set(s.x, groundY(s.x, s.z), s.z); g.rotation.y = s.rot;
  slope.position.set(0, RH + 0.08 + RR, -s.d / 2); slope.rotation.x = Math.atan2(RR, s.d / 2); g.add(slope); // 용마루에서 앞 지붕면을 따라
  k.position.set(-2.1, 0.2, 0.86); k.rotation.y = -0.36; k.scale.setScalar(1.6); slope.add(k); g.updateMatrixWorld(true);
  k.traverse((o) => { if (!o.isMesh) return; mat = o.material; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrixWorld); for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); list.push(q); });
  const o = new THREE.Mesh(mergeGeometries(list), mat), [day, dark] = mat.userData.glow; o.castShadow = true; o.name = 'shop-key';
  const dir = { value: new THREE.Vector3(-0.2, 0.97, 0.06).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), s.rot) }, sun = { value: new THREE.Color() }, c1 = new THREE.Color(0xfff6e4).multiplyScalar(SUN[0]), c2 = new THREE.Color(0xffe0a8).multiplyScalar(SUN[1]);
  mat.onBeforeCompile = (q) => {
    q.uniforms.keyDir = dir; q.uniforms.keySun = sun;
    q.fragmentShader = 'uniform vec3 keyDir, keySun;\n' + q.fragmentShader.replace('#include <lights_fragment_end>', `{ IncidentLight kl; kl.color = keySun; kl.direction = normalize((viewMatrix * vec4(keyDir, 0.)).xyz); kl.visible = true;
      RE_Direct(kl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
#include <lights_fragment_end>`).replace('#include <opaque_fragment>', `{ float m = max(outgoingLight.r, outgoingLight.g); outgoingLight = mix(outgoingLight / max(1., m), vec3(.93, .79, .5), .8 * smoothstep(.85, 1.9, m)); }
#include <opaque_fragment>`); // 너무 밝은 곳 = 레몬색이 아니라 크림빛 (광장은 색 보정이 해 주는 일)
  };
  o.onBeforeRender = () => { mat.emissiveIntensity = day + (dark - day) * night.value; sun.value.copy(c1).lerp(c2, night.value); };
  return o;
}
