// 🔗 광장에서 멀리 보이는 겨울 마을 (docs/dev/village.md 25장 2단계 — 시안, 주소에 ?farvill=1|2 일 때만)
// 진짜 마을(build.js)을 광장 쪽에서 찍은 그림 두 장(낮·밤, scripts/village-far-pic.cjs)을 섬 너머 바다 끝에 한 장으로 띄움 → 그리기 1번·삼각형 2개
import * as THREE from 'three';
import { SEA_Y } from '../../campusLayout.js';

const KINDS = { 1: { x: -300, w: 420 }, 2: { x: -300, w: 300 } }; // 1 = 멀리 · 2 = 더 멀리 (그림 폭 m)
const pick = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('farvill') || '';
export const FAR_KIND = KINDS[pick] ? pick : '';
export const hidesHill = (x, z) => !!FAR_KIND && x < -70 && z > -48; // 마을을 가리는 초록 언덕은 뺌

const SHORE = 0.2; // 그림에서 물가 높이(아래에서) → 광장 바다 끝에 맞춤

export function buildFarVillage() {
  const K = KINDS[FAR_KIND], h = K.w / 5, L = new THREE.TextureLoader(), night = { value: 0 };
  const tex = (n) => { const t = L.load(`/plaza-village/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const nightMap = { value: tex('night') };
  const mt = new THREE.MeshBasicMaterial({ map: tex('day'), transparent: true, depthWrite: false });
  mt.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fvNight: night, fvMap: nightMap });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float fvNight;\nuniform sampler2D fvMap;')
      .replace('#include <map_fragment>', `vec4 fvD = texture2D(map, vMapUv), fvN = texture2D(fvMap, vMapUv);
        diffuseColor = mix(fvD, fvN, fvNight);
        diffuseColor.a *= smoothstep(0.0, 0.22, min(vMapUv.x, 1.0 - vMapUv.x) - 0.16 * vMapUv.y) * smoothstep(${(SHORE - 0.02).toFixed(2)}, ${(SHORE + 0.13).toFixed(2)}, vMapUv.y); // 양옆·물가는 물안개로 스며듦
        diffuseColor.rgb *= 1.0 - 0.4 * fvNight * (1.0 - smoothstep(0.15, 0.4, diffuseColor.r));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.35, 0.98, 0.58), fvNight * smoothstep(0.2, 0.45, diffuseColor.r)); // 불빛은 따뜻하게`)
      // 안개색에 옅게 물들임(비·눈처럼 안개가 가까우면 더). 밝은 창·등은 덜 먹음
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        float fvLit = fvNight * smoothstep(0.15, 0.4, diffuseColor.r);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(0.34 + 0.4 * (200.0 - fogFar) / 100.0, 0.34, 0.74) * (1.0 - 0.7 * fvLit));
      #endif`);
  };
  mt.customProgramCacheKey = () => 'farVillage';
  const o = new THREE.Mesh(new THREE.PlaneGeometry(K.w, h), mt); o.name = 'farVillage'; o.rotation.y = Math.PI / 2; o.position.set(K.x, SEA_Y + h * (0.5 - SHORE), -8);
  o.renderOrder = -7; o.userData.noBake = true; o.userData.nightFx = (k) => { night.value = k; };
  return o;
}
