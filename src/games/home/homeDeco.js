// 🏠 내 집 ✏️ 꾸미기 (docs/dev/home.md 3단계 ③) — 놓은 가구 그리기 + 꾸미기 모드(들기·놓기·돌리기·치우기)
// 규칙(Q6 ✅): 바닥 격자 0.5m(방 모서리부터) · 90도 돌리기 · 벽 가구(액자 A)는 높은 벽 안쪽 면에만 · 겹치면 빨간색(못 놓음)
//   · 러그(flat)는 다른 러그와만 겹침 검사(러그 위에 가구 OK) · 액자 B(on)는 책상 위에 올리면 책상 위로(t = 1)
//   · 문 앞(폭 × 앞뒤 0.7m)은 비워 둠(못 나가게 막히지 않게) · 벽을 뚫고 놓을 수 없음
//   · 천장 등(hang, 3-5 🏓 탁구공 등 — 12/18 사용자)은 방 안 아무 칸 위에 매달기: 걷기·다른 가구를 막지 않고 등끼리만 겹침 검사
// 저장 형식(서버 124): { f, x, z, r, t } (+ 🏓 탁구채 벽걸이만 p = 고른 탁구채 id 3칸, 서버 137) — x·z = 0.25m 단위 정수(벽 가구는 벽 가운데 줄 위 점), r = 90도 돌린 횟수(0 = 앞이 +z)
import * as THREE from 'three';
import { FURNITURE, makeFurniture } from './furniture.js';
import { WALL_T } from './homeBuild.js';

export const FURN_BY_ID = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));
const Y = 0.05; // 마루 윗면
const DESK_TOP = 0.67; // 책상 윗면 (furniture.js deskB)
const WALL_Y = 1.55; // 벽 액자 가운데 높이
const LAMP_LIGHTS = 3; // 스탠드 불빛은 3개까지만 (불빛이 많으면 그리기가 무거워짐)
const EPS = 1e-3;
const TANKS = new Set(['tank', 'tankBig']); // 🐟 6-3 물고기를 넣는 수조 (번호 n)
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // r → 앞 방향 (rotation.y = r·90°)

const ov = (a, b, m = 0) => a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m; // 두 네모 겹침
const inside = (a, b) => a[0] >= b[0] - EPS && a[2] <= b[2] + EPS && a[1] >= b[1] - EPS && a[3] <= b[3] + EPS;
// 선분이 네모 안을 지나는지 (Liang–Barsky)
function segHitsRect(ax, az, bx, bz, R) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - R[0]], [dx, R[2] - ax], [-dz, az - R[1]], [dz, R[3] - az]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t0 < t1;
}
// 재질을 복사해 반투명하게 (들고 있는 가구 미리보기 — 원래 재질은 다른 가구와 같이 씀)
function ghostify(obj) {
  const own = [];
  obj.traverse((m) => {
    if (m.isLight) { m.visible = false; return; }
    if (!m.isMesh) return;
    m.castShadow = false;
    const arr = [].concat(m.material).map((mt) => { const c = mt.clone(); c.transparent = true; c.opacity = Math.min(mt.opacity ?? 1, 0.72); c.depthWrite = false; own.push(c); return c; });
    m.material = Array.isArray(m.material) ? arr : arr[0];
  });
  return own;
}
function dropObj(obj) {
  obj?.parent?.remove(obj);
  obj?.traverse((m) => {
    m.geometry?.dispose?.();
    // 만화 재질(그림 없는 것)은 homeBuild toon 모음에서 다른 가구·집과 같이 씀 → 그대로 · 가구마다 새로 만든 것만 지움
    for (const mt of [].concat(m.material || [])) if (!mt.isMeshToonMaterial || mt.map) { mt.map?.dispose(); mt.dispose(); }
  });
}

/* o: { scene, kit, camera, canvas, player() → [x, z], onChange(state) } */
export function createDeco(o) {
  const { scene, kit, camera } = o;
  const root = new THREE.Group(); root.name = 'furniture'; scene.add(root);
  const rooms = kit.rooms;
  // 높은 벽(액자를 걸 수 있는 벽) · 걷기/놓기를 막는 단단한 벽 조각 · 문 앞 비울 곳
  const hang = kit.walls.filter((w) => w.h >= 2 && !w.beam).map((w) => {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    return { w, L, ux: (w.b[0] - w.a[0]) / L, uz: (w.b[1] - w.a[1]) / L };
  });
  const solid = [], doors = [], mids = []; // mids = 두 방 사이 벽 조각 (붙은 가구를 그릴 때 벽 두께 반만큼 띄움)
  for (const w of kit.walls) {
    if (w.beam) continue;
    const [ax, az] = w.sa || w.a, [bx, bz] = w.sb || w.b, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; // 실제 벽 줄
    const gaps = w.holes.filter((q) => q.k === 'door').map((q) => [q.u - q.w / 2, q.u + q.w / 2]).sort((p, q) => p[0] - q[0]);
    let u = 0;
    const inner = !w.off || (!w.off[0] && !w.off[1]); // 두 방 사이 벽(가운데 그대로)
    const put = (u0, u1) => { if (u1 - u0 > 1e-3) { const sg = [ax + ux * u0, az + uz * u0, ax + ux * u1, az + uz * u1]; solid.push(sg); if (inner) mids.push(sg); } };
    for (const [g0, g1] of gaps) {
      put(u, g0); u = g1;
      const p0 = [ax + ux * g0, az + uz * g0], p1 = [ax + ux * g1, az + uz * g1], nx = -uz * 0.7, nz = ux * 0.7;
      doors.push([Math.min(p0[0], p1[0]) - Math.abs(nx), Math.min(p0[1], p1[1]) - Math.abs(nz), Math.max(p0[0], p1[0]) + Math.abs(nx), Math.max(p0[1], p1[1]) + Math.abs(nz)]);
    }
    put(u, L);
  }
  // 문틀만 선 입구(3-A 반벽 사이)도 비워 둠: 반벽 두 조각 사이 빈칸 — portal은 kit.walls에 없으니 반벽 끝 사이를 찾음
  for (let i = 0; i < kit.walls.length; i++) for (let j = i + 1; j < kit.walls.length; j++) {
    const A = kit.walls[i], B = kit.walls[j];
    if (A.beam || B.beam || A.h > 1.5 || B.h > 1.5 || A.h < 1 || B.h < 1) continue;
    for (const pa of [A.a, A.b]) for (const pb of [B.a, B.b]) {
      const d = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
      if (d < 0.8 || d > 1.6 || (Math.abs(pa[0] - pb[0]) > EPS && Math.abs(pa[1] - pb[1]) > EPS)) continue;
      const alongX = Math.abs(pa[1] - pb[1]) < EPS;
      doors.push(alongX ? [Math.min(pa[0], pb[0]), pa[1] - 0.7, Math.max(pa[0], pb[0]), pa[1] + 0.7] : [pa[0] - 0.7, Math.min(pa[1], pb[1]), pa[0] + 0.7, Math.max(pa[1], pb[1])]);
    }
  }

  const items = []; // { f, x, z, r, t, wall?, obj }
  let held = null; // { f, r, x, z, t, wall, ok, from(원래 자리 — 놓인 것을 집었을 때), obj, own, mark }
  let editing = false, snap0 = '[]';
  const change = () => o.onChange?.(state());
  const state = () => ({ editing, held: held?.f || null, heldP: held?.p || null, ok: !!held?.ok, dirty: editing && JSON.stringify(layout()) !== snap0, count: counts() });
  function counts() { const c = {}; for (const it of items) c[it.f] = (c[it.f] || 0) + 1; if (held) c[held.f] = (c[held.f] || 0) + 1; return c; }

  // 바닥 가구 네모
  function rectOf(f, x, z, r) {
    const d = FURN_BY_ID[f], sw = r % 2 ? d.d : d.w, sd = r % 2 ? d.w : d.d;
    return [x - sw / 2, z - sd / 2, x + sw / 2, z + sd / 2];
  }
  const roomAt = (x, z) => rooms.find((q) => x >= q.x0 - EPS && x <= q.x1 + EPS && z >= q.z0 - EPS && z <= q.z1 + EPS);
  // 벽 가구: 벽 위 자리(u = a에서 잰 가운데) · side = 안쪽 면 방향(벽에 수직, ±1)
  function wallSpot(H, u, side) {
    const nx = -H.uz * side, nz = H.ux * side; // 벽 a→b에 수직
    const r = DIRS.findIndex(([dx, dz]) => Math.abs(dx - nx) < 0.01 && Math.abs(dz - nz) < 0.01);
    return { x: H.w.a[0] + H.ux * u, z: H.w.a[1] + H.uz * u, r: r < 0 ? 0 : r, wall: H, u, nx, nz };
  }

  // 놓을 수 있나 → { ok, t }
  function check(c, skip) {
    const d = FURN_BY_ID[c.f];
    if (d.wall) {
      const H = c.wall;
      if (!H) return { ok: false };
      const hw = d.w / 2, y0 = WALL_Y - d.h / 2, y1 = WALL_Y + d.h / 2;
      if (c.u - hw < 0.12 || c.u + hw > H.L - 0.12) return { ok: false };
      for (const q of H.w.holes) {
        const [h0, h1, v0, v1] = q.k === 'round' ? [q.u - q.r, q.u + q.r, q.y - q.r, q.y + q.r] : q.k === 'door' ? [q.u - q.w / 2 - 0.12, q.u + q.w / 2 + 0.12, 0, q.h + 0.15] : [q.u - q.w / 2 - 0.1, q.u + q.w / 2 + 0.1, q.y0 - 0.12, q.y1 + 0.1];
        if (c.u + hw > h0 && c.u - hw < h1 && y1 > v0 && y0 < v1) return { ok: false };
      }
      for (const it of items) if (it !== skip && it.wall === H && it.r === c.r && Math.abs(it.u - c.u) < d.w - EPS) return { ok: false };
      return { ok: true, t: 0 };
    }
    const R = rectOf(c.f, c.x, c.z, c.r);
    // 책상 위 (액자 B)
    if (d.on) {
      const desk = items.find((it) => it !== skip && it.f === 'deskB' && !it.t && inside(R, rectOf(it.f, it.x, it.z, it.r)));
      if (desk) {
        for (const it of items) if (it !== skip && it.t && ov(R, rectOf(it.f, it.x, it.z, it.r), 0.01)) return { ok: false };
        return { ok: true, t: 1 };
      }
    }
    // 방 안 (0.25m 칸 가운데마다)
    for (let x = R[0] + 0.125; x < R[2]; x += 0.25) for (let z = R[1] + 0.125; z < R[3]; z += 0.25) if (!roomAt(x, z)) return { ok: false };
    if (d.hang) { // 천장 등: 다른 등과만 겹침 검사
      for (const it of items) if (it !== skip && FURN_BY_ID[it.f].hang && ov(R, rectOf(it.f, it.x, it.z, it.r), 0.01)) return { ok: false };
      return { ok: true, t: 0 };
    }
    const Rin = [R[0] + 0.1, R[1] + 0.1, R[2] - 0.1, R[3] - 0.1]; // 벽 두께 반쯤은 벽에 붙어도 됨
    for (const s of solid) if (segHitsRect(s[0], s[1], s[2], s[3], Rin)) return { ok: false };
    for (const b of kit.blocks) if (ov(R, b, 0.01)) return { ok: false };
    if (!d.flat) for (const D of doors) if (ov(R, D, 0.02)) return { ok: false };
    for (const it of items) {
      if (it === skip || it.wall || it.t || FURN_BY_ID[it.f].hang) continue;
      if (!!FURN_BY_ID[it.f].flat !== !!d.flat) continue; // 러그 위에 가구 OK
      if (ov(R, rectOf(it.f, it.x, it.z, it.r), 0.01)) return { ok: false };
    }
    return { ok: true, t: 0 };
  }

  // 그리기
  // 두 방 사이 벽에 붙은 가구 → 그릴 때만 벽 면까지 띄움 (저장 자리·격자는 그대로 — 보기만 다름, 12/15 사용자)
  function pushOf(it) {
    if (it.t) { // 책상 위 액자는 책상과 같이
      const R = rectOf(it.f, it.x, it.z, it.r), desk = items.find((q) => q !== it && q.f === 'deskB' && !q.t && inside(R, rectOf(q.f, q.x, q.z, q.r)));
      return desk ? pushOf(desk) : [0, 0];
    }
    const R = rectOf(it.f, it.x, it.z, it.r), h = WALL_T / 2 + 0.005;
    let px = 0, pz = 0;
    for (const [ax, az, bx, bz] of mids) {
      if (Math.abs(ax - bx) < EPS) { // z 방향 벽 (x = ax)
        if (Math.max(R[1], Math.min(az, bz)) >= Math.min(R[3], Math.max(az, bz)) - 0.05) continue; // 벽 조각과 옆으로 안 겹침
        if (Math.abs(R[0] - ax) < h) px = Math.max(px, ax + h - R[0]);
        else if (Math.abs(R[2] - ax) < h) px = Math.min(px, ax - h - R[2]);
      } else if (Math.abs(az - bz) < EPS) { // x 방향 벽 (z = az)
        if (Math.max(R[0], Math.min(ax, bx)) >= Math.min(R[2], Math.max(ax, bx)) - 0.05) continue;
        if (Math.abs(R[1] - az) < h) pz = Math.max(pz, az + h - R[1]);
        else if (Math.abs(R[3] - az) < h) pz = Math.min(pz, az - h - R[3]);
      }
    }
    return [px, pz];
  }
  function place(obj, it) {
    const d = FURN_BY_ID[it.f];
    if (d.wall) { const o = it.wall.w.off || [0, 0]; obj.position.set(it.x + o[0] + it.nx * (WALL_T / 2 + 0.004), WALL_Y, it.z + o[1] + it.nz * (WALL_T / 2 + 0.004)); }
    else { const [px, pz] = pushOf(it); obj.position.set(it.x + px, Y + (it.t ? DESK_TOP : 0), it.z + pz); }
    obj.rotation.y = it.r * Math.PI / 2;
  }
  function draw(it) {
    dropObj(it.obj);
    it.obj = makeFurniture(it.f, it);
    it.obj.userData.deco = it;
    place(it.obj, it);
    root.add(it.obj);
  }
  let lampBoost = 1; // 🌙 밤 창밖(마법 창)이면 스탠드를 더 밝게
  function lights() { let n = 0; for (const it of items) it.obj?.traverse((m) => { if (m.isLight) { m.visible = n++ < LAMP_LIGHTS; m.userData.i0 ??= m.intensity; m.intensity = m.userData.i0 * lampBoost; } }); }

  // 서버 목록 ↔ 화면
  function setLayout(list) {
    for (const it of items) dropObj(it.obj);
    items.length = 0;
    for (const e of list || []) {
      const d = FURN_BY_ID[e?.f];
      if (!d) continue;
      const x = e.x / 4, z = e.z / 4, r = (e.r | 0) & 3;
      const it = { f: e.f, x, z, r, t: e.t ? 1 : 0 };
      if (Array.isArray(e.p)) it.p = e.p.slice(0, 5).map((q) => (typeof q === 'string' ? q : null));
      if (Number.isInteger(e.n)) it.n = e.n; // 🐟 6-3 수조 번호 (물고기가 사는 곳)
      if (d.wall) { // 그 점을 지나는 벽 찾기 (앞 방향과 수직)
        const [nx, nz] = DIRS[r];
        const H = hang.find((h) => Math.abs(h.ux * nx + h.uz * nz) < 0.01 && Math.abs((x - h.w.a[0]) * h.uz - (z - h.w.a[1]) * h.ux) < 0.02);
        if (!H) continue;
        const u = (x - H.w.a[0]) * H.ux + (z - H.w.a[1]) * H.uz;
        Object.assign(it, wallSpot(H, u, Math.sign(-H.uz * nx + H.ux * nz) || 1), { f: e.f });
      }
      items.push(it); draw(it);
    }
    lights();
  }
  const layout = () => items.map((it) => { const e = { f: it.f, x: Math.round(it.x * 4), z: Math.round(it.z * 4), r: it.r, t: it.t ? 1 : 0 }; if (it.p) e.p = it.p; if (it.n) e.n = it.n; return e; });
  // 걷기를 막는 네모 (러그·벽 가구·책상 위 빼고, 조금 작게)
  const blocks = () => items.filter((it) => !it.wall && !it.t && !FURN_BY_ID[it.f].flat && !FURN_BY_ID[it.f].hang).map((it) => { const R = rectOf(it.f, it.x, it.z, it.r); return [R[0] + 0.06, R[1] + 0.06, R[2] - 0.06, R[3] - 0.06]; });

  // ── 들고 있는 가구 (반투명 + 발밑/뒤 색 판: 초록 = 놓을 수 있음 · 빨강 = 못 놓음)
  const markMat = new THREE.MeshBasicMaterial({ color: 0x46c46a, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  function holdNew(f, from = null) {
    dropHeld();
    const d = FURN_BY_ID[f];
    const obj = makeFurniture(f, from || { f }), own = ghostify(obj);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), markMat); mark.renderOrder = 3;
    if (!d.wall) mark.rotation.x = -Math.PI / 2;
    root.add(obj); root.add(mark);
    held = { f, r: from?.r ?? 0, x: 0, z: 0, t: 0, wall: null, u: 0, ok: false, from, obj, own, mark, p: from?.p, n: from?.n };
    if (from) { Object.assign(held, { x: from.x, z: from.z, r: from.r, t: from.t, wall: from.wall || null, u: from.u, nx: from.nx, nz: from.nz }); evalHeld(); }
    else autoSpot();
    change();
  }
  function dropHeld() {
    if (!held) return;
    dropObj(held.obj); for (const m of held.own) m.dispose();
    held.mark.parent?.remove(held.mark); held.mark.geometry.dispose();
    held = null;
  }
  function evalHeld() {
    const res = check(held, null);
    held.ok = res.ok; held.t = res.t || 0;
    const d = FURN_BY_ID[held.f];
    place(held.obj, held);
    markMat.color.set(held.ok ? 0x46c46a : 0xe0333c);
    if (d.wall) {
      held.mark.scale.set(d.w + 0.1, d.h + 0.1, 1);
      const o = held.wall?.w.off || [0, 0];
      held.mark.position.set(held.x + o[0] + (held.nx || 0) * (WALL_T / 2 + 0.002), WALL_Y, held.z + o[1] + (held.nz || 0) * (WALL_T / 2 + 0.002));
      held.mark.rotation.set(0, held.r * Math.PI / 2, 0);
    } else {
      const R = rectOf(held.f, held.x, held.z, held.r);
      held.mark.scale.set(R[2] - R[0], R[3] - R[1], 1);
      held.mark.position.set(held.x, Y + (held.t ? DESK_TOP : 0) + 0.012, held.z);
    }
    change();
  }
  // 바닥 점(x, z) → 그 방 격자에 맞춘 가운데
  function snapFloor(x, z, f, r) {
    const q = roomAt(x, z) || rooms.reduce((b, q) => { const dd = Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1)); return dd < b.d ? { q, d: dd } : b; }, { q: rooms[0], d: 1e9 }).q;
    const R = rectOf(f, 0, 0, r), hx = R[2], hz = R[3];
    return [q.x0 + Math.round((x - q.x0 - hx) * 2) / 2 + hx, q.z0 + Math.round((z - q.z0 - hz) * 2) / 2 + hz];
  }
  // 벽 가구: 벽 위 점 + 어느 쪽 면인지 → 0.25m 칸에 맞춘 자리
  function snapWall(H, px, pz, side) {
    let u = (px - H.w.a[0]) * H.ux + (pz - H.w.a[1]) * H.uz;
    u = Math.round(u * 4) / 4;
    return wallSpot(H, u, side);
  }
  const ray = new THREE.Raycaster(), floorP = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y), hit = new THREE.Vector3(), nm = new THREE.Matrix3(), nrm = new THREE.Vector3();
  // 화면 점(ndc) → 들고 있는 가구 자리 후보 (없으면 null)
  function aim(ndc) {
    ray.setFromCamera(ndc, camera);
    const d = FURN_BY_ID[held.f];
    if (d.wall) {
      const hits = ray.intersectObjects(hang.map((h) => h.w.mesh), false);
      for (const h of hits) {
        if (!h.face) continue;
        nm.getNormalMatrix(h.object.matrixWorld); nrm.copy(h.face.normal).applyMatrix3(nm).normalize();
        if (Math.abs(nrm.y) > 0.5) continue;
        const H = hang.find((q) => q.w.mesh === h.object);
        const side = Math.sign(-H.uz * nrm.x + H.ux * nrm.z) || 1;
        return snapWall(H, h.point.x, h.point.z, side);
      }
      if (!ray.ray.intersectPlane(floorP, hit)) return null;
      let best = null, bd = 1.6; // 바닥을 가리켰으면 가장 가까운 벽의 그쪽 면
      for (const H of hang) {
        const u = Math.max(0, Math.min(H.L, (hit.x - H.w.a[0]) * H.ux + (hit.z - H.w.a[1]) * H.uz));
        const px = H.w.a[0] + H.ux * u, pz = H.w.a[1] + H.uz * u, dd = Math.hypot(hit.x - px, hit.z - pz);
        if (dd < bd) { bd = dd; best = snapWall(H, px, pz, Math.sign(-H.uz * (hit.x - px) + H.ux * (hit.z - pz)) || 1); }
      }
      return best;
    }
    if (d.on) { // 책상을 가리키면 책상 윗면 칸 중 가장 가까운 곳 (책상 칸에 맞춤)
      const desks = items.filter((it) => it.f === 'deskB' && it.obj).map((it) => it.obj);
      const h = ray.intersectObjects(desks, true)[0];
      if (h) {
        let m = h.object; while (m && !m.userData.deco) m = m.parent;
        const D = rectOf('deskB', m.userData.deco.x, m.userData.deco.z, m.userData.deco.r), F = rectOf(held.f, 0, 0, held.r);
        let best = null, bd = 1e9;
        for (let x = D[0] + F[2]; x <= D[2] - F[2] + EPS; x += 0.5) for (let z = D[1] + F[3]; z <= D[3] - F[3] + EPS; z += 0.5) {
          const dd = Math.hypot(x - h.point.x, z - h.point.z); if (dd < bd) { bd = dd; best = [x, z]; }
        }
        if (best) return { x: best[0], z: best[1], r: held.r, wall: null };
      }
    }
    if (!ray.ray.intersectPlane(floorP, hit)) return null;
    const [x, z] = snapFloor(hit.x, hit.z, held.f, held.r);
    return { x, z, r: held.r, wall: null };
  }
  function moveTo(c) {
    if (!c) return;
    Object.assign(held, { x: c.x, z: c.z, r: c.r, wall: c.wall || null, u: c.u ?? 0 });
    if (c.wall) Object.assign(held, { nx: c.nx, nz: c.nz });
    evalHeld();
  }
  // 처음 들 때: 내 앞 가까운 빈자리
  function autoSpot() {
    const [px, pz] = o.player?.() || [0, 0];
    const d = FURN_BY_ID[held.f], cands = [];
    if (d.wall) { for (const H of hang) for (let u = 0.5; u <= H.L - 0.5; u += 0.25) for (const s of [1, -1]) cands.push(wallSpot(H, u, s)); }
    else for (const q of rooms) for (let x = q.x0; x <= q.x1; x += 0.5) for (let z = q.z0; z <= q.z1; z += 0.5) { const [sx, sz] = snapFloor(x, z, held.f, held.r); cands.push({ x: sx, z: sz, r: held.r, wall: null }); }
    cands.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
    for (const c of cands) {
      if (d.wall && Math.sign((px - c.x) * c.nx + (pz - c.z) * c.nz) < 0) continue; // 내 쪽 면만
      const t = { ...held, ...c };
      if (Math.hypot(c.x - px, c.z - pz) < 0.45 && !d.wall) continue; // 내 발밑은 피함
      if (check(t, null).ok) { moveTo(c); return; }
    }
    if (cands[0]) moveTo(cands[0]);
  }

  // 놓인 가구 누르기 → 집기
  function pickAt(ndc) {
    ray.setFromCamera(ndc, camera);
    const objs = items.filter((it) => it.obj?.visible).map((it) => it.obj);
    const h = ray.intersectObjects(objs, true)[0];
    if (!h) return null;
    let m = h.object;
    while (m && !m.userData.deco) m = m.parent;
    return m?.userData.deco || null;
  }

  const api = {
    root, items, layout, setLayout, blocks, state,
    setLampBoost(k) { lampBoost = k; lights(); },
    pick: (ndc) => pickAt(ndc),
    redraw(f) { for (const it of items) if (it.f === f) draw(it); }, // 🐟 수조 물고기가 바뀌면 다시 그림 // 꾸미기 아닐 때 누른 가구 (📚 도감 책장 → 도감)
    get editing() { return editing; },
    start() { editing = true; snap0 = JSON.stringify(layout()); change(); },
    // 완료(저장 뒤) · 취소(원래대로)
    stop(revert) { if (held) api.cancel(); if (revert) setLayout(JSON.parse(snap0)); editing = false; change(); },
    hold(f) { if (!editing || !FURN_BY_ID[f]) return; if (held?.from) api.cancel(); holdNew(f); },
    // 화면 누르기 (touch: 처음 누르면 그 자리로 옮기기만, 같은 자리를 또 누르면 놓기)
    tap(ndc, touch) {
      if (!editing) return false;
      if (!held) {
        const it = pickAt(ndc);
        if (!it) return false; // 빈 곳 → 걷기
        items.splice(items.indexOf(it), 1);
        // 책상을 집으면 책상 위 액자는 같이 들 수 없어 가진 가구로 돌아감
        if (it.f === 'deskB') { const R = rectOf(it.f, it.x, it.z, it.r); for (const t of items.filter((q) => q.t && inside(rectOf(q.f, q.x, q.z, q.r), R))) { items.splice(items.indexOf(t), 1); dropObj(t.obj); o.onMsg?.('🖼️ 책상 위 액자는 가진 가구로 돌아갔어요'); } }
        dropObj(it.obj); it.obj = null;
        holdNew(it.f, it);
        lights();
        return true;
      }
      const c = aim(ndc);
      if (!c) return true;
      const same = Math.abs(c.x - held.x) < EPS && Math.abs(c.z - held.z) < EPS && c.wall === held.wall;
      moveTo(c);
      if (!touch || same) api.place();
      return true;
    },
    hover(ndc) { if (editing && held) moveTo(aim(ndc)); },
    // 🏓 들고 있는 탁구채 벽걸이에 걸 탁구채 · 🐋 폴라로이드에 걸 귀항 사진(배 번호) (null = 저절로: 등급 높은 순 · 큰 대어 순)
    setHeldPick(p) {
      const cap = { paddleRack: 3, photoFrame: 1, photoBoard: 5 }[held?.f];
      if (!cap) return;
      held.p = p ? p.slice(0, cap) : undefined;
      dropObj(held.obj); for (const m of held.own) m.dispose();
      held.obj = makeFurniture(held.f, held); held.own = ghostify(held.obj); root.add(held.obj);
      evalHeld();
    },
    place() {
      if (!held) return false;
      if (!held.ok) { o.onMsg?.('🚫 여기엔 놓을 수 없어요'); return false; }
      const it = { f: held.f, x: held.x, z: held.z, r: held.r, t: held.t };
      if (held.p) it.p = held.p;
      if (TANKS.has(held.f)) { let n = held.n; if (!n || items.some((e) => e.f === held.f && e.n === n)) { n = 1; while (items.some((e) => e.f === held.f && e.n === n)) n++; } it.n = n; } // 🐟 새 수조 = 빈 번호
      if (held.wall) Object.assign(it, { wall: held.wall, u: held.u, nx: held.nx, nz: held.nz });
      dropHeld();
      items.push(it); draw(it); lights();
      change();
      return true;
    },
    rotate() {
      if (!held) return;
      if (FURN_BY_ID[held.f].wall) { o.onMsg?.('🖼️ 벽 액자는 돌릴 수 없어요 · 다른 벽을 눌러 보세요'); return; }
      held.r = (held.r + 1) & 3;
      const [x, z] = snapFloor(held.x, held.z, held.f, held.r);
      held.x = x; held.z = z; evalHeld();
    },
    // 넣기 = 가진 가구로 (들고 있던 것)
    stow() { if (!held) return; dropHeld(); change(); },
    // Esc: 놓여 있던 것을 집었으면 원래 자리로, 새로 든 것이면 넣기
    cancel() {
      if (!held) return;
      const from = held.from;
      dropHeld();
      if (from) { items.push(from); draw(from); lights(); }
      change();
    },
    tick(t) { for (const it of items) it.obj?.userData.tick?.(t); held?.obj?.userData.tick?.(t); },
    dispose() { dropHeld(); for (const it of items) dropObj(it.obj); scene.remove(root); markMat.dispose(); },
  };
  return api;
}

// 꾸미기 목록 그림 (가구마다 한 번 찍어 둠 — 그림 글자(🛏️ 등)는 아이콘으로 바뀌지 않는 것이 있어서). 작은 렌더러를 잠깐 썼다가 바로 정리
const thumbs = {};
export function furnThumbs() {
  const todo = FURNITURE.map((f) => f.id).filter((id) => !thumbs[id]);
  if (!todo.length) return thumbs;
  let ren = null;
  try {
    ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    ren.setSize(160, 160, false); ren.outputColorSpace = THREE.SRGBColorSpace; ren.setClearColor(0xffffff, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.7));
    const sun = new THREE.DirectionalLight('#fff0d8', 1.8); sun.position.set(-4, 10, 8); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    for (const id of todo) {
      const d = FURN_BY_ID[id], obj = makeFurniture(id);
      obj.rotation.y = d.wall ? -0.35 : -0.6;
      scene.add(obj);
      const span = d.hang ? 0.7 : Math.max(d.w, d.d || 0.2, d.h), cy = d.hang ? 1.95 : d.wall ? 0 : d.h * 0.45;
      const dir = new THREE.Vector3(0, d.wall || d.hang ? 0.25 : d.flat ? 1.4 : 0.6, 1).normalize();
      cam.position.copy(dir.multiplyScalar(span * 2.3 + 0.3)).add(new THREE.Vector3(0, cy, 0)); cam.lookAt(0, cy, 0);
      ren.render(scene, cam);
      thumbs[id] = ren.domElement.toDataURL('image/png');
      scene.remove(obj); dropObj(obj);
    }
  } catch { /* 그림이 없으면 글자만 */ }
  ren?.dispose(); ren?.forceContextLoss?.();
  return thumbs;
}
