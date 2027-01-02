// 🔴 신화 시리즈 탁구채 (docs/dev/paddle-myth.md). 지금은 시안(/paddle-mock.html)에서만 씀 — 아직 아이템 아님
// 보기만 다름: 공이 맞는 자리 = 모델 원점(기본 탁구채 판 가운데). 손 자리만 아래로 내림(userData.gripY → hands.js syncPaddle)
//   userData: gripY · pair(짝 시리즈) · tick(t) · hit(grade) · setRally(n) 랠리 수(10·20에서 깨어남) · setBlade(lo, hi) 칼날 중 보이는 구간 0~1(안 부르면 저절로 다 보임)
import * as THREE from 'three';
import { canvasTex, rng } from './util.js';
import { fxTex } from './fx.js';
import { lite } from './plazaLook.js';

const Y0 = -0.19, LEN = 0.6, W = 0.044, TH = 0.006, GRIP = -0.255; // 칼날 뿌리 · 길이 · 너비 · 두께(반) · 손 자리
const AT = [0, 0.15, -0.4]; // 어깨에서 본 모델 원점 (scene.js custom)
const keep = (o) => { o.userData.fxKeep = true; return o; };
const cl = (x) => Math.max(0, Math.min(1, x));
// 휨: 칼등 쪽(+x)으로 살짝, 맞는 자리(원점)에서 0
const bow = (y) => { const u = (y - Y0) / LEN, u0 = -Y0 / LEN; return 0.055 * (u * u - u0 * u0) - 0.008 * (u - u0); };

// 칼날: 날(-x) · 능선 · 칼등(+x). 면마다 따로 만들어 각이 살게
function bladeGeo() {
  const N = 40, pos = [], uv = [], idx = [];
  const row = (s) => {
    const y = Y0 + s * LEN, c = bow(y), tip = cl((s - 0.9) / 0.1), w = W * (1 - 0.18 * s);
    const edge = c - w * 0.55 + tip * tip * w * 0.98, back = c + w * 0.45, rx = Math.max(edge, c + w * 0.1 + tip * w * 0.34), k = 1 - tip * 0.96;
    return { y, edge, back, rx, k };
  };
  const strip = (f) => { // f(row) = [점 a, 점 b, ua, ub]
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) { const s = i < N * 0.7 ? (i / (N * 0.7)) * 0.9 : 0.9 + ((i - N * 0.7) / (N * 0.3)) * 0.1, [a, b, ua, ub] = f(row(s)); pos.push(...a, ...b); uv.push(ua, s, ub, s); }
    for (let i = 0; i < N; i++) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  };
  strip((r) => [[r.edge, r.y, 0], [r.rx, r.y, TH * r.k], 0, 0.65]);
  strip((r) => [[r.rx, r.y, TH * r.k], [r.back, r.y, TH * 0.6 * r.k], 0.65, 1]);
  strip((r) => [[r.back, r.y, TH * 0.6 * r.k], [r.back, r.y, -TH * 0.6 * r.k], 1, 1]);
  strip((r) => [[r.back, r.y, -TH * 0.6 * r.k], [r.rx, r.y, -TH * r.k], 1, 0.65]);
  strip((r) => [[r.rx, r.y, -TH * r.k], [r.edge, r.y, 0], 0.65, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const STYLES = {
  black: { body: ['#0d0a12', '#2a2230'], ridge: '#55485e', hamon: '#ff3a46', edge: '#ffd9d2', vein: '#ff2136', spec: '#ffb0b0', wrap: '#7a0f1d', skin: '#1a1216', tsuba: '#2b2530' }, // 흑도: 검은 칼날 + 붉은 날 무늬
  silver: { body: ['#8d97a6', '#cfd6df'], ridge: '#f4f7fb', hamon: '#ffffff', edge: '#ffffff', vein: '#ff3348', spec: '#ffffff', wrap: '#1d1a22', skin: '#e9e0d0', tsuba: '#3a2a22' }, // 은빛: 물결 날 무늬
};
const wave = (v) => 0.25 + 0.045 * Math.sin(v * 41) + 0.03 * Math.sin(v * 97 + 1) + 0.02 * Math.sin(v * 173);
function bladeTex(S) {
  return canvasTex(128, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, S.body[1]); g.addColorStop(0.62, S.body[0]); g.addColorStop(0.65, S.ridge); g.addColorStop(0.69, S.body[0]); g.addColorStop(1, S.body[1]);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (const [off, col, a] of [[0.05, S.hamon, 0.22], [0.02, S.hamon, 0.45], [0, S.edge, 0.92]]) { // 물결 날 무늬
      c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(0, 0);
      for (let y = 0; y <= h; y += 4) c.lineTo((wave(1 - y / h) + off) * w * (a > 0.9 ? 0.72 : 1), y);
      c.lineTo(0, h); c.fill();
    }
    c.globalAlpha = 1;
  });
}
function veinTex(S) { // 깨어날 때 칼날에 떠오르는 번개 금
  return canvasTex(128, 1024, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    const r = rng(7);
    const line = (x, y, n, lw) => {
      const pts = [[x, y]];
      for (let i = 0; i < n; i++) { x = Math.max(8, Math.min(w - 8, x + (r() - 0.5) * 66)); y -= 20 + r() * 34; pts.push([x, y]); if (lw > 3 && r() < 0.4) line(x, y, 4, 2); }
      for (const [k, col] of [[3.4, S.vein], [1, '#fff0ea']]) { c.globalAlpha = k > 1 ? 0.5 : 1; c.strokeStyle = col; c.lineWidth = lw * k; c.lineJoin = 'bevel'; c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.stroke(); }
    };
    line(70, h, 40, 5); line(36, h * 0.62, 20, 3.5);
  });
}

export function makeKatana(style = 'black') {
  const S = STYLES[style] || STYLES.black, g = new THREE.Group(), sword = new THREE.Group();
  sword.rotation.y = -0.38; // 날이 앞을 보되 칼 면도 보이게
  g.add(sword);
  const phong = (color, shininess, specular, o = {}) => new THREE.MeshPhongMaterial({ color, shininess, specular, ...o });
  const add = (geo, m, x, y, z, p = sword) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };

  // ── 칼날 (uCut: 이 구간만 보임, 잘린 끝은 하얗게 탐)
  const uCut = { value: new THREE.Vector2(-9, 9) }, vein = veinTex(S);
  const bm = phong('#ffffff', 130, S.spec, { map: bladeTex(S), emissive: '#ffffff', emissiveMap: vein, emissiveIntensity: 0, side: THREE.DoubleSide });
  bm.onBeforeCompile = (sh) => {
    sh.uniforms.uCut = uCut;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCutY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCutY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCutY;\nuniform vec2 uCut;')
      .replace('#include <map_fragment>', 'if (vCutY < uCut.x || vCutY > uCut.y) discard;\n#include <map_fragment>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat burn = max(0.0, 1.0 - min(vCutY - uCut.x, uCut.y - vCutY) / 0.05);\ntotalEmissiveRadiance += vec3(2.2, 0.9, 0.8) * burn * burn;');
  };
  bm.customProgramCacheKey = () => 'katana';
  add(bladeGeo(), bm, 0, 0, 0);

  // ── 코등이(네 잎 + 번개 구멍) · 금 고리 · 자루(끈 감기) · 자루 끝 · 붉은 술
  const gold = phong('#d9a441', 90, '#fff0c0'), iron = phong(S.tsuba, 50, '#a89aa8'), rx = bow(Y0);
  const sh = new THREE.Shape();
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = 0.04 * (1 + 0.09 * Math.cos(a * 4)); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.9); }
  for (const s of [-1, 1]) { const h = new THREE.Path(); [[0.018, 0.014], [0.03, 0.004], [0.025, 0.002], [0.033, -0.012], [0.02, -0.001], [0.025, 0.002]].forEach(([x, y], i) => h[i ? 'lineTo' : 'moveTo'](x * s, y * s)); sh.holes.push(h); }
  const tg = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 4 });
  add(tg, [iron, gold], rx, Y0 - 0.005, 0).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(W * 0.94, 0.022, TH * 2.9), gold, rx - 0.002, Y0 + 0.01, 0);
  const wrap = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = S.skin; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let y = 4; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) c.fillRect(x, y, 3, 3);
    for (const [lw, col] of [[22, '#00000066'], [17, S.wrap]]) { c.strokeStyle = col; c.lineWidth = lw; for (let y = -128; y < h + 128; y += 42.67) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s > 0 ? 0 : w, y); c.lineTo(s > 0 ? w : 0, y + 85.33); c.stroke(); } }
  });
  wrap.wrapS = wrap.wrapT = THREE.RepeatWrapping; wrap.repeat.set(2, 1.5);
  const hilt = new THREE.Group(); hilt.position.set(rx, Y0 - 0.012, 0); hilt.rotation.z = 0.035; sword.add(hilt);
  const tk = add(new THREE.CylinderGeometry(0.0155, 0.0165, 0.17, 20), phong('#ffffff', 25, '#555555', { map: wrap }), 0, -0.085, 0, hilt); tk.scale.z = 0.78;
  add(new THREE.CylinderGeometry(0.0172, 0.0172, 0.012, 20), gold, 0, -0.006, 0, hilt).scale.z = 0.82;
  const cap = add(new THREE.SphereGeometry(0.0178, 18, 10), gold, 0, -0.17, 0, hilt); cap.scale.set(1, 0.6, 0.85);
  const cord = new THREE.Group(); cord.position.set(0, -0.176, 0); hilt.add(cord);
  const red = phong('#c3182c', 30, '#ff9a9a');
  add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.045, 6), red, 0, -0.022, 0, cord);
  add(new THREE.SphereGeometry(0.007, 10, 8), gold, 0, -0.048, 0, cord);
  add(new THREE.CylinderGeometry(0.004, 0.0095, 0.045, 10), red, 0, -0.074, 0, cord);

  // ── 깨어남 효과: 칼 둘레 빛 · 번개 줄기(한 번에 그림) · 휘두른 자리 잔상
  const halo = keep(new THREE.Mesh(new THREE.PlaneGeometry(0.2, LEN * 1.35), new THREE.MeshBasicMaterial({ map: fxTex('glow'), color: '#ff2038', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
  halo.position.set(0.006, Y0 + LEN * 0.52, 0); halo.visible = false; g.add(halo);
  const ARCS = 4, SEG = 11, ap = new Float32Array(ARCS * (SEG + 1) * 6), au = [], ai = [];
  for (let a = 0; a < ARCS; a++) for (let i = 0; i <= SEG; i++) { au.push(0, i / SEG, 1, i / SEG); if (i < SEG) { const q = (a * (SEG + 1) + i) * 2; ai.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(au, 2)); ag.setIndex(ai);
  const arcTex = canvasTex(64, 8, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,20,50,0)'); q.addColorStop(0.36, 'rgba(255,40,64,.75)'); q.addColorStop(0.47, '#fff'); q.addColorStop(0.53, '#fff'); q.addColorStop(0.64, 'rgba(255,40,64,.75)'); q.addColorStop(1, 'rgba(255,20,50,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); });
  const arcs = keep(new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ map: arcTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
  arcs.frustumCulled = false; arcs.visible = false; g.add(arcs);
  const TR = 16, tp = new Float32Array(TR * 6), tc = new Float32Array(TR * 6), ti = [];
  for (let i = 0; i < TR - 1; i++) { const q = i * 2; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const trg = new THREE.BufferGeometry(); trg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); trg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); trg.setIndex(ti);
  const trail = keep(new THREE.Mesh(trg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
  trail.frustumCulled = false; trail.visible = false; trail.matrixWorldAutoUpdate = false; g.add(trail); // 점을 세상 기준으로 적으므로 칼을 안 따라감
  const hist = [], colA = new THREE.Color();

  let level = 0, want = 0, hitT = -9, hitK = 0, hitNow = null, wakeT = -9, wakeNow = false, last = 0, arcAt = -9, cutAt = -9;
  const jolt = (n, now) => { // 번개 줄기 다시 긋기
    for (let a = 0; a < ARCS; a++) {
      const on = a < n, y0 = Y0 + Math.random() * LEN * 0.45, y1 = y0 + LEN * (0.25 + Math.random() * 0.4), wd = on ? 0.008 + Math.random() * 0.007 : 0, z = (a % 2 ? 1 : -1) * 0.014;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, y = Math.min(Y0 + LEN, y0 + (y1 - y0) * u), x = bow(y) + (Math.random() - 0.5) * 0.085 * Math.sin(Math.PI * (0.12 + u * 0.76)), q = (a * (SEG + 1) + i) * 6, k = wd * Math.sin(Math.PI * Math.min(1, u * 1.0 + 0.02));
        ap[q] = x - k; ap[q + 1] = y; ap[q + 2] = z; ap[q + 3] = x + k; ap[q + 4] = y; ap[q + 5] = z;
      }
    }
    ag.attributes.position.needsUpdate = true; arcAt = now;
  };
  const U = g.userData;
  U.gripY = AT[1] + GRIP; U.pair = 'samurai'; U.baked = true; // baked = 조각 합치기(charBake.js)에서 뺌: 칼날 재질이 따로라서
  U.hit = (grade) => { hitNow = grade || 'good'; };
  U.setRally = (n) => { const w = n >= 20 ? 2 : n >= 10 ? 1 : 0; if (w > want) wakeNow = true; want = w; return wakeNow; };
  U.setBlade = (lo, hi) => { uCut.value.set(lo <= 0 ? -9 : Y0 + lo * LEN, hi >= 1 ? 9 : Y0 + hi * LEN); cutAt = performance.now(); };
  U.bladeY = (u) => AT[1] + Y0 + u * LEN; // 어깨 기준 높이 (반대 손이 칼날을 훑을 때)
  U.tick = (t) => {
    const dt = Math.max(0, Math.min(0.1, t - last)); last = t;
    if (performance.now() - cutAt > 250) uCut.value.set(-9, 9); // 연출이 중간에 끊겨도 칼날이 돌아오게
    if (hitNow) { hitT = t; hitK = { perfect: 1, hard: 1, good: 0.55 }[hitNow] ?? 0.3; hitNow = null; }
    if (wakeNow) { wakeT = t; wakeNow = false; }
    level += (want - level) * (1 - Math.exp(-dt * 7));
    const hk = hitK * Math.exp(-Math.max(0, t - hitT) * 9), wk = t - wakeT < 1.2 ? Math.exp(-(t - wakeT) * 4) : 0, calm = lite.step >= 1, full = uCut.value.x < -1 && uCut.value.y > 1;
    const beat = calm ? 0.9 : 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 23);
    bm.emissiveIntensity = (level * 0.62 * beat + hk * 0.9 + wk * 1.6);
    halo.visible = full && level + hk + wk > 0.05;
    halo.material.opacity = Math.min(0.85, level * 0.2 * beat + hk * 0.3 + wk * 0.7);
    halo.scale.set(1 + wk * 0.8 + level * 0.12, 1 + wk * 0.15, 1);
    const n = calm ? (wk > 0.1 || hk > 0.3 ? 2 : 0) : wk > 0.08 ? 4 : level > 1.5 ? 3 : hk > 0.15 ? 2 : level > 0.5 && Math.sin(t * 5.3) + Math.sin(t * 8.7) > 0.5 ? 1 : 0;
    arcs.visible = full && n > 0;
    if (arcs.visible && (t - arcAt > 0.055 || t < arcAt)) jolt(n, t);
    cord.rotation.z = Math.sin(t * 2.1) * 0.12 + hk * 0.9; cord.rotation.x = Math.sin(t * 1.7 + 1) * 0.1;
    // 잔상: 빠르게 휘두를 때만
    const a = new THREE.Vector3(0, Y0 + LEN * 0.35, 0), b = new THREE.Vector3(bow(Y0 + LEN), Y0 + LEN * 0.99, 0); g.localToWorld(a); g.localToWorld(b);
    const p = hist[0];
    if (p && (p.b.distanceTo(b) > 1.1 || t < p.t)) hist.length = 0;
    if (!p || t > p.t) hist.unshift({ t, a, b, v: p && dt > 0 ? b.distanceTo(p.b) / dt : 0 });
    while (hist.length > TR || (hist.length && t - hist[hist.length - 1].t > 0.16)) hist.pop();
    let show = 0;
    colA.set(level > 0.5 ? '#ff2a40' : S === STYLES.black ? '#a8303c' : '#aeb8cc');
    for (let i = 0; i < TR; i++) {
      const h = hist[Math.min(i, hist.length - 1)]; if (!h) break;
      const e = i < hist.length ? cl((h.v - 2.2) / 5) * (1 - (t - h.t) / 0.16) * (0.5 + 0.25 * level) : 0; show = Math.max(show, e);
      h.a.toArray(tp, i * 6); h.b.toArray(tp, i * 6 + 3);
      tc[i * 6] = tc[i * 6 + 1] = tc[i * 6 + 2] = 0; tc[i * 6 + 3] = colA.r * e; tc[i * 6 + 4] = colA.g * e; tc[i * 6 + 5] = colA.b * e;
    }
    trail.visible = full && !calm && show > 0.02;
    if (trail.visible) { trg.attributes.position.needsUpdate = trg.attributes.color.needsUpdate = true; }
  };
  return g;
}

// ── 칼 쥐는 자세: 손이 H(가슴 기준 m)에 오고 칼끝이 rot 방향을 보게 하는 어깨 값. rot = [위아래 ap, 좌우 ay, 손목 ar] (순서 YXZ, 손목 +90° = 칼끝이 왼쪽)
const eu = new THREE.Euler(0, 0, 0, 'YXZ'), vh = new THREE.Vector3();
const armAt = (H, rot) => { vh.set(0, AT[1] + GRIP, AT[2]).applyEuler(eu.set(rot[0], rot[1], rot[2], 'YXZ')); return [H[0] - vh.x, H[1] - vh.y, H[2] - vh.z]; };
// 칼날 위 u(0 뿌리~1 끝)의 자리 (반대 손)
const onBlade = (pos, rot, u) => { const y = Y0 + u * LEN; vh.set(bow(y), AT[1] + y, AT[2]).applyEuler(eu.set(rot[0], rot[1], rot[2], 'YXZ')); return [pos[0] + vh.x, pos[1] + vh.y, pos[2] + vh.z]; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const HOLD_W = { // 이름 = [손 자리, 방향]
  low: [[0.34, 0.66, -0.3], [-0.5, -0.5, -1.15]], // 오른쪽 아래로 늘어뜨림
  waist: [[-0.1, 0.66, -0.3], [1.72, -0.35, 0]], // 왼쪽 허리, 칼끝은 등 뒤로 (발도)
  after: [[0.4, 0.78, -0.26], [0, 0.35, -1.62]], // 베고 난 뒤 오른쪽으로 쭉
  cross: [[0.27, 0.86, -0.34], [0, 0.08, 1.5]], // 몸 앞에 가로로
  shine: [[0.36, 0.78, -0.22], [-0.2, -0.25, -0.62]], // 마지막: 비껴 든 칼
};
// 이름 a → b를 k만큼 간 자세
export function hold(a, b = a, k = 0) { const H = mix(HOLD_W[a][0], HOLD_W[b][0], k), rot = mix(HOLD_W[a][1], HOLD_W[b][1], k); return { pos: armAt(H, rot), rot }; }
// ✋ 빛의 납도: 몸 앞에 가로로 든 칼날을 반대 손이 뿌리→끝으로 훑으면 지나간 자리가 꺼짐. k 0~1
export function wipe(h, model, k) {
  const u = 0.06 + 0.98 * ss(k), off = onBlade(h.pos, h.rot, Math.min(1, u));
  model.userData.setBlade(k <= 0 ? 0 : u, 1);
  return [off[0], off[1] - 0.005, off[2] - 0.035];
}
// 🏆 승리 포즈 '천뢰일섬 : 납도'(mythicEmotes/samurai.js)용. CLICK = 찰칵 시각 → { armPos, armRot, leftHand|null }
export function katanaVictory(model, t, CLICK) {
  const wipe0 = 1.5, wipe1 = CLICK - 0.04, up = ss((t - 0.95) / 0.5), back = ss((t - 3.95) / 0.5);
  const h = back > 0 ? hold('cross', 'shine', back) : hold('low', 'cross', up);
  let left = null;
  if (back > 0) model.userData.setBlade(0, ss((t - 4.2) / 0.35) + 0.0001); // 번개와 함께 다시 켜짐
  else if (t > 0.95) { const q = wipe(h, model, (t - wipe0) / (wipe1 - wipe0)); left = mix([-0.28, 0.72, -0.15], q, up); if (t > CLICK) left = mix(q, [-0.24, 0.6, -0.16], ss((t - CLICK - 0.3) / 0.5)); }
  return { armPos: h.pos, armRot: h.rot, leftHand: left, rotY: 3.85 - 0.7 * ss((t - CLICK - 0.22) / 0.1) }; // 카메라에 앞모습이 보이게 (장면이 바뀔 때 방향도 바꿈)
}
// 🎬 컷신 '천뢰일섬'(motion/cutPose.js) · 🏓 포인트 마무리용: poses.js 자세 값에 덮어쓰기
const toPose = (p, h, left, rest, k = 1) => { const m = (a, b) => a + (b - a) * k; p.ap = m(p.ap, h.rot[0]); p.ay = m(p.ay, h.rot[1]); p.ar = m(p.ar, h.rot[2]); p.ax = m(p.ax, h.pos[0] - 0.19); p.ayy = m(p.ayy, h.pos[1] - 0.98); p.az = m(p.az, h.pos[2]); if (left) { p.ox = m(p.ox, left[0] - rest.x); p.oy = m(p.oy, left[1] - rest.y); p.oz = m(p.oz, left[2] - rest.z); } };
export function katanaCut(c, p, e, D, ST) {
  const M = c.paddleModel, rest = c.hands.rest, u = M.userData;
  if (e < ST.land) { toPose(p, hold('waist'), null, rest, ss((e - 0.2) / 0.28)); return; } // 공 앞에서 숨 고르기 → 발도 자세
  const up = ss((e - ST.back - 0.12) / 0.22), h = hold('after', 'cross', up);
  const q = e > ST.back + 0.12 && e < ST.click + 0.1 ? wipe(h, M, (e - ST.back - 0.3) / (ST.click - ST.back - 0.3)) : null;
  if (e >= ST.click + 0.1) u.setBlade(0, ss((e - ST.click - 0.12) / 0.14) + 0.0001); // 탁구대로 돌아가며 다시 켜짐
  toPose(p, h, q && mix([rest.x, rest.y, rest.z], q, up), rest);
}
export const POINT_LEN = 1.5;
export function katanaPoint(c, p, e) { // 포인트를 땄을 때 (1.5초): 한 번 휙 → 훑어서 끄기 '찰칵'(0.95초) → 다시 켜짐
  const M = c.paddleModel, rest = c.hands.rest, up = ss((e - 0.22) / 0.2), h = hold('after', 'cross', up);
  const q = e < 1.1 ? wipe(h, M, (e - 0.42) / 0.5) : null;
  if (e >= 1.1) M.userData.setBlade(0, ss((e - 1.1) / 0.25) + 0.0001);
  toPose(p, h, q && mix([rest.x, rest.y, rest.z], q, up), rest);
  return p;
}
