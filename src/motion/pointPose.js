// 🏓 신화 탁구채로 점수를 땄을 때의 동작 (docs/dev/paddle-myth.md 14장). 보기만: 점수·서브 시각은 그대로
//   startPoint(game, winner) → 점수가 난 순간 한 사람을 고름(돌려줌 = 그 사람 또는 null) · pointPose(c, now) → rallyPose 바로 다음에 매 프레임 · hurryPoint(c, now) → 서브 준비가 되면 얼른 마침
import { katanaPoint, POINT_LEN } from '../mythPaddles.js';
import { gunPoint, GUN_POINT } from '../mythGun.js';
import { glovePoint, GLOVE_CRUSH, GLOVE_POINT } from '../mythGlove.js';
import { keytarPoint, KEYTAR_DROP, KEYTAR_POINT } from '../mythKeytar.js';
import { playHit } from '../audio.js';
import { blendPose } from './poses.js';

// 짝 시리즈 → [동작, 길이, 소리 나는 때, 소리]
const POINT = {
  samurai: [katanaPoint, POINT_LEN, 0.95, 'katana_click'],
  western: [gunPoint, GUN_POINT, 0.95, 'revolver_click'],
  meteor: [glovePoint, GLOVE_POINT, GLOVE_CRUSH, 'gauntlet_click'],
  neon: [keytarPoint, KEYTAR_POINT, KEYTAR_DROP, 'keytar_click'],
};
const MAX = 1.65, OUT = 0.25; // 다음 서브 준비(점수 1.4초 뒤)까지만
const zero = { fwd: 0.08, side: 0, twist: -0.35, squash: 1, gaze: 0.6, up: 0, go: 0, x: 0, roll: 0, ay: -0.35, ap: -0.3, ar: 0, ax: 0, ayy: 0, az: 0, ox: 0, oy: 0, oz: 0 };
const has = (c) => !!(c?.group.visible && POINT[c.paddleModel?.userData.pair]);

// 마지막으로 친 사람이 먼저, 아니면 이긴 편에서 신화 탁구채를 든 첫 사람 (2대2에서 둘이 한꺼번에 하지 않게)
export function startPoint(game, winner) {
  if (winner !== 0 && winner !== 1) return null;
  const L = game.lastShot, slots = L?.side === winner && L.slot ? [1, 0] : [0, 1], sl = slots.find((i) => has(game.charOf(winner, i)));
  if (sl == null) return null;
  const c = game.charOf(winner, sl), P = POINT[c.paddleModel.userData.pair];
  c.point = { P, t0: null, end: Math.min(P[1], MAX), rung: false, mine: game.isMe(winner, sl) };
  return c;
}
export function hurryPoint(c, now) { const s = c.point; if (s?.t0 != null) s.end = Math.min(s.end, now - s.t0 + OUT); else c.point = null; }
export function pointPose(c, now) {
  const s = c.point; if (!s) return;
  s.t0 ??= now;
  const e = now - s.t0;
  if (e >= s.end || !has(c)) { c.point = null; return; }
  if (c.say) { c.point = null; return; } // 💬 채팅 몸짓이 먼저
  blendPose(c, s.P[0](c, { ...zero, squash: 0.95 + 0.05 * Math.min(1, e * 2) }, e), Math.min(1, e / 0.1, (s.end - e) / OUT), true);
  if (!s.rung && e >= s.P[2]) { s.rung = true; const p = c.group.position; playHit('perfect', s.mine ? null : [p.x, 1, p.z], null, s.P[3]); }
}
