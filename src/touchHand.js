// 📱 휴대폰 치는 방법 두 가지 (docs/dev/pingpong-solo.md 2장) — 진짜 휴대폰으로 쳐 보고 하나를 고를 때까지 둘 다 둔다
//  down  = 가: 손가락을 대는 순간 친다
//  swipe = 나: 손가락을 긋기 시작한 순간 친다 (미리 대고 기다려도 됨)
// 친 뒤 HOLD(0.1초) 동안 민 방향으로 공 종류를 정하는 것은 PC와 같은 길(game.js click → decideHit). 여기는 '언제 쳤나'만 정한다
import { readFive } from './stroke.js';

export const HAND = {
  start: 10,   // 나: 이만큼(px) 움직이면 긋기 시작
  win: 0.08,   // 나: 이 시간(초) 안에 움직인 것만 (천천히 밀려 가는 손은 안 침)
  down: 24,    // 아래로는 이만큼 그어야 블록
  still: 0.06, // 나: 한 번 친 손가락은 이만큼 멈춰야 다시 칠 수 있음 (되돌리는 움직임에 또 치지 않게)
  tap: 0.25,   // 나: 안 긋고 이 안에 떼면 톡
  quick: 0.12, // 나: 이 안에 뗀 짧은 톡은 댄 순간에 친 것으로 (떼는 데 걸린 시간만큼 늦지 않게)
  min: 12,     // 이보다 짧으면 안 민 것 = 톡
};
const KEY = 'smash-touch-hit';
let mode = 'down';
try { if (localStorage.getItem(KEY) === 'swipe') mode = 'swipe'; } catch {}
export const touchMode = () => mode;
export function setTouchMode(m) { mode = m === 'swipe' ? 'swipe' : 'down'; try { localStorage.setItem(KEY, mode); } catch {} }

// 손가락 하나. down·move가 돌려주는 값: null | 'hit'(지금 친 것) | 'block'(아래로 그음 — 칠 때가 아니면 준비 동작이라 부르는 쪽이 무시)
export function createHand() {
  let id = null, pts = [], armed = false, t0 = 0;
  return {
    owns: (pid) => id !== null && pid === id,
    clear() { id = null; pts = []; armed = false; },
    down(pid, t, x, y) { id = pid; pts = [{ t, x, y }]; t0 = t; armed = mode === 'swipe'; return armed ? null : 'hit'; },
    move(t, x, y) {
      const last = pts[pts.length - 1];
      // 멈춰 있는 손가락은 소식이 안 오므로, 쉰 뒤의 첫 소식에서 방금까지 그 자리에 있었다고 적는다
      const rested = t - last.t >= HAND.still;
      pts = rested ? [{ t: t - 0.016, x: last.x, y: last.y }] : pts.filter((p) => p.t >= t - HAND.win);
      pts.push({ t, x, y });
      if (mode !== 'swipe') return null;
      if (rested) armed = true;
      if (!armed) return null;
      const a = pts[0], dx = x - a.x, dy = y - a.y;
      if (dy > Math.abs(dx)) return dy >= HAND.down ? 'block' : null;
      return Math.hypot(dx, dy) >= HAND.start ? 'hit' : null;
    },
    fired() { armed = false; },
    // 안 긋고 뗌 = 톡: 친 때를 돌려줌 (아니면 null)
    up(t) { const d = t - t0, r = mode === 'swipe' && armed && d <= HAND.tap ? (d <= HAND.quick ? t0 : t) : null; id = null; armed = false; return r; },
  };
}

// 친 순간 t 둘레의 점들 → readFive와 같은 모양. 안 밀었으면 블록이 아니라 가운데 톡, 아래로 그었으면 블록
export function readTouch(pts, t, height) {
  const r = readFive(pts, t, height, mode, HAND.min);
  if (r.up) return r;
  const near = pts.filter((p) => p.t >= t - HAND.win), end = near[near.length - 1];
  const top = Math.min(...near.map((p) => p.y));
  if (end && end.y - top >= HAND.down) return r;
  return { dir: 0, up: true, spin: 0, power: 0, touch: mode };
}
