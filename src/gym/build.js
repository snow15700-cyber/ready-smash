// 🏫 기본 체육관 그래픽 (docs/dev/graphics.md 5-2장, 12/26 사용자 확정 ⑤ '그림처럼 물건까지'): 구운 그늘 + 재질 결 + 가짜 반사
//   gymLook(renderer) → { root, u, env } : root = 바닥 한 덩어리 + 나머지 한 덩어리 (그리기 2번, 옛 체육관은 약 60번)
//   그늘은 미리 구운 그림(light.webp, scripts/gym-bake.mjs)이라 경기 중 계산이 거의 없음. 모양은 parts.js
//   그림이 오기 전엔 고른 밝기로 보이고, 반사는 방 안 그림을 한 번 찍은 뒤부터 켜짐. 느린 PC(가볍게 3단계↑)는 결·반사를 끔
// 보기만 다름 — 판정·네트워크와 상관없음.
import * as THREE from 'three';
import { lite } from '../plazaLook.js';
import { gymParts, pack, hex, ROOM } from './parts.js';
import lightUrl from './light.webp';
import grainUrl from './grain.webp';

const LM_RANGE = 2.5; // scripts/gym-bake.mjs의 RANGE와 같게
const loader = new THREE.TextureLoader();
const load = (url) => new Promise((ok, no) => loader.load(url, ok, undefined, no));

// 결 그림 3장(회색)을 색 칸 하나씩에: r 나무 · g 천 · b 흙벽
const loadGrain = () => load(grainUrl).then(({ image }) => {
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
    const base = pos.length / 3, c = hex(p.color).map((v) => v * (p.glow ? 7 * Math.min(1.4, p.glow) : 1)), long = p.sv >= p.su, e = 1e-3;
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
varying vec2 vLm; varying vec2 vDet; varying vec3 vCol; varying float vKind, vShell; varying vec3 vGp; varying vec3 vGn;
#include <common>`;
const VERT = `#include <project_vertex>
vLm = aLm; vDet = aDet; vCol = aCol; vShell = step(9.5, aKind); vKind = aKind - 10.0 * vShell; // 10을 더한 것 = 방 자체(벽·천장)
 vGp = (modelMatrix * vec4(position, 1.0)).xyz; vGn = mat3(modelMatrix) * normal;`;
// 가짜 반사: 미리 찍은 방 안 그림을 '방 상자'에 맞춰 비춤. 비친 물건이 멀수록 흐리게
const ENV_GLSL = `
uniform samplerCube uEnv; uniform float uGloss;
vec3 roomRefl(vec3 p, vec3 r, float blur) {
  vec3 bx = vec3(${(ROOM.W / 2 - 0.15).toFixed(2)}, ${ROOM.H.toFixed(2)}, ${(ROOM.D / 2 - 0.5).toFixed(2)});
  vec3 t = max((vec3(bx.x, bx.y, bx.z) - p) / r, (vec3(-bx.x, 0.0, -bx.z) - p) / r);
  float m = min(t.x, min(t.y, t.z));
  vec3 d = p + r * m - vec3(0.0, 1.6, 0.0);
  return textureLod(uEnv, d, clamp(log2(1.0 + m * blur), 0.0, 6.0)).rgb;
}
float fres(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }`;
const FRAG_PARS = `varying vec2 vLm; varying vec2 vDet; varying vec3 vCol; varying float vKind, vShell; varying vec3 vGp; varying vec3 vGn;
uniform sampler2D uLm, uGrain; uniform float uTex, uShade;
${ENV_GLSL}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
#include <common>`;

const BODY = (floor, shadow) => `
${floor ? '' : 'if (vShell > 0.5 && !gl_FrontFacing) discard; // 카메라가 방 밖에 있을 때 벽·천장 바깥쪽이 화면을 가리지 않게'}
vec3 lm = texture2D(uLm, vLm).rgb; lm = lm * lm * ${LM_RANGE.toFixed(1)};
vec3 V = normalize(cameraPosition - vGp), N = normalize(vGn);
vec3 alb, spec = vec3(0.0); float tilt = 0.0, gr = 0.5;
${floor ? `
float shade = ${shadow ? 'mix(1.0 - uShade, 1.0, getShadowMask())' : '1.0'};
{
  // 널빤지: 폭 W, 길이는 제각각. 틈은 멀어지면 저절로 흐려짐
  const float W = 0.23; float bx = vGp.x / W, ix = floor(bx), L = 2.6;
  float by = vGp.z / L + h21(vec2(ix, 3.0)) * 7.0, iy = floor(by); vec2 id = vec2(ix, iy);
  float r1 = h21(id), r2 = h21(id + 17.0), r3 = h21(id + 41.0);
  if (uTex > 0.5) gr = texture2D(uGrain, vec2(vGp.x * 1.5 + r1 * 7.0, vGp.z * 0.36 + r2 * 5.0)).r;
  alb = mix(vec3(0.47, 0.215, 0.080), vec3(0.72, 0.385, 0.165), 0.10 + 0.80 * r1); alb = mix(alb, alb * vec3(1.05, 0.93, 0.82), r3);
  alb *= 0.60 + 0.80 * gr;
  vec2 fr = vec2(fract(bx), fract(by)), fw = vec2(fwidth(bx), fwidth(by)), e = min(fr, 1.0 - fr) * vec2(W, L), px = fw * vec2(W, L);
  vec2 g2 = smoothstep(vec2(0.0), vec2(0.0035) + px, e); float fade = 0.0035 / (0.0035 + max(px.x, 0.0));
  float gap = 1.0 - (1.0 - g2.x * g2.y) * clamp(fade * 2.2, 0.0, 1.0); alb *= mix(0.38, 1.0, gap);
  tilt = (r2 - 0.5) * 0.022; spec.x = gap;
}
` : `
float shade = 1.0; alb = vCol;
if (uTex > 0.5) {
  if (vKind < 0.5) { gr = texture2D(uGrain, vDet * 0.9).b; alb *= 0.95 + 0.10 * gr; }
  else if (vKind < 1.5) { gr = texture2D(uGrain, vec2(vDet.x * 2.1, vDet.y * 0.5)).r; alb *= 0.76 + 0.66 * gr; }
  else if (vKind < 2.5) { gr = texture2D(uGrain, vDet * 0.8).g; float k = pow(1.0 - abs(dot(N, V)), 2.0); alb *= 0.72 + 0.50 * gr; alb += (vCol * 0.8 + 0.02) * k * 0.5; }
}`}
alb *= diffuse;
vec3 col = vKind > 3.5 ? alb : alb * lm * shade;
if (uGloss > 0.0 && vKind < 3.5) {
  float occ = clamp(dot(lm, vec3(0.333)) * 1.3, 0.0, 1.0); occ *= occ;
${floor ? `
  vec3 n = normalize(vec3(tilt + (gr - 0.5) * 0.035, 1.0, (gr - 0.5) * 0.012)), r = reflect(-V, n);
  vec3 e = (roomRefl(vGp, r, 0.55) + roomRefl(vGp, normalize(r + vec3(0.0, 0.05, 0.0)), 0.8) + roomRefl(vGp, normalize(r + vec3(0.0, 0.12, 0.0)), 1.1)) / 3.0;
  float f = min(fres(dot(V, n), 0.07), 0.62);
  col = mix(col, e * diffuse, f * occ * mix(0.35, 1.0, spec.x) * (0.8 + 0.4 * gr) * uGloss * mix(0.6, 1.0, shade));
` : `
  if (vKind > 0.5 && (vKind < 1.5 || vKind > 2.5)) { vec3 r = reflect(-V, N); col += roomRefl(vGp, r, 2.4) * diffuse * min(fres(dot(V, N), 0.035), 0.3) * occ * uGloss * 0.8; }
`}
}
vec3 outgoingLight = col;`;

// floor = 바닥 · shadow = 움직이는 것의 그림자를 받음 (반사용 방 그림을 찍을 때는 안 받음)
function bakedMat(u, floor, shadow = floor) {
  const m = shadow ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial();
  if (!floor) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <project_vertex>', VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_PARS).replace(/vec3 outgoingLight = [^;]+;/, BODY(floor, shadow));
    if (shadow) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  };
  m.customProgramCacheKey = () => 'gym-' + floor + shadow;
  return m;
}

// 그림·모양은 한 번만 만들어 계속 씀 (다른 배경에 갔다 와도 다시 안 받음)
let made = null;
function base(renderer) {
  if (made) return made;
  const parts = gymParts(), atlas = pack(parts);
  // 모든 재질이 같이 보는 값. on = 체육관이 지금 배경인지(탁구대 광택) · dim = 몰입 때 탁구대에 비친 방도 어둡게
  const u = { uLm: { value: dot(100, 96, 90) }, uGrain: { value: dot(128, 128, 128) }, uEnv: { value: null }, uGloss: { value: 0 }, uTex: { value: 0 }, uShade: { value: 0.42 }, uOn: { value: 0 }, uDim: { value: 1 } };
  const floorGeo = geoOf(parts, atlas, (p) => p.floor), restGeo = geoOf(parts, atlas, (p) => !p.floor);
  made = { u, floorGeo, restGeo, env: false };
  Promise.all([load(lightUrl), loadGrain()]).then(([l, g]) => {
    l.flipY = false; l.generateMipmaps = false; l.minFilter = THREE.LinearFilter;
    renderer.initTexture(l); renderer.initTexture(g);
    u.uLm.value = l; u.uGrain.value = g; made.tex = true;
    return captureEnv(renderer);
  }).catch((e) => console.warn('[체육관 그림]', e));
  return made;
}
// 반사용 방 안 그림을 한 번만 찍음 (움직이는 것은 빼고) — 그 뒤로는 그림만 읽음. 셰이더는 뒤에서 먼저 만들어 멈칫하지 않게
async function captureEnv(renderer) {
  const { u, floorGeo, restGeo } = made;
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.1, 60, rt), sc = new THREE.Scene(), mats = [bakedMat(u, true, false), bakedMat(u, false)];
  cam.position.set(0, 1.6, 0);
  sc.add(new THREE.Mesh(floorGeo, mats[0]), new THREE.Mesh(restGeo, mats[1]));
  const keep = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  const job = renderer.compileAsync(sc, cam.children[0]);
  renderer.setRenderTarget(keep);
  await job;
  const g = u.uGloss.value, t = u.uTex.value;
  u.uGloss.value = 0; u.uTex.value = 1;
  cam.update(renderer, sc);
  u.uGloss.value = g; u.uTex.value = t;
  for (const m of mats) m.dispose();
  u.uEnv.value = rt.texture; made.env = true;
}

export const gymShared = (renderer) => base(renderer).u;
export function gymLook(renderer, banner) {
  const { u, floorGeo, restGeo } = base(renderer), root = new THREE.Group();
  const floor = new THREE.Mesh(floorGeo, bakedMat(u, true)), rest = new THREE.Mesh(restGeo, bakedMat(u, false));
  floor.receiveShadow = true;
  rest.userData.piv = true; // 물결 때 물건마다 솟음
  // 느린 PC는 저절로 가볍게 (주소 ?lite=1~4로 확인): 3단계부터 결·반사 끔. 그늘·색감은 그대로
  floor.onBeforeRender = () => { const on = lite.step < 3; u.uTex.value = on && made.tex ? 1 : 0; u.uGloss.value = on && made.env ? 1 : 0; };
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(3.29, 0.517), new THREE.MeshBasicMaterial({ map: banner, color: '#d8d0c4' }));
  ban.position.set(0, 7.4, -ROOM.D / 2 + 1.51);
  root.add(floor, rest, ban);
  return { root, u };
}

// 탁구대(색만 다른 기본 탁구대): 잔잔한 결과 은은한 광택. 색은 그대로. 판에 비친 등은 세기를 눌러 흰 공이 묻히지 않게.
// 체육관이 아니면(uOn 0) 예전과 똑같음 — 배경을 바꿀 때 재질을 새로 안 만들게 값 하나로 켜고 끔
export function dressTable(table, u) {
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
      m.customProgramCacheKey = () => 'gym-table'; m.needsUpdate = true;
    }
  });
}
