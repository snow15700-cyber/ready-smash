// 퇴근길: 퇴근 전 사내 탁구장 ('09시까지 출근하세요' 퇴근길 코스와 같은 노을 도시)
// 큰 통유리 창(-x 쪽) 너머로 노을 해·빛줄기·노란 은행나무·불 켜진 빌딩 창·지나가는 차. 바닥엔 창틀 그림자가 길게.
// 방 모양·그늘 = src/look/rooms/evening/ (docs/dev/graphics/evening.md). 여기는 창밖 거리·글씨 판·동물·먼지, 빛·색감
// 반려동물: 햄스터(찻잔 속, 09시 게임에서 '퇴근길 무한모드' 펫) + 앵무새(잔소리 따라 하는 수다쟁이)
import * as THREE from 'three';
import { seeded, canvasTex, glowSprite, std, addBox, petYaw, skyDome, makeDrift, textTex, clockTex, makeFacade } from './arena-kit.js';
import { buildHamster, buildParrot } from './arena-pets.js';
import { makeCar, CAR_TYPES } from './arena-cars.js';
import { roomLook } from './look/build.js';
import { room, TABLE, PERCH } from './look/rooms/evening/parts.js';
import lightUrl from './look/rooms/evening/light.webp';

// 09시 게임 퇴근길의 은행나무 (노란 잎 덩어리 2개 + 줄기 + 발밑 은행잎)
const ginkgoTrunk = std(0x4a3626, { roughness: 0.9 });
const ginkgoLeaf = [0xf2c230, 0xe9b01f, 0xf6d14e].map((c) => std(c, { emissive: c, emissiveIntensity: 0.12, flatShading: true, roughness: 0.85 }));
const ginkgoCarpet = std(0xe0ac2a, { roughness: 1 });
// 새 그래픽: 노을을 머금은 잎 + 흩어진 잎이 깔린 자리
let nice2 = null;
const niceMats = () => (nice2 ||= {
  leaf: [0xf7c83a, 0xf0b52a, 0xfbd75c].map((c) => std(c, { emissive: c, emissiveIntensity: 0.2, flatShading: true, roughness: 0.85 })),
  trunk: std(0x8a5a38, { roughness: 0.9 }),
  carpet: new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, map: canvasTex(256, 256, (g) => {
    const r = seeded(5), gr = g.createRadialGradient(128, 128, 0, 128, 128, 100); gr.addColorStop(0, 'rgba(120,70,20,0.55)'); gr.addColorStop(0.5, 'rgba(190,130,30,0.45)'); gr.addColorStop(1, 'rgba(220,160,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const a = r() * 6.28, q = Math.pow(r(), 0.7) * 122; g.fillStyle = ['#f2c230', '#e2a322', '#f8d85c', '#c98a1c'][i % 4]; g.beginPath(); g.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 4.2, 2.4, r() * 6.28, 0, 7); g.fill(); }
  }) }),
});
function makeGinkgo(rnd, nice) {
  const { leaf, trunk: tm, carpet: cm } = nice ? niceMats() : { leaf: ginkgoLeaf, trunk: ginkgoTrunk, carpet: ginkgoCarpet };
  const t = new THREE.Group(), s = 0.9 + rnd() * 0.25;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 3.4 * s, nice ? 10 : 6), tm);
  trunk.position.y = 1.7 * s; t.add(trunk);
  const li = Math.floor(rnd() * 3);
  const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45 * s, 0), leaf[li]);
  c1.scale.set(1, 1.35, 1); c1.position.y = 4.6 * s; c1.rotation.y = rnd() * 6.28; t.add(c1);
  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0 * s, 0), leaf[(li + 1) % 3]);
  c2.position.set(0.25, 6.3 * s, -0.1); t.add(c2);
  const carpet = new THREE.Mesh(nice ? new THREE.PlaneGeometry(4, 4) : new THREE.CircleGeometry(1.5, 7), cm);
  carpet.rotation.x = -Math.PI / 2; carpet.rotation.z = rnd() * 6.28; carpet.position.y = 0.02; t.add(carpet);
  return t;
}

// 창밖 거리: 노을 하늘·은행나무 인도·도로·건너편 빌딩·지나가는 차 (RX0 = 창 자리, nice = 새 그래픽 색)
function buildStreet(root, rnd, RX0, nice) {

  // ---------- 바깥: 노을 하늘·해·빛줄기 ----------
  root.add(skyDome([[0, '#ffb066'], [0.12, '#f7a35c'], [0.35, '#e88a63'], [0.7, '#9b6f9e'], [1, '#5f5f9a']], 290));
  const sunPos = new THREE.Vector3(-250, 26, -40);
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(24, 28, 18), new THREE.MeshBasicMaterial({ color: 0xff8a3d, fog: false }));
  sunM.position.copy(sunPos); root.add(sunM);
  const halo = glowSprite(0xffb070, 150, 0.55); halo.material = halo.material.clone(); halo.material.fog = false; halo.position.copy(sunPos); root.add(halo);
  // 해 쪽에서 내려오는 빛기둥 (09시 게임 퇴근길과 같은 방식)
  const rayTex = canvasTex(32, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(255,200,120,0.9)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 256);
  });
  const rays = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14 + rnd() * 16, 220), new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(-235, 70, -40 + (i - 2.5) * 10);
    m.rotation.y = Math.PI / 2; m.rotation.x = (i - 2.5) * 0.12; m.rotation.z = 0.35;
    m.userData.phase = rnd() * 6.28; m.userData.noFocus = true;
    root.add(m); rays.push(m);
  }

  // ---------- 바깥: 은행나무 인도·도로·건너편 빌딩 ----------
  const OUT_W = 260;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, OUT_W), std(0x5c6066));
  ground.rotation.x = -Math.PI / 2; ground.position.set(-140, -0.02, 0); root.add(ground);
  const walkMat = std(0x9a8f86);
  if (nice) { // 보도블록 (1.2m 판, 조금씩 다른 색)
    const map = canvasTex(256, 256, (g) => { for (let i = 0; i < 16; i++) { const v = 226 + ((i * 37) % 24), x = (i % 4) * 64, y = (i >> 2) * 64; g.fillStyle = `rgb(${v},${v - 5},${v - 12})`; g.fillRect(x, y, 64, 64); g.strokeStyle = 'rgba(110,84,60,0.5)'; g.lineWidth = 2; g.strokeRect(x, y, 64, 64); } });
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, OUT_W / 4.5);
    walkMat.map = map; walkMat.color.set(0xd9c8b2);
  }
  addBox(root, 4.5, 0.12, OUT_W, walkMat, RX0 - 2.25, 0.06, 0);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(12.8, OUT_W), std(nice ? 0x6d6660 : 0x3a404d, { roughness: 0.6 }));
  road.rotation.x = -Math.PI / 2; road.position.set(RX0 - 4.5 - 6.4, 0.01, 0); root.add(road);
  addBox(root, 4.5, 0.12, OUT_W, walkMat, RX0 - 4.5 - 12.8 - 2.25, 0.06, 0);
  const lw = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }), ly = new THREE.MeshBasicMaterial({ color: 0xf2c230 });
  const R0 = RX0 - 4.5; // 도로 시작 (창에서 가까운 쪽)
  for (const i of [1, 3]) for (let z = -120; z < 120; z += 9) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 3), lw); m.rotation.x = -Math.PI / 2; m.position.set(R0 - 3.2 * i, 0.02, z); root.add(m);
  }
  for (const dx of [-0.12, 0.12]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, OUT_W), ly); m.rotation.x = -Math.PI / 2; m.position.set(R0 - 6.4 + dx, 0.02, 0); root.add(m); }
  // 은행나무 가로수 (창 바로 앞 + 건너편)
  for (let z = -60; z < 60; z += 7.5) {
    const t = makeGinkgo(rnd, nice); t.position.set(RX0 - 2.6, 0.12, z + (rnd() - 0.5) * 1.5); t.scale.setScalar(0.75); root.add(t);
    if (rnd() < 0.8) { const t2 = makeGinkgo(rnd, nice); t2.position.set(R0 - 12.8 - 2.2, 0.12, z + 3); t2.scale.setScalar(0.75); root.add(t2); }
  }
  // 가로등 (불 켜짐)
  const poleMat = std(0x3b3f45, { metalness: 0.5, roughness: 0.5 });
  const lampHead = std(0xfff1c9, { emissive: 0xffd27a, emissiveIntensity: 0.9 });
  for (let z = -48; z < 60; z += 16) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), poleMat); p.position.set(R0 + 0.5, 2.5, z); root.add(p);
    addBox(root, 0.9, 0.16, 0.4, lampHead, R0 - 0.1, 5, z);
    const gl = glowSprite(0xffcf7a, 2.2, 0.8); gl.position.set(R0 - 0.1, 4.85, z); root.add(gl);
  }
  // 건너편 빌딩 (창문 불빛 켜짐 — 퇴근 시간)
  const facades = [makeFacade(rnd), makeFacade(rnd), makeFacade(rnd)];
  const wallColors = nice ? [0xcfc0ae, 0xb9aa9c, 0xd2bda2, 0xa99c94, 0xdccdb8, 0xbfb0a4, 0x9c918c] : [0x9aa3ad, 0x7d8794, 0xa89f94, 0x6f7b88, 0xb5b0a8, 0x8c96a3, 0x5f6b78];
  const roofMat = std(0x55595f), mc = {};
  const X0 = R0 - 12.8 - 4.6;
  const building = (w, h, d, x, z) => {
    const si = Math.floor(rnd() * 3), ci = Math.floor(rnd() * 7);
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
    const rx = Math.max(1, Math.round(d / 3.5)), rw = Math.max(1, Math.round(w / 3.5)), ry = Math.max(1, Math.round(h / 3.5));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.floor(i / 4) < 2 ? rx : rw), uv.getY(i) * ry);
    const key = si + '_' + ci;
    const side = mc[key] || (mc[key] = std(wallColors[ci], { map: facades[si].map, emissive: 0xffc46b, emissiveMap: facades[si].emap, emissiveIntensity: 0.9 }));
    const b = new THREE.Mesh(geo, [side, side, roofMat, roofMat, side, side]);
    b.position.set(x, h / 2, z); root.add(b);
  };
  let z = -120;
  while (z < 120) {
    const d = 9 + rnd() * 5, w = 10 + rnd() * 6, h = 16 + rnd() * 34;
    building(w, h, d, X0 - w / 2, z + d / 2);
    z += d + 0.6;
  }
  for (let z2 = -120; z2 < 120; z2 += 16) building(14, 50 + rnd() * 50, 12 + rnd() * 4, X0 - 26 - rnd() * 6, z2);
  // 지나가는 차 (전조등 켜고)
  const lanes = [R0 - 1.6, R0 - 4.8, R0 - 8, R0 - 11.2];
  const cars = [];
  for (let lane = 0; lane < 4; lane++) for (let k = 0; k < 2; k++) {
    const mesh = makeCar(CAR_TYPES[Math.floor(rnd() * 5)], Math.floor(rnd() * 0xffffff));
    mesh.scale.setScalar(0.78);
    const dir = lane < 2 ? -1 : 1;
    mesh.rotation.y = dir > 0 ? Math.PI : 0;
    mesh.position.set(lanes[lane], 0, -110 + (k + rnd() * 0.6) * 110);
    root.add(mesh); cars.push({ mesh, dir, lane, speed: 10 + rnd() * 4 });
  }
  const leaves = () => { // 창밖에 흩날리는 은행잎
    const d = makeDrift(rnd, 160, [RX0 - 20, RX0 - 0.6, 0, 9, -30, 30], { size: 0.32, opacity: 0.95, fall: 0.9, sway: 1.2, colors: ['#ffd23a', '#f2b21f', '#ffe066', '#e8961c'] });
    root.add(d.pts); return d;
  };
  return {
    leaves,
    tick(t, dt) {
      for (const c of cars) {
        c.mesh.position.z += c.dir * c.speed * dt;
        if (c.dir * c.mesh.position.z > 120) c.mesh.position.z = -c.dir * 120;
      }
      for (const m of rays) m.material.opacity = 0.09 + 0.05 * Math.sin(t * 0.5 + m.userData.phase);
    },
  };
}

// 🏠 내 집 창밖(home.md 8단계)으로 쓸 때: 예전 색의 거리 + 빈 방 껍데기만 (집이 방 자리에 들어감)
const RX0 = -6.5, RX1 = 7, RZ = 9, RH = 3.6;
function buildForHome() {
  const root = new THREE.Group(), rnd = seeded(18), street = buildStreet(root, rnd, RX0, false);
  // ---------- 실내: 바닥·벽·천장 ----------
  const W = RX1 - RX0, cx = (RX0 + RX1) / 2;
  const floorTex = canvasTex(512, 512, (g, w, h) => {
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = (x / 32) % 2 ? '#b98b5e' : '#c49768';
      g.fillRect(x, 0, 32, h);
      g.fillStyle = 'rgba(80,45,20,0.18)'; g.fillRect(x, 0, 2, h);
      for (let y = (x * 5) % 180; y < h; y += 180) g.fillRect(x, y, 32, 2);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(W / 3, (RZ * 2) / 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, RZ * 2), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.001, 0); floor.receiveShadow = true; root.add(floor);
  const wallMat = std(0xefe6d6, { roughness: 0.95 });
  const ceilTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#f3efe7'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(120,110,95,0.35)'; g.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  });
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping; ceilTex.repeat.set(W / 2.4, (RZ * 2) / 2.4);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, RZ * 2), new THREE.MeshLambertMaterial({ map: ceilTex, emissive: 0x7a6650, emissiveIntensity: 0.55 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, RH, 0); root.add(ceil);
  addBox(root, W, RH, 0.2, wallMat, cx, RH / 2, -RZ);          // 앞벽 (A팀이 보는 쪽)
  addBox(root, W, RH, 0.2, wallMat, cx, RH / 2, RZ);           // 뒷벽 (B팀이 보는 쪽)
  addBox(root, 0.2, RH, RZ * 2, wallMat, RX1, RH / 2, 0);      // 오른쪽 벽
  const base = std(0x8a6a4c);
  addBox(root, W, 0.12, 0.04, base, cx, 0.06, -RZ + 0.12);
  addBox(root, W, 0.12, 0.04, base, cx, 0.06, RZ - 0.12);
  addBox(root, 0.04, 0.12, RZ * 2, base, RX1 - 0.12, 0.06, 0);

  // ---------- 통유리 창 (-x): 멀리언 그림자가 바닥에 길게 ----------
  const frame = std(0x3b3f45, { metalness: 0.5, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xffd9a8, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.2, depthWrite: false });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(RZ * 2, RH), glass);
  gl.rotation.y = Math.PI / 2; gl.position.set(RX0, RH / 2, 0); gl.userData.noFocus = true; root.add(gl);
  const shadowBox = (w, h, d, x, y, zz) => { addBox(root, w, h, d, frame, x, y, zz); };
  for (let zz = -RZ; zz <= RZ + 0.01; zz += 1.8) shadowBox(0.12, RH, 0.1, RX0, RH / 2, zz);
  shadowBox(0.14, 0.12, RZ * 2, RX0, 2.75, 0);
  shadowBox(0.16, 0.16, RZ * 2, RX0, 0.08, 0);
  shadowBox(0.16, 0.2, RZ * 2, RX0, RH - 0.1, 0);
  const leaves = street.leaves();
  return {
    root, sky: '#f2a65a', fog: [40, 230], far: 320,
    light: { hemi: ['#fff0e2', '#a08466', 1.35], sun: ['#ffae5c', 2.1, [-12, 4.2, -3]], shadow: 9 },
    tick(t, dt) { street.tick(t, dt); leaves.tick(t, dt); },
  };
}

const FRONT = '#dccab8', BACK = '#d8c6b0', SIDE = '#e0ccb2'; // 벽마다 글씨 판 밝기
export function buildEvening({ renderer, keepOut } = {}) {
  if (keepOut) return buildForHome();
  const { root } = roomLook(renderer, room, lightUrl), { W, D, H } = room;
  const rnd = seeded(18), X0 = -W / 2, street = buildStreet(root, rnd, X0, true);

  // 유리 + 실내로 드는 노을빛 (창에서 바닥으로 비스듬한 빛줄기)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(D, H), new THREE.MeshBasicMaterial({ color: '#ffcf96', transparent: true, opacity: 0.07, depthWrite: false }));
  glass.rotation.y = Math.PI / 2; glass.position.set(X0, H / 2, 0); glass.userData.noFocus = true; root.add(glass);
  for (const s of [-1, 1]) addBox(root, 0.2, H, 0.14, new THREE.MeshBasicMaterial({ color: '#1a1411' }), X0 + 0.06, H / 2, s * (D / 2 - 0.13)); // 창과 벽이 만나는 모서리 기둥
  const shaftTex = canvasTex(64, 64, (g) => {
    const gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, 'rgba(255,190,110,0.85)'); gr.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const shafts = [];
  for (let z = -D / 2 + 0.9; z < D / 2; z += 1.8) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.5), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(X0 + 3.1, 1.3, z); m.rotation.set(Math.PI / 2, 0.36, 0);
    m.userData.noFocus = true; m.userData.phase = rnd() * 6.28;
    root.add(m); shafts.push(m);
  }

  // 글씨 판: 빛 계산 없이 그 자리 밝기(tone)로
  const plate = (w, h, map, tone, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  // 앞벽 (A팀이 보는 쪽): 화이트보드 + 18시 직전 시계 + 비상구
  const F = -D / 2 + 0.13, B = D / 2 - 0.15, R = W / 2 - 0.13;
  plate(2.5, 1.25, textTex(['🏓 사내 탁구 리그', '영업팀 3 : 2 개발팀', '결승: 금요일 17:30', '※ 18시 칼퇴 엄수!'], { w: 768, h: 384, bg: '#fbfaf6', color: '#2f4a80', font: 'bold 52px sans-serif' }), FRONT, -1.2, 1.62, F);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({ map: clockTex(17, 58), color: FRONT }));
  clock.position.set(2.2, 2.55, F); root.add(clock);
  plate(1.0, 0.22, textTex('퇴근 2분 전!', { w: 384, h: 84, bg: '#ff8a3d', color: '#fff', font: 'bold 50px sans-serif' }), '#e8dccb', 2.2, 1.9, F);
  plate(0.62, 0.22, textTex('🏃 비상구', { w: 256, h: 92, bg: '#1f9a4a', color: '#fff', font: 'bold 52px sans-serif' }), '#ffffff', 4.55, 2.55, -D / 2 + 0.162).userData.noFocus = true;
  // 뒷벽 (B팀이 보는 쪽): 사원증 걸이
  const strapCols = ['#d8453f', '#3b6fc0', '#2f8f58', '#e8a23a', '#7a5fc0', '#2f9a98'];
  strapCols.forEach((c, i) => plate(0.16, 0.22, canvasTex(64, 88, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 88); g.fillStyle = c; g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#cfd6df'; g.fillRect(16, 24, 32, 34); g.fillStyle = '#f6f5f1'; g.beginPath(); g.arc(32, 36, 8, 0, 7); g.fill(); g.fillRect(22, 46, 20, 12);
    g.fillStyle = '#556'; g.fillRect(12, 66, 40, 5); g.fillRect(18, 75, 28, 4);
  }), BACK, -0.9 - i * 0.28, 1.47, B - 0.035, Math.PI));
  plate(1.2, 0.2, textTex('사원증은 여기에!', { w: 384, h: 64, bg: '#3d3b5c', color: '#fff', font: 'bold 38px sans-serif' }), BACK, -1.6, 2.28, B + 0.03, Math.PI);
  // 오른쪽 벽: 게시판 쪽지 + 포스터
  plate(2.3, 1.15, canvasTex(512, 256, (g) => {
    g.fillStyle = '#c99a62'; g.fillRect(0, 0, 512, 256);
    const notes = ['#ffe680', '#ffb3c7', '#9fe0c0', '#a8cdf5', '#ffd0a0'];
    const words = ['회식 X', '칼퇴!', '탁구 연습', '보고서', '고생했어요'];
    for (let i = 0; i < 9; i++) {
      const x = 30 + (i % 5) * 92 + (i * 13) % 20, y = 30 + Math.floor(i / 5) * 110 + (i * 7) % 18;
      g.save(); g.translate(x + 35, y + 35); g.rotate(((i * 37) % 20 - 10) / 80);
      g.fillStyle = notes[i % 5]; g.fillRect(-35, -35, 70, 70);
      g.fillStyle = '#e0333c'; g.beginPath(); g.arc(0, -28, 5, 0, 7); g.fill();
      g.fillStyle = '#333'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText(words[i % 5], 0, 6);
      g.restore();
    }
  }), SIDE, R, 1.75, -4.9, -Math.PI / 2);
  plate(0.9, 1.25, textTex(['칼퇴', 'D-0', '🏓'], { w: 256, h: 356, bg: '#2b4f8a', color: '#ffd23d', font: 'bold 70px sans-serif' }), SIDE, R, 1.7, 4.6, -Math.PI / 2);

  // 반려동물: 창가 탁자 위 찻잔 햄스터 + 횃대 앵무새 (탁자·횃대는 parts.js)
  const hamster = buildHamster(0xf2a65a), parrot = buildParrot(), pets = [hamster, parrot];
  hamster.group.scale.setScalar(0.42); hamster.group.position.set(TABLE[0], 0.742, TABLE[1]);
  parrot.group.scale.setScalar(0.38); parrot.group.position.set(PERCH[0], 1.16, PERCH[1]);
  for (const p of pets) { p.group.rotation.y = Math.PI / 2; root.add(p.group); }

  const leaves = street.leaves();
  const dust = makeDrift(rnd, 120, [X0 + 0.3, 3, 0.2, 3.2, -D / 2 + 1, D / 2 - 1], { px: 2.5, opacity: 0.45, fall: 0.05, sway: 0.12, colors: ['#ffd08a'], additive: true }); // 노을빛 먼지
  root.add(dust.pts);

  return {
    root, look: true, sky: '#f4b680', fog: [22, 190], far: 320,
    walls: { x0: -6.1, x1: 5.1, z0: -7.8, z1: 7.3 }, // 걸을 수 있는 범위 (한 덩어리라 재지 않고 적어 둠): 창 앞·소파 앞까지
    light: { hemi: ['#ffeeda', '#c08a5c', 2.3], sun: ['#ffb468', 2.6, [-12, 5.4, -3]], shadow: 7, radius: 3 }, // 선수·공·창밖에 닿는 빛
    grade: { amt: 0.7, exposure: 1.13, vig: 0.22, shade: '#efeaf6', high: '#fff2df' },
    tick(t, dt, ball, bounce) {
      street.tick(t, dt);
      for (const m of shafts) m.material.opacity = 0.05 + 0.02 * Math.sin(t * 0.7 + m.userData.phase);
      leaves.tick(t, dt); dust.tick(t, dt);
      for (const pet of pets) pet.update(t, dt, petYaw(root, pet, ball), bounce);
    },
  };
}
