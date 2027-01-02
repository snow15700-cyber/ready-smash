// 🎨 새 광장 섬 — 미니어처 사진 같은 표면 (docs/dev/plaza/redesign.md 4-1장, 목표 그림 ref/graphics/island-*-goal.jpg)
// 위에서 내려다본 '섬 지도' 한 장(r 하늘이 보이는 만큼 = 구석 그늘 · g 돌길이 있는 곳 · b 불빛이 닿는 만큼 · a 불빛이 있는 곳)을 켤 때 한 번 만들고,
// 재질마다 그 지도와 결 그림을 읽음 → 그리기 횟수는 그대로. 그늘이 해 방향과 상관없어서 시간대가 바뀌어도 맞음
// 모양·판정은 그대로, 보기만 다름. ?skin=0 = 예전 모습 (비교용)
import * as THREE from 'three';
import { ISLE } from './flag.js';
import { SEASON_WINTER } from '../../xmas/flag.js';
import { SEA } from './layouts.js';
import { PLZ_CAM } from '../../plazaFrame.js';

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('skin');
export const SKIN = ISLE && SEASON_WINTER && q !== '0';
const flat = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
export const SK = {
  skMap: { value: flat(255, 0, 0, 0) }, skBox: { value: new THREE.Vector4(-74, -66, 148, 138) }, skNoise: { value: flat(128, 128, 128, 0) }, skGrain: { value: flat(128, 128, 128, 255) },
  skNight: { value: 0 }, skFine: { value: 1 }, skSunDir: { value: new THREE.Vector3(0, 1, 0) }, skSunCol: { value: new THREE.Color() }, skSunK: { value: 1 }, skSky: { value: new THREE.Color() },
};
/* 하늘·해 값은 바다가 쓰는 것을 같이 씀 (campusFx.js SEA_U) */
export const linkSky = (U) => { SK.skSunDir = U.uSunDir; SK.skSunCol = U.uSunCol; SK.skSunK = U.uSunK; SK.skSky = U.uSkyHor; };

const PARS = `
uniform sampler2D skMap, skNoise, skGrain; uniform vec4 skBox; uniform float skNight, skFine, skSunK; uniform vec3 skSunDir, skSunCol, skSky;
const vec3 SK_WARM = vec3(1.0, 0.60, 0.24);
vec2 skUv(vec2 p) { return vec2((p.x - skBox.x) / skBox.z, 1.0 - (p.y - skBox.y) / skBox.w); }
vec4 skAt(vec2 p) { return texture2D(skMap, skUv(p)); }
float skH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* 젖은 면에 비친 등불: 되비친 눈길이 등 높이(3.4m)·창 높이(1.3m)에 닿는 자리에 불빛이 있나 */
float skLamp(vec3 p, vec3 R, float blur) {
  float up = max(R.y, 0.05), a = (3.5 - p.y) / up, b = (1.3 - p.y) / up; vec2 d = R.xz;
  return texture2D(skMap, skUv(p.xz + d * a), blur).a * (1.0 - smoothstep(12.0, 34.0, a * length(d))) + texture2D(skMap, skUv(p.xz + d * b), blur).a * 0.7 * (1.0 - smoothstep(6.0, 16.0, b * length(d)));
}`;
// 앞부분에서 구해 뒤(빛 계산 뒤)에서 쓰는 값: skM 지도 · skAo 그늘 · skSnow 눈인 정도 · skWet 젖은 정도 · skG 울퉁불퉁
const HEAD = 'vec4 skM = vec4(1.0, 0.0, 0.0, 0.0); float skAo = 1.0, skSnow = 0.0, skWet = 0.0, skLit = 0.0; vec2 skG = vec2(0.0); float skDist = length(vViewPosition);';
const SNOW = `
  vec3 n1 = texture2D(skNoise, vAoW.xz / 11.0).rgb, n2 = texture2D(skNoise, vAoW.xz / 3.1 + 0.37).rgb, n3 = vec3(0.5); float skNear = 1.0 - smoothstep(12.0, 30.0, skDist); if (skNear > 0.0) n3 = mix(n3, texture2D(skNoise, vAoW.xz / 0.9 + 0.71).rgb, skNear);`;
const snowCol = (k) => `
  { vec3 sc = vec3(0.93, 0.95, 0.985) * (0.90 + 0.10 * n1.b + 0.08 * (n2.b - 0.5) + 0.10 * (n3.b - 0.5) * skNear);
    diffuseColor.rgb = mix(diffuseColor.rgb, sc, ${k}); skG += ((n1.rg - 0.5) * 0.60 + (n2.rg - 0.5) * 0.30 + (n3.rg - 0.5) * 0.30 * skNear) * ${k}; skSnow = max(skSnow, ${k}); }`;
const COLOR = {
  // 지붕·가로등·울타리에 얹힌 눈 (shopDeco.js)
  cap: `${SNOW} skM = skAt(vAoW.xz); skM.r = 1.0; skLit = skM.b * 0.75 * (1.0 - smoothstep(1.5, 6.5, vAoW.y)); { ${snowCol('1.0')} }`,
  // 땅 = 눈 (물가 모래만 빼고)
  land: `${SNOW} skM = skAt(vAoW.xz); skAo = skM.r; skLit = skM.b;
  { float k = smoothstep(0.55, 0.78, diffuseColor.b); ${snowCol('k')} }`,
  // 돌길·광장(vSk = 길 따라 m, 몇 번째 줄, 종류 0 찻길 1 돌 2 갓돌 3 띠)
  pave: `${SNOW} skM = skAt(vAoW.xz); skAo = skM.r; skLit = skM.b;
  { float kd = floor(vSk.z + 0.5), slab = step(0.5, kd) * (1.0 - step(1.5, kd)) + step(2.5, kd), row = floor(vSk.y), u = vSk.x / 1.45 + skH(vec2(row, 3.7)) * step(0.5, kd), id = skH(vec2(floor(u) + 0.5, row + 0.5));
    vec2 f = vec2(fract(u), fract(vSk.y)), e = vec2(min(f.x, 1.0 - f.x) * 1.45, min(f.y, 1.0 - f.y) * 0.95); float d = min(e.x, e.y), w = max(fwidth(vAoW.x), fwidth(vAoW.z));
    float joint = (1.0 - smoothstep(0.010, 0.020 + w, d)) * slab * (1.0 - smoothstep(0.05, 0.16, w));
    float fine = skFine * (1.0 - smoothstep(12.0, 30.0, skDist)), gr = fine > 0.0 ? texture2D(skGrain, vAoW.xz / 1.7 + id).b : 0.5;
    vec3 st = diffuseColor.rgb * mix(vec3(0.36, 0.345, 0.335), vec3(0.62, 0.60, 0.58), id) * (0.88 + 0.24 * n2.b);
    if (kd < 0.5) st = diffuseColor.rgb * (0.80 + 0.22 * n2.b); if (kd > 1.5 && kd < 2.5) st = diffuseColor.rgb * vec3(0.60, 0.59, 0.585) * (0.88 + 0.24 * n3.b);
    st *= 1.0 + (gr - 0.5) * 0.7 * fine; st *= 1.0 - 0.52 * joint; diffuseColor.rgb = st;
    vec2 tilt = vec2(id - 0.5, skH(vec2(id, 1.3)) - 0.5) * 0.10; skG += (tilt * slab + (n3.rg - 0.5) * 0.30) * fine;
    // 눈: 길 가장자리로 갈수록·벽 밑일수록 들쭉날쭉하게 덮음, 돌 틈에도 조금
    float edge = 1.0 - skM.g, c = edge * (kd < 0.5 ? 0.85 : 1.35) + (1.0 - skM.r) * 0.40 + (n1.b - 0.5) * 1.05 + (n2.b - 0.5) * 0.85 + (n3.b - 0.5) * 0.30 + joint * 0.07; if (kd > 1.5 && kd < 2.5) c += 0.10;
    float k = smoothstep(0.42, 0.56, c); float dust = smoothstep(0.18, 0.48, c) * 0.30 * (0.4 + n3.b); ${snowCol('k')} diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.92, 0.95), dust * (1.0 - k));
    skWet = (1.0 - k) * (1.0 - dust) * (kd < 0.5 ? 0.45 : 1.0) * (0.35 + 0.65 * smoothstep(0.35, 0.65, n1.b * 0.5 + n2.b * 0.5)) * (1.0 - joint); }`,
  // 절벽·돌 부두 (vSk = 둘레 따라 m, 높이, 1 = 쌓은 돌벽 / 2 = 땅 띠)
  rock: `${SNOW} skM = skAt(vAoW.xz); skLit = skM.b * 0.6;
  { if (vSk.z > 1.5) { skAo = skM.r; ${snowCol('1.0')} } else {
    float q0 = step(0.5, vSk.z), row = floor(vSk.y / 0.56), u = vSk.x / 1.15 + fract(row * 0.5) + skH(vec2(row, 9.1)) * 0.3, id = skH(vec2(floor(u), row)); vec2 f = vec2(fract(u), fract(vSk.y / 0.56)); float d = min(min(f.x, 1.0 - f.x) * 1.15, min(f.y, 1.0 - f.y) * 0.56), w = max(fwidth(vSk.x), fwidth(vSk.y));
    float joint = (1.0 - smoothstep(0.018, 0.04 + w, d)) * q0 * (1.0 - smoothstep(0.08, 0.22, w)), gr = texture2D(skGrain, vec2(vSk.x, vSk.y) / 1.6 + id).b;
    vec3 st = mix(diffuseColor.rgb * 0.92, mix(vec3(0.27, 0.25, 0.225), vec3(0.43, 0.405, 0.37), id), q0); st *= (1.0 + (gr - 0.5) * 0.9 * skFine) * (1.0 - 0.55 * joint); st *= mix(0.62, 1.0, smoothstep(${(SEA + 0.1).toFixed(2)}, ${(SEA + 1.1).toFixed(2)}, vAoW.y));
    diffuseColor.rgb = st; skG = vec2(0.0);
    float top = q0 * smoothstep(0.50, 0.30, -0.10 - vSk.y + (n2.b - 0.5) * 0.5 + (n1.b - 0.5) * 0.5 + 0.18) ; ${snowCol('top')} } }`,
  // 건물·나무·울타리·가로등: 벽 결, 밑동 그늘, 등불
  etc: `
  { vec3 wn = mat3(uPlz) * inverseTransformDirection(normal, viewMatrix); float up = abs(wn.y), low = step(-0.6, vAoW.y);
    if (vAoW.y < 5.0) skM = skAt(vAoW.xz + wn.xz * 0.55); skAo = mix(1.0, skM.r, (1.0 - smoothstep(0.2, 2.6, vAoW.y)) * low * 0.85); skLit = skM.b * (1.0 - smoothstep(0.8, 5.0, vAoW.y)) * low * 0.8;
    vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), fine = skFine * (1.0 - smoothstep(14.0, 32.0, skDist));
    if (fine > 0.01) {
      float wood = smoothstep(1.12, 1.35, c.r / max(c.g, 0.01)) * smoothstep(1.15, 1.6, c.g / max(c.b, 0.01)) * step(mx, 0.75), side = step(abs(wn.x), abs(wn.z));
      vec2 uv = up > 0.7 ? vAoW.xz : side > 0.5 ? vAoW.xy : vAoW.zy; vec3 gt = texture2D(skGrain, wood > 0.5 ? uv.yx / 0.7 : uv / 1.9).rgb;
      diffuseColor.rgb *= 1.0 + (mix((gt.b - 0.5) * 0.24, (gt.r - 0.5) * 0.9, step(0.5, wood))) * fine * smoothstep(0.02, 0.10, mx); diffuseColor.rgb *= mix(1.0, 0.74, wood);
    }
    skSnow = smoothstep(0.72, 0.86, mn) * smoothstep(0.35, 0.65, wn.y); }`,
};
// 밤에 하얗게 켜진 창·가게 안 → 전구색
const GLASS = '\n { vec3 g = totalEmissiveRadiance; float m = max(g.r, max(g.g, g.b)); if (skNight > 0.02 && m > 0.05) { float w = min(g.r, min(g.g, g.b)) / m, k = skNight * (g.b > g.r + 0.02 ? smoothstep(0.55, 0.80, w) : smoothstep(0.30, 0.70, w)); totalEmissiveRadiance *= mix(vec3(1.0), vec3(1.0, 0.62, 0.26) * 1.05, k); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.9, 0.55, 0.25), k); } }';
const NORMAL = '#include <normal_fragment_maps>\n normal = normalize(normal + mat3(viewMatrix) * vec3(-skG.x, 0.0, -skG.y) * (0.55 + 0.45 * skFine));';
// 그늘은 하늘빛에 많이, 햇빛에는 조금. 눈 그늘은 푸르게
const AO = `#include <aomap_fragment>
 { vec3 dk = mix(vec3(0.40, 0.42, 0.50), vec3(0.50, 0.60, 0.80), skSnow); float a = clamp(skAo * 1.12, 0.0, 1.0);
   reflectedLight.indirectDiffuse *= mix(dk, vec3(1.0), a) * mix(vec3(1.0), vec3(0.90, 0.97, 1.09), skSnow * (1.0 - skNight)); reflectedLight.directDiffuse *= mix(0.72, 1.0, a); }`;
const OUT = (kind) => ` {
   outgoingLight += diffuseColor.rgb * SK_WARM * skLit * skNight * ${kind === 'etc' ? '1.1' : 'mix(1.6, 1.0, skSnow)'};
   ${kind === 'etc' ? '' : `vec3 V = normalize(${PLZ_CAM} - vAoW);
   if (skSnow > 0.5 && skDist < 15.0 && skFine > 0.5) { // 눈 반짝임: 보는 자리가 바뀌면 다른 알갱이가 반짝
     float s = texture2D(skNoise, vAoW.xz * 0.83).a, gl = smoothstep(0.972, 1.0, fract(s * 7.0 + dot(V, vec3(3.1, 5.7, 2.3)))) * step(0.80, s) * (1.0 - smoothstep(6.0, 15.0, skDist));
     outgoingLight += gl * (skSunCol * skSunK * (1.0 - skNight) * 0.55 + SK_WARM * skLit * skNight * 1.6); }
   ${kind === 'pave' ? `if (skWet > 0.03) { // 젖은 돌: 하늘빛 조금 + 등불이 길게 번져 비침
     vec3 N = normalize(vec3(-skG.x * 0.55, 1.0, -skG.y * 0.55)), R = reflect(-V, N); float F = 0.05 + 0.75 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
     outgoingLight = mix(outgoingLight, skSky * 0.85, F * skWet * 0.30 * (1.0 - 0.6 * skNight));
     outgoingLight += skSunCol * skSunK * pow(max(dot(R, skSunDir), 0.0), 40.0) * skWet * 0.30 * skM.r;
     if (skNight > 0.02 && skDist < 40.0) outgoingLight += SK_WARM * vec3(1.0, 1.12, 1.25) * skLamp(vAoW, normalize(R + vec3(0.0, 0.03, 0.0)), 1.6) * (F + 0.03) * skWet * skNight * 4.2; }` : ''}`}
 }
 #include <opaque_fragment>`;

export const kindOf = (mt) => (mt.userData.skin || 'etc');
/* plazaLook.js addGroundAO가 붙인 재질에 덧붙임 (vAoW = 세상 자리) */
export function skinShader(sh, kind) {
  Object.assign(sh.uniforms, SK); const own = kind === 'pave' || kind === 'rock';
  if (own) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSk; varying vec3 vSk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk = aSk;');
  if (kind === 'cap') sh.fragmentShader = sh.fragmentShader.replace('aoAmt > 0.005', 'false'); // 얹힌 눈은 밑동 그늘 없음
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>' + (own ? '\nvarying vec3 vSk;' : '') + PARS)
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + HEAD + (kind === 'etc' ? '' : COLOR[kind]))
    .replace('#include <normal_fragment_maps>', kind === 'etc' ? '#include <normal_fragment_maps>\n' + COLOR.etc : NORMAL) // 건물은 면 방향이 정해진 뒤 (납작한 면 재질도 있음)
   .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (kind === 'etc' ? GLASS : '')).replace('#include <aomap_fragment>', AO).replace('#include <opaque_fragment>', OUT(kind));
}
/* 바다: 안쪽 바다만 목표 그림처럼 짙은 청록 + 등불이 물결에 길게 비침 (campusFx.js SEA2_FRAG 끝) */
export const SEA_SKIN_PARS = SKIN ? PARS.replace(/uniform vec3 skSunDir[^;]*;/, '').replace(', skSunK;', ';').replace('uniform vec3 skSunDir, skSunCol, skSky;', '') : '';
export const SEA_SKIN = (cove) => (SKIN ? `
  { float k = 1.0 - smoothstep(17.0, 40.0, length((vSeaW.xz - vec2(${cove[0].toFixed(1)}, ${cove[1].toFixed(1)})) * vec2(0.8, 1.0)));
    if (k > 0.0) { vec3 deep = mix(vec3(0.007, 0.044, 0.047), vec3(0.004, 0.030, 0.045), skNight), r3 = texture2D(uRipple, vSeaW.xz / 1.7 + vec2(uTime * 0.03, -uTime * 0.021)).rgb; vec3 N2 = normalize(N + vec3(r3.r - 0.5, 0.0, r3.g - 0.5) * 0.34 * near); vec3 R2 = reflect(-V, N2); float F2 = 0.04 + 0.96 * pow(1.0 - clamp(dot(N2, V), 0.0, 1.0), 4.0);
      vec3 c2 = mix(deep + vec3(0.015, 0.05, 0.045) * shallow * (1.0 - 0.7 * skNight), mix(uSkyHor, uSkyTop, pow(clamp(R2.y, 0.0, 1.0), 0.6)), F2 * 0.34);
      c2 += uSunCol * uSunK * pow(max(dot(R2, uSunDir), 0.0), 60.0) * 0.7 * (1.0 - skNight);
      if (skNight > 0.02) c2 += SK_WARM * vec3(1.0, 1.1, 1.2) * skLamp(vSeaW, reflect(-V, normalize(N2 + vec3(0.0, 1.6, 0.0))), 1.9) * (0.14 + F2) * skNight * 5.0;
      col = mix(col, c2, k * 0.92); } }` : '');

/* 이어 붙는 울퉁불퉁 그림: r·g 기울기 · b 높이 · a 반짝이 알갱이 */
function noiseTex() {
  const S = 256, H = new Float32Array(S * S); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [f, a] of [[4, 0.5], [8, 0.27], [16, 0.14], [32, 0.07], [64, 0.035]]) { const g = Float32Array.from({ length: f * f }, rnd); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * f, v = (y / S) * f, i = u | 0, j = v | 0, s = (t) => t * t * (3 - 2 * t), p = s(u - i), r = s(v - j), G = (m, n) => g[(n % f) * f + (m % f)]; H[y * S + x] += a * ((G(i, j) * (1 - p) + G(i + 1, j) * p) * (1 - r) + (G(i, j + 1) * (1 - p) + G(i + 1, j + 1) * p) * r); } }
  const d = new Uint8Array(S * S * 4), at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)], c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4; d[k] = c(128 + (at(x + 1, y) - at(x - 1, y)) * 2100); d[k + 1] = c(128 + (at(x, y + 1) - at(x, y - 1)) * 2100); d[k + 2] = c(((at(x, y) - 0.5) * 1.75 + 0.5) * 255); d[k + 3] = c(rnd() * 255); }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
/* 불빛 그림: r = 바닥에 닿는 빛 · g = 불빛 자리. lamps [[x, y, z]] · shops [[x, z, 앞 방향, 반 폭, 반 깊이]] */
function lightTex(lamps, shops, dots, box) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), sx = S / box[2], sz = S / box[3], X = (x) => (x - box[0]) * sx, Z = (z) => (z - box[1]) * sz; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
  const blob = (x, z, r, col, k) => { const a = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * sx); for (let i = 0; i <= 6; i++) { const t = i / 6; a.addColorStop(t, `rgba(${col},${(k * (1 - t) ** 2 * (1 + 0.6 * t)).toFixed(3)})`); } g.fillStyle = a; g.fillRect(X(x) - r * sx, Z(z) - r * sz, r * 2 * sx, r * 2 * sz); };
  for (const [x, , z] of lamps) { blob(x, z, 6.2, '255,0,0', 0.62); blob(x, z, 0.75, '0,255,0', 1); }
  for (const [x, z, k] of dots) { blob(x, z, 1.7, '255,0,0', 0.4 * k); blob(x, z, 0.35, '0,255,0', 0.5 * k); }
  for (const [x, z, yaw, w, d, glass] of shops) { // 창·문 앞: 앞으로 갈수록 넓어지며 옅어지는 빛 자락
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx, N = 22, L = 5.6; for (let i = 0; i < N; i++) { const t = i / N, o = d + t * L, h = w * (0.86 + t * 0.55), k = 0.62 * (1 - t) ** 1.7; for (let s = -5; s <= 5; s++) { const u = s / 5; blob(x + fx * o + rx * h * u, z + fz * o + rz * h * u, 0.8 + t * 1.1, '255,0,0', k * 0.13 * (1 - 0.55 * u * u)); } }
    for (let s = -8; s <= 8; s++) if (glass) { const u = s / 8; const [gz, gw, gx] = glass; blob(x + fx * gz + rx * gw * u, z + fz * gz + rz * gw * u, 0.75, '255,0,0', 0.3); if (gx) blob(x + rx * gx + fx * 1.8 * u, z + rz * gx + fz * 1.8 * u, 0.75, '255,0,0', 0.22); } // 진열장 안
    for (let s = -8; s <= 8; s++) blob(x + fx * (d + 0.1) + rx * w * 0.85 * (s / 8), z + fz * (d + 0.1) + rz * w * 0.85 * (s / 8), 0.7, '0,255,0', 0.4);
  }
  const t = new THREE.CanvasTexture(cv); t.flipY = true; t.colorSpace = THREE.NoColorSpace; return t;
}

let RT = null, GR = null, alt = null;
/* 섬 지도 굽기: real.js bakeSnow가 찍은 높이 그림 + 땅·길만 찍은 그림 → 한 장 (그래픽카드로 한 번) */
export function bakeSkin(ren, { snow, ground, paves, lamps, shops, dots }) {
  const b = snow.snowBox.value, box = [b.x, b.y, b.z, b.w], [TOP, D] = [snow.snowY.value.x, snow.snowY.value.y]; SK.skBox.value.copy(b);
  if (!GR) { GR = true; SK.skNoise.value = noiseTex(); import('../../look/build.js').then((m) => m.loadGrain()).then((t) => { SK.skGrain.value = t; }).catch(() => {}); }
  const N = 1024, cam = new THREE.OrthographicCamera(b.x, b.x + b.z, -b.y, -(b.y + b.w), 0, D); cam.position.set(0, TOP, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const g0 = new THREE.WebGLRenderTarget(N, N, { depthTexture: new THREE.DepthTexture(N, N, THREE.UnsignedIntType) }), S = new THREE.Scene(), M = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false }), mk = (g, m) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; S.add(q); }; S.background = new THREE.Color(0);
  mk(ground, M(0x000000)); for (const p of paves) mk(p, M(0xffffff)); const lt = lightTex(lamps, shops, dots, box);
  RT ||= new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { all: { value: snow.snowMap.value }, gd: { value: g0.depthTexture }, gc: { value: g0.texture }, lt: { value: lt }, wh: { value: new THREE.Vector2(b.z, b.w) }, td: { value: new THREE.Vector2(TOP, D) } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 u; uniform highp sampler2D all, gd; uniform sampler2D gc, lt; uniform vec2 wh, td;
    float top(vec2 q){ return td.x - texture2D(all, q).r * td.y; }
    void main(){ float dg = texture2D(gd, u).r, h0 = dg > 0.999 ? ${SEA.toFixed(1)} : td.x - dg * td.y, occ = 0.0, pv = 0.0, pw = 0.0;
      for (int i = 0; i < 20; i++) { float a = float(i) * 0.31416, best = 0.0; vec2 d = vec2(cos(a), sin(a)); for (int j = 0; j < 9; j++) { float r = 0.18 * pow(1.58, float(j)) * (0.85 + 0.3 * fract(float(i) * 0.618)); float t = top(u + d * r / wh) - h0; if (t > 9.5) t = 0.0; best = max(best, max(0.0, t - 0.22) / (r + 0.25)); } occ += best * best / (1.0 + best * best); }
      for (int i = 0; i < 48; i++) { float f = (float(i) + 0.5) / 48.0, a = float(i) * 2.39996, r = sqrt(f) * 1.05, w = 1.0 - 0.6 * f; pv += texture2D(gc, u + vec2(cos(a), sin(a)) * r / wh).r * w; pw += w; }
      vec2 L = texture2D(lt, u).rg; gl_FragColor = vec4(1.0 - occ / 20.0, pv / pw, L.r, L.g); }` });
  const fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), S2 = new THREE.Scene(), c2 = new THREE.Camera(); fs.frustumCulled = false; S2.add(fs);
  const prev = ren.getRenderTarget(), au = ren.shadowMap.autoUpdate, ne = ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate = ren.shadowMap.needsUpdate = false;
  ren.setRenderTarget(g0); ren.clear(); ren.render(S, cam); ren.setRenderTarget(RT); ren.render(S2, c2); ren.setRenderTarget(prev); ren.shadowMap.autoUpdate = au; ren.shadowMap.needsUpdate = ne;
  let R2 = null; // 📦 불빛만 다른 지도 한 장 더 (잠입 놀이의 밤, ops.js). 처음 쓸 때 한 번 그림
  alt = (lit, ready) => { // ready = 그려만 두고 갈아 끼우지 않음
    if (!lit) { SK.skMap.value = RT.texture; return; }
    if (!R2) {
      const t = lightTex(lit, shops, [], box), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: RT.texture }, lt: { value: t } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 u; uniform sampler2D a, lt; void main(){ gl_FragColor = vec4(textureLod(a, u, 0.0).rg, texture2D(lt, u).rg); }' });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), old = ren.getRenderTarget(), au2 = ren.shadowMap.autoUpdate; q.frustumCulled = false; s.add(q); R2 = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      ren.shadowMap.autoUpdate = false; ren.setRenderTarget(R2); ren.render(s, new THREE.Camera()); ren.setRenderTarget(old); ren.shadowMap.autoUpdate = au2; t.dispose(); m.dispose(); q.geometry.dispose();
    }
    if (!ready) SK.skMap.value = R2.texture;
  };
  SK.skMap.value = RT.texture; g0.depthTexture.dispose(); g0.dispose(); lt.dispose(); mat.dispose(); fs.geometry.dispose(); S.children.forEach((o) => o.material.dispose());
}

export const skinLamps = (lit, ready) => alt?.(lit, ready); // lit = 켜 둘 가로등 [[x, y, z]] · null = 원래대로
export { noiseTex }; // 겨울 마을도 같은 결 그림을 씀 (village/vskin.js)
