// 🚗 섬 드라이브 점검: node src/games/island/checkRide.mjs — 아무렇게나 몰아도 찻길 안인지 · 알아서 한 바퀴 · 보기용 차가 비켜 가는지
import { CAR, driveStep } from '../village/driveStep.js';
import { CROSS, LANE, WAY, createTour, lengthOf, nearRoad, pointAt } from './roads.js';
import { HALF, NOSE, createTraffic } from './traffic.js';
import { createGateCars } from './gateCars.js';
import { cleanCar, cleanStand, createCarSender, packStand, rollCar, startCar } from '../village/carLink.js';
import { createClock } from '../village/skateLink.js';
import { ISLE_WAY, tourKeys } from './rideWay.js';
let bad = 0; const ok = (b, t) => { if (!b) bad++; console.log(b ? '✅' : '❌', t); }, WB = 1.75, W = 0.59, dt = 1 / 60;
console.log(`외곽 ${lengthOf('ring').toFixed(0)}m · 연결 길 ${lengthOf('town').toFixed(0)}m · 만나는 곳 ${CROSS.toFixed(1)}m`);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
{ // 아무렇게나
  let far = 0, slow = 0, n = 0, nan = 0;
  for (let r = 0; r < 60; r++) { const id = r % 2 ? 'ring' : 'town', p = pointAt(id, rnd() * lengthOf(id)), s = { x: p.x, z: p.z, yaw: Math.atan2(-p.dx, -p.dz) + (rnd() > 0.5 ? Math.PI : 0), v: 0, turn: 0, stop: 0 }; let k = { side: 0 }, next = 0;
    for (let t = 0; t < 40; t += dt) { if (t > next) { next = t + 0.3 + rnd() * 1.6; k = { gas: rnd() > 0.15, brk: rnd() > 0.9, side: [0, 0, 1, -1][Math.floor(rnd() * 4)] }; if (k.brk) k.gas = false; } driveStep(s, k, dt, WB, W, WAY); const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)]; for (const q of [0, WB]) { const a = nearRoad(s.x + f[0] * q, s.z + f[1] * q); far = Math.max(far, a ? a.d - WAY.half(a.id) + W : 99); } if (k.gas) { n++; if (Math.abs(s.v) < 0.5) slow++; } if (!(s.x < 99)) nan++; } }
  ok(far < 1.15 && !nan, `아무렇게나 40분: 바퀴가 찻길 밖으로 가장 많이 ${far.toFixed(2)}m (만나는 곳은 1m까지) · W 누르는데 선 시간 ${((slow / n) * 100).toFixed(1)}%`);
}
for (const [name, id, s0, back] of [['전시대 앞 서쪽 보고', 'town', 17, 1], ['전시대 앞 동쪽 보고', 'town', 17, 0], ['마을 다리 쪽 막다른 길', 'town', 2, 1], ['남쪽 고리', 'ring', 200, 0], ['북쪽 고리 거꾸로', 'ring', 60, 1]]) {
  const p = pointAt(id, s0), s = { x: p.x, z: p.z, yaw: Math.atan2(-p.dx, -p.dz) + (back ? Math.PI : 0), v: 0, turn: 0, stop: 0 }, T = createTour(); let far = 0, off = 0, hit = 0, run = 0, last = null, t = 0, m = 0, stopT = 0;
  for (; t < 150 && Math.abs(run) < lengthOf('ring') + 5; t += dt) { const lim = Math.min(CAR.steer, Math.atan((WB * CAR.side) / Math.max(1, s.v * s.v))), g = T.steer(s, WB, lim); hit += driveStep(s, { gas: s.v < g.max - 0.2, brk: s.v > g.max + 1, side: g.side }, dt, WB, W, WAY) > 1.5; if (Math.abs(s.v) < 0.5 && t > 2) stopT += dt; const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)], n = nearRoad(s.x + (f[0] * WB) / 2, s.z + (f[1] * WB) / 2, 'town'); if (n && n.d < 2.5) { if (last != null) { let d = n.s - last; if (Math.abs(d) > 100) d = 0; run += d; } last = n.s; if (Math.abs(run) > 12) { m++; const e = Math.abs(n.side - LANE * T.dir); off += e; far = Math.max(far, e); } } }
  ok(Math.abs(run) >= lengthOf('ring') && far < 1.05 && stopT < 1.5, `${name}: 한 바퀴 ${t.toFixed(0)}초 · 차선에서 평균 ${(off / m).toFixed(2)}m, 가장 멀리 ${far.toFixed(2)}m · 연석 ${hit}번 · 멈춘 ${stopT.toFixed(1)}초`);
}
{ // 보기용 차: 세워 둔 차·선 사람·서로
  const S = [[0, 1], [0.36, 1], [0.2, -1], [0.7, -1]], far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (const [name, sides, man] of [['빈 길', [], 0], ['차를 길 가운데 세움', [0], 0], ['차를 차선에 세움', [1.2], 0], ['차를 가장자리에 세움', [1.86], 0], ['사람이 차선에 섬', [1.2], 1], ['사람이 가운데 섬', [0.1], 1], ['차 두 대', [1.2, -1.2], 0]]) {
    const T = createTraffic(S), O = sides.map((sd, i) => { const p = pointAt('ring', 120 + i * 45, sd); return { x: p.x, z: p.z, half: man ? 0.28 : HALF, nose: man ? 0.28 : NOSE, man: !!man }; }); let min = 99, cars = 99, odo = T.list.map(() => 0), still = 0;
    for (let t = 0; t < 180; t += dt) { T.tick(dt, O); T.list.forEach((c, i) => { odo[i] += c.v * dt; if (c.v < 0.1) still = Math.max(still, (c.q = (c.q || 0) + dt)); else c.q = 0; for (const o of O) { const n = nearRoad(o.x, o.z, 'town'), a = Math.abs(((c.s - n.s + lengthOf('ring') * 1.5) % lengthOf('ring')) - lengthOf('ring') / 2); if (a < o.nose + NOSE) min = Math.min(min, Math.abs(c.side - n.side) - o.half - HALF); } for (const q of T.list) if (q !== c && far(q, c) < 2.4) cars = Math.min(cars, Math.abs(q.side - c.side) - HALF * 2); }); }
    ok(Math.min(...odo) > 500 && min > 0 && cars > -0.02 && still < 14, `${name}: 3분 동안 가장 적게 간 차 ${Math.min(...odo).toFixed(0)}m · 옆 틈 ${min > 9 ? '-' : min.toFixed(2)}m · 차끼리 틈 ${cars > 9 ? '-' : cars.toFixed(2)}m · 가장 오래 선 ${still.toFixed(1)}초`);
  }
}
{ // 🌉 보기용 차가 마을 다리로 나가고 들어옴
  let sd = 7; const own = () => (sd = (sd * 16807) % 2147483647) / 2147483647; // 다른 점검의 무작위 순서를 안 바꾸게 따로
  for (const [name, man] of [['빈 다리', 0], ['다리 앞길에 사람이 섬', 1]]) {
    const T = createTraffic([[0, 1], [0.36, 1], [0.2, -1], [0.7, -1]]), N = createGateCars(T, undefined, 4, own), O = man ? [{ x: -56, z: 1.7, half: 0.28, nose: 0.28, man: true }] : []; let out = 0, come = 0, stuck = 0, low = 4, off = 0, cars = 99, jump = 0, slow = 0; const dt = 1 / 30;
    for (let t = 0; t < 3600; t += dt) {
      const was = N.car && [N.car.x, N.car.z]; T.tick(dt, [...O, ...N.block()]); N.tick(dt, O); const c = N.car; low = Math.min(low, T.list.length); for (const q of T.list) slow = Math.max(slow, (q.q = q.v < 0.1 ? (q.q || 0) + dt : 0));
      if (c) { if (was) jump = Math.max(jump, Math.hypot(c.x - was[0], c.z - was[1])); const r = nearRoad(c.x, c.z); if (c.x > -57) off = Math.max(off, r.d - WAY.half(r.id) + 0.59); else off = Math.max(off, Math.abs(c.z - 2.4) - 0.71); for (const q of T.list) if (Math.hypot(q.x - c.x, q.z - c.z) < 1.35) cars = Math.min(cars, 0); if (c.stuck > 12) { stuck++; N.clear(); continue; } }
      const r = N.done(); if (r === 'gone') out++; else if (r) { come++; const d = Math.hypot(r.x - c.x, r.z - c.z); jump = Math.max(jump, d); }
    }
    ok(out > 20 && Math.abs(out - come) < 6 + stuck && low === 3 && jump < 0.4 && off < 1 && cars > 0 && slow < 14 && (man || !stuck), /* 앞길 한복판에 계속 서 있으면 몇 대는 12초 뒤 사라지는 것이 맞음 (뒤차가 안 밀림) */ `${name} 1시간: 나감 ${out} · 들어옴 ${come} · 막혀서 사라짐 ${stuck} · 고리 차 적어도 ${low} · 길 밖 ${off.toFixed(2)}m(모퉁이는 1m까지) · 이어질 때 ${jump.toFixed(2)}m · 겹침 ${cars ? '없음' : '있음'} · 고리 차가 가장 오래 선 ${slow.toFixed(1)}초`);
  }
}
{ // 서로 보이기: 보내는 화면 → (늦게) → 받는 화면 (village/checkDrive.mjs와 같은 방법)
  for (const [name, tour] of [['직접 운전', 0], ['알아서 한 바퀴', 1]]) for (const lag of [0, 200]) {
    let sent = 0, T = 0, sum = 0, cnt = 0, worst = 0, end = 0, lost = 0;
    for (let r = 0; r < 16; r++) {
      const p = pointAt('ring', rnd() * lengthOf('ring'), LANE), me = { x: p.x, z: p.z, yaw: Math.atan2(-p.dx, -p.dz), v: 4, turn: 0, stop: 0, id: 'roadster', wb: WB, half: W, k: { side: 0 }, run: null, at: 0, lk: 0, j: 0, jet: false, cap: null }, mail = [], past = [], tr = createTour(), clock = createClock(); let other = null, oAt = 0, next = 0, tick = 0, room = 99;
      const S = createCarSender((m) => { sent++; mail.push([me.at + lag * (1 + rnd() * 0.5) + 6, JSON.stringify(m)]); }, ISLE_WAY), E = 40;
      for (let t = 0; t < E;) {
        const h = 0.012 + rnd() * 0.012; t += h; me.at = t * 1000;
        if (t > next) { next = t + 0.3 + rnd() * 1.4; room = rnd() < 0.2 ? 5 : 99; me.k = t > E - 5 ? { gas: false, brk: t < E - 3, off: false, side: 0 } : { gas: rnd() < 0.85, brk: false, off: false, side: rnd() < 0.55 ? 0 : rnd() < 0.5 ? 1 : -1 }; }
        if (tour) { me.cap = t > E - 5 ? 0 : room; me.k = tourKeys(tr, me, WB, me.cap); }
        for (let left = h; left > 1e-5; left -= 1 / 60) driveStep(me, me.k, Math.min(left, 1 / 60), WB, W, WAY);
        past.push([t, me.x, me.z]); if (t > tick) { tick = t + 0.08; S.tick(me, 3); } if (other) { rollCar(other, t - oAt); oAt = t; }
        while (mail.length && mail[0][0] <= t * 1000) { const m = JSON.parse(mail.shift()[1]), age = clock(m.t + 5000, t * 1000), b = age == null ? null : cleanCar(m, ISLE_WAY); if (!b) { lost += age != null; continue; } startCar(b, WB, W, other); rollCar(b, age / 1000); other = b; oAt = t; }
        if (other && t > 1) { const w = t - Math.max(0, lag * 1.25 - 50) / 1000; while (past.length > 1 && past[1][0] < w) past.shift(); const e = Math.hypot(other.x - past[0][1], other.z - past[0][2]); sum += e; cnt++; worst = Math.max(worst, e); }
      }
      T += E; end = Math.max(end, Math.hypot(other.x - me.x, other.z - me.z));
    }
    ok(sum / cnt < 0.6 && end < 0.25 && sent / T < 1.5 && !lost, `남에게 보이기 · ${name} · 늦음 ${lag}ms: 초당 ${(sent / T).toFixed(2)}건 · 자리 차이 평균 ${(sum / cnt).toFixed(2)}m, 가장 큼 ${worst.toFixed(2)}m · 멈춘 뒤 ${end.toFixed(2)}m`);
  }
  const st = cleanStand(packStand({ x: 46, z: -6, yaw: 1, id: 'suv', lk: 0 }), ISLE_WAY), bad1 = [{ g: 3 }, { w: 99 }, { x: 9e9 }, { x: 0, z: 0 }].map((o) => cleanCar({ x: 4600, z: -600, y: 0, v: 0, u: 0, b: 0, s: 0, c: 'suv', ...o }, ISLE_WAY));
  ok(st?.x === 46 && bad1.every((b) => !b), '세워 둔 차 소식 · 이상한 소식은 버림');
}
console.log(bad ? `❌ ${bad}개 안 됨` : '✅ 통과'); process.exit(bad ? 1 : 0);
