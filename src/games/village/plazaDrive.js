// 🚗 광장에서 차 타고 마을로 떠나기 · 돌아오기 (docs/dev/village.md 26장 2단계) — 정해진 길을 저절로 달리는 짧은 장면, 내 화면에서만
//  떠남: 섬 차고(셔터 올라감) → 돌아서 다리 입구 → 차단기 올라감 → 다리 위 → onEnd('gone') → 부른 쪽(plazaHome.js)이 눈보라로 덮음
//  돌아옴: 다리 위(눈보라가 걷히면 go()) → 섬 → 차고에 넣음 → onEnd('home') → 광장 걷기로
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
import { CROSS, createHaze, buildTunnel, snapCar } from './crossing.js';

const K = PARK_K, G = ISLAND_BUILDINGS.garage, Z = FAR_ROAD.z, GATE_X = ISLAND.x0 + 0.4;
const [IN_X, IN_Z] = toWorld(G, -0.3, 0.35), DOOR_X = toWorld(G, 0, 2.2)[0], TURN_X = -52.2; // 차고 안 차 자리 · 셔터 · 돌아 나가는 자리
export const HOME_SPOT = { p: [-50.7, 1.5], yaw: -Math.PI / 2 + 0.32 }; // 돌아온 뒤 내가 서는 곳 (차고 앞 돌길, 광장 쪽을 봄)
const FAST = { out: 8.5, in: 8 }, FAR_X = CROSS ? { out: -108, in: -86 } : { out: -100, in: -76 }, GONE_X = CROSS ? -83 : GATE_X - 3.5; // 빠르기 m/초 · 떠날 때 달리는 끝(그 전에 눈보라가 덮음) · 돌아올 때 나타나는 곳
const EYE = [-46.6, 3.1, -0.9]; // 차고 앞을 보는 자리 (길 건너)
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 🚇 시안(?cross=tunnel): 다리 위 돌 터널 — 광장 장면에 한 번 세워 둠
let tube = null;
export function plazaTunnel(root) { if (CROSS !== 'tunnel' || tube) return; tube = buildTunnel(Array.from({ length: 26 }, (_, i) => farBridgeAt(-68.5 - i * 1.7)), 2, 4.2); root.add(tube); }
let me = null; // 운전하는 나 (광장 캐릭터는 숨김, 한 번 만들어 계속 씀)
export function plazaTrip({ way, id, look, onEnd }) {
  const out = way === 'out', view = plazaApi.view, cam = world.camera, car = rideCar(id), wb = car.axle * 2 * K, seat = createSeat(me ||= makeCharacter('#e0333c'));
  applyLook(me, look); me.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); me.setTag?.(null);
  view.root.add(car.g, me.group); seat.on(car); plazaTunnel(view.root); const haze = createHaze(world.scene);
  // 뒷바퀴 자리 길: 차고 안 ↔ 앞으로 나와 반 바퀴 ↔ 다리
  const deck = []; for (let x = TURN_X - 2; x > FAR_X[way]; x -= 2) deck.push([x, farBridgeAt(x)[2]]);
  const pts = out ? [[IN_X - wb / 2, IN_Z], [TURN_X - 1, IN_Z], ...bend([TURN_X, IN_Z], [1, 0], [TURN_X, Z], [-1, 0], 3.6), ...deck]
    : [...deck.reverse(), ...bend([TURN_X, Z], [1, 0], [TURN_X, IN_Z], [-1, 0], 3.6), [IN_X + wb / 2, IN_Z]];
  const run = makeRun(pts, { max: FAST[way], v0: out ? 0 : 7, vEnd: out ? FAST.out : 0, side: 6.8, acc: 5, dec: 6 });
  const hud = document.createElement('div'); hud.id = 'trip-skip'; hud.textContent = '아무 데나 누르면 건너뛰기';
  let p = run.at(0), v = 0, y = 0, tip = 0, spin = 0, lean = 0, turn = 0, gate = out ? 0 : 1, shut = out ? 0 : 1, t = 0, last = 0, eng = null, going = false, over = false, dead = false;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), from = { pos: cam.position.clone(), look: view.camLook(), fov: cam.fov }, v3 = new THREE.Vector3();
  const ground = (x) => (x < GATE_X ? farBridgeAt(x)[1] : 0.05) + (x > IN_X - 3 && Math.abs(p.z - IN_Z) < 1 ? 0.13 * ss((DOOR_X + 0.4 - x) / 0.5) : 0);
  function end(why) { if (over) return; over = true; hud.remove(); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); onEnd(why); }
  const HOLD = /^(Key[WASD]|Arrow|Space|Shift|Control|Alt|Meta)/; // 몰고 오던 손: 운전 키와 누르고 있던 키는 건너뛰기가 아님
  function skip(e) { if (e.type === 'keydown' && (e.repeat || HOLD.test(e.code))) return; if (t < 0.4 || e.target?.closest?.('#qm, #rm')) return; e.preventDefault?.(); e.stopPropagation?.(); end(out ? 'gone' : 'home'); }
  function pose() {
    const f = fwd(p.yaw), x1 = p.x + f[0] * wb, y0 = ground(p.x), y1 = ground(x1); y = (y0 + y1) / 2; tip = Math.atan2(y1 - y0, wb);
    const g = car.g; g.position.set(p.x + (f[0] * wb) / 2, y, p.z + (f[1] * wb) / 2); g.rotation.set(tip, p.yaw, 0); g.scale.setScalar(K);
    for (const w of car.wheels) w.m.rotation.set(spin, w.front ? turn : 0, 0);
    car.tilt.rotation.set(0, 0, -lean); car.tilt.position.y = Math.sin(t * 31) * 0.005; seat.steer(turn); g.updateMatrixWorld(true); seat.place(tip, p.yaw, lean, false);
  }
  function shoot(dt, first) { // 카메라: 떠날 땐 길 건너 → 차 뒤(길 옆 가로등이 앞을 가리지 않게 조금 북쪽으로) · 돌아올 땐 차 뒤 → 길 건너
    const f = fwd(p.yaw), D = 6.4, c = car.g.position;
    const w = out ? ss((TURN_X - p.x) / 5) * (f[0] < 0 && p.z > 1.5 ? 1 : 0) : 1 - ss((p.x + 60) / 5 + (f[0] < 0.6 && p.x > -58 ? 1 : 0));
    v3.set(EYE[0] + (c.x - f[0] * D - EYE[0]) * w, EYE[1] + (y + 2.7 - EYE[1]) * w, EYE[2] + (c.z - f[1] * D - 1.5 * ss((c.x - f[0] * D + 53) / 4) - EYE[2]) * w + (out ? 0 : 3 * Math.sin(w * Math.PI)));
    const k = first ? 1 : 1 - Math.exp(-dt * (out ? 6 : 3.6)); eye.lerp(v3, k); aim.lerp(v3.set(c.x + f[0] * 2.2 * w, y + 0.9 + 0.3 * w, c.z + f[1] * 2.2 * w), first ? 1 : 1 - Math.exp(-dt * 9));
    const e = out ? ss(t / 0.75) : 1; cam.position.lerpVectors(from.pos, eye, e); cam.lookAt(v3.lerpVectors(from.look, aim, e));
    const fov = clamp((2 * Math.atan(Math.tan(0.4) / cam.aspect) * 180) / Math.PI, 55, 80), q = from.fov + (fov - from.fov) * e; if (Math.abs(cam.fov - q) > 0.01) { cam.fov = q; cam.updateProjectionMatrix(); }
  }
  function frame() {
    if (dead) return;
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (last || now)); last = now;
    if (going) t += dt;
    const roll = going && t > (out ? 0.55 : 0); // 떠날 땐 셔터가 먼저 올라감
    for (let left = roll ? dt : 0; left > 1e-5; left -= 1 / 60) { const d = Math.min(left, 1 / 60), q = run.step(d), dy = adiff(q.yaw, p.yaw); if (q.v > 0.05) turn += (clamp(Math.atan((wb * dy) / (q.v * d)), -0.66, 0.66) - turn) * (1 - Math.exp(-d * 9)); p = q; v = q.v; spin -= (v * d) / (car.wr * K); }
    lean += (clamp((v * v * Math.tan(turn)) / wb, -8, 8) * 0.009 - lean) * (1 - Math.exp(-dt * 6));
    const up = out ? p.x < TURN_X + 3 && p.z > IN_Z + 1.5 : p.x < GATE_X + 4, open = p.x > IN_X - 3 && Math.abs(p.z - IN_Z) < 1.6 && !over; // 🚧 차단기 · 셔터
    gate = clamp(gate + (up ? dt / 0.75 : -dt / 0.8), 0, 1); farGate.set(gate); shut = clamp(shut + (open || !out ? dt / 0.5 : -dt / 0.7), 0, 1); if (islandGarage.shutter) islandGarage.shutter.position.y = 0.5 * ss(shut);
    car.night(farGate.night.value); car.brake(!out && p.x > -58 && v < 5); eng?.set(Math.min(1, v / 12), roll && out ? 0.5 : 0);
    pose(); shoot(dt, !eye.lengthSq()); haze?.set(ss((-61 - p.x) / 22), farGate.night.value);
    if (run.left < 0.05 || (out && p.x < GONE_X)) end(out ? 'gone' : 'home');
  }
  p = { ...p, yaw: out ? -Math.PI / 2 : run.at(0).yaw }; pose(); // 준비: 그림(셰이더)을 미리 데워 둠
  if (out) { car.g.visible = me.group.visible = false; world.renderer?.compileAsync?.(view.root, cam, world.scene).catch(() => {}); }
  return {
    frame: () => { if (going || !out) frame(); },
    go() {
      if (going || dead) return; going = true; last = 0; car.g.visible = me.group.visible = true;
      if (islandGarage.car) islandGarage.car.visible = false; eng = createEngine(); if (out) playUI('clunk');
      from.pos.copy(cam.position); from.look.copy(view.camLook()); from.fov = cam.fov; view.setCamOff(true);
      document.body.append(hud); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    },
    hold() { view.setCamOff(true); if (islandGarage.car) islandGarage.car.visible = false; }, // 돌아올 때 눈보라 뒤에서 첫 자리에 세워 둠
    get going() { return going; }, snap() { const c = snapCar(world.renderer, world.scene, cam, [car.g, me.group]); world.renderer.render(world.scene, cam); return c; }, // 찍은 뒤 원래 장면을 바로 다시 그림 (번쩍임 방지)
    get night() { return farGate.night.value; },
    cut() { end('cut'); },
    // 치우고 광장 카메라로 (blend = 지금 자리에서 부드럽게 넘어감)
    dispose(blend) {
      if (dead) return; dead = true; if (!over) { over = true; hud.remove(); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); }
      eng?.stop(); haze?.dispose(); seat.off(0); seat.dispose(); me.group.removeFromParent(); car.dispose(); farGate.set(0);
      if (islandGarage.shutter) islandGarage.shutter.position.y = 0; if (islandGarage.car) islandGarage.car.visible = true;
      if (blend) view.blendFrom(cam.position, aim, cam.fov, 0.9); view.setCamOff(false);
    },
  };
}
