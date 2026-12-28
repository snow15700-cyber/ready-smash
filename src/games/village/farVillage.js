// 🔗 광장에서 멀리 보이는 겨울 마을 (docs/dev/village.md 25장 2단계 — 1번 '멀리' 확정 12/22, 끄기 ?farvill=0)
// 진짜 마을(build.js)을 광장 쪽에서 찍은 그림 두 장(낮·밤, scripts/village-far-pic.cjs)을 섬 너머 바다 끝에 한 장으로 띄움 
// + 섬에서 마을 문까지 이어지는 긴 돌다리(걸어서는 못 감 · 섬 쪽 차단기는 차가 지나갈 때만 올라감 — plazaDrive.js)
import * as THREE from 'three';
import { dotTex } from '../../arena-kit.js';
import { SEA_Y, ISLAND } from '../../campusLayout.js';
import { farFog, farPicture } from './farPic.js';
import { FAR_EYE, FAR_PIC, buildFarLights } from './farLights.js';
import { HOME_OPEN } from '../home/rules.js';

const K = 0.7, FAR = { x: -300, z: -8, w: FAR_EYE.w * K }; // 그림 크기 배수 · 자리·폭(m)
export const FAR_ON = HOME_OPEN && (typeof location === 'undefined' || new URLSearchParams(location.search).get('farvill') !== '0'); // 내 집이 닫혀 있으면(본 서비스) 마을도 안 보임
export const FAR_ROAD = { z: 2.4, half: 2.1 }; // 섬 서쪽 끝 다리 입구 (울타리를 트는 자리, campusIsland.js)
export const hidesHill = (x, z) => FAR_ON && x < -70 && z > -48; // 마을을 가리는 초록 언덕은 뺌

const HAZE = 'clamp(0.34 + 0.4 * (200.0 - fogFar) / 100.0, 0.34, 0.74)';
const SHORE = 0.04; // 그림에서 물가 높이(아래에서) → 광장 바다 끝에 맞춤

// 🚧 섬 쪽 차단기: farGate.set(0 내려짐 ~ 1 올라감) · night.value = 광장 밤 정도
export const farGate = { bar: null, night: { value: 0 }, set(t) { if (this.bar) this.bar.rotation.x = 1.38 * t * t * (3 - 2 * t); } };
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const X0 = ISLAND.x0 + 0.5, X1 = FAR.x + 0.6;
// 다리 가운데 선: 섬에서 t(0 섬 ~ 1 마을)만큼 간 곳의 [x, 길 높이, z, 폭 배수]
const line = (t) => [X0 + (X1 - X0) * t, 0.03 - 2.2 * ss(t * 4) + 1.3 * ss((t - 0.55) / 0.45), FAR_ROAD.z + (FAR.z - FAR_ROAD.z) * ss(t), 1 + 1.2 * t];
export const farBridgeAt = (x) => line(Math.min(1, Math.max(0, (x - X0) / (X1 - X0))));

export function buildFarVillage() {
  const h = (FAR.w * FAR_PIC[1]) / FAR_PIC[0], night = farGate.night, o = farPicture('day', 'night', { w: FAR.w, h, night, haze: HAZE, shore: null, ends: 0 });
  o.name = 'farVillage'; o.rotation.y = Math.PI / 2; o.position.set(FAR.x, SEA_Y + h * (0.5 - SHORE), FAR.z);
  o.renderOrder = -7; o.userData.noBake = true; o.userData.nightFx = (k) => { night.value = k; };
  const li = buildFarLights(FAR.w, h, night, HAZE); if (li) { o.add(li); o.userData.tick = li.userData.tick; } // 🏠✨ 접속한 사람 집 불빛
  return o;
}

// 🌉 섬 → 마을 문 돌다리 (한 덩어리 1번 + 차단기 1번 + 등불 번짐 1번). 멀수록 그림의 길 폭에 맞춰 조금 넓어짐
export function buildFarBridge() {
  const g = new THREE.Group(); g.name = 'farBridge'; g.userData.dyn = true;
  let pos = [], col = []; const dots = [], c = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const quad = (a, b, d, e, hex) => { c.set(hex); for (const p of [a, b, d, a, d, e]) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  const geo = (G, hex, x, y, z, ry = 0, rx = 0) => { const n = G.index ? G.toNonIndexed() : G, a = n.attributes.position; M.makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z); c.set(hex); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } };
  const box = (w, h, d, hex, x, y, z, ry, rx) => geo(new THREE.BoxGeometry(w, h, d), hex, x, y, z, ry, rx);
  const N = 56, P = [];
  for (let i = 0; i <= N; i++) { P.push(line(Math.pow(i / N, 1.35))); }
  let walked = 9;
  for (let i = 0; i < N; i++) {
    const [ax, ay, az, ak] = P[i], [bx, by, bz, bk] = P[i + 1];
    const A = (o, d = 0) => [ax, ay + d, az + o * ak], B = (o, d = 0) => [bx, by + d, bz + o * bk]; // o + = 남쪽(왼쪽)
    const flat = (o0, o1, d, hex) => quad(A(o0, d), A(o1, d), B(o1, d), B(o0, d), hex);
    flat(1.45, -1.45, 0, 0x6b7482); flat(2.05, 1.45, 0.06, 0xf0f4fb); flat(-1.45, -2.05, 0.06, 0xf0f4fb);
    for (const s of [1, -1]) { // 돌난간 안팎 + 눈
      const wall = (o, d0, d1, hex, out) => (out ? quad(A(o, d0), A(o, d1), B(o, d1), B(o, d0), hex) : quad(A(o, d0), B(o, d0), B(o, d1), A(o, d1), hex));
      wall(s * 2.05, 0, 0.72, 0xa39c98, s < 0); wall(s * 2.4, -0.9, 0.72, 0x948d8a, s > 0); flat(s > 0 ? 2.46 : -1.99, s > 0 ? 1.99 : -2.46, 0.78, 0xffffff);
    }
    if (i % 2 === 0 && i < 26) flat(0.07, -0.07, 0.03, 0xf3efe2);
    walked += Math.hypot(bx - ax, bz - az);
    if (walked > 13 + i * 0.25 && i > 0 && i < N - 1) { walked = 0; // 교각 + 등
      const hh = ay - SEA_Y + 1.5; box(1.5, hh, 4.4 * ak, 0x857f7e, ax, ay - 0.5 - hh / 2, az); box(2.1, 0.4, 5 * ak, 0x968f8c, ax, ay - 1, az);
      for (const s of [1, -1]) { const z = az + s * 2.22 * ak; box(0.13 * ak, 2.1, 0.13 * ak, 0x3a4350, ax, ay + 1.75, z); geo(new THREE.OctahedronGeometry(0.24 * ak), 0xffdca0, ax, ay + 2.95, z); dots.push([ax, ay + 2.95, z, 2.4]); }
    }
  }
  let bar, keep;
  { // 🚧 섬 쪽 입구: 돌기둥 둘 + 내려진 차단기 + 들어갈 수 없음 그림판
    const x = ISLAND.x0 + 0.35, z = FAR_ROAD.z, H = FAR_ROAD.half;
    for (const s of [1, -1]) { box(0.62, 1.35, 0.62, 0xa39c98, x, 0.67, z + s * (H + 0.32)); box(0.8, 0.16, 0.8, 0xffffff, x, 1.42, z + s * (H + 0.32)); }
    bar = { x: x + 0.08, z: z - H + 0.02 }; keep = [pos, col]; pos = []; col = []; // 막대는 북쪽 기둥 옆을 축으로 도는 따로 한 덩어리
    const n = 9, L = H * 2 - 0.04, z9 = L / 2; for (let i = 0; i < n; i++) box(0.12, 0.2, L / n, i % 2 ? 0xf7f4ee : 0xd8342c, 0, 0, (L / n) * (i + 0.5));
    box(0.14, 0.05, L, 0xffffff, 0, 0.12, z9); box(0.08, 0.09, L, 0x6e4a2b, 0, -0.48, z9);
    const disc = (r, hex, dx) => geo(new THREE.CircleGeometry(r, 24), hex, 0.08 + dx, 0, z9, Math.PI / 2); disc(0.42, 0xffffff, 0); disc(0.37, 0xd8342c, 0.012); box(0.012, 0.13, 0.48, 0xffffff, 0.11, 0, z9);
    keep.push(pos, col); [pos, col] = keep;
  }
  const shape = (p, c2) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3)); G.computeVertexNormals(); return G; }, G = shape(pos, col);
  const mt = new THREE.MeshLambertMaterial({ vertexColors: true }); mt.userData.ao = true;
  mt.onBeforeCompile = (sh) => farFog(sh, (c) => `gl_FragColor.rgb = mix(gl_FragColor.rgb, ${c}, min(smoothstep(fogNear * 0.5, fogFar, vFogDepth), max(${HAZE} + 0.12, smoothstep(40.0, 8.0, fogFar))));`);
  mt.customProgramCacheKey = () => 'farBridge';
  const body = new THREE.Mesh(G, mt); body.userData.noBake = true; g.add(body);
  { const o = new THREE.Mesh(shape(keep[2], keep[3]), mt); o.userData.noBake = true; o.position.set(bar.x, 0.98, bar.z); g.add(o); farGate.bar = o; }
  const HG = new THREE.BufferGeometry(); HG.setAttribute('position', new THREE.Float32BufferAttribute(dots.flatMap((d) => d.slice(0, 3)), 3)); HG.setAttribute('sz', new THREE.Float32BufferAttribute(dots.map((d) => d[3]), 1));
  const HM = new THREE.PointsMaterial({ map: dotTex(), color: 0xff8a30, size: 1, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }); // 색 보정에서 뺌 = 주황빛 그대로
  HM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size;\nattribute float sz;').replace('gl_PointSize = size;', 'gl_PointSize = size * sz;'); };
  const halo = new THREE.Points(HG, HM); halo.visible = false; halo.userData.noBake = true; halo.userData.nightFx = (k) => { HM.opacity = 0.75 * k; halo.visible = k > 0.02; }; g.add(halo);
  return g;
}
