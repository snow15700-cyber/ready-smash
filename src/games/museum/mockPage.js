// 🏛️ 역사관 시안 (/museum-mock.html, docs/dev/museum.md) — 건물 · 입구 · 위층 · 첫 번째 방 · 첫 09시 켜기. 게임·서버와 연결 없음
// 주소: ?v=main|door|upper|far|room · &night=1 · &cmp=1 (목표 그림과 나란히) · &old=1 (첫 번째 방 차를 그때 그 차로) · &shot=1 (막대 숨김) · &campus=0 (광장 없이 빠르게)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { stackHouse, yard } from './stackHouse.js';
import { buildRoom1 } from './room1.js';
import { openOld } from './oldGame.js';
import { SITE } from './sites.js';
import ref1 from '../../../docs/dev/ref/museum/1-main.jpg'; import ref2 from '../../../docs/dev/ref/museum/2-entrance.jpg'; import ref3 from '../../../docs/dev/ref/museum/3-upper.jpg'; import ref4 from '../../../docs/dev/ref/museum/4-night.jpg'; import ref5 from '../../../docs/dev/ref/museum/5-room1.jpg';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), on = (k) => q.get(k) === '1';
// 보는 곳: [이름, 설명, 보는 점(건물 기준), 카메라(건물 기준), 시야각]
const VIEWS = {
  main: ['쌓인 시간', '1층 출근길 차고, 2층 탁구대, 3층 겨울 통나무집', [0.6, 3.7, 0], [-13.2, 7.8, 15.8], 34],
  door: ['1층 입구', '차고 안 공구와 첫 차, 역사관 문', [-0.75, 1.8, 1.6], [-7.6, 2.9, 7.6], 38],
  upper: ['2층과 3층', '탁구 네트 난간, 탁구공 창, 눈 덮인 통나무집', [0.35, 5.2, 0], [-9.2, 5.4, 11.2], 34],
  far: ['광장에서 본 모습', '분수 쪽에서 걸어올 때', [-4, 2.8, 1], [-22, 6.5, 13], 44],
  room: ['첫 번째 방, 09시의 시작', '컴퓨터를 누르면 첫날의 게임이 켜져요', [0, 1.25, -0.2], [0, 6.4, 13.4], 38],
};
let v = VIEWS[q.get('v')] ? q.get('v') : 'main', night = on('night'), cmp = on('cmp'), old = on('old'), paused = false; const shot = on('shot'), noCampus = q.get('campus') === '0'; if (shot) document.body.classList.add('shot');
const canvas = $('cv'), ren = new THREE.WebGLRenderer({ canvas, antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight('#fff8ec', '#b9a58c', 1.7), sun = new THREE.DirectionalLight('#fff0d8', 2.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.025; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); scene.add(hemi, sun, sun.target);
const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 600), orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.49; orbit.minDistance = 2.5; orbit.maxDistance = 90;
const me = makeCharacter('#e0333c').group; let outside = null, house = null, job = null, room = null;

async function loadOutside() { // 광장은 무거워서 바깥을 볼 때만
  outside = new THREE.Group(); house = stackHouse(); const h = new THREE.Group(); h.add(house.group, yard()); h.position.set(SITE.x, 0, SITE.z); h.rotation.y = SITE.yaw; outside.add(h); scene.add(outside); if (noCampus) return;
  const [{ buildCampus }, { fillProps }, { buildXmasLights }] = await Promise.all([import('../../campusBuild.js'), import('../../campusModels.js'), import('../../xmas/plazaDecor.js')]), { root } = buildCampus({ game: true }), holder = new THREE.Group();
  for (const o of [...root.children]) if (SITE.clear(o)) o.removeFromParent();
  const xl = root.getObjectByName('xmas-lights'); if (xl) { xl.removeFromParent(); root.add(buildXmasLights([], SITE.span)); }
  await fillProps(root, holder); outside.add(root, holder);
}
function light() {
  const inRoom = v === 'room', n = night && !inRoom; scene.background = new THREE.Color(inRoom ? '#dccdb2' : n ? '#4d5f96' : '#b5dcef');
  hemi.color.set(n ? '#8f9fd8' : inRoom ? '#fff3e0' : '#fff8ec'); hemi.groundColor.set(n ? '#5a4a5c' : '#b9a58c'); hemi.intensity = n ? 1.15 : inRoom ? 1.25 : 1.7; sun.color.set(n ? '#ffb98a' : inRoom ? '#ffe9c8' : '#fff0d8'); sun.intensity = n ? 0.75 : inRoom ? 1.35 : 2.0;
  const seen = new Set(); outside?.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.userData.glow && !seen.has(m)) { seen.add(m); m.emissiveIntensity = m.userData.glow[n ? 1 : 0]; } });
}
async function show() {
  const p = new URLSearchParams({ v }); if (night) p.set('night', 1); if (cmp) p.set('cmp', 1); if (old) p.set('old', 1); if (shot) p.set('shot', 1); if (noCampus) p.set('campus', 0); history.replaceState(null, '', `?${p}`);
  const [name, note, t, c, fov] = VIEWS[v], inRoom = v === 'room'; $('title').textContent = name; $('note').textContent = note;
  for (const b of document.querySelectorAll('button[data-v]')) b.classList.toggle('on', b.dataset.v === v);
  $('night').hidden = inRoom; $('night').textContent = night ? '낮으로' : '밤으로'; $('car').hidden = !inRoom; $('car').textContent = old ? '그림 속 차로' : '그때 그 차로'; $('play').hidden = !inRoom; $('cmp').textContent = cmp ? '크게 보기' : '그림과 비교';
  document.body.classList.toggle('cmp', cmp); $('ref').src = inRoom ? ref5 : night ? ref4 : v === 'door' ? ref2 : v === 'upper' ? ref3 : ref1;
  if (inRoom) { if (!room || room.old !== old) { room?.group.removeFromParent(); room = Object.assign(buildRoom1({ original: old }), { old }); scene.add(room.group); } }
  else if (!outside || job) { $('wait').hidden = false; await (job ||= loadOutside()); job = null; $('wait').hidden = true; if (v === 'room') return; }
  if (outside) outside.visible = !inRoom; if (room) room.group.visible = inRoom;
  const o = inRoom ? new THREE.Vector3() : new THREE.Vector3(SITE.x, 0, SITE.z); orbit.target.set(...t).add(o); cam.position.set(...c).add(o); cam.fov = fov; fit(true);
  sun.position.set(inRoom ? -4 : -9, inRoom ? 12 : 13, inRoom ? 8 : 11).add(o); sun.target.position.copy(o).setY(inRoom ? 0 : 3);
  if (inRoom) { me.position.set(-1.95, 0.02, -0.55 - 0.9); me.rotation.y = 0.9; } else { me.position.set(1.05, 0.44, 3.35).add(o); me.rotation.y = -0.3; } scene.add(me); light(); orbit.update();
}
function fit(force) {
  const W = innerWidth, H = Math.max(1, innerHeight - (shot ? 0 : $('bar').offsetHeight)), side = cmp && W > 900, w = side ? Math.floor(W / 2) : W, h = cmp && !side ? Math.floor(H / 2) : H, s = ren.getSize(new THREE.Vector2());
  if (s.x === w && s.y === h && !force) return; ren.setSize(w, h); canvas.style.left = side ? `${W - w}px` : 0; canvas.style.top = cmp && !side ? `${H - h}px` : 0; Object.assign($('ref').style, { width: `${w}px`, height: `${h}px` });
  cam.aspect = w / h; const base = VIEWS[v][4]; cam.fov = cam.aspect < 1.6 ? (2 * Math.atan((Math.tan((base * Math.PI) / 360) * 1.6) / cam.aspect) * 180) / Math.PI : base; cam.updateProjectionMatrix(); // 좁은 화면에서도 좌우가 안 잘리게
}
document.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) { v = b.dataset.v; show(); } });
$('night').onclick = () => { night = !night; show(); }; $('cmp').onclick = () => { cmp = !cmp; show(); }; $('car').onclick = () => { old = !old; show(); };
const play = () => { paused = true; openOld('until09', () => { paused = false; }); }; $('play').onclick = play;
const ray = new THREE.Raycaster(), hit = (e) => { if (v !== 'room' || !room) return false; const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam); return ray.intersectObject(room.clicks, true).length > 0; };
let down = null; canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && hit(e)) play(); down = null; });
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; });
ren.setAnimationLoop((ms) => { if (paused) return; fit(); orbit.update(); const t = ms / 1000; if (v === 'room') room?.tick(t); else house?.tick(t); ren.render(scene, cam); window.__info = ren.info.render; }); // 옛 게임을 하는 동안 전시관은 쉼
await Promise.all(["700 40px 'Gowun Batang'", '40px Jua', "600 40px 'Pretendard Variable'"].map((f) => document.fonts.load(f, '역사관 첫 번째 방 09시의 시작').catch(() => {}))); await document.fonts.ready; // 3D 글자는 글꼴이 온 뒤에 그림
await show(); requestAnimationFrame(() => { window.__ready = true; window.__mus = { outside, room, THREE }; });
