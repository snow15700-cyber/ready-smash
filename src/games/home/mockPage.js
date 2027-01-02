// 🏠 내 집 0단계 시안 페이지 (home-mock.html) — 게임과 연결 없음. 왼쪽 = AI 참고 그림, 오른쪽 = 코드로 만든 3D 안.
// 주소: ?v=2-A (안 번호) · &grid=1 (0.5m 칸) · &cam=eye (캐릭터 시점) · &shot=1 (위 버튼 숨김, 비교 스크린샷용)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { HOUSE_PLANS } from './plans.js';
import { houseKit, setGrid } from './homeBuild.js';
import { FURN_VIEWS } from './furnishMock.js';
import { BUILDING_VIEWS } from './buildingsMock.js';
import { SURF_VIEWS } from './surfacesMock.js';
import { NEW_FURN_VIEWS } from './newFurnMock.js';
import { USE_VIEWS } from './furnUseMock.js';
import { NEIGHBOR_VIEWS } from '../npc/neighborFurnMock.js';

const REFS = {
  '0-1': ['원룸 — 바닷가 오두막', new URL('../../../docs/dev/ref/home/0-1-seaside-cabin.jpg', import.meta.url).href],
  '0-2': ['투룸 — 눈 오는 밤 통창', new URL('../../../docs/dev/ref/home/0-2-snowy-loft.jpg', import.meta.url).href],
  '0-3': ['쓰리룸 — 취미방', new URL('../../../docs/dev/ref/home/0-3-hobby-room.jpg', import.meta.url).href],
  '0-4': ['차고', new URL('../../../docs/dev/ref/home/0-4-garage.jpg', import.meta.url).href],
  '0-5': ['가구점', new URL('../../../docs/dev/ref/home/0-5-furniture-shop.jpg', import.meta.url).href],
  '0-7': ['부동산 — 지붕 위 큰 열쇠', new URL('../../../docs/dev/ref/home/0-7-key-roof-office.jpg', import.meta.url).href],
  map: ['광장 지도 — 위가 북쪽 · 왼쪽 아래 회색 건물 = 09시 주차 빌딩', ''],
  '0-6': ['기본 가구 8개', new URL('../../../docs/dev/ref/home/0-6-starter-8.jpg', import.meta.url).href],
  'N-1': ['새 가구 — 생활 가구 8', new URL('../../../docs/dev/ref/home/N-1-living.jpg', import.meta.url).href],
  'N-2': ['새 가구 — 🏓 탁구장 세트', new URL('../../../docs/dev/ref/home/N-2-pingpong.jpg', import.meta.url).href],
  'N-3': ['새 가구 — ❄️ 겨울 오두막 세트', new URL('../../../docs/dev/ref/home/N-3-winter.jpg', import.meta.url).href],
  'E-1': ['전시 — 🏓 탁구 전시 3개', new URL('../../../docs/dev/ref/home/E-1-pong-show.jpg', import.meta.url).href],
  'E-2': ['전시 — 🐟 수조 (작은·큰)', new URL('../../../docs/dev/ref/home/E-2-big-tank.jpg', import.meta.url).href],
  'E-3': ['전시 — 🐋 대어잡이 폴라로이드', new URL('../../../docs/dev/ref/home/E-3-polaroid.jpg', import.meta.url).href],
};
const SIZE = { 1: '원룸', 2: '투룸', 3: '쓰리룸', F: '가구', B: '건물', M: '광장 자리', W: '서쪽 새 땅', L: '섬 배치', S: '벽지·바닥', N: '새 가구', E: '전시', U: '쓰는 가구', K: '이웃의 가구' };
const ALL = [...HOUSE_PLANS, ...FURN_VIEWS, ...BUILDING_VIEWS, ...SURF_VIEWS, ...NEW_FURN_VIEWS, ...USE_VIEWS, ...NEIGHBOR_VIEWS];
const q = new URLSearchParams(location.search);
if (q.get('shot') === '1') document.body.classList.add('shot');

// ── 3D 무대
const canvas = document.getElementById('cv');
const ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
ren.setPixelRatio(Math.min(devicePixelRatio, 2));
ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
ren.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f4ead8');
const hemi = new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.5); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d8', 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
sun.position.set(-6, 14, 9); scene.add(sun); scene.add(sun.target);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 600);
const orbit = new OrbitControls(cam, canvas);
orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.47; orbit.minDistance = 1.5; orbit.maxDistance = 300;

const char = makeCharacter('#e0333c');
let house = null, kit = null, cur = null, grid = q.get('grid') === '1', eye = q.get('cam') === 'eye', spin = false;

function roomLabel(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(4, 8, 248, 64, 32); g.fill();
  g.fillStyle = '#2b2a33'; g.font = 'bold 34px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 41);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set(1.6, 0.5, 1); s.renderOrder = 5;
  return s;
}

function show(id) {
  const plan = ALL.find((p) => p.id === id) || HOUSE_PLANS[0];
  cur = plan;
  if (house) scene.remove(house);
  kit = houseKit();
  const info = plan.build(kit) || {};
  house = kit.root; scene.add(house);
  setGrid(kit, grid);
  // 방 이름표 (방이 둘 이상일 때)
  const named = kit.rooms.filter((r) => r.name);
  if (named.length > 1 && plan.size !== 'F') for (const r of named) { const s = roomLabel(r.name); s.position.set((r.x0 + r.x1) / 2, 3.1, (r.z0 + r.z1) / 2); house.add(s); }
  const [sx, sz] = info.spawn || [0, 0];
  char.group.position.set(sx, 0.05, sz); char.group.rotation.y = Math.PI * 0.85; house.add(char.group);
  // 글자
  document.getElementById('no').textContent = plan.id;
  document.getElementById('nm').textContent = `${SIZE[plan.size]} · ${plan.name}`;
  document.getElementById('nt').textContent = plan.note;
  const total = kit.rooms.reduce((a, r) => a + r.area, 0);
  const byName = {};
  for (const r of kit.rooms) { const n = r.name || '거실'; byName[n] = (byName[n] || 0) + r.area; }
  document.getElementById('nums').innerHTML = (Object.keys(byName).length > 1 ? Object.entries(byName).map(([n, a]) => `<span>${n} ${a.toFixed(1).replace('.0', '')}㎡</span>`).join('') : '')
    + (total ? `<span class="tot">바닥 ${total.toFixed(1).replace('.0', '')}㎡ · 0.5m 칸 ${Math.round(total / 0.25)}개</span>` : '');
  const L = info.light; // 🌙 불 끈 방 시안 (없으면 낮 빛)
  hemi.color.set(L?.sky || '#fff8ec'); hemi.groundColor.set(L?.ground || '#c9a57c'); hemi.intensity = L?.hemi ?? 1.5; sun.color.set(L?.sun || '#fff0d8'); sun.intensity = L?.sunI ?? 1.9; scene.background.set(L?.bg || '#f4ead8');
  lampK = info.lampK || 1;
  const [rt, src] = REFS[plan.ref] || ['', ''];
  const img = document.getElementById('refimg'); img.style.visibility = src ? 'visible' : 'hidden'; if (src) img.src = src;
  const note = document.getElementById('refnote'); note.style.display = src ? 'none' : 'block';
  note.textContent = '';
  document.getElementById('reftag').textContent = `참고 그림 ${plan.ref} · ${rt}`;
  // 카메라: 집 전체가 보이게 (앞오른쪽 위)
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const r of kit.rooms) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, span = Math.max(x1 - x0, (z1 - z0) * 1.25) * (plan.size === 'F' ? 0.92 : 1);
  home = { target: new THREE.Vector3(cx, 0.9, cz), pos: new THREE.Vector3(cx, 0.9, cz).add(new THREE.Vector3(0.62, 0.82, 1).normalize().multiplyScalar(span * 2.05 + 4)) };
  if (info.cam) home = { target: new THREE.Vector3(...info.cam.target), pos: new THREE.Vector3(...info.cam.target).add(new THREE.Vector3(...info.cam.dir).normalize().multiplyScalar(info.cam.dist)) };
  // 시안용 카메라 바꾸기: &ct=x,y,z (보는 곳) &cd=dx,dy,dz (방향) &cr=거리 · &fov=도
  if (q.get('ct')) { const T = q.get('ct').split(',').map(Number), D = (q.get('cd') || '0.02,2.4,1').split(',').map(Number); home = { target: new THREE.Vector3(...T), pos: new THREE.Vector3(...T).add(new THREE.Vector3(...D).normalize().multiplyScalar(+(q.get('cr') || 60))) }; }
  if (q.get('fov')) { cam.fov = +q.get('fov'); cam.updateProjectionMatrix(); }
  char.group.visible = !info.noChar;
  setView();
  if (plan.size === 'K' || plan.size === 'U' || plan.size === 'M' || plan.size === 'W' || plan.size === 'L' || plan.size === 'S') { const ov = document.querySelector('.ref'); ov.style.display = 'none'; document.querySelector('main').style.gridTemplateColumns = '1fr'; } else { document.querySelector('.ref').style.display = ''; document.querySelector('main').style.gridTemplateColumns = ''; }
  for (const b of document.querySelectorAll('nav button[data-v]')) b.classList.toggle('on', b.dataset.v === plan.id);
  if (!q.get('ct')) history.replaceState(null, '', `?v=${plan.id}${grid ? '&grid=1' : ''}${eye ? '&cam=eye' : ''}${q.get('shot') === '1' ? '&shot=1' : ''}`);
}
let home = null, lampK = 1;
function setView() {
  if (eye) {
    const p = char.group.position.clone();
    orbit.target.copy(p).add(new THREE.Vector3(0, 0.9, -1.2));
    cam.position.copy(p).add(new THREE.Vector3(1.6, 2.6, 4.2));
  } else { orbit.target.copy(home.target); cam.position.copy(home.pos); }
  orbit.update();
  document.getElementById('bEye').classList.toggle('on', eye);
  document.getElementById('bGrid').classList.toggle('on', grid);
}

// ── 위 버튼 (묶음 1 = 집 모양 · 2 = 가구 · 3 = 차고·가구점은 다음 묶음에서)
const nav = document.getElementById('nav');
for (const s of [1, 2, 3, 'F', 'N', 'E', 'U', 'K', 'B', 'M', 'W', 'L', 'S']) {
  const g = document.createElement('div'); g.className = 'grp';
  g.innerHTML = `<b>${SIZE[s]}</b>` + ALL.filter((p) => p.size === s).map((p) => `<button data-v="${p.id}">${p.id} ${p.name}</button>`).join('');
  nav.appendChild(g);
}
nav.addEventListener('click', (e) => { const v = e.target.closest('button[data-v]')?.dataset.v; if (v) show(v); });
document.getElementById('bGrid').onclick = () => { grid = !grid; setGrid(kit, grid); setView(); };
document.getElementById('bEye').onclick = () => { eye = !eye; setView(); };
document.getElementById('bSpin').onclick = (e) => { spin = !spin; orbit.autoRotate = spin; e.target.classList.toggle('on', spin); };
orbit.autoRotateSpeed = 1.2;

// 누르면 움직이는 가구 (g.userData.tap) — 끌어서 돌린 것은 빼고
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
  // 숨긴 캐릭터는 빼고
  const shown = (q) => { for (; q; q = q.parent) if (!q.visible) return false; return true; }; let o = ray.intersectObject(house, true).find((h) => shown(h.object))?.object;
  while (o && !o.userData.tap) o = o.parent; o?.userData.tap();
});

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ren.getPixelRatio()) || canvas.height !== Math.round(h * ren.getPixelRatio())) { ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
}
show(q.get('v') || HOUSE_PLANS[0].id);
let frames = 0;
ren.setAnimationLoop(() => {
  resize(); orbit.update();
  const t = performance.now() / 1000; house?.traverse((o) => o.userData.tick?.(t)); if (lampK > 1) house?.traverse((o) => { if (o.isPointLight && o.intensity < 1.2) o.intensity *= lampK; }); // 수조 물고기·시계·불·흔들의자
  ren.render(scene, cam);
  if (++frames === 3) window.__ready = true; // 스크린샷 신호
});
window.__home = { show, HOUSE_PLANS };
