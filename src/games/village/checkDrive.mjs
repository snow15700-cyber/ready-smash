// 🚗 마을 운전 점검 (village.md 26장): node src/games/village/checkDrive.mjs — 22집 모두 다리·호수·꼭대기에서 집 앞까지 길이 있는지, 차가 찻길을 벗어나지 않는지, 가장 급한 모퉁이
import { LOTS, ROADS, nearRoad } from './map.js';
import { CAR, driveStep } from './driveStep.js';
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
// 직접 운전: 비스듬히 연석에 닿아도 급정거하지 않는지 (자투리 시간이 섞인 화면 박자로) + 아무렇게나 몰아도 찻길 안인지
const WB = 1.75, HALF = 0.59, beat = (i) => 1 / 60 + (i % 2 ? 4e-4 : -4e-4);
function go(s, key, sec, each) { for (let t = 0, i = 0; t < sec; i++) { const k = key(t); for (let left = beat(i); left > 1e-5; left -= 1 / 60) { const v0 = s.v, d = Math.min(left, 1 / 60), h = driveStep(s, k, d, WB, HALF); each(s, v0, h); } t += beat(i); } }
for (const deg of [3, 8, 15, 30, 50]) { let min = 99; go({ x: -1.6, z: 100, yaw: (deg * Math.PI) / 180, v: CAR.max, turn: 0, stop: 0 }, () => ({ gas: true, side: 0 }), 2, (s) => { min = Math.min(min, s.v); }); if (min < CAR.max * 0.75) { bad++; console.log('❌ 연석에서 급정거', deg + '도', min.toFixed(1)); } }
let seed = 7, far = 0, drop = 0, km = 0, slow = 0, n0 = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let r = 0; r < 60; r++) {
  const road = Object.values(ROADS)[r % Object.keys(ROADS).length], j = 1 + Math.floor(rnd() * (road.length - 2)), p = road[j], q = road[j + 1], s = { x: p[0], z: p[1], yaw: Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])), v: 0, turn: 0, stop: 0 };
  let next = 0, k = {};
  go(s, (t) => { if (t >= next) { next = t + 0.2 + rnd() * 1.2; k = { gas: rnd() < 0.85, brk: false, side: [0, 0, 1, -1][Math.floor(rnd() * 4)] }; if (!k.gas) k.brk = rnd() < 0.4; } return k; }, 30, (o, v0, h) => {
    const f = fwd(o.yaw); for (const w of [0, WB]) far = Math.max(far, nearRoad(o.x + f[0] * w, o.z + f[1] * w)?.d ?? 99);
    drop = Math.max(drop, Math.abs(v0) - Math.abs(o.v)); km += Math.abs(o.v) / 60000; n0++; if (k.gas && Math.abs(o.v) < 1) slow++; if (![o.x, o.z, o.yaw, o.v].every(Number.isFinite)) bad++;
  });
}
if (far > 3.6 || drop > 3) bad++;
console.log(`직접 운전 ${km.toFixed(1)}km · 바퀴가 길 가운데에서 가장 멀리 ${far.toFixed(2)}m · 한 걸음에 가장 크게 느려짐 ${drop.toFixed(2)}m/초 · W 누르는데 거의 선 시간 ${((slow / n0) * 100).toFixed(1)}%`);
console.log(bad ? `❌ ${bad}개` : '✅ 통과'); process.exit(bad ? 1 : 0);
