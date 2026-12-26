// 🖥️ 교육장 모양 목록 (docs/dev/graphics/training.md). 목표 그림 ref/graphics/training-goal.jpg
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs training
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, sign } = Math;
// 해 = 오른쪽 블라인드 사이로 낮게. 블라인드 아래 열린 틈은 밝은 칸, 날 사이는 줄무늬로 짐
export const room = {
  id: 'training', W: 15, D: 18, H: 3.2, floor: 'training', floorTint: '#6f7d90', flat: [102, 102, 102], bright: 1.3, floorGloss: 0.02, parts,
  sun: { dir: [1, 0.44, -0.24], color: [2.0, 1.75, 1.4], soft: 0.008 },
};
const WHITE = '#f1efea', DESK = '#eceae5', NAVY = '#0b2c50', BLUE = '#3272ae', SLATE = '#2f3c55', DARK = '#33373d', STEEL = '#a3a8ae', WOOD = '#c99a62';
const WIN = [-5, 0, 5], WW = 3.4, WY = 0.98, WH = 1.75; // 오른쪽 창 3개: 가운데 z · 폭 · 아래 높이 · 높이

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate, onWall } = createKit(), { W, D, H } = room;
  // 모서리가 둥근 폭신한 덩어리 (의자 방석·등받이)
  const puff = (w, h, d, x, y, z, kind, color, tip = 0) => {
    const f = (t, p) => sign(t) * abs(t) ** p;
    add({ kind, color, nu: 14, nv: 6, smooth: true, su: 2 * (w + d), sv: h + d, dens: 0.8, P: (u, v) => {
      const q = u * 2 * PI, k = (Math.max(0.015, Math.min(0.985, v)) - 0.5) * PI, c = f(cos(k), 0.4), b = f(sin(k), 0.55) * h / 2, a = f(cos(q), 0.42) * c * w / 2, e = -f(sin(q), 0.42) * c * d / 2;
      return [x + a, y + b * cos(tip) - e * sin(tip), z + b * sin(tip) + e * cos(tip)];
    } });
  };
  // ───── 방 ─────
  add({ kind: K.cloth, color: '#ffffff', floor: true, su: W, sv: D, dens: 2.4, P: (u, v) => [(u - 0.5) * W, 0, (0.5 - v) * D] });
  for (const side of ['f', 'b', 'l', 'r']) onWall(side, room, () => {
    const L = side === 'f' || side === 'b' ? W : D;
    const holes = side === 'r' ? WIN.map((z) => [(z - WW / 2) / L + 0.5, WY / H, (z + WW / 2) / L + 0.5, (WY + WH) / H]) : undefined;
    add({ kind: K.wall, color: WHITE, su: L, sv: H, dens: 1.3, holes, P: (u, v) => [(u - 0.5) * L, v * H, 0.1] });
    box(L, 0.12, 0.03, 0, 0.06, 0.115, K.paint, '#4a515b', { skip: 'z- y- x- x+' }); // 걸레받이
  });
  add({ kind: K.wall, color: '#f0efec', su: W, sv: D, P: (u, v) => [(u - 0.5) * W, H, (v - 0.5) * D] });
  // 천장: 1.2m 격자 틀 + 네모 등 16개
  for (let i = -6; i <= 6; i++) plate(D, 0.028, 0, 0, 0, K.wall, '#c4c6c8', { dens: 0.3, P: (u, v) => [i * 1.2 + (v - 0.5) * 0.028, H - 0.006, (u - 0.5) * -D] });
  for (let i = -7; i <= 7; i++) plate(W, 0.028, 0, 0, 0, K.wall, '#c4c6c8', { dens: 0.3, P: (u, v) => [(u - 0.5) * W, H - 0.007, i * 1.2 + (v - 0.5) * 0.028] });
  for (const x of [-5.4, -1.8, 1.8, 5.4]) for (const z of [-6.6, -1.8, 1.8, 6.6]) {
    for (const s of [-1, 1]) { box(1.2, 0.022, 0.035, x, H - 0.011, z + s * 0.29, K.paint, '#f2f2f0', { skip: 'y+' }); box(0.035, 0.022, 0.55, x + s * 0.583, H - 0.011, z, K.paint, '#f2f2f0', { skip: 'y+' }); }
    add({ kind: K.lamp, color: '#fff8ee', glow: 3.6, view: 1.7, su: 1.13, sv: 0.55, dens: 0.4, P: (u, v) => [x + (u - 0.5) * 1.13, H - 0.009, z + (v - 0.5) * 0.55] });
  }

  // ───── 앞벽: 큰 화면 · 나무 살 · 화이트보드 ─────
  onWall('f', room, () => {
    box(4.2, 2.45, 0.07, 0, 1.6, 0.135, K.paint, '#1d2127', { skip: 'z-' });
    add({ kind: K.lamp, color: '#2c5f9e', glow: 0.9, view: 0.12, emit: true, su: 4, sv: 2.25, dens: 0.2, P: (u, v) => [(u - 0.5) * 4, 1.6 + (v - 0.5) * 2.25, 0.174] }); // 화면 불빛 (그림은 arena-training.js)
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) box(0.055, H - 0.14, 0.05, s * 2.68 + (i - 3.5) * 0.1, H / 2 + 0.06, 0.128, K.wood, i % 3 ? WOOD : '#c08f58', { skip: 'z- y+ y-' }); // 나무 살
    for (const s of [-1, 1]) plate(0.8, H - 0.14, s * 2.68, H / 2 + 0.06, 0.104, K.wood, '#8a623a');
    box(1.9, 1.2, 0.035, 4.7, 1.62, 0.115, K.paint, '#b4b9be', { skip: 'z-' }); box(1.7, 0.03, 0.09, 4.7, 1.02, 0.16, K.paint, '#b4b9be', { skip: 'z-' });
    for (const [x, c] of [[4.3, '#2f6fb0'], [4.45, '#d0433c'], [4.6, '#33373d']]) rod([x, 1.045, 0.17], [x + 0.12, 1.045, 0.175], 0.011, K.paint, c, 6);
    box(0.17, 0.045, 0.06, 5.1, 1.055, 0.165, K.cloth, '#4a515b');
  });
  // 강사 탁자 (남색 앞판) + 노트북·마이크
  const laptop = (x, y, z, ry, c = '#565c64') => at(x, y, z, ry, () => {
    box(0.34, 0.018, 0.24, 0, 0.009, 0, K.paint, c, { skip: 'y-' }); plate(0.3, 0.11, 0, 0, 0, K.cloth, '#24282e', { P: (u, v) => [(u - 0.5) * 0.29, 0.0195, -0.02 - (v - 0.5) * 0.11] });
    at(0, 0.02, -0.115, 0, () => { box(0.34, 0.225, 0.012, 0, 0.108, -0.03, K.paint, c, { rx: -0.27 }); add({ kind: K.paint, color: '#16202c', su: 0.31, sv: 0.19, P: (u, v) => { const h = 0.013 + v * 0.19; return [(u - 0.5) * 0.31, h + 0.002, -0.0005 - (h - 0.108) * 0.277 - 0.022]; } }); });
  });
  const cup = (x, y, z, c = '#f5f3ee', lid = '#4a5560') => { lathe(x, y, z, [[0.027, 0], [0.038, 0.1], [0.034, 0.1]], K.wall, c, 10); if (lid) lathe(x, y + 0.098, z, [[0.041, 0], [0.041, 0.014], [0.034, 0.024], [0.003, 0.025]], K.paint, lid, 10); };
  const books = (x, y, z, list, ry = 0) => at(x, y, z, ry, () => list.forEach(([w, h, d, c, r = 0], i) => { const y0 = list.slice(0, i).reduce((s, q) => s + q[1], 0); box(w, h, d, 0, y0 + h / 2, 0, K.cloth, c, { ry: r, skip: 'y-' }); box(w - 0.02, h * 0.62, d + 0.002, 0.006, y0 + h / 2, 0, K.wall, '#f3ecdc', { ry: r, skip: 'y- y+ x-' }); }));
  thing();
  at(-4.75, 0, -D / 2 + 1.25, 0, () => {
    box(1.7, 0.05, 0.7, 0, 0.765, 0, K.paint, DESK); box(1.6, 0.66, 0.05, 0, 0.41, 0.3, K.paint, NAVY); box(1.6, 0.05, 0.01, 0, 0.62, 0.327, K.paint, BLUE, { skip: 'z-' });
    for (const s of [-1, 1]) box(0.05, 0.74, 0.62, s * 0.81, 0.37, 0, K.paint, NAVY, { skip: 'y+' });
    laptop(-0.25, 0.79, -0.02, PI, STEEL); books(0.5, 0.79, 0, [[0.24, 0.03, 0.18, '#8a5a3a'], [0.2, 0.025, 0.16, '#d9b45c', 0.2]], 0.3); cup(0.15, 0.79, 0.05);
  });
  // 나무 연설대 + 마이크
  thing();
  at(-2.95, 0, -D / 2 + 1.35, 0.12, () => {
    box(0.66, 0.05, 0.5, 0, 0.03, 0, K.wood, '#a8743f', { skip: 'y-' }); box(0.46, 0.94, 0.34, 0, 0.52, 0, K.wood, '#c28a4f', { skip: 'y-' });
    for (const s of [-1, 1]) box(0.035, 0.96, 0.38, s * 0.235, 0.52, 0, K.wood, '#a8743f', { skip: 'y-' });
    box(0.66, 0.045, 0.48, 0, 1.055, 0, K.wood, '#cf9a5e', { rx: -0.16 }); box(0.66, 0.06, 0.03, 0, 1.05, 0.24, K.wood, '#a8743f');
    rod([0.12, 1.06, 0], [0.14, 1.3, -0.04], 0.008, K.paint, DARK, 6); blob(0.143, 1.32, -0.045, 0.02, 0.032, 0.02, K.cloth, '#22252a', { n: 8, m: 6 });
  });
  // 천장 프로젝터
  thing();
  rod([0, H, -3.6], [0, H - 0.14, -3.6], 0.022, K.paint, STEEL, 8); box(0.42, 0.13, 0.34, 0, H - 0.2, -3.6, K.paint, '#ecebe7'); lathe(0, 0, 0, [[0.06, 0], [0.05, 0]], K.paint, '#26303c', 14, { P: (u, v) => { const q = u * 2 * PI, r = v ? 0.004 : 0.055; return [0.1 + cos(q) * r, H - 0.2 + sin(q) * r, -3.772]; }, nv: 1, su: 0.3, sv: 0.06, flip: true });

  // ───── 양옆 책상 6줄 (앞을 봄) ─────
  const chair = (c) => {
    puff(0.48, 0.1, 0.46, 0, 0.47, 0, K.cloth, c); puff(0.46, 0.44, 0.09, 0, 0.8, 0.235, K.cloth, c, 0.12);
    box(0.05, 0.3, 0.025, 0, 0.56, 0.25, K.paint, DARK, { rx: 0.1 }); rod([0, 0.08, 0], [0, 0.43, 0], 0.027, K.paint, DARK, 7);
    for (let i = 0; i < 5; i++) { const q = (i / 5) * 2 * PI + 0.3; rod([0, 0.1, 0], [cos(q) * 0.25, 0.055, sin(q) * 0.25], 0.02, K.paint, DARK, 5, 0.014); blob(cos(q) * 0.25, 0.028, sin(q) * 0.25, 0.026, 0.028, 0.026, K.paint, '#23262b', { n: 6, m: 4 }); }
  };
  const J = [0.12, -0.2, 0.3, -0.08, 0.22, -0.31, 0.05, 0.17, -0.14, 0.26, -0.24, 0.02];
  for (const s of [-1, 1]) for (let r = 0; r < 6; r++) {
    const z = -5.4 + r * 2.1, t = r * 2 + (s > 0 ? 1 : 0);
    thing();
    at(s * 5.0, 0, z, 0, () => {
      box(2.6, 0.05, 0.62, 0, 0.745, 0, K.paint, DESK); box(2.44, 0.34, 0.025, 0, 0.53, -0.24, K.paint, '#dddbd6', { skip: 'y+' });
      for (const q of [-1, 1]) box(0.045, 0.72, 0.56, q * 1.25, 0.36, 0, K.paint, '#e4e2dd', { skip: 'y+ y-' });
      [-0.85, 0, 0.85].forEach((x, k) => {
        const m = (t * 5 + k * 3) % 7, y = 0.77, o = J[(t + k * 4) % 12];
        if (m < 2) laptop(x + o * 0.3, y, 0.02, o * 0.5, m ? '#565c64' : STEEL);
        else if (m === 2) books(x + o * 0.2, y, 0, [[0.26, 0.035, 0.19, '#c9573f'], [0.24, 0.03, 0.18, '#2f7fd0', 0.18], [0.2, 0.03, 0.16, '#e0b04c', -0.12]], o);
        else if (m === 3) { cup(x + o * 0.4, y, -0.08); books(x + 0.24, y, 0.03, [[0.24, 0.022, 0.18, '#2f7fd0']], 0.2); }
        else if (m === 4) books(x + o * 0.2, y, 0.02, [[0.3, 0.012, 0.21, '#f3f0e8'], [0.24, 0.028, 0.18, '#3f8f6a', 0.15]], o * 0.6);
        else if (m === 5) cup(x + 0.1, y, 0.04, '#cfe3f2', '#f5f3ee');
        if (k === 1) box(0.2, 0.07, 0.03, x + 0.4, y + 0.033, -0.2, K.wall, '#ffffff', { rx: -0.3, skip: 'y-' }); // 이름표
      });
    });
    [-0.85, 0, 0.85].forEach((x, k) => { thing(); at(s * 5.0 + x + J[(t + k) % 12] * 0.15, 0, z + 0.62 + abs(J[(t * 3 + k) % 12]) * 0.3, J[(t + k * 5) % 12] * 1.2, () => chair((r + k + (s > 0 ? 1 : 0)) % 3 === 2 ? SLATE : BLUE)); });
  }

  // ───── 창 3개 + 블라인드 (오른쪽) ─────
  onWall('r', room, () => WIN.forEach((cx) => {
    shell();
    add({ kind: K.view, color: '#ffffff', glow: 2.4, view: 1.05, emit: true, pane: true, su: WW, sv: WH, dens: 0.3, P: (u, v) => [cx + (u - 0.5) * WW, WY + v * WH, 0.112] });
    const F = (w, h, d, x, y, z) => box(w, h, d, cx + x, y, z, K.paint, '#f4f3ef', { skip: 'z-' });
    for (const s of [-1, 1]) { F(0.07, WH + 0.14, 0.09, s * (WW / 2 + 0.02), WY + WH / 2, 0.14); F(WW + 0.1, 0.07, 0.09, 0, WY + WH / 2 + s * (WH / 2 + 0.02), 0.142); }
    F(0.05, WH, 0.05, 0, WY + WH / 2, 0.13); F(WW + 0.16, 0.035, 0.2, 0, WY - 0.05, 0.2);
    thing();
    F(WW + 0.06, 0.08, 0.1, 0, WY + WH + 0.01, 0.235); // 블라인드 머리
    for (let i = 0; i < 12; i++) box(WW - 0.02, 0.007, 0.075, cx, WY + WH - 0.09 - i * 0.092, 0.235, K.paint, '#fbfaf6', { rx: 0.42, dens: 1.2, skip: 'x- x+' });
    F(WW - 0.02, 0.028, 0.05, 0, WY + WH - 0.09 - 12 * 0.092, 0.235);
    for (const x of [-1.2, 0, 1.2]) rod([cx + x, WY + WH, 0.275], [cx + x, WY + WH - 1.19, 0.275], 0.004, K.wall, '#e4e2dc', 4);
    rod([cx + 1.55, WY + WH, 0.295], [cx + 1.55, WY + 0.55, 0.295], 0.007, K.paint, '#d8d6d0', 5);
  }));

  // ───── 화분 ─────
  const plant = (x, z, k, kind) => {
    thing();
    lathe(x, 0, z, [[0.15 * k, 0], [0.22 * k, 0.33 * k], [0.24 * k, 0.33 * k], [0.24 * k, 0.38 * k], [0.02, 0.35 * k]], K.wall, kind === 2 ? '#c9b89c' : '#efede8', 16);
    if (kind === 1) { rod([x, 0.35 * k, z], [x, 0.7 * k, z], 0.03 * k, K.wood, '#7d5636', 7); add({ kind: K.wall, color: '#4f9a4a', nu: 9, nv: 8, su: 1, sv: 0.9, P: (u, v) => { const q = u * 2 * PI, r = [0.02, 0.2, 0.28, 0.3, 0.27, 0.22, 0.15, 0.08, 0.004][Math.round(v * 8)] * k; return [x + cos(q) * r, (0.6 + v * 0.85) * k, z - sin(q) * r]; } }); return; }
    if (kind === 2) { rod([x, 0.35 * k, z], [x + 0.03, 0.75 * k, z], 0.035 * k, K.wood, '#7d5636', 7); for (const [a, b, c, r, q] of [[0, 1.05, 0, 0.3, '#57a04e'], [-0.24, 0.85, 0.06, 0.2, '#4a9145'], [0.25, 0.88, -0.05, 0.22, '#64ab55']]) blob(x + a * k, b * k, z + c * k, r * k, r * 0.92 * k, r * k, K.wall, q, { n: 9, m: 6, smooth: false }); return; }
    for (let i = 0; i < 13; i++) { const q = i * 2.4, t = 0.35 + (i % 4) * 0.22, w = 0.075 * k; add({ kind: K.wall, color: i % 2 ? '#4f9a4a' : '#69ad57', nu: 2, nv: 4, smooth: true, su: 0.16, sv: 0.5, P: (u, v) => { const r = v * (0.4 - t * 0.12) * k, h = (0.36 + v * 0.75 * t + sin(v * PI) * 0.14) * k, a = (u - 0.5) * 2 * w * sin(PI * Math.min(0.97, v * 0.85 + 0.12)); return [x + cos(q) * r - sin(q) * a, h + abs(u - 0.5) * 0.04, z + sin(q) * r + cos(q) * a]; } }); }
  };
  plant(-6.95, -7.6, 1.1, 1); plant(-6.2, -8.35, 1.05, 0); plant(-6.95, 6.9, 1.15, 2); plant(6.85, 8.25, 1.15, 0); plant(6.75, -8.3, 1.0, 1);
  // 왼쪽 벽 커피 자리
  thing();
  at(-W / 2 + 0.42, 0, -6.45, PI / 2, () => {
    box(1.25, 0.05, 0.5, 0, 0.84, 0, K.wood, '#a8743f'); box(1.12, 0.03, 0.42, 0, 0.3, 0, K.wood, '#8f6237'); for (const x of [-0.56, 0.56]) for (const z of [-0.19, 0.19]) box(0.045, 0.82, 0.045, x, 0.41, z, K.paint, DARK, { skip: 'y-' });
    at(0.33, 0.865, 0, 0, () => { box(0.3, 0.05, 0.3, 0, 0.025, 0, K.paint, '#2a2d32', { skip: 'y-' }); box(0.3, 0.3, 0.11, 0, 0.2, -0.095, K.paint, '#30343a'); box(0.3, 0.09, 0.3, 0, 0.37, 0, K.paint, '#3a3f46'); lathe(0, 0.05, 0.04, [[0.06, 0], [0.085, 0.05], [0.08, 0.13], [0.055, 0.16], [0.004, 0.165]], K.paint, '#6b4a34', 14); });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) lathe(-0.42 + i * 0.1, 0.865 + j * 0.045, 0.05, [[0.026, 0], [0.036, 0.09], [0.032, 0.09]], K.wall, '#f7f5f0', 10);
    lathe(-0.05, 0.865, 0.02, [[0.1, 0], [0.13, 0.05], [0.125, 0.055], [0.09, 0.015], [0.004, 0.012]], K.wall, '#e9dcc4', 14); [[0, 0.03, '#d98a3f'], [0.05, 0, '#c9573f'], [-0.045, 0.01, '#e0b04c']].forEach(([a, b, c]) => blob(-0.05 + a, 0.91, 0.02 + b, 0.035, 0.035, 0.035, K.wall, c, { n: 8, m: 5 }));
  });

  // ───── 뒷벽: 다과 탁자 · 정수기 · 비상문 · 포스터 틀 ─────
  thing();
  at(-2.6, 0, D / 2 - 0.55, PI, () => {
    box(2.2, 0.05, 0.7, 0, 0.765, 0, K.paint, DESK); box(2.1, 0.72, 0.03, 0, 0.37, 0.3, K.cloth, BLUE, { skip: 'y-' }); for (const s of [-1, 1]) box(0.03, 0.74, 0.6, s * 1.04, 0.37, 0, K.cloth, BLUE, { skip: 'y- y+' });
    lathe(0.75, 0.79, 0, [[0.1, 0], [0.11, 0.05], [0.1, 0.27], [0.06, 0.32], [0.02, 0.35], [0.004, 0.36]], K.paint, '#8d949b', 16); box(0.03, 0.03, 0.08, 0.75, 0.87, 0.13, K.paint, DARK);
    for (let i = 0; i < 6; i++) lathe(0.28 + (i % 3) * 0.1, 0.79 + (i > 2 ? 0.045 : 0), 0.08, [[0.026, 0], [0.036, 0.09], [0.032, 0.09]], K.wall, '#f7f5f0', 10);
    lathe(-0.35, 0.79, 0, [[0.24, 0], [0.27, 0.02], [0.004, 0.015]], K.paint, '#d5d8da', 20);
    ['#e0b04c', '#d0433c', '#7a4a2a', '#2f9a5a', '#e8843f'].forEach((c, i) => { for (const r of [0.1, 0.18]) { const q = i * 1.26 + r * 5; box(0.08, 0.035, 0.05, -0.35 + cos(q) * r, 0.825, sin(q) * r, K.paint, c, { ry: q }); } });
    box(0.26, 0.3, 0.17, -0.85, 0.94, 0, K.wall, '#f0dcb0', { skip: 'y-' }); box(0.262, 0.09, 0.172, -0.85, 0.96, 0, K.wall, '#d0793f', { skip: 'y- y+' });
  });
  thing();
  at(-0.6, 0, D / 2 - 0.36, PI, () => {
    box(0.36, 1.02, 0.36, 0, 0.51, 0, K.paint, '#f0f1f1', { skip: 'y-' }); box(0.28, 0.2, 0.02, 0, 0.76, 0.18, K.paint, '#c9ced3', { skip: 'z-' });
    lathe(0, 1.02, 0, [[0.07, 0], [0.15, 0.06], [0.155, 0.36], [0.12, 0.42], [0.004, 0.43]], K.paint, '#86bfe6', 18);
    box(0.05, 0.04, 0.05, -0.06, 0.8, 0.21, K.paint, '#2f7fd0'); box(0.05, 0.04, 0.05, 0.06, 0.8, 0.21, K.paint, '#d0433c');
  });
  onWall('b', room, () => { // 벽을 마주 보고 왼쪽 = 게임의 +x
    shell();
    box(1.16, 2.28, 0.07, -4.6, 1.14, 0.12, K.paint, '#5c646e', { skip: 'z- y-' }); box(1.0, 2.18, 0.05, -4.6, 1.09, 0.15, K.paint, '#9aa4af', { skip: 'z- y-' });
    box(0.2, 0.9, 0.015, -4.85, 1.42, 0.178, K.paint, '#dfe8ee', { skip: 'z-' }); rod([-4.22, 0.92, 0.215], [-4.22, 1.22, 0.215], 0.014, K.paint, '#d9dbdd', 8);
    box(1.62, 1.62, 0.045, -2.0, 1.75, 0.12, K.wood, WOOD, { skip: 'z-' }); // 포스터 틀
    lathe(0, 0, 0, [[0.24, 0], [0.24, 0]], K.paint, '#30343a', 4, { P: (u, v) => { const q = u * 2 * PI; return [4.6 + cos(q) * 0.255, 2.55 + sin(q) * 0.255, 0.1 + v * 0.045]; }, su: 1.6, sv: 0.045, nu: 24, nv: 1 });
  });
  thing(); lathe(3.55, 0, D / 2 - 0.42, [[0.15, 0], [0.19, 0.44], [0.2, 0.44], [0.2, 0.48], [0.165, 0.47], [0.13, 0.05]], K.paint, '#4a515b', 16);
  return out;
}
