// ✨ 공 꼬리: 매끈한 하얀 리본 (docs/dev/vfx.md 3장 A). 지금의 하얀 공 7개(scene.js)를 바꿀 것.
// - '몇 화면 전'이 아니라 '몇 초 전 위치'로 그린다(모니터 화면 수가 달라도 꼬리 길이가 같게) — 지금 꼬리와 같은 방식.
// - 띠 하나 = 그리기 1번. 매 프레임 새 물건을 만들지 않는다(배열 미리 만들어 두고 숫자만 바꿈).
// - 공을 덮지 않게: 카메라와 공 사이에 있으면서 화면에서 공과 겹치는 부분은 투명하게(지금 꼬리의 hideTrailOverBall과 같은 생각).
// 보기만 바뀜(판정·네트워크 상관없음).
import * as THREE from 'three';

// len 꼬리 길이(초, 지금 = 공 7개 × 2/60초 ≈ 0.23), w 공 쪽 굵기(m, 지금 맨 앞 공 지름 0.048), alpha 공 쪽 진하기(지금 맨 앞 공 0.28)
export const RIBBON = { len: 0.22, n: 24, w: 0.05, tail: 0.15, alpha: 0.5, ballR: 0.028 };

export function createBallRibbon(scene, o = {}) {
  const C = { ...RIBBON, ...o };
  const N = C.n;
  const pos = new Float32Array(N * 2 * 3);
  const al = new Float32Array(N * 2);
  const vs = new Float32Array(N * 2);
  const idx = [];
  for (let i = 0; i < N; i++) {
    vs[i * 2] = 0; vs[i * 2 + 1] = 1;
    if (i < N - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  const pA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aA = new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pA);
  g.setAttribute('alpha', aA);
  g.setAttribute('side', new THREE.BufferAttribute(vs, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(o.color || '#ffffff') } },
    vertexShader: 'attribute float alpha; attribute float side; varying float vA; varying float vS; void main(){ vA = alpha; vS = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // 가로 단면: 가운데 진하고 가장자리 부드럽게 (딱딱한 띠가 아니라 빛 줄기처럼)
    fragmentShader: 'uniform vec3 uColor; varying float vA; varying float vS; void main(){ float c = 1.0 - abs(vS * 2.0 - 1.0); float a = vA * smoothstep(0.0, 0.55, c); if (a < 0.004) discard; gl_FragColor = vec4(uColor, a); }',
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  mesh.userData.noFocus = true;
  scene.add(mesh);

  const hist = []; // [x, y, z, 초] 새것이 앞
  const P = Array.from({ length: N }, () => new THREE.Vector3());
  const tg = new THREE.Vector3(), toC = new THREE.Vector3(), sd = new THREE.Vector3(), tb = new THREE.Vector3(), tp = new THREE.Vector3();
  let n = 0; // 이번에 쓴 점 수
  function sample(age, now, out) { // age초 전 공 자리 (기록 사이를 이어 붙임). 기록이 모자라면 false
    const t = now - age;
    for (let j = 0; j < hist.length - 1; j++) {
      const a = hist[j], b = hist[j + 1];
      if (b[3] <= t) {
        const k = a[3] - b[3] > 1e-6 ? (a[3] - t) / (a[3] - b[3]) : 0;
        out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
        return true;
      }
    }
    return false;
  }
  return {
    mesh,
    clear() { hist.length = 0; mesh.visible = false; },
    // p = 공 자리 [x,y,z], visible = 공이 보이나, camPos = 카메라 자리(Vector3), now = 초
    update(p, visible, camPos, now) {
      if (!visible) { hist.length = 0; mesh.visible = false; return; }
      hist.unshift([p[0], p[1], p[2], now]);
      while (hist.length > 2 && now - hist[hist.length - 2][3] > C.len) hist.pop();
      if (hist.length > 160) hist.length = 160;
      // 점 N개를 '나이' 순서로
      n = 0;
      for (let i = 0; i < N; i++) {
        if (!sample((C.len * i) / (N - 1), now, P[i])) break;
        n++;
      }
      // 멈춰 있으면(공이 안 움직임) 안 그림
      if (n < 3 || P[0].distanceToSquared(P[n - 1]) < 1e-6) { mesh.visible = false; return; }
      for (let i = n; i < N; i++) P[i].copy(P[n - 1]);
      tb.set(p[0], p[1], p[2]).sub(camPos);
      const dB = tb.length(); tb.divideScalar(dB);
      let s = 0;
      for (let i = 0; i < N; i++) {
        const q = P[i];
        if (i > 0) s += q.distanceTo(P[i - 1]);
        tg.subVectors(P[Math.max(i - 1, 0)], P[Math.min(i + 1, N - 1)]);
        if (tg.lengthSq() < 1e-10) tg.set(0, 1, 0); else tg.normalize();
        toC.subVectors(camPos, q).normalize();
        sd.crossVectors(tg, toC);
        if (sd.lengthSq() < 1e-10) sd.set(1, 0, 0); else sd.normalize();
        const u = i / (N - 1); // 0 = 공 쪽, 1 = 꼬리 끝
        const hw = C.w * 0.5 * (1 - u * (1 - C.tail));
        // 공을 덮는 부분은 투명하게 (카메라와 공 사이 + 화면에서 공과 겹침)
        tp.copy(q).sub(camPos);
        const dT = tp.length();
        let cover = 1;
        if (dT < dB) {
          const ang = Math.acos(Math.min(1, tb.dot(tp) / dT));
          const lim = (C.ballR / dB + hw / dT) * 1.15;
          cover = Math.min(1, Math.max(0, (ang - lim) / (lim * 0.6)));
        }
        const head = Math.min(1, s / 0.03); // 공 바로 뒤는 살짝 옅게 시작
        const a = i < n ? C.alpha * Math.pow(1 - u, 1.4) * head * cover : 0;
        const k = i * 6;
        pos[k] = q.x - sd.x * hw; pos[k + 1] = q.y - sd.y * hw; pos[k + 2] = q.z - sd.z * hw;
        pos[k + 3] = q.x + sd.x * hw; pos[k + 4] = q.y + sd.y * hw; pos[k + 5] = q.z + sd.z * hw;
        al[i * 2] = al[i * 2 + 1] = a;
      }
      pA.needsUpdate = true; aA.needsUpdate = true;
      mesh.visible = true;
    },
    hide() { mesh.visible = false; },
    dispose() { scene.remove(mesh); g.dispose(); mat.dispose(); },
  };
}
