// 🚗 강화한 차가 달릴 때 남기는 것 (docs/dev/carup.md 5-3): 4강 바퀴 자국 · 7강 눈보라(출발·급회전) · 9강 불티 · 12강 빛 꼬리 · 찌그러짐 보닛 연기
//  알갱이는 모양마다 한 번에 그림(그리기 최대 2번, 아무것도 없으면 0번). 차에 붙은 것(네온·빛 꼬리·문·등장)은 carMesh.js live()
import * as THREE from 'three';
import { JUMP, PARK_K as K } from './carMesh.js';
import { FX_NEW, GLOW, createDriveFx } from '../carup/driveFx.js';

const HUES = [0x22d3ee, 0xff8a3d, 0xf5c542, 0xe879f9].map((c) => new THREE.Color(c)), GREY = new THREE.Color(0xc3c9d4), STEAM = new THREE.Color(1.75, 1.85, 2); // 밤에도 하얗게 보이게 1보다 밝게 // carTuner.js와 같은 색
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

// ❄️ 새 효과 (carup.md 3-3): 눌린 눈 타이어 자국 · 눈보라 · 부스터 불티 · 빛 꼬리. 찌그러진 연기·점프 김도 같은 눈가루로
function snowFx(scene) {
  let D = null; const memo = new WeakMap(), rnd = () => Math.random() - 0.5, W = (car, x, y, z) => v3.set(x, y, z).applyMatrix4(car.g.matrixWorld);
  function jump(car, m, dt, hex) {
    const t = car.airT, was = m.j ?? -1, A = car.anchors; m.j = t;
    const ring = (n, size, sp) => { const o = car.g.position; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * 0.2, p = W(car, Math.cos(a) * (A.wheelX + 0.1), 0.15, Math.sin(a) * A.axle * 1.25), dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1, w = sp * (0.8 + Math.random() * 0.5); D.puff(p.x, p.y, p.z, (dx / l) * w, 0.35 + Math.random() * 0.4, (dz / l) * w, { size, life: 1, a: 0.75, hex, tint: 0.3 }); } };
    const spray = (n, sp, hi) => { const o = car.g.position; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, p = W(car, Math.cos(a) * A.wheelX, 0.1, Math.sin(a) * A.axle * 1.2), dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1, w = sp * (0.5 + Math.random() * 0.8); D.puff(p.x, p.y, p.z, (dx / l) * w, hi * (0.5 + Math.random() * 0.8), (dz / l) * w, { size: 0.022 + Math.random() * 0.035, life: 0.9, a: 1, tint: 0, floor: o.y, flake: true }); } }; // 튀는 눈 알갱이
    if (t < 0) { if (was >= 0) { ring(car.fx3 ? 30 : 18, car.fx3 ? 0.7 : 0.55, car.fx3 ? 5.6 : 3.4); if (car.fx3) { ring(12, 0.8, 2.4); spray(26, 4.2, 3.4); } } return; } if (was < JUMP.dip && t >= JUMP.dip) { ring(14, 0.6, 3.8); if (car.fx3) spray(12, 2.6, 1.6); }
    const u = (t - JUMP.dip) / (JUMP.sec - JUMP.dip); if (u < 0.05 || u > 0.72) return;
    m.p = (m.p || 0) + dt; while (m.p > 0.045) { m.p -= 0.045; if (car.fx3) { for (let i = 0; i < 2; i++) { const p = v3.set(rnd() * 2 * A.wheelX, rnd() * 0.4 + 0.5, rnd() * A.bl * 0.9).applyMatrix4(car.lift.matrixWorld); D.puff(p.x, p.y, p.z, rnd() * 1.6, 0.4, rnd() * 1.6, { size: 0.02 + Math.random() * 0.03, life: 0.85, a: 0.95, tint: 0, floor: car.g.position.y, flake: true }); if (Math.random() < 0.3) D.puff(p.x, p.y, p.z, rnd(), 0, rnd(), { size: 0.26, life: 0.7, a: 0.4, tint: 0, floor: car.g.position.y }); } continue; } /* 도는 차에서 눈이 털려 나감 */ for (const sd of [-1, 1]) { const q = car.lift.matrixWorld, w = 3 + Math.random(), p = v3.set(sd * (A.wheelX + 0.12), 0.45, rnd() * A.axle * 1.6).applyMatrix4(q).clone(), e = s3.set(sd * 0.7, -sd * car.side, 0).transformDirection(q); D.puff(p.x, p.y, p.z, e.x * w, e.y * w, e.z * w, { size: 0.34, life: 0.5, a: 0.7, tint: 0, floor: car.g.position.y }); } }
  }
  return {
    car(car, dt, v, turn, go = true) {
      car.live(dt, v); if (!car.lk || car.alpha < 0.6) return; D ||= createDriveFx(scene); D.night(car.nightK);
      const A = car.anchors, S = Math.abs(v), hex = GLOW[car.id] ?? 0xffffff, yaw = car.g.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), f = [-s * Math.sign(v || 1), -c * Math.sign(v || 1)]; let m = memo.get(car); if (!m) memo.set(car, (m = { q: [{}, {}], tr: [{}, {}, {}, {}, {}, {}], w: 0, s: 0, h: 0, v: 0 }));
      jump(car, m, dt, hex); const fly = car.airT >= JUMP.dip, acc = (S - m.v) / Math.max(dt, 1e-3); m.v = S; m.acc = (m.acc || 0) + (acc - (m.acc || 0)) * Math.min(1, dt * 8);
      const slide = Math.min(1, Math.max(0, (Math.abs(turn) * S - 1.3) / 1.4)), burst = S < 8 && S > 0.4 ? Math.min(1, Math.max(0, m.acc - 0.8) / 2.5) : 0, hard = fly ? 0 : Math.max(slide, burst);
      if (car.lv >= 4) for (const i of [0, 1]) { const p = W(car, (i ? 1 : -1) * A.wheelX, 0.045, A.axle); D.mark(m.q[i], p.x, p.y, p.z, c, -s, hex, !fly && S > 0.3, 1 + slide * 0.35); }
      if (car.lv >= 7 && S > 0.5 && !fly) { // 늘 낮게 깔리는 눈가루 조금 + 출발·급회전 때 확
        m.w += dt * (Math.min(1, S / 9) * 10 + hard * 52);
        while (m.w > 1) { m.w -= 1; const sd = Math.random() < 0.5 ? -1 : 1, out = sd * (0.35 + Math.random() * 0.8) - Math.sign(turn) * slide * -1.6, back = 0.25 * S - hard * (1.2 + Math.random() * 1.6), p = W(car, sd * (A.wheelX + rnd() * 0.25), 0.2, A.axle + 0.35 + Math.random() * 0.3), y0 = p.y - 0.12;
          D.puff(p.x, p.y, p.z, f[0] * back + c * out, 0.25 + Math.random() * 0.45 + hard * 0.75, f[1] * back - s * out, { size: 0.4 + Math.random() * 0.25 + hard * 0.3, life: 0.7 + Math.random() * 0.45 + hard * 0.45, a: 0.4 + hard * 0.35, hex, tint: 0.45, floor: y0 });
          if (hard > 0.25 && Math.random() < 0.7) D.puff(p.x, p.y, p.z, f[0] * back + c * out * 2.4 + rnd(), 1.6 + Math.random() * 2, f[1] * back - s * out * 2.4 + rnd(), { size: 0.035 + Math.random() * 0.04, life: 0.75, a: 0.95, tint: 0, floor: y0, flake: true }); }
      } else m.w = 0;
      if (car.lv >= 12) { // 빛 꼬리: 뒷등에서 (13강은 아래에 가는 줄 둘 더). 점프로 돌면 줄도 같이 감김
        const a = Math.min(1, Math.max(0, (S - 1.5) / 5)), up = car.boosting ? 1.35 : 1, Q = car.lift.matrixWorld, n = car.lv >= 13 ? 4 : 2;
        for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1, low = i > 1, p = v3.set(sd * A.bw * (low ? 0.27 : 0.4), low ? A.exhaustY + 0.05 : A.head.y + 0.02, A.rearZ + 0.02).applyMatrix4(Q); D.trail(m.tr[i], p.x, p.y, p.z, low ? 0xbfeaff : hex, (low ? 0.07 : 0.13) * up, low && car.boosting ? 0 : a * (low ? 0.45 : 0.9)); }
      }
      if (car.boosting && !car.dented) { // 부스터: 불티 + 불길에 밀려나는 눈
        m.s += dt * 34; while (m.s > 1) { m.s -= 1; const sd = Math.random() < 0.5 ? -1 : 1, blue = car.lv >= 13, p = v3.set(sd * A.exhaustOffset, A.exhaustY, A.rearZ + 0.5 + Math.random() * 1.4).applyMatrix4(car.lift.matrixWorld).clone(), w = 2 + Math.random() * 3 - S * 0.5;
          if (Math.random() < 0.6) D.puff(p.x, p.y, p.z, s * w + rnd() * 1.6, 0.3 + Math.random() * 1.3, c * w + rnd() * 1.6, { size: 0.02 + Math.random() * 0.03, life: 0.35 + Math.random() * 0.4, a: 1, hex: blue ? 0x48b4ff : 0xff7a1e, tint: 1, floor: car.g.position.y, spark: true });
          else if (!fly) D.puff(p.x, car.g.position.y + 0.12, p.z, s * w * 0.5 + c * sd * 1.3, 0.3, c * w * 0.5 - s * sd * 1.3, { size: 0.42, life: 0.8, a: 0.5, hex: blue ? 0x48b4ff : 0xff7a1e, tint: 0.5, floor: car.g.position.y }); }
      } else m.s = 0;
      if (car.fx3 && car.lv >= 13) {
        const mo = car.morph, k = car.coming; for (const i of [0, 1]) { const p = mo > 0.6 && car.tipAt(i, v3); if (p) D.trail(m.tr[4 + i], p.x, p.y, p.z, 0xdcecff, 0.06, Math.min(1, (mo - 0.6) / 0.4) * Math.min(1, S / 7) * 0.6); else m.tr[4 + i].p = null; } // 날개 끝에서 흐르는 흰 김
        if (mo > 0.02 && !(m.mo > 0.02) && k < 0) for (let i = 0; i < 16; i++) { const sd = i % 2 ? 1 : -1, p = W(car, sd * (A.bw / 2 + 0.1), 0.3, A.sideWing.z + rnd() * 1.6), w = 2.4 + Math.random() * 1.4; D.puff(p.x, p.y, p.z, c * sd * w + f[0] * S * 0.4, 0.3 + Math.random() * 0.5, -s * sd * w + f[1] * S * 0.4, { size: 0.45, life: 0.9, a: 0.65, hex, tint: 0.35, floor: car.g.position.y }); } m.mo = mo; // 날개가 나올 때 양옆으로 밀려나는 눈
        if (k >= 0 && k < 0.6) { m.k = (m.k || 0) + dt * 80; while (m.k > 1) { m.k -= 1; const a = Math.random() * Math.PI * 2, p = W(car, Math.cos(a) * (A.bw / 2 + 0.8), 0.1 + Math.random() * 1.4, Math.sin(a) * (A.bl / 2 + 0.6)), o = car.g.position, dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1, w = 3.4 + Math.random() * 1.6, r = k > 0.4 ? 1.8 : 0.3, fl = Math.random() < 0.6; D.puff(p.x, p.y, p.z, (dz / l) * w + (dx / l) * r + f[0] * S, 0.6 + Math.random(), (-dx / l) * w + (dz / l) * r + f[1] * S, fl ? { size: 0.02 + Math.random() * 0.03, life: 1, a: 1, tint: 0, floor: o.y, flake: true } : { size: 0.7, life: 1, a: 0.6, hex, tint: 0.3, floor: o.y }); } }
      }
      const grey = { hex: 0xaab0bc, tint: -1 };
      if (car.dented && car.canBoost && car.boosting) { m.z = (m.z ?? 0) - dt; if (m.z <= 0) { m.z = 0.5; for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, p = W(car, sd * A.exhaustOffset, A.exhaustY, A.rearZ + 0.25), w = 1.6 + Math.random() - v * 0.8; D.puff(p.x, p.y, p.z, s * w, 0.3 + Math.random() * 0.4, c * w, { size: 0.4, life: 0.8, a: 0.8, floor: p.y - 0.6, ...grey }); } } } else m.z = 0;
      if (car.dented && go) { m.h += dt; if (m.h > 0.22) { m.h = 0; const p = W(car, rnd() * 0.6, A.hood.y + 0.12, A.hood.z0 + 0.45); D.puff(p.x, p.y, p.z, rnd() * 0.2, 0.8, rnd() * 0.2, { size: 0.34, life: 1.6, a: 0.6, floor: p.y - 0.6, ...grey }); } }
    },
    tick(dt) { D?.tick(dt); }, dispose() { D?.dispose(); D = null; }, get size() { return D ? D.size : [0, 0]; },
  };
}

export function createCarFx(scene, fx = FX_NEW) {
  if (fx) return snowFx(scene);
  let marks = null, puffs = null; const memo = new WeakMap(); let hue = 0;
  const build = () => {
    marks = pool(scene, new THREE.PlaneGeometry(0.17, STEP * 1.02).rotateX(-Math.PI / 2), 160, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    puffs = pool(scene, new THREE.IcosahedronGeometry(0.16, 1), 110, new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }));
  };
  const puff = (p, vx, vy, vz, k, life, a) => puffs.put({ p: p.clone(), vx, vy, vz, k, c: STEAM, t: 0, life, a });
  // 🛹 점프: 바닥에서 밀어 올리는 김 → 도는 동안 양옆 끝에서 뿜는 김(도는 반대쪽으로) → 닿을 때 둥글게 퍼지는 눈
  function jumpFx(car, m, dt) {
    const t = car.airT, was = m.j ?? -1, r = car.g.rotation.y, c = Math.cos(r), s = Math.sin(r), A = car.anchors, rnd = () => Math.random() - 0.5; m.j = t;
    const ring = (n, k, sp) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, ex = Math.cos(a), ez = Math.sin(a), p = spot(car, ex * (A.wheelX + 0.1), 0.15, ez * A.axle * 1.25), w = sp * (0.8 + Math.random() * 0.5); puff(p, (ex * c + ez * s) * w, 0.25 + Math.random() * 0.3, (ez * c - ex * s) * w, k, 0.7, 0.8); } };
    if (t < 0) { if (was >= 0) ring(14, 0.7, 1.7); return; }
    if (was < JUMP.dip && t >= JUMP.dip) ring(12, 0.8, 2.2);
    const u = (t - JUMP.dip) / (JUMP.sec - JUMP.dip); if (u < 0.05 || u > 0.72) return;
    m.p = (m.p || 0) + dt; while (m.p > 0.045) { m.p -= 0.045; for (const sd of [-1, 1]) { const q = car.lift, w = 3 + Math.random(), z = rnd() * A.axle * 1.6; // 차 옆구리에서, 도는 반대쪽(차에서 본 위·아래)으로
      const p = v3.set(sd * (A.wheelX + 0.12), 0.45, z).applyMatrix4(q.matrixWorld).clone(), e = s3.set(sd * 0.7, -sd * car.side, 0).transformDirection(q.matrixWorld); puff(p, e.x * w, e.y * w, e.z * w, 0.55, 0.42, 0.85); } }
  }
  const spot = (car, x, y, z) => v3.set(x, y, z).applyMatrix4(car.g.matrixWorld);
  return {
    // 차 한 대가 한 장면 움직인 뒤 (car.g를 놓은 다음). v = 빠르기 · turn = 앞바퀴 꺾인 각 · go = 시동이 켜져 있나
    car(car, dt, v, turn, go = true) {
      car.live(dt, v); if (!car.lk || car.alpha < 0.6) return; if (!marks) build();
      const A = car.anchors, S = Math.abs(v); let m = memo.get(car); if (!m) memo.set(car, (m = { d: 0, w: 0, h: 0, v: 0 }));
      jumpFx(car, m, dt); const fly = car.airT >= JUMP.dip; // 떠 있는 동안은 바퀴 자국·바퀴 연기 없음
      const acc = (S - m.v) / Math.max(dt, 1e-3); m.v = S;
      if (car.lv >= 4 && S > 1.2 && !fly) { m.d += S * dt; if (m.d > STEP * 4) m.d = STEP; while (m.d >= STEP) { m.d -= STEP; hue++; for (const sd of [-1, 1]) { const p = spot(car, sd * A.wheelX, 0.05, A.axle); e3.set(car.g.rotation.x, car.g.rotation.y, 0); marks.put({ p: p.clone(), q: new THREE.Quaternion().setFromEuler(e3), c: HUES[(hue >> 2) % 4], t: 0, life: 1.7 }); } } }
      if (car.lv >= 7 && S > 0.5 && !fly && ((acc > 1.5 && S < 7) || Math.abs(turn) * S > 1.9)) { m.w += dt; while (m.w > 0.05) { m.w -= 0.05; const sd = Math.random() < 0.5 ? -1 : 1, p = spot(car, sd * (A.wheelX + 0.08), 0.28, A.axle + 0.45); puffs.put({ p: p.clone(), vx: (Math.random() - 0.5) * 0.9, vy: 0.5 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.9, k: 0.6, c: HUES[(Math.random() * 4) | 0], t: 0, life: 1, a: 0.75 }); } }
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
