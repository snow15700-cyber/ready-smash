// 🌇 퇴근길(사내 탁구장) 모양 목록 (docs/dev/graphics/evening.md). 목표 그림 ref/graphics/evening-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs evening
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, hypot, max, min, sign } = Math;
// 해 = 왼쪽 통유리 창에서 낮게 (18시 직전). 창틀 그림자가 바닥에 길게 짐
export const room = {
  id: 'evening', W: 13.5, D: 18, H: 3.6, floor: 'evening', floorTint: '#c07c42', flat: [104, 90, 72], bright: 0.93, floorGloss: 0.075, parts,
  sun: { dir: [12, -4.2, 3].map((v) => -v), color: [4.5, 2.95, 1.5], soft: 0.012 },
};
const WOOD = '#8a5532', DARK = '#6a4128', WALL = '#f5ebdc', FRAME = '#3b3530';
export const TABLE = [-2.55, 0.55], PERCH = [-2.45, -0.75]; // 햄스터 찻잔 탁자 · 앵무새 횃대 자리 (arena-evening.js가 동물을 올려놓음)

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate, onWall } = createKit(), { W, D, H } = room;
  // 모서리가 둥근 상자 (소파·쿠션·정수기): 바닥 y에서 위로 h. r = 둥근 정도, puff = 가운데가 부푼 정도
  const soft = (w, h, d, x, y, z, kind, color, { r = 0.06, puff = 0, rx = 0, ry = 0, dens = 1.6 } = {}) => {
    const half = [w / 2, h / 2, d / 2], in3 = half.map((q) => max(0.001, q - r)), c = cos(rx), s = sin(rx), cy = cos(ry), sy = sin(ry);
    const node = (t, a) => { const b = r / half[a] , q = t * 2 - 1, m = Math.abs(q); return sign(q) * (m < 0.6 ? (m / 0.6) * (1 - b) : 1 - b + ((m - 0.6) / 0.4) * b); }; // 가장자리 칸은 둥근 곳에
    // 면마다: 가로축 a, 세로축 b, 바라보는 축 n (±)
    for (const [a, as, b, bs, n, ns] of [[0, 1, 1, 1, 2, 1], [0, -1, 1, 1, 2, -1], [2, -1, 1, 1, 0, 1], [2, 1, 1, 1, 0, -1], [0, 1, 2, -1, 1, 1], [0, 1, 2, 1, 1, -1]])
      add({ kind, color, nu: 10, nv: 10, smooth: true, su: half[a] * 2, sv: half[b] * 2, dens, P: (u, v) => {
        const p = [0, 0, 0]; p[a] = as * node(u, a) * half[a]; p[b] = bs * node(v, b) * half[b]; p[n] = ns * half[n];
        const k = p.map((q, i) => max(-in3[i], min(in3[i], q))), e = p.map((q, i) => q - k[i]), l = hypot(...e) || 1;
        const o = k.map((q, i) => q + (e[i] / l) * r), f = puff * (1 - (p[0] / half[0]) ** 2) * (1 - (p[n === 1 ? 2 : 1] / half[n === 1 ? 2 : 1]) ** 2);
        if (n !== 0) o[n] += ns * f;
        const Y = o[1] * c - o[2] * s, Z = o[1] * s + o[2] * c;
        return [x + o[0] * cy + Z * sy, y + h / 2 + Y, z - o[0] * sy + Z * cy];
      } });
  };

  // ───── 방 ─────
  add({ kind: K.wood, color: '#ffffff', floor: true, su: W, sv: D, dens: 2.6, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });
  for (const side of ['f', 'b', 'r']) onWall(side, room, () => {
    const L = side === 'r' ? D : W;
    add({ kind: K.wall, color: WALL, su: L, sv: H, dens: 1.3, P: (u, v) => [(u - 0.5) * L, v * H, 0.1] });
    box(L, 0.15, 0.04, 0, 0.075, 0.12, K.wood, WOOD, { skip: 'z- y- x- x+' }); // 걸레받이
  });
  add({ kind: K.wall, color: '#eee7dc', su: W, sv: D, dens: 1.1, P: (u, v) => [(u - 0.5) * W, H, (v - 0.5) * D] });
  // 천장 등 (퇴근 직전이라 꺼 둠)
  for (const x of [-3, 1, 5]) for (const z of [-6, -2, 2, 6]) {
    box(1.3, 0.09, 0.68, x, H - 0.045, z, K.paint, '#efe3d0', { skip: 'y+' });
    add({ kind: K.wall, color: '#fff4e2', su: 1.16, sv: 0.54, P: (u, v) => [x + (u - 0.5) * 1.16, H - 0.094, z + (v - 0.5) * 0.54] });
  }

  // 방 전체에 고르게 도는 옅은 빛 (노을 반대쪽 하늘빛 — 그늘이 새까맣지 않게). 화면엔 안 그림
  add({ kind: K.lamp, color: '#e8e4e0', glow: 0.85, view: 0.5, env: true, ghost: true, nu: 4, nv: 4, su: W, sv: D, dens: 0.1, P: (u, v) => [(u - 0.5) * W * 0.7, H - 0.12, (v - 0.5) * D * 0.76] });

  // ───── 통유리 창 (왼쪽 벽 전체) ─────
  onWall('l', room, () => {
    // 창에서 드는 빛: 굽기와 바닥 반사에만 씀 (env = 화면엔 안 그림, 창밖 거리는 arena-evening.js가 진짜로 지음)
    for (const [y0, y1, c, glow, view] of [[0.1, 1.15, '#e8c4a4', 0.9, 0.85], [1.15, 2.4, '#ecc8ac', 1.1, 1.0], [2.4, 3.5, '#ffd9b4', 1.7, 1.4]])
      add({ kind: K.lamp, color: c, glow, view, emit: true, pane: true, env: true, nu: 6, su: D, sv: y1 - y0, dens: 0.1, P: (u, v) => [(u - 0.5) * D, y0 + v * (y1 - y0), -0.1] });
    const F = (w, h, d, x, y, z, o = {}) => box(w, h, d, x, y, z, K.paint, FRAME, { dens: 0.8, ...o });
    for (let i = 0; i <= 10; i++) F(0.12, H, 0.12, -D / 2 + i * 1.8, H / 2, 0.03, { skip: 'y- y+' });
    F(D, 0.1, 0.13, 0, 2.75, 0.03, { skip: 'x- x+' }); F(D, 0.17, 0.18, 0, 0.085, 0.03, { skip: 'x- x+ y-' }); F(D, 0.2, 0.18, 0, H - 0.1, 0.03, { skip: 'x- x+ y+' });
    // 반쯤 걷은 블라인드
    for (let x = -D / 2 + 0.9; x < D / 2; x += 3.6) {
      thing(); box(1.68, 0.06, 0.09, x, H - 0.24, 0.17, K.paint, '#f2e8d8');
      for (let i = 0; i < 7; i++) box(1.66, 0.012, 0.075, x, H - 0.33 - i * 0.075, 0.17, K.wall, '#f6ecdc', { rx: 0.5, skip: 'x- x+' });
      box(1.66, 0.03, 0.05, x, H - 0.86, 0.17, K.paint, '#e9dcc8');
      shell();
    }
  });

  // ───── 앞벽: 화이트보드·시계·문·비상구 ─────
  const frame = (w, h, x, y, t, d, kind, color) => { for (const s of [-1, 1]) { box(t, h + t * 2, d, x + s * (w + t) / 2, y, 0.1 + d / 2, kind, color, { skip: 'z-' }); box(w, t, d, x, y + s * (h + t) / 2, 0.1 + d / 2, kind, color, { skip: 'z- x- x+' }); } };
  onWall('f', room, () => {
    plate(2.5, 1.25, -1.2, 1.62, 0.12, K.wall, '#f7f5f0', { dens: 1.4 }); frame(2.5, 1.25, -1.2, 1.62, 0.055, 0.05, K.paint, '#4a4744');
    box(2.3, 0.03, 0.12, -1.2, 0.965, 0.17, K.paint, '#5a5652', { skip: 'z-' });
    [[-2.15, '#d8453f'], [-1.95, '#3b6fc0'], [-1.75, '#2f8f58']].forEach(([x, c]) => rod([x, 0.995, 0.18], [x + 0.13, 0.995, 0.185], 0.013, K.paint, c, 7));
    box(0.17, 0.05, 0.07, -0.4, 1.0, 0.18, K.cloth, '#4f6f9f', { skip: 'y-' });
    // 시계 테
    add({ kind: K.paint, color: '#26221f', nu: 32, nv: 6, smooth: true, su: 2.8, sv: 0.25, dens: 1.2, P: (u, v) => { const a = u * 2 * PI, b = v * PI, R = 0.445 - cos(b) * 0.05; return [2.2 + cos(a) * R, 2.55 + sin(a) * R, 0.1 + sin(b) * 0.09]; }, flip: true });
    // 문
    frame(1.02, 2.12, 4.55, 1.06, 0.09, 0.09, K.wood, DARK);
    box(1.02, 2.12, 0.05, 4.55, 1.06, 0.12, K.wood, '#9c5f36', { skip: 'z- y-', dens: 1.3 });
    for (const [y, h] of [[1.52, 0.86], [0.54, 0.74]]) box(0.74, h, 0.02, 4.55, y, 0.15, K.wood, '#a86a3f', { skip: 'z-', dens: 1.3 });
    rod([4.17, 1.06, 0.14], [4.17, 1.06, 0.21], 0.022, K.paint, '#cfc6b8', 8); rod([4.16, 1.06, 0.205], [4.31, 1.06, 0.205], 0.014, K.paint, '#cfc6b8', 8); box(0.05, 0.16, 0.012, 4.17, 1.04, 0.15, K.paint, '#cfc6b8', { skip: 'z-' });
    box(0.7, 0.28, 0.06, 4.55, 2.55, 0.13, K.paint, '#3a4a3f', { skip: 'z-' }); // 비상구 판 틀
    box(0.09, 0.13, 0.02, 3.72, 1.22, 0.11, K.paint, '#f6f0e4', { skip: 'z-' }); // 전등 스위치
  });

  // ───── 화분 ─────
  // 잎이 넓은 큰 나무 화분 (각진 흰 화분)
  const bigPlant = (x, z, k = 1, turn = 0) => {
    thing();
    at(x, 0, z, turn, () => {
      lathe(0, 0, 0, [[0.17 * k, 0], [0.3 * k, 0.2 * k], [0.25 * k, 0.46 * k], [0.22 * k, 0.46 * k], [0.2 * k, 0.41 * k], [0.01, 0.41 * k]], K.wall, '#f1ece2', 7, { dens: 1.6 });
      const y0 = 0.41 * k; rod([0, y0, 0], [0.03 * k, y0 + 0.62 * k, 0.02 * k], 0.028 * k, K.wood, '#7a5232', 7, 0.018 * k);
      for (let i = 0; i < 26; i++) {
        const q = i * 2.4, t = i / 25, y = y0 + (0.3 + t * 0.55) * k, reach = (0.44 - 0.24 * t * t) * k * (0.85 + 0.15 * sin(i * 5)), L = (0.32 - 0.08 * t) * k, w = L * 0.44, up = 0.45 + 0.8 * t, c = cos(q), s = sin(q), b = reach - L * 0.75;
        rod([0.02 * k, y - 0.08 * k, 0.01 * k], [c * b, y, s * b], 0.007 * k, K.wall, '#5d8a45', 4);
        add({ kind: K.wall, color: ['#569a48', '#69ac52', '#468843'][i % 3], nu: 4, nv: 6, smooth: true, su: w * 2, sv: L, dens: 2, P: (u, v) => {
          const m = (u - 0.5) * 2, hw = w * Math.sqrt(max(0.0004, sin(PI * min(0.995, 0.03 + v * 0.95)))), r = b + L * v * cos(up * (1 - v)), h = y + L * v * sin(up) - v * v * L * 0.35 + Math.abs(m) * hw * 0.25;
          return [c * r - s * m * hw, h, s * r + c * m * hw];
        } });
      }
    });
  };
  bigPlant(5.75, -8.05, 1.25, 0.4);

  // ───── 오른쪽 벽: 책장·게시판 틀·소파·정수기 ─────
  const BC = ['#b5523b', '#3f6fa0', '#d9a83f', '#5f8f5a', '#7a5f94', '#e6d5a8', '#c9774a', '#55707f'];
  const books = (x, y, z, n, k) => { let q = x; for (let i = 0; i < n; i++) { const w = 0.045 + ((i * 7 + k) % 4) * 0.012, h = 0.21 + ((i * 5 + k * 3) % 5) * 0.018; box(w, h, 0.19, q + w / 2, y + h / 2, z, K.cloth, BC[(i * 3 + k) % 8], { skip: 'y- z-' }); q += w + 0.004; } };
  const shelf = (w, h, rows) => {
    for (const s of [-1, 1]) box(0.045, h, 0.36, s * (w / 2 - 0.022), h / 2, 0.3, K.wood, '#9a6238', { skip: 'y-' });
    for (let i = 0; i <= rows; i++) box(w - 0.08, 0.04, 0.35, 0, 0.06 + (h - 0.08) * i / rows, 0.3, K.wood, '#a86d40', { skip: 'x- x+' });
    plate(w - 0.06, h, 0, h / 2, 0.13, K.wood, DARK);
  };
  onWall('r', room, () => {
    thing(); at(-6.75, 0, 0, 0, () => {
      shelf(1.0, 1.02, 3);
      books(-0.44, 0.08, 0.31, 7, 1); books(-0.05, 0.4, 0.31, 7, 4); books(-0.44, 0.713, 0.31, 6, 2); soft(0.2, 0.17, 0.2, 0.3, 0.08, 0.32, K.cloth, '#d9b98a', { r: 0.03 });
      box(0.24, 0.045, 0.17, -0.27, 1.045, 0.3, K.cloth, '#c9604a', { skip: 'y-' }); box(0.22, 0.04, 0.16, -0.26, 1.088, 0.3, K.cloth, '#5f8f7a', { skip: 'y-', ry: 0.15 }); books(0.08, 1.02, 0.3, 5, 5);
    });
    shell(); plate(2.3, 1.15, -4.9, 1.75, 0.12, K.cloth, '#c08048', { dens: 1.4 }); frame(2.3, 1.15, -4.9, 1.75, 0.07, 0.05, K.wood, WOOD);
    // 산호색 소파
    const sofa = (x, c1, c2, c3) => { thing(); at(x, 0, 0.62, 0, () => {
      for (const a of [-1, 1]) for (const b of [-1, 1]) rod([a * 0.82, 0, b * 0.28], [a * 0.8, 0.13, b * 0.27], 0.022, K.wood, DARK, 7, 0.032);
      soft(1.84, 0.24, 0.8, 0, 0.12, 0, K.cloth, c1, { r: 0.06 }); soft(1.84, 0.62, 0.24, 0, 0.26, -0.31, K.cloth, c1, { r: 0.09, rx: -0.1 });
      for (const s of [-1, 1]) { soft(0.22, 0.5, 0.82, s * 0.86, 0.13, 0, K.cloth, c1, { r: 0.085 }); soft(0.74, 0.17, 0.6, s * 0.375, 0.35, 0.08, K.cloth, c2, { r: 0.055, puff: 0.025 }); soft(0.74, 0.38, 0.16, s * 0.375, 0.5, -0.15, K.cloth, c2, { r: 0.06, puff: 0.03, rx: -0.16 }); }
      soft(0.38, 0.36, 0.13, -0.5, 0.51, 0.06, K.cloth, c3, { r: 0.055, puff: 0.04, rx: -0.35, ry: 0.25 }); soft(0.34, 0.32, 0.12, 0.55, 0.51, 0.08, K.cloth, c3, { r: 0.05, puff: 0.04, rx: -0.4, ry: -0.35 });
    }); };
    sofa(-4.3, '#dd7563', '#e5826f', '#f2ab7c');
    // 정수기
    thing(); at(-2.55, 0, 0.36, 0, () => {
      soft(0.4, 1.0, 0.4, 0, 0.02, 0, K.paint, '#f2ede4', { r: 0.035 }); box(0.29, 0.28, 0.02, 0, 0.77, 0.2, K.paint, '#4d555c', { skip: 'z-' });
      box(0.045, 0.06, 0.06, -0.06, 0.83, 0.23, K.paint, '#3b78c8'); box(0.045, 0.06, 0.06, 0.06, 0.83, 0.23, K.paint, '#d8453f'); box(0.26, 0.02, 0.09, 0, 0.64, 0.24, K.paint, '#b9b4aa');
      lathe(0, 1.02, 0, [[0.07, 0], [0.07, 0.04], [0.15, 0.1], [0.165, 0.13], [0.165, 0.2], [0.152, 0.22], [0.165, 0.24], [0.165, 0.33], [0.152, 0.35], [0.165, 0.37], [0.16, 0.46], [0.11, 0.5], [0.01, 0.51]], K.paint, '#6fa9cf', 20);
      rod([0.245, 0.62, 0.03], [0.245, 0.94, 0.03], 0.042, K.wall, '#fbf6ec', 10);
    });
    // 키 큰 책장 (벽 가운데 뒤쪽)
    thing(); at(1.9, 0, 0, 0, () => { shelf(1.5, 1.95, 5); for (let r = 0; r < 5; r++) { books(-0.69, 0.082 + r * 0.374, 0.31, r % 2 ? 9 : 12, r + 1); if (r % 2) lathe(0.42, 0.082 + r * 0.374, 0.32, [[0.05, 0], [0.09, 0.07], [0.075, 0.15], [0.04, 0.19], [0.05, 0.22], [0.01, 0.2]], K.paint, ['#d98a5a', '#6f9aa8'][(r >> 1) % 2], 14); } });
    // 포스터 틀
    shell(); frame(0.9, 1.25, 4.6, 1.7, 0.04, 0.03, K.wood, DARK);
  });
  bigPlant(5.95, 7.9, 1.1, 2);

  // ───── 뒷벽: 사원증 걸이·파란 소파·낮은 장 ─────  (x는 벽을 마주 보고 오른쪽 = 방에서 -x)
  onWall('b', room, () => {
    shell(); box(1.9, 0.95, 0.04, 1.6, 1.62, 0.12, K.wood, '#c89a66', { skip: 'z-', dens: 1.4 }); frame(1.9, 0.95, 1.6, 1.62, 0.05, 0.06, K.wood, WOOD);
    const C = ['#d8453f', '#3b6fc0', '#2f8f58', '#e8a23a', '#7a5fc0', '#2f9a98'];
    C.forEach((c, i) => { const x = 0.9 + i * 0.28; rod([x, 1.99, 0.13], [x, 1.99, 0.19], 0.013, K.paint, '#b9b4aa', 6); for (const s of [-1, 1]) rod([x + s * 0.004, 1.985, 0.175], [x + s * 0.022, 1.58, 0.16], 0.009, K.cloth, c, 4); });
    thing(); at(1.6, 0, 0, 0, () => { // 낮은 장 + 커피
      box(2.0, 0.72, 0.42, 0, 0.42, 0.33, K.wood, '#a5693a', { skip: 'z- y-' }); box(2.08, 0.045, 0.48, 0, 0.8, 0.35, K.wood, '#bd8049', { skip: 'z-' }); box(1.92, 0.07, 0.38, 0, 0.035, 0.31, K.wood, DARK, { skip: 'z- y-' });
      for (let i = 0; i < 4; i++) { box(0.46, 0.62, 0.02, -0.735 + i * 0.49, 0.42, 0.55, K.wood, '#b5783f', { skip: 'z-' }); blob(-0.735 + i * 0.49 + (i % 2 ? -0.17 : 0.17), 0.48, 0.575, 0.016, 0.016, 0.016, K.paint, '#d9c9a8', { n: 7, m: 5 }); }
      soft(0.3, 0.36, 0.28, -0.6, 0.825, 0.32, K.paint, '#3a3a3e', { r: 0.03 }); box(0.2, 0.1, 0.02, -0.6, 1.06, 0.47, K.paint, '#8f979c', { skip: 'z-' });
      [['#e9e2d4', -0.25], ['#d98a5a', -0.12], ['#6f9aa8', 0.01]].forEach(([c, x]) => lathe(x, 0.823, 0.38, [[0.03, 0], [0.042, 0.02], [0.044, 0.09], [0.038, 0.09], [0.03, 0.02], [0.005, 0.02]], K.paint, c, 12));
      lathe(0.62, 0.823, 0.33, [[0.07, 0], [0.1, 0.14], [0.11, 0.14], [0.02, 0.12]], K.wall, '#c8693f', 12);
      for (let i = 0; i < 12; i++) { const q = i * 2.4, a = 0.05 + (i % 3) * 0.035; blob(0.62 + cos(q) * a, 1.0 + (i % 4) * 0.045, 0.33 + sin(q) * a, 0.055, 0.045, 0.055, K.wall, i % 2 ? '#5f9f4b' : '#4f8f43', { n: 7, m: 5 }); }
    });
    thing(); at(-2.6, 0, 0.62, 0, () => {
      const c1 = '#4f6d92', c2 = '#5b7ba3';
      for (const a of [-1, 1]) for (const b of [-1, 1]) rod([a * 0.82, 0, b * 0.28], [a * 0.8, 0.13, b * 0.27], 0.022, K.wood, DARK, 7, 0.032);
      soft(1.84, 0.24, 0.8, 0, 0.12, 0, K.cloth, c1, { r: 0.06 }); soft(1.84, 0.62, 0.24, 0, 0.26, -0.31, K.cloth, c1, { r: 0.09, rx: -0.1 });
      for (const s of [-1, 1]) { soft(0.22, 0.5, 0.82, s * 0.86, 0.13, 0, K.cloth, c1, { r: 0.085 }); soft(0.74, 0.17, 0.6, s * 0.375, 0.35, 0.08, K.cloth, c2, { r: 0.055, puff: 0.025 }); soft(0.74, 0.38, 0.16, s * 0.375, 0.5, -0.15, K.cloth, c2, { r: 0.06, puff: 0.03, rx: -0.16 }); }
      soft(0.36, 0.34, 0.13, 0.5, 0.51, 0.06, K.cloth, '#f0c070', { r: 0.055, puff: 0.04, rx: -0.35, ry: -0.25 });
    });
  });
  bigPlant(-5.2, 8.1, 1.15, 1);

  // ───── 반려동물 자리: 창가 둥근 탁자 + 횃대 ─────
  thing(); at(TABLE[0], 0, TABLE[1], 0, () => {
    lathe(0, 0.7, 0, [[0.05, 0], [0.37, 0], [0.385, 0.012], [0.385, 0.03], [0.37, 0.042], [0.01, 0.042]], K.paint, '#f4ecdf', 28, { dens: 1.6 });
    rod([0, 0.02, 0], [0, 0.7, 0], 0.034, K.paint, FRAME, 12); lathe(0, 0, 0, [[0.24, 0], [0.24, 0.02], [0.2, 0.035], [0.035, 0.045]], K.paint, FRAME, 24);
  });
  thing(); at(PERCH[0], 0, PERCH[1], 0, () => {
    lathe(0, 0, 0, [[0.24, 0], [0.24, 0.03], [0.21, 0.05], [0.03, 0.055]], K.wood, WOOD, 22); rod([0, 0.04, 0], [0, 1.16, 0], 0.031, K.wood, '#94603a', 10);
    rod([0, 1.15, -0.25], [0, 1.15, 0.25], 0.024, K.wood, '#94603a', 10); for (const s of [-1, 1]) blob(0, 1.15, s * 0.25, 0.032, 0.032, 0.032, K.wood, WOOD, { n: 8, m: 6 });
    lathe(0, 0.83, 0.12, [[0.03, 0], [0.07, 0.03], [0.078, 0.055], [0.068, 0.055], [0.01, 0.02]], K.paint, '#6fb4e8', 14); rod([0, 0.845, 0], [0, 0.845, 0.07], 0.01, K.paint, '#b9b4aa', 6);
  });
  return out;
}
