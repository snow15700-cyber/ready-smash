// 🚶 겨울 마을 걷기 규칙 (docs/dev/village.md 15장) — three 없음. 자리·높이는 map.js, 막는 곳(boxes)은 build.js가 만든 것
// 집 안 규칙(homeView.js walkRules)과 같은 이름: ok · nearest · route → 걷기 코드를 그대로 같이 씀
import { nearRoad, shoreZ, walkY, SPOTS, STEP_H, LAKE_R, ROADS, inShop } from './map.js';
import { VILLAGE } from './driveStep.js';
import { makeRoom } from './roadRoom.js';

const R = 0.35, CELL = 0.6, HASH = 8, EDGE = 128; // 몸 반지름 · 길 찾기 칸 · 막는 곳 모음 칸 · 걸을 수 있는 끝(뒷산 앞)
export const GATE = ROADS.plaza.at(-1); // 광장 가는 길 끝 [x, z]

// 🏘️ 광장에서 바로 온 사람이 서는 곳: 광장 길이 호수 둘레길과 만나기 조금 앞, 호수를 봄 (겹치지 않게 조금씩 흩어짐) → { x, z, yaw }
export function gateSpot() {
  const L = ROADS.plaza, d = ([x, z]) => Math.hypot(x, z), [x, z] = L.reduce((a, b) => (Math.abs(d(b) - 38) < Math.abs(d(a) - 38) ? b : a)), r = () => (Math.random() - 0.5) * 4;
  return { x: x + r(), z: z + r(), yaw: Math.atan2(x, z) };
}

// 🚗 차가 찻길 옆으로 나갈 수 있는 폭 (roadRoom.js): 보도 + 눈 둔덕 위까지. 다리·바다 쪽은 찻길 안만. side = build.js가 준 가로등·의자·돌담
export function villageRoom(rules, side) {
  const map = new Map(), key = (x, z) => Math.floor(x / 2) * 1000 + Math.floor(z / 2); for (const s of side) { const k = key(s.x, s.z); map.set(k, [...(map.get(k) || []), s]); }
  return makeRoom(VILLAGE, () => 2.4, (x, z) => {
    if (z > shoreZ(x) - 6 || rules.boxAt(x, z, 0)) return true;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if ((map.get(key(x + i * 2, z + j * 2)) || []).some((s) => Math.hypot(x - s.x, z - s.z) < s.r)) return true; return false;
  });
}

export function villageRules(boxes) {
  const map = new Map(), B = boxes.map((b) => ({ ...b, c: Math.cos(b.rot), s: Math.sin(b.rot) }));
  const key = (i, j) => i * 1000 + j;
  for (const b of B) { // 네모를 감싼 원이 닿는 칸마다 담아 둠
    const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, cx = b.x + mx * b.c + mz * b.s, cz = b.z - mx * b.s + mz * b.c, r = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + R;
    for (let i = Math.floor((cx - r) / HASH); i <= Math.floor((cx + r) / HASH); i++) for (let j = Math.floor((cz - r) / HASH); j <= Math.floor((cz + r) / HASH); j++) { const k = key(i, j); if (!map.has(k)) map.set(k, []); map.get(k).push(b); }
  }
  const boxAt = (x, z, pad = R) => (map.get(key(Math.floor(x / HASH), Math.floor(z / HASH))) || []).find((b) => { const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; return lx > b.x0 - pad && lx < b.x1 + pad && lz > b.z0 - pad && lz < b.z1 + pad; }) || null;
  const ok = (x, z) => {
    if (z > shoreZ(x) - 4 || Math.hypot(x, z) > EDGE) { const n = nearRoad(x, z); if (!n || n.d >= 4.6) return false; } // 바다·뒷산: 길 위만
    return !boxAt(x, z);
  };
  const clear = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.2); for (let k = 1; k <= n; k++) if (!ok(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return false; return true; };
  function nearest(x, z) {
    if (ok(x, z)) return [x, z];
    for (let r = 0.4; r < 14; r += 0.4) { let best = null, bd = 1e9; const n = Math.ceil(r * 8); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, q = [x + Math.cos(a) * r, z + Math.sin(a) * r], d = Math.abs(q[0] - x) + Math.abs(q[1] - z); if (d < bd && ok(...q)) { bd = d; best = q; } } if (best) return best; }
    return null;
  }
  // 길: 곧게 못 가면 0.6m 칸 A* (칸은 볼 때만 계산) → 줄 당기기. 너무 멀리 돌아야 하면 null
  function route(from, to) {
    if (clear(from, to)) return [to];
    const W = 2048, id = (x, z) => (Math.round(z / CELL) + 1024) * W + Math.round(x / CELL) + 1024, X = (c) => ((c % W) - 1024) * CELL, Z = (c) => (Math.floor(c / W) - 1024) * CELL;
    const free = new Map(), can = (c) => { let v = free.get(c); if (v === undefined) free.set(c, v = ok(X(c), Z(c))); return v; };
    const s = id(...from), t = id(...to), g = new Map([[s, 0]]), prev = new Map(), done = new Set(), heap = [[0, s]];
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; for (let i = 0; ;) { let m = i; for (const q of [2 * i + 1, 2 * i + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    free.set(s, true); free.set(t, true);
    while (heap.length && done.size < 80000) {
      const c = pop()[1]; if (c === t) break; if (done.has(c)) continue; done.add(c);
      for (const [dx, dz, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.415], [1, -1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415]]) {
        const n = c + dz * W + dx; if (done.has(n) || !can(n) || (dx && dz && (!can(c + dx) || !can(c + dz * W)))) continue;
        const v = g.get(c) + w * CELL; if (v >= (g.get(n) ?? 1e9)) continue;
        g.set(n, v); prev.set(n, c); push([v + 1.25 * Math.hypot(X(n) - to[0], Z(n) - to[1]), n]);
      }
    }
    if (!prev.has(t)) return null;
    const cells = []; for (let c = t; c !== s; c = prev.get(c)) cells.push([X(c), Z(c)]);
    cells.reverse(); cells[cells.length - 1] = to;
    const out = []; let at = from, k = 0;
    while (k < cells.length) { let far = k; for (let m = k + 1; m < cells.length; m++) if (m === cells.length - 1 || (m - k) % 2 === 0) { if (!clear(at, cells[m])) break; far = m; } out.push(cells[far]); at = cells[far]; k = far + 1; }
    return out;
  }
  return { ok, clear, nearest, route, boxAt };
}

// 광선이 처음 닿는 땅 (또는 건물) → [x, z, 건물 네모|null] | null
export function groundHit(o, d, rules, max = 130) {
  let hi = 0;
  for (let t = 0.5; t < max; t += Math.max(0.25, t * 0.02)) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, g = walkY(x, z), b = y < g + 9 ? rules.boxAt(x, z, 0) : null;
    if (b && y < g + (b.h || 2.6)) return [x, z, b];
    if (y <= g) { let a = hi, c = t; for (let i = 0; i < 10; i++) { const m = (a + c) / 2; if (o.y + d.y * m <= walkY(o.x + d.x * m, o.z + d.z * m)) c = m; else a = m; } return [o.x + d.x * c, o.z + d.z * c, null]; }
    hi = t;
  }
  return null;
}

// 지금 있는 곳 이름 (화면 왼쪽 위)
export function placeName(x, z) {
  const r = Math.hypot(x, z), near = (p, d) => Math.hypot(x - p.x, z - p.z) < d;
  if (r < LAKE_R) return '⛸️ 스케이트장';
  if (near(SPOTS.sled, 19)) return '🛷 눈썰매 언덕';
  if (near(SPOTS.park, 9)) return '🏓 탁구 쉼터';
  if (near(SPOTS.view, 9)) return '🔭 전망대';
  if (near(SPOTS.snow, 13)) return '⛄ 눈사람 마당';
  const s = inShop(x, z, 3.2); if (s) return s.name;
  if (z > 66) return '🌉 광장 가는 길';
  if (z > 42 && Math.abs(x) < 18) return '⛩️ 마을 문';
  const y = walkY(x, z);
  return y > STEP_H * 1.5 ? '쓰리룸 언덕' : y > STEP_H * 0.5 ? '투룸 언덕' : '호숫가';
}
