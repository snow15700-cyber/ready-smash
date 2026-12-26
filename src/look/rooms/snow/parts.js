// ❄️ 눈 오는 밤 모양 목록 (docs/dev/graphics/snow.md). 목표 그림 ref/graphics/snow-goal.jpg
// 움직이지 않는 마을 전체(젖은 돌길·눈밭·가게·집·나무·울타리·가로등·소품). 하늘·눈·전구 알갱이·썰매는 arena-snow.js
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs snow 0.6
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, min, max, hypot, atan2, round, floor } = Math;

// 이 방에만 있는 결 (그리는 쪽은 arena-snow.js의 셰이더): 8 가로 판자벽 · 9 눈
const SIDING = 8, SNOW = 9;
export const ROAD = 12; // 길 너비
export const cx = (z) => (z < -10 ? (z + 10) ** 2 * 0.045 : z > 10 ? -((z - 10) ** 2) * 0.045 : 0); // 길 가운데 선 (양 끝에서 휘어짐). floors.js 'snow'의 식과 같게
const turn = (z) => atan2(cx(z + 0.5) - cx(z - 0.5), 1);

// 밤하늘·달빛은 r/b 비율을 같게(COOL) → 셰이더가 구운 빛에서 등불 몫만 떼어 스매시 연출 때 끌 수 있음
export const COOL = 0.58, LAMP = '#ffb04e';
const cool = (k) => [COOL * k, 0.73 * k, k];
export const room = {
  id: 'snow', W: 13, D: 20, H: 9, floor: 'snow', floorTint: '#5a5048', flat: [70, 74, 92], bright: 0.6, floorGloss: 0.1, envSky: '#2a5590', parts,
  sun: { dir: [-5, 9, -3], color: cool(0.5), soft: 0.12 },
  sky: (y) => cool(y > 0 ? 0.62 + 0.25 * y : 0.2),
};
// 전구·연기·별처럼 arena-snow.js가 놓을 것들의 자리 (parts()가 채움)
export const fx = { bulbs: [], wires: [], lamps: [], chimneys: [], signs: [], tree: null };
const WARM = 0xffb840, MULTI = [0xff5a5a, 0xffd84a, 0x5ad2ff, 0x7dff8a, 0xff8ad8, 0xffb840];

const IRON = '#23262e', TRUNK = '#5e4030', GREEN = '#1f6b43', WHITE = '#f1f4fa', STONE = '#8b8d95', WOODD = '#4a3024', WOODL = '#9a6b42', TRIM = '#cfc8bb';
const noise = (x, z) => 0.5 + 0.22 * sin(x * 0.9 + z * 0.6) + 0.16 * sin(x * 1.7 - z * 1.3 + 2) + 0.12 * sin(z * 2.9 + x * 0.5 + 4);

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate } = createKit();
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  Object.assign(fx, { bulbs: [], wires: [], lamps: [], chimneys: [], signs: [], tree: null });
  const bulb = (x, y, z, c = WARM, ph = rnd() * 6.28) => fx.bulbs.push([x, y, z, c, ph]);
  // a→b 처진 전구 줄
  const string = (a, b, sag, step, wire = true) => {
    const n = max(2, round(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)); let prev = null;
    for (let i = 0; i <= n; i++) {
      const k = i / n, p = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * k); p[1] -= sag * 4 * k * (1 - k);
      bulb(p[0], p[1] - 0.03, p[2], WARM, i * 0.7 + a[0]);
      if (wire && prev) fx.wires.push(...prev, ...p); prev = p;
    }
  };
  const glowO = (glow, view = 0.12) => ({ glow, view, emit: true, ghost: true, dens: 0.1 }); // 전구 줄이 비추는 빛 (눈에는 가는 전선으로)
  const torus = (x, y, z, R, r, kind, color, o = {}) => add({ kind, color, nu: 14, nv: 6, su: 2 * PI * R, sv: 2 * PI * r, P: (u, v) => { const a = u * 2 * PI, b = v * 2 * PI, q = R + r * cos(b); return [x + cos(a) * q, y + sin(a) * q, z + sin(b) * r]; }, ...o });
  // 울퉁불퉁한 낮은 폴리곤 덩어리 (면마다 판판하게 구워짐)
  const lump = (x, y, z, r, amt, kind, color, { n = 8, m = 5, sy = 1, dens = 0.8 } = {}) => {
    const g = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const h = (j / m - 0.5) * PI * 0.995, a = ((i + (j % 2) * 0.5) / n) * 2 * PI, k = r * (1 + (rnd() - 0.5) * amt * (j && j < m ? 1 : 0)); g.push([x + cos(a) * cos(h) * k, y + sin(h) * k * sy, z - sin(a) * cos(h) * k]); }
    add({ kind, color, nu: n, nv: m, su: 2 * PI * r, sv: PI * r * sy, dens, P: (u, v) => { const i = min(n - 1, floor(u * n)), j = min(m - 1, floor(v * m)), f = u * n - i, q = v * m - j, G = (a, b) => g[b * n + (a % n)]; const A = G(i, j), B = G(i + 1, j), C = G(i, j + 1), D = G(i + 1, j + 1); return A.map((_, k) => (A[k] * (1 - f) + B[k] * f) * (1 - q) + (C[k] * (1 - f) + D[k] * f) * q); } });
  };

  // ───── 땅 ─────
  add({ kind: K.wall, color: '#ffffff', floor: true, su: room.W, sv: room.D, dens: 2.3, P: (u, v) => [(u - 0.5) * room.W, 0, (0.5 - v) * room.D] });
  for (const [a, b] of [[-10, -46], [46, 10]]) add({ kind: K.wall, color: '#ffffff', floor: true, nu: 2, nv: 36, su: 13, sv: 36, dens: 0.45, P: (u, v) => { const z = a + (b - a) * v; return [cx(z) + (u - 0.5) * 13.4, 0, z]; } });
  const hill = (x, z) => { const far = min(1, max(0, (hypot(x, z) - 30) / 60)); return 0.16 + 0.12 * noise(x, z) + far * (sin(x * 0.05) * cos(z * 0.04) + 1) * 3; };
  add({ kind: SNOW, color: '#e6ecf8', nu: 56, nv: 56, su: 320, sv: 320, dens: 0.022, P: (u, v) => { const x = (u - 0.5) * 320, z = (0.5 - v) * 320; return [x, abs(z) < 50 && abs(x - cx(z)) < 13 ? -0.5 : hill(x, z) - 0.03, z]; } });
  // 길 양옆 눈밭: 경계석에서 시작해 바깥 끝은 큰 눈밭 밑으로 숨음
  for (const [s, w] of [[-1, 15], [1, 15]]) for (const [z0, z1, dens] of [[-46, -14, 0.3], [-14, 14, 0.62], [14, 46, 0.3]]) add({ kind: SNOW, color: '#eaf0fa', nu: 14, nv: 32, su: w, sv: z1 - z0, dens, P: (u, v) => { const z = z1 + (z0 - z1) * v, d = s > 0 ? u : 1 - u, x = cx(z) + s * (ROAD / 2 + 0.3 + d * w); return [x, d > 0.93 ? -0.3 : d < 0.001 ? 0.12 : hill(x, z) - (d < 0.08 ? 0.06 : 0), z]; } });
  for (const s of [-1, 1]) for (let z = -46; z < 46;) { // 경계석
    const L = abs(z) < 21 ? 1.15 : 2, m = z + L / 2; at(cx(m) + s * (ROAD / 2 + 0.17), 0, m, turn(m), () => box(0.34, 0.17, (L * 0.975) / cos(turn(m)), 0, 0.085, 0, K.wall, rnd() < 0.5 ? '#7f828c' : '#8d909a', { skip: 'y-' + (s > 0 ? ' x+' : ' x-') + (L > 1.5 ? ' z- z+' : '') })); z += L;
  }

  // ───── 창문 · 집 ─────
  const pane = (w, h, x, y, z, lit, o = {}) => plate(w, h, x, y, z, lit ? K.lamp : K.paint, lit ? LAMP : '#27344f', lit ? { view: 1, dens: 0.3, ...o } : { dens: 0.3 });
  const window2 = (x, y, F, lit, far, w = 0.9, h = 1.25) => {
    if (!far) plate(w + 0.18, h + 0.1, x, y, F + 0.02, K.wall, TRIM, { dens: 0.6 });
    pane(w, h, x, y, F + 0.035, lit);
    plate(0.06, h, x, y, F + 0.05, K.wall, TRIM, { dens: 0.3 }); plate(w, 0.05, x, y + 0.12, F + 0.05, K.wall, TRIM, { dens: 0.3 });
    box(w + 0.26, 0.13, 0.2, x, y - h / 2 - 0.05, F + 0.1, K.wall, TRIM, { skip: 'z- y+', dens: 0.6 }); box(w + 0.26, 0.09, 0.22, x, y - h / 2 + 0.05, F + 0.1, SNOW, WHITE, { skip: 'z- y-', dens: 0.6 });
    if (!far) { box(w + 0.3, 0.13, 0.14, x, y + h / 2 + 0.08, F + 0.07, K.wall, TRIM, { skip: 'z- y+', dens: 0.6 }); box(w + 0.3, 0.06, 0.16, x, y + h / 2 + 0.17, F + 0.07, SNOW, WHITE, { skip: 'z- y-', dens: 0.6 }); }
  };
  const wreath = (x, y, z, s) => {
    torus(x, y, z, 0.25 * s, 0.085 * s, K.cloth, '#2c7a45', { dens: 0.8 }); blob(x, y - 0.24 * s, z + 0.07 * s, 0.09 * s, 0.07 * s, 0.05 * s, K.cloth, '#d8343a', { n: 6, m: 4 });
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.5; blob(x + cos(a) * 0.25 * s, y + sin(a) * 0.25 * s, z + 0.09 * s, 0.035, 0.035, 0.035, K.paint, '#d8343a', { n: 5, m: 3 }); }
  };
  // 앞(+z)이 길 쪽. wall = [결, 색]
  const house = (x, z, ry, { w, h, d = 6.5, wall: [wk, wc], shop = false, awn = '#1f7a4c', far = false, sign = false }) => {
    thing();
    const F = d / 2, rh = min(2.6, d * 0.4), hd = F + 0.38, S = 3.3, W2 = w / 2, wd = far ? 0.35 : 0.7;
    const T = (a, b, c) => [x + a * cos(ry) + c * sin(ry), b, z - a * sin(ry) + c * cos(ry)];
    at(x, 0, z, ry, () => {
      const y0 = shop ? S : 0; plate(w, h - y0, 0, (h + y0) / 2, F, wk, wc, { dens: wd });
      for (const s of [-1, 1]) {
        at(s * W2, 0, 0, s * PI / 2, () => { plate(d, h, 0, h / 2, 0, wk, wc, { dens: wd * 0.7 }); add({ kind: wk, color: wc, su: d, sv: rh, dens: wd * 0.7, P: (u, v) => [(u - 0.5) * d * (1 - v), h + rh * v, 0] }); });
        at(s * (W2 + 0.26), 0, 0, s * PI / 2, () => add({ kind: SNOW, color: WHITE, nu: 2, su: d, sv: 0.3, dens: 0.4, P: (u, v) => [(u * 2 - 1) * hd, h + 0.04 + (rh + 0.02) * (1 - abs(u * 2 - 1)) + 0.24 * v, 0] })); // 지붕 눈 옆면
      }
      at(0, 0, -F, PI, () => plate(w, h, 0, h / 2, 0, K.wall, wc, { dens: 0.12 }));
      // 지붕: 두툼한 눈 + 어두운 처마
      for (const s of [0, PI]) at(0, 0, 0, s, () => {
        add({ kind: SNOW, color: WHITE, nu: 8, nv: 4, su: w + 0.52, sv: hypot(hd, rh), dens: s ? 0.15 : wd * 0.7, P: (u, v) => [(u - 0.5) * (w + 0.52), h + 0.28 + rh * v + 0.03 * sin(u * 9 + x) * (1 - v), hd * (1 - v)] });
        if (s) return;
        plate(w + 0.52, 0.26, 0, h + 0.15, hd, SNOW, WHITE, { dens: 0.5 }); plate(w + 0.5, 0.2, 0, h - 0.08, hd - 0.02, K.wood, '#3c2a26', { dens: 0.5 });
        add({ kind: K.wood, color: '#3c2a26', su: w + 0.5, sv: 0.4, dens: 0.4, P: (u, v) => [(u - 0.5) * (w + 0.5), h - 0.18, F + v * 0.38 - 0.02], flip: true });
      });
      if (w > 5) { // 지붕창
        const dx = (rnd() - 0.5) * w * 0.3, y = h + 0.62, z1 = F - 0.35;
        box(1.25, 1.35, 1.6, dx, y + 0.12, z1 - 0.8, wk, wc, { skip: 'y- y+ z-', dens: 0.5 }); window2(dx, y + 0.06, z1, true, true, 0.7, 0.8);
        add({ kind: wk, color: wc, su: 1.25, sv: 0.4, dens: 0.4, P: (u, v) => [dx + (u - 0.5) * 1.25 * (1 - v), y + 0.79 + 0.42 * v, z1] });
        for (const s of [-1, 1]) box(0.95, 0.16, 1.95, dx + s * 0.36, y + 1.04, z1 - 0.72, SNOW, WHITE, { rz: -s * 0.6, skip: 'y- z-', dens: 0.5 });
      }
      const px = w * (rnd() < 0.5 ? -0.3 : 0.3), py = h + rh * 0.75; // 굴뚝
      box(0.6, 1.7, 0.6, px, py, -d * 0.12, K.brick, '#8a4a38', { skip: 'y-', dens: 0.4 }); box(0.76, 0.2, 0.76, px, py + 0.92, -d * 0.12, SNOW, WHITE, { dens: 0.4 });
      fx.chimneys.push(T(px, py + 1.05, -d * 0.12));
      // 위층 창
      const nW = max(2, floor(w / (far ? 1.75 : 1.9))), rows = shop ? floor((h - S - 0.3) / 1.9) : floor((h - 0.4) / 2.1);
      for (let f = 0; f < rows; f++) for (let i = 0; i < nW; i++) window2(-W2 + (w / nW) * (i + 0.5), shop ? S + 1.05 + f * 1.95 : 1.25 + f * 2.1, F, rnd() < 0.7, far, far ? 0.8 : 0.9, far ? 1.1 : 1.2);
      // 처마 전구
      at(0, h - 0.12, F + 0.34, PI, () => plate(w, 0.03, 0, 0, 0, K.lamp, LAMP, glowO(far ? 16 : 34)));
      string(T(-W2, h - 0.12, F + 0.42), T(W2, h - 0.12, F + 0.42), 0.02, far ? 0.55 : 0.34, false);
      if (!shop) return;
      // ── 1층 가게 ──
      const xa = -W2 + 1.5, xb = W2 - 0.3, pw = (xb - xa) / 3;
      plate(w, S, 0, S / 2, F, K.wood, WOODD, { dens: 0.6 });
      box(xb - xa + 0.1, 0.5, 0.14, (xa + xb) / 2, 0.36, F + 0.07, K.wood, '#573828', { skip: 'z- y-', dens: 0.8 });
      for (let i = 0; i < 3; i++) plate(pw - 0.07, 1.72, xa + pw * (i + 0.5), 1.5, F + 0.04, K.lamp, LAMP, { view: 1.5, glow: 4.4, emit: true, dens: 0.3 });
      for (let i = 0; i <= 3; i++) box(0.09, 1.76, 0.12, xa + pw * i, 1.5, F + 0.06, K.wood, '#3d2820', { skip: 'z- y- y+', dens: 0.6 });
      for (const q of [-W2 + 0.14, W2 - 0.1]) box(0.24, S, 0.18, q, S / 2, F + 0.09, K.wood, '#5c3a2a', { skip: 'z- y- y+', dens: 0.7 });
      const X = -W2 + 0.82; // 문
      box(1.1, 2.3, 0.1, X, 1.25, F + 0.05, K.wood, '#402a20', { skip: 'z- y-', dens: 0.7 }); plate(0.88, 2.12, X, 1.2, F + 0.11, K.wood, '#7d3428', { dens: 1 });
      for (const y of [0.62, 1.75]) plate(0.6, y > 1 ? 0.8 : 0.62, X, y, F + 0.12, K.wood, '#682a21', { dens: 1 }); blob(X + 0.33, 1.15, F + 0.16, 0.035, 0.035, 0.035, K.paint, '#e0b050', { n: 6, m: 4 });
      wreath(X, 1.72, F + 0.17, 0.85); wreath((xa + xb) / 2, 2.32, F + 0.98, 0.5);
      box(w, 0.3, 0.42, 0, S - 0.12, F + 0.2, K.wood, '#7a5236', { skip: 'z-', dens: 0.8 }); box(w + 0.04, 0.13, 0.5, 0, S + 0.09, F + 0.22, SNOW, WHITE, { skip: 'z- y-', dens: 0.7 });
      const n = round((w - 0.2) / 0.42), sw = (w - 0.2) / n, za = F + 0.12, zb = F + 1.2, ya = 2.98, yb = 2.44; // 줄무늬 차양
      for (let i = 0; i < n; i++) {
        const l = -W2 + 0.1 + sw * i, c = i % 2 ? '#efeadd' : awn;
        add({ kind: K.cloth, color: c, su: sw, sv: 1.2, dens: 0.6, P: (u, v) => [l + sw * u, yb + (ya - yb) * v, zb + (za - zb) * v] });
        add({ kind: K.cloth, color: c, su: sw, sv: 0.24, dens: 0.7, nu: 4, P: (u, v) => [l + sw * u, yb - (1 - v) * (0.17 + 0.07 * sin(u * PI)), zb] });
      }
      for (const s of [-1, 1]) add({ kind: K.cloth, color: awn, su: 1.1, sv: 0.6, dens: 0.4, flip: s < 0, P: (u, v) => [s * (W2 - 0.1), yb + (ya - yb) * u * v + (1 - v) * 0.02, zb + (za - zb) * u] });
      string(T(-W2 + 0.2, S - 0.02, F + 0.46), T(W2 - 0.2, S - 0.02, F + 0.46), 0.05, 0.3, false);
      if (sign) { box(0.07, 0.07, 1.25, W2 - 0.15, 4.02, F + 0.62, K.paint, IRON, { skip: 'z-' }); box(0.08, 0.6, 1.0, W2 - 0.15, 3.62, F + 0.72, K.wood, '#8a5a36', { dens: 1.2 }); box(0.12, 0.06, 1.04, W2 - 0.15, 3.95, F + 0.72, SNOW, WHITE, { skip: 'y-' }); fx.signs.push([...T(W2 - 0.15, 3.62, F + 0.72), ry]); }
    });
  };
  const RED = [K.brick, '#a8412c'], BROWN = [K.brick, '#7c4a38'], BLUE = [SIDING, '#71899a'], CREAM = [SIDING, '#c2ab84'], DARK = [K.brick, '#6a3a30'], SAGE = [SIDING, '#6f8a72'];
  // 오른쪽 가게 거리: [z 시작, z 끝, 높이, 벽, 차양, 간판]
  for (const [a, b, h, wall, awn, sign, shop = true] of [[-45.5, -38.6, 7.2, BROWN, 0, 0, false], [-38.4, -32, 6.4, CREAM, 0, 0, false], [-31.8, -25, 7.6, RED, '#a8323a'], [-24.8, -18, 6.6, SAGE, '#1f7a4c'], [-17.8, -10.7, 7.4, BROWN, '#1f7a4c', 1], [-10.5, -3.35, 7.2, RED, '#1f7a4c', 1],
    [-3.2, 5.4, 8.9, BLUE, '#1f7a4c', 1], [5.6, 12.2, 7.2, DARK, '#a8323a'], [12.4, 19.2, 7.6, CREAM, '#1f7a4c'], [19.4, 26, 6.8, RED, '#a8323a'], [26.2, 33, 7.4, SAGE, '#1f7a4c'], [33.2, 40, 6.6, BROWN, 0, 0, false]]) {
    const m = (a + b) / 2; house(cx(m) + ROAD / 2 + 7.8, m, -PI / 2 + turn(m), { w: b - a, h, wall, shop, awn, sign, far: abs(m) > 24 });
  }
  // 길 끝 집들
  [[-31, 6.6, BROWN], [-23, 7, DARK], [-15.4, 7.6, BROWN], [-6.6, 7.8, BROWN], [2.2, 7.4, RED]].forEach(([x, h, wall], i) => house(x, -44 - (i % 2) * 1.6, 0, { w: i === 2 ? 7.2 : 6.4, h, d: 6, wall, far: true }));
  [[-12, 7, BROWN], [-4.6, 6.6, RED], [2.8, 7.4, CREAM], [10.2, 6.8, DARK], [17.6, 7.2, BROWN]].forEach(([x, h, wall], i) => house(x, 43 + (i % 2) * 1.4, PI, { w: 6.6, h, d: 6, wall, far: true }));

  // ───── 나무 ─────
  const tier = (k, s, n) => ({ r: (1.78 - (k * 1.45) / n) * s, y: (0.8 + (k * 3.9) / n) * s, h: (5.6 / n + 0.35) * s });
  const pineR = (y, s, n) => { let best = 0.1 * s; for (let k = 0; k < n; k++) { const t = tier(k, s, n), f = (y - t.y) / t.h; if (f >= 0 && f <= 1) best = max(best, t.r * (1 - f)); } return best; };
  const pine = (x, z, s, { lit = 0, n = 5, m = 9, colors = [WARM], dens = 0.35, glow = 0 } = {}) => {
    thing(); if (dens > 0.05) rod([x, 0, z], [x, 1.1 * s, z], 0.17 * s, K.wood, TRUNK, 7, 0.14 * s, { dens: 0.4 });
    for (let k = 0; k < n; k++) {
      const { r, y, h } = tier(k, s, n), a0 = k * 0.7 + x;
      const skirt = (prof, kind, color, wav) => add({ kind, color, nu: m * (wav ? 2 : 1), nv: prof.length - 1, su: 2 * PI * r, sv: h, dens, P: (u, v) => { const f = v * (prof.length - 1), i = min(prof.length - 2, f | 0), q = f - i, a = u * 2 * PI + a0, R = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * q, Y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * q; return [x + cos(a) * R * r, y + Y * h - (wav ? abs(cos((u * m * 2 * PI) / 2)) * 0.07 * h * (1 - v) : 0), z - sin(a) * R * r]; } });
      skirt([[0.35, 0.1], [1, 0], [0.7, 0.3]], K.cloth, GREEN, true); skirt([[0.86, 0.17], [0.42, 0.62], [0.02, 1.02]], SNOW, WHITE, true);
      if (glow) lathe(x, y + 0.1 * h, z, [[r * 1.08, 0], [r * 1.08, 0.004]], K.lamp, LAMP, 5, { ...glowO(glow * 18, 0.3), flip: true });
    }
    for (let i = 0, N = round(lit * s); i < N; i++) { const k = i / N, y = (0.95 + k * 4.4) * s, r = pineR(y, s, n) + 0.05, a = i * 0.55; bulb(x + cos(a) * r, y - abs(sin(a * 1.5)) * 0.08 * s, z + sin(a) * r, colors[i % colors.length], i * 0.8); }
  };
  const round3 = (x, z, s) => { // 눈 덮인 둥근 나무 + 덩어리에 감긴 전구
    thing(); rod([x, 0, z], [x, 3 * s, z], 0.25 * s, K.wood, TRUNK, 7, 0.14 * s, { dens: 0.6 });
    const n = 5; for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * 6.28 + x, r = (i ? 1.02 + rnd() * 0.38 : 1.25) * s, bx = x + (i ? cos(a) * 0.95 * s : 0), bz = z + (i ? sin(a) * 0.95 * s : 0), by = (i ? 3.3 + rnd() * 1.1 : 4.75) * s;
      if (i) rod([x, 2.2 * s, z], [bx, by, bz], 0.09 * s, K.wood, TRUNK, 5, 0.05 * s, { dens: 0.4 });
      lump(bx, by, bz, r, 0.2, SNOW, '#e2e8f5');
      lathe(bx, by, bz, [[r * 1.1, 0], [r * 1.1, 0.004]], K.lamp, LAMP, 5, { ...glowO(130, 0.3), flip: true });
      for (let q = 0; q < 2; q++) { const tilt = (rnd() - 0.5) * 0.9, yo = (q ? -0.3 : 0.2) * r, m = round(r * 9); for (let j = 0; j < m; j++) { const b = (j / m) * 6.28; bulb(bx + cos(b) * r * 1.07, by + yo + sin(b) * tilt * r * 0.6, bz + sin(b) * r * 1.07); } }
    }
  };
  for (const a of [[-10.8, -3.4, 1.15], [-10.4, 8, 1], [-12, -12, 1.25], [-12, 17, 1.2], [8.9, 13.4, 1.05], [cx(-15) + 8.6, -15, 1.05]]) round3(...a);
  for (const [x, z, s, lit] of [[-15, 2, 1.5, 34], [-14.5, -19, 1.7, 34], [-17, 12, 1.4, 30], [-18.5, -7, 1.6, 0], [-13, -5.6, 0.8, 0], [10.5, -33, 1.5, 26], [7.6, -37, 1.15, 20]]) pine(x, z, s, { lit, glow: lit ? 7 : 0 });
  pine(5, 24, 1.8, { lit: 40, colors: MULTI, glow: 9 });
  for (let i = 0; i < 60; i++) { const a = rnd() * PI * 2, d = 50 + rnd() * 50, x = cos(a) * d, z = sin(a) * d * 1.2; if ((abs(x - cx(z)) > 22 || abs(z) > 58) && !(z < -45 && x > 2 && x < 46)) { const n = out.length; pine(x, z, 1.8 + rnd() * 1.8, { n: 4, m: 7, dens: 0.04 }); for (let k = n; k < out.length; k++) { const P = out[k].P, y = hill(x, z) - 0.3; out[k].P = (u, v) => { const q = P(u, v); return [q[0], q[1] + y, q[2]]; }; } } }

  // 큰 크리스마스 트리: 꼭대기 별까지 경기 화면에 보이게
  { const x = -3.8, z = -32, s = 2.05, n = 6; pine(x, z, s, { n, m: 12, glow: 26, dens: 0.8 }); const b0 = fx.bulbs.length;
    for (let i = 0, N = 190; i < N; i++) { const k = i / N, y = (0.95 + k * 4.5) * s, r = pineR(y, s, n) + 0.08, a = i * 0.36; bulb(x + cos(a) * r, y, z + sin(a) * r, i % 3 ? WARM : MULTI[i % 6], i * 0.9); }
    fx.tree = { x, z, s, top: 5.75 * s, i0: b0, i1: fx.bulbs.length, r: (y) => pineR(y, s, n) };
    for (let i = 0; i < 40; i++) { const y = (1.0 + rnd() * 3.8) * s, a = rnd() * 6.28, r = pineR(y, s, n) + 0.05, c = ['#d8343a', '#f0b52e', '#3a6fd8', '#d8343a'][i % 4]; blob(x + cos(a) * r, y - 0.12, z + sin(a) * r, 0.2, 0.2, 0.2, K.paint, c, { n: 8, m: 6 }); }
    lathe(x, 5.45 * s, z, [[0.06, 0], [0.12, 0.3], [0.1, 0.5]], K.lamp, LAMP, 6, glowO(420, 1));
    const C = ['#c8323a', '#2f8a55', '#3a6fc8', '#e8b83a', '#e9e2d4', '#8a4ab0'];
    for (let i = 0; i < 14; i++) { const a = i * 0.45 + 0.1, r = 3.5 + rnd() * 1.3, q = 0.5 + rnd() * 0.45, c = C[i % 6], rc = C[(i + 3) % 6]; thing(); at(x + cos(a) * r, 0.2, z + sin(a) * r * 0.9, rnd() * 1.5, () => { box(q, q * 0.75, q, 0, q * 0.375, 0, K.paint, c, { skip: 'y-' }); box(q * 1.03, q * 0.77, q * 0.16, 0, q * 0.385, 0, K.cloth, rc, { skip: 'y-' }); box(q * 0.16, q * 0.77, q * 1.03, 0, q * 0.385, 0, K.cloth, rc, { skip: 'y-' }); blob(0, q * 0.82, 0, q * 0.2, q * 0.1, q * 0.1, K.cloth, rc, { n: 6, m: 4 }); }); }
  }

  // ───── 울타리 (왼쪽 공원) ─────
  { let p = null, i = 0; for (let z = -16; z <= 16; z += 3.2, i++) {
    const x = cx(z) - ROAD / 2 - 1.3; thing();
    box(0.46, 1.22, 0.46, x, 0.68, z, K.wall, '#9a9ca4', { skip: 'y- y+', dens: 1.1 }); box(0.6, 0.14, 0.6, x, 1.34, z, K.wall, '#a9abb2', { dens: 1 }); lump(x, 1.42, z, 0.33, 0.14, SNOW, WHITE, { n: 8, m: 4, sy: 0.55, dens: 1.2 });
    if (p) {
      const L = hypot(x - p[0], z - p[1]), D = [(x - p[0]) / L, (z - p[1]) / L], Q = (k, y) => [p[0] + D[0] * k, y, p[1] + D[1] * k];
      for (const y of [0.34, 1.02]) rod(Q(0.22, y), Q(L - 0.22, y), 0.026, K.paint, IRON, 4);
      for (let k = 1, n = floor(L / 0.19); k < n; k++) { rod(Q((k / n) * L, 0.2), Q((k / n) * L, 1.2), 0.016, K.paint, IRON, 4, 0.016, { dens: 0.5 }); }
      rod(Q(0.25, 1.24), Q(L - 0.25, 1.24), 0.012, K.lamp, LAMP, 4, 0.012, glowO(34)); string(Q(0.2, 1.36), Q(L - 0.2, 1.36), 0.09, 0.2);
    }
    p = [x, z];
  } }

  // ───── 가로등 ─────
  for (const [x, z] of [[-6.95, -4.5], [6.95, 4.5], [-6.95, 9.5], [6.95, -9.5], [-6.95 + cx(-20), -20], [cx(-24) + 7, -24], [cx(20) + 7, 20], [cx(24) - 7, 24]]) {
    const h = 3.6; thing(); fx.lamps.push([x, z, h]);
    lathe(x, 0, z, [[0.3, 0.1], [0.3, 0.2], [0.22, 0.26], [0.22, 0.56], [0.13, 0.7], [0.1, 0.82]], K.paint, IRON, 10, { dens: 0.9 });
    rod([x, 0.7, z], [x, h, z], 0.075, K.paint, IRON, 8, 0.055); for (const y of [0.95, h - 0.45]) torus2(x, y, z, 0.075, 0.03);
    at(x, h, z, PI / 4, () => {
      lathe(0, -0.1, 0, [[0.06, 0], [0.13, 0.05], [0.2, 0.1]], K.paint, IRON, 4);
      lathe(0, 0, 0, [[0.17, 0.02], [0.26, 0.54]], K.lamp, LAMP, 4, { view: 4.5, glow: 230, emit: true, ghost: true, dens: 0.5 });
      for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; rod([cos(a) * 0.175, 0, -sin(a) * 0.175], [cos(a) * 0.27, 0.55, -sin(a) * 0.27], 0.016, K.paint, IRON, 4, 0.016, { ghost: true }); }
      lathe(0, 0.53, 0, [[0.34, 0], [0.34, 0.04], [0.07, 0.3], [0.02, 0.48]], K.paint, IRON, 4, { ghost: true }); lathe(0, 0.61, 0, [[0.33, 0], [0.27, 0.08], [0.09, 0.25]], SNOW, WHITE, 4, { ghost: true });
    });
    lump(x, 0.14, z, 0.52, 0.2, SNOW, WHITE, { n: 9, m: 4, sy: 0.3 });
  }
  function torus2(x, y, z, R, r) { lathe(x, y, z, [[R - 0.01, -r], [R + r, 0], [R - 0.01, r]], K.paint, IRON, 10); }

  // ───── 소품 ─────
  const bench = (x, z, ry) => { thing(); at(x, 0.2, z, ry, () => {
    for (let i = 0; i < 3; i++) box(1.7, 0.055, 0.13, 0, 0.44, -0.14 + i * 0.15, K.wood, WOODL); for (let i = 0; i < 3; i++) box(1.7, 0.12, 0.05, 0, 0.62 + i * 0.16, -0.27 - i * 0.02, K.wood, WOODL);
    for (const s of [-0.72, 0.72]) { box(0.08, 0.44, 0.1, s, 0.2, 0.14, K.wood, '#6d4629'); box(0.08, 1.0, 0.09, s, 0.48, -0.32, K.wood, '#6d4629'); box(0.09, 0.05, 0.5, s, 0.66, -0.06, K.wood, '#6d4629'); }
    box(0.8, 0.05, 0.3, -0.35, 0.49, -0.02, SNOW, WHITE, { skip: 'y-' }); box(1.5, 0.035, 0.06, 0.05, 1.03, -0.31, SNOW, WHITE, { skip: 'y-' });
  }); };
  const crate = (x, z, ry, s, y = 0.18) => at(x, y, z, ry, () => {
    box(s, s * 0.84, s, 0, s * 0.42, 0, K.wood, '#8f6238', { skip: 'y-' });
    for (const a of [0, 1, 2, 3]) at(0, 0, 0, (a * PI) / 2, () => { for (const q of [0.08, 0.76]) box(s * 1.04, s * 0.14, 0.03, 0, s * q, s / 2 + 0.012, K.wood, '#b3824e', { skip: 'z-' }); for (const q of [-1, 1]) box(s * 0.12, s * 0.84, 0.03, q * s * 0.45, s * 0.42, s / 2 + 0.014, K.wood, '#a87846', { skip: 'z- y-' }); });
    box(s * 0.94, 0.05, s * 0.94, 0, s * 0.86, 0, SNOW, WHITE, { skip: 'y-' });
  });
  const snowman = (x, z, ry, s = 1, hat = false) => { thing(); at(x, 0.12, z, ry, () => {
    blob(0, 0.5 * s, 0, 0.62 * s, 0.56 * s, 0.6 * s, SNOW, '#f4f7fd', { n: 16, m: 10 }); blob(0, 1.2 * s, 0, 0.45 * s, 0.42 * s, 0.44 * s, SNOW, '#f4f7fd', { n: 16, m: 10 }); blob(0, 1.78 * s, 0, 0.33 * s, 0.31 * s, 0.32 * s, SNOW, '#f4f7fd', { n: 14, m: 9 });
    lathe(0, 1.44 * s, 0, [[0.3, -0.07], [0.37, -0.04], [0.385, 0.03], [0.3, 0.09]].map(([a, b]) => [a * s, b * s]), K.cloth, '#a8705a', 14); box(0.15 * s, 0.42 * s, 0.05 * s, 0.17 * s, 1.24 * s, 0.42 * s, K.cloth, '#a8705a', { rx: 0.08, rz: 0.1 });
    for (const q of [-1, 1]) blob(q * 0.12 * s, 1.87 * s, 0.285 * s, 0.036 * s, 0.042 * s, 0.03 * s, K.paint, '#17171c', { n: 7, m: 5 }); rod([0, 1.78 * s, 0.29 * s], [0.02, 1.75 * s, 0.6 * s], 0.055 * s, K.paint, '#ef7d2a', 8, 0.006);
    for (let i = 0; i < 5; i++) blob((i - 2) * 0.055 * s, (1.655 + abs(i - 2) * 0.016) * s, 0.305 * s, 0.018 * s, 0.018 * s, 0.018 * s, K.paint, '#17171c', { n: 5, m: 3 });
    for (const y of [1.3, 1.12, 0.62]) blob(0, y * s, (y > 1 ? 0.435 : 0.59) * s, 0.04 * s, 0.04 * s, 0.03 * s, K.paint, '#17171c', { n: 7, m: 5 });
    for (const q of [-1, 1]) { rod([q * 0.38 * s, 1.28 * s, 0], [q * 0.92 * s, 1.55 * s, 0.1], 0.022 * s, K.wood, '#5b3a2e', 5, 0.014 * s); rod([q * 0.75 * s, 1.465 * s, 0.07], [q * 0.86 * s, 1.68 * s, 0.05], 0.013 * s, K.wood, '#5b3a2e', 4); }
    if (hat) { lathe(0, 2.02 * s, 0, [[0.001, 0], [0.4 * s, 0], [0.4 * s, 0.04 * s], [0.25 * s, 0.05 * s], [0.26 * s, 0.4 * s], [0.001, 0.41 * s]], K.cloth, '#26262e', 14); lathe(0, 2.08 * s, 0, [[0.265 * s, 0], [0.27 * s, 0.08 * s]], K.cloth, '#c8323a', 14); }
  }); };
  const cafe = (x, z) => { thing(); at(x, 0.18, z, 0.3, () => {
    lathe(0, 0, 0, [[0.26, 0], [0.24, 0.04], [0.035, 0.08], [0.035, 0.72], [0.46, 0.73], [0.46, 0.77], [0.001, 0.78]], K.wood, '#6d4a30', 14); lathe(0, 0.77, 0, [[0.4, 0], [0.36, 0.05], [0.001, 0.07]], SNOW, WHITE, 12);
    for (const s of [-1, 1]) { lathe(s * 0.78, 0, 0.1, [[0.2, 0], [0.03, 0.04], [0.03, 0.44], [0.21, 0.45], [0.21, 0.49], [0.001, 0.5]], K.wood, '#6d4a30', 12); lathe(s * 0.78, 0.49, 0.1, [[0.18, 0], [0.14, 0.04], [0.001, 0.05]], SNOW, WHITE, 10); }
  }); };
  cafe(8.9, -6.3); thing(); crate(9.1, -5, -1.4, 0.55); thing(); crate(8.95, -4.05, -1.75, 0.6);
  thing(); at(8.7, 0.16, -2.35, -PI / 2, () => { for (const s of [0, PI]) at(0, 0, 0, s, () => { box(0.72, 1.06, 0.05, 0, 0.54, 0.16, K.wood, WOODL, { rx: -0.2 }); add({ kind: K.wall, color: '#26332e', su: 0.58, sv: 0.86, P: (u, v) => [(u - 0.5) * 0.58, 0.13 + 0.84 * v, 0.271 - 0.17 * v] }); }); });
  thing(); crate(9.25, -1.0, -1.5, 0.62); thing(); crate(9.15, -0.1, -1.85, 0.62); bench(9.35, 1.3, -PI / 2); snowman(8.75, 2.9, -PI / 2 - 0.45, 0.92);
  bench(-8.7, 2.5, PI / 2); cafe(8.9, 8); thing(); crate(9.2, 10, -1.3, 0.6); snowman(3.6, 19, PI + 0.4, 1.35, true);
  // B팀 쪽 끝 간판 틀 (글씨는 arena-snow.js)
  thing(); { const x = cx(16) + 8; box(3.4, 1.0, 0.08, x, 2.7, 16.58, K.wood, '#6d4629'); box(3.5, 0.1, 0.18, x, 3.24, 16.55, SNOW, WHITE, { skip: 'y-' }); for (const q of [-1.5, 1.5]) box(0.13, 2.7, 0.13, x + q, 1.35, 16.68, K.wood, '#5b3a2e', { skip: 'y-' }); }
  return out;
}
