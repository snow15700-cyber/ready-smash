// 🔦 경비 시야 빛 (docs/dev/stealth-fishing.md 10장). 게임 = 'best', 나머지는 /sight-mock.html 비교용. ?sight=old = 예전 단색(look.js makeFan)
// 보는 곳·막히는 곳 계산은 look.js makeFan과 똑같음(reach) — 색만 그래픽카드가 칠함. 진짜 조명·그림자·화면 번짐 없음
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { lite } from '../../plazaLook.js';
import { GUARD } from './rules.js';
import { reach } from './sight.js';

const { PI, min, max, sin, cos } = Math;
const FRONT = 56, SIDE = 12, REAR = 20, RAYS = FRONT + 2 * SIDE + REAR + 3, ROWS = 9; // makeFan과 같음

// 바닥 빛. torch 1 = 손전등 느낌 · ui 1 = 윤곽선과 물결 · fill 1 = 빨강이 발밑에서 차오름(0 = 전체가 함께 물듦)
// 섞는 법: 바닥색 × (1 − a) + 빛. 노란 빛은 a가 거의 0이라 바닥을 덮지 않고 밝힘(눈 질감이 남음). 빨강은 a를 올려 흰 눈 위에서도 분홍으로 뜨지 않게
const VERT = `attribute vec2 aK; varying vec2 vP; varying vec2 vK;
void main(){ vP = position.xz; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float; varying vec2 vP; varying vec2 vK;
uniform vec2 uAt; uniform vec2 uDir; uniform float uHalf, uRange, uSus, uHot, uT, uTorch, uUi, uFill, uBeat;
float hash(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
void main(){
  vec2 r = vP - uAt; float d = length(r), v = vK.x, L = d / max(v, 0.02), front = vK.y;
  float a = acos(clamp(dot(r / max(d, 0.001), uDir), -1.0, 1.0)), u = a / uHalf; // u: 0 한가운데 · 1 부채꼴 가장자리
  float side = d * sin(max(uHalf - a, 0.0)), rim = min(side, L - d), far = clamp(d / uRange, 0.0, 1.0); // rim = 가장자리까지 몇 m
  vec3 cream = vec3(1.0, 0.90, 0.70), amber = vec3(1.0, 0.64, 0.24), red = vec3(1.0, 0.16, 0.11);
  float line = front * (1.0 - smoothstep(0.03, 0.12, rim)), soft = smoothstep(0.0, 0.5, rim), beat = 0.5 + 0.5 * sin(uT * uBeat);
  float grain = noise(vP * 5.0) * 0.6 + noise(vP * 17.0) * 0.4, glit = step(0.985, hash(floor(vP * 16.0))) * (0.5 + 0.5 * sin(uT * 3.0 + hash(floor(vP * 16.0) + 7.0) * 40.0));
  // 얼마나 빨간가: 차오름은 발밑에서 바깥으로, 끝에 밝은 띠
  float edge = uSus * (uRange + 0.6), wave = 1.0 - smoothstep(edge - 0.5, edge, d), full = max(uHot, uFill > 0.5 ? wave * step(0.02, uSus) : uSus * 0.8);
  float band = uFill * (1.0 - uHot) * step(0.02, uSus) * exp(-pow((d - edge + 0.25) * 4.0, 2.0)) * front;
  // 손전등: 가운데가 밝고 바깥으로 부드럽게
  float core = exp(-u * u * 2.6), fall = mix(0.92, 0.46, smoothstep(0.05, 1.0, far)), ring = 0.12 * exp(-pow((u - 0.72) * 7.0, 2.0));
  float torch = (0.30 + 0.56 * core + ring) * fall * (0.72 + 0.28 * soft) * (0.82 + 0.36 * grain) + glit * core * 0.9 * fall;
  // 첩보 표시: 옅은 바탕 + 퍼지는 물결
  float rip = fract(d / 3.2 - uT * (0.35 + uHot * 0.9)), ui = 0.30 + 0.34 * smoothstep(0.80, 1.0, rip) * (1.0 - smoothstep(0.985, 1.0, rip));
  float k = front > 0.5 ? max(torch * uTorch, ui * uUi) : (0.24 + 0.10 * uTorch * grain) * (1.0 - 0.55 * v);
  vec3 col = mix(mix(amber, cream, uTorch * core * (1.0 - far * 0.6)), red, full * (front > 0.5 ? 1.0 : 0.8));
  k *= 1.0 + 0.25 * full; vec3 c = col * k;
  c += mix(mix(cream, amber, 0.5), red, full) * line * (0.30 + 0.35 * uUi + uHot * 0.35 * beat);
  c += vec3(1.0, 0.45, 0.25) * band * 0.6;
  float near = smoothstep(0.25, 0.9, d); float cut = full * (front > 0.5 ? 0.52 : 0.3) + (1.0 - full) * 0.06;
  gl_FragColor = vec4(c * near * mix(1.0, 0.88, full), cut * near);
}`;

export const KINDS = { torch: { torch: 1, ui: 0, fill: 0, beam: 0 }, beam: { torch: 1, ui: 0, fill: 0, beam: 1 }, ui: { torch: 0, ui: 1, fill: 1, beam: 0 }, best: { torch: 1, ui: 0, fill: 1, beam: 1 } };
// torch = 손전등(Object3D). 빛줄기는 그 자리만 따라가고 방향은 늘 보는 쪽(팔을 흔들어도 하늘로 안 튐)
export function makeSight(kind = 'best', torch = null) {
  const K = KINDS[kind], n = (RAYS + 1) * (ROWS + 1), pos = new Float32Array(n * 3), k = new Float32Array(n * 2), idx = [];
  for (let i = 0; i < RAYS; i++) for (let j = 0; j < ROWS; j++) { const a = i * (ROWS + 1) + j, b = a + ROWS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let i = 0; i <= RAYS; i++) for (let j = 0; j <= ROWS; j++) { const q = (i * (ROWS + 1) + j) * 2; k[q] = j / ROWS; k[q + 1] = i <= FRONT ? 1 : 0; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aK', new THREE.BufferAttribute(k, 2)); geo.setIndex(idx);
  const U = { uAt: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2() }, uHalf: { value: 0.5 }, uRange: { value: 11 }, uSus: { value: 0 }, uHot: { value: 0 }, uT: { value: 0 }, uTorch: { value: K.torch }, uUi: { value: K.ui }, uFill: { value: K.fill }, uBeat: { value: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 11 } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.userData.noBake = true;
  const beam = K.beam ? makeBeam() : null, H = PLAZA.heightAt; if (beam) mesh.add(beam.group); // 바닥 빛이 꺼지면 같이 꺼짐
  /* off = 손전등을 딴 데로 든 자세(잡는 순간) */
  return { mesh, update(g, now, off = false) {
    let p = 0; const S = max(GUARD.side, g.half), sideR = max(GUARD.back, g.range * GUARD.sideR), zones = [[FRONT, g.half, -g.half, g.range], [SIDE, -g.half, -S, sideR], [REAR, -S, S - 2 * PI, GUARD.back], [SIDE, S - 2 * PI, g.half - 2 * PI, sideR]];
    for (const [N, a0, a1, R] of zones) for (let i = 0; i <= N; i++) {
      const a = g.yaw + a0 + ((a1 - a0) * i) / N, L = reach(g.near, [g.x, g.z], a, R, false, true), s = sin(a), c = cos(a);
      for (let j = 0; j <= ROWS; j++) { const d = max(0.3, (L * j) / ROWS), x = g.x - s * d, z = g.z - c * d; pos[p++] = x; pos[p++] = H(x, z) + 0.05; pos[p++] = z; }
    }
    geo.attributes.position.needsUpdate = true; const hot = g.st === 'chase' ? 1 : 0;
    U.uAt.value.set(g.x, g.z); U.uDir.value.set(-sin(g.yaw), -cos(g.yaw)); U.uHalf.value = g.half; U.uRange.value = g.range; U.uSus.value = g.sus; U.uHot.value = hot; U.uT.value = now % 600; beam?.update(hot || g.sus * 0.8, now, g.yaw, torch, off || g.idle || g.peeking);
  } };
}

/* 손전등 앞 짧은 빛줄기 + 그 안의 눈가루 (그리기 2번). 앞 = −z */
const LEN = 2.8;
function makeBeam() {
  const group = new THREE.Group(), geo = new THREE.CylinderGeometry(0.05, 0.85, LEN, 28, 1, true).translate(0, -LEN / 2, 0).rotateX(PI / 2), U = { uCol: { value: new THREE.Color() }, uT: { value: 0 }, uPx: { value: 1 } };
  const opt = { uniforms: U, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending };
  const cone = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...opt, side: THREE.FrontSide,
    vertexShader: `varying vec3 vN, vV; varying float vD; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; vD = -position.z / ${LEN.toFixed(1)}; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform vec3 uCol; varying vec3 vN, vV; varying float vD; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uCol * pow(f, 2.2) * pow(1.0 - vD, 1.7) * 0.42, 1.0); }` }));
  const N = 26, at = new Float32Array(N * 3), rnd = (i, q) => { const s = sin(i * 127.1 + q * 311.7) * 43758.5; return s - Math.floor(s); }; for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) at[i * 3 + q] = rnd(i, q);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(at, 3));
  const dust = new THREE.Points(pg, new THREE.ShaderMaterial({ ...opt,
    vertexShader: `uniform float uT, uPx; varying float vA; void main(){ float d = fract(position.x + uT * 0.05), r = sqrt(position.y) * (0.05 + 0.72 * d), a = position.z * 6.283 + uT * (0.25 + position.y * 0.3); vec4 m = modelViewMatrix * vec4(cos(a) * r, sin(a) * r, -d * ${LEN.toFixed(1)}, 1.0);
      vA = sin(d * 3.14) * (0.45 + 0.55 * sin(uT * 2.0 + position.z * 30.0)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * 0.03 * projectionMatrix[1][1] / -m.z, 1.0, 7.0); }`,
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol * max(vA, 0.0) * smoothstep(0.5, 0.1, r), 1.0); }' }));
  cone.frustumCulled = dust.frustumCulled = false; cone.renderOrder = dust.renderOrder = 6; group.add(cone, dust); group.rotation.order = 'YXZ'; group.rotation.x = -0.12;
  const warm = new THREE.Color(1, 0.86, 0.6), red = new THREE.Color(1, 0.3, 0.2), size = new THREE.Vector4(), from = new THREE.Vector3(); let on = 1, was = 0; dust.onBeforeRender = (ren) => { U.uPx.value = ren.getCurrentViewport(size).w / 2; };
  return { group, update(k, now, yaw, torch, off) {
    on += ((off ? 0 : 1) - on) * min(1, max(0, now - was) * 8); was = now; group.visible = on > 0.02 && lite.step < 2; if (!group.visible) return; // 느린 PC(2단계부터)는 빛줄기 없이
    if (torch) { from.set(0, 0, -0.14); torch.updateWorldMatrix(true, false); torch.localToWorld(from); group.parent.updateWorldMatrix(true, false); group.position.copy(group.parent.worldToLocal(from)); }
    group.rotation.y = yaw; U.uCol.value.copy(warm).lerp(red, k).multiplyScalar(on); U.uT.value = now % 600;
  } };
}
