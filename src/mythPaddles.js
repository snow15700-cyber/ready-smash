// 🔴 신화 시리즈 탁구채 (docs/dev/paddle-myth.md). 지금은 시안(/paddle-mock.html)에서만 씀 — 아직 아이템 아님
// 보기만 다름: 공이 맞는 자리 = 모델 원점(기본 탁구채 판 가운데). 손 자리만 아래로 내림(userData.gripY → hands.js syncPaddle)
//   userData: gripY · pair(짝 시리즈) · tick(t) · hit(grade) · setRally(n) 랠리 수(10·20에서 깨어남) · setGlow(lo, hi, k) 번개가 남은 구간 0~1과 억지로 켜는 세기(안 부르면 저절로 원래대로) · glint(k) 칼끝 반짝
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, rng } from './util.js';
import { fxTex } from './fx.js';
import { lite } from './plazaLook.js';

const Y0 = -0.19, LEN = 0.74, W = 0.044, TH = 0.006, GRIP = -0.255; // 칼날 뿌리 · 길이 · 너비 · 두께(반) · 손 자리
const AT = [0, 0.15, -0.4]; // 어깨에서 본 모델 원점 (scene.js custom)
// 조각을 한 색으로 칠함 (합쳐서 한 번에 그리려고 색을 꼭짓점에 적음)
export const paint = (geo, color, m) => { const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); q.clearGroups(); q.applyMatrix4(m); const c = new THREE.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
export const keep = (o) => { o.userData.fxKeep = true; return o; };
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
const S = { body: ['#0d0a12', '#2a2230'], ridge: '#55485e', hamon: '#ff3a46', edge: '#ffd9d2', vein: '#ff2136', spec: '#ffb0b0', wrap: '#7a0f1d', skin: '#1a1216', tsuba: '#2b2530' }; // 적뢰도(赤雷刀): 검은 칼날 + 붉은 날 무늬 (1/2 사용자 확정)
const wave = (v) => 0.25 + 0.045 * Math.sin(v * 41) + 0.03 * Math.sin(v * 97 + 1) + 0.02 * Math.sin(v * 173);
function bladeTex() {
  return canvasTex(64, 512, (c, w, h) => {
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
function veinTex() { // 깨어날 때 칼날에 떠오르는 번개 금
  return canvasTex(64, 512, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.scale(0.5, 0.5); w *= 2; h *= 2;
    const r = rng(7);
    const line = (x, y, n, lw) => {
      const pts = [[x, y]];
      for (let i = 0; i < n; i++) { x = Math.max(8, Math.min(w - 8, x + (r() - 0.5) * 66)); y -= 20 + r() * 34; pts.push([x, y]); if (lw > 3 && r() < 0.4) line(x, y, 4, 2); }
      for (const [k, col] of [[3.4, S.vein], [1, '#fff0ea']]) { c.globalAlpha = k > 1 ? 0.5 : 1; c.strokeStyle = col; c.lineWidth = lw * k; c.lineJoin = 'bevel'; c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.stroke(); }
    };
    line(70, h, 40, 5); line(36, h * 0.62, 20, 3.5);
  });
}

export function makeKatana() {
  const g = new THREE.Group(), sword = new THREE.Group();
  sword.rotation.y = -0.38; // 평소엔 칼 면이 보이게 (벨 때는 slash.js가 setEdge로 칼날을 앞으로)
  g.add(sword);
  const phong = (color, shininess, specular, o = {}) => new THREE.MeshPhongMaterial({ color, shininess, specular, ...o });
  const add = (geo, m, x, y, z, p = sword) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };

  // ── 칼날 (uGlow: 이 구간만 번개가 빛남. 칼날 자체는 늘 보임 — 사라지면 오류처럼 보여서 1/2 사용자가 바꿈)
  const uGlow = { value: new THREE.Vector2(-9, 9) }, vein = veinTex();
  const bm = phong('#ffffff', 130, S.spec, { map: bladeTex(), emissive: '#ffffff', emissiveMap: vein, emissiveIntensity: 0, side: THREE.DoubleSide });
  bm.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = uGlow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBladeY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBladeY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBladeY;\nuniform vec2 uGlow;')
      .replace('#include <map_fragment>', '#include <map_fragment>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat lit = step(uGlow.x, vBladeY) * step(vBladeY, uGlow.y);\nfloat burn = max(0.0, 1.0 - min(abs(vBladeY - uGlow.x), abs(uGlow.y - vBladeY)) / 0.035);\ntotalEmissiveRadiance = totalEmissiveRadiance * lit + vec3(1.5, 0.45, 0.4) * burn * burn;');
  };
  bm.customProgramCacheKey = () => 'katana';
  add(bladeGeo(), bm, 0, 0, 0);

  // ── 코등이(네 잎 + 번개 구멍) · 금 고리 · 자루(끈 감기) · 자루 끝 · 붉은 술
  // 그리는 횟수를 줄이려고 금속·술은 색을 꼭짓점에 칠해 한 덩어리로 합침 (칼 전체 = 칼날·자루·금속·술 4번)
  const rx = bow(Y0), vcol = phong('#ffffff', 60, '#d8c0a8', { vertexColors: true });
  const M = (x, y, z, o = {}) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, 0, 0)), new THREE.Vector3(...(o.s || [1, 1, 1])));
  const GOLD = '#d9a441', RED = '#c3182c';
  const sh = new THREE.Shape();
  for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 2, r = 0.04 * (1 + 0.09 * Math.cos(a * 4)); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.9); }
  for (const s of [-1, 1]) { const h = new THREE.Path(); [[0.018, 0.014], [0.03, 0.004], [0.025, 0.002], [0.033, -0.012], [0.02, -0.001], [0.025, 0.002]].forEach(([x, y], i) => h[i ? 'lineTo' : 'moveTo'](x * s, y * s)); sh.holes.push(h); }
  const tsuba = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 4 });
  const wrap = canvasTex(64, 128, (c, w, h) => {
    c.scale(0.5, 0.5); w *= 2; h *= 2;
    c.fillStyle = S.skin; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let y = 4; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) c.fillRect(x, y, 3, 3);
    for (const [lw, col] of [[22, '#00000066'], [17, S.wrap]]) { c.strokeStyle = col; c.lineWidth = lw; for (let y = -128; y < h + 128; y += 42.67) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s > 0 ? 0 : w, y); c.lineTo(s > 0 ? w : 0, y + 85.33); c.stroke(); } }
  });
  wrap.wrapS = wrap.wrapT = THREE.RepeatWrapping; wrap.repeat.set(2, 1.5);
  const hilt = new THREE.Group(); hilt.position.set(rx, Y0 - 0.012, 0); hilt.rotation.z = 0.035; sword.add(hilt);
  const tk = add(new THREE.CylinderGeometry(0.0155, 0.0165, 0.17, 14), phong('#ffffff', 25, '#555555', { map: wrap }), 0, -0.085, 0, hilt); tk.scale.z = 0.78;
  add(mergeGeometries([
    paint(tsuba, S.tsuba, M(0, 0.007, 0, { rx: Math.PI / 2 })), paint(new THREE.TorusGeometry(0.0405, 0.0022, 6, 32), GOLD, M(0, 0.004, 0, { rx: Math.PI / 2, s: [1.08, 0.9, 1] })),
    paint(new THREE.BoxGeometry(W * 0.94, 0.022, TH * 2.9), GOLD, M(-0.002, 0.022, 0)), paint(new THREE.CylinderGeometry(0.0172, 0.0172, 0.012, 14), GOLD, M(0, -0.006, 0, { s: [1, 1, 0.82] })),
    paint(new THREE.SphereGeometry(0.0178, 14, 8), GOLD, M(0, -0.17, 0, { s: [1, 0.6, 0.85] })),
  ]), vcol, 0, 0, 0, hilt);
  const cord = add(mergeGeometries([paint(new THREE.CylinderGeometry(0.0022, 0.0022, 0.045, 5), RED, M(0, -0.022, 0)), paint(new THREE.SphereGeometry(0.007, 8, 6), GOLD, M(0, -0.048, 0)), paint(new THREE.CylinderGeometry(0.004, 0.0095, 0.045, 8), RED, M(0, -0.074, 0))]), vcol, 0, -0.176, 0, hilt);

  // ── 깨어남 효과: 칼 둘레 빛 · 번개 줄기(한 번에 그림) · 휘두른 자리 잔상
  const halo = keep(new THREE.Mesh(new THREE.PlaneGeometry(0.2, LEN * 1.35), new THREE.MeshBasicMaterial({ map: fxTex('glow'), color: '#ff2038', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
  halo.position.set(0.006, Y0 + LEN * 0.52, 0); halo.visible = false; g.add(halo);
  const glint = keep(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('star4'), color: '#ffe3de', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  glint.position.set(bow(Y0 + LEN), Y0 + LEN * 0.985, 0); glint.visible = false; sword.add(glint); // '찰칵' 때만 칼끝이 반짝
  const ARCS = 4, SEG = 11, ap = new Float32Array(ARCS * (SEG + 1) * 6), au = [], ai = [];
  for (let a = 0; a < ARCS; a++) for (let i = 0; i <= SEG; i++) { au.push(0, i / SEG, 1, i / SEG); if (i < SEG) { const q = (a * (SEG + 1) + i) * 2; ai.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(au, 2)); ag.setIndex(ai);
  const arcTex = canvasTex(64, 8, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,20,50,0)'); q.addColorStop(0.36, 'rgba(255,40,64,.75)'); q.addColorStop(0.47, '#fff'); q.addColorStop(0.53, '#fff'); q.addColorStop(0.64, 'rgba(255,40,64,.75)'); q.addColorStop(1, 'rgba(255,20,50,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); });
  const arcs = keep(new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ map: arcTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
  arcs.frustumCulled = false; arcs.visible = false; g.add(arcs);
  const TR = 14, va = new THREE.Vector3(), vb = new THREE.Vector3(), PT = TR * 2 - 1, tp = new Float32Array(PT * 6), tc = new Float32Array(PT * 6), ti = [];
  for (let i = 0; i < PT - 1; i++) { const q = i * 2; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const trg = new THREE.BufferGeometry(); trg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); trg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); trg.setIndex(ti);
  const trail = keep(new THREE.Mesh(trg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
  trail.frustumCulled = false; trail.visible = false; trail.matrixWorldAutoUpdate = false; g.add(trail); // 점을 세상 기준으로 적으므로 칼을 안 따라감
  const LIFE = 0.18, hist = [], colA = new THREE.Color();

  let level = 0, want = 0, hitT = -9, hitK = 0, hitNow = null, wakeT = -9, wakeNow = false, last = 0, arcAt = -9, cutAt = -9, force = 0, left = 1, glowMid = 0.5, spark = 0;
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
  U.setGlow = (lo, hi, k = 0) => { uGlow.value.set(lo <= 0 ? -9 : Y0 + lo * LEN, hi >= 1 ? 9 : Y0 + hi * LEN); force = k; left = cl(hi) - cl(lo); glowMid = (cl(lo) + cl(hi)) / 2; cutAt = performance.now(); };
  U.glint = (k) => { spark = k; cutAt = performance.now(); };
  U.slash = 'katana'; // 공을 칠 때 베는 동작 (motion/slash.js)
  let edgeAt = -999;
  U.setEdge = (a) => { U.edge = a; sword.rotation.y = a; edgeAt = performance.now(); };
  U.bladeY = (u) => AT[1] + Y0 + u * LEN; // 어깨 기준 높이 (반대 손이 칼날을 훑을 때)
  U.tick = (t) => {
    const dt = Math.max(0, Math.min(0.1, t - last)); last = t;
    if (performance.now() - cutAt > 250) { uGlow.value.set(-9, 9); force = spark = 0; left = 1; glowMid = 0.5; } // 연출이 중간에 끊겨도 원래대로
    if (performance.now() - edgeAt > 60) sword.rotation.y += (-0.38 - sword.rotation.y) * (1 - Math.exp(-dt * 14)); // 컷신·승리 포즈에선 다시 면이 보이게
    if (hitNow) { hitT = t; hitK = { perfect: 1, hard: 1, good: 0.55 }[hitNow] ?? 0.3; hitNow = null; }
    if (wakeNow) { wakeT = t; wakeNow = false; }
    level += (want - level) * (1 - Math.exp(-dt * 7));
    const hk = hitK * Math.exp(-Math.max(0, t - hitT) * 9), wk = t - wakeT < 1.2 ? Math.exp(-(t - wakeT) * 4) : 0, calm = lite.step >= 1, full = left > 0.98, lit = Math.max(level, force * 1.6);
    const beat = calm ? 0.9 : 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 23);
    bm.emissiveIntensity = (lit * 0.62 * beat + hk * 0.9 + wk * 1.6);
    halo.visible = left > 0.05 && lit + hk + wk > 0.05;
    halo.material.opacity = Math.min(0.85, lit * 0.2 * beat + hk * 0.3 + wk * 0.7);
    halo.scale.set(1 + wk * 0.8 + level * 0.12, (1 + wk * 0.15) * left, 1); halo.position.y = Y0 + LEN * (full ? 0.52 : glowMid);
    glint.visible = spark > 0.01; if (glint.visible) { glint.scale.setScalar(0.34 * spark); glint.material.rotation = spark * 0.8; }
    const n = calm ? (wk > 0.1 || hk > 0.3 ? 2 : 0) : wk > 0.08 ? 4 : level > 1.5 ? 3 : hk > 0.15 ? 2 : level > 0.5 && Math.sin(t * 5.3) + Math.sin(t * 8.7) > 0.5 ? 1 : 0;
    arcs.visible = full && n > 0;
    if (arcs.visible && (t - arcAt > 0.055 || t < arcAt)) jolt(n, t);
    cord.rotation.z = Math.sin(t * 2.1) * 0.12 + hk * 0.9; cord.rotation.x = Math.sin(t * 1.7 + 1) * 0.1;
    // 잔상: 빠르게 휘두를 때만
    const a = g.localToWorld(va.set(0, Y0 + LEN * 0.4, 0)), b = g.localToWorld(vb.set(0, Y0 + LEN * 0.99, 0));
    const p = hist[0];
    if (p && (p.b.distanceTo(b) > 1.3 || t < p.t)) hist.length = 0;
    if (!hist[0] || t > hist[0].t) { const o = hist.length >= TR ? hist.pop() : { a: new THREE.Vector3(), b: new THREE.Vector3() }, l = hist[0]; o.v = l && dt > 0 ? b.distanceTo(l.b) / dt : 0; o.t = t; o.a.copy(a); o.b.copy(b); o.w = performance.now() - edgeAt > 60 ? 0.2 : U.power; /* 컷신·승리 포즈에선 은은하게 */ hist.unshift(o); }
    while (hist.length && t - hist[hist.length - 1].t > LIFE) hist.pop();
    let show = 0;
    colA.set(level > 0.5 ? '#ff2a40' : '#c23a46');
    const H = (i) => hist[Math.max(0, Math.min(hist.length - 1, i))], mid = (a, b, c, d) => (9 * (b + c) - a - d) / 16; // 사이 점을 부드럽게 채워 각지지 않게
    if (hist.length) for (let i = 0; i < PT; i++) {
      const j = i >> 1, h = H(j), n = H(j + 1), odd = i & 1, on = j < hist.length - (odd ? 1 : 0), tt = odd ? (h.t + n.t) / 2 : h.t;
      for (let k = 0; k < 3; k++) { const ax = 'xyz'[k]; tp[i * 6 + k] = odd ? mid(H(j - 1).a[ax], h.a[ax], n.a[ax], H(j + 2).a[ax]) : h.a[ax]; tp[i * 6 + 3 + k] = odd ? mid(H(j - 1).b[ax], h.b[ax], n.b[ax], H(j + 2).b[ax]) : h.b[ax]; }
      const e = on ? cl((h.v - 2.2) / 5) * Math.max(0, 1 - (t - tt) / LIFE) * Math.min(1, (0.5 + 0.2 * level) * h.w) : 0, hot = e * e * 0.3; show = Math.max(show, e);
      tc[i * 6] = colA.r * e * 0.1; tc[i * 6 + 1] = tc[i * 6 + 2] = 0; tc[i * 6 + 3] = colA.r * e * 1.15 + hot; tc[i * 6 + 4] = colA.g * e * 1.15 + hot; tc[i * 6 + 5] = colA.b * e * 1.15 + hot; // 칼끝 쪽은 하얗게 달아오름
    }
    trail.visible = show > 0.02; // 칼자국은 삼각형 52개뿐이라 화질을 낮춰도 둠 (베기 종류가 이걸로 갈려 보임)
    if (trail.visible) { trg.attributes.position.needsUpdate = trg.attributes.color.needsUpdate = true; }
  };
  return g;
}

// ── 칼 쥐는 자세: 손이 H(가슴 기준 m)에 오고 칼끝이 rot 방향을 보게 하는 어깨 값. rot = [위아래 ap, 좌우 ay, 손목 ar] (순서 YXZ, 손목 +90° = 칼끝이 왼쪽)
const eu = new THREE.Euler(0, 0, 0, 'YXZ'), vh = new THREE.Vector3();
const armAt = (H, rot) => { vh.set(0, AT[1] + GRIP, AT[2]).applyEuler(eu.set(rot[0], rot[1], rot[2], 'YXZ')); return [H[0] - vh.x, H[1] - vh.y, H[2] - vh.z]; };
// 칼날 위 u(0 뿌리~1 끝)의 자리 (반대 손)
const onBlade = (pos, rot, u, plain) => { const y = plain ? GRIP + 0.05 + 0.15 * u : Y0 + u * LEN; /* plain = 보통 탁구채의 판 (광장 감정표현) */ vh.set(bow(y), AT[1] + y, AT[2]).applyEuler(eu.set(rot[0], rot[1], rot[2], 'YXZ')); return [pos[0] + vh.x, pos[1] + vh.y, pos[2] + vh.z]; };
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
// ✋ 번개 납도: 몸 앞에 가로로 든 칼날을 반대 손이 뿌리→끝으로 훑으면 지나간 자리의 번개만 꺼짐(칼날은 그대로). k 0~1, lit = 번개 세기(깨어나기 전이어도 훑기 직전에 켜 둠)
const flash = (a) => (a < 0 || a > 0.3 ? 0 : Math.sin(Math.PI * Math.sqrt(a / 0.3))); // 칼끝 반짝
export function wipe(h, model, k, lit = 1) {
  const u = 0.06 + 0.98 * ss(k), off = onBlade(h.pos, h.rot, Math.min(1, u), model.userData.plain);
  model.userData.setGlow(k <= 0 ? 0 : u, 1, lit);
  return [off[0], off[1] - 0.005, off[2] - 0.035];
}
// 🏆 승리 포즈 '천뢰일섬 : 납도'(mythicEmotes/samurai.js)용. CLICK = 찰칵 시각 → { armPos, armRot, leftHand|null }
export function katanaVictory(model, t, CLICK) {
  const wipe0 = 1.5, wipe1 = CLICK - 0.04, up = ss((t - 0.95) / 0.5), back = ss((t - 3.95) / 0.5);
  const h = back > 0 ? hold('cross', 'shine', back) : hold('low', 'cross', up);
  let left = null;
  if (back > 0) model.userData.setGlow(0, ss((t - 4.2) / 0.35), 1); // 샤미센과 함께 번개가 다시 켜짐
  else if (t > 0.95) { const q = wipe(h, model, (t - wipe0) / (wipe1 - wipe0), up); model.userData.glint(flash(t - CLICK)); left = mix([-0.28, 0.72, -0.15], q, up); if (t > CLICK) left = mix(q, [-0.24, 0.6, -0.16], ss((t - CLICK - 0.3) / 0.5)); }
  return { armPos: h.pos, armRot: h.rot, leftHand: left, rotY: 3.85 - 0.7 * ss((t - CLICK - 0.22) / 0.1) }; // 카메라에 앞모습이 보이게 (장면이 바뀔 때 방향도 바꿈)
}
// 😀 광장 감정표현(mythicEmotes/samurai.js playPlaza, 4초): 허리에서 뽑아 베기(0.45초) → 칼날을 훑어 번개 끄기 → CLICK에 '찰칵' → 번개가 다시 켜지며 비껴 듦
export const PLAZA_CUT = 0.45, KATANA_GRIP = [0, AT[1] + GRIP, AT[2]];
export function katanaPlaza(model, t, CLICK) {
  const wipe0 = 1.05, up = ss((t - 0.72) / 0.32), back = ss((t - CLICK - 0.75) / 0.45), cut = cl((t - PLAZA_CUT + 0.05) / 0.13);
  const h = back > 0 ? hold('cross', 'shine', back) : t < 0.72 ? hold('waist', 'after', cut * cut * (3 - 2 * cut)) : hold('after', 'cross', up);
  let left = null;
  if (back > 0) { model.userData.setGlow(0, ss((t - CLICK - 0.85) / 0.35), 1); left = mix([-0.24, 0.6, -0.16], [-0.27, 0.78, -0.12], back); }
  else if (t > 0.72) { const q = wipe(h, model, (t - wipe0) / (CLICK - 0.04 - wipe0), up); model.userData.glint(flash(t - CLICK)); left = t > CLICK ? mix(q, [-0.24, 0.6, -0.16], ss((t - CLICK - 0.3) / 0.45)) : mix([-0.28, 0.72, -0.15], q, up); }
  return { armPos: h.pos, armRot: h.rot, left };
}
// 🎬 컷신 '천뢰일섬'(motion/cutPose.js) · 🏓 포인트 마무리용: poses.js 자세 값에 덮어쓰기
export const toPose = (p, h, left, rest, k = 1) => { const m = (a, b) => a + (b - a) * k; p.ap = m(p.ap, h.rot[0]); p.ay = m(p.ay, h.rot[1]); p.ar = m(p.ar, h.rot[2]); p.ax = m(p.ax, h.pos[0] - 0.19); p.ayy = m(p.ayy, h.pos[1] - 0.98); p.az = m(p.az, h.pos[2]); if (left) { p.ox = m(p.ox, left[0] - rest.x); p.oy = m(p.oy, left[1] - rest.y); p.oz = m(p.oz, left[2] - rest.z); } };
export function katanaCut(c, p, e, D, ST) {
  const M = c.paddleModel, rest = c.hands.rest, u = M.userData;
  if (e < ST.land) { toPose(p, hold('waist'), null, rest, ss((e - 0.2) / 0.28)); return; } // 공 앞에서 숨 고르기 → 발도 자세
  const up = ss((e - ST.back - 0.12) / 0.22), h = hold('after', 'cross', up);
  const q = e > ST.back + 0.12 && e < ST.click + 0.1 ? wipe(h, M, (e - ST.back - 0.3) / (ST.click - ST.back - 0.3)) : null;
  if (e > ST.back) u.glint(flash(e - ST.click));
  if (e >= ST.click + 0.1) u.setGlow(0, ss((e - ST.click - 0.12) / 0.14), 1); // 탁구대로 돌아가며 번개가 다시 켜짐
  toPose(p, h, q && mix([rest.x, rest.y, rest.z], q, up), rest);
}
export const POINT_LEN = 1.5;
export function katanaPoint(c, p, e) { // 포인트를 땄을 때 (1.5초): 한 번 휙 → 손으로 훑어 번개 끄기 '찰칵'(0.95초)
  const M = c.paddleModel, rest = c.hands.rest, up = ss((e - 0.22) / 0.2), h = hold('after', 'cross', up);
  const q = e < 1.1 ? wipe(h, M, (e - 0.42) / 0.5, ss(e / 0.3)) : null;
  if (e >= 1.1) M.userData.setGlow(0, ss((e - 1.1) / 0.25)); // 깨어난 칼이면 번개가 다시 돎
  M.userData.glint(flash(e - 0.93));
  toPose(p, h, q && mix([rest.x, rest.y, rest.z], q, up), rest);
  return p;
}
