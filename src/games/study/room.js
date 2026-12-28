// 📖 독서실 + ☕ 카페 모형 (docs/dev/study.md 2-1·2-2, 목표 그림 ref/study/1-book-wall · 2-cafe)
// 자리: x 0~21 독서실 · 21~35 카페, z = 0 통창(+z가 바깥 광장) ~ −11 안쪽 벽, y = 0 바닥
// 독서실 ↔ 카페 벽은 한쪽으로만 보임: 카페에서는 유리 너머 독서실, 독서실에서는 책장 벽 (see(카메라 x)가 바꿔 줌)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Bag, KIND, sampler, bakeLight, bakedMat, booksMesh, glowPoints, resting, FEW, U } from './bake.js';

export const SIZE = { split: 21, end: 35, deep: 11, top: 7.4, cafeTop: 5.5, gallery: 3.3 };
const C = { walnut: '#6b4a34', shelf: '#5f402c', deep: '#3d291d', floor: '#8f6546', ceil: '#efe7da', frame: '#2b2a31', brass: '#b98a45', shade: '#ffd7a0', oak: '#cfa271', oak2: '#b58658', cream: '#eadfcd', cushion: '#d8b48c', plaster: '#eee2d0', pot: '#d9d2c6', clay: '#b9694a', green: '#4d8a45', green2: '#6ba24d', dark: '#2f6b3f', steel: '#b9bcc2', black: '#29272b' };
const BOOK = ['#84463c', '#94604a', '#4f6b66', '#647d74', '#4a566a', '#66748a', '#6a5262', '#94794c', '#ab8c5a', '#64775a', '#7d8a68', '#c9b896', '#75464c', '#4c4a4c', '#a0704f', '#d6c9ae', '#7a5a42', '#8d3f34'];
const HALF = Math.PI / 2;
export const TABLES = [3.9, 8.1, 12.3, 16.5].map((x) => ({ x, z: -4.35, w: 1.5, l: 4.9 }));
export const DOOR = { z: -8.6, w: 1.6, h: 2.6 };

// 한 번에 지으면 1초 남짓 멈추므로, 빛 계산은 조금씩 나눠서 함 (엘리베이터가 끊기지 않게)
export async function buildRoom(suns) {
  const rest = resting();
  let s = 41; const rnd = () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffffff) / 0x10000000; }, pick = (a) => a[Math.floor(rnd() * a.length)];
  const root = new THREE.Group(), boxes = [], lamps = [], halos = [[], []], books = [[], []], seats = [], rooms = [{ x0: 0, x1: SIZE.split, top: SIZE.top }, { x0: SIZE.split, x1: SIZE.end, top: SIZE.cafeTop }];
  const hide = (x0, y0, z0, x1, y1, z1) => boxes.push([x0, y0, z0, x1, y1, z1]);
  const lamp = (x, y, z, i, r, shade, size, room = 0) => { lamps.push({ p: [x, y, z], i, r, shade, room }); halos[room].push({ p: [x, y, z], size }); };
  const main = new Bag(), side = new Bag(), cafe = new Bag(), glassSide = new Bag();

  /* ── 독서실 껍데기 ── */
  const shell = (b, x0, x1, top) => {
    const w = x1 - x0, mx = (x0 + x1) / 2; b.box(w, 0.1, 11, C.floor, mx, -0.05, -5.5, { k: KIND.floor, step: 0.28 });
    for (let x = x0; x <= x1 + 0.01; x += 1.75) b.box(0.09, top, 0.16, C.frame, x, top / 2, 0.02);
    for (const y of [0.05, 3.45, top]) b.box(w, y === 0.05 ? 0.16 : 0.09, 0.16, C.frame, mx, y, 0.02);
    b.box(w, 0.06, 0.34, C.walnut, mx, 0.16, -0.16, { k: 'wood', step: 0.5 });
  };
  shell(main, 0, 21, SIZE.top); main.box(21, 0.1, 11, C.ceil, 10.5, SIZE.top + 0.2, -5.5, { step: 0.5 }); main.box(21, 0.3, 0.2, C.ceil, 10.5, SIZE.top + 0.18, -0.06, { step: 0.5 });
  for (let x = 4.2; x < 21; x += 4.2) main.box(0.22, 0.2, 10.9, C.walnut, x, SIZE.top + 0.06, -5.5, { k: 'wood', step: 0.5 });

  /* ── 책장 벽 ── (앞 = 틀의 +z) */
  const wall = (b, set, x, z, ry, len, door = null) => {
    b.frame(x, 0, z, ry); const n = Math.round(len / 1.17), bay = len / n, D = 0.36, cos = Math.cos(ry), sin = Math.sin(ry), RH = 0.39;
    b.box(len, SIZE.top + 0.1, 0.05, C.deep, len / 2, SIZE.top / 2, 0.03, { k: 'wood', step: 0.6 });
    const gap = (u, y) => door && u > door[0] - 0.01 && u < door[1] + 0.01 && y < door[2];
    for (let i = 0; i <= n; i++) { const u = i * bay, y0 = gap(u, 1) && u > door[0] + 0.1 && u < door[1] - 0.1 ? door[2] : 0; b.box(0.07, SIZE.top + 0.1 - y0, D + 0.03, C.shelf, u, (SIZE.top + 0.1 + y0) / 2, D / 2 + 0.015, { k: 'wood', step: 0.4 }); }
    for (const [base, rows] of [[0.14, 8], [3.42, 10]]) for (let r = 0; r <= rows; r++) for (let i = 0; i < n; i++) {
      const y = base + r * RH, u0 = i * bay + 0.035, um = (i + 0.5) * bay; if (gap(um, y - 0.05)) continue;
      b.box(bay - 0.07, 0.032, D, C.shelf, um, y, D / 2, { k: 'wood', step: 0.4 }); if (r === rows) continue;
      let u = u0 + 0.012, lean = 0; const end = u0 + bay - 0.082, stop = rnd() < 0.16 ? end - 0.15 - rnd() * 0.3 : end, tone = pick(BOOK), tall = 0.25 + rnd() * 0.05;
      while (u < stop - 0.03) {
        const w = 0.034 + rnd() * rnd() * 0.055, h = Math.min(0.335, tall + (rnd() - 0.5) * 0.08), d = 0.2 + rnd() * 0.06; if (u + w > stop) break; lean = u + w > stop - 0.08 && stop < end ? 0.2 : 0;
        const lu = u + w / 2 + lean * 0.2, lz = D - 0.06 - rnd() * 0.025; books[set].push({ p: [x + cos * lu + sin * lz, y + 0.017, z - sin * lu + cos * lz], s: [w * 0.95, h, d], d: ry, lean, c: rnd() < 0.42 ? tone : pick(BOOK), n: [sin, 0, cos] }); u += w;
      }
    }
    b.box(len, 0.12, D + 0.05, C.walnut, len / 2, 0.06, D / 2 + 0.02, { k: 'wood', step: 0.5 }); b.box(len, 0.16, D + 0.1, C.walnut, len / 2, SIZE.top + 0.08, D / 2 + 0.03, { k: 'wood', step: 0.5 });
    // 책장 벽등: 놋쇠 팔 + 작은 갓
    for (let i = 1; i < n; i += 3) for (const y of [2.42, 5.75]) { const u = i * bay; if (gap(u, y)) continue; const px = x + cos * u + sin * (D + 0.17), pz = z - sin * u + cos * (D + 0.17); b.box(0.05, 0.16, 0.02, C.brass, u, y - 0.06, D + 0.035, { k: KIND.metal }); b.box(0.018, 0.018, 0.16, C.brass, u, y - 0.09, D + 0.1, { k: KIND.metal }); b.cyl(0.05, 0.085, 0.13, C.shade, u, y, D + 0.17, { k: KIND.glow, open: true }); lamp(px, y - 0.02, pz, 0.6, 4.6, false, 0.9); }
    b.frame();
  };
  wall(main, 0, 0, -11, 0, 21); wall(main, 0, 0, -0.4, HALF, 10.24);
  wall(side, 1, 21, -10.64, -HALF, 10.24, [10.64 + DOOR.z - DOOR.w / 2, 10.64 + DOOR.z + DOOR.w / 2, DOOR.h + 0.2]);
  // 나무 문 (독서실 쪽에서 본 모습)
  side.frame(20.68, 0, DOOR.z, -HALF); side.box(DOOR.w + 0.2, 0.14, 0.2, C.walnut, 0, DOOR.h + 0.07, 0.02, { k: 'wood' }); for (const k of [-1, 1]) { side.box(0.12, DOOR.h, 0.2, C.walnut, k * (DOOR.w / 2 + 0.04), DOOR.h / 2, 0.02, { k: 'wood', step: 0.4 }); side.box(DOOR.w / 2 - 0.02, DOOR.h, 0.07, C.oak2, k * DOOR.w / 4, DOOR.h / 2, 0, { k: 'wood', step: 0.3 }); for (const y of [0.62, 1.72]) side.box(DOOR.w / 2 - 0.26, 0.86, 0.02, C.walnut, k * DOOR.w / 4, y, 0.04, { k: 'wood', step: 0.3 }); side.cyl(0.013, 0.013, 0.34, C.brass, k * 0.09, 1.1, 0.09, { k: KIND.metal }); } side.frame();

  /* ── 위 통로 + 난간 + 사다리 ── */
  const G = SIZE.gallery, rail = (b, x, z, ry, len) => {
    b.frame(x, G, z, ry); b.box(len, 0.07, 0.07, C.walnut, len / 2, 0.98, 0, { k: 'wood', step: 0.4 }); b.box(len, 0.035, 0.04, C.brass, len / 2, 0.16, 0, { k: KIND.metal, step: 0.5 });
    const n = Math.round(len / 0.15); for (let i = 0; i <= n; i++) { const post = i % 14 === 0; b.box(post ? 0.075 : 0.02, post ? 1.05 : 0.82, post ? 0.075 : 0.02, post ? C.walnut : C.brass, (i / n) * len, post ? 0.52 : 0.57, 0, { k: post ? KIND.woodY : KIND.metal }); } b.frame();
  };
  main.box(21, 0.12, 0.98, C.walnut, 10.5, G - 0.06, -10.15, { k: 'wood', step: 0.3 }); main.box(0.98, 0.12, 9.26, C.walnut, 0.85, G - 0.06, -5.03, { k: 'wood', step: 0.3 }); hide(0, G - 0.12, -10.64, 21, G, -9.66); hide(0.36, G - 0.12, -9.66, 1.34, G, -0.4);
  main.box(19.66, 0.2, 0.06, C.shelf, 11.17, G - 0.06, -9.65, { k: 'wood', step: 0.5 }); main.box(0.06, 0.2, 9.2, C.shelf, 1.35, G - 0.06, -5, { k: 'wood', step: 0.5 });
  rail(main, 1.36, -9.68, 0, 19.3); rail(main, 1.36, -0.42, HALF, 9.26);
  { main.frame(13.8, 0, -8.95); const tilt = -0.2, L = 4.15; for (const k of [-0.24, 0.24]) main.box(0.055, L, 0.08, C.oak2, k, L / 2 * Math.cos(tilt), -(L / 2) * Math.sin(-tilt), { k: KIND.woodY, rx: tilt, step: 0.4 }); for (let i = 1; i < 12; i++) { const d = i * 0.33; main.box(0.46, 0.035, 0.07, C.oak2, 0, d * Math.cos(tilt), -d * Math.sin(-tilt), { k: 'wood' }); } main.frame(); }

  /* ── 긴 책상(창에 수직) · 의자 · 스탠드 ── */
  const chair = (b, x, z, yaw, col = C.walnut) => { // 앞 = −z
    b.frame(x, 0, z, yaw); b.box(0.46, 0.045, 0.44, col, 0, 0.46, 0, { k: 'wood', step: 0.25 }); for (const kx of [-0.2, 0.2]) { b.box(0.045, 0.46, 0.045, col, kx, 0.23, -0.18, { k: KIND.woodY }); b.box(0.045, 0.98, 0.045, col, kx, 0.49, 0.2, { k: KIND.woodY, step: 0.4 }); } for (const y of [0.92, 0.72]) b.box(0.4, y > 0.8 ? 0.12 : 0.06, 0.03, col, 0, y, 0.2, { k: 'wood', step: 0.2 }); b.box(0.38, 0.03, 0.03, col, 0, 0.2, -0.18, { k: 'wood' }); b.frame(); };
  const paper = '#f3ead6', openBook = (b, x, y, z, ry, c) => { b.frame(x, y, z, ry); b.box(0.36, 0.012, 0.25, c, 0, 0.006, 0); for (const k of [-1, 1]) b.box(0.165, 0.022, 0.23, paper, k * 0.086, 0.02, 0, { rz: k * -0.07, step: 0.12 }); b.frame(); };
  const mug = (b, x, y, z, c = '#ece4d6') => { b.cyl(0.04, 0.034, 0.085, c, x, y + 0.043, z, { n: 14 }); b.cyl(0.034, 0.034, 0.004, '#4a2c1a', x, y + 0.084, z); b.put(new THREE.TorusGeometry(0.024, 0.007, 6, 12), c, 0, x + 0.045, y + 0.045, z); };
  const stack = (b, x, y, z, n, ry = 0) => { let h = y; for (let i = 0; i < n; i++) { const t = 0.03 + rnd() * 0.02, a = ry + (rnd() - 0.5) * 0.5; b.box(0.2, t, 0.27, pick(BOOK), x, h + t / 2, z, { ry: a }); b.box(0.194, t * 0.72, 0.262, paper, x + Math.cos(a) * 0.006, h + t / 2, z - Math.sin(a) * 0.006, { ry: a }); h += t; } };
  TABLES.forEach((T, ti) => {
    const H = 0.77; main.box(T.w, 0.06, T.l, C.walnut, T.x, H - 0.03, T.z, { k: KIND.woodZ, step: 0.12 }); hide(T.x - T.w / 2, H - 0.06, T.z - T.l / 2, T.x + T.w / 2, H, T.z + T.l / 2);
    main.box(T.w - 0.2, 0.11, T.l - 0.2, C.shelf, T.x, H - 0.115, T.z, { k: KIND.woodZ, step: 0.4 }); for (const a of [-1, 1]) for (const c of [-1, 0, 1]) main.box(0.1, H - 0.1, 0.1, C.shelf, T.x + a * (T.w / 2 - 0.12), (H - 0.1) / 2, T.z + c * (T.l / 2 - 0.14), { k: KIND.woodY, step: 0.3 });
    for (const k of [-0.79, 0.79]) { const z = T.z + k; main.cyl(0.075, 0.085, 0.022, C.brass, T.x, H + 0.011, z, { k: KIND.metal, n: 18 }); main.cyl(0.011, 0.016, 0.3, C.brass, T.x, H + 0.16, z, { k: KIND.metal }); main.cyl(0.085, 0.155, 0.19, C.shade, T.x, H + 0.38, z, { k: KIND.glow, open: true, n: 24 }); main.cyl(0.018, 0.018, 0.02, C.brass, T.x, H + 0.48, z, { k: KIND.metal }); lamp(T.x, H + 0.36, z, 0.5, 5, true, 1.15); }
    for (const a of [-1, 1]) for (const c of [-1.57, 0, 1.57]) {
      const z = T.z + c, sx = T.x + a * 1.02, i = seats.length; seats.push({ x: sx, z, dir: -a, table: ti }); chair(main, sx + a * (i % 5 === 3 ? 0.1 : 0.02), z, a * HALF, C.walnut);
      const bx = T.x + a * 0.44; openBook(main, bx, H, z, a * HALF + (rnd() - 0.5) * 0.2, pick(BOOK)); if (rnd() < 0.55) mug(main, T.x + a * (0.3 + rnd() * 0.15), H, z + 0.34, pick(['#ece4d6', '#a9543f', '#4d6f74', '#d9a94f'])); if (rnd() < 0.5) stack(main, T.x + a * 0.24, H, z - 0.36, 1 + Math.floor(rnd() * 4), HALF);
    }
  });

  /* ── ☕ 카페 ── */
  shell(cafe, 21, 35, SIZE.cafeTop); const R = (b, w, h, d, r, c, x, y, z, k = KIND.cloth) => b.put(new RoundedBoxGeometry(w, h, d, 4, r), c, k, x, y, z);
  cafe.box(14, 0.1, 11, C.ceil, 28, SIZE.cafeTop + 0.15, -5.5, { step: 0.5 }); cafe.box(14, 5.6, 0.1, C.plaster, 28, 2.8, -11.05, { step: 0.4 }); cafe.box(14, 1.05, 0.06, C.oak, 28, 0.52, -10.98, { k: 'wood', step: 0.4 }); cafe.box(14, 0.06, 0.1, C.oak2, 28, 1.07, -10.96, { k: 'wood', step: 0.5 }); for (const [h, l, y, z] of [[5.6, 2.85, 2.8, -9.575], [5.6, 6.65, 2.8, -3.325], [3.38, 1.5, 3.91, -7.4]]) cafe.box(0.1, h, l, C.plaster, 35.05, y, z, { step: 0.4 }); // 엘리베이터 자리(lift.js)만 비움
  for (const z of [-2.6, -6.2, -9.4]) cafe.box(14, 0.24, 0.24, C.walnut, 28, SIZE.cafeTop - 0.02, z, { k: 'wood', step: 0.4 }); for (const x of [25.2, 30]) cafe.box(0.2, 0.18, 10.9, C.walnut, x, SIZE.cafeTop + 0.03, -5.5, { k: 'wood', step: 0.4 });
  // 유리벽 (카페 쪽에서 본 모습)
  { const b = glassSide, x = 21, F = (h, d, y, z) => b.box(0.09, h, d, C.frame, x, y, z); b.box(0.12, 7.7, 2.6, C.plaster, x, 3.85, -1.3, { step: 0.4 }); b.box(0.12, 2.2, 11, C.plaster, x, 6.6, -5.5, { step: 0.5 }); b.box(0.14, 0.95, 5.0, C.plaster, x, 0.475, -5.1, { step: 0.4 });
    for (const z of [-2.62, -4.3, -6, -7.78, -9.42, -10.95]) F(5.5, 0.09, 2.75, z); for (const y of [0.97, 2.7, 5.45]) F(0.09, 8.4, y, -6.8); F(0.08, 1.6, 0.05, -8.6); F(0.08, 1.5, 0.05, -10.2);
    b.box(0.05, 0.5, 0.03, C.brass, x + 0.07, 1.15, -8.02, { k: KIND.metal }); }
  // 커피 바
  { const x = 23.3, z0 = -7.1, z1 = -2.95, L = z1 - z0, zm = (z0 + z1) / 2; cafe.box(0.62, 0.98, L - 0.1, C.oak, x, 0.5, zm, { k: KIND.woodY, step: 0.25 }); cafe.box(0.82, 0.07, L + 0.1, C.oak2, x + 0.02, 1.035, zm, { k: KIND.woodZ, step: 0.15 }); hide(x - 0.31, 0, z0, x + 0.3, 1.07, z1);
    for (let i = 0; i < 5; i++) { const z = z0 + (i + 0.5) * (L / 5); cafe.box(0.03, 0.72, L / 5 - 0.2, C.cream, x + 0.32, 0.52, z, { k: KIND.woodY, step: 0.25 }); cafe.box(0.04, 0.6, L / 5 - 0.32, C.oak, x + 0.325, 0.52, z, { k: KIND.woodY, step: 0.25 }); } cafe.box(0.66, 0.1, L - 0.06, C.walnut, x, 0.05, zm, { k: 'wood' });
    const T = 1.07; // 에스프레소 기계 · 그라인더 · 유리병 · 케이크 진열장
    R(cafe, 0.46, 0.36, 0.86, 0.04, C.steel, x - 0.04, T + 0.29, -3.95, KIND.metal); cafe.box(0.5, 0.05, 0.9, C.black, x - 0.02, T + 0.04, -3.95); cafe.box(0.4, 0.05, 0.84, C.black, x - 0.04, T + 0.49, -3.95); for (const k of [-0.22, 0.22]) { cafe.cyl(0.04, 0.04, 0.07, C.black, x + 0.21, T + 0.25, -3.95 + k); cafe.box(0.16, 0.025, 0.03, C.black, x + 0.3, T + 0.22, -3.95 + k); } for (let i = 0; i < 10; i++) cafe.cyl(0.035, 0.026, 0.06, '#f4efe6', x - 0.16 + (i % 2) * 0.12, T + 0.545, -4.28 + Math.floor(i / 2) * 0.165);
    cafe.cyl(0.11, 0.06, 0.2, C.black, x, T + 0.5, -3.2); cafe.box(0.2, 0.4, 0.2, C.black, x, T + 0.2, -3.2); for (const z of [-5.35, -5.62]) { cafe.cyl(0.085, 0.085, 0.2, '#d8c9ac', x + 0.08, T + 0.1, z, { n: 16 }); cafe.cyl(0.06, 0.09, 0.05, C.brass, x + 0.08, T + 0.225, z, { k: KIND.metal }); for (let i = 0; i < 6; i++) cafe.put(new THREE.SphereGeometry(0.035, 7, 5), pick(['#a9693a', '#8a4f2a', '#c98d4e']), 0, x + 0.12 + rnd() * 0.05, T + 0.05 + (i % 3) * 0.045, z - 0.04 + rnd() * 0.08); }
    for (const y of [0.02, 0.24]) cafe.box(0.48, 0.03, 0.86, C.oak2, x + 0.02, T + y, -6.45, { k: 'wood' }); cafe.box(0.5, 0.03, 0.88, C.frame, x + 0.02, T + 0.47, -6.45); for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) cafe.box(0.02, 0.46, 0.02, C.frame, x + 0.02 + a * 0.24, T + 0.24, -6.45 + c * 0.43); for (let i = 0; i < 10; i++) { const y = T + (i < 5 ? 0.04 : 0.26), z = -6.8 + (i % 5) * 0.17, cc = pick(['#d99a55', '#b9693f', '#f1d9b0', '#c65f55', '#7a4527']); cafe.cyl(0.055, 0.06, 0.07, cc, x + 0.06, y + 0.035, z); cafe.put(new THREE.SphereGeometry(0.045, 8, 5), i % 2 ? '#f7ecd9' : cc, 0, x + 0.06, y + 0.075, z); } lamp(x + 0.05, T + 0.42, -6.45, 0.14, 1.2, false, 0.5, 1);
    for (const z of [-3.6, -5.02, -6.44]) { cafe.cyl(0.008, 0.008, 2.45, C.black, x + 0.15, 4.2, z); cafe.cyl(0.05, 0.05, 0.08, C.brass, x + 0.15, 2.95, z, { k: KIND.metal }); cafe.put(new THREE.SphereGeometry(0.24, 20, 8, 0, 6.2832, 0, 1.35), C.shade, KIND.glow, x + 0.15, 2.68, z); lamp(x + 0.15, 2.66, z, 2.0, 8, true, 1.7, 1); } }
  // 소파·안락의자·탁자
  const sofa = (x, z, yaw, w, c = C.cream) => { cafe.frame(x, 0, z, yaw); const n = w > 1.2 ? 2 : 1, iw = w - 0.4; R(cafe, w, 0.3, 0.86, 0.09, c, 0, 0.24, 0); R(cafe, w, 0.66, 0.26, 0.11, c, 0, 0.52, 0.33); for (const k of [-1, 1]) R(cafe, 0.22, 0.52, 0.86, 0.1, c, k * (w / 2 - 0.11), 0.36, 0); for (let i = 0; i < n; i++) { R(cafe, iw / n - 0.01, 0.17, 0.62, 0.07, '#f1e8d9', (i - (n - 1) / 2) * (iw / n), 0.42, -0.1); R(cafe, iw / n - 0.02, 0.38, 0.16, 0.07, '#f1e8d9', (i - (n - 1) / 2) * (iw / n), 0.67, 0.17); } cafe.put(new RoundedBoxGeometry(0.34, 0.34, 0.12, 3, 0.055), C.cushion, KIND.cloth, w / 2 - 0.36, 0.66, 0.03, -0.25, -0.25); for (const a of [-1, 1]) for (const b of [-1, 1]) cafe.cyl(0.03, 0.02, 0.1, C.walnut, a * (w / 2 - 0.1), 0.05, b * 0.34); cafe.frame(); const q = Math.abs(Math.sin(yaw)) > 0.7; hide(x - (q ? 0.42 : w / 2), 0.05, z - (q ? w / 2 : 0.42), x + (q ? 0.42 : w / 2), 0.45, z + (q ? w / 2 : 0.42)); };
  sofa(27.6, -2.75, 0, 1.95); sofa(29.9, -4.75, HALF, 1.95); sofa(25.55, -4.0, -HALF, 1.0); sofa(25.55, -5.45, -HALF, 1.0); sofa(28.5, -10.0, -HALF, 1.0); sofa(31.1, -10.0, HALF, 1.0);
  const round = (x, z, r, h) => { cafe.cyl(r, r, 0.05, C.oak, x, h, z, { k: KIND.woodX, n: 40 }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cafe.cyl(0.028, 0.02, h, C.oak2, x + a * r * 0.55, h / 2, z + b * r * 0.55, { k: KIND.woodY }); hide(x - r * 0.8, h - 0.03, z - r * 0.8, x + r * 0.8, h, z + r * 0.8); };
  round(27.65, -4.75, 0.72, 0.42); round(29.8, -10.0, 0.45, 0.5); cafe.put(new THREE.CircleGeometry(2.0, 48).rotateX(-HALF).scale(1.15, 1, 0.95), '#e6d6bd', KIND.cloth, 27.65, 0.012, -4.6); cafe.put(new THREE.RingGeometry(1.86, 1.92, 48).rotateX(-HALF).scale(1.15, 1, 0.95), '#c9a679', KIND.cloth, 27.65, 0.016, -4.6);
  for (const [x, z] of [[27.4, -4.4], [27.95, -4.6], [27.35, -5.05]]) { cafe.cyl(0.075, 0.05, 0.012, '#f4efe6', x, 0.452, z); mug(cafe, x, 0.456, z); } stack(cafe, 27.95, 0.445, -5.05, 2, 0.4);
  // 창가 바 + 둥근 의자
  cafe.box(6.6, 0.06, 0.5, C.oak, 28.6, 1.05, -0.52, { k: 'wood', step: 0.18 }); hide(25.3, 1.0, -0.77, 31.9, 1.08, -0.27); for (const x of [25.45, 28.6, 31.75]) { cafe.box(0.06, 1.03, 0.4, C.frame, x, 0.51, -0.52); } const stools = [];
  for (let i = 0; i < 5; i++) { const x = 26.1 + i * 1.25; stools.push({ x, z: -1.12 }); cafe.cyl(0.2, 0.19, 0.055, C.oak2, x, 0.74, -1.12, { k: KIND.woodX, n: 24 }); for (let a = 0; a < 4; a++) { const q = a * HALF + 0.78; cafe.cyl(0.022, 0.026, 0.74, C.oak2, x + Math.cos(q) * 0.15, 0.36, -1.12 + Math.sin(q) * 0.15, { k: KIND.woodY, rx: Math.sin(q) * -0.09, rz: Math.cos(q) * 0.09 }); } cafe.put(new THREE.TorusGeometry(0.17, 0.011, 6, 24).rotateX(HALF), C.brass, KIND.metal, x, 0.28, -1.12); } mug(cafe, 27.6, 1.08, -0.5); mug(cafe, 30.7, 1.08, -0.52, '#a9543f');
  // 식물
  const leaf = (b, len, w, bend, col, x, y, z, a, up) => { const g = new THREE.PlaneGeometry(w, len, 2, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len + 0.5, sx = p.getX(i) * Math.sin(Math.min(1, t * 1.15 + 0.08) * 3.02) ** 0.8, an = up - t * bend; p.setXYZ(i, sx, Math.sin(an) * len * t, Math.cos(an) * len * t + Math.abs(sx) * 0.12); } g.computeVertexNormals(); b.put(g, col, KIND.leaf, x, y, z, a); };
  const pot = (b, x, y, z, r, h, c) => { b.cyl(r, r * 0.72, h, c, x, y + h / 2, z, { n: 22, open: true }); b.cyl(r * 0.94, r * 0.94, 0.01, '#3d2a1c', x, y + h * 0.9, z, { n: 18 }); };
  const bush = (b, x, y, z, k, n, type, c = C.pot) => { pot(b, x, y, z, 0.2 * k, 0.32 * k, c); for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd() * 0.5, t = i / n; if (type === 'wide') { const h = (0.25 + 0.75 * t) * 0.75 * k; b.cyl(0.008 * k, 0.012 * k, h, C.dark, x + Math.sin(a) * 0.05 * k, y + 0.28 * k + h / 2, z + Math.cos(a) * 0.05 * k, { n: 5 }); leaf(b, (0.42 + rnd() * 0.12) * k, 0.24 * k, 1.1, rnd() < 0.5 ? C.green : C.dark, x + Math.sin(a) * 0.05 * k, y + 0.28 * k + h, z + Math.cos(a) * 0.05 * k, a, 0.9 - 0.5 * (1 - t)); } else leaf(b, (0.55 + rnd() * 0.35) * k, 0.085 * k, 1.5, rnd() < 0.5 ? C.green2 : C.green, x, y + 0.28 * k, z, a, 1.45 - 0.7 * (1 - t)); } };
  const hang = (b, x, y, z, k, n, len) => { for (const a of [0, 2.1, 4.2]) b.cyl(0.004, 0.004, SIZE.cafeTop - y - 0.15 * k, C.oak2, x + Math.sin(a) * 0.08 * k, (SIZE.cafeTop + y + 0.15 * k) / 2, z + Math.cos(a) * 0.08 * k, { n: 4 }); pot(b, x, y, z, 0.2 * k, 0.26 * k, rnd() < 0.5 ? C.pot : C.clay); for (let i = 0; i < n; i++) { const a = i * 2.4, L = len * (0.45 + rnd() * 0.6), m = Math.ceil(L / 0.085); for (let j = 0; j < m; j++) { const out = 0.2 * k + 0.07 * Math.sin(Math.min(1, j / 3) * 1.5), wob = Math.sin(j * 0.9 + i) * 0.03; leaf(b, 0.1 * k + rnd() * 0.03, 0.075 * k, 1.2, rnd() < 0.55 ? C.green2 : C.green, x + Math.sin(a + wob) * out, y + 0.27 * k - j * 0.085 + (j < 2 ? 0.02 : 0), z + Math.cos(a + wob) * out, a + (j % 2 ? 1 : -1) * (0.7 + rnd() * 0.5), 0.35); } } for (let i = 0; i < 9; i++) leaf(b, 0.24 * k, 0.12 * k, 1.5, C.green, x, y + 0.24 * k, z, i * 0.7, 1.1); };
  bush(cafe, 22.05, 0, -1.0, 1.7, 13, 'wide'); bush(cafe, 23.2, 0, -1.7, 1.15, 22, 'blade'); bush(cafe, 33.2, 0, -1.4, 1.75, 15, 'wide'); bush(cafe, 26.0, 0, -10.2, 1.45, 26, 'blade'); bush(cafe, 22.0, 0, -10.3, 1.5, 13, 'wide', C.clay); bush(cafe, 33.6, 0, -10.2, 1.5, 24, 'blade'); bush(cafe, 29.75, 0.525, -10.0, 0.42, 14, 'blade', C.clay); bush(cafe, 29.4, 1.08, -0.5, 0.5, 12, 'wide', C.clay); bush(main, 1.95, 0, -0.95, 1.6, 13, 'wide'); bush(main, 19.8, 0, -0.95, 1.5, 24, 'blade');
  hang(cafe, 24.6, 3.75, -2.2, 1.45, 12, 1.5); hang(cafe, 22.2, 3.3, -1.5, 1.1, 10, 1.1); hang(cafe, 26.6, 4.05, -8.6, 1.5, 12, 1.4); hang(cafe, 31.6, 4.1, -2.3, 1.3, 11, 1.3);
  for (const [y, zz] of [[1.75, -1.35], [2.5, -1.5]]) { glassSide.box(0.24, 0.04, 1.5, C.oak2, 21.2, y, zz, { k: 'wood' }); for (const k of [-0.55, 0.55]) glassSide.box(0.2, 0.12, 0.03, C.oak2, 21.17, y - 0.08, zz + k, { k: KIND.woodX }); for (let i = 0; i < 3; i++) bush(glassSide, 21.2, y + 0.02, zz - 0.55 + i * 0.52, 0.4 + rnd() * 0.12, 12, i % 2 ? 'wide' : 'blade', i % 2 ? C.pot : C.clay); }
  // 엘리베이터 · 칠판
  { cafe.frame(35, 0, -7.4, -HALF); for (const k of [-1, 1]) { cafe.box(0.2, 2.42, 0.2, C.walnut, k * 0.84, 1.21, 0.02, { k: 'wood', step: 0.3 }); cafe.box(0.03, 2.22, 0.03, C.brass, k * 0.755, 1.11, 0.12, { k: KIND.metal, step: 0.4 }); } cafe.box(1.88, 0.34, 0.2, C.walnut, 0, 2.39, 0.02, { k: 'wood', step: 0.3 }); cafe.box(1.54, 0.03, 0.03, C.brass, 0, 2.225, 0.12, { k: KIND.metal }); cafe.box(0.4, 0.12, 0.03, C.shade, 0, 2.4, 0.125, { k: KIND.glow }); cafe.box(0.1, 0.2, 0.03, C.brass, 1.12, 1.15, 0.02, { k: KIND.metal }); cafe.frame(); }
  // 꼬마전구 줄
  const string = (a, b, sag, n) => { let q = null; for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; if (q) { const d = new THREE.Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]), l = d.length(), g = new THREE.CylinderGeometry(0.006, 0.006, l, 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); cafe.put(g, C.black, 0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); } if (i && i < n) { cafe.put(new THREE.SphereGeometry(0.036, 8, 6), '#ffe0a6', KIND.glow, p[0], p[1] - 0.05, p[2]); halos[1].push({ p: [p[0], p[1] - 0.05, p[2]], size: 0.42 }); } q = p; } };
  string([21.1, 5.1, -0.35], [28, 5.35, -0.35], 0.5, 18); string([28, 5.35, -0.35], [34.9, 5.1, -0.35], 0.5, 18); string([21.15, 4.95, -0.4], [21.15, 4.3, -2.6], 0.3, 7); lamps.push({ p: [24.5, 4.7, -0.7], i: 0.5, r: 5, room: 1 }, { p: [31.5, 4.7, -0.7], i: 0.5, r: 5, room: 1 }); lamps.push({ p: [28.5, 3.9, -5.6], i: 2.6, r: 12, room: 1 }); /* 벽·천장에서 되비치는 빛 */ lamp(30.2, 3.3, -9.6, 1.4, 7, true, 1.4, 1); cafe.cyl(0.008, 0.008, 2.1, C.black, 30.2, 4.5, -9.6); cafe.put(new THREE.SphereGeometry(0.22, 20, 8, 0, 6.2832, 0, 1.35), C.shade, KIND.glow, 30.2, 3.3, -9.6);

  /* ── 빛 굽기 ── */
  const sample = sampler({ boxes, lamps, rooms, suns }), mat = bakedMat(), make = async (b) => { await rest(); const m = new THREE.Mesh(await bakeLight(b.merge(), sample, rest), mat); m.frustumCulled = false; root.add(m); return m; };
  const mMain = await make(main), mSide = await make(side), mCafe = await make(cafe), mGlass = await make(glassSide), o = []; void mMain;
  let nth = 0; for (const L of books) for (const b of L) { if (!(++nth % 60)) await rest(); sample(b.p[0], b.p[1] + b.s[1] / 2, b.p[2], ...b.n, o, FEW); b.L = o.slice(0, 3); b.S = o.slice(3, 6); }
  const [bMain, bSide] = books.map((L) => { const m = booksMesh(L); root.add(m); return m; }); void bMain;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 5.4).rotateY(HALF).translate(21, 2.75, -6.8), new THREE.MeshBasicMaterial({ color: '#fff3de', transparent: true, opacity: 0.045, depthWrite: false })); pane.renderOrder = 3; root.add(pane);
  const [h0, h1] = halos.map((L) => { const p = glowPoints(L); root.add(p); return p; });
  // 카메라가 어느 쪽에 있나 → 보이는 벽만
  const see = (x) => { const c = x > SIZE.split; mCafe.visible = mGlass.visible = h1.visible = pane.visible = c; mSide.visible = bSide.visible = !c; };
  let tri = 0; root.traverse((m) => { if (m.isMesh) tri += (m.geometry.index.count / 3) * (m.geometry.instanceCount && m.geometry.isInstancedBufferGeometry ? m.geometry.instanceCount : 1); });
  return { root, seats, stools, see, halos: [h0, h1], tri: Math.round(tri), books: books[0].length + books[1].length, solids: boxes };
}

/* 시각 = 숫자 한 줄. lamp 등불 세기 · sky 창에서 드는 하늘빛 · amb 방 바탕빛 · sun 햇빛 · hor·top·ground 비치는 하늘 */
export const TIMES = {
  day: { lamp: 0.42, glow: 1.0, sky: [0.92, 0.98, 1.08], amb: [0.27, 0.25, 0.235], sun: [2.5, 2.2, 1.75], hor: '#e6f1f9', top: '#8bc0ec', ground: '#c9d3dd', exp: 1.02 },
  dusk: { lamp: 1.0, glow: 1.3, sky: [0.68, 0.5, 0.52], amb: [0.2, 0.155, 0.14], sun: [1.45, 0.78, 0.45], hor: '#f6cdb4', top: '#a9b0dc', ground: '#8a7f98', exp: 1.08 },
  night: { lamp: 1.2, glow: 1.4, sky: [0.12, 0.16, 0.28], amb: [0.175, 0.14, 0.12], sun: [0.05, 0.07, 0.13], hor: '#2d4c80', top: '#102450', ground: '#223050', exp: 1.12 },
};
const KEYS = ['day', 'dusk', 'night'];
export function lightAt(from, to, k, suns, wx = 'clear') {
  const a = TIMES[from], b = TIMES[to], m = (p) => a[p] + (b[p] - a[p]) * k, v = (p, u, g = 1) => u.value.setRGB(...a[p].map((x, i) => (x + (b[p][i] - x) * k) * g)), c = (p, u) => u.value.set(a[p]).lerp(new THREE.Color(b[p]), k), dim = wx === 'clear' ? 1 : wx === 'snow' ? 0.8 : 0.62;
  U.uLampK.value = m('lamp') * (dim < 1 && to === 'day' ? 1.9 : 1); U.uGlow.value = m('glow'); U.uExp.value = m('exp'); v('sky', U.uSky, dim); v('amb', U.uAmb, dim); v('sun', U.uSun, wx === 'clear' ? (k < 1 ? Math.abs(2 * k - 1) : 1) : 0.0); c('hor', U.uHor); c('top', U.uTop); c('ground', U.uGround); if (dim < 1) for (const q of [U.uHor, U.uTop]) { const g = (q.value.r + q.value.g + q.value.b) / 3; q.value.lerp(new THREE.Color(g, g, g * 1.05), 0.7); }
  const now = k < 0.5 ? from : to, i = KEYS.indexOf(now); U.uSunD.value.set(...suns[i]); U.uSunW.value.set(+(i === 0), +(i === 1), +(i === 2));
}
