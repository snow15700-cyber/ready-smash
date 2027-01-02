import { SOLO } from '../solo/flag.js';
import { crowdLeave } from './cheer.js';
import { clearMatchChat } from './matchChat.js';
import { resetScore } from './hud.js';
import { endIntro } from './intro.js';
import { syncLobby } from './lobbyList.js';
import { openTutorial, refreshUpdDot, renderMe } from './login.js';
import { $, game, HOWTO_KEY, setGame, setMatch, setPreview, world } from './state.js';

export let curScreen = '';
const WINDOWS = ['dress', 'rank'];
// 창 닫기: 창이 오른쪽으로 쏙 들어간 뒤 광장으로 (카메라는 그때부터 내 등 뒤로 돌아온다)
let closing = 0, closingEl = null;
// 닫히는 중에 다른 화면이 열리면 앞 창 닫기는 거기서 끝 — 안 그러면 새 창의 [닫기]가 무시돼 창이 남았다 (화면이 잠깐 멈출 때, 12/25)
function endClosing() {
  if (!closing) return;
  clearTimeout(closing);
  closing = 0;
  closingEl.classList.remove('win-out');
}
export function closeWindow() {
  const scr = curScreen;
  if (!WINDOWS.includes(scr) || closing) return;
  const el = $(scr);
  el.classList.remove('win-in');
  el.classList.add('win-out');
  closingEl = el;
  closing = setTimeout(() => {
    endClosing();
    if (curScreen === scr) show('lobby');
  }, WIN_OUT_MS);
}
export const WIN_OUT_MS = 200;
export function show(screen) {
  endClosing();
  if (screen === 'lobby') {
    renderMe();
    let seen = true;
    try { seen = !!localStorage.getItem(HOWTO_KEY); } catch { /* 저장 안 되는 브라우저: 띄우지 않음 */ }
    if (!seen && !SOLO) openTutorial(1); // 이미 들어온 뒤 = 걷는 법부터
    else $('howto').classList.add('hidden');
    refreshUpdDot();
  }
  if (screen !== 'dress') setPreview(null);
  // 광장 위에 뜨는 창(랭킹·꾸미기): 카메라가 먼저 날아가기 시작하고 창이 오른쪽에서 쑥 (plaza.md 19장)
  if (WINDOWS.includes(screen) && screen !== curScreen) {
    const el = $(screen);
    el.classList.remove('win-in', 'win-out');
    void el.offsetWidth; // 애니메이션 다시 시작
    el.classList.add('win-in');
  }
  curScreen = screen;
  syncLobby();
  for (const id of ['login', 'pin-change', 'rank', 'lobby', 'dress']) $(id).classList.toggle('hidden', id !== screen);
  $('hud').classList.toggle('hidden', screen !== 'hud');
}

// keepCrowd: 관전하던 방에서 다음 경기로 이어 볼 때 — 관중석 채널은 그대로 (나갔다 바로 다시 들어가면 선수 화면에서 내가 빠질 수 있음)
export function stopGame(keepCrowd = false) {
  endIntro(false);
  clearMatchChat(); // 💬 경기 중 말풍선 정리
  if (!keepCrowd) crowdLeave();
  if (game) game.destroy();
  world.crowd.setFirstPerson(false); // 관전 1인칭에서 숨긴 내 캐릭터 되돌리기
  setGame(null);
  setMatch(null);
  $('hint').textContent = '';
  $('stats').textContent = '';
  $('scoreboard').textContent = '';
  delete $('scoreboard').dataset.key;
  $('result').classList.add('hidden');
  resetScore();
}
