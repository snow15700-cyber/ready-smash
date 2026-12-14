// 🛡️ 경기 중인 탁구대 눈싸움 보호막 (docs/dev/snowball.md 3장)
// - 경기 중인 탁구대(불꽃 원과 같은 반지름 BUBBLE_IN = 6m)를 반구 모양 육각 무늬 에너지 돔이 감쌈
// - 평소엔 거의 투명(약 10%) · 눈덩이가 맞으면 맞은 자리 육각 칸들이 밝게 빛나고 물결이 퍼짐
// - 판정: 눈덩이가 날아가는 길(포물선)이 돔에 처음 닿는 곳에서 부서짐 — 던진 곳·목표·세기만으로 정해지므로
//   모든 화면이 같은 곳에서 막음(메시지 추가 없음). 돔 안에서는 던질 수 없음(snowball.js)
// - 내가 돔 안에 있으면(거품 관전) 돔을 숨김 — 관전 화면을 가리지 않게
import * as THREE from 'three';
import { BUBBLE_IN, PLAZA } from '../arena-plaza.js';
import { plazaApi } from '../ui/plazaAddons.js';

// ⭐ 보호막 숫자 (여기만 바꾸면 됨)
export const SHIELD_R = BUBBLE_IN; // 반지름(m) — 불꽃 원과 같게
const BASE = 0.8; // 평소 진하기 배수 (사용자 확정 12/14: 거의 투명, 약 10%)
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

// ───── 그림 ─────
const VERT = /* glsl */`
varying vec3 vP;
varying vec3 vN;
varying vec3 vV;
void main() {
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
#define PI 3.14159265
#define CELLS 42.0
#define ROWK 6.666
uniform float uTime, uA, uVis, uBase;
uniform vec4 uHit[${MAX_HITS}];
uniform float uHitP[${MAX_HITS}];
varying vec3 vP;
varying vec3 vN;
varying vec3 vV;
float hexDist(vec2 p) { p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.732))), p.x); }
vec4 hexC(vec2 uv) {
  vec2 r = vec2(1.0, 1.732), h = r * 0.5;
  vec2 a = mod(uv, r) - h, b = mod(uv - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  return vec4(g, uv - g);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 domeAt(vec2 c) { // 칸 가운데 uv → 반지름 1 돔 위 점
  float az = c.x / CELLS * 2.0 * PI, el = min(c.y / ROWK, PI * 0.5);
  return vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
}
void main() {
  float az = atan(vP.z, vP.x);
  float el = asin(clamp(vP.y, 0.0, 1.0));
  vec2 uv = vec2(az / (2.0 * PI) * CELLS, el * ROWK);
  vec4 hc = hexC(uv);
  float hd = hexDist(hc.xy);
  float edge = smoothstep(0.42, 0.49, hd); // 칸 테두리 = 1
  float rnd = hash(hc.zw);
  // 평소: 옅은 막 + 육각 테두리 + 가장자리(프레넬) + 아래에서 위로 천천히 훑는 빛 + 칸 하나씩 반짝
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
  float sweep = pow(0.5 + 0.5 * sin(el * 5.0 - uTime * 1.4 + rnd * 0.6), 10.0);
  float twk = step(0.985, hash(hc.zw + floor(uTime * 1.5))) * (0.5 + 0.5 * sin(uTime * 9.0 + rnd * 6.28));
  float foot = smoothstep(0.16, 0.0, el);
  float I = (0.035 + edge * 0.09 + fres * 0.12 + sweep * (0.03 + edge * 0.12) + twk * 0.06 + foot * (0.08 + edge * 0.12)) * uBase;
  // 솟아오르기: 아래에서 위로 드러남 + 앞머리 빛
  float rv = uA * 1.75;
  float mask = smoothstep(rv, rv - 0.08, el);
  float front = uA < 1.0 ? exp(-pow((el - rv) / 0.05, 2.0)) * 0.7 : 0.0;
  I = I * mask + front;
  // 맞은 자리: 가까운 육각 칸들이 통째로 빛남 + 퍼지는 물결 + 가운데 흰 번쩍
  float hitA = 0.0, white = 0.0;
  vec3 cellP = domeAt(hc.zw);
  for (int n = 0; n < ${MAX_HITS}; n++) {
    vec4 h = uHit[n];
    float age = uTime - h.w;
    if (age < 0.0 || age > ${HIT_LIFE.toFixed(2)}) continue;
    float p = uHitP[n];
    float dc = distance(cellP, h.xyz) * ${SHIELD_R.toFixed(1)}; // 칸 가운데까지(m)
    float df = distance(vP, h.xyz) * ${SHIELD_R.toFixed(1)}; // 이 점까지(m)
    float R = 1.1 + 1.6 * p;
    float life = exp(-age * 2.4);
    float cell = exp(-dc * dc / (R * R)) * life * (0.55 + 0.45 * rnd);
    float ring = exp(-pow((df - age * (6.0 + 3.0 * p)) / (0.45 + 0.3 * p), 2.0)) * exp(-age * 1.8);
    hitA += cell * (0.45 + 0.55 * edge) + ring * (0.18 + 0.5 * edge);
    white += exp(-df * df / 0.5) * exp(-age * 7.0);
  }
  I += hitA * 0.95 + white * 0.8;
  vec3 col = mix(vec3(0.30, 0.62, 1.0), vec3(0.58, 0.46, 1.0), rnd * 0.55 + sweep * 0.25);
  col = mix(col, vec3(0.80, 0.92, 1.0), clamp(hitA * 0.7 + white, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(I * uVis, 0.0, 0.95));
}`;

let geo = null;
const domes = new Map(); // 탁구대 번호 → { mesh, u, a, on, hits: [{x,y,z,t,p}], x, z }
let grpS = null;

function makeDome() {
  if (!geo) geo = new THREE.SphereGeometry(1, 72, 24, 0, Math.PI * 2, 0, Math.PI / 2);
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
