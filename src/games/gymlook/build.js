// 🏫 체육관 새 그래픽 (docs/dev/graphics.md 1단계 시안): 구운 그늘 + 재질 결 + 가짜 반사
//   buildGymLook({ props, tex, gloss }) → { root, ready, captureEnv(renderer) }
//   props 물건까지 · tex 재질 결 · gloss 반사. 바닥 한 덩어리 + 나머지 한 덩어리라 그리기 2번 (지금 체육관은 약 60번)
// 보기만 다름 — 판정·네트워크와 상관없음.
import * as THREE from 'three';
import { TABLE_W, TABLE_L } from '../../physics.js';
import { gymParts, pack, hex, ROOM } from './parts.js';

const LM_RANGE = 2.5; // scripts/gym-bake.mjs의 RANGE와 같게
const loader = new THREE.TextureLoader();
const load = (url) => new Promise((ok, no) => loader.load(url, ok, undefined, no));

// 결 그림 3장(회색)을 색 칸 하나씩에: r 나무 · g 천 · b 흙벽
let grainJob = null;
const grain = () => (grainJob ||= load('/gym/grain.webp').then(({ image }) => {
  const S = image.width, c = document.createElement('canvas'); c.width = S; c.height = S * 3;
  const g = c.getContext('2d'); g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, S, S * 3).data, o = new Uint8Array(S * S * 4), n = S * S;
  for (let i = 0; i < n; i++) { o[i * 4] = d[i * 4]; o[i * 4 + 1] = d[(n + i) * 4]; o[i * 4 + 2] = d[(2 * n + i) * 4]; o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}));

function geoOf(parts, atlas, pick) {
  const pos = [], nor = [], lm = [], det = [], col = [], knd = [], idx = [];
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
      col.push(...c); knd.push(p.kind);
    }
    for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) { const q = base + j * (p.nu + 1) + i, w = p.nu + 1; if (p.flip) idx.push(q, q + w + 1, q + 1, q, q + w, q + w + 1); else idx.push(q, q + 1, q + w + 1, q, q + w + 1, q + w); }
  });
  const g = new THREE.BufferGeometry(), F = (name, arr, k) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, k));
  F('position', pos, 3); F('normal', nor, 3); F('aLm', lm, 2); F('aDet', det, 2); F('aCol', col, 3); F('aKind', knd, 1); g.setIndex(idx);
  return g;
}

const VERT_PARS = `attribute vec2 aLm; attribute vec2 aDet; attribute vec3 aCol; attribute float aKind;
varying vec2 vLm; varying vec2 vDet; varying vec3 vCol; varying float vKind; varying vec3 vWp; varying vec3 vWn;
#include <common>`;
const VERT = `#include <project_vertex>
vLm = aLm; vDet = aDet; vCol = aCol; vKind = aKind; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = mat3(modelMatrix) * normal;`;
// 가짜 반사: 미리 찍은 방 안 그림을 '방 상자'에 맞춰 비춤. 비친 물건이 멀수록 흐리게
export const ENV_GLSL = `
uniform samplerCube uEnv; uniform float uGloss;
vec3 roomRefl(vec3 p, vec3 r, float blur) {
  vec3 bx = vec3(${(ROOM.W / 2 - 0.15).toFixed(2)}, ${ROOM.H.toFixed(2)}, ${(ROOM.D / 2 - 0.5).toFixed(2)});
  vec3 t = max((vec3(bx.x, bx.y, bx.z) - p) / r, (vec3(-bx.x, 0.0, -bx.z) - p) / r);
  float m = min(t.x, min(t.y, t.z));
  vec3 d = p + r * m - vec3(0.0, 1.6, 0.0);
  return textureLod(uEnv, d, clamp(log2(1.0 + m * blur), 0.0, 6.0)).rgb;
}
float fres(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }`;
const FRAG_PARS = `varying vec2 vLm; varying vec2 vDet; varying vec3 vCol; varying float vKind; varying vec3 vWp; varying vec3 vWn;
uniform sampler2D uLm, uGrain, uPlank; uniform float uTex, uShade;
${ENV_GLSL}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
#include <common>`;

const BODY = (floor) => `
vec3 lm = texture2D(uLm, vLm).rgb; lm = lm * lm * ${LM_RANGE.toFixed(1)};
vec3 V = normalize(cameraPosition - vWp), N = normalize(vWn);
vec3 alb, spec = vec3(0.0); float tilt = 0.0, gr = 0.5;
${floor ? `
float shade = mix(1.0 - uShade, 1.0, getShadowMask());
if (uTex > 0.5) {
  // 널빤지: 폭 W, 길이는 제각각. 틈은 멀어지면 저절로 흐려짐
  const float W = 0.23; float bx = vWp.x / W, ix = floor(bx), L = 2.6;
  float by = vWp.z / L + h21(vec2(ix, 3.0)) * 7.0, iy = floor(by); vec2 id = vec2(ix, iy);
  float r1 = h21(id), r2 = h21(id + 17.0), r3 = h21(id + 41.0);
  vec2 q = vec2(vWp.x * 1.5 + r1 * 7.0, vWp.z * 0.36 + r2 * 5.0); gr = texture2D(uGrain, q).r;
  alb = mix(vec3(0.47, 0.215, 0.080), vec3(0.72, 0.385, 0.165), 0.10 + 0.80 * r1); alb = mix(alb, alb * vec3(1.05, 0.93, 0.82), r3);
  alb *= 0.60 + 0.80 * gr;
  vec2 fr = vec2(fract(bx), fract(by)), fw = vec2(fwidth(bx), fwidth(by)), e = min(fr, 1.0 - fr) * vec2(W, L), px = fw * vec2(W, L);
  vec2 g2 = smoothstep(vec2(0.0), vec2(0.0035) + px, e); float fade = 0.0035 / (0.0035 + max(px.x, 0.0));
  float gap = 1.0 - (1.0 - g2.x * g2.y) * clamp(fade * 2.2, 0.0, 1.0); alb *= mix(0.38, 1.0, gap);
  tilt = (r2 - 0.5) * 0.022; spec.x = gap;
} else { alb = texture2D(uPlank, vec2(vWp.x / ${ROOM.W.toFixed(1)} + 0.5, 0.5 - vWp.z / ${ROOM.D.toFixed(1)})).rgb; spec.x = 1.0; }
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
  vec3 e = (roomRefl(vWp, r, 0.55) + roomRefl(vWp, normalize(r + vec3(0.0, 0.05, 0.0)), 0.8) + roomRefl(vWp, normalize(r + vec3(0.0, 0.12, 0.0)), 1.1)) / 3.0;
  float f = min(fres(dot(V, n), 0.07), 0.62);
  col = mix(col, e * diffuse, f * occ * mix(0.35, 1.0, spec.x) * (0.8 + 0.4 * gr) * uGloss * mix(0.6, 1.0, shade));
` : `
  if (vKind > 0.5 && (vKind < 1.5 || vKind > 2.5)) { vec3 r = reflect(-V, N); col += roomRefl(vWp, r, 2.4) * diffuse * min(fres(dot(V, N), 0.035), 0.3) * occ * uGloss * 0.8; }
`}
}
vec3 outgoingLight = col;`;

function bakedMat(u, floor) {
  const m = floor ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial();
  if (!floor) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <project_vertex>', VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_PARS).replace(/vec3 outgoingLight = [^;]+;/, BODY(floor));
    if (floor) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  };
  m.customProgramCacheKey = () => 'gymlook-' + floor;
  return m;
}

export function buildGymLook({ props = false, tex = true, gloss = 1, plank = null, banner = null } = {}) {
  const parts = gymParts(props), atlas = pack(parts), root = new THREE.Group();
  const u = { uLm: { value: null }, uGrain: { value: null }, uPlank: { value: plank }, uEnv: { value: null }, uGloss: { value: 0 }, uTex: { value: tex ? 1 : 0 }, uShade: { value: 0.42 } };
  const floor = new THREE.Mesh(geoOf(parts, atlas, (p) => p.floor), bakedMat(u, true)); floor.receiveShadow = true;
  const rest = new THREE.Mesh(geoOf(parts, atlas, (p) => !p.floor), bakedMat(u, false));
  root.add(floor, rest);
  if (banner) { const b = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.1), new THREE.MeshBasicMaterial({ map: banner, color: '#d8d0c4' })); b.position.set(0, props ? 7.4 : 8, -ROOM.D / 2 + (props ? 1.51 : 0.2)); if (props) b.scale.setScalar(0.47); root.add(b); }
  const ready = Promise.all([load(`/gym/${props ? 'props' : 'base'}.webp`), grain()]).then(([l, g]) => { l.flipY = false; l.generateMipmaps = false; l.minFilter = THREE.LinearFilter; u.uLm.value = l; u.uGrain.value = g; });
  // 반사용 방 안 그림을 한 번만 찍음 (움직이는 것은 빼고) — 그 뒤로는 그림만 읽음
  const captureEnv = (renderer) => {
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.1, 60, rt); cam.position.set(0, 1.6, 0);
    const sc = new THREE.Scene(); sc.add(root); const g = u.uGloss.value; // 찍는 동안은 반사 끔
    u.uGloss.value = 0;
    cam.update(renderer, sc); u.uGloss.value = g; sc.remove(root);
    u.uEnv.value = rt.texture; u.uGloss.value = gloss;
    return rt.texture;
  };
  return { root, ready, captureEnv, u, tris: (floor.geometry.index.count + rest.geometry.index.count) / 3 };
}

// 탁구대(기본 판·다리): 잔잔한 결과 은은한 광택. 색은 그대로. 판에 비친 등은 세기를 눌러 흰 공이 묻히지 않게
export function dressTable(table, u) {
  const done = new Set();
  table.traverse((o) => {
    o.castShadow = false; // 그늘은 바닥에 구워 둠
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m.isMeshLambertMaterial || done.has(m)) continue; done.add(m);
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', 'varying vec3 vWp; varying vec3 vWn;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = mat3(modelMatrix) * normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `varying vec3 vWp; varying vec3 vWn; uniform sampler2D uGrain; uniform float uTex;\n${ENV_GLSL}\n#include <common>`)
          .replace(/vec3 outgoingLight = ([^;]+);/, `vec3 outgoingLight = $1;
vec3 V = normalize(cameraPosition - vWp), N = normalize(vWn);
float up = step(0.9, N.y), gr = texture2D(uGrain, vWp.xz * 2.3).b;
if (uTex > 0.5) { outgoingLight *= 0.94 + 0.12 * gr; vec2 e = vec2(${(TABLE_W / 2).toFixed(4)}, ${(TABLE_L / 2).toFixed(4)}) - abs(vWp.xz); }
if (uGloss > 0.0) {
  vec3 n = normalize(N + vec3(gr - 0.5, 0.0, gr - 0.5) * 0.02), r = reflect(-V, n);
  outgoingLight += min(roomRefl(vWp, r, 1.3), vec3(1.1)) * min(fres(dot(V, n), 0.04), 0.30) * mix(0.5, 0.85, up) * uGloss;
}`);
      };
      m.customProgramCacheKey = () => 'gymlook-table'; m.needsUpdate = true;
    }
  });
}
