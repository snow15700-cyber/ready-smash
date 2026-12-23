// 🚗 마을에서 내 차 운전 (docs/dev/village.md 26장 1단계 = 혼자 운전) — 차고에서 타기 → 찻길 → [차고에 넣기]
//  · W 앞 · S 멈춤(서 있으면 뒤로) · A/D 핸들. 핸들을 놓으면 길 방향을 따라감 · 찻길 밖으로는 안 나감(연석에 닿으면 미끄러짐)
//  · 길을 누르거나 [알아서 집까지] = roadNet.js 길 찾기로 저절로 (휴대폰은 이것으로 운전). WASD를 누르면 바로 직접 운전
//  · 자리 = 뒷바퀴 가운데(pose). 남에게는 아직 안 보냄(3단계) → 남의 화면에서는 탄 자리에 서 있음
import * as THREE from 'three';
import { nearRoad, walkY, ROADS } from './map.js';
import { rideCar, DRIVER_K, PARK_K } from './carMesh.js';
import { route, extend, laneOf, joinLane, bend, makeRun, nodeAt, fwd, yawOf, adiff, LANE } from './roadNet.js';
import { createEngine, playCarHorn, playCarBump, playUI } from '../../audio.js';

// 느낌 숫자 (시작값 — 사용자가 타 보고 고침)
export const CAR = {
  k: +(new URLSearchParams(location.search).get('carsize') || PARK_K), // 차 크기 (09시 차 = 1, 차고에 세운 차 = 0.62) · 비교용 주소 ?carsize=0.72
  max: 12, acc: 6.5, brake: 13, coast: 2.4, back: 4, // m/초 · m/초²
  steer: 0.66, side: 7.5, // 핸들 끝까지 꺾은 각(라디안) · 빠를 때 옆으로 버티는 힘(클수록 급하게 돎)
  cam: 7.2, pitch: 0.3, // 카메라 거리 · 내려다보는 각
};
const GATE = ROADS.plaza.at(-1), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

/* o = { scene, st(내 자리), me(내 캐릭터), village, rules, gar:[x, z](차고 앞 서는 곳), slot:[x, z](집 틀에서 본 차고 가운데), carId(), onUI(u|null), onSeat(탔나), onHome() } */
export function createCarDrive(o) {
  const { st, me, village } = o, H = village.world.home, inv = H.clone().invert(), lotY = H.elements[13], [sx, sz] = o.slot, tv = new THREE.Vector3();
  const homeYaw = yawOf(H.elements[8], H.elements[10]); // 차고에서 길 쪽(집 틀 +z)을 보는 각
  const inHome = (x, z) => tv.set(x, lotY, z).applyMatrix4(inv), toWorld = (x, z) => { tv.set(x, 0, z).applyMatrix4(H); return [tv.x, tv.z]; };
  // 차 길이 찻길과 만나는 곳: 차고에서 곧게 나가며 길 가운데에 가장 가까운 점
  const mouth = (() => { let b = null; for (let z = sz + 3; z < sz + 16; z += 0.1) { const p = toWorld(sx - 0.3, z), n = nearRoad(...p); if (n && (!b || n.d < b.d)) b = { ...n, hz: z }; } const l = Math.hypot(b.B[0] - b.A[0], b.B[1] - b.A[1]); return { x: b.x, z: b.z, t: [(b.B[0] - b.A[0]) / l, (b.B[1] - b.A[1]) / l], hz: b.hz, node: nodeAt(b.x, b.z) }; })();
  const axis = (z) => toWorld(sx - 0.3, z), outDir = fwd(homeYaw), inDir = [-outDir[0], -outDir[1]];

  let car = null, wb = 1.7, mode = 'home', K = CAR.k; // mode: 'home' 차고 안 · 'road' 길가에 세움 · 'drive' 직접 운전 · 'auto' 저절로
  let x = 0, z = 0, yaw = 0, v = 0, turn = 0, y = 0, tip = 0, spin = 0, lean = 0, nod = 0, stop = 0, wantOff = false, bumpT = 0, hornT = 0, eng = null, shotOn = null, brakeOn = false, lift = 1;
  let jobs = [], after = null, rest = 0, foot = [0, 0, 0], tall = 1.35, uiKey = '';
  const eye = new THREE.Vector3(), wheel = new THREE.Group(); // wheel = 핸들 (캐릭터 몸에 붙음, 손이 잡음)
  { const m = new THREE.MeshToonMaterial({ color: 0x23262d }); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 22), m), new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.02), m)); wheel.position.set(0, 0.76, -0.37); wheel.rotation.order = 'YXZ'; }
  const center = () => { const f = fwd(yaw); return [x + (f[0] * wb) / 2, z + (f[1] * wb) / 2]; };

  /* 바닥 높이: 찻길 · 연석 위 · 내 차 길과 차고 안 */
  function ground(px, pz) {
    const n = nearRoad(px, pz), p = inHome(px, pz);
    if (Math.abs(p.x - sx) < 2.2 && p.z < mouth.hz - 2.6 && p.z > sz - 3) return lotY + mix(0.06, 0.18, clamp((sz + 2.6 - p.z) / 0.7, 0, 1));
    return n ? n.y + (n.d > 3.05 ? 0.13 : 0.03) : walkY(px, pz);
  }
  function setPose(p) { x = p[0]; z = p[1]; yaw = p[2]; }
  const slotPose = () => { const c = axis(sz + car.slot[2]), f = fwd(homeYaw), h = car.axle * PARK_K; return [c[0] - f[0] * h, c[1] - f[1] * h, homeYaw]; }; // 차고 안에서는 늘 차고 크기
  const setK = (k) => { K = k; wb = car.axle * 2 * k; };

  function build() {
    const id = o.carId(); if (car?.id === id) return;
    car?.dispose(); car = rideCar(id); car.g.visible = false; o.scene.add(car.g); setK(CAR.k);
  }
  function paddle(on) { const m = me.paddleModel; if (m) m.visible = on; if (me.handle) me.handle.visible = on && !m; if (me.blade) me.blade.visible = on && !m; }
  function seat() {
    const b = new THREE.Box3(), q = new THREE.Box3(); me.group.updateMatrixWorld(true); // 앉은 키 = 모자까지 (너무 큰 것은 지붕 위로)
    me.body.traverse((m) => { if (m.isMesh && m.visible && m.geometry.attributes.position && !m.material.transparent) { q.setFromObject(m, false); if (!q.isEmpty()) b.union(q); } });
    tall = clamp((b.isEmpty() ? 1.35 : b.max.y - me.group.position.y) / me.group.scale.y, 1.3, 1.6); foot = car.seat(tall);
    paddle(false); me.body.add(wheel); const h = me.hands;
    if (h) { h.gripPaddleIn(wheel, 0.15, 0.02, 0.01); h.holdIn(wheel, -0.15, 0.02, 0.01); }
    car.g.visible = true; village.showCar(false); eng ||= createEngine(); v = 0; turn = 0; wantOff = false; stop = 0; lift = 0; o.onSeat(true);
  }
  function unseat() {
    const h = me.hands; if (h) { if (h.paddleHeld === wheel) h.releasePaddle(); if (h.holding === wheel) h.release(); }
    wheel.removeFromParent(); paddle(true); me.group.scale.setScalar(1); me.group.rotation.set(0, st.yaw, 0); eng?.stop(); eng = null; jobs = []; after = null; shotOn = null; wantOff = false;
  }

  /* 타기: 차고에서(저절로 길까지 나감) · 길가에 세운 차 · 다리 끝으로 불러서 */
  function ride(from) {
    if (on()) return;
    build();
    if (from === 'road') { mode = 'drive'; seat(); return; }
    if (from === 'call') { setK(CAR.k); setPose([LANE, GATE[1] - 2.5, 0]); mode = 'drive'; seat(); playCarHorn(0.6); return; }
    setPose(slotPose()); setK(PARK_K); mode = 'auto'; seat();
    // 광장 다리로 가는 쪽을 보고 나감
    const R = route(mouth.x, mouth.z, yawOf(...mouth.t), nodeAt(...GATE)), h = R.back ? -1 : 1, T = [mouth.t[0] * h, mouth.t[1] * h], r = [-T[1], T[0]];
    const near = r[0] * inDir[0] + r[1] * inDir[1] > 0, a = axis(mouth.hz - (near ? 5.2 : 4.2)), b = [mouth.x + r[0] * LANE + T[0] * (near ? 3.6 : 4.4), mouth.z + r[1] * LANE + T[1] * (near ? 3.6 : 4.4)];
    run([makeRun([[x, z], ...bend(a, outDir, b, T, near ? 2.1 : 3.2), [b[0] + T[0] * 2.5, b[1] + T[1] * 2.5]], { max: 5.5, acc: 3, vEnd: 3 })], 'out', () => { mode = 'drive'; });
  }
  function run(list, shot, then) { jobs = list; after = then; shotOn = shot; mode = 'auto'; rest = 0.25; wantOff = false; }
  const onRoadY = () => Math.abs(y - lotY) < 1.2;
  const nearMouth = () => { const c = center(); return Math.hypot(c[0] - mouth.x, c[1] - mouth.z) < 13 && onRoadY(); };
  // 🅿️ 차고에 넣기: 차고 앞을 조금 지나가서 → 뒤로 꺾어 들어감
  function parkRuns(px, pz, pyaw, v0) {
    const f = fwd(pyaw), h = f[0] * mouth.t[0] + f[1] * mouth.t[1] >= 0 ? 1 : -1, T = [mouth.t[0] * h, mouth.t[1] * h], r = [-T[1], T[0]], ahead = (px - mouth.x) * T[0] + (pz - mouth.z) * T[1], P = 3.7, list = []; let a = [px, pz], d = f;
    if (ahead < P - 0.8) { const q = [mouth.x + T[0] * P + r[0] * LANE, mouth.z + T[1] * P + r[1] * LANE], L = Math.hypot(q[0] - px, q[1] - pz); list.push(makeRun(bend(a, f, q, T, L * 0.35), { max: 7, v0 })); a = q; d = T; }
    const b = axis(mouth.hz - 4.7), e = slotPose(), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    list.push(makeRun([...bend(a, [-d[0], -d[1]], b, inDir, L * 0.42), [e[0], e[1]]], { rev: true, max: 4, acc: 3, dec: 2.6 })); return list;
  }
  function parked() { // 다 넣음 → 차고 앞에 내림
    mode = 'home'; car.g.visible = false; village.showCar(true); [st.x, st.z] = o.gar; st.yaw = homeYaw + Math.PI; unseat(); playUI('clunk'); o.onSeat(false); o.onHome();
  }
  function park() { if (on() && !shotOn && nearMouth()) run(parkRuns(x, z, yaw, Math.max(0, v)), 'park', parked); }
  function goHome() {
    if (!on() || shotOn) return;
    if (nearMouth() && Math.abs((x - mouth.x) * mouth.t[0] + (z - mouth.z) * mouth.t[1]) < 9) { park(); return; }
    const R = route(x, z, yaw, mouth.node); if (!R) return;
    const lane = joinLane(x, z, yaw, laneOf(extend(R.pts, 3.7)), R.back); run([makeRun(lane, { max: CAR.max * 0.92, v0: Math.max(0, v) })], null, () => { v = 0; park(); }); jobs.home = true;
  }
  function driveTo(px, pz) { // 누른 곳 가까운 찻길로
    if (!on() || shotOn) return false;
    const n = nearRoad(px, pz); if (!n || n.d > 9) return false;
    const R = route(x, z, yaw, nodeAt(n.x, n.z)); if (!R || R.pts.length < 3) return false;
    run([makeRun(joinLane(x, z, yaw, laneOf(R.pts), R.back), { max: CAR.max * 0.92, v0: Math.max(0, v) })], null, () => { mode = 'drive'; v = 0; }); return true;
  }
  const on = () => mode === 'drive' || mode === 'auto';
  function manual() { if (mode === 'auto' && !(shotOn === 'park')) { mode = 'drive'; jobs = []; after = null; shotOn = null; } }
  function off() { // 내리기: 멈춘 뒤 운전석 쪽으로
    if (!on() || shotOn) return;
    manual(); wantOff = true;
  }
  function getOut() {
    const c = center(), f = fwd(yaw), L = [f[1], -f[0]], s = car.half * K + 0.5, p = o.rules.nearest(c[0] + L[0] * s, c[1] + L[1] * s) || c;
    mode = 'road'; v = 0; [st.x, st.z] = p; st.yaw = yaw; unseat(); playUI('click'); o.onSeat(false);
  }
  function horn() { const n = performance.now(); if (on() && n - hornT > 500) { hornT = n; playCarHorn(); } }

  /* 직접 운전 한 걸음 */
  function drive(dt, k) {
    const gas = !wantOff && k.has('f'), brk = wantOff || k.has('b'), side = wantOff ? 0 : (k.has('l') ? 1 : 0) - (k.has('r') ? 1 : 0); // 왼쪽 = +
    if (gas) v += (v < 0 ? CAR.brake : CAR.acc * (1.15 - (0.85 * v) / CAR.max)) * dt;
    else if (brk && v > 0) { v = Math.max(0, v - CAR.brake * dt); stop = 0; }
    else if (brk && !wantOff) { stop += dt; if (stop > 0.22) v = Math.max(-CAR.back, v - 5 * dt); }
    else v -= Math.sign(v) * Math.min(Math.abs(v), (wantOff ? CAR.brake : CAR.coast) * dt);
    v = clamp(v, -CAR.back, CAR.max); brakeOn = brk && v >= 0;
    const lim = Math.min(CAR.steer, Math.atan((wb * CAR.side) / Math.max(1, v * v))); let want = side * lim;
    if (!side && v > 2) { // 핸들을 놓으면 앞쪽 길 방향으로 살짝 맞춤
      const f = fwd(yaw), n = nearRoad(x + f[0] * (wb + 1.5 + v * 0.45), z + f[1] * (wb + 1.5 + v * 0.45));
      if (n) { let a = yawOf(n.B[0] - n.A[0], n.B[1] - n.A[1]); if (Math.abs(adiff(a, yaw)) > Math.PI / 2) a += Math.PI; const e = adiff(a, yaw); if (Math.abs(e) < 0.9) want = clamp((e * wb) / (1.2 + v * 0.3), -lim, lim); }
    }
    turn += (want - turn) * (1 - Math.exp(-dt * (side ? 7 : 9)));
    const f0 = fwd(yaw), px = x, pz = z; yaw += (v / wb) * Math.tan(turn) * dt; const f = fwd(yaw); x += ((f0[0] + f[0]) / 2) * v * dt; z += ((f0[1] + f[1]) / 2) * v * dt;
    // 찻길 안으로: 앞·뒤 바퀴 자리를 길 폭 안으로 밀어 넣고 차 방향을 다시 맞춤 (갈림길 모퉁이는 1m 넉넉히)
    const F = [x + f[0] * wb, z + f[1] * wb], B = [x, z]; let hit = 0;
    for (const q of [F, B]) { const n = nearRoad(...q); if (!n) continue; const n2 = nearRoad(q[0], q[1], n.id), L = 3 - car.half * K - 0.05 + clamp((7 - (n2?.d ?? 99)) / 3, 0, 1); if (n.d > L) { const m = (n.d - L) / n.d; hit = Math.max(hit, n.d - L); q[0] += (n.x - q[0]) * m; q[1] += (n.z - q[1]) * m; } }
    if (hit) {
      yaw = yawOf(F[0] - B[0], F[1] - B[1]); const g = fwd(yaw); x = (F[0] + B[0]) / 2 - (g[0] * wb) / 2; z = (F[1] + B[1]) / 2 - (g[1] * wb) / 2;
      const real = ((x - px) * g[0] + (z - pz) * g[1]) / Math.max(dt, 1e-4), was = v; v = v > 0 ? clamp(real, 0, v) : clamp(real, v, 0);
      if (Math.abs(was - v) > 1.6 && performance.now() - bumpT > 350) { bumpT = performance.now(); playCarBump(Math.abs(was - v) / 6); nod = 0.05; } else v *= Math.exp(-dt * 0.8);
      if (gas && v < 2) { // 연석을 받고도 W를 누르면 차머리를 돌려 빠져나옴: 가까운 길 방향으로 · 정면이면 누른 핸들 쪽 · 길 끝(다리 차단기)이면 되돌아 나옴
        const n = nearRoad(...F), l = ROADS[n.id], end = [l[0], l.at(-1)].some((q) => Math.hypot(q[0] - n.x, q[1] - n.z) < 0.6) && !((nearRoad(n.x, n.z, n.id)?.d ?? 99) < 3);
        let e;
        if (end) { const a = Math.hypot(l[0][0] - n.x, l[0][1] - n.z) < 0.6 ? l[1] : l.at(-2); e = adiff(yawOf(a[0] - n.x, a[1] - n.z), yaw); if (side && Math.abs(e) > 1 && Math.sign(e) !== side) e = side * (Math.PI * 2 - Math.abs(e)); }
        else { e = adiff(yawOf(n.B[0] - n.A[0], n.B[1] - n.A[1]), yaw); if (Math.abs(e) > Math.PI / 2) e -= Math.sign(e) * Math.PI; if (side && Math.abs(e) > 1.2 && Math.sign(e) !== side) e += side * Math.PI; }
        yaw += clamp(e, -1.6 * dt, 1.6 * dt); v = Math.max(v, 0.8);
      }
    }
    if (wantOff && Math.abs(v) < 0.15) getOut();
    return gas ? 1 : 0;
  }
  /* 저절로: 줄 따라가기 (앞 → 멈춤 → 뒤) */
  function auto(dt) {
    if (rest > 0 && !v) { rest -= dt; return 0; }
    const R = jobs[0]; if (!R) { const g = after; after = null; if (shotOn !== 'park') shotOn = null; g?.(); return 0; }
    const p = R.step(dt), d = adiff(p.yaw, yaw), was = v; x = p.x; z = p.z; turn += (clamp(Math.atan((wb * d) / Math.max(0.01, Math.abs(p.v) * dt)) * Math.sign(p.v || 1), -CAR.steer, CAR.steer) - turn) * (1 - Math.exp(-dt * 8)); yaw = p.yaw; v = p.v; brakeOn = Math.abs(v) < Math.abs(was) - 0.02;
    if (shotOn === 'park' && R.rev) setK(mix(PARK_K, CAR.k, clamp(R.left / 5, 0, 1))); else if (shotOn === 'out') setK(mix(PARK_K, CAR.k, clamp((R.s - 1) / 4, 0, 1)));
    if (p.done) { const o0 = jobs.home; jobs = jobs.slice(1); jobs.home = o0; if (jobs.length) { v = 0; rest = 0.2; } }
    return Math.abs(v) > Math.abs(was) ? 0.7 : 0;
  }
  function tick(dt, keys, now) {
    if (car) { const q = village.sky.kind; car.night(q === 'night' ? 1 : q === 'dusk' ? 0.55 : 0); }
    if (!on()) { ui(); return; }
    if (mode === 'auto' && keys.size && !(shotOn === 'park') && !(shotOn === 'out' && jobs[0]?.left > 3)) manual();
    const v0 = v; let gas = 0; for (let left = Math.min(dt, 0.1); left > 1e-5 && on(); left -= 1 / 60) { const d = Math.min(left, 1 / 60); gas = mode === 'auto' ? auto(d) : drive(d, keys); }
    if (!on()) { ui(); return; }
    // 모양: 높이·기울기 · 바퀴 · 몸이 쏠림
    const f = fwd(yaw), y0 = ground(x, z), y1 = ground(x + f[0] * wb, z + f[1] * wb), e = 1 - Math.exp(-dt * 16), g = car.g;
    if (!lift) { y = (y0 + y1) / 2; tip = Math.atan2(y1 - y0, wb); lift = 1; } else { y += ((y0 + y1) / 2 - y) * e; tip += (Math.atan2(y1 - y0, wb) - tip) * e; }
    const c = center(); g.position.set(c[0], y, c[1]); g.rotation.set(tip, yaw, 0); g.scale.setScalar(K);
    spin -= (v * dt) / (car.wr * K); for (const w of car.wheels) w.m.rotation.set(spin, w.front ? turn : 0, 0);
    lean += (clamp((v * v * Math.tan(turn)) / wb, -8, 8) * 0.009 - lean) * (1 - Math.exp(-dt * 6)); nod += (clamp((v - v0) / Math.max(dt, 1e-3), -12, 8) * 0.0035 - nod) * (1 - Math.exp(-dt * 7)); // 돌 때 바깥으로 · 밟으면 앞이 들림
    car.tilt.rotation.set(nod, 0, -lean); car.tilt.position.y = Math.abs(v) > 0.5 ? Math.sin(now * 31) * 0.006 : Math.sin(now * 46) * 0.003;
    car.brake(brakeOn || Math.abs(v) < 0.1); eng?.set(Math.min(1, Math.abs(v) / CAR.max), gas);
    wheel.rotation.set(-0.42, 0, clamp(turn * 1.9, -1.1, 1.1));
    g.updateMatrixWorld(true); st.x = c[0]; st.z = c[1]; st.yaw = yaw; st.path = []; st.moving = false;
    ui();
  }
  // 캐릭터를 운전석에 (homeView가 몸 움직임을 정한 뒤 부름)
  function sit(fp) {
    const G = me.group, k = K * DRIVER_K; tv.set(foot[0], foot[1], foot[2]).applyMatrix4(car.tilt.matrixWorld); G.position.copy(tv); G.scale.setScalar(k); G.rotation.order = 'YXZ'; G.rotation.set(tip + nod, yaw, -lean); me.body.position.y = 0; me.body.rotation.set(0, 0, 0);
    eye.set(foot[0], foot[1] + 1.2 * DRIVER_K, foot[2]).applyMatrix4(car.tilt.matrixWorld); car.glass.opacity = fp ? 0.1 : 0.45;
  }
  // 차고에서 나오고 넣을 때 보는 자리: 길 건너 비스듬히 위 (차 뒤는 집 안이라)
  function shot() {
    if (!shotOn || (shotOn === 'out' && jobs[0]?.left < 4.5)) return null;
    const p = toWorld(sx - 5.2, mouth.hz + 2.6), c = center(); return { eye: [p[0], lotY + 3.7, p[1]], look: [mix(c[0], mouth.x, 0.35), y + 0.7, mix(c[1], mouth.z, 0.35)] };
  }
  // 걸어갈 때 가까이 있나 → 'home' 차고 앞 · 'road' 길가에 세운 차 · 'call' 다리 끝
  function near() {
    if (on()) return null;
    if (mode === 'road') { const c = center(); if (Math.hypot(c[0] - st.x, c[1] - st.z) < 2.8) return 'road'; }
    return Math.hypot(o.gar[0] - st.x, o.gar[1] - st.z) < 2.6 ? 'home' : Math.hypot(GATE[0] - st.x, GATE[1] - st.z) < 9 ? 'call' : null;
  }
  function ui() {
    const w = near(), u = on() ? { drive: true, kmh: Math.round(Math.abs(v) * 3.6), back: v < -0.1, auto: mode === 'auto', shot: shotOn, home: !!jobs.home } : w ? { ride: w === 'home' && mode === 'road' ? 'call' : w } : null, k = JSON.stringify(u);
    if (k !== uiKey) { uiKey = k; o.onUI(u); }
  }
  return {
    tick, ride, park, goHome, driveTo, manual, off, horn, sit, shot, eye, near,
    get on() { return on(); }, get busy() { return !!shotOn; }, get y() { return y; }, get yaw() { return yaw; }, get speed() { return Math.min(1, Math.max(0, v) / CAR.max); },
    rideNear() { const w = near(); if (w) ride(w); },
    canPark: () => on() && !shotOn && !jobs.home && nearMouth(), atGate: () => on() && !shotOn && Math.hypot(st.x - GATE[0], st.z - GATE[1]) < 9,
    leave() { if (on()) { st.yaw = yaw; unseat(); o.onSeat(false); } mode = 'home'; v = 0; if (car) car.g.visible = false; village.showCar(true); if (uiKey) { uiKey = ''; o.onUI(null); } }, // 집·광장으로 감 = 차는 차고로
    dispose() { if (on()) this.leave(); eng?.stop(); car?.dispose(); car = null; wheel.children.forEach((m) => m.geometry.dispose()); },
    debug: { get s() { return { x, z, yaw, v, turn, mode, K, y, tip, jobs: jobs.length, shotOn, foot, tall }; }, set: (p, vv = 0) => { setPose(p); v = vv; mode = 'drive'; jobs = []; shotOn = null; lift = 0; }, mouth, parkRuns: (p) => { build(); return parkRuns(...p, 0); }, get car() { return car; } },
  };
}
