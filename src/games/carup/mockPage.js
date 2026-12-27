// 🚗 '강화하시고, 출발!' 1단계 차 모습 시안 (/carup-mock.html)
//  - 서버·SQL 없음 · 1~13강 · 차 5종 · 5대 나란히(3·5·8·11·13강) · 찌그러짐 비교 · 낮/저녁/밤 · 달리기 연출
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CARUP_CARS, CARUP_LEVELS, CARUP_TIERS, LINEUP_LEVELS, MAX_LEVEL, tierOfLevel } from './levels.js';
import { buildTunedCar } from './carTuner.js';
import { skyEnv } from './skyEnv.js';

const q = new URLSearchParams(location.search);
const state = {
  mode: ['single', 'lineup', 'dented'].includes(q.get('mode')) ? q.get('mode') : 'single',
  car: CARUP_CARS.some((c) => c.id === q.get('car')) ? q.get('car') : 'roadster',
  lv: Math.max(1, Math.min(MAX_LEVEL, parseInt(q.get('lv') || '1', 10) || 1)),
  time: ['day', 'dusk', 'night'].includes(q.get('time')) ? q.get('time') : 'dusk',
  drive: q.get('drive') === '1',
  boost: q.get('boost') === '1',
  doors: q.get('doors') === '1',
  dented: q.get('dented') === '1',
  real: q.get('look') === 'new', // '광장 톤의 실차' 시안 (carup.md 3-2, 로드스터만)
};
if (q.get('shot') === '1') document.body.classList.add('shot');

// ── 렌더러 · 장면 · 카메라
const canvas = document.getElementById('cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
// 은은한 스튜디오 반사 환경 (크롬·금·백금·유리가 까맣게 죽지 않고 반짝이게)
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.65;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.2, 260);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 4;
controls.maxDistance = 44;

// ── 시간대별 하늘·빛 (진짜 PointLight 없음)
const LIGHT_CFG = {
  day: {
    top: '#5ea4e0', mid: '#a8d3f3', low: '#e6f1fa', fog: 0xdcebf7, snow: 0xeef3fa, road: 0xffffff,
    hemiUp: 0xf0f7ff, hemiDown: 0xd4dfe8, hemiI: 1.45,
    sunCol: 0xfff5e0, sunI: 1.9, sunPos: [-18, 28, 24], envI: 0.78,
    sea: 0x62a4cc, night: 0, lampGlow: 0, stars: 0,
  },
  dusk: {
    top: '#445285', mid: '#927fa6', low: '#f2bd98', fog: 0xd2b7c4, snow: 0xe2e8f3, road: 0xf0e8f0,
    hemiUp: 0xd6d9f5, hemiDown: 0x8e86a2, hemiI: 1.35,
    sunCol: 0xffcfa0, sunI: 1.85, sunPos: [-18, 24, 24], envI: 0.66,
    sea: 0x4b749c, night: 0.62, lampGlow: 0.56, stars: 0.15,
  },
  night: {
    top: '#0c1538', mid: '#1f2f66', low: '#3d518f', fog: 0x22305c, snow: 0x7c8db8, road: 0x6f83b0,
    hemiUp: 0x7a96e0, hemiDown: 0x354370, hemiI: 0.74,
    sunCol: 0xc8d8ff, sunI: 0.80, sunPos: [16, 24, 22], envI: 0.42,
    sea: 0x16294a, night: 1, lampGlow: 0.82, stars: 1,
  },
};

const skyCanvas = document.createElement('canvas');
skyCanvas.width = 4; skyCanvas.height = 256;
const skyTex = new THREE.CanvasTexture(skyCanvas);
skyTex.colorSpace = THREE.SRGBColorSpace;
const skyGeo = new THREE.SphereGeometry(140, 24, 16);
const skyUv = skyGeo.attributes.uv;
const skyPos = skyGeo.attributes.position;
for (let i = 0; i < skyUv.count; i++) skyUv.setY(i, Math.max(0, skyPos.getY(i) / 140));
scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })));

// 별
const starGeo = new THREE.BufferGeometry();
const starPts = [];
for (let i = 0; i < 220; i++) {
  const th = Math.random() * Math.PI * 2;
  const phi = 0.08 + Math.random() * 1.1;
  const r = 128;
  starPts.push(Math.cos(th) * Math.cos(phi) * r, Math.sin(phi) * r, Math.sin(th) * Math.cos(phi) * r);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
const starMat = new THREE.PointsMaterial({ color: 0xfff8e6, size: 0.85, transparent: true, opacity: 0, fog: false });
scene.add(new THREE.Points(starGeo, starMat));

const hemi = new THREE.HemisphereLight(0xb7bce0, 0x706c85, 1.25);
const sun = new THREE.DirectionalLight(0xffc088, 1.65);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 4, far: 95 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
scene.add(hemi, sun);
scene.fog = new THREE.Fog(0xcab0be, 36, 125);

// ── 겨울 바닷가 광장 무대 (참고 그림 v2 1·2·4번 톤)
function makeRoadTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#dde5f2';
  g.fillRect(0, 0, 256, 256);
  // 연한 돌 블록 무늬
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      const off = (y % 2) * 32;
      g.fillStyle = (x + y) % 2 ? 'rgba(170,185,208,0.34)' : 'rgba(192,205,224,0.28)';
      g.beginPath();
      g.roundRect((x * 64 + off + 4) % 256, y * 32 + 4, 54, 24, 5);
      g.fill();
    }
  }
  // 눈 살짝 덮인 가장자리
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, 'rgba(235,242,252,0.85)');
  gr.addColorStop(0.16, 'rgba(235,242,252,0)');
  gr.addColorStop(0.84, 'rgba(235,242,252,0)');
  gr.addColorStop(1, 'rgba(235,242,252,0.85)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 6);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const lampGlowTex = makeGlowTex();

const snowGround = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 72),
  new THREE.MeshStandardMaterial({ color: 0xeaf0f9, roughness: 0.92, flatShading: true }),
);
snowGround.rotation.x = -Math.PI / 2;
snowGround.position.set(0, 0, 18);
snowGround.receiveShadow = true;
scene.add(snowGround);

// 가운데 달리는 돌길 띠 (drive 켜면 뒤로 흐름)
const roadTex = makeRoadTex();
const roadStrip = new THREE.Mesh(
  new THREE.PlaneGeometry(6.8, 56),
  new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 }),
);
roadStrip.rotation.x = -Math.PI / 2;
roadStrip.position.set(0, 0.012, 8);
roadStrip.receiveShadow = true;
scene.add(roadStrip);

// 뒤쪽 바다
const seaMat = new THREE.MeshStandardMaterial({ color: 0x456b8e, roughness: 0.35, metalness: 0.15, flatShading: true });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(280, 140), seaMat);
sea.rotation.x = -Math.PI / 2;
sea.position.set(0, -1.6, -86);
scene.add(sea);

// 바다 앞 낮은 돌 난간
const wallMat = new THREE.MeshStandardMaterial({ color: 0xbec6d4, roughness: 0.88, flatShading: true });
const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fc, roughness: 0.95, flatShading: true });
const wallBar = new THREE.Mesh(new THREE.BoxGeometry(84, 0.9, 0.7), wallMat);
wallBar.position.set(0, 0.45, -17.5);
wallBar.receiveShadow = true; wallBar.castShadow = true;
scene.add(wallBar);
const wallCap = new THREE.Mesh(new THREE.BoxGeometry(84.4, 0.22, 0.95), snowCapMat);
wallCap.position.set(0, 0.98, -17.5);
scene.add(wallCap);
for (let x = -36; x <= 36; x += 6) {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.95), wallMat);
  post.position.set(x, 0.62, -17.5);
  post.castShadow = true;
  scene.add(post);
}

// 바다 위 작은 유빙 + 멀리 눈 덮인 낮은 언덕
const iceMat = new THREE.MeshStandardMaterial({ color: 0xe6f2ff, roughness: 0.8, flatShading: true });
for (const [x, z, sx, sz] of [[-18, -32, 3.6, 2.2], [8, -38, 4.2, 2.6], [24, -29, 3.2, 2.0], [-30, -45, 5.2, 3.1]]) {
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.15, 0.45, 6), iceMat);
  fl.scale.set(sx, 1, sz);
  fl.position.set(x, -1.42, z);
  scene.add(fl);
}
for (const [x, z, r, h] of [[-48, -72, 28, 10], [-20, -82, 24, 8], [52, -78, 30, 11]]) {
  const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), snowCapMat);
  hill.scale.set(1.4, 0.75, 1.0);
  hill.position.set(x, h * 0.22 - 2.0, z);
  scene.add(hill);
}

// 눈 덮인 로우폴리 소나무
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4430, roughness: 0.9, flatShading: true });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b7059, roughness: 0.9, flatShading: true });
function addPine(x, z, s = 1) {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6), trunkMat);
  tr.position.y = 0.8; tr.castShadow = true; g.add(tr);
  for (let i = 0; i < 3; i++) {
    const r = 1.85 - i * 0.42;
    const h = 2.0 - i * 0.25;
    const y = 1.8 + i * 1.15;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), leafMat);
    c.position.y = y; c.castShadow = true; g.add(c);
    const sn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, h * 0.56, 7), snowCapMat);
    sn.position.y = y + h * 0.28; g.add(sn);
  }
  g.scale.setScalar(s);
  g.position.set(x, 0, z);
  scene.add(g);
}
for (const [x, z, s] of [[-24, -14, 1.15], [-19.5, -19, 0.95], [-14.5, -15, 0.85], [16, -14.8, 1.0], [22, -19, 1.2], [28, -14.5, 0.95]]) {
  addPine(x, z, s);
}

// 가로등 (진짜 빛 대신 글로우 스프라이트 + 바닥 빛 웅덩이)
const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.6 });
const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe29c });
const lampHalos = [];
const lampPools = [];
function addLamp(x, z) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 4.3, 6), lampPostMat);
  p.position.y = 2.15; p.castShadow = true; g.add(p);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.46), lampBulbMat);
  head.position.y = 4.52; g.add(head);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.3, 4), lampPostMat);
  cap.rotation.y = Math.PI / 4; cap.position.y = 4.88; g.add(cap);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: lampGlowTex, color: 0xffd07a, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(2.4); halo.position.y = 4.52; g.add(halo);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: lampGlowTex, color: 0xffc66e, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.02; g.add(pool);
  g.position.set(x, 0, z);
  scene.add(g);
  lampHalos.push(halo);
  lampPools.push(pool);
}
for (const [x, z] of [[-12, -16.8], [0, -16.8], [12, -16.8], [-22, -16.8], [22, -16.8]]) addLamp(x, z);

const skyEnvs = {};
function applyTime(timeKey) {
  const c = LIGHT_CFG[timeKey] || LIGHT_CFG.dusk;
  const g = skyCanvas.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, c.top);
  gr.addColorStop(0.55, c.mid);
  gr.addColorStop(1, c.low);
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  skyTex.needsUpdate = true;

  scene.environment = state.real ? (skyEnvs[timeKey] ||= skyEnv(renderer, timeKey)) : envRT.texture;
  scene.fog.color.setHex(c.fog); renderer.toneMappingExposure = state.real ? 0.92 : 1.15;
  scene.environmentIntensity = c.envI;
  snowGround.material.color.setHex(c.snow);
  roadStrip.material.color.setHex(c.road);
  hemi.color.setHex(c.hemiUp);
  hemi.groundColor.setHex(c.hemiDown);
  hemi.intensity = c.hemiI * (state.real ? 0.42 : 1); // 새 모습은 하늘 반사가 밝기를 맡음
  sun.color.setHex(c.sunCol);
  sun.intensity = c.sunI;
  sun.position.set(...c.sunPos);
  seaMat.color.setHex(c.sea);
  starMat.opacity = c.stars;
  for (const h of lampHalos) h.material.opacity = c.lampGlow * 0.62;
  for (const p of lampPools) p.material.opacity = c.lampGlow * 0.3;
  roadStrip.visible = state.mode === 'single';
}

// ── 차 배치 관리
const carRoot = new THREE.Group();
scene.add(carRoot);
let activeCars = [];
let tNow = 0;

function clearCars() {
  for (const c of activeCars) c.dispose();
  activeCars = [];
}

function resetCamera() {
  if (state.mode === 'lineup') {
    camera.position.set(1.2, state.real ? 3.6 : 4.4, state.real ? 15.5 : 21.4);
    controls.target.set(0, 0.95, -0.2);
  } else if (state.mode === 'dented') {
    camera.position.set(0.6, 2.8, 10.6);
    controls.target.set(0, 0.85, 0.0);
  } else {
    const camPreset = q.get('cam');
    if (camPreset === 'rear') {
      camera.position.set(-4.3, 2.25, 6.2);
      controls.target.set(0, 0.85, 0.3);
    } else {
      camera.position.set(4.8, 2.65, 6.8);
      controls.target.set(0, 0.85, 0);
    }
  }
  controls.update();
}

function rebuildCars(keepCam = false) {
  clearCars();
  roadStrip.visible = state.mode === 'single';

  if (state.mode === 'lineup') {
    const list = state.real ? [1, 5, 8, 11] : LINEUP_LEVELS, spacing = state.real ? 4.1 : 4.95;
    list.forEach((lv, i) => {
      const car = buildTunedCar(state.car, { level: lv, dented: false, real: state.real });
      car.root.position.set((i - (list.length - 1) / 2) * spacing, 0, 0);
      // 3/4 앞모습이 잘 보이게 살짝 비스듬히 정렬 (v2 참고 그림 1번 느낌)
      car.root.rotation.y = Math.PI - 0.34;
      carRoot.add(car.root);
      activeCars.push(car);
    });
  } else if (state.mode === 'dented') {
    const lv = Math.max(1, state.lv);
    const clean = buildTunedCar(state.car, { level: lv, dented: false, real: state.real });
    clean.root.position.set(-2.55, 0, 0);
    clean.root.rotation.y = Math.PI - 0.35;
    const broken = buildTunedCar(state.car, { level: lv, dented: true, real: state.real });
    broken.root.position.set(2.55, 0, 0);
    broken.root.rotation.y = Math.PI + 0.32;
    carRoot.add(clean.root, broken.root);
    activeCars.push(clean, broken);
  } else {
    const car = buildTunedCar(state.car, { level: state.lv, dented: state.dented, real: state.real });
    // 앞모습 촬영 시 바다·나무·가로등이 배경에 보이도록 차를 +z 쪽으로 돌림 (후면 프리셋은 -z 그대로)
    if (q.get('cam') !== 'rear') car.root.rotation.y = Math.PI;
    carRoot.add(car.root);
    activeCars.push(car);
  }

  // 상태 웜업 (스크린샷에서 바퀴 자국·연기·문 열림·변신 날개가 바로 보이도록)
  const warmSteps = state.drive || state.boost || state.doors || state.dented ? 18 : 1;
  const night = LIGHT_CFG[state.time].night;
  for (let i = 0; i < warmSteps; i++) {
    tNow += 0.06;
    for (const c of activeCars) {
      c.update(0.06, tNow, {
        drive: state.drive,
        boost: state.boost && c.lv >= 9,
        doors: state.doors && c.lv >= 11,
        night,
      });
    }
  }
  if (!keepCam) resetCamera();
  renderUI();
}

// ── UI 렌더링
const carBar = document.getElementById('car-bar');
const modeBar = document.getElementById('mode-bar');
const timeBar = document.getElementById('time-bar');
const lvInfo = document.getElementById('lv-info');
const lvRow = document.getElementById('lv-row');
const actRow = document.getElementById('act-row');

function mkBtn(parent, label, on, onClick, cls = '') {
  const b = document.createElement('button');
  b.textContent = label;
  if (cls) b.className = cls;
  if (on) b.classList.add('on');
  b.onclick = onClick;
  parent.append(b);
  return b;
}

function renderUI() {
  carBar.innerHTML = '';
  for (const c of CARUP_CARS) {
    mkBtn(carBar, c.name, state.car === c.id, () => { state.car = c.id; rebuildCars(true); });
  }

  modeBar.innerHTML = '';
  for (const [id, label] of [['single', '🔍 한 대'], ['lineup', '🚗 5대 나란히'], ['dented', '💥 찌그러짐 비교']]) {
    mkBtn(modeBar, label, state.mode === id, () => {
      state.mode = id;
      if (id === 'lineup') { state.drive = true; state.boost = true; state.doors = true; }
      if (id === 'dented' && state.lv < 8) state.lv = 8;
      rebuildCars(false);
    });
  }

  timeBar.innerHTML = '';
  for (const [id, label] of [['day', '☀️ 낮'], ['dusk', '🌇 저녁'], ['night', '🌙 밤']]) {
    mkBtn(timeBar, label, state.time === id, () => { state.time = id; applyTime(id); renderUI(); });
  }

  mkBtn(timeBar, state.real ? '✨ 새 모습' : '지금 모습', state.real, () => { state.real = !state.real; if (state.real) state.car = 'roadster'; applyTime(state.time); rebuildCars(true); });

  // 하단 단계 설명
  const meta = CARUP_LEVELS[state.lv];
  const tier = tierOfLevel(state.lv);
  if (state.mode === 'lineup') {
    lvInfo.innerHTML = `<span class="tier-badge" style="background:${CARUP_TIERS.gold.color}">진화</span> <b>1강(순정) · 5강(은·튜닝카) · 8강(금·스포츠카) · 11강(백금·하이퍼카) · 13강(변신)</b> 나란히 보기`;
  } else if (state.mode === 'dented') {
    lvInfo.innerHTML = `<span class="tier-badge" style="background:#ef4444;color:#fff">찌그러짐</span> 왼쪽: 멀쩡한 <b>${state.lv}강</b> · 오른쪽: 3단계 이상 떨어져 찌그러진 내 차`;
  } else {
    lvInfo.innerHTML = `<span class="tier-badge" style="background:${tier.color}">${tier.name}</span> <b>${state.lv}강 · ${meta.label}</b> — ${meta.desc} <span style="opacity:.7">(${meta.when})</span>${state.dented ? ' <span style="color:#fca5a5">· 💥 찌그러짐</span>' : ''}`;
  }

  // 1~13강 버튼
  lvRow.hidden = state.mode === 'lineup';
  lvRow.innerHTML = '';
  for (let i = 1; i <= MAX_LEVEL; i++) {
    const t = tierOfLevel(i);
    const b = mkBtn(lvRow, `${i}`, state.lv === i, () => { state.lv = i; rebuildCars(true); });
    b.style.borderColor = state.lv === i ? '#fff' : t.color;
    b.title = `${i}강 (${t.name}): ${CARUP_LEVELS[i].label}`;
  }

  // 동작 버튼
  actRow.innerHTML = '';
  mkBtn(actRow, state.drive ? '🛞 달리기 ON' : '🛞 달리기', state.drive, () => { state.drive = !state.drive; renderUI(); });
  const canBoost = state.mode !== 'single' || state.lv >= 9;
  const boostBtn = mkBtn(actRow, state.boost && canBoost ? '🔥 부스터 ON' : '🔥 부스터', state.boost && canBoost, () => { state.boost = !state.boost; renderUI(); });
  boostBtn.disabled = !canBoost;
  const jumpBtn = mkBtn(actRow, '🦘 점프', false, () => { for (const c of activeCars) c.triggerJump(); });
  jumpBtn.disabled = state.mode === 'single' && state.lv < 10;
  const canDoors = state.mode !== 'single' || state.lv >= 11;
  const doorBtn = mkBtn(actRow, state.doors && canDoors ? '🚪 문 닫기' : '🚪 문 열기', state.doors && canDoors, () => { state.doors = !state.doors; renderUI(); });
  doorBtn.disabled = !canDoors;
  const arrBtn = mkBtn(actRow, '✨ 전용 등장', false, () => { for (const c of activeCars) c.triggerArrival(); });
  arrBtn.disabled = state.mode === 'single' && state.lv < 13;
  if (state.mode === 'single') {
    mkBtn(actRow, state.dented ? '💥 찌그러짐 ON' : '💥 찌그러짐', state.dented, () => { state.dented = !state.dented; rebuildCars(true); }, 'dent');
  }
}

addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') resetCamera();
  if (e.key === ' ') { e.preventDefault(); for (const c of activeCars) c.triggerJump(); }
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
renderer.setSize(innerWidth, innerHeight);

// ── 시작 & 루프
applyTime(state.time);
rebuildCars(false);

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  tNow += dt;
  const night = LIGHT_CFG[state.time].night;
  if (state.drive && state.mode === 'single') {
    roadTex.offset.y = (roadTex.offset.y + dt * (state.boost ? 1.85 : 1.05)) % 1;
  }
  for (const c of activeCars) {
    c.update(dt, tNow, {
      drive: state.drive,
      boost: state.boost && c.lv >= 9,
      doors: state.doors && c.lv >= 11,
      night,
    });
  }
  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

// Playwright / 디버그 훅
window.__carupMock = {
  setCam(pos, target) {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
    renderer.render(scene, camera);
  },
  setState(next) {
    Object.assign(state, next);
    applyTime(state.time);
    rebuildCars(false);
    renderer.render(scene, camera);
  },
  step(sec = 0.5) {
    const n = Math.max(1, Math.round(sec / 0.05));
    const night = LIGHT_CFG[state.time].night;
    for (let i = 0; i < n; i++) {
      tNow += 0.05;
      for (const c of activeCars) {
        c.update(0.05, tNow, {
          drive: state.drive,
          boost: state.boost && c.lv >= 9,
          doors: state.doors && c.lv >= 11,
          night,
        });
      }
    }
    renderer.render(scene, camera);
  },
  triggerJump() { for (const c of activeCars) c.triggerJump(); },
  triggerArrival() { for (const c of activeCars) c.triggerArrival(); },
  getState: () => ({ ...state }),
};
