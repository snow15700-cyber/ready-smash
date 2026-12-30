// 🪑 쓰는 가구 — 앉는 자리·눕는 자리와 자세 (docs/dev/furniture-use.md). 집 화면 = createUse(homeView.js가 부름), 시안 = furnUseMock.js.
// 자리 = 가구 기준 { x, z, y(앉는 면·눕는 면 높이), yaw(가구 앞 +z에서 돌린 각), kind }. 캐릭터 앞은 −z라 세울 때 +π.
import * as THREE from 'three';
import { C } from './furnKit.js';
import { toon } from './homeBuild.js';
import { sitPose } from '../props/models.js';

const DINING = [Math.PI * 0.95, Math.PI * 0.25, -Math.PI * 0.4]; // furnitureNew.js dining 의자 3개와 같은 각
export const SEATS_OF = {
  chair: [{ x: 0, z: 0.03, y: 0.5, yaw: 0, kind: 'sit' }],
  paddleChair: [{ x: 0, z: 0.04, y: 0.51, yaw: 0, kind: 'sit' }],
  rockingChair: [{ x: 0, z: 0.03, y: 0.5, yaw: 0, kind: 'sit' }],
  sofa: [{ x: -0.31, z: 0.1, y: 0.45, yaw: 0, kind: 'sit' }, { x: 0.31, z: 0.1, y: 0.45, yaw: 0, kind: 'sit' }],
  dining: DINING.map((a) => ({ x: Math.sin(a) * 0.55, z: Math.cos(a) * 0.55, y: 0.465, yaw: a + Math.PI, kind: 'sit' })),
  bed: [{ x: 0, z: 0, y: 0.585, yaw: 0, kind: 'lie' }],
};

// ── 눕기 (✅ 12/30 사용자 B 이불 덮고 머리만). 침대 기준: 머리 = −z. 몸(body)만 눕히고 캐릭터 그룹은 자리·방향만 가짐 (이름표·말풍선은 그대로 서 있음)
//  A = 이불 위에 똑바로 — 몸 전체가 캐릭터인 옷(병아리·펭귄처럼 머리를 숨기는 옷)은 이불 밖으로 나올 머리가 없어서 이렇게
const FOOT = 0.5;
export const LIE = { A: { name: '이불 위에 똑바로', up: 0.18 }, B: { name: '이불 덮고 머리만', up: 0.1 } };
export const lieStyle = (c) => (c.head.visible ? 'B' : 'A');
export function liePose(char, style = lieStyle(char)) {
  const b = char.body, off = char.hands?.off, off0 = off?.position.clone(), arm = char.arm, arm0 = arm.position.clone(), vis = new Map();
  const keep = new Set([char.head, char.hatAt, char.faceAt, char.accAt]);
  const hide = (o, v = false) => { if (!vis.has(o)) vis.set(o, o.visible); o.visible = v; };
  return {
    up: LIE[style].up, cover: style === 'B',
    tick(t, k = 1) { // k = 0 서 있음 → 1 다 누움
      const br = Math.sin(t * 1.7);
      b.rotation.set((-Math.PI / 2) * k, Math.PI, 0); b.position.set(0, br * 0.006, FOOT); b.scale.set(1, 1, 1 + br * 0.015); // 등이 아래로 · 천천히 숨쉬기
      if (style === 'B') { for (const o of b.children) if (!keep.has(o)) hide(o); } // 이불 속: 몸·옷·손은 숨김 (큰 옷이 이불을 뚫지 않게)
      else { arm.position.set(0.08, 0.6, 0.18); off?.position.set(-0.08, 0.64, -0.22); } // 떠 있는 두 손 = 배 위에 (arm = 손보다 0.4 뒤에 있는 회전축)
    },
    stand() { b.rotation.set(0, 0, 0); b.position.set(0, 0, 0); b.scale.set(1, 1, 1); arm.position.copy(arm0); off?.position.copy(off0); for (const [o, v] of vis) o.visible = v; vis.clear(); },
  };
}

// 🛏️ 덮은 이불: 침대 이불 위에 얹는, 몸만큼 볼록한 천 (민트 + 크림·빨강 줄 — furniture.js bed와 같은 줄)
export function makeCover() {
  const W = 0.98, Z0 = -0.52, Z1 = 0.94, NX = 28, NZ = 40, pos = [], col = [], idx = [];
  const mint = new THREE.Color(C.mint), red = new THREE.Color(C.red), cream = new THREE.Color(C.cream);
  const rows = [Z0, -0.16, -0.159, 0.38, 0.381, 0.46, 0.461, 0.51, 0.511, 0.81, 0.811, Z1], zs = [];
  for (let i = 0; i <= NZ; i++) zs.push(Z0 + (Z1 - Z0) * i / NZ);
  for (const z of rows) if (!zs.includes(z)) zs.push(z);
  zs.sort((a, b) => a - b);
  const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (const z of zs) {
    const c = z < -0.1595 ? cream : z > 0.3805 && z < 0.4605 ? cream : z > 0.5105 && z < 0.8105 ? red : mint;
    const along = (1 - sm(0.36, 0.72, z)) * (0.72 + 0.28 * sm(Z0, Z0 + 0.14, z)); // 턱 쪽은 살짝 여밈
    for (let i = 0; i <= NX; i++) {
      const u = (i / NX) * 2 - 1, x = u * W / 2, hump = Math.exp(-((x / 0.26) ** 4)) * 0.33 * along, edge = Math.abs(u) > 0.93 ? -0.16 * (Math.abs(u) - 0.93) / 0.07 : 0;
      pos.push(x, 0.622 + hump + edge, z); col.push(c.r, c.g, c.b);
    }
  }
  const n = NX + 1;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < NX; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const e = pos.length / 3; // 목 쪽 입구 막기 (이불 속이 안 들여다보이게)
  for (let i = 0; i <= NX; i++) { pos.push(pos[i * 3], pos[i * 3 + 1], Z0, pos[i * 3], 0.5, Z0 + 0.05); for (let q = 0; q < 2; q++) col.push(cream.r, cream.g, cream.b); if (i < NX) { const a = e + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true; // 그림자는 안 받음 (화질을 낮추면 얇은 천에 줄무늬가 생김)
  return mesh;
}

/* 🪑 집 안에서 가구에 앉기·눕기 (1단계 = 내 화면만).
   ⚠️ 내 '진짜 자리'(st)는 가구 옆에 선 자리 그대로 두고 보이는 몸만 옮김 → 걷기 규칙·친구에게 보내는 자리·일어날 자리가 안 바뀜
   o: { deco, kit, rules(), st, me, blob, cross(a, b, c, d), walkTo(x, z), onMsg(글), onOn(kind), onOff() } */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k);
const HOP = 0.3, LAY = 0.45, REACH = 1.2; // 폴짝 앉기 · 뒤로 눕기(초) · E 안내가 뜨는 거리(m)
export function createUse(o) {
  const { deco, st, me } = o;
  let on = null, go = null, off = null; // on = { it, obj, s, w, pose, t, from, cover } · go = 걸어가는 중 { it, s, at } · off = 일어나는 중 { t, x, y, z }
  const walls = o.kit.walls.filter((w) => !w.beam).map((w) => [w.sa || w.a, w.sb || w.b]);
  const seen = (a, b) => !walls.some(([c, d]) => o.cross(a, b, c, d)); // 사이에 벽이 없나
  // 가구 자리 → 방 자리 { x, z, yaw(가구 앞쪽) }
  const world = (it, s) => { const p = it.obj.position, a = (it.r * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a); return { x: p.x + s.x * c + s.z * n, z: p.z - s.x * n + s.z * c, yaw: a + s.yaw }; };
  // 몸이 차지하는 점들 [x, z, y] (침대 = 머리부터 발까지)
  const body = (w, s) => (s.kind === 'sit' ? [0] : [-0.65, -0.3, 0.1, 0.45]).map((k) => [w.x + Math.sin(w.yaw) * k, w.z + Math.cos(w.yaw) * k, s.y]);
  const dist = (w, s) => Math.min(...body(w, s).map(([x, z]) => Math.hypot(st.x - x, st.z - z)));
  // 그 자리 옆에 설 곳: 앞·옆·뒤 중 걸어갈 수 있고 벽 너머가 아닌 가장 가까운 곳 | null
  function standAt(w, s) {
    const R = o.rules(), lie = s.kind === 'lie', L = [];
    for (const da of lie ? [Math.PI / 2, -Math.PI / 2, 0] : [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const dx = Math.sin(w.yaw + da), dz = Math.cos(w.yaw + da);
      for (let d = 0.35; d <= (lie ? 1.5 : 1.25); d += 0.05) { const p = [w.x + dx * d, w.z + dz * d]; if (!R.ok(...p)) continue; if (seen([w.x, w.z], p)) L.push(p); break; }
    }
    L.sort((a, b) => Math.hypot(a[0] - st.x, a[1] - st.z) - Math.hypot(b[0] - st.x, b[1] - st.z));
    return L.find((p) => R.route([st.x, st.z], p)) || null;
  }
  function start({ it, s }) {
    go = null; st.path = []; st.moving = false;
    const w = world(it, s), pose = s.kind === 'sit' ? sitPose(me, 'A', s.y) : liePose(me);
    on = { it, obj: it.obj, s, w, pose, t: 0, from: [st.x, st.z, st.yaw], cover: null }; off = null;
    if (pose.cover) { on.cover = makeCover(); on.cover.visible = false; it.obj.add(on.cover); }
    it.obj.userData.sat = true; o.onOn(s.kind, body(w, s));
  }
  function stand(now = false) {
    go = null; if (!on) return;
    const q = on, g = me.group.position; on = null;
    q.pose.stand(); q.obj.userData.sat = false; if (q.cover) { q.cover.removeFromParent(); q.cover.geometry.dispose(); }
    off = now ? null : { t: 0, x: g.x, y: g.y - 0.05, z: g.z }; st.yaw = Math.atan2(-(st.x - q.w.x), -(st.z - q.w.z)); o.onOff();
  }
  // L = 앉고 싶은 차례로 늘어놓은 자리들 (첫 자리가 막혔으면 다음 자리)
  function use(it, L) {
    let s = L[0];
    if (on?.it === it && on.s === s) { stand(); return; }
    if (on) stand(true);
    s = L.find((q) => standAt(world(it, q), q));
    if (!s) { o.onMsg('둘레가 막혀 있어요. 가구 옆을 조금 비워 주세요'); return; }
    const w = world(it, s), at = standAt(w, s);
    if (Math.hypot(at[0] - st.x, at[1] - st.z) > 0.12 && !(dist(w, s) < 0.95 && seen([st.x, st.z], [w.x, w.z]))) { o.walkTo(...at); go = { it, s, at }; return; }
    start({ it, s });
  }
  return {
    seen, atD: 9, // atD = 안내가 뜬 자리까지 거리
    get on() { return on ? on.s.kind : null; },
    stand,
    drop() { go = null; }, // 다른 곳으로 걸어감
    // 가구를 누름 → 앉거나 눕는 가구면 true (자리가 여럿이면 누른 곳에 가까운 자리)
    tap(it, ray) {
      const L = SEATS_OF[it.f]; if (!L) return false;
      const v = new THREE.Vector3(), d = (s) => { const w = world(it, s); return ray.distanceSqToPoint(v.set(w.x, s.y + 0.1, w.z)); };
      use(it, [...L].sort((a, b) => d(a) - d(b))); return true;
    },
    // 가까운 자리 → 안내 이름 'us:sit:…' | 앉아 있으면 'us:up' | null
    near() {
      if (on) return 'us:up';
      let best = null, bd = REACH;
      for (const it of deco.items) for (const s of SEATS_OF[it.f] || []) { if (!it.obj) continue; const w = world(it, s), d = dist(w, s); if (d < bd && seen([st.x, st.z], [w.x, w.z])) { bd = d; best = { it, s, w }; } }
      this.at = best; this.atD = bd; return best && !go ? `us:${best.s.kind}:${best.w.x.toFixed(2)}:${best.w.z.toFixed(2)}` : null;
    },
    act() { if (on) stand(); else if (this.at && deco.items.includes(this.at.it)) { const { it, s } = this.at; use(it, [s, ...SEATS_OF[it.f].filter((q) => q !== s)]); } },
    pin() { const q = on || this.at; return q && [q.w.x, q.s.y + (on ? 0.75 : 0.45), q.w.z]; },
    // 걷기 뒤에 매 프레임: 다 걸어왔으면 앉기 · 가구가 없어졌거나 집 안이 아니면 일어나기
    tick(here) {
      if (!here) { stand(true); return; }
      if (on && (!deco.items.includes(on.it) || on.it.obj !== on.obj)) stand(true);
      if (go && !st.path.length) { const q = go; go = null; if (deco.items.includes(q.it) && Math.hypot(q.at[0] - st.x, q.at[1] - st.z) < 0.2) start(q); }
    },
    // 캐릭터 모양을 다 정한 뒤 덮어씀
    pose(now, dt) {
      const g = me.group;
      if (off) { off.t += dt / 0.22; const k = 1 - ease(Math.min(1, off.t)); g.position.x += (off.x - g.position.x) * k; g.position.z += (off.z - g.position.z) * k; g.position.y += off.y * k; if (off.t >= 1) off = null; }
      if (!on) return;
      on.t += dt;
      const { s, w, from } = on, lie = s.kind === 'lie', h = Math.min(1, on.t / HOP), k = ease(h), arc = Math.sin(h * Math.PI) * 0.12;
      const yaw = lie ? w.yaw : w.yaw + Math.PI, y1 = lie ? s.y + on.pose.up : 0;
      on.pose.tick(now, lie ? ease(Math.min(1, Math.max(0, (on.t - HOP) / LAY))) : 0);
      let x = w.x, z = w.z, y = lie ? y1 : g.position.y; // sitPose가 앉은 높이를 g.position.y에 적음
      const rock = on.it.f === 'rockingChair' ? on.obj.children[0].rotation.x : 0;
      if (rock) { const c = Math.cos(rock), n = Math.sin(rock), lz = s.z * c + y * n - s.z; y = y * c - s.z * n; x += Math.sin(w.yaw) * lz; z += Math.cos(w.yaw) * lz; me.body.rotation.x -= rock; } // 흔들의자와 같이 기울기
      g.position.set(from[0] + (x - from[0]) * k, 0.05 + y * k + arc, from[1] + (z - from[1]) * k);
      const face = lie ? from[2] - Math.PI : from[2]; g.rotation.y = face + wrap(yaw - face) * k; // 누울 땐 몸이 이미 반 바퀴 돌아 있음
      if (on.cover) on.cover.visible = on.t > HOP + LAY * 0.7;
      if (lie && h >= 1) o.blob.visible = false; else { o.blob.position.x = g.position.x; o.blob.position.z = g.position.z; if (h >= 1) o.blob.visible = false; }
    },
    // 카메라가 볼 곳 { x, z, dy(보는 높이 더하기), ex, ey, ez(1인칭 눈) } | null
    view() {
      if (!on) return null; const { s, w } = on, lie = s.kind === 'lie', e = lie ? -0.62 : 0;
      return { x: w.x, z: w.z, yaw: w.yaw + Math.PI, dy: lie ? -0.3 : 0.05, ex: w.x + Math.sin(w.yaw) * e, ez: w.z + Math.cos(w.yaw) * e, ey: lie ? s.y + 0.66 : s.y + 1.05 };
    },
    busy: () => (on ? body(on.w, on.s) : []), // 고양이가 비킬 자리
    dispose() { stand(true); },
    debug: () => ({ on: on?.it.f || null, go: go?.it.f || null, y: me.group.position.y, x: me.group.position.x, z: me.group.position.z }),
  };
}
