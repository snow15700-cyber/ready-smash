// 🌟 소원 별자리 — 분수 광장에 세울 관측대 모양 3안 (docs/dev/stars.md, 시안 /star-mock.html)
// 안쪽 좌표: +z = 앞(다가가는 쪽). 빛나는 재질은 kit.js lit() → userData.glow [낮, 밤]
import * as THREE from 'three';
import { M, box, cyl, group, lit, rod, sphere, tube } from '../museum/kit.js';

export const KINDS = { ball: 0xff8a7a, star: 0xffcf6e, cane: 0xf4f1ff, gift: 0x8fe0bd }; // 소원 종류 4가지 = 별 색 (지금 있는 소원의 오너먼트 그대로)
const COLS = Object.values(KINDS), star = (i) => lit(COLS[i % 4], 0.45, 2.2);
const STONE = M(0xcfc6b8), STONE2 = M(0xb3a999), NAVY = M(0x25305a, { roughness: 0.55 }), BRASS = M(0xd9a852, { metalness: 0.25, roughness: 0.38, emissive: 0x6b4512, emissiveIntensity: 0.55 }), DARK = M(0x9a6c34, { metalness: 0.25, roughness: 0.45, emissive: 0x4a2c0c, emissiveIntensity: 0.5 }), WOOD = M(0x8a5a3a), WOOD2 = M(0xa8734a), CREAM = M(0xefe6d2), GOLD = lit(0xffd48a, 0.3, 1.5);
const TAU = Math.PI * 2;
const ring = (p, r, t, m, rx = 0, ry = 0, rz = 0, seg = 64) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, seg), m); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
function starMesh(p, r, m, x, y, z) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, q = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: true, bevelSize: r * 0.08, bevelThickness: r * 0.08, bevelSegments: 1 }); g.translate(0, 0, -r * 0.15); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }
// 별자리 무늬: 점 [x, y]와 잇는 줄을 면 위에. put(x, y) → [x, y, z]
const LINES = [
  { pts: [[-1, 0.5], [-0.55, 0.62], [-0.15, 0.45], [0.2, 0.2], [0.28, -0.2], [0.85, -0.25], [0.9, 0.25]], tie: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] }, // 국자
  { pts: [[-0.9, 0.3], [-0.45, -0.2], [0, 0.25], [0.45, -0.25], [0.9, 0.35]], tie: [[0, 1], [1, 2], [2, 3], [3, 4]] }, // W
  { pts: [[-0.5, 0.8], [0.45, 0.7], [-0.16, 0.08], [0, 0], [0.16, -0.08], [-0.45, -0.75], [0.55, -0.7]], tie: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]] }, // 사냥꾼
];
function constel(p, k, put, size = 0.045, line = 0.012) { const L = LINES[k % 3], P = L.pts.map(([x, y]) => put(x, y)); for (const [a, b] of L.tie) rod(p, P[a], P[b], line, GOLD, 5); P.forEach((q, i) => sphere(p, size * (i % 3 ? 1 : 1.35), star(i + k), ...q, 8)); }
function stepRound(p, r, h, m, y, top = null) { const o = cyl(p, r, r + 0.05, h, m, 0, y + h / 2, 0, 48); if (top) cyl(p, r - 0.12, r - 0.12, 0.02, top, 0, y + h + 0.005, 0, 48); return o; }

// ㉮ 별 고리 — 놋쇠 고리 여러 개가 도는 옛 천문 기구. 고리에 소원 별이 걸려 있음
function rings() {
  const g = new THREE.Group(), spin = []; stepRound(g, 1.75, 0.18, STONE2, 0); stepRound(g, 1.42, 0.18, STONE, 0.18, NAVY);
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; sphere(g, 0.045, star(i), Math.cos(a) * 1.05, 0.38, Math.sin(a) * 1.05, 8); } ring(g, 1.05, 0.012, GOLD, Math.PI / 2).position.y = 0.375;
  cyl(g, 0.3, 0.44, 0.5, STONE, 0, 0.6, 0, 8); cyl(g, 0.38, 0.32, 0.1, STONE2, 0, 0.9, 0, 8);
  const C = [0, 2.42, 0], R = 1.3, top = group(g, ...C); for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + TAU / 8, c = Math.cos(a), s = Math.sin(a); tube(g, [[c * 0.16, 0.93, s * 0.16], [c * 0.75, 1.05, s * 0.75], [c * 1.28, 1.55, s * 1.28], [c * 1.38, 2.42, s * 1.38]], 0.045, DARK, 20); sphere(g, 0.085, BRASS, c * 1.38, 2.46, s * 1.38, 10); }
  ring(top, R + 0.08, 0.05, BRASS, Math.PI / 2); ring(top, R, 0.045, BRASS, 0, 0.5);
  const a = group(top), b = group(top), c = group(top); a.rotation.set(0.41, 0, 0.2); b.rotation.set(-0.7, 0.4, 0.5); c.rotation.set(1.1, 0.2, -0.3);
  for (const [q, r, n, k] of [[a, 1.16, 9, 0], [b, 1.0, 7, 1], [c, 0.84, 6, 2]]) { const turn = group(q); ring(turn, r, 0.03, BRASS, Math.PI / 2); for (let i = 0; i < n; i++) { const t = (i * TAU) / n + k; if (i % 3) sphere(turn, 0.06, star(i + k), Math.cos(t) * r, 0, Math.sin(t) * r, 10); else starMesh(turn, 0.12, star(i + k), Math.cos(t) * r, 0, Math.sin(t) * r); } spin.push([turn, (k % 2 ? -1 : 1) * (0.12 + k * 0.05)]); }
  rod(top, [-0.45, -1.28, 0], [0.45, 1.28, 0], 0.025, BRASS); const heart = starMesh(top, 0.34, lit(0xffe2a0, 0.55, 2), 0, 0, 0); spin.push([heart, 0.5]);
  return { group: g, tick: (t) => { for (const [o, v] of spin) o.rotation.y = t * v; }, h: 3.8 };
}

// ㉯ 작은 천문대 — 둥근 돌집에 남색 지붕. 열린 틈으로 망원경이 나와 있고 지붕에 별자리
function dome() {
  const g = new THREE.Group(), R = 1.5; stepRound(g, 1.95, 0.16, STONE2, 0); cyl(g, R, R + 0.06, 1.75, CREAM, 0, 1.03, 0, 40); cyl(g, R + 0.1, R + 0.1, 0.26, STONE, 0, 0.29, 0, 40); cyl(g, R + 0.12, R + 0.12, 0.12, BRASS, 0, 1.94, 0, 40);
  const gap = 0.52, mid = Math.PI / 2, sh = new THREE.SphereGeometry(R, 40, 18, mid + gap / 2, TAU - gap, 0, Math.PI / 2), roof = new THREE.Mesh(sh, M(0x2b376b, { roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide })), top = group(g, 0, 2, 0); roof.castShadow = true; top.add(roof); // 틈 = 앞(+z)
  const on = (r, az, el) => [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r];
  for (const s of [-1, 1]) tube(top, [0, 0.35, 0.7, 1.05, 1.4, 1.56].map((e) => on(R + 0.02, (s * gap) / 2, e)), 0.045, BRASS, 20); sphere(top, 0.12, BRASS, 0, R + 0.05, 0, 12); rod(top, [0, R, 0], [0, R + 0.5, 0], 0.025, BRASS); starMesh(top, 0.2, lit(0xffe2a0, 0.55, 2), 0, R + 0.62, 0);
  for (const [k, az, el, s] of [[0, 1.0, 0.62, 0.55], [1, -0.98, 0.6, 0.5], [2, 2.5, 0.62, 0.5], [0, -2.5, 0.6, 0.5]]) constel(top, k, (x, y) => on(R + 0.02, az + (x * s) / Math.cos(el), el + y * s * 0.75), 0.05);
  const in1 = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 32), lit(0xffc983, 0.25, 0.9)); in1.rotation.x = -Math.PI / 2; in1.position.y = 0.01; top.add(in1);
  rod(top, [0, 0.2, 0.1], [0, 1.18, 1.5], 0.2, BRASS, 18); rod(top, [0, 1.1, 1.38], [0, 1.28, 1.64], 0.25, DARK, 18); { const l = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), lit(0xa9c8ff, 0.3, 1.1)); l.position.set(0, 1.285, 1.65); l.rotation.x = -0.62; top.add(l); } // 망원경
  { const d = group(g, 0, 0.16, R - 0.02); box(d, 0.86, 1.5, 0.14, WOOD, 0, 0.72, 0.03, 0.03); box(d, 0.7, 1.34, 0.08, NAVY, 0, 0.69, 0.09, 0.02); starMesh(d, 0.15, GOLD, 0, 1.03, 0.16); sphere(d, 0.04, BRASS, 0.24, 0.62, 0.16, 8); box(d, 1.1, 0.12, 0.5, STONE, 0, 0, 0.3, 0.02); }
  for (const s of [-1, 1]) { const a = s * 1.0, w = group(g, Math.sin(a) * (R + 0.01), 1.1, Math.cos(a) * (R + 0.01), a); const o = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), lit(0xffd48a, 0.3, 1.5)); o.position.z = 0.03; w.add(o); ring(w, 0.26, 0.035, BRASS).position.z = 0.03; box(w, 0.48, 0.03, 0.03, BRASS, 0, 0, 0.05); box(w, 0.03, 0.48, 0.03, BRASS, 0, 0, 0.05); }
  return { group: g, tick: (t) => { top.rotation.y = Math.sin(t * 0.12) * 0.16; }, h: 4.4 };
}

// ㉰ 별 지도 벽과 망원경 — 큰 놋쇠 망원경 + 별자리가 박힌 둥근 남색 벽과 긴 의자
function scope() {
  const g = new THREE.Group(); stepRound(g, 2, 0.16, STONE2, 0, WOOD2); for (let i = -5; i <= 5; i++) { const z = Math.sqrt(1.84 ** 2 - (i * 0.33) ** 2); box(g, 0.02, 0.012, z * 2, WOOD, i * 0.33, 0.182, 0); }
  const R = 1.86, H = 2.1, a0 = Math.PI - 1.15, a1 = Math.PI + 1.15; // 뒤쪽 둥근 벽
  for (const [r, m, side] of [[R - 0.08, NAVY, THREE.BackSide], [R + 0.08, NAVY, THREE.FrontSide]]) { const mm = m.clone(); mm.side = side; const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H, 40, 1, true, a0, a1 - a0), mm); o.position.y = 0.16 + H / 2; o.castShadow = o.receiveShadow = true; g.add(o); }
  const at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], arc = (y, r, t, m) => tube(g, Array.from({ length: 13 }, (_, i) => at(a0 + ((a1 - a0) * i) / 12, r, y)), t, m, 40);
  arc(0.16 + H, R, 0.1, BRASS); arc(0.24, R, 0.11, STONE); for (const a of [a0, a1]) { rod(g, at(a, R, 0.16), at(a, R, 0.16 + H), 0.1, STONE, 12); sphere(g, 0.15, lit(0xffe2a0, 0.5, 1.8), ...at(a, R, 0.4 + H), 14); }
  for (const [k, a, y, s] of [[0, Math.PI + 0.72, 1.52, 0.52], [2, Math.PI, 1.55, 0.5], [1, Math.PI - 0.74, 1.52, 0.5]]) constel(g, k, (x, v) => at(a - (x * s) / R, R - 0.12, y + v * s), 0.045);
  for (let i = 0; i < 26; i++) { const a = a0 + 0.1 + ((i * 0.618) % 1) * (a1 - a0 - 0.2), y = 0.85 + ((i * 0.377) % 1) * 1.25; sphere(g, 0.016, star(2), ...at(a, R - 0.11, y), 6); }
  for (let i = 0; i < 9; i++) { const a = a0 + 0.22 + ((a1 - a0 - 0.44) * i) / 8, s = group(g, ...at(a, R - 0.38, 0.62), a); box(s, 0.43, 0.07, 0.44, WOOD, 0, 0, 0, 0.015); if (i % 2 === 0) box(s, 0.07, 0.4, 0.34, M(0x3a3038), 0, -0.22, 0); } // 긴 의자
  const t = group(g, 0.1, 0.17, 0.45, -0.5), P = [0, 1.28, 0]; for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5; rod(t, P, [Math.sin(a) * 0.52, 0, Math.cos(a) * 0.52], 0.045, WOOD); } cyl(t, 0.13, 0.13, 0.16, DARK, 0, 1.33, 0, 14);
  const d = [0, 0.62, 0.78], q = (k) => [0, 1.48 + d[1] * k, d[2] * k]; rod(t, q(-0.75), q(0.75), 0.13, BRASS, 18); rod(t, q(0.6), q(1.25), 0.18, BRASS, 18); rod(t, q(1.2), q(1.3), 0.215, DARK, 18); rod(t, q(-1), q(-0.72), 0.07, DARK, 12); rod(t, q(-0.08), q(0.08), 0.155, DARK, 18); rod(t, q(0.5), q(0.58), 0.155, DARK, 18); { const l = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), lit(0xa9c8ff, 0.3, 1.1)); l.position.set(...q(1.31)); l.rotation.x = -Math.atan2(d[1], d[2]); t.add(l); }
  return { group: g, tick: () => {}, h: 2.7 };
}
export const DESIGNS = { a: { name: '별 고리', note: '놋쇠 고리가 천천히 돌고, 소원 별이 고리에 걸려 있어요', make: rings }, b: { name: '작은 천문대', note: '남색 지붕에 별자리가 박힌 둥근 집. 지붕 틈으로 망원경이 나와요', make: dome }, c: { name: '별 지도와 망원경', note: '별자리 벽 앞에 큰 망원경. 긴 의자에 둘러앉는 자리', make: scope } };
