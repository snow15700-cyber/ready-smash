// 🏠 이웃 집 = 부동산 집 8종의 가벼운 겉모습 (docs/dev/village.md 9장)
// 벽·창·문은 plans.js 설계도를 그대로 읽음(집을 고치면 이웃 집도 따라 바뀜) · 안 보이는 방 안·안쪽 벽은 안 만듦 · 둥근 상자 대신 보통 상자
// 지붕 숫자(ROOF)는 roofs.js ROOFS, 차고는 plazaBuildings.js buildGarage와 같은 값 — 그쪽을 바꾸면 여기도 (비교: /village-mock.html?pair=1)
import * as THREE from 'three';
import { COL, WALL_H, WALL_T } from '../home/homeBuild.js';
import { HOUSE_PLANS } from '../home/plans.js';
import { quilt, hipQuilt, bankSnow } from './capSnow.js';
import { peakWall, styleOf, dressWall, dressGarage, tiles } from './facade.js';

const T = WALL_T, OV = 0.35, TH = 0.1, BASE = 0.2; // BASE = 집 받침이 눈 위로 올라온 높이
const SNOW = 0xffffff, SNOW2 = 0xeaf0fa, ICE = 0xd3ecf8, TIM = 0x8a5a3a, STEEL = 0x2c2f36, MINT0 = 0xa8d5c2, TERRA0 = [0xd9785a, 0xe08a68, 0xc96c50];
export const GARAGE_DX = 3.73; // 집 오른쪽 벽 ~ 차고 가운데 (homeGarage.js garageSpotRoad)

/* 설계도 읽기: 바깥벽만 남김. 벽 = { a, b(실제 가운데 줄), L, out(바깥 = +z인 틀로 돌리는 각), paint, h, peak, holes[u는 a에서] } */
const cache = new Map();
export function readPlan(id) {
  if (cache.has(id)) return cache.get(id);
  const rooms = [], raw = [];
  const k = {
    room(name, x0, z0, x1, z1) { rooms.push({ x0, z0, x1, z1 }); return k; },
    wall(a, b, o = {}) { raw.push({ a, b, o, holes: o.holes || [] }); return k; },
    low(a, b, o = {}) { // 메운 앞벽 + 3m마다 창 (homeBuild.js low()의 closed·frontWins와 같은 규칙)
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = o.door, holes = d ? [{ k: 'door', u: d.u, w: d.w, h: 2.1, panel: d.panel ?? COL.blue }] : [];
      for (let u = 1.4; u <= L - 1.4; u += 3) if (!d || Math.abs(u - d.u) > d.w / 2 + 1.1) holes.push({ k: 'win', u, w: 1.5, y0: 1, y1: 2.15, cols: 2, rows: 1 });
      raw.push({ a, b, o, holes }); return k;
    },
    beam: () => k, portal: () => k, eave: () => k, windowSeat: () => k, outside: () => k,
  };
  HOUSE_PLANS.find((p) => p.id === id).build(k);
  const inR = (x, z) => rooms.some((q) => x > q.x0 + 1e-3 && x < q.x1 - 1e-3 && z > q.z0 + 1e-3 && z < q.z1 - 1e-3), walls = [];
  for (const { a, b, o, holes } of raw) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const p = inR(mx + nx * 0.3, mz + nz * 0.3), m = inR(mx - nx * 0.3, mz - nz * 0.3); if (p === m) continue; // 방 사이 벽
    const s = p ? -1 : 1, ox = (nx * s * T) / 2, oz = (nz * s * T) / 2;
    const ends = [-1, 1].map((e) => { const q = e < 0 ? a : b; return !inR(q[0] + ox + ((e * dx) / L) * (T / 2), q[1] + oz + ((e * dz) / L) * (T / 2)); }); // 모서리 메움
    walls.push({ x: mx + ox, z: mz + oz, L, s, ry: Math.atan2(-dz, dx) + (s < 0 ? Math.PI : 0), paint: o.paint ?? COL.cream, h: o.h ?? WALL_H, peak: o.peak, frame: o.frame ?? COL.frame, holes, ends: s < 0 ? ends.reverse() : ends });
  }
  const yaw = k.roadYaw || 0, c = Math.round(Math.cos(yaw)), sn = Math.round(Math.sin(-yaw)); // 집 틀 → 길 쪽 틀(길 = +z)
  const road = (x, z) => [x * c + z * sn, -x * sn + z * c];
  const rects = rooms.map((q) => { const [x0, z0] = road(q.x0, q.z0), [x1, z1] = road(q.x1, q.z1); return [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]; });
  const box = rects.reduce((o, r) => [Math.min(o[0], r[0]), Math.min(o[1], r[1]), Math.max(o[2], r[2]), Math.max(o[3], r[3])]);
  let door = [0, box[3]];
  for (const w of walls) for (const q of w.holes) if (q.k === 'door' && q.panel) { const u = (q.u - w.L / 2) * (w.s < 0 ? -1 : 1); door = road(w.x + Math.cos(w.ry) * u, w.z - Math.sin(w.ry) * u); }
  const r = { id, rooms, walls, yaw, rects, box, door }; cache.set(id, r); return r;
}

const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
const mul = (a, b) => a.clone().multiply(b);
// 색이 다른 네모들(세로 번짐) 한 덩어리: [x, y, w, h, 위 색, 아래 색, z]
function quads(list) {
  const pos = [], col = [], a = new THREE.Color(), b = new THREE.Color();
  for (const [x, y, w, h, top, bot, z = 0] of list) {
    const X = x - w / 2, Y = y - h / 2, v = [[X, Y, 1], [X + w, Y, 1], [X + w, Y + h, 0], [X, Y, 1], [X + w, Y + h, 0], [X, Y + h, 0]]; a.set(top); b.set(bot);
    for (const [vx, vy, k] of v) { const c = k ? b : a; pos.push(vx, vy, z); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const tri2 = (pts, d) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };

// 벽에 기대 쌓인 눈: 벽 쪽이 높고 앞·양 끝이 땅에 닿음 (z 0 = 벽)
function drift(L, h, d) {
  const e = Math.min(0.55, L * 0.3), H = h + BASE, A = [-L / 2, 0, 0], B = [L / 2, 0, 0], a = [-L / 2 + e, H, 0], b = [L / 2 - e, H, 0], c = [-L / 2 + e * 0.8, 0, d], f = [L / 2 - e * 0.8, 0, d], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...f, ...a, ...f, ...b, ...A, ...c, ...a, ...b, ...f, ...B], 3)); g.computeVertexNormals(); return g;
}

/* 🪟 커튼 친 창 (12/22 사용자: 빈 방 그림 대신): 주름 천 뒤로 등불이 비침 · 방 안은 안 보임. 천 색은 집마다 하나(P.cloth), 가끔 불 꺼진 창·창턱 고양이·화분 그림자 */
const CLOTH = [0xffdca6, 0xf09a72, 0xf5c06a, 0xe3c79a, 0xeaa593, 0xd8b7a6];
// x0~x1 안을 주름 결로 채움. top(x)·bot(x) = 위아래 줄(둥근 창·세모 창도 같은 천), gap = 가운데 벌어진 틈(아래쪽 폭)
function curtain(P, x0, x1, top, bot, r, { lit = true, gap = 0.1 } = {}) {
  const n = Math.max(6, Math.round((x1 - x0) / 0.13)), mid = (x0 + x1) / 2, W = x1 - x0, pos = [], col = [], cloth = new THREE.Color(P.cloth), warm = new THREE.Color(0xfff2c4), c = new THREE.Color();
  const lx = x0 + W * (0.3 + r() * 0.4), H = Math.max(0.3, top(mid) - bot(mid)), ly = bot(mid) + H * 0.58, ph = r() * 6; // 방 안 등 자리
  const at = (i, v) => { const x = x0 + (W * i) / n; return [x, bot(x) + (top(x) - bot(x)) * v, 0.014]; };
  const shade = (i, [x, y]) => {
    const fold = i % 2 ? 0.72 : 1, sway = 0.94 + 0.06 * Math.sin(ph + i * 1.9), d = Math.hypot((x - lx) / 1.15, (y - ly) / 0.95), g = Math.max(0, 1 - d) ** 1.4;
    c.copy(cloth).multiplyScalar(fold * sway * (lit ? 0.9 : 1)); if (lit) c.lerp(warm, g * 0.74 * (i % 2 ? 0.6 : 1)); else { const l = (c.r * 0.4 + c.g * 0.5 + c.b * 0.1) * 0.42; c.setRGB(l * 0.86, l * 0.88, l * 0.92); } // 불 꺼진 방 = 푸른 회색 천
    return [c.r, c.g, c.b];
  };
  const R = [0, 0.5, 1];
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) for (const [q, v] of [[i, R[j]], [i + 1, R[j]], [i + 1, R[j + 1]], [i, R[j]], [i + 1, R[j + 1]], [i, R[j + 1]]]) { const p = at(q, v); pos.push(...p); col.push(...shade(q, p)); }
  if (gap) { // 두 장이 만나는 틈: 아래로 갈수록 벌어진 밝은 줄
    const t = top(mid), b = bot(mid), A = lit ? [1, 0.9, 0.62] : [0.1, 0.14, 0.26]; for (const [x, y] of [[-gap / 2, b], [gap / 2, b], [0.012, t], [-gap / 2, b], [0.012, t], [-0.012, t]]) { pos.push(mid + x, y, 0.018); col.push(...A); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const SHADE = 0x6b3f33; // 창턱 그림자 색
function sillCat(P, u, y, s) { // 앉은 고양이 뒷모습
  const p = (g, x, h) => P.put('glow', g, SHADE, u + x * s, y + h, 0.024);
  p(new THREE.CircleGeometry(0.15, 10).scale(1, 1.35, 1), 0, 0.19); p(new THREE.CircleGeometry(0.105, 10), 0.01, 0.46); for (const e of [-1, 1]) p(new THREE.CircleGeometry(0.055, 3, Math.PI / 2), 0.01 + e * 0.066, 0.555); p(new THREE.TorusGeometry(0.1, 0.022, 3, 8, Math.PI * 1.1), 0.2, 0.09);
}
function sillPlant(P, u, y) { P.put('glow', quads([[u, y + 0.09, 0.2, 0.18, SHADE, SHADE, 0.024]]), null); for (const [a, l] of [[-0.6, 0.26], [-0.15, 0.36], [0.35, 0.3], [0.8, 0.22]]) P.put('glow', new THREE.CircleGeometry(0.5, 6).scale(0.13, l, 1).translate(0, l / 2, 0), SHADE, u, y + 0.16, 0.024, 0, 0, -a); }

/* 창: 틀 + 커튼 + 살 + 창턱 눈. 틀: +z = 바깥, 벽 바깥면 = z 0 */
function windowAt(P, k, q, frame, r, snow) {
  const w = q.w, h = q.y1 - q.y0, cy = (q.y0 + q.y1) / 2, fw = q.fw ?? 0.09, big = h > 1.8, lit = r() > 0.16 || big;
  P.put('glow', curtain(P, q.u - w / 2, q.u + w / 2, () => q.y1, () => q.y0, r, { lit, gap: 0.05 + r() * 0.09 }), null);
  P.put('glow', quads([[q.u, q.y1 - 0.05, w, 0.1, ...(lit ? [0.62, 0.5].map((m) => new THREE.Color(P.cloth).multiplyScalar(m).getHex()) : [0x74777c, 0x696c72]), 0.022]]), null); // 커튼 윗단
  if (lit && !big && w > 0.9) { const t = r(), u = q.u + (t < 0.5 ? -1 : 1) * w * 0.27; if (t < 0.14 || t > 0.9) sillCat(P, u, q.y0, t < 0.5 ? 1 : -1); else if (t < 0.32) sillPlant(P, u, q.y0); }
  for (const s of [-1, 1]) { P.box(k, w + fw * 2, fw, 0.13, frame, q.u, cy + s * (h / 2 + fw / 2), 0.03); P.box(k, fw, h, 0.13, frame, q.u + s * (w / 2 + fw / 2), cy, 0.03); }
  const cols = q.cols ?? 2, rows = q.rows ?? 2, mull = []; for (let i = 1; i < cols; i++) mull.push([q.u - w / 2 + (w * i) / cols, cy, fw * 0.6, h, frame, frame, 0.05]); for (let i = 1; i < rows; i++) mull.push([q.u, q.y0 + (h * i) / rows, w, fw * 0.6, frame, frame, 0.05]);
  if (mull.length) P.put(k, quads(mull), null);
  if (q.y0 > 0.2) { P.box(k, w + 0.28, 0.06, 0.2, COL.trim, q.u, q.y0 - fw - 0.03, 0.08); if (snow) P.box(k, w + 0.2, 0.08, 0.16, SNOW, q.u, q.y0 - fw + 0.04, 0.12); }
}
function roundAt(P, k, q, frame, r) {
  const f = (x) => Math.sqrt(Math.max(0, q.r ** 2 - (x - q.u) ** 2)); P.put('glow', curtain(P, q.u - q.r, q.u + q.r, (x) => q.y + f(x), (x) => q.y - f(x), r, { gap: 0.07 }), null);
  P.put(k, new THREE.TorusGeometry(q.r + 0.05, 0.09, 4, 16), frame, q.u, q.y, 0.04); P.put(k, quads([[q.u, q.y, q.r * 2, 0.05, frame, frame, 0.05], [q.u, q.y, 0.05, q.r * 2, frame, frame, 0.05]]), null);
}
function doorAt(P, k, q, r) {
  const d2 = new THREE.Color(q.panel).multiplyScalar(0.86).getHex();
  for (const s of [-1, 1]) P.box(k, 0.12, q.h, 0.16, COL.trim, q.u + s * (q.w / 2 + 0.04), q.h / 2, 0.03); P.box(k, q.w + 0.2, 0.12, 0.16, COL.trim, q.u, q.h + 0.06, 0.03);
  P.put(k, quads([[q.u, q.h / 2, q.w - 0.04, q.h, q.panel, q.panel, 0.02], [q.u, 0.55, q.w - 0.36, 0.62, d2, d2, 0.028], [q.u, 1.45, q.w - 0.36, 0.62, d2, d2, 0.028]]), null);
  P.box(k, 0.09, 0.09, 0.08, 0xf2c14e, q.u + (q.flip ? -1 : 1) * (q.w / 2 - 0.16), 1.0, 0.06); // 손잡이 = 진짜 집과 같은 쪽
  P.box(k, q.w + 0.5, BASE, 0.75, COL.slab, q.u, -BASE / 2, 0.45); P.box(k, q.w - 0.1, 0.03, 0.42, 0x8a6a58, q.u, 0.01, 0.42); // 디딤돌 + 깔개
  P.box(k, 0.2, 0.05, 0.22, STEEL, q.u, q.h + 0.36, 0.12); P.box('glow', 0.15, 0.2, 0.15, 0xffe2a0, q.u, q.h + 0.24, 0.14); // 현관등
}

/* 지붕에 쌓인 눈 한 장: 아래쪽이 물결 → 밑의 지붕 색이 보임. 판 틀(x = 마루 따라, z = −L/2 마루 → +L/2 처마, y = 위) */
function snowSheet(x0, x1, L, r, flat) {
  const n = Math.max(3, Math.round((x1 - x0) / 0.75)), h = 0.17, pos = [], P = [];
  const p0 = r() * 6, z0 = -L / 2 - 0.02; for (let i = 0; i <= n; i++) P.push([x0 + ((x1 - x0) * i) / n, flat ? L / 2 : L / 2 - 0.3 - 0.13 * Math.sin(p0 + i * 1.7) - r() * 0.1]);
  const f = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    const [a, za] = P[i], [b, zb] = P[i + 1]; f([a, h, z0], [a, h, za - 0.1], [b, h, zb - 0.1], [b, h, z0]); f([a, h, za - 0.1], [a, 0.03, za], [b, 0.03, zb], [b, h, zb - 0.1]);
    if (!i) f([a, h, z0], [a, 0, z0], [a, 0, za], [a, h, za - 0.1]); if (i === n - 1) f([b, h, z0], [b, h, zb - 0.1], [b, 0, zb], [b, 0, z0]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function skylightAt(P, k, x, z) { P.box(k, 0.66, 0.16, 0.82, 0x5d6470, x, 0.12, z); const g = quads([[x, -z, 0.5, 0.66, ...(P.st && !P.st.snow ? [0xd8ecf6, 0xb4d3e6] : [0xffe3a0, 0xffb765]), 0.24]]).rotateX(-Math.PI / 2); P.put('glow', g, null); }

function gable(P, k, at, r, snow, x0, z0, x1, z1, o) {
  const S = P.st; if (S) o = { ...o, style: '', color: S.roof2, wall: S.wall, ends: o.ends.map((e) => (e === 'wall' ? 'timber' : e)) };
  const alongX = o.along === 'x', len = (alongX ? x1 - x0 : z1 - z0) + T * 2, half = (alongX ? z1 - z0 : x1 - x0) / 2 + T, rise = o.rise, ang = Math.atan2(rise, half), top = WALL_H + rise;
  const cut = o.cut || [], inner = o.inner || [], ov = [0, 1].map((i) => (inner.includes(i) ? 0 : OV)), W = len + ov[0] + ov[1], cx0 = (ov[0] - ov[1]) / 2, metal = o.style === 'metal';
  const g = mul(at, M4((x0 + x1) / 2, 0, (z0 + z1) / 2, alongX ? 0 : Math.PI / 2)), edge = S ? S.edge : metal ? STEEL : o.style === 'wood' ? 0xb07a4c : 0xb85d38;
  for (const s of [1, -1]) {
    const L = (half + (cut.includes(s) ? 0 : OV)) / Math.cos(ang), cx = s > 0 ? cx0 : -cx0;
    P.at.copy(mul(mul(g, M4(0, top, 0, s > 0 ? 0 : Math.PI)), M4(0, (-Math.sin(ang) * L) / 2, (Math.cos(ang) * L) / 2, 0, ang)));
    P.box(k, W, TH, L, o.color, cx, 0, 0);
    if (metal) for (let i = 0; i <= Math.round(W / 0.5); i++) P.box(k, 0.04, 0.05, L, STEEL, cx - W / 2 + (W * i) / Math.round(W / 0.5), TH / 2 + 0.02, 0); // 함석 골
    else P.box(k, W, 0.03, 0.05, edge, cx, TH / 2 + 0.01, L / 2 - 0.22); // 기와 한 줄
    if (S) { P.at.multiply(M4(0, TH / 2, 0)); if (!S.snow || !cut.includes(s)) tiles(P, k, cx, W, L, S.roof, S.roof2, S.snow ? 2 : Math.ceil(L / 0.34), S.snow ? null : (x, z) => (o.skylight || []).some((q) => (q[2] ?? 1) === s && Math.abs(x - cx - q[0] * W) < 0.45 && Math.abs(z - (q[1] - 0.5) * L) < 0.6)); P.at.multiply(M4(0, -TH / 2, 0)); [0, 1].forEach((i) => { if (ov[i]) P.box(k, 0.1, 0.26, L + 0.04, edge, cx + (i ? -1 : 1) * s * (W / 2 + 0.02), 0, 0); }); }
    if (!cut.includes(s)) P.box(k, W + 0.04, 0.17, 0.1, edge, cx, 0, L / 2 - 0.04);
    if (snow) { P.at.multiply(M4(0, TH / 2, 0)); P.put(k, P.soft ? quilt(cx - W / 2 + 0.02, cx + W / 2 - 0.02, -L / 2 - 0.02, L / 2, { flat: cut.includes(s), bare: S ? 0.4 : 0.28 }) : snowSheet(cx - W / 2 + 0.05, cx + W / 2 - 0.05, L, r, cut.includes(s)), SNOW); P.at.multiply(M4(0, -TH / 2, 0)); }
    for (const [u, v] of (o.skylight || []).filter((q) => (q[2] ?? 1) === s)) skylightAt(P, k, cx + u * W, (v - 0.5) * L);
    if (snow && !cut.includes(s)) { // 고드름 (처마 끝, 똑바로 아래로)
      const y = top - Math.sin(ang) * L - 0.05, z = Math.cos(ang) * L - 0.02, n = Math.round(W * 1.3); P.at.copy(mul(g, M4(0, 0, 0, s > 0 ? 0 : Math.PI)));
      for (let i = 0; i < n; i++) { if (r() < 0.45) continue; const h = 0.14 + r() * 0.26; P.put(k, new THREE.ConeGeometry(0.035, h, 3, 1, true).rotateX(Math.PI), ICE, cx - W / 2 + ((i + r()) * W) / n, y - h / 2 - 0.04, z); }
    }
  }
  P.at.copy(g); P.box(k, W + 0.06, 0.2, 0.22, S ? S.roof2 : metal ? STEEL : 0xa94f30, cx0, top + 0.06, 0); if (snow) P.box(k, W - 0.08, 0.16, 0.36, SNOW, cx0, top + 0.16, 0);
  o.ends.forEach((kind, i) => {
    if (!kind) return;
    const dir = i ? -1 : 1, hl = cut.includes(1) ? half - T - 0.005 : half, hr = cut.includes(-1) ? half - T - 0.005 : half, yAt = (d) => Math.max(0, rise * (1 - d / half) - 0.04);
    P.at.copy(mul(g, M4(dir * (len / 2 - T / 2), WALL_H, 0, Math.PI / 2))); // 세모: −x = 판 1 쪽
    P.put(k, tri2([[-hl, -0.02], [hr, -0.02], [hr, yAt(hr)], [0, rise - 0.04], [-hl, yAt(hl)]], T + 0.04), o.wall ?? COL.cream);
    if (kind === 'wall' || inner.includes(i)) return; const z = dir * (T / 2 + 0.03), c = S?.post || (kind === 'glass' ? 0x4a5363 : TIM);
    if (kind === 'glass') { const xl = -hl + 0.25, xr = hr - 0.25, m = curtain(P, xl, xr, (x) => 0.1 + (rise - 0.3) * Math.max(0, x < 0 ? 1 - x / xl : 1 - x / xr), () => 0.1, r, { gap: 0 }); if (dir < 0) m.rotateY(Math.PI); P.put('glow', m, null, 0, 0, z + dir * 0.016); }
    const bar = (ax, ay, bx, by, w = 0.11) => P.box(k, Math.hypot(bx - ax, by - ay), w, 0.05, c, (ax + bx) / 2, (ay + by) / 2, z + dir * 0.045, 0, 0, Math.atan2(by - ay, bx - ax));
    bar(-hl, 0.05, hr, 0.05); bar(0, 0, 0, rise - 0.06); if (kind === 'timber') { bar(-Math.min(hl, half * 0.55), 0.05, 0, rise * 0.55); bar(Math.min(hr, half * 0.55), 0.05, 0, rise * 0.55); } else bar(-half * 0.6, rise * 0.4, half * 0.6, rise * 0.4, 0.07);
  });
  return { g, len, top, rise, half };
}
function hip(P, k, at, r, snow, x0, z0, x1, z1, o) { // 모임지붕 (1-B)
  const S = P.st, edge = S ? S.edge : 0xb85d38; if (S) o = { ...o, color: S.roof2 };
  const hx = (x1 - x0) / 2 + T + OV, rise = o.rise, y0 = WALL_H - (OV * rise) / (hx - OV) + 0.1, ap = WALL_H + rise + 0.1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let i = 0; i < 4; i++) {
    const ang = Math.atan2(ap - y0, hx), L = hx / Math.cos(ang); P.at.copy(mul(at, mul(M4(cx, ap, cz, (i * Math.PI) / 2), M4(0, (-Math.sin(ang) * L) / 2, (Math.cos(ang) * L) / 2, 0, ang))));
    P.put(k, tri2([[-hx, -L / 2], [hx, -L / 2], [0, L / 2]], TH).rotateX(-Math.PI / 2), o.color, 0, 0, 0); P.box(k, hx * 2 + 0.04, 0.17, 0.1, edge, 0, 0, L / 2 - 0.04); if (S) { P.at.multiply(M4(0, TH / 2, 0)); if (S.snow) tiles(P, k, 0, hx * 2 - 0.1, L, S.roof, S.roof2, 1); else tiles(P, k, 0, hx * 2 - 0.1, L, S.roof, S.roof2, Math.ceil(L / 0.34), (x, z) => Math.abs(x) > (hx * (z + L / 2 - 0.2)) / L || (o.sky === i && Math.abs(x - 0.15) < 0.45 && Math.abs(z + 0.1 * L) < 0.6)); P.at.multiply(M4(0, -TH / 2, 0)); } P.box(k, hx * 2 - 0.4, 0.03, 0.05, edge, 0, TH / 2 + 0.01, L / 2 - 0.22);
    if (snow && P.soft) P.put(k, hipQuilt(hx, L), SNOW, 0, TH / 2, 0); else if (snow) { // 물결 눈 (세모)
      const n = 7, pos = [], pt = []; for (let j = 0; j <= n; j++) { const t = j / n, z = L / 2 - 0.36 - 0.12 * Math.sin(i + j * 1.8) * (j && j < n ? 1 : 0), w = (hx * (z + L / 2)) / L; pt.push([-w + 2 * w * t, z]); }
      const A = [0, 0.2, -L / 2 - 0.03]; for (let j = 0; j < n; j++) { const [a, za] = pt[j], [b, zb] = pt[j + 1], c = [a * 0.95, 0.2, za - 0.1], d = [b * 0.95, 0.2, zb - 0.1], e = [a, 0.05, za], f = [b, 0.05, zb]; pos.push(...A, ...c, ...d, ...c, ...e, ...f, ...c, ...f, ...d); }
      for (const [q, sg] of [[pt[0], 1], [pt[n], -1]]) { const c = [q[0] * 0.95, 0.2, q[1] - 0.1], e = [q[0], 0.02, q[1]], B = [0, 0, -L / 2]; pos.push(...(sg > 0 ? [...A, ...B, ...e, ...A, ...e, ...c] : [...A, ...e, ...B, ...A, ...c, ...e])); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); P.put(k, g, SNOW);
    }
    if (o.sky === i) skylightAt(P, k, 0.15, -0.1 * L);
    if (snow) { P.at.copy(mul(at, M4(cx, 0, cz, (i * Math.PI) / 2))); for (let j = 0; j < 7; j++) { if (r() < 0.45) continue; const h = 0.14 + r() * 0.26; P.put(k, new THREE.ConeGeometry(0.035, h, 3, 1, true).rotateX(Math.PI), ICE, -hx + ((j + r()) * hx * 2) / 7, y0 - h / 2 - 0.08, hx - 0.02); } }
    const d = Math.hypot(hx, hx, ap - y0), q = mul(at, new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3((i % 3 ? 1 : -1) * hx, y0 - ap, (i > 1 ? 1 : -1) * hx), new THREE.Vector3(0, 1, 0)).setPosition(cx + ((i % 3 ? 1 : -1) * hx) / 2, (y0 + ap) / 2 + 0.05, cz + ((i > 1 ? 1 : -1) * hx) / 2)); P.at.copy(q); P.box(k, 0.16, 0.16, d, S ? S.roof2 : 0xa94f30, 0, 0.02, 0); if (snow) P.box(k, 0.22, 0.14, d * 0.86, SNOW, 0, 0.14, d * 0.07); // 모서리 마루
  }
  P.at.copy(at); if (snow) P.box(k, 0.5, 0.2, 0.5, SNOW, cx, ap + 0.12, cz);
  return { top: ap, rise, hz: hx, cx, cz };
}
function chimney(P, k, at, x, z, y0, y1, pipe, snow) { // → 연기 나오는 곳 (세상 좌표)
  P.at.copy(at); const h = y1 - y0 + (pipe ? 0.5 : 0.45);
  if (pipe) { P.cyl(k, 0.09, 0.09, h, 0x6c727c, x, y0 + h / 2, z, 6); P.put(k, new THREE.ConeGeometry(0.2, 0.16, 6), 0x6c727c, x, y0 + h + 0.08, z); } else { P.box(k, 0.5, h, 0.5, 0xb5654a, x, y0 + h / 2, z); P.box(k, 0.62, 0.12, 0.62, 0xd8cfc4, x, y0 + h, z); }
  if (snow && !pipe) for (const s of [-1, 1]) P.box(k, 0.14, 0.1, 0.62, SNOW, x + s * 0.23, y0 + h + 0.1, z);
  return new THREE.Vector3(x, y0 + h + 0.2, z).applyMatrix4(at);
}
const onGable = (P, k, r, u, d, pipe, snow) => chimney(P, k, r.g, u * r.len, d, r.top - (Math.abs(d) * r.rise) / r.half - TH * 0.4, r.top, pipe, snow);
const ROOF = { // 숫자 = roofs.js
  '1-A': (G, H, C) => C(G(-2.5, -2.25, 2.5, 2.25, { along: 'z', rise: 1.22, style: 'metal', color: 0x3d4049, ends: [null, 'wall'], wall: COL.mint }), -0.22, -1.2, true),
  '1-B': (G, H) => H(-2.5, -2.5, 2.5, 2.5, { rise: 1.75, color: 0xe0713f, sky: 0 }),
  '1-C': (G, H, C) => { const r = G(-2.5, -2.25, 1.5, 2.25, { along: 'z', rise: 1.6, color: 0xc8743e, wall: COL.blush, cut: [1], ends: ['wall', 'wall'] }); G(1.5, -2.25, 3.5, 0, { along: 'x', rise: 0.95, color: 0xc8743e, wall: COL.blush, ends: ['wall', 'wall'], inner: [1] }); return C(r, 0.2, -1.1); },
  '2-A': (G) => { for (const [a, b, e, n] of [[-5, 1, [null, 'timber'], 0], [1, 5, ['timber', null], 1]]) G(a, -2.5, b, 2.5, { along: 'x', rise: 1.6, style: 'wood', color: 0xc98f5c, ends: e, inner: [n] }); },
  '2-B': (G, H, C) => { const r = G(-4, -0.5, 3, 3.5, { along: 'x', rise: 1.45, color: 0xd4603a, ends: ['timber', 'timber'], cut: [-1] }); G(-4, -4, 0, -0.5, { along: 'z', rise: 1.35, color: 0xd4603a, wall: COL.sky, ends: ['glass', 'wall'], inner: [1] }); return C(r, -0.2, -0.9); },
  '2-C': (G, H, C) => C(G(-5, -2.5, 5, 2.5, { along: 'x', rise: 1.5, style: 'wood', color: 0xc98f5c, wall: COL.mint, ends: ['wall', 'glass'], skylight: [[0.22, 0.45, 1]] }), 0.32, -1.1, true),
  '3-A': (G, H, C) => { const c = 0xb4573a; G(-5, -3.5, -1.5, 3.5, { along: 'x', rise: 1.5, color: c, ends: ['wall', 'glass'], inner: [0], skylight: [[0.1, 0.4, -1]] }); const r = G(-1.5, -3.5, 2, 3.5, { along: 'z', rise: 1.7, color: c, ends: ['timber', 'timber'], cut: [1, -1], skylight: [[0.15, 0.45, 1]] }); G(2, -3.5, 5, 3.5, { along: 'x', rise: 1.35, color: c, ends: ['timber', 'wall'], inner: [1] }); return C(r, 0.3, -0.8); },
  '3-B': (G, H, C) => { const c = 0xb4573a; G(-6.5, -3.5, -2.5, 3.5, { along: 'z', rise: 1.45, color: c, ends: ['wall', 'timber'], cut: [1], skylight: [[0.1, 0.45, 1]] }); const r = G(-2.5, -3.5, 2.5, 3.5, { along: 'z', rise: 1.95, color: c, ends: ['glass', 'timber'], cut: [1, -1] }); G(2.5, -3.5, 6.5, 3.5, { along: 'z', rise: 1.45, color: c, ends: ['wall', 'timber'], cut: [-1] }); return C(r, 0.25, -1.0); },
};

/* 차고 (셔터 닫힘 — 저녁이라 · open = 내 집: 셔터를 올리고 안을 비움, 차는 homeWinter.js가 세움). 틀: 가운데 = 0,0, 셔터 = +z */
function arch(rx, ry, th, a0, a1, d, n) { const s = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; s.push([Math.cos(a) * rx, Math.sin(a) * ry]); } for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; s.push([Math.cos(a) * (rx - th), Math.sin(a) * (ry - th)]); } return tri2(s, d); }
export function garage(P, k, at, snow, open = false) {
  P.at.copy(at); const W = 3.4, D = 4.4, H = 2, B = 0.16, y = B + H - 0.05, rx = W / 2 + 0.32, S = P.st, cream = S ? S.wall : 0xf7ecd4, blue = S ? S.trim : 0x4a72b0, L = D + 0.5, MINT = S ? S.stone : MINT0, TERRA = TERRA0;
  P.box(k, W + 0.3, B, D + 0.3, COL.slab, 0, B / 2, 0); if (open) {
    const zf = D / 2, zb = -D / 2; // 벽 3장 + 셔터 양옆 기둥 + 위 띠 · 안쪽 바닥·뒷벽 불빛
    for (const s of [-1, 1]) { P.box(k, 0.16, H, D + 0.16, cream, s * W / 2, B + H / 2, 0); P.box(k, 0.03, 0.75, D + 0.2, MINT, s * (W / 2 + 0.095), B + 0.375, 0); P.box(k, 0.45, H, 0.16, cream, s * (W / 2 - 0.225), B + H / 2, zf); P.box(k, 0.45, 0.75, 0.03, MINT, s * (W / 2 - 0.2), B + 0.375, zf + 0.09); }
    P.box(k, W + 0.16, H, 0.16, cream, 0, B + H / 2, zb); P.box(k, W + 0.22, 0.75, 0.03, MINT, 0, B + 0.375, zb - 0.095); P.box(k, W - 0.2, 0.02, D - 0.2, 0xc9c6c0, 0, B + 0.01, 0);
    P.box('glow', W - 0.4, 1.7, 0.03, 0xe8b878, 0, B + 1, zb + 0.11);
  } else { P.box(k, W + 0.16, H, D + 0.16, cream, 0, B + H / 2, 0); P.box(k, W + 0.22, 0.75, D + 0.2, MINT, 0, B + 0.375, 0); }
  P.put(k, tri2(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [(Math.cos(a) * W) / 2, Math.sin(a) * 0.76]; }), D + 0.1), cream, 0, B + H - 0.02, 0);
  if (S) dressGarage(P, k, S, W, H, D, B); else {
  for (let i = 0; i < 5; i++) P.put(k, arch(rx, 0.88, 0.13, 0, Math.PI, L / 5, 10), TERRA[i % 3], 0, y, -L / 2 + ((i + 0.5) * L) / 5);
  for (let i = 1; i < 5; i++) P.put(k, arch(rx + 0.05, 0.93, 0.12, 0, Math.PI, 0.08, 10), MINT, 0, y, -L / 2 + (i * L) / 5);
  if (snow) P.put(k, arch(rx + 0.06, 1.06, 0.2, 0.62, Math.PI - 0.62, L - 0.12, 8), SNOW, 0, y, 0); }
  const z = D / 2 + 0.08; if (open) P.box(k, 2.5, 0.14, 0.06, 0xc3cad3, 0, B + 1.88, z); else P.box(k, 2.5, 1.95, 0.06, 0xc3cad3, 0, B + 0.98, z + 0.06); if (!open) P.put(k, quads(Array.from({ length: 7 }, (_, i) => [0, B + 0.27 * (i + 1), 2.5, 0.035, 0x98a2b0, 0x98a2b0, z + 0.095])), null);
  for (const s of [-1, 1]) P.box(k, 0.18, 2.05, 0.3, blue, s * 1.33, B + 1.02, z + 0.02); P.box(k, 2.9, 0.22, 0.32, blue, 0, B + 2.06, z + 0.02); P.box(k, 2.66, 0.26, 0.3, blue, 0, B + 2.3, z); if (snow) P.box(k, 2.7, 0.1, 0.3, SNOW, 0, B + 2.47, z + 0.02);
  P.box('glow', 0.2, 0.16, 0.1, 0xffe2a0, 0, B + 2.62, z + 0.02);
}

/* 눈 없는 지붕만 (부동산 창, home/lodgeSkin.js). 틀 = 집 설계도 */
export function liteRoof(P, k, id) {
  const r = () => 0.5, at = new THREE.Matrix4(); P.cloth = CLOTH[0]; P.st = { ...styleOf(id), snow: false };
  ROOF[id]((...a) => gable(P, k, at, r, false, ...a), (...a) => { const q = hip(P, k, at, r, false, ...a); chimney(P, k, at, 1.2, -1.0, q.top - (q.rise * 1.2) / (q.hz - 0.35) - TH * 0.4, q.top - 0.35, false, false); }, (g, u, d, pipe) => onGable(P, k, g, u, d, pipe, false));
}
/* 집 한 채를 P(모양 모음)에 쌓음. at = 길 쪽 틀을 놓는 자리(원점 = 집 설계도 원점, 길 = +z) → { smoke: 굴뚝 끝 | null } */
export function liteHouse(P, k, id, at, { snow = true, seed = 1, withGarage = true, openGarage = false } = {}) {
  let sd = seed * 7919 + 104729; const r = () => { sd = (sd * 16807 + 11) % 2147483647; return (sd & 0xfffffff) / 0x10000000; };
  P.cloth = CLOTH[(seed * 5 + (seed >> 2)) % CLOTH.length];
  P.st = P.look ? { ...styleOf(id), snow } : null; const S = P.st, plan = readPlan(id), up = mul(at, M4(0, BASE, 0)), h = mul(up, M4(0, 0, 0, -plan.yaw));
  P.at.copy(h); for (const q of plan.rooms) P.box(k, q.x1 - q.x0 + 0.44, 0.6, q.z1 - q.z0 + 0.44, COL.slab, (q.x0 + q.x1) / 2, -0.302, (q.z0 + q.z1) / 2);
  for (const w of plan.walls) {
    const e0 = w.ends[0] ? T / 2 : 0, e1 = w.ends[1] ? T / 2 : 0, L = w.L + e0 + e1; P.at.copy(mul(h, M4(w.x, 0, w.z, w.ry)));
    const paint = S ? S.wall : w.paint; P.box(k, L, w.h, T, paint, (e1 - e0) / 2, w.h / 2, 0); if (w.peak) P.put(k, tri2([[-w.L / 2 - T, -0.01], [w.L / 2 + T, -0.01], [0, w.peak - w.h]], T), paint, 0, w.h, 0); if (S && w.peak) { P.at.multiply(M4(0, w.h, 0)); peakWall(P, k, S, w.L / 2 + T, w.peak - w.h, T / 2); P.at.multiply(M4(0, -w.h, 0)); }
    P.at.multiply(M4(0, 0, T / 2)); const holes = w.holes.map((q) => ({ ...q, u: (q.u - w.L / 2) * (w.s < 0 ? -1 : 1), flip: w.s < 0 }));
    const frame = S ? S.trim : w.frame; if (S) { for (const q of holes) if (q.panel) q.panel = S.door; dressWall(P, k, S, { x0: -w.L / 2 - e0, x1: w.L / 2 + e1, h: w.h, holes, ends: w.ends }); }
    for (const q of holes) if (q.k === 'win') windowAt(P, k, q, frame, r, snow); else if (q.k === 'round') roundAt(P, k, q, frame, r); else doorAt(P, k, q, r);
    if (id === '1-A' && !S) { const ln = []; for (let x = -w.L / 2 + 0.25; x < w.L / 2; x += 0.25) if (!holes.some((q) => Math.abs(x - q.u) < (q.r || q.w / 2) + 0.18)) ln.push([x, w.h / 2, 0.02, w.h, 0xa9bdb0, 0xa9bdb0, 0.004]); P.put(k, quads(ln), null); } // 세로 판자
    if (snow) { // 벽 밑에 쌓인 눈 (문 앞은 비움)
      // 바깥 모서리에선 0.5m 더 뻗어 옆 벽 눈과 겹침 · 양 끝은 낮아지며 끝남
      let x = -L / 2 - (w.ends[0] ? 0.5 : 0); const xe = L / 2 + (w.ends[1] ? 0.5 : 0), cut = holes.filter((q) => q.k === 'door' && q.panel).map((q) => [q.u - q.w / 2 - 0.3, q.u + q.w / 2 + 0.3]);
      const seg = (a, b) => { if (b - a > 0.7) P.put(k, (P.soft ? bankSnow : drift)(b - a, 0.16 + r() * 0.12, 0.55 + r() * 0.2, BASE), P.soft ? SNOW : SNOW2, (a + b) / 2, -BASE - 0.06, 0); };
      for (const [a, b] of cut) { seg(x, a); x = b; } seg(x, xe);
    }
  }
  let smoke = null; const G = (...a) => gable(P, k, h, r, snow, ...a), H = (...a) => { const q = hip(P, k, h, r, snow, ...a); smoke = chimney(P, k, h, 1.2, -1.0, q.top - (q.rise * 1.2) / (q.hz - 0.35) - TH * 0.4, q.top - 0.35, false, snow); return smoke; };
  smoke = ROOF[id](G, H, (g, u, d, pipe) => onGable(P, k, g, u, d, pipe, snow)) || smoke;
  if (withGarage) garage(P, k, mul(at, M4(plan.box[2] + GARAGE_DX, 0, plan.box[3] - 2.35)), snow, openGarage);
  return { smoke };
}
