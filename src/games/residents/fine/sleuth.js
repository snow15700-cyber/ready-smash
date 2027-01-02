// 🕵️ 명탐정 허당 — 새 옷(0-2단계): 트렌치코트·셔츠·넥타이 / 중절모·머리·붙인 콧수염. 그리는 횟수 2번(몸·머리)
import * as THREE from 'three';
import { CLOTH, R0, curve, ss, tailor, turn } from '../tailor.js';

const { sin, cos, PI, sqrt, abs, exp, max } = Math, C = { coat: '#76889a', dark: '#566778', hat: '#414b5a', band: '#dba544', tie: '#dba544', tie2: '#a8482f', shirt: '#fbf5e6', hair: '#4a3022', horn: '#4a3326', gold: '#e9b94c' };
const prof = curve([[0.1, 0.262], [0.2, 0.246], [0.34, 0.222], [0.46, 0.2], [0.545, 0.186], [0.62, 0.196], [0.7, 0.197], [0.8, 0.193]]);
const A0 = -0.3, A1 = 2 * PI + 0.12; // 코트는 한 바퀴를 조금 넘게 둘러 앞에서 겹침
const fold = (a, y) => { const k = ss(0.52, 0.2, y); return k * (sin(a * 7 + 0.6) * 0.6 + sin(a * 11 + 2.1) * 0.4) + 0.3 * sin(a * 15 + 1) * exp(-(((y - 0.545) / 0.055) ** 2)) + 0.22 * sin(a * 5 + y * 26) * ss(0.56, 0.62, y) * ss(0.78, 0.68, y); }; // -1 골 ~ 1 산
const base = (y) => (y > 0.8 ? sqrt(max(0.0001, 0.193 ** 2 - (y - 0.8) ** 2)) : prof(y));
const surf = (a, y) => { const q = ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return base(y) + fold(a < -0.3 ? a + 2 * PI : a, y) * 0.0125 * ss(0.05, 0.3, abs(q)) + 0.008 * ss(0.5, 0.05, q) * ss(-0.36, -0.28, q) * ss(0.76, 0.68, y); };

export function buildSleuth() {
  const T = tailor(), { g } = T, Y0 = 0.125, Y1 = 0.985, w = 700, h = 520;
  // ── 코트 몸판
  const aAt = (u, y) => { const k = ss(0.5, 0.13, y), a = A0 + 0.2 * k, b = A1 - 0.1 * k; return a + (b - a) * u; }, uAt = (a, y) => { const k = ss(0.5, 0.13, y), p = A0 + 0.2 * k, q = A1 - 0.1 * k; return (a - p) / (q - p); };
  const yAt = (v) => Y0 + (Y1 - Y0) * v;
  const coat = T.grid(64, 18, (u, v) => { const y = yAt(v), a = aAt(u, y); return turn(a, a > 2 * PI - 0.33 ? base(y) - 0.005 * ss(2 * PI - 0.33, 2 * PI - 0.25, a) : surf(a, y), y); }, { w, h, paint(c, o) {
    CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C.coat, T.r);
    // 주름 그늘: 모양과 같은 식으로 골은 어둡게, 산은 밝게
    const n = 160, m = 60, t = document.createElement('canvas'); t.width = n; t.height = m; const x = t.getContext('2d'), D = x.createImageData(n, m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const y = yAt(1 - (j + 0.5) / m), f = fold(aAt((i + 0.5) / n, y), y), d = f < 0, e = (j * n + i) * 4; D.data[e] = D.data[e + 1] = d ? 22 : 255; D.data[e + 2] = d ? 48 : 250; D.data[e + 3] = d ? -f * 120 : f * 46; } x.putImageData(D, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(t, o.x, o.y, o.w, o.h);
  } });
  const X = (a, y) => coat.x + uAt(a, y) * coat.w, Y = (y) => coat.y + ((Y1 - y) / (Y1 - Y0)) * coat.h;
  const under = { shadow(P, k) { for (const s of [0, 2 * PI]) T.blur(coat, P.map(([a, y]) => [X(a + s, y), Y(y)]), k); } };
  const draw = (P, close) => { g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x / R0, y), Y(y))); if (close) g.closePath(); };
  // 셔츠 V (깃 아래), 이음선, 밑단 두 줄 바느질, 뒤트임
  g.fillStyle = C.shirt; draw([[-0.1, 0.985], [0.1, 0.985], [-0.012, 0.69]], true); g.fill(); g.strokeStyle = 'rgba(120,100,80,.25)'; g.lineWidth = 1.5; draw([[0, 0.98], [-0.01, 0.7]]); g.stroke();
  const seam = (P, k = 0.3) => { g.strokeStyle = `rgba(20,18,38,${k})`; g.lineWidth = 2; draw(P); g.stroke(); g.save(); g.translate(3.5, 0); g.setLineDash([4, 2.6]); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.2; draw(P); g.stroke(); g.restore(); };
  for (const s of [-1, 1]) { const x = s > 0 ? PI / 2 * R0 : (1.5 * PI) * R0; seam([[x, 0.9], [x, 0.14]], 0.22); } seam([[PI * R0, 0.72], [PI * R0, 0.42]]); g.strokeStyle = 'rgba(14,12,28,.75)'; g.lineWidth = 3.5; draw([[PI * R0, 0.42], [PI * R0 + 0.004, 0.125]]); g.stroke(); seam([[PI * R0 + 0.012, 0.42], [PI * R0 + 0.014, 0.125]], 0);
  g.save(); g.setLineDash([4, 2.6]); g.lineWidth = 1.3; g.strokeStyle = 'rgba(255,255,255,.42)'; for (const y of [0.147, 0.155]) { g.beginPath(); g.moveTo(coat.x, Y(y)); g.lineTo(coat.x + coat.w, Y(y)); g.stroke(); } g.restore();
  { const q = g.createLinearGradient(0, Y(0.3), 0, Y(0.125)); q.addColorStop(0, 'rgba(20,20,45,0)'); q.addColorStop(1, 'rgba(20,20,45,.25)'); g.fillStyle = q; g.fillRect(coat.x, Y(0.3), coat.w, Y(0.125) - Y(0.3) + 1); }
  T.grid(48, 2, (u, v) => { const a = aAt(u, 0.125), q = surf(a, 0.125); return turn(a, q - [0.03, 0.006, 0][Math.round(v * 2)], 0.125 + [0.03, -0.004, 0][Math.round(v * 2)]); }, { w: 60, h: 8, paint(c, o) { c.fillStyle = '#39465a'; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); } }); // 밑단 두께와 안감
  // ── 바지·구두
  T.grid(20, 5, (u, v) => { const y = 0.008 + v * 0.27, a = u * 2 * PI + PI; return turn(a, y < 0.19 ? sqrt(max(0, 0.18 ** 2 - (0.19 - y) ** 2)) : 0.18, y); }, { w: 190, h: 60, paint(c, o) { CLOTH.felt(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#4a4350', T.r); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(o.x - 1, o.y - 1, o.w + 2, 26); c.fillStyle = '#4b2f22'; c.fillRect(o.x - 1, o.y + 41, o.w + 2, 22); c.fillStyle = '#7d5540'; c.fillRect(o.x - 1, o.y + 41, o.w + 2, 2); } });
  // ── 앞단·깃·덮개·주머니
  const P = (pts, o = {}) => T.panel(pts, surf, { color: C.coat, under, ...o });
  P([[-0.06, 0.7], [-0.034, 0.7], [-0.034, 0.5], [-0.012, 0.3], [-0.0, 0.135], [-0.026, 0.135], [-0.038, 0.3], [-0.06, 0.5]], { th: 0.003, shade: 0.55, stitch: 0.006 });
  P([[PI * R0 - 0.215, 0.9], [PI * R0 + 0.215, 0.9], [PI * R0 + 0.2, 0.76], [PI * R0 + 0.1, 0.715], [PI * R0, 0.7], [PI * R0 - 0.1, 0.715], [PI * R0 - 0.2, 0.76]], { round: 0.03, th: 0.004, out: 0.007, cut: 0.055 }); // 등 덮개
  P([[0.1, 0.885], [0.2, 0.905], [0.285, 0.875], [0.285, 0.745], [0.21, 0.7], [0.115, 0.74]], { round: 0.03, th: 0.006 }); // 오른쪽 가슴 덮개
  for (const s of [-1, 1]) {
    P([[s * 0.118, 0.465], [s * 0.15, 0.475], [s * 0.19, 0.345], [s * 0.158, 0.335]], { round: 0.006, th: 0.006, shade: 0.6, stitch: 0.006 }); // 비스듬한 주머니
    P([[s * 0.272, 0.965], [s * 0.325, 0.965], [s * 0.33, 0.875], [s * 0.298, 0.852], [s * 0.267, 0.875]], { round: 0.008, th: 0.003, bev: 0.002, out: 0.002, color: C.dark, stitch: 0.007 }); // 어깨 띠
    P([[s * 0.006 - 0.012, 0.69], [s * 0.085, 0.775], [s * 0.15, 0.868], [s * 0.117, 0.885], [s * 0.142, 0.925], [s * 0.1, 0.962], [s * 0.066, 0.962], [s * 0.034, 0.86]], { round: 0.005, th: 0.007, out: 0.006, color: C.dark, shade: 0.7, stitch: 0.008, draw(c, px, py) { c.strokeStyle = 'rgba(10,12,28,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(px(s * 0.117), py(0.885)); c.lineTo(px(s * 0.05), py(0.91)); c.stroke(); } }); // 큰 깃
    P([[s * 0.006, 0.955], [s * 0.06, 0.975], [s * 0.066, 0.935], [s * 0.046, 0.9]], { color: C.shirt, cloth: 'plain', thread: 'rgba(150,130,110,.5)', stitch: 0.005, out: 0.008, th: 0.004, shade: 0.35 }); // 셔츠 깃
  }
  P([[-0.016, 0.915], [0.016, 0.915], [0.03, 0.765], [-0.006, 0.715], [-0.028, 0.765]], { color: C.tie, cloth: 'stripe', c2: C.tie2, stitch: 0, th: 0.005, out: 0.003, shade: 0.4 }); P([[-0.022, 0.945], [0.022, 0.945], [0.013, 0.905], [-0.013, 0.905]], { color: C.tie, cloth: 'stripe', c2: C.tie2, stitch: 0, th: 0.012, out: 0.005, bev: 0.005, round: 0.005, shade: 0.4 });
  // ── 세운 깃: 안쪽 → 접힌 등 → 바깥쪽
  const S = [[0.112, 0.955], [0.142, 0.99], [0.163, 1.045], [0.174, 1.058], [0.186, 1.05], [0.2, 1.0], [0.212, 0.952]];
  const ends = (u) => ss(0, 0.1, u) * ss(1, 0.9, u);
  T.grid(36, 6, (u, v) => { const a = 0.62 + u * (2 * PI - 1.24), e = ends(u), i = Math.round(v * 6), m = S[3], k = 0.25 + 0.75 * e, back = ss(0, 0.5, u) * ss(1, 0.5, u), q = S[i], rr = m[0] + (q[0] - m[0]) * k, yy = q[1] + (i > 0 && i < 6 ? (back * 0.03 + (1 - e) * 0.022) * ss(0.955, 1.05, q[1]) : 0); return turn(a, rr + (1 - e) * 0.022, yy); }, { w: 560, h: 84, edge: 1.5, flip: true, paint(c, o) { CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C.coat, T.r); c.fillStyle = C.dark; c.globalAlpha = 0.9; c.fillRect(o.x - 1, o.y + o.h * 0.5, o.w + 2, o.h * 0.5 + 1); c.globalAlpha = 1; const q = c.createLinearGradient(0, o.y + o.h, 0, o.y + o.h * 0.6); q.addColorStop(0, 'rgba(10,10,26,.6)'); q.addColorStop(1, 'rgba(10,10,26,0)'); c.fillStyle = q; c.fillRect(o.x, o.y, o.w, o.h + 1); c.setLineDash([4, 2.6]); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.5)'; c.strokeRect(o.x + 8, o.y + 7, o.w - 16, o.h * 0.38); } });
  T.after(() => under.shadow([...Array(21)].map((_, i) => [0.7 + (i / 20) * (2 * PI - 1.4), 0.965]).concat([...Array(21)].map((_, i) => [2 * PI - 0.7 - (i / 20) * (2 * PI - 1.4), 0.93])), 0.6));
  // ── 허리띠 + 고리 + 버클 + 늘어진 끝
  const B = [[-0.019, 0.001], [-0.017, 0.0085], [-0.009, 0.012], [0.009, 0.012], [0.017, 0.0085], [0.019, 0.001]];
  T.grid(44, 5, (u, v) => { const a = u * 2 * PI + PI, [dy, d] = B[Math.round(v * 5)]; return turn(a, 0.1955 + 0.003 * sin(a * 2) + d, 0.545 + dy + 0.004 * sin(a + 0.6)); }, { w: 420, h: 26, paint(c, o) { CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C.dark, T.r); c.setLineDash([4, 2.6]); c.lineWidth = 1.3; c.strokeStyle = 'rgba(255,255,255,.5)'; for (const y of [7, 19]) { c.beginPath(); c.moveTo(o.x, o.y + y); c.lineTo(o.x + o.w, o.y + y); c.stroke(); } } });
  T.after(() => { const ring = (y0, y1, k) => T.blur(coat, [[coat.x - 20, Y(y1)], [coat.x + coat.w + 20, Y(y1)], [coat.x + coat.w + 20, Y(y0)], [coat.x - 20, Y(y0)]], k, 12, 5); ring(0.526, 0.564, 0.85); });
  for (const a of [0.95, -0.95, 2.3, -2.3]) P([[a * R0 - 0.008, 0.578], [a * R0 + 0.008, 0.578], [a * R0 + 0.008, 0.512], [a * R0 - 0.008, 0.512]], { out: 0.014, th: 0.003, stitch: 0, shade: 0.3, round: 0.003 });
  const belt = () => 0.2085; T.panel([[0.03, 0.562], [0.062, 0.562], [0.088, 0.435], [0.072, 0.41], [0.05, 0.43]], belt, { color: C.dark, out: 0.003, th: 0.004, stitch: 0.006, under, shade: 0.55, round: 0.004, tilt: 0.06 });
  T.solid(new THREE.TorusGeometry(0.031, 0.0052, 8, 4), C.gold, { p: turn(0.0, 0.219, 0.545), r: [0, 0, PI / 4], s: [1.05, 1.05, 1], gloss: 1 }); T.solid(new THREE.CapsuleGeometry(0.0038, 0.034, 3, 8), C.gold, { p: turn(0, 0.222, 0.545), r: [0, 0, PI / 2], gloss: 1 });
  // ── 단추: 테두리·구멍 네 개를 그린 뿔 단추
  const btn = new THREE.LatheGeometry([[0.0001, 0.005], [0.0105, 0.005], [0.0125, 0.0085], [0.016, 0.0075], [0.017, 0.003], [0.0165, 0]].map((p) => new THREE.Vector2(...p)).reverse(), 12);
  const button = (x, y, k = 1, out = 0) => { const a = x / R0, q = surf(a, y) + 0.001 + out; T.solid(btn.clone().rotateX(-PI / 2).rotateY(-a), C.horn, { p: turn(a, q, y), s: k, gloss: 0.7 }); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) T.solid(new THREE.BoxGeometry(0.003, 0.003, 0.002), '#e8d6b4', { p: turn(a + (i * 0.0038 * k) / q, q + 0.006 * k, y + j * 0.0038 * k) }); T.after(() => under.shadow([...Array(12)].map((_, i) => [a + (cos(i / 2) * 0.016 * k) / R0, y + sin(i / 2) * 0.016 * k]), 0.55)); };
  for (const y of [0.665, 0.605, 0.465]) { button(-0.03 + (y < 0.5 ? 0.008 : 0), y, 1, 0.004); button(0.078, y); } button(0.21, 0.732, 0.8, 0.011); for (const s of [-1, 1]) button(s * 0.298, 0.885, 0.75, 0.006);

  // ══ 머리 (머리 가운데 기준) ══
  const H = { to: 'head' }, tip = (p, x = 0.1, z = -0.07) => { const v = new THREE.Vector3(...p).applyEuler(new THREE.Euler(x, 0, z)); return [v.x, v.y + 0.055, v.z + 0.005]; };
  const crownP = [[0.157, 0.0], [0.154, 0.03], [0.149, 0.07], [0.143, 0.11], [0.134, 0.14], [0.115, 0.157], [0.08, 0.163], [0.04, 0.16], [0.0001, 0.158]];
  T.grid(40, 8, (u, v) => { const a = u * 2 * PI + PI, [q, y] = crownP[Math.round(v * 8)]; let x = sin(a) * q, z = -cos(a) * q * 1.08, yy = y; const k = ss(0.06, 0.15, y); if (z < 0) x *= 1 - 0.3 * k * ss(0, -0.12, z); yy -= k * 0.042 * exp(-((x / 0.042) ** 2)); yy += k * 0.012 * ss(0.05, -0.13, z); for (const s of [-1, 1]) { const d = exp(-(((x - s * 0.085) / 0.035) ** 2 + ((z + 0.1) / 0.045) ** 2 + ((y - 0.11) / 0.045) ** 2)); x -= s * d * 0.024; z += d * 0.012; } return tip([x, yy, z]); }, { ...H, w: 300, h: 110, edge: 1.4, paint(c, o) { CLOTH.felt(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C.hat, T.r); const q = c.createLinearGradient(0, o.y + o.h, 0, o.y + o.h * 0.5); q.addColorStop(0, 'rgba(6,6,18,.6)'); q.addColorStop(1, 'rgba(6,6,18,0)'); c.fillStyle = q; c.fillRect(o.x - 1, o.y, o.w + 2, o.h + 1); c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(o.x, o.y + o.h * 0.25, o.w, o.h * 0.2); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h * 0.12); } });
  const brimP = [[0.15, -0.004], [0.2, -0.008], [0.25, -0.007], [0.264, -0.002], [0.268, 0.003], [0.262, 0.007], [0.25, 0.003], [0.2, 0.004], [0.154, 0.012]];
  T.grid(44, 8, (u, v) => { const a = u * 2 * PI + PI, [q, y] = brimP[Math.round(v * 8)], x = sin(a) * q, z = -cos(a) * q * 1.03, e = max(0, q - 0.165); return tip([x, y + e * (sin(a) ** 2 * 0.62 - (cos(a) > 0 ? cos(a) ** 2 * 0.36 : -(cos(a) ** 2) * 0.2)) + 0.004 * sin(a * 3 + 1) * ss(0.19, 0.26, q), z]); }, { ...H, w: 300, h: 84, edge: 1.5, paint(c, o) { CLOTH.felt(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C.hat, T.r); c.fillStyle = '#2c3442'; c.fillRect(o.x - 1, o.y + o.h * 0.36, o.w + 2, o.h * 0.26); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(o.x - 1, o.y + o.h * 0.64, o.w + 2, o.h * 0.4); const q = c.createLinearGradient(0, o.y, 0, o.y + o.h * 0.2); q.addColorStop(0, 'rgba(6,6,18,.6)'); q.addColorStop(1, 'rgba(6,6,18,0)'); c.fillStyle = q; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h * 0.2); c.setLineDash([4, 2.6]); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(o.x, o.y + o.h * 0.31); c.lineTo(o.x + o.w, o.y + o.h * 0.31); c.stroke(); } });
  // 골지 리본 + 옆 매듭 + 깃털
  T.grid(40, 3, (u, v) => { const a = u * 2 * PI + PI, i = Math.round(v * 3), q = [0.159, 0.163, 0.1605, 0.155][i]; return tip([sin(a) * q * 1.005, [0.006, 0.01, 0.044, 0.047][i], -cos(a) * q * 1.085]); }, { ...H, w: 300, h: 26, paint(c, o) { c.fillStyle = C.band; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); c.fillStyle = 'rgba(110,60,0,.28)'; for (let i = 0; i < o.h; i += 4) c.fillRect(o.x - 1, o.y + i, o.w + 2, 1.5); } });
  for (const [y, rz] of [[0.036, 0.35], [0.016, -0.35]]) T.solid(new THREE.BoxGeometry(0.012, 0.018, 0.05, 1, 1, 3), C.band, { p: tip([-0.166, y, 0.012]), r: [rz, 0.05, -0.07], gloss: 0.35, ...H }); T.solid(new THREE.BoxGeometry(0.016, 0.034, 0.014), '#b9822c', { p: tip([-0.168, 0.026, 0.012]), r: [0, 0, -0.07], gloss: 0.35, ...H });
  T.solid(new THREE.SphereGeometry(0.02, 10, 8), '#a8482f', { p: tip([-0.172, 0.085, 0.04]), r: [0.5, 0, 0.12], s: [0.22, 2.9, 0.85], gloss: 0.4, ...H }); T.solid(new THREE.CylinderGeometry(0.0016, 0.0022, 0.13, 5), '#fbeccb', { p: tip([-0.177, 0.078, 0.037]), r: [0.5, 0, 0.12], ...H });
  // 뒷머리·구레나룻: 결을 그린 덩어리
  const hair = (geo, o) => { const c = (hair.o ||= (() => { let q; T.grid(1, 1, () => [0, 0, 0], { ...H, w: 120, h: 60, paint(x, k) { q = k; CLOTH.hair(x, k.x - 1, k.y - 1, k.w + 2, k.h + 2, C.hair, T.r); } }); return q; })()), q = geo.clone(), U = q.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, (c.x + U.getX(i) * c.w) / 1024, 1 - (c.y + (1 - U.getY(i)) * c.h) / 1024); T.solid(q, C.hair, { ...H, ...o, uv: c, edge: 1.3 }); };
  hair(new THREE.SphereGeometry(0.169, 20, 9, 0, 2 * PI, 0, PI * 0.56), { p: [0, 0, 0.012], r: [0.85, 0, 0] });
  for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * 0.36; hair(new THREE.SphereGeometry(0.034, 7, 5), { p: turn(a, 0.15, -0.078 + abs(i - 4) * 0.012), r: [0, -a, (i % 2 ? 1 : -1) * 0.25], s: [0.95, 1.35, 0.6] }); }
  for (const s of [-1, 1]) hair(new THREE.SphereGeometry(0.026, 7, 6), { p: [s * 0.153, -0.012, -0.045], r: [0.1, 0, s * 0.1], s: [0.5, 1.9, 0.8] });
  // 끝이 말린 콧수염(가짜라 살짝 삐뚤)
  for (const s of [-1, 1]) { const q = [[0.002, -0.05, -0.166], [0.03, -0.056, -0.168], [0.062, -0.064, -0.156], [0.088, -0.052, -0.143], [0.092, -0.03, -0.142], [0.078, -0.026, -0.15]].map(([x, y, z]) => new THREE.Vector3(s * x, y + s * x * 0.1, z)), geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 18, 1, 7), pos = geo.attributes.position, cu = new THREE.CatmullRomCurve3(q), c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i <= 18; i++) { const u = i / 18, rr = 0.005 + 0.0135 * sin(Math.min(1, u * 1.25 + 0.2) * PI * 0.94) * (1 - u * 0.25); cu.getPointAt(u, c); for (let j = 0; j <= 7; j++) { const n = i * 8 + j; v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(rr).add(c); pos.setXYZ(n, v.x, v.y, v.z); } } geo.computeVertexNormals(); hair(geo, {}); }
  return T.done();
}
