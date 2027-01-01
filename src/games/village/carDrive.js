// 🚗 마을에서 내 차 운전 (docs/dev/village.md 26장 1·2단계) — 차고에서 타기 → 찻길 → [차고에 넣기] · 광장 ↔ 마을 다리로 드나들기
//  · 집 없는 사람·손님(o.lot) = 마을 문 앞 작은 주차장이 차고 노릇 (map.js PARKING)
//  · W 앞 · S 멈춤(서 있으면 뒤로) · A/D 핸들. 핸들을 놓으면 길 방향을 따라감 · 찻길 옆 보도·눈 둔덕까지만 (roadRoom.js, 끝에 닿으면 미끄러짐)
//  · 길을 누르거나 [알아서 집까지] = roadNet.js 길 찾기로 저절로 (휴대폰은 이것으로 운전). WASD를 누르면 바로 직접 운전
//  · 자리 = 뒷바퀴 가운데. 남에게는 wire()를 carLink.js가 보냄 → 남의 화면은 otherCars.js
import * as THREE from 'three';
import { nearRoad, ROADS, BRIDGE } from './map.js';
import { JUMP, rideCar, PARK_K } from './carMesh.js';
import { createSeat } from './carSeat.js';
import { createPose, roadFloor } from './carPose.js';
import { createCarFx } from './carFx.js';
import { canJet, followStep, laneRun } from './carLink.js';
import { CAR, TOP, driveStep } from './driveStep.js';
import { SHAPE, MIST_IN, MIST_OUT, camPull, createHaze, crossCam, snapCar } from './crossing.js';
import { route, bend, makeRun, nodeAt, fwd, yawOf, LANE } from './roadNet.js';
import { createEngine, playBoost, playCarHorn, playCarBump, playCarJump, playCarMorph, playUI } from '../../audio.js';

export { CAR }; // 느낌 숫자 = driveStep.js
const K = PARK_K; // 차 크기 = 차고에 세운 차와 같음 (12/23 사용자 확정)
const GATE = ROADS.plaza.at(-1), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

const OFF = { gas: false, brk: false, side: 0, off: false }; // 아무 키도 안 누름
const DECK = 102, OUT_Z = 82; // 광장에서 온 차가 나타나는 다리 위 z · 여기를 넘어 광장 쪽으로 몰면 광장으로 (다리 초입 — 끝까지 안 가도 됨, 12/23 사용자)
/* o = { scene, st(내 자리), me(내 캐릭터), village, rules, home(집 틀 → 마을), lot(주차장인가), gar:[x, z](차고 앞 서는 곳), slot:[x, z](집 틀에서 본 차고 가운데), carId(), onUI(u|null), onSeat(탔나), onHome(), onHorn(), onExit()(광장 쪽 다리 끝까지 몰고 감), guests()(태운 친구 수), onOut(1 집 앞 | 2 주차장 | 3 광장으로)(친구를 내려 줌), riding()(내가 친구 차에 탔나), bodies()(내 차에 탄 친구들의 몸), bump(carBump.js 부딪힘) } */
export function createCarDrive(o) {
  const { st, me, village } = o, H = o.home, inv = H.clone().invert(), lotY = H.elements[13], [sx, sz] = o.slot, tv = new THREE.Vector3();
  const homeYaw = yawOf(H.elements[8], H.elements[10]); // 차고에서 길 쪽(집 틀 +z)을 보는 각
  const inHome = (x, z) => tv.set(x, lotY, z).applyMatrix4(inv), toWorld = (x, z) => { tv.set(x, 0, z).applyMatrix4(H); return [tv.x, tv.z]; };
  // 차 길이 찻길과 만나는 곳: 차고에서 곧게 나가며 길 가운데에 가장 가까운 점
  const mouth = (() => { let b = null; for (let z = sz + 3; z < sz + 16; z += 0.1) { const p = toWorld(sx - 0.3, z), n = nearRoad(...p); if (n && (!b || n.d < b.d)) b = { ...n, hz: z }; } const l = Math.hypot(b.B[0] - b.A[0], b.B[1] - b.A[1]); return { x: b.x, z: b.z, t: [(b.B[0] - b.A[0]) / l, (b.B[1] - b.A[1]) / l], hz: b.hz, node: nodeAt(b.x, b.z) }; })();
  const axis = (z) => toWorld(sx - 0.3, z), outDir = fwd(homeYaw), inDir = [-outDir[0], -outDir[1]];

  let car = null, wb = 1.7, mode = 'home'; // mode: 'home' 차고 안 · 'road' 길가에 세움 · 'drive' 직접 운전 · 'auto' 저절로
  let x = 0, z = 0, yaw = 0, v = 0, turn = 0, stop = 0, held = OFF, at = 0, wantOff = false, toPark = false, rested = false, bumpT = 0, hornT = 0, eng = null, shotOn = null, brakeOn = false, boostKey = false, heat = 0, airT = -1e9, flew = false; // heat = 🔥 부스터가 데워진 정도 0~1 · rested = 🛋️ 주인이 가구점 안 (길가의 차는 그대로)
  let jobs = [], after = null, rest = 0, uiKey = '', bar = 0, asked = false; // bar = 다리 차단기 열린 정도 · asked = 광장으로 가겠다고 알렸나
  const S = createSeat(me), P = createPose(ground), haze = createHaze(o.scene, SHAPE.village, [0, 1, BRIDGE[0]], () => (pal ? pal.groups() : mine()), () => [village.world.pool, village.world.halo]); let mist = 0, going = false, pal = null; const mine = () => [car.g, me.group, ...(o.bodies?.() || [])]; // 🌫️ 안개 정도 · 광장으로 떠나는 중 · pal = 👥 친구 차에 탄 나의 안개 { groups(), way: 1 짙어짐 | 0 그대로 | -1 걷힘 }
  const fx = createCarFx(o.scene);
  const center = () => { const f = fwd(yaw); return [x + (f[0] * wb) / 2, z + (f[1] * wb) / 2]; };

  /* 바닥 높이: 찻길 · 연석 위 · 내 차 길과 차고 안 */
  function ground(px, pz) {
    const p = inHome(px, pz);
    if (Math.abs(p.x - sx) < 2.2 && p.z < mouth.hz - 2.6 && p.z > sz - 3) return lotY + (o.lot ? 0.07 : mix(0.06, 0.18, clamp((sz + 2.6 - p.z) / 0.7, 0, 1)));
    return roadFloor(px, pz);
  }
  function setPose(p) { x = p[0]; z = p[1]; yaw = p[2]; }
  const slotPose = () => { const c = axis(sz + car.slot[2]), f = fwd(homeYaw), h = wb / 2; return [c[0] - f[0] * h, c[1] - f[1] * h, homeYaw]; };

  function build() {
    const id = o.carId(), lk = o.carLook?.(id) || 0; if (car?.id === id && car.lk === lk) return;
    car?.dispose(); car = rideCar(id, lk, o.ren); car.g.visible = false; o.scene.add(car.g); wb = car.axle * 2 * K;
  }
  function seat() {
    toPark = false; at = performance.now(); S.on(car); car.g.visible = true; village.showCar(false); eng ||= createEngine(); v = 0; turn = 0; wantOff = false; stop = 0; held = OFF; P.snap(); asked = false; going = false; o.onSeat(true);
  }
  function unseat() {
    boostKey = false; heat = 0; flew = false; car?.boost(false); car?.land(); S.off(st.yaw); eng?.stop(); eng = null; jobs = []; after = null; shotOn = null; wantOff = false;
  }

  // 차고(주차장)에 세워 둠: 집 차고는 집 그림의 차(showCar), 주차장은 타는 차를 그대로 세움
  function stow() { village.showCar(true); if (!car) return; car.g.visible = !!o.lot; if (o.lot) { setPose(slotPose()); v = turn = 0; P.flat(); P.snap(); pose(0, 0); car.brake(false); } }
  /* 타기: 차고에서(저절로 길까지 나감) · 길가에 세운 차 · 다리 끝으로 불러서 · 광장에서 다리를 건너와서(start()를 부를 때까지 섬) */
  function ride(from) {
    if (on()) return;
    build();
    if (from === 'road') { mode = 'drive'; seat(); return; }
    if (from === 'call') { setPose([LANE, clamp(st.z + 1, OUT_Z, GATE[1] - 2.5), 0]); mode = 'drive'; seat(); playCarHorn(0.6); return; }
    if (from === 'bridge') {
      setPose([LANE, DECK, 0]); bar = 1; mode = 'auto'; seat(); mist = 1;
      run([makeRun([[LANE, DECK], [LANE, 80]], { max: 9, v0: 6.5, vEnd: 8 })], 'in', () => { mode = 'drive'; }); rest = 1e9; return;
    }
    setPose(slotPose()); mode = 'auto'; seat();
    // 광장 다리로 가는 쪽을 보고 나감
    const R = route(mouth.x, mouth.z, yawOf(...mouth.t), nodeAt(...GATE)), h = R.back ? -1 : 1, T = [mouth.t[0] * h, mouth.t[1] * h], r = [-T[1], T[0]];
    const near = r[0] * inDir[0] + r[1] * inDir[1] > 0, a = axis(mouth.hz - (near ? 5.2 : 4.2)), b = [mouth.x + r[0] * LANE + T[0] * (near ? 3.6 : 4.4), mouth.z + r[1] * LANE + T[1] * (near ? 3.6 : 4.4)];
    run([makeRun([[x, z], ...bend(a, outDir, b, T, near ? 2.1 : 3.2), [b[0] + T[0] * 2.5, b[1] + T[1] * 2.5]], { max: 5.5, acc: 3, vEnd: 3 })], 'out', () => { mode = 'drive'; });
  }
  function run(list, shot, then) { jobs = list; after = then; shotOn = shot; mode = 'auto'; rest = 0.25; wantOff = false; }
  const onRoadY = () => Math.abs(P.y - lotY) < 1.2;
  const nearMouth = () => { const c = center(); return Math.hypot(c[0] - mouth.x, c[1] - mouth.z) < 13 && onRoadY(); };
  // 🅿️ 차고에 넣기: 차고 앞을 조금 지나가서 → 뒤로 꺾어 들어감
  function parkRuns(px, pz, pyaw, v0) {
    const f = fwd(pyaw), h = f[0] * mouth.t[0] + f[1] * mouth.t[1] >= 0 ? 1 : -1, T = [mouth.t[0] * h, mouth.t[1] * h], r = [-T[1], T[0]], ahead = (px - mouth.x) * T[0] + (pz - mouth.z) * T[1], P = 3.7, list = []; let a = [px, pz], d = f;
    if (ahead < P - 0.8) { const q = [mouth.x + T[0] * P + r[0] * LANE, mouth.z + T[1] * P + r[1] * LANE], L = Math.hypot(q[0] - px, q[1] - pz); list.push(makeRun(bend(a, f, q, T, L * 0.35), { max: 7, v0 })); a = q; d = T; }
    const b = axis(mouth.hz - 4.7), e = slotPose(), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    list.push(makeRun([...bend(a, [-d[0], -d[1]], b, inDir, L * 0.42), [e[0], e[1]]], { rev: true, max: 4, acc: 3, dec: 2.6 })); return list;
  }
  function parked() { // 다 넣음 → 차고 앞에 내림
    mode = 'home'; stow(); [st.x, st.z] = o.gar; st.yaw = homeYaw + Math.PI; unseat(); playUI('clunk'); o.onSeat(false); o.onHome();
  }
  function park() {
    if (!on() || shotOn || !nearMouth()) return;
    const list = parkRuns(x, z, yaw, Math.max(0, v));
    if (!o.guests?.()) { run(list, 'park', parked); return; }
    // 👥 친구가 있으면 집을 조금 지나 멈춘 자리(뒤로 들어가기 직전)에서 내려 줌 (12/23 사용자) · 이미 지나와 있으면 그 자리에 멈춰서
    if (list.length > 1) run([list[0]], 'park', () => dropPark(list.slice(1))); else { mode = 'drive'; jobs = []; after = null; wantOff = toPark = true; }
  }
  function dropPark(list) { o.onOut?.(o.lot ? 2 : 1); run(list, 'park', parked); rest = 1.3; v = 0; }
  function goHome() {
    if (!on() || shotOn) return;
    if (nearMouth() && Math.abs((x - mouth.x) * mouth.t[0] + (z - mouth.z) * mouth.t[1]) < 9) { park(); return; }
    const R = laneRun({ x, z, yaw, v }, mouth.node, true); if (!R) return;
    run([R], null, () => { v = 0; park(); }); jobs.home = true;
  }
  // 광장으로: 차단기를 지나 다리를 계속 감 (그동안 안개가 덮음). 마을 쪽을 보고 있으면 그대로
  function exit() {
    if (on()) { going = true; if (o.guests?.()) o.onOut?.(3); } // 👥 친구들도 같이 안개 속으로 (carRiders.js bye)
    if (!on() || shotOn || fwd(yaw)[1] < 0.5) return;
    run([makeRun([...bend([x, z], fwd(yaw), [-LANE, z + 6], [0, 1], 2.4), [-LANE, DECK + 40]], { max: 10, v0: Math.max(0, v), vEnd: 10 })], 'exit'); rest = 0;
  }
  function driveTo(px, pz) { // 누른 곳 가까운 찻길로
    if (!on() || shotOn) return false;
    const n = nearRoad(px, pz); if (!n || n.d > 9) return false;
    const R = laneRun({ x, z, yaw, v }, nodeAt(n.x, n.z)); if (!R) return false;
    run([R], null, () => { mode = 'drive'; v = 0; }); return true;
  }
  const on = () => mode === 'drive' || mode === 'auto';
  const stuck = () => shotOn === 'park' || shotOn === 'exit' || (shotOn === 'in' && mist > 0.3) || (shotOn === 'out' && jobs[0]?.left > 3); // 지금은 손으로 못 바꿈
  function manual() { if (mode === 'auto' && !stuck()) { mode = 'drive'; jobs = []; after = null; shotOn = null; } }
  function off() { // 내리기: 멈춘 뒤 운전석 쪽으로
    if (!on() || shotOn) return;
    manual(); wantOff = true; toPark = false;
  }
  function getOut() {
    const c = center(), f = fwd(yaw), L = [f[1], -f[0]], s = car.half * K + 0.5, p = o.rules.nearest(c[0] + L[0] * s, c[1] + L[1] * s) || c;
    mode = 'road'; v = 0; [st.x, st.z] = p; st.yaw = yaw; unseat(); playUI('click'); o.onSeat(false);
  }
  function horn() { const n = performance.now(); if (on() && n - hornT > 500) { hornT = n; playCarHorn(); o.onHorn?.(); } }

  // 🔥 9강 부스터 (carup.md 5-7): 누르는 동안 불꽃 + 오래 누를수록 빨라짐(3초에 최고 1.3배, driveStep.js heatUp). 찌그러진 차는 '푸슉'만, 안 빨라짐
  function boost(v) {
    v = !!v && on() && !!car?.canBoost; if (v === boostKey) return; boostKey = v; car?.boost(v);
    if (v) playBoost(car.dented); if (car?.canMorph && on()) playCarMorph(v); eng?.boost(v && !car.dented); ui();
  }

  // 🛹 10강 점프: 핸들을 꺾은 쪽으로 한 바퀴 (안 꺾었으면 오른쪽). 자리·빠르기는 그대로
  const canJump = () => on() && !!car?.canJump && !shotOn;
  function jump() {
    if (!canJump() || car.air || performance.now() - airT < JUMP.rest) return false;
    const d = (held.side || (Math.abs(turn) > 0.05 ? turn : -1)) > 0 ? 1 : -1; car.jump(d); flew = true; playCarJump(); o.onJump?.(d); return true;
  }

  /* 직접 운전 한 걸음 (계산 = driveStep.js) */
  const D = { x: 0, z: 0, yaw: 0, v: 0, turn: 0, stop: 0, brakeOn: false, j: 0, jet: false };
  const jetOn = () => boostKey && canJet(car.lk);
  function drive(dt, k) {
    const jet = jetOn(), gas = !wantOff && (k.has('f') || (jet && !k.has('b'))), side = wantOff ? 0 : (k.has('l') ? 1 : 0) - (k.has('r') ? 1 : 0); // 왼쪽 = +
    Object.assign(D, { x, z, yaw, v, turn, stop, j: heat, jet }); held = { gas, brk: wantOff || k.has('b'), side, off: wantOff };
    const hit = driveStep(D, held, dt, wb, car.half * K);
    ({ x, z, yaw, v, turn, stop, brakeOn, j: heat } = D);
    if (hit > 2.5 && performance.now() - bumpT > 350) { playCarBump(Math.min(1, hit / 8)); P.bump(); } // 툭
    if (hit > 0.6) bumpT = performance.now(); // 긁으며 가는 동안엔 다시 안 울림
    if (wantOff && Math.abs(v) < 0.15 && !car.air) { if (toPark) { toPark = false; dropPark(parkRuns(x, z, yaw, 0)); } else getOut(); }
    return gas ? 1 : 0;
  }
  /* 저절로: 줄 따라가기 (앞 → 멈춤 → 뒤) */
  function auto(dt) {
    if (rest > 0 && !v) { rest -= dt; return 0; }
    const R = jobs[0]; if (!R) { const g = after; after = null; if (shotOn !== 'park' && shotOn !== 'exit') shotOn = null; g?.(); return 0; }
    const was = v; Object.assign(D, { x, z, yaw, v, turn, j: heat, jet: jetOn() }); const done = followStep(D, R, dt, wb); ({ x, z, yaw, v, turn, brakeOn, j: heat } = D);
    if (done) { const o0 = jobs.home; jobs = jobs.slice(1); jobs.home = o0; if (jobs.length) { v = 0; rest = 0.2; } }
    return Math.abs(v) > Math.abs(was) ? 0.7 : 0;
  }
  // 💥 남의 차에 밀리고 사람을 침 (carBump.js) · 차고·다리 장면 중엔 통과
  function knock(dt, now) {
    if (shotOn || !o.bump) return; const c = center(), q = { x: c[0], z: c[1], yaw, v, half: car.half * K, front: car.front * K, back: car.back * K };
    if (mode === 'drive') { const h = o.bump.cars(q, dt); if (h) { x += h.dx; z += h.dz; v = clamp(h.v, -CAR.back, TOP); if (h.hit > 0.8 && performance.now() - bumpT > 250) { playCarBump(0.35 + Math.min(0.65, h.hit / 10)); P.bump(); } if (h.hit > 0.8) bumpT = performance.now(); } }
    if (car.up < 0.7) o.bump.people(q, now, dt); // 🛹 떠 있으면 사람 위로 지나감
  }
  const night = () => ({ night: 1, dusk: 0.55 })[village.sky.kind] || 0;
  function tick(dt, keys, now) {
    fx.tick(dt); if (car?.g.visible) fx.car(car, dt, on() ? v : 0, turn, on()); // ✨ 강화한 차가 남기는 것 (지난 장면 자리에서)
    if (car) { const q = village.sky.kind; car.night(mode === 'home' ? 0 : q === 'night' ? 1 : q === 'dusk' ? 0.55 : 0); }
    { const f = fwd(yaw), up = on() && z > GATE[1] - 16 && (f[1] > 0.3 || shotOn === 'in' || z > GATE[1] - 1) ? 1 : 0, b = bar + clamp(up - bar, -dt / 0.9, dt / 0.7); if (b !== bar || shotOn === 'in') village.world.bar?.(bar = b); } // 🚧 차가 나갈 때·들어올 때만 올라감
    if (pal && !on()) { mist = clamp(mist + (pal.way > 0 ? dt / MIST_IN : pal.way < 0 ? -dt / MIST_OUT : 0), 0, 1); haze.set(mist, night()); if (!mist && pal.way < 0) pal = null; }
    else if (car) { /* 아직 차를 안 꺼냈으면(단추로 집에 온 때) 쉼 */ mist = !on() ? 0 : clamp(mist + (going ? dt / MIST_IN : shotOn === 'in' && rest > 0 ? 0 : -dt / MIST_OUT), 0, 1); haze.set(mist, night()); }
    if (!on()) { ui(); return; }
    if (mode === 'auto' && keys.size) manual();
    const v0 = v; let gas = 0; for (let left = Math.min(dt, 0.3); left > 1e-5 && on(); left -= 1 / 60) { const d = Math.min(left, 1 / 60); gas = mode === 'auto' ? auto(d) : drive(d, keys); }
    if (!on()) { ui(); return; }
    knock(dt, performance.now());
    at = now * 1000; P.sway({ v, turn }, wb, v0, dt); pose(dt, now); if (flew && !car.air) { flew = false; airT = performance.now(); P.bump(); playCarBump(0.6); }
    car.brake(brakeOn || Math.abs(v) < 0.1); eng?.set(Math.min(1, Math.abs(v) / CAR.max), gas); S.steer(turn);
    const c = center(); st.x = c[0]; st.z = c[1]; st.yaw = yaw; st.path = []; st.moving = false;
    if (mode === 'drive' && !asked && v > 0.4 && z > OUT_Z && fwd(yaw)[1] > 0.7) { asked = true; o.onExit?.(); } else if (z < OUT_Z - 5.5) asked = false; // 다리 끝까지 몰고 가면 = 광장으로
    ui();
  }
  const pose = (dt, now) => P.put(car, { x, z, yaw, v, turn }, wb, dt, now);
  // 캐릭터를 운전석에 (homeView가 몸 움직임을 정한 뒤 부름)
  const sit = (fp, deep) => S.place(P.pitch, yaw, P.lean, fp, { show: !!deep, speed: (Math.abs(v) * 3.6) / 60, night: night() }); // deep = 카메라가 눈 자리까지 옴 → 차 안
  // 차고에서 나오고 넣을 때 보는 자리: 길 건너 비스듬히 위 (차 뒤는 집 안이라)
  const filming = () => shotOn === 'out' || shotOn === 'park';
  function shot() {
    if (!filming() || (shotOn === 'out' && jobs[0]?.left < 4.5)) return null;
    const p = toWorld(sx - 5.2, mouth.hz + 2.6), c = center(); return { eye: [p[0], lotY + 3.7, p[1]], look: [mix(c[0], mouth.x, 0.35), P.y + 0.7, mix(c[1], mouth.z, 0.35)] };
  }
  // 걸어갈 때 가까이 있나 → 'home' 차고 앞 · 'road' 길가에 세운 차 · 'call' 다리 끝
  function near() {
    if (rested || on() || o.riding?.()) return null;
    if (mode === 'road') { const c = center(); if (Math.hypot(c[0] - st.x, c[1] - st.z) < 2.8) return 'road'; }
    return Math.hypot(o.gar[0] - st.x, o.gar[1] - st.z) < 2.6 ? 'home' : st.z > OUT_Z - 4 && Math.abs(st.x) < 6 ? 'call' : null;
  }
  function ui() {
    const w = near(), u = on() ? { drive: true, kmh: Math.round(Math.abs(v) * 3.6), back: v < -0.1, auto: mode === 'auto', shot: shotOn, home: !!jobs.home, boost: car.canBoost ? (boostKey ? 2 : 1) : 0, jump: canJump() } : w ? { ride: w === 'home' && mode === 'road' ? 'call' : w } : null, k = JSON.stringify(u);
    if (k !== uiKey) { uiKey = k; o.onUI(u); }
  }
  // 남에게 알릴 지금 모습 (carLink.js createCarSender)
  const wire = () => { const R = mode === 'auto' && (rest <= 0 || v) ? jobs[0] || null : null; return { at, x, z, yaw, v, turn, stop, id: car.id, lk: car.lk, boost: boostKey, j: heat, jet: jetOn(), wb, half: car.half * K, k: mode === 'drive' ? held : OFF, run: R }; };
  if (o.lot) { build(); stow(); }
  return {
    host: (fp) => { if (!on()) return null; const c = center(); return { car, x: c[0], z: c[1], y: P.y, yaw, pitch: P.pitch, lean: P.lean, v, roll: car.roll, alpha: 1, half: car.half * K, show: true, fp }; }, // 👥 내가 태운 친구가 앉을 때 (carRiders.js)
    wire: () => (on() ? wire() : null), standing: () => (mode === 'road' && car && !rested ? { x, z, yaw, id: car.id, lk: car.lk } : null), // 길가에 세워 둔 차
    thump() { P.bump(); }, tick, ride, park, goHome, driveTo, manual, off, horn, boost, get canBoost() { return on() && !!car?.canBoost; }, jump, get canJump() { return on() && !!car?.canJump; }, get roll() { return on() ? car.roll : 0; }, sit, shot, near, exit, eye: S.eye, start() { rest = 0; v = 0; car?.arrive(); /* ✨ 13강 전용 등장 */ },
    snap: (ren, cam, draw) => snapCar(ren, o.scene, cam, pal ? pal.groups() : mine(), draw), get mist() { return mist; }, cine: (cam) => { if (on() || pal) crossCam(cam, on() ? car.g : pal.groups()[0], camPull(mist)); },
    palFog(groups, way, k = mist) { if (on() || (!groups && !pal)) return; if (!groups) { haze.set(0, night()); pal = null; mist = 0; return; } pal = { groups, way }; mist = k; }, palWay(way) { if (pal) pal.way = way; }, get fogged() { return !!pal; }, get night() { return night(); },
    get on() { return on(); }, get busy() { return filming(); }, get y() { return P.y; }, get yaw() { return yaw; }, get speed() { return Math.min(CAR.boost, Math.max(0, v) / CAR.max); },
    rideNear() { const w = near(); if (w) ride(w); },
    canPark: () => on() && !shotOn && !wantOff && !jobs.home && nearMouth(), atGate: () => on() && !shotOn && st.z > OUT_Z - 12 && Math.abs(st.x) < 6,
    rest() { if (mode !== 'road') { this.leave(); return; } rested = true; if (uiKey) { uiKey = ''; o.onUI(null); } }, wake() { rested = false; }, // 🛋️ 가구점에 들어감(길가에 세운 차는 그 자리에) · 나옴
    leave() { rested = false; if (on()) { st.yaw = yaw; unseat(); o.onSeat(false); } mode = 'home'; stow(); if (uiKey) { uiKey = ''; o.onUI(null); } }, // 집·광장으로 감 = 차는 차고로
    dispose() { if (on()) this.leave(); eng?.stop(); haze.dispose(); fx.dispose(); car?.dispose(); car = null; S.dispose(); },
    debug: { get s() { return { x, z, yaw, v, turn, mode, y: P.y, tip: P.tip, jobs: jobs.length, shotOn, bar, foot: S.foot, tall: S.tall }; }, set: (p, vv = 0) => { setPose(p); v = vv; mode = 'drive'; jobs = []; shotOn = null; P.snap(); }, mouth, parkRuns: (p) => { build(); return parkRuns(...p, 0); }, get car() { return car; } },
  };
}
