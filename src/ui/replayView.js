// 🎬 다시 보기 화면 (docs/dev/match-show.md). 지금은 혼자 하기에서 방금 랠리를 확인하는 단추만 — 테스트 버전·내 PC에서만 보임
import { Replay } from '../replay.js';
import { IS_TEST } from '../net.js';
import { game } from './state.js';

const ON = IS_TEST || ['localhost', '127.0.0.1'].includes(location.hostname);
let cur = null, shown = false;
const btn = Object.assign(document.createElement('button'), { id: 'replay-btn', type: 'button', className: 'hidden', textContent: '방금 랠리 다시 보기' });
const cap = Object.assign(document.createElement('div'), { id: 'replay-cap', className: 'hidden' });
cap.innerHTML = '<b>다시 보기</b><span>누르면 건너뛰기</span>';
document.getElementById('hud').append(btn);
document.body.append(cap);

export function startReplay(clip) {
  if (!game || cur || !clip) return;
  cur = { g: game, r: new Replay(game, clip), paused: game.paused };
  game.paused = true;
  document.body.classList.add('replaying'); cap.classList.remove('hidden');
}
export function stopReplay(quiet = false) {
  if (!cur) return;
  const c = cur; cur = null;
  if (!quiet) c.r.stop();
  c.g.paused = c.paused;
  document.body.classList.remove('replaying'); cap.classList.add('hidden');
}
btn.addEventListener('click', () => { btn.blur(); startReplay(game?.rec.last); });
addEventListener('pointerdown', (e) => { if (cur) { e.stopPropagation(); stopReplay(); } }, true);

export const replayOn = () => !!cur && cur.g === game;
// 매 프레임: 다시 보는 중이면 true (그동안 경기 계산·화면은 쉼)
export function replayFrame(now) {
  if (game?.fin?.frame()) return true; // 🎬 경기 끝 명장면
  if (cur && cur.g !== game) stopReplay(); // 보는 중에 경기를 나감
  if (cur && !cur.r.frame(now)) { cur.r.stop = () => {}; stopReplay(); }
  const show = ON && !cur && game?.mode === 'ai' && game.phase === 'serve' && !!game.rec.last && !document.documentElement.classList.contains('kc-on');
  if (show !== shown) { shown = show; btn.classList.toggle('hidden', !show); }
  return !!cur;
}
