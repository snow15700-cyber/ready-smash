// 🚗 새 광장 섬의 찻길 (docs/dev/plaza/redesign.md '섬 드라이브') — three 없음, 점검: node src/games/island/checkRide.mjs
//  ring = 섬 외곽을 도는 닫힌 고리(폭 5m) · town = 마을 다리 ~ 전시대 앞 ~ 주차 빌딩 옆 ~ 남쪽 고리(폭 4.6m)
//  모양은 마을 map.js nearRoad와 같음 → village/driveStep.js가 그대로 씀
import { LAYOUT as L, RING_W } from './layouts.js';
import { spline } from './spline.js';

export const LANE = 1.2; // 오른쪽 차선 가운데 (길 가운데에서 m)
const T = L.paths.find((p) => p.road), HALF = { ring: RING_W / 2, town: T.w / 2 };
const ring = spline(L.ring, true, 0), town = spline(T.pts, false, 0); ring.push(ring[0]); // build.js의 길 그림과 같은 줄
export const lines = { ring, town };
const cum = (q) => { const l = [0]; for (let i = 1; i < q.length; i++) l.push(l[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); return l; };
const lens = { ring: cum(ring), town: cum(town) };
export const lengthOf = (id) => lens[id].at(-1);

const CELL = 8, grid = new Map();
for (const id in lines) for (let i = 1; i < lines[id].length; i++) {
  const A = lines[id][i - 1], B = lines[id][i], k = `${Math.floor((A[0] + B[0]) / 2 / CELL)},${Math.floor((A[1] + B[1]) / 2 / CELL)}`;
  if (!grid.has(k)) grid.set(k, []); grid.get(k).push([id, A, B, i - 1]);
}
/* 가장 가까운 길 → { d(가운데에서 m), id, A, B(길 조각), x, z(그 위의 점), s(길 처음부터 m), side(오른쪽 +) } · 약 16m 안만, 없으면 null */
export function nearRoad(x, z, skip) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let b = null, bi = 0, bt = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [id, A, B, n] of grid.get(`${cx + i},${cz + j}`) || []) {
    if (id === skip) continue;
    const dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - A[0] - dx * t, z - A[1] - dz * t);
    if (!b || d < b.d) { b = { d, id, A, B, x: A[0] + dx * t, z: A[1] + dz * t, s: 0, side: 0 }; bi = n; bt = t; }
  }
  if (!b) return null; const dx = b.B[0] - b.A[0], dz = b.B[1] - b.A[1], l = Math.hypot(dx, dz) || 1;
  b.s = lens[b.id][bi] + l * bt; b.side = ((x - b.A[0]) * -dz + (z - b.A[1]) * dx) / l; return b;
}
/* 길 위 s미터 자리 → { x, z, dx, dz(길 방향) }, side = 오른쪽으로 비켜난 m */
export function pointAt(id, s, side = 0) {
  const q = lines[id], l = lens[id], N = l.at(-1); s = id === 'ring' ? ((s % N) + N) % N : Math.max(0, Math.min(N, s));
  let a = 0, c = l.length - 1; while (c - a > 1) { const m = (a + c) >> 1; if (l[m] <= s) a = m; else c = m; }
  const A = q[a], B = q[a + 1], n = l[a + 1] - l[a] || 1, t = (s - l[a]) / n, dx = (B[0] - A[0]) / n, dz = (B[1] - A[1]) / n;
  return { x: A[0] + (B[0] - A[0]) * t - dz * side, z: A[1] + (B[1] - A[1]) * t + dx * side, dx, dz };
}
let sideRoom = null; export const openRoom = (f) => { sideRoom = f; }; // 찻길 옆으로 더 나갈 수 있는 폭 (village/roadRoom.js) — 섬을 다 지은 뒤 campus.js가 켬
export const WAY = { nearRoad, lines, half: (id) => HALF[id], loop: (id) => id === 'ring', room: (n, x, z) => (sideRoom ? sideRoom(n, x, z) : 0) }; // village/driveStep.js에 넘김
export const CROSS = nearRoad(town[8][0], town[8][1], 'town') && (() => { let b = null; for (let s = 0; s < 20; s += 0.1) { const p = pointAt('town', s), n = nearRoad(p.x, p.z, 'town'); if (!b || n.d < b.d) b = { d: n.d, s }; } return b.s; })(); // town이 서쪽 고리와 만나는 곳 (town 처음부터 m) — 그 서쪽은 마을 다리로 가는 막다른 길

/* 🧭 알아서 한 바퀴: 지금 자리·방향에서 오른쪽 차선 앞쪽 점을 보고 { side(핸들 −1~1), max(이만큼까지만 m/초) } */
const fwd = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)], adiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const sharp = (id, s, dir) => { const a = pointAt(id, s), b = pointAt(id, s + dir * 6); return Math.abs(adiff(Math.atan2(a.dx, a.dz), Math.atan2(b.dx, b.dz))) / 6; }; // 앞 길이 굽은 정도 (1/m)
export function createTour() {
  let dir = 0, id = '';
  return {
    get dir() { return dir; },
    steer(s, wb, lim) {
      const f = fwd(s.yaw), F = [s.x + f[0] * wb, s.z + f[1] * wb], v = Math.max(0, s.v), look = 2.4 + v * 0.36; let n = nearRoad(...F, id === 'ring' ? 'town' : undefined); if (!n) return { side: 0, max: 4 };
      if (n.id !== id) { // 길이 바뀜 → 어느 쪽으로: town에서는 고리 쪽으로, 고리에서는 오른쪽으로 도는(가던) 쪽
        const p = pointAt(n.id, n.s), a = p.dx * f[0] + p.dz * f[1]; // 가던 방향과 나란한 정도
        if (n.id === 'town') dir = n.s < CROSS + 0.5 ? 1 : a >= 0 ? 1 : -1; else dir = Math.abs(a) > 0.5 ? Math.sign(a) : p.dx * -f[1] + p.dz * f[0] > 0 ? 1 : -1;
        id = n.id;
      }
      let q, max = 8.5;
      if (id === 'town') {
        const end = dir > 0 && n.s > CROSS + 0.5 ? lengthOf('town') : CROSS, left = (end - n.s) * dir;
        if (left < 2.4) { id = 'ring'; const r = nearRoad(...F, 'town'), p = pointAt('ring', r.s), a = p.dx * f[0] + p.dz * f[1]; dir = Math.abs(a) > 0.75 ? Math.sign(a) : p.dx * -f[1] + p.dz * f[0] > 0 ? 1 : -1; n = r; }
        else { q = pointAt('town', n.s + dir * Math.min(look, left), LANE * dir); max = Math.min(max, 3.2 + left * 0.45); }
      }
      if (id === 'ring') q = pointAt('ring', n.s + dir * look, LANE * dir);
      const e = adiff(Math.atan2(-(q.x - s.x), -(q.z - s.z)), s.yaw), D = Math.hypot(q.x - s.x, q.z - s.z), a = Math.atan((2 * wb * Math.sin(e)) / Math.max(1, D));
      if (Math.abs(e) > 0.5) max = Math.min(max, 3.6);
      max = Math.min(max, Math.sqrt(3.4 / Math.max(0.02, sharp(id, n.s + dir * 2, dir), sharp(id, n.s + dir * (4 + v), dir))));
      return { side: Math.max(-1, Math.min(1, (Math.abs(e) > 1.4 ? Math.sign(e) * lim : a) / lim)), max };
    },
  };
}
