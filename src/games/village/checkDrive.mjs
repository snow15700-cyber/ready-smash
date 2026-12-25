// 🚗 마을 운전 점검 (village.md 26장): node src/games/village/checkDrive.mjs — 22집 모두 다리·호수·꼭대기에서 집 앞까지 길이 있는지, 차가 찻길을 벗어나지 않는지, 가장 급한 모퉁이
import { LOTS, ROADS, nearRoad } from './map.js';
import { CAR, TOP, driveStep } from './driveStep.js';
import { pickIn, pickSpot } from './allot.js';
import { cleanAsk, cleanRide, freeSeat, settleSeat, cleanCar, cleanStand, createCarSender, packStand, followStep, laneRun, rollCar, startCar } from './carLink.js';
import { createClock } from './skateLink.js';
import { BUMP, HIT, cleanHit, createBumper, hitPerson, packHit } from './carBump.js';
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
  go(s, (t) => { if (t >= next) { next = t + 0.2 + rnd() * 1.2; k = { gas: rnd() < 0.85, brk: false, side: [0, 0, 1, -1][Math.floor(rnd() * 4)] }; if (!k.gas) k.brk = rnd() < 0.4; s.jet = r % 2 && rnd() < 0.6; } return k; }, 30, (o, v0, h) => {
    const f = fwd(o.yaw); for (const w of [0, WB]) far = Math.max(far, nearRoad(o.x + f[0] * w, o.z + f[1] * w)?.d ?? 99);
    drop = Math.max(drop, Math.abs(v0) - Math.abs(o.v)); km += Math.abs(o.v) / 60000; n0++; if (k.gas && Math.abs(o.v) < 1) slow++; if (![o.x, o.z, o.yaw, o.v].every(Number.isFinite)) bad++;
  });
}
if (far > 3.6 || drop > 3) bad++;
console.log(`직접 운전 ${km.toFixed(1)}km · 바퀴가 길 가운데에서 가장 멀리 ${far.toFixed(2)}m · 한 걸음에 가장 크게 느려짐 ${drop.toFixed(2)}m/초 · W 누르는데 거의 선 시간 ${((slow / n0) * 100).toFixed(1)}%`);
// 서로 보이기(carLink.js): 보내는 화면 → (늦게) → 받는 화면. 두 화면 박자가 다르고 늦음이 들쭉날쭉해도 자리가 맞는지 · 소식 수
for (const lag of [0, 60, 200]) {
  let sent = 0, T = 0, sum = 0, cnt = 0, worst = 0, over = 0, jump = 0, dropped = 0, endErr = 0, bytes = 0;
  for (let r = 0; r < 24; r++) {
    const auto = r % 3 === 2, me = { x: 1.5, z: 100, yaw: 0, v: 6, turn: 0, stop: 0, id: 'suv', wb: WB, half: HALF, k: { gas: false, brk: false, off: false, side: 0 }, run: null, at: 0, lk: 18, j: 0, jet: false, boost: false }, mail = [], past = []; let other = null, oAt = 0, next = 0, clock = createClock();
    const S = createCarSender((m) => { sent++; bytes = Math.max(bytes, JSON.stringify(m).length); mail.push([me.at + lag * (1 + rnd() * 0.5) + 4 + rnd() * 6, JSON.stringify(m)]); });
    if (auto) { const l = LOTS[(r * 5) % LOTS.length], f = [Math.sin(l.rot), Math.cos(l.rot)]; me.run = laneRun(me, nodeAt(l.x + f[0] * 5.6, l.z + f[1] * 5.6), true); }
    let tick = 0; const end = 34;
    for (let t = 0; t < end; ) {
      const dt = 0.012 + rnd() * 0.012; t += dt; me.at = t * 1000;
      if (!auto && t > next) { next = t + 0.2 + rnd() * 1.4; me.k = t > end - 5 ? { gas: false, brk: t < end - 3.5, off: false, side: 0 } : { gas: rnd() < 0.8, brk: false, off: false, side: rnd() < 0.55 ? 0 : rnd() < 0.5 ? 1 : -1 }; if (!me.k.gas && t < end - 5) me.k.brk = rnd() < 0.4; }
      if (r % 2 && rnd() < 0.02) me.jet = me.boost = !me.boost; if (t > end - 5) me.jet = me.boost = false; // 🔥 절반은 부스터를 켰다 껐다
      if (me.run) { for (let left = dt; left > 1e-5 && me.run; left -= 1 / 60) if (followStep(me, me.run, Math.min(left, 1 / 60), WB)) { me.v = 0; me.run = null; } } else for (let left = dt; left > 1e-5; left -= 1 / 60) driveStep(me, me.k, Math.min(left, 1 / 60), WB, HALF);
      past.push([t, me.x, me.z]); if (t > tick) { tick = t + 0.08; S.tick(me, 3); }
      if (other) { rollCar(other, t - oAt); oAt = t; }
      mail.sort((a, b) => a[0] - b[0]); while (mail.length && mail[0][0] <= t * 1000) { const m = JSON.parse(mail.shift()[1]), age = clock(m.t + 5000, t * 1000), b = age == null ? null : cleanCar(m); if (!b) { dropped++; continue; } startCar(b, WB, HALF, other); rollCar(b, age / 1000); if (other) jump = Math.max(jump, Math.hypot(b.x - other.x, b.z - other.z)); other = b; oAt = t; }
      if (other && t > 1) { const w = t - Math.max(0, lag * 1.25 - 50) / 1000; while (past.length > 1 && past[1][0] < w) past.shift(); const e = Math.hypot(other.x - past[0][1], other.z - past[0][2]); // 늦은 만큼 전의 자리와 견줌 (남은 늘 조금 전 모습)
        sum += e; cnt++; worst = Math.max(worst, e); if (e > 1.5) over++; }
    }
    T += end; endErr = Math.max(endErr, Math.hypot(other.x - me.x, other.z - me.z));
  }
  console.log(`서로 보이기 늦음 ${lag}ms: 초당 ${(sent / T).toFixed(2)}건(가장 긴 것 ${bytes}자) · 자리 차이 평균 ${(sum / cnt).toFixed(2)}m · 가장 큼 ${worst.toFixed(2)}m · 1.5m 넘은 때 ${((over / cnt) * 100).toFixed(1)}% · 고쳐 앉을 때 가장 멀리 ${jump.toFixed(2)}m · 다 멈춘 뒤 ${endErr.toFixed(2)}m · 버린 것 ${dropped}`);
  if (endErr > 0.2 || sum / cnt > 0.6 || sent / T > 1.5) bad++;
}
for (const m of [null, {}, { x: 0, z: 9000, y: 0, v: 99999, u: 0, b: 1, s: 0, c: 'suv' }, { x: 0, z: 9000, y: 0, v: 0, u: 0, b: 0, s: 0, c: '<b>' }, { x: 0, z: 9000, y: 0, v: 0, u: 0, b: 0, s: 0, c: 'suv', g: 99999 }, { x: 0, z: 9000, y: 0, v: 0, u: 0, b: 0, s: 0, c: 'suv', p: [[9000, 9000]], m: 50, a: 50, d: 50, e: 0 }, { x: 25000, z: 0, y: 0, v: 0, u: 0, b: 0, s: 0, c: 'suv' }]) if (cleanCar(m)) { bad++; console.log('❌ 이상한 소식을 받음', JSON.stringify(m)); }
{ // 🚗 강화한 모습 숫자(l): 그대로 닿고, 이상한 값·옛 화면(없음)은 순정 0
  const at = (l) => cleanCar({ x: 0, z: 9000, y: 0, v: 0, u: 0, b: 0, s: 0, c: 'suv', ...(l === undefined ? null : { l }) })?.lk, st = cleanStand(packStand({ x: 1.5, z: 60.25, yaw: 0, id: 'suv', lk: 17 }))?.lk;
  if (at(26) !== 26 || st !== 17 || [undefined, 0, 1, 2, 28, 5.5, '9', null, {}].some((l) => at(l) !== 0)) { bad++; console.log('❌ 강화한 모습 숫자'); } else console.log('강화한 모습 숫자 ✅'); }
{ // 🔥 부스터(n): 켜고 끄는 순간 한 번씩만 보냄 · 움직임 숫자는 그대로 · 이상한 값은 꺼짐
  const l = [], S = createCarSender((m) => l.push(m)), base = { x: 0, z: 90, yaw: 0, v: 0, turn: 0, stop: 0, id: 'suv', lk: 18, wb: WB, half: HALF, k: { gas: false, brk: false, side: 0, off: false }, run: null }; for (let t = 0; t < 4000; t += 50) S.tick({ ...base, at: t, boost: t >= 1000 && t < 3000 }, 1);
  const on = cleanCar({ ...l[1] }), bad1 = [2, '1', true, null].some((n) => cleanCar({ ...l[1], n })?.boost !== false); if (l.length !== 3 || l[0].n || l[1].n !== 1 || l[2].n || !on?.boost || bad1) { bad++; console.log('❌ 부스터 소식', l.length); } else console.log('부스터 소식 ✅'); }
{ // 🔥 부스터 빠르기: 오래 누를수록 빨라져 최고 1.3배 · 떼면 돌아옴 · 찌그러진 차·8강은 그대로 · 저절로 갈 때도 길을 안 벗어남
  const ok = [], top = (jet, sec) => { const s = { x: 1.5, z: 100, yaw: 0, v: 0, turn: 0, stop: 0, jet }, l = []; for (let t = 0; t < sec; t += 1 / 60) { s.x = 1.5; s.z = 100; s.yaw = 0; s.jet = jet && t < 6; driveStep(s, { gas: true, side: 0 }, 1 / 60, WB, HALF); l.push(s.v); } return l; };
  const a = top(false, 8), b = top(true, 9), at = (l, t) => l[Math.round(t * 60)]; ok.push(Math.abs(at(a, 7) - CAR.max) < 0.01, at(b, 5.9) > TOP - 0.05, Math.max(...b) <= TOP + 1e-9, at(b, 3) > at(b, 2) + 0.3, Math.abs(at(b, 8.5) - CAR.max) < 0.01);
  const msg = (l, o) => cleanCar({ x: 150, z: 9000, y: 0, v: 1500, u: 0, b: 1, s: 0, c: 'suv', l, n: 1, j: 80, ...o }); ok.push(msg(18)?.jet === true, msg(18)?.j === 0.8, msg(19)?.jet === false, msg(16)?.j === 0, msg(18, { v: 1700 }) === null, msg(18, { j: 101 })?.j === 0);
  let out = 0, fast = 0, ta = 0, tb = 0; for (const l of LOTS) { const f = [Math.sin(l.rot), Math.cos(l.rot)], g = nodeAt(l.x + f[0] * 5.6, l.z + f[1] * 5.6); for (const jet of [false, true]) { const s = { x: 1.5, z: 100, yaw: 0, v: 0, turn: 0, jet }, R = laneRun(s, g, true); let t = 0; while (!followStep(s, R, 1 / 60, WB) && t < 200) { t += 1 / 60; const F = fwd(s.yaw); for (const k of [0, WB]) out = Math.max(out, nearRoad(s.x + F[0] * k, s.z + F[1] * k)?.d ?? 99); fast = Math.max(fast, s.v); } if (jet) tb += t; else ta += t; } } ok.push(out < 3.9, fast > CAR.max, fast <= TOP, tb < ta);
  if (ok.includes(false)) { bad++; console.log('❌ 부스터 빠르기', ok.map((q, i) => (q ? '' : i)).join(' ')); } else console.log(`부스터 빠르기 ✅ (1초 ${(at(b, 1) * 3.6).toFixed(0)} · 2초 ${(at(b, 2) * 3.6).toFixed(0)} · 3초 ${(at(b, 3) * 3.6).toFixed(0)} · 4초 ${(at(b, 4) * 3.6).toFixed(0)}km/h, 그냥 = ${(at(a, 4) * 3.6).toFixed(0)}) · 저절로 집까지 평균 ${(ta / LOTS.length).toFixed(1)} → ${(tb / LOTS.length).toFixed(1)}초`); }
{ const p = { x: 1.5, z: 60.25, yaw: 1.2, id: 'suv' }, q = cleanStand(packStand(p)); if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 0.01 || q.id !== 'suv' || cleanStand(packStand(null)) || cleanStand({ x: 25000, z: 0, y: 0, c: 'suv' }) || cleanStand({ x: 'a', z: 0, y: 0, c: 'suv' })) { bad++; console.log('❌ 세워 둔 차 소식'); } }
{ // 친구 태우기: 빈자리 · 같은 자리에 둘 · 이상한 소식
  const L = new Map([['b', { c: 'z', s: 1 }], ['c', { c: 'z', s: 1 }], ['d', { c: 'z', s: 2 }], ['e', { c: 'y', s: 3 }]]), good = [freeSeat(L, 'z', 3) === 3, freeSeat(L, 'z', 2) === 0, freeSeat(L, 'y', 1) === 1, settleSeat(L, 'b', 3) === null, settleSeat(L, 'c', 3) === 3, settleSeat(L, 'c', 2) === 0, settleSeat(L, 'd', 3) === null,
    cleanRide({ c: 'z', s: 2 })?.s === 2, cleanRide({ c: 0 })?.c === 0, cleanRide({ o: 3 })?.o === 3, ...[{}, { c: 'z' }, { c: 'z', s: 0 }, { c: 'z', s: 1.5 }, { c: 'z', s: 99 }, { c: {}, s: 1 }, { c: 'x'.repeat(65), s: 1 }, { o: 9 }].map((m) => cleanRide(m) === null), cleanRide({ l: [['a', 'b', 1], ['a', 'a', 1], ['a', 'b', 'x'], null] }).l.length === 1];
  if (good.includes(false)) { bad++; console.log('친구 태우기 자리 ❌', good.map((q, i) => (q ? '' : i)).join(' ')); } else console.log('친구 태우기 자리·거르기 ✅');
}
{ // 👥 광장에서 같이 출발: 소식 거르기 · 같은 마을 안에서 땅 고르기
  const full = new Map(['3-1', '3-2', '3-3', '3-4', '3-5', '3-6'].map((lot, i) => ['p' + i, { n: 1, lot }])), go = { a: 'go', to: ['b'], c: 'suv', n: 2, l: [['b', 1]] }, good = [
    pickIn(1, '3-2', full) === null, pickIn(2, '3-2', full)?.lot === '3-2', pickSpot('3-2', full).n === 2, pickIn(1, '2-2', full)?.lot === '2-2',
    cleanAsk(go)?.l[0][1] === 1, cleanAsk({ a: 'y', to: 'z' })?.to[0] === 'z', cleanAsk({ a: 'o', to: 'z' })?.a === 'o', cleanAsk({ a: 'ask', to: ['z'] })?.l.length === 0, cleanAsk({ a: 'ask', to: ['z'], l: [['b', 1], ['c', 99]] })?.l.length === 1, cleanAsk({ ...go, c: 'x' }, () => false)?.c === 'roadster', cleanAsk({ ...go, l: [['b', 99], [{}, 1], 'q'] })?.l.length === 0,
    ...[{}, { a: 'ask' }, { a: 'ask', to: [1, {}] }, { ...go, n: 0 }, { ...go, n: 1.5 }, { ...go, n: '1' }, { ...go, l: null }, { a: 'zz', to: ['b'] }].map((m) => cleanAsk(m) === null)];
  if (good.includes(false)) { bad++; console.log('같이 출발 ❌', good.map((q, i) => (q ? '' : i)).join(' ')); } else console.log('같이 출발 소식·땅 고르기 ✅');
}
{ // 💥 부딪힘 (carBump.js)
  const car = (x, z, yaw, v) => ({ x, z, yaw, v, half: HALF, front: 1.4, back: 1.4 }), ok = [];
  const pair = (a, b, sec) => { let hit = 0, near = 99; const B = createBumper({ cars: () => [{ id: 'b', q: b, push: (dx, dz, v) => { b.x += dx; b.z += dz; b.v = v; } }], people: () => [], onHit() {} }); for (let t = 0; t < sec; t += 1 / 60) { for (const q of [a, b]) { q.x -= Math.sin(q.yaw) * q.v / 60; q.z -= Math.cos(q.yaw) * q.v / 60; if (q.hold) q.v = q.hold; } const h = B.cars(a, 1 / 60); if (h) { a.x += h.dx; a.z += h.dz; a.v = h.v; hit = Math.max(hit, h.hit); } near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z)); } return { hit, near, a, b }; };
  let r = pair(car(0, 40, 0, 8), car(0, 34, 0, 0), 1); ok.push(r.hit > 7.5, r.b.v > 3, r.a.v < 4, r.a.z > r.b.z); // 뒤에서 받음 = 앞차가 밀려 나감
  r = pair(car(0, 40, 0, 8), car(0, 30, Math.PI, 8), 1.2); ok.push(r.hit > 15, r.a.v < 0, r.b.v < 0, r.near > 1.5); // 마주 받음
  r = pair({ ...car(0, 40, 0, 3), hold: 3 }, car(0, 36, Math.PI / 2, 0), 6); ok.push(r.a.z < 32); // 길을 막고 서 있어도 결국 지나감
  r = pair(car(0, BUMP.end + 8, 0, 8), car(0, BUMP.end + 4, 0, 0), 0.4); ok.push(r.hit === 0); // 다리에서는 통과
  for (const fps of [6, 15, 30, 60]) { let a = car(0, 45, 0, 12), hit = 0; const b = car(0.2, 30, Math.PI, 12), B = createBumper({ cars: () => [{ id: 'b', q: b, push: (dx, dz, v) => { b.x += dx; b.z += dz; b.v = v; } }], people: () => [], onHit() {} }); for (let t = 0; t < 1.5; t += 1 / fps) { a.z -= (Math.cos(a.yaw) * a.v) / fps; const h = B.cars(a, 1 / fps); if (h) { a = { ...a, x: a.x + h.dx, z: a.z + h.dz, v: h.v }; hit = Math.max(hit, h.hit); } b.z -= (Math.cos(b.yaw) * b.v) / fps; } ok.push(hit > 20 && a.z > b.z); } // 느린 화면에서도 서로 뛰어넘지 않음
  const h = hitPerson(car(0, 0, 0, 10), 0.3, -1.5), s = hitPerson(car(0, 0, 0, 4), -0.3, -1.5), back = hitPerson(car(0, 0, 0, -3), 0, 1.5);
  ok.push(h?.p === 1, -Math.sin(h?.yaw) > 0.5, -Math.cos(h?.yaw) < 0, s?.p < 0.9, -Math.sin(s?.yaw) < -0.5, back && Math.cos(back.yaw) < 0, !hitPerson(car(0, 0, 0, 1.5), 0, -1.5), !hitPerson(car(0, 0, 0, 10), 0.6, 0.8), !hitPerson(car(0, 0, 0, 10), 1.2, -1.5), !hitPerson(car(0, 0, 0, 10), 0, 1.5));
  let n = 0; const P = createBumper({ cars: () => [], people: () => [{ id: 'p', x: 0, z: -1.4 }], onHit: () => n++ }); for (let t = 0; t < HIT.rest * 2 - 50; t += 16) P.people(car(0, 0, 0, 10), t); ok.push(n === 2, P.take('q', 0), !P.take('q', 100), P.take('q', HIT.rest));
  const m = cleanHit(packHit('p', h)); ok.push(m?.id === 'p', Math.abs(m.yaw - h.yaw) < 0.01, m.p === 1, ...[null, {}, { y: 'p', d: 999, p: 1 }, { y: 'p', d: 1, p: 101 }, { y: {}, d: 1, p: 1 }, { y: 'x'.repeat(65), d: 1, p: 1 }, { y: 'p', d: NaN, p: 1 }].map((q) => cleanHit(q) === null));
  if (ok.some((q) => !q)) { bad++; console.log('부딪힘 ❌', ok.map((q, i) => (q ? '' : i)).join(' ')); } else console.log('부딪힘(차끼리·사람)·소식 거르기 ✅');
}
console.log(bad ? `❌ ${bad}개` : '✅ 통과'); process.exit(bad ? 1 : 0);
