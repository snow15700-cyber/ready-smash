// 🚙 보기용 차 점검: node src/games/village/checkAuto.mjs — 마을 길 안에서만 다니는지 · 사람·차 앞에서 서는지 · 비켜 가는지 · 두 대가 서로 안 막히는지
import { ROAD, nearRoad } from './map.js';
import { DECK, EDGE, ROUTES, deckFade, routeOf } from './autoRoutes.js';
import { GIVE_UP, HALF, NOSE, onPath, stepCar } from './autoPath.js';
let bad = 0; const ok = (b, t) => { if (!b) bad++; console.log(b ? '✅' : '❌', t); }, dt = 1 / 30;
const all = ROUTES.flatMap((n) => [false, true].map((f) => [n, f]));
for (const [n, f] of all) {
  const P = routeOf(n, f), c = onPath(P, 0, 6); let t = 0, far = 0, turn = 0, wrong = 0, y0 = null;
  for (; t < 400 && c.s < P.L - 0.1; t += dt) { stepCar(c, dt, []); const q = nearRoad(c.x, c.z), q2 = nearRoad(c.x, c.z, q.id); far = Math.max(far, q.d + HALF - Math.max(0, Math.min(1, (7 - (q2?.d ?? 99)) / 3))); /* 갈림길 모퉁이는 1m 넉넉히 (driveStep.js와 같음) */ const y = Math.atan2(c.dx, c.dz); if (y0 != null) turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(y - y0), Math.cos(y - y0))) / dt / Math.max(1, c.v)); y0 = y; }
  ok(c.s >= P.L - 0.1 && far < ROAD.half && turn < 0.6 && deckFade(P.at(0).z) === 0 && deckFade(P.at(P.L).z) === 0, `${n}${f ? ' 거꾸로' : ''}: ${P.L.toFixed(0)}m ${t.toFixed(0)}초 · 길 가운데에서 가장 멀리 ${far.toFixed(2)}m(길 반폭 ${ROAD.half}) · 가장 급한 굽이 반지름 ${(1 / turn).toFixed(1)}m`);
}
for (const [name, side, man, nose] of [['사람이 차선에 섬', 0, 1, 0.28], ['사람이 길 가운데 섬', -1.5, 1, 0.28], ['차를 차선에 세움', 0.3, 0, NOSE], ['차를 길 가운데 세움', -1.5, 0, NOSE]]) {
  let gap = 99, worst = 0, end = 0;
  for (const [n, f] of all) for (const k of [0.3, 0.5, 0.7]) { const P = routeOf(n, f), p = P.at(P.L * k, side), o = { x: p.x, z: p.z, half: man ? 0.28 : HALF, nose, man: !!man, v: 0, dx: p.dx, dz: p.dz }, c = onPath(P, P.L * k - 40, 6); let still = 0;
    for (let t = 0; t < 30; t += dt) { stepCar(c, dt, [o], { edge: EDGE }); still = c.v < 0.1 ? still + dt : 0; worst = Math.max(worst, still); const a = (o.x - c.x) * c.dx + (o.z - c.z) * c.dz, s = Math.abs((o.x - c.x) * -c.dz + (o.z - c.z) * c.dx); if (Math.abs(a) < o.nose + NOSE - 0.1) gap = Math.min(gap, s - o.half - HALF); } if (c.s > P.L * k + 20) end++; }
  ok(gap > -0.05 && end === all.length * 3, `${name}: ${end}/${all.length * 3}번 지나감 · 옆 틈 ${gap > 9 ? '-' : gap.toFixed(2)}m · 가장 오래 선 ${worst.toFixed(1)}초`);
}
{ // 갑자기 앞에 끼어든 사람 앞에서 멈추나 (8m 앞)
  const P = routeOf('lake'), c = onPath(P, 60, 7.5), p = P.at(68); let near = 99; for (let t = 0; t < 2; t += dt) { stepCar(c, dt, [{ x: p.x, z: p.z, half: 0.28, nose: 0.28, man: true, v: 0 }]); near = Math.min(near, Math.hypot(p.x - c.x, p.z - c.z) - NOSE); } ok(near > 0.3, `8m 앞에 사람이 나타남 → 앞에서 ${near.toFixed(2)}m 남기고 섬`);
}
{ // 두 대가 아무렇게나 10시간
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let gone = 0, hit = 0, done = 0; const L = [];
  for (let t = 0; t < 36000; t += dt) { while (L.length < 2) L.push(onPath(routeOf(ROUTES[Math.floor(rnd() * 3)], rnd() < 0.5), rnd() * 60, 6));
    for (const c of [...L]) { stepCar(c, dt, L.filter((q) => q !== c).map((q) => ({ x: q.x, z: q.z, half: HALF, nose: NOSE, v: q.v, dx: q.dx, dz: q.dz, weak: L.indexOf(q) > L.indexOf(c) })), { edge: EDGE }); if (c.stuck > GIVE_UP) { gone++; L.splice(L.indexOf(c), 1); } else if (c.s >= c.P.L - 0.1) { done++; L.splice(L.indexOf(c), 1); } }
    if (L.length === 2 && L.every((c) => c.z < DECK[0] && c.s > 80) && Math.hypot(L[0].x - L[1].x, L[0].z - L[1].z) < 1.1) hit++; }
  ok(gone <= done * 0.02 && hit * dt < done * 0.05, `두 대 10시간: ${done}번 돌고 나감 · 막혀서 사라진 차 ${gone} · 겹쳐 지나간 ${(hit * dt).toFixed(1)}초`);
}
console.log(bad ? `❌ ${bad}개 안 됨` : '✅ 통과'); process.exit(bad ? 1 : 0);
