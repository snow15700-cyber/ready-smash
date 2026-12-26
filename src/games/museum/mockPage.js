// 🏛️ 역사관 1단계 시안 (/museum-mock.html, docs/dev/museum.md) — 겉모습 3안 · 광장 자리 2곳 · 1번 방 · 첫 09시 켜기. 게임·서버와 연결 없음
// 주소: ?v=A|B|C|room · &at=1|2 (1 주차 빌딩 옆 · 2 쉼터 위) · &far=1 (멀리서) · &shot=1 (단추 숨김)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { STYLES, FOOT } from './buildings.js';
import { buildRoom1 } from './room1.js';
import { openOld } from './oldGame.js';
import { SITES } from './sites.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
let v = ['A', 'B', 'C', 'room'].includes(q.get('v')) ? q.get('v') : 'A', at = q.get('at') === '2' ? 2 : 1, far = q.get('far') === '1';
if (q.get('shot') === '1') document.body.classList.add('shot');
const canvas = $('cv'), ren = new THREE.WebGLRenderer({ canvas, antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#fff8ec', '#b9a58c', 1.7));
const sun = new THREE.DirectionalLight('#fff0d8', 2.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 600), orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.485; orbit.minDistance = 2.5; orbit.maxDistance = 110;
const me = makeCharacter('#e0333c').group; let campus = null, campusJob = null, room = null, built = null, paused = false;

async function loadCampus() { // 광장은 무거워서 겉모습을 볼 때만
  const [{ buildCampus }, { fillProps }] = await Promise.all([import('../../campusBuild.js'), import('../../campusModels.js')]);
  const { root } = buildCampus({ game: true }), holder = new THREE.Group();
  for (const o of [...root.children]) if (Object.values(SITES).some((S) => S.clear(o))) o.removeFromParent(); // 건물이 설 자리의 나무·벤치
  await fillProps(root, holder); campus = new THREE.Group(); campus.add(root, holder); scene.add(campus);
}
const put = (p, d) => { orbit.target.copy(p); cam.position.copy(p).add(d); orbit.update(); };
async function show() {
  history.replaceState(null, '', `?v=${v}&at=${at}${far ? '&far=1' : ''}${q.get('shot') === '1' ? '&shot=1' : ''}`);
  for (const b of document.querySelectorAll('button[data-v]')) b.classList.toggle('on', b.dataset.v === v);
  for (const b of document.querySelectorAll('button[data-at]')) b.classList.toggle('on', +b.dataset.at === at);
  const inRoom = v === 'room'; $('sites').hidden = inRoom; $('play').hidden = !inRoom; $('far').textContent = far ? '가까이 보기' : '멀리서 보기'; $('far').hidden = inRoom;
  $('title').textContent = inRoom ? '첫 번째 방, 09시의 시작' : STYLES[v].name; $('note').textContent = inRoom ? '바닥의 길을 따라 날짜가 흘러요. 컴퓨터를 누르면 첫날의 게임이 켜져요.' : `${STYLES[v].note} 자리: ${SITES[at].name}`;
  if (built) { built.removeFromParent(); built = null; }
  if (inRoom) {
    room ||= buildRoom1(); if (campus) campus.visible = false; scene.add(room.group); scene.background = new THREE.Color('#d9d2c6'); room.group.visible = true;
    sun.position.set(-5, 13, 9); sun.target.position.set(0, 0, 0); me.position.set(-2.6, 0.02, 2.95); me.rotation.y = 2.6; scene.add(me);
    put(new THREE.Vector3(0, 1.45, -0.4), new THREE.Vector3(0, 4.6, 11.4)); return;
  }
  if (room) room.group.visible = false; scene.background = new THREE.Color('#a9d8f2');
  if (!campus) { $('wait').hidden = false; await (campusJob ||= loadCampus()); $('wait').hidden = true; if (v === 'room') return; }
  campus.visible = true; const S = SITES[at]; built?.removeFromParent(); built = STYLES[v].make(); built.position.set(S.x, 0, S.z); built.rotation.y = S.yaw; scene.add(built);
  const f = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw)), side = new THREE.Vector3(f.z, 0, -f.x), c = new THREE.Vector3(S.x, 3.5, S.z);
  sun.position.copy(c).addScaledVector(f, 14).addScaledVector(side, -9).setY(24); sun.target.position.copy(c);
  me.position.copy(c).addScaledVector(f, FOOT.d / 2 + 1.7).addScaledVector(side, -2.6).setY(0); me.rotation.y = S.yaw + Math.PI + 0.5; scene.add(me);
  put(c, f.clone().multiplyScalar(far ? 27 : 15.5).addScaledVector(side, far ? 9 : 7.2).setY(far ? 12 : 2.4));
}
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v) { v = b.dataset.v; show(); } if (b.dataset.at) { at = +b.dataset.at; show(); } });
$('far').onclick = () => { far = !far; show(); };
const play = () => { paused = true; openOld('until09', () => { paused = false; }); }; $('play').onclick = play;
const ray = new THREE.Raycaster(), hit = (e) => { if (v !== 'room' || !room) return false; const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam); return ray.intersectObject(room.clicks, true).length > 0; };
let down = null; canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && hit(e)) play(); down = null; });
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; });
ren.setAnimationLoop((ms) => {
  if (paused) return; // 옛 게임을 하는 동안 전시관은 쉼
  const w = innerWidth, h = Math.max(1, innerHeight - $('bar').offsetHeight), s = ren.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) { ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  orbit.update(); room?.tick(ms / 1000); ren.render(scene, cam);
});
await Promise.all(["700 40px 'Gowun Batang'", '40px Jua', "600 40px 'Pretendard Variable'"].map((f) => document.fonts.load(f, '역사관 첫 번째 방 09시의 시작').catch(() => {}))); await document.fonts.ready; // 3D 글자는 글꼴이 온 뒤에 그림
await show(); requestAnimationFrame(() => { window.__ready = true; });
