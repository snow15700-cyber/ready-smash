// 🎄 연말(크리스마스) 광장 장식 — 야간 줄전구(스트링 라이트) & 상시 가벼운 눈송이 (docs/dev/xmas.md 1단계)
// 노트북 저사양 원칙:
// - 실시간 PointLight/SpotLight 추가 금지 → 발광 재질(userData.glow = [0.25, 1.0]) + 단일 Points 빛 번짐만
// - 반복 전구는 InstancedMesh(색상별 3개) · 전선은 단일 LineSegments · 작은 장식 castShadow = false (userData.noCast)
// - 상시 눈송이는 460개(폭설 1,800개의 1/4) + liteGuard(lite.step) 연동해 느리면 절반 이하로 자동 축소
import * as THREE from 'three';
import { canvasTex, dotTex, seeded } from '../arena-kit.js';
import { FOUNTAIN } from '../campusLayout.js';
import { lite } from '../plazaLook.js';

let SOFT_TEX = null;
const softTex = () => (SOFT_TEX ||= canvasTex(32, 32, (g) => {
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,0.92)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.48)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
}));

// 분수/트리 둘레(FOUNTAIN = [0, 2]) 대각선 4개 기둥 — 4방향 돌길과 절대 겹치지 않는 자리
const FX = FOUNTAIN[0], FZ = FOUNTAIN[1], FR = 4.1;
const FOUNTAIN_POSTS = [
  [FX - FR, FZ - FR],
  [FX + FR, FZ - FR],
  [FX + FR, FZ + FR],
  [FX - FR, FZ + FR],
];

// 기본 줄전구 구간: [시작 [x,y,z], 끝 [x,y,z], 처짐(m)]
const DEFAULT_SPANS = [
  // 상점 골목 (뽑기방 ↔ 옷장 · 빵집)
  [[-16.2, 4.35, -8.5], [-10.0, 4.35, -8.2], 0.55],
  [[-16.2, 4.35, -5.2], [-10.0, 4.35, -5.0], 0.55],
  [[-16.2, 4.35, -1.8], [-10.0, 4.35, -2.0], 0.55],
  [[-16.2, 4.35, 1.4], [-10.0, 4.35, -2.0], 0.65],
  // 분수/트리 둘레 4면
  [[FOUNTAIN_POSTS[0][0], 3.9, FOUNTAIN_POSTS[0][1]], [FOUNTAIN_POSTS[1][0], 3.9, FOUNTAIN_POSTS[1][1]], 0.58],
  [[FOUNTAIN_POSTS[1][0], 3.9, FOUNTAIN_POSTS[1][1]], [FOUNTAIN_POSTS[2][0], 3.9, FOUNTAIN_POSTS[2][1]], 0.58],
  [[FOUNTAIN_POSTS[2][0], 3.9, FOUNTAIN_POSTS[2][1]], [FOUNTAIN_POSTS[3][0], 3.9, FOUNTAIN_POSTS[3][1]], 0.58],
  [[FOUNTAIN_POSTS[3][0], 3.9, FOUNTAIN_POSTS[3][1]], [FOUNTAIN_POSTS[0][0], 3.9, FOUNTAIN_POSTS[0][1]], 0.58],
  // 동쪽 쉼터(시계탑·푸드트럭) & 동쪽 가로등 사이
  [[22.3, 4.0, -6], [22.3, 4.0, 6], 0.85],
  [[22.3, 4.0, 6], [22.3, 4.0, 18], 0.85],
  [[22.3, 4.0, 18], [22.3, 4.0, 30], 0.85],
  [[15.2, 4.2, -5.2], [22.3, 4.0, -6], 0.65],
  [[15.2, 4.2, -5.2], [18.4, 3.85, 2.2], 0.65],
  [[18.4, 3.85, 2.2], [22.3, 4.0, 6], 0.55],
  // 서쪽 가로등 사이
  [[-22.3, 4.0, -6], [-22.3, 4.0, 6], 0.85],
  [[-22.3, 4.0, 6], [-22.3, 4.0, 18], 0.85],
];

// 사용자 확정 연말 팔레트(#EAE0CF 크림 골드 · #94B4C1 크림슨 · #0C2C55 포레스트 그린)에 맞춘 3색 전구
const BULB_PALETTE = [
  { color: 0xEAE0CF, emissive: 0xEAE0CF }, // 0: 샴페인 크림 골드
  { color: 0x94B4C1, emissive: 0xB8D4E0 }, // 1: 클래식 크림슨 레드 (밤에 또렷이 빛나게 발광만 살짝 밝게)
  { color: 0x0C2C55, emissive: 0xFAB95B }, // 2: 포레스트 그린
];
const BULB_PATTERN = [0, 0, 1, 0, 2]; // 크림·크림·레드·크림·그린 반복

function catenaryPoint(a, b, sag, t, out) {
  out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  );
  return out;
}

// ───── 야간 줄전구 (스트링 라이트) ─────
export function buildXmasLights(extraSpans = [], skip = null) { // skip(시작, 끝) = 뺄 구간 (건물이 들어선 자리)
  const root = new THREE.Group();
  root.name = 'xmas-lights';
  root.userData.noCast = true;
  root.userData.noBake = true;

  const spans = [...DEFAULT_SPANS, ...extraSpans].filter(([a, b]) => !skip?.(a, b));
  const wirePos = [];
  const buckets = [[], [], []]; // 색별 전구 위치
  const haloPos = [];
  const haloCol = [];
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Color();
  let idx = 0;

  for (const [a, b, sag] of spans) {
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      catenaryPoint(a, b, sag, i / segs, tmpA);
      catenaryPoint(a, b, sag, (i + 1) / segs, tmpB);
      wirePos.push(tmpA.x, tmpA.y, tmpA.z, tmpB.x, tmpB.y, tmpB.z);
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const count = Math.max(4, Math.round(len / 1.05));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      catenaryPoint(a, b, sag, t, tmpA);
      const bx = tmpA.x, by = tmpA.y - 0.11, bz = tmpA.z;
      const ci = BULB_PATTERN[idx++ % BULB_PATTERN.length];
      buckets[ci].push(bx, by, bz);
      haloPos.push(bx, by, bz);
      tmpC.setHex(BULB_PALETTE[ci].emissive);
      haloCol.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }

  // 1) 전선 (단일 LineSegments, 드로우콜 1회)
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
  const wire = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x22262e }));
  wire.userData.noCast = true;
  root.add(wire);

  // 2) 전구 (색상별 InstancedMesh 3개, userData.glow = [0.25, 1.0])
  const bulbGeo = new THREE.SphereGeometry(0.105, 7, 5);
  const m4 = new THREE.Matrix4();
  BULB_PALETTE.forEach((p, ci) => {
    const arr = buckets[ci];
    const n = arr.length / 3;
    if (!n) return;
    const mat = new THREE.MeshLambertMaterial({ color: p.color, emissive: p.emissive, emissiveIntensity: 0.25 });
    mat.userData.glow = [0.25, 1.0];
    const im = new THREE.InstancedMesh(bulbGeo, mat, n);
    im.castShadow = false;
    im.receiveShadow = false;
    im.userData.noCast = true;
    for (let i = 0; i < n; i++) {
      m4.makeTranslation(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
  });

  // 3) 밤 전구 빛 번짐 (단일 Points, 드로우콜 1회, nightFx로 밤에만 은은하게 켜짐)
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(haloCol, 3));
  const haloMat = new THREE.PointsMaterial({
    size: 0.72,
    sizeAttenuation: true,
    map: softTex(),
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const halos = new THREE.Points(haloGeo, haloMat);
  halos.visible = false;
  halos.renderOrder = 3;
  halos.userData.noFocus = true;
  halos.userData.noCast = true;
  root.add(halos);
  root.userData.nightFx = (night) => {
    haloMat.opacity = night * 0.58;
    halos.visible = night > 0.04;
  };

  // 4) 분수/트리 둘레 슬림 기둥 4개 + 샴페인 크림 꼭대기 방울 (InstancedMesh 2개)
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x213448 });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.075, 3.95, 7), poleMat, FOUNTAIN_POSTS.length);
  poles.castShadow = false;
  poles.receiveShadow = false;
  poles.userData.noCast = true;
  const topMat = new THREE.MeshLambertMaterial({ color: 0xEAE0CF, emissive: 0xEAE0CF, emissiveIntensity: 0.2 });
  topMat.userData.glow = [0.15, 0.7];
  const tops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 7, 5), topMat, FOUNTAIN_POSTS.length);
  tops.castShadow = false;
  tops.receiveShadow = false;
  tops.userData.noCast = true;
  FOUNTAIN_POSTS.forEach(([x, z], i) => {
    m4.makeTranslation(x, 1.975, z);
    poles.setMatrixAt(i, m4);
    m4.makeTranslation(x, 4.02, z);
    tops.setMatrixAt(i, m4);
  });
  poles.instanceMatrix.needsUpdate = true;
  tops.instanceMatrix.needsUpdate = true;
  root.add(poles, tops);

  return root;
}

// ───── 상시 가벼운 눈송이 (460개, liteGuard 연동 · GPU 셰이더 이동으로 매 프레임 CPU 업로드 0) ─────
const LITE_SCALE = [1, 0.72, 0.48, 0.32, 0.25];

export function createXmasSnow() {
  const rnd = seeded(1225), B = 14, H = 13;
  const root = new THREE.Group();
  root.name = 'xmas-snow';
  const sharedU = { uTime: { value: 0 }, uFallen: { value: 0 }, uCam: { value: new THREE.Vector3() }, uGy: { value: 0 } };
  const layers = [
    { n: 380, size: 0.12, tex: dotTex(), op: 0.85, near: 1.1, spd: [0.42, 0.42] },
    { n: 80, size: 0.26, tex: softTex(), op: 0.62, near: 1.7, spd: [0.34, 0.3] },
  ].map((L, idx) => {
    const pos = new Float32Array(L.n * 3);
    const param = new Float32Array(L.n * 4);
    for (let i = 0; i < L.n; i++) {
      pos.set([(rnd() - 0.5) * 2 * B, rnd() * H, (rnd() - 0.5) * 2 * B], i * 3);
      param.set([
        L.spd[0] + rnd() * L.spd[1],
        0.18 + rnd() * 0.42,
        (0.5 + rnd() * 0.9) * (rnd() < 0.5 ? -1 : 1),
        i,
      ], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSnow', new THREE.BufferAttribute(param, 4));
    const nearSq = L.near * L.near;
    const mat = new THREE.PointsMaterial({
      size: L.size,
      sizeAttenuation: true,
      map: L.tex,
      color: '#f4f9ff',
      transparent: true,
      opacity: L.op,
      depthWrite: false,
    });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, sharedU);
      sh.uniforms.uNearSq = { value: nearSq };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aSnow;\nuniform float uTime, uFallen, uGy, uNearSq;\nuniform vec3 uCam;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float snA = uTime * aSnow.z + aSnow.w;
          float snR = aSnow.y;
          transformed.x = mod(position.x + cos(snA) * snR + uFallen * 0.18 - uCam.x + ${B.toFixed(1)}, ${(2 * B).toFixed(1)}) - ${B.toFixed(1)} + uCam.x;
          transformed.z = mod(position.z + sin(snA) * snR * 0.85 - uCam.z + ${B.toFixed(1)}, ${(2 * B).toFixed(1)}) - ${B.toFixed(1)} + uCam.z;
          transformed.y = uGy + mod(position.y - uFallen * aSnow.x, ${H.toFixed(1)});
          vec3 snD = transformed - uCam;
          if (dot(snD, snD) < uNearSq) transformed.y = -500.0;`);
    };
    mat.customProgramCacheKey = () => `xmasSnowGpu_${idx}`;
    const o = new THREE.Points(g, mat);
    o.frustumCulled = false;
    o.visible = false;
    o.userData.noFocus = true;
    root.add(o);
    return { ...L, o };
  });

  let fallen = 0;
  return {
    root,
    update(t, dt, cam, amount, gy = 0) {
      const on = amount > 0.02;
      fallen += dt;
      const scale = LITE_SCALE[lite.step] ?? 0.25;
      sharedU.uTime.value = t;
      sharedU.uFallen.value = fallen;
      sharedU.uCam.value.copy(cam.position);
      sharedU.uGy.value = gy;
      for (const L of layers) {
        L.o.visible = on;
        if (!on) continue;
        L.o.material.opacity = L.op * Math.min(1, amount);
        const shown = Math.floor(L.n * Math.min(1, amount) * scale);
        L.o.geometry.setDrawRange(0, shown);
      }
    },
  };
}
