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
  breadCushion: [{ x: 0, z: 0, y: 0.4, yaw: 0, kind: 'sit' }],
  fishChair: [{ x: 0, z: -0.12, y: 0.46, yaw: 0, kind: 'sit' }],
  sofa: [{ x: -0.31, z: 0.1, y: 0.45, yaw: 0, kind: 'sit' }, { x: 0.31, z: 0.1, y: 0.45, yaw: 0, kind: 'sit' }],
  dining: DINING.map((a) => ({ x: Math.sin(a) * 0.55, z: Math.cos(a) * 0.55, y: 0.465, yaw: a + Math.PI, kind: 'sit' })),
  bed: [{ x: 0, z: 0, y: 0.585, yaw: 0, kind: 'lie' }],
};

// ── 눕기 (✅ 12/30 사용자 B 이불 덮고 머리만). 침대 기준: 머리 = −z. 몸(body)만 눕히고 캐릭터 그룹은 자리·방향만 가짐 (이름표·말풍선은 그대로 서 있음)
//  A = 이불 위에 똑바로 — 몸 전체가 캐릭터인 옷(병아리·펭귄처럼 머리를 숨기는 옷)은 이불 밖으로 나올 머리가 없어서 이렇게
const FOOT = 0.5;
export const LIE = { A: { name: '이불 위에 똑바로', up: 0.18 }, B: { name: '이불 덮고 머리만', up: 0.1 } };
export const lieStyle = (c) => (c.parts().outfit?.hideHead ? 'A' : 'B');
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

/* 🪑 집 안에서 가구에 앉기·눕기 (나 + 같은 집 친구들).
   ⚠️ 내 '진짜 자리'(st)는 가구 옆에 선 자리 그대로 두고 보이는 몸만 옮김 → 걷기 규칙·친구에게 보내는 자리·일어날 자리가 안 바뀜
   친구에게는 앉고 일어날 때만 한 건: { f: '가구:x:z', s: 자리 번호, n: 앉은 지 ms } · { f: '' } = 일어남 (plazaHome 'use')
   o: { deco, kit, rules(), st, me, blob, myId(), cross(a, b, c, d), walkTo(x, z), onMsg(글), onOn(kind), onOff(), onPal(pts), send(m) } */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k);
const HOP = 0.3, LAY = 0.45, REACH = 1.2; // 폴짝 앉기 · 뒤로 눕기(초) · E 안내가 뜨는 거리(m)
const TIE = 1500; // 이 안(ms)에 같은 자리에 앉으면 '거의 같이' → 두 화면이 똑같이 고르게 id가 앞선 사람이 앉음
const keyOf = (it) => `${it.f}:${Math.round(it.x * 4)}:${Math.round(it.z * 4)}`;
// 받은 'use' → { f, s, n } | { f: '' } | null
export function cleanUse(m) {
  if (m?.f === '') return { f: '' };
  const q = typeof m?.f === 'string' && /^([A-Za-z]{2,16}):-?\d{1,2}:-?\d{1,2}$/.exec(m.f), L = q && Object.hasOwn(SEATS_OF, q[1]) && SEATS_OF[q[1]];
  return L && Number.isInteger(m.s) && L[m.s] ? { f: m.f, s: m.s, n: Number.isFinite(m.n) ? Math.max(0, m.n) : 0 } : null;
}
export function createUse(o) {
  const { deco, st } = o;
  // 앉는 사람마다 { c, blob, on, off } — on = { it, obj, key, i, s, w, pose, t, at, from, cover } · off = 일어나는 중 { t, x, y, z }
  const Me = { c: o.me, blob: o.blob, on: null, off: null }, pals = new Map(); // pals: id → 사람 + want(곧 앉을 자리)
  let go = null; // 걸어가는 중 { key, i, at }
  const walls = o.kit.walls.filter((w) => !w.beam).map((w) => [w.sa || w.a, w.sb || w.b]);
  const seen = (a, b) => !walls.some(([c, d]) => o.cross(a, b, c, d)); // 사이에 벽이 없나
  const find = (key) => deco.items.find((it) => it.obj && keyOf(it) === key);
  const taken = (it, i) => { const k = keyOf(it); for (const A of pals.values()) { const q = A.on || A.want; if (q && q.key === k && q.i === i) return true; } return false; }; // 친구가 앉은 자리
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

  // ── 사람 하나를 앉히고·일으키고·매 프레임 놓기 (나·친구 같이 씀)
  function begin(A, it, i, from, age = 0) {
    const s = SEATS_OF[it.f][i], pose = s.kind === 'sit' ? sitPose(A.c, 'A', s.y) : liePose(A.c);
    A.off = null; A.on = { it, obj: it.obj, key: keyOf(it), i, s, w: world(it, s), pose, t: age / 1000, at: performance.now() - age, from, cover: null };
    if (pose.cover) { A.on.cover = makeCover(); A.on.cover.visible = false; it.obj.add(A.on.cover); }
    it.obj.userData.sat = true; if (s.kind === 'sit') it.obj.userData.tap?.(); // 🎣 낚시 의자: 앉으면 입질
  }
  function finish(A, now) {
    const q = A.on, g = A.c.group.position; A.on = null;
    q.pose.stand(); q.obj.userData.sat = false; if (q.cover) { q.cover.removeFromParent(); q.cover.geometry.dispose(); }
    A.off = now ? null : { t: 0, x: g.x, y: g.y - 0.05, z: g.z };
  }
  // 집을 다시 그려(새 손님이 와서 집 모습을 또 받음 등) 가구 모형이 바뀌었으면 새 모형으로 옮겨 앉음. 가구가 없어졌으면 false
  function hold(A) {
    const q = A.on; if (deco.items.includes(q.it) && q.it.obj === q.obj) return true;
    const it = find(q.key); if (!it) return false;
    q.it = it; q.obj = it.obj; q.w = world(it, q.s); it.obj.userData.sat = true; if (q.cover) it.obj.add(q.cover);
    return true;
  }
  function place(A, now, dt) {
    const g = A.c.group, { blob } = A;
    if (A.off) { const f = A.off; f.t += dt / 0.22; const k = 1 - ease(Math.min(1, f.t)); g.position.x += (f.x - g.position.x) * k; g.position.z += (f.z - g.position.z) * k; g.position.y += f.y * k; if (f.t >= 1) A.off = null; }
    const on = A.on; if (!on) return;
    on.t += dt;
    const { s, w, from } = on, lie = s.kind === 'lie', h = Math.min(1, on.t / HOP), k = ease(h), arc = Math.sin(h * Math.PI) * 0.12;
    const yaw = lie ? w.yaw : w.yaw + Math.PI, y1 = lie ? s.y + on.pose.up : 0;
    on.pose.tick(now, lie ? ease(Math.min(1, Math.max(0, (on.t - HOP) / LAY))) : 0);
    let x = w.x, z = w.z, y = lie ? y1 : g.position.y; // sitPose가 앉은 높이를 g.position.y에 적음
    const rock = on.it.f === 'rockingChair' ? on.obj.children[0].rotation.x : 0;
    if (rock) { const c = Math.cos(rock), n = Math.sin(rock), lz = s.z * c + y * n - s.z; y = y * c - s.z * n; x += Math.sin(w.yaw) * lz; z += Math.cos(w.yaw) * lz; A.c.body.rotation.x -= rock; } // 흔들의자와 같이 기울기
    g.position.set(from[0] + (x - from[0]) * k, 0.05 + y * k + arc, from[1] + (z - from[1]) * k);
    const face = lie ? from[2] - Math.PI : from[2]; g.rotation.y = face + wrap(yaw - face) * k; // 누울 땐 몸이 이미 반 바퀴 돌아 있음
    if (on.cover) on.cover.visible = on.t > HOP + LAY * 0.7;
    blob.position.x = g.position.x; blob.position.z = g.position.z; if (h >= 1) blob.visible = false;
  }

  // ── 나
  const wire = () => (Me.on ? { f: Me.on.key, s: Me.on.i, n: Math.round(performance.now() - Me.on.at) } : { f: '' });
  function start(it, i) {
    go = null;
    if (taken(it, i)) { o.onMsg('친구가 먼저 앉았어요'); return; }
    st.path = []; st.moving = false;
    begin(Me, it, i, [st.x, st.z, st.yaw]); o.onOn(Me.on.s.kind, body(Me.on.w, Me.on.s)); o.send?.(wire());
  }
  function stand(now = false) {
    go = null; if (!Me.on) return;
    const w = Me.on.w; finish(Me, now); st.yaw = Math.atan2(-(st.x - w.x), -(st.z - w.z)); o.onOff(); o.send?.(wire());
  }
  // L = 앉고 싶은 차례로 늘어놓은 자리 번호 (첫 자리가 막혔거나 친구가 앉았으면 다음 자리)
  function use(it, L) {
    const S = SEATS_OF[it.f];
    if (Me.on?.key === keyOf(it) && Me.on.i === L[0]) { stand(); return; }
    const free = L.filter((i) => !taken(it, i)); if (!free.length) { o.onMsg('친구가 앉아 있어요'); return; }
    if (Me.on) stand(true);
    const i = free.find((q) => standAt(world(it, S[q]), S[q]));
    if (i == null) { o.onMsg('둘레가 막혀 있어요. 가구 옆을 조금 비워 주세요'); return; }
    const s = S[i], w = world(it, s), at = standAt(w, s);
    if (Math.hypot(at[0] - st.x, at[1] - st.z) > 0.12 && !(dist(w, s) < 0.95 && seen([st.x, st.z], [w.x, w.z]))) { o.walkTo(...at); go = { key: keyOf(it), i, at }; return; }
    start(it, i);
  }
  return {
    seen, atD: 9, wire, // atD = 안내가 뜬 자리까지 거리
    get on() { return Me.on ? Me.on.s.kind : null; },
    stand,
    // 가구를 누름 → 앉거나 눕는 가구면 true (자리가 여럿이면 누른 곳에 가까운 자리)
    tap(it, ray) {
      const S = SEATS_OF[it.f]; if (!S) return false;
      const v = new THREE.Vector3(), d = S.map((s) => { const w = world(it, s); return ray.distanceSqToPoint(v.set(w.x, s.y + 0.1, w.z)); });
      use(it, S.map((_, i) => i).sort((a, b) => d[a] - d[b])); return true;
    },
    // 가까운 빈자리 → 안내 이름 'us:sit:…' | 앉아 있으면 'us:up' | null
    near() {
      if (Me.on) return 'us:up';
      let best = null, bd = REACH;
      for (const it of deco.items) (SEATS_OF[it.f] || []).forEach((s, i) => { if (!it.obj) return; const w = world(it, s), d = dist(w, s); if (d < bd && !taken(it, i) && seen([st.x, st.z], [w.x, w.z])) { bd = d; best = { it, i, s, w }; } });
      this.at = best; this.atD = bd; return best && !go ? `us:${best.s.kind}:${best.w.x.toFixed(2)}:${best.w.z.toFixed(2)}` : null;
    },
    act() { if (Me.on) stand(); else if (this.at && deco.items.includes(this.at.it)) { const { it, i } = this.at; use(it, [i, ...SEATS_OF[it.f].map((_, q) => q).filter((q) => q !== i)]); } },
    pin() { const q = Me.on || this.at; return q && [q.w.x, q.s.y + (Me.on ? 0.75 : 0.45), q.w.z]; },
    // 걷기 뒤에 매 프레임: 다 걸어왔으면 앉기 · 가구가 없어졌거나 집 안이 아니면 일어나기
    tick(here) {
      for (const A of pals.values()) if (A.on && !hold(A)) finish(A, true);
      if (!here) { stand(true); return; }
      if (Me.on && !hold(Me)) stand(true);
      if (go && !st.path.length) { const q = go, it = find(q.key); go = null; if (it && Math.hypot(q.at[0] - st.x, q.at[1] - st.z) < 0.2) start(it, q.i); }
    },
    // 캐릭터 모양을 다 정한 뒤 덮어씀
    pose(now, dt) { place(Me, now, dt); },

    // ── 친구 (id, f = homeView others의 사람)
    // 받은 소식 m = cleanUse 결과
    other(id, f, m) {
      let A = pals.get(id); if (!A) pals.set(id, A = { c: f.c, blob: f.blob, on: null, off: null, want: null });
      A.want = null; if (!m.f) { if (A.on) finish(A, false); return; }
      const on = Me.on;
      if (on && on.key === m.f && on.i === m.s) { // 같은 자리: 확실히 먼저 앉은 사람 → 거의 같이면 id 차례. 이긴 쪽은 다시 알림
        const d = m.n - (performance.now() - on.at); // + = 친구가 먼저
        if (Math.abs(d) < TIE ? o.myId() < id : d < 0) { o.send?.(wire()); return; }
        stand(); o.onMsg('친구가 먼저 앉았어요');
      }
      if (A.on && (A.on.key !== m.f || A.on.i !== m.s)) finish(A, true);
      if (!A.on) A.want = { key: m.f, i: m.s, n: m.n, t: performance.now() };
    },
    walked(id) { const A = pals.get(id); if (A) { A.want = null; if (A.on) finish(A, false); } }, // 걷기 시작함
    palOn: (id) => pals.get(id)?.on?.s.kind || null, // 친구가 앉음 'sit' · 누움 'lie'
    forget(id) { const A = pals.get(id); if (A) { if (A.on) finish(A, true); pals.delete(id); } }, // 나감
    posePal(id, f, now, dt) {
      const A = pals.get(id); if (!A) return; const q = A.want;
      if (q && ((!f.walk && !f.fresh) || performance.now() - q.t > 1500)) { // 걸어오던 길을 마저 온 뒤에
        const it = find(q.key); A.want = null;
        if (it) { f.walk = null; f.moving = false; begin(A, it, q.i, [f.x, f.z, f.yaw], q.n > TIE ? q.n : 0); o.onPal?.(body(A.on.w, A.on.s)); }
      }
      place(A, now, dt);
    },

    // 카메라가 볼 곳 { x, z, dy(보는 높이 더하기), ex, ey, ez(1인칭 눈) } | null
    view() {
      if (!Me.on) return null; const { s, w } = Me.on, lie = s.kind === 'lie', e = lie ? -0.62 : 0;
      return { x: w.x, z: w.z, yaw: w.yaw + Math.PI, dy: lie ? -0.3 : 0.05, ex: w.x + Math.sin(w.yaw) * e, ez: w.z + Math.cos(w.yaw) * e, ey: lie ? s.y + 0.66 : s.y + 1.05 };
    },
    busy: () => [Me, ...pals.values()].flatMap((A) => (A.on ? body(A.on.w, A.on.s) : [])), // 고양이가 비킬 자리
    dispose() { o.send = null; stand(true); for (const id of [...pals.keys()]) this.forget(id); },
    debug: () => ({ on: Me.on?.it.f || null, go: go?.key || null, y: o.me.group.position.y, x: o.me.group.position.x, z: o.me.group.position.z, pals: [...pals].map(([id, A]) => ({ id, on: A.on && `${A.on.key}/${A.on.i}`, want: !!A.want, y: +A.c.group.position.y.toFixed(2) })) }),
  };
}
