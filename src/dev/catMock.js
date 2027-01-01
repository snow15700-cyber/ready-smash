// 🐱 새 고양이 시안 (cat-mock.html, docs/dev/cats.md '새 고양이'): 지금 고양이 ↔ 새 고양이(✅ 1안 '그대로 살리기'). 게임에는 아직 안 들어감
// 주소: ?p=stretch(동작) · ?yaw=0.6 · ?far=1(광장 거리) · ?t=1.5(그 순간에 멈춤) · ?id=cheese
import * as THREE from 'three';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { makeCat } from '../games/cats/models.js';
import { POSES, makeNewCat } from '../games/cats/newCat.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const id = Q.get('id') || 'cheese', freeze = Q.has('t') ? +Q.get('t') : null;
const S = { p: Q.get('p') || 'sit', auto: !Q.has('p'), far: Q.get('far') === '1', yaw: +(Q.get('yaw') || 0.45), pitch: 0.16 };
// 지금 고양이가 할 수 있는 비슷한 동작 (없으면 그냥 서 있음)
const OLD = { sit: ['sit'], walk: ['walk'], come: ['walk', 1], stretch: ['stand', 0, '없는 동작이라 서 있어요'], loaf: ['loaf'], cheer: ['sit', 0, '폴짝 뛰기만 해요', 1] };

const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setScissorTest(true);
const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
function cell(cat) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9dcc6');
  scene.add(new THREE.HemisphereLight('#fff7ea', '#b98f62', 1.7));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.7); sun.position.set(-2, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.4, bottom: -1.2, near: 1, far: 10 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshLambertMaterial({ color: '#d9b98c' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  cat.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) o.castShadow = true; });
  scene.add(cat); return { scene, cat };
}
const cells = [makeCat(id), makeNewCat(id)].map(cell);
const NAMES = ['지금 고양이', '새 고양이'], SUBS = ['', '얼굴은 그대로, 몸만 새로'];
$('caps').replaceChildren(...NAMES.map((n, i) => { const d = document.createElement('div'); d.append(n, Object.assign(document.createElement('small'), { textContent: SUBS[i] })); return d; }));

function bar() {
  const b = (label, on, fn) => { const e = document.createElement('button'); e.textContent = label; e.className = on ? 'on' : ''; e.setAttribute('aria-pressed', on); e.onclick = () => { fn(); bar(); }; return e; };
  const line = () => document.createElement('i');
  $('bar').replaceChildren(b('차례로 보기', S.auto, () => { S.auto = true; }), ...POSES.map(([k, n]) => b(n, !S.auto && S.p === k, () => { S.auto = false; S.p = k; })), line(),
    b('가까이', !S.far, () => { S.far = false; }), b('광장에서 보는 거리', S.far, () => { S.far = true; }));
}
bar();
const stage = $('stage'); let drag = null;
stage.onpointerdown = (e) => { drag = [e.clientX, e.clientY, S.yaw, S.pitch]; stage.setPointerCapture(e.pointerId); };
stage.onpointermove = (e) => { if (drag) { S.yaw = drag[2] + (e.clientX - drag[0]) * 0.01; S.pitch = Math.max(0.02, Math.min(1.3, drag[3] + (e.clientY - drag[1]) * 0.006)); } };
stage.onpointerup = stage.onpointercancel = () => { drag = null; };

let clock = 0, last = performance.now(), W = 0, Hh = 0;
function draw(t) {
  if (S.auto) S.p = POSES[Math.floor(t / 5.2) % POSES.length][0];
  const o = OLD[S.p], sub = $('caps').firstChild.lastChild; if (sub.textContent !== (o[2] || '')) sub.textContent = o[2] || '';
  const old = cells[0].cat; old.userData.fx.tailUp = o[1] ? 1 : 0; old.userData.fx.hop = o[3] ? Math.max(0, Math.sin(t * 7.5)) * 0.11 : 0; old.userData.anim(t, o[0]);
  for (const c of cells.slice(1)) c.cat.userData.anim(t, S.p);
  const w = stage.clientWidth, h = stage.clientHeight; if (w !== W || h !== Hh) { R.setSize((W = w), (Hh = h), false); }
  const cw = w / 2, d = (S.far ? 9 : 3.1) * Math.max(1, 0.72 / (cw / h));
  cam.aspect = cw / h; cam.updateProjectionMatrix();
  cam.position.set(0, 0.4 + Math.sin(S.pitch) * d, Math.cos(S.pitch) * d); cam.lookAt(0, 0.36, 0);
  cells.forEach((c, i) => { c.cat.rotation.y = S.yaw; R.setViewport(i * cw, 0, cw, h); R.setScissor(i * cw, 0, cw, h); R.render(c.scene, cam); });
}
function loop(now) { clock += Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; draw(freeze ?? clock); requestAnimationFrame(loop); }
window.__cat = { S, cells, draw, R };
if (freeze == null) requestAnimationFrame(loop); else { draw(0); draw(1e-3); draw(freeze); window.ready = 1; }
