// ☄️ 신화 시리즈 탁구채 3호: 황금 장갑 (docs/dev/paddle-myth.md 10장). 지금은 시안(/paddle-mock.html)에서만 씀 — 아직 아이템 아님
// 보기만 다름. 모델 원점 = 손바닥 가운데(공이 닿는 자리), 손가락은 +y, 상대 쪽이 -z. 떠 있는 손(hands.js)은 손목 안에 들어감
//   userData: gripY·gripZ 손 자리 · slash 'glove'(motion/slash.js) · pair(짝 시리즈) · worn 손에 낀 것이라 승리 포즈에서 안 숨김(stage.js)
//     hit(grade) · setRally(n) · setEdge(a) 손가락 굽힘 0~1(안 부르면 저절로 편히) · orb(k, 높이) 손바닥 위의 별 · flare(k) 번쩍 · palmAt(out, 높이) 손바닥 앞의 세상 자리 · tick(t)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fxTex } from './fx.js';
import { canvasTex, shared } from './util.js';
import { keep, toPose } from './mythPaddles.js';
import { gloveModel } from './mythGloveModel.js';
import { armOf, key, mixKey } from './motion/slash.js';
import { loadGlove, playGlove } from './audio.js';

const AT = [0, 0.15, -0.4], GY = -0.118, GZ = 0.026; // 어깨에서 본 손바닥 · 손바닥에서 본 손(손목 속) 자리
const GRIP = [0, AT[1] + GY, AT[2] + GZ], EASY = 0.2; // EASY = 힘 뺀 손가락
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const VIOLET = new THREE.Color('#7f3dff'), EMBER = new THREE.Color('#ff9a3c'), GEM = new THREE.Color('#7a2cff');

let sealT, orbT, rockG;
// 별 방패 문양: 두 겹 고리 + 여덟 갈래 별 + 별자리 점
const sealTex = () => (sealT ||= shared(canvasTex(256, 256, (c) => {
  c.translate(128, 128); c.strokeStyle = c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 7;
  for (const [r, w] of [[116, 3.5], [104, 1.5], [62, 1.5]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
  c.lineWidth = 2; for (const s of [0, 1]) { c.beginPath(); for (let i = 0; i <= 4; i++) { const a = (i + s * 0.5) * Math.PI / 2; c.lineTo(Math.sin(a) * 104, Math.cos(a) * 104); } c.stroke(); }
  c.globalAlpha = 0.75; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 4 === 0 ? 58 : i % 4 === 2 ? 34 : 13; c.lineTo(Math.sin(a) * r, Math.cos(a) * r); } c.fill();
  c.globalAlpha = 1; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; c.beginPath(); c.arc(Math.sin(a) * 110, Math.cos(a) * 110, i % 3 ? 1.6 : 3.6, 0, 7); c.fill(); }
})));
const orbTex = () => (orbT ||= shared(canvasTex(128, 128, (c) => { // 손바닥 위의 작은 별
  c.translate(64, 64); const g = c.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, '#fff'); g.addColorStop(0.16, '#fff6dc'); g.addColorStop(0.27, 'rgba(255,190,90,.85)'); g.addColorStop(0.5, 'rgba(170,80,255,.4)'); g.addColorStop(1, 'rgba(120,40,255,0)'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128);
  c.fillStyle = 'rgba(255,246,224,.9)'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(-3.5, 0); c.lineTo(0, -60); c.lineTo(3.5, 0); c.fill(); }
})));
// 손목을 도는 작은 운석들 (한 덩어리)
const rocks = () => (rockG ||= shared(mergeGeometries(Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI * 2 + Math.sin(i * 5) * 0.25, r = 0.086 + 0.012 * Math.sin(i * 7.3), s = 0.008 + 0.005 * Math.abs(Math.sin(i * 3.1)), g = new THREE.DodecahedronGeometry(s, 0), c = new Float32Array(g.attributes.position.count * 3);
  for (let k = 0; k < c.length / 3; k++) { const hot = Math.floor(k / 9) % 3 === 0; c.set(hot ? [1, 0.34, 0.05] : [0.07, 0.03, 0.08], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.rotateX(i * 1.7).rotateZ(i).translate(Math.sin(a) * r, 0.012 * Math.sin(i * 2.4), Math.cos(a) * r);
}))));

export function makeGauntlet() {
  const g = new THREE.Group(), U = g.userData, { mesh, bend, uLine, uGem } = gloveModel(); g.add(mesh); // 모형은 mythGloveModel.js
  const add = (o, p) => { keep(o); o.visible = false; o.position.set(...p); g.add(o); return o; }, glowMat = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
  const seal = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(glowMat({ map: sealTex(), side: THREE.DoubleSide }))), [0, 0.01, -0.016]);
  const halo = add(new THREE.Sprite(new THREE.SpriteMaterial(glowMat({ map: fxTex('glow'), color: '#8d45ff' }))), [0, -0.01, 0.01]);
  const orb = add(new THREE.Sprite(new THREE.SpriteMaterial(glowMat({ map: orbTex() }))), [0, 0.02, -0.08]);
  const ring = add(new THREE.Mesh(rocks(), new THREE.MeshBasicMaterial({ vertexColors: true })), [0, -0.1, 0.026]);
  // 별빛 꼬리: 손바닥 아래 ~ 손가락 끝이 지나간 자리
  const TR = 12, PT = TR * 2 - 1, tp = new Float32Array(PT * 6), tc = new Float32Array(PT * 6), ti = [], LIFE = 0.16, hist = [], va = new THREE.Vector3(), vb = new THREE.Vector3();
  for (let i = 0; i < PT - 1; i++) { const q = i * 2; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setIndex(ti);
  const trail = add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial(glowMat({ vertexColors: true, side: THREE.DoubleSide }))), [0, 0, 0]); trail.frustumCulled = false; trail.matrixWorldAutoUpdate = false; // 점을 세상 기준으로 적음

  let want = 0, level = 0, last = 0, hitT = -9, hitK = 0, hitKind = '', hitNow = null, wakeT = -9, wakeNow = false, was = 0, curl = EASY, goal = EASY, edgeAt = -999, orbK = 0, orbZ = 0.08, orbAt = -999, flareT = -9, flareK = 0, flareNow = 0;
  loadGlove();
  U.gripY = GRIP[1]; U.gripZ = GRIP[2]; U.slash = 'glove'; U.pair = 'meteor'; U.worn = true; U.baked = true; // baked = 조각 합치기(charBake.js)에서 뺌: 이미 한 덩어리
  U.hit = (grade) => { hitNow = grade || 'good'; };
  U.setRally = (n) => { const w = n >= 20 ? 2 : n >= 10 ? 1 : 0; if (w > want) wakeNow = true; want = w; return wakeNow; };
  U.setEdge = (a) => { goal = a; edgeAt = performance.now(); };
  U.orb = (k, z = 0.08) => { orbK = k; orbZ = z; orbAt = performance.now(); };
  U.flare = (k = 1) => { flareNow = k; };
  U.palmAt = (out, z = 0.05) => g.localToWorld(out.set(0, 0.01, -z));
  const line = new THREE.Color();
  U.tick = (t) => {
    const dt = Math.max(0, Math.min(0.1, t - last)), ms = performance.now(); last = t;
    if (ms - edgeAt > 60) { goal = EASY + 0.03 * Math.sin(t * 1.7); U.power = 0; } // 연출이 끊겨도 편한 손으로
    if (ms - orbAt > 60) orbK = Math.max(0, orbK - dt * 6);
    curl += (goal - curl) * (1 - Math.exp(-dt * 34));
    const w = (i) => cl(curl + (curl > 0.03 && curl < 0.97 ? 0.035 * i * Math.min(1, curl * 4) * (1 - curl) : 0)); // 새끼손가락 쪽이 조금 더 감김
    bend([cl(curl * 1.05), w(0), w(0.6), w(1.3), w(2)]);
    const pw = U.power || 0; if (pw >= 1 && was < 1) hitNow = 'blast'; was = pw; // 팡!·스매시: 공이 떠날 때 손바닥에서 터짐
    if (hitNow) { hitT = t; hitKind = hitNow; hitK = { blast: 1.25, perfect: 1, hard: 1, good: 0.6, block: 0.9 }[hitNow] ?? 0.35; hitNow = null; }
    if (wakeNow) { wakeT = t; wakeNow = false; } if (flareNow) { flareT = t; flareK = flareNow; flareNow = 0; }
    level += (want - level) * (1 - Math.exp(-dt * 7));
    const a = Math.max(0, t - hitT), hk = hitK * Math.exp(-a * 9), wk = t - wakeT < 1.4 ? Math.exp(-(t - wakeT) * 3.4) : 0, fk = flareK * Math.exp(-Math.max(0, t - flareT) * 6), hot = cl(level - 1);
    const beat = 0.84 + 0.16 * Math.sin(t * 5.2);
    uLine.value.copy(line.copy(VIOLET).lerp(EMBER, hot * 0.75)).multiplyScalar(0.04 + cl(level) * 1.5 * beat + hot * 0.5 + hk * 0.9 + wk * 1.8 + fk * 1.4); // 10회: 별자리 선이 켜짐 · 20회: 달아오른 별빛
    uGem.value.copy(GEM).multiplyScalar(0.3 + cl(level) * 0.45 * beat + hot * 0.5 + hk * 0.9 + wk * 1.6 + fk * 1.6 + orbK * 0.5);
    const hl = cl(level) * 0.2 * beat + hot * 0.16 * beat + hk * 0.1 + wk * 0.5 + fk * 0.55; halo.visible = hl > 0.03; if (halo.visible) { halo.material.opacity = Math.min(0.7, hl); halo.scale.setScalar(0.33 + 0.04 * hot + 0.2 * wk + 0.25 * fk); }
    // 손바닥의 별 문양: 막을 때는 방패처럼 크게, 칠 때는 퍼지며 사라짐
    const len = hitKind === 'block' ? 0.42 : hitKind === 'blast' ? 0.34 : 0.2, u = a / len; seal.visible = u < 1 && hitK > 0.3;
    if (seal.visible) { const k = 1 - (1 - u) ** 3; seal.scale.setScalar(hitKind === 'block' ? 0.3 * Math.min(1, u * 6) + 0.03 * u : hitKind === 'blast' ? 0.14 + 0.22 * k : 0.1 + 0.1 * k); seal.material.opacity = (hitKind === 'block' ? 0.8 : 0.7) * (1 - u * u) * Math.min(1, hitK); seal.material.color.copy(line).lerp(EMBER, hitKind === 'blast' ? 0.35 : 0).multiplyScalar(1.25); seal.rotation.z = a * (hitKind === 'block' ? 0.9 : 2.5); }
    orb.visible = orbK > 0.02; if (orb.visible) { orb.position.z = -orbZ; orb.scale.setScalar(0.17 * orbK * (1 + 0.07 * Math.sin(t * 21))); orb.material.rotation = t * 1.3; }
    const rk = Math.max(hot, wk * (want > 1 ? 1 : 0)); ring.visible = rk > 0.03; if (ring.visible) { ring.rotation.set(0.24, t * 1.5, 0.1); ring.scale.setScalar(0.4 + 0.6 * rk + 0.35 * hk); }
    // 꼬리: 빠르게 휘두를 때만
    const A = g.localToWorld(va.set(0, -0.03, 0.02)), B = g.localToWorld(vb.set(0, 0.115, 0.01)); if (hist[0] && (hist[0].b.distanceTo(B) > 1.2 || t < hist[0].t)) hist.length = 0;
    if (!hist[0] || t > hist[0].t) { const o = hist.length >= TR ? hist.pop() : { a: new THREE.Vector3(), b: new THREE.Vector3() }, l = hist[0]; o.v = l && dt > 0 ? B.distanceTo(l.b) / dt : 0; o.t = t; o.a.copy(A); o.b.copy(B); o.w = ms - edgeAt > 60 ? 0.3 : pw; hist.unshift(o); }
    while (hist.length && t - hist[hist.length - 1].t > LIFE) hist.pop();
    let show = 0; const h = (i) => hist[Math.max(0, Math.min(hist.length - 1, i))], mid = (p, q, r, s) => (9 * (q + r) - p - s) / 16;
    if (hist.length > 1) for (let i = 0; i < PT; i++) {
      const j = i >> 1, odd = i & 1, p = h(j), n = h(j + 1), tt = odd ? (p.t + n.t) / 2 : p.t;
      for (let k = 0; k < 3; k++) { const x = 'xyz'[k]; tp[i * 6 + k] = odd ? mid(h(j - 1).a[x], p.a[x], n.a[x], h(j + 2).a[x]) : p.a[x]; tp[i * 6 + 3 + k] = odd ? mid(h(j - 1).b[x], p.b[x], n.b[x], h(j + 2).b[x]) : p.b[x]; }
      const e = j < hist.length - odd ? cl((p.v - 1.8) / 4.5) * Math.max(0, 1 - (t - tt) / LIFE) * Math.min(1, (0.42 + 0.16 * level) * p.w) : 0; show = Math.max(show, e);
      tc[i * 6] = line.r * e * 0.12; tc[i * 6 + 1] = line.g * e * 0.12; tc[i * 6 + 2] = line.b * e * 0.12; const q = e * e * 0.25; tc[i * 6 + 3] = line.r * e + q; tc[i * 6 + 4] = line.g * e + q; tc[i * 6 + 5] = line.b * e + q;
    }
    trail.visible = show > 0.02; if (trail.visible) tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
  };
  return g;
}

// ── 자세. key(손목 자리, 좌우 psi, 손바닥 위아래 s, 손가락 굽힘, 옆으로 눕힘 phi)
const q = new THREE.Quaternion(), v = new THREE.Vector3(), dir = new THREE.Vector3(), add3 = (a, b) => a.map((x, i) => x + b[i]);
const aim = (c, H, d, ed) => { v.copy(d).normalize().applyQuaternion(c.chest.getWorldQuaternion(q).invert()); return key(H, Math.atan2(-v.x, -v.z), Math.asin(Math.max(-1, Math.min(1, v.y))), ed); }; // 손바닥이 세상의 그 방향을 보게
const keys = (list, t) => { for (let i = list.length - 1; i >= 0; i--) if (t >= list[i][0]) return list[i + 1] ? mixKey(list[i][1], list[i + 1][1], (list[i + 1][2] || ss)(cl((t - list[i][0]) / (list[i + 1][0] - list[i][0])))) : list[i][1]; return list[0][1]; };
const quick = (x) => 1 - (1 - x) ** 3;
const PALM = key([0.33, 0.8, -0.34], -1.3, 1.42, 0.16), CRUSH = key([0.31, 0.84, -0.34], -1.3, 1.3, 1), FIST = key([0.3, 0.86, -0.34], -2.75, 0.12, 1), SIDE = key([0.34, 0.7, -0.2], 0.2, -0.3, 0.3);

// 🎬 컷신 '별의 심판'(motion/cutPose.js): 행성을 향해 손바닥을 펴 붙잡음(광선은 이 손바닥에서, smashCutMeteor.js) → 금이 갈수록 손가락이 오므라듦 → 꽉 쥐자 산산조각 → 머리 뒤로 끌어와 → 손바닥으로 내리꽂음 → 주먹
export function gloveCut(c, p, e, WT, cut) {
  const u = c.paddleModel.userData, rest = c.hands.rest, sh = 0.012 * cl((e - WT.beam) / 0.3) * (e < WT.shatter ? 1 : 0), H = [0.3 + Math.sin(e * 51) * sh, 1.2 + Math.sin(e * 43) * sh, -0.24];
  dir.set(-cut.sx * 0.9 - cut.sx * 0.14, 2.4, -cut.f * 3.85); // 손 → 행성
  const grab = (ed) => aim(c, H, dir, ed), low = key([0.24, 0.8, -0.42], 0.5, 0.45, 0.25), back = key([0.5, 1.3, -0.34], 0, 0.8, 0.3), slam = key([0.14, 0.9, -0.42], 0, -0.35, 0), down = key([0.1, 0.74, -0.42], 0.1, -1.25, 0);
  const k = e < WT.beam ? mixKey(low, grab(0), quick(cl((e - WT.stage + 0.06) / (WT.beam - WT.stage + 0.06))))
    : e < WT.shatter ? grab(0.5 * ss((e - WT.beam) / (WT.shatter - WT.beam - 0.05)))
      : e < WT.shatter + 0.2 ? grab(1)
        : e < WT.throwAt ? mixKey(grab(1), back, ss((e - WT.shatter - 0.2) / (WT.throwAt - WT.shatter - 0.24)))
          : e < WT.hit ? mixKey(back, slam, cl((e - WT.throwAt) / (WT.hit - WT.throwAt)) ** 2)
            : keys([[WT.hit, slam], [WT.hit + 0.12, down, quick], [WT.hit + 0.28, down], [WT.hit + 0.42, key([0.22, 0.86, -0.36], 0.25, -0.1, 1)]], e);
  u.setEdge(k.ed);
  if (e < WT.beam) c.gvStep = 0;
  if (e >= WT.shatter - 0.03 && c.gvStep === 0) { c.gvStep = 1; u.flare(1.3); playGlove('grip', null, 1.2); }
  if (e >= WT.hit && c.gvStep === 1) { c.gvStep = 2; u.flare(1.4); u.hit('blast'); playGlove('big', null, 1.1); }
  toPose(p, armOf(k, GRIP), null, rest, ss((e - 0.2) / 0.24));
}
export const GLOVE_POINT = 1.8, GLOVE_CRUSH = 0.95;
// 🏓 점수를 땄을 때 (1.8초): 손바닥 위에 작은 별을 띄웠다가 → 꽉 쥐어 꺼뜨림 '철컥'(0.95초) → 주먹을 세워 손등의 별을 보여 줌
export function glovePoint(c, p, e) {
  const u = c.paddleModel.userData, k = keys([[0, SIDE], [0.28, PALM], [0.84, { ...PALM, H: add3(PALM.H, [0, 0.02, 0]) }], [GLOVE_CRUSH, CRUSH, quick], [1.1, CRUSH], [1.36, FIST], [1.8, FIST]], e);
  u.setEdge(k.ed);
  if (e < GLOVE_CRUSH + 0.02) { c.gvCrush = false; u.orb(ss((e - 0.2) / 0.3) * (1 - 0.6 * cl((e - 0.86) / 0.1)), 0.095 - 0.05 * cl((e - 0.84) / 0.11)); } else { u.orb(0); if (!c.gvCrush) { c.gvCrush = true; u.flare(1.5); } }
  toPose(p, armOf(k, GRIP), null, c.hands.rest);
  return p;
}
// 🏆 승리 포즈 '별의 심판 : 낙하 후'(mythicEmotes/meteor.js): 주먹으로 내리찍으며 착지(1.60) → 어깨를 터는 동안 허리춤 → 떠돌던 운석을 손바닥 위로 불러들임 → 꽉 쥐어 부숨(CRUSH_T) → 주먹을 세움
//   몸 자세를 정한 다음에 부름(바닥 자리를 몸에서 거꾸로 계산). 돌려줌 = { palm 운석이 떠 있을 자리, call 불러들인 정도 0~1, crush 부서짐 }
export const CRUSH_T = 4.95;
const palm = new THREE.Vector3();
export function gloveVictory(c, t) {
  const u = c.paddleModel.userData; c.group.updateMatrixWorld(true);
  const ground = v.set(-0.32, 0.17, 0.3); c.chest.worldToLocal(ground); const G = key(ground.toArray(), 0, 0, 1); // 카메라 쪽 바닥
  q.copy(c.chest.getWorldQuaternion(q)).invert(); // 주먹 등뼈(손가락 마디)가 바닥을 보게: +y → 아래
  dir.set(0, -1, 0).applyQuaternion(q); G.s = -Math.acos(Math.max(-1, Math.min(1, dir.y))); G.psi = Math.atan2(-dir.x, -dir.z); G.s = -Math.abs(G.s);
  const up = key([0.4, 0.98, -0.2], 0.1, 0.25, 1), hip = key([0.34, 0.62, -0.18], 0.35, -0.2, 0.7), lift = key([0.44, 0.84, -0.34], -1.1, 1.4, 0.14), end = key([0.37, 0.92, -0.34], -2.85, 0.1, 1);
  const k = keys([[0, up], [1.4, { ...up, H: [0.38, 1.2, -0.12] }], [1.58, G, (x) => x * x], [2.02, G], [2.4, hip], [3.0, hip], [3.45, lift], [CRUSH_T - 0.1, { ...lift, H: add3(lift.H, [0, 0.03, 0]) }], [CRUSH_T, { ...lift, s: 1.3, ed: 1 }, quick], [CRUSH_T + 0.16, { ...lift, s: 1.3, ed: 1 }], [CRUSH_T + 0.5, end]], t);
  if (t > 3.45 && t < CRUSH_T - 0.1) k.ed = 0.14 + 0.05 * Math.sin(t * 3.1);
  const a = armOf(k, GRIP), r = c.arm.rotation; r.order = 'YXZ'; r.set(...a.rot); c.arm.position.set(...a.pos); u.setEdge(k.ed);
  if (t < 1.5) c.gvStep = 0;
  if (t >= 1.58 && c.gvStep === 0) { c.gvStep = 1; u.flare(1.6); playGlove('big'); }
  if (t >= CRUSH_T && c.gvStep === 1) { c.gvStep = 2; u.flare(1.8); playGlove('grip', null, 1.3); }
  c.arm.updateMatrixWorld(true); u.palmAt(palm, 0.17);
  return { palm, call: ss((t - 2.75) / 0.8), crush: cl((t - CRUSH_T + 0.03) / 0.1) };
}
