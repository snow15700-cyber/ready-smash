// 🚗 달리는 차를 서로 보이기 (docs/dev/village.md 26-12의 3-1) — 화면(three) 없음, 점검: node src/games/village/checkDrive.mjs
//  스케이트(skateLink.js)와 같은 방법: 자리를 계속 보내지 않고 '자리·빠르기·누르는 키·때'를 키가 바뀌거나 어긋날 때만 보냄 → 받는 쪽도 같은 규칙(driveStep.js)으로 굴림.
//  저절로 가는 중이면 키 대신 갈 곳: 찻길 = 길 점 번호 g(받는 쪽이 roadNet.js로 같은 길을 구함) · 차고 나오기·넣기·다리 = 짧은 줄 p
//  메시지 'cr' { x, z(cm, 뒷바퀴 가운데), y(각 ×1000), v(cm/s), u(바퀴 꺾인 각 ×1000), b(1 앞 · 2 멈춤/뒤 · 4 내리려고 멈춤), s(핸들 −1·0·1), o(뒤로 가기 전 멈춘 때, 1/100초), c(차 이름), l(강화한 모습 carup/lookCode.js, 순정이면 없음), n(1 = 🔥 부스터 켜는 중), j(부스터가 데워진 정도 %, 0이면 없음), t(보낸 사람 시계 ms),
//               w(🧭 알아서 한 바퀴 도는 중 · 앞차 때문에 이 빠르기 m/초까지만, 새 광장 섬 island/roads.js) |
//               g·h(갈 길 점 · 1 = 집 앞을 조금 지나서까지) | p·m·a·d·r·e(줄 cm · 최고 빠르기·밟기·멈추기 ×10 · 뒤로 · 끝 빠르기 ×10) }
import { cleanLook } from '../carup/lookCode.js';
import { CAR, TOP, VILLAGE, driveStep, heatUp } from './driveStep.js';
import { route, extend, laneOf, joinLane, makeRun, resample, smooth, fwd, adiff, NODES } from './roadNet.js';

const GAP = 200, ERR = 0.6, REST = 0.12, YAW = 0.2, REFRESH = 5000, LOST = 9000, FAR = 26000, MAX_P = 40; // 가장 짧은 간격 ms · 어긋남 m(달릴 때·섰을 때)·각 · 계속 누를 때 다시 알림 · 소식 끊김 · 자리 끝 cm
const cm = (v) => Math.round(v * 100), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NONE = { gas: false, brk: false, side: 0, off: false };
export const EXTRA = 3.7; // 집 앞을 지나서 서는 거리 (거기서 뒤로 넣음)

// 찻길 따라 저절로 가는 줄 (carDrive.js와 받는 쪽이 같이 씀) → makeRun | null
export function laneRun(s, goal, past) {
  const R = route(s.x, s.z, s.yaw, goal); if (!R || (!past && R.pts.length < 3)) return null;
  const run = makeRun(joinLane(s.x, s.z, s.yaw, laneOf(past ? extend(R.pts, EXTRA) : R.pts), R.back), { max: CAR.max * 0.92, top: CAR.boost, v0: Math.max(0, s.v) }); run.goal = goal; run.past = !!past; return run;
}
// 줄을 한 걸음 따라감: s = { x, z, yaw, v, turn, brakeOn } → 끝났나
export function followStep(s, run, dt, wb) {
  const p = run.step(dt, heatUp(s, dt)), d = adiff(p.yaw, s.yaw), was = Math.abs(s.v); s.x = p.x; s.z = p.z;
  s.turn += (clamp(Math.atan((wb * d) / Math.max(0.01, Math.abs(p.v) * dt)) * Math.sign(p.v || 1), -CAR.steer, CAR.steer) - s.turn) * (1 - Math.exp(-dt * 8));
  s.yaw = p.yaw; s.v = p.v; s.brakeOn = Math.abs(s.v) < was - 0.02; return p.done;
}
export const canJet = (lk) => lk >= 18 && !(lk % 2); // 🔥 9강부터 빨라짐 · 찌그러진 차는 '푸슉'만
// 몸 b를 sec초 굴림
export function rollCar(b, sec) {
  for (let left = Math.min(sec, 1.5); left > 1e-5;) {
    const dt = Math.min(1 / 60, left); left -= dt;
    if (b.run) { if (followStep(b, b.run, dt, b.wb)) { if (!b.run.opt.vEnd) b.v = 0; b.run = null; } } else { b.way?.auto?.(b); driveStep(b, b.k, dt, b.wb, b.half, b.way); } // way = 달리는 찻길 (없으면 마을)
  }
}
export const carCenter = (b) => { const f = fwd(b.yaw); return [b.x + (f[0] * b.wb) / 2, b.z + (f[1] * b.wb) / 2]; };

// q = 지금 내 차(carDrive.js wire()) 또는 받은 몸 → 메시지
export function packCar(q) {
  const k = (q.cap == null && q.k) || NONE, m = { x: cm(q.x), z: cm(q.z), y: Math.round(Math.atan2(Math.sin(q.yaw), Math.cos(q.yaw)) * 1000), v: cm(q.v), u: Math.round(q.turn * 1000), b: (k.gas ? 1 : 0) | (k.brk ? 2 : 0) | (k.off ? 4 : 0), s: k.side || 0, c: q.id }; if (cleanLook(q.lk)) m.l = q.lk; if (q.boost) m.n = 1; if (q.j > 0.005) m.j = Math.round(q.j * 100);
  if (k.brk && q.stop) m.o = Math.min(99, Math.round(q.stop * 100));
  if (q.cap != null) m.w = Math.max(0, Math.min(9, Math.round(q.cap)));
  const R = q.run; if (!R) return m;
  if (R.goal != null && (R.s < 1 || R.left > 45)) { m.g = R.goal; if (R.past) m.h = 1; return m; } // 거의 다 왔으면 아래처럼 남은 줄을 그대로
  const P = R.pts, n = P.length, i0 = Math.min(n - 1, Math.floor((R.s / R.len) * (n - 1)) + 1), step = Math.max(3, Math.ceil((n - i0) / (MAX_P - 2))), o = R.opt, l = []; // 남은 줄만 1.2m쯤마다
  for (let i = i0 + step - 1; i < n - 1; i += step) l.push(P[i]); l.push(P[n - 1]);
  return Object.assign(m, { p: l.map((c) => c.map(cm)), m: Math.round(o.max * 10), a: Math.round(o.acc * 10), d: Math.round(o.dec * 10), e: Math.round(o.vEnd * 10) }, R.rev ? { r: 1 } : null);
}
// 받은 것 → 몸 | null (남이 보낸 숫자는 끝을 정해서). wb = 앞뒤 바퀴 사이 · half = 반폭 (차 모양을 아는 쪽이 줌)
export function cleanCar(m, way) { // way = 새 광장 섬 길 (없으면 마을)
  const int = (n, max, min = -max) => Number.isInteger(n) && n >= min && n <= max;
  if (!m || !int(m.x, FAR) || !int(m.z, FAR) || !int(m.y, 3200) || !int(m.v, TOP * 100 + 60, -CAR.back * 100 - 60) || !int(m.u, 1000) || !int(m.b, 7, 0) || !int(m.s, 1) || typeof m.c !== 'string' || !/^[a-z0-9_]{1,24}$/.test(m.c)) return null;
  if (!(way || VILLAGE).nearRoad(m.x / 100, m.z / 100)) return null; // 찻길·차고 근처만
  const b = { x: m.x / 100, z: m.z / 100, yaw: m.y / 1000, v: m.v / 100, turn: m.u / 1000, stop: int(m.o, 99, 0) ? m.o / 100 : 0, brakeOn: false, k: { gas: !!(m.b & 1), brk: !!(m.b & 2), off: !!(m.b & 4), side: m.s }, id: m.c, lk: cleanLook(m.l), boost: m.n === 1, j: int(m.j, 100, 0) ? m.j / 100 : 0, run: null, go: null }; b.jet = canJet(b.lk) && b.boost; if (!canJet(b.lk)) b.j = 0; if (way) { b.way = way; if (m.w != null && way.auto) { if (!int(m.w, 9, 0)) return null; b.cap = m.w; } }
  if (m.g != null) { if (way || !int(m.g, NODES - 1, 0)) return null; b.go = { g: m.g, h: !!m.h }; } else if (m.p != null) {
    if (!Array.isArray(m.p) || !m.p.length || m.p.length > MAX_P || !m.p.every((q) => Array.isArray(q) && q.length === 2 && q.every((n) => int(n, FAR))) || !int(m.m, 130, 1) || !int(m.a, 100, 5) || !int(m.d, 100, 5) || !int(m.e, 130, 0)) return null;
    let a = [m.x, m.z]; for (const q of m.p) { if (Math.hypot(q[0] - a[0], q[1] - a[1]) > 800) return null; a = q; }
    b.go = { p: m.p.map((q) => q.map((n) => n / 100)), o: { max: m.m / 10, acc: m.a / 10, dec: m.d / 10, vEnd: m.e / 10, rev: !!m.r, top: !m.r && m.m > 105 ? CAR.boost : 1 /* 찻길 따라가는 줄만 부스터로 빨라짐 (차고·다리 줄은 최고 10) */ } };
  }
  return b;
}
// 길가에 세워 둔 차 'cs' { x, z, y, c } (없앰 = 빈 것) → { x, z, yaw, id } | null · standBody = 가만히 선 몸
export const packStand = (p) => (p ? { x: cm(p.x), z: cm(p.z), y: Math.round(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)) * 1000), c: p.id, ...(cleanLook(p.lk) ? { l: p.lk } : null) } : {});
export function cleanStand(m, way) { const b = m && m.c != null ? cleanCar({ x: m.x, z: m.z, y: m.y, c: m.c, l: m.l, v: 0, u: 0, b: 0, s: 0 }, way) : null; return b && { x: b.x, z: b.z, yaw: b.yaw, id: b.id, lk: b.lk }; }
export const standBody = (p, way) => ({ way, x: p.x, z: p.z, yaw: p.yaw, v: 0, turn: 0, stop: 0, brakeOn: false, k: NONE, run: null });
// 받은 몸이 달릴 줄을 만듦 (wb·half를 넣은 뒤 한 번). old = 그 차의 지난 몸: 같은 곳으로 가던 중이면 그 줄을 이어 씀 (꺾는 중에 새로 짜면 줄이 달라져 튐)
export function startCar(b, wb, half, old = null) {
  b.wb = wb; b.half = half; if (b.cap != null && old?.cap != null) b.tour = old.tour; const g = b.go; b.go = null; if (!g) return b;
  if (g.g != null && old?.run && old.run.goal === g.g && old.run.past === g.h && old.run.seek(b.x, b.z, Math.max(0, b.v))) b.run = old.run;
  else if (g.g != null) b.run = laneRun(b, g.g, g.h);
  else b.run = makeRun(smooth(resample([[b.x, b.z], ...g.p]), 4), { ...g.o, v0: Math.abs(b.v) });
  return b;
}
// 소식 없이 너무 오래 밟고 있으면 발을 뗀 것으로
export const lostCar = (b, now) => { if (now - b.heard > LOST && (b.k.gas || b.k.brk || b.k.side || b.boost || b.cap != null)) { b.k = NONE; b.cap = null; b.boost = b.jet = false; } };

// 보내는 쪽: '남의 화면 속 내 차'(b)를 같이 굴려 보다가 달라지면 보냄. q = wire() · n = 보는 사람 수
export function createCarSender(send, way) {
  let b = null, at = 0, sentT = -1e9, key = '', run = null; // run = 마지막으로 알린 줄
  const put = (q, t) => { const m = { k: 'cr', ...packCar(q), t: Math.round(t) }; b = startCar(cleanCar(m, way) || { ...q, way, k: q.k || NONE, run: null }, q.wb, q.half, b); at = sentT = t; send(m); };
  return {
    reset() { b = null; },
    tick(q, n) {
      if (b) { rollCar(b, (q.at - at) / 1000); at = q.at; }
      const k = q.k, tour = q.cap != null, kk = tour ? 'w' : `${+k.gas}${+k.brk}${+k.off}${k.side}${q.boost ? 'n' : ''}`, wait = q.at - sentT; let go = !b;
      if (!go && wait >= Math.max(GAP, 40 * n)) {
        const err = Math.hypot(b.x - q.x, b.z - q.z), ya = Math.abs(adiff(b.yaw, q.yaw)), rest = Math.abs(q.v) < 0.05 && Math.abs(b.v) < 0.05;
        go = kk !== key || (q.run ? run !== q.run : !!b.run && b.run.left > 0.5) || err > (rest ? REST : ERR) || ya > (rest ? 0.06 : YAW) || ((q.boost || (!q.run && kk !== '0000')) && wait > REFRESH);
      }
      if (!go) return;
      key = kk; run = q.run; put(q, q.at);
    },
    halt(q) { b = null; send({ k: 'cr', ...packCar({ ...q, v: 0, k: NONE, run: null, cap: null, boost: false, j: 0 }), t: Math.round(performance.now()) }); }, // 창이 가려짐 → 남의 화면에서 혼자 계속 달리지 않게
  };
}

/* 👥 친구 태우기 (carRiders.js): 자리 정하기·받은 소식 거르기. link = Map(탄 사람 → { c: 운전자, s: 자리 1~ }) */
export const goodId = (s) => typeof s === 'string' && s.length > 0 && s.length <= 64, goodSeat = (s) => Number.isInteger(s) && s >= 1 && s <= 6;

// 빈자리 (n = 태울 수 있는 친구 수) → 자리 번호 | 0(꽉 참) · me = 나는 빼고 봄
export function freeSeat(link, c, n, me = null) { const used = new Set([...link].filter(([i, L]) => L.c === c && i !== me).map(([, L]) => L.s)); for (let s = 1; s <= n; s++) if (!used.has(s)) return s; return 0; }
// 같은 자리에 둘이 앉음 → id 작은 쪽이 임자. 내가 옮길 자리 | 0(못 탐) | null(그대로)
export function settleSeat(link, me, n) { const L = link.get(me); if (!L) return null; for (const [i, q] of link) if (i < me && q.c === L.c && q.s === L.s) return freeSeat(link, L.c, n, me); return null; }
export function cleanRide(m) {
  if (Array.isArray(m.l)) return { l: m.l.slice(0, 60).filter((e) => Array.isArray(e) && goodId(e[0]) && goodId(e[1]) && e[0] !== e[1] && goodSeat(e[2])) };
  if (m.o === 1 || m.o === 2 || m.o === 3) return { o: m.o };
  if (m.c === 0) return { c: 0 };
  return goodId(m.c) && goodSeat(m.s) ? { c: m.c, s: m.s } : null;
}
// 광장에서 같이 출발 소식 'ride' (rideAsk.js) 거르기 · car(c) = 있는 차인가
export function cleanAsk(m, car = () => true) {
  const to = Array.isArray(m.to) ? m.to.filter(goodId).slice(0, 30) : goodId(m.to) ? [m.to] : [], c = typeof m.c === 'string' && car(m.c) ? m.c : 'roadster';
  if (!to.length) return null;
  if (['y', 'n', 'o', 'x'].includes(m.a)) return { a: m.a, to };
  const l = Array.isArray(m.l) ? m.l.filter((e) => Array.isArray(e) && goodId(e[0]) && goodSeat(e[1])).slice(0, 6).map(([i, s]) => [i, s]) : null; // 탄 사람들
  if (m.a === 'ask') return { a: 'ask', to, c, l: l || [] };
  return m.a === 'go' && l && Number.isInteger(m.n) && m.n >= 1 && m.n <= 9 ? { a: 'go', to, c, n: m.n, l, lk: cleanLook(m.lk) } : null;
}
