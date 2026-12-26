// 🏖️ 해변 모양 목록 (docs/dev/graphics/beach.md). 목표 그림 ref/graphics/beach-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs beach
// 바다·하늘·배·부표·갈매기는 여기 없음 (움직이는 것 → src/arena-beach.js)
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, min, max, floor } = Math;
export const room = {
  id: 'beach', W: 16, D: 20, H: 12, floor: 'beach', floorTint: '#d9bb8a', flat: [150, 150, 150], bright: 1.0, floorGloss: 0.05, parts,
  sun: { dir: [-5, 10, 3], color: [1.36, 1.24, 1.03], soft: 0.022 },
  sky: (y) => (y > 0 ? [0.44 - 0.10 * y, 0.55 - 0.06 * y, 0.70] : [0.40, 0.36, 0.28]), // 푸른 하늘빛 · 아래는 모래에서 튄 빛
};
const WOOD = '#b98350', DARK = '#8d5f38', WHITE = '#f6f3ec', RED = '#d6353a', SAND = '#dcb87e';
export const TOWER = [-2.5, -22], SHOP = [2.0, 21];

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate } = createKit(), { W, D } = room;
  let sd = 77; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  // ───── 모래: 가운데(촘촘) + 둘레 + 먼 곳. 모두 같은 바닥 무늬라 이음매가 안 보임 ─────
  const sand = (x0, x1, z0, z1, dens) => add({ kind: K.wall, color: '#ffffff', floor: true, su: x1 - x0, sv: z1 - z0, dens, P: (u, v) => [x0 + u * (x1 - x0), 0, z1 - v * (z1 - z0)] });
  const X = W / 2, Z = D / 2;
  sand(-X, X, -Z, Z, 1.45);
  sand(X, 26, -34, 34, 0.5); sand(-X, X, -34, -Z, 0.5); sand(-X, X, Z, 34, 0.5);
  sand(-13, -X, -34, 34, 0.12);
  sand(26, 390, -200, 200, 0.012); sand(-13, 26, -200, -34, 0.05); sand(-13, 26, 34, 200, 0.05);

  // ───── 파라솔 ─────
  const parasol = (x, z, c1, c2, lean = 0.07) => {
    thing();
    const R = 1.3, sk = (p) => [x + p[0] + p[1] * lean, p[1], z + p[2]];
    rod(sk([0, 0, 0]), sk([0, 2.5, 0]), 0.03, K.paint, WHITE, 10);
    for (const low of [0, 1]) for (let i = 0; i < 8; i++) add({ // 위·아래 두 겹 (아래에서 올려다봐도 그늘진 천)
      kind: K.cloth, color: i % 2 ? c1 : c2, nu: 3, nv: 4, smooth: true, su: 0.95, sv: 1.3, dens: low ? 0.6 : 1, flip: !!low,
      P: (u, v) => { const q = (i + u) / 8 * 2 * PI, sag = sin(u * PI) * v * v, r = v * R * (1 - sag * 0.055); return sk([cos(q) * r, 2.5 - 0.5 * v ** 1.35 - sag * 0.03 - low * 0.018, sin(q) * r]); },
    });
    for (let i = 0; i < 8; i++) { const q = i / 8 * 2 * PI; rod(sk([0, 2.12, 0]), sk([cos(q) * 0.62, 2.285, sin(q) * 0.62]), 0.008, K.paint, WHITE, 4); }
    lathe(...sk([0, 2.48, 0]), [[0.045, 0], [0.055, 0.03], [0.03, 0.06], [0.012, 0.13]], K.paint, WHITE, 10);
    lathe(x, 0, z, [[0.2, 0], [0.11, 0.05], [0.03, 0.075]], K.wall, SAND, 12); // 꽂은 자리 모래 둔덕
  };
  parasol(-3.6, -1.6, RED, WHITE);
  parasol(-2.5, -11, '#2fae5c', WHITE);
  parasol(5.5, -14, '#e54f9d', WHITE);
  parasol(3.8, 9, '#2b6cd9', '#ffd35a');

  // ───── 나무 선베드: 줄무늬 천 ─────
  const bed = (x, z, ry, c) => {
    thing();
    at(x, 0, z, ry, () => {
      const prof = [[0.88, 0.33], [0.3, 0.315], [-0.28, 0.33], [-0.42, 0.38], [-0.92, 1.0]], len = [0, 0.58, 1.16, 1.31, 2.11], n = 7;
      for (let i = 0; i < n; i++) add({ kind: K.cloth, color: i % 2 ? WHITE : c, nu: 1, nv: 12, smooth: true, su: 0.09, sv: 2.1, dens: 1.1, P: (u, v) => { // 앞 → 등받이 위
        const d = v * 2.11; let k = 0; while (k < 3 && d > len[k + 1]) k++; const f = (d - len[k]) / (len[k + 1] - len[k]), px = (i + u) / n - 0.5;
        return [px * 0.6, prof[k][1] + (prof[k + 1][1] - prof[k][1]) * f + 0.03 - (1 - 4 * px * px) * 0.03, prof[k][0] + (prof[k + 1][0] - prof[k][0]) * f];
      } });
      const T = (a, b, r = 0.026) => rod(a, b, r, K.wood, WOOD, 7);
      for (const s of [-0.33, 0.33]) {
        box(0.045, 0.065, 1.4, s, 0.33, 0.23, K.wood, WOOD); T([s, 0.32, -0.36], [s, 1.03, -0.94]);
        T([s, 0, 0.72], [s, 0.33, 0.6]); T([s, 0, -0.3], [s, 0.33, -0.16]); T([s * 0.94, 0, -0.82], [s * 0.94, 0.62, -0.6], 0.02); T([s, 0.13, 0.67], [s, 0.13, -0.24], 0.016);
      }
      for (const [y, q] of [[0.33, 0.9], [1.01, -0.925], [0.13, 0.66], [0.1, -0.78]]) T([-0.35, y, q], [0.35, y, q], 0.022);
    });
  };
  bed(-3.0, -2.75, PI / 2 + 0.2, '#2f62bd');
  bed(-3.3, -0.55, PI / 2 - 0.1, '#e9ab2f');
  bed(4.6, 8.0, -PI / 2, RED);

  // ───── 비치볼 (가만히 — 사용자 확정) ─────
  thing();
  { const c = ['#e0453c', WHITE, '#2b64c4', '#f6c63c', WHITE, '#2b9fc4'], tl = 0.5, R = 0.22;
    const B = (q, h) => { const a = cos(q) * cos(h) * R, b = sin(h) * R, d = sin(q) * cos(h) * R; return [-2.4 + a * cos(tl) - b * sin(tl), R + a * sin(tl) + b * cos(tl), 1.3 + d]; };
    for (let i = 0; i < 6; i++) add({ kind: K.paint, color: c[i], nu: 4, nv: 12, smooth: true, su: 0.23, sv: 0.69, dens: 1.6, flip: true, P: (u, v) => B((i + u) / 6 * 2 * PI + 0.5, (max(0.03, min(0.97, v)) - 0.5) * PI) });
    for (const s of [-1, 1]) add({ kind: K.paint, color: WHITE, nu: 10, nv: 1, smooth: true, su: 0.2, sv: 0.05, flip: s > 0, P: (u, v) => { const [x, y, z] = B(u * 2 * PI, s * (PI / 2 - 0.02 - (1 - v) * 0.2)); return [x, y + s * 0.002, z]; } }); }

  // ───── 모래성 + 양동이·삽 ─────
  thing();
  at(2.7, 0, -2.5, 0.12, () => {
    const S = '#d2a869', turret = (x, z, r, h, cone) => {
      lathe(x, 0, z, [[r * 1.18, 0], [r, h], [r * 1.22, h + 0.02], [r * 1.22, h + 0.07], [r * 0.9, h + 0.07], [0.01, h + 0.05]], K.wall, S, 12, { dens: 1.8 });
      for (let i = 0; i < 6; i++) { const q = i / 6 * 2 * PI; box(r * 0.5, 0.05, r * 0.36, x + cos(q) * r * 1.02, h + 0.09, z - sin(q) * r * 1.02, K.wall, S, { ry: q + PI / 2, skip: 'y-' }); }
      if (cone) lathe(x, h + 0.06, z, [[r * 0.8, 0], [0.012, cone]], K.wall, '#d9b174', 10);
    };
    lathe(0, 0, 0, [[0.62, 0], [0.5, 0.035], [0.44, 0.05]], K.wall, SAND, 18);
    box(0.6, 0.3, 0.6, 0, 0.15, 0, K.wall, S, { skip: 'y-', dens: 1.6 });
    for (const [x, z] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) turret(x, z, 0.1, 0.4, 0.17);
    turret(0, -0.02, 0.175, 0.62, 0); turret(-0.13, 0.12, 0.085, 0.47, 0); turret(0.15, 0.1, 0.075, 0.44, 0.13);
    for (const x of [-0.17, -0.06, 0.06, 0.17]) box(0.06, 0.05, 0.06, x, 0.325, 0.27, K.wall, S, { skip: 'y-' });
    add({ kind: K.wall, color: '#8a6638', nu: 8, nv: 1, su: 0.17, sv: 0.2, P: (u, v) => [(u - 0.5) * 0.17, v * (0.1 + 0.085 * sin(u * PI)), 0.303] }); // 문
    for (const x of [-0.05, 0.06]) box(0.03, 0.07, 0.01, x, 0.5, 0.165, K.wall, '#96713f', { skip: 'z-' });
    rod([0, 0.66, -0.02], [0, 0.98, -0.02], 0.007, K.wood, '#5b4a38', 5);
    add({ kind: K.cloth, color: RED, nu: 4, nv: 1, su: 0.16, sv: 0.1, P: (u, v) => [u * 0.17, 0.87 + v * 0.1, -0.02 + sin(u * 5) * 0.014] });
  });
  thing();
  lathe(3.25, 0, -2.05, [[0.09, 0], [0.13, 0.2], [0.142, 0.2], [0.142, 0.222], [0.118, 0.215], [0.08, 0.03], [0.01, 0.03]], K.paint, '#f2c22e', 18, { dens: 1.6 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI, b = (i + 1) / 8 * PI, H = (q) => [3.25 + cos(q) * 0.14, 0.205 + sin(q) * 0.06, -2.05 + sin(q) * 0.13]; rod(H(a), H(b), 0.007, K.paint, WHITE, 5); }

  // ───── 나무 산책길 + 서핑보드 + 아이스박스 ─────
  thing();
  for (let i = 0; i < 34; i++) { const x = 4.75 + i * 0.285; box(0.25, 0.035, 1.05 + (rnd() - 0.5) * 0.12, x, 0.022 + rnd() * 0.004, -4.75 + (rnd() - 0.5) * 0.05, K.wood, ['#b98a5c', '#c4976a', '#a97a4e', '#bd9166'][floor(rnd() * 4)], { skip: 'y-', ry: (rnd() - 0.5) * 0.04, dens: 0.8 }); }
  thing();
  { const L = 1.95, tx = 6.55, tz = -6.35, cs = ['#e2473f', '#f0b83a', '#f5e6b8', '#38b3b0', '#f5e6b8', '#f0b83a', '#e2473f'], n = cs.length;
    for (const s of [1, -1]) cs.forEach((c, i) => add({ kind: K.paint, color: c, nu: 2, nv: 14, smooth: true, su: 0.09, sv: L, dens: 1.2, flip: s < 0, P: (u, v) => {
      const w = 0.27 * max(0.02, 1 - abs(v * 2 - 0.95) ** 3 / 1.16) ** 0.75, k = ((i + u) / n - 0.5) * 2, t = 0.035 * (1 - k * k) * min(1, 6 * (1 - v) + 0.1), y = -0.12 + v * L, lx = k * w, lz = s * t + 0.05 * v * v;
      return [tx + lx * cos(0.25) + lz * sin(0.25) + y * 0.05, y, tz - lx * sin(0.25) + lz * cos(0.25) - y * 0.1];
    } }));
    lathe(tx, 0, tz + 0.02, [[0.4, 0], [0.2, 0.05], [0.06, 0.08]], K.wall, SAND, 12); }
  thing();
  at(7.45, 0, -5.95, -0.15, () => {
    box(0.62, 0.36, 0.4, 0, 0.19, 0, K.paint, '#a98762', { skip: 'y-' }); box(0.66, 0.05, 0.44, 0, 0.385, 0, K.paint, '#f0ebe0'); box(0.62, 0.04, 0.4, 0, 0.43, 0, K.paint, '#f7f3ea', { skip: 'y-' });
    for (const s of [-1, 1]) rod([s * 0.34, 0.25, 0], [s * 0.34, 0.54, 0], 0.012, K.paint, '#e9e4d8', 6); rod([-0.34, 0.54, 0], [0.34, 0.54, 0], 0.014, K.paint, '#e9e4d8', 6);
    box(0.09, 0.07, 0.02, 0, 0.36, 0.222, K.paint, '#7d6245', { skip: 'z-' });
  });

  // ───── 조개·불가사리·조약돌 ─────
  const shell2 = (x, z, r, ry, c) => { thing(); at(x, 0.004, z, ry, () => add({ kind: K.wall, color: c, nu: 14, nv: 3, smooth: false, su: r * 3, sv: r * 1.4, dens: 1.5, P: (u, v) => { const q = (u - 0.5) * 2.5, rr = v * r * (1 + 0.05 * cos(u * 14 * PI)), rib = floor(u * 14 + 0.5) % 2 ? 0.75 : 1; return [sin(q) * rr, r * 0.42 * sin(min(1, v * 1.02) * PI * 0.93 + 0.12) * rib * (1 - 0.45 * abs(u - 0.5) * 2) + 0.004, -cos(q) * rr + r * 0.45]; } })); };
  [[4.9, -3.6, 0.11, 0.4, '#f0c9b4'], [5.75, -3.55, 0.09, -0.7, '#f4e3d2'], [5.3, -2.55, 0.1, 1.9, '#eeb3a8'], [5.5, -1.35, 0.12, 0.8, '#f1bfae'], [4.35, -4.0, 0.08, 2.8, '#e8c6a8'], [5.1, -6.4, 0.1, 1.2, '#f3ddcc'], [4.0, -7.4, 0.09, 0.2, '#efc4b4'],
    [-4.7, 2.7, 0.1, 2.2, '#f3dcc8'], [-5.2, -4.3, 0.11, -0.4, '#efbfae'], [-4.6, 5.6, 0.09, 1.1, '#f4e3d2'], [3.9, 4.9, 0.08, -1.2, '#efc4b4'], [8.2, -5.7, 0.09, 0.6, '#f0d3c0']].forEach((q) => shell2(...q));
  const star = (x, z, r, ry, c) => { thing(); at(x, 0, z, ry, () => add({ kind: K.wall, color: c, nu: 10, nv: 2, su: r * 5, sv: r, dens: 1.5, flip: true, P: (u, v) => { const i = u * 10, k = i % 2; const e = 1 - abs(k - 1), w = floor(i) % 2 ? k - floor(k) : 1 - (i - floor(i)); const rr = v * r * (0.4 + 0.6 * abs(2 * (i / 2 - floor(i / 2)) - 1)), q = u * 2 * PI; return [cos(q) * rr, 0.035 * (1 - v) + 0.004, -sin(q) * rr]; } })); };
  star(-4.5, 1.9, 0.14, 0.3, '#e58a4c'); star(4.6, -2.95, 0.1, 1.1, '#e07a55');
  for (let i = 0; i < 9; i++) { const z = -9 + i * 2.3 + rnd(), x = -6.1 + rnd() * 0.7, r = 0.04 + rnd() * 0.06; thing(); blob(x, r * 0.2, z, r, r * 0.55, r * 0.8, K.wall, ['#b9ad9c', '#cdbfa9', '#9f9a90'][i % 3], { n: 8, m: 5, turn: rnd() * 3 }); }

  // ───── 야자수 ─────
  // 잎 하나 = 톱니 모양 띠 하나: 가운데 줄기에서 작은 잎이 양옆 앞쪽으로 비스듬히 (n = 작은 잎 쌍)
  const frond = (o, q, L, lift, n, c, dens) => {
    const N = n * 2, rib = (k) => { const s = L * (k - 0.10 * k * k * k); return [s, (0.55 + lift) * sin(k * PI * 0.75) * L * 0.36 - k * k * L * 0.44]; }, cq = cos(q), sq = sin(q);
    const row = (j, s) => { const k = j / N, tip = j % 2, a = rib(k), full = 0.24 * L * sin(min(1, 0.16 + k * 0.92) * PI) ** 0.7 + 0.03, w = abs(s) * (tip ? full : full * 0.26), f = tip ? abs(s) * L * 0.075 : 0; return [a[0] + f, a[1] - w * 0.55 + (1 - abs(s)) * 0.01, Math.sign(s) * w]; };
    add({ kind: K.wall, color: c, nu: 2, nv: N, su: L * 0.35, sv: L, dens, flip: false, P: (u, v) => {
      const f = v * N, j = min(N - 1, f | 0), k = f - j, s = u * 2 - 1, A = row(j, s), B = row(j + 1, s), x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k, z = A[2] + (B[2] - A[2]) * k;
      return [o[0] + x * cq - z * sq, o[1] + y, o[2] + x * sq + z * cq];
    } });
  };
  const palm = (x, z, h, near) => {
    thing();
    const lean = (rnd() - 0.5) * 0.9, lz = (rnd() - 0.5) * 0.7, ring = near ? 11 : 7, N = ring * 2, C = (k) => [x + lean * k * k * h * 0.16, h * k, z + lz * k * k * h * 0.16];
    add({ kind: K.wood, color: '#a5774c', nu: near ? 9 : 6, nv: N, smooth: true, su: 1.1, sv: h, dens: near ? 0.35 : 0.12, flip: true, P: (u, v) => { // 마디마디 겹친 줄기
      const f = v * N, j = min(N - 1, f | 0), t = f - j, kk = (i) => (floor(i / 2) + (i % 2 ? 0.93 : 0)) / ring, k = min(1, kk(j) + (kk(j + 1) - kk(j)) * t), r0 = (i) => (0.235 - 0.10 * kk(i)) * (i % 2 ? 1.13 : 0.90) + (i < 1 ? 0.07 : 0), r = r0(j) + (r0(j + 1) - r0(j)) * t, c = C(k), q = u * 2 * PI;
      return [c[0] + cos(q) * r, c[1], c[2] + sin(q) * r];
    } });
    const top = C(1), G = near ? [[9, 0.32, 1, '#4a9c3a'], [8, -0.08, 0.93, '#357f31'], [5, 0.95, 0.6, '#6cb548']] : [[7, 0.3, 1, '#4a9c3a'], [5, -0.1, 0.9, '#357f31'], [3, 0.95, 0.55, '#6cb548']], S = h / 6.2;
    for (const [n, lift, len, c] of G) { const q0 = rnd() * 6; for (let i = 0; i < n; i++) frond([top[0], top[1] - 0.04, top[2]], q0 + i / n * 2 * PI + rnd() * 0.3, 2.65 * len * (0.75 + 0.25 * S) * (0.9 + rnd() * 0.2), lift - rnd() * 0.22, near ? 10 : 6, c, near ? 0.3 : 0.1); }
    if (near) for (let i = 0; i < 3; i++) blob(top[0] + cos(i * 2.1) * 0.17, top[1] - 0.2, top[2] + sin(i * 2.1) * 0.17, 0.13, 0.14, 0.13, K.wall, '#7a5530', { n: 8, m: 5, dens: 0.5 });
  };
  // 목표 그림처럼 오른쪽을 따라 줄지어 (뒤로 갈수록 작게 만든 모양)
  [[7.0, -21.5, 6.0], [7.9, -17.4, 6.1], [9.0, -13.2, 6.4], [12.4, -15.8, 6.6], [11.2, -21, 6], [15.6, -11.8, 6.4], [10.8, -6.6, 6.9], [13.6, -7.6, 7.0], [17.5, -17, 6.8],
    [11.2, 5.8, 6.6], [13.2, 1.5, 6.9], [10.2, 11.2, 6.2], [14.6, 8.4, 6.8], [9.2, 16.2, 6.0], [13.5, 15, 6.6]].forEach(([x, z, h]) => palm(x, z, h, true));
  [[10.5, -25.5, 6.2], [15, -25, 6.5], [19.5, -23, 6.6], [12, -32, 6.4], [17, -34, 6.2], [22, -29, 7], [21, -12, 7], [20, -5, 6.8], [19, 3, 7], [20, 12, 6.8], [9.5, 25, 6.2], [15, 23, 6.6], [12, 32, 6.4], [19, 29, 6.8], [15, -46, 6.6], [22, -52, 6.8], [11, -58, 6.4], [28, -40, 7], [14, 46, 6.6], [22, 54, 6.8]].forEach(([x, z, h]) => palm(x, z, h, false));
  // 야자수 둘레 풀숲
  const bush = (x, z, r) => { thing(); for (let i = 0; i < 11; i++) { const q = i * 2.4 + x, t = 0.35 + (i % 4) * 0.2, L = r * (0.8 + (i % 3) * 0.2), cq = cos(q), sq = sin(q); add({ kind: K.wall, color: ['#6fae4a', '#4f943c', '#8fbf5a'][i % 3], nu: 2, nv: 4, smooth: true, su: 0.2, sv: L, dens: 0.4, P: (u, v) => { const s = (u - 0.5) * 2, w = 0.085 * r * sin(PI * min(0.96, 0.15 + v * 0.85)), d = v * L * t, y = L * (1.3 - t) * sin(v * 1.9) - 0.02; return [x + cq * d - sq * s * w, y - abs(s) * 0.02, z + sq * d + cq * s * w]; } }); } };
  [[9.5, -14.0, 0.7], [11.3, -9.6, 0.8], [11.7, -6.0, 0.75], [14.4, -8.2, 0.9], [14.1, -16.2, 0.8], [16.3, -12.4, 0.9], [18.6, -9, 1.1], [20.4, -15.5, 1.2], [23, -8.5, 1.3], [23.5, -19, 1.3], [12.0, 5.2, 0.8], [14.0, 2.2, 0.9], [15.3, 9.0, 0.9], [10.9, 11.8, 0.7], [18, 6, 1.1]].forEach((q) => bush(...q));

  // 먼 풀 언덕: 오른쪽 지평선이 휑하지 않게 (둥근 덤불이 낮게 이어짐)
  for (let i = 0; i < 40; i++) {
    const z = -118 + i * 6 + (rnd() - 0.5) * 4, x = 40 + rnd() * 16 + abs(z) * 0.12, r = 3.2 + rnd() * 3.4; if (i % 3 === 0) thing();
    blob(x, -0.3, z, r, 1.0 + rnd() * 1.3, r * 0.8, K.wall, ['#5f9a45', '#4c8a3c', '#78ab55', '#3f7c38'][floor(rnd() * 4)], { n: 9, m: 6, turn: rnd() * 3, dens: 0.05 });
  }

  // ───── 인명구조 망루 (A팀 쪽 끝) ─────
  thing();
  at(TOWER[0], 0, TOWER[1], 0, () => {
    const Q = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [a, b] of Q) rod([a * 1.0, 0, b * 1.0], [a * 0.82, 2.45, b * 0.82], 0.08, K.paint, WHITE, 8);
    for (const b of [-1, 1]) for (const y of [0.9, 1.75]) { const q = 1 - y * 0.073; rod([-q, y, b * q], [q, y, b * q], 0.04, K.paint, WHITE, 6); rod([b * q, y, -q], [b * q, y, q], 0.04, K.paint, WHITE, 6); }
    box(2.15, 0.12, 2.15, 0, 2.46, 0, K.paint, WHITE);
    box(2.0, 0.72, 0.07, 0, 2.95, 0.98, K.paint, RED); for (const s of [-1, 1]) box(0.07, 0.72, 1.9, s * 0.98, 2.95, 0, K.paint, RED); box(2.0, 0.72, 0.07, 0, 2.95, -0.98, K.paint, RED);
    for (const s of [-1, 1]) { box(2.12, 0.07, 0.12, 0, 3.34, s * 0.98, K.paint, WHITE); box(0.12, 0.07, 2.12, s * 0.98, 3.34, 0, K.paint, WHITE); }
    for (const [a, b] of Q) box(0.1, 1.45, 0.1, a * 0.95, 3.2, b * 0.95, K.paint, WHITE, { skip: 'y-' });
    lathe(0, 3.88, 0, [[1.75, 0], [0.9, 0.42], [0.06, 0.8]], K.paint, RED, 4, { P: (u, v) => { const i = floor(min(3.999, u * 4)), f = u * 4 - i, c = [[1, 1], [1, -1], [-1, -1], [-1, 1]], A = c[i], B = c[(i + 1) % 4], r = 1.32 * (1 - v) + 0.02; return [(A[0] + (B[0] - A[0]) * f) * r, 3.88 + v * 0.85, (A[1] + (B[1] - A[1]) * f) * r]; } });
    plate(2.64, 2.64, 0, 0, 0, K.paint, WHITE, { P: (u, v) => [(u - 0.5) * 2.64, 3.88, (v - 0.5) * 2.64] });
    blob(0, 4.76, 0, 0.09, 0.09, 0.09, K.paint, WHITE, { n: 8, m: 6 });
    for (const s of [-1, 1]) rod([s * 0.3 - 0.35, 0, 1.75], [s * 0.3 - 0.35, 2.75, 1.05], 0.035, K.paint, WHITE, 6); // 사다리
    for (let i = 1; i < 9; i++) { const k = i / 9.4; rod([-0.65, k * 2.75, 1.75 - 0.7 * k], [-0.05, k * 2.75, 1.75 - 0.7 * k], 0.025, K.paint, WHITE, 6); }
    for (let i = 0; i < 12; i++) add({ kind: K.paint, color: i % 3 ? RED : WHITE, nu: 2, nv: 8, smooth: true, su: 0.18, sv: 0.5, P: (u, v) => { const q = (i + u) / 12 * 2 * PI, w = v * 2 * PI, r = 0.33 + cos(w) * 0.085; return [0.62 + cos(q) * r, 1.72 + sin(q) * r, 1.05 + sin(w) * 0.085]; } }); // 구명 튜브
  });

  // ───── 해변 매점 (B팀 쪽 끝, 탁구대를 봄) ─────
  thing();
  at(SHOP[0], 0, SHOP[1], PI, () => {
    box(5, 1.0, 3, 0, 0.5, 0, K.wood, '#c8955f', { skip: 'y-' }); box(5, 1.5, 0.1, 0, 1.75, -1.45, K.wood, '#c8955f'); for (const s of [-1, 1]) box(0.1, 1.5, 2.9, s * 2.45, 1.75, 0.05, K.wood, '#bb8752');
    for (const s of [-1, 1]) box(0.6, 1.5, 0.1, s * 2.2, 1.75, 1.45, K.wood, '#c8955f'); box(5, 0.3, 0.1, 0, 2.35, 1.45, K.wood, '#bb8752');
    box(4.1, 0.09, 0.75, 0, 1.03, 1.62, K.wood, DARK); for (let i = 0; i < 9; i++) box(0.04, 0.98, 0.02, -2.2 + i * 0.55, 0.5, 1.505, K.wood, '#a87446', { skip: 'z- y-' });
    box(3.6, 0.05, 0.3, 0, 1.75, -1.2, K.wood, DARK); for (let i = 0; i < 9; i++) lathe(-1.5 + i * 0.37, 1.775, -1.2, [[0.06, 0], [0.065, 0.16], [0.025, 0.22], [0.025, 0.28]], K.paint, ['#e2574c', '#f0b83a', '#3fa7a0', '#5a86d0'][i % 4], 8);
    for (let i = 0; i < 10; i++) add({ kind: K.cloth, color: i % 2 ? WHITE : RED, nu: 2, nv: 3, smooth: true, su: 0.55, sv: 1.3, P: (u, v) => [-2.7 + (i + u) * 0.54, 2.62 - v * 0.42 - v * v * 0.06 - sin(u * PI) * v * 0.04, 1.4 + v * 1.15] }); // 차양
    lathe(0, 0, 0, [[1, 0], [1, 1]], K.wood, '#dba94c', 4, { nu: 4, nv: 3, smooth: false, su: 12, sv: 2, P: (u, v) => { const i = floor(min(3.999, u * 4)), f = u * 4 - i, c = [[1, 1], [1, -1], [-1, -1], [-1, 1]], A = c[i], B = c[(i + 1) % 4], r = 1 - v * 0.93; return [(A[0] + (B[0] - A[0]) * f) * 2.95 * r, 2.62 + v * 1.25, (A[1] + (B[1] - A[1]) * f) * 1.95 * r]; } });
    box(3.4, 0.86, 0.08, 0, 3.12, 1.55, K.wood, WOOD, {}); // 간판 틀
    [[-1.2, '#7dd3fc'], [-0.4, '#ffd84a'], [0.4, '#f9a8d4'], [1.2, '#b9a0f0']].forEach(([x, c]) => { lathe(x, 1.075, 1.72, [[0.05, 0], [0.09, 0.16], [0.095, 0.17], [0.01, 0.16]], K.paint, WHITE, 12); blob(x, 1.27, 1.72, 0.085, 0.09, 0.085, K.wall, c, { n: 10, m: 6 }); });
  });
  return out;
}
