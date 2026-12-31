/* 32-neon-hi.js — 네온 출근길 '높음' 그래픽 (12/27, docs/dev/commute/hi-look.md)
   - 차선 네온·벽 위 하늘색 띠·빛 줄기·나는 차·도심 표지판 다리·박자·굽은 길·장면 순서는 지금 것 그대로. 도로 면·풍경·하늘만 바꿔 끼움
   - 장면(노을 0 · 터널 1 · 다리 2 · 도심 3)마다 '보이는 z 구간'(uZ)만 셰이더에 넘김 → 물체를 하나씩 숨기지 않음 (21-gaiden.js sceneAtBeat와 같은 규칙)
   - 도로 반사: 간판·네온관이 있는 자리를 작은 그림(z × 높이)에 찍어 두고, 젖은 길이 그 그림을 비춤 → 실제 간판 자리와 맞음 */
(function () {
if (!window.HiKit || !window.CURVE_GLSL || !window.gaidenParts) return;
const { U, split, rnd, R, clamp, V3, Pile, M4, envOf, TONE, f } = HiKit;
const SEG = 104, Z0 = -960, LEN2 = 1040;                         // 노을·도심의 건물·간판·가로등: z -960 ~ 80 을 104m 토막 10개로 섞음 (18-neon-city.js mix, 06c-road-mix.js)
const LEN = 520, TOP = -440, CELL = 16.25;                     // 배경 한 바퀴 (18-neon-city.js SPAN과 같음) · 터널 고리 간격 (32칸)
const PAL = [[1.0, 0.075, 0.62], [0.06, 0.86, 1.0], [0.44, 0.22, 1.0], [1.0, 0.36, 0.06], [0.08, 0.34, 1.0], [1.0, 0.70, 0.14]];   // 분홍 하늘 보라 주황 파랑 노랑
const palOf = hex => { const i = { [NEON_KIT.NEON.pink]: 0, [NEON_KIT.NEON.cyan]: 1, [NEON_KIT.NEON.violet]: 2, [NEON_KIT.NEON.orange]: 3, [NEON_KIT.NEON.blue]: 4 }[hex]; return i == null ? 5 : i; };
const N = { uS: { value: 0 }, uP: { value: 0 }, uE: { value: 0.5 }, uFar: { value: 0 }, uSplit: { value: new V3(-9999, 0, 0) }, uRef: { value: null }, uFogC: { value: new THREE.Color() }, uEdge: { value: 0 }, uMix: { value: new Float32Array(8) } };
const RANGE = [0, 1, 2, 3].map(() => ({ value: new THREE.Vector2(-9999, 9999) }));
const KEYS = ['city', 'tunnel', 'bridge', 'downtown'];

const G_PAL = `vec3 pal(float i) { return i < 0.5 ? vec3(${PAL[0]}) : i < 1.5 ? vec3(${PAL[1]}) : i < 2.5 ? vec3(${PAL[2]}) : i < 3.5 ? vec3(${PAL[3]}) : i < 4.5 ? vec3(${PAL[4]}) : vec3(${PAL[5]}); }
vec3 ringCol(float i) { return pal(mod(floor(mod(i, 32.0) / 2.0), 4.0)); }
float h2(vec2 p) { p = fract(p * vec2(0.1231, 0.4562) + 0.17); p += dot(p, p + 4.532); return fract(p.x * p.y * 7.13); }
`.replace(/vec3\(([^)a-z]+)\)/g, (m, a) => `vec3(${a.split(',').map(x => f(x)).join(',')})`);
const WRAP = `uniform float uS; uniform vec2 uZ;\nfloat wrapZ(float o) { return mod(o + uS - (${f(TOP)}), ${f(LEN)}) + (${f(TOP)}); }\n`;
const MIXED = `uniform float uS; uniform vec2 uZ;\nfloat wrapZ(float o) { return o + modelMatrix[3].z; }\n`;            // 섞는 장면: 토막이 밀린 거리만 더함
const isMix = scene => scene === 0 || scene === 3;
// 자리 잡기: q = 굽기 전 자리, z0 = 물체 z. 장면 구간 밖이면 화면 밖으로 보냄
const PLACE = `vec4 mvPosition = viewMatrix * curveWorld(vec4(q, 1.0)); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
  if (z0 <= uZ.x || z0 > uZ.y) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`;
function mat(scene, vs, fs, o = {}) {
    const m = new THREE.ShaderMaterial(Object.assign({ fog: true, uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), CURVE_U, N, { uT: U.uT, uN: U.uN, uZ: RANGE[scene] }, o.uniforms || {}),
        vertexShader: CURVE_GLSL + (o.mix ? MIXED : WRAP) + '#include <fog_pars_vertex>\n' + vs,
        fragmentShader: 'uniform sampler2D uN; uniform float uT, uP, uE;\n#include <fog_pars_fragment>\n' + TONE + '\n' + G_PAL + fs }, o.set || {}));
    m.userData.curved = true; return m;
}
const geoOf = (list, idx) => { const g = new THREE.BufferGeometry(); Object.entries(list).forEach(([k, [a, n]]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n))); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g; };
const meshOf = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (order) o.renderOrder = order; return o; };

/* ---------- 반사 그림: 가로 = z(1040m, 섞지 않는 장면은 520m를 두 번), 세로 = 장면 4 × 양쪽 2 × 높이 32칸(2m) ---------- */
const RW = 1024, RH = 32, ref = new Float32Array(RW * RH * 8 * 3);
function glowAt(scene, sd, z, y, w, h, c, k, again) {          // z 가운데, y 가운데, 폭, 높이
    if (!isMix(scene) && !again) glowAt(scene, sd, z + LEN, y, w, h, c, k, true);
    const row = (scene * 2 + (sd > 0 ? 1 : 0)) * RH, u0 = ((z - TOP) % LEN2 + LEN2) % LEN2 / LEN2 * RW, v0 = y / 2, su = w / 2 / LEN2 * RW + 0.6, sv = h / 4 + 0.5;
    for (let j = 0; j < RH; j++) { const dv = Math.max(0, Math.abs(j + 0.5 - v0) - sv), a = Math.exp(-dv * dv * 0.6); if (a < 0.02) continue;
        for (let i = Math.floor(u0 - su - 5); i <= u0 + su + 5; i++) { const du = Math.max(0, Math.abs(i + 0.5 - u0) - su), b = a * Math.exp(-du * du * 0.45) * k, q = ((row + j) * RW + (i + RW * 2) % RW) * 3; if (b > 0.01) for (let n = 0; n < 3; n++) ref[q + n] += c[n] * b; } }
}
function refTex() {
    const d = new Uint8Array(RW * RH * 8 * 4); for (let i = 0; i < RW * RH * 8; i++) { for (let n = 0; n < 3; n++) d[i * 4 + n] = clamp(Math.sqrt(ref[i * 3 + n] / 2)) * 255; d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, RW, RH * 8, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/* ---------- 도로 (모든 장면 공통) + 도심 인도 ---------- */
const ROAD_FS = `varying vec3 vW, vGn; uniform sampler2D uRef; uniform float uS, uFar, uEdge, uMix[8]; uniform vec3 uSplit;
float homeZ(float z) { float j = floor((uEdge - z) / ${f(SEG)}), m = uMix[0]; for (int i = 1; i < 8; i++) if (float(i) <= j) m = uMix[i]; return z - m; }   // 화면 자리 → 섞기 전 자리
vec3 seen(float sc, float sd, float z, float y) { float v = clamp(y / 2.0, 0.6, 31.4) + (sc * 2.0 + step(0.0, sd)) * 32.0; vec3 c = texture2D(uRef, vec2((z - (${f(TOP)})) / ${f(LEN2)}, v / 256.0)).rgb; return c * c * 2.0; }
vec3 street(vec3 P, vec3 r, float sc, float pud) {
  float tun = step(abs(sc - 1.0), 0.5), bri = step(abs(sc - 2.0), 0.5), W = tun > 0.5 ? 14.8 : bri > 0.5 ? 13.5 : sc < 0.5 ? 25.0 : 19.0, sd = r.x < 0.0 ? -1.0 : 1.0;
  float t = max(sd * W - P.x, 0.0) / 1.0; t = (sd * W - P.x) / (abs(r.x) < 0.0015 ? 0.0015 * sd : r.x); float y = P.y + r.y * t, z = P.z + r.z * t, far = exp(-t / (tun > 0.5 ? 120.0 : 150.0));
  float e = max(r.y, 0.0); vec3 sky = mix(vec3(0.62, 0.17, 0.42), vec3(0.085, 0.045, 0.24), smoothstep(0.0, 0.45, e)); sky += vec3(1.1, 0.42, 0.16) * pow(max(dot(r, normalize(vec3(0.094, 0.05, -1.0))), 0.0), 90.0);
  vec3 wall = sc < 0.5 ? vec3(0.052, 0.032, 0.105) : vec3(0.040, 0.026, 0.085); float H = (sc < 0.5 ? (sd < 0.0 ? 26.0 : 3.0) : 62.0) * (0.6 + 0.8 * texture2D(uN, vec2((z - uS) / 130.0, 0.2 + 0.4 * sd)).r);
  float hz = tun + bri > 0.5 ? z - uS : homeZ(z);
  vec3 lit = (seen(sc, sd, hz, y) * 0.5 + seen(sc, sd, hz, y * 0.72 + 0.8) * 0.28 + seen(sc, sd, hz, y * 1.35 + 1.5) * 0.22) * step(y, 66.0) * (0.75 + 0.5 * uE) * (0.85 + 0.5 * uP);
  if (tun > 0.5) {
    vec3 c = vec3(0.020, 0.012, 0.052) + lit * far; { vec3 wl = c; float up = smoothstep(7.5, 14.0, y), tc = (12.8 - P.y) / max(r.y, 0.002), x = P.x + r.x * tc, zc = (P.z + r.z * tc - uS - (${f(TOP)})) / ${f(CELL)}, k = abs(fract(zc + 0.5) - 0.5) * ${f(CELL)}; c = vec3(0.020, 0.012, 0.052) + pal(2.0) * exp(-pow(abs(abs(x) - 4.0) * 1.5, 2.0)) * 0.9 + ringCol(floor(zc + 0.5)) * exp(-k * k * 0.30) * (0.28 + 0.6 * uP); c *= exp(-tc / 130.0); c = mix(wl, c, up); }
    return c;
  }
  if (bri > 0.5) return sky * 0.85 + lit * far;
  float b = (1.0 - smoothstep(H - 5.0, H + 5.0, y)) * far; return mix(sky, wall, b * 0.9) + lit * far;
}
void main() {
  vec3 n = normalize(vGn), Vd = cameraPosition - vW; float dist = length(Vd); Vd /= dist; vec2 p = vec2(vW.x, vW.z - uS), aa = fwidth(vW.xz) + 0.0001; float ax = abs(p.x), farK = smoothstep(18.0, 100.0, dist);
  float sc = vW.z < uSplit.x ? uSplit.z : uSplit.y, tun = step(abs(sc - 1.0), 0.5);
  vec4 nA = texture2D(uN, p / 104.0), nB = texture2D(uN, p / 26.0), nC = texture2D(uN, p / 6.5); float g1 = texture2D(uN, p / 1.625).b;
  vec3 amb = tun > 0.5 ? vec3(0.34, 0.24, 0.80) * 0.55 : vec3(0.62, 0.42, 1.0), col;
  if (n.y > 0.5 && ax < 12.8 || ax > 13.6 && n.y > 0.5) {
    bool walk = ax > 13.6; vec3 alb = vec3(0.066, 0.060, 0.094) * (0.72 + 0.34 * nB.r + 0.26 * nA.a) * (0.70 + 0.60 * mix(g1 * (nC.b * 0.5 + 0.25) * 2.0, 0.5, farK));
    float lane = abs(fract(p.x / 6.0) - 0.5) * 6.0, tr = smoothstep(0.75, 0.0, abs(lane - 0.95)), pud = smoothstep(0.47, 0.60, nB.r * 0.62 + nA.g * 0.42 + tr * 0.05 + smoothstep(1.8, 0.2, 12.8 - ax) * 0.10);
    float jz = abs(fract(p.y / 26.0) - 0.5) * 26.0, joint = (1.0 - smoothstep(0.16, 0.18 + aa.y, jz)) * min(1.0, 0.4 / aa.y); if (!walk) alb = mix(alb, vec3(0.018, 0.016, 0.028), joint * 0.8);
    if (walk) { vec2 tq = p / vec2(0.90, 0.65); tq.x += 0.5 * mod(floor(tq.y), 2.0); vec2 tf = abs(fract(tq) - 0.5), ta = aa / vec2(0.90, 0.65); alb = vec3(0.125, 0.105, 0.185) * (0.7 + 0.5 * h2(floor(tq))) * (0.8 + 0.4 * g1); alb *= 1.0 - 0.5 * max(smoothstep(0.478 - ta.x, 0.494, tf.x), smoothstep(0.468 - ta.y, 0.490, tf.y)) * (1.0 - smoothstep(0.25, 0.8, max(ta.x, ta.y))); }
    col = alb * amb;
    vec2 wn = (nC.rg - 0.5) * 0.060 + (texture2D(uN, p / 1.625 + 0.3).rg - 0.5) * 0.070; wn = mix(wn, wn * 0.10, pud) * mix(1.0, 0.5, farK);
    vec3 nn = normalize(vec3(wn.x, 1.0, wn.y * (1.0 - 0.65 * tun))), r = reflect(-Vd, nn); r.y = abs(r.y) + 0.003;
    float fr = (0.075 + 0.62 * pow(1.0 - clamp(dot(Vd, nn), 0.0, 1.0), 2.6)) * mix(0.60, 1.0, pud);
    vec3 rf = street(vW, r, sc, pud); col = mix(col * (1.0 - 0.3 * pud), rf, clamp(fr, 0.0, 0.8));
    col += pal(1.0) * exp(-max(12.8 - ax, 0.0) * 0.95) * (0.040 + 0.05 * uP) * (0.6 + 0.8 * g1) * step(ax, 13.0);          // 벽 위 네온 띠가 바닥을 물들임
    if (tun > 0.5) { float zc = (p.y - (${f(TOP)})) / ${f(CELL)}, k = (fract(zc + 0.5) - 0.5) * ${f(CELL)}; col += ringCol(floor(zc + 0.5)) * exp(-k * k * 0.10) * (0.030 + 0.13 * uP) * (0.5 + g1); }
  } else {                                                                                                                // 낮은 벽: 콘크리트 판 + 위쪽 네온 빛
    float jt = abs(fract(p.y / 3.25) - 0.5), y = vW.y; vec3 alb = vec3(0.150, 0.130, 0.225) * (0.70 + 0.32 * nC.g + 0.26 * g1); alb *= 1.0 - 0.5 * smoothstep(0.488 - aa.y / 3.25, 0.494, jt) * (1.0 - smoothstep(0.1, 0.5, aa.y / 3.25)); alb *= 0.45 + 0.6 * clamp(y, 0.0, 1.0);
    col = alb * amb * (0.75 + 0.25 * n.y) + alb * pal(1.0) * (0.35 + 0.6 * exp(-(1.0 - clamp(y, 0.0, 1.0)) * 2.2)) * (0.9 + 0.8 * uP);
    float rz = abs(fract(p.y / 13.0) - 0.5) * 13.0; col += pal(3.0) * (1.0 - smoothstep(0.10, 0.12 + aa.y, rz)) * step(0.45, y) * step(y, 0.62) * min(1.0, 0.3 / aa.y) * 0.9;        // 주황 반사판
  }
  gl_FragColor = vec4(tone(col), 1.0);
  #include <fog_fragment>
}`;
function strip(profile, z0, z1, segs, cells) {                 // 단면을 길이로 뽑음. cells = 조각마다 따로 흐름(도심 인도·터널)
    const pos = [], nor = [], o = [], idx = [];
    const put = (za, zb, sg, oz) => { for (let i = 0; i + 1 < profile.length; i++) { const a = profile[i], b = profile[i + 1]; if (!a || !b) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
        for (let s = 0; s <= sg; s++) { const z = za + (zb - za) * s / sg, k = pos.length / 3; pos.push(a[0], a[1], z, b[0], b[1], z); nor.push(nx, ny, 0, nx, ny, 0); o.push(oz, oz); if (s < sg) idx.push(k, k + 1, k + 3, k, k + 3, k + 2); } } };
    if (cells) for (let c = 0; c < cells; c++) put(0, -LEN / cells, segs, TOP + (c + 1) * LEN / cells); else put(z0, z1, segs, 0);
    return geoOf({ position: [pos, 3], normal: [nor, 3], aO: [o, 1] }, idx);
}
function roadMeshes() {
    const P = [[-13.5, -1.8], [-13.4, 0], [-13.4, 1], [-12.8, 1], [-12.8, 0], [12.8, 0], [12.8, 1], [13.4, 1], [13.4, 0], [13.5, -1.8]];
    const vsStill = 'varying vec3 vW, vGn; void main() { vec3 q = position; float z0 = 0.0; vW = q; vGn = normal; ' + PLACE.replace(/if \(z0.*/, '') + ' }';
    const vsCell = 'attribute float aO; varying vec3 vW, vGn; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vW = q; vGn = normal; ' + PLACE + ' }', both = { set: { side: THREE.DoubleSide } };
    const walk = strip([[-20, -0.12], [-13.6, -0.12], null, [13.6, -0.12], [20, -0.12]], 0, 0, 6, 13);
    return [meshOf(strip(P, 60, -600, 110), mat(0, vsStill, ROAD_FS, both), 3), meshOf(walk, mat(3, vsCell, ROAD_FS, both), 3)];
}

/* ---------- 건물 ----------
   aB(종류, 난수, 면 폭, 꼭대기 y) · aN(모서리 네온 색, 띠 색, 네모 테 색, 난수) — 색 -1 = 없음. 창·벽·네온관은 셰이더가 그림 */
const FACE_VS = `attribute vec4 aB, aN; attribute vec3 aC; attribute float aO; varying vec3 vN, vP, vC; varying vec2 vU; varying vec4 vB, vNe;
void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vN = normal; vP = q; vU = uv; vB = aB; vNe = aN;
  float v = modelMatrix[3].y; vB.y = fract(aB.y + v * 0.377); vC = aC * (0.86 + 0.28 * fract(aB.y * 7.3 + v * 0.618));   // 같은 토막이 다시 와도 불 켜진 창·벽 밝기가 다름 (네온관 색은 길에 비치므로 그대로)
  ${PLACE} }`;
const FACE_FS = `varying vec3 vN, vP, vC; varying vec2 vU; varying vec4 vB, vNe; uniform float uS, uShop;
float box(vec2 q, vec2 lo, vec2 hi, vec2 a) { vec2 k = smoothstep(lo - a, lo + a, q) * (1.0 - smoothstep(hi - a, hi + a, q)); return k.x * k.y; }
vec3 tube(float d, float px, vec3 c) { d = abs(d); float w = 0.11, core = (1.0 - smoothstep(w, w + px * 1.2, d)) * min(1.0, w * 2.4 / px); return (c * (core * 2.4 + 0.55 * exp(-d * 1.5) + 0.12 * exp(-d * 0.42)) + vec3(0.9) * core * 0.45); }
void main() {
  vec3 n = normalize(vN), V = normalize(cameraPosition - vP), T = vec3(n.z, 0.0, -n.x); float type = vB.x, seed = floor(vB.y * 97.0) + (abs(n.x) > 0.5 ? 13.0 : 0.0), W = vB.z, y = vU.y, H = vB.w;
  if (n.y > 0.5) { gl_FragColor = vec4(tone(vC * vec3(0.62, 0.42, 1.0) * 0.9), 1.0);
  #include <fog_fragment>
  return; }
  vec2 Vt = vec2(dot(V, T), V.y) / max(dot(V, n), 0.06), fw = fwidth(vU) + 0.0005; float px = max(fw.x, fw.y);
  bool shop = uShop > 0.5 && y > 0.0 && y < 4.4 && abs(n.x) > 0.5;
  vec2 cell = shop ? vec2(4.2, 4.4) : type < 0.5 ? vec2(3.2, 3.6) : type < 1.5 ? vec2(1.8, 3.6) : vec2(2.6, 3.3), lo = shop ? vec2(0.05, 0.08) : type < 0.5 ? vec2(0.16, 0.22) : type < 1.5 ? vec2(0.05, 0.24) : vec2(0.22, 0.16), hi = shop ? vec2(0.95, 0.72) : type < 0.5 ? vec2(0.84, 0.80) : type < 1.5 ? vec2(0.95, 0.86) : vec2(0.78, 0.86);
  vec2 g = vec2(vU.x, y + (shop ? 0.0 : 36.0)) / cell, id = floor(g), q = g - id, aa = fw / cell; float blur = smoothstep(0.22, 0.75, max(aa.x, aa.y)), cov = (hi.x - lo.x) * (hi.y - lo.y); if (y > H - 1.4) { blur = 1.0; cov = 0.0; }
  float win = mix(box(q, lo, hi, aa * 0.7), cov, blur), n1 = texture2D(uN, vU / 26.0 + vB.y).g, n2 = texture2D(uN, vU / 5.2 + vB.y).b, n3 = texture2D(uN, vec2(vU.x / 3.0, y / 30.0) + vB.y).r;
  vec3 wall = vC * (0.70 + 0.36 * n1 + 0.22 * n2) * (0.82 + 0.30 * n3); wall *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.02 + aa.y, abs(q.y - 0.04))) * (1.0 - blur);
  float side = step(0.5, abs(n.x)); vec3 light = mix(vec3(0.52, 0.30, 0.86), vec3(0.62, 0.40, 1.02), clamp(y / 50.0, 0.0, 1.0)) * mix(0.72, 1.0, side) + vec3(1.0, 0.24, 0.50) * side * 0.26 * smoothstep(-10.0, 40.0, y) + vec3(0.30, 0.10, 0.52) * exp(-max(y, 0.0) / 9.0);
  vec3 c = wall * light;
  if (win > 0.003) {
    vec2 gq = q - Vt * (shop ? 0.18 : 0.24) / cell; float ins = mix(box(gq, lo, hi, aa * 0.7), 1.0, blur), fr = 0.10 + 0.75 * pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 3.0); vec3 r = reflect(-V, n);
    vec3 refl = mix(vec3(0.46, 0.13, 0.40), vec3(0.10, 0.055, 0.27), smoothstep(-0.05, 0.5, r.y)) * (0.55 + 0.9 * texture2D(uN, vec2((vP.z - uS) / 104.0, vP.y / 60.0)).r), dark = vec3(0.018, 0.014, 0.048), room = dark;
    float hh = h2(id + seed), pr = shop ? 0.86 : 0.40 * (0.5 + 1.0 * h2(vec2(id.y, seed))), lit = mix(step(hh, pr), shop ? 0.86 : 0.34, blur);
    if (lit > 0.0) { float tn = h2(id * 1.7 + seed + 3.0), hy = clamp((q.y - lo.y) / (hi.y - lo.y), 0.0, 1.0); vec2 in2 = q - Vt * 1.6 / cell;
      vec3 w = tn < 0.56 ? vec3(1.0, 0.60, 0.26) : tn < 0.74 ? vec3(0.30, 0.80, 1.0) : tn < 0.88 ? vec3(1.0, 0.24, 0.66) : vec3(0.58, 0.40, 1.0); w = mix(w, vec3(0.86, 0.52, 0.52), blur * 0.7);
      float stuff = 1.0 - smoothstep(-0.03, 0.03, hy - 0.10 - 0.34 * h2(vec2(floor(in2.x * 4.5), floor(hh * 50.0)))); room = mix(dark, w * (0.40 + 0.55 * hy) * mix(1.0, 0.36, stuff * (1.0 - blur)) * (shop ? 1.5 : 0.95), lit); }
    vec3 gl = mix(room, refl, fr * (1.0 - 0.6 * lit)); float bar = shop ? 1.0 - smoothstep(0.008, 0.012 + aa.x, abs(gq.x - 0.5)) : type < 0.5 ? 1.0 - smoothstep(0.012, 0.016 + aa.x, abs(gq.x - 0.5)) : 0.0, edge = 1.0 - box(gq, lo + 0.02, hi - 0.02, aa * 0.7);
    gl = mix(gl, vec3(0.030, 0.024, 0.060), max(bar, edge) * (1.0 - blur)); c = mix(c, mix(wall * light * mix(0.4, 0.9, step(gq.y, lo.y)), gl, ins), win);
  }
  // 네온관: 모서리 · 층 띠 · 네모 테 (참고 그림의 분홍 네모) + 벽에 번지는 빛
  float beat = 0.72 + 0.22 * uE + (0.25 + 0.45 * uE) * uP; vec3 ne = vec3(0.0);
  if (vNe.x > -0.5) ne += tube(min(vU.x, W - vU.x) - 0.32, fw.x, pal(vNe.x)) + tube(y - (H - 0.55), fw.y, pal(vNe.x));
  if (vNe.y > -0.5) { float s = 14.4, k = y - 5.4 - 3.6 * floor(vNe.w * 3.0); ne += tube((fract(k / s + 0.5) - 0.5) * s, fw.y, pal(vNe.y)); }
  if (vNe.z > -0.5) { vec2 hs = vec2(W * (0.24 + 0.12 * vNe.w), 3.0 + 4.0 * fract(vNe.w * 7.0)), ct = vec2(W * 0.5, min(H - hs.y - 3.0, 9.0 + 16.0 * fract(vNe.w * 3.7))), d = abs(vU - ct) - hs; float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); if (n.x != 0.0 || uShop < 0.5) ne += tube(sd, px, pal(vNe.z)) + tube(sd + 0.7, px, pal(mod(vNe.z + 1.0, 5.0))) * 0.5; }
  c += ne * beat * (shop ? 0.3 : 1.0);
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`;
function Blocks(scene) {
    const A = { position: [[], 3], normal: [[], 3], uv: [[], 2], aB: [[], 4], aN: [[], 4], aC: [[], 3], aO: [[], 1] }, idx = [], GY = -32;
    return {
        add(x, z, w, d, top, neon, tint) {
            const c = [[0.105, 0.075, 0.235], [0.150, 0.072, 0.240], [0.080, 0.070, 0.200], [0.165, 0.085, 0.260]][Math.floor(rnd() * 4)].map(v => v * tint), sd = Math.sign(x), type = Math.floor(rnd() * 3), rr = rnd(), x0 = x - w / 2, x1 = x + w / 2, z0 = -d / 2, z1 = d / 2;
            const quad = (pts, n, W, ys) => { const k = A.position[0].length / 3; pts.forEach((p, i) => { A.position[0].push(...p); A.normal[0].push(...n); A.uv[0].push(i === 1 || i === 2 ? W : 0, ys[i]); A.aB[0].push(type, rr, W, top); A.aN[0].push(...neon); A.aC[0].push(...c); A.aO[0].push(z); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
            const yy = [GY, GY, top, top], sx = sd < 0 ? x1 : x0, za = sd < 0 ? z1 : z0, zb = -za;
            quad([[sx, GY, za], [sx, GY, zb], [sx, top, zb], [sx, top, za]], [-sd, 0, 0], d, yy); quad([[x0, GY, z1], [x1, GY, z1], [x1, top, z1], [x0, top, z1]], [0, 0, 1], w, yy);
            quad([[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], [0, 1, 0], w, yy);
            if (neon[0] >= 0) { const y1 = Math.min(60, top); [z0, z1].forEach(e => glowAt(scene, sd, z + e * 0.95, y1 / 2, 0.8, Math.max(2, y1), PAL[neon[0]], 0.55)); }
        },
        mesh: shop => split(meshOf(geoOf(A, idx), mat(scene, FACE_VS, FACE_FS, { mix: true, uniforms: { uShop: { value: shop ? 1 : 0 } } })), 'aO', 0, city.mix, true),
    };
}
const neonPick = (a, b, c) => { const p = () => [0, 0, 1, 1, 2, 3, 4][Math.floor(rnd() * 7)]; return [rnd() < a ? p() : -1, rnd() < b ? p() : -1, rnd() < c ? p() : -1, rnd()]; };

/* ---------- 간판: 네온 글자 그림 한 장 + 뒤로 번지는 빛 ---------- */
function signAtlas() {
    const { BILLBOARDS, VSIGNS } = GAIDEN_SIGNS, c = document.createElement('canvas'); c.width = 1024; c.height = 1536; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const font = s => `900 ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    const neon = (t, x, y, s, col) => { g.font = font(s); g.shadowColor = col; g.shadowBlur = s * 0.28; g.strokeStyle = col; g.lineWidth = s * 0.13; g.strokeText(t, x, y); g.strokeText(t, x, y); g.shadowBlur = 0; g.lineWidth = s * 0.045; g.strokeStyle = '#fff6ff'; g.strokeText(t, x, y); };
    const panel = (x, y, w, h, col) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#1a0f40'); gr.addColorStop(1, '#2b1250'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.globalAlpha = 0.16; g.fillStyle = col; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.shadowColor = col; g.shadowBlur = 16; g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(x + 12, y + 12, w - 24, h - 24); g.shadowBlur = 0; };
    BILLBOARDS.forEach(([l, col], i) => { const x = i % 2 * 512, y = (i >> 1) * 256; panel(x, y, 512, 256, col); const s = Math.min(160 / l.length * 1.12, 400 / Math.max(...l.map(t => [...t].length)) / 0.72); l.forEach((t, k) => { let q = s; g.font = font(q); while (g.measureText(t).width > 420) g.font = font(--q); neon(t, x + 256, y + 256 * (k + 0.5) / l.length * 0.84 + 256 * 0.08, q, k ? '#ffffff' === col ? col : ['#4ff3ff', '#ffb15a', '#ff4fd8'][i % 3] : col); }); g.restore(); });
    VSIGNS.forEach(([t, col], i) => { const x = i * 128, y = 1024; panel(x, y, 128, 512, col); const ch = [...t], s = Math.min(88, 440 / ch.length); ch.forEach((q, k) => neon(q, x + 64, y + 36 + 440 * (k + 0.5) / ch.length, s, col)); g.restore(); });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
let atlas = null;
function Signs(scene, pile) {
    const A = { position: [[], 3], uv: [[], 2], aO: [[], 1] }, idx = [], B = { position: [[], 3], aQ: [[], 2], aH: [[], 3], aC: [[], 3], aO: [[], 1] }, bi = [], { BILLBOARDS, VSIGNS } = GAIDEN_SIGNS, DARK = [0.040, 0.030, 0.080];
    const quad = (p, uvs, z) => { const k = A.aO[0].length; p.forEach(q => { A.position[0].push(...q); A.aO[0].push(z); }); A.uv[0].push(...uvs); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const halo = (c, u, hw, hh, m, col, k, z) => { const b = B.aO[0].length; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, e]) => { const s = a * (hw + m); B.position[0].push(c[0] + u[0] * s, c[1] + e * (hh + m), c[2] + u[1] * s); B.aQ[0].push(s, e * (hh + m)); B.aH[0].push(hw, hh, m); B.aC[0].push(...col.map(v => v * k)); B.aO[0].push(z); }); bi.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    return {
        board(i, x, y, z, sd, w) {                              // 건물 벽(도로 쪽)에 붙은 큰 전광판
            const h = w / 2, col = PAL[palOf(BILLBOARDS[i][1])], zz = sd * w / 2, u0 = i % 2 / 2 + 0.002, u1 = u0 + 0.496, v1 = 1 - (i >> 1) * 256 / 1536 - 0.001, v0 = v1 - 254 / 1536, X = x - sd * 0.5;
            quad([[X, y - h / 2, -zz], [X, y - h / 2, zz], [X, y + h / 2, zz], [X, y + h / 2, -zz]], [u0, v0, u1, v0, u1, v1, u0, v1], z);
            pile.add(new THREE.BoxGeometry(0.46, h + 0.4, w + 0.4), M4(x - sd * 0.24, y, 0), z, DARK, 0); [-1, 1].forEach(e => pile.add(new THREE.BoxGeometry(0.62, 0.16, w + 0.5), M4(x - sd * 0.31, y + e * (h / 2 + 0.22), 0), z, col, 3));
            halo([x - sd * 0.05, y, 0], [0, 1], w / 2, h / 2, 5, col, 0.34, z); glowAt(scene, sd, z, y, w, h, col, 1.5);
        },
        blade(i, x, y, z, sd, h, off) {                         // 벽에서 튀어나온 세로 간판 (앞뒤 모두 글자)
            const w = h / 4, col = PAL[palOf(VSIGNS[i][1])], c = x - sd * (w / 2 + 0.5), l = c - w / 2, r = c + w / 2, u0 = i / 8 + 0.002, u1 = (i + 1) / 8 - 0.002;
            quad([[l, y - h / 2, off + 0.24], [r, y - h / 2, off + 0.24], [r, y + h / 2, off + 0.24], [l, y + h / 2, off + 0.24]], [u0, 0.001, u1, 0.001, u1, 0.332, u0, 0.332], z);
            pile.add(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.4), M4(c, y, off), z, DARK, 0); [-1, 1].forEach(e => pile.add(new THREE.BoxGeometry(0.12, h + 0.3, 0.5), M4(c + e * (w / 2 + 0.1), y, off), z, col, 3)); pile.add(new THREE.BoxGeometry(0.6, 0.14, 0.14), M4(x - sd * 0.25, y + h * 0.35, off), z, DARK, 0);
            halo([c, y, off - 0.3], [1, 0], w / 2, h / 2, 2.6, col, 0.40, z); glowAt(scene, sd, z + off, y, w, h, col, 1.3);
        },
        halo,
        meshes() {
            atlas = atlas || signAtlas();
            const m = mat(scene, `attribute float aO; varying vec2 vU; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vU = uv; ${PLACE} }`,
                `varying vec2 vU; uniform sampler2D tMap; void main() { vec3 c = texture2D(tMap, vU).rgb; vec2 q = vU * vec2(1024.0, 1536.0) / 5.0; float px = max(fwidth(q.x), fwidth(q.y)), led = mix(1.0 - 0.45 * smoothstep(0.30, 0.52, length(fract(q) - 0.5)), 0.86, smoothstep(0.25, 0.7, px)); float sw = fract(vU.y * 6.0 - uT * 0.22 + floor(vU.x * 2.0) * 0.4); c *= led * (1.10 + 0.22 * uP) * (1.0 + 0.5 * smoothstep(0.06, 0.0, abs(sw - 0.5)));
  gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
}`, { mix: true, uniforms: { tMap: { value: atlas } }, set: { side: THREE.DoubleSide } });
            return [split(meshOf(geoOf(A, idx), m), 'aO', 0, city.mix), split(haloMesh(scene, B, bi), 'aO', 0, city.mix)];
        },
    };
}
function haloMesh(scene, B, bi) {
    return meshOf(geoOf(B, bi), mat(scene, `attribute vec2 aQ; attribute vec3 aH, aC; attribute float aO; varying vec2 vQ; varying vec3 vH, vC; varying float vF; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vQ = aQ; vH = aH; vC = aC; ${PLACE} vF = 1.0 - smoothstep(120.0, 400.0, -mvPosition.z); }`,
        `varying vec2 vQ; varying vec3 vH, vC; varying float vF; void main() { vec2 d = abs(vQ) - vH.xy; float s = length(max(d, 0.0)) / vH.z, a = max(1.0 - s, 0.0); gl_FragColor = vec4(vC * a * a * a * vF * (0.75 + 0.35 * uE + 0.6 * uP), 1.0); }`,
        { mix: true, set: { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, side: THREE.DoubleSide } }), 6);
}
// 화면을 보는 동그란 빛 (가로등·옥상 등). [x, y, z, 크기, 색]
function lampMesh(scene, list) {
    const A = { position: [[], 3], aQ: [[], 3], aC: [[], 3], aO: [[], 1] }, idx = [];
    list.forEach(([x, y, z, s, c]) => { const k = A.aO[0].length; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { A.position[0].push(x, y, 0); A.aQ[0].push(a, b, s); A.aC[0].push(...c); A.aO[0].push(z); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
    const out = meshOf(geoOf(A, idx), mat(scene, `attribute vec3 aQ, aC; attribute float aO; varying vec2 vQ; varying vec3 vC; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vQ = aQ.xy; ${PLACE.replace('gl_Position = projectionMatrix', 'mvPosition.xy += aQ.xy * aQ.z * 0.5; mvPosition.z += 0.4; vC = aC * (1.0 - smoothstep(100.0, 420.0, -mvPosition.z)); gl_Position = projectionMatrix')} }`,
        'varying vec2 vQ; varying vec3 vC; void main() { float a = max(0.0, 1.0 - length(vQ)); gl_FragColor = vec4(vC * (a * a * 0.42 + pow(a, 7.0) * 1.2) * (0.85 + 0.35 * uP), 1.0); }',
        { mix: isMix(scene), set: { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } }), 6);
    return isMix(scene) ? split(out, 'aO', 0, city.mix) : out;
}
// 물건 (기둥·난간·간판 틀). 종류 3 = 박자에 맞춰 밝아지는 빛, 4 = 늘 켜진 빛
const propMat = (scene, tint = [1, 1, 1], extra) => mat(scene, `attribute vec3 aC, aE; varying vec3 vC, vN, vP, vL; varying float vK; void main() { float z0 = wrapZ(aE.x); vec3 q = position; q.z += z0; vC = aC; vN = normal; vP = q; vL = vec3(position.xy, position.z + aE.x); vK = aE.y; ${PLACE} }`,
    `varying vec3 vC, vN, vP, vL; varying float vK; void main() {
  vec3 n = normalize(vN), V = normalize(cameraPosition - vP), c;
  if (vK > 2.5) { float hot = pow(abs(dot(n, V)), 2.0); c = vC * (vK > 3.5 ? 1.7 : 1.0 + 0.5 * uE + (0.8 + 1.0 * uE) * uP) + vec3(0.25) * hot * (0.5 + uP); }
  else { vec2 q = abs(n.y) > 0.72 ? vL.xz : abs(n.x) > abs(n.z) ? vL.zy : vL.xy; float g = texture2D(uN, q * 0.35).g, g2 = texture2D(uN, vec2(q.x * 1.6, q.y * 0.16)).b;
    vec3 L = mix(vec3(0.42, 0.16, 0.52), vec3(0.66, 0.46, 1.08), n.y * 0.5 + 0.5) * vec3(${tint.map(f)}) + vec3(1.0, 0.34, 0.55) * max(dot(n, vec3(0.30, 0.20, -0.93)), 0.0) * 0.8 + pal(1.0) * 0.30 * exp(-abs(vP.y - 1.0) * 0.45); c = vC * L * (0.66 + 0.36 * g + 0.34 * g2);
    c += vec3(0.50, 0.20, 0.62) * pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 4.0) * 0.22; }
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`, Object.assign({ mix: isMix(scene) }, extra));
const IRON = [0.060, 0.050, 0.105], STEEL = [0.150, 0.120, 0.260], boxG = (a, b, c) => new THREE.BoxGeometry(a, b, c);

/* ---------- 🌇 노을 고가도로 ---------- */
function cityScene(root) {
    const S = 0, bl = Blocks(S), pile = Pile(), sg = Signs(S, pile), lamps = [];
    const roof = (x, z, w, d, top) => { if (rnd() < 0.7) pile.add(boxG(w * 0.4, 3, d * 0.4), M4(x + R(-2, 2), top + 1.5, 0), z, [0.10, 0.075, 0.20], 0); if (rnd() < 0.5) { const h = R(4, 9); pile.add(new THREE.CylinderGeometry(0.08, 0.16, h, 5), M4(x + w * 0.2, top + h / 2, 0), z, IRON, 0); lamps.push([x + w * 0.2, top + h, z, 5, PAL[Math.floor(rnd() * 3)]]); } };
    const row = (sd, fn) => city.mix.row(rnd, 5, 13, 22, 1, 4, (z, d) => fn(sd, z, d));
    const board = (sd, x, z, w, d, top, p) => { const X = x - sd * w / 2; if (top > 12 && rnd() < p) { const q = Math.min(d - 2, 11); sg.board(Math.floor(rnd() * 8), X, R(6, Math.max(7, Math.min(top - 5, 20))), z, sd, q); return true; } if (top > 9 && rnd() < p + 0.15) sg.blade(Math.floor(rnd() * 8), X, R(5, Math.max(6, Math.min(top - 5, 13))), z, sd, R(7, 10), d / 2 - 1.5); return false; };
    row(-1, (sd, z, d) => { const w = R(12, 20), x = -(24 + w / 2 + R(0, 4)), top = R(9, 40); bl.add(x, z, w, d, top, neonPick(0.42, 0.34, board(sd, x, z, w, d, top, 0.30) ? 0 : 0.42), 1); roof(x, z, w, d, top); if (rnd() < 0.85) { const w2 = R(14, 24), t2 = R(34, 84), x2 = -(46 + w2 / 2 + R(0, 6)); bl.add(x2, z, w2, d, t2, neonPick(0.6, 0.45, 0.3), 0.9); roof(x2, z, w2, d, t2); } });
    row(1, (sd, z, d) => { const w = R(12, 22), tall = rnd() < 0.34, x = 24 + w / 2 + R(0, 8), top = tall ? R(10, 28) : R(-17, -4); bl.add(x, z, w, d, top, neonPick(0.6, 0.4, tall && board(sd, x, z, w, d, top, 0.35) ? 0 : 0.4), 1.05); roof(x, z, w, d, top); if (rnd() < 0.65) { const w2 = R(14, 24), t2 = R(0, 34), x2 = 62 + w2 / 2 + R(0, 10); bl.add(x2, z, w2, d, t2, neonPick(0.55, 0.45, 0.35), 0.95); roof(x2, z, w2, d, t2); } });
    // 난간 위 낮은 가로등 (26m마다)
    for (let i = 0; i < 40; i++) [-1, 1].forEach(sd => { const z = Z0 + 13 + i * 26, c = PAL[i % 2 ? 0 : 3]; pile.add(boxG(0.16, 5.6, 0.16), M4(sd * 13.2, 3.6, 0), z, IRON, 0); pile.add(boxG(1.5, 0.12, 0.2), M4(sd * 12.6, 6.4, 0), z, IRON, 0); pile.add(boxG(1.0, 0.08, 0.26), M4(sd * 12.4, 6.31, 0), z, c, 4); lamps.push([sd * 12.4, 6.2, z, 4.2, c]); glowAt(S, sd, z, 6, 0.8, 1.5, c, 0.9); });
    // 아래 시내: 어두운 땅 + 거리 불빛
    const g = strip([[-420, -32], [-120, -32], [0, -32], [120, -32], [420, -32]], 0, 0, 5, 13);
    const gm = mat(S, `attribute float aO; varying vec3 vW; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vW = q; ${PLACE} }`,
        `varying vec3 vW; uniform float uS; void main() { vec2 p = vec2(vW.x, vW.z - uS), a = fwidth(vW.xz) + 0.01; vec3 c = vec3(0.055, 0.036, 0.120) * (0.7 + 0.6 * texture2D(uN, p / 104.0).g); float lx = abs(fract(p.x / 26.0) - 0.5) * 26.0, lz = abs(fract(p.y / 52.0) - 0.5) * 52.0;
  c += vec3(1.0, 0.36, 0.20) * exp(-lx * 0.45) * 0.16 + vec3(0.9, 0.16, 0.60) * exp(-lz * 0.45) * 0.14; float d = fract(p.y / 13.0 + uT * 0.35 * (mod(floor(p.x / 26.0), 2.0) * 2.0 - 1.0)); c += mix(vec3(1.0, 0.10, 0.10), vec3(1.0, 0.8, 0.5), step(0.0, fract(p.x / 26.0) - 0.5)) * smoothstep(0.10, 0.0, abs(d - 0.5)) * exp(-abs(lx - 1.6) * 2.2) * 1.2;
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`, { set: { side: THREE.DoubleSide } });
    return [bl.mesh(false), split(pile.build(propMat(S)), 'aE', 0, city.mix), ...sg.meshes(), lampMesh(S, lamps), meshOf(g, gm, 4)];
}

/* ---------- 🌀 빛 터널 ---------- */
const TP = [[15, 0], [15, 8.6], [11.6, 12.4], [0, 13]];
function tunnelScene() {
    const S = 1, pile = Pile(), prof = [...TP.map(p => [...p]), ...TP.slice(0, 3).reverse().map(([x, y]) => [-x, y])], g = strip(prof, 0, 0, 3, 32), lamps = [];
    const m = mat(S, `attribute float aO; varying vec3 vW, vGn; varying vec2 vL; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vW = q; vGn = normal; vL = vec2(-position.z, floor((aO - (${f(TOP)})) / ${f(CELL)} + 0.5)); ${PLACE} }`,
        `varying vec3 vW, vGn; varying vec2 vL; uniform float uS; vec3 tube(float d, float px, vec3 c) { d = abs(d); float core = (1.0 - smoothstep(0.12, 0.12 + px * 1.2, d)) * min(1.0, 0.3 / px); return c * (core * 2.6 + 0.50 * exp(-d * 1.3) + 0.10 * exp(-d * 0.4)) + vec3(0.9) * core; }
void main() { vec3 n = normalize(vGn), V = normalize(cameraPosition - vW); if (dot(n, V) < 0.0) n = -n; float ax = abs(vW.x), s = ax > 14.9 ? vW.y : 8.6 + (15.0 - ax) * 1.25, z = vL.x; vec2 p = vec2(z, s), aa = fwidth(p) + 0.0004; float px = max(aa.x, aa.y);
  // 타일 벽: 아래는 도자기 타일, 위·천장은 금속 판
  bool up = s > 8.7; vec2 sz = up ? vec2(3.25, 2.4) : vec2(1.25, 0.55), tq = p / sz; if (!up) tq.x += 0.5 * mod(floor(tq.y), 2.0); vec2 tf = abs(fract(tq) - 0.5), ta = aa / sz; float fd = 1.0 - smoothstep(0.25, 0.8, max(ta.x, ta.y)), tk = h2(floor(tq) + vL.y * 7.0), gr = max(smoothstep(0.478 - ta.x, 0.492, tf.x), smoothstep(0.462 - ta.y, 0.486, tf.y)) * fd;
  float n1 = texture2D(uN, vec2(vW.z - uS, s) / 26.0).g, n2 = texture2D(uN, vec2(vW.z - uS, s) / 6.5).b; vec3 alb = (up ? vec3(0.060, 0.050, 0.120) : vec3(0.115, 0.095, 0.215)) * mix(1.0, 0.75 + 0.5 * tk, fd) * (0.7 + 0.4 * n1 + 0.25 * n2) * (1.0 - 0.55 * gr); alb *= 0.6 + 0.4 * smoothstep(0.0, 2.0, vW.y);
  float a = z, b = ${f(CELL)} - z, pul = 0.35 + 0.35 * uE + (0.9 + 0.9 * uE) * uP; vec3 ra = ringCol(vL.y), rb = ringCol(vL.y - 1.0), L = vec3(0.30, 0.20, 0.72) + (ra * (exp(-a * 0.55) * 3.2 + exp(-a * 0.16) * 0.8) + rb * (exp(-b * 0.55) * 3.2 + exp(-b * 0.16) * 0.8)) * pul;
  L += pal(1.0) * exp(-abs(s - 3.0) * 0.8) * 1.3 + pal(0.0) * exp(-abs(s - 7.6) * 0.8) * 1.1 + pal(2.0) * step(12.0, vW.y) * exp(-abs(ax - 4.0) * 0.5) * 1.6; vec3 c = alb * L;
  // 유약에 비친 빛: 비스듬히 볼수록 고리·줄이 길게 비침
  float fr = pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 3.0) * (1.0 - gr) * (up ? 0.35 : 0.75); vec3 r = reflect(-V, n); float rz = (vW.z + r.z * 14.0 - uS - (${f(TOP)})) / ${f(CELL)} + (tk - 0.5) * 0.10 * fd, rk = abs(fract(rz + 0.5) - 0.5) * ${f(CELL)}; c += (ringCol(floor(rz + 0.5)) * exp(-rk * 1.1) * (0.35 + uP) + pal(1.0) * 0.10 + pal(0.0) * 0.06) * fr;
  c += tube(s - 3.0, aa.y, pal(1.0)) * (0.75 + 0.4 * uP) + tube(s - 7.6, aa.y, pal(0.0)) * (0.75 + 0.4 * uP); if (vW.y > 12.0) c += tube(ax - 4.0, fwidth(ax), pal(2.0)) * 0.9;
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`, { set: { side: THREE.DoubleSide } });
    for (let i = 0; i < 32; i++) {
        const z = TOP + (i + 1) * CELL, c = PAL[Math.floor(((i + 1) % 32) / 2) % 4];
        prof.forEach((a, k) => { const b = prof[k + 1]; if (!b) return; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), A = Math.atan2(b[1] - a[1], b[0] - a[0]), cx = (a[0] + b[0]) / 2 * 0.985, cy = (a[1] + b[1]) / 2 - 0.12; pile.add(boxG(L + 0.1, 0.32, 0.32), M4(cx * 0.985, cy, 0, 0, 0, A), z, c, 3); pile.add(boxG(L + 0.2, 0.34, 0.9), M4(cx, cy + 0.14, 0, 0, 0, A), z, IRON, 0); });
        [-1, 1].forEach(sd => glowAt(S, sd, z, 5, 0.6, 10, c, 1.0));
        if (i % 4 === 1) [-7.4, 7.4].forEach(x => { pile.add(new THREE.CylinderGeometry(0.75, 0.75, 4.2, 14, 1, false), M4(x, 11.2, 0, Math.PI / 2), z - 8, STEEL, 0); pile.add(new THREE.CylinderGeometry(0.60, 0.60, 4.24, 14), M4(x, 11.2, 0, Math.PI / 2), z - 8, [0.012, 0.010, 0.022], 0); pile.add(new THREE.TorusGeometry(0.72, 0.05, 6, 20), M4(x, 11.2, 2.14), z - 8, PAL[1], 4); pile.add(boxG(0.2, 1.2, 0.2), M4(x, 12.2, 0), z - 8, IRON, 0); });
        if (i % 4 === 3) { const sd = i % 8 === 3 ? 1 : -1; pile.add(boxG(0.2, 3.0, 1.9), M4(sd * 14.95, 1.5, 0), z - 8, [0.05, 0.16, 0.12], 0); pile.add(boxG(0.3, 0.6, 1.7), M4(sd * 14.8, 3.75, 0), z - 8, [0.05, 1.0, 0.36], 4); pile.add(boxG(0.25, 1.5, 1.0), M4(sd * 14.9, 1.5, 2.4), z - 8, [0.55, 0.03, 0.05], 0); lamps.push([sd * 14.6, 3.75, z - 8, 3.4, [0.05, 0.8, 0.3]]); }
    }
    [-1, 1].forEach(sd => { for (let z = TOP; z < TOP + LEN; z += 4) { glowAt(S, sd, z, 3, 4, 2.5, PAL[1], 0.30); glowAt(S, sd, z, 8, 4, 2.5, PAL[0], 0.28); } });
    // 들어가는 문 (밖에서 볼 때): 장면이 터널로 바뀌는 자리에 하나
    const gate = Pile(), hw = 34, put = (x, y, w, h) => gate.add(boxG(w, h, 2.4), M4(x, y, -1.2), 0, STEEL, 0); put(0, 20, hw * 2, 13.6); [-1, 1].forEach(s => { put(s * 24.6, 2, 19, 70 - 32); put(s * 13.9, 11.6, 3.4, 3.6); });
    prof.forEach((a, k) => { const b = prof[k + 1]; if (!b) return; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), A = Math.atan2(b[1] - a[1], b[0] - a[0]); [0, 0.9].forEach((o, j) => gate.add(boxG(L + 0.3 + o * 0.5, 0.36 - j * 0.12, 0.4), M4((a[0] + b[0]) / 2 * (1 + o * 0.05), (a[1] + b[1]) / 2 + o * 0.7, 0.15, 0, 0, A), 0, PAL[j ? 0 : 1], 3)); });
    const gs = { uS: { value: 0 }, uZ: { value: new THREE.Vector2(-9999, 9999) } }, gm = gate.build(propMat(S, [1, 1, 1], { uniforms: gs })); gm.userData.gate = gs;
    return [meshOf(g, m), pile.build(propMat(S, [0.7, 0.7, 0.9])), lampMesh(S, lamps), gm];
}

/* ---------- 🌉 바다 위 다리 ---------- */
function bridgeScene() {
    const S = 2, pile = Pile(), lamps = [];
    [TOP + 130, TOP + 390].forEach(z => {                       // 주탑: 두 다리 + 가로보 + X 버팀 + 부채꼴 케이블
        const TH = 75, x = 15.7; [-1, 1].forEach(sd => {
            pile.add(boxG(2.6, TH + 32, 3.4), M4(sd * x, (TH - 32) / 2, 0), z, STEEL, 0); for (let y = -24; y < TH; y += 6.5) pile.add(boxG(2.9, 0.3, 3.7), M4(sd * x, y, 0), z, IRON, 0);
            [-1, 1].forEach(e => pile.add(boxG(0.2, TH + 32, 0.2), M4(sd * x + e * 1.36, (TH - 32) / 2, 1.8), z, PAL[1], 3)); pile.add(boxG(3.2, 1.3, 4.0), M4(sd * x, TH + 0.6, 0), z, PAL[0], 3); lamps.push([sd * x, TH + 3, z, 12, [1.0, 0.05, 0.12]]);
            for (let j = 1; j <= 11; j++) [-1, 1].forEach(d => { const a = new V3(sd * x, TH - j * 2.2, 0), b = new V3(sd * 13.2, 1.1, d * j * 11), v = b.clone().sub(a), L = v.length(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), v.normalize()); const mid = a.clone().add(b).multiplyScalar(0.5);
                for (let s = 0; s < 4; s++) { const p = a.clone().lerp(b, (s + 0.5) / 4); pile.add(boxG(0.13, L / 4 + 0.05, 0.13), new THREE.Matrix4().compose(p, q, new V3(1, 1, 1)), z, PAL[1].map(k => k * 0.62), 3); } });
        });
        [20, 38, 56, 72].forEach(y => { pile.add(boxG(33, 1.5, 2.3), M4(0, y, 0), z, STEEL, 0); pile.add(boxG(31, 0.2, 0.2), M4(0, y - 0.85, 1.2), z, PAL[0], 3); }); [29, 47].forEach(y => [-1, 1].forEach(s => pile.add(boxG(34, 0.7, 0.9), M4(0, y, 0, 0, 0, s * 0.52), z, STEEL, 0)));
        [-1, 1].forEach(sd => glowAt(S, sd, z, 30, 4, 60, PAL[1], 0.30));
    });
    for (let i = 0; i < 20; i++) [-1, 1].forEach(sd => { const z = TOP + 13 + i * 26, c = PAL[i % 2 ? 0 : 3]; pile.add(new THREE.CylinderGeometry(0.09, 0.15, 7, 6), M4(sd * 13.6, 3.5, 0), z, IRON, 0); pile.add(boxG(1.9, 0.14, 0.2), M4(sd * 12.8, 7, 0), z, IRON, 0); pile.add(boxG(1.1, 0.09, 0.3), M4(sd * 12.3, 6.9, 0), z, c, 4); lamps.push([sd * 12.2, 6.8, z, 5, c]); glowAt(S, sd, z, 6.8, 1, 1.6, c, 1.5); });
    for (let i = 0; i < 80; i++) [-1, 1].forEach(sd => { const z = TOP + 3 + i * 6.5; pile.add(boxG(0.1, 1.0, 0.1), M4(sd * 13.3, 1.5, 0), z, STEEL, 0); [1.55, 2.0].forEach(y => pile.add(boxG(0.07, 0.07, 6.5), M4(sd * 13.3, y, 0), z, STEEL, 0)); });
    const sea = strip([[-700, -30], [-250, -30], [-60, -30], [60, -30], [250, -30], [700, -30]], 0, 0, 5, 13);
    const sm = mat(S, `attribute float aO; varying vec3 vW; void main() { float z0 = wrapZ(aO); vec3 q = position; q.z += z0; vW = q; ${PLACE} }`,
        `varying vec3 vW; uniform float uS, uFar; void main() { vec2 p = vec2(vW.x, vW.z - uS); vec3 V = cameraPosition - vW; float d = length(V); V /= d; float near = 1.0 - smoothstep(90.0, 420.0, d);
  vec2 w = (texture2D(uN, p / 26.0 + vec2(uT * 0.020, uT * 0.013)).rg - 0.5) * 0.55 + (texture2D(uN, p / 10.4 - vec2(uT * 0.030, uT * -0.017)).gr - 0.5) * 0.42 * near + (texture2D(uN, p / 104.0 + uT * 0.004).ra - 0.5) * 0.30; vec3 n = normalize(vec3(w.x, 1.6, w.y * 1.2)), r = reflect(-V, n); r.y = abs(r.y);
  float fr = 0.06 + 0.80 * pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 3.0); vec3 sky = mix(vec3(0.72, 0.20, 0.46), vec3(0.10, 0.055, 0.28), smoothstep(0.0, 0.42, r.y)); vec3 c = mix(vec3(0.018, 0.020, 0.075), sky, fr);
  c += vec3(1.5, 0.55, 0.22) * pow(max(dot(normalize(vec3(r.x, r.y * 0.45, r.z)), normalize(vec3(0.094, 0.03, -1.0))), 0.0), 60.0) * 0.8;                      // 해가 바다에 길게
  float col = h2(vec2(floor((r.x / max(-r.z, 0.05)) * 34.0), 3.0)); c += pal(floor(col * 5.9)) * step(0.45, col) * smoothstep(0.16, 0.02, r.y) * step(r.z, 0.0) * 0.40 * uFar;     // 먼 도시 불빛 기둥
  float lz = abs(fract((p.y + 440.0 - 13.0) / 26.0 + 0.5) - 0.5) * 26.0, lx = abs(abs(p.x) - 24.0 - w.x * 30.0); c += mix(pal(3.0), pal(0.0), 0.4) * exp(-lx * 0.10 - lz * 0.22) * (0.35 + 0.8 * smoothstep(0.1, 0.35, w.y + 0.1)) * 0.55;    // 다리 가로등이 바다에 비침
  c += vec3(0.9, 0.7, 1.0) * smoothstep(0.30, 0.42, w.x + w.y) * 0.10 * near;
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`, { set: { side: THREE.DoubleSide } });
    return [pile.build(propMat(S)), lampMesh(S, lamps), meshOf(sea, sm, 4)];
}

/* ---------- 🏙️ 전광판 도심 ---------- */
function downScene() {
    const S = 3, bl = Blocks(S), pile = Pile(), sg = Signs(S, pile), lamps = [];
    [-1, 1].forEach(sd => { let last = -1; city.mix.row(rnd, 5, 14, 23, 0.5, 2.2, (zc, d) => {
        const w = R(14, 22), top = R(46, 118), x = sd * (19.2 + w / 2 + R(0, 1.2)), X = x - sd * w / 2, big = rnd() < 0.62;
        bl.add(x, zc, w, d, top, neonPick(0.55, 0.40, big ? 0 : 0.5), 0.95);
        if (big) { let i = Math.floor(rnd() * 8); if (i === last) i = (i + 3) % 8; last = i; sg.board(i, X, R(11, 24), zc, sd, Math.min(d - 2, R(11, 16))); if (rnd() < 0.4) sg.board((i + 5) % 8, X, R(34, 44), zc, sd, Math.min(d - 2, 13)); }
        const n = rnd() < 0.8 ? 1 + (rnd() < 0.35) : 0; for (let k = 0; k < n; k++) sg.blade(Math.floor(rnd() * 8), X, 9.5 + k * 11 + R(0, 3), zc, sd, R(8, 11), d / 2 - 1.2 - k * 1.5);
        // 1층 가게: 간판 띠 + 차양
        const c = PAL[Math.floor(rnd() * 6)]; pile.add(boxG(0.4, 0.9, d - 1), M4(X - sd * 0.2, 4.0, 0), zc, [0.06, 0.04, 0.12], 0); pile.add(boxG(0.14, 0.14, d - 1.4), M4(X - sd * 0.46, 4.42, 0), zc, c, 3); pile.add(boxG(0.14, 0.14, d - 1.4), M4(X - sd * 0.46, 3.58, 0), zc, c, 3); glowAt(S, sd, zc, 2.6, d - 2, 2.6, [1.0, 0.62, 0.34], 0.45); glowAt(S, sd, zc, 4, d - 2, 0.6, c, 0.6);
        for (let k = 0; k < 3; k++) pile.add(boxG(0.5, 0.7, 1.0), M4(X - sd * 0.25, R(16, 40), R(-d / 2 + 1, d / 2 - 1)), zc, STEEL, 0);
    }); });
    for (let i = 0; i < 30; i++) [-1, 1].forEach(sd => { const z = Z0 + 8 + i * SEG / 3 + (sd > 0 ? 17 : 0); pile.add(new THREE.CylinderGeometry(0.08, 0.13, 5.4, 6), M4(sd * 14.4, 2.6, 0), z, IRON, 0); pile.add(new THREE.SphereGeometry(0.34, 10, 8), M4(sd * 14.4, 5.5, 0), z, [1.0, 0.55, 0.80], 4); lamps.push([sd * 14.4, 5.5, z, 4.6, [1.0, 0.36, 0.66]]); glowAt(S, sd, z, 5.5, 0.8, 1.4, [1.0, 0.4, 0.7], 0.9); });
    // 길 위를 건너는 작은 등 줄 (표지판보다 높이)
    for (let i = 0; i < 10; i++) { if (i % 5 === 3) continue; const z = Z0 + 52 + i * SEG; for (let k = 0; k <= 18; k++) { const u = k / 18 * 2 - 1, y = 21 + u * u * 4; pile.add(boxG(0.34, 0.42, 0.34), M4(u * 18.5, y, 0), z, PAL[[0, 1, 5][k % 3]], 3); if (k < 18) { const u2 = (k + 1) / 18 * 2 - 1, dy = (u2 * u2 - u * u) * 4, dx = 37 / 18; pile.add(boxG(Math.hypot(dx, dy), 0.05, 0.05), M4((u + u2) / 2 * 18.5, y + dy / 2 + 0.2, 0, 0, 0, Math.atan2(dy, dx)), z, IRON, 0); } } }
    return [bl.mesh(true), split(pile.build(propMat(S)), 'aE', 0, city.mix), ...sg.meshes(), lampMesh(S, lamps)];
}

/* ---------- 하늘: 노을 밤 · 구름 · 별 · 줄무늬 해 · 산 두 겹 · (다리) 먼 도시 ---------- */
function sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: Object.assign({ uN: U.uN, uT: U.uT }, N),
        vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: `varying vec3 vD; uniform sampler2D uN; uniform float uT, uP, uE, uFar; uniform vec3 uFogC;
${G_PAL}
void main() { vec3 d = normalize(vD); float y = d.y, a = d.x / max(-d.z, 0.05), ya = y / max(-d.z, 0.05); bool front = d.z < -0.05;
  vec3 c = mix(vec3(1.0, 0.54, 0.76), vec3(0.76, 0.36, 0.76), smoothstep(-0.02, 0.16, y)); c = mix(c, vec3(0.42, 0.25, 0.70), smoothstep(0.10, 0.38, y)); c = mix(c, vec3(0.170, 0.125, 0.47), smoothstep(0.30, 0.85, y));
  vec2 st = vec2(atan(d.x, -d.z) * 60.0, y * 60.0), si = floor(st); float sh = h2(si), tw = 0.6 + 0.4 * sin(uT * 2.0 + sh * 40.0); c += vec3(1.0, 0.92, 1.0) * step(0.93, sh) * smoothstep(0.16, 0.03, length(fract(st) - 0.5 - (vec2(h2(si + 5.0), h2(si + 9.0)) - 0.5) * 0.6)) * smoothstep(0.16, 0.45, y) * tw * 0.9;
  vec2 gq = abs(fract(vec2(atan(d.x, -d.z) * 7.0, y * 7.5)) - 0.5), gf = fwidth(vec2(d.x, y)) * 9.0; c += vec3(0.62, 0.48, 1.0) * max(smoothstep(0.488 - gf.x, 0.5, gq.x), smoothstep(0.488 - gf.y, 0.5, gq.y)) * smoothstep(0.24, 0.52, y) * (0.10 + 0.05 * uP);       // 하늘 격자 (참고 그림)
  if (front) { vec2 sp = (vec2(a, ya) - vec2(0.0937, 0.0610)) / 0.171; float r = length(sp), px = fwidth(sp.y) * 1.5; float k = clamp(-sp.y * 0.5 + 0.5, 0.0, 1.0), bar = 1.0; if (sp.y < 0.0) { float u = -sp.y * 7.0, w = 0.16 + 0.075 * floor(u); bar = smoothstep(w - px * 7.0, w + px * 7.0, abs(fract(u) - 0.0) ); }
    c += vec3(0.62, 0.20, 0.24) * exp(-max(r - 1.0, 0.0) * 2.6) * 0.62 * (0.9 + 0.25 * uP); c = mix(c, mix(vec3(1.0, 0.92, 0.50), vec3(1.0, 0.30, 0.62), k), (1.0 - smoothstep(1.0 - px, 1.0 + px, r)) * mix(0.25, 1.0, bar)); }
  float yy = max(y, 0.0); vec2 q = d.xz / (yy + 0.16) * 0.075 + vec2(uT * 0.0012, 0.0); float n = texture2D(uN, vec2(q.x, q.y * 1.7)).r * 0.62 + texture2D(uN, vec2(q.x * 2.4, q.y * 4.2)).g * 0.38, n2 = texture2D(uN, vec2(q.x, q.y * 1.7 + 0.018)).r * 0.62 + texture2D(uN, vec2(q.x * 2.4, q.y * 4.2 + 0.018)).g * 0.38; float cl = smoothstep(0.50, 0.70, n) * smoothstep(0.05, 0.20, y); c = mix(c, mix(vec3(0.36, 0.20, 0.60), vec3(1.0, 0.56, 0.72), clamp(0.45 + (n - n2) * 6.0, 0.0, 1.0)), cl * 0.72);
  if (front) for (int i = 0; i < 2; i++) { float I = float(i), x = a * (i == 0 ? 0.33 : 0.52) + 0.37 * I + 0.13, m = texture2D(uN, vec2(x, 0.21 + I * 0.4)).r * 0.7 + texture2D(uN, vec2(x * 3.7, 0.6)).g * 0.3, h = (i == 0 ? 0.10 : 0.045) + (m - 0.36) * 0.34, e = fwidth(ya); vec3 mc = i == 0 ? vec3(0.50, 0.27, 0.66) : vec3(0.29, 0.16, 0.51); mc = mix(uFogC, mc, smoothstep(-0.05, 0.14, ya) * 0.6 + 0.35); float in_ = 1.0 - smoothstep(h - e, h + e, ya); c = mix(c, mc, in_); c += pal(2.0) * exp(-abs(ya - h) * 160.0) * (i == 0 ? 0.35 : 0.55) * (0.8 + 0.6 * uP); }
  if (front && uFar > 0.01) for (int i = 0; i < 2; i++) { float I = float(i), k = a * (i == 0 ? 46.0 : 30.0) + 7.0 * I, id = floor(k), u = fract(k), h = -0.055 + (0.05 + 0.17 * pow(h2(vec2(id, 2.0 + I)), 1.7)) * (i == 0 ? 1.0 : 0.72) * (0.45 + 0.55 * exp(-a * a * 1.8)), in_ = step(ya, h) * step(0.04, u) * step(u, 0.96) * uFar; vec3 bc = mix(uFogC, i == 0 ? vec3(0.30, 0.19, 0.55) : vec3(0.17, 0.11, 0.39), 0.75);
      vec2 w = vec2(u * 6.0, ya * 210.0), wi = floor(w); float on = step(0.60, h2(wi + id * 3.0)) * step(0.25, fract(w.x)) * step(0.35, fract(w.y)); bc += mix(pal(floor(h2(vec2(id, 8.0)) * 5.9)), vec3(1.0, 0.75, 0.45), step(0.4, h2(wi + 4.0))) * on * 0.75; bc += pal(floor(h2(vec2(id, 5.0)) * 4.9)) * exp(-abs(ya - h) * 260.0) * step(0.55, h2(vec2(id, 6.0))) * (0.8 + 0.6 * uP); c = mix(c, bc, in_); }
  c = mix(c, uFogC, smoothstep(0.035, -0.055, y) * 0.92);
  gl_FragColor = vec4(c, 1.0); }` }));
    m.frustumCulled = false; m.renderOrder = 5; return m;
}
const ENV = d => { const y = d.y, s = Math.abs(d.x), str = Math.exp(-Math.pow((y - 0.10) * 14, 2)) * s, sun = Math.pow(Math.max(0, -d.z), 8) * clamp(1 - Math.abs(y - 0.08) * 3); const b = y < 0 ? [0.075, 0.055, 0.14] : y < 0.45 * s * s ? [0.17, 0.11, 0.33] : [0.50 - 0.24 * y, 0.30 - 0.12 * y, 0.60 - 0.14 * y]; const n = d.x < 0 ? [0.9, 0.20, 0.72] : [0.15, 0.80, 0.95]; return b.map((v, i) => v + n[i] * str * 0.9 + sun * [0.7, 0.32, 0.36][i]); };

let parts = null, groups = null, gate = null, streaks = null, city = null, hemi0 = 1;
function build() {
    const P = gaidenParts(); city = P.city; hemi0 = city.hemi.intensity; HiKit.reseed(909);
    const root = new THREE.Group(); groups = [cityScene, tunnelScene, bridgeScene, downScene].map(fn => { const g = new THREE.Group(); g.add(...fn()); root.add(g); return g; });
    gate = groups[1].children.find(o => o.userData.gate); root.add(gate); N.uRef.value = refTex(); const road = roadMeshes(); root.add(road[0]); groups[3].add(road[1]); streaks = HiKit.carStreaks(); root.add(streaks, sky());
    // 도심 표지판 다리는 지금 것을 그대로 씀 → 숨기는 묶음에서 꺼냄 (보이고 숨는 건 21-gaiden.js가 하나씩)
    P.SCENES.downtown.items.filter(o => o.userData.alone).forEach(o => city.root.add(o));
    const env = envOf(ENV);
    return { root, old: [...city.old, city.deco, ...['tunnel', 'bridge', 'downtown'].map(k => P.SCENES[k].root)], own() { on = true; city.hemi.intensity = hemi0 * 0.80; ambientLight.intensity = 0.10; scene.background = city.fog.color; return env; }, off() { on = false; city.hemi.intensity = hemi0; }, tick() { streaks.userData.tick(); } };
}
let on = false;
// 장면이 바뀌는 자리(z)를 찾아 장면마다 보일 구간을 정함. 한 화면(520m ≈ 10박)에는 바뀌는 곳이 많아야 하나
function ranges(beat, bpm) {
    const at = z => KEYS.indexOf(gaidenParts().sceneAtBeat(beat - z * bpm)), near = at(LEN + TOP + 2); let split = -9999, far = near, prev = LEN + TOP + 2;
    for (let z = prev - 10; z >= TOP - 10; z -= 10) { const s = at(z); if (s !== near) { let a = prev, b = z; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (at(m) === near) a = m; else b = m; } split = b; far = s; break; } prev = z; }
    N.uSplit.value.set(split, near, far);
    RANGE.forEach((r, i) => { if (i === near && i === far) r.value.set(-9999, 9999); else if (i === near) r.value.set(split, 9999); else if (i === far) r.value.set(-9999, split); else r.value.set(9999, -9999); groups[i].visible = i === near || i === far; });
    gate.visible = far === 1 && near !== 1; gate.userData.gate.uS.value = split;
}
window.NeonHi = {
    get on() { return on; },
    tick(dist, beat, bpm, pulse, E, farK) { N.uS.value = (N.uS.value + dist) % LEN2; N.uEdge.value = city.mix.edge; N.uMix.value = city.mix.src; N.uP.value = pulse; N.uE.value = E; N.uFar.value = farK; N.uFogC.value.copy(city.fog.color); ranges(beat, bpm); },
    // 로비에서 미리 그려 두기 (31-warm.js): 네 장면을 다 보이게 하고 한 번 그림
    warm(draw) { if (!on) return; const keep = RANGE.map(r => r.value.clone()), vis = groups.map(g => g.visible); RANGE.forEach(r => r.value.set(-9999, 9999)); groups.forEach(g => { g.visible = true; }); draw(city.mix.all()); RANGE.forEach((r, i) => r.value.copy(keep[i])); groups.forEach((g, i) => { g.visible = vis[i]; }); },
};
HiKit.course({ themes: ['gaiden'], build });
})();
