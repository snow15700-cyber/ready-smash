// 🤠 '선다운 .45' 모형 (mythGun.js가 씀). 총구 = 원점, 총열은 +z. 옆모습 좌표는 (z, y)
// 덩어리 5개만: 몸통·탄창·공이치기(강철 재질 하나) + 나무 손잡이 + 새김 무늬 → 그리는 횟수 5번
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from './util.js';
import { paint } from './mythPaddles.js';

export const BRASS = '#d9973a', PIVOT = [0, -0.088, 0.328]; // PIVOT = 방아쇠울 안 = 손가락에 걸고 도는 축
const STEEL = '#3d4352', DARK = '#1a1c23', PALE = '#8b909c', COPPER = '#c4683a', INK = '#08080b', X = Math.PI / 2, TAU = Math.PI * 2;
const AX = -0.021, DR = 0.034, CH = 0.021; // 탄창 축 높이 · 반지름 · 약실이 도는 반지름 (맨 위 약실이 총열과 일직선)
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const O = M(0, 0, 0), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n);
const turn = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(X); // 돌려 깎기: [반지름, z]
const draw = (to, pts) => { // 점 2개 = 직선, 4개 = 둥근 곡선, 6개 = 부드러운 곡선
  pts.forEach((p, i) => (!i ? to.moveTo(...p) : p.length === 2 ? to.lineTo(...p) : p.length === 4 ? to.quadraticCurveTo(...p) : to.bezierCurveTo(...p))); return to;
};
const slab = (pts, depth, bevel, holes = [], seg = 6) => { // 옆모습을 두께만큼 밀고 모서리를 둥글림
  const s = draw(new THREE.Shape(), pts); s.holes = holes.map((h) => draw(new THREE.Path(), h));
  return new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: depth > 0.02 ? 2 : 1, curveSegments: seg }).translate(0, 0, -depth / 2 + bevel).rotateY(-X);
};
const loft = (rows, n = 16) => { // 단면을 이어 만든 손잡이. rows: [z, y, 앞뒤 반, 좌우 반]
  const P = [], uv = [], ix = [], c = rows.length;
  rows.forEach(([z, y, a, b], i) => {
    const p = rows[Math.max(0, i - 1)], q = rows[Math.min(c - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), dz = -(q[1] - p[1]) / l, dy = (q[0] - p[0]) / l;
    for (let k = 0; k <= n; k++) { const t = (k / n) * TAU, C = Math.cos(t), S = Math.sin(t), e = 0.82, u = Math.sign(C) * Math.abs(C) ** e * a; P.push(Math.sign(S) * Math.abs(S) ** e * b, y + dy * u, z + dz * u); uv.push((k / n) * 2, 1 - i / (c - 1)); }
  });
  for (let i = 0; i < c - 1; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
const flat = (g) => { const q = g.toNonIndexed(); q.computeVertexNormals(); return q; };
const smooth = (rows, n) => { const c = new THREE.CatmullRomCurve3(rows.map((r) => new THREE.Vector3(r[0], r[1], 0))), d = new THREE.CatmullRomCurve3(rows.map((r) => new THREE.Vector3(r[2], r[3], 0))); return Array.from({ length: n + 1 }, (_, i) => { const a = c.getPoint(i / n), b = d.getPoint(i / n); return [a.x, a.y, b.x, b.y]; }); };

// 강철에 비치는 풍경(노을 지평선 + 천장 조명 줄). 모든 총이 한 장을 같이 씀
let sky;
const env = () => { if (!sky) { sky = canvasTex(256, 128, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); [[0, '#39425e'], [0.3, '#7f8aa8'], [0.41, '#f4f1ea'], [0.455, '#c9a27c'], [0.48, '#3a3644'], [0.6, '#20202a'], [1, '#0e0d12']].forEach(([a, k]) => g.addColorStop(a, k)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.85)'; for (const x of [18, 104, 190]) c.fillRect(x, 14, 30, 9);
}); sky.mapping = THREE.EquirectangularReflectionMapping; } return sky; };
// 호두나무 결 + 가운데 미끄럼 방지 격자
const woodTex = () => canvasTex(128, 256, (c, w, h) => {
  c.fillStyle = '#7a3d1e'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = (i / 46) * w, d = Math.sin(i * 12.9) * 0.5 + 0.5; c.strokeStyle = d > 0.55 ? `rgba(40,14,5,${0.25 + d * 0.3})` : `rgba(206,126,70,${0.12 + d * 0.3})`; c.lineWidth = 0.8 + d * 1.6; c.beginPath(); for (let y = 0; y <= h; y += 8) c.lineTo(x + Math.sin(y * 0.022 + i * 0.35) * 5 + Math.sin(y * 0.05 + i) * 1.2, y); c.stroke(); }
  const panel = () => { c.beginPath(); c.moveTo(64, 82); c.bezierCurveTo(104, 88, 112, 120, 104, 158); c.bezierCurveTo(100, 196, 84, 214, 64, 220); c.bezierCurveTo(44, 214, 28, 196, 24, 158); c.bezierCurveTo(16, 120, 24, 88, 64, 82); };
  c.save(); panel(); c.clip(); c.fillStyle = 'rgba(38,14,6,.45)'; c.fillRect(0, 0, w, h);
  for (const k of [-1, 1]) for (let i = -40; i < 60; i++) { c.strokeStyle = k > 0 ? 'rgba(18,6,2,.75)' : 'rgba(190,112,62,.5)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(i * 7, 70); c.lineTo(i * 7 + k * 100, 240); c.stroke(); }
  c.restore(); panel(); c.strokeStyle = '#260d04'; c.lineWidth = 2.5; c.stroke();
});
// 새김 무늬: 위 = 총열 덩굴, 아래 왼쪽 = 틀의 해와 덩굴
const carveTex = () => canvasTex(512, 256, (c) => {
  c.strokeStyle = c.fillStyle = '#fff'; c.lineCap = 'round';
  const curl = (x, y, r, s, turnUp) => { c.beginPath(); for (let i = 0; i <= 26; i++) { const k = i / 26, a = turnUp * k * 7.2 + (turnUp > 0 ? Math.PI : 0), q = r * (1 - k * 0.86); c.lineTo(x + Math.cos(a) * q * s, y + Math.sin(a) * q); } c.stroke(); };
  const leaf = (x, y, a, l) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0); c.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0); c.fill(); c.restore(); };
  c.lineWidth = 2; c.strokeRect(5, 6, 502, 84); c.lineWidth = 4;
  c.beginPath(); for (let x = 20; x <= 492; x += 4) c.lineTo(x, 48 + Math.sin(x * 0.0532) * 17); c.stroke();
  for (let i = 0; i < 8; i++) { const x = 49 + i * 59, up = i % 2 ? 1 : -1; c.lineWidth = 3.4; curl(x, 48 - up * 8, 20, 1, up); leaf(x + 20, 48 + up * 15, up * 0.7, 21); leaf(x - 18, 48 + up * 18, Math.PI - up * 0.6, 15); }
  c.translate(80, 176); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill();
  for (let i = 0; i < 16; i++) { c.save(); c.rotate((i / 16) * TAU); leaf(27, 0, 0, i % 2 ? 18 : 34); c.restore(); }
});

export function gunModel() {
  const metal = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: '#8c8375', envMap: env(), combine: THREE.AddOperation, reflectivity: 0.3, side: THREE.DoubleSide });
  const body = [], put = (geo, color, m = O) => body.push(paint(geo, color, m));
  const both = (f) => { f(-1); f(1); };
  // 총열: 팔각 강철 + 왕관처럼 파인 황동 총구 + 속이 보이는 총구멍
  put(flat(cyl(0.0205, 0.0222, 0.222, 8).rotateY(Math.PI / 8)), STEEL, M(0, 0, 0.131, X));
  put(turn([[0.0125, 0.005], [0.0145, 0.001], [0.0185, 0], [0.0232, 0.0008], [0.0252, 0.0035], [0.0252, 0.0125], [0.0238, 0.0145], [0.0238, 0.0165], [0.0252, 0.0185], [0.0252, 0.0215], [0.021, 0.0245]], 22), BRASS);
  put(turn([[0.0118, 0.045], [0.0118, 0.006], [0.0128, 0.0045]], 16), DARK); put(new THREE.CircleGeometry(0.0118, 16), INK, M(0, 0, 0.044));
  put(turn([[0.0215, 0.222], [0.0262, 0.2245], [0.0262, 0.2285], [0.0245, 0.23], [0.0262, 0.2315], [0.0262, 0.2365], [0.022, 0.239]], 20), BRASS);
  // 위: 구멍 뚫린 갈빗대 + 가늠쇠 + 가늠자
  put(slab([[0.027, 0.0185], [0.238, 0.0185], [0.238, 0.0295], [0.033, 0.0295], [0.027, 0.0265]], 0.0115, 0.0012, [0, 1, 2, 3, 4].map((i) => { const z = 0.056 + i * 0.035; return [[z, 0.0212], [z + 0.022, 0.0212], [z + 0.025, 0.0237, z + 0.022, 0.0262], [z, 0.0262], [z - 0.003, 0.0237, z, 0.0212]]; }), 3), STEEL);
  put(slab([[0.03, 0.029], [0.064, 0.029], [0.05, 0.032, 0.044, 0.046], [0.038, 0.0468], [0.034, 0.038, 0.03, 0.029]], 0.0052, 0.0008), BRASS);
  put(new THREE.SphereGeometry(0.0029, 8, 6), '#ffdf9a', M(0, 0.0452, 0.0415));
  both((s) => put(box(0.0042, 0.0085, 0.01), DARK, M(s * 0.0043, 0.0345, 0.329)));
  // 아래: 무게추 덮개 + 홈 + 탄피 밀대
  put(slab([[0.05, -0.014], [0.05, -0.04, 0.074, -0.0455], [0.238, -0.0455], [0.238, -0.014]], 0.0255, 0.0045), STEEL);
  both((s) => { put(slab([[0.086, -0.0345], [0.083, -0.0315, 0.086, -0.0285], [0.216, -0.0285], [0.219, -0.0315, 0.216, -0.0345]], 0.001, 0), DARK, M(s * 0.0128, 0, 0)); });
  put(turn([[0.0001, 0.026], [0.0042, 0.026], [0.0056, 0.0275], [0.0056, 0.035], [0.0042, 0.0365], [0.0036, 0.038], [0.0036, 0.07]], 12), PALE, M(0, -0.0315, 0));
  // 틀: 탄창이 들어앉은 창 + 매끈한 등줄기, 방아쇠울, 방아쇠
  put(slab([[0.236, 0.0225], [0.243, 0.0295], [0.332, 0.0305], [0.343, 0.03, 0.349, 0.0225], [0.357, 0.012, 0.37, 0.006], [0.388, 0, 0.397, -0.011], [0.404, -0.02, 0.401, -0.026], [0.386, -0.028, 0.376, -0.04], [0.366, -0.054, 0.362, -0.0705], [0.25, -0.0705], [0.238, -0.069, 0.236, -0.056]], 0.0315, 0.0042, [[[0.2475, -0.0575], [0.3205, -0.0575], [0.3205, 0.0155], [0.2475, 0.0155]]]), STEEL);
  put(slab([[0.3185, AX - 0.03], [0.3185, AX + 0.03], [0.325, AX + 0.031, 0.33, AX + 0.02], [0.334, AX, 0.33, AX - 0.02], [0.325, AX - 0.031, 0.3185, AX - 0.03]], 0.058, 0.008), STEEL); // 탄창 뒤 방패
  put(slab([[0.276, -0.068], [0.272, -0.126, 0.37, -0.134, 0.3715, -0.068], [0.3635, -0.068], [0.362, -0.121, 0.286, -0.117, 0.285, -0.068]], 0.0115, 0.0022, [], 10), BRASS);
  put(slab([[0.322, -0.068], [0.326, -0.092, 0.314, -0.108], [0.3175, -0.1105], [0.335, -0.094, 0.335, -0.068]], 0.0068, 0.0015), PALE);
  both((s) => { // 나사(홈까지)·탄창 걸쇠·이음선
    for (const [z, y, r, a] of [[0.341, 0.014, 0.0038, 0.5], [0.258, -0.0635, 0.0034, 1.1], [0.35, -0.061, 0.0034, -0.4]]) { put(cyl(r, r * 1.12, 0.002, 10), PALE, M(s * 0.0162, y, z, 0, 0, s * -X)); put(box(0.0006, 0.0011, r * 1.7), INK, M(s * 0.0172, y, z, a)); }
    put(box(0.0008, 0.052, 0.0011), INK, M(s * 0.0158, -0.018, 0.2435));
  });
  put(slab([[0.338, -0.02], [0.345, -0.014, 0.356, -0.0165], [0.358, -0.0225, 0.352, -0.027], [0.342, -0.027, 0.338, -0.02]], 0.007, 0.0015), BRASS, M(-0.0165, 0, 0));
  // 손잡이 쇠붙이: 등쇠 + 밑동 황동 뚜껑 + 양옆 메달
  const path = smooth([[0.377, -0.016, 0.0215, 0.0135], [0.3815, -0.046, 0.0225, 0.0166], [0.3895, -0.082, 0.0212, 0.0188], [0.402, -0.116, 0.0222, 0.0198], [0.42, -0.147, 0.025, 0.0206], [0.433, -0.1645, 0.0268, 0.021]], 9);
  put(loft([[0.4325, -0.1635, 0.0272, 0.0216], [0.4345, -0.1665, 0.0282, 0.0226], [0.438, -0.1715, 0.0282, 0.0226], [0.4405, -0.175, 0.0262, 0.0205], [0.4418, -0.1768, 0.02, 0.0145], [0.4423, -0.1775, 0.0002, 0.0002]]), BRASS);
  put(new THREE.TorusGeometry(0.0072, 0.0017, 5, 12), PALE, M(0, -0.185, 0.4465, 0, X)); // 고리
  both((s) => put(cyl(0.0068, 0.0078, 0.0022, 14), BRASS, M(s * 0.0172, -0.05, 0.3835, 0, 0, s * -X)));
  const frame = mergeGeometries(body);

  // 탄창: 여섯 갈래로 홈이 파이고, 앞에는 구리 탄두·뒤에는 황동 탄피
  const ring = (flute) => { const s = new THREE.Shape(), N = 48; for (let i = 0; i < N; i++) { const a = (i / N) * TAU, d = Math.abs((((a / (TAU / 6)) % 1) + 1) % 1 - 0.5) * 2, r = DR - (flute ? 0.0068 * Math.sqrt(Math.max(0, 1 - (d / 0.5) ** 2)) : 0); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return s; };
  const front = ring(true), at = [0, 1, 2, 3, 4, 5].map((i) => [Math.sin(i * TAU / 6) * CH, Math.cos(i * TAU / 6) * CH]);
  front.holes = at.map(([x, y]) => new THREE.Path().absarc(x, y, 0.0079, 0, TAU));
  const drum = mergeGeometries([
    paint(new THREE.ExtrudeGeometry(front, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelOffset: -0.0016, bevelSegments: 1, curveSegments: 4 }), DARK, M(0, 0, -0.0322)),
    paint(new THREE.ExtrudeGeometry(ring(false), { depth: 0.0155, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 1 }), DARK, M(0, 0, 0.0148)),
    ...at.flatMap(([x, y], i) => [paint(turn([[0.0001, -0.0265], [0.0028, -0.0258], [0.0055, -0.0225], [0.0072, -0.016], [0.0076, -0.01]], 8), COPPER, M(x, y, 0)), paint(box(0.005, 0.0016, 0.0055), INK, M(Math.sin((i + 0.5) * TAU / 6) * DR, Math.cos((i + 0.5) * TAU / 6) * DR, 0.024, 0, 0, -(i + 0.5) * TAU / 6))]),
    paint(turn([[DR + 0.0006, 0.0165], [DR + 0.0009, 0.0175], [DR + 0.0006, 0.0185]], 24), BRASS, O),
  ]);
  // 공이치기: 엄지로 젖히는 꼬리 + 미끄럼 홈
  const hammer = mergeGeometries([
    paint(slab([[-0.011, -0.012], [0.007, -0.012], [0.01, 0.006, 0.019, 0.013], [0.028, 0.0155, 0.039, 0.0105], [0.041, 0.015, 0.036, 0.0195], [0.022, 0.0275, 0.007, 0.0225], [0.001, 0.02, -0.0045, 0.0215], [-0.012, 0.016, -0.011, -0.012]], 0.0098, 0.0016), PALE, O),
    ...[0, 1, 2, 3].map((i) => paint(box(0.0088, 0.0012, 0.0016), DARK, M(0, 0.0236 - i * i * 0.00035 - i * 0.0004, 0.019 + i * 0.0045, 0.25 + i * 0.1))),
  ]);
  const wood = woodTex(); wood.wrapS = THREE.RepeatWrapping; // 양옆에 같은 격자
  const carve = [], quad = (s, x, y0, y1, z0, z1, v0, v1, u1) => { const g = new THREE.PlaneGeometry(z1 - z0, y1 - y0), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * u1, v0 + uv.getY(i) * (v1 - v0)); carve.push(g.rotateY(s * X).translate(s * x, (y0 + y1) / 2, (z0 + z1) / 2)); };
  both((s) => { quad(s, 0.02075, -0.0085, 0.0085, 0.034, 0.216, 1 - 96 / 256, 1, 1); quad(s, 0.0161, -0.052, -0.014, 0.3345, 0.3725, 0, 160 / 256, 160 / 512); });
  return {
    frame, drum, hammer, metal, drumAt: [0, AX, 0.285], hammerAt: [0, 0.018, 0.356],
    grip: loft(path), wood: new THREE.MeshPhongMaterial({ map: wood, bumpMap: wood, bumpScale: 1.2, shininess: 42, specular: '#5a3a22' }),
    carve: mergeGeometries(carve), gold: new THREE.MeshPhongMaterial({ map: carveTex(), color: BRASS, specular: '#ffe2a8', shininess: 40, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
}
