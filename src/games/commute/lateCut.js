// 🎬 09시 '지각이다!' (docs/dev/cutscene.md 4-4장): 정산소 앞 → 자명종 08:59 → 허겁지겁 차로 → 끼익! 튀어나감 → 햇빛색 줄무늬 → 09시 화면. 약 2.3초, 내 화면에서만
//  · 안 끊기게(12/25): 차·캐릭터·셰이더는 걸어오는 동안 미리(prepLate) · 09시(iframe)는 줄무늬가 화면을 다 덮은 뒤에 불러옴(load) → 다 그려지면(ready) 줄무늬가 걷힘
//  · 섬 차고 출발(셔터·다리·안개, village/plazaDrive.js)과 일부러 다르게: 급한 아침·시계·미끄러짐
//  · 아무 데나 누르거나 아무 키 = 건너뛰기(바로 줄무늬 → 09시) · 빠른 매치가 잡히면 cut()
import * as THREE from 'three';
import { world } from '../../ui/state.js';
import { plazaApi } from '../../ui/plazaAddons.js';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { createEngine, playCarBump, playLate, playUI } from '../../audio.js';
import { PARK_K, rideCar } from '../village/carMesh.js';
import { createSeat } from '../village/carSeat.js';

const K = PARK_K, PAD = 0.12, EDGE = -22.85; // 주차 빌딩 바닥 높이 · 바닥판 끝(광장 쪽)
const START = [-29.4, 26.55]; // 차가 서 있던 곳 (1층, 세워 둔 두 차 사이)
const ROAD = [START, [-26, 26.55], [-22.6, 26.5], [-19, 26.3], [-16.5, 25.4], [-15.1, 23], [-14.2, 19.6], [-13, 17]]; // 화단을 폴짝 넘어 광장에 쿵 → 옆으로 미끄러지며 카메라 앞을 지나감
const AIR = [6.4, 12.6], TURN = 14.4; // 떠 있는 곳 · 가장 많이 미끄러지는 곳 (길 위 m)
const EYE = [-11.9, 1.35, 21.8], LOOK = [-25, 1.5, 26.2]; // 카메라: 화단 건너 낮은 자리
const HOP = 0.24, RUN = 0.55, GO = 1.5, WIPE = 0.3, HOLD_MAX = 6; // 놀라 폴짝 · 뛰어가기 · 튀어나가기 · 줄무늬가 화면을 다 덮는 시간 · 09시를 기다리는 끝(이보다 늦으면 그냥 걷음) (초)
const HOLD = /^(Key[WASD]|Arrow|Space|Shift|Control|Alt|Meta)/; // 걸어오던 손은 건너뛰기가 아님
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const adiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const N = 44; // 바퀴 자국 마디 수
let dust = null;
function dustTex() {
  if (dust) return dust; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64;
  const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  dust = new THREE.CanvasTexture(c); return dust;
}
const CLOCK = `<div class="lc-clock"><svg viewBox="0 0 240 210" aria-hidden="true">
<g stroke="#2b2a33" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M62 186 48 204M178 186l14 18" stroke-width="12"/>
<g class="lc-bell"><path d="M34 66a34 34 0 0 1 58-30z" fill="#ff8a3d"/><path d="M206 66a34 34 0 0 0-58-30z" fill="#ff8a3d"/></g><path class="lc-ham" d="M120 48V22" stroke-width="8"/><circle class="lc-ham" cx="120" cy="18" r="8" fill="#2b2a33"/>
<rect x="22" y="50" width="196" height="138" rx="44" fill="#fff3dc"/></g><rect x="42" y="78" width="156" height="78" rx="16" fill="#3a1713"/></svg><b>08<i>:</i>59</b></div><div class="lc-say">지각이다!</div>`;

let me = null, kit = null;
// 걸어가는 동안 미리: 차·캐릭터·먼지·바퀴 자국을 만들고 셰이더를 뒤에서 준비 (연출이 시작될 때 안 멈칫하게)
export function prepLate({ car: id, lk = 0, look }) { // lk = 강화한 모습 (carup/lookCode.js)
  const view = plazaApi.view; if (!view) return null;
  if (kit && (kit.id !== id || kit.lk !== lk || kit.view !== view)) { kit.dispose(); kit = null; }
  const c = (me ||= makeCharacter('#e0333c')), G = c.group; applyLook(c, look); c.setTag?.(null); G.traverse((o) => { if (o.isMesh) o.castShadow = false; }); if (kit) return kit;
  const car = rideCar(id, lk, world.renderer), rootG = new THREE.Group(); rootG.add(car.g, G); rootG.visible = false;
  const puffs = Array.from({ length: 22 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex(), color: 0xf1f4f8, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; rootG.add(s); return { s, t: 9, v: [0, 0, 0], k: 1 }; });
  const mark = new THREE.BufferGeometry(), mp = new Float32Array(N * 4 * 3), mi = []; for (let i = 0; i < N - 1; i++) for (const o of [0, 2]) { const q = i * 4 + o; mi.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); }
  mark.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mark.setIndex(mi); mark.setDrawRange(0, 0);
  const marks = new THREE.Mesh(mark, new THREE.MeshBasicMaterial({ color: 0x23252c, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); marks.frustumCulled = false; marks.renderOrder = 2; rootG.add(marks);
  car.night(0.35); car.brake(true); view.root.add(rootG); world.renderer.initTexture?.(dustTex());
  const ready = world.renderer.compileAsync ? world.renderer.compileAsync(rootG, world.camera, world.scene).catch(() => {}) : Promise.resolve();
  kit = { id, lk, view, car, rootG, puffs, mark, mp, marks, ready, dispose() { G.removeFromParent(); car.dispose(); mark.dispose(); marks.material.dispose(); for (const p of puffs) p.s.material.dispose(); rootG.removeFromParent(); } };
  return kit;
}
/* car = 차 id · look = 내 꾸미기 · load() = 줄무늬가 다 덮었으니 09시를 불러오라 · ready() = 09시가 다 그려졌나 · onEnd('go' | 'cut') */
export function lateCut({ car: id, lk = 0, look, load, ready, onEnd }) {
  const view = plazaApi.view, cam = world.camera, K0 = prepLate({ car: id, lk, look }), { car, rootG, puffs, mark, mp } = K0, F = view.figs.get(plazaApi.myId?.()), at = F?.disp ? [...F.disp] : [...plazaApi.pos()], yaw0 = F?.yaw ?? Math.PI / 2; kit = null;
  const c = me, G = c.group, B = c.body; G.scale.setScalar(1); B.position.y = 0; B.rotation.set(0, 0, 0); rootG.visible = true;
  const seat = createSeat(c);
  const path = new THREE.CatmullRomCurve3(ROAD.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), L = path.getLength(); path.arcLengthDivisions = 120;
  // 걸어온 곳 → 차단기 옆 → 차 옆
  const foot = [at, [-23.6, 26.5], [START[0] + 1.2, 26.5]], fl = foot.slice(1).map((p, i) => Math.hypot(p[0] - foot[i][0], p[1] - foot[i][1])), FL = fl[0] + fl[1];
  // 먼지·연기 알갱이 + 바퀴 자국 두 줄
  let pn = 0, mn = 0, ms = -9;
  const puff = (x, y, z, k = 1, vx = 0, vz = 0) => { const p = puffs[pn++ % puffs.length]; p.t = 0; p.k = k; p.v = [vx + (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.6, vz + (Math.random() - 0.5) * 1.2]; p.s.position.set(x, y, z); p.s.visible = true; };
  const el = document.createElement('div'); el.id = 'late-cut'; el.innerHTML = `${CLOCK}<div class="lc-wipe">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`;
  const hint = document.createElement('div'); hint.id = 'trip-skip'; hint.textContent = '아무 데나 누르면 건너뛰기';

  const from = { pos: cam.position.clone(), look: view.camLook(), fov: cam.fov }, aim = from.look.clone(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  const wall0 = performance.now(); let t = 0, u = -1, last = wall0, over = false, dead = false, eng = null, inCar = false, spin = 0, ph = 0, ran = false, dropped = false, wiped = 0, held = false, gone = false, dT = 0, yaw = yaw0, spd = 0, shock = 0;
  const posAt = (s) => path.getPointAt(clamp(s / L, 0, 1), v3), tan = new THREE.Vector3();
  const floor = (x) => (x < EDGE ? PAD : 0) + 0.03;
  const ears = (on) => { for (const k of ['pointerdown', 'keydown']) (on ? addEventListener : removeEventListener)(k, skip, true); if (!on) hint.remove(); };
  function end(why) { if (over) return; over = true; ears(false); onEnd(why); }
  function skip(e) { if (e.type === 'keydown' && (e.repeat || HOLD.test(e.code))) return; if (performance.now() - wall0 < 250 || e.target?.closest?.('#qm, #rm')) return; e.preventDefault?.(); e.stopPropagation?.(); hold(); }
  // 줄무늬로 덮고 → (다 덮이면) 광장은 쉬고 09시를 불러옴 → 09시가 다 그려지면 끝
  function hold() {
    if (held) return; held = true; ears(false); el.classList.add('go', 'wipe'); const wait = wiped ? Math.max(0, WIPE * 1000 - (performance.now() - wiped)) : WIPE * 1000; wiped ||= performance.now();
    setTimeout(() => { if (over || dead) return; el.classList.add('hold'); clear(); load(); const t1 = performance.now(), look = () => { if (over || dead) return; if (ready() || performance.now() - t1 > HOLD_MAX * 1000) end('go'); else setTimeout(look, 40); }; setTimeout(look, 60); }, wait);
  }
  function clear() { // 3D 치우기 + 광장 카메라 되돌리기
    if (gone) return; gone = true; eng?.stop(); seat.off(0); B.position.y = 0; B.rotation.set(0, 0, 0); seat.dispose(); K0.dispose();
    if (cam.fov !== from.fov) { cam.fov = from.fov; cam.updateProjectionMatrix(); } view.setCamOff(false); view.resetCam?.(true);
  }

  function place(s) { // 차를 길 위 s(m)에
    path.getTangentAt(clamp(s / L, 0, 1), tan); const p = posAt(s), slip = u < 0 ? 0 : 0.75 * Math.exp(-(((s - TURN) / 2.4) ** 2)), up = u < 0 ? 0 : clamp((s - AIR[0]) / (AIR[1] - AIR[0]), 0, 1), y0 = Math.atan2(-tan.x, -tan.z), y = y0 + slip, f = [-Math.sin(y), -Math.cos(y)], wb = car.axle * K;
    const h0 = floor(p.x - f[0] * wb), h1 = floor(p.x + f[0] * wb), g = car.g; g.position.set(p.x, (up ? (1 - up) * PAD + 0.03 + 1.05 * Math.sin(up * Math.PI) : (h0 + h1) / 2), p.z); g.rotation.set(up > 0 && up < 1 ? 0.26 * Math.cos(up * Math.PI) : Math.atan2(h1 - h0, wb * 2), y, 0); g.scale.setScalar(K);
    for (const w of car.wheels) w.m.rotation.set(spin, w.front ? clamp(-slip * 1.1, -0.6, 0.6) : 0, 0);
    const squat = u < 0 ? 0 : 0.07 * Math.exp(-u * 5), dip = up >= 1 ? 0.09 * Math.exp(-(s - AIR[1]) * 0.9) : 0; car.tilt.rotation.set(squat, 0, slip * 0.16); car.tilt.position.y = u < 0 && inCar ? Math.sin(t * 60) * 0.012 : -dip; g.updateMatrixWorld(true);
    if (inCar) { seat.steer(-slip * 0.8); seat.place(g.rotation.x, y, -slip * 0.16, null); }
    return { p, y, slip, f, wb, up };
  }
  function runner(dt) { // 폴짝 → 허겁지겁
    if (inCar) return; const r = clamp((t - HOP) / RUN, 0, 1);
    if (r >= 1) { inCar = true; car.doors(false); B.position.y = 0; B.rotation.set(0, 0, 0); seat.on(car, 0); playUI('clunk'); eng = createEngine(1.2); return; }
    const d = FL * r, i = d > fl[0] ? 1 : 0, k = (d - (i ? fl[0] : 0)) / (fl[i] || 1), a = foot[i], b = foot[i + 1], x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
    yaw += adiff(r > 0 ? Math.atan2(a[0] - b[0], a[1] - b[1]) : yaw0, yaw) * (1 - Math.exp(-dt * 18)); G.position.set(x, x < EDGE ? PAD : 0, z); G.rotation.set(0, yaw, 0); ph += dt * 30;
    if (r <= 0) { const h = clamp(t / HOP, 0, 1); B.position.y = 0.42 * Math.sin(h * Math.PI); B.rotation.set(0.16 * Math.sin(h * Math.PI), 0, 0); } else {
      B.position.y = Math.abs(Math.sin(ph)) * 0.11; B.rotation.set(-0.36, 0, Math.sin(ph) * 0.09); dT += dt; if (dT > 0.05) { dT = 0; puff(x, 0.15, z, 0.45); } }
  }
  function frame() {
    if (dead || over || gone) return; const now = performance.now(), dt = Math.min(0.06, (now - last) / 1000); last = now; t += dt; // 멈칫해도 건너뛰지 않고 이어서
    runner(dt);
    if (u < 0 && inCar && t > HOP + RUN + 0.08) { u = 0; el.classList.add('go'); playLate('skid'); }
    let s = 0, P;
    if (u >= 0) {
      u += dt; const D = GO, k = clamp(u / D, 0, 1), s1 = L * Math.pow(k, 1.3); spd = (L * 1.3 * Math.pow(k, 0.3)) / D; spin -= (Math.max(spd, 9 * (1 - k * 3)) * dt) / (car.wr * K); s = s1;
      if (!dropped && s > AIR[1]) { dropped = true; shock = 1; playCarBump(1); playLate('skid'); const p = posAt(s); for (let i = 0; i < 9; i++) puff(p.x + Math.cos(i * 0.7) * 0.7, 0.15, p.z + Math.sin(i * 0.7) * 0.7, 1.1, Math.cos(i * 0.7) * 2.6, Math.sin(i * 0.7) * 2.6); }
      if (!wiped && u > D - WIPE) { wiped = now; el.classList.add('wipe'); }
      if (k >= 1) hold();
    }
    car.live(dt, u < 0 ? 0 : spd); P = place(s); eng?.set(u < 0 ? 0.12 : clamp(spd / 16, 0.3, 1), u < 0 ? 0.4 : 1); car.night(0.35); car.brake(u < 0);
    if (u >= 0 && (u < 0.3 || (P.up >= 1 && P.slip > 0.12))) { // 연기 · 바퀴 자국 (뒷바퀴)
      dT += dt; const bx = P.p.x - P.f[0] * P.wb, bz = P.p.z - P.f[1] * P.wb, rx = -P.f[1] * 0.45, rz = P.f[0] * 0.45, y = floor(bx) + 0.012;
      if (dT > 0.035) { dT = 0; for (const e of [-1, 1]) puff(bx + rx * e, 0.22 + floor(bx), bz + rz * e, 1, -P.f[0] * 1.6, -P.f[1] * 1.6); }
      if (P.up >= 1 && mn < N && s - ms > 0.2) { ms = s; const w = 0.055; [-1, 1].forEach((e, i) => { const X = bx + rx * e, Z = bz + rz * e, nx = (rx / 0.45) * w, nz = (rz / 0.45) * w, o = (mn * 4 + i * 2) * 3; mp.set([X - nx, y, Z - nz, X + nx, y, Z + nz], o); }); mn++; mark.attributes.position.needsUpdate = true; mark.setDrawRange(0, Math.max(0, mn - 1) * 12); }
    }
    for (const p of puffs) { if (!p.s.visible) continue; p.t += dt; const a = p.t / 0.55; if (a >= 1) { p.s.visible = false; continue; } p.s.position.x += p.v[0] * dt; p.s.position.y += p.v[1] * dt; p.s.position.z += p.v[2] * dt; p.s.scale.setScalar((0.35 + 1.15 * a) * p.k); p.s.material.opacity = 0.75 * (1 - a) * (1 - a); }
    // 카메라: 보던 자리 → 입구 맞은편 → 튀어나온 차를 따라 휙
    const e = ss(t / 0.62), f = u < 0 ? 0 : ss(s / 5); v3.set(...LOOK); if (f) { v4.set(P.p.x, 0.75 + (car.g.position.y - 0.1) * 0.6, P.p.z); v3.lerp(v4, f); } v4.lerpVectors(from.look, v3, e); if (f) aim.lerp(v4, 1 - Math.exp(-dt * 26)); else aim.copy(v4);
    cam.position.set(...EYE); const j = u < 0 ? 0 : 0.02 * clamp(spd / 14, 0, 1) + 0.12 * shock; shock *= Math.exp(-dt * 9); cam.position.lerpVectors(from.pos, cam.position, e); cam.position.x += Math.sin(t * 71) * j; cam.position.y += Math.sin(t * 93) * j; cam.lookAt(aim);
    const base = clamp((2 * Math.atan(Math.tan(0.4) / cam.aspect) * 180) / Math.PI, 41, 74), fov = from.fov + (base + 9 * (u < 0 ? 0 : ss(spd / 16)) - from.fov) * e; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  place(0); G.position.set(at[0], 0, at[1]); G.rotation.set(0, yaw0, 0);
  car.doors(true); view.setCamOff(true); document.body.append(el, hint); ears(true); playLate('alarm');
  return {
    frame, get t() { return t; }, get u() { return u; }, get held() { return held; }, cut() { end('cut'); },
    dispose(now = false) { // now = 바로 치움(빠른 매치로 끊김) · 아니면 줄무늬가 옆으로 걷히며 09시가 나타남
      if (dead) return; dead = true; if (!over) { over = true; ears(false); }
      clear(); if (now) el.remove(); else { el.classList.add('out'); setTimeout(() => el.remove(), 620); }
    },
  };
}
