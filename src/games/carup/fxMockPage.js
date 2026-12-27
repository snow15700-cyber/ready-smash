// ❄️ 달릴 때 효과 '지금 vs 바꾼 것' (/carfx-mock.html, docs/dev/carup.md 3-3) — 진짜 겨울 마을 길을 진짜 게임 코드로 같은 순간에 달림. 게임과 연결 없음
//  주소: ?lv=4|6|7|9|10|11|12|13 · &car=roadster|suv|light|drift|time · &time=day|dusk|night · &view=back|side|front · &slow=1 · &d=1(찌그러짐) · &shot=1(단추 숨김)
import * as THREE from 'three';
import { buildWinterVillage, snowfall } from '../village/build.js';
import { makeSky } from '../village/sky.js';
import { createPose } from '../village/carPose.js';
import { createCarFx } from '../village/carFx.js';
import { PARK_K as K, rideCar } from '../village/carMesh.js';
import { RING_R } from '../village/map.js';
import { lookCode } from './lookCode.js';
import { CARUP_CARS } from './levels.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), pick = (k, l, d) => (l.includes(q.get(k)) ? q.get(k) : d);
const st = { lv: Math.max(4, Math.min(13, +q.get('lv') || 13)), car: pick('car', CARUP_CARS.map((c) => c.id), 'roadster'), time: pick('time', ['day', 'dusk', 'night'], 'night'), view: pick('view', ['back', 'side', 'front'], 'back'), slow: q.get('slow') === '1' ? 1 : 0, d: q.get('d') === '1' };
if (q.get('shot') === '1') document.body.classList.add('shot');
const ren = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true }), PR = Math.min(devicePixelRatio, 2); ren.setPixelRatio(PR); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.setScissorTest(true); ren.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, 0.3, 900), sky = makeSky(scene, st.time), snow = snowfall(); scene.add(snow);

// 움직임: 섰다가 확 출발 → 달리기 → 좌우로 급회전 → 멈춤 (한 바퀴 CYC초, 늘 똑같이)
const CYC = 11.5, SPD = (t) => (st.lv === 11 ? 0 : t < 0.9 ? 0 : t < 3 ? ((t - 0.9) / 2.1) * 8.6 : t < 9.3 ? 8.6 : t < 10.9 ? 8.6 * (1 - (t - 9.3) / 1.6) : 0), LEN = (() => { let s = 0; for (let t = 0; t < CYC; t += 0.005) s += SPD(t) * 0.005; return s; })();
let world = null, sides = [], clock = 0, dist = 0, v0 = 0; const R0 = RING_R + 1.35, at = (s, w) => { const a = 0.35 + s / R0, r = R0 - 1.35 + 1.35 * Math.cos(w); return [r * Math.sin(a), -r * Math.cos(a)]; }; // w = 좌우로 흔드는 위상
const wave = (t) => (t < 4.4 ? 0 : t < 8.6 ? ((t - 4.4) / 4.2) * Math.PI * 4 : 0);
function make() { // 양쪽에 같은 차 한 대씩 (0 = 지금, 1 = 바꾼 것)
  for (const s of sides) { s.fx.dispose(); s.car.dispose(); s.root.removeFromParent(); }
  const S3 = [10, 11, 13].includes(st.lv); $('ta').textContent = S3 ? '지금' : '예전'; $('tb').textContent = S3 ? '바꾼 것' : '지금 게임'; // 10·11·13강 = 고르는 중, 나머지 = 이미 적용
  sides = (S3 ? [2, 3] : [0, 2]).map((fx) => { const root = new THREE.Group(); scene.add(root); const car = rideCar(st.car, lookCode(st.lv, st.d), ren, fx); root.add(car.g); return { root, car, fx: createCarFx(root, fx), P: createPose() }; }); prev = null;
}
let prev = null, yaw = 0, turn = 0; const C = new THREE.Vector3(), L = new THREE.Vector3(), nk = () => (sky.kind === 'night' ? 1 : sky.kind === 'dusk' ? 0.55 : 0);
function step(dt) {
  const was = clock ? clock % CYC : 99; clock += dt; const t = clock % CYC, v = SPD(t); dist += v * dt; const p = at(dist, wave(t)), b = at(dist + 0.05, wave(t + 0.05 / Math.max(v, 1))), wb = sides[0].car.axle * 2 * K;
  if (!prev) { prev = p; yaw = Math.atan2(-(b[0] - p[0]), -(b[1] - p[1])); C.set(0, 0, 0); }
  if (v > 0.2) { const y = Math.atan2(-(b[0] - p[0]), -(b[1] - p[1])), d = Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)); yaw = y; turn += (Math.max(-0.5, Math.min(0.5, Math.atan((wb * d) / (v * dt)))) - turn) * Math.min(1, dt * 14); } else turn *= 1 - Math.min(1, dt * 6);
  const s = { x: p[0], z: p[1], yaw, v, turn };
  for (const S of sides) { S.root.updateMatrixWorld(true); S.P.sway(s, wb, v0, dt); S.P.put(S.car, s, wb, dt, clock); S.car.night(nk()); S.car.brake(t > 9.3 || t < 0.9); S.car.boost((st.lv === 9 || st.lv >= 12) && t > 3 && t < 6.2); if (st.lv === 13 && was > t) S.car.arrive(); if (st.lv === 10 && [2.6, 4.9, 7.2].some((q) => was < q && t >= q)) S.car.jump(t < 4 ? 1 : -1); if (st.lv === 11) S.car.doors(t % 5.75 > 0.5 && t % 5.75 < 3.4); S.fx.car(S.car, dt, v, turn); S.fx.tick(dt); }
  v0 = v; prev = p; const g = sides[0].car.g.position, vw = { back: [0.95, 5.2, 2.35, 2.4], side: [3.9, 3.0, 1.5, 0.9], front: [-2.7, -4.6, 1.7, 0] }[st.view], f = [-Math.sin(camYaw(dt)), -Math.cos(camY)], r = [-f[1], f[0]];
  cam.position.set(g.x - f[0] * vw[1] + r[0] * vw[0], g.y + vw[2], g.z - f[1] * vw[1] + r[1] * vw[0]); L.set(g.x - f[0] * vw[3] * (st.view === 'back' ? 0.2 : 1), g.y + 0.45, g.z - f[1] * vw[3] * (st.view === 'back' ? 0.2 : 1)); cam.lookAt(L);
}
let camY = 0, camOn = false; const camYaw = (dt) => { const y = Math.PI * 2 - (0.35 + dist / R0) - Math.PI / 2; if (!camOn) { camOn = true; camY = y; } camY = y; return camY; }; // 카메라는 길을 따라 (차가 좌우로 흔들려도 가만히)

const NAMES = { day: '낮', dusk: '저녁', night: '밤' }, VIEWS = { back: '뒤', side: '옆', front: '앞' };
function ui() {
  const bar = $('bar'); bar.textContent = ''; const row = (t, list, key) => { const d = document.createElement('div'), s = document.createElement('span'); s.textContent = t; d.append(s); for (const [k, n] of list) { const b = document.createElement('button'); b.textContent = n; b.className = st[key] === k ? 'on' : ''; b.setAttribute('aria-pressed', st[key] === k); b.onclick = () => { st[key] = k; if (key === 'time') sky.setTime(k); if (key === 'lv' || key === 'car') make(); ui(); }; d.append(b); } bar.append(d); };
  row('단계', [[4, '4강 바퀴 자국'], [6, '6강 바닥 빛'], [7, '7강 눈보라'], [9, '9강 부스터'], [10, '10강 점프'], [11, '11강 문'], [12, '12강 빛 꼬리'], [13, '13강 등장·날개']], 'lv'); row('차', CARUP_CARS.map((c) => [c.id, c.name]), 'car'); row('시간', Object.entries(NAMES), 'time'); row('보는 쪽', Object.entries(VIEWS), 'view'); row('빠르기', [[0, '보통'], [1, '느리게']], 'slow');
}
let last = 0, n = 0, acc = 0; const hold = q.get('hold') === '1'; // hold = 자동 촬영용
function draw(ms) {
  const w = innerWidth, h = innerHeight; if ($('cv').width !== Math.floor(w * PR) || $('cv').height !== Math.floor(h * PR)) ren.setSize(w, h, false);
  ren.info.reset(); const px = PR * (h / 700); world.smoke.tick(ms / 1000, px); snow.tick(ms / 1000, cam, px); cam.aspect = w / 2 / h; cam.updateProjectionMatrix();
  sides.forEach((S, i) => { sides[1 - i].root.visible = false; S.root.visible = true; ren.setViewport((i * w) / 2, 0, w / 2, h); ren.setScissor((i * w) / 2, 0, w / 2, h); ren.render(scene, cam); });
}
function loop(ms) { requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); acc += ms - last || 0; last = ms; if (hold) return; step(dt * (st.slow ? 0.3 : 1)); sky.tick(dt, ms / 1000); draw(ms); if (++n && acc > 1000) { $('stat').textContent = `${Math.round((n * 1000) / acc)}fps`; n = acc = 0; } }
const job = buildWinterVillage(scene, null, new Map()), next = () => { const r = job.next(); if (!r.done) return requestAnimationFrame(next); world = r.value; world.bake(ren); sky.bind(world); make(); ui(); $('load').hidden = true; window.__carfx = { st, cars: () => sides.map((s) => s.car), sides, run(sec) { for (let t = 0; t < sec; t += 1 / 30) step(1 / 30); sky.tick(9, 1); draw(1000 * clock); }, seek(t) { make(); clock = dist = v0 = 0; this.run(t); }, set(o) { Object.assign(st, o); sky.setTime(st.time, true); }, THREE, ren, scene, cam }; requestAnimationFrame(loop); };
next();
