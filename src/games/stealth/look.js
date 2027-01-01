// 📦 잠입 낚시 — 3D 모양 (docs/dev/stealth-fishing.md). 종이 상자 · 경비(1단계 임시 모습, 3단계에서 제대로) · 바닥 부채꼴 빛 · 머리 위 '?' '!' · 갈 곳 고리
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { makeCharacter } from '../../scene.js';
import { makeBend } from '../../motion/bend.js';
import { hidePaddle } from '../fishing/world.js';
import { guardPose, makeMover } from './moves.js';
import { GUARD } from './rules.js';
import { reach } from './sight.js';

const { PI, min, max, abs, sin, cos } = Math;
const H = (x, z) => PLAZA.heightAt(x, z), mat = (color) => new THREE.MeshLambertMaterial({ color });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* 종이 상자: 앞(−z)에 내다보는 손잡이 구멍. 원점 = 바닥 가운데 */
export const BOX = { w: 0.94, h: 0.84, d: 0.82 };
let boxMats = null, goldMats = null;
/* 상자. gold = 별 30개를 모으면 쓰는 금색 */
export function makeBox(gold = false) {
  boxMats ||= (() => {
    const face = (kind) => new THREE.MeshLambertMaterial({ map: canvasTex(256, 232, (g, w, h) => {
      g.fillStyle = '#c0905c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#a9794820' : '#d9ad7a26'; g.fillRect((i * 97) % w, (i * 53) % h, 18 + (i % 30), 1.5); } // 종이 결
      g.strokeStyle = '#8c633a'; g.lineWidth = 7; g.strokeRect(2, 2, w - 4, h - 4);
      if (kind === 'top') { g.fillStyle = '#d8bd8e'; g.fillRect(0, h / 2 - 20, w, 40); g.strokeStyle = '#8c633a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); return; }
      g.fillStyle = '#d8bd8e'; g.fillRect(w / 2 - 20, 0, 40, 42);
      g.fillStyle = '#2a1a12'; g.beginPath(); g.roundRect(w / 2 - 44, 62, 88, 25, 12); g.fill(); // 손잡이 구멍
      g.textAlign = 'center';
      if (kind === 'front') { g.fillStyle = '#6d4526'; g.font = "700 44px 'Pretendard Variable', Pretendard, sans-serif"; g.fillText('활어 직송', w / 2, 156); g.font = "600 25px 'Pretendard Variable', Pretendard, sans-serif"; g.fillText('바다 횟집', w / 2, 194); }
      else { g.strokeStyle = '#6d4526'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; for (const x of [w / 2 - 30, w / 2 + 30]) { g.beginPath(); g.moveTo(x, 194); g.lineTo(x, 130); g.moveTo(x - 17, 148); g.lineTo(x, 130); g.lineTo(x + 17, 148); g.stroke(); } } // 위로 화살표
    }) });
    const s = face('side'), t = face('top'), f = face('front'); return [s, s, t, t, f, f];
  })();
  if (gold) goldMats ||= boxMats.map((m) => Object.assign(m.clone(), { color: new THREE.Color('#ffd860'), emissive: new THREE.Color(1.15, 0.72, 0.08), emissiveMap: m.map }));
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(BOX.w, BOX.h, BOX.d), gold ? goldMats : boxMats); body.position.y = BOX.h / 2 + 0.01; g.add(body); g.userData.body = body;
  return g;
}

/* 주차 담당의 형광 조끼(앞이 살짝 트임, 은색 띠 둘)와 목에 건 호루라기 */
function makeVest(b, navy) {
  const lime = mat('#c3dc2c'), silver = mat('#c9ced3'), red = mat('#d8342c'), TOP = 0.81; lime.emissive.set('#2c3500');
  const at = (r, a, y) => { const q = y > TOP ? Math.sqrt(max(0, r * r - (y - TOP) ** 2)) : r; return [sin(a) * q, y, -cos(a) * q]; }; // 몸 겉면의 점: a = 앞에서 잰 각
  const skin = (m, r, y0, y1, a0, a1, rows = 10, cols = 24) => { // y0~y1, 각 a0(y)~a1(y)만큼 몸에 두른 천
    const P = [], I = [], n = cols + 1; for (let j = 0; j <= rows; j++) { const y = y0 + ((y1 - y0) * j) / rows, u = a0(y), v = a1(y); for (let i = 0; i <= cols; i++) P.push(...at(r, u + ((v - u) * i) / cols, y)); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * n + i; I.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return put(b, g, m, 0, 0, 0);
  };
  const open = (y) => 0.3 + 0.5 * max(0, min(1, (y - 0.56) / 0.34)) ** 1.3; // 앞트임: 위로 갈수록 벌어짐
  skin(lime, 0.193, 0.34, 0.935, open, (y) => PI * 2 - open(y), 16, 40);
  for (const y of [0.41, 0.53]) skin(silver, 0.196, y, y + 0.045, open, (q) => PI * 2 - open(q), 1, 40);
  for (const s of [0.98, PI * 2 - 1.17, PI - 0.7, PI + 0.51]) skin(silver, 0.196, 0.575, 0.93, () => s, () => s + 0.19, 10, 3); // 어깨로 넘어가는 띠
  for (const s of [PI / 2, PI * 1.5]) { const e = (y) => 0.4 * Math.sqrt(max(0, 1 - ((y - 0.74) / 0.115) ** 2)); skin(navy, 0.1955, 0.625, 0.855, (y) => s - e(y), (y) => s + e(y), 12, 8); } // 소매 구멍
  const V = (a, y) => new THREE.Vector3(...at(0.19, a, y)); put(b, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.1, 0.95), V(-0.5, 0.87), V(-0.2, 0.79), V(0, 0.735), V(0.2, 0.79), V(0.5, 0.87), V(1.1, 0.95)]), 30, 0.006, 6), red, 0, 0, 0); // 목줄
  put(b, new THREE.CylinderGeometry(0.026, 0.026, 0.036, 16), red, 0, 0.695, -0.212, 0, 0, PI / 2); put(b, new THREE.BoxGeometry(0.034, 0.05, 0.022), red, 0, 0.665, -0.203); // 호루라기
}
/* 빨간 경광봉 (손전등 자리, 앞 = −z) */
function makeBaton(t, dark) {
  put(t, new THREE.CylinderGeometry(0.026, 0.026, 0.15, 12), dark, 0, 0, 0.045, PI / 2); put(t, new THREE.CylinderGeometry(0.034, 0.034, 0.018, 12), dark, 0, 0, -0.035, PI / 2);
  put(t, new THREE.CapsuleGeometry(0.027, 0.24, 6, 14), new THREE.MeshLambertMaterial({ color: '#ff4a32', emissive: '#d42a12' }), 0, 0, -0.19, PI / 2);
}

/* 경비: 남색 옷·모자·손전등·콧수염. 허리가 휘는 새 몸(motion/bend.js), 몸동작은 moves.js. kind 'car' = 주차 담당(광장, games/guards): 형광 조끼·호루라기·빨간 경광봉, 콧수염 없음 */
export function makeGuardFig(kind = '') {
  const car = kind === 'car';
  const c = makeCharacter('#2b3a67'); c.setHold(true); hidePaddle(c); c.setTag(null);
  const navy = mat('#2d3b63'), dark = mat('#1d2744'), gold = mat('#e8b84a'), hair = mat('#54382a'), skin = mat('#f1cfa9'); const torso = c.body.children[0]; torso.material = navy; c.head.material = skin;
  const b = c.body, hx = new THREE.Group(); hx.position.set(0, 1.17, 0); b.add(hx);
  put(hx, new THREE.CylinderGeometry(0.19, 0.17, 0.11, 24), navy, 0, 0.13, 0.01); put(hx, new THREE.CylinderGeometry(0.205, 0.19, 0.035, 24), navy, 0, 0.195, 0.01); put(hx, new THREE.CylinderGeometry(0.173, 0.173, 0.03, 24), dark, 0, 0.085, 0.01);
  const brim = put(hx, new THREE.CylinderGeometry(0.17, 0.17, 0.018, 24, 1, false, PI / 2, PI), dark, 0, 0.075, -0.05, -0.16); brim.scale.z = 1.25; put(hx, new THREE.OctahedronGeometry(0.034), gold, 0, 0.14, -0.175).scale.z = 0.4;
  for (const s of [-1, 1]) { put(hx, new THREE.SphereGeometry(0.02, 10, 8), dark, s * 0.06, 0.015, -0.15).scale.y = car ? 1.15 : 0.55; if (car) continue; const m = put(hx, new THREE.CapsuleGeometry(0.019, 0.06, 4, 8), hair, s * 0.042, -0.055, -0.152, 0, 0, s * 1.25); m.scale.z = 0.8; } // 졸린 눈 · 콧수염
  if (car) put(hx, new THREE.TorusGeometry(0.046, 0.006, 8, 20, 1.9), mat('#3a2018'), 0, -0.018, -0.158, 0.12, 0, PI + (PI - 1.9) / 2); // 웃는 입
  if (!car) { put(b, new THREE.TorusGeometry(0.187, 0.018, 8, 28), dark, 0, 0.42, 0, PI / 2); put(b, new THREE.BoxGeometry(0.055, 0.045, 0.02), gold, 0, 0.42, -0.198); }
  put(b, new THREE.OctahedronGeometry(0.032), gold, car ? -0.1 : -0.08, car ? 0.7 : 0.77, car ? -0.172 : -0.165).scale.z = 0.4; if (car) makeVest(b, navy);
  const torch = new THREE.Group(); torch.position.set(0.27, 0.6, -0.2); b.add(torch); if (car) makeBaton(torch, dark); else { put(torch, new THREE.CylinderGeometry(0.03, 0.03, 0.24, 12), dark, 0, 0, 0.035, PI / 2); put(torch, new THREE.CylinderGeometry(0.052, 0.034, 0.06, 14), dark, 0, 0, -0.11, -PI / 2); put(torch, new THREE.CircleGeometry(0.046, 16), new THREE.MeshBasicMaterial({ color: '#fff2c4' }), 0, 0, -0.142, 0, PI); }
  c.group.traverse((o) => { o.castShadow = false; });
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false })); blob.position.y = 0.02; c.group.add(blob);
  const mark = makeMark(); mark.sp.position.y = 1.72; c.group.add(mark.sp);
  c.rig = makeBend(c); c.head.parent.add(hx); c.rig.chest.add(torch); c.rig.refresh(); /* ⚠️ 모자·손전등을 옮긴 뒤에 refresh (먼저 하면 두 번 휘어 떨어짐) */ const mv = makeMover(c, torch), hat = new THREE.Group(); c.head.parent.add(hat); // 모자·얼굴은 머리를, 손전등은 가슴을 따라감 · hat = 뒤집어쓴 상자 자리
  let ph = 0;
  return { group: c.group, mark, hat, chest: c.rig.chest, torch, free: () => c.rig.dispose(), pose(g, now, dt, end) {
    const w = min(1, g.speed / 2), run = g.st === 'chase' ? 1 : 0; ph += dt * (g.speed ? 5 + g.speed * 1.7 : 0); c.group.position.set(g.x, H(g.x, g.z), g.z); c.group.rotation.y = g.yaw;
    b.position.y = w * abs(sin(ph)) * (0.06 + run * 0.05) + sin(now * 2.1) * 0.006; mv.to(guardPose(g, now, ph, end), dt, g.st === 'chase' || end || g.st === 'covered' ? 16 : 8);
  } };
}

/* 머리 위 '?'(아래부터 차오름) · '!' */
function makeMark() {
  const c = document.createElement('canvas'); c.width = 96; c.height = 128; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); sp.renderOrder = 23; sp.center.set(0.5, 0); sp.scale.set(0.48, 0.64, 1); sp.visible = false; let key = '';
  return { sp, set(sus, hot) {
    const on = hot || sus > 0.02, k = hot ? '!' : `?${Math.round(sus * 24)}`; sp.visible = on; if (!on || k === key) return; key = k;
    const g = c.getContext('2d'), ch = hot ? '!' : '?'; g.clearRect(0, 0, 96, 128); g.font = "900 118px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#1e182d'; g.strokeText(ch, 48, 68);
    g.fillStyle = hot ? '#ff4b42' : '#efe0c2'; g.fillText(ch, 48, 68); if (!hot) { g.save(); g.beginPath(); g.rect(0, 114 - 94 * sus, 96, 128); g.clip(); g.fillStyle = '#ff9a2e'; g.fillText(ch, 48, 68); g.restore(); } tex.needsUpdate = true;
  } };
}

/* (예전 모양, ?sight=old 비교용 — 지금은 sightLight.js) 바닥 부채꼴 빛 = 경비가 보는 곳(양옆 흐린 곳 = 옆눈, 등 뒤 작은 원 = 기척). 벽에 닿으면 거기서 끊김 */
const FRONT = 56, SIDE = 12, REAR = 20, RAYS = FRONT + 2 * SIDE + REAR + 3, ROWS = 9; // 앞 부채꼴 · 옆눈(흐림) 둘 · 등 뒤 기척 원 (구역 끝마다 줄을 하나씩 더 둬서 경계가 또렷)
export function makeFan() {
  const n = (RAYS + 1) * (ROWS + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 4), idx = [];
  for (let i = 0; i < RAYS; i++) for (let j = 0; j < ROWS; j++) { const a = i * (ROWS + 1) + j, b = a + ROWS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.frustumCulled = false; m.renderOrder = 4; m.userData.noBake = true;
  const calm = new THREE.Color('#ffb02e'), hot = new THREE.Color('#ff3b30'), c = new THREE.Color();
  return { mesh: m, update(g) {
    c.copy(calm).lerp(hot, g.st === 'chase' ? 1 : g.sus * 0.8); let p = 0, q = 0;
    const S = max(GUARD.side, g.half), zones = [[FRONT, g.half, -g.half, g.range, 0.66, 1], [SIDE, -g.half, -S, max(GUARD.back, g.range * GUARD.sideR), 0.34, 0], [REAR, -S, S - 2 * PI, GUARD.back, 0.6, 0], [SIDE, S - 2 * PI, g.half - 2 * PI, max(GUARD.back, g.range * GUARD.sideR), 0.34, 0]];
    for (const [N, a0, a1, R, A, E] of zones) for (let i = 0; i <= N; i++) {
      const a = g.yaw + a0 + ((a1 - a0) * i) / N, L = reach(g.near, [g.x, g.z], a, R, false, true), edge = E && (i === 0 || i === N) ? 1 : 0;
      for (let j = 0; j <= ROWS; j++) { const d = max(0.3, (L * j) / ROWS), x = g.x - sin(a) * d, z = g.z - cos(a) * d; pos[p++] = x; pos[p++] = H(x, z) + 0.05; pos[p++] = z; col[q++] = c.r; col[q++] = c.g; col[q++] = c.b; col[q++] = A * (1 - 0.48 * (d / g.range)) + edge * 0.25; }
    }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  } };
}

/* 👟 뛰는 소리: 발밑에서 퍼져 나가는 고리 (소리가 닿는 만큼) */
export function makeNoise() {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d8', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 5; let k = 9, R = GUARD.noise;
  return { mesh: m, ping([x, z], r) { k = 0; R = r; m.position.set(x, H(x, z) + 0.12, z); }, tick(dt, run, [x, z]) { let hit = false; k += dt / 0.55; if (k >= 1) { R = GUARD.noise; k = run ? 0 : 9; hit = run; if (run) m.position.set(x, H(x, z) + 0.12, z); } m.visible = k < 1; if (m.visible) { m.scale.setScalar(max(0.3, k * R)); m.material.opacity = 0.75 * (1 - k); } return hit; } };
}

/* 갈 곳: 바닥 고리 + 옅은 빛기둥 */
export function makeGoal() {
  const g = new THREE.Group(), m = (o) => new THREE.MeshBasicMaterial({ color: '#ffd48a', transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 48).rotateX(-PI / 2), m(0.9)); ring.position.y = 0.06; const tex = canvasTex(4, 128, (k, w, h) => { const q = k.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffff00'); q.addColorStop(1, '#ffffff'); k.fillStyle = q; k.fillRect(0, 0, w, h); });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 5, 40, 1, true).translate(0, 2.5, 0), m(0.3)); beam.material.map = tex; g.add(ring, beam); let near = 0;
  return { group: g, at([x, z]) { g.position.set(x, H(x, z), z); }, tick(now, close) { ring.scale.setScalar(1 + sin(now * 3) * 0.05); near += ((close ? 1 : 0) - near) * 0.12; beam.material.opacity = 0.3 - near * 0.22; } }; // 안에 서면 빛기둥만 옅어짐 (앞이 가리지 않게)
}
export const dispose = (g) => { g.removeFromParent(); g.traverse((o) => { if (o.material === boxMats || Array.isArray(o.material)) { o.geometry.dispose(); return; } o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); };
