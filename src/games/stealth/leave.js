// 🎬 자연스러운 끝 (docs/dev/stealth-fishing.md 9장 3단계)
//  lay   = 성공: 짐을 내려놓는 나를 앞에서 봄 → (사장님 대화 · 결과 창)
//  grab  = 잡힘: 경비를 올려다봄 → 손전등 빛이 화면을 채움 → 결과 창
//  spoil = 회가 상함: 짐을 내려놓고 어깨가 축 처짐 → 결과 창
//  dawn  = 성공 뒤 그만하기: 그 자리에서 해 뜨는 쪽으로 카메라가 돌며 동이 틈
//  away  = 잡힘·상함·멈춤 뒤 그만하기: 상자 안이 되었다가 횟집 앞 → 상자를 벗어 제자리에 놓음 → 밤이 걷힘 (동은 안 틈)
//  카메라는 광장의 camera() 갈고리로만. 시각은 진짜 시계. 앞의 셋은 결과 창이 떠 있는 동안에도 카메라를 잡고 있음
import { PLAZA } from '../../arena-plaza.js';
import { PROP_YAW, first } from './enter.js';
import { START, START_YAW } from './rules.js';
import { MARKET } from '../../campusLayout.js';
import { around, reach } from './sight.js';
import { sfx } from './sound.js';

const { sin, cos, min, max, PI, atan2 } = Math, now = () => performance.now() / 1000, ease = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); }, turn = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
/* me에서 yaw 쪽으로 r m, 발에서 up m */
const from = (me, yaw, r, up) => [me[0] - sin(yaw) * r, PLAZA.heightAt(...me) + up, me[1] - cos(yaw) * r];
/* 벽·나무에 안 가리는 첫 방향 → [yaw, 거리] (다 막혔으면 가장 트인 쪽) */
function clear(me, yaws, r) { const near = around(me, r + 2); let best = null; for (const y of yaws) { const d = reach(near, me, y, r + 0.3) - 0.3; if (d > r - 0.35) return [y, r]; if (!best || d > best[1]) best = [y, d]; } return [best[0], max(0.9, best[1])]; }

/* 횟집 문 앞: 시세판·기둥·건물에 안 가리게 카메라 자리를 따로 정함 (바다 쪽에서 문을 봄 → 동이 틀 땐 서쪽에서 바다를 봄) */
const home = (me) => Math.hypot(me[0] - MARKET.door[0], me[1] - MARKET.door[1]) < 2.5;
export const layYaw = (me, yaw) => (home(me) ? (sin(yaw) < 0 ? -1.75 : 1.75) : yaw); // 내가 보는 쪽: 횟집 앞에서는 옆모습이 보이게

/* ───── 결과 창까지 ───── ⚙️ end = 몇 초 뒤 이야기·결과 창 */
const LAY = { long: 2.2, short: 1.2 }, GRAB = { light: 0.5, full: 0.95, end: 1.1, clear: 1.7 }, SPOIL = 1.5;
/* aside = 결과 창이 뜨면 고개를 살짝 돌려 내가 창 오른쪽에 보이게 (rad) */
function shot(end, cam, done, each, aside = 0.5) {
  const t0 = now(); let over = false, at = 0;
  const pan = (f) => { const k = at ? aside * ease((now() - at) / 0.7) : 0; if (!k) return f; const [x, , z] = f.pos, dx = f.look[0] - x, dz = f.look[2] - z, c = cos(k), s = sin(k); return { ...f, look: [x + dx * c + dz * s, f.look[1], z - dx * s + dz * c] }; };
  const q = { cam: () => pan(cam(now() - t0)), tick() { const t = now() - t0; each?.(t); if (!over && t >= end) { over = true; at = now(); done(); } }, skip() { if (!over && now() - t0 > 0.35) { over = true; at = now(); done(); } }, get over() { return over; } }; return q; // 처음 0.35초는 누르고 있던 글쇠로 넘어가지 않게
}
export function makeLay(me, yaw, done) {
  const [a, r] = home(me) ? [PI + 0.12, 2.9] : clear(me, [0.55, -0.55, 1.1, -1.1, 1.8, -1.8].map((d) => yaw + d), 2.9);
  return Object.assign(shot(first('win') ? LAY.long : LAY.short, (t) => ({ pos: from(me, a, r - ease(t / 5) * 0.5, 1.2), look: from(me, yaw, 0.25, 0.62), rate: 9, dur: 0.55 }), done), { yaw: a, r });
}
export function makeSpoil(me, yaw, done) {
  const [a, r] = clear(me, [0.5, -0.5, 1.1, -1.1, 1.8, -1.8].map((d) => yaw + d), 2.6);
  return shot(SPOIL, (t) => ({ pos: from(me, a, r - ease(t / 4) * 0.7, 1.5 - ease(t / 2.5) * 0.45), look: from(me, yaw, 0.35, 0.5), rate: 7, dur: 0.6 }), done);
}
/* g = 잡은 경비 { x, z } · light(k, [x, y, z]) = 손전등에서 퍼지는 빛 0~1 (1 = 화면 가득) */
export function makeGrab(me, g, light, done) {
  const to = atan2(-(g.x - me[0]), -(g.z - me[1])), [a, r] = clear(me, [PI - 0.35, PI + 0.35, PI - 0.9, PI + 0.9].map((d) => to + d), 1.7), spot = [g.x - sin(to) * -0.25, PLAZA.heightAt(g.x, g.z) + 0.95, g.z - cos(to) * -0.25];
  return shot(GRAB.end, () => ({ pos: from(me, a, r, 1.05), look: [g.x, PLAZA.heightAt(g.x, g.z) + 1.05, g.z], rate: 12, dur: 0.4 }), done, (t) => light(t < GRAB.light ? 0 : t < GRAB.full ? ((t - GRAB.light) / (GRAB.full - GRAB.light)) ** 2 : 1, spot, t < GRAB.end ? 1 : max(0, 1 - (t - GRAB.end) / (GRAB.clear - GRAB.end))), 0);
}

/* ───── 그만하기 ───── */
const SUN = atan2(-1, -0.35); // 해 뜨는 쪽 (plazaSky.js az 0)
export const SUNRISE = { long: 2.6, short: 1.7 }; // ⚙️ 이 시간에 걸쳐 동이 틈
/* cine = 결과 창 동안의 카메라(거기서 이어 돎) · o = { sun(초) 하늘, face(yaw) 내 몸·등 뒤 카메라 방향, done } */
export function makeDawn(me, cine, { sun, face, done }) {
  const long = first('dawn'), T = long ? { end: 4.6, go: 2.4 } : { end: 2.9, go: 1.6 }, t0 = now(), a0 = cine?.yaw ?? SUN + PI, r0 = cine?.r ?? 2.9, [a1, r1] = home(me) ? [atan2(1, -0.45), 2.5] : clear(me, [PI, PI - 0.4, PI + 0.4, PI - 0.8, PI + 0.8].map((d) => SUN + d), 4.4); let over = false; sun(long ? SUNRISE.long : SUNRISE.short); face(home(me) ? START_YAW : a1 - PI); // 등 뒤가 트인 쪽으로 섬
  const D = {
    pose: 'sun',
    cam() { const k = ease((now() - t0) / T.go), A = from(me, a0, 0, 0.62), B = from(me, SUN, 7, 1.5); return { pos: from(me, turn(a0, a1, k), r0 - 0.5 + (r1 - r0 + 0.5) * k, 1.2 + 0.55 * k), look: A.map((v, i) => v + (B[i] - v) * k), rate: 14, dur: 1.1 }; },
    tick() { if (!over && now() - t0 >= T.end) D.skip(); },
    skip() { if (over) return; over = true; done(); },
  };
  return D;
}
/* o = { box 내가 쓴 상자(벗은 뒤 root에서 날아감), root, veil(0~1) 상자 안의 어둠, slit(k) 구멍(-1 없음), move() 횟집 앞으로(상자를 쓴 채), off() 상자를 벗음, sky(초) 밤이 걷힘, done } */
export const STAND = [-5.15, 44.1]; // 상자를 벗고 서는 자리 (상자 제자리 START에서 1.6m)
export function makeAway({ box, root, veil, slit, move, off, sky, done }) {
  const T = first('away') ? { shut: 0.3, out: 0.95, lift: 1.55, down: 2.05, end: 3.7 } : { shut: 0.2, out: 0.45, lift: 0.85, down: 1.25, end: 2.1 }, t0 = now(), did = {}, LOOK = atan2(-(START[0] - STAND[0]), -(START[1] - STAND[1])); let over = false; // LOOK = 나 → 상자 제자리
  const once = (k, t, fn) => { if (t >= T[k] && !did[k]) { did[k] = 1; fn(); } }, floor = PLAZA.heightAt(...START);
  const A = {
    yaw: LOOK, get pose() { return did.lift ? now() - t0 < T.down ? 'put' : 'phew' : ''; },
    cam() {
      const t = now() - t0; if (!did.shut) return null;
      if (t < T.out) return { pos: from(STAND, LOOK, 0.1, 0.62), look: from(STAND, LOOK, 6, 0.72), rate: 1e4, dur: 0.01 }; // 상자 안
      const k = ease((t - T.out) / (T.lift - T.out + 0.25)), P = from(STAND, LOOK + 0.5, 0.5 + 3.3 * k, 0.62 + 0.75 * k), L = from(STAND, LOOK, 0.45, 0.62); return { pos: P, look: L, rate: t < T.out + 0.1 ? 1e4 : 14, dur: 1 };
    },
    tick() {
      if (over) return; const t = now() - t0; if (!did.shut) veil(ease(t / T.shut));
      once('shut', t, () => { move(); veil(0); slit(0); }); if (t >= T.out && !did.open) { const k = min(1, (t - T.out) / 0.4); slit(k); if (k >= 1) { did.open = 1; slit(-1); } }
      once('out', t, () => sky(T.end - T.out)); once('lift', t, () => { off(); sfx('off'); root.add(box); box.visible = true; });
      if (did.lift) { const k = min(1, (t - T.lift) / (T.down - T.lift)), e = ease(k); box.position.set(STAND[0] + (START[0] - STAND[0]) * e, floor + sin(k * PI) * 0.75 + (1 - e) * 0.3, STAND[1] + (START[1] - STAND[1]) * e); box.rotation.set(0, turn(LOOK, PROP_YAW, e), 0); }
      once('down', t, () => sfx('box')); if (t >= T.end) A.skip();
    },
    skip() { if (over) return; over = true; if (!did.shut) move(); if (!did.out) sky(1); if (!did.lift) off(); veil(0); slit(-1); done(); },
  };
  return A;
}
