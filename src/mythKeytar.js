// 🌃 신화 시리즈 탁구채 4호: 네온 키타 (docs/dev/paddle-myth.md 11장). 지금은 시안(/paddle-mock.html)에서만 씀 — 아직 아이템 아님
// 보기만 다름. 오른손은 넥을 쥐고 왼손이 건반을 침. 공은 건반으로 침 → 맞을 때마다 가락의 다음 음이 나고 그 건반이 눌림 (audio.js keytarStep)
//   userData: gripY·gripZ 손 자리 · slash 'keytar'(motion/slash.js) · pair(짝 시리즈) · hit(grade) · setRally(n) · setEdge(a) 긴 축으로 돌리기(0 = 건반이 상대 쪽, LAP = 메고 연주)
//     press(i, k) 건반 누르기 · flare(k) 번쩍 · keyAt(u, lift) 어깨에서 본 건반 자리(왼손용) · tick(t)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex, shared } from './util.js';
import { keep, toPose } from './mythPaddles.js';
import { KEYS, KX, ZC, keyY, keytarModel } from './mythKeytarModel.js';
import { armOf, key, mixKey } from './motion/slash.js';
import { keytarRally, keytarStep, loadKeytar, playKeytar } from './audio.js';

const AT = [0, 0.15, -0.4], GY = -0.305; // 어깨에서 본 건반 가운데 · 거기서 본 손(넥) 자리
const GRIP = [0, AT[1] + GY, AT[2] + ZC], LAP = -1; // LAP = 메었을 때 굴린 각: 건반이 위·앞을 봄
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const PINK = new THREE.Color('#ff1f9e'), CYAN = new THREE.Color('#12c8ff');

let waveT, panelT, staffT;
// 소리 물결: 막대가 둥글게 선 이퀄라이저 고리
const waveTex = () => (waveT ||= shared(canvasTex(256, 256, (c) => {
  c.translate(128, 128); for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2, l = 10 + 24 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)), k = 0.5 + 0.5 * Math.sin(a); c.save(); c.rotate(a); c.fillStyle = `rgb(${255 - 237 * k},${31 + 170 * k},${158 + 97 * k})`; c.fillRect(-3, -84 - l, 6, l); c.restore(); }
  for (const [r, w, s] of [[80, 4, '#ff1f9e'], [123, 2.5, '#12c8ff']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
})));
// 막을 때: 커다란 홀로그램 건반 (가로가 건반 방향)
const panelTex = () => (panelT ||= shared(canvasTex(512, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#ff1f9e'); g.addColorStop(1, '#12c8ff'); c.strokeStyle = c.fillStyle = g;
  c.globalAlpha = 0.24; c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 26); c.fill(); c.globalAlpha = 1; c.lineWidth = 6; c.stroke();
  c.lineWidth = 2.5; for (let i = 1; i < 15; i++) { const x = 8 + i * (w - 16) / 15; c.beginPath(); c.moveTo(x, 14); c.lineTo(x, h - 14); c.stroke(); }
  c.globalAlpha = 0.72; for (let i = 1; i < 15; i++) if (![3, 7, 10, 14].includes(i)) c.fillRect(8 + i * (w - 16) / 15 - 9, 14, 18, 132);
})));
// 꼬리: 오선지 다섯 줄
const staffTex = () => (staffT ||= shared(canvasTex(4, 128, (c, w, h) => { c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) c.fillRect(0, 10 + i * 25, w, 7); })));

export function makeKeytar() {
  const root = new THREE.Group(), pivot = new THREE.Group(), g = new THREE.Group(), U = root.userData, { mesh, press, u } = keytarModel(); // 모형은 mythKeytarModel.js
  pivot.position.z = ZC; g.position.z = -ZC; root.add(pivot); pivot.add(g); g.add(mesh);
  const add = (o, to = g) => { keep(o); o.visible = false; to.add(o); return o; }, glow = (o) => ({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }); // 보통 섞기: 밝은 나무 바닥에서도 색이 안 날아가게
  const wave = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(glow({ map: waveTex() }))));
  const panel = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(glow({ map: panelTex() })))); panel.rotation.z = Math.PI / 2;
  const halo = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), transparent: true, depthWrite: false })));
  // 20회: 건반 위로 솟는 홀로그램 막대
  const holoU = { uTime: u.uTime, uBeat: u.uBeat, uK: { value: 0 } };
  const holo = add(new THREE.Mesh(new THREE.PlaneGeometry(0.355, 0.15), new THREE.ShaderMaterial({ ...glow({}), uniforms: holoU, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float uTime, uBeat, uK; void main() { vec2 g = vec2(v.x * 25.0, v.y * 14.0); float c = floor(g.x);
      float h = (0.22 + 0.78 * uBeat) * (0.3 + 0.7 * abs(sin(uTime * (2.7 + mod(c * 1.3, 2.1)) + c * 2.3))) * (0.55 + 0.45 * sin((c + 0.5) / 25.0 * 3.14159)) * 14.0 * uK;
      float a = step(0.22, fract(g.x)) * step(0.25, fract(g.y)) * step(floor(g.y) + 0.5, h); if (a < 0.5) discard;
      gl_FragColor = vec4(mix(vec3(1.0, 0.12, 0.62), vec3(0.07, 0.8, 1.0), v.x) + 0.25 * v.y, (0.92 - 0.45 * v.y) * uK); }` })));
  holo.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'ZYX'); holo.position.set(KX - 0.043, 0.01, -0.085); // 가로 = 건반 방향(+y), 위 = 건반이 보는 쪽(-z)
  // 꼬리: 몸통 양 끝이 지나간 자리에 오선
  const TR = 12, PT = TR * 2 - 1, tp = new Float32Array(PT * 6), tc = new Float32Array(PT * 8), tu = new Float32Array(PT * 4), ti = [], LIFE = 0.19, hist = [], va = new THREE.Vector3(), vb = new THREE.Vector3();
  for (let i = 0; i < PT; i++) { tu.set([0, 0, 0, 1], i * 4); if (i < PT - 1) { const q = i * 2; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 4)); tg.setAttribute('uv', new THREE.BufferAttribute(tu, 2)); tg.setIndex(ti);
  const trail = add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial(glow({ map: staffTex(), vertexColors: true }))), root); trail.frustumCulled = false; trail.matrixWorldAutoUpdate = false; // 점을 세상 기준으로 적음

  loadKeytar();
  const hold = new Float32Array(KEYS + 1);
  let want = 0, level = 0, last = 0, hitT = -9, hitK = 0, kind = '', hitNow = null, wakeT = -9, wakeNow = false, was = 0, edgeAt = -999, flareT = -9, flareK = 0, flareNow = 0, sag = 0, beat = 0.15;
  U.gripY = GRIP[1]; U.gripZ = GRIP[2]; U.slash = 'keytar'; U.pair = 'neon'; U.baked = true; // baked = 조각 합치기(charBake.js)에서 뺌: 이미 한 덩어리
  U.press = (i, k = 1) => { i = Math.max(0, Math.min(KEYS - 1, Math.round(i))); hold[i + 1] = Math.max(hold[i + 1], k); };
  U.hit = (grade) => { hitNow = grade || 'good'; const s = keytarStep(); U.press(s.key); if (grade === 'perfect' || grade === 'hard') for (const k of s.chord) U.press(k, 0.9); };
  U.setRally = (n) => { const w = n >= 20 ? 2 : n >= 10 ? 1 : 0; if (w > want) wakeNow = true; want = w; keytarRally(w); return wakeNow; };
  U.setEdge = (a) => { U.edge = a; pivot.rotation.y = a; edgeAt = performance.now(); };
  U.flare = (k = 1) => { flareNow = k; };
  const kp = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
  U.keyAt = (x, lift = 0) => { kp.set(KX + 0.016, -0.15 + 0.32 * x, -0.012 - lift - ZC).applyAxisAngle(yAxis, pivot.rotation.y); return [kp.x + AT[0], kp.y + AT[1], kp.z + ZC + AT[2]]; };
  const color = new THREE.Color();
  U.tick = (t) => {
    const dt = Math.max(0, Math.min(0.1, t - last)), ms = performance.now(); last = t;
    if (ms - edgeAt > 60) { pivot.rotation.y = Math.atan2(Math.sin(pivot.rotation.y), Math.cos(pivot.rotation.y)) * Math.exp(-dt * 12); U.power = 0; } // 연출이 끊기면 바로 놓음
    const roll = pivot.rotation.y, lap = cl((0.6 - Math.abs(roll - LAP)) / 0.25);
    sag += (lap - sag) * (1 - Math.exp(-dt * (lap > sag ? 7 : 26))); u.uSag.value = 0.05 + 0.95 * ss(sag); // 어깨끈
    const pw = U.power || 0; if (pw >= 1 && was < 1) { hitNow = 'blast'; } was = pw; // 팡!·스매시: 공이 떠날 때 소리 물결
    if (hitNow) { hitT = t; kind = hitNow; hitK = { blast: 1.3, perfect: 1, hard: 1, good: 0.65, block: 0.8 }[hitNow] ?? 0.35; hitNow = null; }
    if (wakeNow) { wakeT = t; wakeNow = false; } if (flareNow) { flareT = t; flareK = flareNow; flareNow = 0; }
    level += (want - level) * (1 - Math.exp(-dt * 7));
    const a = Math.max(0, t - hitT), w0 = t - wakeT, wk = w0 < 1.4 ? Math.exp(-w0 * 3) : 0, fk = flareK * Math.exp(-Math.max(0, t - flareT) * 5), hk = hitK * Math.exp(-a * 7), hot = cl(level - 1), l1 = cl(level);
    if (w0 >= 0 && w0 < 0.55) U.press((w0 / 0.5) * KEYS, 0.9); // 깨어날 때 건반을 쭉 훑는 빛
    for (let i = 1; i <= KEYS; i++) { press[i] += (hold[i] - press[i]) * (1 - Math.exp(-dt * (hold[i] > press[i] ? 90 : 14))); hold[i] *= Math.exp(-dt * 7); }
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.93); // 곡의 두 박(113.2 BPM)
    beat += (cl(0.1 + 0.28 * l1 + 0.2 * hot * pulse + hk * 0.8 + wk * 0.8 + fk) - beat) * (1 - Math.exp(-dt * 16));
    u.uTime.value = t % 1000; u.uBeat.value = beat; u.uGlow.value = 0.5 + 0.5 * l1 + 0.22 * hot * pulse + hk * 0.7 + wk * 1.1 + fk * 0.9;
    holo.visible = hot > 0.03 || (want > 1 && wk > 0.05); if (holo.visible) holoU.uK.value = cl(hot + wk * 0.4);
    const hl = 0.1 * l1 + 0.1 * hot * pulse + hk * 0.1 + wk * 0.4 + fk * 0.35; halo.visible = hl > 0.04; if (halo.visible) { halo.material.opacity = Math.min(0.5, hl); halo.material.color.copy(PINK).lerp(CYAN, 0.5 + 0.5 * Math.sin(t * 1.6)); halo.scale.setScalar(0.52 + 0.18 * wk + 0.25 * fk); halo.position.set(0, 0.02, 0.05); }
    // 칠 때 퍼지는 소리 물결 · 막을 때 홀로그램 건반
    const len = kind === 'blast' ? 0.38 : 0.24, v = a / len; wave.visible = v < 1 && hitK > 0.3 && kind !== 'block';
    if (wave.visible) { const k = 1 - (1 - v) ** 3; wave.position.set(0, 0, -0.035 - 0.07 * k); wave.rotation.z = a * 2; wave.scale.setScalar(kind === 'blast' ? 0.18 + 0.36 * k : 0.12 + 0.15 * k); wave.material.opacity = (1 - v * v) * Math.min(1, hitK); }
    const bv = a / 0.62; panel.visible = kind === 'block' && bv < 1; if (panel.visible) { const k = Math.min(1, a / 0.07); panel.position.set(0.01, 0.01, -0.06); panel.scale.set(0.5 * k + 0.04 * bv, (0.3 * k + 0.03 * bv), 1); panel.material.opacity = k * (1 - ss((bv - 0.5) / 0.5)) * (a < 0.12 || Math.sin(t * 90) > -0.8 ? 0.95 : 0.7); }
    // 꼬리: 빠르게 휘두를 때만
    const A = g.localToWorld(va.set(0, -0.16, 0)), B = g.localToWorld(vb.set(-0.02, 0.23, 0)); if (hist[0] && (hist[0].b.distanceTo(B) > 1.2 || t < hist[0].t)) hist.length = 0;
    if (!hist[0] || t > hist[0].t) { const o = hist.length >= TR ? hist.pop() : { a: new THREE.Vector3(), b: new THREE.Vector3() }, l = hist[0]; o.v = l && dt > 0 ? B.distanceTo(l.b) / dt : 0; o.t = t; o.a.copy(A); o.b.copy(B); o.w = ms - edgeAt > 60 ? 0.3 : pw; hist.unshift(o); }
    while (hist.length && t - hist[hist.length - 1].t > LIFE) hist.pop();
    let show = 0; const h = (i) => hist[Math.max(0, Math.min(hist.length - 1, i))], mid = (p, q, r, s) => (9 * (q + r) - p - s) / 16;
    if (hist.length > 1) for (let i = 0; i < PT; i++) {
      const j = i >> 1, odd = i & 1, p = h(j), n = h(j + 1), tt = odd ? (p.t + n.t) / 2 : p.t;
      for (let k = 0; k < 3; k++) { const x = 'xyz'[k]; tp[i * 6 + k] = odd ? mid(h(j - 1).a[x], p.a[x], n.a[x], h(j + 2).a[x]) : p.a[x]; tp[i * 6 + 3 + k] = odd ? mid(h(j - 1).b[x], p.b[x], n.b[x], h(j + 2).b[x]) : p.b[x]; }
      const e = j < hist.length - odd ? cl((p.v - 2.2) / 4) * Math.max(0, 1 - (t - tt) / LIFE) * Math.min(1, (0.6 + 0.15 * level) * p.w) : 0; show = Math.max(show, e);
      for (let k = 0; k < 2; k++) { color.copy(k ? CYAN : PINK); const n = i * 8 + k * 4; tc[n] = color.r; tc[n + 1] = color.g; tc[n + 2] = color.b; tc[n + 3] = Math.min(0.9, e * 1.25); }
    }
    trail.visible = show > 0.02; if (trail.visible) tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
  };
  return root;
}

// ── 자세. key(넥을 쥔 손 자리, 좌우 psi, 앞뒤 기울기 s(- = 앞으로), 굴림 ed, 옆 기울기 phi(+ = 몸통이 왼쪽으로 눕기))
const keys = (list, t) => { for (let i = list.length - 1; i >= 0; i--) if (t >= list[i][0]) return list[i + 1] ? mixKey(list[i][1], list[i + 1][1], (list[i + 1][2] || ss)(cl((t - list[i][0]) / (list[i + 1][0] - list[i][0])))) : list[i][1]; return list[0][1]; };
const quick = (x) => 1 - (1 - x) ** 3, slam = (x) => x * x * x, mix3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const PLAY = key([0.3, 0.74, -0.28], 0, -0.12, LAP, 1.3), JAM = key([0.32, 0.74, -0.31], 0, -0.12, -0.72, 1.26), HIGH = key([0.3, 1.16, -0.16], 0, -0.1, 0, -0.16), BACK = key([0.14, 0.72, -0.44], 0, 0.1, 0, -0.1), HIT = key([0.14, 0.84, -0.36], 0, -0.85, 0, 0.05), DOWN = key([0.14, 0.98, -0.4], 0, -1.1, 0, 0.05);
const e1 = new THREE.Euler(0, 0, 0, 'YXZ'), v1 = new THREE.Vector3();
// 그 자세에서 건반 x(0 낮은 음 ~ 1 높은 음) 위의 왼손 자리 (가슴 기준)
const handOn = (U, a, x, lift) => { e1.set(a.rot[0], a.rot[1], a.rot[2], 'YXZ'); v1.set(...U.keyAt(x, lift)).applyEuler(e1); return [v1.x + a.pos[0], v1.y + a.pos[1], v1.z + a.pos[2]]; };
// 박자표를 따라 왼손이 건반을 침: list = [시각, 자리 0~1]. 치는 순간엔 건반에 닿고 사이엔 튀어 오름. 돌려줌 [자리, 뜬 높이]
function tap(list, t) { let i = 0; while (i < list.length - 1 && list[i + 1][0] <= t) i++; const a = list[i], b = list[i + 1] || [a[0] + 0.4, a[1]]; const k = cl((t - a[0]) / (b[0] - a[0])); return [a[1] + (b[1] - a[1]) * ss(k), 0.028 + 0.07 * (t < a[0] ? 1 : Math.sin(Math.PI * k))]; }
// 시각이 지나면 한 번씩 (되감으면 처음부터). late = 이만큼 늦게 알아채도(렉) 부름
function steps(c, name, list, t, fn, late = 0.2) { const S = (c[name] ||= { i: 0, t: 0 }); if (t < S.t - 0.05) S.i = 0; S.t = t; while (S.i < list.length && t >= list[S.i][0]) { if (t - list[S.i][0] < late) fn(list[S.i], S.i); S.i++; } }

// 🎬 컷신 '네온 러시'(motion/cutPose.js): 달리는 차 지붕에서 박자에 맞춰 연주 → 부스터 점프에 두 손으로 치켜듦 → '부스터!!' 내리침 → 다시 메고 한 음
const RIDE = [[0.52, 0.2, 52], [0.65, 0.5, 64], [0.78, 0.72, 71], [0.92, 0.5, 64], [1.05, 0.3, 55], [1.18, 0.6, 67], [1.32, 0.85, 74], [1.45, 0.6, 67], [1.58, 0.95, 76]];
export function keytarCut(c, p, e, WT) {
  const U = c.paddleModel.userData, rest = c.hands.rest, R = [rest.x, rest.y, rest.z], bob = e > WT.stage && e < WT.jump ? Math.abs(Math.sin((e - 0.52) * Math.PI / 0.265)) * 0.02 : 0;
  const ride = { ...JAM, H: [JAM.H[0], JAM.H[1] - bob, JAM.H[2]] };
  const k = e < WT.jump - 0.1 ? ride : keys([[WT.jump - 0.1, ride], [WT.jump + 0.16, BACK, quick], [WT.hit - 0.11, { ...BACK, s: 0.45 }], [WT.hit, HIT, slam], [WT.hit + 0.09, DOWN, quick], [WT.hit + 0.15, DOWN], [WT.hit + 0.32, key([0.34, 0.84, -0.36], 0, 0.05, 0, 0.3), quick]], e);
  U.setEdge(k.ed); const a = armOf(k, GRIP), two = (e1.set(...a.rot, 'YXZ'), v1.set(0, GRIP[1] + 0.085, GRIP[2]).applyEuler(e1), [v1.x + a.pos[0], v1.y + a.pos[1], v1.z + a.pos[2]]);
  const [x, lift] = tap(RIDE, e), on = handOn(U, a, x, lift), g = ss((e - WT.jump + 0.1) / 0.14) * (1 - ss((e - WT.hit - 0.15) / 0.12));
  steps(c, 'ktRide', RIDE, e, (n) => { U.press(n[2] - 52); U.press(n[2] - 45, 0.7); U.flare(0.35); });
  steps(c, 'ktSong', [[RIDE[0][0], 1, 3.3], [WT.hit, 4, 2]], e, (n) => { const w = (e - n[0]) / (60 / 113.2); playKeytar('song', n[1] + w, 0.8, null, n[2] - w); }, 0.9); // 곡: 달리는 동안 → '부스터!!'에 멜로디가 치고 나옴
  steps(c, 'ktBoom', [[WT.hit]], e, () => { U.flare(1.6); U.hit('blast'); playKeytar('chord', 63, 0.8); });
  p.twist += (0.35 - p.twist) * ss((e - WT.stage + 0.1) / 0.15) * (1 - ss((e - WT.jump + 0.1) / 0.1)) + (-0.25 - p.twist) * ss((e - WT.hit - 0.03) / 0.15); // 건반이 카메라를 보게
  toPose(p, a, mix3(mix3(R, on, ss((e - 0.3) / 0.16)), two, g), rest, ss((e - 0.2) / 0.24));
}
export const KEYTAR_POINT = 1.9, KEYTAR_DROP = 0.95;
// 🏓 점수를 땄을 때 (1.9초): 왼손이 건반을 주르륵 훑고(0.25~0.8초) → '쟈앙!'(0.95초) 누르며 넥을 치켜들고 → 손을 하늘로
const RIFF = [[0.3, 0.05, 52], [0.37, 0.16, 55], [0.44, 0.27, 59], [0.51, 0.38, 62], [0.58, 0.5, 64], [0.65, 0.62, 67], [0.72, 0.74, 71], [0.79, 0.86, 74]];
export function keytarPoint(c, p, e) {
  const U = c.paddleModel.userData, rest = c.hands.rest, R = [rest.x, rest.y, rest.z];
  const jolt = e >= KEYTAR_DROP ? Math.exp(-(e - KEYTAR_DROP) * 12) : 0, k = keys([[0, PLAY], [0.25, JAM], [0.82, JAM], [KEYTAR_DROP, PLAY, slam], [1.2, { ...JAM, H: [0.34, 0.8, -0.32], phi: 1.06 }, quick], [1.9, { ...JAM, H: [0.34, 0.79, -0.32], phi: 1.09 }]], e);
  U.setEdge(k.ed); const a = armOf(k, GRIP), x = 0.05 + 0.81 * cl((e - 0.3) / 0.49), on = handOn(U, a, e < 0.86 ? x : 0.5, e < 0.25 ? 0.07 : e < 0.82 ? 0.028 : 0.028 + 0.14 * Math.sin(Math.PI * cl((e - 0.82) / 0.13)));
  steps(c, 'ktRiff', RIFF, e, (n) => { U.press(n[2] - 52); playKeytar('note', n[2] - 1, 0.55); });
  steps(c, 'ktDrop', [[KEYTAR_DROP]], e, () => { for (const i of [4, 7, 12, 16, 19]) U.press(i); U.flare(1.4); U.hit('blast'); });
  p.fwd += 0.14 * ss(e / 0.25) * (1 - ss((e - 1) / 0.25)) - 0.22 * ss((e - 1) / 0.25); p.squash -= 0.08 * jolt;
  toPose(p, a, mix3(mix3(R, on, ss(e / 0.22)), [-0.3, 1.34, -0.2], quick(cl((e - 1.06) / 0.26))), rest);
  return p;
}
// 🏆 승리 포즈 '네온 피날레'(mythicEmotes/neon.js, 132 BPM): 미끄러지며 연주 → 2.80 비트 드롭에 '쟈앙' → 솔로 → 4.00 키타를 번쩍 치켜듦 → 4.9부터 다시 연주. 돌려줌 = { armPos, armRot, left 왼손 }
const Q = 60 / 132 / 2, LINE = [64, 67, 71, 74, 76, 74, 71, 67], DRIFT = Array.from({ length: 11 }, (_, i) => [2.8 - (11 - i) * Q, 0.15 + 0.7 * ((i * 3) % 5) / 4, [52, 55, 59, 64, 62][i % 5]]), SOLO = [[2.8, 0.5, 0], ...Array.from({ length: 4 }, (_, i) => [2.8 + (i + 1) * Q, 0.3 + 0.13 * i, LINE[i]])], OUT = Array.from({ length: 4 }, (_, i) => [2.8 + (10 + i) * Q, 0.9 - 0.2 * i, LINE[4 + i]]);
export function keytarVictory(c, t) {
  const U = c.paddleModel.userData, rest = c.hands.rest, R = [rest.x, rest.y, rest.z], bob = Math.abs(Math.sin(t * Math.PI / (Q * 2))) * 0.018;
  const play = { ...JAM, H: [JAM.H[0], JAM.H[1] - bob, JAM.H[2]] }, lean = { ...play, phi: 1.12, H: [0.33, 0.77 - bob, -0.32] };
  const k = keys([[0, play], [2.68, play], [2.8, { ...PLAY }, slam], [3.05, lean, quick], [3.72, lean], [3.88, PLAY], [4.0, HIGH, quick], [4.68, HIGH], [4.95, play]], t);
  U.setEdge(k.ed); const a = armOf(k, GRIP), list = t < 2.7 ? DRIFT : t < 4.6 ? SOLO : OUT, [x, lift] = tap(list, t), up = quick(cl((t - 3.8) / 0.2)) * (1 - ss((t - 4.6) / 0.3));
  const hit = (n) => { U.press(n[2] - 52); U.flare(0.3); };
  steps(c, 'ktSong', [[0.02]], t, () => playKeytar('win', t), 6); // 네온 출근길 곡의 132 BPM 판 (2.8초에 드롭)
  steps(c, 'ktV1', DRIFT, t, hit); steps(c, 'ktV2', SOLO, t, (n) => { if (n[2]) hit(n); else { for (const i of [0, 7, 12, 15, 19]) U.press(i); U.flare(1.6); U.hit('blast'); } }); steps(c, 'ktV3', OUT, t, hit);
  steps(c, 'ktV4', [[4]], t, () => { U.flare(1.8); U.hit('blast'); });
  return { armPos: a.pos, armRot: a.rot, left: mix3(mix3(R, handOn(U, a, x, lift), ss(t / 0.12)), [-0.36, 1.12, -0.2], up), burst: [2.8, 4] };
}
// 😀 광장 감정표현(mythicEmotes/neon.js playPlaza, 4초): 박자에 맞춰 연주 → PLAZA_DROP에 '쟈앙' → 솔로 → 키타를 번쩍(2.73초) → 다시 연주. 곡은 점수·컷신·승리 포즈에만 나오므로(사용자) 여기는 건반 음만. snd = 내 소리일 때만
const B = 1 / 2.2; // 그 감정표현의 한 박
export const KEYTAR_GRIP = GRIP, PLAZA_DROP = B * 3, PLAZA_UP = B * 6;
const PZ_A = [[0.3, 0.2, 52], [B, 0.45, 59], [B * 1.5, 0.3, 55], [B * 2, 0.6, 64], [B * 2.5, 0.8, 67]], PZ_B = [[PLAZA_DROP, 0.5, 0], ...[64, 67, 71, 74, 71].map((n, i) => [B * (3.5 + i * 0.5), 0.35 + 0.1 * i, n])], PZ_C = [[B * 7.2, 0.7, 67], [B * 7.7, 0.4, 59]];
export function keytarPlaza(c, t, snd) {
  const U = c.paddleModel.userData, rest = c.hands.rest, R = [rest.x, rest.y, rest.z], bob = Math.abs(Math.sin(t * Math.PI / B)) * 0.018, D = PLAZA_DROP, H = PLAZA_UP;
  const play = { ...JAM, H: [JAM.H[0], JAM.H[1] - bob, JAM.H[2]] }, lean = { ...play, phi: 1.12, H: [0.33, 0.77 - bob, -0.32] };
  const k = keys([[0, play], [D - 0.12, play], [D, { ...PLAY }, slam], [D + 0.25, lean, quick], [H - 0.28, lean], [H - 0.12, PLAY], [H, HIGH, quick], [H + 0.42, HIGH], [H + 0.65, play]], t);
  U.setEdge(k.ed); const a = armOf(k, GRIP), list = t < D - 0.05 ? PZ_A : t < H + 0.3 ? PZ_B : PZ_C, [x, lift] = tap(list, t), up = quick(cl((t - H + 0.2) / 0.2)) * (1 - ss((t - H - 0.38) / 0.25));
  const hit = (n) => { U.press(n[2] - 52); U.flare(0.3); if (snd) playKeytar('note', n[2], 0.6); };
  steps(c, 'ktP1', PZ_A, t, hit); steps(c, 'ktP3', PZ_C, t, hit);
  steps(c, 'ktP2', PZ_B, t, (n) => { if (n[2]) hit(n); else { for (const i of [0, 7, 12, 15, 19]) U.press(i); U.flare(1.6); U.hit('blast'); if (snd) playKeytar('chord', 64, 0.9); } });
  steps(c, 'ktP4', [[H]], t, () => { U.flare(1.8); U.hit('blast'); if (snd) playKeytar('chord', 71, 0.7); });
  return { armPos: a.pos, armRot: a.rot, left: mix3(mix3(R, handOn(U, a, x, lift), ss(t / 0.25)), [-0.36, 1.12, -0.2], up) };
}
