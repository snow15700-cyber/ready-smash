// 🏫 체육관 모양 목록 (three 없음 — 그늘 굽는 스크립트 scripts/gym-bake.mjs와 화면 build.js가 같이 씀, docs/dev/graphics.md)
// 모든 것을 '조각(patch)'으로: 가로 u · 세로 v (0~1) → 자리 P. 조각 하나 = 그늘 그림 한 칸.
// kind: 0 칠한 벽 · 1 나무 · 2 천 · 3 매끈한 칠·쇠 · 4 빛나는 등
export const ROOM = { W: 22, D: 30, H: 9 };
const K = { wall: 0, wood: 1, cloth: 2, paint: 3, lamp: 4 };
const { sin, cos, PI, hypot, abs, max, min } = Math;

// props = false: 지금 체육관과 똑같은 모양 / true: 목표 그림(ref/graphics/gym-goal.jpg)처럼 물건까지
export function gymParts(props) {
  const out = []; // { kind, color, nu, nv, P, su, sv, dens, glow?, floor?, flip? }
  const add = (o) => { out.push({ nu: 1, nv: 1, dens: 1, ...o }); };
  // 네모 상자. skip = 안 만들 면('x-' 'x+' 'y-' 'y+' 'z-' 'z+'), ry = 세로축 돌리기, rz = 앞뒤축 돌리기
  const box = (w, h, d, x, y, z, kind, color, { skip = '', ry = 0, rz = 0, rx = 0, dens = 1, glow = 0 } = {}) => {
    const at = (a, b, c) => {
      let [p, q, r] = [a, b, c], t;
      if (rx) { t = q * cos(rx) - r * sin(rx); r = q * sin(rx) + r * cos(rx); q = t; }
      if (rz) { t = p * cos(rz) - q * sin(rz); q = p * sin(rz) + q * cos(rz); p = t; }
      if (ry) { t = p * cos(ry) + r * sin(ry); r = -p * sin(ry) + r * cos(ry); p = t; }
      return [x + p, y + q, z + r];
    };
    const X = w / 2, Y = h / 2, Z = d / 2, F = (id, su, sv, P) => { if (!skip.includes(id)) add({ kind, color, su, sv, P, dens, glow }); };
    F('x+', d, h, (u, v) => at(X, (v * 2 - 1) * Y, (1 - u * 2) * Z));
    F('x-', d, h, (u, v) => at(-X, (v * 2 - 1) * Y, (u * 2 - 1) * Z));
    F('y+', w, d, (u, v) => at((u * 2 - 1) * X, Y, (1 - v * 2) * Z));
    F('y-', w, d, (u, v) => at((u * 2 - 1) * X, -Y, (v * 2 - 1) * Z));
    F('z+', w, h, (u, v) => at((u * 2 - 1) * X, (v * 2 - 1) * Y, Z));
    F('z-', w, h, (u, v) => at((1 - u * 2) * X, (v * 2 - 1) * Y, -Z));
  };
  // 막대: a → b, 반지름 r
  const rod = (a, b, r, kind, color, n = 8, r2 = r) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hypot(...d), w = d.map((q) => q / L);
    const t = abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let e = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]]; const l = hypot(...e); e = e.map((q) => q / l);
    const f = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]];
    add({ kind, color, nu: n, smooth: true, su: 2 * PI * r, sv: L, P: (u, v) => { const q = u * 2 * PI, R = r + (r2 - r) * v; return [0, 1, 2].map((i) => a[i] + d[i] * v + (e[i] * cos(q) + f[i] * sin(q)) * R); } });
  };
  const { W, D, H } = ROOM;
  const CREAM = props ? '#f7f0e6' : '#f3ead8', WOOD = '#b97a45', HONEY = '#b87a46';

  // 바닥 · 벽 · 나무 벽판 · 천장
  add({ kind: 1, color: '#ffffff', floor: true, su: W, sv: D, dens: 1.6, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });
  add({ kind: 0, color: CREAM, su: W, sv: H, P: (u, v) => [(u - 0.5) * W, v * H, -D / 2 + 0.15] });
  add({ kind: 0, color: CREAM, su: W, sv: H, P: (u, v) => [(0.5 - u) * W, v * H, D / 2 - 0.15] });
  add({ kind: 0, color: CREAM, su: D, sv: H, P: (u, v) => [-W / 2 + 0.15, v * H, (0.5 - u) * D] });
  add({ kind: 0, color: CREAM, su: D, sv: H, P: (u, v) => [W / 2 - 0.15, v * H, (u - 0.5) * D] });
  if (!props) {
    box(0.32, 1.3, D, -W / 2 + 0.02, 0.65, 0, K.wood, WOOD, { skip: 'x- y- z- z+' });
    box(0.32, 1.3, D, W / 2 - 0.02, 0.65, 0, K.wood, WOOD, { skip: 'x+ y- z- z+' });
    box(W, 1.3, 0.32, 0, 0.65, D / 2 - 0.02, K.wood, WOOD, { skip: 'z+ y- x- x+' });
  } else { // 그림처럼 낮은 나무 띠
    box(0.1, 0.3, D, -W / 2 + 0.2, 0.15, 0, K.wood, WOOD, { skip: 'x- y- z- z+' });
    box(0.1, 0.3, D, W / 2 - 0.2, 0.15, 0, K.wood, WOOD, { skip: 'x+ y- z- z+' });
    box(W, 0.3, 0.1, 0, 0.15, D / 2 - 0.2, K.wood, WOOD, { skip: 'z+ y- x- x+' });
    box(W, 0.3, 0.1, 0, 0.15, -D / 2 + 0.2, K.wood, WOOD, { skip: 'z- y- x- x+' });
  }
  add({ kind: props ? 1 : 0, color: props ? '#a3683c' : '#e6dccb', su: W, sv: D, dens: 0.5, P: (u, v) => [(u - 0.5) * W, H, (v - 0.5) * D] });
  // 천장 등 (넓은 판) — 물건까지 넣은 안에서는 갓등이 주인공이라 어둡게
  for (let x = -6; x <= 6; x += 6) for (let z = -10; z <= 10; z += 5) box(1.6, 0.08, 0.5, x, H - 0.05, z, K.lamp, '#fffbe8', { skip: 'y+', dens: 0.3, glow: props ? 0.6 : 1 });

  // 무대
  const zb = -D / 2;
  if (!props) {
    box(12, 1.1, 3.2, 0, 0.55, zb + 1.7, K.wood, '#a8693b', { skip: 'y- y+ z-' });
    box(12.4, 0.12, 3.4, 0, 1.12, zb + 1.7, K.wood, '#8a5530', { skip: 'z-' });
    for (let i = 0; i < 24; i++) box(0.52, 5.6, 0.25, -6 + i * 0.52 + 0.26, 3.9, zb + 0.4 + (i % 2) * 0.12, K.cloth, i % 2 ? '#c2343c' : '#a82830', { skip: 'z-' });
    box(12.6, 0.8, 0.5, 0, 6.9, zb + 0.5, K.cloth, '#9a2028', { skip: 'z-' });
    return out;
  }

  /* ── 여기부터 '물건까지' ── */
  const TOP = 1.1, zf = zb + 3.6; // 무대 윗면 높이 · 앞끝
  box(12, TOP - 0.12, 3.4, 0, (TOP - 0.12) / 2, zb + 1.85, K.wood, '#b27443', { skip: 'y- y+ z-' });
  for (let i = 0; i < 30; i++) box(0.36, TOP - 0.36, 0.05, -5.8 + i * 0.4, (TOP - 0.36) / 2 + 0.16, zf - 0.03, K.wood, i % 3 ? '#ad6f3f' : '#bb7d4a', { skip: 'z- y-', dens: 0.8 }); // 무대 앞 세로 판자
  box(12.5, 0.14, 3.75, 0, TOP - 0.02, zb + 1.95, K.wood, '#c68c57', { skip: 'z-' });
  box(12.2, 0.2, 0.12, 0, 0.1, zf + 0.02, K.wood, '#a86b3d', { skip: 'z- y-' });
  // 양옆 계단 3칸
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(0.5, 0.275 * (i + 1), 1.7, s * (7.75 - i * 0.5), 0.1375 * (i + 1), zb + 2.3, K.wood, ['#a96c3e', '#b27443', '#bb7d4a'][i], { skip: s > 0 ? 'y- x-' : 'y- x+' });
  // 무대 틀
  for (const s of [-1, 1]) box(0.5, 6.1, 0.6, s * 6, TOP + 3.05, zb + 0.75, K.wood, HONEY, { skip: 'z- y-' });
  box(13, 0.6, 1.1, 0, 7.4, zb + 0.94, K.wood, HONEY, { skip: 'z-' });
  // 뒤 커튼: 주름 잡힌 천 한 장
  const fold = (x, a = 1) => (sin(x * 9.3 + sin(x * 1.7) * 1.4) * 0.15 + sin(x * 4.1 + 1) * 0.05) * a;
  add({ kind: 2, color: '#b92b34', nu: 150, nv: 1, smooth: true, su: 11.6, sv: 5.6, dens: 1.5, P: (u, v) => { const x = (u - 0.5) * 11.6; return [x, TOP + 0.08 + v * 5.6, zb + 0.45 + fold(x)]; } });
  // 양옆으로 묶은 커튼
  for (const s of [-1, 1]) add({
    kind: 2, color: '#b0252f', nu: 40, nv: 24, smooth: true, su: 2.2, sv: 5.4, dens: 1.5, flip: s > 0,
    P: (u, v) => {
      const y = v * 5.4, tie = 0.36, k = v < tie ? (tie - v) / tie : (v - tie) / (1 - tie); // 묶은 곳에서 멀수록 넓게
      const w = 0.62 + (v < tie ? 0.45 * Math.sqrt(k) : 1.75 * k * k + 0.35 * k), q = u * w;
      return [s * (5.8 - q), TOP + 0.06 + y, zb + 0.95 + sin(u * 26) * (0.035 + 0.075 * min(1, k * 2)) + 0.1 * sin(u * PI)];
    },
  });
  for (const s of [-1, 1]) box(0.72, 0.16, 0.34, s * 5.5, TOP + 0.06 + 5.4 * 0.36, zb + 1.0, K.cloth, '#8f1a24', { skip: 'z-', rz: s * 0.12 });
  // 위 가림천 (주름 + 물결 밑단)
  add({ kind: 2, color: '#a8222c', nu: 120, nv: 2, smooth: true, su: 11.6, sv: 1.05, dens: 1.5, P: (u, v) => { const x = (u - 0.5) * 11.6; return [x, 7.12 - (1 - v) * 1.05, zb + 1.3 + sin(x * 11) * 0.05 * (1.2 - v)]; } });

  // 천장 나무 보 (눈에는 관전·구경 화면에서)
  for (const z of [-9.5, -3.2, 3.2, 9.5]) {
    box(W, 0.34, 0.3, 0, 7.75, z, K.wood, '#8f5a33', { skip: 'x- x+', dens: 0.5 });
    for (const x of [-5.5, 0, 5.5]) box(0.26, 1.1, 0.26, x, 8.45, z, K.wood, '#8f5a33', { skip: 'y- y+', dens: 0.5 });
    for (const s of [-1, 1]) for (const c of [-5.5, 0, 5.5]) box(0.2, 1.7, 0.2, c + s * 0.75, 8.42, z, K.wood, '#85522d', { skip: 'y- y+', rz: s * 0.95, dens: 0.5 });
  }
  // 갓등: 노란 갓 + 줄 + 빛나는 전구판
  for (const x of [-4.1, 4.1]) for (const z of [-9.5, -3.2, 3.2, 9.5]) {
    const y = 5.35, prof = [[0.07, 0.62], [0.13, 0.56], [0.17, 0.4], [0.36, 0.3], [0.58, 0.12], [0.64, 0]];
    add({ kind: 3, color: '#e3b04a', nu: 24, nv: 5, smooth: true, su: 3, sv: 0.9, dens: 0.8, P: (u, v) => { const f = (1 - v) * 5, i = min(4, f | 0), k = f - i, a = u * 2 * PI, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * k; return [x + cos(a) * r, y + prof[i][1] + (prof[i + 1][1] - prof[i][1]) * k, z - sin(a) * r]; } });
    add({ kind: 4, color: '#fff2c9', glow: 1.7, nu: 20, nv: 1, su: 1.1, sv: 0.6, dens: 0.3, P: (u, v) => { const a = u * 2 * PI, r = 0.57 * (1 - v); return [x + cos(a) * r, y + 0.07, z + sin(a) * r]; } });
    rod([x, y + 0.6, z], [x, 7.6, z], 0.02, K.paint, '#4a3a2c', 5);
  }
  // 늑목 (벽에 붙은 사다리): 벽 쪽을 등지고. side: 'l' 'r' 'b'(뒷벽)
  const place = (side, along, off) => (side === 'l' ? [-W / 2 + 0.15 + off, along] : side === 'r' ? [W / 2 - 0.15 - off, along] : [along, D / 2 - 0.15 - off]);
  const ladder = (side, c, bays) => {
    const bw = 1.05, h = 3.3, n = 11;
    for (let i = 0; i <= bays; i++) { const [x, z] = place(side, c + (i - bays / 2) * bw, 0.2); box(side === 'b' ? 0.13 : 0.26, h, side === 'b' ? 0.26 : 0.13, x, h / 2, z, K.wood, '#a5683a', { skip: 'y-' }); }
    for (let i = 0; i < bays; i++) for (let k = 0; k < n; k++) {
      const [x, z] = place(side, c + (i - bays / 2) * bw + 0.06, 0.26), [x2, z2] = place(side, c + (i + 1 - bays / 2) * bw - 0.06, 0.26), y = 0.32 + k * 0.28;
      rod([x, y, z], [x2, y, z2], 0.036, K.wood, '#c98f58', 7);
    }
  };
  ladder('r', -12.4, 1); ladder('r', -5.4, 2); ladder('l', -7.6, 2); ladder('r', 6.5, 2); ladder('l', 9, 2); ladder('b', -5.6, 3); ladder('b', 5.6, 3);
  // 긴 의자
  const bench = (x, z, L, turn) => {
    const o = (w, h, d, a, y, b, c) => box(turn ? d : w, h, turn ? w : d, x + (turn ? b : a), y, z + (turn ? a : b), K.wood, c, { skip: y < 0.2 ? 'y-' : '' });
    o(L, 0.09, 0.42, 0, 0.45, 0, '#c1854f');
    for (const s of [-1, 1]) { o(0.1, 0.4, 0.34, s * (L / 2 - 0.35), 0.2, 0, '#a5683a'); }
    o(L - 0.8, 0.12, 0.06, 0, 0.26, 0, '#a5683a');
  };
  bench(W / 2 - 1.05, -9.2, 3.2, true); bench(-W / 2 + 1.5, -5.6, 3, true); bench(0, D / 2 - 1.1, 3.6, false);
  // 매트 더미
  ['#2f6fb8', '#3f9a5f', '#e2ac38', '#cf4038'].forEach((c, i) => box(2.0, 0.19, 1.45, -W / 2 + 1.55 + [0, 0.05, -0.04, 0.03][i], 0.1 + i * 0.2, -10.9 + [0, 0.05, -0.03, 0.02][i], K.cloth, c, { skip: i ? '' : 'y-', ry: [0, 0.03, -0.03, 0.05][i] }));
  // 문 (왼쪽 벽)
  box(0.12, 2.75, 1.5, -W / 2 + 0.2, 1.375, -13.1, K.wood, '#8f5a33', { skip: 'x- y-' });
  box(0.08, 2.5, 1.2, -W / 2 + 0.27, 1.25, -13.1, K.wood, '#c08a55', { skip: 'x- y-' });
  // 농구대: 둥근 나무판 + 테 + 그물. s = 어느 벽
  const hoop = (side, c, y) => {
    const M = (a, h, off) => { const [x, z] = place(side, c, off); return side === 'b' ? [x - a, h, z] : side === 'r' ? [x, h, z + a] : [x, h, z - a]; }; // a = 방 안에서 보아 오른쪽
    const sq = (q, w, h) => { const s = abs(sin(q)), k = abs(cos(q)), r = 1 / Math.pow((k / w) ** 5 + (s / h) ** 5, 0.2); return [cos(q) * r, sin(q) * r]; };
    add({ kind: 1, color: '#dcb88a', nu: 28, nv: 1, su: 2.0, sv: 1.4, P: (u, v) => { const [a, b] = sq(u * 2 * PI, 0.95, 0.68); return M(a * (1 - v), y + b * (1 - v), 0.32); } });
    add({ kind: 1, color: '#b98a58', nu: 28, nv: 1, su: 4.6, sv: 0.12, smooth: true, P: (u, v) => { const [a, b] = sq(u * 2 * PI, 0.95, 0.68); return M(a, y + b, 0.02 + v * 0.3); } });
    const Q = [[-0.3, -0.32], [0.3, -0.32], [0.3, 0.14], [-0.3, 0.14]];
    Q.forEach((q, i) => { const r = Q[(i + 1) % 4]; rod(M(q[0], y + q[1], 0.33), M(r[0], y + r[1], 0.33), 0.022, K.paint, '#c8552c', 5); });
    const R = 0.27, hy = y - 0.36;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI, b = ((i + 1) / 14) * 2 * PI; rod(M(cos(a) * R, hy, 0.68 + sin(a) * R), M(cos(b) * R, hy, 0.68 + sin(b) * R), 0.022, K.paint, '#c8552c', 5); }
    rod(M(0, hy, 0.32), M(0, hy, 0.42), 0.05, K.paint, '#c8552c', 6);
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const f = (j) => { const a = ((i + (s * j) / 2) / 10) * 2 * PI, r = R * (1 - j * 0.14); return M(cos(a) * r, hy - j * 0.14, 0.68 + sin(a) * r); };
      rod(f(k), f(k + 1), 0.008, K.paint, '#fbf6ea', 3);
    }
  };
  hoop('r', -8.9, 3.9); hoop('b', 0, 3.9);
  return out;
}

// 탁구대: 화면에는 안 그리고(진짜 탁구대가 따로 있음) 그늘 굽기에만 씀 — 바닥에 그늘이 지고 파란 빛이 조금 물듦
export function tableParts() {
  const o = [], B = (w, h, d, x, y, z, color) => {
    const X = w / 2, Y = h / 2, Z = d / 2, F = (P) => o.push({ kind: 3, color, nu: 1, nv: 1, su: 1, sv: 1, dens: 0.1, P });
    F((u, v) => [x + X, y + (v * 2 - 1) * Y, z + (1 - u * 2) * Z]); F((u, v) => [x - X, y + (v * 2 - 1) * Y, z + (u * 2 - 1) * Z]);
    F((u, v) => [x + (u * 2 - 1) * X, y + Y, z + (1 - v * 2) * Z]); F((u, v) => [x + (u * 2 - 1) * X, y - Y, z + (v * 2 - 1) * Z]);
    F((u, v) => [x + (u * 2 - 1) * X, y + (v * 2 - 1) * Y, z + Z]); F((u, v) => [x + (1 - u * 2) * X, y + (v * 2 - 1) * Y, z - Z]);
  };
  B(1.525, 0.035, 2.74, 0, 0.7425, 0, '#2a62b0'); B(1.42, 0.06, 2.64, 0, 0.69, 0, '#2b2f3a');
  for (const x of [-0.6, 0.6]) for (const z of [-1.1, -0.3, 0.3, 1.1]) B(0.05, 0.72, 0.05, x, 0.36, z, '#2b2f3a');
  return o;
}

export const hex = (c) => { const n = parseInt(c.slice(1), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };

// 그늘 그림 한 장에 조각 자리 잡기 (굽는 쪽·그리는 쪽이 같은 계산) → 조각마다 { x, y, w, h } 픽셀. 가장 낮은 빈자리부터 채움
export function pack(parts, S = 1024, ppm = 22) {
  const px = (v) => max(2, Math.round(v));
  for (let k = ppm; ; k *= 0.96) {
    const r = parts.map((p, i) => ({ i, w: px(p.su * k * p.dens), h: px(p.sv * k * p.dens) })).sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
    const at = [], top = new Int32Array(S); let ok = true;
    for (const q of r) {
      const w = q.w + 4, h = q.h + 4; let best = 1e9, bx = -1;
      for (let x = 0; x + w <= S;) {
        let y = 0, last = x; for (let i = x; i < x + w; i++) if (top[i] > y) y = top[i];
        if (y < best) { best = y; bx = x; }
        const y0 = top[x]; while (last < S && top[last] === y0) last++; // 높이가 바뀌는 곳에서만 다시 봄
        x = last;
      }
      if (bx < 0 || best + h > S) { ok = false; break; }
      top.fill(best + h, bx, bx + w); at[q.i] = { x: bx + 2, y: best + 2, w: q.w, h: q.h };
    }
    if (ok) return { at, S, ppm: k };
  }
}
