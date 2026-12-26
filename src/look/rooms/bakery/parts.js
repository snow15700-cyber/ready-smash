// 🥐 빵집 모양 목록 (docs/dev/graphics.md 5-4장). 목표 그림 ref/graphics/bakery-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs bakery
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, min, max } = Math;
export const room = {
  id: 'bakery', W: 13, D: 17, H: 3.6, floor: 'bakery', floorTint: '#c9956a', flat: [102, 92, 80], bright: 1.12, floorGloss: 0.075, parts,
  sun: { dir: [1, 0.66, 0.34], color: [1.7, 1.3, 0.85], soft: 0.02 },
};
// 화덕 자리 (arena-bakery.js의 불꽃이 같이 씀): 가운데 x·앞면 z, 입구 바닥 높이
export const OVEN = { x: -1.5, z: -room.D / 2 + 1.62, y: 1.1 };
const WOOD = '#a86f40', DARK = '#8d5832', CREAM = '#f3e8d2', BRICK = '#b4573c';
const WIN = [-3.9, 3.9], WW = 4.6, WY = 1.1, WH = 1.7;

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate, onWall } = createKit(), { W, D, H } = room;
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  // ───── 방 ─────
  add({ kind: K.wall, color: '#ffffff', floor: true, su: W, sv: D, dens: 2.4, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });
  for (const side of ['f', 'b', 'l', 'r']) onWall(side, room, () => {
    const L = side === 'f' || side === 'b' ? W : D;
    const holes = side === 'r' ? WIN.map((z) => [(z - WW / 2) / L + 0.5, WY / H, (z + WW / 2) / L + 0.5, (WY + WH) / H]) : undefined;
    add({ kind: K.wall, color: CREAM, su: L, sv: H, dens: 1.3, holes, P: (u, v) => [(u - 0.5) * L, v * H, 0.1] });
    box(L, 0.16, 0.05, 0, 0.08, 0.125, K.wood, DARK, { skip: 'z- y- x- x+' });
    box(L, 0.2, 0.12, 0, H - 0.34, 0.16, K.wood, DARK, { skip: 'z- x- x+' });
  });
  add({ kind: K.wood, color: '#ab8a68', su: W, sv: D, dens: 0.8, P: (u, v) => [(u - 0.5) * W, H, (v - 0.5) * D] });
  for (let i = 0; i < 13; i++) box(0.035, 0.03, D, -6 + i, H - 0.015, 0, K.wood, '#7d6048', { skip: 'y+ z- z+', dens: 0.4 }); // 천장 판자 사이 줄
  // 들보와 비스듬한 받침
  for (const z of [-6.9, -3.45, 0, 3.45, 6.9]) {
    box(W, 0.24, 0.22, 0, H - 0.32, z, K.wood, '#94694a', { skip: 'x- x+' });
    for (const x of [-3.3, 0, 3.3]) box(0.2, 0.24, 0.2, x, H - 0.1, z, K.wood, '#94694a', { skip: 'y- y+', dens: 0.6 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(0.15, 0.15, 3.3, s * 3.3, H - 0.1, -5.175 + i * 3.45, K.wood, '#8b6245', { skip: 'z- z+ y+', dens: 0.6 });
  // 초록 갓등 (목록 순서 = arena-bakery.js 불빛 번짐 자리)
  for (const [x, z] of [[-2.7, -4.2], [2.7, -4.2], [-2.7, 3.9], [2.7, 3.9], [0.9, -6.6], [0, 6.6]]) {
    thing();
    const y = H - 1.12, prof = [[0.33, 0], [0.31, 0.05], [0.23, 0.13], [0.1, 0.2], [0.07, 0.26], [0.05, 0.31]];
    lathe(x, y, z, prof, K.paint, '#2f6b4a', 22);
    lathe(x, y - 0.004, z, [[0.33, 0], [0.33, 0.012], [0.3, 0.02]], K.paint, '#255a3d', 22);
    add({ kind: K.lamp, color: '#ffe2a6', glow: 9, view: 3, nu: 16, nv: 1, su: 0.8, sv: 0.28, dens: 0.4, P: (u, v) => { const a = u * 2 * PI, r = 0.27 * (1 - v); return [x + cos(a) * r, y + 0.055, z + sin(a) * r]; } });
    rod([x, y + 0.3, z], [x, H - 0.4, z], 0.012, K.paint, '#33291f', 5);
  }

  // ───── 빵 ─────
  const CR = ['#c98a45', '#b87434', '#d79c55', '#c07f3c'];
  const cut = (x, y, z, a, len, w) => add({ kind: K.wall, color: '#efd6a6', nu: 4, nv: 1, su: len, sv: w, dens: 0.6, P: (u, v) => { const p = (u - 0.5) * len, q = (v - 0.5) * w * (1 - abs(u - 0.5) * 1.6); return [x + cos(a) * p - sin(a) * q, y - p * p * 1.4, z + sin(a) * p + cos(a) * q]; } });
  const round = (x, y, z, r = 0.1) => { blob(x, y + r * 0.6, z, r, r * 0.68, r, K.wall, CR[(rnd() * 4) | 0], { n: 12, m: 7 }); const a = rnd() * 3; for (const s of [-1, 0, 1]) cut(x - sin(a) * s * r * 0.42, y + r * (1.29 - abs(s) * 0.09), z + cos(a) * s * r * 0.42, a, r * 0.9, r * 0.14); };
  const long = (x, y, z, l = 0.16, r = 0.065, a = 0) => { blob(x, y + r * 0.8, z, l, r, r, K.wall, CR[(rnd() * 4) | 0], { n: 12, m: 7, turn: -a }); for (const s of [-1, 0, 1]) cut(x + cos(a) * s * l * 0.45, y + r * (1.8 - abs(s) * 0.14), z + sin(a) * s * l * 0.45, a + 0.7, r * 1.3, r * 0.3); };
  const loaf = (x, y, z) => { box(0.3, 0.13, 0.15, x, y + 0.065, z, K.wall, '#c4853f', { skip: 'y- y+' }); for (const s of [-1, 0, 1]) blob(x + s * 0.098, y + 0.13, z, 0.058, 0.06, 0.08, K.wall, '#b06c2e', { n: 10, m: 6 }); };
  const crois = (x, y, z, a = 0) => { for (let i = 0; i < 5; i++) { const q = -1 + i * 0.5, r = 0.05 - abs(i - 2) * 0.011, px = sin(q) * 0.1, pz = -cos(q) * 0.07 + 0.05; blob(x + px * cos(a) - pz * sin(a), y + r * 0.85, z + px * sin(a) + pz * cos(a), r * 1.15, r * 0.9, r, K.wall, i % 2 ? '#d29a50' : '#c48638', { n: 8, m: 5 }); } };
  const stick = (x, y, z, tx, tz, L = 0.5) => { const l = Math.hypot(tx, 1, tz), a = [x, y, z], b = [x + (tx / l) * L, y + L / l, z + (tz / l) * L]; rod(a, b, 0.037, K.wall, CR[(rnd() * 4) | 0], 8, 0.034); blob(...b, 0.034, 0.034, 0.034, K.wall, '#c98a45', { n: 8, m: 5 }); };
  const basket = (x, y, z, w, d, h) => { // 네모 바구니
    const pr = (u) => { const q = u * 2 * PI, k = abs(cos(q)), s = abs(sin(q)), r = 1 / Math.pow(k ** 6 + s ** 6, 1 / 6); return [cos(q) * r, sin(q) * r]; };
    add({ kind: K.wicker, color: '#c9924e', nu: 24, nv: 1, smooth: true, su: 2 * (w + d), sv: h, P: (u, v) => { const [a, b] = pr(u), k = 0.88 + v * 0.12; return [x + a * w / 2 * k, y + v * h, z - b * d / 2 * k]; } });
    add({ kind: K.wicker, color: '#b47f3e', nu: 24, nv: 2, smooth: true, su: 2 * (w + d), sv: 0.05, P: (u, v) => { const [a, b] = pr(u), k = 1.03 - v * 0.13; return [x + a * w / 2 * k, y + h + sin(v * PI) * 0.022, z - b * d / 2 * k]; } });
    plate(w * 0.86, d * 0.86, 0, 0, 0, K.wall, '#7a5228', { P: (u, v) => [x + (u - 0.5) * w * 0.88, y + h * 0.55, z - (v - 0.5) * d * 0.88], dens: 0.4 });
  };

  // ───── 화덕 (벽 -z) ─────
  thing();
  const ox = OVEN.x, bz = -D / 2 + 0.1, fz = OVEN.z; // 벽 쪽 · 앞면
  // 아치: 안쪽 반지름 r, 바닥 y0, 곧은 부분 h, 벽돌 두께 w, 앞으로 나온 만큼 dp
  const arch = (y0, r, h, w, z0, dp, color, inside) => {
    const path = (t, R) => { const L = h / (2 * h + PI * r), k = t < L ? [-R, (t / L) * h] : t > 1 - L ? [R, ((1 - t) / L) * h] : null; if (k) return k; const q = PI * (1 - (t - L) / (1 - 2 * L)); return [cos(q) * R, h + sin(q) * R]; }, len = 2 * h + PI * r;
    add({ kind: K.brick, color, nu: 22, nv: 1, su: w, sv: len, P: (u, v) => { const [a, b] = path(u, r + (1 - v) * w); return [ox + a, y0 + b, z0 + dp]; }, su: len, sv: w });
    add({ kind: K.brick, color, nu: 22, nv: 1, smooth: true, su: len, sv: dp, P: (u, v) => { const [a, b] = path(u, r + w); return [ox + a, y0 + b, z0 + (1 - v) * dp]; } });
    add({ kind: K.brick, color: inside, nu: 22, nv: 1, smooth: true, flip: true, su: len, sv: dp + 0.45, P: (u, v) => { const [a, b] = path(u, r); return [ox + a, y0 + b, z0 + dp - v * (dp - 0.012)]; } });
  };
  const hole = (y0, r, h, z, kind, color, o) => add({ kind, color, nu: 16, nv: 1, su: r * 2, sv: r + h, dens: 1, P: (u, v) => { const x = (u * 2 - 1) * r; return [ox + x, y0 + v * (h + Math.sqrt(max(0, r * r - x * x))), z]; }, ...o });
  box(2.5, 0.98, fz - bz - 0.12, ox, 0.49, (fz - 0.12 + bz) / 2, K.brick, BRICK, { skip: 'y- y+ z-' });
  box(2.72, 0.12, fz - bz + 0.12, ox, 1.03, (fz + 0.12 + bz) / 2, K.brick, '#c06a4a', { skip: 'z-' });
  // 둥근 몸통 → 굴뚝
  const bodyR = [[1.18, 0], [1.2, 0.3], [1.15, 0.62], [1.0, 0.92], [0.78, 1.14], [0.52, 1.3], [0.4, 1.42], [0.37, 1.6], [0.37, H - 1.09]];
  { const m = bodyR.length - 1, S = 3.4, zc = bz + 0.02; add({ kind: K.brick, color: BRICK, nu: 26, nv: m, smooth: true, su: 3.4, sv: 3, dens: 1, P: (u, v) => { const f = v * m, i = min(m - 1, f | 0), k = f - i, r = bodyR[i][0] + (bodyR[i + 1][0] - bodyR[i][0]) * k, y = bodyR[i][1] + (bodyR[i + 1][1] - bodyR[i][1]) * k, q = PI * (1 - u), c = cos(q), s = sin(q), e = 1 / Math.pow(abs(c) ** 3 + s ** 3, 1 / 3); void S; return [ox + c * e * r, 1.09 + y, zc + s * e * min(1.12, 0.32 + r * 0.72)]; } }); }
  arch(1.09, 0.44, 0.2, 0.16, fz - 0.42, 0.42, '#c4694a', '#8a4a34');
  hole(1.09, 0.44, 0.2, fz - 0.405, K.lamp, '#ff8a34', { glow: 7, view: 1.5, emit: true });
  arch(0.02, 0.4, 0.12, 0.14, fz - 0.14, 0.12, '#c4694a', '#8a4a34');
  hole(0.02, 0.4, 0.12, fz - 0.105, K.wall, '#22130c');
  for (const [x, y] of [[-0.26, 0.1], [-0.08, 0.1], [0.1, 0.1], [0.27, 0.1], [-0.17, 0.25], [0.01, 0.25], [0.19, 0.25], [-0.07, 0.4], [0.1, 0.39]]) { rod([ox + x, y, fz - 0.11], [ox + x, y, fz + 0.04], 0.08, K.wood, '#8a5d38', 10); add({ kind: K.wood, color: '#dcb680', nu: 10, nv: 1, su: 0.16, sv: 0.16, P: (u, v) => { const a = u * 2 * PI, r = 0.08 * (1 - v); return [ox + x + cos(a) * r, y + sin(a) * r, fz + 0.041]; } }); }
  for (const [a, b, y] of [[-0.24, 0.16, 1.14], [-0.12, 0.26, 1.14], [-0.2, 0.2, 1.22]]) rod([ox + a, y, fz - 0.26], [ox + b, y + 0.02, fz - 0.14], 0.045, K.wood, '#5a3520', 8);
  // 빵 삽
  thing(); rod([ox + 1.42, 0.02, bz + 0.62], [ox + 1.52, 1.55, bz + 0.12], 0.02, K.wood, '#c49a62', 7); box(0.34, 0.42, 0.025, ox + 1.535, 1.76, bz + 0.09, K.wood, '#d0a56c', { rz: -0.06, rx: -0.28 });

  // ───── 빵 바구니 선반 (화덕 왼쪽) ─────
  thing();
  at(-4.55, 0, -D / 2 + 0.42, 0, () => {
    for (const s of [-1, 1]) for (const z of [-0.23, 0.23]) box(0.08, 2.45, 0.08, s * 1.22, 1.225, z, K.wood, WOOD, { skip: 'y-' });
    [0.16, 0.72, 1.28, 1.84, 2.4].forEach((y, r) => {
      box(2.5, 0.05, 0.56, 0, y, 0, K.wood, '#b67d49');
      if (r === 4) { for (const [x, z] of [[-0.95, 0.02], [-0.72, -0.05], [-0.84, 0.12]]) round(x, y + 0.025, z, 0.11); basket(0.85, y + 0.025, 0, 0.6, 0.4, 0.17); for (const x of [0.7, 0.87, 1.02]) long(x, y + 0.13, 0.02, 0.14, 0.07, 1.2); round(0, y + 0.025, 0, 0.13); round(0.25, y + 0.025, 0.04, 0.11); return; }
      for (let i = 0; i < 3; i++) {
        const x = -0.8 + i * 0.8;
        if ((r + i) % 3 === 2) { round(x - 0.2, y + 0.025, 0.08, 0.11); round(x + 0.05, y + 0.025, 0.1, 0.12); round(x + 0.27, y + 0.025, 0.05, 0.1); round(x - 0.06, y + 0.025, -0.13, 0.12); round(x - 0.02, y + 0.15, 0.03, 0.1); continue; }
        basket(x, y + 0.025, 0.02, 0.66, 0.44, 0.17);
        if ((r + i) % 2) for (const q of [-0.19, 0, 0.19]) long(x + q, y + 0.13, 0.03, 0.17, 0.078, 1.35 + q); else { round(x - 0.17, y + 0.12, 0.05, 0.115); round(x + 0.06, y + 0.12, 0.09, 0.12); round(x + 0.2, y + 0.12, -0.06, 0.1); round(x - 0.06, y + 0.13, -0.09, 0.115); }
      }
    });
  });

  // ───── 작업대 + 칠판 + 냄비 ─────
  onWall('f', room, () => {
    shell();
    plate(1.9, 1.2, 2.0, 2.02, 0.13, K.wall, '#2b2f2e', { dens: 1.2 });
    for (const s of [-1, 1]) { box(0.09, 1.36, 0.08, 2.0 + s * 0.985, 2.02, 0.13, K.wood, WOOD, { skip: 'z-' }); box(2.06, 0.09, 0.08, 2.0, 2.02 + s * 0.64, 0.13, K.wood, WOOD, { skip: 'z-' }); }
    // 벽 선반: 유리병, 매단 구리 냄비
    thing();
    box(1.25, 0.05, 0.28, 4.7, 2.2, 0.24, K.wood, '#b67d49', { skip: 'z-' }); for (const s of [-1, 1]) box(0.05, 0.2, 0.2, 4.7 + s * 0.5, 2.08, 0.2, K.wood, WOOD, { skip: 'z- y+' });
    [[4.25, '#d9b27c'], [4.45, '#c98a5a'], [4.65, '#e9dcc0'], [4.87, '#b5744a'], [5.08, '#d8c08a']].forEach(([x, c], i) => { const h = 0.15 + (i % 2) * 0.05; lathe(x, 2.225, 0.24, [[0.065, 0], [0.07, 0.02], [0.07, h], [0.05, h + 0.03]], K.paint, c, 12); lathe(x, 2.225 + h + 0.028, 0.24, [[0.055, 0], [0.055, 0.03], [0.005, 0.035]], K.wood, '#8f5a33', 12); });
    for (const [x, r] of [[4.4, 0.15], [4.78, 0.18], [5.08, 0.13]]) { rod([x, 2.12, 0.2], [x, 1.72 + r, 0.2], 0.014, K.paint, '#8a4a2a', 6); add({ kind: K.paint, color: '#c4693c', nu: 20, nv: 3, smooth: true, su: 1, sv: r, P: (u, v) => { const a = u * 2 * PI, f = v * 3, i = min(2, f | 0), k = f - i, A = [1, 1.02, 0.86, 0.02], Z = [0, 0.09, 0.1, 0.1], q = (A[i] + (A[i + 1] - A[i]) * k) * r; return [x + cos(a) * q, 1.72 + sin(a) * q, 0.13 + Z[i] + (Z[i + 1] - Z[i]) * k]; } }); }
  });
  thing();
  at(2.3, 0, -D / 2 + 0.62, 0, () => {
    box(2.8, 0.09, 0.78, 0, 0.9, 0, K.wood, '#c08a55'); for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.11, 0.86, 0.11, a * 1.27, 0.43, b * 0.29, K.wood, WOOD, { skip: 'y- y+' });
    box(2.6, 0.05, 0.62, 0, 0.24, 0, K.wood, '#a86f40'); box(2.5, 0.13, 0.03, 0, 0.8, 0.34, K.wood, WOOD, { skip: 'z-' });
    // 위: 냄비·밀대·도마 위 반죽·크루아상 쟁반
    lathe(-0.95, 0.945, 0.02, [[0.17, 0], [0.19, 0.03], [0.19, 0.17], [0.205, 0.18], [0.17, 0.175], [0.15, 0.03]], K.paint, '#c4693c', 20); rod([-0.77, 1.09, 0.05], [-0.42, 1.14, 0.12], 0.014, K.paint, '#8a4a2a', 6);
    rod([-0.32, 0.985, 0.2], [0.12, 0.985, 0.14], 0.04, K.wood, '#d8ac72', 10); for (const [a, b] of [[[-0.42, 0.985, 0.214], [-0.32, 0.985, 0.2]], [[0.12, 0.985, 0.14], [0.22, 0.985, 0.126]]]) rod(a, b, 0.018, K.wood, '#b67d49', 8);
    box(0.5, 0.03, 0.34, 0.0, 0.96, -0.14, K.wood, '#d2a56a', { skip: 'y-' }); blob(-0.02, 1.02, -0.15, 0.14, 0.065, 0.11, K.wall, '#f4e6c8', { n: 12, m: 6 });
    box(0.72, 0.025, 0.42, 0.88, 0.958, 0.05, K.paint, '#9a9a96', { skip: 'y-' }); for (let i = 0; i < 6; i++) crois(0.66 + (i % 3) * 0.22, 0.97, -0.07 + ((i / 3) | 0) * 0.2, 0.3 * (i % 2));
    // 아래: 볼·바구니
    lathe(-0.75, 0.265, 0, [[0.1, 0], [0.22, 0.15], [0.235, 0.17], [0.21, 0.165], [0.05, 0.03]], K.paint, '#ece2cf', 18); lathe(-0.15, 0.265, 0, [[0.1, 0], [0.2, 0.17], [0.215, 0.18], [0.19, 0.17], [0.05, 0.03]], K.paint, '#d9c4a0', 18);
    basket(0.75, 0.265, 0, 0.7, 0.44, 0.26); for (const x of [0.6, 0.75, 0.9]) long(x, 0.44, 0, 0.17, 0.07, 1.3);
  });

  // ───── 창 (오른쪽) + 카페 자리 ─────
  const plant = (x, y, z, k, c, pot) => {
    thing();
    lathe(x, y, z, [[0.065 * k, 0], [0.095 * k, 0.15 * k], [0.105 * k, 0.15 * k], [0.105 * k, 0.18 * k], [0.02, 0.165 * k]], K.wall, pot, 12);
    for (let i = 0; i < 7; i++) { const q = i * 2.4, t = 0.5 + (i % 3) * 0.25, w = 0.05 * k; add({ kind: K.wall, color: i % 2 ? c : '#5fa04c', nu: 2, nv: 4, smooth: true, su: 0.12, sv: 0.3, P: (u, v) => { const r = v * (0.17 - t * 0.06) * k, h = (0.16 + v * 0.3 * t + sin(v * PI) * 0.06) * k, a = (u - 0.5) * 2 * w * sin(PI * min(0.97, v * 0.85 + 0.12)); return [x + cos(q) * r - sin(q) * a, y + h, z + sin(q) * r + cos(q) * a]; } }); }
  };
  const windowAt = (side, cx, w, cols, wi, curtain = true) => onWall(side, room, () => {
    shell();
    add({ kind: K.view, color: '#fff6e6', glow: 1.9, view: 1.0, emit: true, pane: true, su: w, sv: WH, dens: 0.3, P: (u, v) => [cx + (u - 0.5) * w, WY + v * WH, 0.112] });
    const F = (a, h, d, x, y, z, c = WOOD) => box(a, h, d, cx + x, y, z, K.wood, c, { skip: 'z-' });
    for (const s of [-1, 1]) { F(0.13, WH + 0.2, 0.14, s * (w / 2 + 0.03), WY + WH / 2, 0.16); F(w + 0.2, 0.12, 0.14, 0, WY + WH / 2 + s * (WH / 2 + 0.03), 0.165); }
    for (let i = 1; i < cols; i++) F(i === cols / 2 ? 0.12 : 0.055, WH, i === cols / 2 ? 0.11 : 0.07, -w / 2 + (w * i) / cols, WY + WH / 2, 0.15);
    F(w, 0.08, 0.09, 0, WY + WH * 0.66, 0.152); F(w, 0.04, 0.06, 0, WY + WH * 0.33, 0.145);
    F(w + 0.34, 0.06, 0.36, 0, WY - 0.05, 0.27, '#b67a46');
    if (!curtain) return;
    rod([cx - w / 2 - 0.42, WY + WH + 0.2, 0.3], [cx + w / 2 + 0.42, WY + WH + 0.2, 0.3], 0.025, K.wood, DARK, 8);
    for (const s of [-1, 1]) blob(cx + s * (w / 2 + 0.45), WY + WH + 0.2, 0.3, 0.05, 0.05, 0.05, K.wood, DARK, { n: 8, m: 5 });
    for (const s of [-1, 1]) {
      thing(); const h = WH + 0.55;
      add({ kind: K.cloth, color: '#efe4cd', nu: 44, nv: 16, smooth: true, su: 0.7, sv: h, dens: 1.6, flip: s > 0, P: (u, v) => {
        const tie = 0.4, k = v < tie ? (tie - v) / tie : (v - tie) / (1 - tie), q = 0.2 + (v < tie ? 0.2 * Math.sqrt(k) : 0.42 * Math.sqrt(k) * (0.55 + 0.45 * k));
        return [cx + s * (w / 2 + 0.34 - u * q), WY - 0.35 + v * h, 0.33 + sin(u * 30) * (0.012 + 0.022 * min(1, k * 3)) + 0.05 * sin(u * PI)];
      } });
      box(0.27, 0.07, 0.14, cx + s * (w / 2 + 0.235), WY - 0.35 + h * 0.4, 0.35, K.cloth, '#d9c9a8', { skip: 'z-', rz: s * 0.1 });
    }
    [-1.7, -1.2, -0.75, 0.55, 1.1, 1.7].forEach((x, i) => { if ((i + wi) % 5 !== 4) plant(cx + x, WY - 0.02, 0.33, [1.05, 0.8, 0.85, 1, 0.8, 1.2][i], ['#4f8f45', '#78b05a', '#5a9a50', '#4a8a58', '#7fb55a', '#4f9048'][i], ['#c8693f', '#cf7a4a', '#e9e2d4', '#8f8a80', '#d0773f', '#c4603a'][i]); });
  });
  WIN.forEach((z, i) => windowAt('r', z, WW, 4, i));
  // 둥근 나무 탁자 + 의자 2개
  const chair = (z, ry) => at(0, 0, z, ry, () => { // 등받이가 -z쪽
    box(0.4, 0.05, 0.4, 0, 0.45, 0, K.wood, '#bd8650');
    for (const a of [-1, 1]) { rod([a * 0.16, 0.43, 0.16], [a * 0.18, 0, 0.18], 0.026, K.wood, WOOD, 7); rod([a * 0.18, 0, -0.19], [a * 0.165, 0.92, -0.2], 0.026, K.wood, WOOD, 7); rod([a * 0.17, 0.2, 0.17], [a * 0.17, 0.2, -0.18], 0.015, K.wood, WOOD, 5); }
    box(0.4, 0.14, 0.035, 0, 0.86, -0.2, K.wood, '#bd8650'); box(0.32, 0.06, 0.025, 0, 0.68, -0.195, K.wood, '#bd8650');
  });
  [-5.0, -2.7, 2.7, 5.0].forEach((z, i) => {
    thing();
    at(5.25, 0, z, 0.06 * (i % 2 ? 1 : -1), () => {
      lathe(0, 0.71, 0, [[0.37, 0], [0.4, 0.015], [0.4, 0.045], [0.385, 0.055], [0.005, 0.055]], K.wood, '#c08a55', 26);
      lathe(0, 0, 0, [[0.055, 0.1], [0.075, 0.2], [0.05, 0.35], [0.06, 0.6], [0.12, 0.71]], K.wood, WOOD, 12);
      for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; rod([cos(a) * 0.04, 0.17, sin(a) * 0.04], [cos(a) * 0.29, 0.025, sin(a) * 0.29], 0.03, K.wood, WOOD, 7); }
      lathe(0.12, 0.768, 0.04, [[0.055, 0], [0.095, 0.012], [0.09, 0.016], [0.01, 0.01]], K.paint, '#f3ede2', 16); lathe(0.12, 0.778, 0.04, [[0.028, 0], [0.043, 0.07], [0.038, 0.068], [0.002, 0.055]], K.paint, '#f3ede2', 14);
      lathe(-0.14, 0.768, -0.04, [[0.07, 0], [0.115, 0.014], [0.11, 0.018], [0.01, 0.012]], K.paint, '#f3ede2', 18); crois(-0.14, 0.78, -0.05, i);
      chair(-0.66, 0); chair(0.66, PI);
    });
  });

  // ───── 왼쪽 벽: 문·안쪽 창 + 빵 진열 선반 ─────
  onWall('l', room, () => { // x = 벽을 보고 오른쪽 = -z 쪽
    shell();
    const F = (w, h, d, x, y, z, c = WOOD) => box(w, h, d, x, y, z, K.wood, c, { skip: 'z-' });
    F(1.25, 2.35, 0.1, 6.6, 1.175, 0.13, DARK); F(1.02, 2.18, 0.06, 6.6, 1.1, 0.18, '#a96f40'); for (const y of [0.6, 1.55]) F(0.76, 0.74, 0.03, 6.6, y, 0.215, '#b98050'); blob(6.2, 1.05, 0.24, 0.035, 0.035, 0.035, K.paint, '#c9a24a');
    const w = 3.6, x = 3.6, y = 1.95, h = 1.5;
    plate(w, h, x, y, 0.108, K.paint, '#6f5a44', { dens: 0.8 });
    for (const s of [-1, 1]) { F(0.12, h + 0.2, 0.12, x + s * (w / 2 + 0.02), y, 0.15); F(w + 0.2, 0.12, 0.12, x, y + s * (h / 2 + 0.02), 0.155); }
    for (let i = 1; i < 6; i++) F(i % 2 ? 0.05 : 0.09, h, 0.07, x - w / 2 + (w * i) / 6, y, 0.14);
    F(w, 0.08, 0.08, x, y + 0.27, 0.142); F(w + 0.3, 0.05, 0.22, x, y - h / 2 - 0.06, 0.2, '#b67a46');
    // 빵 진열 선반
    thing();
    const cx = -2.4, L = 5.2;
    for (const s of [-1, 0, 1]) box(0.07, 2.3, 0.5, cx + s * L / 2, 1.15, 0.36, K.wood, WOOD, { skip: 'z- y-' });
    plate(L, 2.2, cx, 1.15, 0.125, K.wood, '#8f5c36'); box(L + 0.25, 0.1, 0.6, cx, 2.34, 0.38, K.wood, '#b67d49', { skip: 'z-' }); box(L, 0.14, 0.46, cx, 0.07, 0.34, K.wood, DARK, { skip: 'z- y-' });
    [0.18, 0.72, 1.26, 1.8].forEach((yy, r) => {
      box(L, 0.045, 0.48, cx, yy, 0.35, K.wood, '#b67d49', { skip: 'z- x- x+' });
      for (let i = 0; i < 8; i++) {
        const xx = cx - L / 2 + 0.36 + i * 0.64, z = 0.38, k = (i + r * 3) % 5, t = yy + 0.0225;
        if (k === 0) { loaf(xx - 0.02, t, z + 0.05); loaf(xx + 0.02, t, z - 0.14); } else if (k === 1) { for (const [a, b] of [[-0.15, 0.08], [0.1, 0.09], [-0.03, -0.1]]) crois(xx + a, t, z + b, a * 3); }
        else if (k === 2) { round(xx - 0.13, t, z + 0.06, 0.115); round(xx + 0.13, t, z + 0.05, 0.12); round(xx, t + 0.12, z, 0.1); } else if (k === 3) { basket(xx, t, z, 0.5, 0.36, 0.15); for (const q of [-0.13, 0.02, 0.15]) long(xx + q, t + 0.1, z, 0.14, 0.066, 1.35); }
        else for (const [a, b] of [[-0.16, 0.1], [0.02, 0.11], [0.19, 0.1], [-0.07, -0.08], [0.12, -0.08]]) blob(xx + a, t + 0.04, z + b, 0.075, 0.05, 0.075, K.wall, '#a8632a', { n: 10, m: 6 });
        box(0.15, 0.065, 0.012, xx, yy - 0.01, 0.597, K.wall, '#f7efdd', { skip: 'z-' });
      }
    });
  });
  // 왼쪽 앞: 밀가루 포대·나무 상자·바구니
  const sack = (x, z, k, ry) => { thing(); at(x, 0, z, ry, () => { lathe(0, 0, 0, [[0.2, 0], [0.27, 0.08], [0.285, 0.3], [0.24, 0.5], [0.1, 0.6], [0.075, 0.64], [0.13, 0.72], [0.04, 0.71]].map(([a, b]) => [a * k, b * k]), K.cloth, '#d9c7a2', 16); lathe(0, 0.605 * k, 0, [[0.09 * k, 0], [0.1 * k, 0.02], [0.09 * k, 0.045]], K.cloth, '#8f6a3e', 12); }); };
  sack(-5.75, -4.85, 1, 0); sack(-5.3, -4.35, 0.85, 1);
  thing(); at(-5.75, 0, -3.5, 0.1, () => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { box(0.7, 0.15, 0.03, 0, 0.1 + i * 0.17, s * 0.3, K.wood, i % 2 ? '#b07a48' : WOOD); box(0.03, 0.15, 0.6, s * 0.34, 0.1 + i * 0.17, 0, K.wood, i % 2 ? WOOD : '#b07a48'); } box(0.66, 0.02, 0.58, 0, 0.3, 0, K.cloth, '#eee2c8', { skip: 'y-' }); for (const [a, b] of [[-0.15, 0.1], [0.12, 0.12], [0, -0.13]]) round(a, 0.3, b, 0.14); });
  thing(); lathe(-5.65, 0, -2.6, [[0.2, 0], [0.27, 0.42], [0.285, 0.44], [0.255, 0.43], [0.2, 0.2]], K.wicker, '#c9924e', 20); for (let i = 0; i < 7; i++) { const a = i * 0.9; stick(-5.65 + cos(a) * 0.12, 0.3, -2.6 + sin(a) * 0.12, cos(a) * 0.3, sin(a) * 0.3, 0.52 + (i % 3) * 0.06); }

  // ───── 뒷벽: 진열장·계산대, 문, 가게 창 ─────
  windowAt('b', 1.2, 2.6, 4, 0, false);
  onWall('b', room, () => { // x = 벽을 보고 오른쪽 = -x 쪽
    shell();
    const F = (w, h, d, x, y, z, c = WOOD) => box(w, h, d, x, y, z, K.wood, c, { skip: 'z-' });
    F(1.35, 2.5, 0.1, -3.6, 1.25, 0.13, DARK); box(1.1, 2.32, 0.06, -3.6, 1.17, 0.18, K.paint, '#2f6b4a', { skip: 'z-' });
    add({ kind: K.view, color: '#fff6e6', glow: 1.5, view: 1.0, emit: true, su: 0.78, sv: 1.3, dens: 0.4, P: (u, v) => [-3.6 + (u - 0.5) * 0.78, 0.8 + v * 1.3, 0.215] }); box(0.045, 1.3, 0.03, -3.6, 1.45, 0.225, K.paint, '#2f6b4a', { skip: 'z-' }); box(0.78, 0.045, 0.03, -3.6, 1.55, 0.225, K.paint, '#2f6b4a', { skip: 'z-' });
    blob(-3.14, 1.1, 0.25, 0.035, 0.035, 0.035, K.paint, '#d0a94e');
    box(2.5, 0.56, 0.05, 1.2, 3.02, 0.14, K.wood, DARK, { skip: 'z-' }); // 간판 틀
    // 진열장
    thing();
    const cx = 1.2, z = 1.4;
    box(4.2, 0.86, 0.8, cx, 0.43, z, K.wood, '#a86f40', { skip: 'y- y+' }); for (let i = 0; i < 6; i++) box(0.6, 0.6, 0.025, cx - 1.72 + i * 0.69, 0.47, z + 0.41, K.wood, '#b98050', { skip: 'z-' });
    box(4.3, 0.07, 0.9, cx, 0.895, z, K.wood, '#d0a56c'); box(4.1, 0.03, 0.6, cx, 1.2, z - 0.03, K.wood, '#c08a55');
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.05, 0.6, 0.05, cx + a * 2.04, 1.23, z + b * 0.33, K.wood, WOOD, { skip: 'y- y+' });
    box(4.2, 0.06, 0.78, cx, 1.55, z, K.wood, '#b67d49');
    for (let i = 0; i < 9; i++) { const x = cx - 1.76 + i * 0.44, k = i % 4, y = 0.93, y2 = 1.215; if (k === 0) loaf(x, y, z + 0.1); else if (k === 1) crois(x, y, z + 0.1); else if (k === 2) round(x, y, z + 0.1, 0.12); else { lathe(x, y, z + 0.1, [[0.13, 0], [0.13, 0.12], [0.125, 0.13], [0.01, 0.13]], K.wall, '#fbf0dc', 18); for (let q = 0; q < 6; q++) blob(x + cos(q * 1.047) * 0.085, y + 0.145, z + 0.1 + sin(q * 1.047) * 0.085, 0.024, 0.024, 0.024, K.paint, '#d0383c', { n: 7, m: 4 }); }
      if (i % 2) crois(x, y2, z + 0.05, 0.4); else { const c = ['#f2a0bd', '#7a4a2a', '#f7ead2'][(i / 2) % 3 | 0]; for (const s of [-0.09, 0.09]) { add({ kind: K.wall, color: '#d29a50', nu: 12, nv: 6, smooth: true, su: 0.4, sv: 0.16, P: (u, v) => { const a = u * 2 * PI, q = v * 2 * PI, r = 0.05 + cos(q) * 0.028; return [x + s + cos(a) * r, y2 + 0.03 + sin(q) * 0.028, z + 0.05 - sin(a) * r]; } }); add({ kind: K.paint, color: c, nu: 12, nv: 3, smooth: true, su: 0.4, sv: 0.08, P: (u, v) => { const a = u * 2 * PI, q = 0.25 + v * 2.6, r = 0.05 + cos(q) * 0.031; return [x + s + cos(a) * r, y2 + 0.031 + sin(q) * 0.031, z + 0.05 - sin(a) * r]; } }); } } }
    // 계산기·종
    at(cx - 1.5, 1.58, z, 0, () => { box(0.44, 0.17, 0.38, 0, 0.085, 0, K.paint, '#c9b083', { skip: 'y-' }); box(0.34, 0.2, 0.05, 0, 0.27, -0.06, K.paint, '#36424c', { rx: -0.3 }); });
    lathe(cx - 0.95, 1.58, z + 0.2, [[0.065, 0], [0.065, 0.015], [0.055, 0.02], [0.045, 0.05], [0.008, 0.065], [0.008, 0.08]], K.paint, '#d9b04a', 14);
    basket(cx + 1.5, 1.58, z, 0.6, 0.4, 0.16); for (const q of [-0.15, 0.02, 0.17]) long(cx + 1.5 + q, 1.69, z, 0.16, 0.07, 1.35);
  });
  return out;
}
