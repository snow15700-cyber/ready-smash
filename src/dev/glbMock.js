// 📦 코드로 만든 모형 ↔ 무료 GLB 비교 시안 (glb-mock.html, docs/dev/glb.md). 게임에는 아직 안 들어감.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeModel, KIT } from '../games/fishing/models.js';
import { makeFurniture } from '../games/home/furniture.js';
import { toon as homeToon } from '../games/home/homeBuild.js';

const loader = new GLTFLoader();
const load = (url) => loader.loadAsync(url);

// 길이 L(가로 또는 옆)에 맞추고 가운데로. floor = 바닥에 앉히기
function fit(obj, L, { floor = false, turn = 0 } = {}) {
  const g = new THREE.Group(); obj.rotation.y = turn; g.add(obj); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g, true), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = L / s.x;
  obj.scale.multiplyScalar(k); obj.position.set(-c.x * k, (floor ? -box.min.y : -c.y) * k, -c.z * k);
  return g;
}
// 뼈대가 있는 모형도 되는 테두리: 같은 자리 꼭짓점의 법선을 평균 내 틈이 안 벌어지게 부풀림. w = 화면(세계) 두께
function addOutline(root, w) {
  root.updateMatrixWorld(true);
  const list = []; root.traverse((m) => { if (m.isMesh && !m.userData.noOutline) list.push(m); });
  for (const m of list) {
    const geo = m.geometry, P = geo.attributes.position, N = geo.attributes.normal, sum = new Map(), key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(5)).join();
    for (let i = 0; i < P.count; i++) { const k = key(i), v = sum.get(k) || new THREE.Vector3(); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); sum.set(k, v); }
    const a = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) sum.get(key(i)).clone().normalize().toArray(a, i * 3);
    geo.setAttribute('smoothN', new THREE.BufferAttribute(a, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(a.slice(), 3)); // 각진 면도 부드럽게
    // 모형 자체 단위 → 세계 단위 배율 (뼈대가 있으면 뼈까지 거친 크기로 잼)
    geo.computeBoundingBox(); const raw = geo.boundingBox.getSize(new THREE.Vector3()).length(), real = new THREE.Box3().setFromObject(m, true).getSize(new THREE.Vector3()).length();
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2340, side: THREE.BackSide }), off = w * raw / real;
    mat.onBeforeCompile = (s) => { s.vertexShader = 'attribute vec3 smoothN;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + smoothN * ${off.toFixed(6)};`); };
    mat.customProgramCacheKey = () => 'ol' + off.toFixed(6);
    const o = m.isSkinnedMesh ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
    if (m.isSkinnedMesh) o.bind(m.skeleton, m.bindMatrix);
    o.userData.noOutline = true; o.frustumCulled = false; m.parent.add(o); o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale);
  }
}
const recolor = (root, map, toon) => root.traverse((m) => { if (m.isMesh) m.material = toon(map[m.material.name] ?? 0xff00ff); });

// 물고기: 색을 바꾸고 지느러미는 양면·테두리 없이
function keepFins(obj, map, toon) {
  const fins = [], eyes = []; obj.traverse((m) => { if (m.isMesh && /Fins/.test(m.material.name)) fins.push(m); if (m.isMesh && m.material.name === 'Eyes') eyes.push(m); });
  recolor(obj, map, toon);
  for (const m of fins) { m.material.side = THREE.DoubleSide; m.userData.noOutline = true; }
  for (const m of eyes) m.userData.eyeMesh = true;
}
// 게임 물고기의 눈·볼터치·입을 붙임 (원래 눈은 숨김). 머리 뼈에 붙여 헤엄칠 때 같이 움직이게
function face(g, obj) {
  g.updateMatrixWorld(true);
  let eye = null; const bodies = []; obj.traverse((m) => { if (m.userData.eyeMesh) eye = m; else if (m.isMesh && !m.userData.noOutline) bodies.push(m); });
  const v = new THREE.Vector3(), box = new THREE.Box3(), P = eye.geometry.attributes.position, votes = {};
  for (let i = 0; i < P.count; i++) { eye.getVertexPosition(i, v).applyMatrix4(eye.matrixWorld); if (v.z > 0) box.expandByPoint(v); const b = eye.geometry.attributes.skinIndex.getX(i); votes[b] = (votes[b] || 0) + 1; }
  eye.visible = false; eye.userData.noOutline = true;
  const bone = eye.skeleton.bones[+Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0]], c = box.getCenter(new THREE.Vector3()), ray = new THREE.Raycaster();
  const put = (make, x, y, lift) => { for (const sz of [1, -1]) {
    ray.set(new THREE.Vector3(x, y, sz * 2), new THREE.Vector3(0, 0, -sz)); const hit = ray.intersectObjects(bodies, false)[0]; if (!hit) continue;
    const n = hit.normal.clone().transformDirection(hit.object.matrixWorld); if (n.z * sz < 0) n.negate(); n.lerp(new THREE.Vector3(0, 0, sz), 0.5).normalize();
    const o = make(); o.position.copy(hit.point).addScaledVector(n, lift); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    g.add(o); o.traverse((q) => { q.userData.noOutline = true; }); g.updateMatrixWorld(true); bone.attach(o);
  } };
  put(() => KIT.makeEye(1.05), c.x, c.y + 0.01, 0.02);
  put(() => KIT.makeBlush(1), c.x - 0.02, c.y - 0.12, 0.012);
  put(() => KIT.makeMouth('smile', 0.85), c.x + 0.13, c.y - 0.085, 0.012);
}
const FISH = '/models/fish/RedSnapper.glb', SOFA = '/models/home/Couch_Medium1.glb';
async function fishGlb(styled) {
  const gl = await load(FISH), obj = gl.scene;
  if (styled) keepFins(obj, { RedSnapper_Main: 0xf0705f, RedSnapper_Fins: 0xe0504a, RedSnapper_Light: 0xffe9dc, Eyes: 0x1c1a2a }, KIT.toon);
  const g = fit(obj, 0.95, { turn: Math.PI / 2 });
  obj.traverse((m) => { if (m.isMesh && /Fins/.test(m.material.name)) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; } }); // 지느러미는 얇은 한 겹이라 양쪽 다 보이게
  if (styled) { face(g, obj); addOutline(g, 0.014); }
  const mix = new THREE.AnimationMixer(obj); mix.clipAction(gl.animations.find((a) => /Swimming_Normal/.test(a.name))).play();
  g.userData.tick = (dt) => mix.update(dt);
  return g;
}
async function sofaGlb(styled) {
  const obj = (await load(SOFA)).scene;
  if (styled) recolor(obj, { Couch_Blue: 0xe9806e, Black: 0xb98450 }, homeToon);
  else obj.traverse((m) => { if (m.isMesh) m.material.metalness = 0; });
  return fit(obj, 1.42, { floor: true });
}
const sofaNow = () => { const g = new THREE.Group(); g.add(makeFurniture('sofa')); return g; };
const ROWS = [
  { name: '🐟 물고기 — 참돔', cy: 0, dist: 2.1, bg: '#bfe2f7', items: [
    ['① 지금 (코드)', '좌표를 하나하나 적어서 만든 것', () => makeModel('seabream')],
    ['② GLB 그대로', '받은 색 그대로 · 파일 151KB', () => fishGlb(false)],
    ['③ GLB + 우리 그림체', '색·그림자·테두리·눈·입을 게임 것으로', () => fishGlb(true)]] },
  { name: '🛋️ 가구 — 2인 소파', cy: 0.4, dist: 3.6, bg: '#f1e4cf', items: [
    ['① 지금 (코드)', '좌표를 하나하나 적어서 만든 것', async () => sofaNow()],
    ['② GLB 그대로', '받은 색 그대로 · 파일 22KB', () => sofaGlb(false)],
    ['③ GLB + 우리 그림체', '색·만화 그림자만 게임에 맞춤', () => sofaGlb(true)]] },
];

const canvas = document.getElementById('c'), ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.setScissorTest(true);
const views = [];
for (const r of ROWS) {
  const sec = document.createElement('section'); sec.innerHTML = `<h2>${r.name}</h2><div class="row"></div>`; document.getElementById('rows').append(sec);
  for (const [title, note, make] of r.items) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = `<div class="view"></div><div class="cap"><b>${title}</b><br>${note}<br><span>불러오는 중…</span></div>`; sec.lastChild.append(card);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(r.bg);
    scene.add(new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.6)); const sun = new THREE.DirectionalLight('#fff0d8', 1.9); sun.position.set(-6, 14, 9); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, r.cy + r.dist * 0.3, r.dist); cam.lookAt(0, r.cy, 0);
    const v = { el: card.firstChild, scene, cam, obj: null }; views.push(v);
    Promise.resolve().then(make).then((o) => {
      v.obj = o; scene.add(o); let tri = 0, draws = 0;
      o.traverse((m) => { if (m.isMesh) { draws += Array.isArray(m.material) ? m.material.length : 1; tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } });
      v.stat = { tri, draws }; card.querySelector('span').textContent = `삼각형 ${Math.round(tri).toLocaleString()}개 · 그리기 ${draws}번`;
    }).catch((e) => { console.error(e); card.querySelector('span').textContent = '못 불러왔어요: ' + e.message; });
  }
}
let yaw = -0.5, spin = !/[?&]still/.test(location.search), drag = null;
document.getElementById('spin').onclick = (e) => { spin = !spin; e.target.textContent = spin ? '돌리기 멈춤' : '다시 돌리기'; };
addEventListener('pointerdown', (e) => { if (e.target.classList.contains('view')) drag = e.clientX; });
addEventListener('pointermove', (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.01; drag = e.clientX; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drag = null; });
let last = performance.now();
ren.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; if (spin && drag == null) yaw += dt * 0.6;
  const W = innerWidth, H = innerHeight; const sz = ren.getSize(new THREE.Vector2()); if (sz.x !== W || sz.y !== H) ren.setSize(W, H, false);
  ren.setScissor(0, 0, W, H); ren.setClearColor(0, 0); ren.clear();
  for (const v of views) {
    const b = v.el.getBoundingClientRect(); if (!v.obj || b.bottom < 0 || b.top > H) continue;
    v.obj.rotation.y = yaw; v.obj.userData.anim?.(now / 1000); v.obj.userData.tick?.(dt);
    v.cam.aspect = b.width / b.height; v.cam.updateProjectionMatrix();
    ren.setViewport(b.left, H - b.bottom, b.width, b.height); ren.setScissor(b.left, H - b.bottom, b.width, b.height); ren.render(v.scene, v.cam);
  }
});
