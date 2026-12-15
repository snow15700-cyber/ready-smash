// 광장 떠다니는 입자 1단계: 먼지 (plaza.md 9장 '떠다니는 입자', 사용자 확정 11/29)
// 참고: 탁구장 배경 '퇴근길'의 노을빛 먼지(arena-evening.js makeDrift — 점 120개, 더하기 섞기, 2.5픽셀)
//  · 낮 먼지: 카메라가 보는 곳 둘레 상자(12m × 12m × 높이 0.3~4.5m)에만 점 200개. 상자를 카메라에 맞춰 감싸 돌려서 끊기지 않음.
//    색 = 지금 햇빛 색 + 따뜻한 금빛 조금(아침 옅은 금빛 · 오후·일몰 금빛·주황 · 저녁 분홍빛). 양은 시간대 값 du × 날씨
//  · 밤 빛 점: 가로등 전구 둘레에만 하나에 14개씩, 날벌레·꽃가루처럼 맴돌며 깜빡임. 양은 시간대 값 bu × 불빛 정도
//  · 비·눈엔 끔, 흐리면 조금. 그리기 2번(낮 1 + 밤 1, 안 보일 땐 0), 네트워크 0, 보기만 다름.
import * as THREE from 'three';
import { pxRatio } from './plazaLook.js';
import { dotTex, seeded } from './arena-kit.js';

const N = 200, B = 6, Y0 = 0.3, Y1 = 4.5, YH = Y1 - Y0; // 낮 먼지 수 · 상자 반 너비(m) · 높이
const PER_LAMP = 14; // 가로등 하나에 빛 점
const WARM = new THREE.Color('#ffc890');
// 날씨별 양 (사용자 확정: 흐림 조금, 비·눈 끔)
export const DUST_WX = { clear: 1, cloudy: 0.4, rain: 0, snow: 0 };

function makeDayPoints(n, px, rnd, uTime, uCenter) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const ph = new Float32Array(n * 4);
  for (let i = 0; i < ph.length; i++) ph[i] = rnd();
  g.setAttribute('aPh', new THREE.BufferAttribute(ph, 4));
  const m = new THREE.PointsMaterial({ size: px * pxRatio(), sizeAttenuation: false, map: dotTex(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uCenter = uCenter;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aPh;\nuniform float uTime;\nuniform vec2 uCenter;\nvarying float vTw;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float a = aPh.x, b = aPh.y, h = aPh.z, s = aPh.w;
        float bx = a * ${(2 * B).toFixed(1)} + uTime * 0.12 + sin(uTime * 0.5 + s * 6.28) * 0.35;
        float bz = b * ${(2 * B).toFixed(1)} + uTime * 0.05 + cos(uTime * 0.4 + s * 6.28) * 0.3;
        transformed.x = mod(bx - uCenter.x + ${B.toFixed(1)}, ${(2 * B).toFixed(1)}) - ${B.toFixed(1)} + uCenter.x;
        transformed.z = mod(bz - uCenter.y + ${B.toFixed(1)}, ${(2 * B).toFixed(1)}) - ${B.toFixed(1)} + uCenter.y;
        transformed.y = ${Y0.toFixed(2)} + mod(h * ${YH.toFixed(2)} - uTime * 0.04 * (0.6 + s), ${YH.toFixed(2)});
        vTw = 0.45 + 0.55 * max(0.0, sin(uTime * (0.6 + s) + a * 20.0));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTw;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTw;');
  };
  m.customProgramCacheKey = () => 'plazaDustDayGpu';
  const o = new THREE.Points(g, m);
  o.frustumCulled = false; o.visible = false; o.userData.noFocus = true; o.renderOrder = 3;
  return { o, g };
}

function makeBugPoints(n, px, rnd, uTime) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const ph = new Float32Array(n * 4), dir = new Float32Array(n);
  for (let i = 0; i < ph.length; i++) ph[i] = rnd();
  for (let i = 0; i < n; i++) dir[i] = i % 2 ? 1 : -1;
  g.setAttribute('aPh', new THREE.BufferAttribute(ph, 4));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 1));
  const m = new THREE.PointsMaterial({ size: px * pxRatio(), sizeAttenuation: false, map: dotTex(), color: '#ffd88c', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aPh;\nattribute float aDir;\nuniform float uTime;\nvarying float vTw;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float a = aPh.x, b = aPh.y, h = aPh.z, s = aPh.w;
        float r = 0.3 + b * 1.2 + sin(uTime * (0.7 + s) + a * 9.0) * 0.25;
        float ang = a * 6.28 + uTime * (0.25 + s * 0.6) * aDir;
        transformed.x = position.x + cos(ang) * r + sin(uTime * 9.0 + a * 40.0) * 0.03;
        transformed.y = position.y - 0.2 - h * 1.6 + sin(uTime * (0.9 + s) + b * 7.0) * 0.35;
        transformed.z = position.z + sin(ang) * r + cos(uTime * 8.0 + b * 40.0) * 0.03;
        vTw = 0.35 + 0.65 * max(0.0, sin(uTime * (1.5 + s * 2.0) + h * 30.0));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTw;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTw;');
  };
  m.customProgramCacheKey = () => 'plazaDustBugGpu';
  const o = new THREE.Points(g, m);
  o.frustumCulled = false; o.visible = false; o.userData.noFocus = true; o.renderOrder = 3;
  return { o, g, max: n };
}

// plaza: arena-plaza.js 의 광장 (plaza.lamps = 가로등 전구 자리, relink 때 모음)
export function createPlazaDust(plaza) {
  const rnd = seeded(29);
  const uTime = { value: 0 }, uCenter = { value: new THREE.Vector2() };
  const day = makeDayPoints(N, 2.5, rnd, uTime, uCenter), bug = makeBugPoints(PER_LAMP * 40, 3, rnd, uTime);
  const root = new THREE.Group(); root.name = 'plaza-dust';
  root.add(day.o, bug.o);
  const c = new THREE.Color(), fwd = new THREE.Vector3();
  let dayA = 0, bugA = 0, lampSrc = null, nb = 0;
  // 가로등 전구 자리 (광장 root 기준). 소품 모델이 늦게 와서 relink 될 때만 한 번 버퍼에 채움
  const syncLamps = () => {
    if (plaza.lamps === lampSrc) return nb;
    lampSrc = plaza.lamps; plaza.root.updateMatrixWorld(true);
    const list = (lampSrc || []).map((h) => plaza.root.worldToLocal(h.getWorldPosition(new THREE.Vector3())));
    nb = Math.min(list.length * PER_LAMP, bug.max);
    const p = bug.g.attributes.position.array;
    for (let i = 0; i < nb; i++) {
      const L0 = list[(i / PER_LAMP) | 0];
      p[i * 3] = L0.x; p[i * 3 + 1] = L0.y; p[i * 3 + 2] = L0.z;
    }
    bug.g.attributes.position.needsUpdate = true;
    bug.g.setDrawRange(0, nb);
    return nb;
  };

  // L: 지금 섞인 시간대 값(du 낮 먼지 · bu 밤 빛 점 · sc 햇빛 색), wxK: 날씨 양(0~1), glowK: 불빛 정도
  function update(t, dt, cam, L, wxK, glowK) {
    const k = 1 - Math.exp(-dt * 0.8); // 바뀔 때 천천히
    dayA += ((L.du || 0) * wxK - dayA) * k;
    bugA += ((L.bu || 0) * glowK * Math.min(1, wxK * 2.5) - bugA) * k;
    uTime.value = t;

    // ── 낮 먼지: 카메라 앞 5m 둘레 상자
    day.o.visible = dayA > 0.02;
    if (day.o.visible) {
      c.set(L.sc); const mx = Math.max(c.r, c.g, c.b) || 1; c.multiplyScalar(1 / mx).lerp(WARM, 0.4);
      day.o.material.color.copy(c);
      day.o.material.opacity = 0.7 * Math.min(1, dayA);
      cam.getWorldDirection(fwd);
      uCenter.value.set(cam.position.x + fwd.x * 5, cam.position.z + fwd.z * 5);
    }

    // ── 밤 빛 점: 가로등 전구 둘레만
    const count = syncLamps();
    bug.o.visible = bugA > 0.02 && count > 0;
    if (bug.o.visible) {
      bug.o.material.opacity = 0.9 * Math.min(1, bugA);
    }
  }
  return { root, update, get amount() { return { day: dayA, bug: bugA }; } };
}
