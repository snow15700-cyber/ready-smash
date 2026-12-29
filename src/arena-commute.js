// 출근길: 비 오는 아침, 도로 옆 넓은 인도 위의 탁구대. 옆으로 4차선 도로가 나란히 지나가서 A팀·B팀 모두 달리는 차가 보인다
// 모양·그늘 = src/look/rooms/commute/ (docs/dev/graphics/commute.md): 땅·가로등·나무·벤치·정류장·커피차. 젖은 바닥 무늬 = look/floors.js 'commute'
// 여기는 멀리 있는 것(빌딩·회사 본사·신호등·먼 가로등)과 움직이는 것(차·비·동물), 바닥에 길게 비친 불빛, 빛·색감
// '09시까지 출근하세요'(until09_new)의 출근길 코스와 같은 빌딩 숲·회사 본사·차
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded, canvasTex, glowSprite, std, addBox, petYaw, textTex, clockTex } from './arena-kit.js';
import { buildCorgi, buildCat } from './arena-pets.js';
import { makeCar, CAR_TYPES, CAR_SPECS } from './arena-cars.js';
import { lite } from './plazaLook.js';
import { roomLook, tableU } from './look/build.js';
import { room, ROAD, WALL, LAMPS, LAMP_H, LAMP_ARM, PETS } from './look/rooms/commute/parts.js';
import lightUrl from './look/rooms/commute/light.webp';

// 회사 본사 빌딩 ('㈜ 정시상사' + 9시 시계) — 09시 게임의 출근길 도착지
function buildOffice() {
  const g = new THREE.Group();
  const glass = std(0x7fa7d6, { metalness: 0.85, roughness: 0.12, emissive: 0x0b1a2e });
  const frame = std(0xd9dde3, { metalness: 0.6, roughness: 0.35 });
  const stone = std(0xb9b2a6);
  const dark = std(0x1f2933);
  addBox(g, 40, 9, 18, stone, 0, 4.5, -9);
  addBox(g, 22, 7, 0.3, glass, 0, 3.8, 0.05);
  for (let i = -5; i <= 5; i++) addBox(g, 0.35, 7.4, 0.5, frame, i * 2.2, 3.8, 0.2);
  addBox(g, 16, 0.5, 6, frame, 0, 7.6, 2.6);
  for (const x of [-7, 7]) addBox(g, 0.5, 7.4, 0.5, frame, x, 3.7, 5.3);
  const towerH = 70, tw = 26, td = 14;
  addBox(g, tw, towerH, td, glass, 0, 9 + towerH / 2, -10);
  for (let i = 0; i <= 13; i++) addBox(g, 0.35, towerH, 0.4, frame, -tw / 2 + i * (tw / 13), 9 + towerH / 2, -10 + td / 2 + 0.1);
  for (let y = 12; y < 9 + towerH; y += 4) addBox(g, tw + 0.2, 0.45, td + 0.2, frame, 0, y, -10);
  addBox(g, tw - 4, 5, td - 3, dark, 0, 9 + towerH + 2.5, -10);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 16, 8), frame); ant.position.set(4, 9 + towerH + 13, -10); g.add(ant);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 })); beacon.position.set(4, 9 + towerH + 21.3, -10); g.add(beacon);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.6), new THREE.MeshBasicMaterial({ map: textTex('㈜ 정시상사', { h: 104, bg: '#0f172a', color: '#e2e8f0', border: '#94a3b8', font: 'bold 60px sans-serif' }) }));
  sign.position.set(0, 9 + towerH + 2.5, -10 + (td - 3) / 2 + 0.05); g.add(sign);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.MeshBasicMaterial({ map: clockTex(9, 0) }));
  clock.position.set(0, 13.5, -0.85); g.add(clock);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.3, 8, 40), frame); rim.position.copy(clock.position); g.add(rim);
  addBox(g, 10, 2, 0.2, stone, 0, 8.6, 0.0);
  return g;
}

const LANE = 3.2;
const ROAD_X0 = ROAD.x0, ROAD_X1 = ROAD.x1, ROAD_W = ROAD_X1 - ROAD_X0;
const LANES = [0, 1, 2, 3].map((i) => ROAD_X0 + LANE * (i + 0.5));
const CAR_SCALE = 0.78;        // 09시 게임 차는 조금 크게 만들어져 있어 실제 크기(폭 약 1.9m)로 줄임
const SPAN = 150;              // 차가 오가는 길이 (±SPAN)
const OFFICE_Z = -62;          // 회사 본사 자리 (도로 건너편)
const CAR_COLORS = [0xb9ad92, 0x7c2a30, 0xd8d4c8, 0x55606c, 0x8b8f92, 0x4f6e6e, 0xa8703c, 0xc9c0a8]; // 비 오는 날의 차분한 색

// 빌딩 창문 무늬 (창 8×8칸 = 한 장): 창틀 그늘·블라인드·아랫턱, 드문드문 불 켜진 창(노란 창은 빛 계산 없이 밝게)
function facadeTex(rnd) {
  const tex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const X = x * 128 + 23, Y = y * 128 + 24, w = 82, h = 80, on = rnd() < 0.055, gr = g.createLinearGradient(0, Y, 0, Y + h);
      g.fillStyle = '#8e9297'; g.fillRect(X - 5, Y - 5, w + 10, h + 10); // 파인 창틀
      g.fillStyle = '#dfe2e5'; g.fillRect(X - 9, Y + h + 4, w + 18, 7); g.fillStyle = 'rgba(40,45,55,0.35)'; g.fillRect(X - 9, Y + h + 11, w + 18, 5); // 아랫턱
      if (on) { gr.addColorStop(0, '#ffe3ad'); gr.addColorStop(0.55, '#f7c078'); gr.addColorStop(1, '#dc9a56'); } else { const k = rnd() * 14; gr.addColorStop(0, `rgb(${70 + k},${78 + k},${88 + k})`); gr.addColorStop(1, `rgb(${40 + k},${46 + k},${55 + k})`); }
      g.fillStyle = gr; g.fillRect(X, Y, w, h);
      if (on) { g.fillStyle = '#a8622c'; g.fillRect(X + 10 + rnd() * 40, Y + 52, 18, 28); g.fillRect(X + 4, Y + 64, 30, 16); }
      else if (rnd() < 0.4) { g.fillStyle = '#5c636c'; g.fillRect(X, Y, w, 10 + rnd() * 34); } // 블라인드
      g.fillStyle = 'rgba(8,10,16,0.55)'; g.fillRect(X, Y, w, 9); g.fillRect(X, Y, 6, h); // 위·왼쪽 안쪽 그늘
      g.fillStyle = on ? '#8a5a30' : '#3a4048'; g.fillRect(X + w / 2 - 2, Y, 4, h);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
// 빌딩 재질 하나로 모두: 벽 색은 꼭짓점 색, 땅 가까이는 어둡게(그늘), 불 켜진 창은 벽 색·그늘을 안 받음
function facadeMat(map) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', 'varying float vHy;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvHy = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying float vHy;\n#include <common>').replace('#include <map_fragment>', `
      vec3 wt = texture2D(map, vMapUv).rgb; float onW = smoothstep(0.12, 0.3, wt.r - wt.b); diffuseColor.rgb *= wt * mix(0.5, 1.0, smoothstep(-1.0, 9.0, vHy)) * 2.7;`)
      .replace(/vec3 outgoingLight = [^;]+;/, '$& outgoingLight = mix(outgoingLight, wt * diffuse * 0.85, onW);');
  };
  m.customProgramCacheKey = () => 'commute-facade';
  return m;
}

// 젖은 바닥에 길게 비친 불빛: 불빛마다 바닥 위 납작한 띠 하나를 카메라 쪽으로 눕힘 (그리기 1번, 매 프레임 네 점씩만 계산)
//  spots = [{ o: 자리(배경 기준 Vector3), c: 색, w: 폭, k: 세기, on?() }]
function makeStreaks(spots) {
  const n = spots.length, pos = new Float32Array(n * 18), col = new Float32Array(n * 18), uv = new Float32Array(n * 12), idx = [], g = new THREE.BufferGeometry(), rnd = seeded(31);
  spots.forEach((_, i) => { for (let j = 0; j < 3; j++) uv.set([0, j / 2, 1, j / 2], i * 12 + j * 4); const b = i * 6; for (const q of [0, 2]) idx.push(b + q, b + q + 1, b + q + 3, b + q, b + q + 3, b + q + 2); });
  const map = canvasTex(64, 256, (c) => { // 가운데가 밝고 돌판·물결에 끊기는 띠
    c.fillStyle = '#000'; c.fillRect(0, 0, 64, 256); const im = c.getImageData(0, 0, 64, 256); let br = 1;
    for (let y = 0; y < 256; y++) { if (rnd() < 0.3) br = 0.55 + rnd() * 0.45; const v = y / 255, a = Math.exp(-(((v - 0.5) / (v > 0.5 ? 0.17 : 0.2)) ** 2)) * br, sh = (rnd() - 0.5) * 0.08; for (let x = 0; x < 64; x++) { const q = (x / 63 - 0.5 + sh) * 2, e = Math.max(0, Math.exp(-q * q * 7) - 0.02) * a * 255, k = (y * 64 + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = e; } }
    c.putImageData(im, 0, 0);
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-13, 0, -SPAN), new THREE.Vector3(24, 0.1, SPAN)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.frustumCulled = false; m.renderOrder = 1; m.userData.dyn = true;
  const cam = new THREE.Vector3();
  m.onBeforeRender = (r, s, camera) => {
    cam.setFromMatrixPosition(camera.matrixWorld); m.worldToLocal(cam); const h = Math.max(0.3, cam.y), low = lite.step >= 3;
    spots.forEach((p, i) => {
      const L = p.o, dx = L.x - cam.x, dz = L.z - cam.z, D = Math.hypot(dx, dz) + 1e-3, ux = dx / D, uz = dz / D, hit = D * h / (h + L.y), len = Math.min(0.55, 0.16 + L.y * 0.09); // hit = 거울이라면 비칠 자리
      const a = hit * (1 - len), b = Math.min(D, hit * (1 + len) + 0.4), fade = low || p.on?.() === false ? 0 : p.k * Math.exp(-D / 42) * Math.min(1, D / 5) * (0.35 + 0.65 * Math.min(1, D / (h * 6))), y = L.x > ROAD_X0 && L.x < ROAD_X1 && L.y < 2 ? ROAD.y + 0.016 : 0.012;
      for (let j = 0; j < 3; j++) { const q = j === 0 ? a : j === 1 ? hit : b, w = p.w * (0.5 + q * 0.028), k = i * 18 + j * 6; pos.set([cam.x + ux * q - uz * w, y, cam.z + uz * q + ux * w, cam.x + ux * q + uz * w, y, cam.z + uz * q - ux * w], k); for (let e = 0; e < 2; e++) col.set([p.c.r * fade, p.c.g * fade, p.c.b * fade], k + e * 3); }
    });
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  };
  return m;
}

// 탁구대에 은은하게 비출 거리 그림 (한 면 16칸): 위 = 흐린 하늘, 양옆 = 어두운 빌딩, 앞뒤 = 안개 낀 길 끝
let SKY = null;
function skyCube() {
  if (SKY) return SKY;
  const face = (side) => canvasTex(16, 16, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 16), s = side === 'y' ? ['#8f999f', '#8f999f'] : side === 'x' ? ['#59626a', '#3a4149'] : ['#98a2a8', '#6d767d'];
    gr.addColorStop(0, s[0]); gr.addColorStop(1, s[1]); g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
  }).image;
  SKY = new THREE.CubeTexture(['x', 'x', 'y', 'x', 'z', 'z'].map(face));
  SKY.colorSpace = THREE.SRGBColorSpace; SKY.generateMipmaps = true; SKY.minFilter = THREE.LinearMipmapLinearFilter; SKY.needsUpdate = true;
  return SKY;
}

export function buildCommute({ renderer, keepOut } = {}) {
  const root = new THREE.Group(), rnd = seeded(9);
  const look = roomLook(renderer, room, lightUrl), [ground, near] = look.root.children, { u } = look;
  u.uShade.value = 0.3; // 흐린 날이라 움직이는 것의 그림자는 옅게
  // 🏠 내 집 바깥 배경: 집이 들어갈 땅 위의 물건은 뺌 (한 덩어리라 물건 가운데(piv)로 골라 냄)
  const clear = (x, z) => keepOut && x > keepOut[0] && x < keepOut[2] && z > keepOut[1] && z < keepOut[3];
  if (keepOut) {
    const g = near.geometry.clone(), pv = g.attributes.piv, ix = g.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) if (pv.getW(ix[i]) > 0.5 || !clear(pv.getX(ix[i]), pv.getZ(ix[i]))) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    g.setIndex(keep); near.geometry = g;
  }
  root.add(ground, near);
  // 탁구대 광택: 흐린 하늘과 양쪽 빌딩만 있는 아주 작은 그림을 비춤
  const env = skyCube(), was = ground.onBeforeRender;
  ground.onBeforeRender = (...a) => { was(...a); tableU.uEnv.value = env; tableU.uBox.value.set(18, 40, 60); tableU.uGloss.value = lite.step < 3 ? 1 : 0; };
  const glowAt = [], V = (x, y, z) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c), warm = C('#ffa245');

  // ───── 빌딩 숲 ─────
  const wallColors = ['#8d9194', '#74787c', '#968f85', '#666b70', '#9b968e', '#808589', '#5f6468'].map((c) => C(c)), mat = facadeMat(facadeTex(rnd)), blocks = [];
  const building = (w, h, d, x, z) => {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, c = wallColors[Math.floor(rnd() * wallColors.length)], col = new Float32Array(uv.count * 3), ou = Math.floor(rnd() * 8), ov = Math.floor(rnd() * 8), n = (v) => Math.max(1, Math.round(v / 2.5));
    for (let i = 0; i < uv.count; i++) { // 면 순서 +x, -x, +y, -y, +z, -z (면마다 4점)
      const f = Math.floor(i / 4), top = f === 2 || f === 3, k = top ? 0.4 : f < 2 ? 1 : 0.8;
      if (top) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, (ou + f + uv.getX(i) * n(f < 2 ? d : w)) / 8, (ov + uv.getY(i) * n(h)) / 8);
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.translate(x, h / 2, z);
    const pv = new Float32Array(uv.count * 4); for (let i = 0; i < uv.count; i++) pv.set([x, 0, z, Math.hypot(x, z) > 60 ? 1 : 0], i * 4); // 경기 시작 물결 때 빌딩마다 솟게 (bubbleFx.js)
    geo.setAttribute('piv', new THREE.BufferAttribute(pv, 4)); blocks.push(geo);
  };
  // sd = -1: 탁구대 쪽 빌딩, +1: 도로 건너편 빌딩
  for (const sd of [-1, 1]) {
    const x0 = sd < 0 ? WALL.l : WALL.r;
    let z = -SPAN;
    while (z < SPAN) {
      const d = 9 + rnd() * 5, w = 10 + rnd() * 6, h = 18 + rnd() * 40;
      if (!(sd > 0 && z + d > OFFICE_Z - 19 && z < OFFICE_Z + 19)) building(w, h, d, x0 + (sd * w) / 2, z + d / 2);
      z += d + 0.6;
    }
    for (let z2 = -SPAN; z2 < SPAN; z2 += 16) {
      const d = 12 + rnd() * 4, w = 14, h = 55 + rnd() * 60;
      if (!(sd > 0 && Math.abs(z2 - OFFICE_Z) < 22)) building(w, h, d, x0 + sd * (24 + rnd() * 6), z2);
    }
  }
  // 한 덩어리로 직접 합침 (배경 합치기는 재질을 복사하며 위 셰이더 바꾸기를 잃어버림)
  const city = new THREE.Mesh(mergeGeometries(blocks), mat); city.userData.noBake = city.userData.piv = true; blocks.forEach((g) => g.dispose()); root.add(city);
  // 회사 본사 ('㈜ 정시상사' + 9시 시계): 도로 건너편에서 도로를 마주 본다
  const office = buildOffice();
  office.scale.setScalar(0.8); office.rotation.y = -Math.PI / 2; office.position.set(WALL.r - 0.2, 0, OFFICE_Z);
  root.add(office);

  // ───── 신호등 ───── (양쪽 팀 앞에 하나씩. 횡단보도는 바닥 무늬에 있음)
  const poleMat = std(0x3b3f45, { metalness: 0.5, roughness: 0.5 });
  const housingMat = std(0x1b1d20);
  const lampOff = std(0x333333);
  const lampOn = { red: new THREE.MeshBasicMaterial({ color: 0xff2a2a }), yellow: new THREE.MeshBasicMaterial({ color: 0xffc21a }), green: new THREE.MeshBasicMaterial({ color: 0x22e07a }) };
  const glowCol = { red: 0xff2a2a, yellow: 0xffc21a, green: 0x22e07a };
  const lights = [];
  const trafficLight = (z, poleX, dirZ, state) => {
    const g = new THREE.Group();
    const H = 6.4, armLen = 7;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, H, 8), poleMat); pole.position.set(poleX, H / 2, 0); g.add(pole);
    const sx = poleX < ROAD_X0 + ROAD_W / 2 ? 1 : -1;
    addBox(g, armLen, 0.16, 0.16, poleMat, poleX + (sx * armLen) / 2, H - 0.15, 0);
    const hx = poleX + sx * (armLen - 1.2);
    addBox(g, 2.0, 0.66, 0.42, housingMat, hx, H - 0.6, 0);
    const lamps = {};
    ['red', 'yellow', 'green'].forEach((k, i) => {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), lampOff);
      l.position.set(hx + (i - 1) * 0.62, H - 0.6, dirZ * 0.22);
      l.rotation.y = dirZ > 0 ? 0 : Math.PI;
      g.add(l);
      const gl = glowSprite(glowCol[k], 1.6, 0.8); gl.position.copy(l.position); gl.position.z += dirZ * 0.05; g.add(gl);
      lamps[k] = { l, gl };
    });
    addBox(g, 0.36, 0.6, 0.3, housingMat, poleX, 2.2, dirZ * 0.24);
    g.position.z = z;
    root.add(g);
    const tl = { lamps, state, timer: 2 + rnd() * 3 };
    const set = () => { for (const [k, o] of Object.entries(tl.lamps)) { o.l.material = k === tl.state ? lampOn[k] : lampOff; o.gl.visible = k === tl.state; } };
    tl.set = set; set();
    lights.push(tl);
  };
  trafficLight(-34, ROAD_X0 - 0.6, 1, 'green');
  trafficLight(34, ROAD_X1 + 0.6, -1, 'red');

  // ───── 가로등 ───── 가까운 것은 parts.js에 있고 먼 것만 여기서. 불빛 번짐은 모두
  const lampHead = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const lamp = (x, z, s, far) => {
    if (far) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, LAMP_H, 6), poleMat); p.position.set(x, LAMP_H / 2, z); root.add(p);
      addBox(root, LAMP_ARM + 0.3, 0.08, 0.1, poleMat, x + s * (LAMP_ARM / 2 + 0.1), LAMP_H + 0.08, z); addBox(root, 0.78, 0.1, 0.34, lampHead, x + s * LAMP_ARM, LAMP_H + 0.02, z);
    }
    if (clear(x, z)) return;
    const gl = glowSprite(0xffa640, 2.0, 0.6); gl.position.set(x + s * LAMP_ARM, LAMP_H - 0.08, z); root.add(gl);
    glowAt.push({ o: V(x + s * LAMP_ARM, LAMP_H, z), c: warm, w: 0.7, k: 0.8 });
  };
  for (const [x, z, s] of LAMPS) lamp(x, z, s, false);
  for (const [x, z0, s] of [[4.1, 14.5, 1], [4.1, -14.5, 1], [17.9, 5, -1]]) for (const dir of z0 === 5 ? [1, -1] : [Math.sign(z0)]) for (let k = 1; k < 6; k++) { const z = z0 + dir * k * (z0 === 5 ? 23.5 : 24); if (Math.abs(z) > 30 && Math.abs(z) < SPAN) lamp(x, z, s, true); }

  // ───── 반려동물 ───── 치즈냥은 벤치 위에서 식빵 굽기, 웰시코기는 벤치 앞에 앉아 공 구경
  const cat = buildCat(), corgi = buildCorgi();
  cat.group.scale.setScalar(0.5); cat.group.position.set(...PETS.cat);
  corgi.group.scale.setScalar(0.45); corgi.group.position.set(...PETS.corgi);
  const pets = [cat, corgi];
  for (const p of pets) { p.group.rotation.y = Math.PI / 2; root.add(p.group); p.group.traverse((o) => { o.castShadow = false; }); } // 그늘은 바닥에 구워 둠

  // 빗줄기 (탁구대 주변만 — 멀리는 안개에 묻힌다)
  const N = 1500, pos = new Float32Array(N * 6), RX = [-14, 24], RZ = 26, RY = 16;
  for (let i = 0; i < N; i++) {
    const x = RX[0] + rnd() * (RX[1] - RX[0]), y = rnd() * RY, z = (rnd() * 2 - 1) * RZ, l = 0.3 + rnd() * 0.35;
    pos.set([x, y, z, x + 0.07 * l, y - l, z + 0.18 * l], i * 6);
  }
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0.3, depthWrite: false }));
  rain.frustumCulled = false; rain.userData.noFocus = true;
  root.add(rain);

  // 차: 차선마다 몇 대씩 돌고 돈다. 0·1차선은 +z(A팀 쪽으로), 2·3차선은 -z(B팀 쪽으로)
  const cars = [], head = C('#ffd9a0'), tail = C('#ff3226');
  const own = new Map(); // 네온 불빛 재질은 광장 차와 같이 쓰는 것이라 복사해서 씀 (같이 쓰면 물결 셰이더가 두 번 입혀져 오류)
  const newCar = (lane, z) => {
    const type = CAR_TYPES[Math.floor(rnd() * CAR_TYPES.length)], mesh = makeCar(type, CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)]), dir = lane < 2 ? 1 : -1, { bw, bl } = CAR_SPECS[type];
    mesh.traverse((o) => { o.castShadow = false; if (o.isMesh && o.material.transparent) { if (!own.has(o.material)) own.set(o.material, o.material.clone()); o.material = own.get(o.material); o.renderOrder = -1; /* 차 밑 네온은 늘 차 그림자보다 먼저 (묶어 그려도 예전 색) */ } if (o.material?.metalness === 0.35) { o.material.metalness = 0.05; o.material.roughness = 0.35; } }); // 비칠 것이 없는 쇠 느낌은 어둡기만 해서 칠 느낌으로
    mesh.scale.setScalar(CAR_SCALE); mesh.rotation.y = dir > 0 ? Math.PI : 0; mesh.position.set(LANES[lane], ROAD.y, z);
    root.add(mesh);
    const c = { mesh, lane, dir, speed: 12 + rnd() * 5, bw: bw * CAR_SCALE, bl: bl * CAR_SCALE, spots: [] };
    for (const [end, col, k] of [[1, head, 0.8], [-1, tail, 0.6]]) for (const sx of [-1, 1]) { const s = { o: V(0, 0.55, 0), c: col, w: 0.34, k, end, sx: sx * (c.bw / 2 - 0.3) }; c.spots.push(s); glowAt.push(s); }
    return c;
  };
  for (let lane = 0; lane < 4; lane++) for (let k = 0; k < 3; k++) cars.push(newCar(lane, -SPAN + ((k + rnd() * 0.6) * 2 * SPAN) / 3));
  // 차 밑 그늘 (한 번에 그림) — 아스팔트에 붙어 보이게
  const under = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.75, depthWrite: false, alphaMap: canvasTex(64, 64, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; g.fillRect(14, 12, 36, 40); }) }), cars.length);
  under.frustumCulled = false; root.add(under);
  const m4 = new THREE.Matrix4(), place = () => {
    cars.forEach((c, i) => {
      const { x, z } = c.mesh.position; under.setMatrixAt(i, m4.makeScale(c.bw * 1.55, 1, c.bl * 1.4).setPosition(x, ROAD.y + 0.01, z));
      for (const s of c.spots) s.o.set(x + s.sx, 0.5, z + s.end * c.dir * c.bl / 2);
    });
    under.instanceMatrix.needsUpdate = true;
  };
  place();
  // 신호등 불빛도 바닥에
  for (const tl of lights) for (const [k, o] of Object.entries(tl.lamps)) { o.gl.updateWorldMatrix(true, false); glowAt.push({ o: V().setFromMatrixPosition(o.gl.matrixWorld), c: C(glowCol[k]), w: 0.5, k: 0.5, on: () => k === tl.state }); }
  root.add(makeStreaks(glowAt));

  // 통째로 반 바퀴 돌려 도로를 -x 쪽으로: 로비 카메라(+x 쪽에서 비스듬히)에서도 도로와 차가 보이게
  root.rotation.y = Math.PI;

  return {
    root, look: true, sky: '#afb9bf', fog: [26, 150], far: 320,
    walls: { x0: -4.2, x1: 8, z0: -8, z1: 8 }, // 걸을 수 있는 범위 (화면 기준): 차도로는 안 나감
    light: { hemi: ['#e8eef4', '#7d8288', 1.6], sun: ['#f2f3f2', 1.0, [-2.5, 9, -2]], radius: 6 }, // 선수·공에 닿는 빛
    grade: { amt: 0.7, exposure: 1.0, vig: 0.24, shade: '#eef1f6', high: '#fdfaf4' },
    tick(t, dt, ball, bounce) {
      u.uTime.value = t % 1000;
      // 차: 끝에 닿으면 반대쪽 끝에서 다시
      for (const c of cars) {
        c.mesh.position.z += c.dir * c.speed * dt;
        if (c.dir * c.mesh.position.z > SPAN) {
          c.mesh.position.z = -c.dir * SPAN;
          c.speed = 12 + Math.random() * 5;
        }
      }
      // 앞차와 너무 가까우면 속도를 맞춘다 (같은 차선에서 겹치지 않게)
      for (const c of cars) {
        for (const o of cars) {
          if (o === c || o.lane !== c.lane) continue;
          const gap = (o.mesh.position.z - c.mesh.position.z) * c.dir;
          if (gap > 0 && gap < 9) c.speed = Math.min(c.speed, o.speed);
        }
      }
      place();
      for (const tl of lights) {
        tl.timer -= dt;
        if (tl.timer <= 0) {
          tl.state = tl.state === 'green' ? 'yellow' : tl.state === 'yellow' ? 'red' : 'green';
          tl.timer = tl.state === 'yellow' ? 1 : 3 + Math.random() * 2;
          tl.set();
        }
      }
      // 비
      const a = rgeo.attributes.position, p = a.array, fall = 14 * dt;
      for (let i = 0; i < p.length; i += 6) {
        p[i + 1] -= fall; p[i + 4] -= fall;
        if (p[i + 4] < 0) { p[i + 1] += RY; p[i + 4] += RY; }
      }
      a.needsUpdate = true;
      // 반려동물: 공 쪽을 본다
      for (const pet of pets) pet.update(t, dt, petYaw(root, pet, ball), bounce);
    },
  };
}
