// 🌊 낚시 물보라 '통통한 물기둥' (docs/dev/fishing/catch.md 4-7, 사용자 확정 12/31) — world.js makeSplashes(예전, 대어잡이는 아직 이것)와 쓰는 법이 같음(burst·ring·update) + clear·warm. 보기만 다름, 판정·서버와 상관없음
//  구성: 물기둥(한 겹 물 벽) + 늘어나는 물방울 + 물결을 타는 거품 고리 + 물안개. 종류마다 한 번에 그림(많아야 그리기 4번, 안 쓰면 0번)
import * as THREE from 'three';
import { SEA_CALM, SEA_Y } from '../../campusLayout.js';
import { lite } from '../../plazaLook.js';
import { seaHeight } from './world.js';

const K = { h: 1.05, r: 0.46, dur: 0.85, spread: 0.75, up: 1.1, mist: 0.6 }; // 세기 1일 때 물기둥 높이·반지름(m)·시간(초) · 물방울 퍼짐·솟음 · 안개 양
const NIGHT = new THREE.Color(0.4, 0.5, 0.72); // 한밤에 곱하는 색
const WHITE = new THREE.Color(1, 1, 1), N_DROP = 200, N_WALL = 6, N_RING = 40, N_MIST = 36;

const NOISE = `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  // 둥글게 한 바퀴 돌아 이음매가 없는 잡음
  float ringN(float a, float k, float v) { return vn(vec2(cos(a), sin(a)) * k + vec2(v, v * 1.7) + 20.0); }`;
const CELL = 600 / 88; // campusFx.js makeSea 가까운 바다 판의 칸
// campusFx.js 바다와 같은 물결 (고리가 물결을 타게)
const WAVE = `
  uniform float uTime;
  float wv(vec2 p, vec2 d, float L, float A, float s) { return A * sin(6.2832 / L * dot(normalize(d), p) + uTime * s); }
  float wh(vec2 p) { return ${SEA_CALM.toFixed(3)} * (wv(p, vec2(0.3, 1.0), 26.0, 0.55, 1.1) + wv(p, vec2(-0.6, 0.8), 15.0, 0.32, 1.5) + wv(p, vec2(0.9, 0.4), 11.0, 0.18, 2.1)); }
  // 바다 판은 칸이 굵어서(CELL) 세모 칸 사이가 곧은 면 → 그려진 그 면의 높이
  float seaY(vec2 xz) { vec2 g = (xz + 300.0) / ${CELL.toFixed(6)}, i = floor(g), f = g - i;
    #define PT(o) wh(vec2((i.x + o.x) * ${CELL.toFixed(6)} - 300.0, 300.0 - (i.y + o.y) * ${CELL.toFixed(6)}))
    float b = PT(vec2(0, 1)), d = PT(vec2(1, 0));
    float h; if (f.x + f.y < 1.0) { float a = PT(vec2(0, 0)); h = a + f.x * (d - a) + f.y * (b - a); }
    else { float c = PT(vec2(1, 1)); h = c + (1.0 - f.x) * (b - c) + (1.0 - f.y) * (d - c); }
    return ${SEA_Y.toFixed(3)} + h; }`;
// 위와 같은 셈을 자바스크립트로 (물기둥 밑동·물방울이 닿는 곳)
function faceY(x, z, t) {
  const gx = (x + 300) / CELL, gz = (z + 300) / CELL, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const P = (a, b) => seaHeight((i + a) * CELL - 300, (j + b) * CELL - 300, t), b = P(0, 1), d = P(1, 0);
  if (fx + fz < 1) { const a = P(0, 0); return a + fx * (d - a) + fz * (b - a); }
  const c = P(1, 1); return c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
const OUT = 'gl_FragColor.rgb *= uTint;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';

// 물건마다 값 두 묶음: A = 자리 xyz + 크기, B = 나이 0~1 + 난수 + 세기 + 여분
function pool(scene, base, n, mat, order) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; for (const k of ['position', 'uv']) geo.setAttribute(k, base.attributes[k]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), B = A.clone().setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aA', A); geo.setAttribute('aB', B); geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order; scene.add(mesh);
  const items = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, s: 1, t: 1, dur: 1, wait: 0, seed: 0, pow: 1, vx: 0, vy: 0, vz: 0 }));
  let i = 0;
  return {
    mesh, items,
    add(o) { Object.assign(items[i++ % n], { t: 0, wait: 0, seed: Math.random(), pow: 1, vx: 0, vy: 0, vz: 0 }, o); },
    write(dt, each) {
      let k = 0;
      for (const o of items) {
        if (o.t >= 1) continue;
        if (o.wait > 0) { o.wait -= dt; continue; }
        o.t += dt / o.dur; if (o.t >= 1) continue;
        each?.(o);
        A.setXYZW(k, o.x, o.y, o.z, o.s); B.setXYZW(k++, o.t, o.seed, o.pow, 0);
      }
      geo.instanceCount = k; mesh.visible = k > 0;
      if (k) A.needsUpdate = B.needsUpdate = true;
    },
  };
}

export function makeWaterSplash(scene) {
  const uTime = { value: 0 }, uTint = { value: new THREE.Color(1, 1, 1) };
  const shader = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: { uTime, uTint }, vertexShader, fragmentShader: 'uniform vec3 uTint;\n' + fragmentShader, transparent: true, depthWrite: false, ...o });

  // ① 물기둥: 위가 열린 물 벽. 솟고(빠르게) → 잠깐 머물고 → 구멍이 뚫리며 무너짐
  const wall = pool(scene, new THREE.CylinderGeometry(1, 1, 1, 84, 12, true), N_WALL, shader(`
    attribute vec4 aA, aB; varying vec3 vP; varying vec2 vS; varying float vRim;
    ${NOISE}
    void main() {
      float t = aB.x, seed = aB.y * 40.0, v = uv.y, a = uv.x * 6.28318;
      float up = 1.0 - pow(1.0 - min(1.0, t / 0.34), 3.0), fall = smoothstep(0.42, 1.0, t);
      float w = abs(sin(a * 3.0 + seed + (ringN(a, 0.8, seed) - 0.5) * 1.6));               // 물 손가락 6개: 끝은 둥글고 사이는 좁게 파임
      float lobe = sqrt(w) * 0.6 + ringN(a, 1.1, seed + 7.0) * 0.4;
      float tip = 0.62 + lobe * 0.68;
      float h = aB.z * up * (1.0 - fall * 0.8) * tip;
      float open = 1.0 + t * 0.35;
      float prof = 1.15 - 0.62 * v + 0.42 * v * v;        // 허리가 잘록
      float r = aA.w * open * prof * (0.9 + 0.2 * lobe);
      vec3 p = vec3(cos(a) * r, h * v - 0.08, sin(a) * r) + aA.xyz;
      vP = vec3(a, v, t); vS = vec2(seed, lobe); vRim = v;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`, `
    varying vec3 vP; varying vec2 vS; varying float vRim;
    ${NOISE}
    void main() {
      float a = vP.x, v = vP.y, t = vP.z;
      float run = ringN(a, 3.4, vS.x + v * 0.5 - t * 1.6);                                // 위로 흐르는 물줄기
      float hole = vn(vec2(cos(a), sin(a)) * 4.5 + vec2(vS.x, v * 3.0 - t * 2.0) + 9.0);
      if (hole < smoothstep(0.38, 1.0, t) * (0.55 + 0.55 * v)) discard;
      float foam = smoothstep(0.70, 0.80, v + (run - 0.5) * 0.45) + (1.0 - smoothstep(0.05, 0.16, v + (run - 0.5) * 0.12));
      foam = max(foam, smoothstep(0.72, 0.75, run));
      vec3 deep = vec3(0.12, 0.47, 0.74), mid = vec3(0.36, 0.74, 0.91);
      vec3 c = mix(deep, mid, step(0.45, 0.5 + 0.5 * sin(a + 0.8) * 0.8 + (run - 0.5) * 0.7));  // 두 톤 (한쪽이 밝음)
      c = mix(c, vec3(0.94, 0.985, 1.0), clamp(foam, 0.0, 1.0));
      gl_FragColor = vec4(c, mix(0.8, 0.96, clamp(foam, 0.0, 1.0)) * (1.0 - smoothstep(0.85, 1.0, t)));
      ${OUT}
    }`, { side: THREE.DoubleSide, depthWrite: true }), 5);

  // ② 거품 고리: 물결을 타고 퍼지고, 가장자리가 끊어지며 사라짐
  const ringGeo = new THREE.PlaneGeometry(2, 2, 10, 10);
  const rings = pool(scene, ringGeo, N_RING, shader(`
    attribute vec4 aA, aB; varying vec2 vQ; varying vec3 vB; ${WAVE}
    void main() {
      vQ = position.xy; vB = aB.xyz;
      vec2 xz = aA.xz + position.xy * aA.w;
      vec4 mv = viewMatrix * vec4(xz.x, seaY(xz) + 0.03, xz.y, 1.0);
      gl_Position = projectionMatrix * mv;
      vec4 b = projectionMatrix * vec4(mv.xyz * (1.0 - 0.45 / max(1.0, length(mv.xyz))), 1.0); // 바다 판이 굵어서 조금 앞으로 (물에 안 묻히게)
      gl_Position.z = b.z / b.w * gl_Position.w;
    }`, `
    varying vec2 vQ; varying vec3 vB; ${NOISE}
    void main() {
      float r = length(vQ), a = atan(vQ.y, vQ.x), t = vB.x, sd = vB.y * 30.0;
      float e = 1.0 - pow(1.0 - t, 2.2), n = ringN(a, 3.0, sd) - 0.5, n2 = vn(vQ * 5.0 + sd) * 0.7 + vn(vQ * 13.0 - sd) * 0.3;
      float R = 0.12 + 0.8 * e + n * 0.07, w = mix(0.1, 0.03, t);
      float band = 1.0 - smoothstep(w * 0.75, w, abs(r - R));
      float inner = (1.0 - smoothstep(w * 0.3, w * 0.45, abs(r - R * 0.62))) * 0.65 * step(0.3, vB.z);  // 안쪽 얇은 둘째 고리 (큰 것만)
      float froth = (1.0 - smoothstep(R * 0.55, R, r)) * smoothstep(0.5, 0.62, vn(vQ * 7.0 + sd)) * (1.0 - smoothstep(0.1, 0.55, t)) * step(0.3, vB.z);
      float k = max(max(band, inner), froth * 0.8) * smoothstep(-0.03, 0.03, n2 - smoothstep(0.3, 1.0, t) * 0.75);
      if (k < 0.02) discard;
      gl_FragColor = vec4(vec3(0.92, 0.975, 1.0), k * 0.78 * (1.0 - smoothstep(0.7, 1.0, t)));
      ${OUT}
    }`, { side: THREE.DoubleSide }), 4);

  // ③ 물안개: 솟은 뒤에 부드럽게 남음
  const mist = pool(scene, new THREE.PlaneGeometry(2, 2), N_MIST, shader(`
    attribute vec4 aA, aB; varying vec2 vQ; varying vec3 vB;
    void main() { vQ = position.xy; vB = aB.xyz; vec4 mv = viewMatrix * vec4(aA.xyz, 1.0); mv.xy += position.xy * aA.w * (0.5 + 0.9 * sqrt(aB.x)); gl_Position = projectionMatrix * mv; }`, `
    varying vec2 vQ; varying vec3 vB; ${NOISE}
    void main() {
      float r = length(vQ) + (vn(vQ * 2.2 + vB.y * 30.0) - 0.5) * 0.5;
      float k = (1.0 - smoothstep(0.15, 0.85, r)) * smoothstep(0.0, 0.12, vB.x) * (1.0 - vB.x) * (1.0 - vB.x);
      gl_FragColor = vec4(vec3(0.9, 0.965, 1.0), k * 0.6 * vB.z);
      ${OUT}
    }`), 6);

  // ④ 물방울: 날아가는 쪽으로 늘어나고, 물에 닿으면 작은 고리를 남김
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), dropMat, N_DROP);
  dropMesh.frustumCulled = false; dropMesh.visible = false; scene.add(dropMesh);
  const COL = [0xffffff, 0xdff4ff, 0x9fdcf5].map((c) => new THREE.Color(c)), drops = [];
  for (let i = 0; i < N_DROP; i++) { drops.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, life: 0, tag: 0 }); dropMesh.setColorAt(i, COL[i % 3]); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3();
  let di = 0;

  // 밤엔 물도 어둡게: 장면의 빛(하늘빛 + 해) 세기로 정함
  const lum = (l) => l.intensity * (l.color.r * 0.3 + l.color.g * 0.59 + l.color.b * 0.11);
  let lights = null;
  const dim = () => {
    if (!lights) { let r = scene; while (r.parent) r = r.parent; lights = r.children.filter((o) => o.isHemisphereLight || o.isDirectionalLight); }
    const k = Math.min(1, Math.max(0, (lights.reduce((a, l) => a + (l.visible ? lum(l) : 0), 0) - 0.8) / 1.2));
    uTint.value.copy(NIGHT).lerp(WHITE, k); dropMat.color.copy(uTint.value);
  };
  const ring = (x, y, z, max = 1.2) => rings.add({ x, y, z, s: max, dur: 0.6 + max * 0.35, pow: max > 0.6 ? 1 : 0.2 });
  // low = 리듬 노트를 맞췄을 때: 물기둥을 낮게, 안개 없이 (노트 원을 안 가리게)
  const burst = (x, y, z, n = 14, pow = 1, low = false) => {
    dim(); const step = lite.step; // 화질 '중'부터 안개·작은 고리 없음, '하'부터 물방울도 줄임
    const size = pow ** 1.45 * (low ? 0.5 : 1), r = K.r * pow ** 0.8;
    const tall = (H, R, wait, dur) => wall.add({ x, y, z, s: R, pow: H, wait, dur });
    tall(K.h * size, r, 0, K.dur * (0.75 + pow * 0.3));
    if (pow >= 1.5) tall(K.h * size * 1.35, r * 0.5, 0.1, K.dur * (0.9 + pow * 0.3)); // 큰 놈: 가운데서 한 번 더 솟음
    for (let i = 0; i < n * (step >= 3 ? 0.8 : 1.4); i++) {
      const d = drops[di++ % N_DROP], a = Math.random() * 6.283, o = Math.random(), g = pow ** 0.72;
      d.p.set(x + Math.cos(a) * r * 0.7, y + 0.1, z + Math.sin(a) * r * 0.7);
      d.v.set(Math.cos(a) * (0.5 + o * 1.5) * g * K.spread, (2 + Math.random() * 3) * g * K.up, Math.sin(a) * (0.5 + o * 1.5) * g * K.spread);
      d.s = (0.45 + Math.random() ** 2 * 1.5) * (0.75 + pow * 0.25); d.life = 2.2; d.tag = step >= 2 ? 1 : i % 4;
    }
    ring(x, y, z, 0.7 + pow * 1.1);
    if (pow >= 0.9) rings.add({ x, y, z, s: 1 + pow * 1.6, dur: 1.2 + pow * 0.35, wait: 0.28, pow: 1 }); // 무너지며 한 번 더 퍼짐
    if (pow >= 0.9 && !low && step < 2) for (let i = 0, k = Math.round((3 + pow * 3) * K.mist); i < k; i++) {
      const a = Math.random() * 6.283;
      mist.add({ x: x + Math.cos(a) * r, y: y + 0.2 + Math.random() * size * 0.6, z: z + Math.sin(a) * r, s: (0.45 + Math.random() * 0.5) * pow ** 0.9, vx: Math.cos(a) * 0.7 * pow, vy: 0.35, vz: Math.sin(a) * 0.7 * pow, dur: 0.9 + Math.random() * 0.8, wait: 0.08 + Math.random() * 0.2, pow: K.mist });
    }
  };
  // now = 바다 물결 시각(초). 바다와 같은 시계(performance.now)를 씀
  const update = (dt, now = performance.now() / 1000) => {
    uTime.value = now;
    let n = 0;
    for (const d of drops) if (d.life > 0) {
      d.life -= dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt);
      if (d.v.y < 0 && d.p.y < faceY(d.p.x, d.p.z, now)) { d.life = 0; if (!d.tag) ring(d.p.x, d.p.y, d.p.z, 0.22 + d.s * 0.12); continue; }
      const sp = d.v.length(), st = 1 + Math.min(1.4, sp * 0.16);
      q.setFromUnitVectors(UP, dv.copy(d.v).divideScalar(sp || 1));
      dropMesh.setMatrixAt(n++, m4.compose(d.p, q, sc.set(d.s / Math.sqrt(st), d.s * st, d.s / Math.sqrt(st))));
    }
    dropMesh.count = n; dropMesh.visible = n > 0; if (n) dropMesh.instanceMatrix.needsUpdate = true;
    wall.write(dt, (o) => { o.y = faceY(o.x, o.z, now); }); rings.write(dt);
    mist.write(dt, (o) => { const f = Math.exp(-dt * 1.8); o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vx *= f; o.vz *= f; });
  };
  const pools = [wall, rings, mist], meshes = [...pools.map((p) => p.mesh), dropMesh];
  // 한 번에 치움 (낚시를 그만두면 — 물기둥이 선 채로 멈춰 남지 않게)
  const clear = () => { for (const p of pools) for (const o of p.items) { o.t = 1; o.wait = 0; } for (const d of drops) d.life = 0; for (const m of meshes) m.visible = false; };
  // 셰이더를 미리 (처음 튈 때 멈칫하지 않게)
  const warm = (renderer, camera, root) => { const g = { traverse: (f) => meshes.forEach(f), traverseVisible: (f) => meshes.forEach(f) }; renderer.compileAsync(g, camera, root).catch(() => {}); };
  return { burst, ring, update, clear, warm };
}
