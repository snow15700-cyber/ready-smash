// 🌿 소풍길 땅 한 장: 잔디 · 모래 둑 · 강물 · 시골길 · 돗자리를 셰이더 하나로 (docs/dev/graphics/picnic.md)
//   가까운 곳(27×32m)은 구운 그늘 그림, 그 바깥은 고른 밝기 — 가장자리 3m에서 천천히 섞여 이음매가 없음
//   makeGround(look, { mat }) → { mesh, tick(t) } : look = roomLook()이 돌려준 것. 느린 PC(3단계↑)는 풀결·물결 잔무늬를 뺌
// + 산 색(mountainMat): 모양은 예전 뿔 그대로, 눈 덮인 봉우리·바위 결만 칠함
import * as THREE from 'three';
import { seeded } from '../../../util.js';
import { tableU } from '../../build.js';
import { room, SUN, ROAD_X, MAT } from './parts.js';

const f = (x) => (+x).toFixed(4), sunN = new THREE.Vector3(...SUN).normalize();

// 풀결 그림 (한 번만): r = 밝기(뿌리 어둡게 → 끝 밝게), g = 누런 정도
let bladeTex = null;
function blades() {
  if (bladeTex) return bladeTex;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true }), rnd = seeded(5);
  g.fillStyle = 'rgb(82,110,0)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const N = 7000;
  for (let i = 0; i < N; i++) {
    const x = rnd() * S, y = rnd() * S, a = -Math.PI / 2 + (rnd() - 0.5) * 2.7, L = 12 + rnd() * 20, dx = Math.cos(a) * L, dy = Math.sin(a) * L, k = 0.35 + 0.65 * (i / N), v = 95 + 130 * k * (0.55 + 0.45 * rnd()), h = 70 + rnd() * 130, w = 1.5 + rnd() * 1.6;
    for (const ox of [0, x + dx < 0 || x < 34 ? S : x > S - 34 ? -S : 0]) for (const oy of [0, y < 34 ? S : y > S - 34 ? -S : 0]) {
      g.strokeStyle = `rgb(${v * 0.72 | 0},${h | 0},0)`; g.lineWidth = w; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + dx * 0.6, y + oy + dy * 0.6); g.stroke();
      g.strokeStyle = `rgb(${v | 0},${h | 0},0)`; g.lineWidth = w * 0.7; g.beginPath(); g.moveTo(x + ox + dx * 0.45, y + oy + dy * 0.45); g.lineTo(x + ox + dx, y + oy + dy); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.flipY = false;
  return (bladeTex = t);
}

// 탁구대에 은은하게 비칠 하늘·산 (작은 그림 여섯 장, 한 번만)
let skyCube = null;
function sky() {
  if (skyCube) return skyCube;
  const S = 32, faces = [];
  for (let k = 0; k < 6; k++) {
    const d = new Uint8Array(S * S * 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S * 2 - 1, v = 1 - (j + 0.5) / S * 2, y = (k === 2 ? 1 : k === 3 ? -1 : v) / Math.hypot(1, u, v), m = Math.max(0, Math.min(1, y * 5 - 0.6)), h = Math.max(0, y);
      const c = y < 0 ? [0.30, 0.42, 0.16] : [0.42 * (1 - m) + (0.86 - 0.42 * h) * m, 0.56 * (1 - m) + (0.95 - 0.25 * h) * m, 0.46 * (1 - m) + m];
      d.set([...c.map((q) => q * 255), 255], (j * S + i) * 4);
    }
    const t = new THREE.DataTexture(d, S, S); t.needsUpdate = true; faces.push(t);
  }
  skyCube = new THREE.CubeTexture(faces); skyCube.generateMipmaps = true; skyCube.minFilter = THREE.LinearMipmapLinearFilter; skyCube.magFilter = THREE.LinearFilter; skyCube.needsUpdate = true;
  return skyCube;
}

const NOISE = `
float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gn(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), q.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), q.x), q.y); }`;

const PARS = `varying vec2 vG; varying vec3 vGw;
uniform sampler2D uLm, uGrain, uBlade; uniform vec4 uLr; uniform float uTex, uShade, uT, uMatOn; uniform vec3 uOpen;
${NOISE}
vec3 riverCol(vec2 p, vec3 V, float d, float far) { // d = 물가에서 떨어진 거리(m)
  float w = uT;
  vec2 q = p * vec2(1.1, 0.55) + vec2(0.0, -w * 0.5);
  float a = gn(q * 1.3 + vec2(w * 0.15, 0.0)), b = gn(q * 2.9 + vec2(-w * 0.35, w * 0.2)), c = uTex > 0.5 ? gn(q * 6.5 + vec2(w * 0.6, -w * 0.3)) : 0.5;
  float am = mix(0.17, 0.035, far);
  vec3 n = normalize(vec3((a + b * 0.6 + c * 0.35 - 0.97) * am * 1.1, 1.0, (a - b * 0.8 + c * 0.3 - 0.05) * am));
  vec3 r = reflect(-V, n); r.y = abs(r.y);
  // 얕은 곳은 모래가 비치고, 깊은 곳은 맑은 파랑
  vec3 deep = mix(vec3(0.012, 0.125, 0.215), vec3(0.034, 0.220, 0.315), a), body = mix(vec3(0.36, 0.40, 0.29), mix(vec3(0.09, 0.36, 0.42), deep, smoothstep(0.5, 3.0, d)), smoothstep(-0.05, 0.75, d));
  vec3 sky = mix(vec3(0.20, 0.47, 0.60), vec3(0.13, 0.40, 0.66), smoothstep(0.08, 0.6, r.y));
  float tree = 1.0 - smoothstep(0.10, 0.24, r.y + (a - 0.5) * 0.10); // 물에 비친 건너편 숲·산
  sky = mix(sky, vec3(0.030, 0.135, 0.150), tree * 0.72);
  float fr = 0.03 + 0.97 * pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 4.0);
  vec3 col = mix(body, sky, min(fr, 0.60));
  float sp = pow(max(dot(r, vec3(${f(sunN.x)}, ${f(sunN.y)}, ${f(sunN.z)})), 0.0), 90.0); col += vec3(1.0, 0.95, 0.8) * sp * 0.8;
  col += vec3(0.5, 0.6, 0.62) * smoothstep(0.64, 0.76, b * 0.6 + c * 0.45) * 0.12 * (1.0 - far); // 잔물결 빛
  float foam = smoothstep(0.10, 0.0, abs(d - 0.10 - 0.06 * sin(w * 0.8 + p.y * 0.7) + (b - 0.5) * 0.16)); col = mix(col, vec3(0.82, 0.88, 0.86), foam * 0.45);
  return col;
}
#include <common>`;

const BODY = `
vec2 p = vG; vec3 V = normalize(cameraPosition - vGw); float px = max(fwidth(p.x), fwidth(p.y)), dist = length(cameraPosition - vGw), far = smoothstep(12.0, 90.0, dist);
// 구운 그늘 (칸 밖은 고른 밝기)
vec2 hf = vec2(${f(room.W / 2)}, ${f(room.D / 2)}), e = hf - abs(p);
vec3 lm = texture2D(uLm, uLr.xy + clamp(vec2(p.x, -p.y) / (hf * 2.0), -0.499, 0.499) * vec2(abs(uLr.z), uLr.w)).rgb; lm = mix(uOpen, lm * lm * 2.5, uLr.z > 0.0 ? smoothstep(0.3, 3.3, min(e.x, e.y)) : 0.0);
float shade = mix(1.0 - uShade, 1.0, getShadowMask());
float z = p.y, n1 = gn(p * 0.9), n2 = gn(p * 3.7 + 9.0), n3 = gn(p * 0.17 + 3.0), wob = (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.16;
float rR = -9.1 + 0.35 * sin(z * 0.31) + 0.2 * sin(z * 0.83 + 1.0), sR = -6.7 + 0.3 * sin(z * 0.27 + 2.0) + 0.18 * sin(z * 0.9), rL = -22.0 - 0.5 * sin(z * 0.23), sL = rL - 2.3 - 0.4 * sin(z * 0.19 + 1.0);
float inRiver = min(rR - p.x, p.x - rL) + wob * 0.5, inSand = min(sR - p.x, p.x - sL) + wob * 1.5, rd = abs(p.x - ${f(ROAD_X)}), inRoad = 3.2 - rd + wob * 0.18;
vec3 alb;
// 잔디: 풀결 + 군데군데 다른 초록
{
  vec2 b = vec2(0.40, 0.62); float k = 0.0;
  if (uTex > 0.5) { vec2 q = p * 0.62; b = mix(texture2D(uBlade, q).rg, texture2D(uBlade, mat2(0.80, 0.60, -0.60, 0.80) * p * 0.43 + 0.37).rg, 0.34); }
  vec3 g0 = mix(vec3(0.105, 0.225, 0.030), vec3(0.200, 0.330, 0.052), clamp(n3 * 0.75 + n1 * 0.35, 0.0, 1.0));
  g0 = mix(g0, vec3(0.300, 0.350, 0.085), smoothstep(0.45, 0.85, b.g) * 0.42);
  alb = g0 * (0.06 + 3.10 * b.r * b.r + 0.58 * b.r) * (0.90 + 0.20 * n2);
  k = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0); alb = mix(alb, alb * 1.18 + vec3(0.018, 0.026, 0.004), k); // 비스듬히 보면 풀 끝이 빛을 받아 환함
  alb *= 1.0 - 0.30 * smoothstep(0.35, 0.0, abs(inSand + 0.12)) * step(inSand, 0.0); // 모래와 만나는 풀 밑동
}
if (inSand > 0.0) {
  float s1 = uTex > 0.5 ? texture2D(uGrain, p * 0.9).b : 0.5, s2 = mix(gh(floor(p * 160.0)), 0.5, clamp(px * 160.0, 0.0, 1.0));
  vec3 s = mix(vec3(0.62, 0.475, 0.285), vec3(0.76, 0.61, 0.40), n1) * (0.78 + 0.34 * s1) * (0.90 + 0.20 * s2);
  s *= mix(0.56, 1.0, smoothstep(0.02, 0.75, -inRiver + (n2 - 0.5) * 0.25)); // 물가는 젖어서 진하게
  alb = mix(alb, s, smoothstep(0.0, 0.10 + px, inSand + (uTex > 0.5 ? (texture2D(uBlade, p * 0.74).r - 0.45) * 0.5 : 0.0)));
}
if (inRoad > -0.5) {
  float s1 = uTex > 0.5 ? texture2D(uGrain, p * 1.3).b : 0.5, s2 = mix(gh(floor(p * 90.0)), 0.5, clamp(px * 90.0, 0.0, 1.0));
  vec3 a = vec3(0.066, 0.070, 0.082) * (0.72 + 0.38 * s1 + 0.24 * n1) * (0.80 + 0.40 * s2);
  float line = 1.0 - smoothstep(0.055, 0.065 + px, abs(rd - 2.95)), dash = (1.0 - smoothstep(0.065, 0.075 + px, rd)) * smoothstep(0.0, 0.03 + px, 2.0 - abs(mod(z, 8.0) - 4.0));
  float wear = 0.70 + 0.30 * smoothstep(0.25, 0.55, n2 * 0.6 + s1 * 0.5);
  a = mix(a, vec3(0.70, 0.69, 0.64), line * wear * 0.85); a = mix(a, vec3(0.80, 0.52, 0.08), dash * wear);
  a = mix(vec3(0.30, 0.24, 0.15) * (0.7 + 0.6 * s1), a, smoothstep(0.0, 0.10, inRoad)); // 길섶 흙
  alb = mix(alb, a, smoothstep(-0.16, 0.0 + px, inRoad + (n2 - 0.5) * 0.12));
}
if (uMatOn > 0.5) { // 돗자리: 빨강·하양 체크 천
  vec2 m = p - vec2(${f(MAT.x)}, ${f(MAT.z)}); m += vec2(sin(m.y * 5.0 + 1.0), sin(m.x * 6.0)) * 0.012; vec2 hm = vec2(${f(MAT.w / 2)}, ${f(MAT.d / 2)}), o = abs(m) - hm; float d = max(o.x, o.y);
  if (d < 0.2) {
    alb *= 1.0 - 0.55 * smoothstep(0.16, 0.0, length(max(o, 0.0))); // 천 밑 그늘
    vec2 q = (m + hm) / (hm * 2.0) * vec2(8.0, 11.0), id = floor(q), fq = fract(q), aa = fwidth(q); vec2 tri = smoothstep(vec2(0.0), aa * 1.2 + 0.02, min(fq, 1.0 - fq));
    float ck = mod(id.x + id.y, 2.0), g = uTex > 0.5 ? texture2D(uGrain, m * 1.5).g : 0.5, we = uTex > 0.5 ? texture2D(uGrain, m.yx * 3.1).g : 0.5;
    vec3 c = mix(vec3(0.62, 0.050, 0.045), vec3(0.86, 0.81, 0.74), mix(0.5, ck, tri.x * tri.y));
    c *= (0.70 + 0.34 * g + 0.26 * we) * (1.0 + 0.05 * sin(m.x * 9.0 + m.y * 4.0) + 0.04 * sin(m.y * 13.0));
    c = mix(c, vec3(0.80, 0.74, 0.66), smoothstep(-0.028, -0.022, d)); // 흰 단
    alb = mix(alb, c, 1.0 - smoothstep(-px, px * 0.3 + 0.001, d));
  }
}
alb *= diffuse;
vec3 col = alb * lm * shade;
if (inRiver > 0.0) { float occ = clamp(dot(lm, vec3(0.4)), 0.25, 1.1); col = mix(col, riverCol(p, V, inRiver, far) * diffuse * occ * shade, smoothstep(0.0, 0.05 + px, inRiver)); }
vec3 outgoingLight = col;`;

export function makeGround({ root, u }, { mat = true, open = [1, 1, 1] } = {}) {
  const floor = root.children[0], P = floor.geometry.attributes.position, L = floor.geometry.attributes.aLm;
  // 바닥 조각의 그늘 자리: 네 귀퉁이에서 거꾸로 셈 (u = x, v = -z)
  const lr = new THREE.Vector4((L.getX(0) + L.getX(P.count - 1)) / 2, (L.getY(0) + L.getY(P.count - 1)) / 2, L.getX(P.count - 1) - L.getX(0), L.getY(P.count - 1) - L.getY(0));
  if (!mat) lr.z *= -1; // 🏠 집이 들어간 배경: 탁구대·돗자리 그늘도 뺌
  const U = { uLm: u.uLm, uGrain: u.uGrain, uTex: u.uTex, uShade: u.uShade, uBlade: { value: blades() }, uLr: { value: lr }, uOpen: { value: new THREE.Vector3(...open) }, uT: { value: 0 }, uMatOn: { value: mat ? 1 : 0 } };
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', 'varying vec2 vG; varying vec3 vGw;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvG = position.xz; vGw = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', PARS).replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace(/vec3 outgoingLight = [^;]+;/, BODY);
  };
  m.customProgramCacheKey = () => 'picnic-ground';
  const g = new THREE.PlaneGeometry(700, 700); g.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.userData.noBake = true;
  const before = floor.onBeforeRender, box = new THREE.Vector3(7, 6, 7);
  mesh.onBeforeRender = () => { before(); if (u.uTex.value) { tableU.uEnv.value = sky(); tableU.uBox.value.copy(box); tableU.uGloss.value = 0.4; } }; // 탁구대 광택: 하늘빛
  root.remove(floor); root.add(mesh);
  return { mesh, tick(t) { U.uT.value = t; } };
}

// 한꺼번에 그리는 것(꽃·풀·그늘)이 경기 시작 물결 때 땅과 같은 원으로 잘리게: 자리 옮기기를 begin_vertex에서 미리 함 (bubbleFx.js는 그 뒤 자리로 원을 잼)
export function waveCut(m) {
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (instanceMatrix * vec4(transformed, 1.0)).xyz;').replace('#include <project_vertex>', '#undef USE_INSTANCING\n#include <project_vertex>'); };
  m.customProgramCacheKey = () => 'picnic-inst';
  return m;
}

// 산: 뿔 하나하나의 색(aTint)·높이(aTop) 위에 눈·바위 결. 모양은 그대로
export function mountainMat() {
  const m = new THREE.MeshLambertMaterial({ flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 aMt; attribute vec3 aTint; varying vec4 vMt; varying vec3 vTint, vMp;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvMt = aMt; vTint = aTint; vMp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `varying vec4 vMt; varying vec3 vTint, vMp;\n${NOISE}\n#include <common>`).replace('#include <color_fragment>', `#include <color_fragment>
{
  float sid = floor(vMt.x + 0.5) * 0.37, h = vMp.y / vMt.y, a = atan(vMp.z - vMt.w, vMp.x - vMt.z); // 봉우리에서 본 방향
  float zz = abs(fract(a * 1.6 + sid) - 0.5) * 2.0, z2 = abs(fract(a * 3.7 + sid * 3.0) - 0.5) * 2.0;
  float line = 0.60 + 0.13 * zz + 0.03 * z2 - clamp((vMt.y - 70.0) / 500.0, -0.04, 0.08), aa = fwidth(h) + 0.003;
  // 큼직한 바위 면: 비스듬한 칸마다 밝기를 조금씩 다르게
  vec2 q = vec2(a * 3.2 + h * 1.7, h * 5.0 - a * 0.9); vec2 id = floor(q), fq = fract(q); float tri = step(fq.x, fq.y), k = gh(id + tri * 0.37 + sid);
  vec3 g = vTint * (0.86 + 0.28 * k) * (0.94 + 0.12 * gn(vMp.xy * vec2(0.11, 0.06) + vMp.z * 0.05)) * mix(0.90, 1.08, h);
  vec3 sn = mix(vec3(0.80, 0.93, 1.16), vec3(0.98, 1.08, 1.28), 0.35 + 0.65 * k);
  diffuseColor.rgb *= mix(g, sn, smoothstep(line - aa, line + aa, h));
}`);
  };
  m.customProgramCacheKey = () => 'picnic-mountain';
  return m;
}
