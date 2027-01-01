// 🐈 쉿, 낚시 금지 — 생선 냄새를 맡고 따라오는 고양이 (docs/dev/stealth-fishing.md 2장). 위쪽은 three 없음: 자리·방향·할 일만
// nap 쉬는 중 → follow 냄새를 맡고 따라옴(가까이 붙으면 욺 = 경비가 보러 옴) → 가만히 있는 상자 앞에서는 싫증 나 rest 딴청, 멀어져도 놓침
import { makeCat } from '../cats/models.js';
import { PLAZA } from '../../arena-plaza.js';
import { CAT as C } from './rules.js';

const { hypot, atan2, sin, cos, min, max } = Math;
export function createCat({ nav, at }) {
  const c = { x: at[0], z: at[1], yaw: 0, st: 'nap', speed: 0 }; let route = [], planT = 0, cry = C.first, dull = 0, rest = 0;
  /* me = { x, z, box, moving, food(냄새 나는 짐을 들었나) } → 울면 'meow' */
  function update(dt, me) {
    const d = hypot(me.x - c.x, me.z - c.z); c.speed = 0; rest -= dt;
    if (c.st !== 'follow') { if (me.food && rest <= 0 && d < C.smell) { c.st = 'follow'; cry = C.first; dull = 0; planT = 0; return 'smell'; } return; }
    if (!me.food || d > C.lose) { c.st = 'nap'; rest = 3; return; }
    const still = me.box && !me.moving; dull = still ? dull + dt : 0; if (dull > C.bored) { c.st = 'rest'; rest = C.rest; return 'bored'; } // 가만히 있는 상자는 재미없음
    if (d > C.near) {
      if ((planT -= dt) <= 0) { planT = 0.35; route = nav.plan([c.x, c.z], [me.x, me.z]); } let left = C.speed * dt;
      while (route.length && left > 0) { const [x, z] = route[0], dx = x - c.x, dz = z - c.z, q = hypot(dx, dz); if (q < 0.05) { route.shift(); continue; } const s = min(left, q), w = atan2(-dx, -dz) - c.yaw; c.yaw += atan2(sin(w), cos(w)) * min(1, dt * 9); c.x += (dx / q) * s; c.z += (dz / q) * s; c.speed = C.speed; if (s >= q) route.shift(); left -= s; }
    } else { const w = atan2(-(me.x - c.x), -(me.z - c.z)) - c.yaw; c.yaw += atan2(sin(w), cos(w)) * min(1, dt * 7); }
    if (d < 3.5 && (cry -= dt) <= 0) { cry = C.again; return 'meow'; }
  }
  return { c, update, reset() { Object.assign(c, { x: at[0], z: at[1], st: 'nap', speed: 0 }); route = []; rest = 0; cry = C.first; dull = 0; } };
}
/* 모습 = 광장 고양이 (앞이 +z라 반 바퀴 돌림) */
export function makeCatFig() {
  const group = makeCat('tuxedo'); group.scale.setScalar(0.75); group.userData.noBake = true;
  return { group, pose(c, now) { group.position.set(c.x, PLAZA.heightAt(c.x, c.z), c.z); group.rotation.y = c.yaw + Math.PI; group.userData.anim(now, c.speed ? 'walk' : c.st === 'follow' ? 'sit' : 'loaf'); } };
}
