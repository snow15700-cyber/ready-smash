import { account, aiAch, aiRally, aiStart, annivEvent, myEquip } from '../account.js';
import { initAudio, playUI } from '../audio.js';
import { Game } from '../game.js';
import { AI_LOOK, AI_NAME, Match, PRO_DEFAULT } from '../match.js';
import { hud } from './hud.js';
import { show, stopGame } from './screen.js';
import { game, match, setGame, setMatch, world } from './state.js';
import { gotAch, runAchCheck } from './titles.js';
import { markStep } from './firstSteps.js';
import { npcDoneToast } from '../games/npc/done.js';

/* ───────── 혼자 하기 (AI 상대) ───────── */
const GUEST_BEST_KEY = 'smash-ai-best'; // 손님의 최고 랠리 기록 (이 브라우저에만)
const guestBest = () => { try { return +localStorage.getItem(GUEST_BEST_KEY) || 0; } catch { return 0; } };

export { AI_LOOK };

export let aiCoins = 0; // 이번 혼자 하기에서 받은 코인
export const clearAiCoins = () => { aiCoins = 0; };

export function startAI(opts = {}) {
  const pro = opts?.pro != null ? !!opts.pro : PRO_DEFAULT;
  initAudio();
  playUI('click');
  stopGame();
  aiCoins = 0;
  if (!pro) aiStart();
  markStep('kim'); // 🧭 처음 할 일
  show('hud');
  setGame(new Game(world, {
    mySide: 0,
    mode: 'ai',
    pro,
    names: ['나', AI_NAME],
    hud,
    // 김제빵 코스튬: 프라이팬 + 요리사 모자 + 김제빵 앞치마 (보기만)
    looks: [[myEquip()], [AI_LOOK]],
    // 최고 기록: 숙련자 연습은 세션 한정 0부터 (기본 기록 보호), 기본은 로그인 시 서버/손님은 브라우저 저장
    best: pro ? 0 : account.loggedIn ? account.player.best_rally : guestBest(),
    // 로그인한 사람의 최고 기록은 서버가 aiRally에서 정한다 (브라우저가 보낸 숫자를 그대로 믿지 않게)
    onBest: (r) => {
      if (!pro && !account.loggedIn) try { localStorage.setItem(GUEST_BEST_KEY, r); } catch {}
    },
    // 랠리가 끝날 때마다 친 횟수만큼 코인 (6번에 5코인, 서버가 계산 — 26·76). 숙련자 연습은 기록·코인 미반영
    onRally: pro ? null : async (hits) => {
      const g = game;
      // 김제빵의 첫 공을 못 받고 끝남 (업적 '첫 공 실수')
      if (hits <= 1 && account.loggedIn) aiAch({ aizero: 1 }).then(gotAch);
      const before = account.player?.best_rally || 0;
      const got = await aiRally(hits);
      if (hits >= 2) annivEvent('ai20', hits); // 🎂 도장판 '김제빵 랠리 20번' (aiRally가 서버에 랠리 시각을 남긴 뒤)
      if ((account.player?.best_rally || 0) > before) runAchCheck(); // 최고 기록 업적
      npcDoneToast(); // 🧭 김제빵 부탁을 다 했으면
      if (!got) return;
      aiCoins += got;
      if (game === g) { playUI('coin'); hud.stats(game.stats); }
    },
    send: {
      toss: (side, t, x, slot) => match.toss(side, t, x, slot),
      swing: (side, t, dir, isSwing, slot, stroke) => match.swing(side, t, dir, isSwing, slot, null, stroke),
    },
  }));
  setMatch(new Match({ mode: 'ai', pro, emit: (ev) => game.onEvent(ev), fxOf: (side, slot) => game?.fxOf(side, slot) || 'basic' }));
  hud.stats(game.stats);
  match.start(performance.now() / 1000);
}
