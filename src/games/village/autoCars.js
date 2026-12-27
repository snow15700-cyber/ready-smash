// 🚙 겨울 마을을 다니는 보기용 차 1~2대 (docs/dev/village.md 33장, 12/27 사용자) — 내 화면에만 있음: 서버·친구에게 보내는 것 0건, 사람마다 다르게 보임
//  광장 쪽 다리에서 들어와 마을을 한 바퀴 돌고 다시 광장으로 나감. 차 모양은 들어올 때마다 6종 중 랜덤
import * as THREE from 'three';
import { GIVE_UP, HALF, NOSE, onPath, pushCar, stepCar } from './autoPath.js';
import { DECK, EDGE, ROUTES, deckFade, routeOf } from './autoRoutes.js';
import { KINDS, autoBody, pick } from './autoBody.js';

export const MAX = 2, REST = [20, 50], ALONE = 8; // 많아야 몇 대 · 다음 차가 들어올 때까지 초 · 한 대도 없으면 이만큼 안에
const NIGHT = { night: 1, dusk: 0.55 }, FAR = 95;
/* → tick(dt, now, o): o = { me: [x, z], near(피할 것, move = 직접 모는 게 아니라 비켜 줄 수 없는 차 → 내가 사라짐), hush(다리에서 안개 장면 중), sky } */
export function createAutoCars(scene) {
  const group = new THREE.Group(); group.name = 'autoCars'; scene.add(group);
  const bodies = new Map(), list = []; let rest = 6 + Math.random() * 14, first = true, last = '';
  const bodyOf = (id) => { if (!bodies.has(id)) bodies.set(id, autoBody(id, group)); return bodies.get(id); };
  function enter(me) {
    const P = routeOf(pick(ROUTES), Math.random() < 0.5), c = onPath(P, 0, 6); const id = pick(KINDS.filter((k) => k !== last && !list.some((q) => q.B.id === k)));
    if (first) { // 처음 나왔을 때는 이미 한 대가 다니는 중 (바로 눈앞은 피함)
      first = false; for (let i = 0; i < 12; i++) { c.s = P.L * (0.12 + Math.random() * 0.6); const p = P.at(c.s); if (Math.hypot(p.x - me[0], p.z - me[1]) > 25) break; }
    }
    c.B = bodyOf(id); c.B.hide(); if (c.s) c.B.show(); list.push(c);
  }
  return {
    group, list,
    tick(dt, now, { me, near, hush, sky }) {
      if (first) enter(me);
      if (list.length < MAX && !hush && (rest -= dt) < 0) { rest = REST[0] + Math.random() * (REST[1] - REST[0]); enter(me); }
      if (!list.length) rest = Math.min(rest, ALONE);
      for (const c of [...list]) {
        stepCar(c, dt, [...near, ...list.filter((q) => q !== c && !q.gone).map((q) => ({ x: q.x, z: q.z, half: HALF, nose: NOSE, v: q.v, dx: q.dx, dz: q.dz, weak: list.indexOf(q) > list.indexOf(c) }))], { edge: EDGE });
        if (c.stuck > GIVE_UP || c.s >= c.P.L - 0.1 || (hush && c.z > DECK[0] - 26)) c.gone = true;
        const yieldTo = near.some((o) => o.move && Math.hypot(o.x - c.x, o.z - c.z) < 8); // 저절로 가는 차·남의 차: 서로 못 피하므로 잠깐 사라짐
        c.B.put(c, dt, now, c.gone || yieldTo ? 0 : deckFade(c.z), NIGHT[sky] || 0); if (Math.hypot(c.x - me[0], c.z - me[1]) > FAR) c.B.car.g.visible = false;
        if (c.gone && c.B.alpha <= 0) { last = c.B.id; c.B.hide(); list.splice(list.indexOf(c), 1); }
      }
    },
    /* 💥 내 차와 부딪힐 수 있는 것 (carBump.js) */
    solid: () => list.filter((c) => c.a > 0.6).map((c) => ({ id: 'auto:' + c.B.id, q: { x: c.x, z: c.z, yaw: c.yaw, v: c.v, half: HALF, front: NOSE, back: NOSE }, push: (dx, dz, v) => pushCar(c, dx, dz, v, EDGE) })),
    show(on) { group.visible = on; },
  };
}
