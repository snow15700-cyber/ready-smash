// 🚗 광장에서 차 타고 마을로 떠나기 · 돌아오기 (docs/dev/village.md 26장 2단계) — 정해진 길을 저절로 달리는 짧은 장면, 내 화면에서만
//  떠남: 섬 차고(셔터 올라감) → 돌아서 다리 입구 → 차단기 올라감 → 다리 위 → 안개(crossing.js)가 다 짙어지면 onEnd('gone') → 부른 쪽(plazaHome.js)이 막으로 덮음 (건너뛰면 'skip')
//  돌아옴: 다리 위(안개가 걷히면 go()) → 섬 → 차고에 넣음 → 차 옆으로 내려 셔터 밖으로 걸어 나옴 → onEnd('home') → 그 자리에서 광장 걷기로
//  아무 데나 누르거나 아무 키 = 건너뛰기 · 빠른 매치 등이 화면을 가져가면 cut()
import * as THREE from 'three';
import { world } from '../../ui/state.js';
import { plazaApi } from '../../ui/plazaAddons.js';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { ISLAND, ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';
import { islandGarage } from '../../campusIsland.js';
import { createEngine, playUI } from '../../audio.js';
import { FAR_ROAD, farBridgeAt, farGate } from './farVillage.js';
import { PARK_K, rideCar } from './carMesh.js';
import { createSeat } from './carSeat.js';
import { adiff, bend, fwd, makeRun } from './roadNet.js';
import { CROSS, SHAPE, MIST_IN, MIST_OUT, camPull, createHaze, crossCam, onNextDraw, snapCar } from './crossing.js';

const K = PARK_K, G = ISLAND_BUILDINGS.garage, Z = FAR_ROAD.z, GATE_X = ISLAND.x0 + 0.4;
const [IN_X, IN_Z] = toWorld(G, -0.3, 0.35), DOOR_X = toWorld(G, 0, 2.2)[0], TURN_X = -52.2; // 차고 안 차 자리 · 셔터 · 돌아 나가는 자리
const OUT_PATH = [[IN_X - 0.1, IN_Z - 1.2], [DOOR_X + 0.1, IN_Z - 1.1], [DOOR_X + 1.3, IN_Z - 0.5], [DOOR_X + 2.9, IN_Z + 2.3]]; // 내려서 걷는 길: 차 옆(넓은 쪽) → 셔터 → 차고 앞 → 비켜난 곳 (차고를 등지면 광장 카메라가 지붕에 묻힘)
// 돌아온 뒤 서는 곳 = 걸어 나온 끝 (광장 쪽을 봄). s = 차에서 앉았던 자리 (0 운전석, 1~ 친구 → 서로 안 겹치게 옆으로)
const ASIDE = [[0, 0], [1.3, 0.5], [0.1, 1.4], [1.5, 1.9], [0.4, 2.8]], NEXT = 0.35; // NEXT = 앞사람 다음에 내리는 틈(초)
export const homeSpot = (s = 0) => { const a = ASIDE[s] || ASIDE[4]; return { p: [OUT_PATH[3][0] + a[0], OUT_PATH[3][1] + a[1]], yaw: -1.05 }; };
const HOP = 0.38, WALK = 4.2; // 내리는 시간 · 걷는 빠르기
let shutNo = 0; // 셔터 내리는 중 (새로 출발하면 그만둠)
const FAST = CROSS ? { out: 11, in: 11 } : { out: 8.5, in: 8 }, FAR_X = CROSS ? { out: -100, in: -73 } : { out: -100, in: -76 }, MIST_X = -57; // MIST_X = 여기부터 안개가 짙어짐 · 빠르기 m/초 · 떠날 때 달리는 끝(그 전에 막이 덮음) · 돌아올 때 나타나는 곳
const EYE = [-46.6, 3.1, -0.9]; // 차고 앞을 보는 자리 (길 건너)
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let me = null; const extras = []; // 나 · 👥 같이 탄 친구들 (광장 캐릭터는 숨김, 한 번 만들어 계속 씀)
// seat = 내 자리 (0 = 내가 운전) · pals = 같이 탄 사람 [{ look, s: 자리 }] (26-13의 4-2: 저마다 자기 화면에서 같은 장면)
export function plazaTrip({ way, id, look, seat: mySeat = 0, pals = [], onEnd }) {
  shutNo++; const out = way === 'out', view = plazaApi.view, cam = world.camera, car = rideCar(id), wb = car.axle * 2 * K;
  const cast = [{ c: (me ||= makeCharacter('#e0333c')), look, s: mySeat }, ...pals.filter((q) => q.s !== mySeat && q.s <= car.seats).map((q, i) => ({ c: (extras[i] ||= makeCharacter('#3c7be0')), look: q.look || {}, s: q.s }))];
  view.root.add(car.g); for (const q of cast) { applyLook(q.c, q.look); q.c.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); q.c.setTag?.(null); view.root.add(q.c.group); q.S = createSeat(q.c); q.S.on(car, q.s); q.foot = null; }
  const groups = [car.g, ...cast.map((q) => q.c.group)], show = (on) => { for (const g of groups) g.visible = on; };
  const haze = CROSS ? createHaze(world.scene, SHAPE.plaza, [-1, 0, -GATE_X], () => groups) : null; let mist = out ? 0 : 1;
  // 뒷바퀴 자리 길: 차고 안 ↔ 앞으로 나와 반 바퀴 ↔ 다리
  const deck = []; for (let x = TURN_X - 2; x > FAR_X[way]; x -= 2) deck.push([x, farBridgeAt(x)[2] + (CROSS ? (out ? 1 : -1) * SHAPE.plaza[0] * ss((-59 - x) / 7) : 0)]); // 다리에선 오른쪽 차선으로 (중앙선을 밟지 않게)
  const pts = out ? [[IN_X - wb / 2, IN_Z], [TURN_X - 1, IN_Z], ...bend([TURN_X, IN_Z], [1, 0], [TURN_X, Z], [-1, 0], 3.6), ...deck]
    : [...deck.reverse(), ...bend([TURN_X, Z], [1, 0], [TURN_X, IN_Z], [-1, 0], 3.6), [IN_X + wb / 2, IN_Z]];
  const run = makeRun(pts, { max: FAST[way], v0: out ? 0 : CROSS ? 10 : 7, vEnd: out ? FAST.out : 0, side: CROSS ? 9 : 6.8, acc: CROSS ? 8 : 5, dec: CROSS ? 9 : 6 });
  const hud = document.createElement('div'); hud.id = 'trip-skip'; hud.textContent = '아무 데나 누르면 건너뛰기';
  let p = run.at(0), v = 0, y = 0, tip = 0, spin = 0, lean = 0, turn = 0, gate = out ? 0 : 1, shut = out ? 0 : 1, t = 0, last = 0, eng = null, going = false, over = false, dead = false;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), from = { pos: cam.position.clone(), look: view.camLook(), fov: cam.fov }, v3 = new THREE.Vector3();
  const ground = (x) => (x < GATE_X ? farBridgeAt(x)[1] : 0.05) + (x > IN_X - 3 && Math.abs(p.z - IN_Z) < 1 ? 0.13 * ss((DOOR_X + 0.4 - x) / 0.5) : 0);
  function end(why) { if (over) return; over = true; hud.remove(); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); onEnd(why); }
  const HOLD = /^(Key[WASD]|Arrow|Space|Shift|Control|Alt|Meta)/; // 몰고 오던 손: 운전 키와 누르고 있던 키는 건너뛰기가 아님
  function skip(e) { if (e.type === 'keydown' && (e.repeat || HOLD.test(e.code))) return; if (t < 0.4 || e.target?.closest?.('#qm, #rm')) return; e.preventDefault?.(); e.stopPropagation?.(); end(out ? (CROSS ? 'skip' : 'gone') : 'home'); }
  function pose() {
    const f = fwd(p.yaw), x1 = p.x + f[0] * wb, y0 = ground(p.x), y1 = ground(x1); y = (y0 + y1) / 2; tip = Math.atan2(y1 - y0, wb);
    const g = car.g; g.position.set(p.x + (f[0] * wb) / 2, y, p.z + (f[1] * wb) / 2); g.rotation.set(tip, p.yaw, 0); g.scale.setScalar(K);
    for (const w of car.wheels) w.m.rotation.set(spin, w.front ? turn : 0, 0);
    car.tilt.rotation.set(0, 0, -lean); car.tilt.position.y = Math.sin(t * 31) * 0.005; g.updateMatrixWorld(true); for (const q of cast) { if (q.foot) continue; if (!q.s) q.S.steer(turn); q.S.place(tip, p.yaw, lean, q === cast[0] ? false : null); }
  }
  function shoot(dt, first, who = null) { // 카메라: 떠날 땐 길 건너 → 차 뒤(길 옆 가로등이 앞을 가리지 않게 조금 북쪽으로) · 돌아올 땐 차 뒤 → 길 건너
    const f = fwd(p.yaw), D = 6.4, c = car.g.position;
    const w = out ? ss((TURN_X - p.x) / 5) * (f[0] < 0 && p.z > 1.5 ? 1 : 0) : 1 - ss((p.x + 60) / 5 + (f[0] < 0.6 && p.x > -58 ? 1 : 0));
    v3.set(EYE[0] + (c.x - f[0] * D - EYE[0]) * w, EYE[1] + (y + 2.7 - EYE[1]) * w, EYE[2] + (c.z - f[1] * D - 1.5 * ss((c.x - f[0] * D + 53) / 4) - EYE[2]) * w + (out ? 0 : 3 * Math.sin(w * Math.PI)));
    const k = first ? 1 : 1 - Math.exp(-dt * (out ? 6 : 3.6)); eye.lerp(v3, k); aim.lerp(who ? v3.set(who.x, who.y + 0.9, who.z) : v3.set(c.x + f[0] * 2.2 * w, y + 0.9 + 0.3 * w, c.z + f[1] * 2.2 * w), first ? 1 : 1 - Math.exp(-dt * (who ? 5 : 9)));
    const e = out ? ss(t / 0.75) : 1; cam.position.lerpVectors(from.pos, eye, e); cam.lookAt(v3.lerpVectors(from.look, aim, e));
    const fov = clamp((2 * Math.atan(Math.tan(0.4) / cam.aspect) * 180) / Math.PI, 55, 80), q = from.fov + (fov - from.fov) * e; if (Math.abs(cam.fov - q) > 0.01) { cam.fov = q; cam.updateProjectionMatrix(); }
  }
  let out0 = -1; // 🚶 내려서 걸어 나오기 (운전석부터 차례로) · 멈춘 뒤 지난 초
  function walkOut(dt) {
    if (out0 < 0) { out0 = 0; eng?.stop(); eng = null; car.brake(false); } else out0 += dt;
    let left = 0; for (const q of cast) if (out0 < q.s * NEXT || !stepOut(q, dt)) left++;
    shoot(dt, false, cast[0].c.group.position); if (!left) end('home');
  }
  function stepOut(q, dt) { // → 다 걸어 나왔나
    const G = q.c.group, B = q.c.body, PATH = [...OUT_PATH.slice(0, 3), homeSpot(q.s).p]; let foot = q.foot;
    if (!foot) { const a = G.position.clone(), s = G.scale.x; q.S.off(-Math.PI / 2); foot = q.foot = { a, s, t: 0, d: 0, ph: 0, yaw: -Math.PI / 2 }; playUI('clunk'); }
    foot.t += dt; const h = clamp(foot.t / HOP, 0, 1), e = ss(h);
    if (h >= 1) foot.d += WALK * dt; let i = 0, d = foot.d; const len = (j) => Math.hypot(PATH[j + 1][0] - PATH[j][0], PATH[j + 1][1] - PATH[j][1]); while (i < 2 && d > len(i)) d -= len(i++); const L = len(i), k = Math.min(1, d / L), P = PATH[i], Q = PATH[i + 1], x = P[0] + (Q[0] - P[0]) * k, z = P[1] + (Q[1] - P[1]) * k, done = i === 2 && d >= L, w = h >= 1 && !done ? 1 : 0, y0 = 0.05 + 0.13 * ss((DOOR_X + 0.4 - x) / 0.5);
    foot.ph += dt * 11 * w; const want = i === 2 && L - d < 1.1 ? homeSpot().yaw : w ? Math.atan2(-(Q[0] - P[0]), -(Q[1] - P[1])) : -Math.PI / 2; foot.yaw += adiff(want, foot.yaw) * (1 - Math.exp(-dt * 12)); // 끝에선 광장 쪽으로 돌아섬
    G.scale.setScalar(foot.s + (1 - foot.s) * e); G.position.set(foot.a.x + (x - foot.a.x) * e, foot.a.y + (y0 - foot.a.y) * e + 0.35 * Math.sin(h * Math.PI), foot.a.z + (z - foot.a.z) * e); G.rotation.set(0, foot.yaw, 0);
    B.position.y = w * Math.abs(Math.sin(foot.ph)) * 0.07; B.rotation.set(-0.13 * w, 0, w * Math.sin(foot.ph) * 0.05); return done;
  }
  function frame() {
    if (dead) return;
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (last || now)); last = now;
    if (going) t += dt;
    const roll = going && t > (out ? (CROSS ? 0.4 : 0.55) : 0); // 떠날 땐 셔터가 먼저 올라감
    for (let left = roll ? dt : 0; left > 1e-5; left -= 1 / 60) { const d = Math.min(left, 1 / 60), q = run.step(d), dy = adiff(q.yaw, p.yaw); if (q.v > 0.05) turn += (clamp(Math.atan((wb * dy) / (q.v * d)), -0.66, 0.66) - turn) * (1 - Math.exp(-d * 9)); p = q; v = q.v; spin -= (v * d) / (car.wr * K); }
    if (!out && run.left < 0.05) { walkOut(dt); return; }
    lean += (clamp((v * v * Math.tan(turn)) / wb, -8, 8) * 0.009 - lean) * (1 - Math.exp(-dt * 6));
    const up = out ? p.x < TURN_X + 3 && p.z > IN_Z + 1.5 : p.x < GATE_X + 4, open = p.x > IN_X - 3 && Math.abs(p.z - IN_Z) < 1.6 && !over; // 🚧 차단기 · 셔터
    gate = clamp(gate + (up ? dt / 0.75 : -dt / 0.8), 0, 1); farGate.set(gate); shut = clamp(shut + (open || !out ? dt / 0.5 : -dt / 0.7), 0, 1); if (islandGarage.shutter) islandGarage.shutter.position.y = 0.5 * ss(shut);
    car.night(farGate.night.value); car.brake(!out && p.x > -58 && v < 5); eng?.set(Math.min(1, v / 12), roll && out ? 0.5 : 0);
    pose(); shoot(dt, !eye.lengthSq()); if (haze) { mist = clamp(mist + (out ? (p.x < MIST_X ? dt / MIST_IN : 0) : going ? -dt / MIST_OUT : 0), 0, 1); haze.set(mist, farGate.night.value); crossCam(cam, car.g, camPull(mist)); }
    if ((out && run.left < 0.05) || (out && (haze ? mist >= 1 : p.x < GATE_X - 3.5))) end(out ? 'gone' : 'home');
  }
  p = { ...p, yaw: out ? -Math.PI / 2 : run.at(0).yaw }; pose(); // 준비: 그림(셰이더)을 미리 데워 둠
  if (out) { show(false); world.renderer?.compileAsync?.(view.root, cam, world.scene).catch(() => {}); }
  return {
    frame: () => { if (going || !out) frame(); },
    go() {
      if (going || dead) return; going = true; last = 0; show(true);
      if (islandGarage.car) islandGarage.car.visible = false; eng = createEngine(); if (out) playUI('clunk');
      from.pos.copy(cam.position); from.look.copy(view.camLook()); from.fov = cam.fov; view.setCamOff(true);
      document.body.append(hud); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    },
    hold() { view.setCamOff(true); if (islandGarage.car) islandGarage.car.visible = false; }, // 돌아올 때 눈보라 뒤에서 첫 자리에 세워 둠
    get going() { return going; }, snap: () => snapCar(world.renderer, world.scene, cam, groups, (grab) => onNextDraw(world.renderer, world.scene, cam, grab)),
    get night() { return farGate.night.value; },
    cut() { end('cut'); },
    // 치우고 광장 카메라로 (blend = 지금 자리에서 부드럽게 넘어감)
    dispose(blend) {
      if (dead) return; dead = true; if (!over) { over = true; hud.remove(); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); }
      eng?.stop(); haze?.dispose(); for (const q of cast) { if (!q.foot) q.S.off(0); q.c.body.position.y = 0; q.c.body.rotation.set(0, 0, 0); q.S.dispose(); q.c.group.removeFromParent(); } car.dispose(); farGate.set(0);
      const S = islandGarage.shutter, no = ++shutNo; if (S) { if (out0 < 0) S.position.y = 0; else { let k = shut, l = performance.now(); const down = (n) => { if (no !== shutNo) return; k = Math.max(0, k - (n - l) / 700); l = n; S.position.y = 0.5 * ss(k); if (k > 0) requestAnimationFrame(down); }; requestAnimationFrame(down); } } // 걸어 나온 뒤엔 셔터가 스르륵 내려감
      if (islandGarage.car) islandGarage.car.visible = true;
      if (blend) view.blendFrom(cam.position, aim, cam.fov, 0.9); view.setCamOff(false);
    },
  };
}
