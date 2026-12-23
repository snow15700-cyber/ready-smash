// 🚗 마을 운전 점검 (village.md 26장): node src/games/village/checkDrive.mjs — 22집 모두 다리·호수·꼭대기에서 집 앞까지 길이 있는지, 차가 찻길을 벗어나지 않는지, 가장 급한 모퉁이
import { LOTS, ROADS, nearRoad } from './map.js';
import { route, laneOf, joinLane, makeRun, nodeAt, fwd } from './roadNet.js';

const starts = { 다리: [ROADS.plaza.at(-1), 0], '다리(거꾸로)': [ROADS.plaza.at(-20), Math.PI], 호수: [ROADS.ring[30], Math.PI], 꼭대기: [ROADS.t2[20], -1.9] };
let bad = 0;
for (const [name, [p, yaw]] of Object.entries(starts)) {
  let worst = 0, rMin = 1e9, tMin = 1e9, tMax = 0;
  for (const l of LOTS) {
    const f = [Math.sin(l.rot), Math.cos(l.rot)], g = nodeAt(l.x + f[0] * 5.6, l.z + f[1] * 5.6), R = route(p[0], p[1], yaw, g);
    if (!R) { bad++; console.log('❌ 길 없음', name, l.id); continue; }
    const run = makeRun(joinLane(p[0], p[1], yaw, laneOf(R.pts), R.back)); let t = 0, o, last = null;
    do { o = run.step(1 / 60); t += 1 / 60; const F = fwd(o.yaw); for (const k of [0, 1.8]) { const n = nearRoad(o.x + F[0] * k, o.z + F[1] * k); worst = Math.max(worst, n ? n.d : 99); } if (last && run.v > 1) { const da = Math.abs(Math.atan2(Math.sin(o.yaw - last.yaw), Math.cos(o.yaw - last.yaw))); if (da > 1e-5) rMin = Math.min(rMin, (run.v / 60) / da); } last = o; } while (!o.done && t < 200);
    if (t >= 200) { bad++; console.log('❌ 못 도착', name, l.id); } tMin = Math.min(tMin, t); tMax = Math.max(tMax, t);
  }
  console.log(name.padEnd(9), '걸린 시간', tMin.toFixed(1), '~', tMax.toFixed(1), '초 · 길 가운데에서 가장 멀리', worst.toFixed(2), 'm · 가장 급한 모퉁이 반지름', rMin.toFixed(1), 'm'); if (worst > 3.9 || rMin < 1.6) bad++; // 3.9 = 유턴할 때 앞바퀴가 보도(3~4.8m) 안쪽까지만
}
console.log(bad ? `❌ ${bad}개` : '✅ 통과'); process.exit(bad ? 1 : 0);
