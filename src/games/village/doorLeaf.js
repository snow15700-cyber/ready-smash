// 🚪 열리는 문짝 한 벌 (docs/dev/cutscene.md 4장) — 건물의 문은 벽과 한 덩어리라, 연출 동안만 그 앞에 세우는 문짝 + 문 너머 그림 + 바닥 빛
// 쓰는 곳: doorCut.js(걸어 들어가기) · shopDoor.js(문이 열리며 창이 뜨는 가게)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const swing = (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; }; // 활짝 → 살짝 더 → 제자리

function box(w, h, d, c, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function pic(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// 문 너머: 따뜻한 가게 안 (마루가 안으로 모임 · 소파 · 책장 · 등)
const shopPic = () => pic(256, 336, (c, w, h) => {
  const wall = c.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#ffe9b8'); wall.addColorStop(1, '#ffdc9a'); c.fillStyle = wall; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d79a5e'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 262); c.lineTo(48, 212); c.lineTo(208, 212); c.lineTo(w, 262); c.lineTo(w, h); c.fill();
  c.strokeStyle = 'rgba(140,82,40,.35)'; c.lineWidth = 2; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(128 + i * 18, 212); c.lineTo(128 + i * 46, h); c.stroke(); }
  c.fillStyle = 'rgba(214,158,96,.4)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(48, 40); c.lineTo(48, 212); c.lineTo(0, 262); c.fill(); c.beginPath(); c.moveTo(w, 0); c.lineTo(208, 40); c.lineTo(208, 212); c.lineTo(w, 262); c.fill();
  c.fillStyle = '#e2705c'; c.beginPath(); c.roundRect(62, 168, 84, 34, 10); c.fill(); c.fillStyle = '#ef8068'; c.beginPath(); c.roundRect(56, 190, 96, 34, 10); c.fill();
  c.fillStyle = '#a8713f'; c.fillRect(164, 116, 38, 104); for (let y = 0; y < 3; y++) { c.fillStyle = '#6e4526'; c.fillRect(168, 122 + y * 32, 30, 26); ['#e0533c', '#4f86c6', '#f2c14e', '#7fbfa8'].forEach((q, i) => { c.fillStyle = q; c.fillRect(170 + i * 7, 128 + y * 32 + (i % 2) * 3, 5, 20 - (i % 2) * 3); }); }
  const glow = c.createRadialGradient(128, 74, 4, 128, 110, 190); glow.addColorStop(0, 'rgba(255,255,236,1)'); glow.addColorStop(0.16, 'rgba(255,246,206,.75)'); glow.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, h);
});
// 문 너머: 눈 오는 푸른 저녁 마을
const snowPic = () => pic(256, 336, (c, w, h) => {
  const sky = c.createLinearGradient(0, 0, 0, 230); sky.addColorStop(0, '#5a78b8'); sky.addColorStop(1, '#c3d4f2'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  c.fillStyle = '#93abd6'; c.beginPath(); c.moveTo(0, 196); c.lineTo(70, 128); c.lineTo(130, 184); c.lineTo(190, 140); c.lineTo(w, 190); c.lineTo(w, 240); c.lineTo(0, 240); c.fill();
  for (const [x, y, s] of [[38, 196, 1], [196, 190, 1.15], [112, 184, 0.7]]) { c.fillStyle = '#6d5f7c'; c.fillRect(x - 17 * s, y - 16 * s, 34 * s, 30 * s); c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(x - 24 * s, y - 14 * s); c.lineTo(x, y - 36 * s); c.lineTo(x + 24 * s, y - 14 * s); c.fill(); c.fillStyle = '#ffd98a'; c.fillRect(x - 7 * s, y - 8 * s, 14 * s, 12 * s); }
  const snow = c.createLinearGradient(0, 200, 0, h); snow.addColorStop(0, '#dfe9fb'); snow.addColorStop(1, '#f7faff'); c.fillStyle = snow; c.fillRect(0, 206, w, h);
  c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc((i * 73) % w, (i * 131) % h, 1.4 + (i % 3), 0, 7); c.fill(); }
});
// 문 너머: 내 집 = 그림 없이 노란 빛만 (12/25 사용자: 거실 그림이 몰입을 깸) — 화면을 덮는 빛(home.css .hm-fade.warm)과 같은 색
const homePic = () => pic(64, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fbdca2'); g.addColorStop(0.55, '#fde3b0'); g.addColorStop(1, '#f6cf90'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
// 문 너머: 부동산 사무실 (열쇠 판 · 집 그림 · 책상과 스탠드)
const officePic = () => pic(168, 336, (c, w, h) => {
  const wall = c.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#ffedc2'); wall.addColorStop(1, '#ffdca2'); c.fillStyle = wall; c.fillRect(0, 0, w, h);
  c.fillStyle = '#c98f58'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 258); c.lineTo(22, 222); c.lineTo(146, 222); c.lineTo(w, 258); c.lineTo(w, h); c.fill();
  c.strokeStyle = 'rgba(130,78,38,.32)'; c.lineWidth = 2; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(84 + i * 14, 222); c.lineTo(84 + i * 34, h); c.stroke(); }
  c.fillStyle = 'rgba(208,150,90,.35)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(22, 34); c.lineTo(22, 222); c.lineTo(0, 258); c.fill(); c.beginPath(); c.moveTo(w, 0); c.lineTo(146, 34); c.lineTo(146, 222); c.lineTo(w, 258); c.fill();
  c.fillStyle = '#8a5f3a'; c.fillRect(32, 70, 50, 58); c.fillStyle = '#a9784b'; c.fillRect(35, 73, 44, 52); // 열쇠 판
  for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) { const X = 43 + x * 14, Y = 82 + y * 24; c.strokeStyle = '#f7c843'; c.lineWidth = 3; c.beginPath(); c.arc(X, Y, 3.6, 0, 7); c.moveTo(X, Y + 4); c.lineTo(X, Y + 14); c.lineTo(X + 4, Y + 14); c.stroke(); }
  for (const [x, y, wc, rc] of [[92, 70, '#7fbfa8', '#d9785a'], [92, 104, '#f3d9a0', '#4f86c6']]) { c.fillStyle = '#fffaf0'; c.fillRect(x, y, 40, 28); c.fillStyle = wc; c.fillRect(x + 12, y + 13, 16, 11); c.fillStyle = rc; c.beginPath(); c.moveTo(x + 8, y + 14); c.lineTo(x + 20, y + 4); c.lineTo(x + 32, y + 14); c.fill(); }
  c.fillStyle = '#5f8fd0'; c.beginPath(); c.roundRect(66, 156, 36, 44, 10); c.fill(); // 의자 등받이 · 책상 · 서류
  c.fillStyle = '#b07a4a'; c.fillRect(30, 188, 108, 10); c.fillStyle = '#9a6a3e'; c.fillRect(35, 198, 98, 40); c.fillStyle = '#8a5a34'; c.fillRect(35, 214, 98, 3); c.fillStyle = '#fffaf0'; c.fillRect(56, 182, 26, 6); c.fillStyle = '#e0533c'; c.fillRect(86, 180, 12, 8);
  c.fillStyle = '#8a5f3a'; c.fillRect(119, 166, 3, 22); c.fillStyle = '#fff3c8'; c.beginPath(); c.moveTo(109, 168); c.lineTo(132, 168); c.lineTo(127, 150); c.lineTo(114, 150); c.fill();
  const glow = c.createRadialGradient(120, 162, 4, 104, 150, 150); glow.addColorStop(0, 'rgba(255,255,232,.95)'); glow.addColorStop(0.2, 'rgba(255,244,200,.55)'); glow.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, h);
});
// 문 너머: 본관 1층 로비 (나무 벽 · 쇠문 엘리베이터 · 층 불빛)
const hallPic = () => pic(230, 336, (c, w, h) => {
  const wall = c.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#f6dcae'); wall.addColorStop(1, '#d9ac74'); c.fillStyle = wall; c.fillRect(0, 0, w, h);
  c.fillStyle = '#b98a5c'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 292); c.lineTo(30, 256); c.lineTo(200, 256); c.lineTo(w, 292); c.lineTo(w, h); c.fill(); c.fillStyle = 'rgba(255,232,186,.5)'; c.beginPath(); c.moveTo(82, 256); c.lineTo(148, 256); c.lineTo(178, h); c.lineTo(52, h); c.fill();
  c.fillStyle = '#8a5f41'; c.beginPath(); c.moveTo(0, 0); c.lineTo(30, 36); c.lineTo(30, 256); c.lineTo(0, 292); c.fill(); c.beginPath(); c.moveTo(w, 0); c.lineTo(200, 36); c.lineTo(200, 256); c.lineTo(w, 292); c.fill(); c.fillStyle = '#9c6f4c'; c.fillRect(30, 36, 170, 220); c.fillStyle = 'rgba(60,34,20,.22)'; for (let x = 38; x < 200; x += 9) c.fillRect(x, 36, 1.5, 220);
  c.fillStyle = '#c49a56'; c.fillRect(70, 96, 90, 160); c.fillStyle = '#d5cbbb'; c.fillRect(74, 100, 82, 156); const s = c.createLinearGradient(74, 0, 156, 0); s.addColorStop(0, 'rgba(90,76,66,.35)'); s.addColorStop(0.5, 'rgba(255,255,255,.35)'); s.addColorStop(1, 'rgba(90,76,66,.35)'); c.fillStyle = s; c.fillRect(74, 100, 82, 156); c.fillStyle = '#5b4a40'; c.fillRect(114, 100, 2, 156);
  c.fillStyle = '#1c1512'; c.fillRect(97, 76, 36, 14); c.fillStyle = '#ffca78'; c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.fillText('1', 115, 88); c.fillStyle = '#efe3cd'; c.beginPath(); c.arc(171, 178, 3.4, 0, 7); c.fill();
  const g = c.createRadialGradient(115, 40, 4, 115, 90, 210); g.addColorStop(0, 'rgba(255,248,222,.95)'); g.addColorStop(0.25, 'rgba(255,236,190,.42)'); g.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
});
const spillPic = () => pic(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });

/* 문 한 벌. in = 가게 안쪽 유리문(store.js와 같은 크기·색) · out = 가게 바깥 민트 문(shops.js furnShop과 같은 크기·색) */
const SPEC = {
  out: { outside: true, step: 0.2, edge: 1.3, bell: true, w: 0.86, h: 2.26, y: 0.12, z: 0.3, wall: 0.255, max: 1.75, pic: shopPic, spill: 0xffd48a, leaf: (s) => [box(0.84, 2.26, 0.08, 0x9cc1b8, -s * 0.43, 1.13, 0), box(0.05, 0.42, 0.12, 0xf2c14e, -s * 0.77, 1.08, 0.02)], pane: [0.58, 1.8, 1.22], glass: 0xffefb3, clear: 0.96,
    jamb: () => [box(0.14, 2.46, 0.2, 0xb07a4a, -0.95, 1.35, 0.16), box(0.14, 2.46, 0.2, 0xb07a4a, 0.95, 1.35, 0.16), box(2.04, 0.14, 0.2, 0xb07a4a, 0, 2.48, 0.16)] },
  in: { bell: true, big: 1.5, w: 0.74, h: 2.05, y: 0, z: 0, wall: 1.15, max: 1.5, pic: snowPic, spill: 0xbcd2ff, leaf: (s) => [[0.08, 2.05, 0.04, 1.03], [0.08, 2.05, 0.7, 1.03], [0.66, 0.1, 0.37, 2.0], [0.66, 0.5, 0.37, 0.26], [0.66, 0.06, 0.37, 1.15]].map(([w, h, x, y]) => box(w, h, 0.07, 0x3f8f86, s * (x - 0.74), y, 0)).concat(box(0.035, 0.42, 0.05, 0xf2c14e, s * (0.14 - 0.74), 1.15, -0.07)), pane: [0.62, 1.4, 1.25], glass: 0x9fb6e2, clear: 0.6, jamb: null },
  // 🏠 내 집 바깥 = 이웃 집과 같은 가벼운 문(liteHouse.js doorAt) · o = { w, panel, side 경첩 쪽(밖에서 봐서 1 = 오른쪽) }
  hout: (o) => ({ outside: true, step: 0, edge: 0.98, sides: [o.side], w: o.w / 2, h: 2.1, y: 0, z: 0.14, wall: 0.105, max: 1.75, pic: homePic, spill: 0xffd48a, spillY: -0.13, toon: true, leaf: (s) => { const d = new THREE.Color(o.panel).multiplyScalar(0.86).getHex(), x = -s * o.w / 2; return [box(o.w - 0.04, 2.1, 0.05, o.panel, x, 1.05, 0), box(o.w - 0.36, 0.62, 0.02, d, x, 0.55, 0.022), box(o.w - 0.36, 0.62, 0.02, d, x, 1.45, 0.022), box(0.09, 0.09, 0.08, 0xf2c14e, -s * (o.w - 0.16), 1, 0.06)]; } }),
  // 🏠 내 집 안쪽 = 진짜 현관문을 베낀 것 · o = { w, side 경첩 쪽, copy(경첩 틀) → 문짝 }. 문 너머는 진짜 마을이 보여서 그림이 없음
  hin: (o) => ({ sides: [o.side], w: o.w / 2, h: 2.1, y: 0, z: 0, max: 1.6, spill: 0xbcd2ff, copy: o.copy }),
  /* 🏪 창이 뜨는 가게 (shopDoor.js) — 진짜 문은 그대로 두고 바로 앞에 세움 */
  real: { outside: true, sides: [1], w: 0.52, h: 2.16, y: 0.12, z: 0.3, wall: 0.245, max: 1.75, pic: officePic, spill: 0xffd48a, // 마을 부동산 (shops.js realShop과 같은 크기·색)
    leaf: () => [box(1.04, 2.16, 0.08, 0x3f6fb5, -0.52, 1.08, 0), box(0.62, 0.72, 0.05, 0xffe2a0, -0.52, 1.56, 0.03), box(0.05, 0.72, 0.06, 0xffffff, -0.52, 1.56, 0.05), box(0.1, 0.1, 0.12, 0xf2c14e, -0.9, 1.03, 0.07)],
    jamb: () => [box(0.13, 2.36, 0.22, 0x8a5a34, -0.585, 1.28, 0.15), box(0.13, 2.36, 0.22, 0x8a5a34, 0.585, 1.28, 0.15), box(1.3, 0.12, 0.22, 0x8a5a34, 0, 2.4, 0.15)] },
  // 🏛️ 역사관 주황 두 짝 문 (games/museum/stackHouse.js garage의 문과 같은 크기·색). 문 너머 = 노란 빛만
  muse: { outside: true, step: 0.42, edge: 1.0, w: 0.79, h: 1.84, y: 0.42, z: 0.32, wall: 0.255, max: 1.7, pic: homePic, spill: 0xffd48a, spillY: 0.06,
    leaf: (s) => [box(0.78, 1.84, 0.06, 0xcf5626, -s * 0.39, 0.92, 0), box(0.12, 1.84, 0.03, 0xe56a35, -s * 0.07, 0.92, 0.035), box(0.12, 1.84, 0.03, 0xe56a35, -s * 0.71, 0.92, 0.035), ...[[0.09, 0.18], [0.8, 0.13], [1.75, 0.17]].map(([y, h]) => box(0.78, h, 0.03, 0xe56a35, -s * 0.39, y, 0.035)), box(0.03, 0.82, 0.02, 0xe56a35, -s * 0.39, 1.26, 0.05), box(0.05, 0.3, 0.06, 0xd9b46a, -s * 0.69, 0.88, 0.075)], pane: [0.54, 0.82, 1.26], glass: 0xffd58c, clear: 0.9,
    jamb: () => [box(0.14, 1.98, 0.22, 0xe56a35, -0.87, 1.36, 0.17), box(0.14, 1.98, 0.22, 0xe56a35, 0.87, 1.36, 0.17), box(1.88, 0.14, 0.22, 0xe56a35, 0, 2.36, 0.17)] },
  // 📖 본관 1층 유리 로비의 미닫이문 두 짝 (campusBuilding.js core) → 엘리베이터 → 독서실 (games/study/plazaStudy.js)
  hall: { outside: true, slide: 0.7, step: 0.18, edge: 1.0, w: 0.73, h: 2.12, y: 0.18, z: 0.31, wall: 0.265, max: 0, pic: hallPic, spill: 0xffd48a, spillY: 0.04,
    leaf: (s) => [[0.06, 2.12, 0.03, 1.06], [0.06, 2.12, 0.69, 1.06], [0.72, 0.07, 0.36, 2.085], [0.72, 0.12, 0.36, 0.06]].map(([w, h, x, y]) => box(w, h, 0.05, 0xc9cfd2, -s * x, y, 0)).concat(box(0.03, 0.5, 0.06, 0x4a4f55, -s * 0.62, 1.05, 0.03)), pane: [0.6, 1.93, 1.08], glass: 0xcfe9ec, clear: 0.3,
    jamb: () => [box(1.62, 0.16, 0.2, 0x2a2d31, 0, 2.39, 0.28)] },
  isleReal: { outside: true, sides: [1], w: 0.445, h: 2.12, y: 0, z: 0.18, wall: 0.14, max: 1.75, pic: officePic, spill: 0xffd48a, spillY: -0.26, toon: true, // 섬 부동산 (homeBuild.js wall의 문)
    leaf: () => [box(0.89, 2.12, 0.07, 0x8fbcd8, -0.445, 1.06, 0), box(0.59, 0.62, 0.02, 0x86b2ce, -0.445, 0.55, 0.045), box(0.59, 0.62, 0.02, 0x86b2ce, -0.445, 1.45, 0.045), box(0.09, 0.09, 0.09, 0xf2c14e, -0.76, 1, 0.07)] },
  isleFurn: { outside: true, bell: true, w: 0.6, h: 2.15, y: 0, z: 0.14, wall: 0.1, max: 1.7, pic: shopPic, spill: 0xffd48a, spillY: -0.14, toon: true, // 섬 가구점 유리 문 두 짝 (plazaBuildings.js)
    leaf: (s) => [box(0.58, 2.15, 0.05, 0x9cc1b8, -s * 0.29, 1.075, 0), box(0.03, 0.35, 0.05, 0xf2c14e, -s * 0.55, 1.1, 0.06)], pane: [0.42, 1.8, 1.12], glass: 0xcfeaff, clear: 0.55 },
};
export function makeDoor(kind, opt) {
  const S = typeof SPEC[kind] === 'function' ? SPEC[kind](opt) : SPEC[kind], g = new THREE.Group(), wood = S.toon ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }) : new THREE.MeshLambertMaterial({ vertexColors: true }), glass = new THREE.MeshBasicMaterial({ color: S.glass ?? 0xffffff, transparent: true, opacity: S.clear, side: THREE.DoubleSide }), leaves = [];
  g.name = 'door-cut'; g.visible = false;
  for (const s of S.sides || [-1, 1]) {
    if (S.copy) { const h = new THREE.Group(); h.position.set(s * S.w, S.y, S.z); g.add(h); S.copy(h, s * S.w); leaves.push([h, s]); continue; }
    const h = new THREE.Group(), list = S.leaf(s), m = new THREE.Mesh(mergeGeometries(list), wood); list.forEach((q) => q.dispose()); h.position.set(s * S.w, S.y, S.z);
    h.add(m); if (S.pane) { const p = new THREE.Mesh(new THREE.PlaneGeometry(S.pane[0], S.pane[1]), glass); p.position.set(-s * S.w / 2, S.pane[2], 0.045); h.add(p); } g.add(h); leaves.push([h, s]);
  }
  if (S.jamb) { const list = S.jamb(); g.add(new THREE.Mesh(mergeGeometries(list), wood)); list.forEach((q) => q.dispose()); }
  const big = S.big || 1, back = S.pic && new THREE.Mesh(new THREE.PlaneGeometry(S.w * 2 * big, S.h * big), new THREE.MeshBasicMaterial({ map: S.pic(), side: S.outside ? THREE.FrontSide : THREE.BackSide, fog: false }));
  if (back) { back.position.set(0, S.y + S.h / 2, S.wall); g.add(back); }
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.4), new THREE.MeshBasicMaterial({ map: spillPic(), color: S.spill, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, S.spillY ?? (S.outside ? 0.24 : 0.08), S.outside ? 1.3 : -1); g.add(spill);
  const mats = new Map(); for (const [h] of leaves) h.traverse((m) => { if (m.material) { m.material.transparent = true; mats.set(m.material, m.material.opacity); } });
  return {
    g, back, S,
    fade(k) { for (const [m, a] of mats) m.opacity = a * k; }, // 문짝만 흐리게 (앞벽이 투명할 때 톡 나타나고 사라지지 않게)
    set(k) { for (const [h, s] of leaves) { h.rotation.y = s * S.max * k; if (S.slide) h.position.x = s * (S.w + S.slide * clamp(k, 0, 1)); } spill.material.opacity = 0.5 * clamp(k, 0, 1); }, // k = 0 닫힘 ~ 1 활짝 (바깥쪽으로 열림)
    dispose() { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); },
  };
}
