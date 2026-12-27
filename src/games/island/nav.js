// 새 광장 섬 — 걷기 (막힌 곳 · 멈추는 곳 · 길 찾기, docs/dev/plaza/redesign.md)
// 옛 광장은 네모 몇 개를 돌아가는 방식이라 둥근 물가·다리를 못 다룸 → 0.4m 칸 지도에서 가장 짧은 길을 찾고, 꺾는 점만 남김
// 같은 입력 → 같은 길. 매 프레임 계산 없음(눌렀을 때 한 번)
import { CLIFF, STAIRS, heightAt, onBfDock, onWood } from '../../campusLayout.js';
import { onArch, wet } from './ground.js';

export const PAD = 0.36;
const  ST = 0.4, X0 = -62.013, Z0 = -62.017, NX = 310, NZ = 302; // 몸 여유 · 칸 크기 · 지도 자리(판 이음새 숫자와 딱 겹치지 않게 조금 비킴)
const hyp = Math.hypot;
export function makeNav(getObs) {
  let boxes = null, grid = null, extra = [];
  const near = new Map(), key = (x, z) => Math.floor(x / 4) * 1000 + Math.floor(z / 4); // 4m 칸마다 가까운 물건만 (빨리 묻기)
  const prep = () => {
    boxes = [...getObs(), ...extra].map((o) => (o.r != null ? { x: o.x, z: o.z, r: o.r + PAD, R: o.r + PAD } : { x: o.x, z: o.z, c: Math.cos(o.yaw || 0), s: Math.sin(o.yaw || 0), x0: o.x0 - PAD, x1: o.x1 + PAD, z0: o.z0 - PAD, z1: o.z1 + PAD, R: 0 }));
    near.clear(); for (const b of boxes) {
      const pts = b.r != null ? [[b.x - b.r, b.z - b.r], [b.x + b.r, b.z + b.r]] : [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]].map(([lx, lz]) => [b.x + lx * b.c + lz * b.s, b.z - lx * b.s + lz * b.c]);
      const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
      for (let i = Math.floor(Math.max(-80, Math.min(...xs)) / 4); i <= Math.floor(Math.min(80, Math.max(...xs)) / 4); i++) for (let j = Math.floor(Math.max(-80, Math.min(...zs)) / 4); j <= Math.floor(Math.min(80, Math.max(...zs)) / 4); j++) { const k = i * 1000 + j; if (!near.has(k)) near.set(k, []); near.get(k).push(b); }
    }
    grid = null;
  };
  /* 거기 설 수 없나 (less = 몸 여유를 이만큼 덜 봄: 찻길 옆 폭 재기 = PAD, 가지가 넓은 나무처럼 큰 것은 반만) */
  const solid = (x, z, less = 0) => {
    if (!boxes) prep();
    for (const b of near.get(key(x, z)) || []) {
      if (b.r != null) { if (hyp(x - b.x, z - b.z) < b.r - (b.r > 0.9 ? less / 2 : less)) return true; continue; }
      const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; if (lx > b.x0 + less && lx < b.x1 - less && lz > b.z0 + less && lz < b.z1 - less) return true;
    }
    if (z > CLIFF.face - 1.2) { // 선착장·항구·계단
      if (STAIRS.some((s) => x > s.x0 + 0.3 && x < s.x1 - 0.3 && z < s.z1 + 0.2)) return false;
      if (z > CLIFF.face) { for (const a of [-0.3, 0.3]) for (const b of [-0.3, 0.3]) if (!onWood(x + a, z + b) && !onBfDock(x + a, z + b)) return true; return false; }
    }
    return onArch(x, z, 0.4) ? false : wet(x, z);
  };
  /* a에서 b로 곧게 가다가 막히기 바로 전까지 (0~1). 이미 막힌 자리에서 시작하면 빠져나올 때까지는 봐줌 */
  const reach = (a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.max(1, Math.ceil(hyp(dx, dz) / 0.12)); let out = !solid(a[0], a[1]), t = 0;
    for (let i = 1; i <= n; i++) { const s = solid(a[0] + (dx * i) / n, a[1] + (dz * i) / n); if (s && out) return t; if (!s) { out = true; t = i / n; } } return t;
  };
  const clip = (a, b) => { const t = reach(a, b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const map = () => { if (!boxes) prep(); if (grid) return grid; grid = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * ST, z = Z0 + j * ST, h = ST / 2; grid[j * NX + i] = solid(x, z) || solid(x + h, z + h) || solid(x - h, z - h) || solid(x + h, z - h) || solid(x - h, z + h) ? 1 : 0; } return grid; };
  const cell = ([x, z]) => Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / ST))) * NX + Math.max(0, Math.min(NX - 1, Math.round((x - X0) / ST)));
  const at = (k) => [X0 + (k % NX) * ST, Z0 + ((k / NX) | 0) * ST];
  /* 막힌 점이면 가장 가까운 빈 칸 (ok = 갈 수 있는 칸만) */
  const free = (p, ok) => { const G = map(), c = cell(p); if (!G[c] && (!ok || ok[c])) return c; let best = -1, bd = 1e9; for (let r = 1; r < 160; r++) { if (best >= 0 && r * ST > bd) break; const ci = c % NX, cj = (c / NX) | 0; for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i += j === cj - r || j === cj + r ? 1 : 2 * r) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const k = j * NX + i; if (G[k] || (ok && !ok[k])) continue; const q = at(k), d = hyp(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = k; } } } return best; };
  let land = null; const reachable = () => { // 섬에서 걸어서 갈 수 있는 칸 (물 건너 외딴 칸을 고르지 않게)
    if (land) return land; const G = map(); land = new Uint8Array(NX * NZ); const s = [cell([-7, 20])]; land[s[0]] = 1;
    while (s.length) { const k = s.pop(); for (const d of [1, -1, NX, -NX]) { const n = k + d; if (n >= 0 && n < G.length && !G[n] && !land[n]) { land[n] = 1; s.push(n); } } } return land;
  };
  const DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const cost = new Float32Array(NX * NZ), from = new Int32Array(NX * NZ), seen = new Uint32Array(NX * NZ); let run = 0;
  const search = (a, b) => { // A* (작은 것부터 꺼내는 더미)
    const G = map(), bi = b % NX, bj = (b / NX) | 0, H = [], F = [], h = (k) => { const dx = Math.abs((k % NX) - bi), dz = Math.abs(((k / NX) | 0) - bj); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
    const push = (k, f) => { let i = H.length; H.push(k); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; H[i] = H[p]; F[i] = F[p]; i = p; } H[i] = k; F[i] = f; };
    const pop = () => { const k = H[0], lk = H.pop(), lf = F.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= lf) break; H[i] = H[c]; F[i] = F[c]; i = c; } H[i] = lk; F[i] = lf; } return k; };
    run += 2; cost[a] = 0; seen[a] = run; from[a] = -1; push(a, h(a));
    while (H.length) { const k = pop(); if (k === b) { const o = []; for (let c = k; c >= 0; c = from[c]) o.push(c); return o.reverse(); } if (seen[k] === run + 1) continue; seen[k] = run + 1; const i = k % NX, j = (k / NX) | 0;
      for (const [dx, dz, w] of DIR) { const x = i + dx, z = j + dz; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const n = z * NX + x; if (G[n] || seen[n] === run + 1 || (dx && dz && (G[j * NX + x] || G[z * NX + i]))) continue; const c = cost[k] + w; if (seen[n] === run && cost[n] <= c) continue; seen[n] = run; cost[n] = c; from[n] = k; push(n, c + h(n)); } }
    return null;
  };
  // 둘레 칸까지 모두 빈 칸이면 자세히 안 봄 (먼 길에서 가장 오래 걸리던 일)
  let open = null; const wide = () => { if (open) return open; const G = map(); open = new Uint8Array(NX * NZ); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; open[k] = G[k] || G[k - 1] || G[k + 1] || G[k - NX] || G[k + NX] || G[k - NX - 1] || G[k - NX + 1] || G[k + NX - 1] || G[k + NX + 1] ? 0 : 1; } return open; };
  const clear = (a, b) => {
    const O = wide(), dx = b[0] - a[0], dz = b[1] - a[1], n = Math.max(1, Math.ceil(hyp(dx, dz) / 0.12)); if (solid(a[0], a[1])) return reach(a, b) > 0.9999;
    for (let i = 1; i <= n; i++) { const x = a[0] + (dx * i) / n, z = a[1] + (dz * i) / n; if (!O[cell([x, z])] && solid(x, z)) return false; } return true;
  };
  /* 걸어갈 길: 지나갈 점들 [..., 도착점] */
  const plan = (a, b) => {
    const ok = reachable(), bad = solid(b[0], b[1]) || !ok[cell(b)] && !ok[free(b)], end = bad ? at(free(b, ok)) : [b[0], b[1]];
    if (clear(a, end)) return [end];
    const s = free(a, ok), e = free(end, ok); if (s < 0 || e < 0) return [clip(a, end)];
    const c = search(s, e); if (!c) return [clip(a, end)];
    const P = [a, ...c.map(at), end], out = []; let i = 0; // 곧게 보이는 데까지 건너뛰어 꺾는 점만
    while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 1), step = 32, k = i; while (step >= 1) { const t = Math.min(P.length - 1, j + step); if (t > j && clear(P[i], P[t])) { j = t; } else step >>= 1; if (++k > i + 200) break; } if (hyp(P[j][0] - P[i][0], P[j][1] - P[i][1]) > 0.02 || j === P.length - 1) out.push(P[j]); i = j; }
    return out;
  };
  return { solid, clip, plan, heightAt, add(list) { extra = list; boxes = null; grid = null; land = null; open = null; }, warm() { // 준비 화면 동안: 지도 만들기 + 먼 길 몇 번 찾아 보기 (처음 몇 번이 느려서 누를 때 툭 끊겼음, 12/26 사용자 노트북 37ms)
    if (land) return; reachable(); const Q = [[-45, -40], [40, 25], [-45, 30], [50, -40], [-10, 28], [20, -40]]; for (let k = 0; k < 2; k++) for (let i = 0; i < Q.length; i++) plan(Q[i], Q[(i + 1) % Q.length]);
  } };
}
