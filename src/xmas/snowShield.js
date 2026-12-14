// 🛡️ 경기 중인 탁구대 눈싸움 보호막 (docs/dev/snowball.md 3장)
// - 경기 중인 탁구대(불꽃 원과 같은 반지름 BUBBLE_IN = 6m)를 하늘색 유리 지오데식 돔(삼각형 면)이 감쌈 (12/14 사용자 사진 참고)
// - 평소엔 거의 투명(약 5%) · 눈덩이가 맞으면 맞은 자리 삼각형 면들이 밝게 빛나고 물결이 퍼짐
// - 판정: 눈덩이가 날아가는 길(포물선)이 돔에 처음 닿는 곳에서 부서짐 — 던진 곳·목표·세기만으로 정해지므로
//   모든 화면이 같은 곳에서 막음(메시지 추가 없음). 돔 안에서는 던질 수 없음(snowball.js)
// - 내가 돔 안에 있으면(거품 관전) 돔을 숨김 — 관전 화면을 가리지 않게
import * as THREE from 'three';
import { BUBBLE_IN, PLAZA } from '../arena-plaza.js';
import { plazaApi } from '../ui/plazaAddons.js';

// ⭐ 보호막 숫자 (여기만 바꾸면 됨)
export const SHIELD_R = BUBBLE_IN; // 반지름(m) — 불꽃 원과 같게
const BASE = 1; // 평소 진하기 배수 (사용자 확정 12/14: 약 5% — 1 = 면 평균 약 5%)
const HIT_LIFE = 1.6; // 맞은 자리 빛이 사라지는 시간(초)
const APPEAR_S = 1.2; // 경기가 시작되면 땅에서 솟아오르는 시간(초)
const MAX_HITS = 8;

const zoneOf = (b) => ({ i: b.i, x: b.x, z: b.z, y: PLAZA.heightAt?.(b.x, b.z) || 0 });
// 지금 막는 돔들 (경기 중인 탁구대 = 판정은 보이는 것과 상관없이 바로)
export function shieldZones() {
  const bt = plazaApi.view?.busyTables?.();
  return bt ? bt.map(zoneOf) : [];
}
// 이 자리(x, z)가 돔 안인가 → 그 돔 또는 null
export function shieldAt(x, z, pad = 0) {
  for (const s of shieldZones()) if (Math.hypot(x - s.x, z - s.z) < SHIELD_R + pad) return s;
  return null;
}
// 눈덩이 길(from → to, 포물선 높이 arc)이 처음 돔에 닿는 곳 → { k(0~1), i, x, y, z } 또는 null
// 위치 식은 snowball.js frame()과 같음: lerp(from, to, k) + y 4·arc·k(1-k)
export function shieldCut(from, to, arc) {
  let best = null;
  const at = (k, o) => {
    o.x = from.x + (to.x - from.x) * k;
    o.y = from.y + (to.y - from.y) * k + 4 * arc * k * (1 - k);
    o.z = from.z + (to.z - from.z) * k;
    return o;
  };
  const q = { x: 0, y: 0, z: 0 };
  for (const s of shieldZones()) {
    const inside = (k) => { at(k, q); return Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < SHIELD_R; };
    // 땅 위 직선이 원에서 멀면 건너뜀 (포물선은 위로만 휘므로)
    const dx = to.x - from.x, dz = to.z - from.z, L2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((s.x - from.x) * dx + (s.z - from.z) * dz) / L2));
    if (Math.hypot(from.x + dx * u - s.x, from.z + dz * u - s.z) >= SHIELD_R) continue;
    let k = null;
    if (inside(0)) k = 0;
    else {
      const N = 64;
      for (let n = 1; n <= N; n++) {
        if (!inside(n / N)) continue;
        let lo = (n - 1) / N, hi = n / N;
        for (let it = 0; it < 10; it++) { const m = (lo + hi) / 2; if (inside(m)) hi = m; else lo = m; }
        k = hi;
        break;
      }
    }
    if (k != null && (!best || k < best.k)) { at(k, q); best = { k, i: s.i, x: q.x, y: q.y, z: q.z }; }
  }
  return best;
}

// ───── 그림: 유리 지오데식 돔 (12/14 사용자 사진 참고) ─────
// 삼각형 면(정이십면체를 2번 나눈 것의 위쪽 반, 약 170개)이 면마다 살짝 다른 하늘색 유리처럼 보임 + 아래 테두리 + 옅은 면 경계선.
// 부담: 삼각형 170개 · 조각 셰이더는 곱셈 몇 개(육각 무늬 계산 없음) · 맞은 칸은 '면 가운데' 거리로 면째로 밝힘
const VERT = /* glsl */`
attribute vec3 aFace;
attribute vec3 aBary;
varying vec3 vP;
varying vec3 vF;
varying vec3 vB;
varying float vFres;
void main() {
  vP = position;
  vF = aFace;
  vB = aBary;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * aFace);
  vFres = 1.0 - abs(dot(n, normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform float uTime, uA, uVis, uBase;
uniform vec4 uHit[${MAX_HITS}];
uniform float uHitP[${MAX_HITS}];
varying vec3 vP;
varying vec3 vF;
varying vec3 vB;
varying float vFres;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  float rnd = hash(floor(vF * 97.0));
  // 평소: 면마다 다른 옅은 유리 + 한쪽에서 비치는 하이라이트 면 + 가장자리(프레넬) + 면 경계선 + 아래 테두리
  float lit = max(dot(vF, normalize(vec3(0.55, 0.6, 0.45))), 0.0);
  float spec = pow(lit, 14.0);
  float edgeD = min(min(vB.x, vB.y), vB.z);
  float edge = 1.0 - smoothstep(0.0, 0.035, edgeD);
  float rim = smoothstep(0.06, 0.0, vP.y);
  float I = (0.028 + rnd * 0.028 + spec * 0.10 + vFres * vFres * 0.07 + edge * 0.035 + rim * 0.12) * uBase;
  // 솟아오르기: 아래에서 위로 드러남 + 앞머리 빛
  float rv = uA * 1.1;
  I = I * smoothstep(rv, rv - 0.05, vP.y) + (uA < 1.0 ? exp(-pow((vP.y - rv) / 0.04, 2.0)) * 0.35 : 0.0);
  // 맞은 자리: 가까운 면들이 통째로 밝아짐 + 퍼지는 물결 + 흰 번쩍
  float hitA = 0.0, white = 0.0;
  for (int n = 0; n < ${MAX_HITS}; n++) {
    vec4 h = uHit[n];
    float age = uTime - h.w;
    if (age < 0.0 || age > ${HIT_LIFE.toFixed(2)}) continue;
    float p = uHitP[n];
    float dc = distance(vF, h.xyz) * ${SHIELD_R.toFixed(1)};
    float df = distance(vP, h.xyz) * ${SHIELD_R.toFixed(1)};
    float R = 1.3 + 1.7 * p;
    float life = exp(-age * 2.4);
    hitA += exp(-dc * dc / (R * R)) * life * (0.6 + 0.4 * rnd) * (0.7 + 0.6 * edge);
    hitA += exp(-pow((df - age * (6.0 + 3.0 * p)) / (0.5 + 0.3 * p), 2.0)) * exp(-age * 2.0) * 0.25;
    white += exp(-df * df / 0.5) * exp(-age * 7.0);
  }
  I += hitA * 0.7 + white * 0.7;
  vec3 col = mix(vec3(0.42, 0.78, 0.95), vec3(0.62, 0.88, 1.0), rnd * 0.6 + spec);
  col = mix(col, vec3(0.88, 0.97, 1.0), clamp(hitA * 0.8 + white, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(I * uVis, 0.0, 0.9));
}`;

// 위쪽 반 지오데식 돔 (반지름 1, 바닥 y = 0) — 땅 아래로 내려간 꼭짓점은 바닥 둘레로 올려 붙임
function domeGeo() {
  const ico = new THREE.IcosahedronGeometry(1, 2).toNonIndexed();
  ico.rotateZ(Math.atan2(1, (1 + Math.sqrt(5)) / 2)); // 꼭짓점 하나를 맨 위로
  const src = ico.attributes.position, pos = [], face = [], bary = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], c = new THREE.Vector3();
  const B = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let i = 0; i < src.count; i += 3) {
    let up = 0;
    for (let j = 0; j < 3; j++) { v[j].fromBufferAttribute(src, i + j); if (v[j].y > 1e-3) up++; }
    if (!up) continue;
    for (const p of v) if (p.y < 0) { p.y = 0; const L = Math.hypot(p.x, p.z) || 1; p.x /= L; p.z /= L; }
    c.copy(v[0]).add(v[1]).add(v[2]).normalize();
    for (let j = 0; j < 3; j++) { pos.push(v[j].x, v[j].y, v[j].z); face.push(c.x, c.y, c.z); bary.push(...B[j]); }
  }
  ico.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 3));
  g.setAttribute('aBary', new THREE.Float32BufferAttribute(bary, 3));
  g.computeBoundingSphere();
  return g;
}

let geo = null;
const domes = new Map(); // 탁구대 번호 → { mesh, u, a, on, hits: [{x,y,z,t,p}], x, z }
let grpS = null;

function makeDome() {
  if (!geo) geo = domeGeo();
  const u = {
    uTime: { value: 0 }, uA: { value: 0 }, uVis: { value: 1 }, uBase: { value: BASE },
    uHit: { value: Array.from({ length: MAX_HITS }, () => new THREE.Vector4(0, 0, 0, -99)) },
    uHitP: { value: new Array(MAX_HITS).fill(0) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(SHIELD_R);
  mesh.renderOrder = 6;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.noCast = true;
  mesh.userData.noFocus = true;
  mesh.raycast = () => {}; // 눌러도 걸리지 않게 (탁구대·사람 누르기 그대로)
  return { mesh, u, a: 0, vis: 1, hits: [], n: 0 };
}

// 눈덩이가 돔에 맞음 (보기만): 그 자리 빛 + 물결
export function shieldHit(i, x, y, z, p = 0) {
  const d = domes.get(i);
  if (!d) return;
  const now = performance.now() / 1000;
  const v = d.u.uHit.value[d.n % MAX_HITS];
  const lx = (x - d.mesh.position.x) / SHIELD_R, ly = (y - d.mesh.position.y) / SHIELD_R, lz = (z - d.mesh.position.z) / SHIELD_R;
  const L = Math.hypot(lx, ly, lz) || 1;
  v.set(lx / L, Math.max(0, ly / L), lz / L, now);
  d.u.uHitP.value[d.n % MAX_HITS] = p;
  d.n++;
}

// 매 프레임 (snowball.js frame에서): 경기 중인 탁구대에 돔을 세우고·거두고, 시간 넘김
export function shieldFrame(dt) {
  const view = plazaApi.view;
  if (!view?.root) return;
  if (!grpS) { grpS = new THREE.Group(); grpS.name = 'xmas-snow-shield'; grpS.userData.noCast = true; view.root.add(grpS); }
  const now = performance.now() / 1000;
  const on = new Set();
  const myP = plazaApi.pos?.();
  for (const s of shieldZones()) {
    on.add(s.i);
    let d = domes.get(s.i);
    if (!d) { d = makeDome(); domes.set(s.i, d); grpS.add(d.mesh); }
    d.mesh.position.set(s.x, s.y, s.z);
    d.on = true;
  }
  for (const [i, d] of domes) {
    if (!on.has(i)) d.on = false;
    d.a = Math.max(0, Math.min(1, d.a + (d.on ? dt / APPEAR_S : -dt / 0.5)));
    // 내가 돔 안이면(거품 관전) 숨김
    const inMe = myP && Math.hypot(myP[0] - d.mesh.position.x, myP[1] - d.mesh.position.z) < SHIELD_R + 0.6;
    d.vis += ((inMe ? 0 : 1) - d.vis) * Math.min(1, dt * 6);
    d.u.uTime.value = now;
    d.u.uA.value = d.on ? d.a : 1;
    d.u.uVis.value = d.vis * (d.on ? 1 : d.a);
    d.mesh.visible = d.a > 0 && d.vis > 0.01;
    if (!d.on && d.a <= 0) { grpS.remove(d.mesh); d.mesh.material.dispose(); domes.delete(i); }
  }
}
export const shieldDebug = { domes, shieldZones, shieldCut };
