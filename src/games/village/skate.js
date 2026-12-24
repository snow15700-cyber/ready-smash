// ⛸️ 얼음 호수 스케이트 (docs/dev/village.md 23장, 12/22 1단계 = 혼자 타기 + ✨ 날 자국)
//  얼음에 들어서면 저절로 스케이트 · 미끄러짐은 속도(v)를 가진 몸으로 계산 (걷기는 그대로 '가는 쪽 = 그 자리')
//  날 자국은 그리는 사람 화면에서만 (보내는 소식 0건) · 한 덩어리(그리기 1번)
import * as THREE from 'three';
import { LAKE_R, LAKE_Y } from './map.js';

// 느낌 숫자 (시작값 — 사용자가 타 보고 고침)
export const SKATE = {
  max: 7, // 최고 m/초 (걷기 5)
  acc: 6.2, // 미는 힘 m/초² (0 → 최고 약 1.1초)
  glide: 0.9, // 손 떼면 줄어드는 빠르기 (이 초마다 1/e → 약 3초면 거의 멈춤)
  boost: 2.6, boostMax: 9, boostGap: 1, // Space 힘주기 (더하는 m/초 · 이때 최고 · 다시 쓰기까지 초)
  bounce: 0.45, // 벽·호수 끝에 닿으면 튕기는 비율
  edge: LAKE_R - 0.35, // 이 안이 얼음 (몸 가운데 기준)
  slowK: 0.6, // ❄️ 눈에 맞아 느려진 동안의 최고 (s.slow = 남은 초, village.md 28장)
};
export const onIce = (x, z) => Math.hypot(x, z) < SKATE.edge;

// 한 프레임 미끄러지기. s = { v:[vx, vz], boostT } · dir = 미는 쪽 [x, z] 단위 | null · want = 이 빠르기까지만 (클릭 길 끝에서 멈추려고)
//  ok(x, z) = 걸을 수 있는 곳 (막힌 곳 판정 = 마을 걷기 규칙) → { x, z, out(얼음 밖으로 나감) }
export function skateStep(s, x, z, dir, want, dt, ok) {
  const v = s.v, top = s.slow > 0 ? SKATE.max * SKATE.slowK : SKATE.max;
  if (s.slow > 0) s.slow -= dt;
  if (dir) { // 미는 쪽으로 속도를 바꿈 (바꿀 수 있는 양 = 힘 × 시간 → 크게 돌아 나감)
    const sp = Math.min(top, want ?? top), tx = dir[0] * sp, tz = dir[1] * sp;
    let dx = tx - v[0], dz = tz - v[1];
    const L = Math.hypot(dx, dz), m = SKATE.acc * dt * (Math.hypot(...v) > SKATE.max ? 0.5 : 1); // 힘주기 뒤 빠를 땐 천천히 내려옴
    if (L > m) { dx *= m / L; dz *= m / L; }
    v[0] += dx; v[1] += dz;
  } else { const k = Math.exp(-dt / SKATE.glide); v[0] *= k; v[1] *= k; }
  if (Math.hypot(...v) < 0.12 && !dir) { v[0] = v[1] = 0; return { x, z, out: false }; }
  let nx = x + v[0] * dt, nz = z + v[1] * dt;
  // 호수 끝: 바깥으로 미는 중이면 나감(걷기로), 아니면 튕김
  const r = Math.hypot(nx, nz);
  if (r >= SKATE.edge) {
    const ux = nx / r, uz = nz / r;
    if (dir && dir[0] * ux + dir[1] * uz > 0.3 && ok(nx, nz)) return { x: nx, z: nz, out: true };
    const vr = v[0] * ux + v[1] * uz;
    if (vr > 0) { v[0] -= (1 + SKATE.bounce) * vr * ux; v[1] -= (1 + SKATE.bounce) * vr * uz; }
    nx = x + v[0] * dt; nz = z + v[1] * dt;
    if (Math.hypot(nx, nz) >= SKATE.edge) { nx = x; nz = z; }
  }
  if (!ok(nx, nz)) { // 조각·골대·펭귄: 막힌 쪽 속도만 뒤집음
    if (ok(nx, z)) { nz = z; v[1] *= -SKATE.bounce; } else if (ok(x, nz)) { nx = x; v[0] *= -SKATE.bounce; } else { nx = x; nz = z; v[0] *= -SKATE.bounce; v[1] *= -SKATE.bounce; }
  }
  return { x: nx, z: nz, out: false };
}
// 클릭한 길 따라 밀기: 꺾이는 점 근처면 다음 점으로 · 끝점 앞에서는 멈출 만큼만 (path는 지나간 점을 지움) → { dir, want }
export function skateSteer(path, x, z) {
  while (path.length) {
    const dx = path[0][0] - x, dz = path[0][1] - z, d = Math.hypot(dx, dz), last = path.length === 1;
    if (d < (last ? 0.35 : 0.9)) { path.shift(); continue; }
    return { dir: [dx / d, dz / d], want: last ? Math.sqrt(2 * 4.5 * Math.max(0, d - 0.25)) : null };
  }
  return { dir: null, want: null };
}
// Space 힘주기 (1초에 한 번) → true면 함
export function skateBoost(s, ax, az, now) {
  if (now - (s.boostT ?? -9) < SKATE.boostGap) return false;
  s.boostT = now; s.v[0] += ax * SKATE.boost; s.v[1] += az * SKATE.boost;
  const sp = Math.hypot(...s.v); if (sp > SKATE.boostMax) { s.v[0] *= SKATE.boostMax / sp; s.v[1] *= SKATE.boostMax / sp; }
  return true;
}

// 발밑 스케이트 날 (몸에 붙임 — 얼음 위에서만 보임). 모양·재질은 모두 같이 씀
const bladeGeo = (() => {
  const g = [], add = (geo, x, y, z) => g.push(geo.translate(x, y, z));
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.12, 0.11, 0.36), s * 0.11, 0.115, -0.05); add(new THREE.BoxGeometry(0.03, 0.06, 0.46), s * 0.11, 0.03, -0.05); }
  return g;
})();
const bootMat = new THREE.MeshLambertMaterial({ color: 0xd8483f }), steelMat = new THREE.MeshLambertMaterial({ color: 0xb8c4d0, emissive: 0x2a3440 });
export const LIFT = 0.07; // 날 높이만큼 몸을 올림
export function addBlades(group) {
  const b = new THREE.Group(); b.name = 'skate';
  bladeGeo.forEach((geo, i) => { const m = new THREE.Mesh(geo, i % 2 ? steelMat : bootMat); m.userData.keepOp = true; b.add(m); }); // keepOp = 모두가 같이 쓰는 재질이라 한 사람이 흐려져도 그대로
  b.visible = false; group.add(b);
  return b;
}

// ✨ 날 자국: 지나간 자리에 두 줄(S자로 살짝 흔들림) → 30초 동안 서서히 사라짐
const LIFE = 30, STEP = 0.22, N = 1400, W = 0.028; // 사는 초 · 몇 m마다 한 칸 · 칸 수 · 줄 굵기
export function createTrails(scene) {
  const pos = new Float32Array(N * 4 * 3), birth = new Float32Array(N * 4).fill(-999), idx = new Uint32Array(N * 6);
  for (let i = 0; i < N; i++) { const a = i * 4; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('birth', new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, LAKE_Y, 0), LAKE_R + 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { now: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute float birth; uniform float now; varying float a; void main(){ float t = now - birth; a = clamp(t * 6.0, 0.0, 1.0) * clamp(1.0 - t / ' + LIFE.toFixed(1) + ', 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float a; void main(){ if (a <= 0.0) discard; gl_FragColor = vec4(0.97, 0.99, 1.0, 0.62 * a); }',
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
  const who = new Map(); // 사람 → 마지막 칸 { x, z, l:[x, z], r:[x, z], d(지난 거리) }
  let at = 0, dirty = false;
  const Y = LAKE_Y + 0.03;
  function quad(a, b, ax, az, now) { // a → b 줄 하나 (굵기 W)
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, px = (-dz / L) * W, pz = (dx / L) * W, i = at * 12;
    pos.set([a[0] - px, Y, a[1] - pz, a[0] + px, Y, a[1] + pz, b[0] - px, Y, b[1] - pz, b[0] + px, Y, b[1] + pz], i);
    birth.fill(now, at * 4, at * 4 + 4); at = (at + 1) % N; dirty = true;
  }
  return {
    // 얼음 위에서 미끄러지는 사람마다 매 프레임: key · 자리 · 가는 쪽(yaw) · 걸음 단계(phase)
    put(key, x, z, head, phase, now) {
      const fx = -Math.sin(head), fz = -Math.cos(head), sx = -fz, sz = fx, w = Math.sin(phase) * 0.07; // 옆 방향 · S자 흔들림
      const L = [x + sx * (0.1 + w), z + sz * (0.1 + w)], R = [x - sx * (0.1 - w), z - sz * (0.1 - w)];
      const p = who.get(key);
      if (!p || Math.hypot(x - p.x, z - p.z) > 3) { who.set(key, { x, z, l: L, r: R, t: now }); return; } // 처음 · 순간이동
      p.t = now;
      if (Math.hypot(x - p.x, z - p.z) < STEP) return;
      quad(p.l, L, x, z, now); quad(p.r, R, x, z, now);
      p.x = x; p.z = z; p.l = L; p.r = R;
    },
    lift(key) { who.delete(key); }, // 얼음에서 나감·멈춤 → 다음에 새로 시작
    tick(now) {
      mat.uniforms.now.value = now;
      for (const [k, p] of who) if (now - p.t > 1) who.delete(k);
      if (dirty) { g.attributes.position.needsUpdate = true; g.attributes.birth.needsUpdate = true; dirty = false; }
    },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); },
  };
}
