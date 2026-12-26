// ✨ 전설 낚싯대의 효과 (docs/dev/fishing/items.md 10장) — 보기만. 낚싯대에 붙은 효과는 rods.js, 여기는 줄·물·잡는 순간처럼 낚싯대 밖의 것.
// makeRodFx(scene, id, cam) → { cast, hit, hook, miss, land, tick, hide } 또는 null. cam = 그 효과를 보는 카메라(번개 띠가 늘 정면을 보게 — 대어잡이는 칸마다)
// 🎸 일렉기타: 전기 줄 · 음표와 불꽃 · 번개 물보라 · 무대 조명
import * as THREE from 'three';
import { SPR, motes } from './gearKit.js';

// ── 번개 여러 가닥 (그리기 1번): 두 점 사이를 꺾이며 잇고 0.04초마다 모양이 바뀜. 화면에서 굵기가 비슷하게 = 멀수록 굵게
const BN = 9, BS = 14;
function makeBolts(scene, core = 0xfffbe0, edge = 0xffa50f) {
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
  let nx = 1;
  return {
    line: L[0], // 0번 = 낚싯줄을 따라가는 것 (양 끝은 부르는 쪽이 매 프레임 옮김)
    add(a, b, life, { w = 1, jag = 0.12 } = {}) { const o = L[nx]; nx = (nx % (BN - 1)) + 1; o.a.copy(a); o.b.copy(b); Object.assign(o, { life, max: life, w, jag, sag: 0, re: 0 }); },
    tick(dt, cam) {
      let on = false;
      L.forEach((o, bi) => {
        const base = bi * (BS + 1) * 2, k = Math.max(0, o.life / o.max); o.life -= dt;
        if (k <= 0) { if (o.was) { o.was = false; for (let i = 0; i < (BS + 1) * 2; i++) uv[(base + i) * 2 + 1] = 0; } return; }
        on = o.was = true; o.re -= dt;
        if (o.re <= 0) { o.re = 0.04; for (let i = 0; i <= BS; i++) { const e = Math.sin((i / BS) * Math.PI) ** 0.5; o.off[i * 2] = (Math.random() - 0.5) * 2 * e; o.off[i * 2 + 1] = (Math.random() - 0.5) * 2 * e; } }
        d.subVectors(o.b, o.a); const len = d.length() || 1; d.divideScalar(len);
        p.addVectors(o.a, o.b).multiplyScalar(0.5); v.subVectors(cam.position, p).normalize(); s.crossVectors(d, v).normalize(); u.crossVectors(s, d);
        for (let i = 0; i <= BS; i++) {
          const f = i / BS, j = o.jag * Math.min(1.6, len * 0.25), n = (base + i * 2) * 3;
          q.lerpVectors(o.a, o.b, f).addScaledVector(s, o.off[i * 2] * j).addScaledVector(u, o.off[i * 2 + 1] * j); q.y -= Math.sin(f * Math.PI) * o.sag;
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
    // from·to·sag = 지금 낚싯줄, fish·yaw = 무대 조명이 모일 곳, landing = 잡는 중
    tick(t, dt, { from, to, sag = 0, fish = null, yaw = 0, landing = false }) {
      dark = Math.max(0, dark - dt); busy = Math.max(0, busy - dt);
      L.a.copy(from); L.b.copy(to); L.sag = sag; bolts.tick(dt, cam);
      if (!landing) stage.off(); if (fish) stage.tick(dt, fish, yaw);
      notes.visible = sparks.visible = busy > 0; if (busy > 0) { notes.userData.tick(t, dt); sparks.userData.tick(t, dt); }
    },
    hide() { bolts.hide(); stage.hide(); notes.visible = sparks.visible = false; busy = 0; for (const o of [...notes.userData.list, ...sparks.userData.list]) o.life = 0; },
  };
}

const FX = { rod_guitar: guitarFx };
export const makeRodFx = (scene, id, cam) => (FX[id] ? FX[id](scene, cam) : null);
