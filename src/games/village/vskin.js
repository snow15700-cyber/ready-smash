// 🎨 겨울 마을 — 미니어처 사진 같은 표면 (docs/dev/village.md 32장, 목표 그림 ref/graphics/village-*-goal.jpg)
// 새 광장 섬(island/skin.js)과 같은 방법을 마을에 맞게: 위에서 내려다본 '마을 지도' 한 장을 켤 때 한 번 굽고, 재질이 그것과 결 그림을 읽음 → 그리기 횟수 그대로, 진짜 불빛 추가 0
//   지도 r 하늘이 보이는 만큼(구석 그늘) · g 땅 높이(마을은 세 층이라 벽 밑동을 땅에서 잼) · b 불빛이 닿는 만큼 · a 불빛이 있는 곳(젖은 길·얼음에 비침)
//   길 재질은 꼭짓점에 aRd(길 따라 m, 가운데에서 m, 종류, 갈림길 안쪽인지)를 더 가짐
// 보기만 다름 — 걷기·운전·판정과 상관없음. ?skin=0 = 예전 모습(비교용)
import * as THREE from 'three';
import { noiseTex } from '../island/skin.js';

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('skin');
export const VSKIN = q !== '0';
const BOX = [-132, -132, 264, 268], G0 = -1.6, GH = 12.8, N = 2048; // 지도 범위(x, z, 폭, 깊이) · 땅 높이 0~1 ↔ m
export const inBox = (x, z) => x > BOX[0] + 4 && x < BOX[0] + BOX[2] - 4 && z > BOX[1] + 4 && z < BOX[1] + BOX[3] - 4;
const KIND = { line: -1, asphalt: 0, curb: 1, slab: 2, bank: 3 };
export const roadKind = (seg) => (seg < 2 ? KIND.asphalt : seg < 4 ? KIND.curb : seg < 5 ? KIND.slab : KIND.bank); // build.js HALF의 몇 번째 칸

const PARS = `
varying vec3 vW; varying float vUp;
uniform sampler2D vkMap, vkNoise, vkGrain; uniform vec4 vkBox; uniform float vkNight, vkFine; uniform vec3 vkSky, vkSun;
const vec3 VK_WARM = vec3(1.0, 0.64, 0.26);
vec2 vkUv(vec2 p) { return vec2((p.x - vkBox.x) / vkBox.z, 1.0 - (p.y - vkBox.y) / vkBox.w); }
vec4 vkAt(vec2 p) { return texture2D(vkMap, vkUv(p)); } // 지도 끝줄은 (1, 0, 0, 0)이라 밖은 저절로 그늘·불빛 없음
float vkH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* 비친 등불: 되비친 눈길이 등 높이(3.9m)·창 높이(1.4m)에 닿는 자리에 불빛이 있나 */
float vkLamp(vec3 p, float gy, vec3 R, float blur) {
  float up = max(R.y, 0.05), a = 3.9 / up, b = 1.4 / up; vec2 u = vkUv(p.xz + R.xz * a), v = vkUv(p.xz + R.xz * b); float L = length(R.xz);
  return textureLod(vkMap, u, blur).a * (1.0 - smoothstep(14.0, 38.0, a * L)) + textureLod(vkMap, v, blur).a * 0.6 * (1.0 - smoothstep(6.0, 18.0, b * L));
}`;
const HEAD = (etc) => `
  vec4 kM = ${etc ? 'vec4(1.0, 0.0, 0.0, 0.0)' : 'vkAt(vW.xz)'}; float kAo = kM.r, kLit = kM.b, kSnow = 0.0, kWet = 0.0, kDist = length(vViewPosition), kGy = kM.g * ${GH.toFixed(1)} + ${G0.toFixed(1)}; vec2 kG = vec2(0.0);`;
const NOISE = `
  float kNear = (1.0 - smoothstep(12.0, 30.0, kDist)) * vkFine; vec3 n1 = texture2D(vkNoise, vW.xz / 11.0).rgb, n2 = texture2D(vkNoise, vW.xz / 3.1 + 0.37).rgb, n3 = vec3(0.5); if (kNear > 0.0) n3 = mix(n3, texture2D(vkNoise, vW.xz / 0.9 + 0.71).rgb, kNear);`;
const snowCol = (k) => `
  { vec3 sc = vec3(0.86, 0.885, 0.93) * (0.90 + 0.12 * n1.b + 0.08 * (n2.b - 0.5) + 0.12 * (n3.b - 0.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, sc, ${k}); kG += ((n1.rg - 0.5) * 0.75 + (n2.rg - 0.5) * 0.40 + (n3.rg - 0.5) * 0.35) * ${k}; kSnow = max(kSnow, ${k}); }`;
const COLOR = {
  land: `${NOISE} ${snowCol('1.0')}`,
  // 얼음: 서리 얼룩 + 스케이트 자국 + 하늘·등불 비침 (먼 바다는 얼룩만)
  ice: `${NOISE}
  { float fr = smoothstep(0.42, 0.75, n1.b * 0.6 + n2.b * 0.4), r = length(vW.xz), lake = 1.0 - smoothstep(22.2, 23.2, r); vec2 w1 = texture2D(vkNoise, vW.xz / 23.0 + 0.2).rg - 0.5;
    float l1 = abs(sin(dot(vW.xz + w1 * 9.0, vec2(1.7, 0.6)))), l2 = abs(sin(dot(vW.xz - w1.yx * 11.0, vec2(-0.8, 1.5)))), px = fwidth(vW.x) + fwidth(vW.z); float sc = (1.0 - smoothstep(0.0, 0.022 + px * 1.5, l1) + 1.0 - smoothstep(0.0, 0.022 + px * 1.5, l2)) * smoothstep(0.45, 0.62, n2.b) * (1.0 - smoothstep(0.03, 0.14, px)) * vkFine;
    vec3 ic = mix(vec3(0.33, 0.62, 0.66), vec3(0.62, 0.81, 0.83), fr * 0.75); ic = mix(ic, vec3(0.86, 0.93, 0.95), clamp(sc * 0.75, 0.0, 0.75)); ic = mix(ic, vec3(0.84, 0.88, 0.93), smoothstep(20.6, 22.6, r + (n2.b - 0.5) * 2.2) * lake); diffuseColor.rgb = mix(diffuseColor.rgb * (0.86 + 0.2 * n1.b), ic, lake);
    kG = (n2.rg - 0.5) * 0.10 + (n3.rg - 0.5) * 0.05; kWet = (1.0 - fr * 0.55) * mix(0.35, 1.0, lake); }`,
  road: `${NOISE}
  { float kd = floor(vRd.z + 0.5), o = abs(vRd.y), jn = clamp(vRd.w, 0.0, 1.0), px = max(fwidth(vW.x), fwidth(vW.z)), gr = kNear > 0.0 ? mix(0.5, texture2D(vkNoise, vW.xz / 2.3).a, kNear) : 0.5; vec3 st = diffuseColor.rgb; float c = 0.0, wet = 0.0;
    if (kd < -0.5) { st *= 0.80 + 0.1 * n2.b; st = mix(st, vec3(0.12), smoothstep(0.52, 0.70, n3.b * 0.5 + n2.b * 0.5) * 0.5); } // 차선: 조금 닳음
    else if (kd < 0.5) { // 아스팔트: 짙고 살짝 젖음 · 가장자리로 갈수록 눈 · 바퀴 자국
      st = vec3(0.060, 0.066, 0.078) * (0.86 + 0.28 * n2.b) * (1.0 + (gr - 0.5) * 2.2); kG += (n3.rg - 0.5) * 0.22;
      vec3 ls = texture2D(vkNoise, vec2(vRd.x / 17.0, o * 0.62)).rgb; // 길 따라 길게 늘인 무늬 = 바퀴 결
      c = smoothstep(1.75, 3.05, o) * 0.92 + (ls.b - 0.5) * 0.85 * smoothstep(1.2, 2.4, o) + (n2.b - 0.5) * 0.45 + (n3.b - 0.5) * 0.22; c *= 1.0 - jn;
      float dust = ((smoothstep(0.50, 0.78, ls.b) * 0.10 + smoothstep(0.55, 0.62, ls.b) * 0.10 * n3.b * exp(-pow((o - 2.15) * 2.4, 2.0))) + smoothstep(0.62, 0.8, n1.b) * 0.02) * smoothstep(0.3, 1.6, o) * (1.0 - 0.6 * jn) * (0.5 + n3.b); st = mix(st, vec3(0.62, 0.65, 0.70), dust); wet = 1.0 - dust * 4.0;
    } else if (kd < 1.5) { st = vec3(0.42, 0.405, 0.385) * (0.82 + 0.3 * n2.b) * (1.0 + (gr - 0.5) * 0.4); float u = fract(vRd.x / 1.5), e = min(u, 1.0 - u) * 1.5; st *= 1.0 - 0.45 * (1.0 - smoothstep(0.012, 0.025 + px, e)) * (1.0 - smoothstep(0.05, 0.16, px)); c = 0.02 + (n1.b - 0.5) * 0.9 + (n2.b - 0.5) * 0.9 + (n3.b - 0.5) * 0.3; wet = 0.4; }
    else if (kd < 2.5) { // 보도: 크기가 조금씩 다른 돌판
      float v = (o - 3.18) / 0.54, row = floor(v), u = vRd.x / 0.92 + vkH(vec2(row, sign(vRd.y) + 4.0)) , id = vkH(vec2(floor(u) + 0.5, row + 0.5 + sign(vRd.y) * 3.0)); vec2 f = vec2(fract(u), fract(v)), e = vec2(min(f.x, 1.0 - f.x) * 0.92, min(f.y, 1.0 - f.y) * 0.54); float d = min(e.x, e.y), jt = (1.0 - smoothstep(0.010, 0.020 + px, d)) * (1.0 - smoothstep(0.05, 0.18, px));
      st = mix(vec3(0.30, 0.275, 0.25), vec3(0.47, 0.435, 0.395), id) * (0.84 + 0.32 * n3.b) * (1.0 + (gr - 0.5) * 0.5) * (1.0 - 0.68 * jt); kG += (vec2(id - 0.5, vkH(vec2(id, 1.3)) - 0.5) * 0.12 + (n3.rg - 0.5) * 0.25) * vkFine;
      c = smoothstep(4.0, 4.9, o) * 0.55 + (1.0 - kM.r) * 0.15 + (n1.b - 0.5) * 1.25 + (n2.b - 0.5) * 0.95 + (n3.b - 0.5) * 0.3 + jt * 0.10 + 0.10; wet = 0.7 * (1.0 - jt); }
    float k = kd > 2.5 ? 1.0 : kd < -0.5 ? 0.0 : smoothstep(0.42, 0.58, c), dt = smoothstep(0.22, 0.48, c) * 0.24 * (0.4 + n3.b) * step(0.5, kd); diffuseColor.rgb = st; ${snowCol('k')}
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.83, 0.87), dt * (1.0 - k)); kWet = clamp(wet, 0.0, 1.0) * (1.0 - k) * (1.0 - dt) * (0.30 + 0.70 * smoothstep(0.40, 0.62, n1.b * 0.55 + n2.b * 0.45)); }`,
  // 집·가게·나무·돌담·의자: 벽 결, 밑동 그늘, 등불 (면 방향이 정해진 뒤에)
  etc: `
  { vec3 wn = inverseTransformDirection(normal, viewMatrix); vec4 kO = vkAt(vW.xz + wn.xz * 0.6); float h = vW.y - (kO.g * ${GH.toFixed(1)} + ${G0.toFixed(1)}), low = step(-0.8, h) * step(0.003, kO.g), fine = vkFine * (1.0 - smoothstep(14.0, 32.0, kDist));
    kAo = mix(1.0, kO.r, (1.0 - smoothstep(0.15, 2.4, h)) * low * 0.9); kLit = kO.b * (1.0 - smoothstep(0.8, 5.2, h)) * low * 0.85;
    kAo *= mix(1.0, 0.62, smoothstep(0.3, 0.9, -wn.y)); // 처마 밑면
    vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); kSnow = smoothstep(0.80, 0.90, mn);
    if (fine > 0.01) {
      float wood = smoothstep(1.12, 1.35, c.r / max(c.g, 0.01)) * smoothstep(1.15, 1.6, c.g / max(c.b, 0.01)) * step(mx, 0.62), side = step(abs(wn.x), abs(wn.z)); vec2 uv = abs(wn.y) > 0.7 ? vW.xz : side > 0.5 ? vW.xy : vW.zy;
      if (kSnow > 0.5) { vec3 a = texture2D(vkNoise, uv / 1.4 + 0.3).rgb; diffuseColor.rgb *= 1.0 + (a.b - 0.5) * 0.10 * fine; normal = normalize(normal + mat3(viewMatrix) * vec3(0.5 - a.r, 0.0, 0.5 - a.g) * 0.32 * fine); }
      else { vec3 g = texture2D(vkGrain, wood > 0.5 ? uv.yx / 0.8 : uv / 1.9).rgb; diffuseColor.rgb *= 1.0 + mix((g.b - 0.5) * 0.16, (g.r - 0.5) * 0.9, step(0.5, wood)) * fine * smoothstep(0.02, 0.10, mx); }
      diffuseColor.rgb *= mix(1.0, 0.80, wood);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.90, 0.94), kSnow); }`,
};
const NORMAL = '#include <normal_fragment_maps>\n normal = normalize(normal + mat3(viewMatrix) * vec3(-kG.x, 0.0, -kG.y) * (0.5 + 0.5 * vkFine));';
// 그늘은 하늘빛에 많이, 햇빛에는 조금. 눈 그늘은 푸르게 · 낮에는 하늘빛을 줄이고 햇빛을 올려 밝고 어두운 곳이 갈리게
const AO = (etc) => `#include <aomap_fragment>
 { vec3 dk = mix(vec3(0.34, 0.36, 0.44), vec3(0.42, 0.53, 0.76), kSnow); float a = clamp(kAo * 1.15, 0.0, 1.0);
   reflectedLight.indirectDiffuse *= mix(dk, vec3(1.0), a) * mix(vec3(0.80, 0.855, 0.94), vec3(1.0), vkNight)${etc ? ' * (1.0 + 0.24 * kSnow)' : ''}; reflectedLight.directDiffuse *= mix(0.65, 1.0, a) * mix(vec3(1.34, 1.24, 1.08), vec3(1.05), vkNight); }`;
const out = (kind) => ` {
   { float w = kLit * vkNight; outgoingLight *= vec3(1.0, 1.0 - 0.10 * w, 1.0 - 0.62 * min(w, 1.0)); } // 파란 눈 위에서 보라색이 안 되게 파란빛을 덜어 냄
   outgoingLight += diffuseColor.rgb * VK_WARM * kLit * vkNight * ${kind === 'etc' ? '1.0' : 'mix(2.6, 1.35, kSnow)'};
   ${kind === 'etc' ? '' : `vec3 V = normalize(cameraPosition - vW);
   if (kSnow > 0.5 && kDist < 15.0 && vkFine > 0.5) { // 눈 반짝임: 보는 자리가 바뀌면 다른 알갱이가 반짝
     float s = texture2D(vkNoise, vW.xz * 0.83).a, gl = smoothstep(0.972, 1.0, fract(s * 7.0 + dot(V, vec3(3.1, 5.7, 2.3)))) * step(0.80, s) * (1.0 - smoothstep(6.0, 15.0, kDist));
     outgoingLight += gl * (vkSun * 0.30 * (1.0 - vkNight) + VK_WARM * kLit * vkNight * 1.6 + vec3(0.10, 0.13, 0.20) * vkNight); }
   ${kind === 'land' ? '' : `if (kWet > 0.03) { // 젖은 길·얼음: 하늘빛 조금 + 등불이 길게 번져 비침
     vec3 Nw = normalize(vec3(-kG.x * 0.32, 1.0, -kG.y * 0.32)), R = reflect(-V, Nw); float F = 0.05 + 0.80 * pow(1.0 - clamp(dot(Nw, V), 0.0, 1.0), 3.0);
     outgoingLight = mix(outgoingLight, vkSky, F * kWet * ${kind === 'ice' ? '0.60' : '0.34'} * (1.0 - 0.35 * vkNight));
     if (vkNight > 0.02 && kDist < 60.0) outgoingLight += VK_WARM * vkLamp(vW, kGy, normalize(R + vec3(0.0, 0.03, 0.0)), 1.6 + min(1.6, kDist * 0.06)) * (F + 0.03) * kWet * vkNight * ${kind === 'ice' ? '7.0' : '5.5'}; }`}`}
 }
 #include <opaque_fragment>`;

const flat = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
let NOISE_T = null, GRAIN_T = null; // 결 그림은 집을 다시 들어와도 같은 것을 씀

/* 마을 하나의 표면 = { mats: { land, ice, road, etc }, night(k), fine(on), bake(ren, …), dispose() } */
export function makeSkin() {
  const U = { vkMap: { value: flat(255, 0, 0, 0) }, vkBox: { value: new THREE.Vector4(...BOX) }, vkNoise: { value: (NOISE_T ||= noiseTex()) }, vkGrain: { value: GRAIN_T || flat(128, 128, 128, 255) }, vkNight: { value: 0 }, vkFine: { value: 1 }, vkSky: { value: new THREE.Color() }, vkSun: { value: new THREE.Color() } };
  if (!GRAIN_T) import('../../look/build.js').then((m) => m.loadGrain()).then((t) => { t.anisotropy = 2; U.vkGrain.value = GRAIN_T = t; }).catch(() => {});
  const mk = (kind) => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); const road = kind === 'road';
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying float vUp;${road ? ' attribute vec4 aRd; varying vec4 vRd;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 w = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n vW = (modelMatrix * w).xyz; }${road ? ' vRd = aRd;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${road ? 'varying vec4 vRd;' : ''}${PARS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${HEAD(kind === 'etc')}${kind === 'etc' ? '' : COLOR[kind]}`)
        .replace('#include <normal_fragment_maps>', kind === 'etc' ? `#include <normal_fragment_maps>${COLOR.etc}` : NORMAL)
        .replace('#include <aomap_fragment>', AO(kind === 'etc')).replace('#include <opaque_fragment>', out(kind));
    };
    m.customProgramCacheKey = () => 'vskin-' + kind; return m;
  };
  const mats = { land: mk('land'), ice: mk('ice'), road: mk('road'), etc: mk('etc') }; let RT = null, ROOM = null;
  return {
    mats,
    sky(k, sky, sun) { U.vkNight.value = k; U.vkSky.value.copy(sky); U.vkSun.value.copy(sun); }, // sky.js가 때가 바뀔 때
    /* 가게 안 방(island/shopDeco.js)을 마을의 밤·하늘 값으로 */
    rooms(o) { const m = o.material, f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.uniforms.skNight = U.vkNight; s.uniforms.skSky = U.vkSky; ROOM = s.uniforms.shTex.value; }; m.customProgramCacheKey = () => 'vskin-rooms'; },
    fine(on) { U.vkFine.value = on ? 1 : 0; },
    /* 지도 굽기: 다 지은 뒤 한 번 (그래픽카드로, 16조각에 나눠 화면이 안 멈추게). all = 높이를 재는 것 전부 · ground = 땅·길만 · lamps [[x, z]] · dots [[x, z, 세기]] 작은 등 · pools [[x, y, z, 크기, 세기]] 창 앞 빛 */
    async bake(ren, { all, ground, lamps, dots, pools }, alive = () => true, wait = () => new Promise((f) => setTimeout(f, 12))) {
      const TOP = 60, D = 70, b = BOX, cam = new THREE.OrthographicCamera(b[0], b[0] + b[2], -b[1], -(b[1] + b[3]), 0, D); cam.position.set(0, TOP, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      const rt = () => new THREE.WebGLRenderTarget(N, N, { depthTexture: new THREE.DepthTexture(N, N, THREE.UnsignedIntType) }), A = rt(), Gd = rt(), S = new THREE.Scene(), flatM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); S.overrideMaterial = flatM; S.matrixWorldAutoUpdate = false;
      const keep = () => { const p = ren.getRenderTarget(), au = ren.shadowMap.autoUpdate, ne = ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate = ren.shadowMap.needsUpdate = false; return () => { ren.setRenderTarget(p); ren.shadowMap.autoUpdate = au; ren.shadowMap.needsUpdate = ne; }; };
      for (const [t, list] of [[A, all], [Gd, ground]]) { S.children = list; list.forEach((o) => o.updateWorldMatrix(true, false)); const back = keep(); ren.setRenderTarget(t); ren.clear(); ren.render(S, cam); back(); S.children = []; await wait(); }
      const lt = lightTex(lamps, dots, pools);
      RT = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); RT.scissorTest = true;
      const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { all: { value: A.depthTexture }, gd: { value: Gd.depthTexture }, lt: { value: lt }, wh: { value: new THREE.Vector2(b[2], b[3]) } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `varying vec2 u; uniform highp sampler2D all, gd; uniform sampler2D lt; uniform vec2 wh; float top(vec2 q){ float d = texture2D(all, q).r; return d > 0.999 ? -1.1 : ${TOP.toFixed(1)} - d * ${D.toFixed(1)}; }
        void main(){ float dg = texture2D(gd, u).r, h0 = dg > 0.999 ? -1.1 : ${TOP.toFixed(1)} - dg * ${D.toFixed(1)}, occ = 0.0;
          for (int i = 0; i < 16; i++) { float a = float(i) * 0.3927, best = 0.0; vec2 d = vec2(cos(a), sin(a)); for (int j = 0; j < 8; j++) { float r = 0.2 * pow(1.62, float(j)) * (0.85 + 0.3 * fract(float(i) * 0.618)), t = top(u + d * r / wh) - h0; if (t > 11.0) t = 0.0; best = max(best, max(0.0, t - 0.2) / (r + 0.25)); } occ += best * best / (1.0 + best * best); }
          vec2 L = texture2D(lt, u).rg; gl_FragColor = vec4(1.0 - occ / 16.0, clamp((h0 - (${G0.toFixed(1)})) / ${GH.toFixed(1)}, 0.0, 1.0), L); vec2 e = min(u, 1.0 - u); gl_FragColor = mix(vec4(1.0, 0.0, 0.0, 0.0), gl_FragColor, smoothstep(0.004, 0.02, min(e.x, e.y))); }` });
      const fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), S2 = new THREE.Scene(), c2 = new THREE.Camera(); fs.frustumCulled = false; S2.add(fs); let ok = true;
      for (let i = 0; i < 16; i++) { if (!(ok = alive())) break; if (i === 15) RT.texture.generateMipmaps = true; const h = N / 16, au = ren.autoClear, back = keep(); RT.scissor.set(0, i * h, N, h); ren.autoClear = false; ren.setRenderTarget(RT); ren.render(S2, c2); back(); ren.autoClear = au; await wait(); }
      if (ok) U.vkMap.value = RT.texture;
      for (const t of [A, Gd]) { t.depthTexture.dispose(); t.dispose(); } lt.dispose(); m.dispose(); flatM.dispose(); fs.geometry.dispose();
    },
    dispose() { RT?.dispose(); ROOM?.dispose(); },
  };
}

/* 불빛 그림: r = 바닥에 닿는 빛 · g = 불빛 자리 */
function lightTex(lamps, dots, pools) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), sx = S / BOX[2], sz = S / BOX[3]; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
  const blob = (x, z, r, col, k) => { const X = (x - BOX[0]) * sx, Z = (z - BOX[1]) * sz, a = g.createRadialGradient(X, Z, 0, X, Z, r * sx); for (let i = 0; i <= 6; i++) { const t = i / 6; a.addColorStop(t, `rgba(${col},${(k * (1 - t) ** 2 * (1 + 0.6 * t)).toFixed(3)})`); } g.fillStyle = a; g.fillRect(X - r * sx, Z - r * sz, r * 2 * sx, r * 2 * sz); };
  for (const [x, z] of lamps) { blob(x, z, 7.5, '255,0,0', 0.75); blob(x, z, 0.8, '0,255,0', 1); }
  for (const [x, z, k] of dots) { blob(x, z, 2, '255,0,0', 0.22 * k); blob(x, z, 0.75, '0,255,0', 0.9 * k); }
  for (const [x, , z, size, k] of pools) { blob(x, z, size * 0.62, '255,0,0', 0.62 * k); blob(x, z, Math.min(1.6, size * 0.2), '0,255,0', 0.35 * k); }
  const t = new THREE.CanvasTexture(cv); t.flipY = true; t.colorSpace = THREE.NoColorSpace; return t;
}
