// 🎨 경기장 그래픽 공용 도구 (docs/dev/graphics.md 5-3장): 구운 그늘 + 재질 결 + 가짜 반사
//   roomLook(renderer, room, lightUrl) → { root, u } : root = 바닥 한 덩어리 + 나머지 한 덩어리 (그리기 2번)
//   room = src/look/rooms/<방>/parts.js, 그늘 = 같은 폴더 light.webp (scripts/look-bake.mjs <방>). 경기 중 계산이 거의 없음
//   그림이 오기 전엔 고른 밝기로 보이고, 반사는 방 안 그림을 한 번 찍은 뒤부터 켜짐. 느린 PC(가볍게 3단계↑)는 결·반사를 끔
//   ⚠️ 여러 방이 같이 쓰는 파일: 바꾸면 모든 방에 영향 → 고친 뒤엔 체육관도 한 번 보기
// 보기만 다름 — 판정·네트워크와 상관없음.
import * as THREE from 'three';
import { lite } from '../plazaLook.js';
import { pack, hex } from './kit.js';
import { FLOORS } from './floors.js';
import grainUrl from './grain.webp';

const LM_RANGE = 2.5; // scripts/look-bake.mjs의 RANGE와 같게
const loader = new THREE.TextureLoader();
const load = (url) => new Promise((ok, no) => loader.load(url, ok, undefined, no));

// 결 그림 3장(회색)을 색 칸 하나씩에: r 나무 · g 천 · b 흙벽
export const loadGrain = () => load(grainUrl).then(({ image }) => {
  const S = image.width, c = document.createElement('canvas'); c.width = S; c.height = S * 3;
  const g = c.getContext('2d'); g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, S, S * 3).data, o = new Uint8Array(S * S * 4), n = S * S;
  for (let i = 0; i < n; i++) { o[i * 4] = d[i * 4]; o[i * 4 + 1] = d[(n + i) * 4]; o[i * 4 + 2] = d[(2 * n + i) * 4]; o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
});
// 그림이 오기 전에 쓰는 한 점짜리 그림
const dot = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };

function geoOf(parts, atlas, pick) {
  const pos = [], nor = [], lm = [], det = [], col = [], knd = [], grp = [], idx = [];
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  parts.forEach((p, id) => {
    const r = atlas.at[id], S = atlas.S, ox = rnd(), oy = rnd();
    if (!pick(p)) return;
    const base = pos.length / 3, c = hex(p.color).map((v) => v * (p.view ?? (p.glow ? 7 * Math.min(1.4, p.glow) : 1))), long = p.kind > 4.5 || p.sv >= p.su, e = 1e-3;
    for (let j = 0; j <= p.nv; j++) for (let i = 0; i <= p.nu; i++) {
      const u = i / p.nu, v = j / p.nv;
      pos.push(...p.P(u, v));
      const A = p.P(Math.max(0, u - e), v), B = p.P(Math.min(1, u + e), v), C = p.P(u, Math.max(0, v - e)), D = p.P(u, Math.min(1, v + e));
      a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); b.set(D[0] - C[0], D[1] - C[1], D[2] - C[2]);
      if (b.lengthSq() < 1e-12) b.set(0, 1, 0);
      n.crossVectors(a, b).normalize(); if (p.flip) n.negate();
      nor.push(n.x, n.y, n.z);
      lm.push((r.x + u * r.w) / S, (r.y + v * r.h) / S);
      det.push((long ? u * p.su : v * p.sv) + ox, (long ? v * p.sv : u * p.su) + oy); // 결은 긴 쪽으로
      col.push(...c); knd.push(p.kind + (p.grp ? 0 : 10)); grp.push(p.grp);
    }
    for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) { const q = base + j * (p.nu + 1) + i, w = p.nu + 1; if (p.flip) idx.push(q, q + w + 1, q + 1, q, q + w, q + w + 1); else idx.push(q, q + 1, q + w + 1, q, q + w + 1, q + w); }
  });
  // piv = 이 점이 속한 물건의 [가운데 x, 바닥 y, 가운데 z, 방 자체면 1] — 경기 시작 물결 때 물건마다 솟게 (bubbleFx.js)
  const box = {};
  grp.forEach((k, i) => { const b = (box[k] ||= new THREE.Box3()); b.expandByPoint(a.fromArray(pos, i * 3)); });
  const piv = grp.flatMap((k) => (k ? [(box[k].min.x + box[k].max.x) / 2, box[k].min.y, (box[k].min.z + box[k].max.z) / 2, 0] : [0, 0, 0, 1]));
  const g = new THREE.BufferGeometry(), F = (name, arr, k) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, k));
  F('position', pos, 3); F('normal', nor, 3); F('aLm', lm, 2); F('aDet', det, 2); F('aCol', col, 3); F('aKind', knd, 1); F('piv', piv, 4); g.setIndex(idx);
  return g;
}

const VERT_PARS = `attribute vec2 aLm; attribute vec2 aDet; attribute vec3 aCol; attribute float aKind;
varying vec2 vLm; varying vec2 vDet; varying vec3 vCol; varying float vKind, vShell; varying vec3 vGp; varying vec3 vGn; varying vec3 vLp, vLc;
#include <common>`;
const VERT = `#include <project_vertex>
vLm = aLm; vDet = aDet; vCol = aCol; vShell = step(9.5, aKind); vKind = aKind - 10.0 * vShell; // 10을 더한 것 = 방 자체(벽·천장)
 vGp = (modelMatrix * vec4(position, 1.0)).xyz; vGn = mat3(modelMatrix) * normal;
 vLp = position; vLc = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz); // 경기장 기준 자리·카메라 (돌려 놓은 바깥 경기장의 바닥 무늬용)`;
// 가짜 반사: 미리 찍은 방 안 그림을 '방 상자'에 맞춰 비춤. 비친 물건이 멀수록 흐리게
const ENV_GLSL = `
uniform samplerCube uEnv; uniform float uGloss; uniform vec3 uBox;
vec3 roomRefl(vec3 p, vec3 r, float blur) {
  vec3 bx = uBox; // 방 상자: 가운데에서 옆벽까지 · 높이 · 앞뒤 벽까지
  vec3 t = max((vec3(bx.x, bx.y, bx.z) - p) / r, (vec3(-bx.x, 0.0, -bx.z) - p) / r);
  float m = min(t.x, min(t.y, t.z));
  vec3 d = p + r * m - vec3(0.0, 1.6, 0.0);
  return textureLod(uEnv, d, clamp(log2(1.0 + m * blur), 0.0, 6.0)).rgb;
}
float fres(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }`;
// 창밖 풍경(5): 흐릿한 하늘과 나무 — 밝게 날아간 사진처럼
const VIEW = `vec3 viewOut(vec3 c, vec3 p) {
  vec2 q = vec2(p.x + p.z, p.y); float a = 0.0;
  for (int i = 0; i < 16; i++) { float f = float(i); vec2 o = vec2(f * 1.5 - 12.0 + h21(vec2(f, 2.0)) * 1.3, 0.75 + h21(vec2(f, 7.0)) * 0.95); a = max(a, (1.0 - smoothstep(0.35, 1.0, length((q - o) * vec2(0.95, 1.1)))) * (0.6 + 0.4 * h21(vec2(f, 5.0)))); }
  vec3 sky = mix(vec3(1.0, 0.97, 0.90), vec3(0.62, 0.83, 1.0), smoothstep(1.5, 3.0, p.y)), green = mix(vec3(0.30, 0.46, 0.17), vec3(0.62, 0.74, 0.36), smoothstep(0.9, 2.2, p.y + 0.25 * sin(q.x * 5.0)));
  return c * mix(sky, green, a * 0.85);
}`;
const FRAG_PARS = `varying vec2 vLm; varying vec2 vDet; varying vec3 vCol; varying float vKind, vShell; varying vec3 vGp; varying vec3 vGn; varying vec3 vLp, vLc;
uniform sampler2D uLm, uGrain; uniform float uTex, uShade, uFloorF0, uTime;
${ENV_GLSL}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
${VIEW}
#include <common>`;

const BODY = (floor, shadow) => `
${floor ? '' : 'if (vShell > 0.5 && !gl_FrontFacing) discard; // 카메라가 방 밖에 있을 때 벽·천장 바깥쪽이 화면을 가리지 않게'}
vec3 lm = texture2D(uLm, vLm).rgb; lm = lm * lm * ${LM_RANGE.toFixed(1)};
vec3 V = normalize(cameraPosition - vGp), N = normalize(vGn);
vec3 alb, spec = vec3(0.0); float tilt = 0.0, gr = 0.5;
${floor ? `
float shade = ${shadow ? 'mix(1.0 - uShade, 1.0, getShadowMask())' : '1.0'};
{
${floor}
}
` : `
float shade = 1.0; alb = vCol;
if (uTex > 0.5) {
  if (vKind < 0.5) { gr = texture2D(uGrain, vDet * 0.9).b; alb *= 0.95 + 0.10 * gr; }
  else if (vKind < 1.5) { gr = texture2D(uGrain, vec2(vDet.x * 2.1, vDet.y * 0.5)).r; alb *= 0.76 + 0.66 * gr; }
  else if (vKind < 2.5) { gr = texture2D(uGrain, vDet * 0.8).g; float k = pow(1.0 - abs(dot(N, V)), 2.0); alb *= 0.72 + 0.50 * gr; alb += (vCol * 0.8 + 0.02) * k * 0.5; }
}
if (vKind > 5.5 && vKind < 6.5) { // 벽돌: 24×9cm, 줄마다 반 칸 어긋남. 멀면 줄눈이 흐려짐
  vec2 q = vDet / vec2(0.24, 0.09); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 id = floor(q), f = fract(q), fw = fwidth(vDet / vec2(0.24, 0.09));
  vec2 e = min(f, 1.0 - f) * vec2(0.24, 0.09), px = min(fw, vec2(1.0)) * vec2(0.24, 0.09); float m = smoothstep(0.004, 0.009 + max(px.x, px.y), min(e.x, e.y));
  m = mix(m, 0.86, clamp(max(px.x, px.y) * 14.0, 0.0, 1.0)); gr = uTex > 0.5 ? texture2D(uGrain, vDet * 1.7).b : 0.5;
  alb = mix(vec3(0.60, 0.50, 0.40), vCol * (0.72 + 0.56 * h21(id)) * mix(vec3(1.0), vec3(1.12, 0.92, 0.86), h21(id + 9.0)), m) * (0.82 + 0.36 * gr);
} else if (vKind > 6.5) { // 바구니: 가로세로로 엮은 결
  vec2 q = vDet / vec2(0.045, 0.028); float s = mod(floor(q.x) + floor(q.y), 2.0), k = abs(sin(fract(q.y) * 3.1416)) * mix(0.75, 1.0, s), far = clamp(max(fwidth(q.x), fwidth(q.y)) * 1.5, 0.0, 1.0);
  alb *= mix(0.55 + 0.65 * k, 0.95, far);
}`}
alb *= diffuse;
bool lit = vKind < 3.5 || vKind > 5.5;
vec3 col = lit ? alb * lm * shade : vKind > 4.5 ? viewOut(alb, vGp) : alb;
if (uGloss > 0.0 && lit) {
  float occ = clamp(dot(lm, vec3(0.333)) * 1.3, 0.0, 1.0); occ *= occ;
${floor ? `
  vec3 n = normalize(vec3(tilt + (gr - 0.5) * 0.035, 1.0, (gr - 0.5) * 0.012)), r = reflect(-V, n);
  vec3 e = (roomRefl(vGp, r, 0.55) + roomRefl(vGp, normalize(r + vec3(0.0, 0.05, 0.0)), 0.8) + roomRefl(vGp, normalize(r + vec3(0.0, 0.12, 0.0)), 1.1)) / 3.0;
  float f = min(fres(dot(V, n), uFloorF0), 0.62);
  col = mix(col, e * diffuse, f * occ * mix(0.35, 1.0, spec.x) * (0.8 + 0.4 * gr) * uGloss * mix(0.6, 1.0, shade));
` : `
  if (vKind > 0.5 && (vKind < 1.5 || (vKind > 2.5 && vKind < 3.5))) { vec3 r = reflect(-V, N); col += roomRefl(vGp, r, 2.4) * diffuse * min(fres(dot(V, N), 0.035), 0.3) * occ * uGloss * 0.8; }
`}
}
vec3 outgoingLight = col;`;

// floor = 바닥 무늬(floors.js의 GLSL, 바닥이 아니면 '') · shadow = 움직이는 것의 그림자를 받음 (반사용 방 그림을 찍을 때는 안 받음)
function bakedMat(u, floor, shadow = !!floor) {
  const m = shadow ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial();
  if (!floor) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <project_vertex>', VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_PARS).replace(/vec3 outgoingLight = [^;]+;/, BODY(floor, shadow));
    if (shadow) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  };
  m.customProgramCacheKey = () => 'look-' + floor + shadow;
  return m;
}

// 모든 방이 같이 보는 결 그림
const G = { grain: { value: dot(128, 128, 128) }, load: null };
const needGrain = () => (G.load ||= loadGrain().then((t) => (G.grain.value = t)));
// 탁구대가 보는 값: 지금 방의 것을 옮겨 적음. uOn = 새 그래픽 방이 지금 배경인지 · uDim = 몰입 때 탁구대에 비친 방도 어둡게
export const tableU = { uGrain: G.grain, uEnv: { value: null }, uBox: { value: new THREE.Vector3(1, 1, 1) }, uGloss: { value: 0 }, uTex: { value: 0 }, uOn: { value: 0 }, uDim: { value: 1 } };

// 그림·모양은 방마다 한 번만 만들어 계속 씀 (다른 배경에 갔다 와도 다시 안 받음)
const made = new Map();
function base(renderer, room, lightUrl, sky) {
  if (made.has(room.id)) { const m = made.get(room.id); if (renderer && room.reflect !== false && m.tex && !m.env && !m.job) m.job = captureEnv(renderer, m); return m; }
  const parts = room.parts(), atlas = pack(parts);
  const u = { uLm: { value: dot(...(room.flat || [100, 96, 90])) }, uGrain: G.grain, uEnv: { value: null }, uGloss: { value: 0 }, uTex: { value: 0 }, uShade: { value: 0.42 },
    uBox: { value: new THREE.Vector3(room.W / 2 - 0.15, room.H, room.D / 2 - (room.boxInset ?? 0.15)) }, uFloorF0: { value: room.floorGloss ?? 0.07 }, uTime: { value: 0 } }; // uTime = 배경의 tick이 넣어 줌 (빗방울 동그라미처럼 움직이는 바닥만)
  const m = { u, floor: FLOORS[room.floor || 'plank'], floorGeo: geoOf(parts, atlas, (p) => p.floor), restGeo: geoOf(parts, atlas, (p) => !p.floor && !p.env), tex: false, env: false, sky, envSky: room.envSky };
  if (parts.some((p) => p.env)) m.envGeo = geoOf(parts, atlas, (p) => p.env); // env: true = 반사용 그림에만 찍히는 조각 (통유리 창의 빛 — 창밖은 진짜 물건이라 화면엔 안 그림)
  made.set(room.id, m);
  Promise.all([load(lightUrl), needGrain()]).then(([l, g]) => {
    l.flipY = false; l.generateMipmaps = false; l.minFilter = THREE.LinearFilter;
    renderer?.initTexture(l); renderer?.initTexture(g);
    u.uLm.value = l; m.tex = true;
    return renderer && room.reflect !== false && (m.job = captureEnv(renderer, m)); // 그리는 곳을 안 넘겨받았거나(🏠 내 집 바깥 배경) reflect: false면 반사 없이
  }).catch((e) => console.warn('[경기장 그림]', room.id, e));
  return m;
}
// 반사용 방 안 그림을 한 번만 찍음 (움직이는 것은 빼고) — 그 뒤로는 그림만 읽음. 셰이더는 뒤에서 먼저 만들어 멈칫하지 않게
async function captureEnv(renderer, m) {
  const { u, floorGeo, restGeo } = m;
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.1, 60, rt), sc = new THREE.Scene(), mats = [bakedMat(u, m.floor, false), bakedMat(u, '')];
  cam.position.set(0, 1.6, 0);
  if (m.envSky) sc.background = new THREE.Color(m.envSky); // 바깥 경기장: 반사에 비칠 하늘빛 (room.envSky)
  sc.add(new THREE.Mesh(floorGeo, mats[0]), new THREE.Mesh(restGeo, mats[1]));
  if (m.sky) sc.add(m.sky); // 바깥 경기장: 하늘도 비치게
  if (m.envGeo) sc.add(new THREE.Mesh(m.envGeo, mats[1]));
  const keep = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  const job = renderer.compileAsync(sc, cam.children[0]);
  renderer.setRenderTarget(keep);
  await job;
  const g = u.uGloss.value, t = u.uTex.value;
  u.uGloss.value = 0; u.uTex.value = 1;
  cam.update(renderer, sc);
  u.uGloss.value = g; u.uTex.value = t;
  for (const x of mats) x.dispose();
  u.uEnv.value = rt.texture; m.env = true;
}

// 방 하나 짓기. 배경 파일은 root에 간판·움직이는 것 등을 더 넣고, 돌려주는 배경에 look: true를 적음 (scene.js)
// sky(안 적어도 됨) = 바깥 경기장에서 같이 비칠 하늘 물건 (반지름 60m 안, 반사 그림을 찍을 때만 씀)
export function roomLook(renderer, room, lightUrl, sky = null) {
  const m = base(renderer, room, lightUrl, sky), { u } = m, root = new THREE.Group();
  const floor = new THREE.Mesh(m.floorGeo, bakedMat(u, m.floor)), rest = new THREE.Mesh(m.restGeo, bakedMat(u, ''));
  floor.receiveShadow = true;
  floor.userData.noBake = rest.userData.noBake = true; // 이미 한 덩어리 — arena-bake.js가 건드리지 않게
  rest.userData.piv = true; // 물결 때 물건마다 솟음
  // 느린 PC는 저절로 가볍게 (주소 ?lite=1~4로 확인): 3단계부터 결·반사 끔. 그늘·색감은 그대로
  floor.onBeforeRender = () => {
    const on = lite.step < 3; u.uTex.value = on && m.tex ? 1 : 0; u.uGloss.value = on && m.env ? 1 : 0;
    if (u.uEnv.value) { tableU.uEnv.value = u.uEnv.value; tableU.uBox.value.copy(u.uBox.value); }
    tableU.uTex.value = u.uTex.value; tableU.uGloss.value = u.uGloss.value;
  };
  root.add(floor, rest);
  return { root, u };
}

// 탁구대(색만 다른 기본 탁구대): 잔잔한 결과 은은한 광택. 색은 그대로. 판에 비친 등은 세기를 눌러 흰 공이 묻히지 않게.
// 새 그래픽 방이 아니면(uOn 0) 예전과 똑같음 — 배경을 바꿀 때 재질을 새로 안 만들게 값 하나로 켜고 끔
export function dressTable(table) {
  const u = tableU;
  const done = new Set();
  table.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m.isMeshLambertMaterial || done.has(m)) continue; done.add(m);
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', 'varying vec3 vGp; varying vec3 vGn;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvGp = (modelMatrix * vec4(position, 1.0)).xyz; vGn = mat3(modelMatrix) * normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `varying vec3 vGp; varying vec3 vGn; uniform sampler2D uGrain; uniform float uTex, uOn, uDim;\n${ENV_GLSL}\n#include <common>`)
          .replace(/vec3 outgoingLight = ([^;]+);/, `vec3 outgoingLight = $1;
if (uOn > 0.5) {
  vec3 V = normalize(cameraPosition - vGp), N = normalize(vGn);
  float up = step(0.9, N.y), gr = 0.5;
  if (uTex > 0.5) { gr = texture2D(uGrain, vGp.xz * 2.3).b; outgoingLight *= 0.94 + 0.12 * gr; }
  if (uGloss > 0.0) {
    vec3 n = normalize(N + vec3(gr - 0.5, 0.0, gr - 0.5) * 0.02), r = reflect(-V, n);
    outgoingLight += min(roomRefl(vGp, r, 1.3), vec3(1.1)) * min(fres(dot(V, n), 0.04), 0.30) * mix(0.5, 0.85, up) * uGloss * uDim;
  }
}`);
      };
      m.customProgramCacheKey = () => 'look-table'; m.needsUpdate = true;
    }
  });
}

// 랠리가 길어지면 탁구대도 어둡게 (12/27, scene.js setFocus): 판·선·네트·소품·빛나는 그림까지 마지막 색에 한 번에 곱함 → 어떤 탁구대든 똑같이. 1 = 원래대로
export const tableDim = { value: 1 };
const dimmed = new WeakSet();
export function dimTable(table) {
  table.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (dimmed.has(m)) continue; dimmed.add(m);
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey, own = key !== THREE.Material.prototype.customProgramCacheKey ? key.bind(m) : () => prev.toString();
      m.onBeforeCompile = function (s, r) {
        prev.call(this, s, r);
        s.uniforms.uTDim = tableDim;
        const f = 'uniform float uTDim;\n' + s.fragmentShader, at = '#include <opaque_fragment>', mul = 'gl_FragColor.rgb *= uTDim;';
        s.fragmentShader = f.includes(at) ? f.replace(at, `${at}\n${mul}`) : f.replace(/}\s*$/, `${mul}\n}`);
      };
      m.customProgramCacheKey = () => 'tdim' + own(); m.needsUpdate = true;
    }
  });
}
