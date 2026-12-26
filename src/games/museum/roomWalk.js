// 🚶 전시관 방 안 걷기 규칙 (docs/dev/museum.md): 막힌 곳 = 네모 { x0, x1, z0, z1 } · 동그라미 { x, z, r }, 길 찾기 = 0.15m 칸 + 꺾이는 점 줄이기
const R = 0.3, CELL = 0.15;
export function roomWalk({ half: [hx, hz], blocks }) {
  const free = (x, z) => Math.abs(x) <= hx - R - 0.08 && Math.abs(z) <= hz - R - 0.08 && !blocks.some((b) => (b.r ? Math.hypot(x - b.x, z - b.z) < b.r + R : x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R));
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08); for (let i = 0; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n || a[0], a[1] + ((b[1] - a[1]) * i) / n || a[1])) return false; return true; };
  const W = Math.floor((hx * 2) / CELL) + 1, H = Math.floor((hz * 2) / CELL) + 1, at = (i) => [(i % W) * CELL - hx, Math.floor(i / W) * CELL - hz], ok = Array.from({ length: W * H }, (_, i) => free(...at(i)));
  const near = ([x, z]) => { let best = -1, bd = 1e9; for (let i = 0; i < ok.length; i++) if (ok[i]) { const p = at(i), d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = i; } } return best; };
  return {
    free,
    // 가려는 곳이 막혔으면 가장 가까운 빈 곳까지 → 꺾이는 점 [[x, z]…]
    path(a, b) {
      if (free(...b) && clear(a, b)) return [b]; const s = near(a), e = near(b), end = free(...b) ? b : at(e), prev = new Int32Array(W * H).fill(-1), cost = new Float32Array(W * H).fill(1e9), open = [s]; cost[s] = 0;
      while (open.length) {
        let k = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[k]]) k = i; const c = open.splice(k, 1)[0]; if (c === e) break;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = (c % W) + dx, z = Math.floor(c / W) + dz, n = z * W + x; if (x < 0 || z < 0 || x >= W || z >= H || !ok[n]) continue; const g = cost[c] + (dx && dz ? 1.414 : 1); if (g < cost[n] - 1e-4) { if (cost[n] > 1e8) open.push(n); cost[n] = g; prev[n] = c; } }
      }
      const raw = [end]; for (let i = e; i !== s && prev[i] >= 0; i = prev[i]) raw.unshift(at(i)); const out = []; let from = a, i = 0;
      while (i < raw.length) { let j = raw.length - 1; while (j > i && !clear(from, raw[j])) j--; out.push(raw[j]); from = raw[j]; i = j + 1; } return out;
    },
  };
}
