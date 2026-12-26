// ☔ 출근길 모양 목록 (docs/dev/graphics/commute.md). 목표 그림 ref/graphics/commute-goal.jpg
// 좌표는 배경 기준(도로가 +x) — arena-commute.js가 통째로 반 바퀴 돌려서 화면에서는 도로가 왼쪽(-x)
// ⚠️ 모양·색·순서를 바꾸면 그늘 그림을 다시 구워야 함: node scripts/look-bake.mjs commute 0.6
import { K, createKit } from '../../kit.js';
const { sin, cos, PI, abs, max, hypot } = Math;

export const ROAD = { x0: 4.6, x1: 17.4, y: -0.12 }; // 도로 양 끝·높이 (인도보다 한 턱 낮음)
export const WALL = { l: -12.6, r: 24 }; // 양쪽 빌딩 앞면
const NEAR = 30, FAR = 180; // 그늘을 굽는 앞뒤 거리 · 땅이 끝나는 곳
// 가까운 가로등 [기둥 x, z, 팔이 뻗는 쪽] — 먼 것은 arena-commute.js가 같은 간격(24m)으로 이어 세움
export const LAMPS = [[4.1, 14.5, 1], [4.1, -14.5, 1], [17.9, 5, -1], [17.9, 28, -1], [17.9, -19, -1]];
export const LAMP_H = 5, LAMP_ARM = 0.85;
export const PETS = { cat: [-2.42, 0.46, 0.45], corgi: [-1.95, 0, -0.35] };

export const room = {
  id: 'commute', W: 9.2, D: 16, H: 12, floor: 'commute', floorTint: '#77797a', flat: [150, 152, 156], bright: 1.0, reflect: false, parts, unseen,
  sun: { dir: [0.35, 1, 0.3], color: [0.85, 0.89, 0.94], soft: 0.26 }, // 구름 뒤 해: 아주 부드러운 그늘
  sky: (y) => { const k = max(0, (y - 0.28) / 0.72); return y < 0 ? [0.1, 0.1, 0.11] : y < 0.28 ? [0.3, 0.33, 0.37] : [0.75 + k * 0.3, 0.84 + k * 0.32, 0.95 + k * 0.34]; }, // 낮은 쪽은 빌딩이 가려 어둡게
};

function parts() {
  const { out, add, at, thing, shell, box, rod, lathe, blob, plate } = createKit();
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  // ───── 땅 (첫 조각 = 탁구대 둘레) ─────
  const ground = (x0, x1, z0, z1, y, dens) => add({ kind: K.wall, color: '#ffffff', floor: true, su: x1 - x0, sv: z1 - z0, dens, P: (u, v) => [x0 + u * (x1 - x0), y, z1 - v * (z1 - z0)] });
  const { W, D } = room, X = W / 2, Z = D / 2, { x0, x1, y: ry } = ROAD;
  ground(-X, X, -Z, Z, 0, 2);
  ground(WALL.l, -X, -Z, Z, 0, 1.1);
  for (const s of [1, -1]) {
    const g = (a, b, c, d, y, dens) => ground(a, b, s > 0 ? c : -d, s > 0 ? d : -c, y, dens);
    g(WALL.l, X, Z, NEAR, 0, 0.8); g(WALL.l, X, NEAR, FAR, 0, 0.02);
    g(x0, x1, 0, NEAR, ry, 0.5); g(x0, x1, NEAR, FAR, ry, 0.02);
    g(x1, WALL.r, 0, NEAR, 0, 0.5); g(x1, WALL.r, NEAR, FAR, 0, 0.02);
  }
  // 연석: 도로 쪽으로 한 턱
  for (const [x, s] of [[x0, 1], [x1, -1]]) for (const [z, L, dens] of [[0, NEAR * 2, 0.8], [(NEAR + FAR) / 2, FAR - NEAR, 0.02], [-(NEAR + FAR) / 2, FAR - NEAR, 0.02]])
    box(0.26, 0.14, L, x + s * 0.13, -0.055, z, K.wall, '#8f9293', { skip: `z- z+ y- ${s > 0 ? 'x-' : 'x+'}`, dens });
  for (const [x, s] of [[WALL.l, 1], [WALL.r, -1]]) box(0.12, 0.55, NEAR * 2, x + s * 0.06, 0.275, 0, K.wall, '#6e7378', { skip: `z- z+ y- ${s > 0 ? 'x-' : 'x+'}`, dens: 0.5 }); // 빌딩 밑단

  // ───── 가로등 ─────
  const IRON = '#2b2f35';
  for (const [x, z, s] of LAMPS) {
    thing();
    lathe(x, 0, z, [[0.17, 0], [0.17, 0.1], [0.1, 0.16], [0.08, 0.5]], K.paint, IRON, 10);
    rod([x, 0.4, z], [x, LAMP_H + 0.08, z], 0.075, K.paint, IRON, 10, 0.055, { dens: 0.6 });
    box(LAMP_ARM + 0.3, 0.07, 0.09, x + s * (LAMP_ARM / 2 + 0.1), LAMP_H + 0.08, z, K.paint, IRON, { skip: s > 0 ? 'x-' : 'x+' });
    box(0.78, 0.09, 0.34, x + s * LAMP_ARM, LAMP_H + 0.05, z, K.paint, IRON);
    add({ kind: K.lamp, color: '#ffc67a', glow: 34, view: 2.6, su: 0.66, sv: 0.26, dens: 0.4, P: (u, v) => [x + s * LAMP_ARM + (u - 0.5) * 0.68, LAMP_H - 0.004, z + (v - 0.5) * 0.27] });
  }

  // ───── 화분 나무 ─────
  const LEAF = ['#5f7a48', '#6d864f', '#557043', '#7b9257', '#4b623e'];
  const tree = (x, z, s, leaves, size = 1.15) => {
    thing();
    const h = 0.52, t = 0.09; // 돌 화분
    for (const [w, d, px, pz] of [[size, t, 0, size / 2 - t / 2], [size, t, 0, t / 2 - size / 2], [t, size - 2 * t, size / 2 - t / 2, 0], [t, size - 2 * t, t / 2 - size / 2, 0]]) box(w, h, d, x + px, h / 2, z + pz, K.wall, '#94979a', { skip: 'y-' });
    plate(size, size, 0, 0, 0, K.wall, '#3a2f27', { P: (u, v) => [x + (u - 0.5) * (size - t), h - 0.07, z - (v - 0.5) * (size - t)], dens: 0.6 });
    const top = 1.5 * s + h, lean = (rnd() - 0.5) * 0.2;
    rod([x, h - 0.1, z], [x + lean, top, z], 0.085 * s, K.wood, '#5a4636', 8, 0.055 * s);
    const cx = x + lean, cy = top + 0.75 * s, tu = rnd() * 6;
    for (let i = 0; i < 4; i++) { const a = tu + i * 1.57 + rnd() * 0.5, r = 0.55 * s; rod([cx, top - 0.12, z], [cx + cos(a) * r, top + 0.5 * s, z + sin(a) * r], 0.035 * s, K.wood, '#5a4636', 5, 0.018 * s, { dens: 0.4 }); }
    const puffs = [[0, 0.12, 0, 0.72]]; for (let i = 0; i < 6; i++) { const a = tu + (i / 6) * 2 * PI; puffs.push([cos(a) * 0.52, (i % 2) * 0.34 - 0.16, sin(a) * 0.52, 0.5 + rnd() * 0.1]); } puffs.push([0.06, 0.6, 0, 0.48]);
    puffs.forEach(([px, py, pz, r], n) => { // 울퉁불퉁한 속잎 덩어리
      const k = tu + n * 2.1, X0 = cx + px * s, Y0 = cy + py * s, Z0 = z + pz * s, R = r * s * 0.86;
      add({ kind: K.cloth, color: LEAF[(n * 2) % 5 === 4 ? 4 : n % 3], nu: 14, nv: 9, smooth: true, su: 2 * PI * R, sv: PI * R, dens: 0.6, P: (u, v) => { const q = u * 2 * PI, h = (max(0.02, Math.min(0.98, v)) - 0.5) * PI, w = R * (1 + 0.10 * sin(q * 5 + k) * cos(h * 6 + k) * cos(h) + 0.06 * sin(q * 9 + h * 11 + k) * cos(h)); return [X0 + cos(q) * cos(h) * w, Y0 + sin(h) * w * 0.88, Z0 - sin(q) * cos(h) * w]; } });
    });
    for (let i = 0; i < leaves; i++) { // 겉잎: 가운데가 접힌 잎 한 장씩
      let p, a, e, R, nx, ny, nz, bad = true;
      for (let k = 0; k < 14 && bad; k++) { // 다른 덩어리 속에 파묻힌 자리는 다시 뽑음 (속은 그늘이 까맣게 구워짐)
        p = puffs[(rnd() * puffs.length) | 0]; a = rnd() * 2 * PI; e = Math.asin(rnd() * 1.7 - 0.7); R = p[3] * s * (0.98 + rnd() * 0.14); nx = cos(a) * cos(e); ny = sin(e); nz = sin(a) * cos(e);
        bad = puffs.some((q) => q !== p && hypot(p[0] * s + nx * R - q[0] * s, (p[1] * s + ny * R * 0.9 - q[1] * s) / 0.9, p[2] * s + nz * R - q[2] * s) < q[3] * s * 1.0);
      }
      if (bad) continue;
      const o = [cx + p[0] * s + nx * R, cy + p[1] * s + ny * R * 0.9, z + p[2] * s + nz * R], tw = rnd() * 6.28, L = (0.13 + rnd() * 0.08) * s, wd = L * 0.72;
      let A = [-sin(a), 0, cos(a)], B = [-cos(a) * sin(e), cos(e), -sin(a) * sin(e)]; [A, B] = [A.map((q, m) => q * cos(tw) + B[m] * sin(tw)), A.map((q, m) => -q * sin(tw) + B[m] * cos(tw))];
      const N = [nx, ny, nz];
      add({ kind: K.cloth, color: LEAF[(rnd() * 5) | 0], nu: 2, nv: 2, su: 0.14, sv: 0.14, dens: 0.8, ghost: true, /* 잎끼리는 빛을 안 막음(서로 가려 까매지지 않게) */ P: (u, v) => { const m = (v - 0.5) * 2 * L, w = (0.5 - u) * 2 * wd * (1 - abs(v - 0.5) * 1.7), up = 0.05 * s + abs(u - 0.5) * wd * 0.7 - (v - 0.5) ** 2 * L * 0.6 + (v - 0.5) * L * 0.4; return [0, 1, 2].map((c) => o[c] + A[c] * w + B[c] * m + N[c] * up); } });
    }
  };
  tree(-4.5, 12.3, 1.15, 230, 1.25); tree(-4.3, 16.2, 1.1, 130, 1.25); // 커피차 옆
  tree(3.7, 18.8, 0.95, 90); tree(3.7, -10.4, 1, 170); tree(-5.2, -10.2, 1.1, 170, 1.25); tree(3.7, -19.5, 0.95, 70);
  for (const [z, n] of [[9.5, 90], [-3, 90], [-12, 70], [20, 60], [-25, 40]]) tree(19.6, z, 1.15, n);

  // ───── 벤치 (치즈냥 자리) ─────
  const bench = () => {
    const WOOD = '#a86a38', M = '#23272c';
    for (let i = 0; i < 4; i++) box(0.105, 0.045, 1.6, -0.16 + i * 0.118, 0.44, 0, K.wood, i % 2 ? '#a0622f' : WOOD, { dens: 1.6 });
    for (let i = 0; i < 3; i++) box(0.04, 0.095, 1.6, -0.262 - i * 0.012, 0.58 + i * 0.115, 0, K.wood, i % 2 ? '#a0622f' : WOOD, { rz: 0.09, dens: 1.6 });
    for (const z of [-0.65, 0.65]) { box(0.5, 0.05, 0.055, 0.0, 0.395, z, K.paint, M); box(0.055, 0.4, 0.055, 0.2, 0.2, z, K.paint, M, { skip: 'y-' }); box(0.055, 0.86, 0.055, -0.225, 0.43, z, K.paint, M, { skip: 'y-', rz: 0.05 }); }
  };
  thing(); at(-2.45, 0, 0.25, 0, bench);

  // ───── 버스 정류장 ─────
  thing(); at(3.05, 0, 11.2, 0, () => {
    const L = 3.6, H = 2.35, M = '#474d54';
    for (const z of [-L / 2, -L / 6, L / 6, L / 2]) { box(0.07, H, 0.07, -0.62, H / 2, z, K.paint, M, { skip: 'y-' }); if (abs(z) > 1) box(0.07, H, 0.07, 0.62, H / 2, z, K.paint, M, { skip: 'y-' }); }
    for (const y of [0.35, 1.25, H - 0.04]) box(0.05, 0.05, L, -0.62, y, 0, K.paint, M);
    box(0.06, 0.09, L, 0.62, H - 0.04, 0, K.paint, M);
    for (const s of [-1, 1]) for (const y of [0.35, H - 0.04]) box(1.24, 0.05, 0.05, 0, y, s * L / 2, K.paint, M);
    const arc = (o, flip, color) => add({ kind: K.paint, color, nu: 12, nv: 1, smooth: true, flip, su: 1.8, sv: L + 0.3, P: (u, v) => { const a = (u - 0.5) * 1.5; return [sin(a) * 1.17, H + (cos(a) - cos(0.75)) * 1.17 + o, (0.5 - v) * (L + 0.3)]; } });
    arc(0.05, false, '#5b636b'); arc(0, true, '#7d858d');
    for (const s of [-1, 1]) add({ kind: K.paint, color: M, nu: 12, nv: 1, flip: s < 0, su: 1.8, sv: 0.3, dens: 0.6, P: (u, v) => { const a = (u - 0.5) * 1.5; return [sin(a) * 1.17, H - 0.02 + v * (0.07 + (cos(a) - cos(0.75)) * 1.17), s * (L / 2 + 0.14)]; } });
    for (let i = 0; i < 3; i++) box(0.11, 0.04, 2.5, -0.42 + i * 0.13, 0.46, 0, K.wood, '#9a6236');
    for (const z of [-0.95, 0.95]) box(0.36, 0.44, 0.05, -0.29, 0.22, z, K.paint, M, { skip: 'y-' });
  });

  // ───── 커피차 + 우산꽂이 ─────
  thing(); at(-6.0, 0, 9.6, PI + 0.42, () => { // 앞(+z)이 손님 쪽
    const WD = '#a9784a', DK = '#7c5230', CR = '#efe3cc';
    box(1.7, 0.62, 0.86, 0, 0.73, 0, K.wood, WD, { dens: 1.4 }); box(1.86, 0.06, 1.0, 0, 1.07, 0, K.wood, '#c08d5a', { dens: 1.4 });
    for (const x of [-0.42, 0.42]) box(0.74, 0.44, 0.03, x, 0.73, 0.44, K.wood, '#bb8854', { skip: 'z-' });
    box(1.74, 0.06, 0.9, 0, 0.44, 0, K.wood, DK);
    blob(-0.42, 0.75, 0.462, 0.15, 0.15, 0.012, K.paint, CR, { n: 18, m: 6 });
    for (const [px, pz] of [[-0.85, 0.42], [0.85, 0.42], [-0.85, -0.42], [0.85, -0.42]]) box(0.05, 1.12, 0.05, px, 1.64, pz, K.wood, DK);
    // 천막: 줄무늬 없이 크림색, 가장자리는 물결
    const roof = (flip, o) => add({ kind: K.cloth, color: CR, nu: 1, nv: 8, flip, su: 2.05, sv: 1.4, P: (u, v) => [(u - 0.5) * 2.05, 2.2 + sin(v * PI) * 0.24 + o, (0.5 - v) * 1.24] });
    roof(false, 0.012); roof(true, 0);
    for (const s of [-1, 1]) {
      for (const f of [false, true]) add({ kind: K.cloth, color: s > 0 ? '#e6d6ba' : CR, nu: 40, nv: 1, flip: f, su: 2.05, sv: 0.2, P: (u, v) => [(u - 0.5) * 2.05, 2.212 - (1 - v) * (0.1 + 0.08 * abs(sin(u * 8 * PI))), s * (0.622 + (f ? 0 : 0.004 * s))] });
      for (const f of [false, true]) add({ kind: K.cloth, color: CR, nu: 12, nv: 1, flip: f, su: 1.24, sv: 0.4, P: (u, v) => [s * (1.025 + (f ? 0 : 0.003)), 2.07 + v * (0.14 + sin(u * PI) * 0.24), (u - 0.5) * 1.24] });
    }
    // 바퀴
    for (const [wx, r] of [[-0.55, 0.38], [0.62, 0.26]]) for (const s of [-1, 1]) {
      const z = s * 0.5; add({ kind: K.paint, color: '#3a2d24', nu: 24, nv: 6, smooth: true, su: 2 * PI * r, sv: 0.2, P: (u, v) => { const a = u * 2 * PI, b = v * 2 * PI, R = r - 0.035 + cos(b) * 0.035; return [wx + cos(a) * R, r + sin(a) * R, z + sin(b) * 0.032]; } });
      for (let i = 0; i < 4; i++) { const a = (i * PI) / 4; rod([wx - cos(a) * r * 0.9, r - sin(a) * r * 0.9, z], [wx + cos(a) * r * 0.9, r + sin(a) * r * 0.9, z], 0.014, K.wood, DK, 5); }
      blob(wx, r, z, 0.06, 0.06, 0.045, K.paint, '#b58a4a', { n: 10, m: 5 });
    }
    // 커피 기계·잔·쿠키 통
    box(0.52, 0.36, 0.4, -0.42, 1.3, -0.08, K.paint, '#3d4248'); box(0.56, 0.05, 0.46, -0.42, 1.5, -0.06, K.paint, '#b9bfc4'); box(0.5, 0.03, 0.2, -0.42, 1.125, 0.2, K.paint, '#8b9197');
    for (const x of [-0.55, -0.3]) { lathe(x, 1.24, 0.17, [[0.03, 0], [0.045, 0.03], [0.045, 0.07]], K.paint, '#c9ced2', 10); lathe(x, 1.142, 0.2, [[0.03, 0], [0.042, 0.075]], K.paint, '#f4efe6', 12); }
    for (let i = 0; i < 3; i++) lathe(-0.6 + i * 0.16, 1.525, -0.08, [[0.034, 0], [0.05, 0.09], [0.045, 0.1], [0, 0.1]], K.paint, ['#f4efe6', '#d9a066', '#f4efe6'][i], 12);
    for (const [x, c] of [[0.22, '#c98a45'], [0.46, '#6b3f22']]) { lathe(x, 1.1, -0.1, [[0.085, 0], [0.09, 0.2], [0.07, 0.23], [0, 0.23]], K.paint, c, 14); lathe(x, 1.33, -0.1, [[0.08, 0], [0.08, 0.035], [0.02, 0.05], [0, 0.07]], K.wood, DK, 14); }
    box(0.4, 0.03, 0.26, 0.5, 1.115, 0.24, K.wood, DK); for (let i = 0; i < 4; i++) blob(0.36 + i * 0.09, 1.16, 0.24 + (i % 2) * 0.05, 0.05, 0.035, 0.05, K.wall, '#cf9148', { n: 9, m: 5 });
    add({ kind: K.lamp, color: '#ffd9a0', glow: 5, view: 2.2, nu: 10, nv: 5, smooth: true, emit: true, ghost: true, su: 0.3, sv: 0.2, P: (u, v) => { const q = u * 2 * PI, h = (max(0.02, Math.min(0.98, v)) - 0.5) * PI; return [0.05 + cos(q) * cos(h) * 0.06, 2.0 + sin(h) * 0.065, -sin(q) * cos(h) * 0.06]; } });
    rod([0.05, 2.06, 0], [0.05, 2.4, 0], 0.008, K.paint, '#2b2f35', 5);
  });
  thing(); at(-7.7, 0, 8.9, 0, () => {
    const M = '#30353b';
    for (const y of [0.05, 0.5]) for (const s of [-1, 1]) { box(0.5, 0.03, 0.03, 0, y, s * 0.2, K.paint, M); box(0.03, 0.03, 0.4, s * 0.25, y, 0, K.paint, M); }
    for (const x of [-0.25, 0, 0.25]) for (const z of [-0.2, 0.2]) box(0.025, 0.52, 0.025, x, 0.26, z, K.paint, M);
    box(0.48, 0.02, 0.38, 0, 0.03, 0, K.paint, '#4a5159');
    [['#d8433c', -0.15, 0.06, 0.1], ['#2f8f8a', 0.0, -0.08, -0.06], ['#e9b53a', 0.14, 0.05, 0.05], ['#7a5bb0', 0.07, 0.1, -0.12], ['#3f7fc4', -0.09, -0.1, 0.12]].forEach(([c, x, z, tl]) => { // 접은 우산: 끝이 아래, 손잡이가 위
      const b = [x, 0.06, z], T = (h) => [x + tl * h, 0.06 + h, z + tl * 0.4 * h];
      add({ kind: K.cloth, color: c, nu: 16, nv: 5, smooth: true, su: 0.35, sv: 0.62, P: (u, v) => { const q = u * 2 * PI, p = T(0.06 + v * 0.62), r = [0.012, 0.04, 0.062, 0.07, 0.05, 0.016][Math.min(5, Math.round(v * 5))] * (1 + 0.16 * cos(q * 8)); return [p[0] + cos(q) * r, p[1], p[2] - sin(q) * r]; } });
      rod(b, T(0.86), 0.009, K.paint, '#2b2f35', 5); const q = T(0.86);
      add({ kind: K.wood, color: '#6b4327', nu: 7, nv: 8, smooth: true, su: 0.08, sv: 0.22, P: (u, v) => { const a = v * PI, k = u * 2 * PI, r = 0.05 + cos(k) * 0.015; return [q[0] + 0.05 - cos(a) * r, q[1] + sin(a) * r, q[2] + sin(k) * 0.015]; } });
    });
  });

  // ───── 반대쪽(B팀이 보는 쪽): 우체통·쓰레기통·둘째 벤치 ─────
  thing(); at(3.9, 0, -8.2, 0, () => {
    box(0.5, 0.12, 0.42, 0, 0.06, 0, K.paint, '#8f2a24', { skip: 'y-' }); box(0.46, 0.86, 0.38, 0, 0.55, 0, K.paint, '#c23b30', { skip: 'y- y+' });
    add({ kind: K.paint, color: '#c23b30', nu: 10, nv: 1, smooth: true, su: 0.7, sv: 0.38, P: (u, v) => [-cos(u * PI) * 0.23, 0.98 + sin(u * PI) * 0.17, (0.5 - v) * 0.38] });
    for (const s of [-1, 1]) add({ kind: K.paint, color: '#b5352b', nu: 10, nv: 1, flip: s < 0, su: 0.46, sv: 0.17, P: (u, v) => [-cos(u * PI) * 0.23, 0.98 + v * sin(u * PI) * 0.17, s * 0.19] });
    box(0.02, 0.05, 0.28, -0.235, 0.86, 0, K.paint, '#3a1512'); box(0.012, 0.16, 0.2, -0.234, 0.62, 0, K.paint, '#efe8dc');
  });
  thing(); at(-6.2, 0, -7.6, 0.3, bench);
  thing(); lathe(-6.0, 0, -8.9, [[0.2, 0], [0.24, 0.02], [0.26, 0.72], [0.28, 0.74], [0.28, 0.79], [0.2, 0.84], [0.19, 0.8]], K.paint, '#4d5a58', 18); lathe(-6.0, 0.79, -8.9, [[0.2, 0], [0, 0.002]], K.wall, '#17191b', 14, { dens: 0.4 });
  shell();
  return out;
}

// 화면엔 안 그리고 그늘만: 치즈냥·웰시코기 자리 (진짜는 움직이는 모형)
function unseen() {
  const { out, blob } = createKit(), [cx, cy, cz] = PETS.cat, [gx, , gz] = PETS.corgi, c = '#c98a4a';
  blob(cx, cy + 0.12, cz, 0.13, 0.12, 0.24, K.wall, c, { n: 10, m: 6 });
  blob(gx - 0.02, 0.17, gz, 0.15, 0.17, 0.14, K.wall, c, { n: 10, m: 6 }); blob(gx + 0.06, 0.42, gz, 0.12, 0.12, 0.12, K.wall, c, { n: 10, m: 6 }); blob(gx + 0.14, 0.05, gz, 0.1, 0.05, 0.11, K.wall, c, { n: 8, m: 5 });
  return out;
}
