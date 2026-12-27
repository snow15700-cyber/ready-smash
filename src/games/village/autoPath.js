// 🚙 스스로 다니는 보기용 차가 정해진 줄을 따라가는 규칙 (docs/dev/village.md 33장 · plaza/redesign.md '보기용 차') — three 없음, 점검: node src/games/village/checkAuto.mjs
//  쓰는 곳: 겨울 마을 전체(autoCars.js) · 광장 섬의 마을 다리 길(island/cars.js). 섬 외곽 고리는 island/traffic.js
//  앞에 사람·차가 있으면 서고, 안 움직이면 살짝 비켜 감. 내 화면에서만 굴러감(소식 0건)
import { resample } from './roadNet.js';

export const RUN = 7.5, HALF = 0.7, NOSE = 1.6; // 빠르기 m/초 · 차 폭의 절반 · 가운데 ~ 앞뒤 끝 (m)
export const GIVE_UP = 12; // 이만큼(초) 막혀 있으면 스르륵 사라짐 (부르는 쪽이 정함)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;

/* 점들 [[x, z], …] → 약 1m 간격 줄. at(s, side = 오른쪽 +) · want(s) = 굽은 곳에서 미리 줄인 빠르기 · find = 그 앞뒤에서 가장 가까운 자리 */
export function makePath(pts, { max = RUN, side = 3 } = {}) {
  const p = resample(pts, 1);
  const n = p.length, l = [0], D = [], V = []; for (let i = 1; i < n; i++) l.push(l[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  for (let i = 0; i < n; i++) { const A = p[Math.max(0, i - 1)], B = p[Math.min(n - 1, i + 1)], d = hyp(B[0] - A[0], B[1] - A[1]) || 1; D.push([(B[0] - A[0]) / d, (B[1] - A[1]) / d]); }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), k = Math.abs(Math.atan2(D[a][0] * D[b][1] - D[a][1] * D[b][0], D[a][0] * D[b][0] + D[a][1] * D[b][1])) / Math.max(0.1, l[b] - l[a]); V.push(Math.min(max, Math.sqrt(side / Math.max(k, 1e-4)))); }
  for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 6 * (l[i + 1] - l[i])));
  const cut = (s) => { s = clamp(s, 0, l[n - 1]); let a = 0, c = n - 1; while (c - a > 1) { const m = (a + c) >> 1; if (l[m] <= s) a = m; else c = m; } return [a, (s - l[a]) / (l[a + 1] - l[a] || 1)]; }, mix = (a, b, t) => a + (b - a) * t;
  return {
    L: l[n - 1],
    at(s, off = 0) { const [i, t] = cut(s), dx = mix(D[i][0], D[i + 1][0], t), dz = mix(D[i][1], D[i + 1][1], t), d = hyp(dx, dz) || 1; return { x: mix(p[i][0], p[i + 1][0], t) - (dz / d) * off, z: mix(p[i][1], p[i + 1][1], t) + (dx / d) * off, dx: dx / d, dz: dz / d }; },
    want(s) { const [i, t] = cut(s); return mix(V[i], V[i + 1], t); },
    find(x, z, s0, s1) { // → { s, side, d } (s0 ~ s1 사이에서)
      let b = null; for (let i = cut(s0)[0], e = cut(s1)[0]; i <= e; i++) { const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, q = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / q, 0, 1), d = hyp(x - ax - dx * t, z - az - dz * t); if (!b || d < b.d) b = { d, s: l[i] + Math.sqrt(q) * t, side: ((x - ax) * -dz + (z - az) * dx) / Math.sqrt(q), dx: dx / Math.sqrt(q), dz: dz / Math.sqrt(q) }; } return b;
    },
  };
}

/* 차 한 대: c = { P(줄), s, side, v, … x·z·dx·dz(보이는 자리·가는 쪽), slip(옆으로 비키는 정도), stuck(막혀 있던 초) } */
export const onPath = (P, s = 0, v = 0, more = {}) => place({ P, s, side: 0, v, wait: 0, slip: 0, stuck: 0, ...more });
function place(c) { const p = c.P.at(c.s, c.side); c.x = p.x; c.z = p.z; c.dx = p.dx; c.dz = p.dz; return c; }
/* near = 피할 것 [{ x, z, half, nose, v, dx, dz(가는 쪽), man, weak(막히면 내가 먼저 가도 되는 보기용 차) }] · edge = [왼쪽, 오른쪽] 비켜도 되는 m · stop = 여기서 기다림(줄 위 m) */
export function stepCar(c, dt, near, { edge = [0, 0], stop = null } = {}) {
  if (!(dt > 0)) return; const O = [];
  for (const o of near) {
    if (Math.abs(o.x - c.x) > 26 || Math.abs(o.z - c.z) > 26 || (o.weak && c.stuck > 2.5)) continue;
    const n = c.P.find(o.x, o.z, c.s - 5, c.s + 24); if (n.d > 4.5) continue;
    const go = o.v ? o.v : 0, cos = go || o.dx != null ? Math.abs((o.dx || 0) * n.dx + (o.dz || 0) * n.dz) : 1, k = o.man ? 1 : cos; // 옆으로 선 차는 폭이 길이만큼
    O.push({ a: n.s - c.s, side: n.side, half: o.half * k + o.nose * (1 - k), nose: o.nose, man: o.man, vs: go * ((o.dx || 0) * n.dx + (o.dz || 0) * n.dz) });
  }
  let want = c.P.want(c.s), lane = 0, block = false;
  for (const o of O) { // 비켜 가기: 안 움직이는 것 옆을 지날 자리
    const room = o.half + HALF + (o.man ? 0.35 : 0.22); if (o.a < -(o.nose + NOSE + 0.6) || o.a > 9 || Math.abs(o.vs) > 0.4 || Math.abs(o.side) >= room) continue;
    const p = [o.side - room, o.side + room].filter((x) => x >= edge[0] && x <= edge[1]).sort((x, y) => Math.abs(x) - Math.abs(y))[0]; if (p == null) continue;
    const cross = p < -0.5 && O.some((q) => q !== o && q.vs < -0.5 && q.a > -4), by = Math.abs(c.side - o.side) >= room - 0.12; if (!by) block = true;
    if (by || (!cross && c.wait > (o.man ? 2.2 : 0.9))) lane = p;
  }
  for (const o of O) { // 앞이 막히면 섬
    if (o.a <= 0 || o.a > 22) continue; const room = o.half + HALF + 0.12, hit = Math.abs(o.side - c.side) < room; if (!hit && !(Math.abs(o.side - lane) < room && o.a < 12)) continue;
    const gap = o.a - o.nose - NOSE - 2.7, aside = lane !== 0 && Math.abs(o.vs) < 0.4;
    want = Math.min(want, aside && gap > -2.65 ? Math.max(1.3, Math.sqrt(Math.max(0, gap) * 5)) : Math.sqrt(Math.max(0, gap) * 6) + (gap > 0 ? Math.max(0, o.vs) : 0));
  }
  if (lane) want = Math.min(want, 3.4);
  c.stuck = c.v < 0.15 && want < 0.3 ? c.stuck + dt : c.v > 1 ? 0 : c.stuck;
  if (stop != null && c.s <= stop) want = Math.min(want, Math.sqrt(Math.max(0, stop - c.s - 0.05) * 6));
  c.wait = c.v < 0.8 && block ? c.wait + dt : lane ? c.wait : 0;
  c.v += clamp(want - c.v, -11 * dt, 3.2 * dt); if (c.v < 0.02 && want < 0.05) c.v = 0;
  const top = c.v * 0.7 * dt, d = clamp(clamp(lane - c.side, -1, 1) * Math.min(1, dt * 3), -top, top); c.side += d; c.slip += (d / dt / Math.max(1, c.v) - c.slip) * Math.min(1, dt * 8);
  c.s = Math.min(c.P.L, c.s + c.v * dt); place(c);
}
/* 부딪혀 밀림 (carBump.js push): dx·dz = 밀린 m · v = 새 빠르기 */
export function pushCar(c, dx, dz, v, edge = [0, 0]) { c.s = clamp(c.s + dx * c.dx + dz * c.dz, 0, c.P.L); c.side = clamp(c.side + dx * -c.dz + dz * c.dx, ...edge); c.v = clamp(v, 0, RUN * 1.2); place(c); }
