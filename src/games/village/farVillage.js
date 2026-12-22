// 🔗 광장에서 멀리 보이는 겨울 마을 (docs/dev/village.md 25장 2단계 — 1번 '멀리' 확정 12/22, 끄기 ?farvill=0)
// 진짜 마을(build.js)을 광장 쪽에서 찍은 그림 두 장(낮·밤, scripts/village-far-pic.cjs)을 섬 너머 바다 끝에 한 장으로 띄움 
// + 섬에서 마을 문까지 이어지는 긴 돌다리(보기만, 섬 쪽은 차단기로 막힘 — 걷기는 섬 가장자리에서 원래 막힘)
import * as THREE from 'three';
import { dotTex } from '../../arena-kit.js';
import { SEA_Y, ISLAND } from '../../campusLayout.js';
import { HOME_OPEN } from '../home/rules.js';

const FAR = { x: -300, z: -8, w: 420 }; // 그림 자리·폭(m)
export const FAR_ON = HOME_OPEN && (typeof location === 'undefined' || new URLSearchParams(location.search).get('farvill') !== '0'); // 내 집이 닫혀 있으면(본 서비스) 마을도 안 보임
export const FAR_ROAD = { z: 2.4, half: 2.1 }; // 섬 서쪽 끝 다리 입구 (울타리를 트는 자리, campusIsland.js)
export const hidesHill = (x, z) => FAR_ON && x < -70 && z > -48; // 마을을 가리는 초록 언덕은 뺌

const HAZE = 'clamp(0.34 + 0.4 * (200.0 - fogFar) / 100.0, 0.34, 0.74)';
const SHORE = 0.2; // 그림에서 물가 높이(아래에서) → 광장 바다 끝에 맞춤

export function buildFarVillage() {
  const K = FAR, h = K.w / 5, L = new THREE.TextureLoader(), night = { value: 0 };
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
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ${HAZE} * (1.0 - 0.7 * fvLit));
      #endif`);
  };
  mt.customProgramCacheKey = () => 'farVillage';
  const o = new THREE.Mesh(new THREE.PlaneGeometry(K.w, h), mt); o.name = 'farVillage'; o.rotation.y = Math.PI / 2; o.position.set(K.x, SEA_Y + h * (0.5 - SHORE), K.z);
  o.renderOrder = -7; o.userData.noBake = true; o.userData.nightFx = (k) => { night.value = k; };
  return o;
}

// 🌉 섬 → 마을 문 돌다리 (한 덩어리 1번 + 등불 번짐 1번). 멀수록 그림의 길 폭에 맞춰 조금 넓어짐
export function buildFarBridge() {
  const g = new THREE.Group(); g.name = 'farBridge'; g.userData.dyn = true;
  const pos = [], col = [], dots = [], c = new THREE.Color(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const quad = (a, b, d, e, hex) => { c.set(hex); for (const p of [a, b, d, a, d, e]) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  const geo = (G, hex, x, y, z, ry = 0, rx = 0) => { const n = G.index ? G.toNonIndexed() : G, a = n.attributes.position; M.makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z); c.set(hex); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } };
  const box = (w, h, d, hex, x, y, z, ry, rx) => geo(new THREE.BoxGeometry(w, h, d), hex, x, y, z, ry, rx);
  const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const x0 = ISLAND.x0 + 0.5, x1 = FAR.x + 0.6, N = 56, P = [];
  for (let i = 0; i <= N; i++) { const t = Math.pow(i / N, 1.35); P.push([x0 + (x1 - x0) * t, 0.03 - 2.2 * ss(t * 4) + 1.3 * ss((t - 0.55) / 0.45), FAR_ROAD.z + (FAR.z - FAR_ROAD.z) * ss(t), 1 + 1.9 * t]); }
  let walked = 9;
  for (let i = 0; i < N; i++) {
    const [ax, ay, az, ak] = P[i], [bx, by, bz, bk] = P[i + 1];
    const A = (o, d = 0) => [ax, ay + d, az + o * ak], B = (o, d = 0) => [bx, by + d, bz + o * bk]; // o + = 남쪽(왼쪽)
    const flat = (o0, o1, d, hex) => quad(A(o0, d), A(o1, d), B(o1, d), B(o0, d), hex);
    flat(1.45, -1.45, 0, 0x6b7482); flat(2.05, 1.45, 0.06, 0xf0f4fb); flat(-1.45, -2.05, 0.06, 0xf0f4fb);
    for (const s of [1, -1]) { // 돌난간 안팎 + 눈
      const wall = (o, d0, d1, hex, out) => (out ? quad(A(o, d0), A(o, d1), B(o, d1), B(o, d0), hex) : quad(A(o, d0), B(o, d0), B(o, d1), A(o, d1), hex));
      wall(s * 2.05, 0, 0.72, 0xa39c98, s < 0); wall(s * 2.4, -0.9, 0.72, 0x948d8a, s > 0); flat(s > 0 ? 2.46 : -1.99, s > 0 ? 1.99 : -2.46, 0.78, 0xffffff);
    }
    if (i % 2 === 0 && i < 26) flat(0.07, -0.07, 0.03, 0xf3efe2);
    walked += Math.hypot(bx - ax, bz - az);
    if (walked > 13 + i * 0.25 && i > 0 && i < N - 1) { walked = 0; // 교각 + 등
      const hh = ay - SEA_Y + 1.5; box(1.5, hh, 4.4 * ak, 0x857f7e, ax, ay - 0.5 - hh / 2, az); box(2.1, 0.4, 5 * ak, 0x968f8c, ax, ay - 1, az);
      for (const s of [1, -1]) { const z = az + s * 2.22 * ak; box(0.13 * ak, 2.1, 0.13 * ak, 0x3a4350, ax, ay + 1.75, z); geo(new THREE.OctahedronGeometry(0.24 * ak), 0xffdca0, ax, ay + 2.95, z); dots.push([ax, ay + 2.95, z, 2.4]); }
    }
  }
  { // 🚧 섬 쪽 입구: 돌기둥 둘 + 내려진 차단기 + 들어갈 수 없음 그림판
    const x = ISLAND.x0 + 0.35, z = FAR_ROAD.z, H = FAR_ROAD.half;
    for (const s of [1, -1]) { box(0.62, 1.35, 0.62, 0xa39c98, x, 0.67, z + s * (H + 0.32)); box(0.8, 0.16, 0.8, 0xffffff, x, 1.42, z + s * (H + 0.32)); }
    const n = 9, L = H * 2 - 0.04; for (let i = 0; i < n; i++) box(0.12, 0.2, L / n, i % 2 ? 0xf7f4ee : 0xd8342c, x + 0.08, 0.98, z - L / 2 + (L / n) * (i + 0.5));
    box(0.14, 0.05, L, 0xffffff, x + 0.08, 1.1, z); box(0.08, 0.09, L, 0x6e4a2b, x + 0.08, 0.5, z);
    const disc = (r, hex, dx) => geo(new THREE.CircleGeometry(r, 24), hex, x + 0.16 + dx, 0.98, z, Math.PI / 2); disc(0.42, 0xffffff, 0); disc(0.37, 0xd8342c, 0.012); box(0.012, 0.13, 0.48, 0xffffff, x + 0.19, 0.98, z);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.computeVertexNormals();
  const mt = new THREE.MeshLambertMaterial({ vertexColors: true }); mt.userData.ao = true;
  mt.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(smoothstep(fogNear * 0.5, fogFar, vFogDepth), ${HAZE} + 0.12));
  #endif`); };
  mt.customProgramCacheKey = () => 'farBridge';
  const body = new THREE.Mesh(G, mt); body.userData.noBake = true; g.add(body);
  const HG = new THREE.BufferGeometry(); HG.setAttribute('position', new THREE.Float32BufferAttribute(dots.flatMap((d) => d.slice(0, 3)), 3)); HG.setAttribute('sz', new THREE.Float32BufferAttribute(dots.map((d) => d[3]), 1));
  const HM = new THREE.PointsMaterial({ map: dotTex(), color: 0xffb45e, size: 1, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  HM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size;\nattribute float sz;').replace('gl_PointSize = size;', 'gl_PointSize = size * sz;'); };
  const halo = new THREE.Points(HG, HM); halo.visible = false; halo.userData.noBake = true; halo.userData.nightFx = (k) => { HM.opacity = 0.45 * k; halo.visible = k > 0.02; }; g.add(halo);
  return g;
}
