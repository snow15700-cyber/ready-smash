// 👗 광장 단골 새 옷: 🎣 낚시 영감 · 🚗 지각 대리 · 🐱 고양이 집사 (docs/dev/npc-fine.md 3장). 김제빵은 baker.js
// 머리·옷은 따로 입는 보상 → 그림도 따로(옷 1024 · 머리 512). 움직이는 조각은 한 사람에 2~3개
import * as THREE from 'three';
import { addOutfit } from '../../../outfits.js';
import { addHat } from '../../../hats.js';
import { CLOTH, R0, ss, tailor, turn } from '../../residents/tailor.js';
import { BACK, WHITE, ball, belt, both, button, cap, folds, layer, legs, mir, pipe, shirt, strand, swatch } from '../../residents/fine/kit.js';
import { collar } from '../../residents/fine/plaza.js';
import { legendFx } from './legendFx.js';
import { along, dome, once, oval, pivot, tilted, turned } from './parts.js';
const { sin, cos, PI, max, min, abs } = Math, H = { to: 'head' };
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), hat512 = (seed) => tailor({ size: 512, seed, dens: 420 });

/* ── 🎣 낚시 영감 ── */
function anglerBody() {
  const T = tailor({ seed: 31 }), K = '#b99a60', D = '#8d7240', G = '#3d6650';
  // 고무 가슴 장화: 윤기 두 줄 + 장화 목
  const P = legs(T, { pants: G, cloth: 'plain', shoe: '#2c4638', sole: '#182620', toe: 'rgba(255,255,255,.1)', yShoe: 0.14, y1: 0.47, r: 0.184, h: 230, crease: false, nv: 20 });
  P.zone(0.14, 0.47, (c, x, y, w, h) => { for (const [u, q, k] of [[0.42, 22, 0.3], [0.61, 10, 0.2], [0.9, 24, 0.16]]) { const d = c.createLinearGradient(x + w * u - q, 0, x + w * u + q, 0); d.addColorStop(0, 'rgba(210,255,230,0)'); d.addColorStop(0.5, `rgba(210,255,230,${k})`); d.addColorStop(1, 'rgba(210,255,230,0)'); c.fillStyle = d; c.fillRect(x + w * u - q, y, q * 2, h); } });
  P.line([[0, 0.3], [0, 0.03]], 'rgba(0,20,10,.55)', 3).line([[BACK, 0.3], [BACK, 0.03]], 'rgba(0,20,10,.5)', 3).fade(0.47, 0.34, 0.3); belt(T, P, { y: 0.145, h: 0.01, color: '#2c4638', stitch: false, d: 0.006, n: 32, shade: 0.4 });
  // 체크 남방
  const S = layer(T, { y0: 0.44, prof: [[0.4, 0.184], [0.8, 0.184]], R: 0.184, color: '#c44f3c', cloth: 'plaid', c2: '#4b1518', w: 560, h: 260, nu: 40, nv: 10 }); for (let i = 0; i < 20; i++) S.line([[-BACK + (i * 2 * BACK) / 20, 0.985], [-BACK + (i * 2 * BACK) / 20, 0.44]], 'rgba(255,232,190,.3)', 1.5);
  S.line([[0.012, 0.95], [0.012, 0.6]], 'rgba(50,10,10,.5)', 2); for (const y of [0.845, 0.765]) button(T, S, 0, y, { k: 0.55, color: '#f3e6c8', hole: '#8a5a3a' });
  both((s) => S.panel(mir([[0.006, 0.95], [0.066, 0.97], [0.082, 0.915], [0.05, 0.872]], s), { color: '#c44f3c', cloth: 'plaid', c2: '#4b1518', stitch: 0.006, out: 0.012, th: 0.006, shade: 0.5, thread: 'rgba(255,232,190,.5)' }));
  // 가슴받이 + 멜빵
  S.panel([[-0.1, 0.44], [0.1, 0.44], [0.092, 0.655], [-0.092, 0.655]], { color: G, cloth: 'plain', round: 0.015, th: 0.006, shade: 0.6, thread: 'rgba(190,230,205,.5)', draw(c, px, py, o) { const d = c.createLinearGradient(o.x, 0, o.x + o.w, 0); d.addColorStop(0.15, 'rgba(210,255,230,0)'); d.addColorStop(0.3, 'rgba(210,255,230,.26)'); d.addColorStop(0.45, 'rgba(210,255,230,0)'); c.fillStyle = d; c.fillRect(o.x, o.y, o.w, o.h); } });
  both((s) => { S.panel(mir([[0.044, 0.95], [0.074, 0.95], [0.078, 0.63], [0.05, 0.63]], s), { color: '#2c4638', stitch: 0.005, th: 0.004, out: 0.009, shade: 0.45 }); T.solid(new THREE.BoxGeometry(0.036, 0.028, 0.006), '#d9b45a', { p: turn(s * 0.34, 0.205, 0.64), r: [0, -s * 0.34, 0], gloss: 0.8 }); });
  // 주머니 조끼 (앞이 열림)
  const f = folds(0.5, 0.36, 7, 11), V = layer(T, { y0: 0.365, y1: 0.95, prof: [[0.34, 0.217], [0.45, 0.208], [0.6, 0.202], [0.8, 0.201]], open: (y) => 0.45 + 0.1 * ss(0.5, 0.36, y) - 0.08 * ss(0.8, 0.94, y), color: K, w: 600, h: 340, nu: 40, nv: 12, hem: '#5f4b2a', amp: 0.006, fold: f });
  V.row(0.38).fade(0.44, 0.365, 0.25).seam([[BACK, 0.8], [BACK, 0.37]]); both((s) => V.seam([[s * 0.3, 0.9], [s * 0.3, 0.37]], 0.006, 0.24)); S.ring(0.44, 0.45, 0.3); P.ring(0.335, 0.37, 0.6);
  both((s) => { V.panel(mir([[0.072, 0.945], [0.09, 0.95], [0.103, 0.6], [0.121, 0.37], [0.101, 0.37], [0.084, 0.6]], s), { color: D, th: 0.005, stitch: 0.005, shade: 0.3 }); // 앞단
    for (const [a, b, y0, y1, t] of [[0.108, 0.19, 0.67, 0.765, 0.012], [0.12, 0.225, 0.415, 0.54, 0.018]]) { V.panel(mir([[a, y1], [b, y1], [b, y0], [a, y0]], s), { round: 0.012, th: t, bev: 0.005, shade: 0.7, stitch: 0.007 }); V.panel(mir([[a - 0.005, y1 + 0.012], [b + 0.005, y1 + 0.012], [b + 0.004, y1 - 0.024], [(a + b) / 2, y1 - 0.038], [a - 0.004, y1 - 0.024]], s), { color: D, round: 0.006, th: 0.005, out: t + 0.008, shade: 0, stitch: 0.006 }); const u = s * (a + b) / 2 / R0; T.solid(dome(0.0085, 8), '#f3e3b8', { p: turn(u, V.surf(u, y1 - 0.02) + t + 0.016, y1 - 0.02), r: [0, -u, 0], s: [1, 1, 0.5], gloss: 0.6, edge: 2 }); } });
  V.panel([[BACK - 0.16, 0.87], [BACK + 0.16, 0.87], [BACK + 0.15, 0.72], [BACK, 0.7], [BACK - 0.15, 0.72]], { color: D, round: 0.015, th: 0.005, shade: 0.5 }).panel([[BACK - 0.12, 0.6], [BACK + 0.12, 0.6], [BACK + 0.12, 0.43], [BACK - 0.12, 0.43]], { round: 0.018, th: 0.012, bev: 0.005, shade: 0.65 }); // 등 덧단·등주머니
  V.panel(oval(BACK, 0.787, 0.056, 0.042, 16), { color: '#f2e6cc', cloth: 'felt', th: 0.003, out: 0.01, stitch: 0.005, thread: 'rgba(60,90,120,.8)', shade: 0.3, draw(c, px, py) { const x = px(BACK), y = py(0.787); c.fillStyle = '#3f7fb5'; c.beginPath(); c.ellipse(x - 2, y, 19, 10, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 13, y); c.lineTo(x + 27, y - 10); c.lineTo(x + 27, y + 10); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 12, y - 2, 2.6, 0, 7); c.fill(); } }); // 등판 물고기
  // 가슴 고리에 달린 물고기 (흔들림)
  const a = 0.79, q = V.surf(a, 0.62) + 0.012, F = { to: 'fish' }; T.solid(new THREE.TorusGeometry(0.014, 0.0035, 5, 14), '#cfd6dc', { p: turn(a, q + 0.004, 0.643), r: [0, -a + 0.3, 0], gloss: 0.9 });
  for (const [geo, c, y, s, r] of [[ball(0.024, 12, 8), '#4f9ed8', 0.6, [0.55, 1.15, 0.36], 0], [new THREE.ConeGeometry(0.019, 0.026, 4), '#f4c33a', 0.566, [1, 1, 0.3], 0], [ball(0.0045, 6, 5), '#ffffff', 0.612, [1, 1, 1], 0]]) T.solid(geo, c, { ...F, p: turn(a, q + 0.014 + (c === '#ffffff' ? 0.008 : 0), y), r: [0, -a, r], s, gloss: c === '#ffffff' ? 0 : 0.8 });
  return { ...T.done(), at: turn(a, q + 0.01, 0.635) };
}
function anglerHead() {
  const T = hat512(32), C = '#7f8b52', E = [[0.247, -0.06], [0.206, -0.02], [0.167, 0.012], [0.158, 0.036], [0.146, 0.088], [0.128, 0.13], [0.085, 0.15], [0.0001, 0.153]], bobs = [[-0.7, '#e4483f', '#fff3dc'], [0.5, '#f2b632', '#3b7fc4'], [1.5, '#49a86a', '#f7e08a']];
  tilted(T, [0, 0.05, 0.008], [0.24, 0, -0.05], () => {
    const W = (a) => 0.007 * sin(a * 3 + 1) + 0.005 * sin(a * 5); // 낡아서 물결치는 챙
    T.grid(44, 7, (u, v) => { const a = u * 2 * PI - PI, i = Math.round(v * 7), [q, y] = E[i]; return turn(a, q * (1 + (i > 3 && i < 7 ? 0.02 * sin(a * 4 + 1) : 0)), y + (i < 2 ? W(a) * (2 - i) * 0.6 : 0)); }, { ...H, w: 420, h: 150, edge: 1.1, paint(c, o) { CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C, T.r); c.setLineDash([4, 3]); c.lineWidth = 1.2; c.strokeStyle = 'rgba(245,240,200,.42)'; for (const v of [0.03, 0.1, 0.17, 0.24, 0.9]) { c.beginPath(); c.moveTo(o.x, o.y + o.h * (1 - v)); c.lineTo(o.x + o.w, o.y + o.h * (1 - v)); c.stroke(); } c.setLineDash([]); for (let i = 0; i < 14; i++) { const x = o.x + T.r() * o.w, y = o.y + T.r() * o.h, d = c.createRadialGradient(x, y, 0, x, y, 16); d.addColorStop(0, i % 2 ? 'rgba(230,232,180,.22)' : 'rgba(40,45,15,.2)'); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.fillRect(x - 16, y - 16, 32, 32); } const d = c.createLinearGradient(0, o.y + o.h * 0.5, 0, o.y + o.h * 0.72); d.addColorStop(0, 'rgba(20,24,8,0)'); d.addColorStop(1, 'rgba(20,24,8,.5)'); c.fillStyle = d; c.fillRect(o.x, o.y + o.h * 0.5, o.w, o.h * 0.22); } });
    T.grid(44, 2, (u, v) => { const a = u * 2 * PI - PI, i = Math.round(v * 2); return turn(a, [0.15, 0.2, 0.247][i], [0.0, -0.03, -0.062][i] + (i > 1 ? W(a) * 1.2 : 0)); }, { ...H, w: 60, h: 20, flip: true, paint(c, o) { c.fillStyle = '#59643a'; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); } }); // 챙 밑면
    T.grid(36, 3, (u, v) => { const i = Math.round(v * 3); return turn(u * 2 * PI - PI, [0.163, 0.17, 0.163, 0.152][i], [0.014, 0.022, 0.05, 0.056][i]); }, { ...H, w: 300, h: 26, paint(c, o) { CLOTH.suede(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#5a4029', T.r); c.setLineDash([4, 3]); c.lineWidth = 1.1; c.strokeStyle = 'rgba(255,225,170,.6)'; for (const k of [0.25, 0.75]) { c.beginPath(); c.moveTo(o.x, o.y + o.h * k); c.lineTo(o.x + o.w, o.y + o.h * k); c.stroke(); } } });
    bobs.forEach(([a, c1, c2], i) => { const to = i ? 'head' : 'bob', p = (x, y, z) => { const b = a + x / 0.17; return turn(b, 0.174 + z, y); }; T.solid(ball(0.0175, 11, 8), c1, { to, p: p(0, 0.04, 0.006), gloss: 0.9 }); T.solid(new THREE.TorusGeometry(0.0165, 0.003, 5, 14), c2, { to, p: p(0, 0.04, 0.006), r: [PI / 2, 0, 0] }); T.solid(ball(0.006, 7, 5), '#22252c', { to, p: p(0.004, 0.046, 0.022), gloss: 0.6 }); for (const s of [-1, 0, 1]) T.solid(new THREE.ConeGeometry(0.0085, 0.055, 5), s ? c2 : c1, { to, p: p(s * 0.013, 0.006, 0.006), r: [PI, 0, PI * 0 - s * 0.35], s: [1, 1, 0.5] }); });
  });
  return T.done();
}
// 수염: 결이 흐르는 가닥 (얼굴의 일부 — 보상에는 안 들어감)
function beardPart() {
  const T = tailor({ size: 256, seed: 33 }), w = swatch(T, 'hair', '#f1efe8', { w: 120, h: 80 }), z = (x, y) => -Math.sqrt(max(0.002, 0.16 ** 2 - x * x - y * y)) + 0.004;
  for (const [x, y, len, q, b] of [[0, -0.095, 0.13, 0.05, 0], [-0.048, -0.088, 0.115, 0.043, -0.012], [0.048, -0.088, 0.115, 0.043, 0.012], [-0.088, -0.062, 0.09, 0.036, -0.012], [0.088, -0.062, 0.09, 0.036, 0.012], [-0.12, -0.03, 0.07, 0.027, -0.006], [0.12, -0.03, 0.07, 0.027, 0.006]]) w(strand([[x, y + 0.012, z(x, y) + 0.01], [x + b * 0.5, y - len * 0.33, z(x, y) - 0.02], [x * 0.92 + b, y - len * 0.7, z(x, y) - 0.022], [x * 0.7, y - len, z(x, y) - 0.002]], (u) => q * (u < 0.4 ? 0.74 + u * 0.7 : 1 - ((u - 0.4) / 0.6) ** 1.7) + 0.001, { flat: 0.7, n: 7 }));
  both((s) => { w(strand([[s * 0.002, -0.05, -0.166], [s * 0.035, -0.052, -0.172], [s * 0.072, -0.068, -0.158], [s * 0.1, -0.05, -0.144]], (u) => 0.022 * sin(min(1, u + 0.3) * PI * 0.85) + 0.002, { flat: 0.8, n: 8 })); w(strand([[s * 0.03, 0.04, -0.158], [s * 0.06, 0.05, -0.152], [s * 0.092, 0.03, -0.138]], (u) => 0.014 * sin(min(1, u + 0.25) * PI * 0.9) + 0.001, { flat: 0.7, n: 6, m: 6 })); });
  return T.done();
}
export function fineBeard(body) { const m = once(beardPart).mesh.head; m.position.y = 1.17; body.add(m); return m; }
export const PARTS = { angler: [anglerBody, anglerHead, beardPart], late: [lateBody, lateHead], butler: [butlerBody, butlerHead] };
addOutfit('npcf_angler', (root) => { const B = once(anglerBody), { at } = B; root.add(B.mesh.body); const p = pivot(root, B.mesh.fish, at); return (t) => { p.rotation.z = sin(t * 2.1) * 0.18; }; });
addHat('npcf_angler', (g) => { const M = once(anglerHead).mesh; g.add(M.head); const p = pivot(g, M.bob, [-0.105, 0.1, -0.13]); return (t) => { p.rotation.z = sin(t * 2.4) * 0.1; }; });

/* ── 🚗 지각 대리 ── */
function lateBody() {
  const T = tailor({ seed: 41 }), W = '#fafbff', B = '#82b3e6', th = 'rgba(95,115,165,.5)', R = '#dd4b3a';
  // 융 잠옷 바지: 달과 구름
  const P = legs(T, { pants: B, cloth: 'felt', shoe: '#f4f1ea', sole: '#e0dace', yShoe: 0.05, y1: 0.43, h: 220, crease: false, nv: 20 }), { g, r } = T;
  const cloud = (x, y, s) => { g.fillStyle = 'rgba(40,80,140,.2)'; g.beginPath(); g.ellipse(x, y + 6 * s, 19 * s, 5 * s, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; for (const [dx, dy, q] of [[-11, 1, 7], [0, -4, 10], [11, 1, 7], [0, 3, 9]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, q * s, 0, 7); g.fill(); } }, moon = (x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#ffe48c'; g.beginPath(); g.arc(0, 0, 11 * s, 0.6, 5.68); g.quadraticCurveTo(-4 * s, 0, 11 * s * cos(0.6), 11 * s * sin(0.6)); g.fill(); g.restore(); };
  P.zone(0.06, 0.41, (c, x, y, w, h) => { let k = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++, k++) { const u = x + ((i + (j % 2 ? 0.75 : 0.25)) / 9) * w + r() * 6 - 3, v = y + ((j + 0.5) / 4) * h + r() * 6 - 3; if (k % 2) cloud(u, v, 0.72); else moon(u, v, 0.85, r() * 1.2 - 0.9); } });
  P.line([[0, 0.43], [0, 0.05]], 'rgba(30,60,120,.35)', 3).line([[BACK, 0.43], [BACK, 0.05]], 'rgba(30,60,120,.35)', 3).fade(0.16, 0.05, 0.2).fade(0.33, 0.4, 0.3);
  // 구겨진 셔츠
  const wr = (a, y) => 0.24 * sin(a * 5 + y * 30) * ss(0.45, 0.55, y) * ss(0.86, 0.76, y) + 0.2 * sin(a * 9 - y * 17) * ss(0.7, 0.5, y), S = layer(T, { y0: 0.395, prof: [[0.38, 0.198], [0.46, 0.205], [0.56, 0.194], [0.7, 0.193], [0.8, 0.19]], color: W, cloth: 'plain', w: 620, h: 360, nu: 48, nv: 13, amp: 0.011, hem: '#cdd5e6', fold: (a, y) => wr(a, y) + 0.6 * sin(a * 14) * ss(0.48, 0.41, y) });
  S.seam([[-0.3, 0.9], [-0.3, 0.4]], 0.006, 0.14).seam([[0.3, 0.9], [0.3, 0.4]], 0.006, 0.14).seam([[0.3, 0.855], [BACK, 0.84], [BACK * 2 - 0.3, 0.855]], 0, 0.14); both((s) => S.line([[BACK + s * 0.02, 0.84], [BACK + s * 0.01, 0.55]], 'rgba(80,95,140,.2)', 3));
  const Q = (p, o) => S.panel(p, { color: W, cloth: 'plain', thread: th, ...o });
  Q([[-0.02, 0.94], [0.022, 0.94], [0.024, 0.415], [-0.018, 0.415]], { th: 0.003, stitch: 0.006, shade: 0.35, dens: 560 }); for (let i = 0; i < 5; i++) button(T, S, 0.003, 0.86 - i * 0.095, { k: 0.52, out: 0.006, color: '#d6dcea', hole: '#7d88a8', gloss: 0.5 });
  Q([[-0.195, 0.77], [-0.105, 0.77], [-0.105, 0.685], [-0.15, 0.668], [-0.195, 0.685]], { round: 0.006, stitch: 0.006, shade: 0.4 }).panel([[-0.19, 0.795], [-0.13, 0.805], [-0.125, 0.745], [-0.187, 0.74]], { color: '#fffef8', cloth: 'plain', stitch: 0, th: 0.002, out: -0.001, shade: 0 }); T.solid(cyl(0.005, 0.005, 0.07, 6), '#3b6fd0', { p: turn(-0.6, 0.205, 0.775), gloss: 0.8 }); // 주머니·못 낸 서류·볼펜
  { const x = S.X(0.62, 0.6), y = S.Y(0.57); S.zone(0.45, 0.7, (c) => { for (const [dx, dy, q, k] of [[0, 0, 15, 0.34], [18, 13, 6, 0.3], [-9, 22, 4, 0.3]]) { c.fillStyle = `rgba(150,95,45,${k * 0.5})`; c.beginPath(); c.arc(x + dx, y + dy, q, 0, 7); c.fill(); c.strokeStyle = `rgba(120,70,30,${k})`; c.lineWidth = 2; c.stroke(); } }); } // 커피 얼룩
  // 고무줄 허리 + 조임끈 + 한쪽만 삐져나온 자락
  belt(T, P, { y: 0.4, h: 0.019, r: 0.024, color: '#6ea0d8', cloth: 'felt', d: 0.01, shade: 0.5, wave: 0.002 });
  both((s) => { T.solid(new THREE.TorusGeometry(0.018, 0.0045, 5, 12), '#fbf6ea', { p: [s * 0.022, 0.4, -0.227], s: [1.2, 0.75, 1], r: [0, 0, s * 0.35] }); T.solid(pipe([[0, 0.4, -0.228], [s * 0.014, 0.37, -0.228], [s * 0.022, 0.325, -0.222]], 0.0042, 6, 5), '#fbf6ea'); });
  T.panel([[-0.205, 0.45], [-0.045, 0.45], [-0.04, 0.34], ...along([-0.06, 0.3], [-0.16, 0.285], 5), [-0.2, 0.33]], (a, y) => 0.222 + 0.004 * sin(a * 12) + 0.012 * ss(0.42, 0.29, y), { color: W, cloth: 'plain', thread: th, th: 0.004, round: 0.008, stitch: 0.007, under: P, shade: 0.6, cut: 0.05 });
  // 깃: 한쪽은 접히고 한쪽은 섬
  collar(T, S, W, { a0: 0.95, h: 0.042, cloth: 'plain', thread: th }); Q([[0.004, 0.945], [0.085, 0.968], [0.108, 0.9], [0.07, 0.868]], { th: 0.005, out: 0.013, stitch: 0.006, shade: 0.45 });
  T.panel([[-0.006, 0.935], [-0.1, 0.945], [-0.132, 1.0], [-0.07, 1.022]], (a, y) => 0.134 + (y - 0.935) * 0.42, { color: W, cloth: 'plain', thread: th, th: 0.005, out: 0.006, stitch: 0.006 });
  // 삐뚤어진 넥타이 (흔들림)
  const z = (a, y) => S.surf(a, y) + 0.012; T.solid(new THREE.TorusGeometry(0.118, 0.008, 5, 30), '#b8392b', { p: [0, 0.944, 0.0], r: [PI / 2 + 0.14, 0.06, 0] });
  const ty = { to: 'tie', color: R, cloth: 'stripe', c2: '#ffd9a0', thread: 'rgba(255,240,210,.4)' }; T.panel(turned([[-0.016, 0], [0.016, 0], [0.036, -0.235], [0, -0.285], [-0.036, -0.235]], 0.012, 0.905, 0.26), z, { ...ty, th: 0.008, bev: 0.004, stitch: 0.006, under: S, shade: 0.5 }); T.panel(turned([[-0.027, 0.022], [0.027, 0.022], [0.016, -0.024], [-0.016, -0.024]], 0.006, 0.917, 0.26), z, { ...ty, th: 0.016, bev: 0.006, round: 0.006, out: 0.006, stitch: 0 });
  // 털 슬리퍼
  const fz = swatch(T, 'felt', '#8d93a4', { to: 'body', w: 60, h: 40 }); both((s) => { fz(ball(0.066, 14, 9), { p: [s * 0.078, 0.024, -0.096], s: [0.95, 0.58, 1.4] }); fz(new THREE.TorusGeometry(0.046, 0.016, 6, 14), { p: [s * 0.078, 0.052, -0.066], r: [PI / 2 - 0.25, 0, 0], s: [1, 0.9, 1] }); T.solid(ball(0.019, 9, 7), '#f7f4ee', { p: [s * 0.078, 0.064, -0.138] }); });
  return T.done();
}
function lateHead() {
  const T = hat512(42), h = swatch(T, 'hair', '#49362f', { w: 150, h: 90 }); h(cap(0.173, PI * 0.5), { p: [0, 0.012, 0.014], r: [0.44, 0, 0], s: [1.02, 1.03, 1.03] });
  // 까치집: a = 방향, u = 높이각, len, 굵기, 휘는 쪽
  const tuft = (a, u, len, q, k, to = 'head') => { const d = new THREE.Vector3(sin(a) * cos(u), sin(u), -cos(a) * cos(u)), s = new THREE.Vector3(cos(a), 0.25, sin(a)), P = [0.13, 0.13 + len * 0.45, 0.13 + len * 0.8, 0.13 + len].map((l, i) => d.clone().multiplyScalar(l).addScaledVector(s, k * len * [0, 0.12, 0.42, 0.85][i]).add(new THREE.Vector3(0, 0.012, 0.014)).toArray()); h(strand(P, (v) => q * (1 - v ** 1.6) + 0.002, { n: 7, m: 6 }), { to }); };
  for (const [a, u, l, q, k] of [[0.9, 0.95, 0.15, 0.05, 0.6], [2.2, 1.1, 0.18, 0.052, 0.7], [-2.4, 1.0, 0.17, 0.054, -0.6], [3.1, 0.6, 0.13, 0.054, 0.7], [1.75, 0.45, 0.13, 0.048, 0.8], [-1.75, 0.4, 0.15, 0.048, -0.8], [-1.0, 1.05, 0.13, 0.044, -0.7], [2.5, 0.15, 0.1, 0.05, 0.6], [-2.6, 0.1, 0.1, 0.05, -0.6], [PI, 0.0, 0.09, 0.055, 0.3]]) tuft(a, u, l, q, k);
  for (const [a, u, l, q, k] of [[-0.3, 1.4, 0.2, 0.046, -0.9], [0.5, 1.3, 0.16, 0.04, 0.9]]) tuft(a, u, l, q, k, 'tuft');
  // 이마로 올린 누빔 안대 (졸린 눈 그림)
  tilted(T, [0, 0, 0], [0.5, 0, 0], () => {
    const A = 1.0, hh = (e) => 0.05 * (1 - 0.35 * e ** 4) * (1 - 0.28 * Math.exp(-((e / 0.14) ** 2))); T.grid(26, 6, (u, v) => { const e = u * 2 - 1, w = v * 2 - 1, d = [-0.006, 0.008, 0.013, 0.015, 0.013, 0.008, -0.006][Math.round(v * 6)]; return turn(e * A, 0.18 - 0.07 * w * 0.05 * 2 + d, 0.052 + w * hh(e) - (w < 0 ? 0 : 0)); }, { ...H, w: 260, h: 84, edge: 1.5, paint(c, o) { CLOTH.felt(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#7d6cb8', T.r); c.strokeStyle = 'rgba(45,30,90,.28)'; c.lineWidth = 1.6; for (let i = -6; i < 20; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(o.x + i * 20, s > 0 ? o.y : o.y + o.h); c.lineTo(o.x + i * 20 + o.h, s > 0 ? o.y + o.h : o.y); c.stroke(); } c.fillStyle = '#584a91'; c.fillRect(o.x, o.y, o.w, 9); c.fillRect(o.x, o.y + o.h - 9, o.w, 10); c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; for (const s of [-1, 1]) { const x = o.x + o.w / 2 + s * 55, y = o.y + 32; c.beginPath(); c.arc(x, y, 21, 0.4, PI - 0.4); c.stroke(); for (const q of [-1, 0, 1]) { c.beginPath(); c.moveTo(x + q * 13, y + 19 - abs(q) * 5); c.lineTo(x + q * 19, y + 29 - abs(q) * 6); c.stroke(); } } } });
    T.solid(new THREE.TorusGeometry(0.184, 0.0085, 5, 30, 2 * PI - 2 * A + 0.1), '#584a91', { ...H, p: [0, 0.052, 0], r: [PI / 2, 0, -PI / 2 + A - 0.05], s: [1, 1, 1.6] });
  });
  return T.done();
}
addOutfit('npcf_late', (root) => { const M = once(lateBody).mesh; root.add(M.body); const p = pivot(root, M.tie, [0.01, 0.915, -0.16]); return (t) => { p.rotation.set(-0.03 - max(0, sin(t * 1.1)) * 0.05, 0, sin(t * 1.5) * 0.035); }; });
addHat('npcf_late', (g) => { const M = once(lateHead).mesh; g.add(M.head); const p = pivot(g, M.tuft, [0, 0.13, 0.01]); return (t) => { p.rotation.set(sin(t * 1.9 + 1) * 0.04, 0, sin(t * 1.7) * 0.07); }; });

/* ── 🐱 고양이 집사 ── */
function butlerBody() {
  const T = tailor({ seed: 51 }), N = '#272a3a', D = '#14161f', V = '#8b93a8', G = '#f0bd48';
  const P = legs(T, { pants: '#3a3d4e', cloth: 'twill', shoe: '#14141b', sole: '#000000', toe: 'rgba(255,255,255,.22)', yShoe: 0.07, y1: 0.5, h: 240, crease: false, nv: 20 }); for (let i = 0; i < 44; i++) P.line([[-BACK + (i * 2 * BACK) / 44, 0.46], [-BACK + (i * 2 * BACK) / 44, 0.072]], 'rgba(235,240,255,.13)', 1.6); P.line([[0, 0.46], [0, 0.07]], 'rgba(0,0,0,.5)', 3).line([[BACK, 0.46], [BACK, 0.07]], 'rgba(0,0,0,.5)', 3);
  // 셔츠(잔주름) + 회색 조끼
  const S = layer(T, { y0: 0.485, prof: [[0.4, 0.184], [0.8, 0.184]], R: 0.184, color: '#ffffff', cloth: 'plain', w: 440, h: 240, nu: 36, nv: 9 }); for (let i = -4; i <= 4; i++) if (i) S.line([[i * 0.012, 0.95], [i * 0.012, 0.6]], 'rgba(90,100,140,.22)', 2).line([[i * 0.012 + 0.004, 0.95], [i * 0.012 + 0.004, 0.6]], 'rgba(255,255,255,.9)', 1.5); both((s) => S.panel(mir([[0.008, 0.965], [0.06, 0.972], [0.048, 0.915]], s), { color: '#ffffff', cloth: 'plain', stitch: 0, out: 0.008, th: 0.005, shade: 0.4 })); // 윙 칼라
  both((s) => S.panel(mir([[-0.006, 0.7], [0.052, 0.775], [0.1, 0.9], [0.135, 0.9], [0.112, 0.44], [0.07, 0.425], [0.032, 0.385], [-0.006, 0.43]], s), { color: V, cloth: 'felt', round: 0.004, th: 0.005, out: s > 0 ? 0.003 : 0.001, shade: 0.55, stitch: 0.006, cut: 0.08 })); for (let i = 0; i < 4; i++) T.solid(dome(0.0115), G, { p: [0, 0.662 - i * 0.065, -S.surf(0, 0.6) - 0.009], s: [1, 1, 0.6], gloss: 1, edge: 2 });
  T.solid(pipe([[-0.008, 0.565, -0.202], [0.035, 0.53, -0.204], [0.075, 0.54, -0.196], [0.095, 0.575, -0.187]], 0.0036, 14, 5), G, { gloss: 1 }); T.solid(new THREE.TorusGeometry(0.0075, 0.0024, 5, 10), G, { p: [0.036, 0.52, -0.206], gloss: 1 }); // 시곗줄
  // 연미복: 앞은 허리에서 잘리고 벌어짐
  const C = layer(T, { y0: 0.455, prof: [[0.44, 0.203], [0.52, 0.2], [0.6, 0.198], [0.7, 0.202], [0.8, 0.199]], R: 0.199, open: (y) => 0.44 + 0.2 * ss(0.62, 0.46, y) + 0.05 * ss(0.8, 0.95, y), color: N, w: 572, h: 320, nu: 40, nv: 12, hem: '#55304a', amp: 0.005, fold: folds(0.55, 0.45, 5, 9) });
  both((s) => { C.seam([[s * 0.3, 0.9], [s * 0.3, 0.46]], 0.006, 0.3); C.seam([[BACK - s * 0.05, 0.46], [BACK - s * 0.075, 0.66], [BACK - s * 0.24, 0.84]], 0.004, 0.3); }); C.row(0.468); P.ring(0.42, 0.46, 0.6);
  const satin = (c, px, py, o) => { const d = c.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h * 0.6); d.addColorStop(0, 'rgba(150,160,210,0)'); d.addColorStop(0.45, 'rgba(165,175,225,.42)'); d.addColorStop(0.6, 'rgba(150,160,210,.1)'); d.addColorStop(1, 'rgba(150,160,210,.2)'); c.fillStyle = d; c.fillRect(o.x, o.y, o.w, o.h); };
  both((s) => { C.panel(mir([[0.085, 0.965], [0.115, 0.965], [0.168, 0.875], [0.137, 0.855], [0.165, 0.825], [0.108, 0.59], [0.082, 0.6], [0.08, 0.8]], s), { color: D, cloth: 'plain', round: 0.006, th: 0.007, out: 0.005, shade: 0.7, stitch: 0, draw: satin }); for (const y of [0.56, 0.505]) T.solid(dome(0.0105), G, { p: turn(s * 0.83, C.surf(s * 0.83, y) + 0.001, y), r: [0, -s * 0.83, 0], s: [1, 1, 0.55], gloss: 1, edge: 2 }); T.solid(dome(0.011), G, { p: turn(PI + s * 0.24, C.surf(PI, 0.49) + 0.001, 0.49), r: [0, -(PI + s * 0.24), 0], s: [1, 1, 0.55], gloss: 1, edge: 2 }); }); collar(T, C, D, { a0: 0.62, h: 0.042, cloth: 'plain', thread: 'rgba(150,160,210,.25)' });
  C.panel([[-0.245, 0.745], [-0.17, 0.755], [-0.17, 0.735], [-0.245, 0.725]], { th: 0.004, stitch: 0 }).panel([[-0.238, 0.745], [-0.225, 0.785], [-0.208, 0.76], [-0.192, 0.79], [-0.178, 0.75]], { color: '#ffffff', cloth: 'plain', stitch: 0, th: 0.004, out: 0, shade: 0.3 }); // 손수건
  C.panel(oval(0.208, 0.742, 0.036, 0.036, 14), { color: '#343850', cloth: 'felt', th: 0.003, stitch: 0.0045, thread: G, shade: 0.4, draw(c, px, py) { const x = px(0.208), y = py(0.738); c.fillStyle = G; c.beginPath(); c.ellipse(x, y + 4, 8.5, 7, 0, 0, 7); c.fill(); for (const [a, b] of [[-10, -3], [-3.6, -9], [3.6, -9], [10, -3]]) { c.beginPath(); c.ellipse(x + a, y + b, 3, 4, a * 0.04, 0, 7); c.fill(); } } }); // 발바닥 휘장
  T.after(() => { const { g, r } = T; for (const [L, n, ya, yb] of [[C, 46, 0.47, 0.8], [P, 46, 0.09, 0.44]]) for (let i = 0; i < n; i++) { const x = L.o.x + r() * L.o.w, y = L.Y(ya + r() * (yb - ya)), a = r() * 7; g.strokeStyle = r() < 0.7 ? 'rgba(255,172,92,.8)' : 'rgba(255,240,215,.7)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * 6, y + sin(a) * 6 + 4, x + cos(a) * 12, y + sin(a) * 12); g.stroke(); } }); // 붙은 고양이 털
  // 나비넥타이
  both((s) => { T.solid(strand([[0, 0.93, -0.158], [s * 0.022, 0.93, -0.166], [s * 0.046, 0.931, -0.162], [s * 0.056, 0.931, -0.158]], (u) => 0.011 + 0.021 * ss(0.05, 0.8, u), { n: 5, m: 8, flat: 0.45 }), '#1b1e2a', { gloss: 0.6, edge: 1.4 }); T.solid(new THREE.CircleGeometry(0.031, 8).rotateY(s * PI / 2), '#0e1018', { p: [s * 0.056, 0.931, -0.158], s: [1, 1, 0.45] }); }); T.solid(ball(0.0135, 9, 7), '#2b2f40', { p: [0, 0.93, -0.168], s: [0.85, 1.1, 0.7], gloss: 0.6 });
  // 제비 꼬리 두 장 (흔들림)
  const tS = (a, y) => 0.2 + 0.03 * ss(0.48, 0.1, y); both((s) => T.panel([[BACK + s * 0.004, 0.475], [BACK + s * 0.18, 0.475], [BACK + s * 0.168, 0.33], [BACK + s * 0.11, 0.12], [BACK + s * 0.072, 0.095], [BACK + s * 0.045, 0.115], [BACK + s * 0.012, 0.3]], tS, { to: 'tails', color: N, th: 0.006, out: 0.004, round: 0.01, stitch: 0.008, thread: 'rgba(190,200,240,.3)', under: P, shade: 0.5, cut: 0.08 }));
  both((s) => T.panel([[BACK + s * 0.01, 0.47], [BACK + s * 0.17, 0.47], [BACK + s * 0.105, 0.125], [BACK + s * 0.05, 0.12]], (a, y) => tS(a, y) - 0.0045, { to: 'tails', color: '#55304a', cloth: 'plain', th: 0.001, bev: 0.0005, stitch: 0, cut: 0.1, dens: 200 })); // 자줏빛 안감
  return T.done();
}
function butlerHead() {
  const T = hat512(52), F = '#f4a64a', M = '#cf7524';
  const fur = swatch(T, 'hair', F, { to: 'cat', w: 190, h: 110, draw(c, o) { const d = c.createLinearGradient(0, o.y, 0, o.y + o.h); d.addColorStop(0, 'rgba(190,90,20,.25)'); d.addColorStop(0.55, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(255,236,200,.55)'); c.fillStyle = d; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = M; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = o.x + 10 + i * 21; c.lineWidth = 7 - (i % 2) * 2; c.beginPath(); c.moveTo(x, o.y); c.quadraticCurveTo(x + 7, o.y + o.h * 0.25, x - 1, o.y + o.h * (0.42 + (i % 2) * 0.1)); c.stroke(); } } }), lite = swatch(T, 'hair', '#fff3dc', { to: 'cat', w: 60, h: 50 }), face = swatch(T, 'hair', F, { to: 'cat', w: 100, h: 80, draw(c, o) { c.fillStyle = M; for (const k of [-1, 0, 1]) { c.beginPath(); c.ellipse(o.x + o.w * (0.25 + k * 0.045), o.y + 20, 2.6, 13, 0, 0, 7); c.fill(); } } }), C = { to: 'cat' };
  tilted(T, [0, 0.158, 0.018], [0.14, 0, 0], () => {
    fur(ball(0.1, 22, 14), { p: [0.012, 0.042, 0.012], s: [1.24, 0.66, 1.02] }); fur(ball(0.06, 14, 10), { p: [0.07, 0.036, -0.018], s: [1.0, 0.9, 1.1] }); // 몸·뒷다리
    T.mat.multiply(new THREE.Matrix4().compose(new THREE.Vector3(-0.082, 0.05, -0.062), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.3, 0.16)), new THREE.Vector3(1, 1, 1)));
    face(ball(0.06, 18, 13), { s: [1.14, 0.92, 0.96] }); both((s) => { lite(ball(0.021, 10, 8), { p: [s * 0.014, -0.018, -0.051], s: [1.1, 0.78, 0.8] }); face(new THREE.ConeGeometry(0.027, 0.046, 7), { p: [s * 0.041, 0.051, 0.002], r: [0, 0, -s * 0.3], s: [1, 1, 0.6] }); T.solid(new THREE.ConeGeometry(0.015, 0.029, 6), '#f79ab0', { ...C, p: [s * 0.04, 0.049, -0.0095], r: [0, 0, -s * 0.3], s: [1, 1, 0.5] }); T.solid(new THREE.TorusGeometry(0.013, 0.0027, 5, 10, PI), '#4a2c1c', { ...C, p: [s * 0.027, 0.01, -0.0535], r: [0, -s * 0.42, PI] }); for (const k of [-1, 1]) T.solid(cyl(0.0011, 0.0011, 0.045, 4), '#fff8ea', { ...C, p: [s * 0.052, -0.016 + k * 0.006, -0.05], r: [0, -s * 0.5, PI / 2 + s * k * 0.18] }); }); T.solid(ball(0.0072, 8, 6), '#f0839d', { ...C, p: [0, -0.007, -0.067], s: [1.2, 0.8, 0.8], gloss: 0.5 });
  });
  tilted(T, [0, 0.158, 0.018], [0.14, 0, 0], () => { for (const s of [0, 1]) lite(ball(0.021, 10, 7), { p: [-0.02 + s * 0.045, 0.012, -0.095], s: [0.95, 0.75, 1.3] }); const tl = swatch(T, 'hair', F, { to: 'tail', w: 60, h: 90, draw(c, o) { c.fillStyle = M; for (let i = 0; i < 4; i++) c.fillRect(o.x, o.y + 22 + i * 17, o.w, 7); c.fillStyle = '#fff3dc'; c.fillRect(o.x, o.y, o.w, 16); } }); tl(strand([[0.118, 0.03, 0.012], [0.165, 0.032, 0.006], [0.192, -0.02, 0.004], [0.188, -0.09, 0.008], [0.207, -0.14, 0.012]], (u) => 0.0195 * (u > 0.92 ? 1 - ((u - 0.92) / 0.08) ** 2 * 0.85 : 1), { n: 16, m: 8 })); });
  return T.done();
}
addOutfit('npcf_butler', (root, char) => { const M = once(butlerBody).mesh; root.add(M.body); const p = pivot(root, M.tails, [0, 0.475, 0.19]); return legendFx(root, char, 'body', 'paw', (t) => { p.rotation.set(-0.06 + sin(t * 1.6) * 0.025, 0, sin(t * 0.8) * 0.012); }).update; });
addHat('npcf_butler', (g, char) => { const M = once(butlerHead).mesh, c = pivot(g, M.cat, [0, 0.16, 0.02]), q = pivot(g, M.tail, [0.118, 0.185, 0.03]); return legendFx(g, char, 'head', 'heart', (t) => { c.scale.y = 1 + sin(t * 1.9) * 0.03; q.rotation.set(sin(t * 0.9) * 0.16, 0, max(0, sin(t * 0.9 + 1)) * 0.1); }); });
