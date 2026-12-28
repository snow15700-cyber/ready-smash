// 📖 독서실·카페 1단계 시안 (/study-mock.html, docs/dev/study.md 4장) — 모습과 창밖 풍경만 보는 페이지. 게임·서버와 연결 없음
// 주소: ?v=study|cafe|gallery|window|seat|walk · &time=day|dusk|night · &wx=clear|snow|rain · &phone=1 · &touch=1 · &shot=1
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { hidePaddle } from '../fishing/world.js';
import { sitPose } from '../props/models.js';
import { buildRoom, lightAt, SIZE, DOOR } from './room.js';
import { makeOutside } from './outside.js';
import { islandShot } from './islandShot.js';
import { createLift } from './lift.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), pick = (k, L, d) => (L.includes(Q.get(k)) ? Q.get(k) : d), shot = Q.get('shot') === '1'; if (shot) document.body.classList.add('shot');
const cv = $('cv'), stage = $('stage'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: shot }), small = matchMedia('(pointer:coarse)').matches; let PR = shot ? devicePixelRatio : Math.min(devicePixelRatio, 1.5); ren.setPixelRatio(PR); ren.info.autoReset = false; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.08, 90), hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(); scene.add(hemi, key); key.position.set(-2, 6, 3);
const SUNS = [[-95, 130, 95], [-150, 78, 105], [105, 125, 75]].map((a) => { const l = Math.hypot(...a); return a.map((v) => v / l); });
const st = { view: pick('v', ['study', 'cafe', 'gallery', 'window', 'seat', 'walk'], 'study'), time: pick('time', ['day', 'dusk', 'night'], 'dusk'), wx: pick('wx', ['clear', 'snow', 'rain'], 'clear'), phone: Q.get('phone') === '1' };
const VIEWS = { study: [[20.1, 3.5, -7.6], [6.5, 1.5, -5.6], 56], cafe: [[34.0, 3.05, -9.3], [24.6, 1.35, -4.5], 56], gallery: [[1.2, 5.0, -10.0], [13, 1.4, -3.4], 58], window: [[28.0, 1.95, -2.5], [27.0, 0.7, 4], 58], seat: [[13.75, 1.66, -3.3], [11.05, 0.98, -4.62], 44] };
let room, out, me, meSit; const people = [];

/* 사람: 책상에 앉아 공부하는 사람들 · 카페 손님 (시안이라 정해진 자리) */
const LOOKS = [['monpe', 'beanie', 'dots'], ['uniform', 'cat', 'happy'], ['padding', 'none', 'sleepy'], ['suit', 'none', 'dots'], ['starpj', 'towel', 'happy'], ['pe', 'cap', 'dots'], ['hiking', 'ribbon', 'happy'], ['vest', 'sprout', 'dots'], ['dotpj', 'bunny', 'sparkle'], ['monpe', 'none', 'happy']];
const WHO = [['서연', '과제', '2:10'], ['도윤', '자격증', '3:02'], ['하준', '자격증', '1:48'], ['지우', '과제', '0:35'], ['민서', '복습', '1:12'], ['현우', '자격증', '2:41'], ['유나', '과제', '0:20'], ['태오', '복습', '0:55']];
const dress = (c, [b, h, f]) => { applyLook(c, { body: 'body_' + b, head: 'head_' + h, face: 'face_' + f }); hidePaddle(c); return c; };
const pencilGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), pencilMat = new THREE.MeshLambertMaterial({ color: '#e0b04a' });
function person(look, x, z, yaw, seatY, study, i) {
  const c = dress(makeCharacter('#e0333c'), look); c.group.position.set(x, 0, z); c.group.rotation.y = yaw; scene.add(c.group); const pose = sitPose(c, 'A', seatY); c.group.traverse((o) => { o.castShadow = false; });
  if (study) { c.arm.position.set(0.12, 0.6, -0.06); c.hands.off.position.set(-0.17, 0.6, -0.42); const p = new THREE.Mesh(pencilGeo, pencilMat); p.position.set(0, 0.1, -0.42); p.rotation.set(0.5, 0, -0.35); c.arm.add(p); for (const o of [c.head, c.hatAt, c.faceAt]) o.rotation.x = -0.26; } else { c.arm.position.set(0.2, 0.62, 0.12); }
  const o = { c, pose, study, i, x, z }; people.push(o); return o;
}
function crowd() {
  const at = [0, 2, 4, 6, 7, 11, 12, 15, 20, 23], mine = 13; // seats 순서: 책상마다 창쪽 줄… (room.js)
  const S = room.seats; let k = 0; for (const i of at) { const s = S[i]; if (i === mine) continue; const p = person(LOOKS[k % LOOKS.length], s.x, s.z, s.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0.48, true, k); if (k < WHO.length) p.who = WHO[k]; k++; }
  const s = S[mine]; meSit = person(['overalls', 'none', 'dots'], s.x, s.z, s.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0.48, true, 9); meSit.mine = true;
  person(LOOKS[8], 27.15, -2.85, 0, 0.5, false, 20); person(LOOKS[5], 28.05, -2.85, 0, 0.5, false, 21); person(LOOKS[6], 25.65, -5.45, -Math.PI / 2, 0.5, false, 22); person(LOOKS[2], room.stools[3].x, room.stools[3].z, Math.PI, 0.78, false, 23);
  const b = dress(makeCharacter('#e0333c'), ['apron', 'none', 'happy']); b.group.position.set(22.35, 0.3, -5.0); b.group.rotation.y = -Math.PI / 2; scene.add(b.group);
  me = dress(makeCharacter('#e0333c'), ['overalls', 'none', 'dots']); scene.add(me.group); Object.assign(walk, { x: 33.4, z: -7.6 });
}

/* 걷기 */
const keys = new Set(), walk = { x: 0, z: 0, yaw: Math.PI / 2, cy: Math.PI / 2, cp: 0.2, dist: 4.2, bob: 0 }; let hold = false;
const free = (x, z) => { if (x < 0.6 || x > SIZE.end - 0.35 || z > -0.4 || z < -10.4) return false; if (x > 20.25 && x < 21.4 && Math.abs(z - DOOR.z) > DOOR.w / 2 - 0.3) return false; if (room.solids.some((b) => b[1] < 1.3 && b[4] < 2 && x > b[0] - 0.25 && x < b[3] + 0.25 && z > b[2] - 0.25 && z < b[5] + 0.25)) return false; return ![...room.seats, ...room.stools].some((s) => Math.hypot(s.x - x, s.z - z) < 0.42); };
const A = new THREE.Vector3(), W = new THREE.Vector3();
function stepWalk(dt) {
  const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0), f = Math.max(on('KeyW', 'ArrowUp'), hold ? 1 : 0) - on('KeyS', 'ArrowDown'), r = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  if (f || r) { const l = Math.hypot(f, r), s = Math.sin(walk.cy), c = Math.cos(walk.cy), v = (3.1 * dt) / l, dx = (-s * f + c * r) * v, dz = (-c * f - s * r) * v; if (free(walk.x + dx, walk.z)) walk.x += dx; if (free(walk.x, walk.z + dz)) walk.z += dz; const a = Math.atan2(-dx, -dz); walk.yaw += Math.atan2(Math.sin(a - walk.yaw), Math.cos(a - walk.yaw)) * Math.min(1, dt * 12); walk.bob += dt * 11; } else walk.bob = 0;
  me.group.position.set(walk.x, Math.abs(Math.sin(walk.bob)) * 0.05, walk.z); me.group.rotation.y = walk.yaw; A.set(walk.x, 1.25, walk.z); W.set(Math.sin(walk.cy) * Math.cos(walk.cp), Math.sin(walk.cp), Math.cos(walk.cy) * Math.cos(walk.cp));
  let d = walk.dist; const inner = walk.x > 21 ? [21.25, 34.7] : [0.75, 20.35]; for (const [p, w, lo, hi] of [[A.x, W.x, ...inner], [A.y, W.y, 0.35, walk.x > 21 ? 5.1 : 7], [A.z, W.z, -10.3, -0.3]]) { if (w > 1e-3) d = Math.min(d, (hi - p) / w); if (w < -1e-3) d = Math.min(d, (lo - p) / w); } // 카메라가 벽을 안 뚫게
  cam.position.copy(A).addScaledVector(W, Math.max(0.5, d)); cam.lookAt(A); me.group.visible = d > 0.9;
}
/* 고정 구도: 끌면 살짝 둘러보기 */
const look = { a: 0, b: 0 }; function stepView() {
  const [p, t, fov] = VIEWS[st.view], tall = cam.aspect < 0.8; cam.position.set(...p); A.set(...t); if (st.view === 'seat' && tall) { cam.position.set(14.0, 1.78, -3.5); A.set(11.2, 0.9, -4.4); } W.copy(A).sub(cam.position); const l = W.length(), a = Math.atan2(W.x, W.z) + look.a, b = Math.asin(W.y / l) + look.b; cam.lookAt(cam.position.x + Math.sin(a) * Math.cos(b), cam.position.y + Math.sin(b), cam.position.z + Math.cos(a) * Math.cos(b)); cam.fov = tall ? Math.min(72, fov * 1.28) : fov;
}

/* 단추 */
const groups = [], group = (name, items, on, f) => { const g = document.createElement('div'); g.className = 'g'; if (name) { const i = document.createElement('i'); i.textContent = name; g.append(i); } for (const [k, t] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(k); ui(); }; g.append(b); groups.push([b, () => on() === k]); } $('nav').append(g); };
group('', [['study', '독서실'], ['gallery', '위 통로에서'], ['cafe', '카페'], ['window', '창가'], ['seat', '공부 중'], ['walk', '걸어 보기']], () => st.view, (k) => { st.view = k; look.a = look.b = 0; });
group('시각', [['day', '낮'], ['dusk', '노을'], ['night', '밤']], () => st.time, (k) => setSky(k, st.wx)); group('날씨', [['clear', '맑음'], ['snow', '눈'], ['rain', '비']], () => st.wx, (k) => setSky(st.time, k));
group('', [['on', '휴대폰 세로']], () => (st.phone ? 'on' : ''), () => { st.phone = !st.phone; });
const paint = () => { ren.autoClear = false; ren.clear(); out.back(cam); ren.render(scene, cam); ren.autoClear = true; };
let from = st.time, k = 1; function setSky(t, wx) { if (!room || (t === st.time && wx === st.wx)) return; const was = st.time; st.time = t; st.wx = wx; out.change(t, wx, () => { from = was; k = was === t ? 1 : 0; lightAt(from, t, k, SUNS, wx); tint(); }); } // 새 풍경을 다 찍은 뒤 방 안 빛도 같이 바뀜
const TINT = { day: ['#fff8ee', '#c9ab90', 2.7, '#fff2dc', 1.1], dusk: ['#ffe2c6', '#a8796a', 2.5, '#ffc48e', 1.0], night: ['#ffdcb4', '#8a6450', 2.3, '#ffc88e', 0.85] }; const tint = () => { const [a, b, i, c, j] = TINT[st.time]; hemi.color.set(a); hemi.groundColor.set(b); hemi.intensity = i; key.color.set(c); key.intensity = j; };
function ui() { for (const [b, f] of groups) b.classList.toggle('on', f()); document.body.classList.toggle('phone', st.phone); $('hud').hidden = st.view !== 'seat'; $('pad').hidden = st.view !== 'walk' || matchMedia('(pointer:fine)').matches; $('hint').textContent = st.view === 'walk' ? 'WASD로 걷기 · 끌어서 둘러보기' : st.view === 'seat' ? '마우스를 움직이면 순위와 일어나기가 나타남' : '끌어서 둘러보기'; }
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null, touchT = 0; const poke = () => { stage.classList.add('touch'); clearTimeout(touchT); if (Q.get('touch') !== '1') touchT = setTimeout(() => stage.classList.remove('touch'), 3000); }; if (Q.get('touch') === '1') poke();
stage.addEventListener('pointermove', poke); stage.addEventListener('pointerdown', poke);
cv.addEventListener('pointerdown', (e) => { drag = [e.pointerId, e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (!drag || drag[0] !== e.pointerId) return; const dx = e.clientX - drag[1], dy = e.clientY - drag[2]; drag = [e.pointerId, e.clientX, e.clientY]; if (st.view === 'walk') { walk.cy -= dx * 0.005; walk.cp = Math.max(-0.15, Math.min(1, walk.cp + dy * 0.004)); } else { look.a = Math.max(-1.2, Math.min(1.2, look.a + dx * 0.003)); look.b = Math.max(-0.6, Math.min(0.6, look.b + dy * 0.003)); } });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { drag = null; }); cv.addEventListener('wheel', (e) => { if (st.view === 'walk') { e.preventDefault(); walk.dist = Math.max(1.6, Math.min(7, walk.dist * Math.exp(e.deltaY * 0.001))); } }, { passive: false });
$('pad').onpointerdown = (e) => { hold = true; $('pad').setPointerCapture(e.pointerId); }; $('pad').onpointerup = $('pad').onpointercancel = () => { hold = false; }; $('up').onclick = () => { st.view = 'walk'; walk.x = 10.2; walk.z = -7.6; ui(); };

/* 매 프레임 */
let last = 0, acc = 0, fr = 0, sec = 2538, slow = 0;
function frame(ms) {
  if (!shot) requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); acc += ms - last || 0; last = ms; const w = cv.clientWidth, h = cv.clientHeight, t = ms / 1000; if (!w || !h) return; if (cv.width !== Math.floor(w * PR) || cv.height !== Math.floor(h * PR)) { ren.setPixelRatio(PR); ren.setSize(w, h, false); cam.aspect = w / h; }
  if (st.view === 'walk') { cam.fov = 58; stepWalk(dt); } else { stepView(); me.group.visible = false; } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if (k < 1) { k = Math.min(1, k + dt / 2.4); lightAt(from, st.time, k, SUNS, st.wx); }
  const seat = st.view === 'seat'; meSit.c.group.visible = st.view !== 'walk'; for (const p of people) { p.pose.tick(t + p.i, p.study ? -0.2 + Math.sin(t * 0.7 + p.i * 1.7) * 0.02 : Math.sin(t * 0.9 + p.i) * 0.03); if (p.study) { const wr = Math.sin(t * 0.33 + p.i * 2.1) > -0.35; p.c.arm.position.x = 0.12 + (wr ? Math.sin(t * 9 + p.i) * 0.012 + Math.sin(t * 0.8 + p.i) * 0.03 : 0); p.c.arm.position.z = -0.06 + (wr ? Math.cos(t * 11 + p.i) * 0.008 : 0); } }
  out.tick(cam, t, dt, PR * (h / 700)); room.see(cam.position.x); for (const p of room.halos) p.material.uniforms.px.value = (h * PR) / (2 * Math.tan((cam.fov * Math.PI) / 360)); ren.info.reset(); paint();
  const info = `그리기 ${ren.info.render.calls}번 · 삼각형 ${(ren.info.render.triangles / 10000).toFixed(1)}만\n창밖 ${out.busy ? '새로 찍는 중' : '찍어 둔 풍경'} (지금까지 ${out.shots / 15}번 찍음)`;
  if (seat) { sec += dt; const s = Math.floor(sec); $('clock').textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; const near = people.filter((p) => p.who).sort((a, b) => Math.hypot(a.x - cam.position.x, a.z - cam.position.z) - Math.hypot(b.x - cam.position.x, b.z - cam.position.z)), used = []; for (const p of near) { if (!p.el) { p.el = document.createElement('b'); p.el.textContent = `${p.who[0]} · ${p.who[1]} ${p.who[2]}`; $('tags').append(p.el); } A.set(p.x, 1.86, p.z).project(cam); const ok = A.z < 1 && Math.abs(A.x) < 0.93 && Math.abs(A.y) < 0.95 && !used.some(([x, y]) => Math.abs(x - A.x) * w < 230 && Math.abs(y - A.y) * h < 60); /* 겹치면 가까운 사람 것만 */ if (ok) used.push([A.x, A.y]); p.el.hidden = !ok; if (ok) p.el.style.transform = `translate(${((A.x + 1) / 2) * w}px,${((1 - A.y) / 2) * h}px) translate(-50%,-100%)`; } }
  if (++fr && acc > 700) { const f = (fr * 1000) / acc; if (f < 40 && !shot && !out.busy && PR > 1 && ++slow > 2) { PR = 1; slow = 0; } /* 느리면 선명함을 한 단계 낮춤 */ $('stat').innerText = `${Math.round(f)}fps\n${info}`; fr = 0; acc = 0; } document.body.dataset.info = info;
}
// 화면을 열기 전에 구도마다 한 번씩 진짜로 그려 봄 → 처음 보는 물건 때문에 버벅이는 일을 불러오는 화면 뒤에서 끝냄
async function warm() {
  me.group.visible = true; await ren.compileAsync(scene, cam); const gl = ren.getContext(), px = new Uint8Array(4), cull = []; scene.traverse((o) => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
  for (const x of [30, 21, 15]) { cam.position.set(x, 2, -6); cam.lookAt(x - 3, 1.5, 0); cam.updateMatrixWorld(); out.tick(cam, 0, 0, 1); room.see(x); for (const o of out.falls) o.visible = true; paint(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); await new Promise((r) => setTimeout(r)); }
  cull.forEach((o) => { o.frustumCulled = true; }); out.falling();
}
ui(); setTimeout(async () => {
  const t0 = performance.now(); room = await buildRoom(SUNS); scene.add(room.root); crowd(); lightAt(st.time, st.time, 1, SUNS, st.wx); tint(); const t1 = performance.now(); $('load').textContent = '창밖 풍경을 찍는 중'; await new Promise((r) => setTimeout(r, 30));
  { const cab = await createLift({}); cab.off(); cab.look(30); scene.add(cab.root); } out = makeOutside(ren, islandShot(ren), small); scene.add(out.group); await out.first(st.time, st.wx); await warm(); const t2 = performance.now(); // 처음 그릴 때 버벅이지 않게 준비를 모두 끝낸 뒤에 화면을 엶
  window.__study = { frame, fast() { out.settle(); k = 1; lightAt(st.time, st.time, 1, SUNS, st.wx); tint(); this.t += 50; frame(this.t); }, st, cam, room, out, walk, VIEWS, look, keys, ms: [t1 - t0, t2 - t1].map(Math.round) }; $('load').hidden = true; document.body.dataset.ready = '1'; if (!shot) requestAnimationFrame(frame);
}, 30);
