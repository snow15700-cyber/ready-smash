// 광장 떠다니는 입자 1단계: 먼지 (plaza.md 9장 '떠다니는 입자', 사용자 확정 11/29)
// 참고: 탁구장 배경 '퇴근길'의 노을빛 먼지(arena-evening.js makeDrift — 점 120개, 더하기 섞기, 2.5픽셀)
//  · 낮 먼지: 카메라가 보는 곳 둘레 상자(12m × 12m × 높이 0.3~4.5m)에만 점 200개. 상자를 카메라에 맞춰 감싸 돌려서 끊기지 않음.
//    색 = 지금 햇빛 색 + 따뜻한 금빛 조금(아침 옅은 금빛 · 오후·일몰 금빛·주황 · 저녁 분홍빛). 양은 시간대 값 du × 날씨
//  · 밤 빛 점: 가로등 전구 둘레에만 하나에 14개씩, 날벌레·꽃가루처럼 맴돌며 깜빡임. 양은 시간대 값 bu × 불빛 정도
//  · 비·눈엔 끔, 흐리면 조금. 그리기 2번(낮 1 + 밤 1, 안 보일 땐 0), 네트워크 0, 보기만 다름.
import * as THREE from 'three';
import { pxRatio } from './plazaLook.js';
import { dotTex, seeded } from './arena-kit.js';

const N = 200, B = 6, Y0 = 0.3, Y1 = 4.5; // 낮 먼지 수 · 상자 반 너비(m) · 높이
const PER_LAMP = 14; // 가로등 하나에 빛 점
const WARM = new THREE.Color('#ffc890');
// 날씨별 양 (사용자 확정: 흐림 조금, 비·눈 끔)
export const DUST_WX = { clear: 1, cloudy: 0.4, rain: 0, snow: 0 };

function points(n, px, rnd) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const col = new Float32Array(n * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: px * pxRatio(), sizeAttenuation: false, map: dotTex(), vertexColors: true, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false; o.visible = false; o.userData.noFocus = true; o.renderOrder = 3;
  const ph = new Float32Array(n * 4);
  for (let i = 0; i < ph.length; i++) ph[i] = rnd();
  return { o, g, ph };
}

// plaza: arena-plaza.js 의 광장 (plaza.lamps = 가로등 전구 자리, relink 때 모음)
export function createPlazaDust(plaza) {
  const rnd = seeded(29);
  const day = points(N, 2.5, rnd), bug = points(PER_LAMP * 40, 3, rnd);
  const root = new THREE.Group(); root.name = 'plaza-dust';
  root.add(day.o, bug.o);
  const c = new THREE.Color(), fwd = new THREE.Vector3();
  let dayA = 0, bugA = 0, lampSrc = null, lampList = [];
  // 가로등 전구 자리 (광장 root 기준). 소품 모델이 늦게 와서 relink 되면 다시 셈
  const lampPos = () => {
    if (plaza.lamps === lampSrc) return lampList;
    lampSrc = plaza.lamps; plaza.root.updateMatrixWorld(true);
    lampList = (lampSrc || []).map((h) => plaza.root.worldToLocal(h.getWorldPosition(new THREE.Vector3())));
    return lampList;
  };

  // L: 지금 섞인 시간대 값(du 낮 먼지 · bu 밤 빛 점 · sc 햇빛 색), wxK: 날씨 양(0~1), glowK: 불빛 정도
  function update(t, dt, cam, L, wxK, glowK) {
    const k = 1 - Math.exp(-dt * 0.8); // 바뀔 때 천천히
    dayA += ((L.du || 0) * wxK - dayA) * k;
    bugA += ((L.bu || 0) * glowK * Math.min(1, wxK * 2.5) - bugA) * k;

    // ── 낮 먼지: 카메라 앞 5m 둘레 상자
    day.o.visible = dayA > 0.02;
    if (day.o.visible) {
      c.set(L.sc); const mx = Math.max(c.r, c.g, c.b) || 1; c.multiplyScalar(1 / mx).lerp(WARM, 0.4);
      day.o.material.color.copy(c);
      day.o.material.opacity = 0.7 * Math.min(1, dayA);
      cam.getWorldDirection(fwd);
      const cx = cam.position.x + fwd.x * 5, cz = cam.position.z + fwd.z * 5;
      const p = day.g.attributes.position.array, col = day.g.attributes.color.array, ph = day.ph;
      for (let i = 0; i < N; i++) {
        const a = ph[i * 4], b = ph[i * 4 + 1], h = ph[i * 4 + 2], s = ph[i * 4 + 3];
        // 바람에 아주 천천히 흘러가며 흔들림 (퇴근길: 떨어짐 0.05 · 흔들림 0.12 m/s)
        const bx = a * 2 * B + t * 0.12 + Math.sin(t * 0.5 + s * 6.28) * 0.35;
        const bz = b * 2 * B + t * 0.05 + Math.cos(t * 0.4 + s * 6.28) * 0.3;
        p[i * 3] = ((bx - cx) % (2 * B) + 3 * B) % (2 * B) - B + cx;
        p[i * 3 + 2] = ((bz - cz) % (2 * B) + 3 * B) % (2 * B) - B + cz;
        p[i * 3 + 1] = Y0 + (((h * (Y1 - Y0) - t * 0.04 * (0.6 + s)) % (Y1 - Y0)) + (Y1 - Y0)) % (Y1 - Y0);
        // 빛을 받아 반짝 — 점마다 밝기가 천천히 오르내림
        const tw = 0.45 + 0.55 * Math.max(0, Math.sin(t * (0.6 + s) + a * 20));
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = tw;
      }
      day.g.attributes.position.needsUpdate = true;
      day.g.attributes.color.needsUpdate = true;
    }

    // ── 밤 빛 점: 가로등 전구 둘레만
    const lamps = lampPos();
    const nb = Math.min(lamps.length * PER_LAMP, bug.ph.length / 4);
    bug.o.visible = bugA > 0.02 && nb > 0;
    if (bug.o.visible) {
      bug.o.material.color.set('#ffd88c');
      bug.o.material.opacity = 0.9 * Math.min(1, bugA);
      bug.g.setDrawRange(0, nb);
      const p = bug.g.attributes.position.array, col = bug.g.attributes.color.array, ph = bug.ph;
      for (let i = 0; i < nb; i++) {
        const L0 = lamps[(i / PER_LAMP) | 0];
        const a = ph[i * 4], b = ph[i * 4 + 1], h = ph[i * 4 + 2], s = ph[i * 4 + 3];
        // 전구 둘레를 느리게 맴돌고(반지름 0.3~1.5m), 위아래로 떠다니며, 가끔 파르르 떨림
        const r = 0.3 + b * 1.2 + Math.sin(t * (0.7 + s) + a * 9) * 0.25;
        const ang = a * 6.28 + t * (0.25 + s * 0.6) * (i % 2 ? 1 : -1);
        p[i * 3] = L0.x + Math.cos(ang) * r + Math.sin(t * 9 + a * 40) * 0.03;
        p[i * 3 + 1] = L0.y - 0.2 - h * 1.6 + Math.sin(t * (0.9 + s) + b * 7) * 0.35;
        p[i * 3 + 2] = L0.z + Math.sin(ang) * r + Math.cos(t * 8 + b * 40) * 0.03;
        const tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * (1.5 + s * 2) + h * 30));
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = tw;
      }
      bug.g.attributes.position.needsUpdate = true;
      bug.g.attributes.color.needsUpdate = true;
    }
  }
  return { root, update, get amount() { return { day: dayA, bug: bugA }; } };
}
