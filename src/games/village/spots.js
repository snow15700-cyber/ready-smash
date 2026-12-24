// 📍 꾸밀 곳 6군데 (docs/dev/village.md 10장): 스케이트장 · 눈썰매 언덕 · 탁구 쉼터 · 전망대 · 가운데 돌계단 · 마을 문과 간식 수레
// 모두 Pile(build.js)에 쌓아 구역별 한 덩어리. 불빛은 'glow' 색칠뿐(진짜 불빛 0). 크리스마스 장식은 안 씀(1월 말까지 어울리게)
import * as THREE from 'three';
import { GOAL } from './puckSim.js';
import { boothParts } from './clubStage.js';
import { SPOTS, PARKING, STEP_H, LAKE_Y, pol, groundY, nearRoad } from './map.js';

const C = { snow: 0xffffff, snow2: 0xeaf0fa, wood: 0x8a5a3c, wood2: 0xa97650, wood3: 0xc08a5a, iron: 0x3a4350, stone: 0xa39c98, stone2: 0x8d8787, walk: 0xcfd3da, ice: 0xb7dff0, ice2: 0xe2f5fb, ice3: 0x8fc8e6, warm: 0xffd48a, warm2: 0xffbf6b, red: 0xd8483f, blue: 0x2f6fb5, yellow: 0xf2c14e, green: 0x4c8a68, black: 0x2b303b, orange: 0xf08a3c };
const D = Math.PI / 180;
const ball = (r, n = 8, m = 6) => new THREE.SphereGeometry(r, n, m);

// 줄전구: 지금 틀 안의 두 점 사이 (전선 = 가는 네모 줄 · 알 = 8면체)
function rope(P, k, a, b, sag = 0.5, gap = 0.7, bulbs = true) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(L / gap)), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], ry = Math.atan2(b[0] - a[0], b[2] - a[2]), m = Math.min(8, n);
  for (let i = 0; i < m; i++) { const p = at(i / m), q = at((i + 1) / m), h = Math.hypot(q[0] - p[0], q[2] - p[2]); P.put(k, new THREE.CylinderGeometry(0.014, 0.014, Math.hypot(h, q[1] - p[1]), 3, 1, true).rotateX(Math.PI / 2), C.iron, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, ry, -Math.atan2(q[1] - p[1], h)); }
  if (bulbs) for (let i = 1; i < n; i++) { const p = at(i / n); P.put('glow', new THREE.OctahedronGeometry(0.075), i % 3 ? 0xffe2a0 : 0xffc56e, p[0], p[1] - 0.08, p[2]); }
}
const post = (P, k, x, z, h, y = 0) => { P.cyl(k, 0.07, 0.09, h, C.wood, x, y + h / 2, z, 6); P.cyl(k, 0.11, 0.09, 0.1, C.snow, x, y + h + 0.04, z, 6); };
function lantern(P, k, x, y, z, s = 1) { P.box(k, 0.3 * s, 0.06, 0.3 * s, C.iron, x, y + 0.03, z); P.box('glow', 0.2 * s, 0.3 * s, 0.2 * s, 0xffdc94, x, y + 0.21 * s, z); P.light(x, y + 0.21 * s, z); P.put(k, new THREE.ConeGeometry(0.26 * s, 0.2 * s, 4), C.iron, x, y + 0.46 * s, z, Math.PI / 4); P.put(k, new THREE.ConeGeometry(0.2 * s, 0.13 * s, 4), C.snow, x, y + 0.54 * s, z, Math.PI / 4); }
// 눈등: 눈으로 쌓은 작은 돔 안에 촛불
function snowLamp(P, k, x, z, ry, y = 0) { P.put(k, new THREE.SphereGeometry(0.34, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), C.snow, x, y, z); P.put('glow', new THREE.CircleGeometry(0.15, 6, 0, Math.PI), 0xffb655, x + Math.sin(ry) * 0.325, y + 0.03, z + Math.cos(ry) * 0.325, ry); }
// ⛄ v = 모자·목도리 색
export function snowman(P, k, x, z, ry = 0, s = 1, v = 0, y = 0) {
  const c = [C.red, C.blue, C.green, C.orange][v % 4], cs = Math.cos(ry), sn = Math.sin(ry), at = (dx, dy, dz) => [x + (dx * cs + dz * sn) * s, y + dy * s, z + (-dx * sn + dz * cs) * s];
  P.put(k, ball(0.5 * s), C.snow, ...at(0, 0.38, 0)); P.put(k, ball(0.36 * s), C.snow, ...at(0, 1.0, 0)); P.put(k, ball(0.27 * s), C.snow, ...at(0, 1.48, 0));
  P.put(k, new THREE.ConeGeometry(0.05 * s, 0.28 * s, 5).rotateX(Math.PI / 2), C.orange, ...at(0, 1.47, 0.36), ry);
  for (const q of [-1, 1]) { P.box(k, 0.05 * s, 0.06 * s, 0.04 * s, C.black, ...at(q * 0.1, 1.56, 0.24), ry); P.box(k, 0.55 * s, 0.035 * s, 0.035 * s, C.wood, ...at(q * 0.55, 1.12, 0), ry, 0, q * 0.45); }
  for (const h of [0.92, 1.08]) P.box(k, 0.05 * s, 0.05 * s, 0.04 * s, C.black, ...at(0, h, 0.35), ry);
  P.cyl(k, 0.27 * s, 0.3 * s, 0.12 * s, c, ...at(0, 1.27, 0), 8); P.box(k, 0.11 * s, 0.34 * s, 0.05 * s, c, ...at(0.13, 1.08, 0.33), ry, 0.12);
  if (v % 2) { P.put(k, new THREE.ConeGeometry(0.23 * s, 0.36 * s, 8), c, ...at(0, 1.84, 0)); P.put(k, ball(0.075 * s, 6, 4), C.snow, ...at(0, 2.03, 0)); } else { P.cyl(k, 0.33 * s, 0.33 * s, 0.04 * s, C.black, ...at(0, 1.7, 0), 9); P.cyl(k, 0.2 * s, 0.21 * s, 0.28 * s, C.black, ...at(0, 1.85, 0), 9); }
}
function penguin(P, k, x, z, ry, y) { // 🐧 스케이트 배울 때 잡는 펭귄
  const cs = Math.cos(ry), sn = Math.sin(ry), at = (dx, dy, dz) => [x + dx * cs + dz * sn, y + dy, z - dx * sn + dz * cs];
  P.put(k, ball(0.3).scale(1, 1.45, 0.9), C.black, ...at(0, 0.48, 0), ry); P.put(k, ball(0.24).scale(1, 1.4, 0.7), C.snow, ...at(0, 0.42, 0.13), ry); P.put(k, ball(0.21), C.black, ...at(0, 0.98, 0), ry);
  P.put(k, new THREE.ConeGeometry(0.055, 0.17, 4).rotateX(Math.PI / 2), C.orange, ...at(0, 0.96, 0.26), ry); for (const q of [-1, 1]) { P.box(k, 0.06, 0.07, 0.03, C.snow, ...at(q * 0.08, 1.04, 0.185), ry); P.box(k, 0.16, 0.05, 0.3, C.orange, ...at(q * 0.13, 0.03, 0.12), ry); P.box(k, 0.07, 0.4, 0.2, C.black, ...at(q * 0.32, 0.55, 0), ry, 0, q * 0.35); }
  P.box(k, 0.66, 0.05, 0.05, C.yellow, ...at(0, 0.86, -0.32), ry); for (const q of [-0.28, 0.28]) P.box(k, 0.05, 0.05, 0.3, C.yellow, ...at(q, 0.86, -0.18), ry);
}
function sled(P, k, x, y, z, ry, rx, c) { const o = P.at.clone(); P.at.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)); P.box(k, 0.62, 0.07, 1.25, c, 0, 0.26, 0); P.box(k, 0.62, 0.3, 0.07, c, 0, 0.36, 0.64, 0, 0.45); for (const s of [-0.24, 0.24]) { P.box(k, 0.06, 0.08, 1.35, C.iron, s, 0.04, 0.03); for (const q of [-0.4, 0.4]) P.box(k, 0.05, 0.2, 0.06, C.iron, s, 0.15, q); } P.at.copy(o); }
// 네모 뿔 지붕 (나무 + 눈)
function tentRoof(P, k, x, y, z, r, h, c = C.wood2) { P.put(k, new THREE.ConeGeometry(r, h, 4), c, x, y + h / 2, z, Math.PI / 4); P.put(k, new THREE.ConeGeometry(r * 0.93, h, 4), C.snow, x, y + h / 2 + 0.17, z, Math.PI / 4); P.put(k, ball(0.14, 6, 4), C.warm2, x, y + h + 0.24, z); }

/* 🛷 언덕 길: 오르는 길 끝(찻길 쪽) — 길가 눈 둔덕을 비울 자리도 build.js가 씀 */
const SLED_UP = 72;
export const sledPath = (() => { const s = SPOTS.sled, o = []; for (let r = 2.6; r < 30; r += 0.62) { const [dx, dz] = pol(r, SLED_UP), x = s.x + dx, z = s.z + dz, n = nearRoad(x, z); o.push([x, z]); if (n && n.d < 5) break; } return o; })();

/* 하나씩 짓기 (한 곳마다 yield → 화면이 안 멈춤). boxes = 걷기 막기, puffs = 김·연기 나오는 곳 { v, s } */
// club = 🪩 얼음 클럽(iceclub.md): 가운데 조각 대신 DJ 자리(clubStage.js), 줄전구 알·펭귄은 club.js (골대·퍽 자리는 그대로)
export function* buildSpots(P, boxes, puffs, club = false) {
  const block = (x0, x1, z0, z1) => { const e = P.at.elements; boxes.push({ x: e[12], z: e[14], rot: Math.atan2(e[8], e[0]), x0, x1, z0, z1 }); };
  const puff = (x, y, z, s) => puffs.push({ v: new THREE.Vector3(x, y, z).applyMatrix4(P.at), s });

  // ⛸️ 스케이트장: 얼음 조각(탁구채와 공) · 둘레 줄전구 · 작은 골대 · 펭귄
  { const k = 'lake'; P.frame(0, LAKE_Y, 0);
    P.cyl(k, 2.3, 2.9, 0.5, C.snow, 0, 0.22, 0, 14); P.cyl(k, 1.5, 1.8, 0.4, C.ice2, 0, 0.62, 0, 10); block(-2.6, 2.6, -2.6, 2.6);
    if (club) boothParts(P, k); else {
    const o = P.at.clone(); P.at.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0.35, -0.42, 'YXZ')).setPosition(-0.55, 0.7, 0)); // 탁구채: 비스듬히 꽂힘 (손잡이 아래, 판 위)
    P.put(k, new THREE.CylinderGeometry(0.34, 0.46, 1.15, 8).scale(1, 1, 0.62), 0xf4fbfe, 0, 0.5, 0); P.box(k, 0.72, 0.1, 0.5, C.ice3, 0, 0.98, 0);
    const blade = (r, d, c, z, r1 = 0) => { const h = new THREE.Shape(); h.moveTo(-0.42 * (r1 ? 0 : 1) - r1, r1 ? 0.62 : 0); h.lineTo(r1 || 0.42, r1 ? 0.62 : 0); for (let i = 0; i <= 20; i++) { const t = -0.95 + (i / 20) * (Math.PI + 1.9); h.lineTo(Math.cos(t) * r, 1.95 + Math.sin(t) * r * 1.06); } h.closePath(); P.put(k, new THREE.ExtrudeGeometry(h, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), c, 0, 0.95, z); };
    blade(1.6, 0.2, 0xf4fbfe, 0); for (const s of [-1, 1]) blade(1.55, 0.1, s > 0 ? 0x6fb6e0 : 0xe58a94, s * 0.14, 1.0); P.put(k, new THREE.CircleGeometry(0.62, 3, 1.9, 1.0), 0xb9e2f4, -0.35, 3.0, 0.2); P.at.copy(o);
    P.put(k, ball(0.42, 12, 8), 0xf4fbfe, 1.7, 1.15, 0.75); for (const a of [40, 160, 280]) { const [x, z] = pol(2.05, a); P.put('glow', ball(0.12, 6, 4), 0xfff0c8, x, 0.62, z); P.light(x, 0.62, z); } P.spill(0, 0.02, 0, 10, 0.5);
    }
    for (const s of [-1, 1]) { // 🏒 골대 (크기 = puckSim.js GOAL, 몸으로 치는 놀이라 넓게)
      const { half: H, deep: D, h } = GOAL, tilt = Math.atan2(D * 0.45, h), bar = 0.1; P.frame(s * GOAL.x, LAKE_Y, GOAL.z, -s * Math.PI / 2);
      for (const x of [-H, H]) { P.box(k, bar, h, bar, C.red, x, h / 2, 0); P.box(k, 0.07, 0.07, D, C.red, x, 0.05, -D / 2); P.box(k, 0.06, h / Math.cos(tilt), 0.06, C.snow, x, h / 2, -D * 0.775, 0, tilt); P.box(k, 0.07, 0.07, D * 0.55, C.red, x, h, -D * 0.275); }
      P.box(k, H * 2 + bar, bar, bar, C.red, 0, h, 0); P.box(k, H * 2, 0.07, 0.07, C.red, 0, 0.05, -D);
      for (let i = -5; i <= 5; i++) P.box(k, 0.025, h / Math.cos(tilt), 0.025, C.snow, i * H / 6, h / 2, -D * 0.775, 0, tilt); for (let i = 1; i < 5; i++) P.box(k, H * 2, 0.025, 0.025, C.snow, 0, (i * h) / 5, -D + (i * D * 0.45) / 5);
      P.put(k, new THREE.PlaneGeometry(H * 2, 0.09).rotateX(-Math.PI / 2), C.red, 0, 0.026, 0.05); block(-H - 0.1, H + 0.1, -D - 0.1, 0.05);
    }
    P.frame(0, LAKE_Y, GOAL.z); P.put(k, new THREE.RingGeometry(1.5, 1.58, 32).rotateX(-Math.PI / 2), C.red, 0, 0.026, 0); P.put(k, new THREE.CircleGeometry(0.12, 12).rotateX(-Math.PI / 2), C.red, 0, 0.026, 0); P.frame(0, LAKE_Y, 0); // 가운데 자리 표시
    if (!club) for (const [x, z, r] of [[-7, -9.5, 0.4], [-4.4, -11.6, -0.3], [6.4, -10.6, 0.1], [9.2, -8.2, -0.9]]) penguin(P, k, x, z, r, LAKE_Y - LAKE_Y);
    const pole = (a) => pol(23.4, a); for (let i = 0; i < 12; i++) { const a = pole(15 + i * 30), b = pole(45 + i * 30); post(P, k, a[0], a[1], 3.3, 0.15); rope(P, k, [a[0], 3.4, a[1]], [b[0], 3.4, b[1]], 0.75, 1.0, !club); }
  } yield '스케이트장';

  // 🛷 눈썰매 언덕 (타는 썰매 2대는 sledRide.js): 얼음 미끄럼길 2줄 + 출발대 + 오르는 계단 + 멈춤 눈벽
  { const k = 'sled', s = SPOTS.sled, ry = s.run * D, cs = Math.cos(ry), sn = Math.sin(ry), W = (x, z) => [s.x + x * cs + z * sn, s.z - x * sn + z * cs], G = (x, z) => groundY(...W(x, z)), pos = [], col = [], c = new THREE.Color();
    P.frame(0, 0, 0); const row = [[-1.75, -0.35], [-1.45, 0.42], [-1.15, 0.42], [-0.95, 0.13], [0.95, 0.13], [1.15, 0.42], [1.45, 0.42], [1.75, -0.35]];
    const V = (lx, i, z) => { const [x, z2] = W(lx + row[i][0], z); return [x, G(lx, z) + row[i][1], z2]; };
    for (const lx of [-2, 2]) for (let z = 1.4; z < 27; z += 1.2) for (let i = 0; i < 7; i++) { const a = V(lx, i, z), b = V(lx, i + 1, z), d = V(lx, i + 1, z + 1.2), e = V(lx, i, z + 1.2); c.set(i === 3 ? (Math.round(z / 1.2) % 2 ? 0xcfeaf6 : C.ice2) : C.snow); for (const p of [a, d, b, a, e, d]) { pos.push(...p); col.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); P.put(k, g, null);
    const F = (x, z, r = 0) => { const [wx, wz] = W(x, z); P.frame(wx, G(x, z), wz, ry + r); };
    F(0, -0.6); P.box(k, 7.6, 0.6, 3.2, C.wood2, 0, -0.12, 0); P.box(k, 7.7, 0.06, 0.3, C.wood, 0, 0.2, 1.4); for (const x of [-4, 0, 4]) post(P, k, x, 1.3, 3.1); // 출발대
    P.box(k, 8.6, 0.5, 0.14, C.blue, 0, 2.95, 1.3); P.box(k, 8.7, 0.16, 0.34, C.snow, 0, 3.27, 1.3); for (let i = 0; i < 15; i++) P.put(k, new THREE.ConeGeometry(0.22, 0.42, 3).rotateX(Math.PI).scale(1, 1, 0.12), [C.red, C.yellow, C.snow, C.green][i % 4], -3.8 + i * 0.54, 2.5, 1.3);
    for (const x of [-2, 2]) { P.put('glow', new THREE.CircleGeometry(0.17, 12), C.warm, x, 2.95, 1.38); P.put('glow', new THREE.CircleGeometry(0.17, 12), C.warm, x, 2.95, 1.22, Math.PI); } block(-4.2, -3.8, 1.1, 1.5); block(3.8, 4.2, 1.1, 1.5); block(-0.2, 0.2, 1.1, 1.5);
    for (const [x, z, c2] of [[-3.3, -1.0, C.yellow]]) sled(P, k, x, 0.18, z, 0.15, 0, c2); snowman(P, k, 3.2, -0.6, -0.3, 0.9, 1, 0.18);
    const tilt = (z) => Math.atan2(G(0, z - 0.6) - G(0, z + 0.6), 1.2); for (const [x, z, c2] of [[5.4, 11, C.orange], [-5.4, 19, C.green]]) { F(x, z); sled(P, k, 0, 0.13, 0, 0, tilt(z), c2); }
    for (let z = 4; z < 26; z += 4.4) for (const x of [-4.2, 4.2]) { F(x, z); P.cyl(k, 0.03, 0.03, 1.5, C.iron, 0, 0.7, 0, 5); P.put(k, new THREE.ConeGeometry(0.24, 0.5, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.12), x < 0 ? C.red : C.blue, 0.26, 1.3, 0); }
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.2, x = Math.sin(a) * 7, z = 22.8 + Math.cos(a) * 7; F(x, z, a); P.put(k, new THREE.TorusGeometry(0.42, 0.2, 5, 10), [C.red, C.yellow, C.blue][i % 3], 0, 0.5, 0); P.put(k, ball(0.75, 7, 4).scale(1.2, 0.7, 0.8), C.snow, 0, 0.1, 0.6); block(-0.7, 0.7, -0.3, 1); } // 멈춤 눈벽 + 튜브
    F(-6, 23); snowman(P, k, 0, 0, 0.9, 1.05, 0); block(-0.4, 0.4, -0.4, 0.4);
    sledPath.forEach(([x, z], i) => { const y = groundY(x, z); P.frame(x, y, z, -SLED_UP * D); P.box(k, 1.7, 0.34, 0.6, i % 2 ? C.walk : 0xdfe2e7, 0, -0.03, 0); if (i % 4 === 1) for (const q of [-1, 1]) { P.box(k, 0.1, 1.1, 0.1, C.wood, q * 1.1, 0.5, 0); P.box(k, 0.15, 0.08, 0.15, C.snow, q * 1.1, 1.08, 0); if (i % 8 === 1) P.box('glow', 0.13, 0.15, 0.13, C.warm, q * 1.1, 0.88, q * 0 + 0.08); } });
  } yield '눈썰매';

  // 🏓 탁구 쉼터: 지붕 밑 탁구대 + 모닥불
  { const k = 'park', s = SPOTS.park; P.frame(s.x, 0, s.z, s.rot); P.box(k, 13, 0.08, 10, C.walk, 0, 0.03, 0);
    const tx = -2.7, tz = 0.3; P.box(k, 2.74, 0.06, 1.52, C.blue, tx, 0.77, tz); for (const [w, d, x, z] of [[2.74, 0.04, 0, 0.74], [2.74, 0.04, 0, -0.74], [0.04, 1.52, 1.35, 0], [0.04, 1.52, -1.35, 0], [2.74, 0.02, 0, 0]]) P.box(k, w, 0.015, d, C.snow, tx + x, 0.805, tz + z);
    P.box(k, 0.03, 0.15, 1.72, C.snow, tx, 0.88, tz); for (const x of [-1, 1]) for (const z of [-0.55, 0.55]) P.box(k, 0.07, 0.75, 0.07, C.iron, tx + x, 0.38, tz + z); block(tx - 1.4, tx + 1.4, tz - 0.8, tz + 0.8);
    P.put(k, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), C.red, tx + 0.9, 0.83, tz + 0.35); P.box(k, 0.035, 0.03, 0.12, C.wood3, tx + 0.9, 0.83, tz + 0.5); P.put(k, ball(0.03, 6, 4), C.snow, tx + 0.6, 0.84, tz + 0.2);
    for (const x of [-2.9, 2.9]) for (const z of [-2.4, 2.4]) { P.box(k, 0.2, 2.9, 0.2, C.wood, tx + x, 1.45, tz + z); P.box(k, 0.36, 0.2, 0.36, C.stone, tx + x, 0.12, tz + z); block(tx + x - 0.15, tx + x + 0.15, tz + z - 0.15, tz + z + 0.15); }
    for (const z of [-2.4, 2.4]) P.box(k, 6.1, 0.2, 0.16, C.wood2, tx, 2.85, tz + z); for (const x of [-2.9, 2.9]) P.box(k, 0.16, 0.2, 5, C.wood2, tx + x, 2.85, tz); { const o = P.at.clone(); P.at.multiply(new THREE.Matrix4().makeScale(1.12, 1, 0.95).setPosition(tx, 0, tz)); tentRoof(P, k, 0, 2.9, 0, 4.3, 1.55); P.at.copy(o); } P.put('glow', ball(0.17, 8, 6), 0xffe6b0, tx, 2.35, tz); P.light(tx, 2.35, tz); P.spill(tx, 0.02, tz, 9, 0.7); P.box(k, 0.02, 0.5, 0.02, C.iron, tx, 2.7, tz);
    const fx = 3.4; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; P.put(k, new THREE.IcosahedronGeometry(0.26, 0), i % 2 ? C.stone2 : C.stone, fx + Math.cos(a) * 0.9, 0.14, Math.sin(a) * 0.9, i); } for (let i = 0; i < 4; i++) P.put(k, new THREE.CylinderGeometry(0.08, 0.1, 1.1, 5), C.wood, fx, 0.36, 0, (i * Math.PI) / 2 + 0.4, 0.75); // 장작
    P.put('flame', new THREE.ConeGeometry(0.42, 1.15, 6), 0xff8a35, fx, 0.75, 0); P.put('flame', new THREE.ConeGeometry(0.26, 0.85, 6), 0xffb84d, fx + 0.06, 0.72, 0.16); P.put('flame', new THREE.ConeGeometry(0.13, 0.55, 5), 0xfff0b0, fx + 0.03, 0.66, 0.3); puff(fx, 1.3, 0, 0.55); P.light(fx, 0.9, 0.2); block(fx - 1, fx + 1, -1, 1);
    for (const a of [25, 100, 190, 285]) { const x = fx + Math.cos(a * D) * 2.4, z = Math.sin(a * D) * 2.4; P.put(k, new THREE.CylinderGeometry(0.27, 0.27, 1.7, 7), C.wood, x, 0.3, z, -a * D, Math.PI / 2); P.box(k, 0.36, 0.09, 1.6, C.snow, x, 0.56, z, -a * D); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) P.put(k, new THREE.CylinderGeometry(0.15, 0.15, 0.9, 6), i % 2 ? C.wood2 : C.wood3, 5.6, 0.22 + r * 0.26, -4.1 + i * 0.31 + r * 0.155, 0, 0, Math.PI / 2); P.box(k, 1, 0.1, 1.1, C.snow, 5.6, 0.95, -3.5); block(5, 6.2, -4.3, -2.7);
    for (const [x, z] of [[1.3, 4.3], [6, 3.6], [5.9, -4.6]]) post(P, k, x, z, 3.1); rope(P, k, [0.2, 2.85, 2.7], [1.3, 3.1, 4.3], 0.12); rope(P, k, [1.3, 3.1, 4.3], [6, 3.1, 3.6], 0.5); rope(P, k, [6, 3.1, 3.6], [5.9, 3.1, -4.6], 0.7); rope(P, k, [5.9, 3.1, -4.6], [0.2, 2.85, -2.1], 0.5); snowman(P, k, -5.7, 4.1, 0.3, 1, 3); block(-6.1, -5.3, 3.7, 4.5);
  } yield '쉼터';

  // 🔭 전망대: 나무 마루 · 난간 · 망원경 · 바람막이 의자
  { const k = 'view'; P.frame(0, STEP_H * 2, -120); P.box(k, 11, 1.2, 7, C.stone2, 0, 0.5, 0); P.box(k, 11.2, 0.16, 7.2, C.wood2, 0, 1.16, 0); for (let i = -6; i <= 6; i++) P.box(k, 0.03, 0.02, 7.1, C.wood, i * 0.82, 1.245, 0); for (let i = 0; i < 5; i++) P.box(k, 3.2, 0.24 * (5 - i), 0.4, C.walk, 0, 0.12 * (5 - i), 3.7 + i * 0.4);
    const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i <= n; i++) P.box(k, 0.13, 1.05, 0.13, C.wood, x0 + ((x1 - x0) * i) / n, 1.75, z0 + ((z1 - z0) * i) / n); P.box(k, L, 0.1, 0.16, C.wood3, (x0 + x1) / 2, 2.27, (z0 + z1) / 2, r); P.box(k, L, 0.07, 0.17, C.snow, (x0 + x1) / 2, 2.35, (z0 + z1) / 2, r); P.box(k, L, 0.07, 0.07, C.wood3, (x0 + x1) / 2, 1.8, (z0 + z1) / 2, r); block(Math.min(x0, x1) - 0.05, Math.max(x0, x1) + 0.05, Math.min(z0, z1) - 0.05, Math.max(z0, z1) + 0.05); };
    rail(-5.4, 3.4, -1.8, 3.4); rail(1.8, 3.4, 5.4, 3.4); rail(-5.4, 3.4, -5.4, -3.4); rail(5.4, 3.4, 5.4, -3.4); rail(-5.4, -3.4, 5.4, -3.4);
    for (const a of [0, 120, 240]) P.box(k, 0.06, 1.25, 0.06, C.iron, 3.6 + Math.sin(a * D) * 0.25, 1.82, 2.3 + Math.cos(a * D) * 0.25, a * D, -0.4); P.put(k, new THREE.CylinderGeometry(0.12, 0.15, 0.8, 10), C.yellow, 3.6, 2.55, 2.4, 0.1, 1.42); P.put(k, new THREE.CylinderGeometry(0.19, 0.16, 0.45, 10), C.iron, 3.66, 2.63, 2.98, 0.1, 1.42); P.put(k, new THREE.CylinderGeometry(0.07, 0.09, 0.3, 8), C.iron, 3.55, 2.47, 1.9, 0.1, 1.42); block(3.2, 4, 1.8, 2.8);
    for (const x of [-4.4, 0.4]) for (const z of [-2.9, -1.1]) P.box(k, 0.16, z < -2 ? 2.3 : 2.7, 0.16, C.wood, x, 1.2 + (z < -2 ? 1.15 : 1.35), z); P.box(k, 4.8, 2, 0.1, C.wood2, -2, 2.3, -2.95); P.box(k, 5.5, 0.12, 2.8, C.wood, -2, 3.85, -1.95, 0, -0.2); P.box(k, 5.4, 0.26, 2.7, C.snow, -2, 4.03, -1.97, 0, -0.2); // 바람막이
    P.box(k, 4.2, 0.1, 0.6, C.wood3, -2, 1.72, -2.45); for (const x of [-3.7, -2, -0.3]) P.box(k, 0.1, 0.5, 0.5, C.iron, x, 1.46, -2.45); P.box(k, 0.7, 0.05, 0.5, C.red, -3.2, 1.8, -2.45); block(-4.5, 0.5, -3.1, -2.1); lantern(P, k, -0.5, 1.77, -2.45, 0.9); P.put('glow', ball(0.13, 6, 5), 0xffe6b0, -2, 3.35, -1.6); P.light(-2, 3.35, -1.6); P.spill(-1.5, 1.25, -0.2, 6.5, 0.8);
    P.box(k, 0.1, 1.3, 0.1, C.wood, 4.4, 1.85, -1.9); P.box(k, 1.5, 0.95, 0.08, C.wood3, 4.1, 2.6, -1.9, -0.5); P.put(k, new THREE.PlaneGeometry(1.36, 0.8), 0xdfeaf2, 4.08, 2.6, -1.85, -0.5); P.put(k, new THREE.RingGeometry(0.1, 0.15, 12), C.iron, 4.07, 2.55, -1.84, -0.5); P.put(k, new THREE.RingGeometry(0.22, 0.26, 14, 1, 0, Math.PI), C.iron, 4.07, 2.55, -1.84, -0.5); P.put(k, new THREE.RingGeometry(0.32, 0.36, 14, 1, 0, Math.PI), C.iron, 4.07, 2.55, -1.84, -0.5); block(3.4, 4.8, -2.4, -1.4); // 마을 그림 지도
    for (const x of [-5.4, 5.4]) post(P, k, x, 3.4, 2.4, 1.2); rope(P, k, [-5.4, 3.65, 3.4], [5.4, 3.65, 3.4], 0.45);
  } yield '전망대';

  // 🪜 가운데 돌계단: 층마다 등불 기둥 + 길가 눈등
  { const k = 'civic', stair = (r0, r1, y0) => {
      const n = 12, run = (r1 - r0) / n, len = Math.hypot(r1 - r0, STEP_H), t = Math.atan2(STEP_H, r1 - r0); P.frame(0, y0, 0);
      for (let i = 0; i < n; i++) { const h = ((i + 1) * STEP_H) / n; P.box(k, 3.6, h + 0.4, run + 0.02, i % 2 ? C.walk : 0xe9ebee, 0, h / 2 - 0.2, -(r0 + (i + 0.5) * run)); for (const s of [-1, 1]) P.box(k, 0.4, 0.09, run, C.snow, s * 1.6, h + 0.03, -(r0 + (i + 0.5) * run)); }
      for (const s of [-1, 1]) { P.box(k, 0.4, 0.8, len + 0.6, C.stone, s * 2, STEP_H / 2 + 0.35, -(r0 + r1) / 2, 0, t); P.box(k, 0.54, 0.16, len + 0.7, C.snow, s * 2, STEP_H / 2 + 0.82, -(r0 + r1) / 2, 0, t); for (const [z, y] of [[r0 - 0.4, 0], [r1 + 0.4, STEP_H]]) { P.box(k, 0.66, 1.3, 0.66, C.stone2, s * 2, y + 0.55, -z); P.box(k, 0.8, 0.14, 0.8, C.snow, s * 2, y + 1.26, -z); lantern(P, k, s * 2, y + 1.32, -z, 1.15); } } P.spill(0, 0.06, -r0 + 1.2, 7, 0.7); P.spill(0, STEP_H + 0.06, -r1 - 1.2, 7, 0.7);
    }, path = (r0, r1, y) => { P.frame(0, y, 0); P.box(k, 3.2, 0.08, r1 - r0, C.walk, 0, 0.03, -(r0 + r1) / 2); };
    stair(50.2, 54.9, 0); stair(83, 88, STEP_H); path(34.6, 50.3, 0); path(64.6, 83.1, STEP_H); path(97.6, 117, STEP_H * 2);
    for (const [r0, r1, y] of [[37, 49, 0], [67, 81.5, STEP_H], [100, 114, STEP_H * 2]]) { P.frame(0, y, 0); for (let r = r0; r <= r1; r += 2.9) for (const s of [-1, 1]) snowLamp(P, k, s * 2.15, -r, -s * Math.PI / 2); }
  } yield '계단';

  // ⛩️ 마을 문 + 붕어빵 수레 + 갈림길 표지
  { const k = 'gate'; P.frame(0, 0, 58); for (const s of [-1, 1]) { P.box(k, 0.6, 5.2, 0.6, C.wood, s * 5.7, 2.6, 0); P.box(k, 1.1, 0.7, 1.1, C.stone, s * 5.7, 0.35, 0); P.box(k, 1.2, 0.12, 1.2, C.snow, s * 5.7, 0.74, 0); P.box(k, 0.9, 0.3, 0.9, C.snow, s * 5.7, 5.3, 0); P.box(k, 0.24, 1.9, 0.24, C.wood2, s * 4.95, 4.95, 0, 0, 0, s * 0.8); block(s * 5.7 - 0.55, s * 5.7 + 0.55, -0.55, 0.55); for (const z of [-0.45, 0.45]) { P.box(k, 0.04, 0.5, 0.04, C.iron, s * 4.3, 5.25, z); P.put('glow', ball(0.24, 8, 6).scale(1, 1.2, 1), 0xffc874, s * 4.3, 4.75, z); P.light(s * 4.3, 4.75, z); P.cyl(k, 0.14, 0.14, 0.07, C.iron, s * 4.3, 5.04, z, 8); } }
    P.spill(0, 0.05, 0, 11, 0.6); P.box(k, 13.4, 0.5, 0.5, C.wood2, 0, 5.75, 0); P.box(k, 13.8, 0.3, 0.9, C.snow, 0, 6.13, 0); P.box(k, 5.4, 1.3, 0.7, C.wood3, 0, 5.5, 0); P.box(k, 5.7, 0.22, 1.05, C.snow, 0, 6.27, 0);
    for (const s of [-1, 1]) { const z = s * 0.37, r = s < 0 ? Math.PI : 0; P.box(k, 5.1, 1.02, 0.02, 0xfff3d6, 0, 5.5, z - s * 0.005); P.put(k, new THREE.CircleGeometry(0.36, 16), C.red, -0.15 * s, 5.6, z + s * 0.012, r); P.box(k, 0.13, 0.36, 0.03, C.wood, 0.17 * s, 5.22, z, 0, 0, s * 0.75); P.put(k, new THREE.CircleGeometry(0.12, 10), C.orange, 0.62 * s, 5.78, z + s * 0.012, r);
      for (const q of [-1, 1]) { P.box(k, 0.62, 0.42, 0.03, C.wood3, q * 1.75, 5.28, z); P.put(k, new THREE.CircleGeometry(0.46, 3, Math.PI / 2), C.blue, q * 1.75, 5.66, z + s * 0.022, r); P.box('glow', 0.2, 0.2, 0.04, C.warm, q * 1.75, 5.28, z + s * 0.005); } } // 탁구채와 집 그림
    const s = SPOTS.snack; P.frame(s.x, 0, s.z, -Math.PI / 2); block(-1.7, 1.7, -1, 1);
    P.box(k, 3, 0.95, 1.4, C.red, 0, 0.83, 0); for (let i = 0; i < 4; i++) P.box(k, 0.36, 0.95, 0.03, C.snow, -1.12 + i * 0.75, 0.83, 0.71); P.box(k, 3.3, 0.09, 1.8, C.wood3, 0, 1.35, 0.05); for (const x of [-1, 1]) for (const z of [-0.75, 0.75]) P.put(k, new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10).rotateX(Math.PI / 2), C.black, x, 0.34, z);
    for (const x of [-1.45, 1.45]) for (const z of [-0.6, 0.7]) P.box(k, 0.09, 1.7, 0.09, C.wood, x, 2.2, z); for (let i = 0; i < 6; i++) P.box(k, 0.62, 0.1, 2.4, i % 2 ? C.snow : C.red, -1.55 + i * 0.62, 3.05, 0.15, 0, 0.14); P.box(k, 3.75, 0.2, 2.2, C.snow, 0, 3.2, 0.05, 0, 0.14); for (let i = 0; i < 6; i++) P.put(k, new THREE.CylinderGeometry(0.31, 0.31, 0.05, 8, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), i % 2 ? C.snow : C.red, -1.55 + i * 0.62, 2.88, 1.33);
    const fish = (x, y, z, q, r = 0, c = 0xe0a04a) => { P.put(k, ball(0.15 * q, 7, 5).scale(1.35, 0.9, 0.45), c, x, y, z, r); P.put(k, new THREE.ConeGeometry(0.12 * q, 0.16 * q, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.4), c, x - Math.cos(r) * 0.25 * q, y, z + Math.sin(r) * 0.25 * q, r); }; for (let i = 0; i < 6; i++) fish(-1.2 + i * 0.4, 1.5, 0.6, 0.95, 0.2);
    P.box(k, 1.3, 0.14, 0.6, C.iron, -0.5, 1.46, -0.15); P.cyl(k, 0.34, 0.3, 0.4, 0xb9c1cb, 0.85, 1.6, 0, 10); P.cyl(k, 0.3, 0.3, 0.03, 0xd9a35c, 0.85, 1.81, 0, 10); for (let i = 0; i < 4; i++) P.cyl(k, 0.012, 0.012, 0.5, C.wood3, 0.72 + i * 0.09, 1.95, 0.06 - (i % 2) * 0.12, 4); puff(0.85, 1.9, 0, 0.4); puff(-0.5, 1.6, -0.1, 0.32);
    P.box('glow', 2.6, 0.1, 0.1, C.warm, 0, 2.86, 0.9); for (const x of [-0.9, 0, 0.9]) P.light(x, 2.8, 0.9); P.spill(0, 0, 1.6, 7, 0.9); P.box(k, 1.5, 0.75, 0.08, C.wood, 0, 3.75, 0.3); P.box(k, 1.36, 0.62, 0.03, 0xfff3d6, 0, 3.75, 0.35); fish(0.05, 3.75, 0.38, 1.6); for (const x of [-0.8, 0.1, 1]) { P.cyl(k, 0.2, 0.2, 0.08, C.yellow, x, 0.62, 1.75, 9); P.cyl(k, 0.05, 0.09, 0.58, C.iron, x, 0.3, 1.75, 6); block(x - 0.15, x + 0.15, 1.6, 1.9); }
    P.frame(7.6, 0, 48); snowman(P, k, 0, 0, -1.2, 1.15, 2); block(-0.4, 0.4, -0.4, 0.4);
    P.frame(-7.4, 0, 50.5); P.box(k, 0.16, 3, 0.16, C.wood, 0, 1.5, 0); P.box(k, 0.26, 0.12, 0.26, C.snow, 0, 3.04, 0); block(-0.2, 0.2, -0.2, 0.2); for (const [y, r, c] of [[2.65, -Math.PI / 2, C.blue], [2.2, Math.PI / 2, C.orange], [1.75, 2.3, C.green]]) { P.box(k, 0.95, 0.34, 0.07, c, Math.cos(r) * 0.45, y, -Math.sin(r) * 0.45, r); P.put(k, new THREE.CylinderGeometry(0.24, 0.24, 0.07, 3).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2), c, Math.cos(r) * 1.0, y, -Math.sin(r) * 1.0, r); P.box(k, 0.95, 0.07, 0.12, C.snow, Math.cos(r) * 0.45, y + 0.2, -Math.sin(r) * 0.45, r); } lantern(P, k, -0.5, 0, 0.5, 1.1);
  } yield '마을 문';

  // 🅿️ 작은 주차장: 눈 치운 바닥 두 칸 + 뒤·옆 낮은 돌담 + P 표지 + 눈등 (차는 carDrive.js가 세움)
  { const k = 'gate', p = PARKING, W = p.w / 2, L = p.z1 - p.z0, m = (p.z0 + p.z1) / 2; P.frame(p.x, 0, p.z, p.rot);
    P.box(k, p.w, 0.08, L, 0x77818f, 0, 0.02, m); for (const x of [-W + 0.15, 0, W - 0.15]) P.box(k, 0.11, 0.02, 3.6, 0xf7f3e4, x, 0.07, p.z0 + 2.2);
    P.box(k, p.w + 0.6, 0.5, 0.34, C.stone, 0, 0.22, p.z0 - 0.2); P.box(k, p.w + 0.7, 0.16, 0.46, C.snow, 0, 0.55, p.z0 - 0.2); block(-W - 0.3, W + 0.3, p.z0 - 0.4, p.z0);
    for (const s of [-1, 1]) { P.box(k, 0.34, 0.5, L - 0.6, C.stone, s * (W + 0.16), 0.22, m - 0.3); P.box(k, 0.46, 0.16, L - 0.5, C.snow, s * (W + 0.16), 0.55, m - 0.3); block(s * (W + 0.16) - 0.2, s * (W + 0.16) + 0.2, p.z0 - 0.4, p.z1 - 0.6); }
    for (const x of [-1.55, 1.55]) P.box(k, 1.3, 0.12, 0.2, C.stone2, x, 0.12, p.z0 + 0.35); // 바퀴 멈춤턱
    P.put(k, ball(1, 8, 5).scale(1.15, 0.42, 1.5), C.snow, 1.9, 0.05, 0.5); P.put(k, ball(0.7, 7, 4).scale(1.1, 0.5, 1), C.snow2, 2.5, 0.05, 1.9); block(1, 3, -0.8, 2.4); // 옆 칸은 치워 둔 눈더미
    { const x = W - 0.1, z = p.z1 - 0.55; P.box(k, 0.1, 2.5, 0.1, C.iron, x, 1.25, z); P.box(k, 0.74, 0.74, 0.09, 0x2f6fb5, x, 2.5, z + 0.07); P.box(k, 0.86, 0.12, 0.2, C.snow, x, 2.92, z + 0.05);
      P.box('glow', 0.1, 0.48, 0.03, 0xffffff, x - 0.13, 2.48, z + 0.13); P.put('glow', new THREE.RingGeometry(0.08, 0.175, 14, 1, -Math.PI / 2, Math.PI), 0xffffff, x - 0.09, 2.55, z + 0.13); block(x - 0.2, x + 0.2, z - 0.2, z + 0.2); }
    snowLamp(P, k, -W - 0.15, p.z1 - 0.3, 0); P.light(-W - 0.15, 0.3, p.z1 - 0.1); P.spill(0, 0.05, 1.8, 8, 0.75);
  } yield '주차장';

  // ⛄ 눈사람 마당: 만드는 받침 하나 + 완성한 눈사람 자리 셋 (놀이 = snowPlay.js, 자리 숫자 같게) · 뒤로 줄전구 · 눈삽
  { const k = 'snowyard', s = SPOTS.snow; P.frame(s.x, 0, s.z, s.rot);
    P.cyl(k, 1.1, 1.18, 0.14, C.wood3, 0, 0.07, 0, 16); P.cyl(k, 1.24, 1.34, 0.07, C.snow2, 0, 0.035, 0, 16); block(-0.6, 0.6, -0.6, 0.6);
    for (const [x, z] of [[-3.6, -3.2], [0, -4.6], [3.6, -3.2]]) { P.cyl(k, 0.85, 0.92, 0.14, C.stone, x, 0.07, z, 12); P.cyl(k, 0.98, 1.08, 0.06, C.snow2, x, 0.03, z, 12); block(x - 0.5, x + 0.5, z - 0.5, z + 0.5); }
    const ps = [[-6.4, -2], [-3.4, -6.6], [3.4, -6.6], [6.4, -2]]; for (const [x, z] of ps) { post(P, k, x, z, 3.1); block(x - 0.12, x + 0.12, z - 0.12, z + 0.12); } for (let i = 0; i < 3; i++) rope(P, k, [ps[i][0], 3.1, ps[i][1]], [ps[i + 1][0], 3.1, ps[i + 1][1]], 0.6, 0.8);
    for (const q of [-1, 1]) { snowLamp(P, k, q * 2.1, 1.3, 0); P.light(q * 2.1, 0.2, 1.5); } P.spill(0, 0, 0, 9, 0.8); P.spill(0, 0, -4, 8, 0.5);
    P.box(k, 0.05, 1.3, 0.05, C.wood, 5.4, 0.62, -0.6, 0, 0, 0.12); P.box(k, 0.42, 0.5, 0.05, C.blue, 5.47, 0.14, -0.6, 0, 0, 0.12); P.put(k, ball(1.1, 9, 6).scale(1.2, 0.5, 1), C.snow, 6.2, 0.05, -0.9);
  } yield '눈사람 마당';
}
