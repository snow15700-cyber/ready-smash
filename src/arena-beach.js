// 해변(고급): 모래사장 위 탁구대. 왼쪽(-x) = 밀려왔다 빠지는 바다, 오른쪽 = 야자수·나무 산책길,
// A팀 쪽 끝 = 인명구조 망루, B팀 쪽 끝 = 해변 매점, 파라솔·선베드·비치볼(가만히)·모래성·서핑보드
// 모래·물건 모양과 그늘 = src/look/rooms/beach/ (docs/dev/graphics/beach.md). 여기는 바다·하늘·글씨 판·움직이는 것, 빛·색감
import * as THREE from 'three';
import { seeded, canvasTex, glowSprite, std, textTex } from './arena-kit.js';
import { lite } from './plazaLook.js';
import { roomLook } from './look/build.js';
import { BEACH_SHORE } from './look/floors.js';
import { SHOP, TOWER, room } from './look/rooms/beach/parts.js';
import lightUrl from './look/rooms/beach/light.webp';

const SHORE = -7.35; // 물가 (x) 가운데

// 하늘: 위로 갈수록 짙은 파랑 + 뭉게구름. 가로 = 방향, 세로 = 올려다본 각도(지평선 0 ~ 꼭대기 1)
function skyTex() {
  const W = 2048, H = 1024, rnd = seeded(12), t = canvasTex(W, H, (g) => {
    const gr = g.createLinearGradient(0, H, 0, 0);
    for (const [k, c] of [[0, '#cfeeff'], [0.04, '#b0e0fd'], [0.13, '#74c2f8'], [0.32, '#3f9eee'], [1, '#1c6fd2']]) gr.addColorStop(k, c);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const puff = (x, y, r, c, a) => { for (const dx of [-W, 0, W]) { if (x + dx < -r || x + dx > W + r) continue; const q = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.45, `rgba(${c},${a * 0.75})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y - r, r * 2, r * 2); } };
    const cloud = (x, y, w, a = 1) => { // 아래는 평평하고 푸르스름하게, 위는 몽글몽글
      const ps = []; for (let i = 0; i < 34; i++) { const k = rnd() * 2 - 1, top = (1 - Math.abs(k) ** 1.5) * w * 0.46; ps.push([x + k * w * 0.5, y - rnd() ** 0.8 * top, w * (0.05 + 0.10 * (1 - k * k) * (0.5 + rnd() * 0.5))]); }
      for (const [a0, b, r] of ps) puff(a0, b + r * 0.35, r * 1.15, '176,208,232', 0.20 * a);
      for (const [a0, b, r] of ps) puff(a0 - r * 0.1, b, r, '255,255,255', 0.34 * a);
      for (const [a0, b, r] of ps) puff(a0 - r * 0.25, b - r * 0.3, r * 0.6, '255,253,246', 0.42 * a);
    };
    const at = (deg, el) => [((deg / 360 + 1) % 1) * W, H - (el / 90) * H];
    // 방향: 0 = A팀 쪽(-z), 90 = 오른쪽(+x)
    for (const [d, el, w, a] of [[-31, 9.5, 150, 1], [-39, 6.6, 110, 0.9], [-20, 5.2, 120, 0.8], [-5, 4.2, 100, 0.75], [6, 6.5, 110, 0.9], [21, 16.5, 170, 1], [31, 15.5, 90, 0.8], [13, 13.5, 40, 0.6], [44, 7, 130, 0.8], [62, 11, 170, 0.9], [85, 6, 140, 0.8], [108, 15, 190, 0.95],
      [135, 7, 150, 0.85], [158, 11, 170, 0.95], [180, 5.5, 130, 0.8], [203, 14, 180, 0.95], [226, 7, 140, 0.8], [250, 11, 150, 0.85], [276, 6, 160, 0.85], [296, 13, 130, 0.8], [-52, 14, 120, 0.7]]) cloud(...at(d, el), w * 0.62, a);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
function makeSky() {
  const geo = new THREE.SphereGeometry(330, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, Math.max(0.002, Math.asin(Math.max(-1, Math.min(1, p.getY(i) / 330))) / (Math.PI / 2)));
  for (let i = 0; i < p.count; i++) uv.setX(i, 0.75 - uv.getX(i)); // 그림의 0 = -z, 오른쪽으로 돌수록 +x
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  uv.needsUpdate = true; m.material.color.setScalar(1.1); m.renderOrder = -10;
  return m;
}

// 바다: 판 하나에 셰이더로 물결·물빛·부서지는 파도·물가 거품 (꼭짓점을 안 움직여 매 프레임 계산이 없음)
function makeSea(uT, uFine) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, fog: false, depthWrite: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT, uFine });
    s.vertexShader = s.vertexShader.replace('#include <common>', 'varying vec3 vSp;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvSp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `varying vec3 vSp; uniform float uT, uFine;
float sh2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 sn(vec2 q) { vec2 c = floor(q), w = q - c, s = w * w * (3.0 - 2.0 * w), d = 6.0 * w * (1.0 - w); float A = sh2(c), B = sh2(c + vec2(1.0, 0.0)), C = sh2(c + vec2(0.0, 1.0)), D = sh2(c + 1.0), k = A - B - C + D; return vec3(A + (B - A) * s.x + (C - A) * s.y + k * s.x * s.y, d * vec2(B - A + k * s.y, C - A + k * s.x)); }
#include <common>`).replace(/vec3 outgoingLight = [^;]+;/, `
vec2 p = vSp.xz; vec3 camL = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz, V = camL - vSp; float dist = length(V); V /= dist;
float z = p.y, d = (${BEACH_SHORE('z')}) - p.x; // 물가에서 바다 쪽으로 나간 거리
vec3 n1 = sn(vec2(p.x * 0.35 + uT * 0.35, z * 0.16 + uT * 0.05)), n2 = sn(vec2(p.x * 1.1 + uT * 0.7, z * 0.62 - uT * 0.2)), n3 = uFine > 0.5 ? sn(p * vec2(3.4, 2.1) + vec2(uT * 1.1, uT * 0.5)) : vec3(0.5, 0.0, 0.0), n4 = sn(vec2(p.x * 0.11 + uT * 0.12, z * 0.05));
float fd = 1.0 / (1.0 + dist * 0.035), calm = smoothstep(0.0, 5.0, d);
vec2 g = (n1.yz * vec2(0.35, 0.16) * 0.55 + n2.yz * vec2(1.1, 0.62) * 0.16 + n3.yz * vec2(3.4, 2.1) * 0.035) * fd * mix(0.35, 1.0, calm);
// 물마루: 물가로 다가오며 가팔라짐
float ph = d / (5.2 + d * 0.10) + uT * 0.11 + n4.x * 1.3 + 0.10 * sin(z * 0.19), cr = fract(ph), id = floor(ph), wv = smoothstep(0.0, 0.10, cr) * (1.0 - smoothstep(0.10, 0.60, cr)), front = smoothstep(0.88, 1.0, cr) + (1.0 - smoothstep(0.0, 0.07, cr)); front = min(front, 1.0);
float zone = smoothstep(1.2, 3.2, d) * (1.0 - smoothstep(20.0, 46.0, d)), brk = smoothstep(0.50, 0.72, sn(vec2(z * 0.16 + id * 7.3, id * 3.1 + uT * 0.10)).x) * (1.0 - smoothstep(10.0, 24.0, d));
g.x += (front * 0.30 - wv * 0.10) * zone * fd;
vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
// 물빛: 얕은 옥색 → 깊은 파랑
vec3 c1 = vec3(0.36, 0.74, 0.62), c2 = vec3(0.045, 0.44, 0.46), c3 = vec3(0.008, 0.215, 0.39), c4 = vec3(0.004, 0.095, 0.27);
float dp = d + (n1.x - 0.5) * 2.2; vec3 w = mix(c1, c2, smoothstep(0.0, 7.5, dp)); w = mix(w, c3, smoothstep(6.0, 28.0, dp)); w = mix(w, c4, smoothstep(24.0, 95.0, d));
w *= 0.86 + 0.26 * n1.x + 0.10 * (n2.x - 0.5) * fd; w = mix(w, w * vec3(0.62, 0.86, 0.90), front * zone * 0.55); w += vec3(0.05, 0.17, 0.14) * wv * zone;
float f = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0); vec3 R = reflect(-V, N); vec3 sky = mix(vec3(0.50, 0.74, 0.90), vec3(0.14, 0.40, 0.76), smoothstep(0.02, 0.5, R.y));
vec3 col = mix(w, sky, min(f, 0.30));
vec3 S = normalize(vec3(-0.80, 0.42, -0.42)); float sp = pow(max(dot(normalize(R + vec3(0.0, 0.02, 0.0)), S), 0.0), 26.0); // 반짝임: 물결 꼭대기의 작은 점
if (uFine > 0.5) { vec2 q = p * vec2(2.6, 1.7) * mix(1.0, 0.25, smoothstep(25.0, 90.0, dist)); vec2 c = floor(q); float tw = sh2(c + floor(uT * 1.6 + sh2(c) * 9.0) * 0.37); float dot1 = 1.0 - smoothstep(0.05, 0.30, length(fract(q) - 0.5)); col += vec3(1.0, 0.98, 0.92) * step(0.955, tw) * dot1 * (0.12 + 1.6 * sp) * smoothstep(4.0, 14.0, d); }
col += vec3(1.0, 0.95, 0.85) * sp * 0.10;
// 거품: 레이스처럼 구멍 숭숭 (물가 두 줄 + 부서지는 물마루)
float l1 = sn(p * vec2(2.3, 1.9) + vec2(uT * 0.25, n1.x * 2.0)).x, l2 = uFine > 0.5 ? sn(p * vec2(6.5, 5.3) - uT * 0.2).x : 0.5, lace = 0.62 * abs(l1 * 2.0 - 1.0) + 0.38 * abs(l2 * 2.0 - 1.0);
float tide = 0.62 * sin(uT * 0.55 + sin(z * 0.21) * 1.4) + 0.22 * sin(uT * 0.9 + z * 0.13), e = d + 0.55 + tide + (l1 - 0.5) * 0.35; // 물 끝선이 밀려왔다 빠짐
float edge = smoothstep(0.0, 0.05, e) * (1.0 - smoothstep(0.10, 0.55, e)), veil = smoothstep(0.1, 0.6, e) * (1.0 - smoothstep(0.7, 3.4, e)) * (1.0 - smoothstep(0.10, 0.34, lace));
float e2 = d - 2.7 - 0.9 * sin(uT * 0.33 + z * 0.16) - (l1 - 0.5) * 0.8, line2 = smoothstep(-0.05, 0.10, e2) * (1.0 - smoothstep(0.15, 1.7, e2)) * (1.0 - smoothstep(0.22, 0.55, lace));
float caps = (front + wv * 0.55) * brk * zone * (1.0 - smoothstep(0.30, 0.75, lace)), far2 = front * smoothstep(0.60, 0.80, n2.x * 0.5 + sn(vec2(z * 0.09 + id, id * 1.7)).x * 0.5) * smoothstep(12.0, 20.0, d) * (1.0 - smoothstep(60.0, 130.0, d)) * 0.35;
float foam = clamp(edge * 0.95 + veil * 0.75 + line2 * 0.85 + caps * 0.95 + far2, 0.0, 1.0);
col = mix(col, vec3(0.93, 0.96, 0.95) * (0.84 + 0.20 * l2), foam);
col = mix(col, vec3(0.30, 0.55, 0.76), smoothstep(150.0, 420.0, dist) * 0.5);
diffuseColor.a = max(smoothstep(0.0, 0.12, e) * mix(0.30, 1.0, smoothstep(0.0, 6.5, e)), foam) * smoothstep(-0.02, 0.03, e);
vec3 outgoingLight = col * diffuse;`).replace('void main() {', 'uniform mat4 modelMatrix;\nvoid main() {');
  };
  m.customProgramCacheKey = () => 'beach-sea';
  const geo = new THREE.PlaneGeometry(400, 520, 8, 8); geo.rotateX(-Math.PI / 2); geo.translate(-5.6 - 200, 0, 0);
  const sea = new THREE.Mesh(geo, m); sea.position.y = 0.014; sea.renderOrder = 1; sea.userData.noBake = true;
  sea.onBeforeRender = () => { uFine.value = lite.step < 3 ? 1 : 0; }; // 느린 PC는 잔물결·반짝임을 뺌
  return sea;
}

function makeGull() {
  const g = new THREE.Group(), w = std(0xffffff, { side: THREE.DoubleSide }), gr = std(0xe4e9ee, { side: THREE.DoubleSide }), bk = std(0x34383f, { side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), w); body.scale.set(1, 0.9, 2.5); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), w); head.position.set(0, 0.035, 0.26); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 6), std(0xf2a21e)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.02, 0.35); g.add(beak);
  const tail = new THREE.Mesh(new THREE.CircleGeometry(0.13, 6, Math.PI * 1.25, Math.PI * 0.5), w); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0.01, -0.16); tail.rotation.z = Math.PI; g.add(tail);
  const wings = [-1, 1].map((sd) => {
    const p = new THREE.Group(); p.position.set(sd * 0.05, 0.03, 0); g.add(p);
    const part = (pts, m) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(sd * x, y))), k = new THREE.Mesh(new THREE.ShapeGeometry(s), m); k.rotation.x = Math.PI / 2; p.add(k); };
    part([[0, -0.11], [0.32, -0.08], [0.60, -0.10], [0.60, 0.05], [0.34, 0.14], [0, 0.10]], sd > 0 ? w : gr); part([[0.60, -0.10], [0.86, -0.17], [0.60, 0.05]], bk);
    return p;
  });
  g.userData.wings = wings;
  return g;
}

export function buildBeach({ renderer, keepOut } = {}) {
  const rnd = seeded(33), sky = makeSky(), envSky = new THREE.Mesh(sky.geometry, sky.material); envSky.scale.setScalar(0.15); // 탁구대·젖은 모래에 비칠 하늘
  const { root, u } = roomLook(renderer, room, lightUrl, envSky);
  u.uBox.value.set(90, 60, 90); u.uShade.value = 0.55; // 비친 하늘이 멀리 있게 · 해가 밝아 선수 그림자도 또렷하게
  if (keepOut) { // 🏠 내 집 창밖으로 쓸 때: 집이 놓일 땅의 물건을 뺌 (한 덩어리라 물건 자리 piv로 골라냄)
    const rest = root.children[1], g = rest.geometry.clone(), a = g.attributes.piv, i0 = g.index.array, out = [], [x0, z0, x1, z1] = keepOut;
    for (let i = 0; i < i0.length; i += 3) { const v = i0[i], x = a.getX(v), z = a.getZ(v); if (a.getW(v) > 0.5 || x < x0 || x > x1 || z < z0 || z > z1) out.push(i0[i], i0[i + 1], i0[i + 2]); }
    g.setIndex(out); rest.geometry = g;
  }
  root.add(sky);
  const sunPos = new THREE.Vector3(-175, 185, 105);
  const sg = glowSprite(0xfff6d8, 120, 0.9); sg.material = sg.material.clone(); sg.material.fog = false; sg.position.copy(sunPos); root.add(sg);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false })); sunDisc.position.copy(sunPos); root.add(sunDisc);

  const uT = { value: 0 }, sea = makeSea(uT, { value: 1 });
  root.add(sea);

  // ---------- 부표 줄 + 돛단배 + 먼 섬 ----------
  const buoyM = std(0xf47a1c, { roughness: 0.45 }), buoys = [];
  for (let z = -72; z <= 60; z += 6) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), buoyM); b.position.set(SHORE - 24, 0.12, z); root.add(b); buoys.push(b); }
  const rope = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 132), std(0xe8e2d4)); rope.position.set(SHORE - 24, 0.05, -6); root.add(rope);
  const boat = new THREE.Group(), white = std(0xf6f7f5, { side: THREE.DoubleSide });
  { // 앞뒤가 뾰족하게 들린 배 몸통
    const N = 14, pos = [], idx = [], P = (i, j) => { const k = i / N * 2 - 1, w = 0.85 * Math.pow(Math.max(0, 1 - Math.abs(k) ** (k > 0 ? 1.9 : 4)), 0.7), y = 0.72 + 0.22 * k * k, q = j / 6 * Math.PI; return [k * 2.8, y - Math.sin(q) * (0.85 - 0.25 * Math.abs(k)), Math.cos(q) * w]; };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= 6; j++) pos.push(...P(i, j));
    for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
    for (let i = 0; i < N; i++) { const a = i * 7, b = a + 6; idx.push(a, b, a + 7, b, b + 7, a + 7); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); boat.add(new THREE.Mesh(g, white));
  }
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.8), std(0xe9e4da)); cabin.position.set(0.2, 1.0, 0); boat.add(cabin);
  const band = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.62), std(0x3f6f9f)); band.position.set(-0.3, 0.58, 0); boat.add(band);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 7.2, 8), std(0x8a6a4c)); mast.position.set(0.3, 4.1, 0); boat.add(mast);
  const sail = (tip, back, y0, bulge, c) => { // 바람을 받아 볼록한 세모 돛
    const N = 8, pos = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const v = i / N, k = j / N * (1 - v); pos.push(0.3 + tip[0] * v + back * k, y0 + tip[1] * v, bulge * Math.sin(Math.PI * Math.min(1, k * 1.3 + 0.05)) * (1 - v)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); boat.add(new THREE.Mesh(g, std(c, { side: THREE.DoubleSide, roughness: 1 })));
  };
  sail([0, 6.0], -2.7, 1.5, 0.45, 0xf4f1ea); sail([0, 5.6], 2.3, 1.2, 0.4, 0xdfe6ec);
  boat.position.set(SHORE - 70, 0, -30); boat.scale.setScalar(1.3); root.add(boat);
  // 먼 섬: 안개 낀 언덕 두 겹
  const isl = (x, z, r, h, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })); m.scale.y = h / r; m.position.set(x, -0.5, z); root.add(m); };
  isl(-232, 70, 20, 7, 0x6fa39a); isl(-245, 96, 28, 5, 0x86b2b4);

  // ---------- 글씨 판 (빛 계산 없이 그 자리 밝기로) ----------
  const plate = (w, h, map, tone, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone })); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); };
  plate(1.6, 0.45, textTex('🛟 안전요원', { w: 384, h: 108, bg: '#ffffff', color: '#d6353a', font: 'bold 62px sans-serif' }), '#e2ddd2', TOWER[0], 2.95, TOWER[1] + 1.022);
  plate(3.2, 0.7, textTex('🍧 해변 매점', { w: 512, h: 112, bg: '#2b6cd9', color: '#ffffff', font: 'bold 66px sans-serif' }), '#c9ccd2', SHOP[0], 3.12, SHOP[1] - 1.6, Math.PI);

  // ---------- 갈매기 ----------
  const gulls = [];
  for (let i = 0; i < 6; i++) {
    const g = makeGull(); g.scale.setScalar(1.15);
    g.userData.c = new THREE.Vector3(-8 - rnd() * 20, 7 + rnd() * 6, (rnd() - 0.5) * 40);
    g.userData.r = 6 + rnd() * 8; g.userData.ph = rnd() * 6.28; g.userData.sp = 0.25 + rnd() * 0.2;
    root.add(g); gulls.push(g);
  }

  return {
    root, look: true,
    crowd: [4.4, 5.3], // 관중 앞줄·뒷줄 (탁구대 옆 가장자리에서 m): 파라솔·선베드 뒤에 서게 (crowd.js)
    walls: { x0: -8, x1: 8, z0: -8, z1: 8 }, // 벽 없음 = 거품 크기까지 (예전과 같음)
    sky: '#c4e6f7', fog: [90, 400], far: 460,
    light: { hemi: ['#f3f8ff', '#e8cfa0', 1.5], sun: ['#fff3da', 2.3, [-5, 10, 3]], radius: 2 },
    grade: { amt: 0.55, exposure: 1.0, vig: 0.12, shade: '#ecf4fb', high: '#fffaf0' },
    tick(t) {
      uT.value = t;
      for (const b of buoys) b.position.y = 0.12 + Math.sin(t * 1.4 + b.position.z * 0.3) * 0.08;
      boat.position.y = Math.sin(t * 0.9) * 0.15; boat.rotation.x = Math.sin(t * 0.7) * 0.05; boat.rotation.z = Math.sin(t * 0.5) * 0.03;
      boat.position.z = -30 + Math.sin(t * 0.03) * 25;
      for (const g of gulls) {
        const { c, r, ph, sp: s, wings } = g.userData, a = t * s + ph;
        g.position.set(c.x + Math.cos(a) * r, c.y + Math.sin(t * 0.8 + ph) * 0.8, c.z + Math.sin(a) * r);
        g.rotation.set(0, -a, Math.sin(a) * 0.2 - 0.2);
        const f = Math.sin(t * 7 + ph) * 0.4;
        wings[0].rotation.z = -f - 0.12; wings[1].rotation.z = f + 0.12;
      }
    },
  };
}
