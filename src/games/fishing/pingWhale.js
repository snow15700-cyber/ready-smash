// 🐋 핑퐁 고래 (신화 낚싯대 rod_whale): 손잡이 둘레를 도는 작은 고래 + 잡는 순간 솟구치는 물빛 큰 고래 — 그림 docs/dev/ref/fish/3-rod-whale · 4-whale-catch
import * as THREE from 'three';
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
  for (const [x, a] of DOTS) { const [r, cy] = surf(x); solid.push([at(ball(water ? 0.024 : 0.03, 10, 8), x, cy + Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97), C.dot, { smooth: 1, rough: 0.4, glow: 0.25 }]); }
  for (const s of [-1, 1]) {
    const [r, cy] = surf(0.3);
    solid.push([at(ball(0.02, 10, 8), 0.3, cy + 0.01, s * r * 0.99), 0x16202e, { smooth: 1, rough: 0.2 }], [at(ball(0.007, 6, 6), 0.308, cy + 0.02, s * (r * 0.99 + 0.017)), 0xffffff, { glow: 1 }]);
    solid.push([tube([[0.5, 0.0, s * 0.015], [0.47, -0.022, s * 0.102], [0.4, -0.045, s * 0.165], [0.33, -0.05, s * 0.188], [0.285, -0.03, s * 0.197]], 0.0055, { sides: 4 }), water ? 0x1a5f96 : 0x59616e]); // 입
    for (let i = 0; i < 4; i++) { const a = -0.35 - i * 0.3; body.push([tube([0.42, 0.3, 0.16, 0.02].map((x) => { const [q, y] = surf(x); return [x, y + Math.sin(a) * q * 0.93, s * Math.cos(a) * q * 1.03]; }), 0.005, { sides: 4 }), C.groove]); } // 배 주름
  }
  const mk = (list) => { const m = buildSolid(list); if (water) { m.material.transparent = true; m.material.opacity = 0.72; m.material.depthWrite = true; } m.castShadow = !water; return m; };
  g.add(mk(body)); const hard = buildSolid(solid); hard.castShadow = false; g.add(hard);
  // 꼬리 두 갈래 (위아래로 침)
  const tail = new THREE.Group(); tail.position.set(-0.49, 0.2, 0);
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
    tail.rotation.z = Math.sin(t * 4 * k) * 0.3; g.children[0].rotation.z = Math.sin(t * 4 * k - 1) * 0.02;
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

// ── 잡는 순간: 물빛 큰 고래가 물고기를 등으로 받쳐 올림. 물고기 움직임·길이는 그대로 두고 고래가 따라감(보기만)
//   fx.start(size) → 매 프레임 fx.tick(t, dt, k 0~1(떠오르는 정도), 물고기 자리, 앞쪽 각) · 끝나면 스스로 물속으로
export function makeWhaleCatch(scene) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const whale = makeWhale({ water: true }); g.add(whale);
  const ring = new THREE.Mesh(ringRibbon(), waterMat(0x9aeefa, 0.5)); g.add(ring);
  const glow = glowSprite(0x7fe0ff, 5); glow.material.opacity = 0.35; g.add(glow);
  const sp = motes(46, { tex: SPR.star, size: 0.2, born: (o) => { o.life = 0; o.k = 0; }, move: (o, dt) => { if (o.life <= 0) { o.k = 0; return true; } o.life -= dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vy -= dt * 3; o.k = Math.min(1, o.life * 1.8); return true; } });
  g.add(sp);
  const S = { on: false, t: 0, size: 3, sank: 0 };
  return {
    group: g,
    start(size = 3) { Object.assign(S, { on: true, t: 0, size, sank: 0 }); g.visible = true; for (const o of sp.userData.list) { const a = Math.random() * 6.28, q = 1 + Math.random() * 2; Object.assign(o, { x: Math.cos(a) * 0.6, y: -0.3, z: Math.sin(a) * 0.6, vx: Math.cos(a) * q, vy: 1.5 + Math.random() * 3, vz: Math.sin(a) * q, life: 0.9 + Math.random() * 1.1, c: Math.random() < 0.5 ? [1, 0.85, 0.4] : Math.random() < 0.5 ? [1, 0.45, 0.5] : [0.75, 0.97, 1] }); } },
    stop() { S.on = false; g.visible = false; },
    get on() { return S.on; },
    tick(t, dt, k, fish, seaY, yaw = 0, topY = 1e9) { // topY = 화면에 보이는 높이까지만 (물고기가 더 높이 뜨면 아래에서 기다렸다 받음)
      if (!S.on) return;
      S.t += dt;
      if (k >= 1) S.sank += dt; // 물고기를 넘겨주고 물속으로
      const down = ss(clamp(S.sank / 0.7, 0, 1)), L = S.size;
      g.position.set(fish.x, lerp(Math.min(fish.y - 0.18 * L, topY), seaY - L * 0.9, down), fish.z);
      g.rotation.set(0, yaw, 0);
      whale.scale.setScalar(L * lerp(0.55, 1, ss(clamp(S.t / 0.25, 0, 1))));
      whale.rotation.z = lerp(0.85, 0.25, ss(clamp(k, 0, 1))) - down * 1.5;
      whale.userData.tick(t, 1.6);
      ring.scale.setScalar(L * 0.6 * lerp(0.4, 1, ss(clamp(k * 1.4, 0, 1)))); ring.rotation.set(0.25, t * 2.6, 0.12); ring.material.opacity = 0.5 * (1 - down);
      glow.scale.setScalar(L * 1.9); glow.material.opacity = 0.35 * (1 - down);
      sp.userData.tick(t, dt);
      if (S.sank > 0.75) { S.on = false; g.visible = false; }
    },
  };
}
function ringRibbon(n = 48) {
  const pts = [], rad = []; for (let i = 0; i <= n; i++) { const k = i / n, a = k * Math.PI * 1.75; pts.push([Math.cos(a), Math.sin(a * 2) * 0.12, Math.sin(a)]); rad.push(0.12 * Math.sin(Math.PI * clamp(k, 0.02, 0.98)) ** 0.6); }
  return tube(pts, rad, { sides: 5, flat: 0.25, ref: [0, 1, 0] });
}
