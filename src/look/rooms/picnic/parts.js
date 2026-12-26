// 🧺 소풍길 가까운 물건 목록 (docs/dev/graphics/picnic.md). 목표 그림 ref/graphics/picnic-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs picnic 0.6
// 땅은 첫 조각(가운데 W×D의 그늘만 씀) — 잔디·모래·강·길·돗자리 무늬는 ground.js가 한 장으로 그림
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, sign } = Math;
export const SUN = [-5, 9, 3]; // 해 방향 (구운 그늘 = 선수 그림자 = 꽃·나무 그늘이 모두 같은 쪽)
export const ROAD_X = 12; // 시골길 가운데
export const MAT = { x: -2.75, z: 0.15, w: 1.7, d: 2.3 }; // 돗자리
// 강물·모래 둑의 구불구불한 가장자리 (ground.js의 GLSL과 같은 식)
export const riverR = (z) => -9.1 + 0.35 * sin(z * 0.31) + 0.2 * sin(z * 0.83 + 1);
export const sandR = (z) => -6.7 + 0.3 * sin(z * 0.27 + 2) + 0.18 * sin(z * 0.9);
export const riverL = (z) => -22 - 0.5 * sin(z * 0.23);
const WOOD = '#8a5a34', FENCE = '#94643c';

export const room = {
  id: 'picnic', W: 27, D: 32, H: 12, floorTint: '#6f9440', flat: [161, 161, 161], bright: 1, reflect: false, parts,
  sun: { dir: SUN, color: [2.7, 2.4, 1.8], soft: 0.022 },
  sky: (y) => (y < 0 ? [0.42, 0.55, 0.24] : [0.98 - 0.5 * y, 1.08 - 0.34 * y, 1.18 - 0.08 * y]),
};

function parts() {
  const { out, add, at, thing, box, rod, lathe, blob } = createKit(), { W, D } = room;
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  add({ kind: K.wall, color: '#ffffff', floor: true, su: W, sv: D, dens: 1.25, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });

  // ───── 깃발 줄 기둥 + 줄 (깃발은 펄럭여서 arena-picnic.js) ─────
  for (const z of [-7, 7]) {
    for (const s of [-1, 1]) {
      thing(); const x = 0.5 + s * 5.5;
      rod([x, -0.05, z], [x, 3.6, z], 0.085, K.wood, WOOD, 10, 0.065);
      blob(x, 3.62, z, 0.09, 0.07, 0.09, K.wood, '#a06c40', { n: 10, m: 6 });
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + rnd() * 0.5; blob(x + cos(a) * 0.16, 0.03, z + sin(a) * 0.16, 0.08, 0.06, 0.07, K.wall, '#a8a59b', { n: 8, m: 5, turn: a }); } // 밑동 받침돌
    }
    thing();
    const y = (t) => 3.6 - 0.6 * (1 - t * t);
    for (let i = 0; i < 14; i++) { const a = -1 + i / 7, b = a + 1 / 7; rod([0.5 + a * 5.5, y(a), z], [0.5 + b * 5.5, y(b), z], 0.014, K.cloth, '#f3efe2', 5, 0.014, { dens: 0.3 }); }
  }

  // ───── 바구니 ─────
  thing();
  at(-3.3, 0.012, -0.6, 0.3, () => {
    const pr = (u) => { const q = u * 2 * PI, k = abs(cos(q)), s = abs(sin(q)), r = 1 / Math.pow(k ** 6 + s ** 6, 1 / 6); return [cos(q) * r, sin(q) * r]; };
    const ring = (w, d, y, h, k0, k1, color, bulge = 0, o = {}) => add({ kind: K.wicker, color, nu: 24, nv: bulge ? 4 : 1, smooth: true, su: 2 * (w + d), sv: Math.max(h, 0.05), dens: 1.6, P: (u, v) => { const [a, b] = pr(u), k = k0 + (k1 - k0) * v + bulge * sin(v * PI); return [(a * w / 2) * k, y + v * h, (-b * d / 2) * k]; }, ...o });
    ring(0.54, 0.38, 0, 0.27, 0.88, 1, '#c58b4a');
    ring(0.54, 0.38, 0.24, 0.045, 1, 1, '#a8713a', 0.05);
    for (const s of [-1, 1]) add({ kind: K.wicker, color: '#b97f40', nu: 1, nv: 6, su: 0.26, sv: 0.4, dens: 1.6, P: (u, v) => { const x = s * v * 0.27, z = (0.5 - u) * s * 0.36; return [x, 0.285 + 0.05 * (1 - v * v), z]; } }); // 양쪽으로 여는 뚜껑
    add({ kind: K.cloth, color: '#e0504c', nu: 6, nv: 6, su: 0.2, sv: 0.42, dens: 1.6, P: (u, v) => { const z = (0.5 - v) * 0.44, e = Math.max(0, abs(z) - 0.17); return [0.12 + (u - 0.5) * 0.17, 0.345 - 0.014 * abs(sin(u * 9)) - e * 1.7 - 0.012 * (u - 0.2), z]; } }); // 빨간 천
    let p = null; for (let i = 0; i <= 14; i++) { const a = (i / 14) * PI, q = [cos(a) * 0.25, 0.27 + sin(a) * 0.27, 0]; if (p) rod(p, q, 0.017, K.wicker, '#a8713a', 6, 0.017, { dens: 0.8 }); p = q; }
  });

  // ───── 도시락 (김밥 + 달걀말이 + 방울토마토) ─────
  thing();
  const disc = (x, y, z, r, color, n = 12) => add({ kind: K.wall, color, nu: n, nv: 1, su: r * 2, sv: r * 2, P: (u, v) => { const a = u * 2 * PI; return [x + cos(a) * r * (1 - v), y, z - sin(a) * r * (1 - v)]; } });
  at(-2.55, 0.012, 0.75, -0.2, () => {
    box(0.44, 0.075, 0.32, 0, 0.038, 0, K.paint, '#3d6fb8', { skip: 'y- y+', dens: 1.6 });
    box(0.39, 0.02, 0.27, 0, 0.055, 0, K.wall, '#f4f1ea', { skip: 'y- x- x+ z- z+', dens: 1.6 });
    for (const [w, d, x, z] of [[0.44, 0.025, 0, 0.1475], [0.44, 0.025, 0, -0.1475], [0.025, 0.27, 0.2075, 0], [0.025, 0.27, -0.2075, 0]]) box(w, 0.012, d, x, 0.075, z, K.paint, '#5b8bd0', { skip: 'y-' });
    const F = ['#f2a20c', '#3f8f4a', '#e0333c', '#ffd84a'];
    for (let i = 0; i < 8; i++) { const x = -0.14 + (i % 4) * 0.076, z = -0.07 + ((i / 4) | 0) * 0.082; rod([x, 0.06, z], [x, 0.105, z], 0.035, K.wall, '#1f2a22', 12); disc(x, 0.105, z, 0.035, '#1f2a22'); disc(x, 0.107, z, 0.029, '#fbfaf5'); disc(x, 0.109, z, 0.012, F[i % 4], 6); }
    for (let i = 0; i < 3; i++) box(0.045, 0.045, 0.075, 0.04 + i * 0.052, 0.088, 0.095, K.wall, i % 2 ? '#ffd24a' : '#f7c23a', { skip: 'y-' });
    for (const [x, z] of [[-0.14, 0.095], [-0.085, 0.1], [-0.035, 0.092]]) blob(x, 0.088, z, 0.026, 0.026, 0.026, K.paint, '#dc3a30', { n: 8, m: 6 });
  });

  // ───── 보온병 + 사과 ─────
  thing(); lathe(-3.25, 0.012, 0.85, [[0.06, 0], [0.063, 0.02], [0.063, 0.21], [0.052, 0.235], [0.052, 0.25]], K.paint, '#3f9d94', 16, { dens: 1.5 });
  lathe(-3.25, 0.262, 0.85, [[0.054, 0], [0.056, 0.06], [0.046, 0.075], [0.001, 0.077]], K.paint, '#e9e4d8', 16, { dens: 1.5 });
  for (const [x, z] of [[-3.0, 0.45], [-3.1, 0.55]]) {
    thing(); blob(x, 0.062, z, 0.054, 0.05, 0.054, K.paint, '#d23a30', { n: 12, m: 8, dens: 1.6 }); rod([x, 0.1, z], [x + 0.012, 0.135, z], 0.005, K.wood, '#5d3d22', 5);
  }

  // ───── 나무 조각배 (강가에 떠 있음) ─────
  thing();
  at(-11.1, 0.0, -1.6, 0.95, () => {
    const L = 1.55, w = (s) => 0.56 * Math.pow(Math.max(0, 1 - abs(s) ** 2.6), 0.62), top = (s) => 0.36 + 0.17 * s * s, bot = (s) => -0.07 + 0.2 * s ** 4;
    const hull = (k, lift) => (u, v) => { const s = (u * 2 - 1) * k, t = v * 2 - 1, y0 = bot(s) + lift; return [s * L, y0 + (top(s) - y0) * abs(t) ** 2.4, sign(t) * abs(t) ** 0.8 * w(s) * k]; };
    // 널빤지 5장씩: 색을 번갈아
    const N = 10, C = ['#a5683a', '#96592f', '#ac7040', '#9a5f34', '#8d532c'];
    for (let i = 0; i < N; i++) { const a = i / N, P = hull(1, 0), Q = hull(0.93, 0.14), c = C[i < 5 ? i : 9 - i]; add({ kind: K.wood, color: c, nu: 22, nv: 2, smooth: true, su: 3.1, sv: 0.18, P: (u, v) => P(u, a + v / N) }); add({ kind: K.wood, color: '#b98352', nu: 22, nv: 2, smooth: true, flip: true, su: 3.1, sv: 0.18, dens: 0.8, P: (u, v) => Q(u, a + v / N) }); }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const f = (q) => [q * L, top(q) + 0.005, s * w(q) * 0.97]; rod(f(-0.995 + i * 0.1658), f(-0.995 + (i + 1) * 0.1658), 0.032, K.wood, '#c08a55', 6, 0.032, { dens: 0.7 }); } // 뱃전 테
    for (const x of [-0.62, 0.5]) box(0.24, 0.035, 0.96, x, 0.27, 0, K.wood, '#c6925c', {});
    for (const [a, b] of [[[0.75, 0.33, -0.1], [-1.05, 0.5, 0.86]], [[0.95, 0.36, 0.12], [-0.7, 0.47, -0.4]]]) {
      rod(a, b, 0.022, K.wood, '#d0a06a', 7); const dx = a[0] - b[0], dz = a[2] - b[2]; box(0.42, 0.022, 0.13, b[0] - dx * 0.09, b[1] - 0.0 + (b[1] - a[1]) * 0.09, b[2] - dz * 0.09, K.wood, '#d0a06a', { ry: Math.atan2(-dz, dx) });
    }
  });

  // ───── 강가 조약돌 ─────
  const S = ['#a9a69c', '#9a9890', '#b5afa1', '#8f8e88'];
  for (let i = 0; i < 46; i++) {
    const z = -15 + rnd() * 30, wet = i % 2, x = wet ? riverR(z) + (rnd() - 0.4) * 0.5 : sandR(z) - rnd() * 1.6, r = 0.09 + rnd() ** 2 * 0.3;
    if (abs(z + 1.6) < 2 && x < -8.6) continue; // 배 자리
    thing(); blob(x, r * 0.22, z, r * (1 + rnd() * 0.4), r * 0.62, r, K.wall, S[(rnd() * 4) | 0], { n: 11, m: 7, turn: rnd() * 3 });
  }
  for (let i = 0; i < 22; i++) { const z = -34 + rnd() * 50, r = 0.25 + rnd() * 0.45; thing(); blob(riverL(z) - 0.2 - rnd() * 0.9, r * 0.2, z, r * 1.3, r * 0.65, r, K.wall, S[(rnd() * 4) | 0], { n: 10, m: 6, turn: rnd() * 3, dens: 0.4 }); } // 강 건너

  // ───── 시골길 나무 울타리 ─────
  for (const [x, z0, z1, dens] of [[ROAD_X - 3.65, -55, 55, 0.6], [ROAD_X + 3.7, -55, 55, 0.35]]) for (let z = z0; z < z1; z += 2.4) {
    thing(); const h = 0.86 + rnd() * 0.08;
    box(0.13, h, 0.13, x, h / 2, z, K.wood, FENCE, { skip: 'y-', dens, ry: (rnd() - 0.5) * 0.2 });
    for (const y of [0.4, 0.7]) box(0.05, 0.11, 2.42, x - 0.02, y + (rnd() - 0.5) * 0.03, z + 1.2, K.wood, rnd() < 0.5 ? '#a57247' : '#99683f', { skip: 'z- z+', dens, rx: (rnd() - 0.5) * 0.018 });
  }
  return out;
}
