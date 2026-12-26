// 🏫 교실 모양 목록 (docs/dev/graphics.md 5-4장). 목표 그림 ref/graphics/classroom-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs classroom
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, min } = Math;
// 해 = 오른쪽 창에서 비스듬히 (늦은 아침). 창 모양 햇빛이 바닥에 길게 짐
export const room = {
  id: 'classroom', W: 13, D: 17, H: 3.3, floor: 'classroom', floorTint: '#c08a52', flat: [98, 95, 88], bright: 1.12, floorGloss: 0.06, parts,
  sun: { dir: [1, 0.62, -0.30], color: [1.7, 1.42, 1.0], soft: 0.018 },
};
const WOOD = '#a86f40', DARK = '#8f5a33', CREAM = '#f6eee0', SAGE = '#a3bf92', STEEL = '#9a9ea3';
const WIN = [-4.1, 4.1], WW = 5.4, WY = 1.08, WH = 1.72; // 오른쪽 큰 창 2개: 가운데 z · 폭 · 아래 높이 · 높이

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate, onWall } = createKit(), { W, D, H } = room;
  // ───── 방 ─────
  add({ kind: K.wood, color: '#ffffff', floor: true, su: W, sv: D, dens: 2.4, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });
  for (const side of ['f', 'b', 'l', 'r']) onWall(side, room, () => {
    const L = side === 'f' || side === 'b' ? W : D, low = 1.0;
    // 창 자리로 햇빛이 지나가게 (x = 벽을 마주 보고 오른쪽)
    const holes = side === 'r' ? WIN.map((z) => [(z - WW / 2) / L + 0.5, (WY - low) / (H - low), (z + WW / 2) / L + 0.5, (WY + WH - low) / (H - low)]) : undefined;
    add({ kind: K.wall, color: CREAM, su: L, sv: H - low, dens: 1.3, holes, P: (u, v) => [(u - 0.5) * L, low + v * (H - low), 0.1] });
    add({ kind: K.wall, color: SAGE, su: L, sv: low, dens: 1.3, P: (u, v) => [(u - 0.5) * L, v * low, 0.1] });
    box(L, 0.09, 0.05, 0, 1.0, 0.125, K.wood, WOOD, { skip: 'z- x- x+' }); // 가운데 나무 띠
    box(L, 0.13, 0.04, 0, 0.065, 0.12, K.wood, DARK, { skip: 'z- y- x- x+' }); // 걸레받이
    box(L, 0.12, 0.09, 0, H - 0.06, 0.145, K.wood, DARK, { skip: 'z- y+ x- x+' }); // 천장 둘레 나무
  });
  add({ kind: K.wall, color: '#efe6d6', su: W, sv: D, P: (u, v) => [(u - 0.5) * W, H, (v - 0.5) * D] });
  // 천장 형광등 (흰 틀 + 빛나는 관 2개)
  for (const x of [-2.6, 2.6]) for (const z of [-6, -2, 2, 6]) {
    box(0.42, 0.08, 1.5, x, H - 0.04, z, K.paint, '#eeeeea', { skip: 'y+' });
    for (const s of [-0.1, 0.1]) rod([x + s, H - 0.105, z - 0.66], [x + s, H - 0.105, z + 0.66], 0.034, K.lamp, '#fff9ec', 8, 0.034, { ghost: true });
    add({ kind: K.lamp, color: '#fff6e6', glow: 6, view: 1.5, su: 0.3, sv: 1.3, dens: 0.4, P: (u, v) => [x + (u - 0.5) * 0.06, H - 0.086, z + (v - 0.5) * 1.3] });
  }

  // ───── 칠판 벽 ─────
  onWall('f', room, () => {
    plate(5.2, 1.35, 0, 1.78, 0.15, K.wall, '#2f5a45', { dens: 1.4 }); // 칠판 (글씨는 arena-classroom.js가 덧붙임)
    for (const s of [-1, 1]) { box(0.1, 1.55, 0.1, s * 2.65, 1.78, 0.14, K.wood, WOOD, { skip: 'z-' }); box(5.4, 0.1, 0.1, 0, 1.78 + s * 0.725, 0.14, K.wood, WOOD, { skip: 'z-' }); }
    box(5.3, 0.05, 0.17, 0, 1.07, 0.2, K.wood, WOOD, { skip: 'z-' }); // 분필 받침
    [-1.7, -1.55, 0.5, 1.2, 1.32].forEach((x, i) => rod([x, 1.11, 0.23], [x + 0.09, 1.11, 0.235], 0.012, K.wall, ['#ffffff', '#ffe08a', '#ffffff', '#ff9d8a', '#ffffff'][i], 6));
    box(0.2, 0.07, 0.09, -2.1, 1.13, 0.22, K.wood, '#c59a5e', { skip: 'y-' }); box(0.2, 0.025, 0.09, -2.1, 1.105, 0.225, K.cloth, '#3a3f46');
    // 급훈·태극기 틀, 시계
    box(1.72, 0.44, 0.04, 0, 2.84, 0.12, K.wood, WOOD, { skip: 'z-' }); box(0.7, 0.5, 0.04, -1.75, 2.84, 0.12, K.wood, WOOD, { skip: 'z-' });
    lathe(0, 0, 0, [[0.25, 0], [0.25, 0]], K.wood, WOOD, 4, { P: (u, v) => { const q = u * 2 * PI; return [1.75 + cos(q) * 0.27, 2.84 + sin(q) * 0.27, 0.1 + v * 0.05]; }, su: 1.7, sv: 0.05, nu: 24, nv: 1 });
  });
  // 교단과 교탁
  thing();
  box(6.6, 0.16, 1.25, 0, 0.08, -D / 2 + 0.75, K.wood, '#b57b48', { skip: 'y- z-' });
  box(6.7, 0.035, 1.32, 0, 0.17, -D / 2 + 0.77, K.wood, '#c58c57', { skip: 'z-' });
  thing();
  at(2.1, 0.185, -D / 2 + 1.0, 0, () => {
    box(0.9, 0.95, 0.5, 0, 0.475, 0, K.wood, '#b0733f', { skip: 'y-' }); box(1.02, 0.06, 0.62, 0, 0.98, 0, K.wood, '#c08650'); box(0.98, 0.09, 0.57, 0, 0.045, 0, K.wood, DARK, { skip: 'y-' });
    for (const s of [-1, 1]) box(0.36, 0.66, 0.025, s * 0.21, 0.5, 0.26, K.wood, '#bd8049', { skip: 'z-' });
    box(0.3, 0.035, 0.22, 0.12, 1.03, 0.02, K.cloth, '#3b6fb5', { ry: 0.15 });
  });
  // 오른쪽 앞 구석: 나무 장·책·낮은 책장·지구본·빗자루
  const books = (x, y, z, list, ry = 0) => at(x, y, z, ry, () => { let q = 0; for (const [w, h, c] of list) { box(w, h, 0.19, q + w / 2, h / 2, 0, K.cloth, c, { skip: 'y-' }); q += w + 0.004; } });
  thing();
  at(4.35, 0, -D / 2 + 0.42, 0, () => {
    box(1.15, 1.85, 0.5, 0, 0.98, 0, K.wood, '#a5693a', { skip: 'z- y-' }); box(1.25, 0.07, 0.58, 0, 1.93, 0, K.wood, '#b67a46'); box(1.2, 0.1, 0.54, 0, 0.05, 0, K.wood, DARK, { skip: 'y- z-' });
    for (const s of [-1, 1]) { box(0.5, 1.62, 0.03, s * 0.265, 1.0, 0.26, K.wood, '#b5783f', { skip: 'z-' }); blob(s * 0.06, 1.0, 0.3, 0.022, 0.022, 0.022, K.paint, '#5a4632'); }
    ['#c9604a', '#e0b04c', '#4f8f7a'].forEach((c, i) => box(0.36 - i * 0.03, 0.055, 0.24, -0.25 + i * 0.015, 1.995 + i * 0.057, 0, K.cloth, c, { ry: i * 0.12, skip: 'y-' }));
    books(0.1, 1.965, 0, [[0.06, 0.27, '#3f6fa0'], [0.05, 0.24, '#d9c08a'], [0.07, 0.28, '#5f8f5a'], [0.05, 0.25, '#b5523b']]);
  });
  thing();
  at(5.65, 0, -D / 2 + 0.42, 0, () => {
    for (const s of [-1, 1]) box(0.05, 0.95, 0.42, s * 0.5, 0.475, 0, K.wood, '#a5693a', { skip: 'y-' });
    for (const y of [0.07, 0.48, 0.93]) box(1.0, 0.05, 0.42, 0, y, 0, K.wood, '#b67a46'); plate(1, 0.95, 0, 0.475, -0.19, K.wood, DARK);
    books(-0.42, 0.095, 0.02, [[0.07, 0.3, '#4f7fb5'], [0.06, 0.27, '#d0793f'], [0.08, 0.31, '#5f9a68'], [0.05, 0.26, '#e6d5a8'], [0.07, 0.3, '#a94a45']]);
    books(-0.42, 0.505, 0.02, [[0.06, 0.28, '#d9a83f'], [0.08, 0.32, '#55707f'], [0.06, 0.29, '#c05a45'], [0.07, 0.27, '#6f9a78'], [0.06, 0.3, '#3f6fa0'], [0.08, 0.28, '#e6d5a8']]);
    // 지구본
    lathe(0, 0.955, 0, [[0.14, 0], [0.13, 0.03], [0.025, 0.05], [0.02, 0.13]], K.wood, DARK, 14); blob(0, 1.27, 0, 0.18, 0.18, 0.18, K.paint, '#3f8fc4', { n: 18, m: 12 });
    [[0.3, 0.1, 0.09, 0.07], [1.0, -0.05, 0.07, 0.08], [1.7, 0.09, 0.1, 0.06], [2.7, 0.02, 0.08, 0.08], [4.3, 0.05, 0.1, 0.09]].forEach(([q, y, a, b]) => blob(cos(q) * 0.13, 1.27 + y, sin(q) * 0.13, a * 0.7, b, a * 0.7, K.wall, q > 1.5 && q < 2 ? '#d9b45c' : '#6fb25a', { n: 8, m: 5 }));
    for (let i = 0; i < 10; i++) { const a = -1.2 + i * 0.28, b = a + 0.28; rod([cos(a) * 0.21, 1.27 + sin(a) * 0.21, 0], [cos(b) * 0.21, 1.27 + sin(b) * 0.21, 0], 0.01, K.paint, '#6b4a2e', 5); }
  });
  thing();
  rod([3.5, 0.3, -D / 2 + 0.35], [3.58, 1.5, -D / 2 + 0.16], 0.017, K.wood, '#c09058', 7); at(3.49, 0, -D / 2 + 0.37, 0, () => lathe(0, 0.02, 0, [[0.17, 0], [0.12, 0.17], [0.045, 0.32], [0.03, 0.38]], K.wicker, '#d9ae62', 12));
  thing(); box(0.36, 0.26, 0.18, -5.6, 2.9, -D / 2 + 0.2, K.paint, '#4a4640'); // 스피커

  // ───── 창 (오른쪽) ─────
  const plant = (x, y, z, k, c, pot) => {
    thing();
    lathe(x, y, z, [[0.065 * k, 0], [0.095 * k, 0.15 * k], [0.105 * k, 0.15 * k], [0.105 * k, 0.18 * k], [0.02, 0.165 * k]], K.wall, pot, 12);
    for (let i = 0; i < 7; i++) { const q = i * 2.4, t = 0.5 + (i % 3) * 0.25, w = 0.05 * k; add({ kind: K.wall, color: i % 2 ? c : '#5fa04c', nu: 2, nv: 4, smooth: true, su: 0.12, sv: 0.3, P: (u, v) => { const r = v * (0.17 - t * 0.06) * k, h = (0.16 + v * 0.3 * t + sin(v * PI) * 0.06) * k, a = (u - 0.5) * 2 * w * sin(PI * min(0.97, v * 0.85 + 0.12)); return [x + cos(q) * r - sin(q) * a, y + h - abs(u - 0.5) * -0.03, z + sin(q) * r + cos(q) * a]; } }); }
  };
  const windows = (side, list, WW, cols, plants) => list.forEach((cx, wi) => {
    onWall(side, room, () => {
      shell();
      add({ kind: K.view, color: '#ffffff', glow: 2.2, view: 1.05, emit: true, pane: true, su: WW, sv: WH, dens: 0.3, P: (u, v) => [cx + (u - 0.5) * WW, WY + v * WH, 0.112] });
      const F = (w, h, d, x, y, z, c = WOOD) => box(w, h, d, cx + x, y, z, K.wood, c, { skip: 'z-' });
      for (const s of [-1, 1]) { F(0.13, WH + 0.2, 0.14, s * (WW / 2 + 0.03), WY + WH / 2, 0.16); F(WW + 0.2, 0.12, 0.14, 0, WY + WH / 2 + s * (WH / 2 + 0.03), 0.165); }
      for (let i = 1; i < cols; i++) F(i === cols / 2 ? 0.12 : 0.055, WH, i === cols / 2 ? 0.11 : 0.07, -WW / 2 + (WW * i) / cols, WY + WH / 2, 0.15);
      F(WW, 0.08, 0.09, 0, WY + WH * 0.66, 0.152); F(WW, 0.04, 0.06, 0, WY + WH * 0.33, 0.145);
      F(WW + 0.34, 0.06, 0.36, 0, WY - 0.05, 0.27, '#b67a46'); // 창턱
      rod([cx - WW / 2 - 0.42, WY + WH + 0.2, 0.3], [cx + WW / 2 + 0.42, WY + WH + 0.2, 0.3], 0.025, K.wood, DARK, 8);
      for (const s of [-1, 1]) blob(cx + s * (WW / 2 + 0.45), WY + WH + 0.2, 0.3, 0.05, 0.05, 0.05, K.wood, DARK, { n: 8, m: 5 });
      // 묶은 커튼
      for (const s of [-1, 1]) {
        thing();
        const h = WH + 0.55;
        add({ kind: K.cloth, color: '#eee3cd', nu: 44, nv: 16, smooth: true, su: 0.7, sv: h, dens: 1.6, flip: s > 0, P: (u, v) => {
          const tie = 0.4, k = v < tie ? (tie - v) / tie : (v - tie) / (1 - tie), w = 0.2 + (v < tie ? 0.2 * Math.sqrt(k) : 0.42 * Math.sqrt(k) * (0.55 + 0.45 * k));
          return [cx + s * (WW / 2 + 0.34 - u * w), WY - 0.35 + v * h, 0.33 + sin(u * 30) * (0.012 + 0.022 * min(1, k * 3)) + 0.05 * sin(u * PI)];
        } });
        box(0.27, 0.07, 0.14, cx + s * (WW / 2 + 0.235), WY - 0.35 + h * 0.4, 0.35, K.cloth, '#d9c9a8', { skip: 'z-', rz: s * 0.1 });
      }
      if (plants) [-2, -1.45, -0.95, 0.6, 1.2, 1.9].forEach((x, i) => { if ((i + wi) % 5 !== 4) plant(cx + x, WY - 0.02, 0.33, [1.05, 0.8, 0.85, 1, 0.8, 1.2][i], ['#4f8f45', '#78b05a', '#5a9a50', '#4a8a58', '#7fb55a', '#4f9048'][i], ['#c8693f', '#cf7a4a', '#e9e2d4', '#8f8a80', '#d0773f', '#c4603a'][i]); });
    });
  });
  windows('r', WIN, WW, 4, true);

  // ───── 복도 쪽 (왼쪽): 미닫이문 2개 + 안쪽 창 ─────
  onWall('l', room, () => {
    shell();
    const F = (w, h, d, x, y, z, c = WOOD) => box(w, h, d, x, y, z, K.wood, c, { skip: 'z-' });
    for (const x of [-6.2, 6.2]) {
      F(1.3, 2.3, 0.1, x, 1.15, 0.13, DARK); F(1.06, 2.12, 0.06, x, 1.08, 0.18, '#b27744');
      for (const [y, h] of [[1.55, 0.8], [0.55, 0.6]]) { F(0.8, h, 0.03, x, y, 0.215, '#9a6338'); plate(0.68, h - 0.12, x, y, 0.235, y > 1 ? K.paint : K.wood, y > 1 ? '#8b938c' : '#b98050'); if (y > 1) { F(0.035, h, 0.02, x, y, 0.235); F(0.8, 0.035, 0.02, x, y, 0.235); } }
      blob(x + 0.43, 1.05, 0.24, 0.035, 0.035, 0.035, K.paint, '#c9a24a');
    }
    for (const x of [-2.6, 2.6]) {
      const w = 4.6, y = 1.95, h = 1.5;
      plate(w, h, x, y, 0.108, K.paint, '#7d857c', { dens: 0.8 });
      for (const s of [-1, 1]) { F(0.12, h + 0.2, 0.12, x + s * (w / 2 + 0.02), y, 0.15); F(w + 0.2, 0.12, 0.12, x, y + s * (h / 2 + 0.02), 0.155); }
      for (let i = 1; i < 6; i++) F(i % 2 ? 0.05 : 0.09, h, 0.07, x - w / 2 + (w * i) / 6, y, 0.14);
      F(w, 0.08, 0.08, x, y + 0.27, 0.142); F(w + 0.3, 0.05, 0.22, x, y - h / 2 - 0.06, 0.2, '#b67a46');
    }
  });

  // ───── 책상 + 거꾸로 올린 의자 ─────
  const desk = () => {
    const T = (a, b, r = 0.024) => rod(a, b, r, K.paint, STEEL, 7), foot = (x, y, z, s = 1) => rod([x, y, z], [x, y + 0.05 * s, z], 0.031, K.paint, '#5b5d60', 7);
    box(0.74, 0.045, 0.52, 0, 0.735, 0, K.wood, '#c98f58'); box(0.62, 0.11, 0.42, 0, 0.655, 0, K.paint, '#4e5459', { skip: 'y+' });
    for (const s of [-1, 1]) {
      for (const z of [-0.2, 0.2]) { T([s * 0.33, 0.02, z * 1.12], [s * 0.31, 0.71, z]); foot(s * 0.33, 0, z * 1.12); }
      T([s * 0.325, 0.18, -0.22], [s * 0.325, 0.18, 0.22], 0.018);
    }
    T([-0.325, 0.18, -0.2], [0.325, 0.18, -0.2], 0.018);
    // 의자 (앉는 판이 책상에 닿게 뒤집음)
    at(0, 0.76, 0.02, 0, () => {
      box(0.4, 0.035, 0.38, 0, 0.02, 0, K.wood, '#b97a45');
      box(0.4, 0.2, 0.03, 0, -0.33, 0.3, K.wood, '#b97a45', { rx: 0.06 }); // 등받이는 책상 앞으로 내려옴
      for (const s of [-1, 1]) {
        T([s * 0.17, 0.04, 0.17], [s * 0.18, 0.46, 0.2], 0.021); T([s * 0.17, 0.04, -0.16], [s * 0.18, 0.46, -0.2], 0.021); foot(s * 0.18, 0.44, 0.2); foot(s * 0.18, 0.44, -0.2);
        T([s * 0.18, 0.28, 0.185], [s * 0.18, 0.28, -0.185], 0.017); T([s * 0.17, 0.06, 0.17], [s * 0.17, -0.02, 0.29], 0.02); T([s * 0.17, -0.02, 0.29], [s * 0.17, -0.42, 0.305], 0.02);
      }
      T([-0.18, 0.28, 0.185], [0.18, 0.28, 0.185], 0.017);
    });
  };
  [-5.3, -3.9, -2.5, 2.7, 4.1, 5.5].forEach((z, i) => { thing(); at(5.15, 0, z, -PI / 2 + [0.04, -0.05, 0.03, -0.03, 0.05, -0.02][i], desk); });
  [-4.5, -3.1, 3.0, 4.4].forEach((z, i) => { thing(); at(-5.35, 0, z, PI / 2 + [0.05, -0.04, 0.03, -0.05][i], desk); });

  // ───── 뒷벽: 게시판 틀 + 사물함 ─────
  onWall('b', room, () => {
    shell();
    box(6.2, 1.4, 0.05, 0, 2.15, 0.125, K.wood, WOOD, { skip: 'z-' });
    thing();
    box(7.3, 0.06, 0.5, 0, 1.12, 0.36, K.wood, '#c08650', { skip: 'z-' }); box(7.2, 1.0, 0.44, 0, 0.59, 0.33, K.wood, '#a5693a', { skip: 'z- y-' }); box(7.1, 0.09, 0.4, 0, 0.045, 0.32, K.wood, DARK, { skip: 'z- y-' });
    const C = ['#8fb0c9', '#e3b98a', '#a3c094', '#d99a8c', '#e8d08c', '#a9a0c4'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const x = -3.3 + i * 0.6, y = 0.345 + r * 0.49; box(0.54, 0.43, 0.03, x, y, 0.565, K.paint, C[(i + r * 3) % 6], { skip: 'z-' }); box(0.1, 0.025, 0.025, x, y + 0.12, 0.59, K.paint, '#e9e6df', { skip: 'z-' }); }
    thing(); blob(2.4, 1.28, 0.36, 0.13, 0.13, 0.13, K.wall, '#d9772f', { n: 16, m: 10 });
    thing(); box(0.36, 0.3, 0.2, 1.6, 1.3, 0.36, K.cloth, '#4a74b8', { skip: 'y-' }); box(0.24, 0.14, 0.05, 1.6, 1.24, 0.48, K.cloth, '#3f65a5', { skip: 'z-' });
    thing(); box(0.32, 0.27, 0.18, -2.2, 1.285, 0.36, K.cloth, '#c9574e', { skip: 'y-' });
    books(-1.2, 1.15, 0.34, [[0.06, 0.27, '#3f6fa0'], [0.05, 0.24, '#d9c08a'], [0.07, 0.28, '#5f8f5a'], [0.05, 0.25, '#b5523b'], [0.06, 0.26, '#d9a83f']]);
    plant(-3.0, 1.15, 0.36, 1.35, '#4f8f45', '#c8693f');
  });
  // 청소함 + 쓰레기통
  thing(); at(-W / 2 + 0.42, 0, D / 2 - 0.6, PI / 2, () => { box(0.8, 1.9, 0.5, 0, 0.95, 0, K.wood, '#a5693a', { skip: 'y- z-' }); for (const s of [-1, 1]) box(0.36, 1.72, 0.03, s * 0.19, 0.96, 0.26, K.wood, '#b5783f', { skip: 'z-' }); });
  thing(); lathe(5.9, 0, D / 2 - 0.45, [[0.17, 0], [0.21, 0.5], [0.225, 0.5], [0.225, 0.54], [0.19, 0.53], [0.15, 0.05]], K.paint, '#5b8fb0', 18);
  return out;
}
