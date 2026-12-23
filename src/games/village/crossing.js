// 🌫️ 광장 ↔ 마을 사이 화면 시안 (docs/dev/village.md 26-11의 2-2) — 주소에 ?cross=fog | snow | tunnel 일 때만. 없으면 지금 눈보라 그대로
//  세 안의 같은 점: 다리를 달리는 3D 장면 안에서 시작 → 불러오는 동안에도 내 차 뒷모습(찍은 그림)이 같은 자리에서 계속 달림 → 반대편 다리에서 걷힘
//  · 안개/눈 = 장면의 안개(scene.fog)를 그리는 순간에만 짙게 바꿈 + 화면 가득한 판 3장(하늘 가림·흐르는 결) · 터널 = 다리 위 돌 터널(진짜 3D)
import * as THREE from 'three';

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('cross');
export const CROSS = ['fog', 'snow', 'tunnel'].includes(q) ? q : null;
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const TONE = { fog: [0xe3ebf1, 0x4d5f8c, 2.5, 15], snow: [0xe8eff8, 0x7288b8, 4, 24], tunnel: [0x2a2522, 0x2a2522, 4, 24] }; // 낮 색 · 밤 색 · 가장 짙을 때 안개 시작·끝(m)
export const crossColor = (night, kind = CROSS) => new THREE.Color(TONE[kind][0]).lerp(new THREE.Color(TONE[kind][1]), night);

/* ── 짙어지는 안개·눈 */
let noise = null;
function noiseTex() { // 구름결 (이어 붙는 무늬)
  if (noise) return noise;
  const n = 128, d = new Uint8Array(n * n * 4), lat = {}; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const f of [4, 8, 16, 32]) lat[f] = Float32Array.from({ length: f * f }, rnd);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = 0.5; for (const f of [4, 8, 16, 32]) { const u = (x / n) * f, w = (y / n) * f, i = Math.floor(u), j = Math.floor(w), p = ss(u - i), r = ss(w - j), L = (I, J) => lat[f][(J % f) * f + (I % f)]; v += a * ((L(i, j) * (1 - p) + L(i + 1, j) * p) * (1 - r) + (L(i, j + 1) * (1 - p) + L(i + 1, j + 1) * p) * r); a *= 0.5; }
    const k = (y * n + x) * 4; d[k] = d[k + 1] = d[k + 2] = Math.min(255, v * 270); d[k + 3] = 255;
  }
  noise = new THREE.DataTexture(d, n, n); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true; return noise;
}
const VS = 'uniform float dist; varying vec2 p; void main(){ p = position.xy; vec4 v = vec4(p.x / projectionMatrix[0][0], p.y / projectionMatrix[1][1], -1.0, 1.0); v.xyz *= dist; gl_Position = projectionMatrix * v; p.x *= projectionMatrix[1][1] / projectionMatrix[0][0]; }';
const FS = `uniform sampler2D map; uniform vec3 color; uniform float t, base, wisp, snow; varying vec2 p;
float flow(float o){ float s = 0.0; for (int i = 0; i < 2; i++) { float h = fract(t * 0.22 + float(i) * 0.5 + o); s += texture2D(map, p * mix(0.42, 0.13, h) + vec2(0.31 * float(i) + o, o * 1.7)).r * (1.0 - abs(2.0 * h - 1.0)); } return s; }
float rnd(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  float a = base + wisp * smoothstep(0.42, 0.78, flow(0.13)); vec3 c = color;
  if (snow > 0.0) { vec2 q = p - vec2(0.0, 0.1); float r = max(length(q), 0.02), an = atan(q.y, q.x) / 6.2832 + 0.5, m = 0.0;
    for (int j = 0; j < 3; j++) { float n = 26.0 + 17.0 * float(j), u = an * n + float(j) * 0.37, id = floor(u), z = log(r) * n / 6.2832 - t * (3.2 + 0.9 * float(j)) + rnd(vec2(id, float(j))) * 40.0, k = floor(z); if (rnd(vec2(id + 0.5, k)) > snow) continue; vec2 f = vec2(fract(u) - 0.3 - 0.4 * rnd(vec2(k, id)), (fract(z) - 0.5) * 0.75); float w = 0.08 + 0.1 * rnd(vec2(k, id + 3.0)); m += smoothstep(w, w * 0.35, length(f)); }
    m = min(1.0, m) * smoothstep(0.12, 0.75, r); c = mix(c, vec3(1.0), m); a = max(a, m * 0.95); }
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
  #include <colorspace_fragment>
}`;
export function createHaze(scene, kind = CROSS) {
  if (kind !== 'fog' && kind !== 'snow') return null;
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(2, 2), far = TONE[kind], col = new THREE.Color(), keep = { c: new THREE.Color(), n: 0, f: 0 }; let k = 0, held = false;
  const L = [120, 11, 2.4].map((dist, i) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, uniforms: { map: { value: noiseTex() }, color: { value: col }, dist: { value: dist }, t: { value: 0 }, base: { value: 0 }, wisp: { value: 0 }, snow: { value: 0 } } })); m.frustumCulled = false; m.renderOrder = 900 + i; m.userData.noBake = true; g.add(m); return m.material.uniforms; });
  g.visible = false; scene.add(g);
  // 안개는 '그리는 순간'에만 바꿈 → 하늘·날씨 코드가 매 프레임 정하는 값과 안 싸움
  const b0 = scene.onBeforeRender, a0 = scene.onAfterRender;
  scene.onBeforeRender = function (...a) { b0.apply(this, a); const F = scene.fog; if (!k || held || !F) return; held = true; keep.c.copy(F.color); keep.n = F.near; keep.f = F.far; const e = Math.pow(k, 0.75); F.far = keep.f * Math.pow(far[3] / keep.f, e); F.near = keep.n * Math.pow(far[2] / keep.n, e); F.color.lerp(col, ss(k * 2.5)); L[0].dist.value = Math.max(far[3], F.far * 0.98); };
  scene.onAfterRender = function (...a) { if (held) { held = false; scene.fog.color.copy(keep.c); scene.fog.near = keep.n; scene.fog.far = keep.f; } a0.apply(this, a); };
  return {
    set(to, night, now = performance.now() / 1000) {
      k = Math.min(1, Math.max(0, to)); g.visible = k > 0.002; if (!g.visible) return; col.copy(crossColor(night, kind)); const t = now % 1000;
      for (const u of L) u.t.value = t; const s = kind === 'snow';
      L[0].base.value = ss(k * 1.35); L[1].wisp.value = (s ? 0.35 : 0.75) * ss(k * 1.6); L[2].wisp.value = (s ? 0.22 : 0.42) * ss(k * 1.3 - 0.15);
      if (s) { L[2].snow.value = 0.02 + 0.3 * k; L[1].snow.value = 0.02 + 0.36 * k; }
    },
    get k() { return k; },
    dispose() { g.removeFromParent(); geo.dispose(); g.children.forEach((m) => m.material.dispose()); scene.onBeforeRender = b0; scene.onAfterRender = a0; },
  };
}

/* ── 돌 터널: P = 길 점 [x, y, z] 줄, 네 번째 = 폭 배수 (P[0] = 들어가는 문) · W = 안쪽 반폭 · H = 안쪽 높이 */
export function buildTunnel(P, W, H) {
  const g = new THREE.Group(), c = new THREE.Color(), seg = 14, up = H - W; g.name = 'crossTunnel';
  const arch = Array.from({ length: seg + 1 }, (_, i) => { const a = Math.PI * (i / seg); return [W * Math.cos(a), up + W * Math.sin(a)]; }), ring = [[W, 0], ...arch, [-W, 0]];
  const dir = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
  const at = (i, o, h) => { const d = dir(i), p = P[i]; o *= p[3] ?? 1; return [p[0] - d[1] * o, p[1] + h, p[2] + d[0] * o]; };
  const mesh = (mat) => { const pos = [], col = []; return { quad(a, b, d, e, h1, h2 = h1) { [[a, h1], [b, h1], [d, h2], [a, h1], [d, h2], [e, h2]].forEach(([p, h]) => { pos.push(...p); c.set(h); col.push(c.r, c.g, c.b); }); }, done() { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.computeVertexNormals(); const m = new THREE.Mesh(G, mat); m.userData.noBake = true; g.add(m); } }; };
  const inn = mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), ext = mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }));
  for (let i = 0; i < P.length - 1; i++) {
    const lit = i % 3 === 1, rib = i % 3 === 0; // 등 있는 칸이 밝음
    for (let j = 0; j < ring.length - 1; j++) { const [o1, h1] = ring[j], [o2, h2] = ring[j + 1], hi = (h1 + h2) / 2 / H; inn.quad(at(i, o1, h1), at(i, o2, h2), at(i + 1, o2, h2), at(i + 1, o1, h1), rib ? 0x4a4038 : lit ? (hi < 0.75 ? 0x8a6a48 : 0x5e4c3a) : 0x574838); ext.quad(at(i, o1 * 1.16, h1 * 1.1), at(i, o2 * 1.16, h2 * 1.1), at(i + 1, o2 * 1.16, h2 * 1.1), at(i + 1, o1 * 1.16, h1 * 1.1), hi > 0.72 ? 0xf4f8ff : 0x9a928e); }
    inn.quad(at(i, W, 0.075), at(i, -W, 0.075), at(i + 1, -W, 0.075), at(i + 1, W, 0.075), lit ? 0x4b4744 : 0x35363c);
    if (i % 2 === 0) inn.quad(at(i, 0.07, 0.09), at(i, -0.07, 0.09), at(i + 1, -0.07, 0.09), at(i + 1, 0.07, 0.09), 0xb9b2a4);
    if (lit) for (const s of [1, -1]) { const o = s * (W - 0.06), h = up * 0.95; inn.quad(at(i, o, h), at(i, o, h + 0.22), at(i + 1, o, h + 0.22), at(i + 1, o, h), 0xffd68a); }
  }
  const e = P.length - 1; for (let j = 0; j < ring.length - 1; j++) inn.quad(at(e, 0, 0), at(e, ...ring[j]), at(e, ...ring[j + 1]), at(e, 0, 0), 0x0d0b0a);
  // 문: 둥근 돌띠 + 눈 얹힘
  const d = dir(0), F = (o, h, k) => { const p = at(0, o, h); return [p[0] - d[0] * k, p[1], p[2] - d[1] * k]; };
  for (let j = 0; j < ring.length - 1; j++) { const [o1, h1] = ring[j], [o2, h2] = ring[j + 1], R = (o, h, s) => [o * s, h > up ? up + (h - up) * s : h], a = R(o1, h1, 1.27), b = R(o2, h2, 1.27), tone = j % 2 ? 0xa59d98 : 0x8d8581;
    ext.quad(F(o1, h1, 0.5), F(o2, h2, 0.5), F(...b, 0.5), F(...a, 0.5), tone); ext.quad(F(...a, 0.5), F(...b, 0.5), F(...b, -0.5), F(...a, -0.5), h1 > up ? 0xffffff : tone); ext.quad(F(o1, h1, 0.5), F(o2, h2, 0.5), F(o2, h2, -0.02), F(o1, h1, -0.02), 0x6d6460); }
  inn.done(); ext.done(); return g;
}

/* ── 지금 보이는 자리에서 차만 오려 찍기 (검은 바탕·흰 바탕 두 번 → 투명도) */
const LAYER = 9;
export function snapCar(ren, scene, cam, groups) {
  const cv = ren.domElement, k = Math.min(1, 1280 / cv.width), w = Math.round(cv.width * k), h = Math.round(cv.height * k), get = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, w, h); return [c, g, g.getImageData(0, 0, w, h)]; };
  const bg = scene.background, mask = cam.layers.mask, cc = ren.getClearColor(new THREE.Color()).clone(), ca = ren.getClearAlpha(), sh = ren.shadowMap.autoUpdate;
  for (const g of groups) g.traverse((o) => o.layers.enable(LAYER)); scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); });
  scene.background = null; ren.shadowMap.autoUpdate = false; cam.layers.set(LAYER);
  const shot = (hex) => { ren.setClearColor(hex, 1); ren.render(scene, cam); return get(); };
  const [c, g, A] = shot(0x000000), [, , B] = shot(0xffffff);
  scene.background = bg; ren.shadowMap.autoUpdate = sh; cam.layers.mask = mask; ren.setClearColor(cc, ca); for (const o of groups) o.traverse((m) => m.layers.disable(LAYER));
  const a = A.data, b = B.data; for (let i = 0; i < a.length; i += 4) { const al = 255 - Math.max(0, b[i + 1] - a[i + 1]); if (al < 8) { a[i + 3] = 0; continue; } for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, (a[i + j] * 255) / al); a[i + 3] = al; }
  g.putImageData(A, 0, 0); return c;
}

/* ── 불러오는 동안의 막 (stormScreen.js의 막 안에 넣음, 움직임은 CSS = home.css .cx-*) */
// 발밑 다리: 난간 · 눈 · 찻길 (멀수록 안개에 묻힘) + 흐르는 가운데 점선
const ROADPIC = `<div class="cx-road"><svg viewBox="-100 0 200 100" preserveAspectRatio="none"><path class="r3" d="M-5 0 H5 L150 100 H-150Z"/><path class="r2" d="M-4 0 H4 L112 100 H-112Z"/><path class="r1" d="M-3 0 H3 L74 100 H-74Z"/></svg><div class="cx-dash"><i></i></div></div>`;
let puff = null;
function puffPic() { // 안개 덩이 그림 한 장
  if (puff) return puff; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), d = noiseTex().image.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - n / 2, y - n / 2) / (n / 2), v = d[((y >> 1) * 128 + (x >> 1)) * 4] / 255, i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * ss(1 - r) * ss((v - 0.3) * 2.2); }
  g.putImageData(im, 0, 0); return (puff = c.toDataURL());
}
// from·to = 떠나는 쪽·닿는 쪽의 밤 정도 (0 낮 ~ 1 밤)
export function crossCover(cover, car, from, to) {
  if (!CROSS) return; const s = cover.querySelector('.hm-storm'); s.querySelector('.cx')?.remove(); s.classList.add('cx-on', `cx-${CROSS}`);
  const el = document.createElement('div'); el.className = 'cx'; const n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join('');
  el.innerHTML = `<div class="cx-bg" style="background:${crossColor(from).getStyle()}"></div><div class="cx-bg cx-to" style="background:${crossColor(to).getStyle()}"></div>${CROSS === 'tunnel'
    ? `<div class="cx-deep"></div>${ROADPIC}${n(7, (i) => `<svg class="cx-ring" style="--i:${i}" viewBox="-100 -120 200 140"><path d="M-62 14 V-46 A62 62 0 0 1 62 -46 V14" fill="none" stroke="#5a4a3b" stroke-width="5"/><path d="M-59 -50 V-38 M59 -50 V-38" stroke="#ffd68a" stroke-width="4" stroke-linecap="round"/><path d="M-59 -44 h.01 M59 -44 h.01" stroke="#ffb64d" stroke-opacity=".22" stroke-width="26" stroke-linecap="round"/></svg>`)}`
    : `${ROADPIC}${n(6, (i) => `<i class="cx-lamp" style="--i:${i >> 1};--s:${i % 2 ? 1 : -1}"></i>`)}`}<div class="cx-car"></div>${CROSS === 'fog' ? n(6, (i) => `<i class="cx-puff" style="--i:${i};--x:${[-34, 30, -12, 38, -40, 10][i]};--y:${[8, -6, 22, 18, -10, -16][i]};background-image:url(${puffPic()})"></i>`) : ''}`;
  if (car) { // 도착하는 쪽 밝기로 물든 차를 한 장 더 겹쳐 서서히 바꿈
    const b = document.createElement('canvas'), g = b.getContext('2d'); b.width = car.width; b.height = car.height; b.className = 'cx-to'; if (to < from) g.filter = 'brightness(1.7)'; g.drawImage(car, 0, 0); g.filter = 'none';
    if (to > from) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = CROSS === 'tunnel' ? 'rgba(24,18,16,.35)' : 'rgba(26,36,78,.5)'; g.fillRect(0, 0, b.width, b.height); }
    const w = document.createElement('div'); w.append(car); if (Math.abs(to - from) > 0.2) w.append(b); el.querySelector('.cx-car').append(w);
  } s.insertBefore(el, s.querySelector('.hs-sky').nextSibling);
}
export function crossOff(cover) { const s = cover.querySelector('.hm-storm'); s?.classList.remove('cx-on', `cx-${CROSS}`); s?.querySelector('.cx')?.remove(); }
