// 🚙 외곽 찻길을 도는 보기용 차의 규칙 (docs/dev/plaza/redesign.md '섬 드라이브') — three 없음, 점검: node src/games/island/checkRide.mjs
//  앞에 차·사람이 있으면 서서 기다리고, 안 움직이면 천천히 비켜 감(맞은편 차가 오면 기다림). 내 화면에서만 굴러감(소식 0건)
import { LANE, lengthOf, nearRoad, pointAt } from './roads.js';

export const RUN = 7.5, HALF = 0.59, NOSE = 1.45; // 빠르기 m/초 · 차 폭의 절반 · 가운데 ~ 앞뒤 끝 (m)
const EDGE = 1.95, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); // 길 가운데에서 이만큼까지 비킴
/* starts = [[고리 위 자리 0~1, 방향 ±1], …] → list: [{ s, side, dir, v, x, z, dx, dz, slip(옆으로 비키는 정도, 오른쪽 +) }] */
export function createTraffic(starts) {
  const L = lengthOf('ring'), list = starts.map(([k, dir]) => ({ s: k * L, side: LANE * dir, dir, v: RUN, wait: 0, slip: 0, x: 0, z: 0, dx: 0, dz: 1 }));
  const ahead = (a, b, dir) => { let d = ((b - a) * dir) % L; if (d < 0) d += L; return d > L / 2 ? d - L : d; }; // a에서 dir 쪽으로 b까지 (뒤면 −)
  const place = (c) => { const p = pointAt('ring', c.s, c.side); c.x = p.x; c.z = p.z; c.dx = p.dx * c.dir; c.dz = p.dz * c.dir; };
  list.forEach(place);
  /* obs = 피할 것 [{ x, z, half, nose, v(빠르기, 없으면 0), dx, dz(가는 쪽), man(사람인가) }] */
  function tick(dt, obs = []) {
    if (!(dt > 0)) return;
    const O = []; for (const o of obs) { const n = nearRoad(o.x, o.z, 'town'); if (n && n.d < 2.5 + o.half) O.push({ s: n.s, side: n.side, half: o.half, nose: o.nose, man: o.man, o, vs: o.v ? o.v * ((n.B[0] - n.A[0]) * o.dx + (n.B[1] - n.A[1]) * o.dz) / (Math.hypot(n.B[0] - n.A[0], n.B[1] - n.A[1]) || 1) : 0 }); }
    for (const c of list) {
      const near = O.concat(list.filter((q) => q !== c).map((q) => ({ s: q.s, side: q.side, half: HALF, nose: NOSE, vs: q.v * q.dir, npc: q })));
      let want = RUN, lane = LANE * c.dir, stuck = false;
      for (const o of near) { // 비켜 가기: 안 움직이는 것 옆을 지날 자리
        const a = ahead(c.s, o.s, c.dir), room = o.half + HALF + (o.man ? 0.35 : 0.22); if (a < -(o.nose + NOSE + 0.6) || a > 9 || Math.abs(o.vs) > 0.4 || Math.abs(o.side - lane) >= room) continue;
        const p = [o.side - room, o.side + room].filter((x) => Math.abs(x) <= EDGE).sort((x, y) => Math.abs(x - lane) - Math.abs(y - lane))[0]; if (p == null) continue;
        const cross = p * c.dir < HALF + 0.1 && near.some((q) => q !== o && q.vs * c.dir < -0.5 && (() => { const d = ahead(c.s, q.s, c.dir); return d > -4 && d < 20; })());
        const by = Math.abs(c.side - o.side) >= room - 0.12; if (!by) stuck = true;
        if (by || (!cross && c.wait > (o.man ? 2.2 : 0.9))) lane = p;
      }
      for (const o of near) { // 앞이 막히면 섬
        const a = ahead(c.s, o.s, c.dir), room = o.half + HALF + 0.12; if (a <= 0 || a > 22) continue;
        const hit = Math.abs(o.side - c.side) < room; if (!hit && !(Math.abs(o.side - lane) < room && a < 12)) continue;
        const gap = a - o.nose - NOSE - 2.2, going = lane !== LANE * c.dir && Math.abs(o.vs) < 0.4; // going = 비켜 가는 중이면 아주 천천히 앞으로
        const ov = Math.max(0, o.vs * c.dir); want = Math.min(want, going && gap > -2.15 ? Math.max(1.3, Math.sqrt(Math.max(0, gap) * 5)) : Math.sqrt(Math.max(0, gap) * 6) + (gap > 0 ? ov : 0));
      }
      if (lane !== LANE * c.dir) want = Math.min(want, 3.4);
      c.wait = c.v < 0.8 && stuck ? c.wait + dt : lane !== LANE * c.dir ? c.wait : 0;
      c.v += clamp(want - c.v, -11 * dt, 3.2 * dt); if (c.v < 0.02 && want < 0.02) c.v = 0;
      const go = clamp(lane - c.side, -1, 1) * Math.min(1, dt * 3), top = c.v * 0.7 * dt, d = clamp(go, -top, top); c.side += d; c.slip += (((d / dt) * c.dir) / Math.max(1, c.v) - c.slip) * Math.min(1, dt * 8);
      c.s = (((c.s + c.dir * c.v * dt) % L) + L) % L; place(c);
    }
  }
  /* 부딪혀 밀림 (village/carBump.js push): dx·dz = 밀린 m · v = 새 빠르기 */
  function push(c, dx, dz, v) { c.s = (((c.s + (dx * c.dx + dz * c.dz) * c.dir) % L) + L) % L; c.side = clamp(c.side + (dx * -c.dz + dz * c.dx) * c.dir, -EDGE, EDGE); c.v = clamp(v, 0, RUN * 1.2); place(c); }
  /* 🌉 마을 다리로 나감·들어옴 (gateCars.js) */
  const drop = (c) => { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }, add = (s, dir, v) => { const c = { s: ((s % L) + L) % L, side: LANE * dir, dir, v, wait: 0, slip: 0, x: 0, z: 0, dx: 0, dz: 1 }; place(c); list.push(c); return c; };
  return { L, list, drop, add, tick, push, ahead: (s, o, dir) => ahead(s, o, dir) };
}
