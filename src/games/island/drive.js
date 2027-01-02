// 🚗 섬 드라이브 — 새 광장 섬의 찻길을 내 차로 (docs/dev/plaza/redesign.md '섬 드라이브', 처음 탈 때 불러옴. 붙이는 곳 = plazaRide.js)
//  느낌·계산은 겨울 마을 운전 그대로: village/driveStep.js(빠르기·핸들·연석) · carPose.js · carSeat.js · carBump.js · 강화한 차의 부스터·점프도 같음
//  전시대 → 저절로 연결 찻길까지 → 직접 운전(WASD) · [알아서 한 바퀴](roads.js createTour) · 내리면 그 자리에 세워 두고, 다시 타거나 전시대로 되돌림
import * as THREE from 'three';
import { ISLAND_SHOW as G } from '../../campusLayout.js';
import { islandGarage } from '../../campusIsland.js';
import { PLAZA } from '../../arena-plaza.js';
import { plazaApi } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
import { applyLook } from '../../items.js';
import { snowFight } from '../../xmas/snowball.js';
import { createEngine, playBoost, playCarBump, playCarHorn, playCarJump, playCarMorph, playUI } from '../../audio.js';
import { farBridgeAt, farGate } from '../village/farVillage.js';
import { SHAPE } from '../village/crossing.js';
import { JUMP, PARK_K as K, rideCar } from '../village/carMesh.js';
import { createSeat } from '../village/carSeat.js';
import { createPose } from '../village/carPose.js';
import { createCarFx } from '../village/carFx.js';
import { canJet, followStep } from '../village/carLink.js';
import { floor, myBody } from './rideOthers.js';
import { GATE, onStub, toGate, tourKeys } from './rideWay.js';
import { createBumper } from '../village/carBump.js';
import { CAR, TOP, driveStep } from '../village/driveStep.js';
import { bend, fwd, makeRun } from '../village/roadNet.js';
import { CROSS, LANE, WAY, createTour, nearRoad, pointAt } from './roads.js';
import { HALF, NOSE } from './traffic.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const OFF = { gas: false, brk: false, side: 0, off: false };

/* o = { traffic(cars.js), keys(누른 키 'f'·'b'·'l'·'r'), look(), carId, lk, people() → [{ id, x, z }], onUI(u), onOut([x, z], yaw)(내림), others()·otherCars()(남의 차: 앞차 간격용·부딪힘용), onHit(id, h, 직접 몰았나)(사람을 침), tell(m)(빵빵·점프 알리기), fp()(1인칭 정도 0~1), hideMe()(내 몸을 숨기나), canCross()·onCross()(🌉 다리로 몰고 감) } */
export function createIsleDrive(o) {
  const me = myBody(), view = plazaApi.view, S = createSeat(me), P = createPose(floor), fx = createCarFx(view.root);
  me.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  const car = rideCar(o.carId, o.lk, world.renderer), wb = car.axle * 2 * K, half = car.half * K; car.g.visible = false; view.root.add(car.g);
  const D = { x: 0, z: 0, yaw: 0, v: 0, turn: 0, stop: 0, j: 0, jet: false, brakeOn: false };
  let inbound = false, waiting = false; /* 🌉 마을에서 돌아오는 중 · 안개 속에서 아직 안 달림 */ let mode = 'home', run = null, T = null, held = OFF, cap = 99, wantOff = false, boostKey = false, flew = false, goLap = false, airT = -1e9, bumpT = 0, hornT = 0, eng = null, last = 0, uiKey = '', dead = false; // mode: home 전시대 · out 전시대에서 나가는 중 · drive · tour 알아서 · cross 마을 다리를 건너는 중 · road 길가에 세움
  const on = () => mode === 'out' || mode === 'drive' || mode === 'tour' || mode === 'cross', fixed = () => mode === 'out' || mode === 'cross'; // fixed = 정해진 길 (손으로 못 바꿈)
  const center = () => { const f = fwd(D.yaw); return [D.x + (f[0] * wb) / 2, D.z + (f[1] * wb) / 2]; };
  const night = () => farGate.night.value;

  function seat() {
    applyLook(me, o.look()); S.on(car); me.group.visible = car.g.visible = true; eng ||= createEngine(); D.v = D.turn = D.stop = 0; held = OFF; wantOff = goLap = false; last = 0; P.snap(); playUI('clunk');
    const cam = world.camera, from = [cam.position.clone(), view.camLook(), cam.fov]; pose(0, 0); sit(); view.setRide(ride()); view.blendFrom(...from, 1.1);
  }
  const ride = () => { const c = center(); return { x: c[0], z: c[1], y: P.y, yaw: D.yaw, speed: clamp(D.v / CAR.max, 0, CAR.boost), eye: S.eye, roll: car.roll, step: frame }; };
  function pose(dt, now) { P.put(car, D, wb, dt, now); }
  function sit() { const fp = o.fp(); me.group.visible = !o.hideMe(); S.place(P.pitch, D.yaw, P.lean, fp > 0.5, { show: fp > 0.9, speed: (Math.abs(D.v) * 3.6) / 60, night: night() }); }

  /* 타기: 전시대에서(저절로 찻길까지) · 길가에 세운 차 */
  function start() {
    if (dead || on()) return;
    if (mode === 'road') { mode = 'drive'; seat(); return; }
    if (islandGarage.car) islandGarage.car.visible = false;
    Object.assign(D, { x: G.x - wb / 2, z: G.z, yaw: -Math.PI / 2, j: 0 }); mode = 'out'; seat(); car.arrive();
    // 앞으로 나와 → 오른쪽으로 돌아 연결 찻길 → 외곽 찻길 북쪽으로 들어선 곳까지 (여기서부터 W만 눌러도 섬을 한 바퀴)
    const X = G.x + 1.8, n = nearRoad(X, G.z + 9, 'ring'), r = nearRoad(n.x - 9, n.z, 'town'), Q = pointAt('ring', r.s, LANE), h = pointAt('ring', r.s + 7, LANE), e = pointAt('ring', r.s + 13, LANE), Z = pointAt('town', CROSS, -LANE).z;
    run = makeRun([[D.x, D.z], [X - 1, G.z], ...bend([X, G.z], [1, 0], [X, n.z - LANE], [-1, 0], 3.6), ...bend([Q.x + 6, Z], [-1, 0], [h.x, h.z], [h.dx, h.dz], 3.2), [e.x, e.z]], { max: 7, v0: 0, vEnd: 6, side: 7, acc: 4.5 });
  }
  /* 🌉 마을에서 돌아옴: 다리 위 안개 속에 앉아 있다가(comeIn) → 달려 들어와(goIn) 다리 앞길에서부터 직접 운전 */
  function comeIn() {
    if (dead || on()) return; if (islandGarage.car) islandGarage.car.visible = false; const x = GATE[0] - 14;
    Object.assign(D, { x, z: farBridgeAt(x)[2] - SHAPE.plaza[0], yaw: -Math.PI / 2, v: 0, turn: 0, stop: 0, j: 0 }); mode = 'cross'; inbound = waiting = true; run = T = null; held = OFF; wantOff = goLap = false; last = 0;
    applyLook(me, o.look()); S.on(car); me.group.visible = car.g.visible = true; P.snap(); pose(0, 0); sit(); view.setRide(ride());
  }
  function goIn() {
    if (!waiting) return; waiting = false; eng ||= createEngine(); const deck = []; for (let x = D.x; x < GATE[0]; x += 2) deck.push([x, farBridgeAt(x)[2] - SHAPE.plaza[0]]);
    run = makeRun([...deck, [GATE[0] + 0.4, farBridgeAt(GATE[0])[2] - SHAPE.plaza[0]], [GATE[0] + 2.6, farBridgeAt(GATE[0])[2] - SHAPE.plaza[0]]], { max: 9, v0: 8, vEnd: 6, side: 9, acc: 6 }); D.v = 8;
  }
  function unseat() { inbound = waiting = false; boost(false); D.j = 0; flew = false; car.land(); S.off(0); me.group.visible = false; eng?.stop(); eng = null; wantOff = false; T = null; run = null; car.brake(false); D.v = D.turn = 0; view.setRide(null); }
  function off() { if (!on() || fixed()) return; mode = 'drive'; T = null; wantOff = true; } // 멈춘 뒤 내림
  function getOut() { // 찻길 바깥(가까운 길가) 쪽으로 내림 · 걸어 다닐 수 있는 자리만
    const c = center(), f = fwd(D.yaw), N = PLAZA.nav; let p = null, best = -1e9;
    for (const r of [half + 0.5, half + 0.9, 2.2, 3]) for (const a of [0, 0.5, -0.5, Math.PI, Math.PI - 0.5, Math.PI + 0.5]) {
      const q = [c[0] + (f[1] * Math.cos(a) + f[0] * Math.sin(a)) * r, c[1] + (-f[0] * Math.cos(a) + f[1] * Math.sin(a)) * r]; if (N.solid(...q)) continue;
      const n = nearRoad(...q), w = Math.min(0.5, n ? n.d - WAY.half(n.id) : 0.5) * 2 - r * 0.35 + (Math.cos(a) > 0 ? 0.1 : 0); if (w > best) { best = w; p = q; }
    }
    const cam = world.camera, from = [cam.position.clone(), view.camLook(), cam.fov], yaw = D.yaw; mode = 'road'; unseat(); P.flat(); pose(0, 0); playUI('click'); ui(); o.onOut(p || c, yaw); view.blendFrom(...from, 0.8);
  }
  function horn() { const n = performance.now(); if (on() && n - hornT > 500) { hornT = n; playCarHorn(); o.tell({ a: 'hn' }); } }
  function boost(v) { v = !!v && on() && mode !== 'cross' && car.canBoost; if (v === boostKey) return; boostKey = v; car.boost(v); if (v) playBoost(car.dented); if (car.canMorph && on()) playCarMorph(v); eng?.boost(v && !car.dented); }
  function jump() { if (!on() || fixed() || !car.canJump || car.air || performance.now() - airT < JUMP.rest) return false; const d = (held.side || (Math.abs(D.turn) > 0.05 ? D.turn : -1)) > 0 ? 1 : -1; car.jump(d); flew = true; playCarJump(); o.tell({ a: 'cj', d }); return true; }
  function lap() { if (!on() || mode === 'cross') return; if (mode === 'out') { goLap = !goLap; return; } goLap = false; if (mode === 'tour') { mode = 'drive'; T = null; } else { mode = 'tour'; T = createTour(); wantOff = false; } ui(); }

  /* 🌉 다리 앞길에 들어섬 → 여기부터 저절로 다리를 건넘 (안개·마을은 rideCross.js · plazaRide.js) */
  function cross() {
    const f = fwd(D.yaw), W = GATE[0], deck = [], z = (x) => farBridgeAt(x)[2] + SHAPE.plaza[0] * clamp((W + 1 - x) / 7, 0, 1); // 다리에선 오른쪽 차선
    for (let x = W - 6; x > W - 80; x -= 2) deck.push([x, z(x)]);
    boost(false); car.land(); D.j = 0; flew = false; mode = 'cross'; held = OFF; run = makeRun([...bend([D.x, D.z], f, [W - 4, z(W - 4)], [-1, 0], 2.2), ...deck], { max: 10, v0: clamp(D.v, 2, 10), vEnd: 10, side: 9, acc: 7 }); o.onCross();
  }
  /* 앞차까지 남은 m (알아서 한 바퀴일 때 뒤에서 안 받게) */
  function room() { const c = center(), f = fwd(D.yaw); let g = 99, v = 0; for (const q of [...o.traffic.solid(), ...o.others()]) { const dx = q.x - c[0], dz = q.z - c[1], a = dx * f[0] + dz * f[1], s = Math.abs(dx * -f[1] + dz * f[0]); if (a > 0 && a < 16 && s < 1.25 && a - 3 < g) { g = a - 3; v = Math.max(0, q.v * (q.dx * f[0] + q.dz * f[1])); } } return g < 99 ? Math.sqrt(Math.max(0, g - 1.8) * 4) + v * (g > 2.4 ? 1 : 0.8) : 99; }
  function stepOnce(dt) {
    D.jet = boostKey && canJet(car.lk);
    if (mode === 'cross') { if (run && followStep(D, run, dt, wb)) { run = null; if (inbound) { inbound = false; mode = 'drive'; } } return waiting ? 0 : 0.5; }
    if (mode === 'out') { const v0 = D.v; if (followStep(D, run, dt, wb)) { mode = 'drive'; run = null; if (goLap) lap(); } return D.v > v0 ? 0.6 : 0; }
    if (mode === 'tour') {
      cap = room(); D.jet = false; held = tourKeys(T, D, wb, cap);
    } else { const k = o.keys, gas = !wantOff && (k.has('f') || (D.jet && !k.has('b'))); held = { gas, brk: wantOff || k.has('b'), side: wantOff ? 0 : (k.has('l') ? 1 : 0) - (k.has('r') ? 1 : 0), off: wantOff }; }
    const hit = driveStep(D, held, dt, wb, half, WAY), n = performance.now();
    if (hit > 2.5 && n - bumpT > 350) { playCarBump(Math.min(1, hit / 8)); P.bump(); } if (hit > 0.6) bumpT = n;
    if (wantOff && Math.abs(D.v) < 0.15 && !car.air) getOut();
    else if (mode === 'drive' && !wantOff && D.v > 0.5) { const f = fwd(D.yaw); if (onStub(D.x + f[0] * wb, D.z + f[1] * wb, D.yaw) && o.canCross()) cross(); }
    return held.gas ? 1 : 0;
  }
  // 💥 보기용 차와 '콩' · 사람은 넘어졌다 일어남 (내 화면에서만)
  const bump = createBumper({
    cars: () => [...(mode === 'drive' ? o.otherCars() : []), ...o.traffic.solid()].map((c) => (c.q ? c : { id: c.g.id, q: { x: c.x, z: c.z, yaw: c.yaw, v: c.v, half: HALF, front: NOSE, back: NOSE }, push: (dx, dz, v) => o.traffic.push(c, dx, dz, v) })),
    people: o.people, onHit: (id, h) => { if (snowFight.knock?.(id, -Math.sin(h.yaw), -Math.cos(h.yaw), h.p, 2.1, 1)) { P.bump(); playCarBump(0.5); o.onHit(id, h, mode === 'drive'); } },
  });
  function knock(dt, n) {
    if (fixed()) return; const c = center(), q = { x: c[0], z: c[1], yaw: D.yaw, v: D.v, half, front: car.front * K, back: car.back * K }, h = bump.cars(q, dt);
    if (h) { D.x += h.dx; D.z += h.dz; D.v = clamp(h.v, -CAR.back, TOP); if (h.hit > 0.8) { if (n - bumpT > 250) { playCarBump(0.35 + Math.min(0.65, h.hit / 10)); P.bump(); } bumpT = n; } }
    if (car.up < 0.7) bump.people(q, n, dt);
  }
  function frame() { // 카메라 바로 앞에 불림 (plazaView.js setRide step)
    if (!on()) return; const now = performance.now(), dt = last ? Math.min(0.3, (now - last) / 1000) : 0.016; last = now;
    fx.tick(dt); fx.car(car, dt, D.v, D.turn, true); if (mode === 'tour' && o.keys.size) lap(); // 키를 누르면 바로 직접 운전
    const v0 = D.v; let gas = 0; for (let left = dt; left > 1e-5 && on(); left -= 1 / 60) gas = stepOnce(Math.min(left, 1 / 60));
    if (!on()) return;
    knock(dt, now); P.sway(D, wb, v0, dt); pose(dt, now / 1000); if (flew && !car.air) { flew = false; airT = now; P.bump(); playCarBump(0.6); }
    car.night(night()); car.brake(D.brakeOn || Math.abs(D.v) < 0.1); eng?.set(Math.min(1, Math.abs(D.v) / CAR.max), gas); S.steer(D.turn); sit(); view.setRide(ride()); ui();
  }
  function rest(dt) { if (on() || mode !== 'road') return; fx.tick(dt); car.night(night(), true); ui(); } // 세워 둔 동안
  const near = () => { if (mode !== 'road') return false; const c = center(), p = plazaApi.pos(); return Math.hypot(c[0] - p[0], c[1] - p[1]) < 2.8; };
  function ui() {
    const u = on() ? { drive: true, kmh: Math.round(Math.abs(D.v) * 3.6), out: fixed(), gate: (mode === 'cross' && !inbound) || (atGate() && o.canCross()), tour: mode === 'tour', stop: wantOff, boost: car.canBoost ? (boostKey ? 2 : 1) : 0, jump: car.canJump } : null, k = JSON.stringify(u);
    if (k !== uiKey) { uiKey = k; o.onUI(u); }
  }
  const atGate = () => { if (mode !== 'drive') return mode === 'cross'; const f = fwd(D.yaw); return toGate(D.x + f[0] * wb, D.z + f[1] * wb, D.yaw); };
  const wasOff = () => { if (on()) unseat(); mode = 'home'; car.g.visible = false; if (islandGarage.car) islandGarage.car.visible = true; ui(); };
  return {
    start, comeIn, goIn, off, horn, boost, jump, lap, rest, near, id: car.id, lk: car.lk,
    get on() { return on(); }, get mode() { return mode; }, get waiting() { return waiting; },
    get spot() { const c = center(); return { x: c[0], y: P.y, z: c[1] }; }, // 세워 둔 차 (타기 안내 자리)
    // 남에게 알릴 지금 모습 (village/carLink.js createCarSender) · 길가에 세워 둔 차
    wire: () => (on() && !waiting ? { at: last || performance.now(), x: D.x, z: D.z, yaw: D.yaw, v: D.v, turn: D.turn, stop: D.stop, id: car.id, lk: car.lk, boost: boostKey && mode === 'drive', j: D.j, jet: D.jet, wb, half, k: mode === 'drive' ? held : OFF, run: fixed() ? run : null, cap: mode === 'tour' ? cap : null } : null),
    host: () => { if (!on() || waiting) return null; const c = center(); return { car, x: c[0], z: c[1], y: P.y, yaw: D.yaw, pitch: P.pitch, lean: P.lean, v: D.v, alpha: 1, half, show: true, fp: null }; }, // 👥 내가 태운 친구가 앉을 때 (ridePals.js)
    atGate, body: car.g, me: me.group, // 🚧 다리로 들어가려는가 · 안개를 덜 먹을 것들
    get parked() { return mode === 'road' ? { x: D.x, z: D.z, yaw: D.yaw, id: car.id, lk: car.lk } : null; },
    get block() { if (mode === 'home') return null; const c = center(), f = fwd(D.yaw), s = D.v < 0 ? -1 : 1; return { x: c[0], z: c[1], half, nose: Math.max(car.front, car.back) * K, v: Math.abs(D.v), dx: f[0] * s, dz: f[1] * s }; }, // 보기용 차가 피할 것
    home: wasOff, // 차를 전시대로 (다른 화면으로 가거나 차를 바꿀 때)
    dispose() { if (dead) return; wasOff(); dead = true; eng?.stop(); fx.dispose(); S.dispose(); me.group.visible = false; car.dispose(); },
    debug: { D, P, car, wb, center, set: (x, z, yaw, v = 0) => { Object.assign(D, { x, z, yaw, v, turn: 0 }); mode = 'drive'; run = null; T = null; P.snap(); } },
  };
}
