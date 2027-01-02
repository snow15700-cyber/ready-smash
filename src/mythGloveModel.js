// ☄️ 황금 장갑 모형 (mythGlove.js가 씀). 손바닥 가운데 = 원점, 손가락은 +y, 손바닥은 -z(상대 쪽), 손등은 +z, 엄지는 -x (오른손)
// 통째로 한 덩어리·한 재질(그리는 횟수 1번): 손가락은 뼈 16개로 굽히고, 빛나는 곳은 꼭짓점에 적어 둠
//   aFx = [쇠 느낌(비침), 별자리 선 밝기, 별 보석 밝기]
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, shared } from './util.js';

const GOLD = '#c98a24', BRIGHT = '#f0bd52', DEEP = '#7a4a12', HIDE = '#2c1b40', HIDE2 = '#3d2858', STAR = '#8f5cff', PALE = '#d9c4ff', THREAD = '#8b78b4', INK = '#150c20';
const PI = Math.PI, CZ = 0.025; // CZ = 손 두께의 가운데
const V3 = THREE.Vector3, E = (x, y, z, o = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, o));
const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(new V3(x, y, z), E(rx, ry, rz), new V3(...s));
const I = M(0, 0, 0);
const along = (dir, out) => { const y = new V3(...dir).normalize(), x = y.clone().cross(new V3(...out)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); }; // 마디가 dir로 뻗고 등이 out을 보게

// 손가락: 밑동 자리 · 벌어진 각도 · 마디 길이 3개 · 굵기. 엄지는 따로(밑동 방향이 폈을 때/쥐었을 때 다름)
export const FINGERS = [
  { at: [-0.0385, 0.044, CZ], tilt: 0.13, len: [0.034, 0.024, 0.024], r: 0.0126 },
  { at: [-0.0125, 0.049, CZ], tilt: 0.035, len: [0.038, 0.027, 0.025], r: 0.013 },
  { at: [0.0135, 0.046, CZ], tilt: -0.06, len: [0.035, 0.025, 0.025], r: 0.0127 },
  { at: [0.038, 0.037, CZ], tilt: -0.19, len: [0.027, 0.02, 0.022], r: 0.0115 },
];
export const THUMB = { at: [-0.037, -0.028, CZ - 0.003], len: [0.036, 0.03, 0.027], r: 0.0145, open: E(-0.35, 0.75, 0.86, 'ZYX'), fist: along([-0.3, 0.52, -0.8], [-0.86, -0.1, -0.1]) };

// 단면을 이어 만든 껍데기. rows: [y, x가운데, z가운데, 좌우 반, 앞뒤 반]. a0~a1 = 손등(+z)에서 잰 각도, th > 0이면 두께가 있는 판
function shell(rows, { a0 = -PI, a1 = PI, n = 12, e = 0.82, th = 0, warp = null, cap = 0 } = {}) {
  const P = [], uv = [], ix = [], full = a1 - a0 > 6.2;
  const pt = ([y, cx, cz, rx, rz], a, d) => { const S = Math.sin(a), C = Math.cos(a), p = [cx + Math.sign(S) * Math.abs(S) ** e * (rx - d), y, cz + Math.sign(C) * Math.abs(C) ** e * (rz - d)]; return warp ? warp(p, a) : p; };
  const sheet = (list, d, flip) => { const b = P.length / 3; list.forEach((r, i) => { for (let k = 0; k <= n; k++) { P.push(...pt(r, a0 + (a1 - a0) * k / n, d)); uv.push(k / n, i / (list.length - 1)); } }); for (let i = 0; i < list.length - 1; i++) for (let k = 0; k < n; k++) { const q = b + i * (n + 1) + k, w = q + n + 1; flip ? ix.push(q, w, q + 1, q + 1, w, w + 1) : ix.push(q, q + 1, w, q + 1, w + 1, w); } };
  sheet(rows, 0);
  if (th) { // 안쪽 면은 가장자리 두 줄만 이어 가볍게 + 위아래·옆 마구리
    const A = rows[0], Z = rows[rows.length - 1]; sheet([A, Z], th, true);
    for (const [r, flip] of [[A, true], [Z, false]]) { const b = P.length / 3; for (const d of [0, th]) for (let k = 0; k <= n; k++) { P.push(...pt(r, a0 + (a1 - a0) * k / n, d)); uv.push(k / n, 0); } for (let k = 0; k < n; k++) { const q = b + k, w = q + n + 1; flip ? ix.push(q, w, q + 1, q + 1, w, w + 1) : ix.push(q, q + 1, w, q + 1, w + 1, w); } }
    if (!full) for (const [a, flip] of [[a0, false], [a1, true]]) { const b = P.length / 3; for (const r of rows) for (const d of [0, th]) { P.push(...pt(r, a, d)); uv.push(0, 0); } for (let i = 0; i < rows.length - 1; i++) { const q = b + i * 2; flip ? ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) : ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  }
  if (cap) { const r = rows[rows.length - 1], b = P.length / 3; P.push(...(warp || ((p) => p))([r[1], r[0] + cap, r[2]], 0)); uv.push(0.5, 1); for (let k = 0; k < n; k++) { const q = (rows.length - 1) * (n + 1) + k; ix.push(q, q + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
// 여덟 갈래 별(긴 갈래 넷 + 짧은 갈래 넷), 가운데가 솟은 결정. 앞 = +z
function starGem(R, r2, r1, h) {
  const P = [], N = 16; const at = (i) => { const a = (i / N) * PI * 2, r = i % 4 === 0 ? R : i % 4 === 2 ? r2 : r1; return [Math.sin(a) * r, Math.cos(a) * r * (i % 8 === 0 ? 1.18 : 1), 0]; };
  for (let i = 0; i < N; i++) P.push(0, 0, h, ...at(i + 1), ...at(i));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g;
}
// 새김 무늬 한 장: 왼쪽 = 손목 띠(별 궤도와 물결), 오른쪽 위 = 손등, 오른쪽 아래 = 마디 판. 맨 왼쪽 위 구석은 무늬 없음(하양)
const engrave = () => canvasTex(512, 512, (c, w) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, w);
  const dark = 'rgba(70,32,6,.85)', lite = 'rgba(255,244,210,.9)';
  const cut = (f, lw) => { c.save(); c.translate(1.5, 1.5); c.strokeStyle = lite; c.lineWidth = lw; f(); c.restore(); c.strokeStyle = dark; c.lineWidth = lw; f(); };
  const star = (x, y, r) => { c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * PI * 2, q = i % 4 === 0 ? r : i % 4 === 2 ? r * 0.55 : r * 0.26; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } };
  // 손목 띠 (0~512 × 16~240): 행성 궤도가 겹쳐 지나가고 사이마다 별
  cut(() => { for (const y of [26, 34, 222, 230]) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); } }, 2.5);
  for (let i = 0; i < 8; i++) { const x = 32 + i * 64; cut(() => { for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x, 128, 56, 20, s * 0.62, 0, PI * 2); c.stroke(); } }, 2.5); cut(() => { c.beginPath(); c.arc(x, 128, 11, 0, PI * 2); c.stroke(); }, 3); c.fillStyle = dark; star(x + 32, 70, 15); c.fill(); star(x + 32, 186, 15); c.fill(); }
  // 손등 (0~256 × 256~512): 보석을 둘러싼 궤도 고리와 빛살
  c.save(); c.beginPath(); c.rect(0, 256, 256, 256); c.clip(); c.fillStyle = dark;
  cut(() => { for (const r of [66, 74, 108]) { c.beginPath(); c.arc(128, 396, r, 0, PI * 2); c.stroke(); } }, 2.6);
  for (let i = 0; i < 32; i++) { const a = (i / 32) * PI * 2; cut(() => { c.beginPath(); c.moveTo(128 + Math.sin(a) * 79, 396 - Math.cos(a) * 79); c.lineTo(128 + Math.sin(a) * (i % 2 ? 90 : 102), 396 - Math.cos(a) * (i % 2 ? 90 : 102)); c.stroke(); }, 2.2); }
  c.fillStyle = dark; for (const [x, y, r] of [[22, 290, 14], [234, 290, 14], [20, 492, 12], [236, 492, 12]]) { star(x, y, r); c.fill(); } c.restore();
  // 마디 판 (256~512 × 256~512): 테두리와 초승달
  c.save(); c.translate(256, 256); cut(() => { c.strokeRect(16, 22, 224, 212); }, 5); cut(() => { for (const s of [-1, 1]) { c.beginPath(); c.arc(128 + s * 100, 128, 62, s > 0 ? PI * 0.62 : -PI * 0.38, s > 0 ? PI * 1.38 : PI * 0.38); c.stroke(); } }, 5); c.restore();
});
const UV = { cuff: [0, 1, 1 - 240 / 512, 1 - 16 / 512], back: [0, 0.5, 0, 0.5], lame: [0.5, 1, 0, 0.5] };

// 금에 비치는 풍경(따뜻한 지평선 + 창문 빛). 모든 장갑이 한 장을 같이 씀
let sky;
const env = () => { if (!sky) { sky = shared(canvasTex(256, 128, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); [[0, '#4a3524'], [0.26, '#a87a36'], [0.4, '#ffe9b0'], [0.47, '#e0a040'], [0.52, '#4a2810'], [0.72, '#241326'], [1, '#3a2048']].forEach(([a, k]) => g.addColorStop(a, k)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,250,232,.95)'; for (const x of [22, 108, 196]) c.fillRect(x, 16, 26, 13);
})); sky.mapping = THREE.EquirectangularReflectionMapping; } return sky; };

// ── 조각 모으기 (한 번만 만들어 모든 장갑이 같이 씀)
let cache;
function build() {
  const parts = [], col = new THREE.Color(), col2 = new THREE.Color();
  // fx = [쇠, 선, 보석], uv = 무늬 자리(없으면 무늬 없음), shade(p) = 자리마다 밝기
  const put = (geo, color, bone, { m = I, fx = [1, 0, 0], uv = null, crease = 0.62, facet = null } = {}) => {
    let q = geo.clone().applyMatrix4(m); q = crease ? toCreasedNormals(q, crease) : q.index ? q.toNonIndexed() : q; if (!crease) q.computeVertexNormals();
    const n = q.attributes.position.count, C = new Float32Array(n * 3), F = new Float32Array(n * 3), U = new Float32Array(n * 2), S = new Uint16Array(n * 4), W = new Float32Array(n * 4), o = q.attributes.uv;
    for (let i = 0; i < n; i++) {
      col.set(color); if (facet) col.lerp(col2.set(facet), Math.floor(i / 3) % 2 ? 0.75 : 0);
      col.toArray(C, i * 3); F.set(fx, i * 3); S[i * 4] = bone; W[i * 4] = 1;
      if (uv && o) { U[i * 2] = uv[0] + (uv[1] - uv[0]) * o.getX(i); U[i * 2 + 1] = uv[2] + (uv[3] - uv[2]) * o.getY(i); } else { U[i * 2] = 0.004; U[i * 2 + 1] = 0.996; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal);
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(F, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); parts.push(g);
  };
  const LINE = [0.2, 1, 0], GEM = [0.9, 0, 1], HIDES = [0.12, 0, 0], stud = new THREE.OctahedronGeometry(1, 0);
  // 별자리 선 한 도막: a → b (손등 위를 따라 놓인 가는 마름모 막대)
  const line = (a, b, bone, w = 0.0015) => { const A = new V3(...a), d = new V3(...b).sub(A), L = d.length(), m = new THREE.Matrix4().compose(A.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()), new V3(1, 1, 1)); put(new THREE.CylinderGeometry(w, w, L, 4, 1, true), THREAD, bone, { m, fx: LINE, crease: 0.9 }); };
  const node = (p, bone, r = 0.0038) => put(stud, THREAD, bone, { m: M(...p, 0, 0, 0, [r, r * 1.35, r * 0.8]), fx: LINE, crease: 0 });

  // 손바닥: 보랏빛 가죽 + 엄지·새끼 두덩 + 손바닥의 금빛 별 고리
  put(shell([[-0.072, 0, CZ + 0.001, 0.036, 0.0235], [-0.05, 0, CZ, 0.041, 0.0245], [-0.015, 0, CZ, 0.049, 0.025], [0.022, 0, CZ, 0.0515, 0.0238], [0.042, 0, CZ, 0.049, 0.0195], [0.053, 0, CZ, 0.041, 0.011]], { n: 18, e: 0.66, cap: 0.002 }), HIDE, 0, { fx: HIDES, crease: 0.9 });
  const ball = new THREE.SphereGeometry(1, 10, 6);
  put(ball, HIDE2, 0, { m: M(-0.026, -0.027, 0.0095, 0, 0, 0.5, [0.017, 0.026, 0.0115]), fx: HIDES, crease: 0.9 }); put(ball, HIDE2, 0, { m: M(0.029, -0.022, 0.009, 0, 0, -0.1, [0.014, 0.03, 0.01]), fx: HIDES, crease: 0.9 });
  put(new THREE.TorusGeometry(0.0235, 0.0016, 4, 24), GOLD, 0, { m: M(0, 0.007, 0.0006) }); put(starGem(0.019, 0.012, 0.0055, 0.0022), STAR, 0, { m: M(0, 0.007, 0.0012, 0, PI, 0), fx: [0.5, 0.35, 0.6], crease: 0, facet: PALE });

  // 손등 판: 아래는 뾰족하게, 위는 손가락마다 물결 · 테두리는 도톰하게
  const scallop = (p, a) => { const t = (p[1] + 0.056) / 0.1; return [p[0], p[1] + 0.0045 * Math.cos(p[0] * 245) * Math.max(0, t) ** 3 - 0.012 * Math.cos(a * 1.2) * Math.max(0, 1 - t) ** 3, p[2]]; };
  const bk = (y, rx, rz) => [y, 0, CZ, rx, rz];
  put(shell([bk(-0.052, 0.0445, 0.0288), bk(-0.049, 0.046, 0.0302), bk(-0.046, 0.0452, 0.0284), bk(-0.02, 0.0512, 0.0292), bk(0.012, 0.0545, 0.0284), bk(0.034, 0.0528, 0.0252), bk(0.0365, 0.0532, 0.0268), bk(0.0395, 0.0515, 0.0245)], { a0: -1.42, a1: 1.42, n: 22, e: 0.66, th: 0.003, warp: scallop }), GOLD, 0, { uv: UV.back, crease: 0.5 });
  // 별 보석: 두 겹 금 받침 + 보랏빛 결정
  const gy = -0.007, gz = CZ + 0.0285;
  put(new THREE.CylinderGeometry(0.0235, 0.0262, 0.0045, 24), DEEP, 0, { m: M(0, gy, gz, PI / 2) }); put(new THREE.TorusGeometry(0.0238, 0.0022, 6, 28), BRIGHT, 0, { m: M(0, gy, gz + 0.0022) });
  put(starGem(0.0305, 0.0225, 0.0118, 0.006), BRIGHT, 0, { m: M(0, gy, gz + 0.0022), crease: 0 }); put(starGem(0.0262, 0.0188, 0.0098, 0.0125), STAR, 0, { m: M(0, gy, gz + 0.0042), fx: GEM, crease: 0, facet: PALE });
  for (const [x, y] of [[-0.0345, -0.03], [0.0345, -0.03]]) { put(new THREE.SphereGeometry(0.003, 6, 4), BRIGHT, 0, { m: M(x, y, CZ + 0.0235) }); }
  // 손가락 밑동마다 별자리 선: 보석 → 꺾이는 별 → 손가락
  const top = (x, y) => CZ + 0.0292 - 2.4 * x * x - 1.05 * Math.max(0, y - 0.01) * 0.12 - Math.max(0, y - 0.03) * 0.25;
  [[[-0.0205, 0.0165], [-0.035, 0.0225]], [[-0.0065, 0.0265]], [[0.013, 0.0195]], [[0.024, 0.0085], [0.0375, 0.0155]]].forEach((way, i) => {
    const f = FINGERS[i], end = [f.at[0] * 0.98, f.at[1] - 0.0085], a = Math.atan2(way[0][0], way[0][1] - gy), pts = [[Math.sin(a) * 0.0265, gy + Math.cos(a) * 0.0265], ...way, end].map(([x, y]) => [x, y, top(x, y)]);
    for (let k = 1; k < pts.length; k++) { line(pts[k - 1], pts[k], 0); if (k < pts.length - 1) node(pts[k], 0, k === 1 ? 0.0036 : 0.0028); }
  });

  // 손목: 아래로 갈수록 벌어지는 금판 세 겹. 마지막 겹은 팔 쪽으로 뾰족
  const peak = (k) => (p, a) => [p[0], p[1] - k * Math.max(0, Math.cos(a)) ** 3 * Math.max(0, Math.min(1, (-0.118 - p[1]) / 0.03)), p[2]];
  const ring = (y, r) => [y, 0, CZ + 0.001, r, r * 0.9];
  put(shell([ring(-0.07, 0.0405), ring(-0.066, 0.0425), ring(-0.0615, 0.0415), ring(-0.058, 0.039)], { n: 24, e: 0.9 }), BRIGHT, 0);
  put(shell([ring(-0.0905, 0.0478), ring(-0.066, 0.0422)], { n: 24, e: 0.9 }), HIDE2, 0, { fx: [0.3, 0, 0] }); // 금판 사이로 보이는 보랏빛 가죽 띠
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.42; put(stud, BRIGHT, 0, { m: M(Math.sin(a) * 0.0455, -0.078, CZ + 0.001 + Math.cos(a) * 0.0418, 0, a, 0, [0.0042, 0.0062, 0.0028]), crease: 0 }); }
  put(shell([ring(-0.0945, 0.0492), ring(-0.092, 0.0505), ring(-0.0895, 0.0488), ring(-0.087, 0.0474)], { n: 24, e: 0.9 }), BRIGHT, 0);
  put(shell([ring(-0.116, 0.0535), ring(-0.113, 0.055), ring(-0.11, 0.0526), ring(-0.086, 0.0472)], { n: 24, e: 0.9, th: 0.0025 }), GOLD, 0);
  put(shell([ring(-0.158, 0.0705), ring(-0.1545, 0.0722), ring(-0.151, 0.0695), ring(-0.136, 0.062), ring(-0.121, 0.0565), ring(-0.106, 0.0525)], { n: 32, e: 0.95, th: 0.003, warp: peak(0.02) }), GOLD, 0, { uv: UV.cuff });
  put(shell([ring(-0.155, 0.0655), ring(-0.136, 0.0572), ring(-0.1, 0.045)], { n: 20, e: 0.95, warp: peak(0.02) }), INK, 0, { fx: HIDES, crease: 0.9 }); // 안감
  put(starGem(0.0125, 0.0075, 0.0038, 0.005), STAR, 0, { m: M(0, -0.137, CZ + 0.0625, -0.5), fx: GEM, crease: 0, facet: PALE }); // 손목의 작은 별
  for (const s of [-1, 1]) { line([s * 0.011, -0.134, CZ + 0.0605], [s * 0.026, -0.126, CZ + 0.0515], 0); node([s * 0.0268, -0.1255, CZ + 0.051], 0, 0.0028); }

  // 손가락 (뼈 1~12 = 검지~새끼, 13~15 = 엄지): 가죽 속 + 마디마다 금판 + 관절의 금 구슬 + 뾰족한 끝
  [...FINGERS, THUMB].forEach((f, fi) => f.len.forEach((L, j) => {
    const b = 1 + fi * 3 + j, r = f.r * (1 - j * 0.07), tip = j === 2;
    if (!tip) put(shell([[-0.003, 0, 0, r * 0.84, r * 0.84], [L + 0.002, 0, 0, r * 0.8, r * 0.8]], { n: 8 }), HIDE, b, { fx: HIDES, crease: 0.9 });
    if (tip) put(shell([[-0.001, 0, 0, r * 1.02, r], [0.0018, 0, 0, r * 1.1, r * 1.08], [0.0044, 0, 0, r * 1.0, r * 0.98], [L * 0.5, 0, 0.0004, r * 0.92, r * 0.88], [L * 0.8, 0, 0.0012, r * 0.66, r * 0.6]], { n: 10, e: 0.9, cap: L * 0.24, warp: (p) => p }), BRIGHT, b, { crease: 0.8 });
    else put(shell([[0.0038, 0, 0, r * 1.06, r * 1.08], [0.006, 0, 0, r * 1.14, r * 1.18], [0.0084, 0, 0, r * 1.05, r * 1.07], [L - 0.0045, 0, 0, r * 1.0, r * 1.0], [L - 0.0022, 0, 0, r * 1.03, r * 1.05]], { a0: -1.75, a1: 1.75, n: 9, e: 0.9, th: 0.0018 }), GOLD, b, { uv: UV.lame });
    put(new THREE.SphereGeometry(r * (j ? 0.6 : 0.78), 7, 5), j ? GOLD : BRIGHT, b, { m: M(0, 0, r * (j ? 0.52 : 0.5), 0, 0, 0, [1.15, 0.8, 1]) }); // 관절
    const z = r * 1.06; // 손가락 끝까지 이어지는 별자리 선
    if (!tip) { line([0, 0.0075, z + 0.0016], [0, L - 0.002, r * 1.03 + 0.0005], b); if (!j) node([0, L * 0.58, z + 0.0006], b, 0.0027); }
    else node([0, L * 0.42, r * 0.92], b, 0.003);
  }));
  const geo = mergeGeometries(parts); geo.computeBoundingSphere();
  cache = { geo: shared(geo), map: shared(engrave()) };
}

// 장갑 하나. bend(굽힘 5개, 벌림) = 손가락 움직이기 (0 폄 ~ 1 꽉 쥠) · uLine·uGem = 빛 색
export function gloveModel() {
  if (!cache) build();
  const uLine = { value: new THREE.Color(0) }, uGem = { value: new THREE.Color(0) };
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, map: cache.map, bumpMap: cache.map, bumpScale: 1.4, shininess: 70, specular: '#ffe3a6', envMap: env(), combine: THREE.AddOperation, reflectivity: 0.36 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uLine, uGem });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFx; varying vec3 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = aFx;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFx; uniform vec3 uLine, uGem;')
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= vFx.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLine * vFx.y + uGem * vFx.z * (0.35 + diffuseColor.rgb);');
  };
  mat.customProgramCacheKey = () => 'glove';
  const mesh = new THREE.SkinnedMesh(cache.geo, mat), bones = Array.from({ length: 16 }, () => new THREE.Bone());
  mesh.add(bones[0]);
  const all = [...FINGERS, THUMB]; all.forEach((f, i) => f.len.forEach((_, j) => { const b = bones[1 + i * 3 + j]; if (j) { b.position.y = f.len[j - 1]; bones[i * 3 + j].add(b); } else { b.position.set(...f.at); bones[0].add(b); } }));
  const skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())); // 조각을 뼈 기준으로 만들어서 되돌리는 행렬이 필요 없음
  mesh.bind(skel, new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(new V3(0, -0.01, 0.02), 0.24); mesh.boundingBox = new THREE.Box3(new V3(-0.16, -0.2, -0.13), new V3(0.16, 0.16, 0.12));
  mat.addEventListener('dispose', () => skel.dispose());
  const bend = (c, spread = 1) => {
    for (let i = 0; i < 4; i++) { const k = c[i + 1], b = 1 + i * 3; bones[b].rotation.set(-1.42 * k, 0, FINGERS[i].tilt * spread * (1 - 0.85 * k)); bones[b + 1].rotation.x = -1.72 * k; bones[b + 2].rotation.x = -1.12 * k; }
    const k = c[0]; bones[13].quaternion.slerpQuaternions(THUMB.open, THUMB.fist, k); bones[14].rotation.x = -0.12 - 1.08 * k; bones[15].rotation.x = -0.1 - 0.5 * k;
  };
  bend([0.1, 0.1, 0.1, 0.1, 0.1]);
  return { mesh, bend, uLine, uGem };
}
