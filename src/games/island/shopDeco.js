// 🏠 새 광장 섬 — 지붕 눈 · 가게 안 (docs/dev/plaza/redesign.md 4-1장). 보기만 다름, 걷기·모양 재기에는 안 쓰임
//  · 지붕 눈 = 지붕 가장자리·용마루·가로등·울타리 기둥 위에 얹는 도톰한 눈. 전부 한 덩어리(그리기 1번)
//  · 가게 안 = 유리 뒤 판 하나에 '방'을 계산해서 그림(눈길이 방 벽·바닥 어디에 닿는지 구함) → 물건을 안 세우고도 깊이가 보임. 가게 전부 한 덩어리(그리기 1번)
import * as THREE from 'three';
import { PLZ, PLZ_CAM } from '../../plazaFrame.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded } from '../../arena-kit.js';
import { SK } from './skin.js';
import { LOOK2, ROOF } from './shops2.js';

const { sin, cos, PI, hypot, max, min, round, floor } = Math;

/* ───── 눈 ───── */
const wob = (s, seed) => sin(s * 2.1 + seed) * 0.5 + sin(s * 4.7 + seed * 2.3) * 0.3 + sin(s * 9.3 + seed * 1.7) * 0.2; // -1~1
/* 선을 따라 얹은 눈. L = [[x, y, z, 바깥쪽 x, 바깥쪽 z]…] · inn/out 안팎 폭 · h 두께 · drop 처져 내린 길이 */
function roll(L, { inn = 0.2, out = 0.2, h = 0.16, drop = 0.1, closed = false, seed = 1 }) {
  const N = 8, pos = [], idx = [], n = L.length; let s = 0;
  L.forEach(([x, y, z, ox, oz], i) => {
    if (i) s += hypot(x - L[i - 1][0], z - L[i - 1][2]); const a = wob(s, seed), b = wob(s * 1.3 + 5, seed + 3), end = closed ? 1 : min(1, min(i, n - 1 - i) / 1.5), H = h * (1 + a * 0.28) * (0.25 + 0.75 * end), O = out * (1 + b * 0.3) * (0.6 + 0.4 * end), D = max(0.012, drop * (0.55 + b * 0.75)) * end;
    for (const [u, v] of [[-inn, -0.02], [-inn * 0.72, H * 0.62], [-inn * 0.2, H], [O * 0.42, H * 0.97], [O * 0.86, H * 0.6], [O, H * 0.08], [O * 0.94, -D * 0.75], [O * 0.72, -D]]) pos.push(x + ox * u, y + v, z + oz * u);
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = ((i + 1) % n) * N + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* 네모 둘레 (반 폭 X·Z, 높이 y): 모서리를 둥글게 */
function ring(X, Z, y, o) {
  const L = [], r = 0.14, side = (ax, az, bx, bz, nx, nz) => { const k = max(2, round(hypot(bx - ax, bz - az) / 0.2)); for (let i = 0; i <= k; i++) L.push([ax + ((bx - ax) * i) / k, y, az + ((bz - az) * i) / k, nx, nz]); };
  side(-X + r, Z, X - r, Z, 0, 1); L.push([X - r * 0.3, y, Z - r * 0.3, 0.707, 0.707]); side(X, Z - r, X, -Z + r, 1, 0); L.push([X - r * 0.3, y, -Z + r * 0.3, 0.707, -0.707]); side(X - r, -Z, -X + r, -Z, 0, -1); L.push([-X + r * 0.3, y, -Z + r * 0.3, -0.707, -0.707]); side(-X, -Z + r, -X, Z - r, -1, 0); L.push([-X + r * 0.3, y, Z - r * 0.3, -0.707, 0.707]);
  return roll(L, { ...o, closed: true });
}
const line = (x0, x1, y, z, oz, o) => { const k = round((x1 - x0) / 0.2), L = []; for (let i = 0; i <= k; i++) { const x = oz > 0 ? x0 + ((x1 - x0) * i) / k : x1 - ((x1 - x0) * i) / k; L.push([x, y, z, 0, oz]); } return roll(L, o); };
/* 둥근 눈 모자 */
function puff(x, y, z, r, h, seed, seg = 9, tent = false) {
  const pos = [], idx = [], R = tent ? [[0, 1], [0.34, 0.86], [0.74, 0.44], [1, 0.06], [0.97, -0.13]] : [[0, 1], [0.45, 0.9], [0.82, 0.55], [1, 0.08], [0.96, -0.22]]; // tent = 뾰족한 등갓 위
  R.forEach(([a, b], i) => { for (let j = 0; j < seg; j++) { const t = (j / seg) * PI * 2, k = 1 + (i ? 0.09 * sin(t * 2 + seed) + 0.05 * sin(t * 3 + seed * 2) : 0); pos.push(x + cos(t) * r * a * k, y + h * b * (i === 4 ? 1 + 0.8 * sin(t * 2 + seed * 3) : 1), z + sin(t) * r * a * k); } });
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); if (i) idx.push(a, b, a + seg); idx.push(b, b + seg, a + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 2층 가게(campusShops.js shell)의 숫자: 받침 .3 + 1층 2.65 + 띠 .36 + 2층 1.8, 지붕 난간 윗면 = 5.55
const SHELL = () => [ring(2.83, 2.23, 5.54, { inn: 0.17, out: 0.19, h: 0.2, drop: 0.2, seed: 1 }), ring(2.86, 2.26, 3.3, { inn: 0.08, out: 0.09, h: 0.07, drop: 0.05, seed: 4 })];
/* 뾰족 지붕을 덮은 두툼한 눈 이불 (shops2.js ROOF 숫자). 아래 끝은 물결치고 처마 기와가 조금 드러남 */
function quilt([ye, yr, ox, oz, zr], X0, Z0, show = 0.42) {
  const X = X0 + ox + 0.1, Z = Z0 + oz, sl = (yr - ye) / (Z - zr), NX = 40, NZ = 36, pos = [], idx = [];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const u = (i / NX) * 2 - 1, v = (j / NZ) * 2 - 1, a = v < 0 ? 1.7 : 0.4, zs = Z - show * (0.55 + 0.45 * wob(u * X * 1.5 + a, 2 + a)) + 0.02, e = max(Math.abs(u), Math.abs(v)), rd = max(0, 1 - e ** 9) ** 0.45, x = u * X, z = v * zs;
    const d = max(0, Math.abs(z) - zr), y = yr + 0.1 - (Math.sqrt(d * d + 0.05) - 0.2) * sl + (0.24 + 0.05 * sin(x * 2.3 + z * 1.7) + 0.03 * sin(x * 5.1 - z * 3)) * rd - (e > 0.985 ? 0.1 : 0); pos.push(x, y, z);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const p = j * (NX + 1) + i, q = p + NX + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const SNOW = {
  ...Object.fromEntries(['gacha', 'closet', 'fame', 'bakery'].map((k) => [k, () => (LOOK2 ? [quilt(ROOF[k], 2.8, 2.2), ring(2.86, 2.26, 3.3, { inn: 0.08, out: 0.09, h: 0.07, drop: 0.05, seed: 4 })] : SHELL())])),
  realestate: () => [line(-2.7, 2.7, 2.84, 2.1, 1, { inn: 0.42, out: 0.2, h: 0.16, drop: 0.2, seed: 2 }), line(-2.7, 2.7, 2.84, -2.1, -1, { inn: 0.42, out: 0.2, h: 0.16, drop: 0.2, seed: 3 }), line(-2.68, 2.68, 4.93, 0, 1, { inn: 0.3, out: 0.3, h: 0.17, drop: 0.16, seed: 5 })],
  furniture: () => [line(-3.7, 3.7, 3.08, 2.56, 1, { inn: 0.42, out: 0.2, h: 0.16, drop: 0.2, seed: 6 }), line(-3.7, 3.7, 3.08, -2.56, -1, { inn: 0.42, out: 0.2, h: 0.16, drop: 0.2, seed: 7 }), line(-3.75, 3.75, 4.8, 0, 1, { inn: 0.3, out: 0.3, h: 0.17, drop: 0.16, seed: 8 })],
};
/* shops [[이름, 그룹]] · lamps [[x, y, z]] · posts [[x, y, z]] (울타리 기둥 윗면) */
export function snowCaps(shops, lamps, posts) {
  const G = [];
  for (const [k, g] of shops) if (SNOW[k]) { g.updateWorldMatrix(true, false); for (const q of SNOW[k]()) G.push(q.applyMatrix4(g.matrixWorld)); }
  lamps.forEach(([x, y, z], i) => G.push(puff(x, y + 3.86, z, 0.43, 0.37, i * 1.7, 11, true))); posts.forEach(([x, y, z], i) => G.push(puff(x, y, z, 0.15, 0.12, i * 2.1, 7)));
  const m = new THREE.Mesh(mergeGeometries(G), new THREE.MeshLambertMaterial({ color: 0xf4f7fb })); m.material.userData = { noSnow: true, skin: 'cap' }; m.name = 'snow-caps'; m.receiveShadow = true; return m;
}

/* ───── 가게 안 ───── */
const CW = 768, CH = 384, MW = 4.8, MH = 2.65, X = (m) => (m / MW) * CW, Y = (m) => CH - (m / MH) * CH; // 그림 한 칸 = 4.8 × 2.65m
const KIND = { gacha: 0, closet: 1, fame: 2, bakery: 3, realestate: 4, furniture: 5 };
// 바닥·천장 색
const FLOOR = [[0.62, 0.42, 0.26], [0.70, 0.52, 0.36], [0.20, 0.23, 0.36], [0.56, 0.36, 0.20], [0.60, 0.42, 0.27], [0.64, 0.46, 0.30], [0.55, 0.38, 0.24]];
function paint() {
  const cv = document.createElement('canvas'); cv.width = CW * 2; cv.height = CH * 3; const c = cv.getContext('2d'), r = seeded(77);
  const R = (col, x, y, w, h, rad = 0.02) => { c.fillStyle = col; c.beginPath(); c.roundRect(X(x), Y(y + h), X(w), CH - Y(h), X(rad)); c.fill(); }; // x·y = 왼쪽 아래 (m)
  const O = (col, x, y, a, b = a) => { c.fillStyle = col; c.beginPath(); c.ellipse(X(x), Y(y), X(a), CH - Y(b), 0, 0, 7); c.fill(); };
  const soft = (k) => { c.shadowColor = 'rgba(30,14,6,.55)'; c.shadowBlur = k; c.shadowOffsetY = k * 0.45; }, hard = () => { c.shadowColor = 'transparent'; }, pick = (a) => a[floor(r() * a.length)];
  const wall = (a, b) => { const g = c.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, CW, CH); };
  const shelf = (y, col = '#8a5c36', x = 0, w = MW) => { soft(10); R(col, x, y - 0.05, w, 0.05, 0); hard(); c.fillStyle = 'rgba(255,230,190,.28)'; c.fillRect(X(x), Y(y), X(w), 2); };
  const cell = (k, f) => { c.save(); c.translate((k % 2) * CW, floor(k / 2) * CH); c.beginPath(); c.rect(0, 0, CW, CH); c.clip(); f(); hard(); c.restore(); };
  cell(0, () => { // 뽑기방: 캡슐 뽑기 기계가 세 층으로
    wall('#ecd9b4', '#d8b98a'); const cap = ['#ff4d5a', '#ffd23f', '#3fb6ff', '#7ad35a', '#ff9ed2', '#a77bff', '#ffffff'];
    for (const y of [0.08, 0.92, 1.76]) { shelf(y, '#7c4b2f'); for (let i = 0; i < 9; i++) { const x = 0.1 + i * 0.52, b = pick(['#d8353b', '#d8353b', '#f0b32a', '#e9e4da']); soft(8); R(b, x, y, 0.42, 0.34, 0.03); R('#dfeaf0', x + 0.02, y + 0.33, 0.38, 0.34, 0.08); hard(); for (let j = 0; j < 14; j++) O(pick(cap), x + 0.07 + r() * 0.28, y + 0.38 + r() * 0.2, 0.042); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(X(x + 0.05), Y(y + 0.64), X(0.05), X(0.24)); R(b, x + 0.01, y + 0.66, 0.4, 0.05, 0.02); O('#f3efe6', x + 0.14, y + 0.18, 0.055); R('#8b8f96', x + 0.1, y + 0.17, 0.08, 0.02, 0); R('#33241c', x + 0.25, y + 0.06, 0.11, 0.1, 0.02); } }
  });
  cell(1, () => { // 옷장: 긴 옷걸이 · 위 선반 상자 · 아래 갠 옷
    wall('#f3dfcf', '#e2c3ab'); const cl = ['#f08fb5', '#7fb0e0', '#f2c94c', '#fbf6ee', '#6fb07a', '#38426a', '#c9764f', '#b9a1d8', '#e8e0d2'];
    shelf(2.18, '#a8764a'); for (let x = 0.12; x < 4.6;) { const w = 0.28 + r() * 0.22, h = 0.2 + r() * 0.14; soft(7); R(pick(['#e7cfae', '#f4b6c6', '#a9c4de', '#fbf3e4']), x, 2.18, w, h); hard(); R('rgba(120,70,50,.5)', x + w / 2 - 0.02, 2.18, 0.04, h, 0); x += w + 0.1 + r() * 0.2; }
    R('#c9ced4', 0, 1.96, MW, 0.035, 0); for (let x = 0.1; x < 4.65; x += 0.115) { const h = 0.72 + r() * 0.34, k = pick(cl); if (r() < 0.07) { x += 0.25; continue; } soft(5); R(k, x, 1.93 - h, 0.16, h - 0.05, 0.03); hard(); R('rgba(0,0,0,.12)', x + 0.11, 1.93 - h, 0.04, h - 0.08, 0); }
    shelf(0.62, '#a8764a'); shelf(0.06, '#a8764a'); for (const y of [0.06, 0.62]) for (let x = 0.12; x < 4.5; x += 0.46) { const n = 2 + floor(r() * 3); if (y > 0.5 && r() < 0.75) continue; for (let i = 0; i < n; i++) { soft(4); R(pick(cl), x, y + i * 0.09, 0.36, 0.085, 0.03); hard(); } }
  });
  cell(2, () => { // 명예의 전당: 남색 벽 · 금 액자 · 불 켜진 칸의 트로피
    wall('#33406e', '#222c52'); for (let i = 0; i < 6; i++) { const x = 0.16 + i * 0.78; soft(8); R('#d6a63c', x, 1.62, 0.6, 0.72, 0.02); hard(); R('#f3ead4', x + 0.05, 1.67, 0.5, 0.62, 0.01); O('#d9b48c', x + 0.3, 2.06, 0.1, 0.12); R(pick(['#b9413c', '#3d6fb0', '#4c8a5a', '#7a57a8']), x + 0.17, 1.72, 0.26, 0.22, 0.08); }
    for (let i = 0; i < 6; i++) { const x = 0.16 + i * 0.78, m = c.createRadialGradient(X(x + 0.3), Y(1.35), 4, X(x + 0.3), Y(1.0), X(0.42)); m.addColorStop(0, '#ffe2a0'); m.addColorStop(1, '#7a5a34'); R(m, x, 0.62, 0.6, 0.82, 0.04); const g = i % 3 === 1 ? '#e8eaf0' : '#f0bd3e', s = 0.8 + r() * 0.25; soft(6); R('#2a1c16', x + 0.18, 0.62, 0.24, 0.12, 0.01); R(g, x + 0.27, 0.72, 0.06, 0.18, 0); O(g, x + 0.3, 0.72 + 0.34 * s, 0.13 * s, 0.17 * s); R(g, x + 0.3 - 0.14 * s, 0.72 + 0.4 * s, 0.28 * s, 0.05, 0.02); hard(); O('rgba(255,255,255,.6)', x + 0.26, 0.72 + 0.38 * s, 0.02, 0.07); }
    R('#1b2342', 0, 0, MW, 0.5, 0); R('#d6a63c', 0, 0.48, MW, 0.03, 0);
  });
  cell(3, () => { // 빵집: 벽돌 벽 · 빵 선반 · 칠판 메뉴
    wall('#d79a68', '#bf7f50'); for (let j = 0; j < 22; j++) for (let i = -1; i < 17; i++) R(`rgba(${120 + r() * 60},${58 + r() * 30},30,.35)`, i * 0.3 + (j % 2) * 0.15, j * 0.125, 0.285, 0.11, 0.008);
    soft(10); R('#8a5a34', 0.2, 1.5, 1.35, 0.92, 0.02); hard(); R('#26302c', 0.26, 1.56, 1.23, 0.8, 0.01); c.fillStyle = '#f6ead0'; c.font = `bold ${round(X(0.17))}px Jua, sans-serif`; c.textAlign = 'center'; c.fillText('오늘의 빵', X(0.875), Y(2.12)); for (let i = 0; i < 4; i++) { R('rgba(246,234,208,.75)', 0.36, 1.98 - i * 0.11, 0.45 + r() * 0.2, 0.025, 0); R('rgba(242,195,76,.9)', 1.2, 1.98 - i * 0.11, 0.18, 0.025, 0); }
    const loaf = (x, y, w, h) => { const k = pick(['#d9964a', '#c57f38', '#e3ab62', '#a9672f']); soft(5); O(k, x + w / 2, y + h * 0.5, w / 2, h * 0.55); hard(); O('rgba(255,226,160,.45)', x + w * 0.42, y + h * 0.72, w * 0.28, h * 0.16); for (let i = 1; i < 4; i++) R('rgba(255,236,196,.55)', x + (w * i) / 4 - 0.01, y + h * 0.35, 0.018, h * 0.5, 0.008); };
    for (const [y, x0] of [[0.72, 0.1], [1.2, 1.75], [1.62, 1.75], [2.04, 1.75], [0.3, 0.1]]) { shelf(y, '#7c4b2f', x0 - 0.1, MW); for (let x = x0; x < 4.6;) { const w = 0.2 + r() * 0.26; loaf(x, y, w, 0.15 + r() * 0.06); x += w + 0.05; } }
  });
  cell(4, () => { // 부동산: 집 사진 · 열쇠 걸이 · 서류장
    wall('#f0d9b0', '#dcb98a'); const roof = ['#5d86c2', '#c9603f', '#6f9a5a', '#8a5a34'];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const x = 0.15 + i * 0.66, y = 1.9 - j * 0.62; soft(7); R('#fdf8ec', x, y, 0.54, 0.5, 0.01); hard(); R('#bfe0f0', x + 0.04, y + 0.12, 0.46, 0.34, 0); R('#9cc27a', x + 0.04, y + 0.12, 0.46, 0.08, 0); R('#f6ead0', x + 0.16, y + 0.16, 0.22, 0.14, 0); c.fillStyle = pick(roof); c.beginPath(); c.moveTo(X(x + 0.12), Y(y + 0.3)); c.lineTo(X(x + 0.27), Y(y + 0.42)); c.lineTo(X(x + 0.42), Y(y + 0.3)); c.fill(); R('#8f887a', x + 0.08, y + 0.05, 0.3, 0.025, 0); }
    soft(9); R('#8a5a34', 3.55, 1.3, 1.1, 1.05, 0.03); hard(); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const x = 3.68 + i * 0.2, y = 2.15 - j * 0.3; O('#f7c843', x, y, 0.038); O('#8a5a34', x, y, 0.016); R('#f7c843', x - 0.01, y - 0.16, 0.02, 0.13, 0); }
    for (let i = 0; i < 6; i++) { soft(8); R('#a9713f', 0.05 + i * 0.8, 0.02, 0.76, 1.05, 0.02); hard(); for (let j = 0; j < 3; j++) { R('#c08a55', 0.1 + i * 0.8, 0.08 + j * 0.33, 0.66, 0.28, 0.02); O('#f0d28a', 0.43 + i * 0.8, 0.22 + j * 0.33, 0.03); } }
  });
  cell(5, () => { // 가구점: 액자 · 선반의 등·화분·시계 · 서랍장
    wall('#f4e2c0', '#dfc294'); const fr = [[0.2, 1.75, 0.6, 0.6], [1.0, 1.95, 0.42, 0.42], [3.9, 1.7, 0.7, 0.55]]; for (const [x, y, w, h] of fr) { soft(8); R('#8a5a34', x, y, w, h, 0.01); hard(); R(pick(['#a9c9c0', '#e7b48a', '#c9b7dc']), x + 0.05, y + 0.05, w - 0.1, h - 0.1, 0); O('#f8efd8', x + w * 0.6, y + h * 0.6, 0.07); }
    for (const [y, x0, x1] of [[1.62, 1.65, 3.7], [1.12, 0.2, 4.6]]) { shelf(y, '#9a6a3e', x0, x1 - x0); for (let x = x0 + 0.1; x < x1 - 0.3; x += 0.4) { const k = floor(r() * 4); soft(6); if (k === 0) { R('#7a5236', x + 0.12, y, 0.03, 0.2, 0); hard(); c.fillStyle = '#ffe6a6'; c.beginPath(); c.moveTo(X(x), Y(y + 0.17)); c.lineTo(X(x + 0.06), Y(y + 0.36)); c.lineTo(X(x + 0.21), Y(y + 0.36)); c.lineTo(X(x + 0.27), Y(y + 0.17)); c.fill(); } else if (k === 1) { R('#c9764f', x + 0.05, y, 0.17, 0.14, 0.02); for (let i = 0; i < 6; i++) O('#5f9a58', x + 0.05 + r() * 0.18, y + 0.18 + r() * 0.12, 0.05); } else if (k === 2) { for (let i = 0; i < 5; i++) R(pick(['#b9413c', '#3d6fb0', '#4c8a5a', '#e8c45a', '#f3ead4']), x + i * 0.05, y, 0.045, 0.2 + r() * 0.08, 0); } else { O('#f7f1e2', x + 0.14, y + 0.15, 0.14); hard(); O('#7a5236', x + 0.14, y + 0.15, 0.015); R('#7a5236', x + 0.135, y + 0.15, 0.012, 0.09, 0); } hard(); } }
    for (let i = 0; i < 4; i++) { soft(8); R(pick(['#9cc1b8', '#c08a55', '#e9d9b8']), 0.1 + i * 1.18, 0.03, 1.05, 0.78, 0.03); hard(); for (let j = 0; j < 2; j++) { R('rgba(90,55,30,.18)', 0.16 + i * 1.18, 0.09 + j * 0.35, 0.93, 0.31, 0.02); O('#f0d28a', 0.62 + i * 1.18, 0.25 + j * 0.35, 0.03); } }
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* 그룹에서 '안쪽 판'(userData.inside)과 2층 창 유리(userData.pane)를 떼어 방 하나짜리 덩어리로 바꿈 */
export function shopRooms(shops) {
  const pos = [], aP = [], aS = [], aT = [], idx = [], V = new THREE.Vector3(), T = new THREE.Vector3(); let n = 0, seed = 0.13;
  for (const [k, g] of shops) {
    const out = []; g.updateWorldMatrix(true, true); g.traverse((o) => { const u = o.isMesh && !Array.isArray(o.material) && o.material.userData; if (u && (u.inside || u.pane) && o.geometry.parameters) out.push(o); });
    for (const o of out) {
      const q = o.geometry.parameters, d = q.depth ?? 0, side = q.width < 0.05, w = side ? d : q.width, h = q.height, z = (side ? q.width : d) / 2 + 0.002; // 옆면 판은 +x, 나머지는 +z를 봄
      T.set(side ? 0 : 1, 0, side ? -1 : 0).transformDirection(o.matrixWorld); seed = (seed * 7.31 + 0.37) % 1;
      const pane = o.material.userData.pane; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const u = (a - 0.5) * w, v = (b - 0.5) * h; if (side) V.set(z, v, -u); else V.set(u, v, z); V.applyMatrix4(o.matrixWorld); pos.push(V.x, V.y, V.z); aP.push(a * w, b * h, seed); aS.push(w, h, pane ? 1.5 : 2.3, pane ? 6 : KIND[k]); aT.push(T.x, T.z); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; o.parent.remove(o);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2)); g.setIndex(idx);
  const mt = new THREE.MeshBasicMaterial({ color: 0xffffff }), tex = { value: paint() };
  mt.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { shTex: tex, skNight: SK.skNight, skSky: SK.skSky, skSunK: SK.skSunK }, PLZ);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uPlz; attribute vec3 aP; attribute vec4 aS; attribute vec2 aT; varying vec3 vP, vRw; varying vec4 vS; varying vec2 vT;').replace('#include <project_vertex>', '#include <project_vertex>\nvP = aP; vS = aS; vT = aT; vRw = (uPlz * (modelMatrix * vec4(transformed, 1.0))).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform mat4 uPlz; varying vec3 vP, vRw; varying vec4 vS; varying vec2 vT; uniform sampler2D shTex; uniform float skNight, skSunK; uniform vec3 skSky;
const vec3 FL[7] = vec3[7](${FLOOR.map((v) => `vec3(${v.map((q) => (q * q).toFixed(3)).join(',')})`).join(',')});
vec3 cellAt(float k, vec2 m, float lod) { vec2 q = m / vec2(${MW.toFixed(2)}, ${MH.toFixed(2)}); q.x = abs(mod(q.x + 1.0, 2.0) - 1.0); q = clamp(q, vec2(0.008), vec2(0.992)); return textureLod(shTex, vec2((mod(k, 2.0) + q.x) * 0.5, 1.0 - (floor(k * 0.5) + 1.0 - q.y) / 3.0), lod).rgb; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 E = vRw - ${PLZ_CAM}; float dist = length(E); E /= dist; vec3 d = vec3(E.x * vT.x + E.z * vT.y, E.y, max(0.02, E.x * vT.y - E.z * vT.x)); // 오른쪽 · 위 · 안쪽
    float k = floor(vS.w + 0.5), w = vS.x, h = vS.y, D = vS.z; vec2 P = vP.xy;
    float tz = D / d.z, tx = ((d.x > 0.0 ? w : 0.0) - P.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0.0 ? h : 0.0) - P.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), t = min(tz, min(tx, ty)); vec3 q = vec3(P, 0.0) + d * t;
    float lod = max(0.0, log2(max(1e-4, length(fwidth(vRw)) * (dist + t) / dist * 85.0))); vec3 c; float lampM = 0.0;
    if (k > 5.5) { c = vec3(0.60, 0.40, 0.23) * (0.75 + 0.25 * vP.z); } // 2층 방
    else c = cellAt(k, t == tz ? q.xy + vec2(vP.z * 1.3, 0.0) : vec2(q.z + 1.1, q.y), lod);
    if (t == ty && d.y < 0.0) { float s = abs(fract(q.z * 4.0) - 0.5) * 2.0; c = FL[int(k)] * (0.86 + 0.14 * smoothstep(0.0, 0.25, s)); } else if (t == ty) { c = vec3(0.62, 0.55, 0.46); vec2 b = vec2(mod(q.x, 1.2) - 0.6, q.z - D * 0.5); lampM = 1.0 - smoothstep(0.10, 0.16, length(b)); } else if (t == tx) c *= 0.82;
    vec3 L = vec3(mod(q.x, 1.2) - 0.6, q.y - h + 0.25, q.z - D * 0.5); float li = 0.42 + 0.95 / (1.0 + 1.1 * dot(L, L)); // 천장 등
    vec3 e = min(vec3(q.x, q.y, q.z), vec3(w - q.x, h - q.y, D - q.z)); vec3 a = mix(vec3(0.62), vec3(1.0), smoothstep(0.0, 0.45, e)); a = t == tz ? vec3(a.x, a.y, 1.0) : t == tx ? vec3(1.0, a.y, a.z) : vec3(a.x, 1.0, a.z); float ao = a.x * a.y * mix(1.0, a.z, step(D * 0.5, q.z)); // 구석 그늘
    if (k > 5.5) { // 커튼
      float cx = min(P.x, w - P.x) / w, cu = 1.0 - smoothstep(0.17, 0.19, cx + 0.03 * sin(P.y * 3.0)); c = mix(c, vec3(0.80, 0.62, 0.42) * (0.80 + 0.20 * sin(P.x * 46.0)), cu); ao = mix(ao, 0.85, cu); li = mix(li, 0.9, cu); }
    vec3 day = c * (skSky * 0.42 * (1.0 - 0.45 * q.z / D) + vec3(1.0, 0.80, 0.55) * li * 0.42), ngt = c * vec3(1.0, 0.66, 0.33) * li * (k > 5.5 ? 1.25 + 0.5 * vP.z : 1.75) + vec3(1.0, 0.72, 0.38) * lampM;
    c = mix(day, ngt, skNight) * ao + vec3(1.0, 0.85, 0.6) * lampM * 0.5 * (1.0 - skNight);
    float F = 0.04 + 0.5 * pow(1.0 - clamp(d.z, 0.0, 1.0), 4.0); c = mix(c, skSky * 0.75, (k > 5.5 ? max(F, 0.42) : F) * (1.0 - skNight * 0.85)); // 유리에 비친 하늘
    diffuseColor.rgb = c; }`);
  }; mt.customProgramCacheKey = () => 'isleRooms';
  const m = new THREE.Mesh(g, mt); m.name = 'shop-rooms'; m.userData.noBake = true; m.userData.noCast = true; return m;
}
