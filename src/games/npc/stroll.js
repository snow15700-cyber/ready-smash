// 🚶 이사 온 단골이 가끔 집을 나와 겨울 마을을 산책함 (docs/dev/npc.md 11장) — 내 화면에만 있음(네트워크 0건). villageNpc.js가 부름
//  집에서 쉼 → 문 앞에서 나와 좋아하는 곳 두세 군데를 들름 → 다시 집. 한꺼번에 많아야 MAX명 · 집 문은 늘 열려 있음(들어가면 먼저 와 있음, strollHome)
import * as THREE from 'three';
import { pol, walkY } from '../village/map.js';
import { isMoved } from './neighbor.js';
import { createNpc } from './people.js';

const { hypot, atan2, exp, min, max, sin, cos, abs, PI, random, ceil } = Math;
export const MAX = 2, SPEED = 1.35, REST = [120, 260], STAY = [22, 45]; // 한꺼번에 몇 명 · 빠르기(m/초) · 집에서 쉬는 초 · 한 곳에 머무는 초
const SHORE = 25.4, HIDE = 13, MEET = 2.1, WAIT = 7; // 호수를 돌아가는 둘레 · 내가 이보다 가까우면 문 앞에서 나타나거나 사라지지 않음 · 멈춰서 나를 보는 거리(m) · 기다려 주는 초
const shore = (a) => [...pol(SHORE, a), 0, 0]; // 호숫가에서 얼음 보기
// 들르는 곳 [x, z, 보는 곳 x, z]
export const PLACES = {
  cart: [6.6, 55, 9, 52], gate: [4, 47, 0, 0], yard: [20.5, 42, 24, 46], view: [1.5, -119, 0, 0], furn: [-19, 30.5, -21.7, 32.2], park: [37.5, 6.5, 41.9, 9.7], sled: [-58, 24.5, -73.6, 31.3],
  south: shore(162), east: shore(72), west: shore(-84), north: shore(12),
};
const LIKES = {
  late: ['cart', 'furn', 'south', 'park'], penguin: ['north', 'east', 'west', 'south'], angler: ['west', 'south', 'cart', 'north'],
  butler: ['furn', 'cart', 'east', 'park'], star: ['view', 'north', 'gate', 'west'], snowkid: ['yard', 'sled', 'south', 'gate'],
};
const rnd = ([a, b]) => a + random() * (b - a), wrap = (a) => atan2(sin(a), cos(a));
const all = new Map(); let first = true; // 집에 들어갔다 나와도 이어지게 화면 밖에 둠: id → { home, x, z, yaw, path, stops, spot, t }
const rest = (s, sec = rnd(REST)) => Object.assign(s, { home: true, path: [], spot: '', back: false, t: sec });
export function strollHome(id) { const s = all.get(id); if (s) rest(s); } // 내가 그 집에 들어감 → 집에 있음

// 호수 위를 지나는 길은 들어가는 곳부터 나오는 곳까지 호숫가로 돌아가게 바꿈
export function dryRoute(rules, from, to) {
  const L = rules.route(from, to); if (!L) return null; const P = [from, ...L]; let a = null, b = null; // a = 처음 들어가는 곳 · b = 마지막으로 나오는 곳 { i(몇째 토막), c(각도) }
  for (let i = 1; i < P.length; i++) {
    const [x, z] = P[i - 1], dx = P[i][0] - x, dz = P[i][1] - z, q = dx * dx + dz * dz || 1, B = x * dx + z * dz, k = max(0, min(1, -B / q)); if (hypot(x + dx * k, z + dz * k) > SHORE - 0.8) continue;
    const D = Math.sqrt(max(0, B * B - q * (x * x + z * z - SHORE ** 2))), at = (t) => { t = max(0, min(1, t)); return atan2(x + dx * t, z + dz * t); };
    a ||= { i, c: at((-B - D) / q) }; b = { i, c: at((-B + D) / q) };
  }
  if (!a) return L;
  const pts = P.slice(0, a.i), turn = wrap(b.c - a.c), n = max(1, ceil(abs(turn) / 0.14));
  for (let i = 0; i <= n; i++) { const c = a.c + (turn * i) / n, p = rules.nearest(sin(c) * SHORE, cos(c) * SHORE); if (p) pts.push(p); }
  pts.push(...P.slice(b.i));
  const out = []; for (let i = 1; i < pts.length; i++) { if (rules.clear(pts[i - 1], pts[i])) out.push(pts[i]); else { const r = rules.route(pts[i - 1], pts[i]); if (!r) return null; out.push(...r); } }
  return out;
}

// o = { scene, rules, st(내 자리), homes() → [{ id, at: [x, z] 문 앞 }], skip(id) → 아직 예전 자리에 보임, shade() → 발밑 그림자, face() → 이야기할 때 볼 쪽(카메라) }
export function createStroll(o) {
  const people = {}, dist = (x, z) => hypot(o.st.x - x, o.st.z - z);
  const go = (s, to) => { const p = o.rules.nearest(...to), r = p && dryRoute(o.rules, [s.x, s.z], p); s.path = r || []; return !!r; };
  const used = (k) => [...all.values()].some((q) => !q.home && q.spot === k);
  function pick(s) { const L = (LIKES[s.id] || []).filter((k) => k !== s.spot && !used(k)); return L[(random() * L.length) | 0]; }
  function next(s, home) { // 다음 들를 곳으로, 다 들렀으면 집으로
    s.t = rnd(STAY); const k = s.stops-- > 0 && pick(s); if (k) { s.spot = k; if (go(s, PLACES[k])) return; }
    s.spot = ''; s.back = true; if (!go(s, home)) s.path = [];
  }
  const out = (s, at) => Object.assign(s, { home: false, back: false, x: at[0], z: at[1], yaw: atan2(-at[0], -at[1]), stops: 2 + (random() < 0.5), hold: 0, v: 0 });
  // 마을에 처음 나오면 한 명은 벌써 산책 중 (내 눈앞은 피함)
  function begin(H) {
    first = false; const L = H.filter((h) => !o.skip(h.id)), h = L[(random() * L.length) | 0]; if (!h) return; const s = all.get(h.id);
    const far = LIKES[h.id].map((k) => [k, o.rules.nearest(...PLACES[k])]).filter(([, p]) => p && dist(...p) > HIDE).sort((a, b) => dist(...a[1]) - dist(...b[1]))[0]; if (!far) return;
    out(s, far[1]); s.spot = far[0]; s.stops = 2; s.t = rnd(STAY);
  }
  function step(s, dt, home, talking) {
    const d = dist(s.x, s.z); let to = null, on = false;
    if (d > MEET + 1) s.hold = 0; else if (d < MEET) s.hold += dt; // 내가 다가가면 잠깐 멈춰서 봄 (계속 서 있으면 가던 길을 감)
    if (talking) to = o.face() ?? atan2(o.st.x - s.x, o.st.z - s.z); else if ((d < MEET && s.hold < WAIT)) to = atan2(o.st.x - s.x, o.st.z - s.z);
    else if (s.path.length) {
      let left = SPEED * dt; on = true;
      while (s.path.length && left > 0) { const [x, z] = s.path[0], l = hypot(x - s.x, z - s.z); if (l > 0.02) to = atan2(x - s.x, z - s.z); if (l <= left) { s.x = x; s.z = z; left -= l; s.path.shift(); } else { s.x += ((x - s.x) / l) * left; s.z += ((z - s.z) / l) * left; left = 0; } }
    } else if (s.back) { if (hypot(s.x - home[0], s.z - home[1]) > 2.5) { if (!go(s, home)) { if (d > HIDE) rest(s); } } else if (d > HIDE) rest(s); } // 내가 안 볼 때 집으로 들어감
    else { const P = PLACES[s.spot]; if (P) to = atan2(P[2] - s.x, P[3] - s.z); if ((s.t -= dt) < 0) next(s, home); }
    if (to !== null) s.yaw += wrap(to - s.yaw) * (1 - exp(-dt * 6)); s.v += ((on ? 1 : 0) - s.v) * (1 - exp(-dt * 8)); s.ph = (s.ph || 0) + dt * 7.5 * s.v;
  }
  const gone = (id) => { const u = people[id]; if (u) u.n.root.visible = u.shade.visible = false; };
  return {
    people, all, on: (id) => !!all.get(id) && !all.get(id).home, pos: (id) => { const s = all.get(id); return [s.x, s.z]; },
    walkers: () => [...all.values()].filter((s) => !s.home), // 🚙 보기용 차가 멈춰 줄 사람
    tick(t, dt, talk) { // talk = 지금 나와 이야기하는 사람 → 가장 가까운, 말을 걸 수 있는 사람
      const H = o.homes().filter((h) => isMoved(h.id)), has = new Map(H.map((h) => [h.id, h.at])); let near = '', nd = 1.5;
      for (const { id } of H) if (!all.has(id)) all.set(id, rest({ id, x: 0, z: 0, yaw: 0, v: 0 }, rnd([15, 120])));
      if (first && H.length) begin(H);
      for (const s of all.values()) {
        const home = has.get(s.id); if (!home || o.skip(s.id)) { if (!s.home) rest(s); gone(s.id); continue; }
        if (s.home) { gone(s.id); if ((s.t -= dt) > 0) continue; if ([...all.values()].filter((q) => !q.home).length >= MAX || dist(...home) < HIDE) { s.t = 5; continue; } out(s, home); next(s, home); }
        step(s, dt, home, talk === s.id); if (s.home) { gone(s.id); continue; }
        const d = dist(s.x, s.z); let u = people[s.id]; if (!u) { if (d > 36) continue; const n = createNpc(s.id), shade = o.shade(); if (n.char.bag) n.char.bag.position.y = 0.12; o.scene.add(n.root, shade); u = people[s.id] = { n, shade, y: null }; }
        const v = d < 46; u.n.root.visible = u.shade.visible = v; if (!v) { u.y = null; continue; }
        const y = walkY(s.x, s.z); u.y = u.y === null ? y : u.y + (y - u.y) * (1 - exp(-dt * 14)); // 계단·연석은 부드럽게
        u.n.root.position.set(s.x, u.y + 0.02 + abs(sin(s.ph)) * 0.06 * s.v, s.z); u.n.root.rotation.set(0, s.yaw, sin(s.ph) * 0.05 * s.v); u.shade.position.set(s.x, y + 0.035, s.z); u.n.tick(t, dt, talk === s.id);
        if (d < nd) { nd = d; near = s.id; }
      }
      return near;
    },
    leave() { for (const id of Object.keys(people)) gone(id); },
  };
}
