// ❄️ 달릴 때 효과 '광장 톤' (docs/dev/carup.md 3-3): 4강 눌린 눈 타이어 자국 · 6강 눈에 번지는 바닥 빛 · 7강 눈보라 · 9강 부스터 불꽃·불티 · 12강 길 따라 휘는 빛 꼬리·이어지는 휠 빛
//  자국·눈가루는 '언제 어디서 생겼나'만 한 번 적어 두고 움직임·사라짐은 그래픽 카드가 계산 (매 장면 할 일이 거의 없음, 그리기 최대 2번)
import * as THREE from 'three';

const ask = new URLSearchParams(globalThis.location?.search || '').get('carfx');
export const FX_NEW = ask === '0' ? 0 : ask === '3' ? 3 : 2; // 2 = 기본(4·6·7·9·12강, 12/27 사용자 확정) · ?carfx=3 = 10·11·13강 시안까지(사용자가 고르기 전, bigFx.js) · ?carfx=0 = 예전 모습
// 차마다 은은하게 도는 빛 색 (차 색, 타임 컨트롤러는 옆줄의 하늘색)
export const GLOW = { roadster: 0xff8a3d, suv: 0x4d9bff, light: 0x35d98f, drift: 0xa66bff, time: 0x3fd8f0 };

const canvasTex = (w, h, draw, srgb = false) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

/* ── 6강: 차 밑에서 새어 나오는 빛 ── 차 모양(둥근 네모)에서 멀어질수록 부드럽게 옅어짐 + 눈 알갱이 */
let neonMap = null;
export const SPILL = 1.5; // 차 밖으로 번지는 길이 m (원래 크기)
export function spillGeo(bw, bl) { return new THREE.PlaneGeometry(bw + SPILL * 2, bl + SPILL * 2); }
export function spillTex() {
  return neonMap ||= canvasTex(128, 224, (g, w, h) => {
    const im = g.createImageData(w, h), W = 2 + SPILL * 2, L = 4.5 + SPILL * 2, r = rng(7);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = Math.abs((x + 0.5) / w - 0.5) * W, pz = Math.abs((y + 0.5) / h - 0.5) * L, R = 0.45, dx = Math.max(0, px - (0.86 - R)), dz = Math.max(0, pz - (2.05 - R)), d = Math.hypot(dx, dz) - R;
      const k = d < 0 ? 0.5 + 0.5 * Math.exp(d * 4) : Math.max(0, Math.exp(-d * 1.9) - Math.exp(-SPILL * 1.9 * 1.0)) / (1 - Math.exp(-SPILL * 1.9)), a = Math.pow(k, 1.15) * (0.93 + 0.07 * r());
      const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(a * 235);
    }
    g.putImageData(im, 0, 0);
  }, true);
}
// 밝은 눈 위에서도 색이 보이게: 빛을 더하면서 바탕을 조금만 덮음
export const spillMat = (map, color, i = 0) => {
  const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0.5, premultipliedAlpha: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 - i, polygonOffsetUnits: -6 - i * 2 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '#include <premultiplied_alpha_fragment>\ngl_FragColor.a *= 0.45;'); };
  m.customProgramCacheKey = () => 'carup-spill'; return m;
};

/* ── 그림 ── 바퀴 무늬: R = 눌린 고무 무늬 · G = 가장자리로 밀려난 눈 · B = 빛이 도는 홈 */
let treadMap = null, puffMap = null;
const tread = () => treadMap ||= (() => {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#500000'; g.fillRect(20, 0, 88, h);
    g.strokeStyle = '#a00000'; g.lineWidth = 9; g.lineCap = 'butt';
    for (let y = -32; y < h + 32; y += 32) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 + s * 6, y + 14); g.lineTo(64 + s * 25, y); g.stroke(); g.beginPath(); g.moveTo(64 + s * 32, y + 6); g.lineTo(64 + s * 44, y + 6); g.stroke(); } }
    g.fillStyle = '#0000ff'; for (const x of [35, 90]) { const q = g.createLinearGradient(x - 9, 0, x + 12, 0); q.addColorStop(0, '#000000'); q.addColorStop(0.5, '#0000ff'); q.addColorStop(1, '#000000'); g.fillStyle = q; g.fillRect(x - 9, 0, 21, h); }
    const r = rng(11); for (const [a, b] of [[2, 24], [104, 126]]) { const q = g.createLinearGradient(a, 0, b, 0); q.addColorStop(0, '#000'); q.addColorStop(0.5, '#00a000'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(a, 0, b - a, h); for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(0,255,0,${0.15 + r() * 0.4})`; g.beginPath(); g.arc(a + 4 + r() * (b - a - 8), 3 + r() * (h - 6), 1 + r() * 2.4, 0, 7); g.fill(); } }
  });
  t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
})();
// 몽글한 눈가루: 작은 덩어리를 겹쳐 가장자리가 고르지 않게
const puffTex = () => puffMap ||= canvasTex(128, 128, (g) => {
  const r = rng(23); g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 41, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, R = 6 + r() * 14 * (1.25 - d / 60), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(255,255,255,${0.16 + r() * 0.2})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
});

// 고리처럼 돌려 쓰는 자리 n개 (꽉 차면 가장 오래된 것부터 덮음)
function ring(scene, base, n, names, mat, order) { // 자리 = 놓인 묶음(부모) 기준
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', base.attributes.position); if (base.attributes.uv) geo.setAttribute('uv', base.attributes.uv); geo.setIndex(base.index); geo.instanceCount = n;
  const at = Object.fromEntries(names.map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return [k, a]; }));
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = order; m.userData.noBake = true; scene.add(m); let head = 0;
  return { m, next() { const i = head; head = (head + 1) % n; return i; }, set(k, i, x, y, z, w) { const a = at[k]; a.setXYZW(i, x, y, z, w); a.addUpdateRange(i * 4, 4); a.needsUpdate = true; }, dispose() { m.removeFromParent(); geo.dispose(); mat.dispose(); } };
}
export const COMMON = 'uniform float now, night;\n#include <fog_pars_vertex>\n', SNOW = 'vec3 snow(float l){ vec3 d = mix(vec3(0.62, 0.70, 0.84), vec3(0.97, 0.98, 1.0), l), n = mix(vec3(0.085, 0.125, 0.27), vec3(0.34, 0.41, 0.62), l); return mix(d, n, night); }\n';
// 색 → 화면 색 → 안개 → 미리 곱한 투명도 (g = 빛처럼 더해지는 몫)
export const OUT = 'gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - g));';
export const shader = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), now: { value: 0 }, night: { value: 0 }, ...o.uniforms } });

const TRAIL = 0.75, LIFE = 6.5, STEP = 0.3, HALF = 0.125; // 자국이 남는 초 · 한 마디 m · 자국 반폭 m

/* ── 9강 부스터 불꽃 ── 배기구마다 늘 카메라를 보는 긴 판 + 둥근 빛 = 그리기 1번. 입구는 희고 푸르게 → 끝은 주황(13강은 하늘 → 파랑) */
export function createFlame(A, blue) {
  const pos = [], off = [], idx = []; let n = 0;
  for (const sd of [-1, 1]) for (const kind of [0, 1]) { for (const [x, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, kind, z); off.push(sd * A.exhaustOffset, A.exhaustY, 0); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('nozzle', new THREE.Float32BufferAttribute(off, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { now: { value: 0 }, burn: { value: 0 }, alpha: { value: 1 }, blue: { value: blue ? 1 : 0 } },
    vertexShader: `attribute vec3 nozzle; uniform float burn, now, blue; varying vec3 vP;
void main(){ float L = (3.2 + 0.4 * blue) * burn * (0.94 + 0.06 * sin(now * 41.0 + nozzle.x * 9.0)); vP = position; vec3 s = vec3(length(modelMatrix[0].xyz)); vec4 q = modelViewMatrix * vec4(nozzle + vec3(0.0, 0.0, position.y > 0.5 ? 0.08 : position.z * L), 1.0);
  if (position.y > 0.5) q.xy += vec2(position.x, position.z * 2.0 - 1.0) * 0.62 * burn * s.x; else { vec3 ax = normalize((modelViewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz); q.xyz += normalize(cross(ax, normalize(q.xyz))) * position.x * 0.27 * s.x; }
  gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform float now, burn, alpha, blue; varying vec3 vP;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec3 c; float a, g;
  vec3 hot = vec3(0.86, 0.94, 1.0), mid = mix(vec3(1.0, 0.56, 0.16), vec3(0.22, 0.72, 1.0), blue), end = mix(vec3(0.95, 0.20, 0.03), vec3(0.06, 0.28, 0.95), blue);
  if (vP.y > 0.5) { float r = length(vec2(vP.x, vP.z * 2.0 - 1.0)); a = pow(max(0.0, 1.0 - r), 2.4) * 0.75; c = mix(mid, hot, smoothstep(0.55, 0.0, r) * 0.7); g = 0.8; }
  else { float u = vP.z, n = ns(vec2(vP.x * 2.2, u * 5.0 - now * 13.0)), n2 = ns(vec2(vP.x * 5.0 + 7.0, u * 11.0 - now * 21.0)), x = abs(vP.x + (n - 0.5) * 0.5 * u);
    float w = (0.42 + 0.4 * smoothstep(0.0, 0.16, u)) * pow(1.0 - u, 0.7), b = smoothstep(w, w * 0.25, x), core = smoothstep(w * 0.55, 0.0, x) * smoothstep(0.5, 0.03, u);
    float ring = 0.72 + 0.28 * cos(u * 40.0); a = b * smoothstep(1.05, 0.45, u + (n2 - 0.5) * 0.5) * (0.7 + 0.3 * n2); c = mix(mid, end, smoothstep(0.12, 0.8, u + (n - 0.5) * 0.3)); c = mix(c, hot, core * ring);
    c = mix(c, vec3(0.30, 0.52, 1.0), (1.0 - core) * smoothstep(0.13, 0.0, u) * 0.75); a = max(a, core * 0.95); g = 0.45 + 0.35 * core; }
  a = clamp(a * alpha * min(1.0, burn * 1.6), 0.0, 1.0); if (a < 0.004) discard; gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - g)); }`,
  })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; m.userData.noBake = true;
  const U = m.material.uniforms; return { mesh: m, set(burn, now, alpha = 1) { U.burn.value = burn; U.now.value = now % 100; U.alpha.value = alpha; } };
}
/* ── 12강 휠 빛 ── 빨리 달릴수록 테의 빛이 둥근 원으로 이어짐 (바깥 면에 붙이는 얇은 판) */
let rimMap = null; const rimTex = () => rimMap ||= canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [k, a] of [[0, 0.1], [0.16, 0.42], [0.3, 0.16], [0.72, 0.2], [0.84, 0.55], [0.905, 1], [0.95, 0.5], [1, 0]]) q.addColorStop(k, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, true);
export function rimGlow(A, sx, hex) { const m = new THREE.Mesh(new THREE.CircleGeometry(A.wr * 0.78, 28).rotateY((sx * Math.PI) / 2), new THREE.MeshBasicMaterial({ map: rimTex(), color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.x = sx * (A.tireW / 2 + 0.02); m.renderOrder = 4; m.visible = false; return m; }
export const rimAt = (m, v, a = 1) => { const k = Math.min(1, Math.max(0, (v - 1.5) / 8)); m.visible = k > 0.01; m.material.opacity = k * a; };

// unit = 차가 놓인 크기 (마을 0.62배 = 1, 원래 크기로 보는 전시대 = 1/0.62)
export function createDriveFx(scene, unit = 1) {
  let T = 0, markEnd = -1, puffEnd = -1, trailEnd = -1, trails = null;
  const quad = new THREE.PlaneGeometry(1, 1);
  const marks = ring(scene, quad, 900, ['A', 'B', 'S', 'C'], shader({
    uniforms: { map: { value: tread() }, life: { value: LIFE } }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: COMMON + `uniform float life; attribute vec4 A, B, S, C; varying vec2 vUv; varying vec4 vC; varying float vAge;
void main(){ float e = position.y + 0.5; vec3 p = mix(A.xyz, B.xyz, e); vec2 s = mix(S.xy, S.zw, e); p.xz += s * position.x * 2.0; vAge = now - A.w; vUv = vec2(position.x + 0.5, (B.w + e * distance(A.xyz, B.xyz)) / ${(0.34 * unit).toFixed(3)}); vC = C;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); if (vAge >= life || A.w <= 0.0) mvPosition = vec4(0.0, 0.0, 9.0, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float now, night, life; uniform sampler2D map; varying vec2 vUv; varying vec4 vC; varying float vAge;
#include <common>
#include <fog_pars_fragment>
${SNOW}void main(){ vec3 t = texture2D(map, vUv).rgb; float k = 1.0 - smoothstep(0.45, 1.0, vAge / life), hot = exp(-vAge * 2.1) * vC.a;
  float press = t.r * 0.5 * k, ridge = (t.g * 0.8 + t.r * 0.1) * k, gl = min(1.0, t.b * 0.7 + t.r * 0.45) * hot * (0.42 + 0.22 * night);
  float a = min(1.0, press + ridge + gl); if (a < 0.004) discard; float g = gl / a * 0.7;
  vec3 c = (snow(0.0) * vec3(0.5, 0.55, 0.66) * press + snow(1.0) * ridge + vC.rgb * gl) / a;
  ${OUT} }`,
  }), 2);
  const puffs = ring(scene, quad, 260, ['A', 'B', 'S', 'C'], shader({
    uniforms: { map: { value: puffTex() } },
    vertexShader: COMMON + `attribute vec4 A, B, S, C; varying vec2 vUv; varying vec4 vC; varying vec4 vK; varying float vH;
void main(){ float age = now - A.w, k = clamp(age / B.w, 0.0, 1.0), drag = (1.0 - exp(-2.6 * age)) / 2.6, flake = step(9.0, S.z);
  vec3 p = A.xyz + B.xyz * drag; p.y += mix(0.12 * age, (S.z > 19.0 ? -0.7 : -2.2) * age * age, flake); float gy = S.w; p.y = max(p.y, gy + 0.02);
  float r = (S.z * 2.4 + age * (fract(S.z * 7.3) - 0.5) * 0.9) * (1.0 - flake), c = cos(r), s = sin(r), size = S.x * mix(0.45 + 1.75 * pow(k, 0.55), 1.0 - 0.5 * k, flake); vec2 q = position.xy * size;
  vec4 w = modelViewMatrix * vec4(p, 1.0); vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; float sc = length(modelMatrix[0].xyz); w.xyz += vec3(q * sc, 0.0); w.z += size * 0.18 * sc; vH = p.y + q.y * up.y - gy;
  vUv = vec2(position.x * c - position.y * s, position.x * s + position.y * c) + 0.5; vK = vec4(k, S.y, position.y + 0.5, flake); vC = C; vec4 mvPosition = w; if (age >= B.w || A.w <= 0.0) mvPosition = vec4(0.0, 0.0, 9.0, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float now, night; uniform sampler2D map; varying vec2 vUv; varying vec4 vC, vK; varying float vH;
#include <common>
#include <fog_pars_fragment>
${SNOW}void main(){ float d = texture2D(map, vUv).a, k = vK.x, a, g = 0.0; vec3 c;
  if (vK.w > 0.5) { a = smoothstep(0.5, 0.25, distance(vUv, vec2(0.5))) * (1.0 - k * k) * vK.y; if (vC.a > 0.0) { c = mix(vC.rgb, vec3(1.0, 0.96, 0.85), 0.6 * (1.0 - k)); g = 0.6; } else c = snow(1.0) * 1.15; }
  else { a = smoothstep(0.1 + k * 0.5, 0.75 + k * 0.4, d) * smoothstep(0.0, 0.07, k) * pow(1.0 - k, 1.1) * vK.y * smoothstep(0.0, 0.22, vH);
    float q = texture2D(map, vUv + vec2(0.0, 0.07)).a; c = snow(clamp(vK.z * 0.75 + 0.12 + (d - q) * 2.2, 0.0, 1.0)); float m = abs(vC.a) * (vC.a < 0.0 ? 1.0 : (1.0 - k) * (1.0 - smoothstep(0.0, 0.5, vH))); // 갓 일어난 눈의 아래쪽에 차 색 빛이 비침
    c = mix(c, vC.a < 0.0 ? c * vC.rgb : vC.rgb * mix(0.95, 0.62, night), clamp(m, 0.0, 1.0)); }
  if (a < 0.004) discard; ${OUT} }`,
  }), 4);
  // 빛 꼬리: 지나온 자리를 이은 가는 띠, 늘 카메라를 봄. S·D = 두 끝의 나아가는 방향
  const buildTrails = () => ring(scene, quad, 420, ['A', 'B', 'S', 'D', 'C'], shader({ side: THREE.DoubleSide,
    vertexShader: COMMON + `attribute vec4 A, B, S, D, C; varying float vX, vK; varying vec4 vC;
void main(){ float e = position.y + 0.5, age = now - mix(A.w, B.w, e), k = clamp(age / ${TRAIL}, 0.0, 1.0); vec4 mvPosition = modelViewMatrix * vec4(mix(A.xyz, B.xyz, e), 1.0); vec3 d = (modelViewMatrix * vec4(mix(S.xyz, D.xyz, e), 0.0)).xyz;
  mvPosition.xyz += normalize(cross(d, mvPosition.xyz) + vec3(1e-5)) * position.x * 2.0 * S.w * (1.0 - 0.55 * k) * length(modelMatrix[0].xyz); vX = position.x * 2.0; vK = k; vC = C; if (now - A.w >= ${TRAIL + 0.1} || A.w <= 0.0) mvPosition = vec4(0.0, 0.0, 9.0, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float now, night; varying float vX, vK; varying vec4 vC;
#include <common>
#include <fog_pars_fragment>
void main(){ float x = vX * vX, line = exp(-x * 26.0) * 0.72 * (1.0 - 0.5 * vK), halo = max(0.0, exp(-x * 4.5) - 0.011) * 0.36, f = pow(1.0 - vK, 1.7) * vC.a, a = min(1.0, (line + halo) * f), g = 0.55; if (a < 0.004) discard;
  vec3 c = mix(vC.rgb, vec3(1.0), line * 0.5 * pow(1.0 - vK, 3.0)); ${OUT} }`,
  }), 4);
  const col = new THREE.Color(), WHITE = [1, 1, 1, 0];
  return {
    get size() { return [markEnd > T ? 1 : 0, puffEnd > T ? 1 : 0, trailEnd > T ? 1 : 0]; },
    // 빛 꼬리 한 줄 잇기: q = 기억 · p = 지금 자리 · w = 반폭 m · a = 진하기(0이면 끊음)
    trail(q, x, y, z, hex, w, a) {
      const l = q.p, dx = l ? x - l[0] : 0, dy = l ? y - l[1] : 0, dz = l ? z - l[2] : 0, d = Math.hypot(dx, dy, dz);
      if (a <= 0.01 || !l || d > 3 * unit) { q.p = a > 0.01 ? [x, y, z] : null; q.d = null; q.i = -1; q.t = T; return; } if (d < 0.02) return;
      trails ||= buildTrails(); const v = [dx / d, dy / d, dz / d], v0 = q.d || v; if (q.i < 0) { q.i = trails.next(); trails.set('A', q.i, l[0], l[1], l[2], Math.max(q.t, 1e-4)); trails.set('S', q.i, v0[0], v0[1], v0[2], w * unit); }
      col.setHex(hex); trails.set('C', q.i, col.r, col.g, col.b, a); trails.set('B', q.i, x, y, z, T); trails.set('D', q.i, v[0], v[1], v[2], 0); trailEnd = T + TRAIL;
      if (d >= 0.28 * unit) { q.p = [x, y, z]; q.d = v; q.t = T; q.i = -1; }
    },
    // 바퀴 하나의 자국을 잇기: q = 그 바퀴가 기억하는 것 · x,y,z = 닿은 자리 · sx,sz = 바퀴 옆 방향 · hex = 도는 빛 · on = 땅에 닿아 있나
    mark(q, x, y, z, sx, sz, hex, on = true, w = 1) {
      sx *= HALF * w * unit; sz *= HALF * w * unit; const d = q.p ? Math.hypot(x - q.p[0], z - q.p[2]) : 9;
      if (!on || d > 2.5 * unit) { q.p = on ? [x, y, z, sx, sz] : null; q.i = -1; q.u ??= 0; return; } if (d < 0.01) return;
      const p = q.p; if (q.i < 0) { q.i = marks.next(); col.setHex(hex); marks.set('A', q.i, p[0], p[1], p[2], T); marks.set('C', q.i, col.r, col.g, col.b, 1); }
      marks.set('B', q.i, x, y, z, q.u); marks.set('S', q.i, p[3], p[4], sx, sz); markEnd = T + LIFE;
      if (d >= STEP * unit) { q.u = (q.u + d) % (34 * unit); q.p = [x, y, z, sx, sz]; q.i = -1; }
    },
    // 눈가루 하나: size m · tint = 차 색이 섞이는 몫(음수면 그 색을 곱함: 회색 연기) · flake = 튀는 알갱이
    puff(x, y, z, vx, vy, vz, { size = 0.5, life = 1.1, a = 0.7, hex = 0xffffff, tint = 0.5, floor = y - 0.2, flake = false, spark = false } = {}) { // spark = 부스터 불티
      const i = puffs.next(); col.setHex(hex); puffs.set('A', i, x, y, z, Math.max(T, 1e-4)); puffs.set('B', i, vx, vy, vz, life); puffs.set('S', i, size, a, (spark ? 20 : flake ? 10 : 0) + Math.random() * 6, floor); puffs.set('C', i, ...(tint ? [col.r, col.g, col.b, tint] : WHITE)); puffEnd = Math.max(puffEnd, T + life);
    },
    night(k) { if (trails) trails.m.material.uniforms.night.value = k; marks.m.material.uniforms.night.value = puffs.m.material.uniforms.night.value = k; },
    tick(dt) { T += dt; marks.m.material.uniforms.now.value = puffs.m.material.uniforms.now.value = T; marks.m.visible = markEnd > T; puffs.m.visible = puffEnd > T; if (trails) { trails.m.material.uniforms.now.value = T; trails.m.visible = trailEnd > T; } },
    dispose() { marks.dispose(); puffs.dispose(); trails?.dispose(); quad.dispose(); },
  };
}
