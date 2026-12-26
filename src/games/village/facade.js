// 🏔️ 나무 뼈대 산장: 이웃 집·내 집 겉·가구점·부동산 겉모습 (docs/dev/village.md 32장, 12/26 사용자 확정 B). 끄기 = ?skin=0 (옛 모습)
// 자리·크기·문·창 자리·커튼은 그대로, 겉에 덧붙이기만 함. 부동산 창·모델 하우스의 진짜 집도 같은 함수를 씀 → home/lodgeSkin.js
import * as THREE from 'three';
import { VSKIN } from './vskin.js';
import { quilt } from './capSnow.js';

export const LOOK = VSKIN; // 산장 모습을 켤지 (Pile의 look)
const { PI, atan2, hypot, max, round, abs, min } = Math, SNOW = 0xffffff, IDS = ['1-A', '1-B', '1-C', '2-A', '2-B', '2-C', '3-A', '3-B'];
const mixC = (c, d, t) => new THREE.Color(c).lerp(new THREE.Color(d), t).getHex();
const by = (list) => (id) => list[max(0, IDS.indexOf(id)) % list.length];

/* 집마다 색: [벽, 지붕, 덧문, 문] */
const PAL = by([[0xe4ddc6, 0x55606e, 0x4f7f72, 0x3f7468], [0xecdcbc, 0xb9583a, 0xb8483e, 0xb8483e], [0xe9c9b6, 0x9c5038, 0x4d7a55, 0x4d7a55], [0xeadfc6, 0xa5623c, 0x4f7f72, 0x3f7468], [0xd3dbd8, 0xb9583a, 0x44699a, 0x3a5f92], [0xd5dfcc, 0x7c5640, 0xb8483e, 0xb8483e], [0xecdcbc, 0x9c4a34, 0x4d7a55, 0x4d7a55], [0xe8d3b4, 0x55606e, 0x44699a, 0x3a5f92]]);
const WOOD = 0x7a4c2e, DARK = 0x5f3b25;
export function styleOf(id) { const [wall, roof, shut, door] = PAL(id); return { wall, roof, roof2: mixC(roof, 0x000000, 0.14), shut, door, stone: 0x9a938d, trim: WOOD, post: WOOD, edge: DARK, plinth: 0.52, snow: true }; }
export const flat = (list) => { // [x, y, 폭, 높이, 색, z] 납작 네모들
  const pos = [], col = [], c = new THREE.Color(); for (const [x, y, w, h, k, z] of list) { const a = x - w / 2, b = y - h / 2; pos.push(a, b, z, a + w, b, z, a + w, b + h, z, a, b, z, a + w, b + h, z, a, b + h, z); c.set(k); for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
};
/* 처마 끝 둥근 기와 두 줄: 지붕 판 틀(z = 처마 쪽, y 0 = 판 윗면) */
export function tiles(P, k, cx, W, L, c1, c2, rows = 2, skip = null) {
  const n = max(3, round(W / 0.3)), u = W / n, pos = [], col = [], C = [c1, c2, mixC(c1, 0xffffff, 0.12)].map((c) => new THREE.Color(c)), H = 0.075;
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const x = cx - W / 2 + i * u, m = x + u / 2, e = x + u, z1 = L / 2 + 0.05 - r * 0.34, z0 = max(z1 - 0.44, -L / 2), y = 0.015 + min(r, 1) * 0.02, d = 0.05; if (skip?.(m, (z0 + z1) / 2)) continue; const c = C[(i * 7 + r * (rows > 2 ? 3 : 5)) % 5 === 0 ? 2 : (i * 3 + r) % 4 === 1 ? 1 : 0];
    pos.push(x, y, z0, x, y + d, z1, m, y + d + H, z1, x, y, z0, m, y + d + H, z1, m, y + H, z0, m, y + H, z0, m, y + d + H, z1, e, y + d, z1, m, y + H, z0, e, y + d, z1, e, y, z0, x, y + d - 0.05, z1, e, y + d - 0.05, z1, m, y + d + H, z1); for (let j = 0; j < 15; j++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); P.put(k, g, null);
}
/* 작은 박공지붕 (용마루 = z 방향): 문 위 지붕 · 차고 · 지붕창 */
export function ridge(P, k, S, x, y, z0, z1, half, rise, { th = 0.08, face = 0, faceD = 0.12, snow = true, row = 1 } = {}) {
  const L = hypot(half, rise), ang = atan2(rise, half), D = z1 - z0, zc = (z0 + z1) / 2, keep = P.at.clone();
  if (face) { const s = new THREE.Shape(); s.moveTo(-half + 0.16, 0); s.lineTo(half - 0.16, 0); s.lineTo(0, rise * (1 - 0.16 / half)); s.closePath(); P.put(k, new THREE.ExtrudeGeometry(s, { depth: faceD, bevelEnabled: false }), face, x, y - 0.02, z1 - 0.12 - faceD); }
  for (const s of [1, -1]) {
    P.at.copy(keep).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, (s * PI) / 2, 0)).setPosition(x, y + rise, zc)).multiply(new THREE.Matrix4().makeRotationX(ang).setPosition(0, (-Math.sin(ang) * L) / 2, (Math.cos(ang) * L) / 2));
    P.box(k, D, th, L + 0.04, S.roof2, 0, 0, 0); P.box(k, 0.09, th + 0.09, L + 0.06, S.edge, s > 0 ? -D / 2 : D / 2, 0, 0); // 앞 박공 판
    P.at.multiply(new THREE.Matrix4().makeTranslation(0, th / 2, 0)); if (row) tiles(P, k, 0, D, L, S.roof, S.roof2, snow ? row : Math.ceil(L / 0.34)); /* 눈이 없으면 기와를 끝까지 */ if (snow) P.put(k, quilt(-D / 2 + 0.02, D / 2 - 0.02, -L / 2 - 0.03, L / 2, { h: min(0.24, 0.1 + half * 0.08), step: 0.6, bare: 0.06 + row * 0.12 }), SNOW);
  }
  P.at.copy(keep);
  const d = snow ? 0.2 : 0.13; P.put(k, new THREE.BoxGeometry(d, d, D - 0.12), snow ? SNOW : S.roof2, x, y + rise + th + (snow ? 0.05 : -0.02), zc, 0, 0, PI / 4); // 용마루 (두 판 사이 틈을 메움)
}
const hood = (P, k, S, q) => { // 문 위 작은 지붕 + 받침대
  const y = q.h + 0.4, hw = q.w / 2 + 0.46; ridge(P, k, S, q.u, y, -0.1, 0.92, hw, 0.46, { face: 0xa9764a, snow: S.snow });
  for (const s of [-1, 1]) { const x = q.u + s * (hw - 0.2); P.box(k, 0.09, 0.09, 0.8, S.post, x, y - 0.03, 0.4); P.box(k, 0.09, 0.6, 0.09, S.post, x, y - 0.3, 0.06); P.box(k, 0.07, 0.07, 0.66, S.post, x, y - 0.27, 0.32, 0, -0.78); }
};
/* 덧문: 창 양옆 (자리 있을 때만). free(x0, x1) = 비었나 */
function shutters(P, k, S, u, y0, y1, w, free = () => true) {
  const W = min(0.36, w * 0.32), h = y1 - y0 + 0.14, y = (y0 + y1) / 2, d = mixC(S.shut, 0x000000, 0.28), li = mixC(S.shut, 0xffffff, 0.14);
  for (const s of [-1, 1]) { const x = u + s * (w / 2 + 0.12 + W / 2); if (!free(x - W / 2, x + W / 2)) continue; P.box(k, W, h, 0.06, S.shut, x, y, 0.045); const n = round(h / 0.15), l = []; for (let i = 1; i < n; i++) l.push([x, y - h / 2 + (i * h) / n, W - 0.1, 0.035, i % 2 ? d : li, 0.08]); P.put(k, flat(l), null); }
}
function planter(P, k, S, u, y, w) { // 창 밑 화분: 늘푸른 가지 + 빨간 열매 + 눈
  P.box(k, w, 0.2, 0.24, 0x6b4226, u, y, 0.17); const n = max(3, round(w / 0.3));
  for (let i = 0; i < n; i++) { const x = u - w / 2 + ((i + 0.5) * w) / n; P.put(k, new THREE.IcosahedronGeometry(0.13, 0), i % 2 ? 0x3f7358 : 0x4f8566, x, y + 0.15, 0.18, i); if (i % 2) P.put(k, new THREE.OctahedronGeometry(0.05), 0xc93a34, x + 0.05, y + 0.2, 0.28); else if (S.snow) P.put(k, new THREE.OctahedronGeometry(0.1).scale(1.2, 0.55, 1), SNOW, x, y + 0.27, 0.18); }
}
/* 벽 한 장에 덧붙임. 틀: 벽 바깥면 z = 0, 가운데 x = 0. x0~x1 = 벽 폭, c0·c1 = 바깥 모서리인지 */
export function dressWall(P, k, S, { x0, x1, h, holes, ends }) {
  const span = holes.map((q) => ({ a: q.u - (q.r || q.w / 2) - 0.1, b: q.u + (q.r || q.w / 2) + 0.1, y0: q.k === 'door' ? -1 : q.k === 'round' ? q.y - q.r - 0.1 : q.y0 - 0.12, y1: q.k === 'door' ? q.h + 0.1 : q.k === 'round' ? q.y + q.r + 0.1 : q.y1 + 0.1 })).sort((p, q) => p.a - q.a);
  const gaps = (y0, y1) => { const r = []; let x = x0; for (const s of span) if (s.y0 < y1 && s.y1 > y0) { if (s.a > x) r.push([x, s.a]); x = max(x, s.b); } if (x1 > x) r.push([x, x1]); return r; };
  const free = (a, b, y0 = 0.9, y1 = 2.1) => a > x0 + 0.12 && b < x1 - 0.12 && !span.some((s) => s.y0 < y1 && s.y1 > y0 && s.a < b - 0.02 && s.b > a + 0.02);
  for (const [a, b] of gaps(0, S.plinth)) if (b - a > 0.1) { // 돌 밑단
    P.box(k, b - a, S.plinth, 0.1, S.stone, (a + b) / 2, S.plinth / 2, 0.03); P.box(k, b - a, 0.05, 0.15, S.trim, (a + b) / 2, S.plinth + 0.02, 0.05);
    { const l = [], d = mixC(S.stone, 0x3a3634, 0.35), n = max(1, round((b - a) / 0.5)); l.push([(a + b) / 2, S.plinth / 2, b - a, 0.025, d, 0.084]); for (let i = 1; i < n * 2; i++) l.push([a + ((b - a) * i) / (n * 2), i % 2 ? S.plinth * 0.75 : S.plinth * 0.25, 0.025, S.plinth / 2, d, 0.084]); P.put(k, flat(l), null); }
  }
  ends.forEach((on, i) => { if (on) P.box(k, 0.17, h - 0.02, 0.09, S.post, i ? x1 - 0.06 : x0 + 0.06, h / 2, 0.03); }); // 모서리 기둥
  P.box(k, x1 - x0, 0.17, 0.09, S.post, (x0 + x1) / 2, h - 0.09, 0.03); // 나무 뼈대
  for (const [a, b] of gaps(0.9, 2)) { const w = b - a; if (w < 0.75) continue; const n = max(1, round(w / 1.5)); for (let i = 0; i < n; i++) { const p = a + (w * i) / n, q = p + w / n, lo = S.plinth + 0.05, hi = h - 0.17; if (i) P.box(k, 0.13, hi - lo, 0.08, S.post, p, (lo + hi) / 2, 0.025); if (q - p > 0.8 && !holes.some((e) => e.k !== 'door' && abs(e.u - (p + q) / 2) < (e.r || e.w / 2) + 0.9 && (e.r || e.w < 1.9))) { const up = (i + (a < 0 ? 0 : 1)) % 2 ? 1 : -1, W = q - p - 0.16; P.box(k, hypot(W, hi - lo), 0.12, 0.06, S.post, (p + q) / 2, (lo + hi) / 2, 0.02, 0, 0, up * atan2(hi - lo, W)); } } }
  for (const q of holes) {
    if (q.k === 'door' && q.panel) hood(P, S.hoodKey || k, S, q);
    if (q.k !== 'win' || q.y1 - q.y0 > 1.8) continue; if (q.w < 2) shutters(P, k, S, q.u, q.y0, q.y1, q.w, (a, b) => free(a, b));
    if (q.y0 > 0.7) planter(P, k, S, q.u, q.y0 - 0.3, q.w * 0.92);
  }
}
/* 지붕까지 한 장으로 올라간 앞벽(1-A)의 세모 */
export function peakWall(P, k, S, half, rise, z) {
  const m = half * 0.5, b = (x, y, w, h, rz = 0) => P.box(k, w, h, 0.08, S.post, x, y, z + 0.03, 0, 0, rz);
  b(0, rise * 0.45, 0.14, rise * 0.86); for (const s of [-1, 1]) b(s * m * 0.5, rise * 0.27, hypot(m, rise * 0.5), 0.12, -s * atan2(rise * 0.5, m));
}
/* 차고 겉: 박공지붕 */
export function dressGarage(P, k, S, W, H, D, B) {
  const y = B + H, z = D / 2 + 0.08; ridge(P, k, S, 0, y - 0.02, -D / 2 - 0.25, D / 2 + 0.42, W / 2 + 0.42, 1.12, { face: S.wall, faceD: D + 0.3, row: 2, th: 0.1, snow: S.snow });
  for (const s of [-1, 1]) P.box(k, 0.2, H, 0.14, S.post, s * (W / 2 + 0.02), B + H / 2, z - 0.02); P.box(k, W + 0.2, 0.18, 0.16, S.post, 0, B + H + 0.02, z);
  P.box(k, 0.13, 0.9, 0.08, S.post, 0, y + 0.55, z + 0.16); for (const s of [-1, 1]) P.box(k, 1.15, 0.11, 0.07, S.post, s * 0.5, y + 0.4, z + 0.16, 0, 0, s * -0.62);
}

/* ── 가게 ── */
export const SHOP_C = { wood2: 0x7a4c2e, wood: 0x5f3b25, cream: 0xf0dfbf, terra: 0xb9583a, terra2: 0xa24a32, mint: 0x7a4c2e, mint2: 0x9a938d, sky: 0x4f7f66, base: 0x9a938d, frame: 0x7a4c2e }; // shops.js 색 C에서 바꿀 것
export const roofStyle = (tile, tile2, wall) => ({ ...styleOf('1-B'), roof: tile, roof2: tile2, wall });
const inFrame = (P, x, y, z, ry, f) => { const k = P.at.clone(); P.at.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); f(); P.at.copy(k); };
export function dressShop(P, K, id, s, C, room) {
  const W = s.w, D = s.d, wins = (list, y0, y1, w) => list.map((u) => ({ k: 'win', u, w, y0, y1 }));
  const S = id === 'furn' ? roofStyle(C.terra, C.terra2, C.cream) : roofStyle(C.tile, C.tile2, C.cream); S.shut = id === 'furn' ? 0x4f7f66 : 0x3f6fb0; const H = id === 'furn' ? 3.3 : 3.0;
  for (const q of [-1, 1]) inFrame(P, (q * W) / 2, 0.1, -D / 2, (q * PI) / 2, () => dressWall(P, K, S, { x0: -D / 2, x1: D / 2, h: H, holes: wins([0], 1.05, 2.25, id === 'furn' ? 1.8 : 1.3), ends: [1, 1] }));
  inFrame(P, 0, 0.1, -D, PI, () => dressWall(P, K, S, { x0: -W / 2, x1: W / 2, h: H, holes: wins(id === 'furn' ? [-3.4, 0, 3.4] : [-1.6, 1.6], 1.05, 2.25, id === 'furn' ? 1.6 : 1.2), ends: [1, 1] }));
  if (id !== 'furn') return;
  const X2 = 0.6, W2 = 7.6, D2 = 5.4, Z2 = -D / 2 - 0.35, y2 = H + 0.45, H2 = 2.5, zf = Z2 + D2 / 2, up = { ...S, plinth: 0.06, stone: S.post };
  inFrame(P, X2, y2, zf, 0, () => dressWall(P, K, up, { x0: -W2 / 2, x1: W2 / 2, h: H2, holes: wins([-2.55, 0, 2.55], 0.65, 1.95, 1.35), ends: [1, 1] }));
  for (const q of [-1, 1]) inFrame(P, X2 + (q * W2) / 2, y2, Z2, (q * PI) / 2, () => dressWall(P, K, up, { x0: -D2 / 2, x1: D2 / 2, h: H2, holes: [], ends: [1, 1] }));
  // 아래층 처마 = 기와 얹은 경사 지붕 띠 (간판 앞)
  inFrame(P, 0, H + 0.36, 0.1, 0, () => { const L = 0.95, a = 0.42; P.at.multiply(new THREE.Matrix4().makeRotationX(a)); P.box(K, W + 0.8, 0.1, L, S.roof2, 0, 0, 0); P.box(K, W + 0.84, 0.18, 0.1, S.edge, 0, -0.05, L / 2); P.at.multiply(new THREE.Matrix4().makeTranslation(0, 0.05, 0)); tiles(P, K, 0, W + 0.8, L, S.roof, S.roof2, 2); P.put(K, quilt(-W / 2 - 0.38, W / 2 + 0.38, -L / 2, L / 2, { h: 0.16, step: 0.5, bare: 0.26 }), SNOW); });
  // 가운데 큰 지붕창
  const wc = C.cream2, dormer = (x, w, h, rise) => {
    const y = y2 + H2 + 0.02, z = zf + 0.14, n = w > 1.8 ? 2 : 1; P.box(K, w, h, 1.9, wc, x, y + h / 2, z - 0.95); ridge(P, K, S, x, y + h, z - 2.5, z + 0.3, w / 2 + 0.3, rise, { face: wc, faceD: 1.6 });
    for (let i = 0; i < n; i++) { const u = x + (i - (n - 1) / 2) * 1.0, ww = 0.78, hh = h - 0.3; room(P, 'pane', u, z + 0.03, y + h / 2 + 0.04, ww, hh); for (const q of [-1, 1]) { P.box(K, 0.09, hh + 0.12, 0.1, S.trim, u + q * (ww / 2 + 0.03), y + h / 2 + 0.04, z + 0.04); P.box(K, ww + 0.16, 0.09, 0.1, S.trim, u, y + h / 2 + 0.04 + q * (hh / 2 + 0.03), z + 0.04); } P.box(K, 0.05, hh, 0.05, S.trim, u, y + h / 2 + 0.04, z + 0.05); }
    for (const q of [-1, 1]) P.box(K, 0.13, h, 0.1, S.post, x + q * (w / 2 - 0.05), y + h / 2, z + 0.02);
    P.box(K, 0.12, rise * 0.8, 0.09, S.post, x, y + h + rise * 0.36, z + 0.2); for (const q of [-1, 1]) P.box(K, w * 0.42, 0.1, 0.08, S.post, x + q * w * 0.2, y + h + rise * 0.27, z + 0.2, 0, 0, -q * 0.62);
  };
  dormer(X2, 2.6, 1.05, 1.0);
}
/* 가게 앞: 문 위 박공 지붕 (차양은 진열창 위에만) */
export function shopHood(P, K, id, C, dx) {
  const S = id === 'furn' ? roofStyle(C.terra, C.terra2, C.cream) : roofStyle(C.tile, C.tile2, C.cream), hw = id === 'furn' ? 1.38 : 0.98, y = 2.62, rise = id === 'furn' ? 0.86 : 0.66, z1 = 1.7;
  ridge(P, K, S, dx, y, -0.05, z1, hw, rise, { face: C.cream2, row: 2 });
  for (const s of [-1, 1]) { const x = dx + s * (hw - 0.2); P.box(K, 0.11, 0.12, z1 - 0.1, S.post, x, y - 0.04, z1 / 2); P.box(K, 0.11, 0.95, 0.11, S.post, x, y - 0.5, 0.12); P.box(K, 0.09, 0.09, 1.15, S.post, x, y - 0.44, 0.55, 0, -0.78); }
  P.box(K, hw * 2 - 0.3, 0.13, 0.1, S.post, dx, y - 0.02, z1 - 0.12); P.box(K, 0.12, rise * 0.72, 0.08, S.post, dx, y + rise * 0.36, z1 - 0.1);
}
/* 진열창 밑단 = 쌓은 돌 */
export function bayBase(P, K, x, w, y0, z) {
  const d = 0x6f6963, n = round(w / 0.4), l = [[x, y0 * 0.48, w, 0.03, d, z]]; for (let i = 1; i < n; i++) l.push([x - w / 2 + (w * (i + 0.5)) / n, y0 * 0.24, 0.03, y0 * 0.48, d, z], [x - w / 2 + (w * i) / n, y0 * 0.72, 0.03, y0 * 0.48, d, z]);
  P.put(K, flat(l), null);
}
