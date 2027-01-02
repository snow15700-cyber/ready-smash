// 🧵 주민 새 옷이 같이 쓰는 부품 (docs/dev/residents.md 7-1). 재단 도구 = ../tailor.js. x = 몸 둘레(m, 앞 가운데 0, + = 오른손 쪽), y = 높이
import * as THREE from 'three';
import { CLOTH, R0, curve, ss, turn } from '../tailor.js';
const { sin, cos, PI, sqrt, max, round } = Math;
export const BACK = PI * R0, WHITE = 'rgba(255,255,255,.5)';
export const both = (f) => { f(1); f(-1); }, V = (x, y, z) => new THREE.Vector3(x, y, z), mir = (P, s) => P.map(([x, y]) => [x * s, y]);

// 몸통·외투 한 겹. prof = [[y, 반지름], …](어깨 위는 둥글게) · open(y) = 앞이 벌어진 반각(없으면 앞이 막힘) · fold(a, y) = 주름 -1~1 · capsule = 맨 아래도 둥글게
export function layer(T, { y0 = 0.008, y1 = 0.985, prof, R, open = null, fold = () => 0, amp = 0.0125, grow = () => 0, nu = 52, nv = 18, w = 620, h = 460, cloth = 'twill', color, c2, capsule = false, hem = null }) {
  const f = curve(prof); R ??= f(0.8); const { g, r } = T;
  const base = (y) => (y > 0.8 ? sqrt(max(1e-4, R * R - (y - 0.8) ** 2)) : capsule && y < 0.19 ? sqrt(max(1e-5, R * R - ((0.19 - y) * (R / 0.186)) ** 2)) : f(y));
  const surf = (a, y) => base(y) + fold(a, y) * amp + grow(a, y), A = (y) => (open ? open(y) : -PI), B = (y) => (open ? 2 * PI - open(y) : PI), yAt = (v) => y0 + (y1 - y0) * v;
  const o = T.grid(nu, nv, (u, v) => { const y = yAt(v), a = A(y) + (B(y) - A(y)) * u; return turn(a, surf(a, y), y); }, { w, h, paint(c, k) {
    CLOTH[cloth](c, k.x - 1, k.y - 1, k.w + 2, k.h + 2, color, r, c2);
    const n = 150, m = 60, t = document.createElement('canvas'); t.width = n; t.height = m; const x = t.getContext('2d'), D = x.createImageData(n, m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const y = yAt(1 - (j + 0.5) / m), q = fold(A(y) + ((B(y) - A(y)) * (i + 0.5)) / n, y), d = q < 0, e = (j * n + i) * 4; D.data[e] = D.data[e + 1] = d ? 26 : 255; D.data[e + 2] = d ? 40 : 250; D.data[e + 3] = d ? -q * 105 : q * 46; } x.putImageData(D, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(t, k.x, k.y, k.w, k.h);
  } });
  const X = (a, y) => o.x + ((a - A(y)) / (B(y) - A(y))) * o.w, Y = (y) => o.y + ((y1 - y) / (y1 - y0)) * o.h;
  const each = (fn) => { g.save(); g.beginPath(); g.rect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); g.clip(); for (const s of [0, 2 * PI, -2 * PI]) fn(s); g.restore(); };
  const path = (P, s, close) => { g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x / R0 + s, y), Y(y))); if (close) g.closePath(); };
  const L = { o, X, Y, surf, base,
    fill(P, c) { each((s) => { path(P, s, true); g.fillStyle = c; g.fill(); }); return L; },
    line(P, c, lw = 2, dash = null) { each((s) => { path(P, s); g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = g.lineCap = dash ? 'butt' : 'round'; g.setLineDash(dash || []); g.stroke(); }); return L; },
    dot(x, y, q, c) { each((s) => { g.fillStyle = c; g.beginPath(); g.arc(X(x / R0 + s, y), Y(y), q, 0, 7); g.fill(); }); return L; },
    seam(P, d = 0.006, k = 0.3) { L.line(P, `rgba(20,16,34,${k})`, 2); L.line(P.map(([x, y]) => [x + d, y]), 'rgba(255,255,255,.32)', 1.2, [4, 2.6]); return L; },
    row(y, c = WHITE) { return L.line([[-BACK, y], [0, y], [BACK, y]], c, 1.3, [4, 2.6]).line([[BACK, y], [BACK * 2, y]], c, 1.3, [4, 2.6]); },
    zone(ya, yb, paint) { each((s) => { if (!s) paint(g, o.x - 1, Y(yb), o.w + 2, Y(ya) - Y(yb)); }); return L; },
    fade(ya, yb, k) { return L.zone(Math.min(ya, yb), max(ya, yb), (c, x, y, W, H) => { const q = c.createLinearGradient(0, ya > yb ? y : y + H, 0, ya > yb ? y + H : y); q.addColorStop(0, 'rgba(18,14,34,0)'); q.addColorStop(1, `rgba(18,14,34,${k})`); c.fillStyle = q; c.fillRect(x, y, W, H + 1); }); }, // ya에서 yb로 갈수록 어둡게
    shadow(P, k) { for (const s of [0, 2 * PI, -2 * PI]) T.blur(o, P.map(([a, y]) => [X(a + s, y), Y(y)]), k); },
    ring(ya, yb, k = 0.7) { T.after(() => T.blur(o, [[o.x - 30, Y(yb)], [o.x + o.w + 30, Y(yb)], [o.x + o.w + 30, Y(ya)], [o.x - 30, Y(ya)]], k, 12, 5)); return L; },
    panel(P, q = {}) { T.panel(P, surf, { color, cloth, c2, under: L, ...q }); return L; } };
  if (hem) T.grid(nu, 2, (u, v) => { const i = round(v * 2), a = A(y0) + (B(y0) - A(y0)) * u; return turn(a, surf(a, y0) - [0.03, 0.006, 0][i], y0 + [0.03, -0.004, 0][i]); }, { w: 40, h: 8, paint(c, k) { c.fillStyle = hem; c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2); } }); // 밑단 두께와 안감
  if (hem && open) both((s) => T.grid(4, nv, (u, v) => { const y = y0 + (y1 - y0) * v, a = s * (open(y) + u * 1.1); return turn(a, surf(a, y) - 0.003 - u * 0.012, y); }, { w: 24, h: 24, edge: 1.5, flip: s > 0, paint(c, k) { c.fillStyle = hem; c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2); } })); // 벌어진 앞쪽으로 보이는 안감
  return L;
}
// 아래로 퍼지는 주름 + 허리 잔주름
export const folds = (top, low, n = 7, m = 11, waist = 0) => (a, y) => ss(top, low, y) * (sin(a * n + 0.6) * 0.6 + sin(a * m + 2.1) * 0.4) + (waist ? 0.3 * sin(a * 15 + 1) * Math.exp(-(((y - waist) / 0.055) ** 2)) : 0);
// 바지와 신발을 그려 넣은 아래쪽
export function legs(T, { pants, cloth = 'felt', shoe, sole = '#2b1b14', toe = null, yShoe = 0.07, y1 = 0.42, r = 0.182, w = 420, h = 200, crease = true, nv = 9 }) {
  const L = layer(T, { y1, capsule: true, prof: [[0, r], [1, r]], R: r, color: pants, cloth, w, h, nu: 32, nv }); shoes(L, { shoe, sole, toe, yShoe }); if (crease) for (const x of [-0.09, 0.09]) L.line([[x, y1], [x, yShoe]], 'rgba(255,255,255,.16)', 2).line([[x + 0.006, y1], [x + 0.006, yShoe]], 'rgba(0,0,0,.13)', 2); L.line([[0, y1], [0, yShoe]], 'rgba(0,0,0,.3)', 2.5).line([[BACK, y1], [BACK, yShoe]], 'rgba(0,0,0,.3)', 2.5); return L;
}
export function shoes(L, { shoe, sole, toe, yShoe }) { L.zone(0.008, yShoe, (c, x, y, w, h) => { c.fillStyle = shoe; c.fillRect(x, y, w, h + 2); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x, y - 3, w, 4); c.fillStyle = sole; c.fillRect(x, y + h * 0.66, w, h); }); if (toe) both((s) => L.fill([[s * 0.03, 0.022], [s * 0.15, 0.022], [s * 0.14, yShoe * 0.72], [s * 0.05, yShoe * 0.72]], toe)); L.line([[0, 0.008], [0, yShoe]], 'rgba(0,0,0,.5)', 3); }
// 셔츠 앞섶(그림) + 셔츠 깃 + 넥타이
export function shirt(L, { color = '#fffaf0', low = 0.65, wide = 0.1, tie = null, tie2, knot = true, collar = true, out = 0.008 }) {
  L.fill([[-wide, 0.985], [wide, 0.985], [0, low - 0.015]], color).line([[0, 0.98], [0, low]], 'rgba(120,100,80,.25)', 1.5);
  if (collar) both((s) => L.panel(mir([[0.006, 0.955], [0.06, 0.975], [0.066, 0.935], [0.046, 0.9]], s), { color, cloth: 'plain', thread: 'rgba(150,130,110,.5)', stitch: 0.005, out, th: 0.004, shade: 0.35 }));
  if (tie) { L.panel([[-0.016, 0.915], [0.016, 0.915], [0.031, low + 0.09], [0, low + 0.035], [-0.031, low + 0.09]], { color: tie, cloth: 'stripe', c2: tie2, stitch: 0, out: 0.003, shade: 0.4 }); if (knot) L.panel([[-0.022, 0.945], [0.022, 0.945], [0.013, 0.905], [-0.013, 0.905]], { color: tie, cloth: 'stripe', c2: tie2, stitch: 0, th: 0.012, out: 0.005, bev: 0.005, round: 0.005, shade: 0.4 }); }
}
// 허리띠처럼 두른 띠
export function belt(T, L, { y, h = 0.019, r = 0, color, cloth = 'twill', stitch = true, d = 0.012, n = 40, wave = 0.003, shade = 0.75 }) {
  const P = [[-1, 0.0], [-0.9, d * 0.7], [-0.45, d], [0.45, d], [0.9, d * 0.7], [1, 0]], rr = (a) => max(L.surf(a, y - h), L.surf(a, y), L.surf(a, y + h)) + r;
  T.grid(n, 5, (u, v) => { const a = u * 2 * PI - PI, [e, q] = P[round(v * 5)]; return turn(a, rr(a) + q, y + e * h + wave * sin(a + 0.6)); }, { w: 400, h: Math.max(10, h * 2 * T.dens), paint(c, o) { CLOTH[cloth](c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, color, T.r); if (stitch) { c.setLineDash([4, 2.6]); c.lineWidth = 1.3; c.strokeStyle = WHITE; for (const k of [0.25, 0.75]) { c.beginPath(); c.moveTo(o.x, o.y + o.h * k); c.lineTo(o.x + o.w, o.y + o.h * k); c.stroke(); } } } });
  L.ring(y - h, y + h, shade);
}
const BTN = new THREE.LatheGeometry([[0.0165, 0], [0.017, 0.003], [0.016, 0.0075], [0.0125, 0.0085], [0.0105, 0.005], [0.0001, 0.005]].map((p) => new THREE.Vector2(...p)), 12);
export function button(T, L, x, y, { k = 1, out = 0, color = '#4a3326', hole = '#e8d6b4', gloss = 0.7 } = {}) { const a = x / R0, q = L.surf(a, y) + 0.001 + out; T.solid(BTN.clone().rotateX(-PI / 2).rotateY(-a), color, { p: turn(a, q, y), s: k, gloss }); if (hole) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) T.solid(new THREE.BoxGeometry(0.003, 0.003, 0.002), hole, { p: turn(a + (i * 0.0038 * k) / q, q + 0.006 * k, y + j * 0.0038 * k) }); T.after(() => L.shadow([...Array(12)].map((_, i) => [a + (cos(i / 2) * 0.016 * k) / R0, y + sin(i / 2) * 0.016 * k]), 0.5)); }
// 결이 있는 덩어리(머리카락·뜨개 등): 도형의 원래 그림 자리를 한 칸에 맞춤
export function swatch(T, kind, color, { w = 120, h = 60, c2, to = 'head', draw } = {}) { let o; T.grid(1, 1, () => [0, 0, 0], { to, w, h, paint(c, k) { o = k; CLOTH[kind](c, k.x - 1, k.y - 1, k.w + 2, k.h + 2, color, T.r, c2); draw?.(c, k); } }); return (geo, opt = {}) => { const q = geo.clone(), U = q.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, (o.x + Math.min(1, max(0, U.getX(i))) * o.w) / T.size, 1 - (o.y + (1 - Math.min(1, max(0, U.getY(i)))) * o.h) / T.size); T.solid(q, color, { to, edge: 1.3, ...opt, uv: o }); }; }
export const cap = (r, th, a = 20, b = 9) => new THREE.SphereGeometry(r, a, b, 0, 2 * PI, 0, th), ball = (r, a = 9, b = 7) => new THREE.SphereGeometry(r, a, b);
export const pipe = (P, r, n = 18, m = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p))), n, r, m);
// 점점 가늘어지는 가닥. rad(u) = 굵기, flat = 납작한 정도
export function strand(P, rad, { n = 12, m = 7, flat = 1 } = {}) { const c = new THREE.CatmullRomCurve3(P.map((p) => V(...p))), geo = new THREE.TubeGeometry(c, n, 1, m), Q = geo.attributes.position, o = V(0, 0, 0), v = V(0, 0, 0); for (let i = 0; i <= n; i++) { const u = i / n, q = rad(u); c.getPointAt(u, o); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(Q, k).sub(o).multiplyScalar(q); v.z *= flat; v.add(o); Q.setXYZ(k, v.x, v.y, v.z); } } const U = geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i)); /* 결이 가닥을 따라 흐르게 */ geo.computeVertexNormals(); return geo; }
// 챙: 반달 모양 얇은 판
export function visor(w, d, { th = 0.01, back = 0.1, bend = 0.25 } = {}) { const s = new THREE.Shape(); s.absellipse(0, back, w, d, 0, PI); s.lineTo(w, back); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 16 }), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - bend * P.getX(i) ** 2 * 4); g.rotateX(-PI / 2); return g; }
