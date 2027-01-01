// 💡 새 광장 섬 — 겨울 불빛 장식 (docs/dev/plaza/redesign.md). 모양은 옛 광장 것 그대로(xmas/plazaDecor·photoSpots·trailDeco), 자리만 여기서 정함
//  · 줄전구 = 분수(트리) 광장 둘레와 안쪽 바다 둘레의 가로등 사이 · 터널 = 본관 앞 언덕에서 연못 정원 가는 길 · 랜턴 = 사람 길 양옆
import * as THREE from 'three';
import { buildXmasLights } from '../../xmas/plazaDecor.js';
import { buildPhotoSpots } from '../../xmas/photoSpots.js';
import { haloSet, lanternSet, spread } from '../../xmas/trailDeco.js';
import { lite } from '../../plazaLook.js';
import { spline } from './shape.js';

const { hypot, atan2 } = Math, KEEP = [1, 1, 0.75, 0.5, 0.34]; // 느린 PC(lite.step)에서 남길 몫
const TOP = 3.35, GAP = 16.5; // 가로등에 거는 높이 · 이보다 먼 가로등끼리는 안 이음

/* 가운데(cx, cz)를 도는 차례로 이웃 가로등을 이음 */
function loop(lamps, cx, cz, ok = () => true) {
  const A = [...lamps].sort((p, q) => atan2(p[0] - cx, p[2] - cz) - atan2(q[0] - cx, q[2] - cz)), out = [];
  A.forEach((p, i) => { const q = A[(i + 1) % A.length], d = hypot(p[0] - q[0], p[2] - q[2]); if (A.length > 2 && d < GAP && ok((p[0] + q[0]) / 2, (p[2] + q[2]) / 2)) out.push([[p[0], p[1] + TOP, p[2]], [q[0], q[1] + TOP, q[2]], 0.25 + d * 0.045]); });
  return out;
}
/* 길 점 → { x, z, dx, dz, w, s } (0.5m마다, photoSpots.js가 쓰는 모양) */
function along(p) {
  const q = spline(p.pts, false, 0), out = []; let s = 0, need = 0;
  for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], l = hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue; while (need <= s + l) { const t = (need - s) / l; out.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, w: p.w, s: need }); need += 0.5; } s += l; }
  return out;
}

export function buildIsleLights(w, anim) {
  const { L, land, ways, lampsAt, hit } = w, root = new THREE.Group(), solids = []; root.name = 'isle-lights'; root.userData.noBake = true;
  // 1) 줄전구
  const [px, pz, pr] = L.plaza, [cx, cz] = L.cove, plaza = lampsAt.filter(([x, , z]) => Math.abs(hypot(x - px, z - pz) - pr - 0.7) < 0.3), cove = lampsAt.filter(([x, , z]) => { const q = land.near(x, z); return q.w > 1.2 && q.d < 4.5; });
  // 광장은 가로등이 넷뿐이라 그 사이에 가는 기둥 넷 (길·게시판에서 가장 먼 각도로)
  const posts = [45, 135, 225, 315].map((a) => { let best = null, bd = -1; for (let k = -14; k <= 14; k += 2) { const t = ((a + k) * Math.PI) / 180, x = px + Math.sin(t) * (pr + 0.7), z = pz + Math.cos(t) * (pr + 0.7); if (hit(x, z, 0.6)) continue; const d = Math.min(...ways.map((p) => Math.min(...p.q.map((q) => hypot(q[0] - x, q[1] - z))) - p.w / 2)) - Math.abs(k) * 0.02; if (d > bd) { bd = d; best = [x, z]; } } return best; }).filter(Boolean);
  for (const [x, z] of posts) solids.push({ x, z, r: 0.1 });
  root.add(buildXmasLights({ spans: [...loop([...plaza, ...posts.map(([x, z]) => [x, land.Y(x, z) + 0.55, z])], px, pz), ...loop(cove, cx, cz, (x, z) => land.near(x, z).d > -2)], posts }));
  // 2) 줄전구 터널
  const T = along(L.tunnel), y = land.Y(T[0].x, T[0].z) + 0.08, tn = buildPhotoSpots(anim, { S: T, y }); root.add(tn); for (const p of tn.userData.posts) solids.push({ x: p[0], z: p[2], r: 0.08 });
  // 3) 랜턴: 사람 길 양옆 3.5m마다. 다른 길·바닥·건물·가로등과 겹치거나 비탈이면 건너뜀
  const list = [], pads = [[px, pz, pr], ...L.tables.map(([x, z]) => [x, z, 5.2]), [...L.kim, 5.6], [...L.fire, 3.6]], walk = ways.filter((p) => !p.road);
  L.paths.filter((p) => !p.road).forEach((p, n) => along(p).forEach((q, i) => { if (i % 7 !== 3) return; for (const sd of [-1, 1]) {
    const o = sd * (p.w / 2 + 0.3), x = q.x - q.dz * o, z = q.z + q.dx * o, g = land.Y(x, z);
    if (ways.some((r) => r !== walk[n] && r.q.some((a) => hypot(a[0] - x, a[1] - z) < r.w / 2 + 0.45)) || pads.some(([a, b, r]) => hypot(a - x, b - z) < r + 0.3) || lampsAt.some((l) => hypot(l[0] - x, l[2] - z) < 1.6) || hit(x, z, 0.3)) continue;
    if (L.stairs.some((s) => Math.abs(x - s.a[0]) < s.w / 2 + 1 && z < s.a[1] + 1 && z > s.b[1] - 1) || land.near(x, z).d < 1 || z > 37 || [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([a, b]) => Math.abs(land.Y(x + a, z + b) - g) > 0.12)) continue;
    list.push({ x, y: g, z, ry: ((i * 37 + n * 11) % 10) * 0.06, k: list.length >> 1 });
  } }));
  const A = spread(list), { parts, pool, poolMat } = lanternSet(A.map((l) => ({ ...l, y: l.y + 0.02 }))), H = A.map((l) => ({ p: [l.x, l.y + 0.34, l.z], c: '#ffb04a' })), { hg, haloMat, halos } = haloSet(H), lan = new THREE.Group();
  pool.position.y = 0.14; lan.add(...parts, pool, halos); root.add(lan); // 발밑 빛은 길 돌바닥·갓돌보다 위
  lan.userData.nightFx = (k) => { if (w.dark) k = 0; haloMat.opacity = k * 0.85; poolMat.opacity = k * 0.75; halos.visible = pool.visible = k > 0.04; };
  let step = -1; anim.push(() => { if (lite.step === step) return; step = lite.step; const k = KEEP[step] ?? 0.34; for (const m of [...parts, pool]) m.count = Math.ceil(m.userData.full * k); hg.setDrawRange(0, Math.ceil(H.length * k)); });
  root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.userData.noCast = true; o.userData.noBake = true; });
  root.userData.n = { spans: plaza.length + cove.length, lanterns: list.length };
  return { root, solids, dots: list.map((l) => [l.x, l.z, 1]) }; // dots = 바닥 불빛 그림에 찍을 자리 (skin.js)
}
