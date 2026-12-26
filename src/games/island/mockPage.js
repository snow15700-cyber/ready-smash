// 새 광장 섬 시안 (island-mock.html, docs/dev/plaza/redesign.md) — 게임과 연결 없음
// 주소: ?v=all|top|plaza|sea|west|drive|walk (구도) · &time=day|dusk|night · &season=winter|green · &label=1 (이름표) · &shot=1 (단추 숨김)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { snowfall } from '../village/build.js';
import { makeSky } from '../village/sky.js';
import { NAMES } from './layouts.js';
import { buildIsland } from './build.js';
import { bakeSnow } from './real.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
if (q.get('shot') === '1') document.body.classList.add('shot');
const canvas = $('cv'), ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: q.get('shot') === '1' }), PR = Math.min(devicePixelRatio, 2); ren.setPixelRatio(PR); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 0.3, 1100), sky = makeSky(scene, pick('time', ['day', 'dusk', 'night'], 'dusk')), snow = snowfall(500); scene.add(snow);
Object.assign(sky.sun.shadow.camera, { left: -82, right: 82, top: 70, bottom: -74 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(0, 0, 0); sky.sun.shadow.mapSize.set(4096, 4096);
const orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.485; orbit.minDistance = 4; orbit.maxDistance = 230;
let season = pick('season', ['winter', 'green'], 'winter'), world = null, mode = 'orbit', view = 'all', names = q.get('label') === '1';
const VIEWS = { all: ['전체'], top: ['위에서'], plaza: ['광장에서'], sea: ['바다에서'], west: ['내 집 거리'] };
const CAMS = { all: [[64, 58, 97], [0, -3, -5]], top: [[0, 172, -1], [0, 0, -1.5]], plaza: [[4, 4.2, 17], [8, 3.2, -16]], sea: [[-16, 11, 82], [6, 3, 2]], west: [[-20, 5.2, 14.5], [-42, 2.4, -3]] };
const MORE = { fountain: '분수', table1: '탁구대 1', table2: '탁구대 2', table3: '탁구대 3', kim: '김제빵 탁구대', fire: '모닥불 쉼터', pitch: '축구장', pier: '낚시 선착장', boat: '대어잡이 배', market: '횟집', bridge: '겨울 마을 가는 다리' };
const me = makeCharacter('#e0333c'), body = me.root || me.group || me, st = { x: 0, z: 0, yaw: Math.PI, cy: 0, cp: 0.26, dist: 7 }; body.visible = false; scene.add(body); const keys = new Set(); let hold = false;

function load() {
  $('load').hidden = false; setTimeout(() => {
    world?.dispose(); const t = performance.now(); world = buildIsland(scene, season); snow.visible = season === 'winter'; if (snow.visible) { world.root.updateMatrixWorld(true); bakeSnow(ren, scene, world.real); } sky.bind(world); world.real.ready.then(() => { sky.sun.shadow.needsUpdate = true; document.body.dataset.props = season; }); const [x, z, cy] = world.L.spawn; Object.assign(st, { x, z, cy: cy ? cy - (cy > 3 ? Math.PI : 0) : 0, y: undefined });
    $('tags').replaceChildren(...world.labels.map((l) => { const b = document.createElement('b'); b.textContent = NAMES[l.kind] || MORE[l.kind] || l.kind; l.el = b; return b; }));
    window.__island = { ms: Math.round(performance.now() - t), tri: world.tri, meshes: world.meshes, world, cam, orbit, ren, scene, sky, st, setView, setMode, keys, step }; $('load').hidden = true; document.body.dataset.ready = season;
  }, 30);
}
function setView(v) { mode = 'orbit'; view = v; const [c, t] = CAMS[v]; cam.fov = v === 'top' ? 42 : v === 'plaza' || v === 'west' ? 55 : 45; cam.position.set(...c); orbit.target.set(...t); orbit.enabled = true; ui(); }
function setMode(m) { mode = m; orbit.enabled = false; cam.fov = 55; ui(); }
const bar = $('nav'), groups = [];
const group = (items, on, f) => { const g = document.createElement('div'); g.className = 'g'; for (const [k, t] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(k); ui(); }; g.append(b); groups.push([b, () => on() === k]); } bar.append(g); };
group([...Object.entries(VIEWS).map(([k, [t]]) => [k, t]), ['drive', '찻길 한 바퀴'], ['walk', '걸어 보기']], () => (mode === 'orbit' ? view : mode), (k) => (k === 'walk' || k === 'drive' ? setMode(k) : setView(k)));
group([['day', '낮'], ['dusk', '해 질 무렵'], ['night', '밤']], () => sky.kind, (k) => sky.setTime(k));
group([['winter', '눈 덮인 섬'], ['green', '초록 섬']], () => season, (k) => { if (k !== season) { season = k; load(); } });
group([['on', '이름표']], () => (names ? 'on' : ''), () => { names = !names; });
function ui() { for (const [b, f] of groups) b.classList.toggle('on', f()); body.visible = mode === 'walk'; $('tags').hidden = !names; $('fwd').hidden = mode !== 'walk'; cam.updateProjectionMatrix(); $('hint').textContent = mode === 'walk' ? 'WASD로 걷기 · 끌어서 둘러보기 · 휠로 멀리/가까이' : mode === 'drive' ? '섬 가장자리 찻길을 차가 한 바퀴 돕니다' : '끌어서 돌리기 · 휠로 멀리/가까이'; }
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null; canvas.addEventListener('pointerdown', (e) => { if (mode === 'walk') { drag = [e.pointerId, e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (!drag || drag[0] !== e.pointerId) return; st.cy -= (e.clientX - drag[1]) * 0.005; st.cp = Math.max(-0.12, Math.min(1.2, st.cp + (e.clientY - drag[2]) * 0.004)); drag = [e.pointerId, e.clientX, e.clientY]; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; }); canvas.addEventListener('wheel', (e) => { if (mode === 'walk') { e.preventDefault(); st.dist = Math.max(3, Math.min(18, st.dist * Math.exp(e.deltaY * 0.001))); } }, { passive: false });
const fwd = $('fwd'); fwd.onpointerdown = (e) => { hold = true; fwd.setPointerCapture(e.pointerId); }; fwd.onpointerup = fwd.onpointercancel = () => { hold = false; }; fwd.oncontextmenu = (e) => e.preventDefault();
const A = new THREE.Vector3(), W = new THREE.Vector3();
function step(dt) {
  world.cars.tick(dt); if (mode === 'orbit') { orbit.update(); return; }
  if (mode === 'drive') { const c = world.cars.list[0], k = dv === world ? Math.min(1, dt * 3) : 1; dv = world; dy += Math.atan2(Math.sin(c.yaw + Math.PI - dy), Math.cos(c.yaw + Math.PI - dy)) * k; W.set(c.x - Math.sin(dy) * 8.4, c.y + 3.5, c.z - Math.cos(dy) * 8.4); cam.position.copy(W); cam.lookAt(c.x + Math.sin(dy) * 6, c.y + 1.2, c.z + Math.cos(dy) * 6); return; }
  const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0), f = Math.max(on('KeyW', 'ArrowUp'), hold ? 1 : 0) - on('KeyS', 'ArrowDown'), r = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  if (f || r) { const l = Math.hypot(f, r), s = Math.sin(st.cy), c = Math.cos(st.cy), v = (5.4 * dt) / l, dx = (-s * f + c * r) * v, dz = (-c * f - s * r) * v; if (!world.blocked(st.x + dx, st.z)) st.x += dx; if (!world.blocked(st.x, st.z + dz)) st.z += dz; const a = Math.atan2(dx, dz); st.yaw += Math.atan2(Math.sin(a - st.yaw), Math.cos(a - st.yaw)) * Math.min(1, dt * 12); st.bob = (st.bob || 0) + dt * 11; } else st.bob = 0;
  const y = world.walkY(st.x, st.z); st.y = st.y === undefined ? y : st.y + (y - st.y) * Math.min(1, dt * 14); body.position.set(st.x, st.y + Math.abs(Math.sin(st.bob)) * 0.06, st.z); body.rotation.y = st.yaw;
  A.set(st.x, st.y + 1.3, st.z); W.set(Math.sin(st.cy) * Math.cos(st.cp), Math.sin(st.cp), Math.cos(st.cy) * Math.cos(st.cp)).multiplyScalar(st.dist).add(A); W.y = Math.max(W.y, world.walkY(W.x, W.z) + 0.6); cam.position.copy(W); cam.lookAt(A);
}
let dv = null, dy = 0, last = 0, acc = 0, fr = 0, nk = -1, nw = null;
function loop(ms) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); acc += ms - last || 0; last = ms; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !world) return;
  if (canvas.width !== Math.floor(w * PR) || canvas.height !== Math.floor(h * PR)) { ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  step(dt); const px = PR * (h / 700); world.smoke.tick(ms / 1000, px); world.real.tick(ms / 1000, cam); { const k = (world.halo.visible ? Math.min(1, world.halo.material.opacity * 1.15) : 0); if (k !== nk || world !== nw) { nk = k; nw = world; world.real.night(k); world.farPic?.userData.nightFx(k); } } world.water.tick(ms / 1000, world.halo.visible ? world.halo.material.opacity : 0); sky.tick(dt, ms / 1000); snow.tick(ms / 1000, cam, px); if (view === 'top' && mode === 'orbit') scene.fog.far = 2000; ren.render(scene, cam);
  if (names) for (const l of world.labels) { A.set(l.x, l.y, l.z).project(cam); const ok = A.z < 1 && Math.abs(A.x) < 1.05 && Math.abs(A.y) < 1.05; l.el.hidden = !ok; if (ok) l.el.style.transform = `translate(${((A.x + 1) / 2) * w}px,${((1 - A.y) / 2) * h}px) translate(-50%,-100%)`; }
  if (++fr && acc > 1000) { $('stat').textContent = `${Math.round((fr * 1000) / acc)}fps · 그리기 ${ren.info.render.calls}번 · 삼각형 ${(ren.info.render.triangles / 10000).toFixed(1)}만`; fr = 0; acc = 0; }
}
document.fonts?.load('40px Jua', '뽑기방').catch(() => {}).finally(load) ?? load(); setView(VIEWS[q.get('v')] ? q.get('v') : 'all'); if (['walk', 'drive'].includes(q.get('v'))) setMode(q.get('v')); requestAnimationFrame(loop);
