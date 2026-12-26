// 🌿 본관 아래(두 검은 기둥 사이) 연못 정원 (docs/dev/plaza.md 12 북서쪽 ③, 12/25 사용자 확정 B안)
//   구불구불 길 + 나무다리 건너는 연못, 바위·수련·꽃·나무·벤치 2개. 자리·걷기 막기·다리 높이 = campusLayout.js POND…, 앉기 = plazaProps.js SEATS
// 가볍게: 전부 안 움직임(광장 합치기에 묶임), 나무·덤불·꽃·벤치 = 무료 모델 자리(InstancedMesh), 진짜 빛 없음(밤 = userData.glow)
import * as THREE from 'three';
import { pathMat } from './campusFloor.js';
import { POND0 as POND, POND_BENCHES0 as POND_BENCHES, pondBridgeY0 as pondBridgeY } from './campusLayout.js';
import { seeded } from './util.js';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const wet = (c) => { const m = lam(c); m.userData.noSnow = true; return m; }; // 물·수련엔 눈이 안 쌓임 (plazaLook.js)
const M = { wood: lam(0xb8854f), wood2: lam(0xa8794a), woodDk: lam(0x6e4a2b), iron: lam(0x2f343a), light: lam(0xfff0cf, { emissive: 0xffc878, emissiveIntensity: 0.25 }) };
M.light.userData.glow = [0.25, 1.7];

const add = (g, geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
const box = (g, w, h, d, m, x, y, z, cast = true) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, cast);
const cyl = (g, r0, r1, h, m, x, y, z, seg = 16, cast = true) => add(g, new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z, cast);
// 무료 모델 자리 (campusModels.js): seed 0.1 소나무 · 0.7 옆으로 퍼진 나무 · 0.9 키 큰 나무
const prop = (g, kind, x, z, { s = 1, ry = 0, y = 0, seed = 0.5 } = {}) => { const e = new THREE.Group(); e.userData.prop = kind; e.userData.extra = true; e.userData.seed = seed; e.position.set(x, y, z); e.rotation.y = ry; e.scale.setScalar(s); g.add(e); };

function bollard(g, x, z) { cyl(g, 0.09, 0.11, 0.62, M.iron, x, 0.31, z, 10); cyl(g, 0.1, 0.1, 0.13, M.light, x, 0.685, z, 10, false); cyl(g, 0.13, 0.13, 0.05, M.iron, x, 0.775, z, 10, false); }
function ribbon(g, P3, w, y = 0.025) { // 구불구불 막돌 길
  const P = new THREE.CatmullRomCurve3(P3.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(60), pos = [], uv = [], idx = [];
  P.forEach((p, i) => {
    const d = new THREE.Vector3().subVectors(P[Math.min(60, i + 1)], P[Math.max(0, i - 1)]).normalize();
    for (const s of [-1, 1]) { const x = p.x - d.z * s * w / 2, z = p.z + d.x * s * w / 2; pos.push(x, y, z); uv.push(x / 5, -z / 5); }
    if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  add(g, geo, pathMat(), 0, 0, 0, false);
}


export function buildUnder(lampOf) {
  const g = new THREE.Group(), rnd = seeded(1226); g.name = 'under-hall';
  const lamp = (x, z, ry) => { const l = lampOf(); l.position.set(x, 0, z); l.rotation.y = ry; g.add(l); };
  const cx = POND.x + POND.dx, cz = POND.z, N = 28, R = (a) => { const e = 1 + 0.13 * Math.sin(a * 2 + 0.7) + 0.09 * Math.sin(a * 3 + 2); return [Math.cos(a) * 4.6 * e, Math.sin(a) * 2.9 * e]; };
  const shape = (k) => new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: N * 2 }, (_, i) => { const [x, z] = R((i / N) * Math.PI); return new THREE.Vector2(x * k, -z * k); })));
  const flat = (k, m, y) => { const o = add(g, shape(k), m, cx, y, cz, false); o.rotation.x = -Math.PI / 2; return o; };
  flat(1.1, lam(0xa99f88), 0.012); flat(1.0, wet(0x7cc7d6), 0.02); flat(0.93, wet(0x4aa3c4), 0.028); flat(0.68, wet(0x3587ad), 0.036); // 모래 테두리 → 얕은 물 → 깊은 물
  const rock = [lam(0x9a958a, { flatShading: true }), lam(0x7f7d74, { flatShading: true })];
  for (let i = 0; i < N; i++) { // 물가 돌 (다리 자리는 비움)
    const a = ((i + rnd() * 0.5) / N) * Math.PI * 2, [x, z] = R(a), r = 0.24 + rnd() * 0.26; if (Math.abs(x + POND.dx) < 1.2) continue;
    const b = add(g, new THREE.IcosahedronGeometry(r, 0), rock[i % 2], cx + x * 1.05, r * 0.25, cz + z * 1.05); b.scale.set(1.25, 0.75, 1); b.rotation.y = rnd() * 6;
  }
  for (const [x, z, r] of [[-3.4, -0.6, 0.42], [-2.6, 0.5, 0.34], [-3.9, 0.35, 0.28], [2.4, -0.9, 0.4], [3.3, 0.1, 0.36], [2.6, 0.8, 0.27]]) { // 수련 잎 + 꽃
    const l = add(g, new THREE.CircleGeometry(r, 14, 0.3, Math.PI * 2 - 0.6), wet(0x5cab4f), cx + x, 0.05, cz + z, false); l.rotation.set(-Math.PI / 2, 0, x * 2);
    if (r > 0.35) for (let k = 0; k < 6; k++) { const p = add(g, new THREE.ConeGeometry(0.07, 0.2, 4), k % 2 ? wet(0xffd3e2) : wet(0xff9fc0), cx + x + Math.cos(k * 1.05) * 0.08, 0.14, cz + z + Math.sin(k * 1.05) * 0.08, false); p.rotation.set(Math.sin(k * 1.05) * 0.6, 0, -Math.cos(k * 1.05) * 0.6); }
  }
  // 살짝 솟은 나무다리 (남북) — 걷는 높이 = campusLayout.js pondBridgeY
  const { x: bx, L, w } = POND, n = 20, zt = (t) => cz - L / 2 + t * L, tilt = (t) => Math.atan((POND.h * Math.PI * Math.cos(Math.PI * t)) / L);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = box(g, w, 0.07, L / n - 0.03, i % 2 ? M.wood : M.wood2, bx, pondBridgeY(zt(t)) - 0.035, zt(t)); p.rotation.x = -tilt(t); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const t = (i + 0.35) / 6.7, y = pondBridgeY(zt(t)), x = bx + s * (w / 2 - 0.03); box(g, 0.1, 0.8, 0.1, M.woodDk, x, y + 0.36, zt(t));
    if (i < 6) { const t2 = (i + 1.35) / 6.7, y2 = pondBridgeY(zt(t2)), dz = zt(t2) - zt(t), r = box(g, 0.08, 0.08, Math.hypot(dz, y2 - y) + 0.03, M.wood2, x, (y + y2) / 2 + 0.74, zt(t) + dz / 2); r.rotation.x = -Math.atan((y2 - y) / dz); }
  }
  ribbon(g, [[-19.4, -15.3], [-18.6, -17.6], [bx, -20.4]], 1.8); // 둘레길 → 다리
  ribbon(g, [[bx, -26.8], [-20.4, -28.2], [-25, -27.4], [-26.9, -23.6], [-25.6, -19.4], [-23.2, -15.4]], 1.6); // 다리 뒤 → 서쪽으로 돌아 나옴
  ribbon(g, [[bx, -26.8], [-15.2, -28.2], [-11, -27], [-9.6, -23.4], [-10.6, -19.2], [-12.4, -15.9]], 1.6); // 동쪽
  for (const B of POND_BENCHES) prop(g, 'bench', B.x, B.z, { ry: B.yaw });
  for (const [x, z, s, seed] of [[-23.4, -29.4, 1.15, 0.7], [-13.6, -26.6, 0.8, 0.1], [-28.2, -28.6, 1.1, 0.1], [-9.3, -29.4, 1.1, 0.7], [-8.8, -18, 0.8, 0.9], [-28.6, -23.4, 0.8, 0.7]]) prop(g, 'tree', x, z, { s, seed });
  for (const [x, z] of [[-23.7, -27], [-24.2, -21], [-13, -20.4], [-12.4, -26.4], [-21.4, -18.3], [-15.4, -18.2], [-28, -25.6], [-28.2, -21.6]]) prop(g, 'bush', x, z, { ry: x });
  for (const [x, z] of [[-23.9, -21.9], [-23.2, -26.2], [-22.2, -18], [-20.8, -18.9], [-15.9, -19], [-14.8, -17.8], [-13.4, -21.3], [-12.9, -25.5], [-28, -23.6], [-21.8, -27.4], [-15, -27.3]]) prop(g, 'flower', x, z, { ry: z, s: 1.1 });
  lamp(-26.9, -19.4, 0); lamp(-9.2, -20.6, Math.PI);
  for (const [x, z] of [[-19.5, -19.6], [-16.9, -19.6], [-19.6, -26.6], [-16.8, -26.6]]) bollard(g, x, z);
  return g;
}
