// 🏠 내 집 — 집 껍데기(바닥·벽·창·문·지붕) 만들기 도우미 (docs/dev/home.md 0단계 시안 → 2단계에서 게임에 그대로 씀)
// 그림체: 낮은 폴리곤 + 둥근 모서리 + 만화 음영(outfits.js TOON) + 탁구 색. 상자로 때우지 않고 벽은 구멍 뚫린 판(ExtrudeGeometry, 모서리 둥글게).
// 좌표: m 단위, 바닥 = y 0, 카메라는 앞오른쪽(+x, +z) 위에서 봄 → 뒤(−z)·왼쪽(−x) 벽은 높이 그대로, 앞·오른쪽 바깥벽은 낮게(잘라 낸 인형집).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOON } from '../../outfits.js';
import { canvasTex, seeded } from '../../arena-kit.js';
import { wallpaperOf, floorOf } from './surfaces.js';

export const WALL_H = 2.6; // 벽 높이 (캐릭터 키 약 1.35m)
export const WALL_T = 0.16; // 벽 두께
export const LOW_H = 0.32; // 잘라 낸 앞벽 높이
export const SLAB = 0.24; // 집 받침 두께

// ── 색 (소재에서: 나무·크림 벽·탁구 파랑·빨강·주황)
export const COL = {
  cream: 0xf5e8cf, butter: 0xf7edd6, sage: 0xc9d9c0, mint: 0xd3e6df, sky: 0xd6e4ef, blush: 0xf3d9cf,
  trim: 0xfbf6ec, oak: 0xc98f5c, pale: 0xdcb487, walnut: 0x9c6a43, beam: 0xc08a5a,
  slab: 0xe6d8c0, slabDark: 0x8b8fa3, frame: 0x8fb5a8, blue: 0x3f6fb5, red: 0xe0333c, orange: 0xff8a3d,
  glass: 0xcfeaff, grass: 0x9ccc74, sand: 0xf0dcae, sea: 0x5fb0d8, leaf: 0x6fb35a, leaf2: 0x8cc46a, trunk: 0x8a5a36,
};

const mats = new Map();
export function toon(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!o.map && mats.has(key)) return mats.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: TOON, ...o });
  if (!o.map) { m.userData.common = true; mats.set(key, m); } // common = 집·가구·광장 건물이 같이 씀 → 광장은 복사본을 씀 (plazaLook.js ownMats)
  return m;
}
export const glassMat = () => new THREE.MeshStandardMaterial({ color: COL.glass, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false });

export function rbox(p, w, h, d, m, x, y, z, r = 0.02) {
  const mesh = new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)) : new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; p.add(mesh);
  return mesh;
}
// 두 점 사이 막대 (보·버팀대)
export function beamBetween(p, a, b, w, h, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, len, 2, Math.min(w, h) * 0.25), m);
  mesh.position.copy(A).add(B).multiplyScalar(0.5); mesh.lookAt(B);
  mesh.castShadow = true; mesh.receiveShadow = true; p.add(mesh);
  return mesh;
}

// 세로 판자 무늬 (오두막 벽)
let plankTexCache = null;
function plankWallTex() {
  if (plankTexCache) return plankTexCache;
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    const r = seeded(7);
    for (let i = 0; i < 4; i++) {
      const v = 236 + Math.floor(r() * 19); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * 64, 0, 64, 256);
      g.fillStyle = 'rgba(90,70,50,0.28)'; g.fillRect(i * 64, 0, 3, 256);
      const k = Math.floor(r() * 200) + 20; g.fillRect(i * 64, k, 64, 2); // 판자 이음
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.0, 1 / 1.6); // 판자 1장 = 25cm
  plankTexCache = t;
  return t;
}

/* 벽 하나: a → b (바닥 위), 구멍(창·문)은 ExtrudeGeometry로 뚫고 모서리를 둥글게.
   holes: { k:'door', u, w, h } (바닥까지) · { k:'win', u, w, y0, y1 } · { k:'round', u, y, r }   (u = a에서 잰 거리, 구멍 가운데)
   peak: 박공(가운데가 솟은 벽) 꼭대기 높이 · paint: 벽 색 · trim: 윗면·구멍 안쪽 색 · planks: 세로 판자 무늬 */
export function wall(p, a, b, o = {}) {
  const h = o.h ?? WALL_H, t = o.t ?? WALL_T;
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const holes = o.holes || [];
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const d of holes.filter((q) => q.k === 'door').sort((q1, q2) => q1.u - q2.u)) {
    s.lineTo(d.u - d.w / 2, 0); s.lineTo(d.u - d.w / 2, d.h); s.lineTo(d.u + d.w / 2, d.h); s.lineTo(d.u + d.w / 2, 0);
  }
  s.lineTo(L, 0); s.lineTo(L, h);
  if (o.peak) s.lineTo(L / 2, o.peak);
  if (o.arch) s.quadraticCurveTo(L / 2, o.arch * 2 - h, 0, h); // 둥근 지붕 벽 (꼭대기 높이 = arch)
  if (!o.arch) s.lineTo(0, h);
  s.lineTo(0, 0);
  for (const q of holes) {
    const hp = new THREE.Path();
    if (q.k === 'win') { hp.moveTo(q.u - q.w / 2, q.y0); hp.lineTo(q.u + q.w / 2, q.y0); hp.lineTo(q.u + q.w / 2, q.y1); hp.lineTo(q.u - q.w / 2, q.y1); hp.lineTo(q.u - q.w / 2, q.y0); }
    else if (q.k === 'round') hp.absarc(q.u, q.y, q.r, 0, Math.PI * 2, true);
    else continue;
    s.holes.push(hp);
  }
  const bev = Math.min(0.025, t * 0.2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 28 });
  geo.translate(0, 0, -(t - bev * 2) / 2);
  const paint = o.planks ? toon(o.paint ?? COL.cream, { map: plankWallTex() }) : toon(o.paint ?? COL.cream);
  const mats = [paint, toon(o.trim ?? COL.trim)];
  if (o.split) { splitCaps(geo); mats.push(paint); } // 🏠 ④ 벽지: 앞(+법선 쪽) = 칸 0 · 뒤 = 칸 2 (houseKit이 방마다 바꿔 끼움)
  const mesh = new THREE.Mesh(geo, mats);
  mesh.position.set(a[0], 0, a[1]); mesh.rotation.y = Math.atan2(-dz, dx);
  mesh.castShadow = true; mesh.receiveShadow = true; p.add(mesh);
  // 창틀·유리·문틀 (벽과 같이 돌아가게 벽 그룹 안에)
  const g = new THREE.Group(); g.position.copy(mesh.position); g.rotation.copy(mesh.rotation); p.add(g);
  mesh.userData.trim = g; // 창틀·문틀 묶음 (2단계 집 장면: 벽이 카메라를 가리면 같이 흐리게)
  const fm = toon(o.frame ?? COL.frame), tm = toon(o.doorTrim ?? COL.trim);
  for (const q of holes) {
    if (q.k === 'win') {
      const w = q.w, hh = q.y1 - q.y0, cy = (q.y0 + q.y1) / 2, fw = q.fw ?? 0.09, fd = t + 0.06;
      rbox(g, w + fw * 2, fw, fd, fm, q.u, q.y0 - fw / 2, 0); rbox(g, w + fw * 2, fw, fd, fm, q.u, q.y1 + fw / 2, 0);
      rbox(g, fw, hh, fd, fm, q.u - w / 2 - fw / 2, cy, 0); rbox(g, fw, hh, fd, fm, q.u + w / 2 + fw / 2, cy, 0);
      const cols = q.cols ?? 2, rows = q.rows ?? 2, mw = fw * 0.6;
      for (let i = 1; i < cols; i++) rbox(g, mw, hh, mw, fm, q.u - w / 2 + (w * i) / cols, cy, 0, 0.01);
      for (let i = 1; i < rows; i++) rbox(g, w, mw, mw, fm, q.u, q.y0 + (hh * i) / rows, 0, 0.01);
      if (q.y0 > 0.2) rbox(g, w + 0.28, 0.06, t + 0.22, tm, q.u, q.y0 - fw - 0.03, 0.03); // 창턱
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), glassMat()); gl.position.set(q.u, cy, 0); g.add(gl); gl.userData.glass = true;
    } else if (q.k === 'round') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(q.r + 0.05, 0.09, 10, 40), fm); ring.position.set(q.u, q.y, 0); ring.scale.z = 1.6; ring.castShadow = true; g.add(ring);
      rbox(g, q.r * 2, 0.05, 0.05, fm, q.u, q.y, 0, 0.01); rbox(g, 0.05, q.r * 2, 0.05, fm, q.u, q.y, 0, 0.01);
      for (let i = 0; i < 10; i++) { const an = (i / 10) * Math.PI * 2; const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), toon(0xe8efe9)); bolt.position.set(q.u + Math.cos(an) * (q.r + 0.05), q.y + Math.sin(an) * (q.r + 0.05), t / 2 + 0.06); g.add(bolt); }
      const gl = new THREE.Mesh(new THREE.CircleGeometry(q.r, 32), glassMat()); gl.position.set(q.u, q.y, 0); g.add(gl); gl.userData.glass = true;
    } else if (q.k === 'door') {
      const tw = 0.12, fd = t + 0.08; // 하얀 문틀 (참고 그림 0-3)
      rbox(g, tw, q.h, fd, tm, q.u - q.w / 2 - tw / 2 + 0.02, q.h / 2, 0); rbox(g, tw, q.h, fd, tm, q.u + q.w / 2 + tw / 2 - 0.02, q.h / 2, 0);
      rbox(g, q.w + tw * 2 - 0.04, tw, fd, tm, q.u, q.h + tw / 2, 0);
      if (q.panel) { // 닫힌 문 (밖으로 나가는 문)
        const n0 = g.children.length; // 문짝 = userData.leaf (🎬 문 연출 동안 감추고 똑같은 문을 열어 보임, village/doorCut.js)
        rbox(g, q.w - 0.06, q.h - 0.03, 0.07, toon(q.panel), q.u, (q.h - 0.03) / 2, 0, 0.03);
        for (const yy of [0.55, 1.45]) rbox(g, q.w - 0.36, 0.62, 0.02, toon(q.panel), q.u, yy, 0.045, 0.02);
        const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), toon(0xf2c14e)); kn.position.set(q.u + q.w / 2 - 0.16, 1.0, 0.08); g.add(kn); for (const m of g.children.slice(n0)) m.userData.leaf = true;
      }
    }
  }
  return mesh;
}
// 벽 판 앞·뒤 면 나누기: ExtrudeGeometry 그룹 0(앞·뒤 면 함께) → 그룹 0 = 로컬 +z 면 · 그룹 2 = −z 면 · 그룹 1 = 옆·윗면·구멍 안쪽 그대로
function splitCaps(geo) {
  const g0 = geo.groups[0], rest = geo.groups.slice(1), names = Object.keys(geo.attributes);
  const nrm = geo.attributes.normal, plus = [], minus = [];
  for (let i = g0.start; i < g0.start + g0.count; i += 3) ((nrm.getZ(i) + nrm.getZ(i + 1) + nrm.getZ(i + 2)) >= 0 ? plus : minus).push(i);
  const order = [...plus, ...minus];
  const total = geo.attributes.position.count;
  for (const n of names) {
    const at = geo.attributes[n], sz = at.itemSize, src = at.array, out = new src.constructor(src.length);
    let k = 0;
    for (const i of order) for (let v = 0; v < 3; v++) for (let c = 0; c < sz; c++) out[k++] = src[(i + v) * sz + c];
    out.set(src.subarray((g0.start + g0.count) * sz, total * sz), k);
    geo.setAttribute(n, new THREE.BufferAttribute(out, sz));
  }
  geo.clearGroups();
  geo.addGroup(0, plus.length * 3, 0);
  geo.addGroup(plus.length * 3, minus.length * 3, 2);
  for (const r of rest) geo.addGroup(r.start, r.count, r.materialIndex);
}
// 벽지 재질 (방마다 고른 것) — 무늬는 벽 판 m 좌표 UV 그대로
const wpMats = new Map();
export function wallpaperMat(id) {
  const d = wallpaperOf(id); if (!d) return null;
  if (!wpMats.has(id)) wpMats.set(id, new THREE.MeshToonMaterial({ color: d.color, gradientMap: TOON, map: d.map?.() || null }));
  return wpMats.get(id);
}

// 바닥 걸레받이 (안쪽)
export function baseboard(p, a, b, side = 1, color = COL.trim) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const nx = (-dz / L) * side, nz = (dx / L) * side;
  const m = rbox(p, L, 0.1, 0.03, toon(color), (a[0] + b[0]) / 2 + nx * (WALL_T / 2 + 0.015), 0.05, (a[1] + b[1]) / 2 + nz * (WALL_T / 2 + 0.015), 0.01);
  m.rotation.y = Math.atan2(-dz, dx);
}

// 나무 마루 (방 네모 하나) — 판자를 하나하나 (색 3가지 섞어서), 판자 방향 = x
export function planks(p, x0, z0, x1, z1, o = {}) {
  const r = seeded(o.seed ?? 11);
  const base = new THREE.Color(o.color ?? COL.oak);
  const W = o.w ?? 0.25, gap = 0.012, T = 0.05;
  const rows = Math.round((z1 - z0) / W);
  const geo = new RoundedBoxGeometry(1, T, W - gap, 1, 0.012);
  const pieces = [];
  for (let i = 0; i < rows; i++) {
    let x = x0 - r() * 1.2; // 이음 자리를 줄마다 다르게
    while (x < x1) {
      const len = 1.1 + r() * 1.4; const a = Math.max(x, x0), b = Math.min(x + len, x1);
      if (b - a > 0.08) pieces.push([a, b, z0 + W * (i + 0.5)]);
      x += len;
    }
  }
  const inst = new THREE.InstancedMesh(geo, toon(0xffffff), pieces.length);
  const M = new THREE.Matrix4(), c = new THREE.Color();
  pieces.forEach(([a, b, z], k) => {
    M.makeScale(b - a - gap, 1, 1).setPosition((a + b) / 2, T / 2, z); inst.setMatrixAt(k, M);
    const v = 0.9 + r() * 0.16; c.copy(base).multiplyScalar(v); inst.setColorAt(k, c);
  });
  inst.receiveShadow = true; p.add(inst);
  return inst;
}
// 🏠 ④ 바닥 (방 네모 하나) — 고른 바닥 id가 없으면 처음 마루(planks) 그대로. 돌려주는 그룹을 통째로 바꿔 끼울 수 있게
const floorMats = new Map();
export function floorRect(p, x0, z0, x1, z1, o = {}, fid = null) {
  const g = new THREE.Group(); p.add(g);
  const d = floorOf(fid);
  if (!d) { planks(g, x0, z0, x1, z1, o); return g; }
  if (d.planks) { planks(g, x0, z0, x1, z1, { ...o, color: d.planks }); return g; }
  const T = 0.05, w = x1 - x0, dd = z1 - z0;
  if (!floorMats.has(d.id)) floorMats.set(d.id, new THREE.MeshToonMaterial({ color: d.color, gradientMap: TOON, map: d.map?.() || null }));
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), floorMats.get(d.id));
  const uv = top.geometry.attributes.uv; // 바닥 그림 = 세상 x·z(m) 기준 → 방마다 무늬가 0.5m 칸과 맞음
  const pos = top.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x0 + w / 2 + pos.getX(i), -(z0 + dd / 2 - pos.getY(i)));
  top.rotation.x = -Math.PI / 2; top.position.set(x0 + w / 2, T, z0 + dd / 2); top.receiveShadow = true; g.add(top);
  rbox(g, w, T - 0.004, dd, toon(d.table ? 0x24508f : d.color === 0xffffff ? 0xe9dfcf : d.color), x0 + w / 2, (T - 0.004) / 2, z0 + dd / 2, 0.01).castShadow = false;
  if (d.table) { // 탁구대: 가장자리 하얀 선 + 가운데 선
    const lm = toon(0xffffff), lw = 0.05, y = T + 0.002;
    for (const [cx, cz, sx, sz] of [[x0 + w / 2, z0 + lw / 2 + 0.03, w - 0.06, lw], [x0 + w / 2, z1 - lw / 2 - 0.03, w - 0.06, lw], [x0 + lw / 2 + 0.03, z0 + dd / 2, lw, dd - 0.06], [x1 - lw / 2 - 0.03, z0 + dd / 2, lw, dd - 0.06], [x0 + w / 2, z0 + dd / 2, w - 0.06, lw * 0.6]]) {
      const ln = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), lm); ln.rotation.x = -Math.PI / 2; ln.position.set(cx, y, cz); ln.receiveShadow = true; g.add(ln);
    }
  }
  return g;
}
// 집 받침 (두꺼운 판 — 인형집처럼 옆면이 보임)
export function slab(p, x0, z0, x1, z1, color = COL.slab) {
  rbox(p, x1 - x0 + 0.44, SLAB, z1 - z0 + 0.44, toon(color), (x0 + x1) / 2, -SLAB / 2, (z0 + z1) / 2, 0.06); // 밀어낸 바깥벽(방 끝 + 16cm)까지 받침
}
// 0.5m 격자 (가구 놓는 칸, home.md Q6) — 보기/숨기기
export function gridOverlay(p, x0, z0, x1, z1) {
  const w = x1 - x0, d = z1 - z0;
  const t = canvasTex(64, 64, (g) => { g.strokeStyle = 'rgba(63,111,181,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 0.5, d / 0.5);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.056, (z0 + z1) / 2); m.userData.grid = true; m.renderOrder = 2;
  p.add(m);
  return m;
}

/* ── 창밖 (통창·창 너머에 보이는 작은 바깥 — 8단계에서는 경기장 배경으로 바뀜) */
export function lowTree(p, x, z, s = 1, seed = 1) {
  const r = seeded(seed);
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.1, 7), toon(COL.trunk)); tr.position.y = 0.55; tr.castShadow = true; g.add(tr);
  const lm = toon(r() < 0.5 ? COL.leaf : COL.leaf2, { flatShading: true });
  for (const [bx, by, bz, br] of [[0, 1.45, 0, 0.62], [0.35, 1.2, 0.12, 0.42], [-0.3, 1.25, -0.1, 0.45], [0.05, 1.85, 0.05, 0.4]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(br * (0.9 + r() * 0.2), 1), lm); b.position.set(bx, by, bz); b.castShadow = true; g.add(b);
  }
  return g;
}
export function bush(p, x, z, s = 1, color = COL.leaf2) {
  const lm = toon(color, { flatShading: true });
  for (const [bx, bz, br] of [[0, 0, 0.32], [0.28, 0.06, 0.24], [-0.26, 0.04, 0.22]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(br * s, 1), lm); b.position.set(x + bx * s, br * s * 0.7, z + bz * s); b.castShadow = true; p.add(b);
  }
}
// 창밖 땅 한 판 (x0~x1, z0~z1) / 바다
//  12/20 사용자: 집 바깥 잔디·풀·나무·바다는 모두 없앰(나중에 🏓 탁구 아이템 배경으로 채움) → 아무것도 안 놓음. 예전 모양은 OUTSIDE_YARD = true
const OUTSIDE_YARD = false;
export function outside(p, x0, z0, x1, z1, kind = 'grass', seed = 3) {
  if (!OUTSIDE_YARD) return;
  const r = seeded(seed);
  if (kind === 'sea') {
    rbox(p, x1 - x0, 0.12, z1 - z0, toon(COL.sea), (x0 + x1) / 2, -0.3, (z0 + z1) / 2, 0.04);
    rbox(p, x1 - x0, 0.14, Math.min(1.2, z1 - z0) , toon(COL.sand), (x0 + x1) / 2, -0.26, z1 - 0.6, 0.04);
    return;
  }
  rbox(p, x1 - x0, 0.2, z1 - z0, toon(COL.grass), (x0 + x1) / 2, -0.12, (z0 + z1) / 2, 0.06);
  const wide = x1 - x0 > z1 - z0;
  const n = Math.max(2, Math.round(Math.max(x1 - x0, z1 - z0) / 2.6));
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const x = wide ? x0 + (x1 - x0) * f : x0 + (x1 - x0) * (0.3 + r() * 0.4);
    const z = wide ? z0 + (z1 - z0) * (0.3 + r() * 0.4) : z0 + (z1 - z0) * f;
    if (i % 2 === 0) lowTree(p, x, z, 0.9 + r() * 0.35, seed * 10 + i); else bush(p, x, z, 1 + r() * 0.4);
  }
}

/* ── 집 한 채 짓기: 방(바닥) · 벽 · 통창 · 보 · 지붕을 차례로 부르는 작은 도구
   rooms: 이름·넓이 표 (시안 라벨에 씀) */
/* deco (🏠 ④ 벽지·바닥, 방마다): [{ w: 벽지 id, f: 바닥 id }, …] — 순서 = kit.zones (이름 있는 방 차례, 이름 빈 네모는 앞 방에 붙음 = 3-A ㄱ자 거실)
   lodge (🏔️ lodgeSkin.js lodgeOf) = 바깥벽에 산장 겉옷 + 현관문 색
   kit.restyle(deco) = 다시 짓지 않고 벽 면 재질·바닥만 바꿈 (꾸미기 미리보기) */
export function houseKit(opt = {}) {
  const root = new THREE.Group();
  const rooms = [];
  const grids = [];
  // 2단계 집 장면(homeView.js)이 쓰는 것: walls = 걷기 막기·카메라 가림 흐리기 { a, b, h, holes, mesh } · blocks = 못 지나가는 네모 [x0, z0, x1, z1]
  const walls = [];
  const blocks = [];
  const zones = []; // { name, rects: [rooms 번호] }
  const floors = []; // { i: rooms 번호, g: 바닥 그룹, o }
  const faces = []; // { mesh, idx: 재질 칸(0 = +법선 쪽 · 2 = −), zone, base: 처음 재질 }
  let deco = opt.deco || [];
  const zoneAt = (x, z) => { const i = rooms.findIndex((q) => x > q.x0 + 1e-3 && x < q.x1 - 1e-3 && z > q.z0 + 1e-3 && z < q.z1 - 1e-3); return i < 0 ? -1 : rooms[i].zone; };
  const wpOf = (zone) => (zone >= 0 && deco[zone]?.w ? wallpaperMat(deco[zone].w) : null);
  // 벽 a→b 양쪽 면이 어느 방인지 (u = 벽 위 어디서 잴지 0~1)
  function sides(a, b, u = 0.5) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, mx = a[0] + dx * u, mz = a[1] + dz * u;
    return [zoneAt(mx + nx * 0.3, mz + nz * 0.3), zoneAt(mx - nx * 0.3, mz - nz * 0.3)];
  }
  function paintFaces(mesh, zP, zM) {
    if (zP < 0 && zM < 0) return;
    const base = mesh.material[0];
    if (mesh.material.length < 3) return;
    if (zP >= 0) { faces.push({ mesh, idx: 0, zone: zP, base }); mesh.material[0] = wpOf(zP) || base; }
    if (zM >= 0) { faces.push({ mesh, idx: 2, zone: zM, base }); mesh.material[2] = wpOf(zM) || base; }
  }
  // 벽 a→b의 한쪽에만 방이 있으면 바깥쪽으로 밀 값 { s: 바깥 방향(법선 n = (−dz, dx)/L 기준 ±1, 0 = 안 밂), off }
  const inRoom = (x, z) => rooms.some((q) => x > q.x0 + 1e-3 && x < q.x1 - 1e-3 && z > q.z0 + 1e-3 && z < q.z1 - 1e-3);
  function shiftOf(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const p = inRoom(mx + nx * 0.3, mz + nz * 0.3), m = inRoom(mx - nx * 0.3, mz - nz * 0.3);
    const s = p && !m ? -1 : m && !p ? 1 : 0;
    return { s, off: [nx * s * WALL_T / 2, nz * s * WALL_T / 2] };
  }
  // 밀어낸 벽 두 끝 바깥 모서리 기둥 (벽 두께 네모 — 벽 묶음 안에 넣어 벽과 같이 흐려짐)
  function corners(mesh, sa, sb, h, mat, ends = [true, true]) {
    const L = Math.hypot(sb[0] - sa[0], sb[1] - sa[1]), ux = (sb[0] - sa[0]) / L, uz = (sb[1] - sa[1]) / L, t = WALL_T - 0.004;
    for (const x of [-WALL_T / 2, L + WALL_T / 2]) {
      if (!ends[x < 0 ? 0 : 1]) continue; // 나눠 지은 앞벽의 가운데 이음은 기둥 없이
      if (inRoom(sa[0] + ux * x, sa[1] + uz * x)) continue; // 안쪽으로 꺾인 모서리(ㄱ자 방)는 방 바닥 위라 안 세움
      rbox(mesh.userData.trim, t, h - 0.002, t, mat, x, (h - 0.002) / 2, 0, 0.02);
    }
  }
  const kit = {
    root, rooms, grids, walls, blocks, zones,
    room(name, x0, z0, x1, z1, o = {}) {
      if (name || !zones.length) zones.push({ name: name || '방', rects: [] });
      const zone = zones.length - 1;
      zones[zone].rects.push(rooms.length);
      floors.push({ i: rooms.length, o, g: floorRect(root, x0, z0, x1, z1, o, deco[zone]?.f) });
      slab(root, x0, z0, x1, z1, o.slab ?? COL.slab);
      grids.push(gridOverlay(root, x0, z0, x1, z1));
      rooms.push({ name, x0, z0, x1, z1, area: (x1 - x0) * (z1 - z0), zone });
      return kit;
    },
    restyle(next = []) {
      deco = next;
      for (const f of faces) f.mesh.material[f.idx] = wpOf(f.zone) || f.base;
      for (const f of floors) {
        const q = rooms[f.i];
        f.g.traverse((m) => { if (m.geometry && !m.isInstancedMesh) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); });
        root.remove(f.g);
        f.g = floorRect(root, q.x0, q.z0, q.x1, q.z1, f.o, deco[q.zone]?.f);
      }
      return kit;
    },
    // 바깥벽은 벽 두께 반만큼 바깥으로 밀어서 안쪽 면 = 방(격자) 끝 (✏️ 끝 칸에 놓은 가구가 벽에 묻히지 않게, 12/15 사용자)
    //  · a·b = 계획 선(격자 끝, 벽 가구 저장·구멍 u의 기준) · sa·sb = 실제 벽 가운데 줄(걷기·놓기 막기) · off = 그 차이
    //  · 두 방 사이 벽(양쪽이 방)은 그대로 가운데 · 모서리는 작은 기둥으로 메움
    wall(a, b, o = {}) {
      const h = o.h ?? WALL_H, sh = shiftOf(a, b), sa = [a[0] + sh.off[0], a[1] + sh.off[1]], sb = [b[0] + sh.off[0], b[1] + sh.off[1]];
      const [zP, zM] = sides(a, b), lodge = sh.s && h > 1 ? opt.lodge : null;
      if (lodge && o.holes) o = { ...o, holes: o.holes.map((q) => (q.panel === undefined ? q : { ...q, panel: lodge.door })) };
      const mesh = wall(root, sa, sb, { ...o, split: zP >= 0 || zM >= 0 });
      paintFaces(mesh, zP, zM);
      if (sh.s) corners(mesh, sa, sb, h, toon(o.paint ?? COL.cream), o.cornerEnds); // cornerEnds = 나눠 지은 벽의 가운데 이음엔 기둥 없이 (겹치면 깜빡임)
      if (lodge) { const L = Math.hypot(sb[0] - sa[0], sb[1] - sa[1]), t = WALL_T / 2 / L, dx = sb[0] - sa[0], dz = sb[1] - sa[1], E = o.cornerEnds || [true, true]; lodge.coat(mesh, L, h, o, sh.s, [E[0] && !inRoom(sa[0] - dx * t, sa[1] - dz * t), E[1] && !inRoom(sb[0] + dx * t, sb[1] + dz * t)]); }
      walls.push({ a, b, sa, sb, off: sh.off, h, holes: o.holes || [], mesh });
      if (!o.noBase && h > 1) {
        if (sh.s) baseboard(root, sa, sb, -sh.s); // 방 쪽에만
        else { baseboard(root, sa, sb, o.side ?? 1); if (o.both) baseboard(root, sa, sb, -(o.side ?? 1)); }
      }
      return kit;
    },
    low(a, b, o = {}) { // 잘라 낸 앞벽 — 안쪽 면이 여러 방에 걸치면(투룸·쓰리룸 앞벽) 방 경계에서 나눠 지음 (방마다 벽지)
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.25)), cuts = [0];
      let prev = sides(a, b, 0.5 / n).join();
      if (!opt.frontWins) for (let i = 1; i < n; i++) { const k = sides(a, b, (i + 0.5) / n).join(); if (k !== prev) { cuts.push(i / n); prev = k; } }
      cuts.push(1);
      const sh = shiftOf(a, b);
      for (let c = 0; c < cuts.length - 1; c++) {
        const P = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        const pa = P(cuts[c]), pb = P(cuts[c + 1]);
        // 🧱 벽 다 메우기 시안(opt.closed, home-walls-mock): 잘라 낸 앞벽도 높이 그대로 (wasLow = 원래 낮던 벽)
        //  o.door = { u(a에서 m), w, panel } → 벽을 다 메우면 그 자리에 닫힌 현관문 (12/20 사용자: 집마다 문)
        if (opt.closed) {
          const u0 = cuts[c] * L, u1 = cuts[c + 1] * L, d = o.door;
          const holes = d && d.u - d.w / 2 > u0 && d.u + d.w / 2 < u1 ? [{ k: 'door', u: d.u - u0, w: d.w, h: 2.1, panel: d.panel ?? COL.blue }] : [];
          // 🏘️ 마을 이웃 집(opt.frontWins): 메운 앞벽에 창도 (문 자리 피해서 3m마다)
          if (opt.frontWins) {
            const Ls = u1 - u0, dz = holes[0];
            for (let u = 1.4; u <= Ls - 1.4; u += 3) if (!dz || Math.abs(u - dz.u) > dz.w / 2 + 1.1) holes.push({ k: 'win', u, w: 1.5, y0: 1.0, y1: 2.15, cols: 2, rows: 1 });
          }
          kit.wall(pa, pb, { ...o, holes, cornerEnds: [c === 0, c === cuts.length - 2] }); walls[walls.length - 1].wasLow = true; continue;
        }
        const sa = [pa[0] + sh.off[0], pa[1] + sh.off[1]], sb = [pb[0] + sh.off[0], pb[1] + sh.off[1]];
        const [zP, zM] = sides(pa, pb);
        const mesh = wall(root, sa, sb, { ...o, h: LOW_H, holes: [], split: zP >= 0 || zM >= 0 });
        paintFaces(mesh, zP, zM);
        if (sh.s) corners(mesh, sa, sb, LOW_H, toon(o.paint ?? COL.cream), [c === 0, c === cuts.length - 2]);
        walls.push({ a: pa, b: pb, sa, sb, off: sh.off, h: LOW_H, holes: [], mesh });
      }
      return kit;
    },
    beam(a, b, w = 0.16, h = 0.2, o = {}) { const mesh = beamBetween(root, a, b, w, h, toon(COL.beam)); if (o.roof) mesh.userData.eave = true; // roof = 지붕 없던 때의 지붕 뼈대 → 진짜 지붕을 얹으면 숨김 (eave와 같이)
      if (Math.max(a[1], b[1]) > 1.6) walls.push({ a: [a[0], a[2]], b: [b[0], b[2]], h: Math.max(a[1], b[1]), holes: [], mesh, beam: true }); return kit; }, // 높은 보도 카메라를 가리면 흐리게 (걷기는 안 막음)
    // 문틀만 선 입구 (반벽 사이, 참고 그림 0-3의 하얀 문틀) — alongX: 벽이 x 방향으로 놓임
    portal(cx, cz, alongX, w = 1.1, h = 2.15) {
      const g = new THREE.Group(); g.position.set(cx, 0, cz); if (!alongX) g.rotation.y = Math.PI / 2; root.add(g);
      const tm = toon(COL.trim), tw = 0.16;
      rbox(g, tw, h, WALL_T + 0.1, tm, -w / 2 - tw / 2, h / 2, 0, 0.03); rbox(g, tw, h, WALL_T + 0.1, tm, w / 2 + tw / 2, h / 2, 0, 0.03);
      rbox(g, w + tw * 2, tw, WALL_T + 0.1, tm, 0, h + tw / 2, 0, 0.03);
      return kit;
    },
    // 처마 판 (박공지붕 왼쪽 비탈의 아래쪽 한 줄만 — 위에서 방이 보이게): 처마 x·z 범위 · 용마루 높이
    eave(xe, z0, z1, ridgeY) {
      const run = Math.abs(xe) + 0.4, rise = ridgeY - 2.4, len = Math.hypot(run, rise) * 0.32;
      const ang = Math.atan2(rise, run);
      const m = rbox(root, len, 0.09, z1 - z0 + 0.3, toon(COL.walnut), xe + 0.4 * Math.sign(xe) - Math.sign(xe) * Math.cos(ang) * len / 2, 2.4 + Math.sin(ang) * len / 2 + 0.08, (z0 + z1) / 2, 0.03);
      m.rotation.z = -Math.sign(xe) * ang;
      m.userData.eave = true; // 🏠 진짜 지붕(roofs.js)을 얹으면 숨김 (지붕 위로 삐져나오지 않게)
      walls.push({ a: [xe, z0], b: [xe, z1], h: 2.6, holes: [], mesh: m, beam: true });
      return kit;
    },
    // 창가 앉는 자리 (붙박이 — 집 모양의 일부)
    windowSeat(cx, cz, w) {
      blocks.push([cx - w / 2, cz - 0.31, cx + w / 2, cz + 0.31]);
      rbox(root, w, 0.42, 0.62, toon(COL.trim), cx, 0.21, cz, 0.05);
      rbox(root, w - 0.08, 0.12, 0.56, toon(COL.blue), cx, 0.48, cz, 0.06);
      for (const sx of [-1, 1]) { const c = rbox(root, 0.42, 0.3, 0.14, toon(sx < 0 ? COL.orange : 0xfff4dc), cx + sx * (w / 2 - 0.35), 0.66, cz - 0.18, 0.07); c.rotation.y = sx * 0.2; }
      return kit;
    },
    outside(x0, z0, x1, z1, kind, seed) { outside(root, x0, z0, x1, z1, kind, seed); return kit; },
  };
  return kit;
}
export function setGrid(kit, on) { for (const g of kit.grids) g.visible = on; }
