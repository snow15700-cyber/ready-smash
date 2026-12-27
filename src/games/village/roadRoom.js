// 🚗 찻길 옆으로 얼마나 더 나갈 수 있나 (docs/dev/village.md 34장) — three 없음, 마을과 광장 섬이 같이 씀. 점검: node src/games/village/checkRoom.mjs
//  길 점마다 왼쪽·오른쪽을 한 번만 재 둠: 막힌 것(가로등·나무·의자·담·물)이 나올 때까지, 많아야 cap m. 막힌 것 앞에서는 폭이 비스듬히 줄어 차가 스르륵 비켜 감(정면으로 안 박음)
//  같은 지도 → 같은 폭이라 남의 화면 속 차도 똑같이 굴러감. 재기 전에는 0 (예전처럼 찻길 안만)
const FINE = 0.3, STEP = 0.1, SLOPE = 0.55, GAP = 0.12, BODY = 1; // 재는 간격 · 옆으로 나가 보는 간격 · 줄어드는 비탈(길 1m에 몇 m) · 막힌 것과 띄우는 틈 · 막힌 것 앞뒤로 이만큼은 좁은 채(앞뒤 바퀴 사이에 걸리지 않게)

/* way = { lines, half(id), loop(id) } · cap(id) = 더 나갈 수 있는 끝 m · solid(x, z) = 막힌 자리인가 → room(n, x, z): n = nearRoad 결과, x·z = 바퀴 자리 → 찻길 가장자리에서 더 나갈 수 있는 m */
export function makeRoom(way, cap, solid) {
  const at = new Map(); // 길 조각의 앞점(배열 그대로) → [왼쪽 A, 왼쪽 B, 오른쪽 A, 오른쪽 B]
  for (const id in way.lines) {
    const P = way.lines[id], N = P.length, h = way.half(id), max = cap(id), ring = way.loop(id) || Math.hypot(P[0][0] - P[N - 1][0], P[0][1] - P[N - 1][1]) < 0.01;
    const len = P.slice(1).map((b, i) => Math.hypot(b[0] - P[i][0], b[1] - P[i][1])), W = [new Float64Array(N).fill(max), new Float64Array(N).fill(max)];
    for (let i = 0; i < N - 1; i++) {
      const [A, B, l] = [P[i], P[i + 1], len[i] || 1], tx = (B[0] - A[0]) / l, tz = (B[1] - A[1]) / l, n = Math.ceil(l / FINE);
      for (let k = 0; k <= n; k++) for (const s of [0, 1]) {
        const x = A[0] + ((B[0] - A[0]) * k) / n, z = A[1] + ((B[1] - A[1]) * k) / n, nx = s ? -tz : tz, nz = s ? tx : -tx; let e = 0; // s = 0 왼쪽 · 1 오른쪽
        const shut = (q) => [0, -0.1, 0.1].some((u) => solid(x + nx * q + tx * u, z + nz * q + tz * u)); // 앞뒤도 조금 같이 봄 (굽은 길 바깥에서 가는 기둥을 놓치지 않게)
        while (e < max && !shut(h + e + STEP)) e += STEP;
        if (e < max) e = Math.max(0, e - GAP); if (e < max) for (let j = i, o = l * (k / n); ; o += len[--j]) { W[s][j] = Math.min(W[s][j], e); if (o > BODY) break; if (!j) { if (!ring) break; j = N - 1; W[s][j] = Math.min(W[s][j], e); } }
        if (e < max) for (let j = i + 1, o = l * (1 - k / n); ; o += len[j++]) { W[s][j] = Math.min(W[s][j], e); if (o > BODY) break; if (j === N - 1) { if (!ring) break; j = 0; W[s][j] = Math.min(W[s][j], e); } }
      }
    }
    for (const w of W) {
      if (!ring) w[0] = w[N - 1] = 0; // 길 끝은 예전 그대로
      for (let r = 0; r < (ring ? 2 : 1); r++) {
        if (ring) w[0] = w[N - 1] = Math.min(w[0], w[N - 1]);
        for (let i = 1; i < N; i++) w[i] = Math.min(w[i], w[i - 1] + len[i - 1] * SLOPE);
        if (ring) w[0] = w[N - 1] = Math.min(w[0], w[N - 1]);
        for (let i = N - 2; i >= 0; i--) w[i] = Math.min(w[i], w[i + 1] + len[i] * SLOPE);
      }
      if (ring) w[0] = w[N - 1] = Math.min(w[0], w[N - 1]);
    }
    for (let i = 0; i < N - 1; i++) at.set(P[i], [W[0][i], W[0][i + 1], W[1][i], W[1][i + 1]]);
  }
  return (n, x, z) => {
    const w = at.get(n.A); if (!w) return 0;
    const dx = n.B[0] - n.A[0], dz = n.B[1] - n.A[1], t = Math.max(0, Math.min(1, ((n.x - n.A[0]) * dx + (n.z - n.A[1]) * dz) / (dx * dx + dz * dz || 1))), k = dx * (z - n.z) - dz * (x - n.x) > 0 ? 2 : 0;
    return w[k] + (w[k + 1] - w[k]) * t;
  };
}
