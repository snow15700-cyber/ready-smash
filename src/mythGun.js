// 🤠 신화 시리즈 탁구채 2호: 리볼버 '선다운 .45' (docs/dev/paddle-myth.md 8장). 지금은 시안(/paddle-mock.html)에서만 씀 — 아직 아이템 아님
// 보기만 다름. 모델 원점 = 총구(공이 닿는 자리), 총열은 +z(몸 쪽)로 뻗고 손잡이를 쥠
//   userData: gripY·gripZ 손 자리 · slash 'gun'(motion/slash.js의 쏘는 동작) · pair(짝 시리즈) · hit(grade) 쏨 · setRally(n) · setEdge(a) 손가락에 걸고 돌리기 · tick(t)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';
import { keep, paint, toPose } from './mythPaddles.js';

const AT = [0, 0.15, -0.4], GY = -0.085, GZ = 0.39; // 어깨에서 본 총구 · 총구에서 본 손 자리
const GRIP = [0, AT[1] + GY, AT[2] + GZ], PIVOT = [0, -0.06, 0.325]; // 방아쇠울 = 손가락에 걸고 도는 축
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const STEEL = '#565c6b', DARK = '#23252e', BRASS = '#e0a440', WOOD = '#7c3a1b';
const T = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s));
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n);
const side = (pts, depth, bevel) => { // 옆모습(z, y)을 두께만큼 밀어낸 조각
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  return g.translate(0, 0, -depth / 2 + bevel).rotateY(-Math.PI / 2);
};
const flashTex = () => canvasTex(128, 128, (c, w) => { // 총구 불꽃: 길쭉한 여섯 갈래
  c.translate(w / 2, w / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, w / 2); g.addColorStop(0, '#fffdf0'); g.addColorStop(0.25, '#ffd870'); g.addColorStop(0.6, 'rgba(255,110,30,.5)'); g.addColorStop(1, 'rgba(255,60,10,0)'); c.fillStyle = g;
  for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-9, 0); c.lineTo(0, i % 2 ? -62 : -44); c.lineTo(9, 0); c.fill(); }
  c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill();
});

export function makeRevolver() {
  const g = new THREE.Group(), pivot = new THREE.Group(), gun = new THREE.Group(), U = g.userData;
  pivot.position.set(...PIVOT); gun.position.set(...PIVOT.map((v) => -v)); pivot.add(gun); g.add(pivot);
  const metal = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 75, specular: '#b9a890' }), hot = new THREE.MeshBasicMaterial({ color: BRASS });
  const mesh = (geo, m, p = gun) => { const o = new THREE.Mesh(geo, m); p.add(o); return o; };
  const X = Math.PI / 2;
  // 몸통(한 덩어리): 팔각 총열 · 아래 무게추 · 황동 총구와 가늠쇠 · 틀 · 방아쇠울 · 나무 손잡이
  mesh(mergeGeometries([
    paint(cyl(0.021, 0.023, 0.25, 8), STEEL, T(0, 0, 0.125, X, 0.39)), paint(cyl(0.027, 0.027, 0.022, 12), BRASS, T(0, 0, 0.011, X)), paint(cyl(0.013, 0.013, 0.004, 12), '#08080b', T(0, 0, -0.001, X)),
    paint(box(0.014, 0.012, 0.25), DARK, T(0, 0.025, 0.13)), paint(side([[0.012, 0.028], [0.04, 0.028], [0.034, 0.05], [0.022, 0.05]], 0.007, 0.001), BRASS, T(0, 0, 0)),
    paint(box(0.026, 0.024, 0.2), DARK, T(0, -0.031, 0.135)), paint(cyl(0.006, 0.006, 0.2, 8), STEEL, T(0, -0.047, 0.14, X)),
    paint(box(0.034, 0.078, 0.02), STEEL, T(0, -0.008, 0.247)), paint(box(0.03, 0.014, 0.1), STEEL, T(0, 0.033, 0.29)), paint(box(0.03, 0.014, 0.1), STEEL, T(0, -0.046, 0.29)),
    paint(side([[0.325, 0.038], [0.368, 0.03], [0.385, -0.005], [0.375, -0.06], [0.325, -0.056]], 0.036, 0.004), STEEL, T(0, 0, 0)),
    paint(new THREE.TorusGeometry(0.025, 0.0042, 6, 18), BRASS, T(...PIVOT, 0, X)), paint(box(0.006, 0.026, 0.006), DARK, T(0, -0.062, 0.333, 0.3)),
    paint(side([[0.347, -0.03], [0.386, -0.012], [0.402, -0.05], [0.428, -0.105], [0.446, -0.158], [0.395, -0.17], [0.374, -0.11], [0.358, -0.066]], 0.038, 0.007), WOOD, T(0, 0, 0)),
    paint(side([[0.447, -0.156], [0.45, -0.17], [0.396, -0.182], [0.394, -0.168]], 0.041, 0.004), BRASS, T(0, 0, 0)),
  ]), metal);
  // 탄창: 쏠 때마다 한 칸(60°) 돎
  const drum = mesh(mergeGeometries([paint(cyl(0.037, 0.037, 0.062, 18), DARK, T(0, 0, 0, X)), ...[0, 1, 2, 3, 4, 5].map((i) => paint(cyl(0.0085, 0.0085, 0.066, 8), BRASS, T(Math.cos(i * Math.PI / 3) * 0.024, Math.sin(i * Math.PI / 3) * 0.024, 0.001, X)))]), metal);
  drum.position.set(0, -0.007, 0.289);
  // 공이치기: 쏘면 탁 내려감
  const hammer = mesh(paint(side([[-0.008, -0.006], [0.008, -0.006], [0.018, 0.03], [0.034, 0.036], [0.03, 0.044], [0.006, 0.04]], 0.012, 0.002), BRASS, T(0, 0, 0)), metal); hammer.position.set(0, 0.026, 0.358);
  // 황동 무늬: 깨어나면 노을빛으로 달아오름 (총열 양옆 물결 + 틀의 해 무늬)
  const inlay = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) inlay.push(paint(box(0.002, 0.0035, 0.032), BRASS, T(s * 0.0212, 0.004 + (i % 2 ? 0.0035 : -0.0035), 0.045 + i * 0.028, i % 2 ? 0.24 : -0.24)));
    inlay.push(paint(cyl(0.0075, 0.0075, 0.003, 12), BRASS, T(s * 0.0186, -0.012, 0.35, 0, 0, X)));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; inlay.push(paint(box(0.003, 0.007, 0.0026), BRASS, T(s * 0.0186, -0.012 + Math.cos(a) * 0.0135, 0.35 + Math.sin(a) * 0.0135, a))); }
  }
  mesh(mergeGeometries(inlay), hot);
  const spr = (map, add) => { const o = keep(new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }))); o.visible = false; gun.add(o); return o; };
  const fire = spr(flashTex(), true), smoke = spr(fxTex('puff'), false), ember = spr(fxTex('glow'), true);
  fire.matrixWorldAutoUpdate = false; // 불꽃은 쏜 자리에 남음 (총이 튀어 올라도 안 따라감)
  const at = new THREE.Vector3(), one = new THREE.Quaternion(), sc = new THREE.Vector3();
  ember.material.color.set('#ff7a22');

  let want = 0, level = 0, last = 0, shotT = -9, shotK = 0, shot = 0, smokeT = -9, smokeK = 0, turn = 0, wakeT = -9, wakeNow = false, edgeAt = -999, was = 0;
  const cold = new THREE.Color(BRASS), glow = new THREE.Color('#ff6a1c').multiplyScalar(1.5);
  U.gripY = GRIP[1]; U.gripZ = GRIP[2]; U.slash = 'gun'; U.pair = 'western'; U.baked = true; // baked = 조각 합치기(charBake.js)에서 뺌: 탄창·공이치기가 따로 움직여서
  U.hit = (grade) => { shot = { perfect: 1, hard: 1, good: 0.7 }[grade] ?? 0; }; // 블록·BAD는 안 쏨 (총열로 막음)
  U.fire = (k = 1) => { shot = k; };
  U.puff = (k = 1) => { smokeT = last; smokeK = k; };
  U.setRally = (n) => { const w = n >= 20 ? 2 : n >= 10 ? 1 : 0; if (w > want) wakeNow = true; want = w; return wakeNow; };
  U.setEdge = (a) => { pivot.rotation.x = a; edgeAt = performance.now(); };
  U.tick = (t) => {
    const dt = Math.max(0, Math.min(0.1, t - last)); last = t;
    if (performance.now() - edgeAt > 60) { pivot.rotation.x = Math.atan2(Math.sin(pivot.rotation.x), Math.cos(pivot.rotation.x)) * Math.exp(-dt * 14); U.power = 0; }
    const pw = U.power || 0; if (pw >= 1 && was < 1) shot = Math.max(shot, pw); was = pw; // 팡!·스매시는 공이 떠날 때 한 번 더 크게
    if (shot) { shotT = smokeT = t; shotK = smokeK = shot; if (shot <= 1) turn++; shot = 0; gun.localToWorld(at.set(0, 0, -0.05)); }
    if (wakeNow) { wakeT = t; wakeNow = false; }
    level += (want - level) * (1 - Math.exp(-dt * 7));
    const a = Math.max(0, t - shotT), wk = t - wakeT < 1.2 ? Math.exp(-(t - wakeT) * 4) : 0, sm = (t - smokeT) / 0.7;
    drum.rotation.z += (turn * (Math.PI / 3) - drum.rotation.z) * (1 - Math.exp(-dt * 22));
    hammer.rotation.x = 0.55 * cl((a - 0.06) / 0.16); // 쏜 순간 앞으로, 금세 다시 젖혀짐
    hot.color.copy(cold).lerp(glow, cl(level * 0.5 * (0.88 + 0.12 * Math.sin(t * 7)) + wk + 0.5 * Math.exp(-a * 8) * shotK));
    fire.visible = a < 0.085 && shotK > 0; if (fire.visible) { const u = a / 0.085; fire.matrixWorld.compose(at, one, sc.setScalar((0.2 + 0.24 * shotK) * (0.7 + 0.5 * u))); fire.material.opacity = 1 - u * u; fire.material.rotation = turn * 1.3; }
    smoke.visible = sm > 0.03 && sm < 1; if (smoke.visible) { smoke.position.set(0, 0.03 + sm * 0.1, -0.05 - sm * 0.04); smoke.scale.setScalar(0.06 + sm * 0.2 * (0.6 + 0.4 * smokeK)); smoke.material.opacity = 0.5 * (1 - sm) * Math.min(1, sm * 8); smoke.material.rotation = sm; }
    ember.visible = level > 1.05 || wk > 0.05; if (ember.visible) { ember.position.z = -0.01; ember.scale.setScalar(0.11 + 0.03 * Math.sin(t * 17) * Math.sin(t * 7.3) + wk * 0.45); ember.material.opacity = Math.min(1, cl(level - 1) * 0.75 + wk); } // 20회: 총구에 불씨가 남음
  };
  return g;
}

// ── 쥐는 자세. H = 손 자리(가슴 기준 m), psi = 좌우(+ = 왼쪽), s = 총구 위아래(+ = 위), phi = 기울기 → 어깨 값
const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const mix = (a, b, k) => ({ H: a.H.map((x, i) => x + (b.H[i] - x) * k), psi: a.psi + (b.psi - a.psi) * k, s: a.s + (b.s - a.s) * k, phi: a.phi + (b.phi - a.phi) * k });
const P = (H, psi, s, phi = 0) => ({ H, psi, s, phi });
const arm = (k) => { q.setFromAxisAngle(AX[1], k.psi).multiply(q2.setFromAxisAngle(AX[2], k.phi)).multiply(q2.setFromAxisAngle(AX[0], k.s)); eu.setFromQuaternion(q, 'YXZ'); v.set(...GRIP).applyQuaternion(q); return { pos: [k.H[0] - v.x, k.H[1] - v.y, k.H[2] - v.z], rot: [eu.x, eu.y, eu.z] }; };
// 세상에서 본 방향(dir)을 겨누는 각도 (허리를 돌리거나 숙여도 총은 똑바로)
const aim = (c, H, dir) => { v.copy(dir).normalize().applyQuaternion(c.chest.getWorldQuaternion(q).invert()); return P(H, Math.atan2(-v.x, -v.z), Math.asin(Math.max(-1, Math.min(1, v.y)))); };
const keys = (list, t) => { for (let i = list.length - 1; i >= 0; i--) if (t >= list[i][0]) return list[i + 1] ? mix(list[i][1], list[i + 1][1], ss((t - list[i][0]) / (list[i + 1][0] - list[i][0]))) : list[i][1]; return list[0][1]; };
const TAU = Math.PI * 2, kick = (a, len = 0.3) => (a < 0 || a > len ? 0 : (1 - a / len) ** 2 * Math.min(1, a / 0.02 + 0.3)); // 반동
const HIP = P([0.02, 0.8, -0.34], 0.15, -0.85), TWIRL = P([0.36, 0.95, -0.28], 1.35, 0.1), BLOW = P([0.04, 0.83, -0.33], 0.08, 1.28), UP = P([0.34, 1, -0.16], 0.45, 1.05);
const dir = new THREE.Vector3();

// 🎬 컷신 '하이눈 매그넘'(motion/cutPose.js): 허리 앞에서 까딱까딱(옆에서 봐도 총이 보이게) → 종이 울리면 빙글 돌리며 뽑아 겨눔 → 탕! → 총구를 세움
export function gunCut(c, p, e, WT, f) {
  const u = c.paddleModel.userData, rest = c.hands.rest;
  let k;
  if (e < WT.bell) { k = { ...HIP, s: HIP.s + Math.sin(e * 18) * 0.09 * cl((e - WT.stage) / 0.1) }; u.setEdge(0); }
  else {
    const a = aim(c, [0.16, 1, -0.3], dir.set(0, 0, -f)), r = ss((e - WT.bell) / (WT.shot - 0.12 - WT.bell)), o = e - WT.shot;
    k = o < 0 ? mix(HIP, a, r) : mix({ ...a, s: a.s + 1.15 * kick(o, 0.4) * 1.2, H: [a.H[0], a.H[1] + 0.12 * kick(o, 0.4), a.H[2] + 0.14 * kick(o, 0.4)] }, UP, ss((o - 0.3) / 0.25));
    u.setEdge(o < 0 ? TAU * 2 * r : 0);
    if (o >= 0 && !c.gunShot) { c.gunShot = true; u.fire(1); }
  }
  if (e < WT.shot) c.gunShot = false;
  toPose(p, arm(k), null, rest, ss((e - 0.2) / 0.28));
}
export const GUN_POINT = 1.7;
export function gunPoint(c, p, e) { // 🏓 점수를 땄을 때 (1.7초): 손가락에 걸고 세 바퀴 → 총구를 입가로 '후~'(0.95초)
  const u = c.paddleModel.userData, k = keys([[0, UP], [0.14, TWIRL], [0.68, TWIRL], [0.9, BLOW], [1.45, BLOW], [1.7, UP]], e);
  u.setEdge(-TAU * 3 * (1 - (1 - cl((e - 0.08) / 0.74)) ** 1.6));
  if (e >= 0.95 && !c.gunPuff) { c.gunPuff = true; u.puff(1); } else if (e < 0.95) c.gunPuff = false;
  toPose(p, arm(k), null, c.hands.rest);
  return p;
}
// 🏆 승리 포즈 '하이눈 보안관'(mythicEmotes/western.js): 돌리기 → 후~ → 안 보고 등 뒤로 탕(2.40) → 어깨에 척
export function gunVictory(c, t) {
  const u = c.paddleModel.userData, end = ss((t - 3.1) / 0.5);
  let k = keys([[0, TWIRL], [1.25, TWIRL], [1.55, BLOW], [2.1, BLOW]], t);
  u.setEdge(t < 1.4 ? -TAU * 5 * (1 - (1 - cl((t - 0.05) / 1.25)) ** 1.3) : t > 3.1 ? -TAU * 2 * ss((t - 3.15) / 0.55) : 0);
  if (t > 2.1) {
    const b = aim(c, [0.4, 0.93, 0.02], dir.set(0.3, 0.14, -1)); if (b.psi > 0) b.psi -= TAU; // 바깥쪽으로 돌려 뒤를 겨눔
    const r = kick(t - 2.4, 0.5);
    k = mix(k, b, ss((t - 2.1) / 0.24)); k.s += 0.95 * r; k.H[1] += 0.07 * r;
    k = mix(k, { ...UP, H: [0.36, 0.98, -0.14] }, end);
  }
  if (t >= 2.4 && t < 2.6 && !c.gunShot) { c.gunShot = true; u.fire(1); } else if (t < 2.4) c.gunShot = false;
  if (t >= 1.5 && t < 2.2 && !c.gunPuff) { c.gunPuff = true; u.puff(1); } else if (t < 1.5) c.gunPuff = false;
  const a = arm(k); return { armPos: a.pos, armRot: a.rot };
}
