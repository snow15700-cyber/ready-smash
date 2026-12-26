// 소풍길: 강가 잔디밭 ('09시까지 출근하세요' 소풍길 코스와 같은 자연)
// 눈 덮인 뾰족 산, 파란 강, 침엽수·동글 나무, 색색 꽃, 머리 위 삼각 깃발 줄, 초록 '공항' 이정표,
// 돗자리·도시락, 강가 조각배·조약돌, 시골길 울타리, 가끔 하늘을 지나가는 비행기, 꽃잎·나비.
// 가까운 물건의 모양·구운 그늘 = src/look/rooms/picnic/ (docs/dev/graphics/picnic.md). 여기는 먼 풍경·꽃·움직이는 것·빛·색감
// 반려동물: 토끼(돗자리 위 폴짝) + 거북이(느긋하게 구경)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded, canvasTex, glowSprite, std, addBox, petYaw, skyDome, makeDrift } from './arena-kit.js';
import { buildRabbit, buildTurtle } from './arena-pets.js';
import { makeCar, CAR_TYPES } from './arena-cars.js';
import { roomLook } from './look/build.js';
import { room, SUN, ROAD_X, MAT, sandR } from './look/rooms/picnic/parts.js';
import { makeGround, mountainMat, waveCut } from './look/rooms/picnic/ground.js';
import lightUrl from './look/rooms/picnic/light.webp';

const RIVER_X0 = -9, RIVER_X1 = -22;   // 강 (탁구대 왼쪽, A팀 기준)
const OPEN = [1.021, 1.009, 0.936];        // 구운 칸 바깥 땅의 밝기 (= 구운 그림의 탁 트인 곳)

// 09시 게임 소풍길의 나무 (침엽수 3단 원뿔 / 둥근 활엽수)
const trunkMat = std(0x8b5a2b);
const leafMats = [0x3c8a35, 0x4da23f, 0x68b34c].map((c) => std(c, { flatShading: true }));
function makeTree(rnd, s = 1) {
  const t = new THREE.Group();
  s *= 0.55 + rnd() * 0.45;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.45 * s, 3 * s, 6), trunkMat);
  trunk.position.y = 1.5 * s; t.add(trunk);
  const leaf = leafMats[Math.floor(rnd() * 3)];
  if (rnd() < 0.5) {
    [0, 1.6, 3.0].forEach((y, k) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry((2.6 - k * 0.6) * s, 3 * s, 7), leaf);
      c.position.y = (3.5 + y) * s; t.add(c);
    });
  } else {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4 * s, 0), leaf);
    ball.position.y = 4.5 * s; t.add(ball);
  }
  t.userData.s = s;
  return t;
}

// 여객기 (09시 게임 소풍길 도착지의 비행기를 하늘용으로 간단히). 앞 = +z
function buildPlane() {
  const plane = new THREE.Group();
  const white = std(0xf7f8fa, { metalness: 0.3, roughness: 0.35 });
  const grey = std(0xb8bec7, { metalness: 0.6, roughness: 0.3 });
  const navy = std(0x1e3a8a, { roughness: 0.4 });
  const accent = std(0xf59e0b, { roughness: 0.4 });
  const glassM = std(0x0f172a, { metalness: 0.8, roughness: 0.1 });
  const R = 3.2, L = 34;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 24), white); body.rotation.x = Math.PI / 2; plane.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), white); nose.scale.set(1, 0.95, 1.7); nose.position.set(0, -0.1, L / 2); plane.add(nose);
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(R, 0.6, 9, 24), white); tailCone.rotation.x = -Math.PI / 2; tailCone.position.set(0, 0.9, -L / 2 - 4.5); plane.add(tailCone);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.03, R + 0.03, L, 24, 1, true, Math.PI * 0.65, Math.PI * 0.7), navy);
  belly.rotation.x = Math.PI / 2; plane.add(belly);
  for (const sd of [-1, 1]) {
    addBox(plane, 0.08, 0.35, L, accent, sd * (R - 0.25), -0.9, 0);
    for (let z = L / 2 - 4; z > -L / 2 + 2; z -= 1.3) addBox(plane, 0.1, 0.55, 0.4, glassM, sd * (R - 0.05), 0.9, z);
  }
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.lineTo(18, -9); wingShape.lineTo(18, -11.5); wingShape.lineTo(0, -8); wingShape.lineTo(0, 0);
  for (const sd of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.5, bevelEnabled: false }), grey);
    wing.rotation.x = Math.PI / 2; wing.scale.x = sd; wing.position.set(sd * (R - 0.5), -1.2, 6); plane.add(wing);
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.25, 5.5, 18), grey); nac.rotation.x = Math.PI / 2; nac.position.set(sd * 8, -3.2, 5); plane.add(nac);
    const hs = addBox(plane, 8, 0.35, 3, grey, sd * 4.5, 1, -L / 2 - 4.5); hs.rotation.y = sd * 0.35;
    const logo = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), accent); logo.position.set(sd * 0.3, R + 4.8, -L / 2 - 4.5); logo.rotation.y = (sd * Math.PI) / 2; plane.add(logo);
  }
  const finShape = new THREE.Shape(); finShape.moveTo(0, 0); finShape.lineTo(-7, 0); finShape.lineTo(-10, 9); finShape.lineTo(-6.5, 9); finShape.lineTo(0, 0);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.5, bevelEnabled: false }), navy);
  fin.rotation.y = -Math.PI / 2; fin.position.set(0.25, R - 0.6, -L / 2 + 2); plane.add(fin);
  return plane;
}

// 뭉게구름 (흰 공 몇 개)
function makeCloud(rnd) {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0xdfe9f5, emissiveIntensity: 0.75 });
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(5 + rnd() * 4, 1), m);
    b.position.set((i - n / 2) * 6 + rnd() * 2, rnd() * 3, rnd() * 4);
    b.scale.y = 0.65; g.add(b);
  }
  return g;
}

// opt.keepOut = [x0, z0, x1, z1]: 🏠 내 집 창밖으로 쓸 때 집이 서는 땅 — 그 안의 물건·돗자리는 안 만듦
export function buildPicnic({ renderer, keepOut } = {}) {
  const look = roomLook(renderer, room, lightUrl), { root } = look;
  const rnd = seeded(27), rnd2 = seeded(91);
  const inHome = (x, z) => !!keepOut && x > keepOut[0] && z > keepOut[1] && x < keepOut[2] && z < keepOut[3];
  const ground = makeGround(look, { mat: !keepOut, open: OPEN });
  if (keepOut) { // 한 덩어리라 물건 가운데(piv)로 골라 뺌
    const m = root.children.find((o) => o.userData.piv), g = (m.geometry = m.geometry.clone()), pv = g.attributes.piv, ix = g.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) if (!inHome(pv.getX(ix[i]), pv.getZ(ix[i]))) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    g.setIndex(keep);
  }
  const blobs = []; // 꽃·나무 밑 부드러운 그늘 [x, z, 가로, 세로, 진하기] (해 반대쪽으로 길쭉)

  root.add(skyDome([[0, '#e6f4fc'], [0.12, '#cfe9fa'], [0.45, '#9ad0f7'], [1, '#5aa8ec']], 330)); root.children.at(-1).material.toneMapped = false; // 하늘은 색감 빼고 맑은 그대로
  const sunPos = new THREE.Vector3(-120, 170, -160);
  const sunGlow = glowSprite(0xfff4c8, 90, 0.9); sunGlow.material = sunGlow.material.clone(); sunGlow.material.fog = false; sunGlow.position.copy(sunPos); root.add(sunGlow);

  // ---------- 산 (멀리 빙 둘러서, 봉우리엔 눈 — 색은 ground.js mountainMat) ----------
  for (let i = 0; i < 210; i++) rnd(); // 예전 물결 몫 (산·나무가 예전과 같은 자리에 서게)
  const tints = ['#7fa978', '#8fb888', '#869ba6'].map((c) => new THREE.Color(c)), cones = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd() * 0.2;
    const d = 190 + rnd() * 70, h = 50 + rnd() * 75, r = 40 + rnd() * 40;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, c = tints[i % 3];
    const g = new THREE.ConeGeometry(r, h, 6), n = g.attributes.position.count, mt = new Float32Array(n * 4), tn = new Float32Array(n * 3);
    g.rotateY(rnd() * 3); g.translate(x, h / 2 - 2, z);
    for (let k = 0; k < n; k++) { mt.set([i, h, x, z], k * 4); tn.set([c.r, c.g, c.b], k * 3); }
    g.setAttribute('aMt', new THREE.BufferAttribute(mt, 4)); g.setAttribute('aTint', new THREE.BufferAttribute(tn, 3)); cones.push(g);
  }
  const mountains = new THREE.Mesh(mergeGeometries(cones), mountainMat()); mountains.userData.noBake = true; root.add(mountains);

  // ---------- 나무 (강 건너 숲, 길 건너 숲, 잔디밭 가장자리) ----------
  const tree = (x, z, s) => { const t = makeTree(rnd, s); t.position.set(x, 0, z); if (inHome(x, z)) return; root.add(t); const k = t.userData.s; blobs.push([x + 1.6 * k, z - 1.0 * k, 4.6 * k, 3.4 * k, 0.5], [x + 0.25 * k, z - 0.15 * k, 1.5 * k, 1.2 * k, 0.55]); };
  for (let z = -140; z < 140; z += 5) {
    tree(RIVER_X1 - 4 - rnd() * 30, z + rnd() * 4, 1);
    if (rnd() < 0.7) tree(RIVER_X1 - 20 - rnd() * 40, z + rnd() * 4, 1.2);
    tree(ROAD_X + 6 + rnd() * 30, z + rnd() * 4, 1);
    if (rnd() < 0.6) tree(ROAD_X + 25 + rnd() * 40, z + rnd() * 4, 1.2);
  }
  // 잔디밭 앞뒤 끝 (양 팀이 바라보는 쪽): 드문드문
  for (const sd of [-1, 1]) for (let i = 0; i < 16; i++) {
    const x = RIVER_X0 + 1 + rnd() * (ROAD_X - 4 - RIVER_X0), z = sd * (16 + rnd() * 60);
    tree(x, z, 0.9);
  }

  // ---------- 꽃 + 풀 (탁구대 주변·돗자리는 비워 둠). 가까운 꽃은 둥글게, 먼 꽃은 가볍게 ----------
  const flowerCols = ['#e0357f', '#f5b81f', '#f4f1ea', '#e2622f', '#8f62d0'];
  const M4 = new THREE.Matrix4(), col = new THREE.Color(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const onMat = (x, z) => Math.abs(x - MAT.x) < MAT.w / 2 + 0.12 && Math.abs(z - MAT.z) < MAT.d / 2 + 0.12;
  const list = [];
  for (let i = 0; i < 900; i++) {
    let x, z;
    do { x = RIVER_X0 + 0.5 + rnd() * (ROAD_X - 3.6 - RIVER_X0); z = (rnd() * 2 - 1) * 45; } while (Math.abs(x) < 3 && Math.abs(z) < 4.2);
    const s = 0.8 + rnd() * 0.6;
    if (x < sandR(z) - 0.3 || onMat(x, z) || inHome(x, z)) continue; // 모래밭 가운데는 비움
    list.push({ x, z, s, c: flowerCols[i % 5] });
  }
  const stemM = waveCut(new THREE.MeshLambertMaterial({ color: '#3f7f2c' })), petalM = waveCut(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }));
  const shade3 = (g, lo) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < p.count; i++) c.fill(lo + (1 - lo) * Math.min(1, ((p.getY(i) - min.y) / (max.y - min.y)) * 1.35), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }; // 아래쪽이 그늘진 색
  for (const near of [true, false]) {
    const L = list.filter((q) => (Math.hypot(q.x, q.z) < 14) === near);
    const petal = new THREE.InstancedMesh(shade3(new THREE.SphereGeometry(0.09, near ? 12 : 7, near ? 8 : 5).scale(1, 0.92, 1), 0.55), petalM, L.length);
    const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.01, 0.014, 0.22, near ? 6 : 3, 1, true), stemM, L.length);
    L.forEach(({ x, z, s, c }, i) => {
      M4.makeScale(s, s, s).setPosition(x, 0.25 * s, z); petal.setMatrixAt(i, M4); petal.setColorAt(i, col.set(c));
      M4.makeScale(1, s, 1).setPosition(x, 0.11 * s, z); stem.setMatrixAt(i, M4);
      blobs.push([x + 0.13 * s, z - 0.08 * s, 0.30 * s, 0.24 * s, 0.62]);
    });
    root.add(petal, stem);
  }
  // 뾰족 풀 포기: 세 가닥씩 모아서
  const TG = mergeGeometries([[0, 0, 0.24, 0], [0.045, 0.02, 0.17, -0.32], [-0.035, 0.035, 0.15, 0.36]].map(([x, z, h, t]) => shade3(new THREE.ConeGeometry(0.03, h, 4, 1, true).translate(0, h / 2 - 0.01, 0), 0.45).rotateZ(t).translate(x, 0, z)));
  for (let i = 0; i < 4200; i++) rnd(); // 예전 풀 몫 (뒤에 나오는 차·구름·나비가 예전과 같게)
  const tufts = [];
  for (let i = 0; i < 1500; i++) {
    const z = (rnd2() * 2 - 1) * 40, x = sandR(z) - 0.5 + rnd2() * (ROAD_X - 3.9 - sandR(z) + 0.5);
    if ((Math.abs(x) < 1.7 && Math.abs(z) < 2.2) || onMat(x, z) || inHome(x, z)) continue;
    tufts.push([x, z, 0.5 + rnd2() * 0.55, rnd2() * 6]);
  }
  const tuft = new THREE.InstancedMesh(TG, waveCut(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true })), tufts.length);
  tufts.forEach(([x, z, s, r], i) => { tuft.setMatrixAt(i, M4.compose(P3.set(x, 0, z), Q.setFromAxisAngle(Y, r), S3.set(s, s, s))); tuft.setColorAt(i, col.set(['#62a83a', '#74b544', '#559a34'][i % 3])); });
  root.add(tuft);
  // 부드러운 그늘 판 (꽃·나무 밑, 한 번에)
  const shTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) { const k = i / 8; gr.addColorStop(k, `rgba(255,255,255,${(1 - k * k) ** 2})`); } g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), waveCut(new THREE.MeshBasicMaterial({ map: shTex, color: '#12250a', transparent: true, opacity: 0.62, depthWrite: false })), blobs.length);
  Q.setFromAxisAngle(Y, Math.atan2(SUN[2], -SUN[0]));
  blobs.forEach(([x, z, a, b], i) => sh.setMatrixAt(i, M4.compose(P3.set(x, 0.012, z), Q, S3.set(a, 1, b))));
  sh.renderOrder = -1; root.add(sh);

  // ---------- 삼각 깃발 줄 (양 팀 앞쪽 머리 위에 하나씩. 기둥·줄은 rooms/picnic/parts.js) ----------
  const flagCols = ['#d92f33', '#ee8d12', '#1fa04e', '#2f6fd6', '#dc3d86', '#f4f0e4'];
  const HALF = 5.5, flags = [];
  for (const [zz, k] of [[-7, 0], [7, 3]]) for (let x = -HALF + 0.5, i = 0; x <= HALF - 0.4; x += 0.62, i++) if (!inHome(x + 0.5, zz)) flags.push({ x: x + 0.5, y: 3.59 - 0.6 * (1 - (x / HALF) ** 2), z: zz, rz: (x / HALF) * 0.2, ph: i * 0.7, c: flagCols[(i + k) % 6] });
  const flagGeo = new THREE.BufferGeometry(); // 아래로 갈수록 살짝 휜 삼각형 (천 느낌)
  { const p = [], n = [], ix = []; for (let j = 0; j <= 4; j++) for (const s of [-1, 1]) { const k = j / 4; p.push(s * 0.22 * (1 - k), -0.5 * k, 0.05 * Math.sin(k * 2.6)); n.push(0, 0, 1); if (j < 4) { const q = j * 2; if (s < 0) ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } flagGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); flagGeo.setIndex(ix); flagGeo.computeVertexNormals(); }
  const flag = new THREE.InstancedMesh(flagGeo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), flags.length), E = new THREE.Euler();
  flags.forEach((q, i) => flag.setColorAt(i, col.set(q.c)));
  const wave = (t) => { flags.forEach((q, i) => flag.setMatrixAt(i, M4.compose(P3.set(q.x, q.y, q.z), Q.setFromEuler(E.set(Math.sin(t * 2.2 + q.ph) * 0.25, 0, q.rz)), S3.set(1, 1, 1)))); flag.instanceMatrix.needsUpdate = true; };
  wave(0); flag.frustumCulled = false; root.add(flag);

  // ---------- '공항' 이정표 (09시 게임 소풍길과 같은 초록 표지판) ----------
  const signTex = canvasTex(512, 256, (g) => {
    const W = 512, H = 256;
    g.fillStyle = '#0b6b3a'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
    g.font = '900 64px sans-serif'; g.textAlign = 'left'; g.fillText('✈ 공항', 40, 86);
    g.font = '700 30px sans-serif'; g.fillStyle = '#d1fae5'; g.fillText('AIRPORT', 46, 150);
    g.fillStyle = '#ffffff'; g.font = '900 78px sans-serif'; g.textAlign = 'right'; g.fillText('4.8', W - 110, 128);
    g.font = '700 40px sans-serif'; g.fillText('km', W - 40, 142);
    g.beginPath(); g.moveTo(W / 2 - 22, 220); g.lineTo(W / 2 + 22, 220); g.lineTo(W / 2, 196); g.fill();
    g.fillRect(W / 2 - 7, 218, 14, 22);
  });
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const postMat = std(0x9ca3af, { metalness: 0.5, roughness: 0.4 });
  for (const [zz, ry] of [[-16, 0], [16, Math.PI]]) {
    const sg = new THREE.Group();
    for (const x of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), postMat); p.position.set(x, 1.7, 0); sg.add(p); }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), signMat); board.position.set(0, 2.9, 0.07); sg.add(board);
    addBox(sg, 2.9, 1.5, 0.1, postMat, 0, 2.9, 0);
    sg.position.set(ROAD_X - 4.3, 0, zz); sg.rotation.y = ry + (ry ? 0.3 : -0.3); root.add(sg);
  }

  // ---------- 반려동물 (돗자리는 ground.js, 바구니·도시락은 rooms/picnic/parts.js) ----------
  const rabbit = buildRabbit();
  rabbit.group.scale.setScalar(0.42); rabbit.group.position.set(-2.45, 0.015, -0.25); rabbit.group.rotation.y = Math.PI / 2;
  root.add(rabbit.group);
  const turtle = buildTurtle();
  turtle.group.scale.setScalar(0.48); turtle.group.position.set(-2.05, 0, 0.75); turtle.group.rotation.y = Math.PI / 2 + 0.3;
  root.add(turtle.group);
  const pets = [rabbit, turtle];

  // ---------- 움직이는 것: 시골길 차, 비행기, 구름, 꽃잎, 나비 ----------
  const cars = [], carMats = new Map(); // 차 재질은 광장 차와 같이 쓰는 것이라 복사 (물결 셰이더가 두 번 들어가 오류 나지 않게)
  const ownMat = (m) => { if (!carMats.has(m)) carMats.set(m, m.clone()); return carMats.get(m); };
  for (let k = 0; k < 4; k++) {
    const lane = k % 2, dir = lane ? 1 : -1;
    const mesh = makeCar(CAR_TYPES[Math.floor(rnd() * 5)], Math.floor(rnd() * 0xffffff));
    mesh.traverse((o) => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(ownMat) : ownMat(o.material); });
    mesh.scale.setScalar(0.78); mesh.rotation.y = dir > 0 ? Math.PI : 0;
    mesh.position.set(ROAD_X + (lane ? 1.6 : -1.6), 0, -150 + rnd() * 300);
    root.add(mesh); cars.push({ mesh, dir, speed: 9 + rnd() * 4 });
  }
  const plane = buildPlane();
  plane.scale.setScalar(0.9); root.add(plane);
  const trail = [];
  const trailMat = new THREE.SpriteMaterial({ map: glowSprite(0xffffff, 1).material.map, color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(trailMat.clone()); s.visible = false; s.userData.noFocus = true; root.add(s); trail.push(s); }
  let trailNext = 0, trailI = 0;
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const c = makeCloud(rnd); const a = rnd() * Math.PI * 2, d = 90 + rnd() * 120;
    c.position.set(Math.cos(a) * d, 55 + rnd() * 35, Math.sin(a) * d); c.userData.speed = 1 + rnd() * 1.5;
    root.add(c); clouds.push(c);
  }
  const petals = makeDrift(rnd, 220, [-14, 10, 0, 9, -30, 30], { size: 0.12, opacity: 0.95, fall: 0.5, sway: 0.9, colors: ['#ffb8d2', '#ffe6ef', '#ff99bf'] });
  root.add(petals.pts);
  const flies = [];
  const wingCols = [0xffd84a, 0x7dd3fc, 0xf9a8d4, 0xffffff, 0xfb923c];
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: wingCols[i % 5], side: THREE.DoubleSide });
    const wg = new THREE.PlaneGeometry(0.09, 0.075);
    const ws = [-1, 1].map((sd) => { const pivot = new THREE.Group(); const w = new THREE.Mesh(wg, mat); w.position.x = sd * 0.045; w.rotation.x = -Math.PI / 2; pivot.add(w); b.add(pivot); return pivot; });
    let x, z;
    do { x = RIVER_X0 + 1 + rnd() * (ROAD_X - 5 - RIVER_X0); z = (rnd() * 2 - 1) * 12; } while (Math.abs(x) < 3 && Math.abs(z) < 4);
    b.userData = { ws, home: new THREE.Vector3(x, 0.6 + rnd() * 0.8, z), ph: rnd() * 6.28 };
    root.add(b); flies.push(b);
  }

  const PLANE_T = 26; // 비행기가 한 번 지나가는 주기(초)
  return {
    root, look: true,
    walls: { x0: -8, x1: 8, z0: -8, z1: 8 }, // 걸을 수 있는 범위 (예전에 잰 것과 같음)
    crowd: [3.3, 4.2], // 관중 앞줄·뒷줄 (탁구대 옆 가장자리에서 m): 돗자리·도시락 뒤에 서게 (crowd.js)
    sky: '#c4e4f8',
    fog: [70, 520],
    far: 360,
    light: { hemi: ['#e8f3ff', '#8fae5a', 1.7], sun: ['#ffefcf', 2.3, SUN], radius: 3 }, // 선수·공·나무·꽃에 닿는 빛
    grade: { amt: 0.72, exposure: 1.14, vig: 0.2, shade: '#eef2fb', high: '#fffaee' },
    tick(t, dt, ball, bounce) {
      ground.tick(t); wave(t);
      for (const c of cars) { c.mesh.position.z += c.dir * c.speed * dt; if (c.dir * c.mesh.position.z > 160) c.mesh.position.z = -c.dir * 160; }
      // 비행기: 한 번은 A팀 앞쪽 하늘(-z), 다음엔 B팀 앞쪽 하늘(+z)로 가로질러 간다
      const k = Math.floor(t / PLANE_T), u = (t % PLANE_T) / 14; // 14초 동안 지나가고 나머지는 쉼
      const fly = u < 1;
      plane.visible = fly;
      if (fly) {
        const dir = k % 2 ? -1 : 1, zz = k % 2 ? 120 : -120;
        plane.position.set(dir * (-260 + u * 520), 75 + u * 18, zz);
        plane.rotation.set(-0.06, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        trailNext -= dt;
        if (trailNext <= 0) {
          trailNext = 0.12;
          const s = trail[trailI++ % trail.length];
          s.visible = true; s.position.copy(plane.position).add(new THREE.Vector3(-dir * 22, 2, 0)); s.userData.age = 0;
        }
      }
      for (const s of trail) {
        if (!s.visible) continue;
        s.userData.age += dt;
        const a = s.userData.age;
        s.scale.setScalar(4 + a * 3);
        s.material.opacity = Math.max(0, 0.55 - a * 0.12);
        if (a > 4.5) s.visible = false;
      }
      for (const c of clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 230) c.position.x = -230; }
      petals.tick(t, dt);
      for (const b of flies) {
        const { ws, home, ph } = b.userData;
        b.position.set(home.x + Math.sin(t * 0.7 + ph) * 0.9, home.y + Math.sin(t * 2.1 + ph) * 0.18, home.z + Math.cos(t * 0.5 + ph) * 0.9);
        b.rotation.y = t * 0.7 + ph;
        const f = Math.sin(t * 16 + ph) * 0.9;
        ws[0].rotation.z = f; ws[1].rotation.z = -f;
      }
      for (const pet of pets) pet.update(t, dt, petYaw(root, pet, ball), bounce);
    },
  };
}
