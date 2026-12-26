// 🐋 핑퐁 고래 (신화 낚싯대 rod_whale): 손잡이 둘레를 도는 작은 고래 + 잡는 순간 솟구치는 물빛 큰 고래 — 그림 docs/dev/ref/fish/3-rod-whale · 4-whale-catch
import * as THREE from 'three';
import { canvasTex } from '../../arena-kit.js';
import { at, ball, box, buildSolid, disc, glowSprite, motes, SPR, tube, waterMat } from './gearKit.js';

const lerp = (a, b, k) => a + (b - a) * k, ss = (k) => k * k * (3 - 2 * k), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// 몸: 꼬리(x −) → 머리(x +). 길이 약 1
const R = [[-0.5, 0.012, 0.2], [-0.4, 0.035, 0.12], [-0.28, 0.075, 0.045], [-0.14, 0.13, 0.01], [0.02, 0.18, 0], [0.18, 0.2, 0.005], [0.32, 0.19, 0.01], [0.42, 0.15, 0.01], [0.48, 0.09, 0.005], [0.505, 0.02, 0]];
function bodyGeo(sides = 14) {
  const pos = [], idx = [];
  R.forEach(([x, r, y]) => { for (let k = 0; k < sides; k++) { const a = ((k + 0.5) / sides) * Math.PI * 2; pos.push(x, y + Math.sin(a) * r * (Math.sin(a) < 0 ? 0.92 : 1), Math.cos(a) * r * 1.02); } });
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + ((k + 1) % sides), c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const surf = (x) => { let i = 0; while (i < R.length - 2 && R[i + 1][0] < x) i++; const k = (x - R[i][0]) / (R[i + 1][0] - R[i][0]); return [lerp(R[i][1], R[i + 1][1], k), lerp(R[i][2], R[i + 1][2], k)]; };
const DOTS = [[0.27, 0.5], [0.12, -0.45], [-0.02, 0.55], [-0.12, -0.3], [-0.24, 0.35], [0.34, -0.35]];
const paddleParts = (C) => [[at(disc(0.092, 0.018, 18), 0, -0.13, 0, Math.PI / 2), C.rubber], [at(disc(0.095, 0.01, 18), 0, -0.13, 0, Math.PI / 2), C.wood], [at(box(0.03, 0.1, 0.022), 0, -0.26, 0), C.wood], [tube([[0, 0.03, 0], [0, -0.03, 0], [0, -0.07, 0]], [0.035, 0.03, 0.022], { sides: 6 }), C.skin]];

export function makeWhale({ water = false } = {}) {
  const g = new THREE.Group();
  const C = water ? { skin: 0x3fb4e6, belly: 0xbdf0fb, groove: 0x7fd4ee, rubber: 0xf0443c, wood: 0xd9a05c, dot: 0xff9a2e } : { skin: 0xf6f3ee, belly: 0xe4e6ea, groove: 0xb3b8c2, rubber: 0xe2483d, wood: 0xd9a05c, dot: 0xffa030 };
  const skinC = new THREE.Color(C.skin), deep = new THREE.Color(water ? 0x1f7fc4 : 0xe9e3dc), belly = new THREE.Color(C.belly), tmp = new THREE.Color();
  const body = [[bodyGeo(), (x, y, z) => { const [r, cy] = surf(clamp(x, -0.49, 0.5)), h = (y - cy) / (r || 1); return h < -0.15 && x > -0.2 ? belly : tmp.copy(skinC).lerp(deep, water ? clamp(0.5 + h * 0.5, 0, 1) * 0.9 : (Math.sin(x * 40 + z * 31) * 0.5 + 0.5) * 0.6); }, { rough: water ? 0.12 : 0.6, glow: water ? 0.35 : 0.08 }]];
  const solid = []; // 물빛 고래에서도 또렷한 것 (공·탁구채·눈)
  for (const [x, a] of DOTS) { const [r, cy] = surf(x); solid.push([at(ball(water ? 0.032 : 0.03, 10, 8), x, cy + Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97), C.dot, { smooth: 1, rough: 0.4, glow: 0.25 }]); }
  for (const s of [-1, 1]) {
    const [r, cy] = surf(0.3);
    solid.push([at(ball(0.02, 10, 8), 0.3, cy + 0.01, s * r * 0.99), 0x16202e, { smooth: 1, rough: 0.2 }], [at(ball(0.007, 6, 6), 0.308, cy + 0.02, s * (r * 0.99 + 0.017)), 0xffffff, { glow: 1 }]);
    solid.push([tube([[0.5, 0.0, s * 0.015], [0.47, -0.022, s * 0.102], [0.4, -0.045, s * 0.165], [0.33, -0.05, s * 0.188], [0.285, -0.03, s * 0.197]], 0.0055, { sides: 4 }), water ? 0x1a5f96 : 0x59616e]); // 입
    for (let i = 0; i < 4; i++) { const a = -0.35 - i * 0.3; body.push([tube([0.42, 0.3, 0.16, 0.02].map((x) => { const [q, y] = surf(x); return [x, y + Math.sin(a) * q * 0.93, s * Math.cos(a) * q * 1.03]; }), 0.005, { sides: 4 }), C.groove]); } // 배 주름
  }
  const mk = (list) => { const m = buildSolid(list); if (water) { m.material.transparent = true; m.material.opacity = 0.72; m.material.depthWrite = true; } m.castShadow = !water; return m; };
  if (water) body.push([tube([[-0.13, 0.12, 0], [-0.2, 0.165, 0], [-0.26, 0.175, 0]], [0.05, 0.034, 0.004], { sides: 5, flat: 0.35, ref: [0, 0, 1] }), C.skin]); // 등지느러미
  const bodyM = mk(body), hard = buildSolid(solid); hard.castShadow = false; g.add(bodyM, hard); g.userData.body = bodyM;
  const BEND = water ? 0.75 : 0; // 큰 고래는 꼬리 쪽으로 활처럼 휨 (그림 4)
  if (BEND) for (const m of [bodyM, hard]) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const d = Math.max(0, 0.08 - a.getX(i)); a.setY(i, a.getY(i) - BEND * d * d); } }
  // 꼬리 두 갈래 (위아래로 침)
  const tail = new THREE.Group(); tail.position.set(-0.49, 0.2 - (water ? 0.75 * 0.57 * 0.57 : 0), 0);
  tail.add(mk([-1, 1].map((s) => [tube([[0.03, -0.02, 0], [-0.04, 0.05, s * 0.05], [-0.09, 0.09, s * 0.13], [-0.13, 0.15, s * 0.19]], [0.03, 0.055, 0.045, 0.006], { sides: 6, flat: 0.28, ref: [1, 0.4, 0] }), C.skin, { rough: 0.6, glow: water ? 0.35 : 0.08 }])));
  g.add(tail);
  const fins = [-1, 1].map((s) => { const f = new THREE.Group(); f.position.set(0.16, -0.08, s * 0.17); f.add(buildSolid(paddleParts(C).map(([a, b]) => [a, b, { rough: 0.6 }]))); f.rotation.set(s * -0.75, 0, 0.35); g.add(f); return { f, s }; });
  // 숨구멍 물기둥 + 통통 튀는 탁구공
  let ballM = null, spout = null;
  if (!water) {
    spout = new THREE.Mesh(tubeMerge([[[0, 0, 0], [0, 0.06, 0], [0, 0.12, 0]], ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return [[0, 0.1, 0], [Math.cos(a) * 0.04, 0.155, Math.sin(a) * 0.04], [Math.cos(a) * 0.09, 0.15, Math.sin(a) * 0.09], [Math.cos(a) * 0.115, 0.115, Math.sin(a) * 0.115]]; })]), waterMat(0xa8f0f8, 0.75));
    spout.position.set(0.2, 0.2, 0); spout.userData.fx = true; g.add(spout);
    ballM = buildSolid([[ball(0.045, 14, 10), 0xffa030, { smooth: 1, rough: 0.35, glow: 0.35 }]]); g.add(ballM);
  }
  g.userData.tick = (t, k = 1) => {
    tail.rotation.z = Math.sin(t * 4 * k) * 0.3 + (water ? 0.65 : 0); g.children[0].rotation.z = Math.sin(t * 4 * k - 1) * 0.02;
    for (const { f, s } of fins) f.rotation.x = s * (-0.75 + Math.sin(t * 3 * k + s) * 0.3);
    if (ballM) { const h = Math.abs(Math.sin(t * 3.4)); ballM.position.set(0.2, 0.41 + h * 0.1, 0); spout.scale.set(1, 0.85 + (1 - h) * 0.3, 1); }
  };
  return g;
}
function tubeMerge(list) { // 물줄기 몇 가닥을 한 모양으로
  const pos = []; for (const p of list) { const t = tube(p, p.map((_, i) => 0.02 * (1 - i / (p.length + 0.6))), { sides: 5 }).toNonIndexed(); pos.push(...t.attributes.position.array); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.computeVertexNormals(); return o;
}
// 감고 도는 물 띠 (y축 둘레 나선, 납작) — 뼈대 없이 손잡이 쪽 마디에 붙임
export function ribbonGeo(y0, y1, r, turns, w = 0.05, n = 56) {
  const pts = [], rad = []; for (let i = 0; i <= n; i++) { const k = i / n, a = k * turns * Math.PI * 2, q = r * (0.75 + 0.35 * Math.sin(k * 9)); pts.push([Math.cos(a) * q, y0 + (y1 - y0) * k + Math.sin(k * 14) * 0.02, Math.sin(a) * q]); rad.push(w * Math.sin(Math.PI * clamp(k, 0.02, 0.98)) ** 0.6 * (0.75 + 0.25 * Math.sin(k * 21))); }
  return tube(pts, rad, { sides: 5, flat: 0.28, ref: [0, 1, 0] });
}

// ── 잡는 순간 (items.md 5장 2단계, 그림 4-whale-catch): 물빛 큰 고래가 옆모습으로 뛰어올라 등에 물고기를 태우고, 나에게 넘겨준 뒤 물속으로 풍덩
//   보기만 — 잡기 연출 길이(도장·결과가 뜨는 때)는 그대로. 화면 크기에 맞춰 늘 한눈에 들어오는 크기로 (세로 휴대폰도)
//   fx.start({ at 찌 자리, dur 도장까지 진짜 초, fish 물고기 모형, scale 원래 크기 }) → 매 프레임 fx.tick(t, dt, 물 높이, 손에 들 자리 | null) · fx.look = 카메라가 위를 보는 정도 0~1
const RISE = 0.42, HOP = 0.66; // dur 가운데 이만큼까지 솟음 · 여기서 물고기가 등에서 뜀
// 왕관 물보라: 위로 벌어진 물 벽 (아래 청록 → 위 흰 거품). 들쭉날쭉한 끝·흘러내리는 결·튀는 방울은 색칠할 때 만듦
function crownGeo(n = 72, m = 6) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n) * Math.PI * 2, y = j / m, r = 1 + 0.42 * y * y; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(a, y); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = i * (m + 1) + j, w = q + m + 1; idx.push(q, w, q + 1, w, w + 1, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const crownMat = (seed) => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uS: { value: seed } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vU; uniform float uT, uS;
    void main() {
      float a = vU.x, y = vU.y;
      float top = 0.5 + 0.2 * sin(a * 4.0 + uS) * sin(a * 7.0 + uS * 2.3) + 0.13 * sin(a * 15.0 + uS + sin(a * 5.0) * 1.5 + uT) + 0.07 * sin(a * 34.0 - uT * 2.0);
      vec2 q = vec2(a * 9.0, y * 11.0 - uT * 1.5), id = floor(q); float r = fract(sin(dot(id, vec2(12.9898, 78.233)) + uS) * 43758.5453);
      float dropA = step(0.7, r) * step(y, top + 0.3) * smoothstep(0.34, 0.24, length((fract(q) - 0.5) * vec2(1.0, 0.8)) / (0.5 + r * 0.6)); // 끝에서 튀는 방울
      float wall = smoothstep(top + 0.015, top - 0.015, y);
      if (max(wall, dropA) < 0.02) discard;
      float foam = smoothstep(top - 0.22, top - 0.06, y + 0.05 * sin(a * 40.0 + uS));
      float streak = smoothstep(0.55, 1.0, sin(a * 26.0 + sin(y * 6.0 + a * 3.0 - uT * 2.0) * 1.1)) * smoothstep(0.0, 0.3, y);
      float base = smoothstep(0.14, 0.02, y + 0.03 * sin(a * 21.0));
      vec3 c = mix(vec3(0.03, 0.42, 0.5), vec3(0.22, 0.75, 0.8), clamp(y / top, 0.0, 1.0));
      c = mix(c, vec3(0.95, 1.0, 1.0), clamp(foam + streak * 0.65 + base + dropA * (1.0 - wall), 0.0, 1.0));
      gl_FragColor = vec4(c, max(wall * mix(0.72, 0.97, max(foam, streak)), dropA * 0.95));
      #include <colorspace_fragment>
    }`,
});
// 물 위로 퍼지는 거품 무늬
let FOAM = null;
const foamTex = () => (FOAM ||= canvasTex(256, 256, (x) => {
  x.translate(128, 128); x.strokeStyle = '#fff'; x.lineCap = 'round';
  for (const [r, w, al] of [[118, 5, 0.9], [104, 8, 0.75], [84, 5, 0.6], [62, 7, 0.65], [40, 5, 0.5]]) for (let i = 0; i < 7; i++) { const a = i * 0.9 + r; x.globalAlpha = al * (0.6 + 0.4 * Math.sin(i * 3 + r)); x.lineWidth = w * (0.6 + 0.5 * Math.abs(Math.sin(i * 5 + r))); x.beginPath(); for (let k = 0; k <= 12; k++) { const b = a + k * 0.055, q = r + Math.sin(b * 7 + r) * 5; x.lineTo(Math.cos(b) * q, Math.sin(b) * q); } x.stroke(); }
}));
// 물빛 몸의 빛나는 가장자리 + 속에서 어른거리는 물결
const rimMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position + normal * 0.004, 1.0); vV = -m.xyz; gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying vec3 vN, vV, vP; uniform float uT, uK; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); vec3 q = vP * 17.0; float w = abs(sin(q.x + sin(q.y * 1.3 + uT * 1.6) * 1.5) + sin(q.y * 1.1 - q.z + uT * 1.2)); float c = smoothstep(0.3, 0.0, w); gl_FragColor = vec4((vec3(0.55, 0.95, 1.0) * f * 0.95 + vec3(0.6, 0.95, 1.0) * c * 0.2) * uK, 1.0); }',
});

export function makeWhaleCatch(scene, camera) {
  const g = new THREE.Group(); g.visible = false; scene.add(g); // 찌 자리의 물 높이에 놓음
  const turn = new THREE.Group(); g.add(turn); // 카메라에 옆모습이 보이게
  const whale = makeWhale({ water: true }); turn.add(whale);
  const rim = new THREE.Mesh(whale.userData.body.geometry, rimMat()); whale.add(rim);
  const band = new THREE.Group(), ring = new THREE.Mesh(ringRibbon(), waterMat(0x9aeefa, 0.5)); band.add(ring); turn.add(band);
  const crG = crownGeo(), crowns = [1.7, 4.1].map((s) => { const m = new THREE.Mesh(crG, crownMat(s)); g.add(m); return m; });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamTex(), transparent: true, depthWrite: false })); g.add(foam);
  const glow = glowSprite(0x7fe0ff, 5); g.add(glow);
  const idle = (o) => { o.life = 0; o.k = 0; };
  const fly = (grav) => (o, dt) => { if (o.life <= 0) { o.k = 0; return true; } o.life -= dt; o.vy -= dt * grav; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.k = Math.min(1, o.life * 2.5); if (o.y < -0.2 && o.vy < 0) o.life = 0; return true; };
  const stars = motes(44, { tex: SPR.star, size: 0.34, born: idle, move: fly(1.2) }), drops = motes(90, { tex: SPR.soft, size: 0.2, born: idle, move: fly(8) }); g.add(stars, drops);
  const S = { on: false, t: 0, L: 7, dur: 1, fell: false }, back = new THREE.Vector3(), toP = new THREE.Vector3(), fwd = new THREE.Vector3(), bx = new THREE.Box3();
  let fish = null, scale = 1, ride = 1, high = 0.3;
  const burst = (n, pow, r) => { let left = n; for (const o of drops.userData.list) { if (o.life > 0) continue; if (!left--) break; const a = Math.random() * 6.283, q = S.L * r * (0.7 + Math.random() * 0.5); Object.assign(o, { x: Math.cos(a) * q, y: 0.1, z: Math.sin(a) * q, vx: Math.cos(a) * pow * 0.35 * Math.random(), vz: Math.sin(a) * pow * 0.35 * Math.random(), vy: pow * (0.45 + Math.random() * 0.6), life: 0.7 + Math.random() * 0.7, c: [0.85, 0.98, 1] }); } };
  return {
    group: g, look: 0,
    start({ at: p, dur = 1.14, fish: f = null, scale: sc = 1 }) {
      fwd.copy(p).sub(camera.position); fwd.y = 0; fwd.normalize(); // 카메라 → 찌
      // 너무 가까우면 앞으로 밀어 놓음 (적어도 9.5m 앞. 당겨 놓지는 않음 — 카메라가 아직 날아오는 중이어도 안 커지게) · 크기 = 그 거리에서 화면 높이의 0.72, 너비의 0.76까지
      toP.copy(p).sub(camera.position); const d = Math.max(toP.dot(fwd), 9.5); g.position.copy(p).addScaledVector(fwd, d - toP.dot(fwd));
      const vh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
      Object.assign(S, { on: true, t: 0, dur, fell: false, L: Math.min(vh * 0.72, vh * camera.aspect * 0.76, 8.5) }); turn.position.set(0, 0, 0).addScaledVector(toP.set(-fwd.z, 0, fwd.x), camera.aspect < 1 ? S.L * 0.13 : 0); // 세로 화면은 머리가 안 잘리게 오른쪽으로
      turn.rotation.y = Math.atan2(fwd.x, fwd.z) + 0.3; // 머리 = 화면 왼쪽, 얼굴은 살짝 이쪽으로
      fish = f; scale = sc;
      if (f) { const keep = f.rotation.clone(); f.rotation.set(0, 0, 0); f.scale.setScalar(1); bx.setFromObject(f); f.rotation.copy(keep); f.scale.setScalar(sc); const w = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z, bx.max.y - bx.min.y); ride = clamp((sc * w) / S.L, 0.25, 0.4) * S.L / w; high = (bx.max.y - bx.min.y) * 0.42 * ride; } // 등에 탄 크기 = 고래의 1/4~2/5
      g.visible = true;
      for (const o of stars.userData.list) { const a = Math.random() * 6.283, q = S.L * (0.2 + Math.random() * 0.4); Object.assign(o, { x: Math.cos(a) * q, y: S.L * (0.1 + Math.random() * 0.5), z: Math.sin(a) * q, vx: Math.cos(a) * 0.5, vz: Math.sin(a) * 0.5, vy: 0.9 + Math.random(), life: dur * (0.7 + Math.random() * 0.9), c: Math.random() < 0.3 ? [1, 0.82, 0.55] : [0.8, 0.97, 1] }); }
      burst(60, S.L * 1.05, 0.32);
    },
    stop() { S.on = false; g.visible = false; this.look = 0; },
    get on() { return S.on; },
    // hold = 물고기를 들고 있을 자리 (없으면 물고기는 안 건드림). 돌려주는 값 = 이번 프레임에 물로 떨어졌는가 (풍덩 소리)
    tick(t, dt, seaY, hold = null) {
      if (!S.on) return false;
      S.t += dt; g.position.y = seaY;
      const L = S.L, u = S.t / S.dur, up = 1 - (1 - clamp(u / RISE, 0, 1)) ** 3, t2 = (S.t - S.dur * (HOP + 0.06)) / 0.72, dn = clamp(t2, 0, 1) ** 2; // 솟을 땐 확, 꼭대기에서 머물다가, 점점 빨리 떨어짐
      const hang = clamp((u - RISE) / (HOP - RISE), 0, 1), pitch = lerp(1.25, 0.6, up) - hang * 0.08 - dn * 0.85;
      whale.scale.setScalar(L); whale.rotation.z = pitch;
      whale.position.y = lerp(-0.62 * L, 0.4 * L + Math.sin(hang * Math.PI) * 0.03 * L, up) - dn * 0.98 * L;
      whale.position.x = lerp(-0.12, 0.02, up) * L + dn * 0.16 * L; // 머리 쪽으로 넘어감
      whale.userData.tick(t, 1.5);
      const fade = 1 - clamp((t2 - 0.75) / 0.5, 0, 1); // 물에 다 들어가면 사라짐
      rim.material.uniforms.uT.value = t; whale.visible = fade > 0;
      band.position.set(0, whale.position.y - 0.06 * L, 0); band.rotation.z = 0.24; band.scale.set(L * 0.62, L * 0.7, L * 0.36).multiplyScalar(0.35 + 0.65 * up); ring.rotation.y = -t * 3.2; ring.material.opacity = 0.62 * up * (1 - clamp(t2 * 1.6, 0, 1)); ring.visible = ring.material.opacity > 0.01;
      // 왕관 물보라: 솟을 때 한 번, 떨어질 때 더 크게 한 번
      const q = S.fell ? (S.t - S.fell) / 0.95 : S.t / (S.dur * 0.95), h = q < 1 ? Math.sin(Math.PI * Math.min(1, q ** 0.6)) : 0, big = S.fell ? 1.25 : 1;
      crowns.forEach((m, i) => { m.visible = h > 0.01; const r = L * (0.3 + 0.17 * Math.min(1, q)) * (i ? 0.7 : 1) * big; m.scale.set(r, L * 0.3 * h * big * (i ? 1.15 : 1) + 0.001, r * 0.8); m.material.uniforms.uT.value = S.t * 2.5; });
      foam.material.opacity = 0.85 * Math.min(1, S.t * 5) * fade; foam.scale.setScalar(L * (0.42 + 0.3 * Math.min(1.4, u))); foam.position.y = 0.14; foam.rotation.y = t * 0.25;
      glow.position.y = whale.position.y; glow.scale.setScalar(L * 1.7); glow.material.opacity = 0.3 * up * (1 - dn);
      stars.userData.tick(t, dt); drops.userData.tick(t, dt);
      this.look = ss(clamp(S.t / 0.35, 0, 1)) * (1 - ss(clamp((u - 0.8) / 0.55, 0, 1)));
      if (fish && hold) { // 등에 탔다가(살짝 튀어 앉음) → 나에게 폴짝
        g.updateMatrixWorld(true); whale.localToWorld(back.set(0.02, 0.17 + (high / L) * 0.75, 0)); back.y += high * 0.15;
        const j = clamp((u - HOP) / (1 - HOP), 0, 1), e = ss(j);
        fish.position.lerpVectors(back, hold, e); fish.position.y += Math.sin(j * Math.PI) * 1.1 + (j ? 0 : Math.abs(Math.sin(S.t * 9)) * 0.03 * L * (1 - hang));
        fish.scale.setScalar(lerp(ride, scale, e));
      }
      let splash = false;
      if (!S.fell && t2 > 0.7) { S.fell = S.t; splash = true; burst(90, L * 1.2, 0.4); }
      if (S.fell && S.t - S.fell > 1.3) this.stop();
      return splash;
    },
  };
}
function ringRibbon(n = 72) { // 고래를 감는 물 띠: 끝이 가늘고 물결침
  const pts = [], rad = []; for (let i = 0; i <= n; i++) { const k = i / n, a = k * Math.PI * 1.85; pts.push([Math.cos(a), Math.sin(a * 2 + 0.6) * 0.09, Math.sin(a)]); rad.push(0.105 * Math.sin(Math.PI * clamp(k, 0.02, 0.98)) ** 0.5 * (0.85 + 0.25 * Math.sin(k * 21))); }
  return tube(pts, rad, { sides: 6, flat: 0.3, ref: [0, 1, 0] });
}
