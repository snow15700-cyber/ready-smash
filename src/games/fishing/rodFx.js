// ✨ 전설 낚싯대의 효과 (docs/dev/fishing/items.md 10장) — 보기만. 낚싯대에 붙은 효과는 rods.js, 여기는 줄·물·잡는 순간처럼 낚싯대 밖의 것.
// makeRodFx(scene, id, cam) → { cast, hit, hook, miss, land, tick, hide } 또는 null. cam = 그 효과를 보는 카메라(번개 띠가 늘 정면을 보게 — 대어잡이는 칸마다)
// 🎸 일렉기타: 전기 줄 · 음표와 불꽃 · 번개 물보라 · 무대 조명   🎚️ 이퀄라이저: 물결치는 줄 · 물 위로 솟는 소리 막대
// 🌌 은하수: 별가루 줄 · 별똥별 · 도는 별무리   🪸 용왕의 산호: 물방울 줄 · 소용돌이 · 진주   🐋 핑퐁 고래: 물빛 줄 · 물줄기 (잡을 때 큰 고래는 pingWhale.js)
import * as THREE from 'three';
import { canvasTex } from '../../arena-kit.js';
import { SPR, motes } from './gearKit.js';

// ── 번개 여러 가닥 (그리기 1번): 두 점 사이를 꺾이며 잇고 0.04초마다 모양이 바뀜. 화면에서 굵기가 비슷하게 = 멀수록 굵게
const BN = 9;
function makeBolts(scene, core = 0xfffbe0, edge = 0xffa50f, wave = 0) { const BS = wave ? 40 : 14; // wave: 낚싯줄이 번개 대신 물결로 흐름 (물결 수)
  const V = BN * (BS + 1) * 2, pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), idx = []; // uv = [−1~1 폭, 진하기]
  for (let b = 0; b < BN; b++) for (let i = 0; i <= BS; i++) { const o = (b * (BS + 1) + i) * 2; uv[o * 2] = -1; uv[o * 2 + 2] = 1; if (i < BS) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(core) }, uE: { value: new THREE.Color(edge) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uC, uE; varying vec2 vU;
      void main() { float d = abs(vU.x), c = 1.0 - smoothstep(0.08, 0.26, d); gl_FragColor = vec4(mix(uE, uC, c), max(c, (1.0 - smoothstep(0.3, 1.0, d)) * 0.85) * vU.y);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh);
  const L = Array.from({ length: BN }, () => ({ life: 0, max: 1, w: 1, jag: 0.1, sag: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), re: 0, off: new Float32Array((BS + 1) * 2) }));
  const p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  let nx = 1, T = 0;
  return {
    line: L[0], // 0번 = 낚싯줄을 따라가는 것 (양 끝은 부르는 쪽이 매 프레임 옮김)
    add(a, b, life, { w = 1, jag = 0.12 } = {}) { const o = L[nx]; nx = (nx % (BN - 1)) + 1; o.a.copy(a); o.b.copy(b); Object.assign(o, { life, max: life, w, jag, sag: 0, re: 0, fly: null }); return o; },
    tick(dt, cam) {
      let on = false; T += dt;
      L.forEach((o, bi) => {
        const base = bi * (BS + 1) * 2, k = Math.max(0, o.life / o.max); o.life -= dt;
        if (k <= 0) { if (o.was) { o.was = false; for (let i = 0; i < (BS + 1) * 2; i++) uv[(base + i) * 2 + 1] = 0; } return; }
        on = o.was = true; o.re -= dt;
        if (o.fly) { const F = o.fly, h = Math.min(1, (F.t += dt) / F.dur); o.a.lerpVectors(F.from, F.to, h); o.b.lerpVectors(F.from, F.to, Math.max(0, h - F.len)); } // 별똥별: a = 머리, b = 꼬리
        if (o.re <= 0) { o.re = 0.04; for (let i = 0; i <= BS; i++) { const e = Math.sin((i / BS) * Math.PI) ** 0.5; o.off[i * 2] = (Math.random() - 0.5) * 2 * e; o.off[i * 2 + 1] = (Math.random() - 0.5) * 2 * e; } }
        d.subVectors(o.b, o.a); const len = d.length() || 1; d.divideScalar(len);
        p.addVectors(o.a, o.b).multiplyScalar(0.5); v.subVectors(cam.position, p).normalize(); s.crossVectors(d, v).normalize(); u.crossVectors(s, d);
        for (let i = 0; i <= BS; i++) {
          const f = i / BS, j = o.jag * Math.min(1.6, len * 0.25), n = (base + i * 2) * 3;
          q.lerpVectors(o.a, o.b, f).addScaledVector(s, o === L[0] && wave ? Math.sin(f * wave * 6.283 - T * 26) * Math.sin(f * Math.PI) * j * 1.6 : o.off[i * 2] * j).addScaledVector(u, o === L[0] && wave ? 0 : o.off[i * 2 + 1] * j); q.y -= Math.sin(f * Math.PI) * o.sag;
          const w = 0.011 * o.w * q.distanceTo(cam.position) * (o === L[0] ? 1 : 1 - f * 0.75);
          pos[n] = q.x - s.x * w; pos[n + 1] = q.y - s.y * w; pos[n + 2] = q.z - s.z * w; pos[n + 3] = q.x + s.x * w; pos[n + 4] = q.y + s.y * w; pos[n + 5] = q.z + s.z * w;
          uv[(base + i * 2) * 2 + 1] = uv[(base + i * 2 + 1) * 2 + 1] = Math.min(1, k * 1.8);
        }
      });
      mesh.visible = on; if (on) { geo.attributes.position.needsUpdate = true; geo.attributes.uv.needsUpdate = true; }
    },
    hide() { for (const o of L) o.life = 0; mesh.visible = false; },
  };
}

// ── 무대 조명: 위에서 내려와 물고기에 모이는 빛 기둥 4개 (낮에도 보이게 색이 있는 반투명, 그리기 4번 — 잡는 순간에만)
function makeStage(scene) {
  const H = 9, geo = new THREE.CylinderGeometry(0.05, 1.05, H, 20, 6, true).translate(0, -H / 2, 0), P = geo.attributes.position, fade = new Float32Array(P.count); // 꼭대기 = 원점
  for (let i = 0; i < P.count; i++) { const k = -P.getY(i) / H; fade[i] = Math.min(1, k * 6) * (1 - k) ** 0.8; }
  geo.setAttribute('fade', new THREE.BufferAttribute(fade, 1));
  const lamp = (c) => new THREE.ShaderMaterial({ // 가운데가 진하고 옆이 부드럽게 사라지는 빛
    uniforms: { uC: { value: new THREE.Color(c) }, uK: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float fade; varying float vF; varying vec3 vN, vV; void main() { vF = fade; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 uC; uniform float uK; varying float vF; varying vec3 vN, vV;
      void main() { gl_FragColor = vec4(uC, uK * vF * pow(abs(dot(normalize(vN), normalize(vV))), 1.7));
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const B = [[-4.2, 0xff3346, 0], [-1.6, 0xffc23a, 1.7], [1.6, 0xff7a2e, 3.1], [4.2, 0xffe08a, 4.6]].map(([x, c, ph]) => {
    const m = new THREE.Mesh(geo, lamp(c)); m.renderOrder = 5; m.frustumCulled = false; g.add(m); return { m, x, ph };
  });
  const DOWN = new THREE.Vector3(0, -1, 0), D = new THREE.Vector3();
  let t = 0, want = 0, op = 0;
  return {
    on() { t = 0; want = 1; g.visible = true; }, off() { want = 0; }, hide() { want = op = 0; g.visible = false; },
    // fish = 물고기 자리, yaw = 바라보는 쪽 (빛은 물고기 뒤쪽에서 — 물고기 색을 안 가리게)
    tick(dt, fish, yaw) {
      if (!g.visible) return;
      t += dt; op += (want - op) * Math.min(1, dt * (want ? 12 : 5)); if (!want && op < 0.02) { g.visible = false; return; }
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const { m, x, ph } of B) {
        m.position.set(fish.x - fz * x + fx * 3, fish.y + 5.2, fish.z + fx * x + fz * 3);
        D.set(fish.x + fx * 2 + Math.sin(t * 2.6 + ph) * 0.7 * -fz, fish.y - 0.4, fish.z + fz * 2 + Math.sin(t * 2.6 + ph) * 0.7 * fx).sub(m.position).normalize(); m.quaternion.setFromUnitVectors(DOWN, D);
        m.material.uniforms.uK.value = op * (0.72 + 0.12 * Math.sin(t * 9 + ph * 2));
      }
    },
  };
}

const NOTE_C = [[1, 0.8, 0.3], [1, 0.4, 0.35], [1, 0.95, 0.75]], SPARK_C = [[1, 0.75, 0.2], [1, 0.45, 0.15], [1, 1, 0.8]];
function guitarFx(scene, cam) {
  const bolts = makeBolts(scene), stage = makeStage(scene), L = bolts.line, a = new THREE.Vector3(), b = new THREE.Vector3();
  const fly = (o, dt) => { if (o.life <= 0) { o.k = 0; return true; } o.life -= dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vy -= o.g * dt; o.k = Math.min(1, o.life * 3); return true; };
  const none = (o) => { o.life = 0; o.k = 0; };
  const notes = motes(12, { tex: SPR.note, size: 0.75, add: false, born: none, move: fly }), sparks = motes(48, { tex: SPR.star, size: 0.3, born: none, move: fly });
  for (const m of [notes, sparks]) { m.visible = false; m.renderOrder = 6; scene.add(m); }
  let ni = 0, si = 0, busy = 0, dark = 0;
  const line = (life, w, jag) => { L.life = L.max = life; L.w = w; L.jag = jag; L.re = 0; };
  const spark = (p, n, pow) => { sparks.material.size = Math.max(0.25, Math.min(0.7, p.distanceTo(cam.position) * 0.05)); for (let i = 0; i < n; i++) { const r = Math.random() * 6.28, q = Math.random(); Object.assign(sparks.userData.list[si++ % 48], { x: p.x, y: p.y + 0.15, z: p.z, vx: Math.cos(r) * q * 2.6 * pow, vy: (1.8 + Math.random() * 3) * pow, vz: Math.sin(r) * q * 2.6 * pow, g: 7, life: 0.4 + Math.random() * 0.45, c: SPARK_C[i % 3] }); } };
  const note = (p, n) => { notes.material.size = Math.max(0.55, Math.min(1.8, p.distanceTo(cam.position) * 0.14)); /* 멀리 던져도 화면에서 비슷한 크기 */ for (let i = 0; i < n; i++) Object.assign(notes.userData.list[ni++ % 12], { x: p.x + (Math.random() - 0.5) * 1.8, y: p.y + 0.9, z: p.z, vx: (Math.random() - 0.5) * 2.2, vy: 2 + Math.random() * 1.2, vz: 0, g: 0.6, life: 0.9 + Math.random() * 0.4, c: NOTE_C[(Math.random() * 3) | 0] }); };
  const fork = (p, n, size, life, w) => { const far = Math.max(0.5, Math.min(1.6, p.distanceTo(cam.position) * 0.12)); a.copy(p); for (let i = 0; i < n; i++) { const r = (i / n) * 6.28 + Math.random() * 0.7, h = 0.9 + Math.random() * 1.1; b.set(p.x + Math.cos(r) * size * far, p.y + h * size * far, p.z + Math.sin(r) * size * far); bolts.add(a, b, life * (0.7 + Math.random() * 0.5), { w, jag: 0.35 }); } };
  return {
    cast(dur) { line(dur + 0.15, 0.9, 0.05); busy = 3; },
    hit(p, perfect, combo = 0) { line(perfect ? 0.3 : 0.16, perfect ? 0.9 : 0.5, perfect ? 0.05 : 0.03); note(p, perfect ? 3 : 1); spark(p, perfect ? 10 + Math.min(8, combo * 2) : 4, perfect ? 1 : 0.7); if (perfect) fork(p, 2, 0.6, 0.2, 0.8); busy = 3; },
    hook(p) { line(0.45, 1.3, 0.08); fork(p, 7, 1.5, 0.42, 1.5); spark(p, 22, 1.4); busy = 3; }, // 낚아채기·한 방: 번개 물보라
    miss() { L.life = 0; dark = 0.5; },
    land(p) { stage.on(); fork(p, 6, 1.7, 0.5, 1.5); spark(p, 26, 1.7); note(p, 6); busy = 5; },
    // from·to·sag = 지금 낚싯줄, fish·yaw = 무대 조명이 모일 곳, landing = 잡는 중, sea(x, z) = 그 자리 물 높이
    tick(t, dt, { from, to, sag = 0, fish = null, yaw = 0, landing = false }) {
      dark = Math.max(0, dark - dt); busy = Math.max(0, busy - dt);
      L.a.copy(from); L.b.copy(to); L.sag = sag; bolts.tick(dt, cam);
      if (!landing) stage.off(); if (fish) stage.tick(dt, fish, yaw);
      notes.visible = sparks.visible = busy > 0; if (busy > 0) { notes.userData.tick(t, dt); sparks.userData.tick(t, dt); }
    },
    hide() { bolts.hide(); stage.hide(); notes.visible = sparks.visible = false; busy = 0; for (const o of [...notes.userData.list, ...sparks.userData.list]) o.life = 0; },
  };
}

// ── 물 위 막대 (이퀄라이저): 찌 뒤에 활처럼 늘어서 박자에 솟음. 칸칸이 나뉜 불빛 (그리기 1번)
function makeBars(scene) {
  const N = 13, geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), aH = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), aC = new Float32Array(N * 3);
  const A = new THREE.Color(0xff9a26), B = new THREE.Color(0xff3f8e), C = new THREE.Color(0xc04cff), c = new THREE.Color();
  for (let i = 0; i < N; i++) { const k = Math.abs(i - 6) / 6; (k < 0.5 ? c.lerpColors(B, C, k * 2) : c.lerpColors(C, A, k * 2 - 1)).toArray(aC, i * 3); }
  geo.setAttribute('aH', aH); geo.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 3));
  const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, uniforms: { uCell: { value: 0.24 } },
    vertexShader: 'attribute float aH; attribute vec3 aC; varying vec3 vC, vN; varying float vY, vH; void main() { vC = aC; vH = aH; vY = position.y * aH; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uCell; varying vec3 vC, vN; varying float vY, vH;
      void main() { float q = fract(vY / uCell); if (q > 0.78 || vH < 0.02) discard; float top = smoothstep(vH - uCell * 1.2, vH, vY); vec3 c = mix(vC, vec3(1.0, 0.93, 0.8), top * 0.65) * (abs(vN.x) > 0.5 ? 0.72 : 1.0);
        gl_FragColor = vec4(c, 0.92);
        #include <colorspace_fragment>
      }` }), N);
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
  const h = new Float32Array(N), v = new Float32Array(N), P = new THREE.Vector3(), R = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), X = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let far = 1, t = 0, hold = 0;
  return {
    // p = 찌, pow = 세기, keep = 그만큼(초) 계속 춤춤
    up(p, cam, f, pow, keep = 0) { P.copy(p); far = f; hold = keep; R.set(p.x - cam.position.x, 0, p.z - cam.position.z).normalize(); m.visible = true; for (let i = 0; i < N; i++) v[i] = Math.max(v[i], pow * (1 - Math.abs(i - 6) * 0.07) * (0.6 + Math.random() * 0.55) * 7.6); },
    tick(dt, sea) {
      if (!m.visible) return; t += dt; hold = Math.max(0, hold - dt); let on = hold > 0;
      for (let i = 0; i < N; i++) {
        if (hold > 0 && h[i] < 0.5 && Math.random() < dt * 7) v[i] = (2 + Math.random() * 4.5) * Math.min(1, hold);
        v[i] -= 17 * dt; h[i] = Math.max(0, h[i] + v[i] * dt); if (!h[i]) v[i] = Math.max(0, v[i]); if (h[i] > 0.01 || v[i] > 0) on = true;
        const x = (i - 6) * 0.42 * far, back = (1.5 - (Math.abs(i - 6) / 6) ** 2 * 1.1) * far; X.set(P.x + R.x * back - R.z * x, 0, P.z + R.z * back + R.x * x); X.y = (sea ? sea(X.x, X.z) : P.y) - 0.05;
        const H = h[i] * far; aH.array[i] = h[i]; m.setMatrixAt(i, M.compose(X, Q.setFromAxisAngle(UP, Math.atan2(R.x, R.z)), S.set(0.3 * far, Math.max(0.001, H), 0.12 * far)));
      }
      aH.needsUpdate = m.instanceMatrix.needsUpdate = true; m.visible = on;
    },
    drop() { hold = 0; for (let i = 0; i < N; i++) v[i] = Math.min(v[i], -3); },
    hide() { h.fill(0); v.fill(0); hold = 0; m.visible = false; },
  };
}

// ── 소용돌이 (산호): 물결을 따라 눕는 둥근 판에 나선 무늬가 돎 (그리기 1번)
function makeWhirl(scene) {
  const NR = 6, NS = 36, pos = new Float32Array((NR + 1) * (NS + 1) * 3), uv = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NS; j++) { uv.push(i / NR, (j / NS) * Math.PI * 2); if (i < NR && j < NS) { const a = i * (NS + 1) + j, b = a + NS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uK; varying vec2 vU;
      void main() { float r = vU.x, s = sin(vU.y * 3.0 + log(r + 0.06) * 5.5 + uT * 9.0), a = smoothstep(0.15, 0.75, s) * smoothstep(1.0, 0.72, r) * smoothstep(0.03, 0.2, r), eye = smoothstep(0.34, 0.0, r);
        gl_FragColor = vec4(mix(vec3(0.86, 1.0, 0.98), vec3(0.03, 0.36, 0.42), eye * (1.0 - a)), uK * max(a * 0.95, max(eye * 0.7, 0.22 * smoothstep(1.0, 0.4, r))));
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
  const C = new THREE.Vector3(); let life = 0, max = 1, R = 1;
  return {
    spin(p, size, secs) { C.copy(p); R = size; life = max = secs; m.visible = true; },
    tick(dt, sea) {
      if (!m.visible) return; life -= dt; if (life <= 0) { m.visible = false; return; }
      const k = 1 - life / max, r = R * (0.45 + 0.55 * Math.min(1, k * 3)); mat.uniforms.uT.value += dt; mat.uniforms.uK.value = Math.min(1, k * 8, (life / max) * 2.2);
      for (let i = 0, n = 0; i <= NR; i++) for (let j = 0; j <= NS; j++, n += 3) { const a = (j / NS) * Math.PI * 2, q = (i / NR) * r; pos[n] = C.x + Math.cos(a) * q; pos[n + 2] = C.z + Math.sin(a) * q; pos[n + 1] = (sea ? sea(pos[n], pos[n + 2]) : C.y) + 0.17; }
      g.attributes.position.needsUpdate = true;
    },
    hide() { life = 0; m.visible = false; },
  };
}

// ── 고래 물줄기: 아래는 가늘고 위에서 꽃처럼 벌어지는 물기둥 (솟는 동안만, 기둥마다 그리기 1번)
function makeSpouts(scene, n = 5) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 18, 14, true).translate(0, 0.5, 0), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), r = 0.2 - 0.09 * Math.sin(Math.min(1, y / 0.7) * Math.PI * 0.5) + 0.5 * Math.max(0, (y - 0.68) / 0.32) ** 1.6, dip = 0.13 * Math.max(0, (y - 0.86) / 0.14) ** 2; P.setXYZ(i, P.getX(i) * r, y - dip, P.getZ(i) * r); }
  const L = Array.from({ length: n }, () => {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main() { vU = vec2(uv.x, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT, uK; varying vec2 vU;
        void main() { float a = vU.x * 6.2832, s = 0.5 + 0.5 * sin(a * 7.0 + sin(vU.y * 9.0 - uT * 13.0) * 1.3), f = 0.5 + 0.5 * sin(vU.y * 16.0 - uT * 22.0 + a * 2.0);
          vec3 c = mix(vec3(0.36, 0.78, 0.96), vec3(1.0), smoothstep(0.35, 0.9, s * 0.6 + f * 0.4 + vU.y * 0.25));
          gl_FragColor = vec4(c, uK * (0.5 + 0.42 * s) * smoothstep(1.02, 0.86, vU.y));
          #include <colorspace_fragment>
        }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); return { m, u: mat.uniforms, t: 9, wait: 0, dur: 1, h: 1, w: 1 };
  });
  let nx = 0;
  return {
    up(p, h, w, dur, wait = 0) { const o = L[nx++ % n]; o.m.position.copy(p); Object.assign(o, { t: 0, wait, dur, h, w }); },
    tick(dt, sea) { for (const o of L) { if (o.t >= o.dur) { o.m.visible = false; continue; } if (o.wait > 0) { o.wait -= dt; continue; } o.t += dt; const k = Math.min(1, o.t / o.dur), up = Math.sin(Math.min(1, k * 1.9) * Math.PI * 0.5) * (1 - Math.max(0, (k - 0.6) / 0.4) ** 2); o.m.visible = up > 0.02; if (sea) o.m.position.y = sea(o.m.position.x, o.m.position.z) - 0.08; o.m.scale.set(o.w * (0.7 + 0.3 * k), Math.max(0.01, o.h * up), o.w * (0.7 + 0.3 * k)); o.u.uT.value += dt; o.u.uK.value = Math.min(1, (1 - k) * 3); } },
    hide() { for (const o of L) { o.t = 9; o.dur = 1; o.m.visible = false; } },
  };
}

// ── 넷이 같이 쓰는 틀: 빛나는 줄 + 알갱이 묶음들 + (있으면) 막대·소용돌이·물줄기
let PEARL = null, DROP = null;
const pearl = () => (PEARL ||= canvasTex(64, 64, (x) => { const g = x.createRadialGradient(24, 22, 2, 32, 32, 29); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#fbeff0'); g.addColorStop(0.8, '#e6c3cf'); g.addColorStop(1, '#b98fa6'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.fill(); }));
const drop = () => (DROP ||= canvasTex(64, 64, (x) => { const g = x.createRadialGradient(26, 24, 2, 32, 32, 26); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cdeffc'); g.addColorStop(1, '#6cc4ea'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.fill(); }));
const pick = (L) => L[(Math.random() * L.length) | 0], rnd = (a, b) => a + Math.random() * (b - a);
// sets = { 이름: [개수, 그림, 더하는 빛?, 크기(1m 거리당)] }
function kit(scene, cam, { size: SZ = 1, core, edge, wave = 0, sets, parts = [] }) {
  const bolts = makeBolts(scene, core, edge, wave), L = bolts.line, G = {}, trail = [], C = new THREE.Vector3(), q = new THREE.Vector3(); let busy = 0, clock = 0;
  const move = (o, dt) => {
    if (o.life <= 0) { o.k = 0; return true; }
    if (o.wait > 0) { o.wait -= dt; o.k = 0; return true; }
    o.life -= dt; o.k = Math.min(1, o.life * 3);
    if (o.orb) { const b = o.orb; b.a += b.w * dt; b.h += b.vh * dt; b.r += b.vr * dt; o.x = b.c.x + Math.cos(b.a) * b.r; o.z = b.c.z + Math.sin(b.a) * b.r; o.y = b.c.y + b.h; return true; } // c 둘레를 돎
    o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vy -= o.g * dt; return true;
  };
  for (const [name, [n, tex, add, size]] of Object.entries(sets)) { const m = motes(n, { tex, add, size: 0.3, born: (o) => { o.life = 0; o.k = 0; }, move }); m.visible = false; m.renderOrder = 6; scene.add(m); G[name] = { m, n, i: 0, size }; }
  const far = (p) => clamp(p.distanceTo(cam.position) * 0.12, 0.5, 1.6) * SZ;
  return {
    far, fish: C,
    line(life, w, jag) { L.life = L.max = life; L.w = w; L.jag = jag; L.re = 0; busy = Math.max(busy, 3); },
    // f(k) = 알갱이 하나 { x, y, z(가운데에서), vx…, g, life, c, orb }. 화면에서 비슷한 크기로 (멀수록 크게)
    puff(name, p, n, f) { const s = G[name], a = far(p); s.m.material.size = s.size * clamp(p.distanceTo(cam.position), 4, 14); busy = 5; for (let i = 0; i < n; i++) { const o = f(i / n, i), v = { vx: 0, vy: 0, vz: 0, g: 0, wait: 0, orb: null, c: null, ...o }; v.x = p.x + (o.x || 0) * a; v.y = p.y + (o.y || 0) * a; v.z = p.z + (o.z || 0) * a; for (const k of ['vx', 'vy', 'vz', 'g']) v[k] *= a; Object.assign(s.m.userData.list[s.i++ % s.n], v); } },
    // 낚싯줄을 따라 뿌림 (던질 때)
    along(name, n, c, dur, g = 1.2) { const s = G[name]; busy = 5; for (let i = 0; i < n; i++) { const o = s.m.userData.list[s.i++ % s.n]; Object.assign(o, { life: 0, wait: 0, orb: null }); trail.push({ s, o, at: clock + (i / n) * dur, k: rnd(0.25, 1), c: pick(c), g }); } },
    star(from, to, dur, w) { const o = bolts.add(from, from, dur + 0.12, { w, jag: 0 }); o.fly = { from: from.clone(), to: to.clone(), t: 0, dur, len: 0.42 }; },
    miss() { L.life = 0; },
    tick(t, dt, { from, to, sag = 0, fish = null, sea = null }) {
      clock += dt; busy = Math.max(0, busy - dt); if (fish) C.copy(fish);
      L.a.copy(from); L.b.copy(to); L.sag = sag; bolts.tick(dt, cam);
      for (let i = trail.length - 1; i >= 0; i--) { const e = trail[i]; if (clock < e.at) continue; trail.splice(i, 1); q.lerpVectors(from, to, e.k); q.y -= Math.sin(e.k * Math.PI) * sag; e.s.m.material.size = e.s.size * clamp(q.distanceTo(cam.position), 4, 14); Object.assign(e.o, { x: q.x, y: q.y, z: q.z, vx: rnd(-0.3, 0.3), vy: rnd(-0.1, 0.4), vz: 0, g: e.g, life: rnd(0.5, 0.9), c: e.c }); }
      for (const k in G) { const m = G[k].m; m.visible = busy > 0; if (busy > 0) m.userData.tick(t, dt); }
      for (const p of parts) p.tick(dt, sea);
    },
    hide() { bolts.hide(); trail.length = 0; for (const p of parts) p.hide(); busy = 0; for (const k in G) { G[k].m.visible = false; for (const o of G[k].m.userData.list) o.life = 0; } },
  };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const splash = (pow, c, life = [0.4, 0.85]) => () => { const a = Math.random() * 6.283, q = Math.random(); return { y: 0.1, vx: Math.cos(a) * q * 2 * pow, vz: Math.sin(a) * q * 2 * pow, vy: rnd(1.6, 4) * pow, g: 6.5, life: rnd(...life), c: pick(c) }; };

// 🎚️ 이퀄라이저
const EQ_C = [[1, 0.6, 0.15], [1, 0.3, 0.55], [0.85, 0.4, 1]];
function eqFx(scene, cam, size) {
  const bars = makeBars(scene), k = kit(scene, cam, { size, core: 0xffffff, edge: 0xff4f9a, wave: 4, sets: { dot: [36, SPR.soft, true, 0.045] }, parts: [bars] });
  return {
    cast(dur) { k.line(dur + 0.2, 1, 0.09); },
    hit(p, perfect, combo = 0) { k.line(perfect ? 0.35 : 0.2, perfect ? 0.9 : 0.55, perfect ? 0.1 : 0.05); bars.up(p, cam, k.far(p), perfect ? 0.85 + Math.min(0.25, combo * 0.03) : 0.5); if (perfect) k.puff('dot', p, 8, splash(0.9, EQ_C)); },
    hook(p) { k.line(0.5, 1.4, 0.1); bars.up(p, cam, k.far(p), 1.35, 0.5); k.puff('dot', p, 24, splash(1.4, EQ_C)); },
    miss() { k.miss(); bars.drop(); },
    land(p) { bars.up(p, cam, k.far(p) * 1.25, 1.5, 3.2); k.puff('dot', p, 30, splash(1.7, EQ_C)); },
    tick: k.tick, hide: k.hide,
  };
}

// 🌌 은하수
const GX_C = [[1, 0.88, 0.45], [0.72, 0.6, 1], [0.95, 0.95, 1], [0.5, 0.75, 1]];
function galaxyFx(scene, cam, size) {
  const k = kit(scene, cam, { size, core: 0xffffff, edge: 0x8a5cff, wave: 2, sets: { star: [70, SPR.star, false, 0.052], dust: [60, SPR.soft, true, 0.022] } }), a = new THREE.Vector3();
  const fall = (p, wait, w, dur) => { const f = k.far(p), s = Math.random() < 0.5 ? -1 : 1, rx = -(p.z - cam.position.z), rz = p.x - cam.position.x, l = Math.hypot(rx, rz) || 1; a.set(p.x + (rx / l) * s * rnd(2.4, 4) * f, p.y + rnd(3.6, 4.8) * f, p.z + (rz / l) * s * rnd(2.4, 4) * f); k.star(a, p, dur + wait, w); };
  const float = (r, up) => () => { const q = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; return { x: Math.cos(q) * d, z: Math.sin(q) * d, y: rnd(0.05, 0.4), vx: Math.cos(q) * 0.5, vz: Math.sin(q) * 0.5, vy: rnd(0.5, 1.5) * up, g: 0.35, life: rnd(0.6, 1.3), c: pick(GX_C) }; }; // 천천히 떠오르는 별가루
  return {
    cast(dur) { k.line(dur + 0.25, 1, 0.05); k.along('star', 26, GX_C, dur + 0.1); },
    hit(p, perfect) { k.line(perfect ? 0.3 : 0.18, perfect ? 0.8 : 0.5, 0.03); k.puff('star', p, perfect ? 9 : 4, float(perfect ? 1 : 0.7, 1.2)); k.puff('dust', p, 6, float(0.9, 1)); if (perfect) fall(p, 0, 1.5, 0.16); },
    hook(p) { k.line(0.5, 1.3, 0.05); for (let i = 0; i < 4; i++) fall(p, i * 0.05, 2, 0.16); k.puff('star', p, 26, splash(1.15, GX_C, [0.6, 1.1])); k.puff('dust', p, 24, float(1.8, 1.3)); }, // 별똥별이 모여 떨어지고 별가루 물보라
    miss() { k.miss(); },
    land(p) {
      for (let i = 0; i < 6; i++) fall(p, i * 0.09, 2.2, 0.2); k.puff('dust', p, 30, splash(1.4, GX_C, [0.6, 1.2]));
      k.puff('star', p, 60, (q, i) => { const arm = i % 2, s = q; return { life: rnd(2.2, 3.4), c: pick(GX_C), orb: { c: k.fish, a: arm * Math.PI + s * 5.5, r: 0.95 + s * 0.9, h: Math.sin(s * 5.5 + arm * 3.1) * 0.35, w: 2.6 - s * 1.2, vh: 0, vr: 0.05 } }; }); // 물고기 둘레를 도는 별무리 (팔 두 개짜리 은하)
    },
    tick: k.tick, hide: k.hide,
  };
}

// 🪸 용왕의 산호
const CR_C = [[1, 1, 1], [0.7, 1, 0.96], [1, 0.82, 0.86]];
function coralFx(scene, cam, size) {
  const whirl = makeWhirl(scene), k = kit(scene, cam, { size, core: 0xf4fffd, edge: 0x2fd3c4, wave: 1.5, sets: { bub: [70, SPR.bubble, false, 0.032], pearl: [26, pearl, false, 0.024] }, parts: [whirl] });
  const swirl = (r, up, life = [0.7, 1.3]) => (q) => ({ life: rnd(...life), c: pick(CR_C), orb: { c: at0, a: q * 12.6, r: r * rnd(0.6, 1), h: rnd(0, 0.3), w: rnd(4, 7), vh: up * rnd(0.6, 1.2), vr: -r * 0.35 } }), at0 = new THREE.Vector3();
  return {
    cast(dur) { k.line(dur + 0.25, 1, 0.06); k.along('bub', 24, CR_C, dur + 0.1, 3.5); },
    hit(p, perfect) { at0.copy(p); const f = k.far(p); k.line(perfect ? 0.3 : 0.18, perfect ? 0.8 : 0.5, 0.04); k.puff('bub', p, perfect ? 12 : 5, swirl(0.8 * f, 1.6 * f)); whirl.spin(p, (perfect ? 1.5 : 1) * f, perfect ? 0.75 : 0.45); if (perfect) k.puff('pearl', p, 4, splash(1, [[1, 1, 1]])); },
    hook(p) { at0.copy(p); const f = k.far(p); k.line(0.5, 1.3, 0.09); whirl.spin(p, 2.6 * f, 1.2); k.puff('bub', p, 34, swirl(1.6 * f, 2.8 * f)); k.puff('pearl', p, 12, splash(1.35, [[1, 1, 1]], [0.6, 1])); },
    miss() { k.miss(); },
    land(p) { at0.copy(p); const f = k.far(p); whirl.spin(p, 3.1 * f, 2.6); k.puff('pearl', p, 18, splash(1.6, [[1, 1, 1]], [0.7, 1.2])); k.puff('bub', p, 64, (q) => ({ life: rnd(2, 3.2), c: pick(CR_C), orb: { c: k.fish, a: q * 18.8, r: rnd(0.7, 1.4), h: -1 + q * 2.1, w: rnd(2.4, 3.6), vh: 0.12, vr: 0 } })); }, // 물방울이 물고기를 감고 돎
    tick: k.tick, hide: k.hide,
  };
}

// 🐋 핑퐁 고래
const WH_C = [[1, 1, 1], [0.85, 0.97, 1]];
function whaleRodFx(scene, cam, size) {
  const sp = makeSpouts(scene), k = kit(scene, cam, { size, core: 0xffffff, edge: 0x38b6ef, wave: 1.5, sets: { drop: [90, drop, false, 0.02], ball: [8, SPR.soft, false, 0.045] }, parts: [sp] }), a = new THREE.Vector3();
  const rain = (h) => () => { const q = Math.random() * 6.283, s = rnd(0.3, 1.1); return { y: h * 0.75, vx: Math.cos(q) * s, vz: Math.sin(q) * s, vy: rnd(0.8, 2.4), g: 6, life: rnd(0.5, 0.95), wait: rnd(0.08, 0.3), c: pick(WH_C) }; }; // 꼭대기에서 벌어져 떨어짐
  const beside = (p, s, d) => { const rx = -(p.z - cam.position.z), rz = p.x - cam.position.x, l = Math.hypot(rx, rz) || 1, f = k.far(p); return a.set(p.x + ((rx * s + rz * d) / l) * f, p.y, p.z + ((rz * s - rx * d) / l) * f); };
  const pong = (p, h) => k.puff('ball', p, 1, () => ({ y: 0.4, vy: 3.4 * h, g: 6.4, life: 0.95, c: [1, 0.62, 0.18] })); // 물줄기 위로 튀는 주황 탁구공
  return {
    cast(dur) { k.line(dur + 0.25, 1.1, 0.07); k.along('drop', 26, WH_C, dur + 0.1, 4); },
    hit(p, perfect) { const f = k.far(p), h = perfect ? 1.5 : 0.75; k.line(perfect ? 0.3 : 0.18, perfect ? 0.8 : 0.5, 0.04); beside(p, 0, 0.7); sp.up(a, h * f, (perfect ? 0.95 : 0.65) * f, perfect ? 0.6 : 0.4); k.puff('drop', a, perfect ? 12 : 4, rain(h)); if (perfect) pong(a, 1.05); },
    hook(p) { const f = k.far(p); k.line(0.5, 1.4, 0.1); sp.up(p, 3 * f, 1.8 * f, 0.95); k.puff('drop', p, 34, rain(3)); for (const s of [-1.5, 1.5]) { beside(p, s, 0.5); sp.up(a, 1.5 * f, 1 * f, 0.7, 0.12); k.puff('drop', a, 8, rain(1.5)); } pong(p, 1.45); },
    miss() { k.miss(); },
    land(p) { const f = k.far(p); for (const [s, h, w] of [[-2.6, 2.2, 0], [2.6, 2.2, 0.08], [-4.6, 3, 0.22], [4.6, 3, 0.3]]) { beside(p, s, 1.6); sp.up(a, h * f, 1.4 * f, 1.5, w); k.puff('drop', a, 18, rain(h)); } },
    tick: k.tick, hide: k.hide,
  };
}

const FX = { rod_guitar: guitarFx, rod_eq: eqFx, rod_galaxy: galaxyFx, rod_coral: coralFx, rod_whale: whaleRodFx };
export const makeRodFx = (scene, id, cam, size = 1) => (FX[id] ? FX[id](scene, cam, size) : null); // size: 대어잡이는 칸이 좁아 작게
