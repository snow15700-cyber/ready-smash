// 🚗 강화한 차가 달릴 때 남기는 것 (docs/dev/carup.md 5-3): 4강 색 바퀴 자국 · 7강 색 연기(출발·급회전) · 찌그러짐 보닛 연기
//  알갱이는 모양마다 한 번에 그림(그리기 최대 2번, 아무것도 없으면 0번). 차에 붙은 것(네온·빛 꼬리·문·등장)은 carMesh.js live()
import * as THREE from 'three';
import { PARK_K as K } from './carMesh.js';

const HUES = [0x22d3ee, 0xff8a3d, 0xf5c542, 0xe879f9].map((c) => new THREE.Color(c)), GREY = new THREE.Color(0xc3c9d4); // carTuner.js와 같은 색
const STEP = 0.55, up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'); // STEP = 바퀴 자국 한 칸 m

function pool(scene, geo, n, mat) { // 여러 개를 한 번에 그림, 하나씩 옅어짐
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), M = new THREE.InstancedMesh(geo, mat, n), L = []; geo.setAttribute('fade', a); M.frustumCulled = false; M.visible = false; M.userData.noBake = true; M.count = 0;
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade; varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;'); };
  M.setColorAt(0, GREY); scene.add(M);
  return {
    put(o) { if (L.length >= n) L.shift(); L.push(o); },
    tick(dt, draw) { for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) >= L[i].life) L.splice(i, 1); M.visible = L.length > 0; M.count = L.length; if (!L.length) return; L.forEach((o, i) => { a.array[i] = draw(o, o.t / o.life, dt); M.setMatrixAt(i, m4); M.setColorAt(i, o.c); }); M.instanceMatrix.needsUpdate = a.needsUpdate = M.instanceColor.needsUpdate = true; },
    dispose() { M.removeFromParent(); geo.dispose(); mat.dispose(); M.dispose(); }, get size() { return L.length; },
  };
}

export function createCarFx(scene) {
  let marks = null, puffs = null; const memo = new WeakMap(); let hue = 0;
  const build = () => {
    marks = pool(scene, new THREE.PlaneGeometry(0.17, STEP * 1.02).rotateX(-Math.PI / 2), 160, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    puffs = pool(scene, new THREE.IcosahedronGeometry(0.16, 1), 72, new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }));
  };
  const spot = (car, x, y, z) => v3.set(x, y, z).applyMatrix4(car.g.matrixWorld);
  return {
    // 차 한 대가 한 장면 움직인 뒤 (car.g를 놓은 다음). v = 빠르기 · turn = 앞바퀴 꺾인 각 · go = 시동이 켜져 있나
    car(car, dt, v, turn, go = true) {
      car.live(dt, v); if (!car.lk || car.alpha < 0.6) return; if (!marks) build();
      const A = car.anchors, S = Math.abs(v); let m = memo.get(car); if (!m) memo.set(car, (m = { d: 0, w: 0, h: 0, v: 0 }));
      const acc = (S - m.v) / Math.max(dt, 1e-3); m.v = S;
      if (car.lv >= 4 && S > 1.2) { m.d += S * dt; if (m.d > STEP * 4) m.d = STEP; while (m.d >= STEP) { m.d -= STEP; hue++; for (const sd of [-1, 1]) { const p = spot(car, sd * A.wheelX, 0.05, A.axle); e3.set(car.g.rotation.x, car.g.rotation.y, 0); marks.put({ p: p.clone(), q: new THREE.Quaternion().setFromEuler(e3), c: HUES[(hue >> 2) % 4], t: 0, life: 1.7 }); } } }
      if (car.lv >= 7 && S > 0.5 && ((acc > 1.5 && S < 7) || Math.abs(turn) * S > 1.9)) { m.w += dt; while (m.w > 0.05) { m.w -= 0.05; const sd = Math.random() < 0.5 ? -1 : 1, p = spot(car, sd * (A.wheelX + 0.08), 0.28, A.axle + 0.45); puffs.put({ p: p.clone(), vx: (Math.random() - 0.5) * 0.9, vy: 0.5 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.9, k: 0.6, c: HUES[(Math.random() * 4) | 0], t: 0, life: 1, a: 0.75 }); } }
      if (car.dented && car.canBoost && car.boosting) { m.z = (m.z ?? 0) - dt; if (m.z <= 0) { m.z = 0.5; for (let i = 0; i < 5; i++) { const sd = i % 2 ? 1 : -1, p = spot(car, sd * A.exhaustOffset, A.exhaustY, A.rearZ + 0.25), r = car.g.rotation.y, w = 1.4 + Math.random() - v * 0.8; /* 달리는 차를 조금 따라옴 */ puffs.put({ p: p.clone(), vx: Math.sin(r) * w, vy: 0.3 + Math.random() * 0.4, vz: Math.cos(r) * w, k: 0.5, c: GREY, t: 0, life: 0.7, a: 0.85 }); } } } else m.z = 0; // 찌그러진 차의 부스터 = '푸슉'
      if (car.dented && go) { m.h += dt; if (m.h > 0.3) { m.h = 0; const p = spot(car, (Math.random() - 0.5) * 0.6, A.hood.y + 0.15, A.hood.z0 + 0.45); puffs.put({ p: p.clone(), vx: 0, vy: 0.55, vz: 0, k: 0.45, c: GREY, t: 0, life: 1.5, a: 0.7 }); } }
    },
    tick(dt) {
      if (!marks) return;
      marks.tick(dt, (o, k) => { m4.compose(o.p, o.q, s3.set(1, 1, 1)); return 0.72 * (1 - k); });
      puffs.tick(dt, (o, k) => { o.p.x += o.vx * dt; o.p.y += o.vy * dt; o.p.z += o.vz * dt; m4.compose(o.p, q4.setFromAxisAngle(up, o.life * 7 + k), s3.setScalar(o.k * (0.7 + k * 1.7) * (K / 0.62))); return o.a * (1 - k) * Math.min(1, k * 8); });
    },
    dispose() { marks?.dispose(); puffs?.dispose(); marks = puffs = null; }, get size() { return [marks?.size || 0, puffs?.size || 0]; },
  };
}
