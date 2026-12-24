// 🏠✨ 광장에서 보이는 먼 마을에 접속한 사람 집 불빛 (docs/dev/village.md 27장, 끄고 비교 ?farlit=0)
// 그림 한 장(farVillage.js) 위에 점 한 덩어리(그리기 1번). 자리 = 그림을 찍은 카메라로 땅 22칸을 그림 위에 옮긴 곳 · 움직임(은은한 흔들림)은 그래픽 카드가 계산
// 누가 켜지나는 plazaHome.js가 정함 (받은 광장 명단만 봄 = 보내는 것 없음) → farLights.set([땅 번호])
import * as THREE from 'three';
import { dotTex } from '../../arena-kit.js';
import { LOTS } from './map.js';

export const FAR_PIC = [2560, 512]; // 그림 크기
// 그림을 찍은 카메라 (scripts/village-far-pic.cjs도 이것을 씀) — 가까운 면 128m = 광장 쪽 다리는 잘림(광장에선 farVillage.js 다리로 이음)
export function farCam() {
  const c = new THREE.PerspectiveCamera(21.5, FAR_PIC[0] / FAR_PIC[1], 128, 900);
  c.position.set(0, 36, 236); c.lookAt(0, 9, -40); c.updateMatrixWorld(); return c;
}
const ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('farlit') !== '0';
const FADE = 1.6, SIZE = 17; // 켜지고 꺼지는 시간(초) · 번짐 지름(m)

export const farLights = { want: new Set(), set(ids) { this.want = new Set(ids); } };

export function buildFarLights(w, h, night, haze) {
  if (!ON) return null;
  const cam = farCam(), v = new THREE.Vector3(), n = LOTS.length, pos = new Float32Array(n * 3), ph = new Float32Array(n), lit = new Float32Array(n);
  LOTS.forEach((l, i) => { // 집 앞 큰 창쯤 (오른쪽은 차고)
    const c = Math.cos(l.rot), s = Math.sin(l.rot); v.set(l.x - s * 4 - c * 2.5, l.y + 2.4, l.z - c * 4 + s * 2.5).project(cam);
    pos.set([v.x * w / 2, v.y * h / 2, 0.6], i * 3); ph[i] = (i * 2.399) % 6.283;
  });
  const g = new THREE.BufferGeometry(), aLit = new THREE.BufferAttribute(lit, 1); aLit.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1)); g.setAttribute('lit', aLit);
  const time = { value: 0 }, mt = new THREE.PointsMaterial({ map: dotTex(), color: 0xff9130, size: SIZE, transparent: true, depthWrite: false, toneMapped: false }); // 색 보정에서 뺌 = 주황빛 그대로
  mt.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { flT: time, flN: night });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ph;\nattribute float lit;\nuniform float flT;\nuniform float flN;\nvarying float vLit;')
      .replace('gl_PointSize = size;', `vLit = lit * (0.84 + 0.16 * sin(flT * 1.7 + ph) * sin(flT * 0.63 + ph * 2.0)); // 은은하게
        gl_PointSize = size * lit * mix(0.5, 1.0, flN) * projectionMatrix[1][1]; // 화면 각도까지 맞춘 진짜 크기(m)`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float flN;\nvarying float vLit;')
      .replace('#include <map_particle_fragment>', `float flD = 2.0 * length(gl_PointCoord - 0.5), flC = 1.0 - smoothstep(0.06, 0.24, flD); // 밝은 창 + 둘레 번짐
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.88, 0.58), flC);
        diffuseColor.a = vLit * max(flC, pow(max(0.0, 1.0 - flD), 1.25) * mix(0.55, 0.85, flN)) * mix(0.8, 1.0, flN);`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        gl_FragColor.a *= 1.0 - 0.6 * (${haze}); // 비·눈 오는 날은 옅게
      #endif`);
  };
  mt.customProgramCacheKey = () => 'farLights' + haze;
  const o = new THREE.Points(g, mt); o.name = 'farLights'; o.renderOrder = -6; o.visible = false; o.frustumCulled = false;
  let was = null;
  o.userData.tick = (t) => {
    time.value = t % 1000; const dt = was == null ? 0 : Math.min(0.1, Math.max(0, t - was)); was = t;
    let any = false, ch = false;
    for (let i = 0; i < n; i++) { const to = farLights.want.has(LOTS[i].id) ? 1 : 0; if (lit[i] !== to) { lit[i] = to > lit[i] ? Math.min(1, lit[i] + dt / FADE) : Math.max(0, lit[i] - dt / FADE); ch = true; } if (lit[i] > 0) any = true; }
    if (ch) aLit.needsUpdate = true; o.visible = any;
  };
  return o;
}
