// 🚗 찻길 옆 폭 점검: node src/games/village/checkRoom.mjs — 길가에 막힌 것을 아무렇게나 세우고 마구 몰아도 안 뚫는지 · 차가 툭 튀지 않는지 · 예전 폭보다 좁아진 곳이 없는지 · 빈 길가에선 정말 나가지는지
import { VILLAGE, driveStep } from './driveStep.js';
import { WAY } from '../island/roads.js';
import { makeRoom } from './roadRoom.js';

const WB = 1.75, W = 0.59, dt = 1 / 60, CAP = 2.4; let bad = 0, seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ok = (b, t) => { if (!b) bad++; console.log(b ? '✅' : '❌', t); };
for (const [name, base] of [['마을', VILLAGE], ['광장 섬', WAY]]) for (const full of [false, true]) {
  const dots = [], ids = Object.keys(base.lines);
  if (full) for (const id of ids) { const P = base.lines[id]; for (let i = 2; i < P.length - 2; i += 2 + Math.floor(rnd() * 9)) { const a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = rnd() < 0.5 ? 1 : -1, d = base.half(id) + 0.5 + rnd() * 2.2, x = P[i][0] - ((b[1] - a[1]) / l) * d * s, z = P[i][1] + ((b[0] - a[0]) / l) * d * s, n = base.nearRoad(x, z); if (n.d > base.half(n.id) + 0.45) dots.push([x, z, 0.12 + rnd() * 0.25]); } }
  const room = makeRoom(base, () => CAP, (x, z) => dots.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2])), way = { ...base, room }, f = (y) => [-Math.sin(y), -Math.cos(y)];
  let hitDot = 0, jump = 0, out = 0, n = 0, slow = 0, gas = 0, over = 0;
  for (let r = 0; r < 60; r++) {
    const P = base.lines[ids[r % ids.length]], j = 3 + Math.floor(rnd() * (P.length - 6)), s = { x: P[j][0], z: P[j][1], yaw: Math.atan2(-(P[j + 1][0] - P[j][0]), -(P[j + 1][1] - P[j][1])), v: 0, turn: 0, stop: 0 }; let k = { side: 0 }, next = 0;
    for (let t = 0; t < 40; t += dt) {
      if (t > next) { next = t + 0.3 + rnd() * 1.6; k = { gas: rnd() > 0.15, brk: false, side: [0, 0, 1, -1][Math.floor(rnd() * 4)] }; if (!k.gas) k.brk = rnd() < 0.5; }
      const x = s.x, z = s.z; driveStep(s, k, dt, WB, W, way); n++; const g = f(s.yaw); jump = Math.max(jump, Math.hypot(s.x - x, s.z - z)); if (k.gas) { gas++; if (Math.abs(s.v) < 0.5) slow++; }
      const cx = s.x + (g[0] * WB) / 2, cz = s.z + (g[1] * WB) / 2, q = base.nearRoad(cx, cz); if (q.d + W > base.half(q.id) + 0.3) out++; over = Math.max(over, q.d + W - base.half(q.id) - CAP);
      for (const d of dots) { const dx = d[0] - cx, dz = d[1] - cz; if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue; const a = Math.abs(dx * g[0] + dz * g[1]), b = Math.abs(dx * -g[1] + dz * g[0]); if (a < WB / 2 && b < W) hitDot = Math.max(hitDot, Math.min(W - b, WB / 2 - a)); }
    }
  }
  ok(hitDot < 0.4 && jump < 0.5 && over < 0.4 && slow / gas < 0.03 && out / n > (full ? 0.1 : 0.25), `${name} · 길가 ${full ? `막힌 것 ${dots.length}개` : '빈 곳'}: 40분 마구 몰기 — 찻길 옆으로 나가 있던 시간 ${((out / n) * 100).toFixed(0)}% · 막힌 것에 파묻힌 깊이 ${hitDot.toFixed(2)}m · 한 걸음(1/60초)에 가장 크게 ${jump.toFixed(2)}m · W 누르는데 선 시간 ${((slow / gas) * 100).toFixed(1)}%`);
}
process.exit(bad ? 1 : 0);
