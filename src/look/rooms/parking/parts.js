// 🅿️ 지하 주차장 모양 목록 (docs/dev/graphics/parking.md). 목표 그림 ref/graphics/parking-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs parking
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, max, min } = Math;
// 해 = 앞쪽(-z) 출구 램프 밖에서 비스듬히 들어옴
export const room = {
  id: 'parking', W: 20, D: 24, H: 3.0, floor: 'parking', floorTint: '#808c82', flat: [92, 96, 92], bright: 1.05, floorGloss: 0.15, parts,
  sun: { dir: [0.22, 0.52, -1], color: [0.72, 0.63, 0.49], soft: 0.012 },
};
export const COL_X = 4.0, BAY_W = 2.5;
// 형광등 [x, z]. 가운데 통로 7 + 양옆 10. arena-parking.js가 이 자리에 켜지고 꺼지는 관을 놓음
export const LIGHTS = [-8.75, -6.25, -3.75, 0, 3.75, 6.25, 8.75].map((z) => [0, z]).concat([-6.2, 6.2].flatMap((x) => [-10, -5, 0, 5, 10].map((z) => [x, z])));
const CONC = '#c3bfb4', PILLAR = '#d6d2c8', GREEN = '#3f7a5a', YELLOW = '#efbd2e', RED = '#cf3a30', BLACK = '#26282b', STEEL = '#aeb3b7';
// 세워 둔 차: [종류, 색, x, z, 앞 방향(90도 × n)]
const CARS = [['grandeur', '#2f4f8f', -6.59, -8.71, 3], ['sonata', '#f0efea', -6.43, -6.27, 3], ['santafe', '#667085', -6.54, -1.35, 3], ['sonata', '#e6decb', -6.47, 1.24, 1], ['roadster', '#b03530', -6.56, 3.8, 3], ['pony', '#a3a9af', -6.52, 6.28, 3], ['sonata', '#3a3d42', -6.6, 10.85, 1],
  ['pony', '#3a3d42', 6.57, -6.18, 1], ['santafe', '#35383d', 6.62, -3.78, 3], ['pony', '#35383d', 6.57, -1.16, 1], ['santafe', '#667085', 6.61, 3.68, 3], ['grandeur', '#f0efea', 6.57, 6.27, 3], ['sonata', '#f0efea', 6.63, 8.73, 3]];
const SPEC = { roadster: [2.3, 4.4, 0.55, 0.62, 0.38], santafe: [2.6, 4.9, 1.1, 1.0, 0.52], pony: [2.1, 3.9, 0.75, 0.72, 0.36], sonata: [2.5, 5.0, 0.5, 0.55, 0.42], grandeur: [2.5, 5.4, 0.72, 0.76, 0.43] }; // 폭 · 길이 · 높이 · 가운데 높이 · 바퀴

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate, onWall } = createKit(), { W, D, H } = room;
  // 동그란 판 (바퀴 옆면). s = 1 오른쪽(+x)을 봄, -1 왼쪽
  const disc = (x, y, z, r, s, kind, color, n = 14) => add({ kind, color, nu: n, nv: 1, su: 2 * PI * r, sv: r, dens: 0.5, P: (u, v) => { const q = u * 2 * PI, k = r * (1 - v * 0.98); return [x, y + cos(q) * k, z + s * sin(q) * k]; } });
  // ───── 방 ─────
  add({ kind: K.wall, color: '#ffffff', floor: true, su: W, sv: D, dens: 2.2, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });
  const OW = 2.1, OH = 2.32; // 출구 구멍: 가운데에서 옆까지 · 높이
  const strip = (x0, x1, y0, y1, color, z = 0.1) => add({ kind: K.wall, color, su: x1 - x0, sv: y1 - y0, dens: 1.2, P: (u, v) => [x0 + u * (x1 - x0), y0 + v * (y1 - y0), z] });
  for (const side of ['f', 'b', 'l', 'r']) onWall(side, room, () => {
    const L = side === 'f' || side === 'b' ? W : D;
    for (const [a, b] of side === 'f' ? [[-L / 2, -OW], [OW, L / 2]] : [[-L / 2, L / 2]]) {
      strip(a, b, 1.0, H, CONC); strip(a, b, 0, 1.0, GREEN);
      box(b - a, 0.14, 0.02, (a + b) / 2, 1.05, 0.108, K.wall, YELLOW, { skip: 'z- x- x+' });
    }
    if (side === 'f') strip(-OW, OW, OH, H, CONC);
  });
  add({ kind: K.wall, color: '#a5a39b', su: W, sv: D, P: (u, v) => [(u - 0.5) * W, H, (v - 0.5) * D] });
  for (const z of [-7.5, -2.5, 2.5, 7.5]) box(W, 0.4, 0.5, 0, H - 0.2, z, K.wall, CONC, { skip: 'y+ x- x+', dens: 1.1 }); // 천장 보

  // ───── 출구 램프: 벽 밖으로 올라감 ─────
  const Z0 = -8.6, Z1 = -17, HR = 2.5, ramp = (z) => ((Z0 - z) / (Z0 - Z1)) * HR;
  add({ kind: K.wall, color: '#94928a', su: 4.2, sv: 8.7, dens: 1.4, P: (u, v) => { const z = Z0 + (Z1 - Z0) * v; return [(u - 0.5) * 2 * OW, 0.012 + ramp(z), z]; } });
  for (const s of [-1, 1]) {
    // 노란 난간벽 (방 안쪽) + 바깥 옹벽
    box(0.24, 1.15, 3.4, s * (OW + 0.12), 0.575, -10.28, K.paint, YELLOW, { skip: 'y- z-', dens: 1.2 });
    at(s * OW, 0, 0, s > 0 ? -PI / 2 : PI / 2, () => add({ kind: K.wall, color: '#d2cdc0', su: 5, sv: 4.4, P: (u, v) => [s > 0 ? -17 + u * 5.1 : 11.9 + u * 5.1, v * 4.4, 0] }));
    box(0.03, 0.14, 5.0, s * (OW - 0.02), 1.7, -14.5, K.wall, YELLOW, { skip: 'z- z+', rx: 0.29 });
  }
  add({ kind: K.view, color: '#fff9ee', glow: 1.0, view: 1.1, emit: true, pane: true, su: 4.2, sv: 3.4, dens: 0.3, P: (u, v) => [(u - 0.5) * 2 * OW, 1.2 + v * 3.2, Z1 + 0.02] }); // 바깥 하늘
  add({ kind: K.view, color: '#f4f8ff', glow: 0.9, view: 1.2, pane: true, su: 4.2, sv: 5, dens: 0.3, P: (u, v) => [(u - 0.5) * 2 * OW, 4.4, -17 + v * 4.9] });
  // 높이 제한 막대 (노랑·검정) + 매단 줄
  thing(); for (let i = 0; i < 22; i++) box(0.2, 0.09, 0.09, -2.1 + i * 0.2, 2.06, -8.45, K.paint, i % 2 ? BLACK : YELLOW, { skip: i && i < 21 ? 'x- x+' : '' }); for (const x of [-1.9, 1.9]) rod([x, 2.1, -8.45], [x, H, -8.45], 0.012, K.paint, STEEL, 5);
  box(1.96, 0.5, 0.06, 0, 2.42, -8.45, K.paint, '#d9dcda'); for (const x of [-0.8, 0.8]) rod([x, 2.66, -8.45], [x, H, -8.45], 0.012, K.paint, STEEL, 5); // 출구 표지 틀

  // ───── 기둥: 색 띠 + 노랑·검정 사선 ─────
  for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) {
    shell();
    const z = k * 5, c = s > 0 ? '#2f74b8' : '#d64f47';
    box(0.6, H, 0.6, s * COL_X, H / 2, z, K.wall, PILLAR, { skip: 'y- y+', dens: 1.6 });
    box(0.612, 0.38, 0.612, s * COL_X, 1.75, z, K.wall, c, { skip: 'y- y+' });
    box(0.622, 0.5, 0.622, s * COL_X, 0.25, z, K.paint, YELLOW, { skip: 'y-' });
    for (let f = 0; f < 4; f++) at(s * COL_X, 0, z, f * PI / 2, () => { for (let i = -2; i < 4; i++) add({ kind: K.paint, color: BLACK, nu: 1, nv: 4, su: 0.12, sv: 0.5, dens: 0.6, P: (u, v) => [max(-0.311, min(0.311, -0.311 + (i + v * 2 + u * 0.5) * 0.1555)), v * 0.498, 0.3125] }); });
  }

  // ───── 배관·덕트 ─────
  const pipe = (x, y, r) => {
    rod([x, y, -11.85], [x, y, 11.85], r, K.paint, RED, 12);
    for (let z = -10; z <= 10; z += 2.5) { rod([x, y, z - 0.06], [x, y, z + 0.06], r * 1.28, K.paint, '#b92f28', 12); for (const e of [-1, 1]) lathe(0, 0, 0, [[0, 0], [1, 0]], K.paint, '#b92f28', 12, { su: 0.4, sv: 0.03, nv: 1, P: (u, v) => { const q = u * 2 * PI * e, R = r * (1.28 - 0.3 * v); return [x + cos(q) * R, y + sin(q) * R, z + e * 0.06]; } }); if (z % 5) rod([x, y + r, z + 0.5], [x, H, z + 0.5], 0.009, K.paint, STEEL, 5); }
  };
  pipe(-2.0, H - 0.5, 0.08); pipe(2.9, H - 0.48, 0.055);
  for (let z = -10; z <= 10; z += 4) { rod([-2, H - 0.58, z], [-2, H - 0.65, z], 0.014, K.paint, '#d9b44a', 6); lathe(-2, H - 0.665, z, [[0.036, 0], [0.03, 0.012], [0.004, 0.014]], K.paint, '#d9b44a', 10); }
  for (let i = 0; i < 12; i++) { const z = -11 + i * 2; box(0.68, 0.34, 1.96, 8.6, H - 0.62, z, K.paint, '#bfc3c5', { skip: 'z- z+' }); box(0.74, 0.4, 0.05, 8.6, H - 0.62, z + 1, K.paint, '#a9aeb1'); }

  // ───── 형광등 틀 (켜지고 꺼지는 관은 arena-parking.js) ─────
  shell();
  for (const [x, z] of LIGHTS) {
    box(0.24, 0.07, 1.36, x, H - 0.035, z, K.paint, '#e6e7e4', { skip: 'y+' });
    add({ kind: K.lamp, color: '#f3faff', glow: 13, view: 9, su: 0.06, sv: 1.2, dens: 0.4, P: (u, v) => [x + (u - 0.5) * 0.06, H - 0.073, z + (v - 0.5) * 1.2] });
  }

  // ───── 차 ─────
  const S = 0.72, car = (type, color) => {
    const [bw, bl, bh, cy, wr] = SPEC[type], top = cy + bh / 2, fr = -bl / 2, bk = bl / 2, ax = bl * 0.31, by = cy - bh / 2;
    const B = (w, h, d, x, y, z, kind, c, o = {}) => box(w * S, h * S, d * S, x * S, y * S, z * S, kind, c, { dens: 0.75, ...o });
    const P = (...a) => B(a[0], a[1], a[2], a[3], a[4], a[5], K.paint, color, a[6]), G = (...a) => B(a[0], a[1], a[2], a[3], a[4], a[5], K.paint, '#2a3440', a[6]);
    const lit = (w, h, x, y, z, c, view) => { const s = z > 0 ? 1 : -1; add({ kind: K.lamp, color: c, view, su: w * S, sv: h * S, dens: 0.2, P: (u, v) => [(x + (u - 0.5) * w * s) * S, (y + (v - 0.5) * h) * S, z * S] }); };
    const chrome = '#d5d8da', blk = '#2b2d31';
    // 아래로 갈수록 살짝 좁은 몸통 + 모서리 깎은 윗판
    P(bw, bh * 0.82, bl, 0, cy - bh * 0.09, 0); P(bw - 0.12, bh * 0.2, bl - 0.12, 0, top - bh * 0.09, 0, { skip: 'y-' });
    const tw = type === 'santafe' || type === 'sonata' ? 0.42 : 0.32, rim = type === 'sonata' || type === 'grandeur' ? '#5a5d63' : '#cdd1d6';
    for (const s of [-1, 1]) for (const z of [ax, -ax]) {
      const x = s * (bw / 2 + (type === 'sonata' ? 0.08 : -0.02)), o = x + s * tw / 2;
      rod([(x - s * tw / 2) * S, wr * S, z * S], [o * S, wr * S, z * S], wr * S, K.wall, '#232426', 18);
      disc(o * S, wr * S, z * S, wr * S, s, K.wall, '#2a2b2e', 18); disc((o + s * 0.012) * S, wr * S, z * S, wr * 0.62 * S, s, K.paint, rim, 14); disc((o + s * 0.02) * S, wr * S, z * S, wr * 0.2 * S, s, K.paint, blk, 8);
      for (let i = 0; i < 5; i++) { const q = i * 2 * PI / 5; box(0.012, wr * 0.4 * S, wr * 0.1 * S, (o + s * 0.018) * S, (wr + cos(q) * wr * 0.38) * S, (z + sin(q) * wr * 0.38) * S, K.paint, blk, { rx: q, dens: 0.4, skip: s > 0 ? 'x-' : 'x+' }); }
    }
    const ly = cy + bh * 0.15;
    if (type !== 'grandeur') for (const s of [-1, 1]) { if (type !== 'pony') { B(0.56, 0.24, 0.05, s * (bw / 2 - 0.4), ly, fr - 0.02, K.paint, blk); lit(0.48, 0.17, s * (bw / 2 - 0.4), ly, fr - 0.05, '#fff0c4', 1.0); } B(0.51, 0.24, 0.05, s * (bw / 2 - 0.35), ly, bk + 0.02, K.paint, blk); lit(0.44, 0.17, s * (bw / 2 - 0.35), ly, bk + 0.05, '#ff3a2c', 1.0); }
    B(0.7, 0.2, 0.04, 0, cy - bh * 0.15, bk + 0.04, K.paint, '#eeeeea', { skip: 'z-' });
    for (const z of [bk + 0.05, fr - 0.05]) B(bw * 0.98, 0.2, 0.2, 0, by + 0.12, z, K.wall, blk);
    const mirrors = (z, y) => { for (const s of [-1, 1]) P(0.28, 0.17, 0.13, s * (bw / 2 + 0.12), y, z); };
    if (type === 'roadster') {
      B(bw * 0.84, 0.6, 0.05, 0, top + 0.24, -0.35, K.paint, '#5c7282', { rx: 0.45 }); B(bw * 0.86, 0.05, 0.07, 0, top + 0.5, -0.22, K.paint, chrome); B(bw * 0.8, 0.12, 1.5, 0, top + 0.02, 0.6, K.cloth, blk);
      for (const s of [-1, 1]) { B(0.65, 0.3, 0.55, s * 0.45, top + 0.2, 0.75, K.cloth, '#8a4a2c'); B(0.65, 0.6, 0.15, s * 0.45, top + 0.38, 1.05, K.cloth, '#8a4a2c'); B(0.12, 0.65, 0.12, s * 0.45, top + 0.4, 1.3, K.paint, chrome); B(0.03, 0.08, bl * 0.85, s * (bw / 2 + 0.01), cy, 0, K.paint, '#e6bb45'); }
      B(1.05, 0.12, 0.12, 0, top + 0.72, 1.3, K.paint, chrome); B(bw * 0.5, 0.18, 0.05, 0, cy - 0.02, fr - 0.04, K.paint, chrome); mirrors(-0.2, top + 0.2);
    } else if (type === 'santafe') {
      const cl = 3.3, ch = 0.95, cz = 0.35; P(bw * 0.9, ch * 0.9, cl, 0, top + ch * 0.45, cz, { skip: 'y-' }); P(bw * 0.86, ch * 0.1, cl - 0.12, 0, top + ch * 0.95, cz, { skip: 'y-' });
      for (const s of [-1, 1]) { for (const [z, l] of [[cz - cl * 0.24, cl * 0.4], [cz + cl * 0.22, cl * 0.42]]) G(0.03, ch * 0.6, l, s * (bw * 0.45 + 0.012), top + ch * 0.52, z); B(0.1, 0.1, cl * 0.9, s * bw * 0.38, top + ch + 0.09, cz, K.wall, blk); for (const z of [ax, -ax]) B(0.18, 0.2, 1.3, s * (bw / 2 + 0.06), wr * 2 + 0.05, z, K.wall, blk); B(0.04, 0.06, 0.3, s * (bw / 2 + 0.02), cy + 0.32, 0.35, K.paint, blk); }
      G(bw * 0.78, ch * 0.58, 0.04, 0, top + ch * 0.52, cz - cl / 2 - 0.01); G(bw * 0.78, ch * 0.5, 0.04, 0, top + ch * 0.56, cz + cl / 2 + 0.01);
      for (const z of [-0.8, 0.2, 1.2]) B(bw * 0.8, 0.06, 0.1, 0, top + ch + 0.16, cz + z, K.wall, blk); B(bw * 0.52, 0.34, 0.05, 0, cy + 0.1, fr - 0.03, K.paint, blk); for (const y of [0.15, -0.35]) B(bw * 0.7, 0.1, 0.1, 0, cy + y, fr - 0.3, K.paint, chrome);
      const z = (bk + 0.02) * S; at(0, 0, z, -PI / 2, () => { rod([0, (cy + 0.15) * S, 0], [0.3 * S, (cy + 0.15) * S, 0], 0.5 * S, K.wall, '#232426', 18); disc(0.3 * S, (cy + 0.15) * S, 0, 0.5 * S, 1, K.wall, '#2a2b2e', 18); disc(0.312 * S, (cy + 0.15) * S, 0, 0.29 * S, 1, K.paint, '#54585e', 12); });
      mirrors(cz - cl / 2 + 0.2, top + 0.4);
    } else if (type === 'pony') {
      const cl = 2.5, ch = 0.8, cz = 0.55; G(bw * 0.86, ch, cl, 0, top + ch / 2, cz, { skip: 'y-' }); for (const s of [-1, 1]) for (const z of [-cl / 2 + 0.06, 0.1, cl / 2 - 0.06]) P(0.05, ch, 0.12, s * bw * 0.43, top + ch / 2, cz + z);
      B(bw * 0.9, 0.12, cl, 0, top + ch + 0.05, cz, K.paint, '#eeeeea'); for (const x of [-0.25, 0.25]) B(0.2, 0.02, bl * 0.42, x, top + 0.02, fr + bl * 0.24, K.paint, '#eeeeea', { skip: 'y-' }); B(bw * 0.86, 0.3, 0.04, 0, cy + 0.12, fr - 0.01, K.paint, blk);
      for (const s of [-1, 1]) add({ kind: K.lamp, color: '#fff0c4', view: 1, nu: 14, nv: 1, su: 0.8, sv: 0.13, dens: 0.2, P: (u, v) => { const q = u * 2 * PI, r = 0.19 * (1 - v * 0.98); return [(s * (bw / 2 - 0.4) - cos(q) * r) * S, (cy + 0.15 + sin(q) * r) * S, (fr - 0.05) * S]; } }); mirrors(cz - cl / 2 + 0.25, top + 0.3);
    } else {
      const g = type === 'grandeur', cl = g ? 2.7 : 1.9, ch = g ? 0.66 : 0.5, cz = g ? 0.15 : 0.25, k = g ? 0.82 : 0.72;
      G(bw * k, ch, cl, 0, top + ch / 2, cz, { skip: 'y-' }); P(bw * k + 0.05, 0.08, cl * 0.82, 0, top + ch + 0.02, cz + 0.05); for (const s of [-1, 1]) for (const z of [-0.02, cl / 2 - 0.1]) P(0.04, ch, 0.12, s * bw * k / 2, top + ch / 2, cz + z);
      if (g) {
        lit(bw * 0.95, 0.07, 0, cy + bh * 0.33, fr - 0.02, '#4fe0f2', 0.9); lit(bw * 0.95, 0.1, 0, cy + bh * 0.28, bk + 0.02, '#ff3a2c', 1); B(bw * 0.55, bh * 0.45, 0.05, 0, cy - 0.05, fr - 0.03, K.paint, chrome);
        for (const s of [-1, 1]) add({ kind: K.lamp, color: '#4fe0f2', view: 0.7, su: bl * 0.9 * S, sv: 0.04, dens: 0.2, P: (u, v) => [s * (bw / 2 + 0.012) * S, (cy + bh * 0.05 + (v - 0.5) * 0.05) * S, (0.5 - u) * s * bl * 0.9 * S] });
      } else {
        for (const s of [-1, 1]) { for (const z of [ax, -ax]) P(0.2, bh + 0.08, 1.4, s * (bw / 2 + 0.06), cy + 0.06, z); B(0.06, 0.32, 0.8, s * bw * 0.52, top + 0.68, bk - 0.35, K.paint, blk); B(0.08, 0.7, 0.18, s * bw * 0.32, top + 0.35, bk - 0.35, K.paint, blk); }
        B(bw * 1.04, 0.06, 0.4, 0, by - 0.02, fr - 0.15, K.paint, blk); B(bw * 1.05, 0.08, 0.7, 0, top + 0.75, bk - 0.35, K.paint, blk);
      }
      mirrors(cz - cl / 2 + 0.18, top + 0.25);
      const [gw, gl, c] = g ? [bw + 0.4, bl + 0.2, '#58c9d6'] : [bw + 0.8, bl + 0.6, '#9a6fc4']; // 바닥 조명: 비치는 색만
      add({ kind: K.wall, color: c, su: gw * S, sv: gl * S, dens: 0.8, P: (u, v) => [(u - 0.5) * gw * S, 0.008, (0.5 - v) * gl * S] });
    }
  };
  for (const [t, c, x, z, r] of CARS) { thing(); at(x, 0, z, r * PI / 2, () => car(t, c)); }
  // 바퀴 멈춤턱
  for (const s of [-1, 1]) for (let k = -5; k < 5; k++) { thing(); box(0.16, 0.1, 1.3, s * 8.5, 0.05, k * BAY_W + BAY_W / 2, K.paint, YELLOW, { skip: 'y-' }); for (const z of [-0.4, 0.4]) box(0.165, 0.102, 0.16, s * 8.5, 0.051, k * BAY_W + BAY_W / 2 + z, K.paint, BLACK, { skip: 'y-' }); }

  // ───── 뒤쪽(+z): 엘리베이터 홀 · 비상구 · 소화기함 ─────
  onWall('b', room, () => {
    shell();
    box(4.2, 2.5, 0.08, 0, 1.25, 0.14, K.wall, '#eae6dc', { skip: 'z- y-' });
    for (const x of [-0.9, 0.9]) {
      box(1.24, 2.2, 0.05, x, 1.1, 0.195, K.paint, '#8f959a', { skip: 'z- y-' });
      for (const s of [-1, 1]) box(0.535, 2.08, 0.03, x + s * 0.272, 1.04, 0.225, K.paint, '#cdd1d4', { skip: 'z- y-' });
      box(0.4, 0.17, 0.03, x, 2.33, 0.19, K.paint, BLACK, { skip: 'z-' });
    }
    box(0.12, 0.28, 0.03, 0, 1.15, 0.19, K.paint, STEEL, { skip: 'z-' }); for (const y of [1.21, 1.1]) blob(0, y, 0.207, 0.025, 0.025, 0.012, K.lamp, '#ffcf7a', { n: 8, m: 4, view: 1 });
    box(1.76, 0.5, 0.05, 0, 2.68, 0.13, K.paint, '#2b3a4a', { skip: 'z-' });
    box(1.14, 2.2, 0.06, -3.5, 1.1, 0.12, K.paint, '#4c545d', { skip: 'z- y-' }); box(1.0, 2.12, 0.05, -3.5, 1.06, 0.145, K.paint, '#75808c', { skip: 'z- y-' }); rod([-3.12, 0.95, 0.21], [-3.12, 1.2, 0.21], 0.014, K.paint, '#d9dbdd', 8);
  });
  // 소화기함 (뒤쪽 벽 + 앞쪽 벽)
  const fire = () => { box(0.5, 0.8, 0.18, 0, 1.05, 0.19, K.paint, RED, { skip: 'z-' }); box(0.36, 0.56, 0.012, 0, 1.08, 0.284, K.paint, '#5b2320', { skip: 'z-' }); rod([0, 0.86, 0.3], [0, 1.18, 0.3], 0.055, K.paint, '#e2584c', 10); lathe(0, 1.18, 0.3, [[0.055, 0], [0.02, 0.04], [0.02, 0.08], [0.004, 0.082]], K.paint, BLACK, 10); };
  onWall('b', room, () => at(3.4, 0, 0, 0, fire)); onWall('f', room, () => at(-3.1, 0, 0, 0, fire));
  // 반사경: 왼쪽 앞 기둥
  thing(); at(-COL_X, 2.28, -9.69, 0, () => {
    lathe(0, 0, 0, [[1, 0], [1, 0]], K.paint, '#e07b2e', 22, { nv: 1, su: 2, sv: 0.08, P: (u, v) => { const q = u * 2 * PI; return [cos(q) * 0.33, sin(q) * 0.33, 0.02 + v * 0.07]; } }); lathe(0, 0, 0, [[1, 0], [1, 0]], K.paint, '#e07b2e', 22, { nv: 1, su: 2, sv: 0.04, P: (u, v) => { const q = u * 2 * PI, r = 0.33 - v * 0.05; return [cos(q) * r, sin(q) * r, 0.09]; } });
    add({ kind: K.paint, color: '#dfe8ec', nu: 20, nv: 5, smooth: true, su: 1.8, sv: 0.32, P: (u, v) => { const q = u * 2 * PI, a = (1 - v * 0.98) * 1.05; return [cos(q) * sin(a) * 0.33, sin(q) * sin(a) * 0.33, 0.07 + (cos(a) - 0.5) * 0.2]; } });
  });
  // 주차 콘
  for (const [x, z] of [[-2.95, -8.2], [-2.62, -7.95], [2.75, -8.15], [2.8, 9.4]]) { thing(); box(0.36, 0.03, 0.36, x, 0.015, z, K.paint, '#e8662a', { skip: 'y-' }); lathe(x, 0.03, z, [[0.14, 0], [0.095, 0.2]], K.paint, '#ef6a26', 16); lathe(x, 0.23, z, [[0.096, 0], [0.066, 0.12]], K.paint, '#f4f2ec', 16); lathe(x, 0.35, z, [[0.066, 0], [0.028, 0.17], [0.004, 0.175]], K.paint, '#ef6a26', 16); }
  return out;
}
