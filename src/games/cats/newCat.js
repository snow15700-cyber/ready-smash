// 🐱 새 고양이 모형 (docs/dev/cats.md '새 고양이') — **아직 시안(/cat-mock.html)에서만 씀**, 게임 속 고양이는 models.js
// 지금 고양이(models.js)의 얼굴·비율·색을 그대로 두고 몸만 '이어진 한 덩어리 + 뼈대'로 다시 만듦.
//  · 모양: 둥근 조각들을 부드럽게 녹여 붙인 거리 함수(SDF) → 표면을 한 번 뽑아 모든 고양이가 같이 씀
//  · 다리: 어깨·엉덩이와 발 사이를 무게로 이어서, 발만 옮기면 다리가 고무처럼 따라 늘어남 (무릎 계산 없음)
//  · 털 무늬: 그림 대신 '타원 색 조각' 목록 → 가까이 봐도 경계가 또렷함
//  · 자세: 숫자 묶음(poseOf) 하나 → 자세끼리 섞어서 부드럽게 넘어감
// 앞 = +z, 바닥 = y 0, 앉은 키 약 0.8 (지금 고양이와 같음). ✅ 1/1 사용자 확정: 1안 '그대로 살리기'
import * as THREE from 'three';
import { KIT, OUTLINE } from '../fishing/models.js';
import { COATS, WEAR_COLOR, eye, mouthW } from './models.js';

const { toon, basic, sph, mesh, noOl, makeBlush } = KIT;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const HEAD_Y = 2; // 쉬는 자리에서 머리를 몸과 멀리 떼어 둠 (무늬 조각·무게가 서로 섞이지 않게)

// ── 거리 함수 ──
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const a = x - cx, b = y - cy, c = z - cz;
  const k0 = Math.hypot(a / rx, b / ry, c / rz), k1 = Math.hypot(a / (rx * rx), b / (ry * ry), c / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
const cone = (x, y, z, a, b, ra, rb) => { // 굵기가 바뀌는 둥근 막대
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - ra - (rb - ra) * t;
};
const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };

const HIP = [0, 0.235, -0.1], CHEST = [0, 0.24, 0.1], TAIL0 = [0, 0.285, -0.2], TAIL_N = 5, TAIL_L = 0.072;
const LEG = [[0.078, 0.125], [-0.078, 0.125], [0.085, -0.115], [-0.085, -0.115]]; // 발 x·z (앞 둘, 뒤 둘)
const PAW_Y = 0.05;
function bodyAt(x, y, z) {
  const X = Math.abs(x);
  let d = cone(x, y, z, [0, 0.235, -0.1], [0, 0.245, 0.1], 0.13, 0.122);
  d = join(d, ell(X, y, z, 0.085, 0.19, -0.11, 0.065, 0.085, 0.09), 0.05); // 엉덩이
  let leg = cone(X, y, z, [0.075, 0.18, 0.105], [0.078, 0.05, 0.12], 0.052, 0.047);
  leg = join(leg, ell(X, y, z, 0.078, 0.046, 0.137, 0.053, 0.046, 0.06), 0.03);
  let hind = cone(X, y, z, [0.085, 0.17, -0.12], [0.085, 0.05, -0.12], 0.056, 0.047);
  hind = join(hind, ell(X, y, z, 0.085, 0.046, -0.1, 0.052, 0.046, 0.062), 0.03);
  d = join(d, Math.min(leg, hind), 0.045);
  return join(d, cone(x, y, z, TAIL0, [0, TAIL0[1], TAIL0[2] - TAIL_N * TAIL_L], 0.038, 0.046), 0.045);
}
function headAt(x, y, z) {
  const X = Math.abs(x); y -= HEAD_Y;
  let d = ell(x, y, z, 0, 0, 0, 0.302, 0.2565, 0.27);
  // 귀: 납작하게 (z를 늘려 재기)
  const zz = (z + 0.02) * 1.45;
  const e = cone(X, y, zz, [0.17, 0.17, 0], [0.232, 0.315, 0], 0.088, 0.02);
  d = join(d, e, 0.03);
  return join(d, ell(x, y, z, 0, -0.082, 0.235, 0.062, 0.038, 0.035), 0.03); // 입가
}

// 거리 함수 → 표면 (surface nets: 칸마다 점 하나, 이웃 칸끼리 네모) + 점을 표면에 딱 붙이고 매끈한 법선
// wy: 세로 칸 간격 바꾸기 (귀처럼 가는 곳만 촘촘하게)
function surface(f, lo, hi, h, wy = (y) => y) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(lo[0] + i * h, wy(lo[1] + j * h), lo[2] + k * h);
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [];
  const grad = (p) => { const e = 1e-3, g = [0, 1, 2].map((a) => { const q = [...p], r = [...p]; q[a] += e; r[a] -= e; return f(...q) - f(...r); }), l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = [0, 0, 0]; let c = 0;
    for (let a = 0; a < 3; a++) for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) {
      const p = [0, 0, 0]; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; const q = [...p]; q[a] = 1;
      const A = val[id(i + p[0], j + p[1], k + p[2])], B = val[id(i + q[0], j + q[1], k + q[2])];
      if ((A < 0) === (B < 0)) continue;
      p[a] = A / (A - B); for (let m = 0; m < 3; m++) s[m] += p[m]; c++;
    }
    if (!c) continue;
    let p = [lo[0] + (i + s[0] / c) * h, wy(lo[1] + (j + s[1] / c) * h), lo[2] + (k + s[2] / c) * h], g = grad(p);
    for (let m = 0; m < 3; m++) { const d = f(...p); p = p.map((v, a) => v - g[a] * d * 0.9); g = grad(p); }
    cell[id(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(...g);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let a = 0; a < 3; a++) {
    const q = [i, j, k]; q[a]++;
    const A = val[id(i, j, k)] < 0, B = val[id(...q)] < 0;
    if (A === B) continue;
    const at = (u, v) => { const c = [i, j, k]; c[(a + 1) % 3] -= u; c[(a + 2) % 3] -= v; return cell[id(...c)]; };
    const t = [at(1, 1), at(0, 1), at(0, 0), at(1, 0)];
    if (!A) t.reverse();
    idx.push(t[0], t[1], t[2], t[0], t[2], t[3]);
  }
  return { pos, nor, idx };
}

// ── 뼈 ── (0 엉덩이 · 1 가슴 · 2 머리 · 3~6 발 · 7~11 꼬리 · 12·13 귀 · 14 목 = 방울 목걸이 자리, 살은 안 붙음)
export const REST = [V(...HIP), V(...CHEST), V(0, HEAD_Y, 0), ...LEG.map(([x, z]) => V(x, PAW_Y, z)),
  ...Array.from({ length: TAIL_N }, (_, i) => V(TAIL0[0], TAIL0[1], TAIL0[2] - i * TAIL_L)), V(0.17, HEAD_Y + 0.17, -0.02), V(-0.17, HEAD_Y + 0.17, -0.02), V(0, 0, 0)];
function weigh(x, y, z) { // 점 하나가 어느 뼈를 얼마나 따라가나
  const w = new Float32Array(14);
  if (y > 1) {
    const yy = y - HEAD_Y, k = sm(0.19, 0.25, yy) * sm(0.1, 0.16, Math.abs(x));
    w[2] = 1 - k; w[x > 0 ? 12 : 13] = k; return w;
  }
  const leg = LEG.findIndex(([lx, lz]) => lx * x > 0 && lz * z > 0);
  let p = 0;
  if (leg >= 0) { const [lx, lz] = LEG[leg]; p = sm(0.175, 0.06, y) * sm(0.105, 0.06, Math.hypot(x - lx, (z - lz) * 0.8)); w[3 + leg] = p; }
  const s = (TAIL0[2] - z) / TAIL_L, tail = z < TAIL0[2] + 0.03 && y > 0.2 ? sm(-0.3, 1.0, s) * sm(0.075, 0.055, Math.hypot(x, y - TAIL0[1])) : 0;
  const t = tail * (1 - p), at = Math.max(0, Math.min(TAIL_N - 1, s - 0.5)), i0 = Math.floor(at), r = at - i0;
  w[7 + i0] += t * (1 - r); if (i0 < TAIL_N - 1) w[8 + i0] += t * r;
  const c = sm(-0.11, 0.11, z), rest = (1 - p) * (1 - tail);
  w[0] = rest * (1 - c); w[1] = rest * c;
  return w;
}
// 표면 뽑기. hb·hh = 몸·머리 칸 크기 (크면 면이 적음 — 멀리 있는 고양이용, catHerd.js)
export function catShape(hb = 0.023, hh = 0.029) {
  const EAR = HEAD_Y + 0.15, parts = [surface(bodyAt, [-0.23, -0.04, -0.66], [0.235, 0.43, 0.28], hb),
    surface(headAt, [-0.406, HEAD_Y - 0.34, -0.34], [0.41, HEAD_Y + 0.6, 0.36], hh, (y) => (y < EAR ? y : EAR + (y - EAR) * 0.5))];
  for (const sx of [1, -1]) { // 귀 끝: 가장 가까운 점을 진짜 끝으로 당김 (칸 크기 때문에 납작해지지 않게)
    const d = V(0.062, 0.145, 0).normalize(), q = V(0.232, 0.315, -0.02).addScaledVector(d, hh > 0.04 ? 0 : 0.02), P = parts[1].pos; let best = 9, at = 0;
    for (let i = 0; i < P.length; i += 3) { const l = Math.hypot(P[i] - sx * q.x, P[i + 1] - HEAD_Y - q.y, P[i + 2] - q.z); if (l < best) { best = l; at = i; } }
    P.splice(at, 3, sx * q.x, HEAD_Y + q.y, q.z); parts[1].nor.splice(at, 3, sx * d.x, d.y, 0);
  }
  const pos = [], nor = [], idx = [], si = [], sw = [];
  for (const p of parts) { const o = pos.length / 3; for (const v of p.pos) pos.push(v); for (const v of p.nor) nor.push(v); for (const v of p.idx) idx.push(v + o); }
  for (let i = 0; i < pos.length; i += 3) {
    const w = [...weigh(pos[i], pos[i + 1], pos[i + 2])].map((v, j) => [j, v < 0.03 ? 0 : v]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0);
    for (const [j, v] of w) { si.push(j); sw.push(v / s); }
  }
  return { pos, nor, idx, si, sw };
}
let geo = null;
function catGeometry() { // 모든 고양이가 같이 쓰는 모양
  if (geo) return geo;
  const { pos, nor, idx, si, sw } = catShape(), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return (geo = g);
}

// ── 털 무늬: [가운데 x y z, 반지름 x y z, x로 기울기, 색] (x는 양쪽 같이 칠함). 머리는 y에 HEAD_Y
const H = (x, y, z, rx, ry, rz, a, c, one) => [x, y + HEAD_Y, z, rx, ry, rz, a, c, one];
const EAR_IN = H(0.2, 0.232, 0.045, 0.034, 0.062, 0.05, 0, 0xffb3c4);
export function patches(C) { // 맨 끝 칸: 1 = 그 자리에만(양쪽에 같이 안 칠함)
  const P = [], tip = [0, TAIL0[1], TAIL0[2] - TAIL_N * TAIL_L - 0.02, 0.1, 0.1, 0.07, 0, C.mark];
  if (C.points) { // 샴: 얼굴·귀·발·꼬리 끝이 진함
    P.push([0.078, 0.02, 0.14, 0.09, 0.075, 0.1, 0, C.mark], [0.085, 0.015, -0.095, 0.09, 0.07, 0.1, 0, C.mark], [0, TAIL0[1], TAIL0[2] - TAIL_N * TAIL_L, 0.1, 0.1, 0.17, 0, C.mark]);
    if (C.mask) P.push(H(0, -0.03, 0.25, 0.175, 0.115, 0.12, 0, C.mask)); // 얼굴 무늬 (✅ 사용자 확정)
    P.push(H(0.215, 0.28, -0.02, 0.1, 0.1, 0.12, 0, C.mark), EAR_IN); return P;
  }
  const chest = C.light;
  P.push([0, 0.11, 0.06, 0.112, 0.112, 0.24, 0, chest]); // 배·가슴
  P.push([0.078, 0.025, 0.14, 0.09, 0.06, 0.1, 0, C.paws ?? chest], [0.085, 0.02, -0.095, 0.09, 0.05, 0.1, 0, C.paws ?? chest]); // 양말
  P.push(H(0, -0.085, 0.27, 0.085, 0.05, 0.08, 0, chest)); // 입가
  if (C.name === '턱시도') P.push(H(0, -0.14, 0.22, 0.13, 0.11, 0.12, 0, chest));
  if (C.stripes) { for (const x of [0, 0.06]) P.push(H(x, 0.215 - x * 0.25, 0.15, 0.02, 0.05, 0.07, -0.55, C.mark)); P.push(tip); } // 이마 줄 셋 · 꼬리 끝
  if (C.backStripes) { for (const z of [-0.15, -0.04, 0.07]) P.push([0, 0.35, z, 0.15, 0.13, 0.022, 0, C.mark]); P.push([0, TAIL0[1], TAIL0[2] - TAIL_L * 2.4, 0.1, 0.1, 0.022, 0, C.mark]); }
  if (C.spots) {
    P.push(H(-0.16, 0.13, 0.14, 0.115, 0.1, 0.14, 0, C.mark, 1), H(0.19, 0.16, 0.05, 0.13, 0.13, 0.17, 0, C.mark2, 1), [0.08, 0.33, -0.09, 0.12, 0.1, 0.09, 0, C.mark, 1], [-0.09, 0.3, 0.06, 0.09, 0.1, 0.08, 0, C.mark2, 1], tip);
  }
  P.push(EAR_IN); return P;
}
// 재질에 털 무늬 넣기 (한 마리용·한꺼번에 그리기용이 같이 씀). 셰이더에 vRest(쉬는 자리)가 있어야 함
// max를 주면 칸 수를 맞춰서 무늬 수가 달라도 셰이더 하나를 같이 씀
export function addPatches(s, list, max = list.length) {
  s.uniforms.pN = { value: list.length }; list = [...list]; while (list.length < max) list.push([0, 0, 0, 1, 1, 1, 0, 0]);
  s.uniforms.pA = { value: list.map((p) => new THREE.Vector4(p[0], p[1], p[2], p[6])) }; s.uniforms.pB = { value: list.map((p) => new THREE.Vector4(p[3], p[4], p[5], p[8] ? 1 : 0)) }; s.uniforms.pC = { value: list.map((p) => new THREE.Color(p[7])) };
  const n = list.length;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform vec4 pA[${n}], pB[${n}]; uniform vec3 pC[${n}]; uniform int pN;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      for (int i = 0; i < ${n}; i++) { if (i >= pN) break;
        vec3 q = vRest - pA[i].xyz; if (pA[i].x > 0.0 && pB[i].w < 0.5) q.x = abs(vRest.x) - pA[i].x;
        float c = cos(pA[i].w), s = sin(pA[i].w); q.yz = vec2(c * q.y + s * q.z, c * q.z - s * q.y);
        float d = length(q / pB[i].xyz), w = fwidth(d) + 1e-4;
        diffuseColor.rgb = mix(pC[i], diffuseColor.rgb, smoothstep(1.0 - w, 1.0 + w, d));
      }`);
}
function furMat(C) {
  const list = patches(C), m = toon(C.base);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    addPatches(s, list);
  };
  m.customProgramCacheKey = () => 'newcat' + list.length;
  return m;
}
const PUFF = [0.3, 0.95, 1.2, 1.05, 0.55]; // 꼬리 마디마다 부푸는 정도
const LINE = new THREE.MeshBasicMaterial({ color: OUTLINE.uniforms.c.value.clone(), side: THREE.BackSide });
LINE.color.convertSRGBToLinear(); LINE.toneMapped = false; // 지금 테두리(색 바꾸기를 안 거침)와 같은 색으로 보이게
LINE.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
  transformed += normalize(mat3(bindMatrixInverse) * mat3(boneMatX * skinWeight.x + boneMatY * skinWeight.y + boneMatZ * skinWeight.z + boneMatW * skinWeight.w) * normal) * 0.0165;`); }; // 몸이 늘거나 부풀어도 선 굵기는 그대로

// ── 자세 ── 통째 [y, 숙임, 구르기, x, z, 돌기] · 몸(엉덩이·가슴) [y, z, 숙임, x] · 좌우로 틀기 [엉덩이, 가슴] · 몸 너비 [엉덩이, 가슴] · 머리 [x, y, z, 숙임, 돌림, 갸웃]
// 발 [x, y, z, 크기, 숙임, 바깥 기울기] × 4 · 꼬리 [밑동 들기, 밑동 옆, 마디 위로, 마디 옆, 부풀기] · 눈 [뜨기 0~1.2, 감은 눈(1 웃음 ^ ^, -1 스르르 ‿), 귀 접힘, 입 벌림]
// 목록: [이름, 보이는 이름, 한 바퀴 초, 묶음, 쓸 곳]
export const POSES = [
  ['sit', '앉기', 4, '기본', '어디서나'], ['walk', '걷기', Math.PI, '기본', '따라다닐 때'], ['come', '꼬리 세우고 오기', (Math.PI * 8) / 10.5, '기본', '반길 때'], ['trot', '꼬리 세우고 따라오기', (Math.PI * 8) / 10.5, '기본', '♥4부터 따라다닐 때'], ['stand', '서서 두리번', (Math.PI * 2) / 0.7, '기본', '선착장 배회'], ['eat', '냠냠 먹기', 3.5, '기본', '밥 줄 때'],
  ['climb', '높은 곳 올라가기', 4.6, '기본', '집 가구 · 계단'], ['hop', '폴짝 뛰기', 0.64, '기본', '가구 · 탁구대 오르내릴 때'],
  ['stretch', '기지개', 5.2, '쉴 때', '자다 일어날 때'], ['loaf', '식빵 굽기', 4, '쉴 때', '오래 서 있을 때'], ['groom', '그루밍', 6, '쉴 때', '심심할 때'], ['scratch', '뒷발로 귀 긁기', 3.6, '쉴 때', '심심할 때'],
  ['shake', '몸 털기', 3, '쉴 때', '비 · 눈 맞았을 때'], ['sleep', '동그랗게 자기', 5, '쉴 때', '밤 · 집 침대'],
  ['pet', '쓰다듬 받기', (Math.PI * 2) / 2.6, '마음', '손으로 쓰다듬을 때'], ['rub', '몸 비비기', 4, '마음', '친해졌을 때'], ['knead', '꾹꾹이', 4, '마음', '이불 · 무릎 위'], ['belly', '배 보이고 뒹굴', 4.4, '마음', '아주 친할 때'], ['scare', '깜짝! 꼬리 펑', 3.6, '마음', '눈덩이 · 큰 소리'], ['sulk', '시무룩', 4, '마음', '경기에 졌을 때'],
  ['cheer', '응원하기', 3.4, '놀 때', '탁구 득점'], ['tap', '공 툭툭', 3.2, '놀 때', '탁구공 · 물고기'], ['hunt', '엉덩이 실룩 사냥', 4.2, '놀 때', '긴 랠리 · 장난감'], ['claw', '스크래처 긁기', 3.4, '놀 때', '집 가구'],
];
export const LEN = Object.fromEntries(POSES.map((p) => [p[0], p[2]]));
export const HOP_T = [0.2, 0.54]; // '폴짝 뛰기'에서 발이 떠 있는 때(초). 자리·높이는 부르는 쪽이 옮김 (hopAt)
export const hopAt = (u) => Math.max(0, Math.min(1, (u - HOP_T[0]) / (HOP_T[1] - HOP_T[0]))); // 뛴 뒤 u초 → 날아간 만큼 0~1
export const CLIMB_H = 0.42; // 시안 상자 높이 (게임에선 가구 높이를 넘겨줌)
const KEYS = ['root', 'hip', 'chest', 'sway', 'fat', 'head', 'paw', 'tail', 'eye'], S = Math.sin;
// 자세 둘 섞기. 감은 눈은 반쯤에서 바뀜(apply)
export const mixPose = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : Object.fromEntries(KEYS.map((n) => [n, a[n].map((v, i) => v + (b[n][i] - v) * k)])));
const bump = (a, b, c, d, u) => sm(a, b, u) * (1 - sm(c, d, u)); // a~b 올라가고 c~d 내려감
const setPaw = (p, i, ...v) => { v.forEach((n, j) => { p.paw[i * 6 + j] = n; }); };
const side = (i) => (i % 2 ? -1 : 1);

function stand() {
  return { root: [0, 0, 0, 0, 0, 0], hip: [0.235, -0.1, 0, 0], chest: [0.24, 0.1, 0, 0], sway: [0, 0], fat: [1, 1], head: [0, 0.475, 0.19, 0, 0, 0],
    paw: LEG.flatMap(([x, z]) => [x, PAW_Y, z, 1, 0, 0]), tail: [0.5, 0, 0.15, 0, 1], eye: [1, 0, 0, 0] };
}
function sitting(t) {
  const p = stand(), br = S(t * 2.4);
  p.hip = [0.135, -0.05, -0.95, 0]; p.chest = [0.255, 0.005, -1.1, 0]; p.fat = [1.2 + br * 0.012, 1.14 + br * 0.01];
  p.head = [0, 0.5 + br * 0.004, 0.03, 0, 0, 0];
  for (const i of [0, 1]) setPaw(p, i, side(i) * 0.06, 0.055, 0.14, 1.14);
  for (const i of [2, 3]) setPaw(p, i, side(i) * 0.145, 0.05, 0.08, 1.05);
  p.tail = [0.2, 0.95 + S(t * 2) * 0.1, 0.28, 0.27 + S(t * 2 - 0.8) * 0.08, 1];
  return p;
}
function crouch() { // 웅크림 (뛰기 전 · 사냥)
  const p = stand();
  p.hip = [0.19, -0.1, 0.12, 0]; p.chest = [0.145, 0.08, 0.12, 0]; p.fat = [1.15, 1.15]; p.head = [0, 0.325, 0.19, -0.05, 0, 0];
  for (const i of [0, 1]) setPaw(p, i, side(i) * 0.1, PAW_Y, 0.19);
  for (const i of [2, 3]) setPaw(p, i, side(i) * 0.105, PAW_Y, -0.08);
  p.tail = [0.1, 0, 0.06, 0, 1]; return p;
}
function leap() { // 공중에서 쭉
  const p = stand();
  p.hip = [0.2, -0.13, -0.35, 0]; p.chest = [0.29, 0.1, -0.35, 0]; p.head = [0, 0.52, 0.2, -0.1, 0, 0];
  for (const i of [0, 1]) setPaw(p, i, side(i) * 0.08, 0.2, 0.32, 1.05, -1.1);
  for (const i of [2, 3]) setPaw(p, i, side(i) * 0.08, 0.04, -0.29, 1, 0.9);
  p.tail = [0.35, 0, 0.08, 0, 1]; p.eye = [1.1, 0, 0.35, 0]; return p;
}
function upright(y = 0) { // 두 발로 서기
  const p = stand();
  p.hip = [0.16, -0.03, -1.3, 0]; p.chest = [0.33 + y, 0, -1.45, 0]; p.fat = [1.1, 1]; p.head = [0, 0.575 + y, 0.03, 0, 0, 0];
  for (const i of [2, 3]) setPaw(p, i, side(i) * 0.1, 0.05, 0.03); return p;
}

const DO = {
  sit(t) { const p = sitting(t); p.head[4] = S(t * 0.55) * 0.22; p.head[5] = S(t * 0.9) * 0.05; return p; },
  walk: (t) => step(t, false), come: (t) => step(t, true), trot: (t) => { const p = step(t, true); p.eye[1] = 0; return p; },
  stand(t) { const p = stand(), br = S(t * 2.1); p.chest[0] += br * 0.003; p.head = [0, 0.475 + br * 0.004, 0.19, 0, S(t * 0.7) * 0.5, S(t * 1.4) * 0.05]; p.tail = [0.75, S(t * 1.4) * 0.3, 0.14, S(t * 1.4 - 0.8) * 0.15, 1]; return p; },
  pet(t) { const p = sitting(t); p.head = [0, 0.505, 0.02, -0.2 + S(t * 5.2) * 0.06, 0, S(t * 2.6) * 0.13]; p.tail = [0.55, S(t * 1.3) * 0.45, 0.2, S(t * 1.3 - 0.8) * 0.15, 1]; p.eye = [1, 1, 0.4, 0]; return p; }, // 고개를 들어 손에 비빔
  eat(t) { // 그릇 = 앞 0.5m
    const p = stand(), n = S(t * 9);
    p.hip = [0.235, -0.13, 0.12, 0]; p.chest = [0.19, 0.07, 0.3, 0]; p.head = [0, 0.33 + n * 0.008, 0.25, 0.3 + n * 0.05, 0, S(t * 1.7) * 0.05];
    for (const i of [0, 1]) setPaw(p, i, side(i) * 0.1, PAW_Y, 0.15);
    p.tail = [0.9, S(t * 2.2) * 0.25, 0.12, S(t * 2.2 - 0.8) * 0.12, 1]; p.eye = [1, -1, 0, 0.35 + n * 0.3]; return p;
  },
  climb(t, u) { // 올려다보기 → 웅크림 → 폴짝 → 착지 → 위에 앉기. 앞 0.62m, 위로 CLIMB_H
    const look = stand(); look.head[3] = -0.38; look.tail = [0.9, S(t * 5) * 0.2, 0.1, 0, 1];
    const low = crouch(); low.head[3] = -0.35;
    let p = mixPose(look, low, sm(0.75, 1.15, u));
    p = mixPose(p, leap(), sm(1.3, 1.42, u)); p = mixPose(p, crouch(), sm(1.72, 1.9, u)); p = mixPose(p, DO.sit(t), sm(2.15, 2.7, u));
    const k = Math.max(0, Math.min(1, (u - 1.32) / 0.5));
    p.root = [CLIMB_H * k + S(Math.PI * k) * 0.2, -S(Math.PI * k) * 0.25 * (1 - k), 0, 0, -0.4 + 0.62 * k, 0];
    return p;
  },
  hop(t, u) { // 웅크림 → 쭉 → 착지 (제자리. 옮기기는 hopAt)
    const low = crouch(); low.head[3] = -0.3; let p = mixPose(stand(), low, sm(0, 0.15, u)); p = mixPose(p, leap(), sm(0.17, 0.27, u)); p = mixPose(p, crouch(), sm(0.45, 0.55, u));
    p.root[1] = -S(Math.PI * hopAt(u)) * 0.18; return p;
  },
  stretch(t, u) { // 앞으로 쭉(엉덩이 번쩍 + 하품) → 뒷다리 하나 쭉
    const a = bump(0.1, 0.9, 2.3, 2.9, u), b = bump(2.7, 3.5, 4.5, 5.1, u), sh = S(t * 38) * 0.0025 * sm(1, 1.3, u);
    const A = stand(), B = stand();
    A.hip = [0.3, -0.13 + sh, 0.42, 0]; A.chest = [0.145, 0.1 + sh, 0.38, 0]; A.head = [0, 0.315, 0.27 + sh, -0.28, 0, 0]; A.tail = [1.25, 0, 0.2, 0, 1]; A.eye = [1, -1, 0.7, bump(0.9, 1.4, 2.1, 2.5, u)];
    for (const i of [0, 1]) setPaw(A, i, side(i) * 0.098, 0.05, 0.43 + sh, 1.1, -0.9);
    for (const i of [2, 3]) setPaw(A, i, side(i) * 0.09, PAW_Y, -0.15);
    B.hip = [0.215, -0.05, -0.1, 0]; B.chest = [0.26, 0.17, -0.22, 0]; B.head = [0, 0.52, 0.27, -0.25, 0, 0]; B.tail = [0.9, 0, 0.1, 0, 1];
    for (const i of [0, 1]) setPaw(B, i, LEG[i][0], PAW_Y, 0.2);
    setPaw(B, 2, 0.08, 0.07 + S(t * 30) * 0.002, -0.36, 1, 1.1); setPaw(B, 3, -0.085, PAW_Y, -0.08);
    return mixPose(mixPose(stand(), A, a), B, b);
  },
  loaf(t) {
    const p = stand(), br = S(t * 2.4);
    p.hip = [0.135 + br * 0.002, -0.1, 0, 0]; p.chest = [0.14 + br * 0.003, 0.07, 0, 0]; p.fat = [1.42 + br * 0.014, 1.36 + br * 0.014];
    p.head = [0, 0.375 + br * 0.004, 0.08, 0.04 + S(t * 0.8) * 0.025, 0, S(t * 0.5) * 0.03];
    for (const i of [0, 1]) setPaw(p, i, side(i) * 0.062, 0.05, 0.16, 0.9);
    for (const i of [2, 3]) setPaw(p, i, side(i) * 0.09, 0.05, -0.08, 0.8);
    p.tail = [-0.5, 0.75, 0.13, 0.4 + S(t * 0.9) * 0.05, 1]; p.eye = [1, -1, 0, 0]; return p;
  },
  groom(t, u) { // 앞발 핥기 → 그 발로 얼굴 닦기
    const A = sitting(t), B = sitting(t), l = S(t * 8.5), w = S(t * 5), c = Math.cos(t * 5);
    setPaw(A, 1, -0.06, 0.36 + l * 0.008, 0.27, 1.12, -1.9, -0.1); A.head = [-0.02, 0.485, 0.02, 0.16 + l * 0.07, -0.1, 0.08]; A.eye = [1, -1, 0, 0.3 + l * 0.25];
    setPaw(B, 1, -0.17 + c * 0.035, 0.56 + w * 0.085, 0.235 + c * 0.015, 1.12, -2.5, -0.25); B.head = [-0.02, 0.48 - w * 0.012, 0.02, 0.14 - w * 0.07, -0.12, 0.16 - w * 0.05]; B.eye = [1, -1, 0.15 + Math.max(0, w) * 0.35, 0];
    return mixPose(mixPose(sitting(t), A, bump(0.1, 0.5, 5.5, 5.9, u)), B, bump(2.7, 3.1, 5.5, 5.9, u));
  },
  scratch(t, u) {
    const p = sitting(t), q = S(t * 24), r = bump(0.15, 0.5, 2.9, 3.3, u), B = sitting(t);
    B.root[2] = -0.1; B.hip[3] = 0.02; B.head = [-0.07, 0.47 + q * 0.005, 0.03, 0.1, -0.15, 0.34 + q * 0.03]; B.eye = [1, -1, 0.35 + q * 0.2, 0];
    setPaw(B, 3, -0.335 - q * 0.012, 0.41 + q * 0.04, 0.12, 1.1, -2.6, 0.75); setPaw(B, 2, 0.15, 0.05, 0.08, 1.05);
    const o = mixPose(p, B, r), arc = S(Math.PI * r), k = Math.min(1, r * 2.2); // 다리를 바깥으로 돌려서 듦 (엉덩이를 뚫고 지나가지 않게)
    o.paw[18] -= arc * 0.13; o.paw[20] += arc * 0.13; o.paw[22] = -2.6 * k; o.paw[23] = 0.75 * k; return o;
  },
  shake(t, u) {
    const p = stand(), a = bump(0.3, 0.6, 1.7, 2.2, u), h = S(t * 30), k = S(t * 30 - 1.4);
    p.head[5] = h * 0.34 * a; p.head[3] = 0.1 * a; p.sway = [k * 0.24 * a, h * 0.2 * a]; p.root[2] = k * 0.07 * a; p.chest[0] -= 0.02 * a; p.head[1] -= 0.02 * a;
    p.tail = [0.5, S(t * 30 - 2.6) * 0.5 * a, 0.15, S(t * 30 - 3.4) * 0.25 * a, 1]; p.eye = [1, a > 0.3 ? -1 : 0, a * (0.5 + h * 0.5), 0]; return p;
  },
  sleep(t) {
    const p = stand(), br = S(t * 1.5);
    p.hip = [0.135, -0.1, 0, -0.1]; p.chest = [0.14 + br * 0.004, 0.02, 0, 0.06]; p.sway = [0.9, 0.5]; p.fat = [1.45 + br * 0.02, 1.35 + br * 0.03];
    p.head = [0.1, 0.262 + br * 0.003, 0.17, 0.12, -0.2, -0.3];
    setPaw(p, 0, 0.16, 0.05, 0.12, 0.85); setPaw(p, 1, -0.05, 0.05, 0.17, 0.95); setPaw(p, 2, -0.02, 0.05, -0.1, 0.8); setPaw(p, 3, -0.2, 0.05, 0.02, 0.95);
    p.tail = [-0.42, 0.75, 0.1, 0.55, 1.1]; p.eye = [1, -1, 0.15, 0]; return p;
  },
  rub(t) { // 오른쪽(+x)에 있는 것에 머리부터 쓱
    const p = step(t * 0.45, true), k = S(t * 1.57), a = 0.5 + 0.5 * k;
    p.root[3] = 0.05 * a; p.root[2] = -0.06 * a; p.head[0] = 0.05 * a; p.head[3] = -0.06 + S(t * 3.14) * 0.14; p.head[4] = -0.25 * a; p.head[5] = -0.38 * a; p.sway = [0.1 * k, 0.16 * a];
    p.tail = [1.4, 0.15 * k, 0.06, -0.2 * a, 1]; p.eye = [1, 1, a * 0.3, 0]; return p;
  },
  knead(t) {
    const p = sitting(t), w = S(t * 5.2);
    p.hip = [0.15, -0.09, -0.6, 0]; p.chest = [0.235, 0.05, -0.65, 0]; p.head = [0, 0.475 - Math.abs(w) * 0.008, 0.11, 0.1, 0, w * 0.07]; p.sway = [0, w * 0.08];
    for (const i of [0, 1]) { const k = side(i) * w; setPaw(p, i, side(i) * 0.085, 0.055 + Math.max(0, k) * 0.065, 0.25 - Math.max(0, k) * 0.03, 1.12 + Math.max(0, -k) * 0.12, -0.3 - Math.max(0, k) * 0.4); }
    p.tail = [0.6, S(t * 1.6) * 0.4, 0.2, S(t * 1.6 - 0.8) * 0.15, 1]; p.eye = [1, -1, 0.1, 0]; return p;
  },
  belly(t) { // 옆으로 벌러덩, 앞(+z)으로 배
    const p = stand(), w = S(t * 1.43), q = S(t * 4.3);
    p.root = [0.215, 0, 1.38 + w * 0.13, 0.33, 0, 0]; p.hip = [0.12, -0.02, -1.25, -0.07]; p.chest = [0.3, 0, -1.4, -0.06]; p.fat = [1.2, 1.15];
    p.head = [0.0, 0.53, 0.03, 0.05, 0, -0.32 - w * 0.12];
    setPaw(p, 0, 0.13, 0.37 + q * 0.015, 0.19, 1.08, -1.5, 0.3); setPaw(p, 1, -0.07, 0.35 - q * 0.02, 0.2, 1.08, -1.4, -0.2);
    setPaw(p, 2, 0.13, 0.09, 0.15 + q * 0.015, 1.05, -1.1, 0.3); setPaw(p, 3, -0.07, 0.07, 0.17 - q * 0.012, 1.05, -1.1, -0.2);
    p.tail = [0.1, -0.4 + S(t * 2.4) * 0.3, 0.12, S(t * 2.4 - 0.8) * 0.18, 1]; p.eye = [1, 1, 0, 0.45]; return p;
  },
  scare(t, u) { // 펑! 등 둥글게 · 꼬리 부풀기 · 옆으로 총총
    const on = bump(0.5, 0.6, 2.7, 3.3, u), B = stand(), tr = S(t * 45) * 0.004, hop = Math.max(0, Math.min(1, (u - 0.5) / 0.45)), st = bump(1, 1.1, 1.9, 2.1, u), q = S(t * 16);
    B.hip = [0.31, -0.075, -0.6, 0]; B.chest = [0.31, 0.075, 0.6, 0]; B.head = [tr, 0.5, 0.2, 0.02, 0, tr * 4]; B.fat = [1.12, 1.12];
    LEG.forEach(([x, z], i) => setPaw(B, i, x * 0.9 + tr, PAW_Y + Math.max(0, q * (i === 0 || i === 3 ? 1 : -1)) * 0.03 * st, z * 0.85, 0.95));
    B.tail = [1.5 + tr * 5, tr * 6, 0.02, 0, 2.05]; B.eye = [1.22, 0, 0.75, 0.5 * bump(0.5, 0.6, 1.4, 1.8, u)];
    const p = mixPose(DO.sit(t), B, on); p.root[0] = S(Math.PI * hop) * 0.3; p.root[5] = 0.7 * on; p.root[3] = -0.14 * sm(1, 2, u) * on; return p;
  },
  sulk(t, u) {
    const p = sitting(t), sigh = bump(1.6, 2, 2.2, 3, u);
    p.chest[0] = 0.235 + sigh * 0.012; p.head = [0, 0.455 + sigh * 0.015, 0.06, 0.26 - sigh * 0.05, S(t * 0.8) * 0.08, 0.04]; p.tail = [-0.02, 0.9, 0.03, 0.42 + S(t * 1.1) * 0.04, 1]; p.eye = [0.5, 0, 1, 0]; return p;
  },
  cheer(t) { // 두 발로 서서 앞발 번쩍 + 폴짝
    const w = t * 7.5, j = Math.max(0, S(w)), q = Math.max(0, -S(w)) * 0.03, p = upright(-q * 1.6);
    p.root[0] = j * 0.11; p.root[2] = S(w / 2) * 0.05; p.hip[0] -= q; p.head[3] = -0.12; p.head[5] = S(w / 2) * 0.1;
    for (const i of [0, 1]) setPaw(p, i, side(i) * (0.3 + S(w + i) * 0.015), 0.47 + j * 0.04 + S(w * 2 + i * 2) * 0.02, 0.1, 1.15, -2.3, -side(i) * 0.7);
    for (const i of [2, 3]) setPaw(p, i, side(i) * 0.1, 0.05 - j * 0.015, 0.03, 1, j * 0.4);
    p.tail = [0.5, S(w) * 0.5, 0.2, S(w - 0.8) * 0.15, 1]; p.eye = [1, 1, 0, 0.55]; return p;
  },
  tap(t, u) { // 앞 0.42m의 공을 톡 (TAP_AT초에 닿음)
    const p = sitting(t), up = bump(0.5, 0.85, 1.0, 1.15, u), hit = bump(1.02, 1.14, 1.3, 1.6, u);
    setPaw(p, 0, 0.06, 0.055 + up * 0.17 + hit * 0.02, 0.14 + up * 0.08 + hit * 0.2, 1.14, -0.9 * Math.max(up, hit), 0);
    p.chest[2] += 0.15 * hit; p.head = [0, 0.49, 0.05 + hit * 0.03, 0.22, 0.05, bump(1.6, 1.9, 2.7, 3, u) * 0.3]; p.eye = [1.08, 0, 0, 0]; return p;
  },
  hunt(t, u) { // 웅크려 노려보기 → 엉덩이 실룩 → 덮치기 (앞 0.5m)
    const w = S(t * 17) * bump(0.9, 1.2, 1.9, 2, u), low = crouch();
    low.hip[3] = w * 0.03; low.sway = [w * 0.28, 0]; low.hip[0] += 0.03; low.tail = [0.35, S(t * 7) * 0.25, 0.1, S(t * 7 - 1) * 0.2, 1]; low.eye = [1.15, 0, 0.1, 0]; for (const i of [2, 3]) low.paw[i * 6 + 1] += Math.max(0, w * side(i)) * 0.02;
    const got = crouch(); got.head[3] = 0.15; got.tail = [1.1, S(t * 9) * 0.3, 0.12, 0, 1]; got.eye = [1, 1, 0, 0]; for (const i of [0, 1]) setPaw(got, i, side(i) * 0.055, PAW_Y, 0.25);
    let p = mixPose(stand(), low, sm(0, 0.5, u)); p = mixPose(p, leap(), bump(1.98, 2.1, 2.4, 2.55, u)); if (u > 2.25) p = mixPose(p, got, sm(2.35, 2.55, u)); p = mixPose(p, stand(), sm(3.4, 3.8, u));
    const k = Math.max(0, Math.min(1, (u - 2) / 0.48)), back = sm(3.45, 4.1, u);
    p.root = [S(Math.PI * k) * 0.16 + S(Math.PI * back) * 0.05, 0, 0, 0, (k - back) * 0.42 - 0.24, 0]; return p;
  },
  claw(t) { // 앞 0.42m의 기둥
    const w = S(t * 9), p = upright(0.02);
    p.head = [0, 0.575 + w * 0.006, -0.06, -0.14, 0, w * 0.04]; p.chest[1] = -0.02; p.sway = [0, w * 0.1];
    for (const i of [0, 1]) setPaw(p, i, side(i) * 0.085, 0.47 + side(i) * w * 0.075, 0.29, 1.12, -1.95, 0);
    p.tail = [0.5, S(t * 3) * 0.3, 0.2, S(t * 3 - 0.8) * 0.15, 1]; p.eye = [1, 0, 0.45, 0]; return p;
  },
};
// ── 옷 ── (지금 고양이 models.js setCatWear와 같은 모양·색, 하트로 열리는 것도 그대로). 리본·모자는 머리뼈, 방울은 목뼈에
export const WEARS = ['bell', 'ribbon', 'hat'], WEAR_BONE = { bell: 14, ribbon: 2, hat: 2 };
export function wearPart(id, kind) {
  const W = WEAR_COLOR[id] || WEAR_COLOR.cheese, g = new THREE.Group();
  if (kind === 'bell') { // 목걸이 줄 + 방울 (가운데 = 목, 위 = 머리 쪽, 앞 = +z)
    const band = mesh(new THREE.TorusGeometry(0.152, 0.024, 7, 28), toon(W.collar)); band.rotation.x = Math.PI / 2; g.add(band);
    g.add(mesh(sph(0.046, 14, 10), toon(0xffd23f), 0, -0.035, 0.172), noOl(mesh(new THREE.BoxGeometry(0.056, 0.008, 0.01), basic(0x8a6a10), 0, -0.042, 0.216)));
  } else if (kind === 'ribbon') {
    const m = toon(W.ribbon), r = new THREE.Group(); g.add(r);
    for (const sx of [1, -1]) { const w = mesh(new THREE.ConeGeometry(0.066, 0.13, 14), m, sx * 0.066, 0, 0); w.rotation.z = sx * Math.PI / 2; w.scale.z = 0.5; r.add(w); }
    r.add(mesh(sph(0.033, 12, 8), m)); r.position.set(-0.165, 0.215, 0.1); r.rotation.set(0.1, -0.35, 0.5);
  } else {
    const h = new THREE.Group(), red = toon(0xd82c2c), fur = toon(0xf6f5f0); g.add(h);
    const brim = mesh(new THREE.TorusGeometry(0.105, 0.028, 7, 18), fur); brim.rotation.x = Math.PI / 2; h.add(brim);
    const c1 = mesh(new THREE.ConeGeometry(0.098, 0.15, 14), red, 0.01, 0.07, 0); c1.rotation.z = -0.25; h.add(c1);
    const c2 = mesh(new THREE.ConeGeometry(0.055, 0.11, 10), red, 0.068, 0.115, 0); c2.rotation.z = -1.2; h.add(c2, mesh(sph(0.034, 10, 8), fur, 0.125, 0.095, 0));
    h.position.set(0, 0.25, 0.02); h.rotation.set(-0.14, 0, -0.08);
  }
  return g;
}
const nU = V(0, 1, 0), nX = V(1, 0, 0), nZ = V(0, 0, 1), nM = new THREE.Matrix4(), nQ = new THREE.Quaternion();
function placeNeck(b, head, chest) { // 머리와 가슴 사이, 머리 바로 아래에 목걸이가 걸리게
  nU.copy(head.position).sub(chest.position).normalize(); nQ.copy(head.quaternion).invert();
  const q = nX.copy(nU).applyQuaternion(nQ), r = 1 / Math.hypot(q.x / 0.302, q.y / 0.2565, q.z / 0.27); // 그 방향의 머리 반지름
  b.position.copy(head.position).addScaledVector(nU, -r * 0.84);
  nX.set(1, 0, 0).applyQuaternion(head.quaternion); nZ.crossVectors(nX, nU).normalize(); nX.crossVectors(nU, nZ);
  b.quaternion.setFromRotationMatrix(nM.makeBasis(nX, nU, nZ));
}
export const TAP_AT = 1.12; // '공 툭툭'에서 발이 공에 닿는 때
function step(t, come) {
  const p = stand(), w = t * (come ? 10.5 : 8), s = S(w), A = come ? 0.062 : 0.055;
  LEG.forEach(([x, z], i) => { const q = w + (i === 0 || i === 3 ? 0 : Math.PI), c = Math.max(0, Math.cos(q)); setPaw(p, i, x * 0.92, PAW_Y + c * (come ? 0.05 : 0.035), z + S(q) * A, 1, c * 0.35); });
  const bob = Math.abs(Math.cos(w)) * (come ? 0.022 : 0.012);
  p.hip[0] += bob; p.chest[0] += bob; p.chest[2] = come ? -0.08 : 0; p.sway = [s * 0.1, -s * 0.07];
  p.head = [0, 0.475 + bob * 0.7 + (come ? 0.02 : 0), 0.19, come ? -0.08 : S(w * 2) * 0.03, 0, s * (come ? 0.07 : 0.03)];
  p.tail = come ? [1.42, S(t * 5.25) * 0.08, 0.03, S(t * 5.25 - 1) * 0.07, 1] : [0.75, S(w * 0.5) * 0.2, 0.12, S(w * 0.5 - 0.8) * 0.1, 1];
  if (come) p.eye[1] = 1;
  return p;
}
// t = 시각(살랑임), u = 그 동작을 시작한 뒤 흐른 시간(한 바퀴 안)
export const poseOf = (name, t, u = t) => DO[name](t, u % LEN[name]);

export function makeNewCat(id = 'cheese') {
  const C = COATS[id] || COATS.cheese, g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const bones = REST.map(() => new THREE.Bone()), [hip, chest, head] = bones, paws = bones.slice(3, 7), tail = bones.slice(7, 12), ears = bones.slice(12, 14), neck = bones[14];
  const inv = REST.map((v) => new THREE.Matrix4().makeTranslation(-v.x, -v.y, -v.z));
  root.add(hip, chest, head, neck, ...paws);
  hip.add(tail[0]); tail[0].position.copy(REST[7]).sub(REST[0]);
  for (let i = 1; i < TAIL_N; i++) { tail[i - 1].add(tail[i]); tail[i].position.set(0, 0, -TAIL_L); }
  ears.forEach((e, i) => { head.add(e); e.position.copy(REST[12 + i]).sub(REST[2]); });
  const sk = new THREE.Skeleton(bones, inv), shape = catGeometry();
  for (const m of [furMat(C), LINE]) { const s = new THREE.SkinnedMesh(shape, m); s.bind(sk, new THREE.Matrix4()); s.frustumCulled = false; root.add(s); }
  // 얼굴: 지금 고양이의 눈·입·볼터치를 그대로 머리뼈에 붙임
  const front = (x, y) => { let z = 0.5; for (let i = 0; i < 40; i++) z -= headAt(x, y + HEAD_Y, z) * 0.8; return z; };
  const put = (o, x, y, lift, ry) => { o.position.set(x, y, front(x, y) + lift); o.rotation.y = ry; head.add(o); return o; };
  const ex = 0.1, ey = 0, eyes = [], smiles = [], ink = basic(C.ring && !C.points ? C.ring : 0x2a1f2e); // 감은 눈: 까만 털에 안 묻히게 턱시도·까망이는 눈 테 색으로
  for (const s of [1, -1]) {
    eyes.push(put(eye(1.25, C.ring), s * ex, ey, 0.004, s * 0.25));
    const arc = noOl(mesh(new THREE.TorusGeometry(0.042, 0.0095, 6, 16, Math.PI), ink)); arc.scale.y = 0.85; smiles.push(put(arc, s * ex, ey - 0.014, 0.012, s * 0.25));
    put(makeBlush(1.2), s * 0.17, -0.07, 0.008, s * 0.6);
  }
  const ny = -0.06;
  const nose = put(noOl(mesh(sph(0.016, 10, 8), basic(0xff8fa6))), 0, ny, 0.004, 0); nose.scale.set(1.15, 0.85, 0.8);
  const mw = put(mouthW(basic(id === 'black' ? 0xf2e6e8 : 0x3a2a33)), 0, ny - 0.026, 0.004, 0);
  const yawn = put(noOl(new THREE.Group()), 0, ny - 0.055, 0.004, 0);
  yawn.add(mesh(new THREE.CircleGeometry(0.036, 20), basic(0x6b2436))); const tg = mesh(new THREE.CircleGeometry(0.02, 16), basic(0xff8fa6), 0, -0.014, 0.002); yawn.add(tg);

  for (const [list, n] of [[eyes, 'eye'], [smiles, 'arc'], [[mw], 'mouth'], [[yawn], 'yawn'], [[nose], 'nose']]) for (const o of list) o.userData.part = n;
  let now = null, from = null, t0 = 0, cur = null, lastU = 0;
  const blink = (t) => { const u = (t + 1.3) % 4.1; return u < 0.14; }; // 깜빡일 땐 가늘게 뜨지 않고 ‿ 로 (째려보는 눈이 안 되게)
  function apply(p, t) {
    root.position.set(p.root[3], p.root[0], p.root[4]); root.rotation.set(p.root[1], p.root[5], p.root[2], 'YXZ');
    hip.position.set(p.hip[3], p.hip[0], p.hip[1]); hip.rotation.set(p.hip[2], p.sway[0], 0, 'YXZ'); hip.scale.set(p.fat[0], 1, 1);
    chest.position.set(p.chest[3], p.chest[0], p.chest[1]); chest.rotation.set(p.chest[2], p.sway[1], 0, 'YXZ'); chest.scale.set(p.fat[1], 1, 1);
    head.position.set(p.head[0], p.head[1], p.head[2]); head.rotation.set(p.head[3], p.head[4], p.head[5], 'YXZ');
    paws.forEach((b, i) => { const q = p.paw.slice(i * 6, i * 6 + 6); b.position.set(q[0], q[1], q[2]); b.scale.setScalar(q[3]); b.rotation.set(q[4], 0, q[5], 'ZXY'); });
    placeNeck(neck, head, chest);
    let big0 = 1; // 부풀기: 가운데가 가장 굵게, 길이는 그대로
    tail.forEach((b, i) => { const c = 1 + (p.tail[4] - 1) * PUFF[i]; b.scale.setScalar(c / big0); if (i) b.position.z = -TAIL_L / big0; big0 = c; b.rotation.set(i ? p.tail[2] : p.tail[0] - p.hip[2], i ? p.tail[3] : p.tail[1], 0, 'XYZ'); });
    const ef = p.eye[2]; ears.forEach((b, i) => { b.rotation.set(-ef * 0.7, 0, (i ? 1 : -1) * ef * -0.5); });
    const shut = Math.abs(p.eye[1]) > 0.5 || blink(t), happy = p.eye[1] > 0.5, open = p.eye[0];
    eyes.forEach((e) => { e.visible = !shut; const big = Math.max(1, p.eye[0]); e.scale.set(big, Math.max(0.1, open), 0.6); }); smiles.forEach((e) => { e.visible = shut; e.rotation.z = happy ? 0 : Math.PI; e.position.y = ey + (happy ? -0.014 : 0.012); });
    const m = p.eye[3]; yawn.visible = m > 0.05; yawn.scale.set(0.5 + m * 0.5, Math.max(0.01, m), 1); mw.visible = m <= 0.05;
  }
  // name이 바뀌면 0.35초 동안 앞 자세에서 섞여 넘어감
  const worn = {};
  const wear = (w = {}) => { for (const k of WEARS) { if (w[k] && !worn[k]) { KIT.finish((worn[k] = wearPart(id, k))); bones[WEAR_BONE[k]].add(worn[k]); } if (worn[k]) worn[k].visible = !!w[k]; } }; // 옷 입히기 { bell, ribbon, hat }
  g.userData = { id, bones, wear, look: [0, 0, 0], pose: (p) => apply(p, 1), get u() { return lastU; }, anim(t, name = 'sit') {
    if (name !== now) { from = cur; now = name; t0 = t; }
    lastU = (t - t0) % LEN[name]; let p = poseOf(name, t, t - t0); const k = from ? sm(0, 0.35, t - t0) : 1;
    if (k < 1) p = mixPose(from, p, k);
    cur = p; const L = g.userData.look; if (L[0] || L[1] || L[2]) p = { ...p, head: p.head.map((v, i) => (i < 3 ? v : v + L[i - 3])) }; // 고개만 더 돌리기
    apply(p, t);
  } };
  g.userData.anim(0, 'sit');
  return g;
}
