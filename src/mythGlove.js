// ☄️ 신화 시리즈 탁구채 3호: 황금 장갑 (docs/dev/paddle-myth.md 10장). 지금은 시안(/paddle-mock.html)에서만 씀 — 아직 아이템 아님
// 보기만 다름. 늘 주먹을 쥐고 주먹으로 침. 모델 원점 = 주먹 앞(너클, 공이 닿는 자리), 주먹이 나가는 쪽 = +y, 손등 = +z. 떠 있는 손(hands.js)은 손목 안에 들어감
//   userData: gripY·gripZ 손 자리 · slash 'glove'(motion/slash.js) · pair(짝 시리즈) · worn 손에 낀 것이라 승리 포즈에서 안 숨김(stage.js)
//     hit(grade) · setRally(n) · setEdge(a) 손가락 굽힘 0~1(안 부르면 주먹) · flare(k) 번쩍 · fistAt(out, 거리) 주먹 앞의 세상 자리 · tick(t)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fxTex } from './fx.js';
import { canvasTex, shared } from './util.js';
import { keep, toPose } from './mythPaddles.js';
import { gloveModel } from './mythGloveModel.js';
import { armOf, key, mixKey } from './motion/slash.js';
import { gloveRally, loadGlove, playGlove, playGloveLaser } from './audio.js';

const KY = 0.066, KZ = 0.008; // 손바닥 가운데(모형 원점)에서 본 너클 자리
const AT = [0, 0.15, -0.4], GY = -0.1 - KY, GZ = 0.026 - KZ; // 어깨에서 본 너클 · 너클에서 본 손(손목 속) 자리
const GRIP = [0, AT[1] + GY, AT[2] + GZ], EASY = 0.94; // EASY = 힘 뺀 주먹
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const VIOLET = new THREE.Color('#7f3dff'), EMBER = new THREE.Color('#ff9a3c'), GEM = new THREE.Color('#7a2cff'), GLOW = new THREE.Color('#8a3dff'); // GLOW 것들은 보통 섞기: 밝은 바닥에서도 분홍이 아니라 보라로

let sealT, rockG;
// 별 방패 문양: 두 겹 고리 + 여덟 갈래 별 + 별자리 점
const sealTex = () => (sealT ||= shared(canvasTex(256, 256, (c) => {
  c.translate(128, 128); c.strokeStyle = c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 7;
  for (const [r, w] of [[116, 3.5], [104, 1.5], [62, 1.5]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
  c.lineWidth = 2; for (const s of [0, 1]) { c.beginPath(); for (let i = 0; i <= 4; i++) { const a = (i + s * 0.5) * Math.PI / 2; c.lineTo(Math.sin(a) * 104, Math.cos(a) * 104); } c.stroke(); }
  c.globalAlpha = 0.75; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 4 === 0 ? 58 : i % 4 === 2 ? 34 : 13; c.lineTo(Math.sin(a) * r, Math.cos(a) * r); } c.fill();
  c.globalAlpha = 1; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; c.beginPath(); c.arc(Math.sin(a) * 110, Math.cos(a) * 110, i % 3 ? 1.6 : 3.6, 0, 7); c.fill(); }
})));
// 손목을 도는 작은 운석들 (한 덩어리)
const rocks = () => (rockG ||= shared(mergeGeometries(Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI * 2 + Math.sin(i * 5) * 0.25, r = 0.086 + 0.012 * Math.sin(i * 7.3), s = 0.008 + 0.005 * Math.abs(Math.sin(i * 3.1)), g = new THREE.DodecahedronGeometry(s, 0), c = new Float32Array(g.attributes.position.count * 3);
  for (let k = 0; k < c.length / 3; k++) { const hot = Math.floor(k / 9) % 3 === 0; c.set(hot ? [1, 0.34, 0.05] : [0.07, 0.03, 0.08], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.rotateX(i * 1.7).rotateZ(i).translate(Math.sin(a) * r, 0.012 * Math.sin(i * 2.4), Math.cos(a) * r);
}))));

export function makeGauntlet() {
  const root = new THREE.Group(), g = new THREE.Group(), U = root.userData, { mesh, bend, uLine, uGem } = gloveModel(); root.add(g); g.position.set(0, -KY, -KZ); g.add(mesh); // 모형은 mythGloveModel.js
  const add = (o, p) => { keep(o); o.visible = false; o.position.set(...p); g.add(o); return o; }, glowMat = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
  const seal = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(glowMat({ map: sealTex(), side: THREE.DoubleSide, blending: THREE.NormalBlending }))), [0, 0.01, -0.016]);
  const halo = add(new THREE.Sprite(new THREE.SpriteMaterial(glowMat({ map: fxTex('glow'), color: '#7a2bff', blending: THREE.NormalBlending }))), [0, -0.01, 0.01]);
  const ring = add(new THREE.Mesh(rocks(), new THREE.MeshBasicMaterial({ vertexColors: true })), [0, -0.1, 0.026]);
  // 별빛 꼬리: 주먹의 양옆이 지나간 자리
  const TR = 12, PT = TR * 2 - 1, tp = new Float32Array(PT * 6), tc = new Float32Array(PT * 8), ti = [], LIFE = 0.16, hist = [], va = new THREE.Vector3(), vb = new THREE.Vector3();
  for (let i = 0; i < PT - 1; i++) { const q = i * 2; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 4)); tg.setIndex(ti);
  const trail = add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial(glowMat({ vertexColors: true, side: THREE.DoubleSide, blending: THREE.NormalBlending }))), [0, 0, 0]); trail.frustumCulled = false; trail.matrixWorldAutoUpdate = false; // 점을 세상 기준으로 적음

  let want = 0, level = 0, last = 0, hitT = -9, hitK = 0, hitKind = '', hitNow = null, wakeT = -9, wakeNow = false, was = 0, curl = EASY, goal = EASY, edgeAt = -999, flareT = -9, flareK = 0, flareNow = 0;
  loadGlove();
  U.gripY = GRIP[1]; U.gripZ = GRIP[2]; U.slash = 'glove'; U.pair = 'meteor'; U.worn = true; U.baked = true; // baked = 조각 합치기(charBake.js)에서 뺌: 이미 한 덩어리
  U.hit = (grade) => { hitNow = grade || 'good'; };
  U.setRally = (n) => { const w = n >= 20 ? 2 : n >= 10 ? 1 : 0; if (w > want) wakeNow = true; want = w; gloveRally(w); return wakeNow; };
  U.setEdge = (a) => { U.edge = a; goal = a; edgeAt = performance.now(); };
  U.flare = (k = 1) => { flareNow = k; };
  U.fistAt = (out, d = 0.05) => root.localToWorld(out.set(0, d, 0));
  const line = new THREE.Color();
  U.tick = (t) => {
    const dt = Math.max(0, Math.min(0.1, t - last)), ms = performance.now(); last = t;
    if (ms - edgeAt > 60) { goal = EASY + 0.03 * Math.sin(t * 1.7); U.power = 0; } // 연출이 끊겨도 주먹으로
    curl += (goal - curl) * (1 - Math.exp(-dt * 34));
    const w = (i) => cl(curl + (curl > 0.03 && curl < 0.97 ? 0.035 * i * Math.min(1, curl * 4) * (1 - curl) : 0)); // 새끼손가락 쪽이 조금 더 감김
    bend([cl(curl * 1.05), w(0), w(0.6), w(1.3), w(2)]);
    const pw = U.power || 0; if (pw >= 1 && was < 1) hitNow = 'blast'; was = pw; // 팡!·스매시: 공이 떠날 때 주먹에서 터짐
    if (hitNow) { hitT = t; hitKind = hitNow; hitK = { blast: 1.25, perfect: 1, hard: 1, good: 0.6, block: 0.9 }[hitNow] ?? 0.35; hitNow = null; }
    if (wakeNow) { wakeT = t; wakeNow = false; } if (flareNow) { flareT = t; flareK = flareNow; flareNow = 0; }
    level += (want - level) * (1 - Math.exp(-dt * 7));
    const a = Math.max(0, t - hitT), guard = hitKind === 'block', bk = guard ? Math.min(1, a / 0.05) * (1 - ss((a - 0.34) / 0.3)) : 0, hk = Math.max(bk * 1.3, hitK * Math.exp(-a * 9)),  wk = t - wakeT < 1.4 ? Math.exp(-(t - wakeT) * 3.4) : 0, fk = flareK * Math.exp(-Math.max(0, t - flareT) * 6), hot = cl(level - 1);
    const beat = 0.84 + 0.16 * Math.sin(t * 5.2);
    uLine.value.copy(line.copy(VIOLET).lerp(EMBER, hot * 0.75 * (1 - bk))).multiplyScalar(0.04 + cl(level) * 1.5 * beat + hot * 0.5 + hk * 0.9 + wk * 1.8 + fk * 1.4); // 10회: 별자리 선이 켜짐 · 20회: 달아오른 별빛
    uGem.value.copy(GEM).multiplyScalar(0.3 + cl(level) * 0.45 * beat + hot * 0.5 + hk * 0.9 + wk * 1.6 + fk * 1.6 + bk * 0.8);
    const hl = cl(level) * 0.2 * beat + hot * 0.16 * beat + hk * 0.16 + bk * 0.42 + wk * 0.5 + fk * 0.55; halo.visible = hl > 0.03; if (halo.visible) { halo.material.opacity = Math.min(0.7, hl); halo.scale.setScalar(0.33 + 0.04 * hot + 0.2 * wk + 0.25 * fk + 0.17 * bk); }
    // 별 문양: 막을 때는 손등 앞에 보랏빛 방패로 크게, 칠 때는 주먹 앞에서 퍼지며 사라짐
    const len = guard ? 0.6 : hitKind === 'blast' ? 0.34 : 0.2, u = a / len; seal.visible = u < 1 && hitK > 0.3;
    if (seal.visible) {
      const k = 1 - (1 - u) ** 3, spin = a * (guard ? 0.9 : 2.5); if (guard) { seal.position.set(0, -0.005, 0.085); seal.rotation.set(0, 0, spin); } else { seal.position.set(0, KY + 0.012 + 0.05 * k, KZ); seal.rotation.set(-Math.PI / 2, 0, spin); }
      seal.scale.setScalar(guard ? 0.34 * Math.min(1, u * 9) + 0.04 * u : hitKind === 'blast' ? 0.14 + 0.26 * k : 0.1 + 0.1 * k); seal.material.opacity = (guard ? 1 : 0.75) * (1 - u * u) * Math.min(1, hitK); seal.material.color.copy(GLOW).lerp(EMBER, guard ? 0 : hot * 0.5);
    }
    const rk = Math.max(hot, wk * (want > 1 ? 1 : 0)); ring.visible = rk > 0.03; if (ring.visible) { ring.rotation.set(0.24, t * 1.5, 0.1); ring.scale.setScalar(0.4 + 0.6 * rk + 0.35 * hk); }
    // 꼬리: 빠르게 휘두를 때만
    const A = root.localToWorld(va.set(-0.05, -0.012, 0)), B = root.localToWorld(vb.set(0.05, -0.012, 0)); if (hist[0] && (hist[0].b.distanceTo(B) > 1.2 || t < hist[0].t)) hist.length = 0;
    if (!hist[0] || t > hist[0].t) { const o = hist.length >= TR ? hist.pop() : { a: new THREE.Vector3(), b: new THREE.Vector3() }, l = hist[0]; o.v = l && dt > 0 ? B.distanceTo(l.b) / dt : 0; o.t = t; o.a.copy(A); o.b.copy(B); o.w = ms - edgeAt > 60 ? 0.3 : pw; hist.unshift(o); }
    while (hist.length && t - hist[hist.length - 1].t > LIFE) hist.pop();
    let show = 0; const h = (i) => hist[Math.max(0, Math.min(hist.length - 1, i))], mid = (p, q, r, s) => (9 * (q + r) - p - s) / 16;
    if (hist.length > 1) for (let i = 0; i < PT; i++) {
      const j = i >> 1, odd = i & 1, p = h(j), n = h(j + 1), tt = odd ? (p.t + n.t) / 2 : p.t;
      for (let k = 0; k < 3; k++) { const x = 'xyz'[k]; tp[i * 6 + k] = odd ? mid(h(j - 1).a[x], p.a[x], n.a[x], h(j + 2).a[x]) : p.a[x]; tp[i * 6 + 3 + k] = odd ? mid(h(j - 1).b[x], p.b[x], n.b[x], h(j + 2).b[x]) : p.b[x]; }
      const e = j < hist.length - odd ? cl((p.v - 1.8) / 4.5) * Math.max(0, 1 - (t - tt) / LIFE) * Math.min(1, (0.42 + 0.16 * level) * p.w) : 0; show = Math.max(show, e);
      for (let k = 0; k < 2; k++) { const n = i * 8 + k * 4; tc[n] = GLOW.r + e * 0.35; tc[n + 1] = GLOW.g + e * 0.35; tc[n + 2] = GLOW.b; tc[n + 3] = Math.min(0.85, e * 1.2); }
    }
    trail.visible = show > 0.02; if (trail.visible) tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
  };
  U.tick(0); // 아직 시간이 안 흐르는 곳(목록 그림 등)에서도 주먹을 쥔 모습
  return root;
}

// ── 자세. key(손목 자리, 좌우 psi, 주먹 위아래 s, 손가락 굽힘, 굴림 phi). s = -90°면 주먹이 앞·손등이 위
const q = new THREE.Quaternion(), v = new THREE.Vector3(), dir = new THREE.Vector3();
const aim = (c, H, d, ed, roll = 0) => { v.copy(d).normalize().applyQuaternion(c.chest.getWorldQuaternion(q).invert()); return key(H, Math.atan2(-v.x, -v.z), -Math.acos(Math.max(-1, Math.min(1, v.y))), ed, roll); }; // 주먹이 세상의 그 방향으로 나가게
const keys = (list, t) => { for (let i = list.length - 1; i >= 0; i--) if (t >= list[i][0]) return list[i + 1] ? mixKey(list[i][1], list[i + 1][1], (list[i + 1][2] || ss)(cl((t - list[i][0]) / (list[i + 1][0] - list[i][0])))) : list[i][1]; return list[0][1]; };
const quick = (x) => 1 - (1 - x) ** 3, slam = (x) => x * x * x;
const mix3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

// 🎬 컷신 '별의 심판'(motion/cutPose.js): 주먹을 행성으로 들어 힘을 쏨(보랏빛 광선은 이 주먹에서, smashCutMeteor.js) → 꽉 쥘수록 금이 감 → 허공에 주먹을 질러 산산조각 → 머리 뒤로 당겼다가 → 주먹으로 내리꽂음
export function gloveCut(c, p, e, WT, cut) {
  const u = c.paddleModel.userData, rest = c.hands.rest, sh = 0.012 * cl((e - WT.beam) / 0.3) * (e < WT.shatter ? 1 : 0), H = [0.3 + Math.sin(e * 51) * sh, 1.12 + Math.sin(e * 43) * sh, -0.2];
  dir.set(-cut.sx * 0.9 - cut.sx * 0.14, 2.4, -cut.f * 3.85); // 손 → 행성
  const tip = (k) => { k.s = Math.max(k.s, 0.1); return k; }, up = (ed) => tip(aim(c, H, dir, ed)), d = v.copy(dir).normalize().applyQuaternion(c.chest.getWorldQuaternion(q).invert()).toArray(), at = (k) => H.map((x, i) => x + d[i] * k);
  // tip = 주먹을 조금 세움(뒤에서 보는 카메라에 손목 구멍 대신 손등의 별이 보이게)
  const low = key([0.24, 0.8, -0.3], 0.3, -1.2, 1), cock = tip(aim(c, at(-0.14), dir, 1)), punch = tip(aim(c, at(0.18), dir, 1)), back = key([0.42, 1.24, -0.06], 0, -0.7, 1), hit = key([0.14, 1.0, -0.36], 0, -2, 1), down = key([0.12, 0.92, -0.42], 0.1, -2.15, 1);
  const k = e < WT.beam ? mixKey(low, up(0.8), quick(cl((e - WT.stage + 0.06) / (WT.beam - WT.stage + 0.06))))
    : e < WT.shatter - 0.2 ? up(0.8 + 0.2 * ss((e - WT.beam) / (WT.shatter - WT.beam - 0.2)))
      : e < WT.throwAt ? keys([[WT.shatter - 0.2, up(1)], [WT.shatter - 0.07, cock], [WT.shatter, punch, slam], [WT.shatter + 0.2, punch], [WT.throwAt - 0.04, back]], e)
        : keys([[WT.throwAt, back], [WT.hit, hit, slam], [WT.hit + 0.1, down, quick], [WT.hit + 0.3, down], [WT.hit + 0.46, key([0.24, 0.84, -0.3], 0.2, -1.2, 1)]], e);
  u.setEdge(k.ed);
  if (e < WT.beam) c.gvStep = 0;
  if (e >= WT.beam && c.gvStep === 0) { c.gvStep = 1; playGloveLaser(WT.shatter - e); } // 레이저
  if (e >= WT.shatter && c.gvStep === 1) { c.gvStep = 2; u.flare(1.3); u.hit('blast'); playGlove('shatter'); } // 콰지직
  if (e >= WT.throwAt - 0.26 && c.gvStep === 2) { c.gvStep = 3; playGlove('debris', null, 0.8); playGloveLaser(WT.hit - e, null, 0.9); } // 파편이 데구루루 + 내리꽂을 힘을 모으는 레이저
  if (e >= WT.hit && c.gvStep === 3) { c.gvStep = 4; u.flare(1.4); u.hit('blast'); playGlove('judge'); } // 심판!! = 바위
  toPose(p, armOf(k, GRIP), null, rest, ss((e - 0.2) / 0.24));
}
export const GLOVE_POINT = 1.8, GLOVE_CRUSH = 0.62;
// 🏓 점수를 땄을 때 (1.8초): 주먹을 옆으로 당겼다가 → 반대 손바닥에 '쿵!'(0.62초, 보랏빛이 터짐) → 주먹을 세워 손등의 별을 보여 줌
const POUND = key([0.19, 0.78, -0.36], 1.35, -1.5, 1, -0.5), COCK = key([0.42, 0.8, -0.26], 1.1, -1.4, 1, -0.3), SHOW = key([0.37, 0.84, -0.32], 3.5, -0.05, 1), GUARD = key([0.3, 0.76, -0.24], 0.3, -1.1, 1), MEET = [-0.05, 0.79, -0.4];
export function glovePoint(c, p, e) {
  const u = c.paddleModel.userData, R = c.hands.rest, r = [R.x, R.y, R.z], k = keys([[0, GUARD], [0.36, COCK], [0.48, COCK], [GLOVE_CRUSH, POUND, slam], [0.92, POUND], [1.28, SHOW], [1.8, SHOW]], e);
  u.setEdge(k.ed);
  const jolt = e >= GLOVE_CRUSH ? Math.exp(-(e - GLOVE_CRUSH) * 16) * 0.05 : 0, open = mix3(r, MEET, ss(e / 0.34) * (1 - ss((e - 0.95) / 0.3))); open[0] -= jolt;
  if (e < GLOVE_CRUSH) c.gvCrush = false; else if (!c.gvCrush) { c.gvCrush = true; u.flare(1.5); u.hit('blast'); }
  toPose(p, armOf(k, GRIP), open, R);
  return p;
}
// 😀 광장 감정표현(mythicEmotes/meteor.js playPlaza, 4초): 떠오르며 주먹을 들어 운석을 불러들임 → 당겼다가 올려쳐 부숨(PLAZA_CRUSH) → 주먹을 높이 든 채 착지
//   돌려줌 = { armPos, armRot, rock 운석이 올 자리(가슴 기준), call 불러들인 정도, crush 부서짐 }. snd = 내 소리일 때만
const ROCK = [0.4, 1.52, -0.3]; // 부술 운석이 오는 자리 (승리 포즈와 같음)
export const PLAZA_CRUSH = 2.3, GLOVE_GRIP = GRIP;
const PZ_PULL = key([0.4, 1.12, -0.24], 2.9, -0.05, 1), PZ_LOW = key([0.4, 0.68, -0.24], 0.2, -0.7, 1), PZ_BLOW = key([0.4, 1.34, -0.3], 2.9, 0, 1), PZ_END = key([0.38, 1.22, -0.28], 2.9, -0.05, 1);
export function glovePlaza(c, t, snd) {
  const u = c.paddleModel.userData, T = PLAZA_CRUSH, k = keys([[0, GUARD], [0.3, PZ_LOW], [0.75, PZ_PULL], [T - 0.55, PZ_PULL], [T - 0.26, PZ_LOW], [T - 0.13, PZ_LOW], [T, PZ_BLOW, slam], [T + 0.35, PZ_BLOW], [T + 0.7, PZ_END]], t), a = armOf(k, GRIP);
  u.setEdge(k.ed);
  if (t < 0.5) c.gvStep = 0;
  if (t >= 0.75 && c.gvStep === 0) { c.gvStep = 1; u.flare(1); } // 별이 빛나며 운석이 끌려옴
  if (t >= T - 0.6 && c.gvStep === 1) { c.gvStep = 2; if (snd) playGloveLaser(T - t); }
  if (t >= T && c.gvStep === 2) { c.gvStep = 3; u.flare(1.8); u.hit('blast'); if (snd) playGlove('crush'); }
  return { armPos: a.pos, armRot: a.rot, rock: ROCK, call: ss((t - 0.75) / 0.9), crush: cl((t - T + 0.02) / 0.07) };
}
// 🏆 승리 포즈 '별의 심판 : 낙하 후'(mythicEmotes/meteor.js): 주먹으로 내리찍으며 착지(1.60) → 어깨를 터는 동안 허리춤 → 떠돌던 운석이 머리 옆으로 오면 → 주먹으로 올려쳐 부숨(CRUSH_T) → 주먹을 높이 든 채 마무리
//   몸 자세를 정한 다음에 부름(바닥 자리를 몸에서 거꾸로 계산). 돌려줌 = { rock 운석이 떠 있을 자리, call 불러들인 정도 0~1, crush 부서짐 }
export const CRUSH_T = 4.95;
const rock = new THREE.Vector3();
export function gloveVictory(c, t) {
  const u = c.paddleModel.userData; c.group.updateMatrixWorld(true);
  const ground = v.set(-0.32, 0.17, 0.3); c.chest.worldToLocal(ground); const G = key(ground.toArray(), 0, 0, 1); // 카메라 쪽 바닥
  q.copy(c.chest.getWorldQuaternion(q)).invert(); // 주먹이 바닥을 보게: +y → 아래
  dir.set(0, -1, 0).applyQuaternion(q); G.psi = Math.atan2(-dir.x, -dir.z); G.s = -Math.acos(Math.max(-1, Math.min(1, dir.y)));
  const up = key([0.4, 0.98, -0.2], 0.1, 0, 1), hip = key([0.34, 0.66, -0.2], 0.3, -1.1, 1), low = key([0.4, 0.68, -0.24], 0.2, -0.7, 1), blow = key([0.4, 1.34, -0.3], 2.9, 0, 1), end = key([0.38, 1.22, -0.28], 2.9, -0.05, 1);
  const k = keys([[0, up], [1.4, { ...up, H: [0.38, 1.2, -0.12] }], [1.58, G, (x) => x * x], [2.02, G], [2.4, hip], [3.5, hip], [CRUSH_T - 0.3, low], [CRUSH_T - 0.13, low], [CRUSH_T, blow, slam], [CRUSH_T + 0.35, blow], [CRUSH_T + 0.8, end]], t);
  const a = armOf(k, GRIP), r = c.arm.rotation; r.order = 'YXZ'; r.set(...a.rot); c.arm.position.set(...a.pos); u.setEdge(k.ed);
  if (t < 1.5) c.gvStep = 0;
  if (t >= 1.58 && c.gvStep === 0) { c.gvStep = 1; u.flare(1.6); playGlove('land'); }
  if (t >= CRUSH_T - 0.6 && c.gvStep === 1) { c.gvStep = 2; playGloveLaser(CRUSH_T - t); } // 레이저 → 바위
  if (t >= CRUSH_T && c.gvStep === 2) { c.gvStep = 3; u.flare(1.8); u.hit('blast'); playGlove('crush'); }
  c.chest.localToWorld(rock.set(...ROCK));
  return { rock, call: ss((t - 2.75) / 0.8), crush: cl((t - CRUSH_T + 0.02) / 0.07) };
}
