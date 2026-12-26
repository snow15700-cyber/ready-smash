// 🏛️ 역사관 건물 'B 쌓인 시간' (docs/dev/museum.md 3장, 목표 그림 ref/museum/1~4) — 1층 09시 차고 · 2층 탁구대 · 3층 겨울 통나무집
// 그룹 좌표: +z = 문이 있는 앞 · −x = 차고 · +x = 바깥 계단. 바닥 5.6 × 5.6m(계단까지 x 5.0), 높이 약 8.4m
import * as THREE from 'three';
import { M, lit, box, cyl, sphere, group, bar, rod, tube, slab, board, mold, bush, flowerPot, seeded, canvasTex } from './kit.js';
import { retroCar } from './retroCar.js';
import { bakeWithMoving } from '../fishing/friendBake.js';

export const FOOT = { x0: -2.95, x1: 4.95, z0: -2.95, z1: 3.75 }; // 걷기 막기 어림(문 앞 계단까지)
const NAVY = 0x343a52, NAVY2 = 0x2b3046, GREY = 0x9a979b, YEL = 0xf3c64b, BLUE = 0x2c6cb0, ORANGE = 0xe56a35, LOG = 0xa9703f, LOGD = 0x6f4527, LOGL = 0xc8935f, SNOW = 0xf7fafc, H = 2.8;

// 벽 한 면 그룹: 안쪽 x = 바라볼 때 오른쪽, +z = 바깥
const side = (g, k, y = 0) => { const f = group(g, k === 'left' ? -H : k === 'right' ? H : 0, y, k === 'front' ? H : k === 'back' ? -H : 0, { front: 0, right: Math.PI / 2, left: -Math.PI / 2, back: Math.PI }[k]); return f; };
function roadBand(f, spans) { // 벽에 두른 도로
  for (const [a, b] of spans) {
    const w = b - a, c = (a + b) / 2; box(f, w, 0.72, 0.05, M(NAVY2), c, 1.36, 0.02); for (const y of [1.04, 1.68]) box(f, w, 0.035, 0.03, M(YEL), c, y, 0.045);
    const n = Math.max(1, Math.round(w / 0.6)); for (let i = 0; i < n; i++) box(f, 0.3, 0.095, 0.03, M(YEL), a + ((i + 0.5) * w) / n, 1.36, 0.045);
  }
}
const bricks = (f, list) => { for (const [x, y] of list) { box(f, 0.27, 0.13, 0.05, M(0x555b70), x, y, 0.02); box(f, 0.27, 0.13, 0.05, M(0x4b5166), x + 0.17, y - 0.17, 0.02); } };

function garage(g) { // 1층: 앞뒤가 진짜로 뚫린 차고 + 벽
  const w = M(NAVY), Y = 0.12, T = 2.62, c = Y + T / 2, gz = -0.35, gw = 1.22; // 차고 문 가운데 z · 반 폭
  box(g, 3.1, T, 5.6, w, 1.25, c, 0); // 뒤쪽 덩어리
  box(g, 2.5, T, H - gz - gw, w, -1.55, c, (gz + gw + H) / 2); box(g, 2.5, T, H + gz - gw, w, -1.55, c, (gz - gw - H) / 2); box(g, 2.5, T - 1.98, gw * 2, w, -1.55, Y + 1.98 + (T - 1.98) / 2, gz);
  for (const [k, a, b] of [['front', -2.85, 2.85], ['back', -2.85, 2.85], ['right', -2.85, 2.85], ['left', -2.85, gz - gw - 0.12], ['left', gz + gw + 0.12, 2.85]]) box(side(g, k), b - a, 0.34, 0.12, M(GREY), (a + b) / 2, 0.17, 0.02, 0.03);
  const warm = lit(0xf4c98a, 0.32, 0.85); // 안쪽
  box(g, 0.03, 1.98, gw * 2, warm, -0.32, Y + 0.99, gz); for (const s of [-1, 1]) box(g, 2.4, 1.98, 0.03, warm, -1.5, Y + 0.99, gz + s * (gw - 0.015)); box(g, 2.45, 0.03, gw * 2, M(0x8f7f72), -1.55, Y, gz); box(g, 2.4, 0.03, gw * 2, warm, -1.5, Y + 1.96, gz);
  const L = side(g, 'left'); // 바라볼 때 오른쪽 = +z
  for (const s of [-1, 1]) box(L, 0.17, 2.1, 0.2, M(GREY), gz + s * (gw + 0.06), Y + 1.03, 0.02, 0.03); box(L, gw * 2 + 0.3, 0.2, 0.22, M(GREY), gz, Y + 2.07, 0.02, 0.03);
  for (let i = 0; i < 4; i++) box(L, gw * 2 - 0.04, 0.1, 0.08, M(0xaeb0b6), gz, Y + 1.92 - i * 0.105, -0.06, 0.03); box(L, 0.26, 0.05, 0.05, M(0x6b6e78), gz, Y + 1.56, 0.0);
  const bk = group(g, -0.36, Y, gz, -Math.PI / 2); // 뒷벽 소품 (안쪽 x = 바라볼 때 오른쪽)
  box(bk, 0.66, 0.72, 0.34, M(0xc9562c), -0.72, 0.36, 0.2, 0.03); for (const y of [0.16, 0.38, 0.6]) { box(bk, 0.56, 0.17, 0.03, M(0xdc6a38), -0.72, y, 0.38, 0.01); box(bk, 0.16, 0.03, 0.03, M(GREY), -0.72, y, 0.41); }
  box(bk, 0.26, 0.2, 0.22, M(0xe0c090), -0.84, 0.82, 0.2, 0.02); cyl(bk, 0.07, 0.07, 0.24, M(YEL), -0.58, 0.84, 0.2, 12);
  box(bk, 0.8, 0.05, 0.22, M(0xb0713c), -0.72, 1.4, 0.13); for (const [x, c2] of [[-1, 0x8b8f98], [-0.76, 0xd8433b], [-0.52, 0x5e8d6a]]) cyl(bk, 0.07, 0.06, 0.15, M(c2), x, 1.5, 0.13, 12);
  box(bk, 0.86, 0.56, 0.04, M(0xc98d4e), 0.28, 1.28, 0.04, 0.02); for (let i = 0; i < 4; i++) { box(bk, 0.035, 0.3, 0.03, M(0x8b8f98), 0.0 + i * 0.18, 1.26, 0.075); sphere(bk, 0.045, M(0x8b8f98), i * 0.18, 1.43, 0.075, 8); }
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.09, 8, 20), M(0x2b2b30)); t.rotation.x = Math.PI / 2; t.position.set(0.72, 0.1 + i * 0.17, 0.36); bk.add(t); }
  roadBand(L, [[-2.8, gz - gw - 0.15], [gz + gw + 0.15, 2.82]]); bricks(L, [[-2.35, 2.3], [2.2, 2.1], [1.8, 0.72], [-2.3, 0.7]]);
  tube(L, [[1.55, 2.74, 0.1], [1.55, 2.42, 0.1], [1.6, 2.32, 0.1], [1.74, 2.28, 0.1]], 0.05, M(GREY), 16); cyl(L, 0.08, 0.08, 0.08, M(GREY), 1.78, 2.28, 0.1, 12).rotation.z = Math.PI / 2;
  const F = side(g, 'front'), dx = 0.35; // 앞: 문 + 간판
  roadBand(F, [[-2.82, dx - 0.98], [dx + 0.98, 2.82]]); roadBand(side(g, 'right'), [[-2.82, 2.82]]); roadBand(side(g, 'back'), [[-2.82, 2.82]]);
  bricks(F, [[-1.95, 2.2], [2.2, 2.25], [-2.2, 0.72], [1.8, 0.8]]); bricks(side(g, 'right'), [[-1.6, 2.2], [1.3, 0.7]]); bricks(side(g, 'back'), [[-1.6, 2.2], [1.3, 2.1]]);
  const or = M(ORANGE, { roughness: 0.55 }), orD = M(0xcf5626), y0 = 0.42;
  for (const s of [-1, 1]) {
    box(F, 0.15, 1.92, 0.2, or, dx + s * 0.86, y0 + 0.94, 0.05, 0.03); const d = group(F, dx + s * 0.4, y0, 0.06);
    box(d, 0.77, 1.8, 0.09, orD, 0, 0.9, 0, 0.02); for (const xx of [-0.33, 0.33]) box(d, 0.13, 1.8, 0.05, or, xx, 0.9, 0.05, 0.015); for (const [yy, hh] of [[0.09, 0.18], [0.78, 0.13], [1.72, 0.16]]) box(d, 0.77, hh, 0.05, or, 0, yy, 0.05, 0.015);
    box(d, 0.54, 0.8, 0.02, lit(0xffd58c, 0.12, 1.1), 0, 1.24, 0.05); box(d, 0.035, 0.8, 0.03, or, 0, 1.24, 0.06); box(d, 0.54, 0.035, 0.03, or, 0, 1.24, 0.06);
    rod(d, [-s * 0.3, 0.72, 0.13], [-s * 0.3, 1.0, 0.13], 0.024, M(0xd9b46a, { metalness: 0.4, roughness: 0.4 })); for (const yy of [0.72, 1.0]) rod(d, [-s * 0.3, yy, 0.06], [-s * 0.3, yy, 0.13], 0.018, M(0xd9b46a, { metalness: 0.4, roughness: 0.4 }));
  }
  box(F, 1.88, 0.16, 0.22, or, dx, y0 + 1.95, 0.05, 0.03);
  const sg = group(F, dx, 2.8, 0.43); /* 2층 바닥 턱 앞에 걸어 가려지지 않게 */ sg.rotation.z = 0.012; box(sg, 1.9, 0.25, 0.09, M(0xc48747), 0, 0.12, 0, 0.03); box(sg, 1.86, 0.25, 0.09, M(0xba7c3e), 0.01, -0.12, 0, 0.03); for (const a of [-0.86, 0.86]) for (const b of [-0.13, 0.13]) sphere(sg, 0.028, M(GREY), a, b, 0.05, 8);
  board(sg, 1.5, 0.44, 0, 0, 0.052, (c, W, HH) => { c.font = `${HH * 0.86}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#6f4527'; c.fillText('역사관', W / 2, HH * 0.56); c.fillStyle = '#fff3dc'; c.fillText('역사관', W / 2, HH * 0.52); }, { clear: true });
  const st = M(0xb3aea9), st2 = M(0xa39e9a); // 돌계단 (불규칙한 돌)
  for (let k = 0; k < 2; k++) { const w2 = 2.5 - k * 0.4, n = 5 - k; for (let i = 0; i < n; i++) box(g, w2 / n - 0.03, 0.16, 0.42, (i + k) % 2 ? st : st2, dx - w2 / 2 + ((i + 0.5) * w2) / n, 0.13 + k * 0.16, H + 0.72 - k * 0.38, 0.04); }
  box(g, 2.0, 0.42, 0.24, st, dx, 0.21, H + 0.1, 0.03);
  for (const s of [-1, 1]) { box(g, 0.42, 0.34, 0.5, st2, dx + s * 1.36, 0.2, H + 0.32, 0.05); flowerPot(g, dx + s * 1.36, 0.37, H + 0.32, 1.05); flowerPot(g, dx + s * 1.55, 0.03, H + 0.92, 0.95, [0xf7a35c, 0xf08a8a, 0xfff0d0]); }
  // 신호등 · 둥근 표지판
  const tl = group(g, -1.75, 0, H + 0.42); cyl(tl, 0.13, 0.16, 0.1, M(0x4b5166), 0, 0.05, 0, 14); rod(tl, [0, 0, 0], [0, 1.2, 0], 0.045, M(0x4b5166)); box(tl, 0.27, 0.68, 0.2, M(0x3a3f52), 0, 1.42, 0, 0.04);
  for (const [y, c2] of [[1.62, 0xe0453a], [1.42, 0xf3c64b], [1.22, 0x3fbf62]]) { sphere(tl, 0.075, lit(c2, c2 === 0x3fbf62 ? 0.7 : 0.15, c2 === 0x3fbf62 ? 1.5 : 0.3), 0, y, 0.085, 12); const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 14, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2b3046, side: THREE.DoubleSide })); hood.rotation.x = Math.PI / 2; hood.rotation.y = Math.PI; hood.position.set(0, y + 0.01, 0.14); tl.add(hood); }
  const sp = group(g, -2.3, 0, H + 0.5); cyl(sp, 0.11, 0.13, 0.07, M(GREY), 0, 0.035, 0, 14); rod(sp, [0, 0, 0], [0, 0.78, 0], 0.03, M(GREY)); const dc = cyl(sp, 0.21, 0.21, 0.05, M(GREY), 0, 0.95, 0, 26); dc.rotation.x = Math.PI / 2;
  board(sp, 0.35, 0.35, 0, 0.95, 0.031, (c, W) => { c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.clip(); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, W); c.fillStyle = '#343a52'; c.font = `700 ${W * 0.56}px 'Pretendard Variable', Pretendard, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('09', W / 2, W * 0.53); }, { px: 256, clear: true });
}

let NET = null; const netTex = () => NET || (NET = canvasTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.strokeStyle = '#f4f3f0'; c.lineWidth = 11; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 256); c.moveTo(0, i * 64); c.lineTo(256, i * 64); c.stroke(); } }));
function net(g, a, b, y, h = 0.62) { // 탁구 네트 난간
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = netTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.round(L / 0.42), Math.max(1, Math.round((h - 0.1) / 0.42 * 2) / 2)); t.needsUpdate = true;
  const f = group(g, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0])), m = new THREE.Mesh(new THREE.PlaneGeometry(L, h - 0.06), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 })); m.position.y = h / 2 + 0.03; m.castShadow = true; f.add(m);
  box(f, L, 0.075, 0.045, M(0xf7f5f0), 0, h, 0, 0.015); box(f, L, 0.04, 0.035, M(0xf7f5f0), 0, 0.06, 0);
}
const post = (g, x, z, y, h = 0.76) => { box(g, 0.13, h, 0.13, M(0x474c60), x, y + h / 2, z, 0.025); };

function pongFloor(g) { // 2층
  const e = 3.12, y = 2.98, b = 2.02, yT = 4.72;
  box(g, 6.35, 0.26, 6.35, M(0xaaa7a8), 0, 2.86, 0, 0.05); box(g, 5.9, 0.12, 5.9, M(0x8d8a8e), 0, 2.7, 0);
  net(g, [-e, e], [e - 0.9, e], y); net(g, [-e, -e], [-e, e], y); net(g, [-e, -e], [e, -e], y); net(g, [e, -e], [e, 0.9], y);
  for (const [x, z] of [[-e, e], [-e, 0], [-e, -e], [0, e], [e - 0.9, e], [e, -e], [e, 0.9], [0, -e]]) post(g, x, z, y);
  const bl = M(BLUE, { roughness: 0.55 }); box(g, b * 2, yT - y, b * 2, bl, 0, (y + yT) / 2, 0, 0.03);
  for (const [k, xs] of [[0, [-1.15, 0.45]], [1, [-1.2, 1.2]], [2, [-1.2, 0, 1.2]], [3, [-1.45, 1.05]]]) { // 탁구공 창 (밤에 켜짐)
    const f = group(g, 0, y + 0.9, 0, (k * Math.PI) / 2);
    for (const x of xs) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.05, 6, 20), M(0xd8dadd)); r.position.set(x, 0, b + 0.02); r.castShadow = true; f.add(r); const s = sphere(f, 0.35, lit(0xfff1d6, 0.12, 1.0), x, 0, b, 16); s.scale.z = 0.5; }
    if (k === 3) { box(f, 0.86, 1.5, 0.08, M(0xe6e8ea), -0.2, -0.15, b + 0.01, 0.02); box(f, 0.68, 1.38, 0.08, M(0x7a4d33), -0.2, -0.19, b + 0.04, 0.02); sphere(f, 0.045, M(0xd9b46a, { metalness: 0.4 }), 0.05, -0.2, b + 0.11, 10); lampBox(f, 0.42, 0.3, b + 0.14, 0.62); }
  }
  for (const [x, z, c] of [[-2.55, 1.2, 0xff9a3d], [-2.6, 1.75, 0xffffff], [-1.2, 2.55, 0xff9a3d], [-0.5, 2.62, 0xffffff]]) sphere(g, 0.13, M(c, { roughness: 0.5 }), x, y + 0.13, z, 16);
  const p = group(g, -2.62, y, -1.9, -Math.PI / 2 + 0.35); p.rotation.order = 'YXZ'; p.rotation.z = 0.3; p.rotation.x = -0.12; p.scale.setScalar(1.12); // 큰 탁구채
  const wd = M(0xdcb277), bd = cyl(p, 0.68, 0.68, 0.1, wd, 0, 1.18, 0, 40); bd.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const r = cyl(p, 0.67, 0.67, 0.05, s > 0 ? M(0xd9413b, { roughness: 0.6 }) : M(0x3a3440), 0, 1.21, s * 0.07, 40); r.rotation.x = Math.PI / 2; }
  const nk = new THREE.Shape(); nk.moveTo(-0.13, 0); nk.lineTo(0.13, 0); nk.lineTo(0.13, 0.36); nk.quadraticCurveTo(0.16, 0.56, 0.42, 0.68); nk.lineTo(-0.42, 0.68); nk.quadraticCurveTo(-0.16, 0.56, -0.13, 0.36); nk.closePath(); const nm = new THREE.Mesh(new THREE.ExtrudeGeometry(nk, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), wd); nm.position.z = -0.08; nm.castShadow = true; p.add(nm);
  // 지붕 = 탁구대 판
  const W = 5.0, D = 4.7, yy = yT + 0.12; box(g, W, 0.24, D, bl, 0, yy, 0, 0.03); const wh = M(0xf4f6f8);
  for (const s of [-1, 1]) { box(g, W - 0.02, 0.012, 0.06, wh, 0, yy + 0.122, s * (D / 2 - 0.05)); box(g, 0.06, 0.012, D - 0.02, wh, s * (W / 2 - 0.05), yy + 0.122, 0); }
  box(g, W, 0.012, 0.05, wh, 0, yy + 0.122, 0); box(g, 0.05, 0.012, D, wh, 0, yy + 0.123, 0); for (const s of [-1, 1]) { box(g, 0.05, 0.2, 0.012, wh, 0, yy, s * (D / 2 + 0.002)); box(g, 0.012, 0.2, 0.05, wh, s * (W / 2 + 0.002), yy, 0); }
  bulbs(g, [[-2.4, yT - 0.03, 2.2], [-1.2, yT - 0.03, 2.2], [0, yT - 0.03, 2.2], [1.2, yT - 0.03, 2.2], [2.4, yT - 0.03, 2.2]]); bulbs(g, [[-2.3, yT - 0.03, -2.2], [-2.3, yT - 0.03, -1.1], [-2.3, yT - 0.03, 0], [-2.3, yT - 0.03, 1.1], [-2.3, yT - 0.03, 2.2]]);
}
function lampBox(p, x, y, z, s = 1) { const g = group(p, x, y, z); g.scale.setScalar(s); const d = M(0x474c60); cyl(g, 0.13, 0.09, 0.3, lit(0xffdc94, 0.55, 1.8), 0, 0, 0, 6); cyl(g, 0.02, 0.2, 0.14, d, 0, 0.22, 0, 6); cyl(g, 0.1, 0.07, 0.05, d, 0, -0.17, 0, 6); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; rod(g, [Math.sin(a) * 0.09, -0.15, Math.cos(a) * 0.09], [Math.sin(a) * 0.13, 0.15, Math.cos(a) * 0.13], 0.012, d, 5); } sphere(g, 0.03, d, 0, 0.31, 0, 8); return g; }
export function streetLamp(p, x, z) { const g = group(p, x, 0, z), d = M(0x474c60); box(g, 0.3, 0.12, 0.3, d, 0, 0.06, 0, 0.03); cyl(g, 0.07, 0.11, 0.4, d, 0, 0.3, 0, 10); cyl(g, 0.045, 0.055, 1.9, d, 0, 1.35, 0, 10); sphere(g, 0.075, d, 0, 1.72, 0, 10); lampBox(g, 0, 2.52, 0, 1.45); return g; }
function bulbs(g, pts, sag = 0.14) { // 늘어진 줄전구
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], P = []; for (let k = 0; k <= 6; k++) { const t = k / 6; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } tube(g, P, 0.012, M(0x3a2f2c), 5); for (const k of [1, 3, 5]) sphere(g, 0.048, lit(0xffe2a0, 0.6, 2.0), P[k][0], P[k][1] - 0.05, P[k][2], 5); }
}

function cabin(g, anim) { // 3층: 통나무집 (용마루 = x 방향, 박공 = 차고 쪽)
  const f = group(g, 0.05, 4.97, -0.1), X = 1.72, Z = 1.3, Hh = 1.36, r = 0.105, log = M(LOG), logB = M(0x9c6537), end = M(LOGL);
  box(f, X * 2 - 0.1, Hh, Z * 2 - 0.1, M(0x8a5a33), 0, Hh / 2, 0);
  const n = 7, hh = Hh / n;
  for (let i = 0; i < n; i++) { const y = hh * (i + 0.5), m = i % 2 ? log : logB;
    for (const s of [-1, 1]) { rod(f, [-X - 0.16, y, s * Z], [X + 0.16, y, s * Z], r, m, 10); rod(f, [s * X, y + 0.01, -Z - 0.16], [s * X, y + 0.01, Z + 0.16], r, m, 10); for (const q of [-1, 1]) { const e1 = cyl(f, r * 0.98, r * 0.98, 0.03, end, q * (X + 0.17), y, s * Z, 14); e1.rotation.z = Math.PI / 2; const e2 = cyl(f, r * 0.98, r * 0.98, 0.03, end, s * X, y + 0.01, q * (Z + 0.17), 14); e2.rotation.x = Math.PI / 2; } } }
  // 박공 + 들보
  const rise = 1.02, eave = 0.42, slope = rise / (Z + 0.08), gs = new THREE.Shape([[-Z - 0.05, 0], [Z + 0.05, 0], [0, rise]].map(([x, y]) => new THREE.Vector2(x, y)));
  const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: X * 2, bevelEnabled: false }), M(0x9c6537)); gm.rotation.y = Math.PI / 2; gm.position.set(-X, Hh, 0); gm.castShadow = true; f.add(gm);
  for (const s of [-1, 1]) { const v = group(f, s * X, Hh, 0, (s * Math.PI) / 2), dk = M(LOGD); for (let i = -4; i <= 4; i++) { const h = rise - Math.abs(i * 0.27) * slope - 0.05; if (h > 0.05) box(v, 0.02, h, 0.02, dk, i * 0.27, h / 2, 0.01); }
    box(v, 2.75, 0.13, 0.1, dk, 0, 0.03, 0.05, 0.02); box(v, 0.12, 0.9, 0.09, dk, 0, 0.45, 0.06, 0.02); for (const q of [-1, 1]) bar(v, [q * 0.06, 0.12, 0.06], [q * 0.48, 0.5, 0.06], 0.09, 0.09, dk); }
  for (const s of [-1, 1]) { const t = Math.atan(slope), L = Math.hypot(Z + eave, (Z + eave) * slope), b = box(f, X * 2 + 0.9, 0.09, L, M(LOGD), 0, Hh + rise - ((Z + eave) * slope) / 2 + 0.03, s * (Z + eave) / 2); b.rotation.x = s * t; for (const q of [-1, 1]) { const e = box(f, 0.09, 0.17, L + 0.02, M(0x7d5030), q * (X + 0.45), Hh + rise - ((Z + eave) * slope) / 2 + 0.02, s * (Z + eave) / 2, 0.02); e.rotation.x = s * t; } }
  // 두툼한 눈 지붕 (한 덩어리, 가장자리가 물결치며 흘러내림)
  const sx = X + 0.56, sz = Z + eave + 0.1, snow = new THREE.Mesh(mold(new THREE.BoxGeometry(2, 2, 2, 26, 3, 26), (v) => {
    const ax = Math.abs(v.x), az = Math.abs(v.z), wob = 0.05 * Math.sin(v.x * 9) + 0.04 * Math.sin(v.x * 17 + 1), rd = (1 - Math.min(1, Math.max(ax, az)) ** 7) ** 0.42, z = v.z * (sz + (az > 0.8 ? wob : 0)), x = v.x * (sx + (ax > 0.8 ? 0.035 * Math.sin(v.z * 8) : 0));
    const base = Hh + rise + 0.05 - (Math.sqrt(z * z + 0.02) - 0.14) * slope, th = 0.13 + (0.17 + 0.03 * Math.sin(v.x * 5 + v.z * 3)) * rd, droop = az > 0.86 ? (az - 0.86) * (0.7 + 6 * wob) : 0;
    v.set(x * (v.y > 0 ? 1 - 0.02 * (1 - rd) : 0.985), base + (v.y > 0 ? th * v.y : v.y * 0.02 - droop * 0.9) - droop * 0.4, z);
  }), M(SNOW, { roughness: 0.9 })); snow.castShadow = snow.receiveShadow = true; f.add(snow);
  const ice = M(0xd6ebf5, { roughness: 0.2 }), ey = Hh + rise - (Z + eave) * slope + 0.02; for (const [x, z, h] of [[-1.98, 1.72, 0.3], [-1.8, 1.76, 0.52], [-1.62, 1.75, 0.3], [1.55, 1.76, 0.3], [1.75, 1.76, 0.5], [1.95, 1.74, 0.36], [-2.1, -1.68, 0.38], [-1.9, -1.72, 0.26], [1.8, -1.72, 0.4]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.065, h, 8), ice); c.rotation.x = Math.PI; c.position.set(x, ey - h / 2 + 0.03, z * 0.985); f.add(c); }
  // 창 · 문
  const window_ = (p, x, y) => { const w = group(p, x, y, 0), dk = M(LOGD); box(w, 0.74, 0.74, 0.12, dk, 0, 0, 0.06, 0.02); box(w, 0.56, 0.56, 0.03, lit(0xffd27a, 0.55, 1.5), 0, 0, 0.115); for (const s of [-1, 1]) { const c = box(w, 0.13, 0.54, 0.03, M(0xf6e3cb), s * 0.215, 0, 0.13, 0.01); c.rotation.z = s * -0.05; } box(w, 0.045, 0.56, 0.05, dk, 0, 0, 0.14); box(w, 0.56, 0.045, 0.05, dk, 0, 0.02, 0.14); box(w, 0.9, 0.08, 0.24, dk, 0, -0.4, 0.13, 0.02); const sn = sphere(w, 0.4, M(SNOW, { roughness: 0.9 }), 0, -0.36, 0.14, 16); sn.scale.set(1.05, 0.17, 0.3); };
  window_(group(f, -X - 0.06, 0, 0, -Math.PI / 2), 0, 0.74); const fr = group(f, 0, 0, Z + 0.06); window_(fr, -0.78, 0.74); window_(group(f, 0, 0, -Z - 0.06, Math.PI), 0, 0.74);
  box(fr, 0.8, 1.2, 0.12, M(LOGD), 0.85, 0.6, 0.06, 0.02); for (let i = 0; i < 4; i++) box(fr, 0.145, 1.08, 0.05, i % 2 ? M(0x9a6238) : M(0x8d5830), 0.62 + i * 0.153, 0.56, 0.12, 0.01); sphere(fr, 0.04, M(0xd9b46a, { metalness: 0.4 }), 1.08, 0.56, 0.17, 10);
  bulbs(f, [[-X - 0.05, Hh + 0.1, Z + 0.3], [-0.6, Hh + 0.1, Z + 0.3], [0.6, Hh + 0.1, Z + 0.3], [X, Hh + 0.1, Z + 0.3]]); bulbs(f, [[-X - 0.24, Hh + 0.06, Z + 0.1], [-X - 0.24, Hh + 0.98, 0], [-X - 0.24, Hh + 0.06, -Z - 0.1]], 0.1);
  for (const [x, z, s] of [[-1.75, 1.35, 0.5], [-1.0, 1.55, 0.62], [0.2, 1.55, 0.45], [1.75, 1.3, 0.42], [-1.85, 0.4, 0.4], [-1.85, -0.8, 0.5], [1.85, -0.4, 0.5]]) { const m = sphere(f, s, M(SNOW, { roughness: 0.9 }), x, 0, z, 11); m.scale.set(1, 0.24, 0.62); } // 바닥 눈
  const ch = group(f, 0.95, Hh + 0.35, 0.5), rd = [M(0xb8553c), M(0xa94a35), M(0xc4634a)]; box(ch, 0.5, 1.3, 0.5, M(0xd9a48c), 0, 0.65, 0); // 벽돌 굴뚝
  for (let j = 0; j < 9; j++) for (let k = 0; k < 4; k++) { const q = group(ch, 0, 0.07 + j * 0.145, 0, (k * Math.PI) / 2), o = j % 2 ? 0.07 : -0.07; box(q, 0.27, 0.12, 0.05, rd[(j + k) % 3], -0.14 + o * 0.5, 0, 0.255); box(q, 0.22, 0.12, 0.05, rd[(j * 2 + k) % 3], 0.155 + o * 0.5, 0, 0.255); }
  box(ch, 0.72, 0.15, 0.72, M(0xb7b3b0), 0, 1.38, 0, 0.03); const puffs = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, transparent: true })); m.userData.noBake = true; ch.add(m); return m; });
  anim.push((t) => puffs.forEach((m, i) => { const k = (t * 0.16 + i / 3) % 1; m.position.set(0.25 * k + 0.06 * Math.sin(t + i), 1.5 + k * 1.1, 0.05 * i); m.scale.setScalar(0.45 + k * 0.95); m.material.opacity = 0.9 * Math.min(1, (1 - k) * 2.2); }));
}

function flight(g, a, b, z, w = 0.66) { // 계단 한 줄: a·b = [x, y]
  const n = Math.round(Math.abs(b[1] - a[1]) / 0.2), st = M(0x85818a), rl = M(0x6f6b75), dx = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n;
  for (let i = 0; i < n; i++) box(g, Math.abs(dx) + 0.07, 0.09, w, st, a[0] + dx * (i + 0.5), a[1] + dy * (i + 1) - 0.045, z, 0.015);
  for (const s of [-1, 1]) { const zz = z + s * (w / 2); bar(g, [a[0], a[1] + 0.02, zz], [b[0], b[1] - 0.06, zz], 0.07, 0.22, rl); bar(g, [a[0], a[1] + 0.82, zz], [b[0], b[1] + 0.74, zz], 0.09, 0.08, rl); for (let i = 0; i <= n; i += 1.5) { const x = a[0] + dx * i, y = a[1] + dy * i; box(g, 0.05, 0.8, 0.05, rl, x, y + 0.38, zz); } }
}
function stairs(g) {
  const st = M(0x85818a), rl = M(0x6f6b75), land = (x, y, z0, z1) => { box(g, 0.8, 0.12, z1 - z0, st, x, y - 0.06, (z0 + z1) / 2, 0.02); for (const [p, q] of [[[x + 0.38, z0], [x + 0.38, z1]], [[x - 0.4, z1], [x + 0.38, z1]], [[x - 0.4, z0], [x + 0.38, z0]]]) { bar(g, [p[0], y + 0.76, p[1]], [q[0], y + 0.76, q[1]], 0.09, 0.08, rl); const n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.27)); for (let i = 0; i <= n; i++) box(g, 0.05, 0.76, 0.05, rl, p[0] + ((q[0] - p[0]) * i) / n, y + 0.38, p[1] + ((q[1] - p[1]) * i) / n); } };
  flight(g, [2.75, 0.05], [4.2, 1.5], 3.2); land(4.6, 1.5, 2.15, 3.53); flight(g, [4.2, 1.5], [2.95, 2.98], 2.48); // 땅 → 2층
  for (const z of [2.2, 3.48]) box(g, 0.13, 1.45, 0.13, rl, 4.92, 0.72, z);
  flight(g, [2.3, 2.98], [3.75, 3.95], 1.72); land(4.15, 3.95, 0.67, 2.05); flight(g, [3.75, 3.95], [2.45, 4.97], 1.0); // 2층 → 3층
  for (const z of [0.72, 2.0]) box(g, 0.11, 3.9, 0.11, rl, 4.47, 1.95, z);
  for (const [x, y, z] of [[4.6, 2.5, 3.5], [4.15, 4.95, 2.02]]) lampBox(g, x, y, z, 0.7);
}

export function stackHouse({ car = true, bake = true } = {}) {
  const g = new THREE.Group(), anim = []; garage(g); pongFloor(g); cabin(g, anim); stairs(g);
  if (car) { const c = retroCar(); c.scale.setScalar(0.78); c.rotation.y = Math.PI / 2; c.position.set(-2.95, 0.1, -0.35); g.add(c); }
  if (bake) bakeWithMoving(g, new Set()); // 같은 재질끼리 합치기 (연기는 비치는 재질이라 그대로 움직임) · 광장은 자기가 통째로 합침(arena-bake.js)
  return { group: g, tick: (t) => anim.forEach((f) => f(t)) };
}
// 건물 둘레 땅: 잔디 · 차고 앞 길 · 문 앞 막돌 길 · 덤불 · 가로등
export function yard({ bake = true } = {}) {
  const g = new THREE.Group(), R = seeded(909), loop = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -0.2; loop.push([0.95 + c * k * 4.75, 0.2 + s * k * 4.35]); }
  slab(g, loop, 0.045, M(0x7dba57, { roughness: 0.95 }), 0);
  slab(g, [[-3.9, -1.6], [-2.5, -1.6], [-2.5, 0.9], [-3.9, 0.95], [-5.3, 1.05], [-5.3, -1.75]], 0.03, M(0x6f6c73, { roughness: 0.95 }), 0.04);
  const st = [M(0xb3aea9), M(0xa7a29f), M(0xbdb7b0)];
  const path = new THREE.CatmullRomCurve3([[0.35, 3.9], [0.2, 4.4], [-1.0, 4.75], [-2.8, 4.75], [-4.9, 4.35]].map(([x, z]) => new THREE.Vector3(x, 0, z))); for (let i = 0; i < 15; i++) { const p = path.getPointAt(i / 14), t = path.getTangentAt(i / 14); for (const s of [-1, 1]) { const w = 0.36 + R() * 0.12, d = 0.34 + R() * 0.1, m = box(g, w, 0.07, d, st[Math.floor(R() * 3)], p.x - t.z * s * 0.27, 0.06, p.z + t.x * s * 0.27, 0.03); m.rotation.y = -Math.atan2(t.z, t.x) + (R() - 0.5) * 0.25; } }
  bush(g, -2.55, 2.95 + 0.35, 1.05); bush(g, -3.3, 2.2, 1.15); bush(g, -3.3, -2.5, 1.1); bush(g, -3.4, -3.3, 0.95); bush(g, 2.35, 3.95, 0.9); bush(g, 4.6, -1.2, 1.1);
  streetLamp(g, -3.7, -2.0).position.set(-4.35, 0, -2.45);
  for (let i = 0; i < 16; i++) { const a = R() * 6.28, x = 0.9 + Math.cos(a) * 4.4, z = 0.2 + Math.sin(a) * 4.05; if (x < -2.5 && z > -2 && z < 1.4) continue; for (const k of [-1, 0, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 4), M(0x67a758)); b.position.set(x + k * 0.05, 0.14, z); b.rotation.z = -k * 0.35; g.add(b); } }
  if (bake) bakeWithMoving(g, new Set()); return g;
}
