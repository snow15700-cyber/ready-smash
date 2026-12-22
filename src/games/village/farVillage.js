// 🔗 광장에서 멀리 보이는 겨울 마을 (docs/dev/village.md 25장 2단계 — 시안, 주소에 ?farvill=A|B|C 일 때만)
// 섬(src/campusIsland.js) 서쪽 바다 건너, 광장을 보고 선 층층 언덕. 실제 마을 층 차이(2.4m)는 멀리서 겹쳐 보여 언덕을 과장함.
// 가볍게: 땅·집·나무·다리 한 덩어리(그리기 1) + 창 불빛(1) + 번지는 빛(1) + 굴뚝 연기(1). 걷지 못함·보기만.
import * as THREE from 'three';
import { dotTex, seeded } from '../../arena-kit.js';
import { SEA_Y, ISLAND } from '../../campusLayout.js';

// x: 물가 · zc: 가운데 · w: 폭(z) · steps: 층 [물가에서 거리, 높이] · top: 뒷산 높이 · d: 뒷산까지 깊이 · hs: 집 크기 · rows: 층마다 집 수
const KINDS = {
  A: { x: -92, zc: 6, w: 100, steps: [[5, 3], [24, 10], [43, 18]], top: 42, d: 100, hs: 1.05, rows: [6, 7, 6], pines: 70, lake: 11 }, // 건너편 언덕 마을
  B: { x: -140, zc: 4, w: 170, steps: [[8, 4], [32, 13], [56, 24]], top: 78, d: 130, hs: 1.25, rows: [7, 8, 7], pines: 90, lake: 15 }, // 큰 눈산 아래 작은 마을
  C: { x: -78, zc: 4, w: 84, steps: [[4, 1.5], [21, 6], [37, 10.5]], top: 21, d: 74, hs: 1.15, rows: [5, 6, 6], pines: 60, lake: 10 }, // 가까운 바닷가 마을
};
const pick = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('farvill') || '').toUpperCase();
export const FAR_KIND = KINDS[pick] ? pick : '';
export const hidesHill = (x, z) => !!FAR_KIND && x < -70 && z > -48; // 이 자리의 초록 언덕은 마을 언덕으로 바꿈

const S = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const WALLS = [0xc9785c, 0xe9dcc3, 0x7f9bb5, 0xd9a55f, 0x9c6b52, 0xb9c7cf, 0xa9584a];

export function buildFarVillage() {
  const K = KINDS[FAR_KIND], rnd = seeded(77), g = new THREE.Group(); g.name = 'farVillage'; g.userData.dyn = true;
  const mk = () => ({ p: [], c: [] }), solid = mk(), lit = mk(), dots = [], col = new THREE.Color(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const tri = (o, a, b, c, hex) => { col.set(hex); for (const q of [a, b, c]) { v.fromArray(q).applyMatrix4(m); o.p.push(v.x, v.y, v.z); o.c.push(col.r, col.g, col.b); } };
  const quad = (o, a, b, c, d, hex) => { tri(o, a, b, c, hex); tri(o, a, c, d, hex); };
  const geo = (o, G, hex, x, y, z) => { const n = G.index ? G.toNonIndexed() : G, a = n.attributes.position; for (let i = 0; i < a.count; i += 3) tri(o, ...[0, 1, 2].map((k) => [a.getX(i + k) + x, a.getY(i + k) + y, a.getZ(i + k) + z]), hex); };
  const box = (o, w, h, d, hex, x, y, z) => geo(o, new THREE.BoxGeometry(w, h, d), hex, x, y, z);

  // ── 땅 높이: u = 물가에서 안쪽으로 거리, q = 가운데에서 옆으로 (-1~1)
  const shore = (z) => 5 * Math.sin(z * 0.06) + 3 * Math.sin(z * 0.15 + 1);
  const height = (u, z) => {
    const q = (z - K.zc) / (K.w / 2), side = 1 - S((Math.abs(q) - 0.72) / 0.42);
    let h = 0, last = 0;
    for (const [at, y] of K.steps) { h += (y - last) * S((u - at) / 5); last = y; }
    const from = K.steps[2][0] + 14, t = Math.max(0, (u - from) / (K.d - from));
    const ridge = 0.72 + 0.2 * Math.sin(z * 0.075 + 0.6) + 0.13 * Math.sin(z * 0.19 + 2) + 0.07 * Math.sin(z * 0.41 + u * 0.1);
    h += (K.top - last) * Math.pow(Math.min(1, t), 1.15) * ridge;
    return SEA_Y - 1.5 + (h + 1.5) * side * S((u + 3) / 4);
  };
  const at = (u, z) => [K.x + shore(z) - u, height(u, z), z];
  const us = [-3, 0, 3], NZ = 44; for (let u = 6; u <= K.d; u += u < K.steps[2][0] + 14 ? 3 : 7) us.push(u);
  const zAt = (i) => K.zc + (i / NZ - 0.5) * K.w * 1.16;
  for (let i = 0; i < NZ; i++) for (let j = 0; j < us.length - 1; j++) {
    const a = at(us[j], zAt(i)), b = at(us[j], zAt(i + 1)), c = at(us[j + 1], zAt(i + 1)), d = at(us[j + 1], zAt(i));
    if (Math.max(a[1], b[1], c[1], d[1]) < SEA_Y - 0.6) continue;
    const steep = Math.abs(d[1] - a[1]) / (us[j + 1] - us[j]), hex = us[j] < 3 ? 0x8d93a4 : us[j] > K.steps[2][0] + 14 ? (steep > 0.95 ? 0x9fb0c9 : 0xd9e4f3) : steep > 0.9 ? 0xb4c1d6 : 0xe9f0fa;
    tri(solid, a, c, b, hex); tri(solid, a, d, c, hex);
  }

  // ── 집: 앞(+x)이 광장 쪽. 벽 + 눈 지붕 + 처마 그늘 + 굴뚝 + 창
  const smoke = [], taken = [];
  const house = (x, y, z, s, yaw) => {
    m.makeRotationY(yaw).scale(new THREE.Vector3(s, s, s)).setPosition(x, y - 0.4 * s, z);
    const w = 5 + rnd() * 1.8, d = 4.6, h = rnd() < 0.35 ? 4.6 : 3.2, wall = WALLS[Math.floor(rnd() * WALLS.length)], r = h + 2.5, front = rnd() < 0.5;
    box(solid, d, h + 0.4, w, wall, 0, h / 2, 0);
    const E = 0.55;
    if (front) { // 박공(세모)이 광장 쪽
      for (const x1 of [d / 2, -d / 2]) { const a = [x1, h, -w / 2], b = [x1, h, w / 2], c = [x1, r, 0]; x1 > 0 ? tri(solid, a, c, b, wall) : tri(solid, a, b, c, wall); }
      const X = d / 2 + E, Z = w / 2 + E, yb = h - 0.4;
      quad(solid, [X, yb, Z], [X, r + 0.15, 0], [-X, r + 0.15, 0], [-X, yb, Z], 0xfbfdff); quad(solid, [X, yb, -Z], [-X, yb, -Z], [-X, r + 0.15, 0], [X, r + 0.15, 0], 0xf1f6fd);
      quad(solid, [X, yb, Z], [X, yb - 0.35, Z], [X, r - 0.25, 0], [X, r + 0.15, 0], 0xffffff); quad(solid, [X, r + 0.15, 0], [X, r - 0.25, 0], [X, yb - 0.35, -Z], [X, yb, -Z], 0xffffff);
    } else {
      for (const z1 of [w / 2, -w / 2]) { const a = [-d / 2, h, z1], b = [d / 2, h, z1], c = [0, r - 0.5, z1]; z1 > 0 ? tri(solid, a, b, c, wall) : tri(solid, a, c, b, wall); }
      const X = d / 2 + E, Z = w / 2 + E, yb = h - 0.35, yr = r - 0.3;
      quad(solid, [X, yb, Z], [X, yb, -Z], [0, yr, -Z], [0, yr, Z], 0xfbfdff); quad(solid, [-X, yb, -Z], [-X, yb, Z], [0, yr, Z], [0, yr, -Z], 0xeaf1fa);
      quad(solid, [X, yb - 0.4, Z], [X, yb - 0.4, -Z], [X, yb, -Z], [X, yb, Z], 0xffffff);
    }
    box(solid, 0.8, 2, 0.8, 0x7a5348, -0.8, r - 0.2, w * 0.24); box(solid, 1, 0.25, 1, 0xffffff, -0.8, r + 0.85, w * 0.24);
    v.set(-0.8, r + 1.2, w * 0.24).applyMatrix4(m); smoke.push([v.x, v.y, v.z]);
    const win = (zz, yy, ww = 0.95, hh = 1.15) => { const X = d / 2 + 0.07; quad(lit, [X, yy - hh / 2, zz + ww / 2], [X, yy - hh / 2, zz - ww / 2], [X, yy + hh / 2, zz - ww / 2], [X, yy + hh / 2, zz + ww / 2], [0xffc873, 0xffb95c, 0xffdca0][Math.floor(rnd() * 3)]); };
    win(-w * 0.3, 1.75); win(w * 0.3, 1.75); if (h > 4) { win(-w * 0.27, 3.75); win(w * 0.27, 3.75); } if (front) win(0, h + 0.75, 0.8, 0.9);
    box(solid, 0.12, 2, 1, 0x5e3f31, d / 2 + 0.03, 1, 0);
    v.set(d / 2 + 0.6, 1.9, 0).applyMatrix4(m); dots.push([v.x, v.y, v.z, 7 * s]);
    taken.push([x, z, 5.4 * s]);
  };
  const free = (x, z, r = 0) => !taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r);
  const roadZ = (u) => K.zc - 4 + Math.sin(u * 0.13) * 5; // 언덕을 오르는 길 (집 사이)
  K.rows.forEach((n, k) => {
    const u = K.steps[k][0] + 9.5, W = K.w * [0.66, 0.74, 0.6][k];
    for (let i = 0; i < n; i++) {
      const z = K.zc + ((i + 0.5) / n - 0.5) * W + (k % 2 ? 2 : -1) + (rnd() - 0.5) * 2.4;
      if (Math.abs(z - roadZ(u)) < 5.2 || (k === 0 && Math.abs(z - K.zc - 15) < K.lake + 1)) continue;
      const uu = u + (rnd() - 0.5) * 2, [x, , ] = at(uu, z); house(x, height(uu, z), z, K.hs * (0.92 + rnd() * 0.2), (K.zc - z) * -0.004 + (rnd() - 0.5) * 0.24);
    }
  });

  m.identity();
  // ── 호수(얼음) + 가운데 큰 트리: 아래층
  { const z = K.zc + 15, u = K.steps[0][0] + 9, [x] = at(u, z), y = height(u, z) + 0.35; const N = 20; for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, b = ((i + 1) / N) * 6.2832; tri(solid, [x, y, z], [x + Math.cos(b) * 5.5, y, z + Math.sin(b) * K.lake], [x + Math.cos(a) * 5.5, y, z + Math.sin(a) * K.lake], 0xa6d8ee); } taken.push([x, z, K.lake]);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.2832; dots.push([x + Math.cos(a) * 6, y + 1.6, z + Math.sin(a) * (K.lake + 0.6), 4]); } }
  // ── 길 + 돌다리(섬 차고 옆 → 마을) : 가운데 줄을 따라 폭 4m 띠
  const x0 = ISLAND.x0 - 0.2, z0 = 2.2, uTop = K.steps[2][0] + 9;
  const land = at(3, roadZ(3)), yLand = height(6, roadZ(6)), span = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; span.push([x0 + (land[0] - x0) * t, 0.05 + (yLand + 0.35 - 0.05) * S(t) + Math.sin(t * Math.PI) * 1.4, z0 + (land[2] - z0) * S(t)]); }
  const nBridge = span.length; for (let u = 6; u <= uTop; u += 2.5) { const z = roadZ(u), p = at(u, z); span.push([p[0], Math.max(p[1], height(u, z - 2), height(u, z + 2)) + 0.3, z]); }
  for (let i = 0; i < span.length - 1; i++) {
    const a = span[i], b = span[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, P = (p, o, dy = 0) => [p[0] + nx * o, p[1] + dy, p[2] + nz * o], br = i < nBridge - 1;
    const strip = (o0, o1, dy, hex) => { quad(solid, P(a, o0, dy), P(b, o0, dy), P(b, o1, dy), P(a, o1, dy), hex); quad(solid, P(a, o1, dy), P(b, o1, dy), P(b, o0, dy), P(a, o0, dy), hex); };
    strip(-1.6, 1.6, 0, 0x7d8797); strip(-2.2, -1.6, br ? 0.1 : 0.05, 0xf4f8ff); strip(1.6, 2.2, br ? 0.1 : 0.05, 0xf4f8ff);
    if (br) for (const s of [-2.2, 2.2]) { // 난간 벽 + 다리 옆면
      const f = [P(a, s, -1.1), P(b, s, -1.1), P(b, s, 0.8), P(a, s, 0.8)]; quad(solid, ...f, 0xa9a29c); quad(solid, ...f.reverse(), 0xa9a29c);
      const o = s > 0 ? 0.25 : -0.25, t = [P(a, s - o, 0.82), P(b, s - o, 0.82), P(b, s + o, 0.82), P(a, s + o, 0.82)]; quad(solid, ...t, 0xffffff); quad(solid, ...t.reverse(), 0xffffff);
    }
    if (br && i % 3 === 1) { m.makeRotationY(-Math.atan2(dz, dx)).setPosition(a[0], 0, a[2]); const hh = a[1] - 0.6 - SEA_Y + 1.5; box(solid, 1.5, hh, 4.2, 0x8f8a88, 0, a[1] - 0.6 - hh / 2, 0); m.identity(); }
    if (i % 3 === 0) for (const s of br ? [-2.2, 2.2] : [2.8]) { const q = P(a, s); box(solid, 0.16, 2.6, 0.16, 0x3a4350, q[0], q[1] + 1.3, q[2]); geo(lit, new THREE.OctahedronGeometry(0.3), 0xffdca0, q[0], q[1] + 2.7, q[2]); dots.push([q[0], q[1] + 2.7, q[2], 5]); }
    taken.push([a[0], a[2], 2.6]);
  }
  { // 섬 끝 마을 문 (걸어서는 못 감): 돌기둥 2 + 눈 얹은 나무 보
    const x = x0 + 0.1; for (const s of [-1, 1]) { box(solid, 0.7, 3.2, 0.7, 0xa39c98, x, 1.6, z0 + s * 2.3); box(solid, 0.9, 0.22, 0.9, 0xffffff, x, 3.3, z0 + s * 2.3); geo(lit, new THREE.OctahedronGeometry(0.26), 0xffdca0, x + 0.5, 2.5, z0 + s * 2.3); dots.push([x + 0.5, 2.5, z0 + s * 2.3, 3]); }
    box(solid, 0.4, 0.45, 5.6, 0x8a5a3c, x, 3.65, z0); box(solid, 0.55, 0.2, 5.8, 0xffffff, x, 3.97, z0); }
  // ── 전나무 (눈 얹힌 두 겹)
  for (let i = 0, t = 0; i < K.pines && t < 900; t++) {
    const u = 6 + Math.pow(rnd(), 0.8) * (K.d * 0.8 - 6), z = K.zc + (rnd() - 0.5) * K.w * 0.95, [x, y] = at(u, z), s = K.hs * (0.8 + rnd() * 0.6);
    if (y < SEA_Y + 1 || !free(x, z, 1)) continue; i++;
    geo(solid, new THREE.ConeGeometry(1.7 * s, 3.4 * s, 6), 0x47776a, x, y + 2 * s, z); geo(solid, new THREE.ConeGeometry(1.25 * s, 2.7 * s, 6), 0x55877a, x, y + 3.9 * s, z); geo(solid, new THREE.ConeGeometry(0.8 * s, 1.5 * s, 6), 0xf6faff, x, y + 4.9 * s, z);
  }

  const mesh = (o, mat) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); G.computeVertexNormals(); const q = new THREE.Mesh(G, mat); q.userData.noBake = true; g.add(q); return q; };
  const M = new THREE.MeshLambertMaterial({ vertexColors: true }); M.userData.ao = true; // 땅 가까운 그늘(plazaLook)은 광장 높이 기준이라 안 붙임
  mesh(solid, M);
  const LM = new THREE.MeshBasicMaterial({ vertexColors: true }), lm = mesh(lit, LM);
  LM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', 'mix( gl_FragColor.rgb, fogColor, fogFactor * 0.45 )')); }; // 창 불빛은 안개를 반만 먹음
  // 번지는 빛: 점 하나씩 크기 다르게, 안개를 덜 먹음(멀리서도 불빛은 보이게)
  const HG = new THREE.BufferGeometry(); HG.setAttribute('position', new THREE.Float32BufferAttribute(dots.flatMap((d) => d.slice(0, 3)), 3)); HG.setAttribute('sz', new THREE.Float32BufferAttribute(dots.map((d) => d[3]), 1));
  const HM = new THREE.PointsMaterial({ map: dotTex(), color: 0xffb45e, size: 1, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  HM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size;\nattribute float sz;').replace('gl_PointSize = size;', 'gl_PointSize = size * sz;'); };
  const halo = new THREE.Points(HG, HM); halo.userData.noBake = true; g.add(halo);
  const day = new THREE.Color(0x6d8299), night = new THREE.Color(0xffffff);
  lm.userData.nightFx = (k) => { LM.color.copy(day).lerp(night, k); HM.opacity = 0.26 * k; halo.visible = k > 0.02; };
  lm.userData.nightFx(0);
  // 굴뚝 연기: 집 몇 채
  const src = smoke.filter((_, i) => i % 3 === 0).slice(0, 7), N = 5, SM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 1), new THREE.MeshLambertMaterial({ color: 0xf2f5fa, transparent: true, opacity: 0.5, depthWrite: false }), src.length * N);
  SM.userData.noBake = true; SM.frustumCulled = false; g.add(SM);
  const tick = (t) => { src.forEach((p, i) => { for (let k = 0; k < N; k++) { const f = (t * 0.07 + k / N + i * 0.37) % 1, s = (0.4 + f * 1.5) * (1 - S((f - 0.65) / 0.35)) * K.hs; m.makeScale(s, s, s).setPosition(p[0] + f * f * 2.5, p[1] + f * 7 * K.hs, p[2] + f * f * 3); SM.setMatrixAt(i * N + k, m); } }); SM.instanceMatrix.needsUpdate = true; };
  tick(0);
  g.userData.tris = (solid.p.length + lit.p.length) / 9;
  return { group: g, tick };
}
