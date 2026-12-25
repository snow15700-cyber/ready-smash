// 🚗 마을 찻길 찾기 (docs/dev/village.md 26장 1단계) — three 없음 (점검: node src/games/village/checkDrive.mjs)
// 차 자리는 늘 '뒷바퀴 가운데'로 셈: 뒷바퀴가 지나간 길의 방향 = 차가 보는 쪽이라 후진 주차·유턴이 자연스러움
// 각은 캐릭터와 같음: yaw 0 = 북(−z), 앞 = (−sin, −cos)
import { ROADS, nearRoad } from './map.js';

export const LANE = 1.5; // 오른쪽 차선 가운데 ~ 길 가운데
const UTURN = 22; // 돌아서 가는 값(m) — 이보다 덜 돌아가면 그냥 앞으로 돌아감
export const fwd = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (dx, dz) => Math.atan2(-dx, -dz);
export const adiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/* 길 점 그물: 같은 길은 앞뒤로, 갈림길은 길 끝 ↔ 다른 길의 가장 가까운 점으로 이음 */
const N = [], adj = [], first = {};
for (const [id, pts] of Object.entries(ROADS)) { first[id] = N.length; const n = id === 'ring' ? pts.length - 1 : pts.length; for (let i = 0; i < n; i++) { N.push([pts[i][0], pts[i][1], id]); adj.push([]); } }
const dist = (a, b) => Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]);
const link = (a, b) => { const d = dist(a, b); adj[a].push([b, d]); adj[b].push([a, d]); };
for (let i = 1; i < N.length; i++) if (N[i][2] === N[i - 1][2]) link(i - 1, i);
link(first.ring, first.t1 - 1);
for (const id of ['e1', 'w1', 'e2', 'w2', 'plaza']) for (const i of [first[id], N.findLastIndex((p) => p[2] === id)]) {
  let b = -1; for (let j = 0; j < N.length; j++) if (N[j][2] !== id && (b < 0 || dist(i, j) < dist(i, b))) b = j;
  if (dist(i, b) < 1.7) link(i, b);
}
export const NODES = N.length;
export const nodeAt = (x, z) => { let b = 0; for (let i = 1; i < N.length; i++) if (Math.hypot(N[i][0] - x, N[i][1] - z) < Math.hypot(N[b][0] - x, N[b][1] - z)) b = i; return b; };

// 가장 짧은 길: 제자리에서 되돌아가기는 처음에만(값 UTURN) → { pts: 길 가운데 점들, back: 처음에 돌아야 하나, len }
export function route(x, z, yaw, goal) {
  const s = nodeAt(x, z), f = fwd(yaw), D = new Map(), prev = new Map(), open = new Map(), key = (a, b) => a * 4096 + b;
  if (s === goal) return { pts: [N[s]], back: false, len: 0 };
  for (const [b, d] of adj[s]) { const dot = (N[b][0] - N[s][0]) * f[0] + (N[b][1] - N[s][1]) * f[1]; open.set(key(s, b), d + (dot < -0.1 * d ? UTURN : 0)); }
  let end = null;
  while (open.size) {
    let k = null, v = 1e9; for (const [q, c] of open) if (c < v) { v = c; k = q; }
    open.delete(k); D.set(k, v); const a = Math.floor(k / 4096), b = k % 4096;
    if (b === goal) { end = k; break; }
    for (const [c, d] of adj[b]) { const q = key(b, c); if (c === a || D.has(q)) continue; if (v + d < (open.get(q) ?? 1e9)) { open.set(q, v + d); prev.set(q, k); } }
  }
  if (end === null) return null;
  const ids = []; for (let k = end; k !== undefined; k = prev.get(k)) ids.push(k % 4096);
  ids.push(s); ids.reverse();
  const p = ids.map((i) => N[i]), dot = (p[1][0] - p[0][0]) * f[0] + (p[1][1] - p[0][1]) * f[1];
  return { pts: p, back: dot < 0, len: D.get(end) };
}
// 끝점을 지나 같은 길로 m만큼 더
export function extend(pts, m) {
  const o = [...pts]; let [a, b] = o.length > 1 ? o.slice(-2) : [null, o[0]];
  for (let L = 0; L < m;) {
    const i = N.indexOf(b), next = adj[i].map((q) => N[q[0]]).filter((q) => q !== a && q[2] === b[2]).sort((p, q) => (a ? (q[0] - b[0]) * (b[0] - a[0]) + (q[1] - b[1]) * (b[1] - a[1]) - (p[0] - b[0]) * (b[0] - a[0]) - (p[1] - b[1]) * (b[1] - a[1]) : 0))[0];
    if (!next) break; L += Math.hypot(next[0] - b[0], next[1] - b[1]); o.push(next); a = b; b = next;
  }
  return o;
}

/* 줄 다듬기 */
export const cum = (p) => { const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return l; };
export function resample(p, step = 0.4) {
  const q = p.filter((c, i) => !i || Math.hypot(c[0] - p[i - 1][0], c[1] - p[i - 1][1]) > 1e-4), l = cum(q), L = l.at(-1), n = Math.max(1, Math.round(L / step)), o = []; let j = 0;
  for (let i = 0; i <= n; i++) { const s = (L * i) / n; while (j < q.length - 2 && l[j + 1] < s) j++; const f = q.length > 1 ? (s - l[j]) / (l[j + 1] - l[j]) : 0, B = q[Math.min(j + 1, q.length - 1)]; o.push([q[j][0] + (B[0] - q[j][0]) * f, q[j][1] + (B[1] - q[j][1]) * f]); }
  return o;
}
export const smooth = (q, k) => { for (; k > 0; k--) { const o = q; q = o.map((c, i) => (i && i < o.length - 1 ? [(o[i - 1][0] + 2 * c[0] + o[i + 1][0]) / 4, (o[i - 1][1] + 2 * c[1] + o[i + 1][1]) / 4] : c)); } return q; };
// 길 가운데 점들 → 오른쪽 차선 (모퉁이는 둥글게)
export function laneOf(pts) {
  const p = resample(pts.map(([x, z]) => [x, z]), 1), c = smooth(p, 26), n = c.length; // 먼저 가운데 선을 둥글려야 안쪽 차선이 안 꼬임
  return resample(smooth(c.map((q, i) => { const A = c[Math.max(0, i - 1)], B = c[Math.min(n - 1, i + 1)], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1; return [q[0] - (dz / l) * LANE, q[1] + (dx / l) * LANE]; }), 5));
}
// 두 자세를 부드럽게 잇기: a에서 da 쪽으로 떠나 b에 db 쪽으로 닿음
export function bend(a, da, b, db, ka, kb = ka) {
  const o = [], c = [a[0] + da[0] * ka, a[1] + da[1] * ka], d = [b[0] - db[0] * kb, b[1] - db[1] * kb];
  for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; o.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * c[k] + 3 * u * t * t * d[k] + t * t * t * b[k])); }
  return o;
}
const dirAt = (p, i) => { const A = p[Math.max(0, i - 1)], B = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; };

// 지금 자세 → 차선 줄에 올라타기 (돌아야 하면 길 폭을 다 써서 유턴)
export function joinLane(x, z, yaw, lane, back) {
  const f = fwd(yaw), l = cum(lane), L = l.at(-1);
  let near = 0; for (let i = 1; i < lane.length; i++) if (l[i] < 12 && Math.hypot(lane[i][0] - x, lane[i][1] - z) < Math.hypot(lane[near][0] - x, lane[near][1] - z)) near = i;
  const at = (s) => { const i = l.findIndex((v) => v >= s); return i < 0 ? lane.length - 1 : i; };
  if (!back) {
    const off = Math.hypot(lane[near][0] - x, lane[near][1] - z), turn = Math.abs(adiff(yaw, yawOf(...dirAt(lane, near)))), j = at(Math.min(L, l[near] + 4 + off * 2.2 + turn * 4)), d = Math.hypot(lane[j][0] - x, lane[j][1] - z);
    return resample([...bend([x, z], f, lane[j], dirAt(lane, j), d * 0.38), ...lane.slice(j + 1)]);
  }
  // 유턴: 오른쪽 끝으로 붙었다가 → 반 바퀴 → 새 차선으로
  const d0 = dirAt(lane, near), r = [-d0[1], d0[0]], c = [lane[near][0] - r[0] * LANE, lane[near][1] - r[1] * LANE], g = [-d0[0], -d0[1]]; // r = 새 차선의 오른쪽 · c = 길 가운데 · g = 지금 가는 쪽
  const W = 2.05, room = nearRoad(c[0] + g[0] * 5, c[1] + g[1] * 5).d < 1 ? 4.5 : 0.6, q = [c[0] + g[0] * room - r[0] * W, c[1] + g[1] * room - r[1] * W], e = [c[0] + g[0] * room + r[0] * W, c[1] + g[1] * room + r[1] * W], j = at(Math.min(L, l[near] + 5));
  return resample([...bend([x, z], f, q, g, room * 0.4), ...bend(q, g, e, d0, W * 1.5).slice(1), ...bend(e, d0, lane[j], dirAt(lane, j), (room + 5) * 0.35).slice(1), ...lane.slice(j + 1)]);
}

/* 달릴 줄: 굽은 곳·끝에서 미리 줄이는 빠르기까지 한 번에 셈 → at(s) = { x, z, yaw } */
//  top = 🔥 부스터로 더 낼 수 있는 배수 (모퉁이·멈추는 곳은 그대로 지킴)
export function makeRun(pts, { rev = false, max = 11, v0 = 0, vEnd = 0, side = 4.6, acc = 5, dec = 5.5, top = 1 } = {}) {
  const p = resample(pts), l = cum(p), n = p.length, L = l[n - 1], V = new Float64Array(n);
  const tan = (i) => { const A = p[Math.max(0, i - 1)], B = p[Math.min(n - 1, i + 1)]; return Math.atan2(B[0] - A[0], B[1] - A[1]); };
  const T = [tan(0)]; for (let i = 1; i < n; i++) T.push(T[i - 1] + adiff(tan(i), T[i - 1]));
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), k = Math.abs(T[b] - T[a]) / Math.max(0.1, l[b] - l[a]); V[i] = Math.min(max * top, Math.sqrt(side / Math.max(k, 1e-4))); }
  V[n - 1] = Math.min(V[n - 1], vEnd); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * dec * (l[i + 1] - l[i])));
  let s = 0, v = v0, j = 0;
  const at = (q) => { while (j < n - 2 && l[j + 1] < q) j++; while (j > 0 && l[j] > q) j--; const f = Math.min(1, Math.max(0, (q - l[j]) / (l[j + 1] - l[j] || 1))), a = T[j] + (T[j + 1] - T[j]) * f; return { x: p[j][0] + (p[j + 1][0] - p[j][0]) * f, z: p[j][1] + (p[j + 1][1] - p[j][1]) * f, yaw: yawOf(Math.sin(a), Math.cos(a)) + (rev ? Math.PI : 0), want: V[j] + (V[j + 1] - V[j]) * f }; };
  return {
    len: L, rev, opt: { rev, max, acc, dec, vEnd, top }, get s() { return s; }, get v() { return v; }, get left() { return L - s; },
    step(dt, k = 1) { // → 자세 (끝이면 done) · k = 부스터 배수
      const w = Math.max(0.35, Math.min(max * k, at(s).want)); v += Math.max(-dec * 1.5 * dt, Math.min(acc * dt, w - v)); s = Math.min(L, s + v * dt);
      const o = at(s); o.done = s >= L - 0.02; o.v = rev ? -v : v; return o;
    },
    seek(x, z, v1) { // 그 자리에서 이어 감 (앞뒤 15m 안에서 가장 가까운 곳, 1m 넘게 떨어졌으면 false)
      let b = null; for (let q = Math.max(0, s - 15); q <= Math.min(L, s + 15); q += 0.1) { const o = at(q), d = Math.hypot(o.x - x, o.z - z); if (!b || d < b.d) b = { d, q }; }
      if (!b || b.d > 1) return false; s = b.q; v = v1; return true;
    },
    at, pts: p,
  };
}
