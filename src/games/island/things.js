// 새 광장 섬 — 돌계단·돌다리·난간 (건물 = real.js)
import * as THREE from 'three';
import { K } from './kit.js';
import { STAIRS } from '../../campusLayout.js';
import { PIER_Y, SEA, BRIDGE_Z } from './layouts.js';

const lantern = (P, k, x, y, z, s = 1) => { P.box(k, 0.34 * s, 0.06, 0.34 * s, K.iron, x, y, z); P.box('glow', 0.24 * s, 0.32 * s, 0.24 * s, K.warm3, x, y + 0.2 * s, z); P.put(k, new THREE.ConeGeometry(0.28 * s, 0.22 * s, 4), K.iron, x, y + 0.46 * s, z, Math.PI / 4); P.light(x, y + 0.2 * s, z); };

/* 돌계단 a(아래) → b(위) */
export function stairs(P, k, { a, b, w }, o) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), H = b[2] - a[2], n = Math.round(H / 0.24), ry = Math.atan2(b[0] - a[0], b[1] - a[1]); P.frame(a[0], a[2], a[1], ry); for (let i = 0; i < n; i++) { const h = (H * (i + 1)) / n; P.box(k, w, h + 0.5, L / n + 0.02, i % 2 ? 0xd6d0c5 : 0xcac3b8, 0, h / 2 - 0.25, (L * (i + 0.5)) / n); } const sl = Math.atan2(H, L); for (const s of [-1, 1]) { P.box(k, 0.44, 0.95, Math.hypot(L, H) + 0.2, K.stone, s * (w / 2 + 0.2), H / 2 + 0.05, L / 2, 0, -sl); P.box(k, 0.54, 0.13, Math.hypot(L, H) + 0.24, o.snow ? K.snow : 0xddd6ca, s * (w / 2 + 0.2), H / 2 + 0.6, L / 2, 0, -sl); for (const [z, y] of [[-0.25, 0], [L + 0.25, H]]) { P.box(k, 0.72, 1.5, 0.72, K.stone, s * (w / 2 + 0.2), y + 0.5, z); lantern(P, k, s * (w / 2 + 0.2), y + 1.28, z, 1.35); P.spill(s * (w / 2), y, z, 7, 0.8); } } }
/* 아치 돌다리 (안쪽 바다 어귀) */
export function arch(P, k, { a, b, w }, y0, rise, o) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), n = 16, f = (t) => rise * Math.sin(Math.PI * t); P.frame(a[0], y0, a[1], ry); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y = (f(t0) + f(t1)) / 2, z = (L * (t0 + t1)) / 2, r = -Math.atan2(f(t1) - f(t0), L / n), len = Math.hypot(L / n, f(t1) - f(t0)) + 0.04; P.box(k, w, 0.34, len, i % 2 ? 0xd6d0c5 : 0xcac3b8, 0, y - 0.05, z, 0, r); for (const s of [-1, 1]) { P.box(k, 0.24, 0.8, len, K.stone, s * (w / 2 + 0.05), y + 0.32, z, 0, r); P.box(k, 0.36, 0.12, len, o.snow ? K.snow : 0xddd6ca, s * (w / 2 + 0.05), y + 0.78, z, 0, r); } const u = Math.abs((t0 + t1) / 2 - 0.5) * 2; if (u > 0.55) P.box(k, w - 0.2, y + 4, len, K.stone2, 0, (y - 4) / 2, z); } for (const s of [-1, 1]) for (const t of [0.02, 0.5, 0.98]) { P.box(k, 0.44, 1.2, 0.44, K.stone, s * (w / 2 + 0.05), f(t) + 0.4, L * t); lantern(P, k, s * (w / 2 + 0.05), f(t) + 1.05, L * t, 1.1); } }

/* 선착장으로 내려가는 돌계단 3개 (선착장·횟집·등대는 진짜 모형 = real.js) */
export function harborStairs(P, o) { for (const s of STAIRS) stairs(P, 'pier', { a: [(s.x0 + s.x1) / 2, 43.2, PIER_Y], b: [(s.x0 + s.x1) / 2, 39, 0], w: s.x1 - s.x0 - 0.5 }, o); P.frame(0, 0, 0); }
export function rail(P, k, pts, y, o) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.9)), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), Y = typeof y === 'function' ? y : () => y; for (let j = 0; j <= n; j++) { const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[1] + ((b[1] - a[1]) * j) / n; P.box(k, 0.17, 1.05, 0.17, K.wood, x, Y(x, z) + 0.5, z, ry); if (o.snow) P.box(k, 0.23, 0.1, 0.23, K.snow, x, Y(x, z) + 1.07, z, ry); if (o.snow && !(i && !j)) o.posts?.push([x, Y(x, z) + 1.11, z]); if (j === n) continue; const x1 = a[0] + ((b[0] - a[0]) * (j + 1)) / n, z1 = a[1] + ((b[1] - a[1]) * (j + 1)) / n, y0 = Y(x, z), y1 = Y(x1, z1); for (const h of [0.45, 0.88]) P.box(k, 0.08, 0.1, Math.hypot(L / n, y1 - y0), K.wood2, (x + x1) / 2, (y0 + y1) / 2 + h, (z + z1) / 2, ry, -Math.atan2(y1 - y0, L / n)); } } }

/* 겨울 마을로 가는 돌다리 (서쪽, 안개 속으로) */
export function westBridge(P, x0, y0, o) {
  const k = 'far', z = BRIDGE_Z, X1 = -300; let x = x0; const f = (X) => { const t = Math.min(1, (x0 - X) / 60); return y0 + (SEA + 2.2 - y0) * t * t * (3 - 2 * t); }; P.frame(0, 0, 0); let i = 0;
  while (x > X1) { const l = x > -130 ? 4 : 10, x2 = x - l, y = (f(x) + f(x2)) / 2, r = Math.atan2(f(x2) - f(x), l); P.box(k, l + 0.05, 0.4, 4.6, 0x7c8592, (x + x2) / 2, y - 0.16, z, 0, 0, -r); for (const s of [-1, 1]) { P.box(k, l + 0.05, 1, 0.4, K.stone, (x + x2) / 2, y + 0.4, z + s * 2.4, 0, 0, -r); P.box(k, l + 0.05, 0.14, 0.54, o.snow ? K.snow : 0xddd6ca, (x + x2) / 2, y + 0.95, z + s * 2.4, 0, 0, -r); } if (i % 3 === 1) { P.box(k, 1.7, 6, 5.2, K.stone2, x, y - 3.3, z); if (x > -150) for (const s of [-1, 1]) lantern(P, k, x, y + 1.05, z + s * 2.4, 1.4); } x = x2; i++; }
  for (const s of [-1, 1]) { P.box(k, 1, 2.4, 1, K.stone, x0, y0 + 1, z + s * 2.75); lantern(P, k, x0, y0 + 2.25, z + s * 2.75, 1.7); }
}
