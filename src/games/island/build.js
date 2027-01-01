// 새 광장 섬 시안 — 배치(layouts.js) 하나를 3D로 (docs/dev/plaza/redesign.md). 겨울 마을과 같은 방법: 꼭짓점 색 한 재질로 합치기 · 되풀이는 InstancedMesh · 진짜 불빛 0
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { Pile, chimneySmoke } from '../village/build.js';
import { snowman } from '../village/spots.js';
import { SKIN } from './skin.js';
import { snowCaps } from './shopDeco.js';
import { halos } from '../village/sky.js';
import { STAIRS, onWood, onBfDock } from '../../campusLayout.js';
import { LAYOUT, SEA, PIER_Y, RING_W } from './layouts.js';
import { makeLand, terrain, cliffs, sea, spline, rand } from './land.js';
import { paving } from './paving.js';
import { REAL, buildReal } from './real.js';
import { stairs, arch, harborStairs, rail, westBridge } from './things.js';
import { K } from './kit.js';
import { makeRingCars } from './cars.js';
import { buildFarVillage } from '../village/farVillage.js';

const SEASON = {
  winter: { grass: 0xf4f7fc, grass2: 0xe3ebf6, sand: 0xe9e4dc, sandWet: 0xc9bfae, rock: 0x8f93a3, rock2: 0x737889, lip: 0xeaf0fa, quay: 0xd9dbe0, quay2: 0x9a9ea9, stone: 0xd3d1d0, stone2: 0xb9b8bd, band: 0xc79a78, curb: 0xf2f4f8, road: 0x68717e, road2: 0x7f8896, sea: 0x2f6c9c, sea2: 0x4b9cba, sea3: 0x9bd3d8 },
  green: { grass: 0x8fc46a, grass2: 0x74b05a, sand: 0xf1dcae, sandWet: 0xd9bd8b, rock: 0xa79b8e, rock2: 0x86796f, lip: 0x7fb35c, quay: 0xd8cfc0, quay2: 0xa79d90, stone: 0xe6d9c4, stone2: 0xcfbda3, band: 0xc98a62, curb: 0xf4ecdc, road: 0x7a7f88, road2: 0x8d929b, sea: 0x2c7fb8, sea2: 0x41b0c8, sea3: 0x96e2d6 },
};
const UP = new THREE.Vector3(0, 1, 0);
const treeGeo = (kind, winter) => {
  const P = new Pile(), k = 't', snow = K.snow;
  if (kind === 'pine') { P.put(k, new THREE.CylinderGeometry(0.14, 0.2, 0.9, 5, 1, true), K.wood, 0, 0.45, 0); for (const [r, h, y, c] of [[1.35, 1.7, 1.5, 0x3f6f62], [1.08, 1.5, 2.45, 0x4d8070], [0.76, 1.35, 3.35, 0x3f6f62]]) { P.put(k, new THREE.ConeGeometry(r, h, 7), winter ? c : c === 0x3f6f62 ? 0x3d7a4e : 0x4d8f5a, 0, y, 0, y); if (winter) P.put(k, new THREE.ConeGeometry(r * 0.74, h * 0.72, 7, 1, true), snow, 0, y + h * 0.2, 0, y); } }
  else { const c = kind === 'a' ? [0x6fb457, 0x83c566] : [0xf0a9b8, 0xf7c3cc]; P.put(k, new THREE.CylinderGeometry(0.13, 0.22, 1.7, 6, 1, true), K.wood, 0, 0.85, 0); for (const [x, y, z, r, i] of [[0, 2.5, 0, 1.15, 0], [0.75, 2.15, 0.25, 0.75, 1], [-0.65, 2.25, -0.35, 0.8, 1], [0.05, 3.25, 0.1, 0.78, 1]]) { P.put(k, new THREE.IcosahedronGeometry(r, 1), winter ? (kind === 'a' ? 0x5d8f7a : 0x8c6d62) : c[i], x, y, z, y); if (winter) P.put(k, new THREE.SphereGeometry(r * 1.04, 8, 3, 0, 6.29, 0, 1.15), snow, x, y + 0.04, z); } }
  return mergeGeometries(P.k.get(k));
};
const bushGeo = (winter) => { const P = new Pile(); for (const [x, z, r] of [[0, 0, 0.55], [0.5, 0.1, 0.4], [-0.45, 0.15, 0.42]]) { P.put('t', new THREE.IcosahedronGeometry(r, 1), winter ? 0x5d8f7a : 0x5fa552, x, r * 0.6, z); if (winter) P.put('t', new THREE.SphereGeometry(r * 1.06, 7, 3, 0, 6.29, 0, 1.1), K.snow, x, r * 0.62, z); } return mergeGeometries(P.k.get('t')); };
const flowerGeo = () => { const P = new Pile(); [[0, 0, 0xf6d04d], [0.3, 0.1, 0xf08a8a], [-0.25, 0.2, 0xffffff], [0.1, -0.3, 0xb79af0], [-0.2, -0.2, 0xf6a04d]].forEach(([x, z, c]) => { P.box('t', 0.04, 0.3, 0.04, 0x5fa552, x, 0.15, z); P.put('t', new THREE.OctahedronGeometry(0.12), c, x, 0.34, z); }); return mergeGeometries(P.k.get('t')); };
const rockGeo = (c) => { const P = new Pile(); P.put('t', new THREE.IcosahedronGeometry(1, 0).scale(1.2, 0.75, 1), c, 0, 0, 0); return mergeGeometries(P.k.get('t')); };

const TABLE_R = 5.2; // 탁구대 둥근 바닥 반지름
// game = 실제 광장으로 지을 때 { anim, noFountain } (합치기·바다·먼 마을은 campus.js) · 없으면 시안 페이지
export function buildIsland(scene, season = 'winter', game = null) {
  const L = LAYOUT, winter = season === 'winter', T = SEASON[season], land = makeLand(L), root = new THREE.Group(); root.name = game ? 'isle' : 'island'; scene.add(root);
  const P = new Pile(); const puffs = [], boxes = [], labels = [], o = { snow: winter, puffs, posts: [] }, r = rand(17);
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }), landMat = new THREE.MeshLambertMaterial({ vertexColors: true }), glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const pathMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const mesh = (g, m, cast = true, recv = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = recv; root.add(q); return q; };
  const ground = terrain(land, T), late = (m, k) => { if (SKIN) m.renderOrder = k; }; late(mesh(ground, landMat), 0.4); const cl = cliffs(land, T), rockMat = landMat.clone(); late(mesh(cl.geo, rockMat), 0.3); // 땅은 나중에 그림 → 건물·길에 가린 곳은 계산 안 함
  rockMat.userData = { noSnow: true, skin: 'rock' }; landMat.userData.skin = 'land'; pathMat.userData.skin = 'pave'; const water = game ? null : sea(land, T); if (water) root.add(water); landMat.userData.noSnow = true;
  // 길과 바닥
  const ring = { w: RING_W, road: true, closed: true, pts: L.ring }, ways = [...L.paths, ring].map((p) => ({ w: p.w, road: p.road, q: spline(p.pts, !!p.closed, 0) })); ways.at(-1).q.push(ways.at(-1).q[0]);
  const pads = [[...L.plaza, true], ...L.tables.map(([x, z]) => [x, z, TABLE_R]), [...L.kim, 5.6], [...L.fire, 3.6]].map(([x, z, R, band]) => ({ x, z, R, band }));
  const paths = [paving(land, [ring, ...L.paths, L.tunnel, ...pads], T), ...marks(land, ways, L)]; for (const g of paths) if (!g.attributes.aSk) g.setAttribute('aSk', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  late(mesh(mergeGeometries(paths), pathMat, false), 0.2);
  // 건물·소품 = 지금 게임 모형 그대로 (real.js). 여기는 자리(피하기)와 이름표만
  pathMat.userData.noSnow = true; const real = buildReal(L, land, winter, game); root.add(real.root); const solids = [];
  const tag = (kind, x, z, h, y = land.Y(x, z)) => labels.push({ kind, x, y: y + h, z });
  for (const [kind, [x, z, tx, tz]] of Object.entries(L.put)) { const R = REAL[kind]; if (R.round) boxes.push({ x, z, r: R.round }); else boxes.push({ x, z, rot: Math.atan2(tx - x, tz - z), w: R.box[0], d: R.box[1] }); tag(kind, x, z, R.tall); }
  for (const [x, z, tx, tz, w, d] of L.clear || []) boxes.push({ x, z, rot: Math.atan2(tx - x, tz - z), w, d });
  boxes.push({ x: L.plaza[0], z: L.plaza[1], r: 4.05 }); tag('fountain', L.plaza[0], L.plaza[1], 5.6); [...L.tables, L.kim].forEach(([x, z], i) => { boxes.push({ x, z, rot: 0, w: 1.5, d: 0.9 }); tag(i === L.tables.length ? 'kim' : 'table' + (i + 1), x, z, 2); });
  boxes.push({ x: L.fire[0], z: L.fire[1], r: 2.4 }); tag('fire', ...L.fire, 2); tag('pitch', L.pitch[0], L.pitch[1], 1.6);
  const [hx, hz, hy] = L.hall; labels.push({ kind: 'hall', x: hx - 4, y: hy + 27.4, z: hz - 20 }); const pillars = [[-4, -24, 3.5, 4.5], [13, -20, 3, 4], [-32, -24, 2, 3], [34, -20, 2.5, 4]]; pillars.forEach(([x, z, w, d]) => boxes.push({ x: x + hx, z: z + hz, rot: 0, w, d })); boxes.push({ x: hx - 18.4, z: hz - 23.6, r: 5 });
  const underHall = (x, z, m = 0) => x > hx - 36 - m && x < hx + 40 + m && z > hz - 30 - m && z < hz - 14.5 + m;
  for (const s of L.stairs) stairs(P, 'north', s, o); if (L.arch) { const y = Math.max(land.Y(L.arch.a[0], L.arch.a[1]), land.Y(L.arch.b[0], L.arch.b[1])); L.arch.y = y; arch(P, 'town', L.arch, y, 1.5, o); }
  harborStairs(P, o); labels.push({ kind: 'pier', x: 11, y: PIER_Y + 1.4, z: 44.5 }, { kind: 'boat', x: -32.6, y: SEA + 5, z: 51 }, { kind: 'market', x: -3.1, y: PIER_Y + 5.8, z: 41 });
  const west = land.C.reduce((a, c) => (Math.abs(c[1] - 2.4) < Math.abs(a[1] - 2.4) && c[0] < -30 ? c : a), [0, 999]); if (!game) westBridge(P, west[0] + 0.6, land.Y(west[0] + 1.5, 2.4), o); labels.push({ kind: 'bridge', x: west[0] - 3, y: 4, z: 2.4 });
  // 절벽 끝 나무 울타리(높은 절벽만, 계단·다리 자리는 비움) · 안쪽 바다 둘레 등불
  P.frame(0, 0, 0); { const C = land.C, open = (x, z) => STAIRS.some((s) => x > s.x0 - 0.5 && x < s.x1 + 0.5 && z > 37) || (Math.abs(z - 2.4) < 3.4 && x < -40) || (x > 3.4 && x < 18.6 && z > 37) || (L.arch && Math.abs(x - L.arch.a[0]) < L.arch.w / 2 + 0.6 && z > -15 && z < 4); let run = [];
    const flush = () => { if (run.length > 1) rail(P, 'edge', run, land.Y, o); run = []; }; for (let i = 0; i <= C.length; i += 2) { const c = C[i % C.length], n = land.near(c[0], c[1]), cx = L.c[0] - c[0], cz = L.c[1] - c[1]; if (c[2] < 0.72) { flush(); continue; } let x = c[0], z = c[1]; for (const [ax, az] of [[0, -1], [1, 0], [-1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const q = land.near(c[0] + ax * 0.8, c[1] + az * 0.8); if (q.d > 0.72) { x = c[0] + ax * 0.8; z = c[1] + az * 0.8; break; } } void n; void cx; void cz; if (open(x, z)) { flush(); continue; } run.push([x, z]); } flush(); }
  // 광장 둘레 의자 · 가로등 자리
  const [px, pz, pr] = L.plaza; for (const { x, z, yaw } of L.benches) { bench(P, x, land.Y(x, z), z, yaw + Math.PI, winter); boxes.push({ x, z, rot: yaw, w: 0.95, d: 0.35 }); }
  function nearPath(x, z) { let b = 99; for (const p of ways) for (let i = 1; i < p.q.length; i++) b = Math.min(b, segD(x, z, p.q[i - 1], p.q[i]) - p.w / 2); return b; }
  const lamps = []; const open = (x, z, pad = 0) => L.open && Math.hypot(x - L.open[0], z - L.open[1]) < L.open[2] + pad;
  const lamp = (x, z) => { if (open(x, z) || land.near(x, z).d < 0.7 || lamps.some((l) => Math.hypot(l[0] - x, l[2] - z) < 6) || hit(x, z, 0.5) || underHall(x, z, 0.5) || nearPath(x, z) < 0.15 || Math.hypot(x - px, z - pz) < pr - 0.8 || [...L.tables, L.kim].some((t) => Math.hypot(t[0] - x, t[1] - z) < 6)) return; lamps.push([x, land.Y(x, z), z]); };
  function hit(x, z, pad) { return boxes.some((b) => { if (b.r) return Math.hypot(x - b.x, z - b.z) < b.r + pad; const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return Math.abs(dx * c - dz * s) < b.w + pad && Math.abs(dx * s + dz * c) < b.d + pad; }); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; lamp(px + Math.sin(a) * (pr + 0.7), pz + Math.cos(a) * (pr + 0.7)); }
  for (const p of ways) { const q = p.q, big = p === ways.at(-1); let s = 1; for (let i = 3; i < q.length - 2; i += big ? 11 : 7) { const a = q[i - 1], b = q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = p.w / 2 + 0.55; lamp(q[i][0] - ((b[1] - a[1]) / l) * w * s, q[i][1] + ((b[0] - a[0]) / l) * w * s); s = -s; } }
  if (L.cove) land.C.forEach((c, i) => { if (c[2] < 1.6 || i % 5) return; const l = Math.hypot(c[0] - L.cove[0], c[1] - L.cove[1]) || 1; lamp(c[0] + ((c[0] - L.cove[0]) / l) * 1, c[1] + ((c[1] - L.cove[1]) / l) * 1); });
  if (winter) { const at = [[px + pr + 2.6, pz + 2.4], [px - pr - 3, pz - 3.4]]; at.forEach(([x, z], i) => { if (nearPath(x, z) > 0.8 && !hit(x, z, 1)) { P.frame(x, land.Y(x, z), z); snowman(P, 'things', 0, 0, i ? 1.4 : -1.2, 1.1, i + 1); boxes.push({ x, z, r: 0.6 }); solids.push({ x, z, r: 0.6 }); } }); }
  if (L.cove) for (const [dx, dz, ry, c] of [[-6, 3, 0.6, K.red], [3.5, -6, 1.7, K.teal], [9, 2.5, -0.5, K.yellow]]) { P.frame(L.cove[0] + dx, SEA + 0.12, L.cove[1] + dz, ry); P.put('things', new THREE.CylinderGeometry(0.95, 0.6, 0.6, 10).scale(0.85, 1, 1.9), c, 0, 0.25, 0); P.put('things', new THREE.CylinderGeometry(0.82, 0.82, 0.05, 10).scale(0.85, 1, 1.9), K.wood3, 0, 0.56, 0); P.box('things', 1.3, 0.08, 0.35, K.wood, 0, 0.62, 0.3); }

  // 합치기
  const keys = { glow: [glowMat, false, false] };
  for (const [k, gs] of P.k) { const g = mergeGeometries(gs); gs.forEach((q) => q.dispose()); const [m, c, v] = keys[k] || [mat, true, true]; mesh(g, m, c, v); }

  // 나무·덤불·바위 (되풀이 = 한 번에)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), sets = { pine: [], a: [], b: [], bush: [], flower: [], rock: [] };
  const add = (k, x, z, s, y = land.Y(x, z) - 0.08, sy = 1) => { Q.setFromAxisAngle(UP, r() * 6.28); sets[k].push(M.compose(V.set(x, y, z), Q, Sc.set(s, s * sy * (0.92 + r() * 0.2), s)).clone()); };
  const clearSee = (x, z, pad) => { if (open(x, z, pad) || hit(x, z, pad + 0.8) || nearPath(x, z) < pad || underHall(x, z, 1.5 + pad)) return false; if (Math.hypot(x - px, z - pz) < pr + pad + 0.6) return false; if ([...L.tables, L.kim].some((t) => Math.hypot(t[0] - x, t[1] - z) < 7 + pad * 0.5)) return false; if (Math.hypot(x - L.fire[0], z - L.fire[1]) < 4.6) return false; const c = Math.cos((L.pitch[2] * Math.PI) / 180), s = Math.sin((L.pitch[2] * Math.PI) / 180), dx = x - L.pitch[0], dz = z - L.pitch[1]; if (Math.abs(dx * c - dz * s) < 5.4 && Math.abs(dx * s + dz * c) < 9.8) return false; if (x > 2.8 && x < 19.4 && z > 30.5) return false; if (L.arch && Math.hypot(x - L.arch.a[0], z + 6) < 8) return false; for (const st of L.stairs) if (Math.abs(x - st.a[0]) < st.w / 2 + 1.6 && z < st.a[1] + 2 && z > st.b[1] - 2) return false; return true; };
  const frontOf = (x, z) => Object.entries(L.put).some(([k, [bx, bz, tx, tz]]) => REAL[k].shop && segD(x, z, [bx, bz], [bx + ((tx - bx) / Math.hypot(tx - bx, tz - bz)) * 9, bz + ((tz - bz) / Math.hypot(tx - bx, tz - bz)) * 9]) < 4); // 가게 앞은 나무로 안 가림
  const spots = []; const far = (x, z, d) => spots.every((s) => Math.hypot(s[0] - x, s[1] - z) > d);
  const wood = (x, z) => Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.19 - 0.6) + 0.6 * Math.sin(x * 0.11 - z * 0.13 + 2); // 나무가 모이는 곳
  for (let i = 0, n = 0; i < 9000 && n < 165; i++) {
    const x = -60 + r() * 120, z = -62 + r() * 102, q = land.near(x, z); if (q.d < 1.8 || land.Y(x, z) < -0.5) continue;
    const out = q.d < 5.4, back = z < -30, w = wood(x, z); // out = 찻길 바깥: 바다가 보이게 드문드문
    if (out ? r() > (back ? 0.4 : 0.1) : w < (back ? -0.3 : 0.25) || r() > 0.8) continue; if (!clearSee(x, z, 1.2) || frontOf(x, z) || !far(x, z, 2.5)) continue;
    spots.push([x, z]); const k = r(); add(k < (winter ? 0.84 : back ? 0.6 : 0.3) ? 'pine' : k < 0.93 ? 'a' : 'b', x, z, 0.72 + r() * (back ? 0.65 : 0.42)); solids.push({ x, z, r: k < (winter ? 0.84 : back ? 0.6 : 0.3) ? 0.6 : 0.36 }); n++; }
  for (let i = 0, n = 0; i < 5000 && n < 110; i++) { const x = -54 + r() * 108, z = -56 + r() * 94, q = land.near(x, z); if (q.d < 1.4 || land.Y(x, z) < -0.4 || !clearSee(x, z, 0.35) || !far(x, z, 1.3)) continue; if (nearPath(x, z) > 2.2 && r() > 0.25) continue; spots.push([x, z]); const s = 0.7 + r() * 0.5; add('bush', x, z, s); solids.push({ x, z, r: s * 0.55 }); n++; }
  // 자리가 정해진 나무: 난수를 안 쓰고 세움(다른 나무 자리가 안 바뀌게), 겹치는 나무·덤불은 치움
  for (const [x, z, k, s] of L.keep) { const R = k === 'pine' ? 1.8 : 3; for (const q of ['pine', 'a', 'b', 'bush']) sets[q] = sets[q].filter((m) => Math.hypot(m.elements[12] - x, m.elements[14] - z) > R); for (let i = solids.length; i--;) if (Math.hypot(solids[i].x - x, solids[i].z - z) <= R) solids.splice(i, 1); }
  { const q = spline(L.tunnel.pts, false, 0), near = (x, z) => q.some((a) => Math.hypot(a[0] - x, a[1] - z) < L.tunnel.w / 2 + 1.3); for (const k of ['pine', 'a', 'b', 'bush']) sets[k] = sets[k].filter((m) => !near(m.elements[12], m.elements[14])); for (let i = solids.length; i--;) if (near(solids[i].x, solids[i].z)) solids.splice(i, 1); }
  for (const [x, z] of Object.values(L.tips || {})) { const near = (a, b) => Math.hypot(a - x, b - z) < 3.4; for (const k of ['pine', 'a', 'b', 'bush']) sets[k] = sets[k].filter((m) => !near(m.elements[12], m.elements[14])); for (let i = solids.length; i--;) if (near(solids[i].x, solids[i].z)) solids.splice(i, 1); } // 📖 길잡이 책 자리의 나무·덤불만 치움
  for (const [x, z, k, s] of L.keep) { sets[k].push(M.compose(V.set(x, land.Y(x, z) - 0.08, z), Q.setFromAxisAngle(UP, 0.4), Sc.set(s, s, s)).clone()); solids.push({ x, z, r: k === 'pine' ? 0.6 : 0.36 }); }
  { const [x, y, z, s] = L.ledge; sets.rock.push(M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, 0.7), Sc.set(s, s, s)).clone()); }
  if (!winter) for (let i = 0, n = 0; i < 6000 && n < 260; i++) { const x = -54 + r() * 108, z = -56 + r() * 94; if (land.near(x, z).d < 1.2 || land.Y(x, z) < -0.3 || !clearSee(x, z, 0.2)) continue; if (nearPath(x, z) > 1.6 && r() > 0.3) continue; add('flower', x, z, 0.9 + r() * 0.5); n++; }
  land.C.forEach((c, i) => { if (c[2] > 1.35) return; if (r() > (c[2] > 0.6 ? 0.5 : 0.22)) return; const l = Math.hypot(c[0] - L.c[0], c[1] - L.c[1]), out = 1.2 + r() * 2.6, x = c[0] + ((c[0] - L.c[0]) / l) * out, z = c[1] + ((c[1] - L.c[1]) / l) * out; if (onWood(x, z, 1.5) || onBfDock(x, z, 1.5) || (Math.abs(z - 2.4) < 4 && x < -45)) return; if (land.near(x, z).d > 0) return; add('rock', x, z, 0.45 + r() * 1, SEA + 0.05); void i; });
  const inst = (k, g, cast = true) => { if (!sets[k].length) return; const q = new THREE.InstancedMesh(g, mat, sets[k].length); sets[k].forEach((m, i) => q.setMatrixAt(i, m)); q.castShadow = cast; q.receiveShadow = false; q.computeBoundingSphere(); root.add(q); };
  inst('pine', treeGeo('pine', winter)); inst('a', treeGeo('a', winter)); inst('b', treeGeo('b', winter)); inst('bush', bushGeo(winter)); inst('flower', flowerGeo(), false); inst('rock', rockGeo(T.rock));

  // 가로등
  let lampGlass = null; const white = new THREE.Color(1, 1, 1);
  { const G = new Pile(); G.cyl('p', 0.17, 0.24, 0.4, K.iron, 0, 0.2, 0, 8); G.cyl('p', 0.06, 0.09, 3.1, K.iron, 0, 1.7, 0, 6); G.cyl('p', 0.3, 0.16, 0.1, K.iron, 0, 3.26, 0, 6); G.put('p', new THREE.ConeGeometry(0.42, 0.3, 6), winter ? K.snow : K.iron, 0, 3.98, 0); G.cyl('p', 0.4, 0.4, 0.06, K.iron, 0, 3.82, 0, 6); G.cyl('g', 0.27, 0.19, 0.5, K.warm3, 0, 3.56, 0, 6); for (const [k, m] of [['p', mat], ['g', glowMat]]) { const q = new THREE.InstancedMesh(mergeGeometries(G.k.get(k)), m, lamps.length); lamps.forEach((l, i) => { q.setMatrixAt(i, M.makeTranslation(...l)); if (k === 'g') q.setColorAt(i, white); }); if (k === 'g') lampGlass = q; q.castShadow = k === 'p'; q.computeBoundingSphere(); root.add(q); } }
  if (SKIN && winter) { const c = snowCaps(real.shops, lamps, o.posts); root.add(c); late(c, 0.1); } // 지붕·가로등·울타리에 도톰한 눈
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [q, a] of [[0, 0.62], [0.25, 0.42], [0.55, 0.15], [0.8, 0.04], [1, 0]]) g.addColorStop(q, `rgba(255,255,255,${a})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  for (const [kind, [x, z, tx, tz]] of Object.entries(L.put)) if (REAL[kind].shop) { const l = Math.hypot(tx - x, tz - z), f = REAL[kind].box[1] + 1.2; P.frame(0, 0, 0); P.spill(x + ((tx - x) / l) * f, land.Y(x, z), z + ((tz - z) / l) * f, 10, 0.95); }
  const quads = [...lamps.map((l) => [...l, 8, 0.9]), ...P.pool].map(([x, y, z, size, k]) => { const g = new THREE.PlaneGeometry(size, size, 2, 2).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), q = land.near(X, Z).d; p.setY(i, y < -0.6 ? y + 0.06 : Math.max(q > 0 ? land.Y(X, Z) : y, Math.abs(y - (q > 0 ? land.Y(X, Z) : y)) < 1.2 ? y : -99) + 0.2); } g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => [1, 1, 1, k]).flat(), 4)); return g; });
  const pool = new THREE.Mesh(mergeGeometries(quads), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0xffcb88, vertexColors: true, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 })); pool.renderOrder = 2; root.add(pool);
  const halo = halos([...lamps.map(([x, y, z]) => new THREE.Vector3(x, y + 3.56, z)), ...P.halo]); root.add(halo); const smoke = chimneySmoke(puffs); root.add(smoke);
  // 걷기
  const walkY = (x, z) => { for (const s of STAIRS) if (x > s.x0 && x < s.x1 && z > 39 && z < 43.2) return PIER_Y * ((z - 39) / 4.2); if (onWood(x, z) || onBfDock(x, z)) return PIER_Y; for (const s of L.stairs) { const lo = s.a[1], hi = s.b[1]; if (Math.abs(x - s.a[0]) < s.w / 2 && z < lo && z > hi) return s.a[2] + ((s.b[2] - s.a[2]) * (lo - z)) / (lo - hi) + 0.12; } if (L.arch && Math.abs(x - L.arch.a[0]) < L.arch.w / 2 && z < L.arch.a[1] && z > L.arch.b[1]) return L.arch.y + 1.5 * Math.sin((Math.PI * (L.arch.a[1] - z)) / (L.arch.a[1] - L.arch.b[1])) + 0.12; const q = land.near(x, z); return q.d < 0 ? SEA : land.heightAt(x, z, q) + 0.1; };
  const blocked = (x, z) => { if (hit(x, z, 0.35)) return true; if (STAIRS.some((s) => x > s.x0 + 0.4 && x < s.x1 - 0.4 && z > 37.5 && z < 43.5) || [-0.35, 0.35].every((a) => [-0.35, 0.35].every((b) => onWood(x + a, z + b) || onBfDock(x + a, z + b)))) return onWood(x, z) && Math.abs(x + 3.1) < 2.8 && z < 42.6; if (L.arch && Math.abs(x - L.arch.a[0]) < L.arch.w / 2 - 0.4 && z < L.arch.a[1] + 1 && z > L.arch.b[1] - 1) return false; const q = land.near(x, z); return q.d < 1.1 || land.heightAt(x, z, q) < SEA + 0.4; };
  const cars = makeRingCars(walkY); root.add(cars.group);
  const farPic = winter && !game ? buildFarVillage() : null; if (farPic) { farPic.position.y += 3; root.add(farPic); } // 바다 건너 겨울 마을 (지금 게임 그림)
  let tri = 0, n = 0; root.traverse((q) => { if (q.isMesh) { tri += ((q.geometry.index ? q.geometry.index.count : q.geometry.attributes.position.count) / 3) * (q.count ?? 1); n++; } });
  if (game) { for (const [x, , z] of lamps) solids.push({ x, z, r: 0.16 }); for (const b of L.benches) solids.push({ x: b.x, z: b.z, yaw: b.yaw, x0: -0.95, x1: 0.95, z0: -0.2, z1: 0.36 }); }
  return { skin: { ground, paves: paths.slice(0, 1) }, ways, lampsAt: lamps, lampGlass, hit, solids, L, root, real, cars, farPic, ring: ways.at(-1).q, land, labels, water, walkY, blocked, smoke, glow: glowMat, pool, halo, farNight: { value: 0 }, tri: Math.round(tri), meshes: n, lamps: lamps.length, dispose() { scene.remove(root); root.traverse((q) => { q.geometry?.dispose(); }); } };
}
function segD(x, z, A, B) { const dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - A[0] - dx * t, z - A[1] - dz * t); }
function bench(P, x, y, z, ry, snow) { P.frame(x, y, z, ry); P.box('things', 1.9, 0.1, 0.55, K.wood3, 0, 0.48, 0); P.box('things', 1.9, 0.46, 0.09, K.wood3, 0, 0.86, -0.28); for (const s of [-0.75, 0.75]) P.box('things', 0.1, 0.48, 0.5, K.iron, s, 0.24, 0); if (snow) P.box('things', 1.86, 0.09, 0.16, K.snow, 0, 1.13, -0.28); }
/* 찻길 가운데 점선 + 사람 길이 건너는 곳 횡단보도 */
function marks(land, ways, L) {
  const q = ways.at(-1).q, out = [], onArch = (z, x) => L.arch && Math.abs(x - L.arch.a[0]) < 1 && z < L.arch.a[1] + 1 && z > L.arch.b[1] - 1;
  const quad = (x, z, dx, dz, w, l, hex) => { const pos = [], c = new THREE.Color(hex), col = [], p = (a, b) => { const X = x + dx * a - dz * b, Z = z + dz * a + dx * b; pos.push(X, land.Y(X, Z) + 0.13, Z); col.push(c.r, c.g, c.b); }; p(-l / 2, -w / 2); p(-l / 2, w / 2); p(l / 2, w / 2); p(-l / 2, -w / 2); p(l / 2, w / 2); p(l / 2, -w / 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
  const cross = []; for (const p of ways.slice(0, -1)) if (!p.road) p.q.forEach(([x, z], i) => { if (!i || i === p.q.length - 1) return; const k = q.findIndex((a) => Math.hypot(a[0] - x, a[1] - z) < 0.75); if (k > 0 && cross.every((o) => Math.abs(o[0] - k) > 5)) cross.push([k, p.w]); });
  for (let i = 1; i < q.length - 1; i += 4) { const [a, b] = [q[i - 1], q[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (onArch(q[i][1], q[i][0]) || cross.some((o) => Math.abs(o[0] - i) < 4)) continue; out.push(quad(q[i][0], q[i][1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, 0.16, 1.7, 0xf3e3b4)); }
  for (const [k, w] of cross) { const a = q[k - 1], b = q[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let j = -3; j <= 3; j++) out.push(quad(q[k][0] - dz * j * 0.64, q[k][1] + dx * j * 0.64, dx, dz, 0.36, w * 0.9, 0xf7f4ec)); }
  return out;
}
