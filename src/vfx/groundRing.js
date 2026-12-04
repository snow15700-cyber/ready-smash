// ✨ 탁구대에 누워 퍼지는 고리 + 바닥 빛 (docs/dev/vfx.md 3장 C).
// 지금 fx.js의 'ring'(카메라를 보고 서 있는 동그라미 그림)을 바꿀 것: 기타·마우스·뿅망치(fx.js), 소행성·미니 태양·알 깨짐(balls.js).
// - 고리 = createPolarRingGeometry + createGroundVortexMaterial (src/vfx, MIT), 바닥 빛 = 평면에 빛 그림.
// - 미리 몇 개만 만들어 돌려 씀(매번 새로 만들지 않음). 살아 있는 동안만 그림: 고리 1개 = 그리기 2번(고리 + 빛).
// - 잡음 그림은 처음 쓸 때 한 번만 작게(160×160) 만든다.
// 보기만 바뀜(판정·네트워크 상관없음).
import * as THREE from 'three';
import { createPolarRingGeometry } from './VfxGeometry.js';
import { createGroundVortexMaterial } from './VfxShaders.js';
import { createVfxNoiseAtlas } from './ProceduralVfxTextures.js';
import { easeOutExpo, pulseEnvelope } from './VfxTimeline.js';
import { fxTex } from '../fx.js';

let noise = null, ringGeo = null;
const white = new THREE.Color('#ffffff');

// 고리 모양 숫자 (vfx.html 비교 화면에서 고름)
export const GROUND_RING = { inner: 0.62, glow: 0.85, spin: 1.1, twist: 1.2, serration: 0.1, add: false }; // add = 빛처럼 더하기(밝은 배경에선 하얗게 날아감)

export function createGroundRings(scene, max = 6) {
  if (!noise) { noise = createVfxNoiseAtlas(160); ringGeo = createPolarRingGeometry(0, 1, 64, 4); }
  const pool = [];
  for (let i = 0; i < max; i++) {
    const mat = createGroundVortexMaterial(noise, {
      colorOuter: '#000000', colorMid: '#ffffff', colorInner: '#ffffff', colorHot: '#ffffff',
      innerFade: GROUND_RING.inner, outerFade: 0.97, serration: GROUND_RING.serration, swirlTwist: GROUND_RING.twist, spinSpeed: GROUND_RING.spin,
      radialSpeed: 0.3, noiseScaleU: 4, noiseScaleV: 1.2, hdrBoost: 1.0, additive: GROUND_RING.add,
    });
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2; // 탁구대 면과 깜빡이지 않게
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.visible = false; ring.renderOrder = 5; ring.frustumCulled = false;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fxTex('glow'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    glow.rotation.x = -Math.PI / 2; glow.visible = false; glow.renderOrder = 4;
    scene.add(ring, glow);
    pool.push({ ring, glow, mat, age: 9, life: 1, wait: 0, r: 0.1, alpha: 1, on: false });
  }
  let next = 0, alive = 0, time = 0, cnt = 0;
  return {
    // p = 바닥 자리 [x, y(탁구대 윗면/땅), z], color = 고리 색, r = 다 퍼졌을 때 반지름(m), life 초, wait 늦게 시작(초), alpha 진하기
    // stand = 바닥에 눕지 않고 공이 나가는 쪽(z)을 보고 서기 (탁구채로 친 자리가 탁구대 밖 공중일 때) — 그땐 바닥 빛 없음
    spawn(p, { color = '#ffffff', r = 0.15, life = 0.45, wait = 0, alpha = 1, stand = false } = {}) {
      const s = pool.find((x) => !x.on) || pool[next++ % pool.length];
      s.on = true; s.age = -wait; s.life = life; s.r = r; s.alpha = alpha;
      const u = s.mat.uniforms, c = new THREE.Color(color);
      u.uColorOuter.value.copy(c).multiplyScalar(0.75);
      u.uColorMid.value.copy(c);
      u.uColorInner.value.copy(c).lerp(white, 0.45);
      u.uColorHot.value.copy(c).lerp(white, 0.8);
      u.uFades.value.x = GROUND_RING.inner;
      s.stand = stand;
      s.ring.position.set(p[0], p[1] + (stand ? 0 : 0.002), p[2]);
      s.ring.rotation.set(stand ? Math.PI / 2 : 0, 0, 0);
      s.ring.rotateY((++cnt * 2.39) % (Math.PI * 2)); // 고리마다 무늬가 다르게
      s.glow.position.set(p[0], p[1] + 0.0015, p[2]);
      s.glow.material.color.copy(c).lerp(white, 0.3);
      alive = 1;
    },
    update(dt) {
      time += dt;
      if (!alive) return;
      alive = 0;
      for (const s of pool) {
        if (!s.on) continue;
        alive++;
        s.age += dt;
        if (s.age < 0) continue;
        const k = s.age / s.life;
        if (k >= 1) { s.on = false; s.ring.visible = s.glow.visible = false; continue; }
        // 고리: 탁 퍼지고(빠르게) → 가장자리부터 잡음 무늬로 부서지며 사라짐
        s.ring.visible = true;
        s.ring.scale.setScalar(s.r * (0.15 + 0.85 * easeOutExpo(k)));
        const u = s.mat.uniforms;
        u.uTime.value = time;
        u.uDissolve.value = k * k * 0.9;
        u.uOpacity.value = s.alpha * Math.min(1, s.age / 0.03);
        // 바닥 빛: 맞는 순간 확 밝았다가 금방 빠짐 (대원칙 3: 빛이 바닥에 비치게)
        const ge = pulseEnvelope(s.age, 0, 0.025, 0.06, s.life * 0.8);
        s.glow.visible = !s.stand && ge > 0.01;
        s.glow.scale.setScalar(s.r * 2.2 * (0.6 + 0.4 * Math.min(1, k * 3)));
        s.glow.material.opacity = ge * GROUND_RING.glow * s.alpha;
      }
    },
    clear() { for (const s of pool) { s.on = false; s.ring.visible = s.glow.visible = false; } },
  };
}
