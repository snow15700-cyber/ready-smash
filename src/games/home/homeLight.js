// 💡 집 불 켜고 끄기 (docs/dev/furniture-use.md 2단계): 방 전체 불(현관문 옆 스위치) · 스탠드 · 탁구공 등 · 벽난로 · TV
//  ⚠️ three.js는 켜진 불빛 '개수'가 바뀌면 재질을 다시 준비해 멈칫함 → 보이는 불빛 수(최대 3)는 그대로 두고 밝기만 바꿈.
//     등이 4개 이상이면 켜진 것 중 나와 가까운 3개가 둘레를 비춤(스르르 넘어감), 나머지는 갓만 빛남.
import * as THREE from 'three';
import { COL, WALL_T, rbox, toon } from './homeBuild.js';

// 🌙 방 불을 끈 빛 (✅ 12/30 사용자 B '밤') — 시안(furnUseMock.js)과 같이 씀. lamp = 켜 둔 등 밝기 배수
export const NIGHT = { name: '밤', sky: '#7676c0', ground: '#3a3358', hemi: 0.75, sun: '#7f95e0', sunI: 0.35, bg: '#2f2d50', lamp: 3 };
// 켜고 끄는 가구: r = E 안내가 뜨는 거리(m) · y = 안내 높이
const LAMPS = { lamp: { name: '스탠드', r: 0.85, y: 1.2 }, ballLamp: { name: '탁구공 등', r: 0.6, y: 1.6 }, fireplace: { name: '벽난로', r: 0.95, y: 0.75 }, tvStand: { name: 'TV', r: 0.95, y: 1.2, off: true } }; // off = 처음에 꺼져 있음 → 목록(o)에는 '켠 것'으로 적힘
const MAX = 3, SW_Y = 1.2, SW_R = 0.8;
const keyOf = (it) => `${it.f}:${Math.round(it.x * 4)}:${Math.round(it.z * 4)}`; // 가구를 옮기면 새 자리 = 켜진 채로

// 받은 것 확인: 하나 'lt' { i, v } → [무엇, 켜짐] | 전부 'lts' { r, o } → { r, o } (아니면 null)
const okKey = (q) => typeof q === 'string' && /^(lamp|ballLamp|fireplace|tvStand):-?\d{1,2}:-?\d{1,2}$/.test(q);
export const cleanLight = (m) => ((m?.i === 'room' || okKey(m?.i)) && (m.v === 0 || m.v === 1) ? [m.i, m.v === 1] : null);
export const cleanLights = (m) => ((m?.r === 0 || m?.r === 1) && Array.isArray(m.o) ? { r: m.r, o: m.o.slice(0, 40).filter(okKey) } : null);

/* o: { deco, hemi, sun, winLights(), door(문 자리|null), walls, scene, st, seen(a, b), state: { r: 방 불 1|0, o: [처음과 다른 가구 = 꺼 둔 등·켜 둔 TV] } | null, onChange(내가 정한 상태, 무엇, 켜짐) }
   같은 집 친구와: 지금 상태(room·offs)는 모두 같게, 기억하는 것(mine)은 이 화면에서 내가 켜고 끈 것만 */
export function createHomeLight(o) {
  const { deco, hemi, sun, door } = o, C = (c) => new THREE.Color(c), N = { s: C(NIGHT.sky), g: C(NIGHT.ground), u: C(NIGHT.sun) };
  const offs = new Set(Array.isArray(o.state?.o) ? o.state.o.filter((k) => typeof k === 'string') : []);
  let room = o.state?.r !== 0, k = room ? 0 : 1, held = null, B = null, boost = 1; // k = 어두운 정도 0~1 · held = 잠깐 정해 둔 k(접속 사진)
  let ver = -1, L = [], slots = [], at = null, scanT = 0; // L = 불빛마다 { m, it, v 켜짐 0~1 } · slots = 진짜로 비추는 자리 { c, w }
  const mine = { r: room ? 1 : 0, o: new Set(offs) };
  const base1 = (q) => !!LAMPS[q.split(':')[0]]?.off, isOn = (it) => { const q = keyOf(it); return offs.has(q) === base1(q); }; // offs = 처음과 다른 가구
  const put = (id, v) => { if (id === 'room') room = v; else { if (v !== base1(id)) offs.delete(id); else offs.add(id); scanT = 0; } };

  // 🔘 현관문 옆 벽 스위치: 문 양옆 중 창·벽 액자와 안 겹치는 쪽
  const sw = new THREE.Group(); let nub = null, dot = null; sw.visible = false; o.scene.add(sw);
  if (door) {
    const cream = toon(COL.cream);
    rbox(sw, 0.13, 0.19, 0.02, cream, 0, 0, 0.01, 0.02); nub = rbox(sw, 0.055, 0.09, 0.03, toon(0xffffff), 0, 0.01, 0.025, 0.01);
    dot = new THREE.Mesh(new THREE.CircleGeometry(0.011, 12), new THREE.MeshBasicMaterial({ color: 0xffa54a })); dot.position.set(0, -0.068, 0.0215); sw.add(dot); // 어두울 때 찾기 쉬운 작은 불
  }
  let face = [0, 0]; // 벽 속으로 들어가는 방향
  function stick(x, z, nx, nz, w) { face = [nx, nz]; sw.position.set(x - nx * 0.002, SW_Y, z - nz * 0.002); sw.rotation.y = Math.atan2(-nx, -nz); sw.scale.setScalar(1); api.wall = w; }
  function placeSwitch() {
    if (!door) return;
    const { wall: w, u, w: dw } = door, a = w.sa || w.a, b = w.sb || w.b, len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    // 문틀·벽 두께가 집마다 달라서 방 안쪽에서 벽으로 선을 쏘아 겉면을 잼 → 13cm가 평평한 곳 중 문에서 24cm에 가장 가까운 곳
    const from = new THREE.Vector3(), dir = new THREE.Vector3(door.nx, 0, door.nz), rc = new THREE.Raycaster(from, dir, 0, 1.2);
    w.mesh.updateWorldMatrix(true, true); const hard = [w.mesh, w.mesh.userData.trim].filter(Boolean);
    const depth = (s, q) => { from.set(a[0] + ux * (u + s * q) - door.nx * 0.6, SW_Y, a[1] + uz * (u + s * q) - door.nz * 0.6); return 0.6 - (rc.intersectObjects(hard, true)[0]?.distance ?? 9); }; // 벽 줄에서 방 쪽으로 나온 만큼
    let best = null;
    for (const s of [1, -1]) {
      let end = (s > 0 ? len - u : u) - WALL_T / 2 - 0.08; for (const h of w.holes || []) if ((h.u - u) * s > 0.01) end = Math.min(end, (h.u - u) * s - (h.w ?? (h.r || 0) * 2) / 2 - 0.08);
      for (let q = dw / 2 + 0.08; q <= end; q += 0.02) {
        const f = [depth(s, q - 0.07), depth(s, q), depth(s, q + 0.07)], bump = Math.max(...f) - Math.min(...f), x = a[0] + ux * (u + s * q), z = a[1] + uz * (u + s * q);
        const bad = (bump > 0.012 ? 5 + bump : 0) + (deco.items.some((it) => it.wall && Math.hypot(it.x - x, it.z - z) < 0.4) ? 2 : 0) + Math.abs(q - dw / 2 - 0.24);
        if (!best || bad < best.bad) best = { bad, x, z, up: Math.max(...f) };
      }
    }
    if (best) { stick(best.x - door.nx * best.up, best.z - door.nz * best.up, door.nx, door.nz, w); return; }
    // 문 옆이 바로 구석·유리인 집: 이어진 벽(2-B) → 문 앞에서 옆으로 꺾인 벽(3-B)에
    let side = null; const all = o.walls.filter((q) => q.mesh && q !== w && q.h > 1), P = (k, q) => [door.x - door.nx * k + ux * q, door.z - door.nz * k + uz * q];
    const cast = () => { let b = null; for (const q of all) { const t = rc.intersectObjects([q.mesh, q.mesh.userData.trim].filter(Boolean), true)[0]; if (t && (!b || t.distance < b.d)) b = { d: t.distance, q }; } return b; };
    for (const s of [1, -1]) for (let q = dw / 2 + 0.2; q < 1.3; q += 0.04) { // 한 줄로 이어진 옆 벽 (2-B)
      if (!o.seen(P(0.4, 0), P(0.4, s * (q + 0.22)))) break; // 꺾인 벽과 너무 붙는 틈은 X
      dir.set(door.nx, 0, door.nz); const h = [-0.07, 0, 0.07].map((e) => { const [x, z] = P(0.6, s * (q + e)); from.set(x, SW_Y, z); return cast(); });
      if (h.some((e) => !e || e.d > 0.75) || Math.max(...h.map((e) => e.d)) - Math.min(...h.map((e) => e.d)) > 0.012) continue;
      const [x, z] = P(0.6 - h[1].d, s * q); if (!side || q < side.bad) side = { bad: q, x, z, nx: door.nx, nz: door.nz, w: h[1].q }; break;
    }
    if (!side) for (const s of [1, -1]) for (let k = 0.3; k <= 1; k += 0.05) {
      dir.set(ux * s, 0, uz * s); const h = [-0.07, 0, 0.07].map((e) => { const [x, z] = P(k + e, 0); from.set(x, SW_Y, z); return cast(); });
      if (h.some((e) => !e) || Math.max(...h.map((e) => e.d)) - Math.min(...h.map((e) => e.d)) > 0.012) continue;
      const bad = h[1].d + k * 0.5; if (!side || bad < side.bad) side = { bad, x: door.x - door.nx * k + ux * s * h[1].d, z: door.z - door.nz * k + uz * s * h[1].d, nx: ux * s, nz: uz * s, w: h[1].q };
    }
    if (side) stick(side.x, side.z, side.nx, side.nz, side.w); else sw.scale.setScalar(0); // 붙일 데가 없으면 침대에서만
  }
  // 가구가 바뀜 → 불빛 목록을 새로
  function scan() {
    ver = deco.lightVer; L = [];
    for (const it of deco.items) it.obj?.traverse((m) => { if (m.isLight) { m.userData.run = true; m.userData.i0 ??= m.intensity; m.userData.d0 ??= m.distance; L.push({ m, it, sw: !!LAMPS[it.f], v: isOn(it) ? 1 : 0 }); } });
    slots = []; const w = rank(o.st); for (const l of L) l.m.visible = false; for (const l of w) { l.m.visible = true; slots.push({ c: l, w: 1 }); }
    placeSwitch();
  }
  // 비출 불빛 고르기: 켜진 것 → 켜고 끄는 등 → 가까운 것 (지금 비추는 것은 조금 더 가깝게 쳐서 왔다 갔다 안 하게)
  function rank(st) {
    const cur = new Set(slots.map((s) => s.c)), sc = (l) => (isOn(l.it) ? 0 : 1000) + (l.sw ? 0 : 100) + Math.hypot(l.it.x - st.x, l.it.z - st.z) - (cur.has(l) ? 0.8 : 0) - (l.it.f === 'fireplace' ? 3 : 0); // 불꽃만 있고 빛이 없으면 어색해서 벽난로 먼저
    return L.map((l) => [sc(l), l]).sort((a, b) => a[0] - b[0]).slice(0, MAX).map((q) => q[1]);
  }
  function apply() { // 방 전체 빛 = 처음 빛(B) ↔ 밤
    if (!B) return;
    hemi.color.copy(B.hc).lerp(N.s, k); hemi.groundColor.copy(B.hg).lerp(N.g, k); hemi.intensity = B.hi + (NIGHT.hemi - B.hi) * k;
    sun.color.copy(B.sc).lerp(N.u, k); sun.intensity = B.si + (NIGHT.sunI - B.si) * k;
    for (const [pl, i] of B.win) pl.intensity = i * (1 - k);
  }
  function base(b) { // 창밖을 바꿔 방의 처음 빛이 달라짐 (homeView roomTime 뒤에)
    boost = b; B = { hc: hemi.color.clone(), hg: hemi.groundColor.clone(), hi: hemi.intensity, sc: sun.color.clone(), si: sun.intensity, win: o.winLights().map((pl) => [pl, pl.intensity]) }; apply();
  }
  function toggle(id) { // 'room' | 놓인 가구
    const q = id === 'room' ? id : keyOf(id), v = id === 'room' ? !room : !isOn(id); put(q, v);
    if (q === 'room') mine.r = v ? 1 : 0; else if (v !== base1(q)) mine.o.delete(q); else mine.o.add(q);
    o.onChange?.({ r: mine.r, o: [...mine.o] }, q, v ? 1 : 0);
  }
  const api = {
    sw, base, toggle, wall: null, // wall = 스위치가 붙은 벽 (흐려지면 같이 숨김)
    get room() { return room; },
    put, // 친구가 켜고 끔 (기억은 안 함)
    wire: () => ({ r: room ? 1 : 0, o: [...offs].slice(-40) }), // 지금 집 불 전부
    set(s) { room = s.r !== 0; offs.clear(); for (const q of s.o) offs.add(q); scanT = 0; },
    has: (it) => !!LAMPS[it?.f], isOn,
    // 스위치를 눌렀나 (벽이 흐려져 숨었으면 X)
    hit(ray, r = 0.17) { return !!door && sw.visible && sw.scale.x > 0 && ray.distanceSqToPoint(sw.position) < r * r && ray.direction.x * face[0] + ray.direction.z * face[1] > 0; },
    // 가까운 스위치·등 → { key, d } | null. doorD = 문까지 거리 (문보다 스위치가 가까울 때만)
    near(st, doorD) {
      at = null; let d = SW_R;
      if (door && sw.scale.x > 0) { const q = Math.hypot(st.x - sw.position.x, st.z - sw.position.z); if (q < d && q < doorD) { d = q; at = 'room'; } }
      if (!at) { d = 9; for (const it of deco.items) { const P = LAMPS[it.f]; if (!P || !it.obj) continue; const p = it.obj.position, q = Math.hypot(st.x - p.x, st.z - p.z); if (q < P.r && q < d && o.seen([st.x, st.z], [p.x, p.z])) { d = q; at = it; } } }
      return at && { key: `lt:${at === 'room' ? 'room' : keyOf(at)}:${(at === 'room' ? room : isOn(at)) ? 1 : 0}`, d, room: at === 'room' };
    },
    text() { const on = at === 'room' ? room : at && isOn(at); return at === 'room' ? (on ? '방 불 끄기' : '방 불 켜기') : at ? `${LAMPS[at.f].name} ${on ? '끄기' : '켜기'}` : ''; },
    act() { if (at) toggle(at); },
    pin() { return at === 'room' ? sw.position.toArray() : at?.obj ? [at.obj.position.x, LAMPS[at.f].y, at.obj.position.z] : null; },
    force(v) { held = v; if (v == null) k = room ? 0 : 1; else k = v; apply(); },
    // 매 프레임, 가구가 움직인(deco.tick) 뒤. bright = 꾸미는 중: 잘 보이게 잠깐 환하게
    tick(now, dt, bright) {
      if (ver !== deco.lightVer) scan();
      const want = held ?? (room || bright ? 0 : 1), k0 = k;
      if (k !== want) { k += (want - k) * (1 - Math.exp(-dt * 7)); if (Math.abs(k - want) < 0.004) k = want; }
      if (k !== k0) apply();
      if (nub) nub.rotation.x += ((room ? -0.22 : 0.22) - nub.rotation.x) * Math.min(1, dt * 18);
      if (now > scanT && L.length > MAX) { // 비출 등 다시 고르기
        scanT = now + 0.4; const w = new Set(rank(o.st)); for (const s of slots) { s.to = null; if (w.has(s.c)) w.delete(s.c); else s.to = true; }
        for (const s of slots) if (s.to) { s.to = [...w][0] || null; w.delete(s.to); }
      }
      for (const l of L) { const t = isOn(l.it) ? 1 : 0; if (l.v !== t) { l.v += (t - l.v) * (1 - Math.exp(-dt * 12)); if (Math.abs(l.v - t) < 0.01) l.v = t; } l.it.obj.userData.lamp?.(l.v, k); }
      const up = boost + (NIGHT.lamp - boost) * k;
      for (const s of slots) {
        s.w = Math.max(0, Math.min(1, s.w + (s.to ? -dt : dt) * 4));
        if (s.to && (s.w === 0 || s.c.v === 0)) { s.c.m.visible = false; s.c = s.to; s.c.m.visible = true; s.to = null; s.w = 0; }
        const m = s.c.m, u = m.userData; m.intensity = u.i0 * (u.flick ?? 1) * up * s.c.v * s.w; m.distance = u.d0 * (1 + 0.5 * k);
      }
    },
    dispose() { sw.removeFromParent(); },
    debug: () => ({ room, k, offs: [...offs], hemi: hemi.intensity, vis: L.filter((l) => l.m.visible).length, lights: L.map((l) => [l.it.f, l.m.visible, +l.m.intensity.toFixed(2)]), sw: sw.position.toArray(), n: face, at: at?.f || at }),
  };
  return api;
}
