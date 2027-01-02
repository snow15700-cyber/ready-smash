// ❄️ 겨울 마을 지도 (docs/dev/village.md — ✅ 12/21 사용자: 가. 둥근 호수 마을 · 해 질 무렵 · 층 높이 2.4m)
// 모두에게 같은 지도 하나: 자리·길·높이 숫자만 (three 없음 → 걷기 규칙·점검 스크립트에서도 그대로 씀)
// 좌표(m): 호수 가운데 = (0, 0) · 북(−z) = 언덕 위 · 남(+z) = 광장 쪽 · 각도 a = 북쪽 0°, 시계 방향
export const STEP_H = 2.4; // 층 높이
export const ROAD = { half: 3, curb: 0.13, walk: 1.8, bank: 0.7 }; // 찻길 반폭 · 연석 높이 · 보도 폭 · 눈 둔덕 폭
export const RING_R = 30, T1_R = 60, T2_R = 93, LAKE_R = 22;
export const LAKE_Y = -0.22, BAY_Y = -1.1;
export const BRIDGE = [76, 131]; // 다리에서 걷는 z 구간 (바다 위). 그 뒤로는 멀리 광장까지 보기만 (farPlaza.js)
const D = Math.PI / 180;
export const pol = (r, a) => [r * Math.sin(a * D), -r * Math.cos(a * D)];
const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const S = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const angOf = (x, z) => Math.abs(Math.atan2(x, -z)) / D; // 북쪽에서 벌어진 각 0~180

/* ── 길: 점 줄 [x, z, y] (찻길 가운데 선, 약 1.5m 간격) */
const arc = (r, a0, a1, y) => { const n = Math.ceil((Math.abs(a1 - a0) * D * r) / 1.5), o = []; for (let i = 0; i <= n; i++) { const [x, z] = pol(r, a0 + ((a1 - a0) * i) / n); o.push([x, z, y]); } return o; };
const ramp = (t) => { t = clamp01(t); const b = 0.15, k = 1 / (1 - b); return t < b ? (k * t * t) / (2 * b) : t > 1 - b ? 1 - (k * (1 - t) ** 2) / (2 * b) : k * (t - b / 2); }; // 고른 비탈 (양 끝만 둥글게)
const bez = (a, b, c, d, ya, yb) => {
  const raw = []; for (let i = 0; i <= 120; i++) { const t = i / 120, u = 1 - t; raw.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])); }
  const len = [0]; for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const L = len[120], n = Math.ceil(L / 1.5), o = []; let j = 0;
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n; while (j < 119 && len[j + 1] < s) j++;
    const f = (s - len[j]) / (len[j + 1] - len[j]), p = [0, 1].map((k) => raw[j][k] + (raw[j + 1][k] - raw[j][k]) * f);
    o.push([p[0], p[1], ya + (yb - ya) * ramp((s - 3) / (L - 6))]); // 양 끝 3m는 평평 (만나는 자리)
  }
  return o;
};
const flip = (pts) => pts.map(([x, z, y]) => [-x, z, y]);
const add = (p, a, k) => [p[0] + Math.cos(a * D) * k, p[1] + Math.sin(a * D) * k]; // 원을 시계 방향으로 도는 쪽
const e1 = bez(pol(T1_R, 96), add(pol(T1_R, 96), 96, 16), pol(RING_R + 16, 125), pol(RING_R, 125), STEP_H, 0);
const e2 = bez(pol(T2_R, 50), add(pol(T2_R, 50), 50, 33), pol(T1_R + 40, 94), pol(T1_R, 92), STEP_H * 2, STEP_H);
export const bridgeY = (z) => 0.5 * S((z - BRIDGE[0]) / 12) + 5.1 * S((z - 150) / 180); // 다리 길 높이
const out = Array.from({ length: 71 }, (_, i) => { const z = 30 + (i * 100) / 70; return [0, z, bridgeY(z)]; }); // 마을 문 → 다리 (곧게)
export const ROADS = { ring: arc(RING_R, 0, 360, 0), t1: arc(T1_R, -96, 96, STEP_H), t2: arc(T2_R, -50, 50, STEP_H * 2), e1, w1: flip(e1), e2, w2: flip(e2), plaza: out };

/* 길까지 거리 (빠르게 찾게 8m 칸에 나눠 담음) */
const CELL = 8, grid = new Map();
for (const [id, pts] of Object.entries(ROADS)) for (let i = 0; i < pts.length - 1; i++) {
  const A = pts[i], B = pts[i + 1], k = `${Math.floor((A[0] + B[0]) / 2 / CELL)},${Math.floor((A[1] + B[1]) / 2 / CELL)}`;
  if (!grid.has(k)) grid.set(k, []); grid.get(k).push([id, A, B]);
}
export function nearRoad(x, z, skip, only) { // → { d, y, id, A, B, x, z } (약 16m 안만, 없으면 null)
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let best = null;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [id, A, B] of grid.get(`${cx + i},${cz + j}`) || []) {
    if (id === skip || (only && id !== only)) continue;
    const dx = B[0] - A[0], dz = B[1] - A[1], t = clamp01(((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1));
    const d = Math.hypot(x - A[0] - dx * t, z - A[1] - dz * t);
    if (!best || d < best.d) best = { d, y: A[2] + (B[2] - A[2]) * t, id, A, B, x: A[0] + dx * t, z: A[1] + dz * t }; // A·B = 가장 가까운 길 조각, x·z = 그 위의 점
  }
  return best;
}

/* ── 땅 칸: 층마다 [앞줄 반지름, 깊이, 폭, 각도들] (계단·모이는 곳 자리는 비움) · 번호 1-1 ~ 3-6 (서 → 동) */
const TIERS = [
  { front: 35.6, depth: 13.6, w: 13.2, a: [17.5, 39.5, 61.5, 83.5] },
  { front: 65.6, depth: 17, w: 17.6, a: [12.6, 29.2, 45.8, 62.4] },
  { front: 98.6, depth: 17.5, w: 22.5, a: [9.6, 23.4, 37.2] },
];
export const LOTS = TIERS.flatMap((t, k) => [...t.a.map((a) => -a).reverse(), ...t.a].map((a, i) => {
  const [x, z] = pol(t.front, a);
  return { id: `${k + 1}-${i + 1}`, tier: k, a, x, z, rot: -a * D, w: t.w, depth: t.depth, y: STEP_H * k }; // x, z = 땅 앞줄 가운데 · 집 앞 = 호수 쪽
}));

// 주인 없는 땅에 서는 장식 집 (모두에게 같음)
const DECO = [['1-B', '1-A', '1-C'], ['2-B', '2-C', '2-A'], ['3-B', '3-A']];
export const DECO_PLAN = Object.fromEntries(LOTS.map((l, i) => [l.id, DECO[l.tier][i % DECO[l.tier].length]])); // 땅 → 집 모양

/* ── 모이는 곳 */
export const SPOTS = {
  lake: { x: 0, z: 0, name: '스케이트장' },
  sled: { x: pol(80, -113)[0], z: pol(80, -113)[1], r: 19, h: 5.5, run: 40, name: '눈썰매 언덕' },
  park: { x: pol(43, 103)[0], z: pol(43, 103)[1], rot: -103 * D, name: '탁구 쉼터' },
  snack: { x: 9, z: 52, name: '마을 문·간식 수레' },
  view: { x: 0, z: -120, name: '전망대' },
  snow: { x: 24, z: 46, rot: Math.atan2(-24, -46), name: '눈사람 마당' }, // 앞(+z) = 호수 쪽
};
// 🏓 쉼터 탁구대 가운데 (쉼터 틀 [x, z] = spots.js가 짓는 자리 · 마을 좌표 = 다가가면 단추, 31장)
export const PARK_TT = [-2.7, 0.3];
export const parkAt = (lx, lz) => { const s = SPOTS.park, c = Math.cos(s.rot), n = Math.sin(s.rot), x = PARK_TT[0] + lx, z = PARK_TT[1] + lz; return [s.x + x * c + z * n, s.z - x * n + z * c]; };
export const PARK_TABLE = parkAt(0, 0), PARK_BY = parkAt(0, 1.7); // 가운데 · 옆 (광장에서 바로 올 때 서는 곳)
export const PARK_SEATS = [[-2.12, -0.5], [-2.12, 0.5], [2.12, 0.5], [2.12, -0.5]].map(([x, z]) => parkAt(x, z)); // 자리 4칸: 0·1 = A팀, 2·3 = B팀 (광장 탁구대 arena-plaza.js와 같은 차례·거리)
export const parkIn = (x, z) => { const s = SPOTS.park, dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), n = Math.sin(s.rot); return [dx * c - dz * n - PARK_TT[0], dx * n + dz * c - PARK_TT[1]]; }; // 마을 → 탁구대 기준 [x, z]
// 🅿️ 집 없는 사람·손님이 차를 세우는 작은 주차장 (마을 문 안쪽 서쪽, 26장 2단계): 틀 +z = 광장 길 쪽 · slot = 내 차 칸(차고 틀처럼 차는 x −0.3), gar = 내려서 서는 곳
export const PARKING = { x: -9.6, z: 40.6, rot: 90 * D, w: 6.6, z0: -1.7, z1: 5, slot: [-1.25, 0.5], gar: [0.1, 1.4] };
// 🛋️🏢 마을 가게 (30장, ✅ 12/25 사용자: A안 = 마을 입구 양옆): 틀 = 앞벽 가운데, 앞(+z) = 호수 쪽 · door = 문 가운데 [x, z] · stand = 문 앞에 서는 곳 [x, z] · bays = 튀어나온 진열창(걷기 막기) · extra = 화분·알림판
export const SHOP_BAY = 1;
const shop = (a, r, o) => { const [x, z] = pol(r, a); return { a, x, z, rot: -a * D, ...o, front: [x + o.stand[0] * Math.cos(a * D) - o.stand[1] * Math.sin(a * D), z + o.stand[0] * Math.sin(a * D) + o.stand[1] * Math.cos(a * D)] }; };
export const SHOPS = {
  furn: shop(-146, 38.8, { name: '🛋️ 가구점', w: 11.5, d: 7.7, h: 8.2, door: [-0.7, 0], stand: [-0.7, 1.7], path: 1.6, bays: [[-5.5, -2.05], [0.65, 5.5]], extra: [[-2.55, -1.95, 1, 1.6], [0.55, 1.15, 1, 1.6]] }),
  real: shop(140, 38.4, { name: '🏢 부동산', w: 6.2, d: 4.8, h: 5.6, door: [2.1, 0], stand: [2.1, 1.6], path: 1.4, bays: [[-2.9, 1.2]], extra: [[-4.3, -3.1, 0.5, 1.3], [3.25, 3.85, 0.1, 0.8]] }),
};
export const inShop = (x, z, pad = 0) => Object.values(SHOPS).find((s) => { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), n = Math.sin(s.rot), lx = dx * c - dz * n, lz = dx * n + dz * c; return Math.abs(lx) < s.w / 2 + pad && lz < SHOP_BAY + pad && lz > -s.d - pad; });
export const shoreZ = (x) => 68 + 4 * Math.sin(x * 0.045) + 2 * Math.sin(x * 0.11 + 1);

/* ── 높이: 층 땅 + 뒷산 + 눈썰매 언덕 + 바다, 길 둘레는 길 높이에 맞춰 평평하게 */
export function baseY(x, z) {
  const r = Math.hypot(x, z), a = angOf(x, z);
  let h = STEP_H * S((r - 50.8) / 4) * (1 - S((a - 97) / 27)) + STEP_H * S((r - 83.6) / 4.6) * (1 - S((a - 50) / 40));
  const back = Math.max(0, r - 124 - Math.max(0, a - 60) * 0.12);
  h += Math.min(34, Math.pow(back / 60, 1.35) * 24) * (1 - 0.75 * S((a - 55) / 45)) * (0.85 + 0.2 * Math.sin(x * 0.045) + 0.12 * Math.sin(z * 0.06 + x * 0.03));
  const s = SPOTS.sled; h += s.h * (1 - S(Math.hypot(x - s.x, z - s.z) / s.r));
  if (r < LAKE_R + 2.2) h = -0.55 + 0.55 * S((r - LAKE_R + 0.6) / 1.4);
  const sh = shoreZ(x); if (z > sh - 6) h = h + (-2.2 - h) * S((z - sh + 6) / 9);
  return h;
}
export function groundY(x, z) { // 땅 (길 둘레 포함)
  const h = baseY(x, z), n = nearRoad(x, z);
  if (!n || (n.id === 'plaza' && z > BRIDGE[0] - 4)) return h;
  return n.y + (h - n.y) * S((n.d - 6) / 3.4);
}
export const STAIRS = [[50.2, 54.9, 0], [83, 88, STEP_H]]; // 가운데 돌계단 [아래 반지름, 위 반지름, 아래 높이]
export function walkY(x, z) { // 사람·카메라가 딛는 높이
  if (x > -1.9 && x < 1.9) for (const [r0, r1, y] of STAIRS) if (-z > r0 && -z < r1) return y + (STEP_H * (-z - r0)) / (r1 - r0) + 0.1;
  if (z < -114.2 && z > -123.6) { const Y = STEP_H * 2; if (z < -116.4 && Math.abs(x) < 5.6) return Y + 1.25; if (z >= -116.4 && Math.abs(x) < 1.6) return Y + (1.25 * (-z - 114.2)) / 2.2; } // 전망대 마루 + 앞 계단
  if (Math.hypot(x, z) < LAKE_R) return LAKE_Y;
  const n = nearRoad(x, z);
  if (n && n.d < ROAD.half + ROAD.walk + 0.4) return n.y + (n.d > ROAD.half ? ROAD.curb : 0.02);
  return Math.max(groundY(x, z), BAY_Y);
}

/* 🚗 길 따라 한 바퀴 (오른쪽 차선): 광장 → 호수 → 동쪽 오르막 → 맨 위 → 서쪽 내리막 → 가운데 층 → 호수 한 바퀴 */
export function driveRoute() {
  const rev = (p) => [...p].reverse(), ring = (a0, a1) => arc(RING_R, a0, a1, 0), t1 = (a0, a1) => arc(T1_R, a0, a1, STEP_H);
  const loop = [...ring(180, 125), ...rev(e1), ...t1(96, 92), ...rev(e2), ...rev(ROADS.t2), ...ROADS.w2, ...t1(-92, 96), ...e1, ...ring(125, -180)];
  const lane = (p, closed) => {
    const n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
    let q = p.map((c, i) => { const A = at(i - 2), B = at(i + 2), dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1; return [c[0] - (dz / l) * 1.5, c[1] + (dx / l) * 1.5, c[2]]; });
    for (let k = 0; k < 5; k++) { const o = q; q = o.map((c, i) => { const A = closed ? o[(i - 1 + n) % n] : o[Math.max(0, i - 1)], B = closed ? o[(i + 1) % n] : o[Math.min(n - 1, i + 1)]; return c.map((v, j) => (A[j] + 2 * v + B[j]) / 4); }); } // 모퉁이 둥글게
    return q;
  };
  return { intro: lane(rev(out), false), loop: lane(loop, true) };
}
