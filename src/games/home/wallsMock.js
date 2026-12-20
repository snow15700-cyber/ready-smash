// 🧱 내 집 벽 다 메우기 시안 (home-walls-mock.html, docs/dev/home.md 9장) — 게임과 연결 없음.
// 잘라 낸 앞·오른쪽 벽을 높이 그대로 메우고, 3인칭에서 '바깥면이 카메라 쪽을 보는 벽'(+ 나를 가리는 안쪽 벽)을 3가지로 비켜 봄:
//   A 반투명 · B 쑥 내려가기(심즈식, 원래 인형집 높이 32cm로) · C 거의 투명 + 윤곽선
// 지붕은 밖에서 볼 때·1인칭에서만 보이고, 집 안 3인칭에선 숨김 (임시 박공 모양).
// 주소: ?v=2-A (집) · &m=all|A|B|C (나란히 / 한 안) · &cam=eye (1인칭) · &cam=out (밖에서 = 지붕) · &yaw=도 &pitch=도 &dist=m · &shot=1
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { HOUSE_PLANS } from './plans.js';
import { FURN_VIEWS } from './furnishMock.js';
import { makeFurniture } from './furniture.js';
import { houseKit, wall, rbox, toon, LOW_H, WALL_H, WALL_T } from './homeBuild.js';
import { buildRoof } from './roofs.js';

const q = new URLSearchParams(location.search);
if (q.get('shot') === '1') document.body.classList.add('shot');
const MODES = {
  A: ['반투명', '카메라 쪽 벽이 흐려져요 (20%)'],
  B: ['쑥 내려가기', '카메라 쪽 벽이 32cm로 낮아져요 (지금 인형집)'],
  C: ['거의 투명 + 윤곽선', '벽은 사라지고 테두리 선만'],
};
const FURNISHED = { '1-A': 'F-2', '2-A': 'F-3' };

// ── 무대
const canvas = document.getElementById('cv');
const ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
ren.setPixelRatio(Math.min(devicePixelRatio, 2));
ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
ren.outputColorSpace = THREE.SRGBColorSpace;
ren.setScissorTest(true);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfe6f2');
scene.add(new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.5));
const sun = new THREE.DirectionalLight('#fff0d8', 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
sun.position.set(-6, 14, 9); scene.add(sun); scene.add(sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshToonMaterial({ color: 0x9fcf7c }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(50, 1, 0.08, 200);
const orbit = new OrbitControls(cam, canvas);
orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.48; orbit.minDistance = 0.5; orbit.maxDistance = 30;
orbit.autoRotateSpeed = 1.5;
const char = makeCharacter('#e0333c');

let mode = q.get('m') || 'all', view = q.get('cam') || 'tp', plan = null, kit = null, house = null, roof = null, W = [], frames = [];

/* ── 벽 하나하나 준비: 재질 복사(흐리기용) · 낮은 짝꿍 벽(B) · 윤곽선(C) */
function prepWall(e) {
  const own = [];
  const cloneMats = (obj) => { const arr = [].concat(obj.material).map((m) => { const c = m.clone(); own.push(c); return c; }); obj.material = Array.isArray(obj.material) ? arr : arr[0]; };
  cloneMats(e.mesh);
  e.mesh.userData.trim?.traverse((o) => { if (o.isMesh) cloneMats(o); });
  e.mats = own.map((m) => { m.userData.op0 = m.opacity; m.userData.tr0 = m.transparent; return m; });
  e.k = 0;
  if (e.beam || e.h < 1.5) return e;
  const sa = e.sa || e.a, sb = e.sb || e.b, L = Math.hypot(sb[0] - sa[0], sb[1] - sa[1]);
  e.mid = [(sa[0] + sb[0]) / 2, (sa[1] + sb[1]) / 2];
  const ol = Math.hypot(e.off?.[0] || 0, e.off?.[1] || 0);
  e.out = ol > 1e-6 ? [e.off[0] / ol, e.off[1] / ol] : null; // 바깥벽이면 바깥 방향
  // B: 같은 자리 낮은 벽 (구멍 없음, 같은 재질) + 모서리 기둥
  const split = Array.isArray(e.mesh.material) && e.mesh.material.length === 3;
  const low = wall(kit.root, sa, sb, { h: LOW_H, split });
  low.material = e.mesh.material; low.visible = false;
  if (e.out) {
    const ux = (sb[0] - sa[0]) / L, uz = (sb[1] - sa[1]) / L, side = [].concat(e.mesh.material)[0];
    for (const x of [-WALL_T / 2, L + WALL_T / 2]) {
      const px = sa[0] + ux * x, pz = sa[1] + uz * x;
      if (kit.rooms.some((r) => px > r.x0 && px < r.x1 && pz > r.z0 && pz < r.z1)) continue;
      rbox(low, WALL_T - 0.004, LOW_H - 0.002, WALL_T - 0.004, side, x, (LOW_H - 0.002) / 2, 0, 0.02);
    }
  }
  low.userData.trim?.parent?.remove(low.userData.trim);
  e.low = low;
  // C: 윤곽선 (벽 판 앞·뒤 면, 바깥 네모 + 창·문 구멍)
  const pts = [], seg = (x0, y0, x1, y1) => { for (const z of [-WALL_T / 2 - 0.006, WALL_T / 2 + 0.006]) pts.push(x0, y0, z, x1, y1, z); };
  const rect = (x0, y0, x1, y1) => { seg(x0, y0, x1, y0); seg(x1, y0, x1, y1); seg(x1, y1, x0, y1); seg(x0, y1, x0, y0); };
  rect(0, 0, L, e.h);
  for (const hq of e.holes || []) {
    if (hq.k === 'win') rect(hq.u - hq.w / 2, hq.y0, hq.u + hq.w / 2, hq.y1);
    else if (hq.k === 'door') rect(hq.u - hq.w / 2, 0, hq.u + hq.w / 2, hq.h);
    else if (hq.k === 'round') for (let i = 0; i < 24; i++) { const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2; seg(hq.u + Math.cos(a0) * hq.r, hq.y + Math.sin(a0) * hq.r, hq.u + Math.cos(a1) * hq.r, hq.y + Math.sin(a1) * hq.r); }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  e.line = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
  e.line.visible = false; e.mesh.add(e.line);
  return e;
}

/* ── 지붕 (임시: 집 전체 네모 위 박공, 긴 쪽 = 용마루) — 밖에서 볼 때·1인칭만 */
function makeRoof() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const r of kit.rooms) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
  x0 -= WALL_T; x1 += WALL_T; z0 -= WALL_T; z1 += WALL_T;
  const g = new THREE.Group(), alongX = x1 - x0 >= z1 - z0, span = alongX ? z1 - z0 : x1 - x0, len = alongX ? x1 - x0 : z1 - z0;
  const rise = Math.min(1.6, span * 0.32), ov = 0.35, half = span / 2 + ov, slope = Math.hypot(half, rise * (half / (span / 2))) + 0.1;
  const ang = Math.atan2(rise, span / 2), tile = toon(0xd9774a), gable = new THREE.MeshToonMaterial({ color: 0xf5e8cf, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const m = rbox(g, len + ov * 2, 0.12, slope, tile, 0, 0, 0, 0.04);
    m.rotation.x = s * ang; m.position.set(0, WALL_H + rise / 2 - (ov * Math.tan(ang)) / 2 + 0.06, s * (span / 4 + ov / 2 - 0.02));
    m.castShadow = false;
  }
  const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rise); tri.lineTo(-span / 2, 0);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), gable); m.position.set(s * len / 2, WALL_H, 0); m.rotation.y = Math.PI / 2; g.add(m); }
  rbox(g, len + ov * 2 + 0.1, 0.16, 0.2, toon(0xb85d38), 0, WALL_H + rise + 0.08, 0, 0.05); // 용마루
  g.traverse((o) => { o.castShadow = false; });
  g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); if (!alongX) g.rotation.y = Math.PI / 2;
  return g;
}

function segCross(a, b, c, d) {
  const o = (p, r, s) => (r[0] - p[0]) * (s[1] - p[1]) - (r[1] - p[1]) * (s[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
// 이 벽을 비킬지: 바깥벽 = 바깥면이 카메라 쪽을 봄 · 안쪽 벽·보 = 카메라와 나 사이를 가림
function wantOf(e, cp, mp) {
  if (view !== 'tp') return 0;
  if (e.out) {
    const dx = cp[0] - e.mid[0], dz = cp[1] - e.mid[1], d = Math.hypot(dx, dz) || 1;
    const f = (dx * e.out[0] + dz * e.out[1]) / d;
    e.on = e.on ? f > 0.04 : f > 0.12; // 45도 근처에서 깜빡이지 않게 여유
    return e.on ? 1 : 0;
  }
  return segCross(cp, mp, e.a, e.b) ? 1 : 0;
}
function apply(e, m, k) {
  const fadeTo = m === 'A' ? 0.2 : m === 'C' ? 0.04 : 0.14;
  let op = 1;
  e.mesh.visible = true; e.mesh.scale.y = 1;
  if (e.mesh.userData.trim) e.mesh.userData.trim.visible = true;
  if (e.low) e.low.visible = false;
  if (e.line) e.line.visible = false;
  if (m === 'B' && e.low) {
    e.mesh.scale.y = 1 - (1 - LOW_H / e.h) * k;
    if (e.mesh.userData.trim) e.mesh.userData.trim.visible = k < 0.15;
    if (k > 0.97) { e.mesh.visible = false; e.low.visible = true; }
  } else op = 1 - (1 - fadeTo) * k;
  if (m === 'C' && e.line) { e.line.visible = k > 0.05; e.line.material.opacity = 0.95 * k; }
  for (const mt of e.mats) {
    const tr = op < 1 || mt.userData.tr0;
    if (mt.transparent !== tr) mt.needsUpdate = true;
    mt.transparent = tr; mt.opacity = (mt.userData.op0 ?? 1) * op; mt.depthWrite = op > 0.5;
  }
  e.mesh.castShadow = op > 0.5; // 흐린 벽은 그림자도 안 만듦 (방이 어두워지지 않게)
  for (const f of frames) if (f.w === e) f.obj.visible = m === 'B' ? k < 0.15 : k < 0.03; // 흐려지기 시작하면 아예 숨김 (12/19 사용자)
}

function show(id) {
  plan = HOUSE_PLANS.find((p) => p.id === id) || HOUSE_PLANS[3];
  if (house) { scene.remove(house); scene.remove(roof); }
  kit = houseKit({ closed: true });
  const fv = FURNISHED[plan.id] && FURN_VIEWS.find((v) => v.id === FURNISHED[plan.id]);
  const info = (fv || plan).build(kit) || {};
  house = kit.root; scene.add(house);
  // 앞벽에도 액자 하나 (흐려진 벽의 액자가 어떻게 되는지 보려고)
  frames = [];
  const fw = kit.walls.filter((e) => e.wasLow && Math.abs(e.b[1] - e.a[1]) < 1e-6).sort((a, b) => Math.abs(b.b[0] - b.a[0]) - Math.abs(a.b[0] - a.a[0]))[0];
  W = kit.walls.map(prepWall);
  if (fw) {
    const f = makeFurniture('frame'), z = fw.a[1];
    f.position.set((fw.a[0] + fw.b[0]) / 2 - 0.6, 1.6, z - 0.08); f.rotation.y = Math.PI; house.add(f);
    frames.push({ obj: f, w: fw });
  }
  roof = q.get('roof') === 'tmp' ? makeRoof() : buildRoof(plan.id); scene.add(roof); // 참고 그림 R-1~R-3대로 (&roof=tmp = 예전 임시 박공)
  const [sx, sz] = info.spawn || [0, 0];
  char.group.position.set(sx, 0.05, sz); char.group.rotation.y = Math.PI * 0.85; house.add(char.group);
  for (const b of document.querySelectorAll('nav button[data-v]')) b.classList.toggle('on', b.dataset.v === plan.id);
  setView(true);
  sync();
}

function setView(reset) {
  const p = char.group.position;
  const yaw = THREE.MathUtils.degToRad(+(q.get('yaw') ?? 32)), pitch = THREE.MathUtils.degToRad(+(q.get('pitch') ?? 38));
  if (view === 'eye') {
    char.group.visible = false;
    orbit.target.set(p.x - Math.sin(yaw) * 3, 1.15 + Math.max(0, +(q.get('up') ?? 0.9)), p.z - Math.cos(yaw) * 3); // 조금 올려다봄 (천장)
    cam.position.set(p.x, 1.2, p.z);
    orbit.minDistance = 0.5; orbit.maxPolarAngle = Math.PI * 0.95; // 1인칭은 올려다볼 수 있게 (천창)
  } else {
    char.group.visible = true; orbit.maxPolarAngle = Math.PI * 0.48;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const r of kit.rooms) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
    const dist = +(q.get('dist') ?? Math.max(7, Math.max(x1 - x0, z1 - z0) * 0.8 + 1));
    const t = view === 'out' ? new THREE.Vector3((x0 + x1) / 2, 1.2, (z0 + z1) / 2) : new THREE.Vector3(p.x * 0.5 + (x0 + x1) / 4, 0.9, p.z * 0.5 + (z0 + z1) / 4);
    if (reset || view === 'out') {
      orbit.target.copy(t);
      cam.position.copy(t).add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(view === 'out' ? +(q.get('dist') ?? Math.max(x1 - x0, z1 - z0) * 1.6 + 6) : dist));
    }
  }
  orbit.update();
}
function sync() {
  for (const b of document.querySelectorAll('nav button[data-m]')) b.classList.toggle('on', b.dataset.m === mode);
  for (const b of document.querySelectorAll('nav button[data-c]')) b.classList.toggle('on', b.dataset.c === view);
  const ms = mode === 'all' ? ['A', 'B', 'C'] : [mode];
  document.getElementById('labels').innerHTML = ms.map((m) => `<div><span><b>${m}</b>${MODES[m][0]}<small>${view === 'tp' ? MODES[m][1] : view === 'eye' ? '1인칭: 벽·지붕 모두 그대로' : '밖에서: 지붕 보임'}</small></span></div>`).join('');
  const u = new URLSearchParams({ v: plan.id, m: mode }); if (view !== 'tp') u.set('cam', view); if (q.get('shot') === '1') u.set('shot', '1');
  history.replaceState(null, '', `?${u}`);
}

// ── 위 버튼
const nav = document.getElementById('nav');
nav.innerHTML = `<div class="grp"><b>집</b>${HOUSE_PLANS.map((p) => `<button data-v="${p.id}">${p.id} ${p.name}</button>`).join('')}</div>`
  + `<div class="grp"><b>안</b><button data-m="all">3안 나란히</button>${Object.entries(MODES).map(([k, v]) => `<button data-m="${k}">${k} ${v[0]}</button>`).join('')}</div>`
  + '<div class="grp"><b>시점</b><button data-c="tp">3인칭</button><button data-c="eye">🧍 1인칭</button><button data-c="out">🏡 밖에서(지붕)</button><button id="bSpin">🔄 돌리기</button></div>';
nav.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) show(b.dataset.v);
  else if (b.dataset.m) { mode = b.dataset.m; sync(); }
  else if (b.dataset.c) { view = b.dataset.c; setView(true); sync(); }
  else if (b.id === 'bSpin') { orbit.autoRotate = !orbit.autoRotate; b.classList.toggle('on', orbit.autoRotate); }
});

show(q.get('v') || '2-A');
let last = performance.now(), frames0 = 0;
ren.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ren.getPixelRatio()) || canvas.height !== Math.round(h * ren.getPixelRatio())) ren.setSize(w, h, false);
  orbit.update();
  roof.visible = view !== 'tp';
  house.traverse((o) => { if (o.userData.eave) o.visible = !roof.visible; });
  roof.traverse((o) => { if (o.userData.outside) o.visible = view !== 'eye'; });
  const cp = [cam.position.x, cam.position.z], mp = [char.group.position.x, char.group.position.z];
  for (const e of W) { const want = wantOf(e, cp, mp); e.k += (want - e.k) * (1 - Math.exp(-dt * 10)); if (Math.abs(e.k - want) < 0.01) e.k = want; }
  const ms = mode === 'all' ? ['A', 'B', 'C'] : [mode], vw = w / ms.length;
  ms.forEach((m, i) => {
    for (const e of W) apply(e, m, e.k);
    ren.setViewport(i * vw, 0, vw, h); ren.setScissor(i * vw, 0, vw, h);
    cam.aspect = vw / h; cam.fov = view === 'eye' ? 70 : Math.min(80, Math.max(50, (2 * Math.atan(Math.tan(0.52) / cam.aspect) * 180) / Math.PI)); cam.updateProjectionMatrix();
    ren.render(scene, cam);
  });
  if (++frames0 === 4) window.__ready = true; // 스크린샷 신호
});
window.__walls = { show, get W() { return W; }, cam, orbit };
