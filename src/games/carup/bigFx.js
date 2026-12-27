// ❄️ 10·11·13강 효과 (docs/dev/carup.md 3-3) — 13강 얇은 날개 · 등장 때 차를 감싸는 눈바람 · 11강 문 불빛
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OUT, SNOW, shader } from './driveFx.js';

/* ── 13강 날개 ── 비행기 날개처럼 얇은 단면을 이어 만든 한 장. 뒤로 젖혀지고 끝이 위로 휨. 뒷선에만 차 색 빛 */
// 단면: [앞뒤 0~1, 두께, 검은 아랫면인가]
const FOIL = [[0, 0, 0], [0.05, 0.42, 0], [0.2, 0.62, 0], [0.5, 0.5, 0], [0.94, 0.12, 0], [0.94, 0.12, 1], [0.94, -0.06, 1], [0.5, -0.3, 1], [0.2, -0.36, 1], [0.05, -0.28, 1], [0, 0, 1]];
const bladeAt = (B, u) => { const t = Math.max(0, (u - 0.68) / 0.32), chord = B.chord * (1 - 0.58 * u) * (1 - 0.45 * t * t); return { x: B.L * (u - 0.1 * t * t), y: 0.05 * u * B.L + B.lift * t * t, z: -B.chord * 0.42 + B.sweep * u ** 1.25, c: chord, h: B.thick * (1 - 0.72 * u) }; };
export function bladeGeo(B, sd, hex, split = false) { // split = [겉, 빛나는 뒷선, 틈] 따로 (전시대 차는 재질을 나눠 씀)
  const N = 16, make = (pts, color, surf) => {
    const pos = [], col = [], srf = [], idx = [], M = pts(0).length;
    for (let i = 0; i <= N; i++) pts(i / N).forEach(([x, y, z], j) => { pos.push(x * sd, y, z); const q = color(j, i / N); col.push(q.r, q.g, q.b); srf.push(...surf(j)); });
    for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(...(sd > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
    const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['color', col], ['surf', srf]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const top = new THREE.Color(0xf4f7fb), carbon = new THREE.Color(0x15181d), glow = new THREE.Color(hex), tip = glow.clone().multiplyScalar(0.85); // 날개 끝 = 차 색 도장
  const skin = make((u) => { const s = bladeAt(B, u); return FOIL.map(([k, y]) => [s.x, s.y + y * s.h, s.z + k * s.c]); }, (j, u) => (FOIL[j][2] ? carbon : u > 0.74 ? tip : top), (j) => (FOIL[j][2] ? [0.5, 0.2, 0] : [0.26, 0.2, 0]));
  const edge = make((u) => { const s = bladeAt(B, u), z = s.z + s.c * 0.94, w = 0.05 * (1 - 0.35 * u); return [[s.x, s.y + 0.24 * s.h, z], [s.x, s.y + 0.05 * s.h, z + w], [s.x, s.y - 0.2 * s.h, z], [s.x, s.y + 0.24 * s.h, z]]; }, () => glow, () => [1, 0, 1]); // 뒷선 빛
  const gap = make((u) => { const s = bladeAt(B, 0.06 + u * 0.8), z = s.z + s.c * 0.68, y = s.y + s.h * 0.4; return [[s.x, y, z], [s.x, y + 0.006, z + 0.02], [s.x, y - 0.03 * s.h, z + 0.04]]; }, () => carbon, () => [0.6, 0, 0]); // 움직이는 판의 틈
  if (split) return [skin, edge, gap];
  const g = mergeGeometries([skin, edge, gap]); for (const q of [skin, edge, gap]) q.dispose(); return g;
}
export const bladeTip = (B, sd) => { const s = bladeAt(B, 1); return new THREE.Vector3(s.x * sd, s.y, s.z + s.c); };
// 한 쪽에 두 장: 큰 날개 + 그 뒤 아래 작은 날개
export const bladesOf = (A) => [{ L: A.sideWing.span * 1.1, chord: 0.92, sweep: 0.62, lift: 0.17, thick: 0.1, dy: 0, dz: 0, lag: 0 }, { L: A.sideWing.span * 0.62, chord: 0.5, sweep: 0.42, lift: 0.05, thick: 0.07, dy: -0.15, dz: 0.62, lag: 0.22 }];

/* ── 13강 등장 ── 눈바람이 차를 감싸고 돌다가 걷힘 (원통 두 겹, 그리기 1번). k = 0~1 */
export function createVeil(A) {
  const layer = (r, h, n) => { const g = new THREE.CylinderGeometry(r * 1.12, r, h, 40, 6, true).translate(0, h / 2, 0), a = new Float32Array(g.attributes.position.count).fill(n); g.setAttribute('layer', new THREE.BufferAttribute(a, 1)); return g; };
  const parts = [layer(1, 2.5, 0), layer(0.86, 2.15, 1)], geo = mergeGeometries(parts); parts.forEach((g) => g.dispose()); geo.scale(A.bw / 2 + 0.85, 1, A.bl / 2 + 0.7);
  const m = new THREE.Mesh(geo, shader({ side: THREE.DoubleSide, uniforms: { k: { value: 0 }, alpha: { value: 1 }, tone: { value: new THREE.Color() } },
    vertexShader: `#define RX ${(A.bw / 2 + 0.85).toFixed(2)}
#define RZ ${(A.bl / 2 + 0.7).toFixed(2)}
attribute float layer; varying vec3 vP; varying float vF, vL;
#include <fog_pars_vertex>
void main(){ vP = vec3(position.x / RX, uv.y, position.z / RZ); vL = layer; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(mvPosition.xyz))); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float now, night, k, alpha; uniform vec3 tone; varying vec3 vP; varying float vF, vL;
#include <common>
#include <fog_pars_fragment>
${SNOW}float h3(vec3 p){ return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){ float y = vP.y, a = atan(vP.x, vP.z) + now * (2.8 + vL * 1.1) + y * 1.5; vec3 q = vec3(cos(a) * 1.7, sin(a) * 1.7, y * 4.6 - now * 0.9 + vL * 9.0);
  float n = ns(q) * 0.55 + ns(q * 2.3 + 5.0) * 0.3 + ns(vec3(cos(a) * 6.0, sin(a) * 6.0, y * 15.0)) * 0.15;
  float cut = mix(0.25, 1.0, smoothstep(0.38, 0.95, k + y * 0.1)) + 0.34 * smoothstep(0.35, 1.0, y); // 위에서부터 걷힘
  float w = smoothstep(cut, cut + 0.27, n) * smoothstep(0.0, 0.12, k - y * 0.1) * smoothstep(1.0, 0.55, y) * smoothstep(0.0, 0.16, y) * smoothstep(0.12, 0.8, vF); a = w * alpha * 0.92; if (a < 0.004) discard; float g = 0.0;
  vec3 c = snow(clamp(0.25 + n * 1.0 + y * 0.2, 0.0, 1.0)); c = mix(c, tone * mix(0.95, 0.7, night), (1.0 - smoothstep(0.0, 0.4, y)) * 0.38); ${OUT} }`,
  })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; m.position.y = 0.05; m.userData.noBake = true;
  const U = m.material.uniforms; return { mesh: m, set(k, now, night, a, hex) { U.k.value = k; U.now.value = now % 100; U.night.value = night; U.alpha.value = a; U.tone.value.setHex(hex); } };
}

/* ── 11강 문 불빛 ── 문턱의 가는 빛줄 + 내릴 자리 바닥에 비치는 불 */
export function doorLight(A, doors, map) {
  const sill = [], pool = [];
  for (const { geo, p, sd } of doors) { geo.computeBoundingBox(); const b = geo.boundingBox, L = b.max.z - b.min.z, z = p.z + (b.min.z + b.max.z) / 2, x = sd * (A.bw / 2 + 0.01); sill.push(new THREE.BoxGeometry(0.03, 0.018, L * 0.78).translate(x - sd * 0.02, p.y + b.min.y + 0.03, z)); pool.push(new THREE.PlaneGeometry(1.7, L * 1.45).rotateX(-Math.PI / 2).translate(x + sd * 0.5, 0.075, z)); }
  const join = (l) => { const g = mergeGeometries(l); l.forEach((q) => q.dispose()); return g; }, mat = (o) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
  const a = new THREE.Mesh(join(sill), mat({ color: 0xffe3b8 })), b = new THREE.Mesh(join(pool), mat({ color: 0xffc98a, map, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); a.renderOrder = 4; b.renderOrder = 3; a.visible = b.visible = false;
  return { sill: a, pool: b, set(k, night, al) { a.visible = b.visible = k > 0.02; a.material.opacity = k * al; b.material.opacity = k * (0.22 + 0.5 * night) * al; } };
}
