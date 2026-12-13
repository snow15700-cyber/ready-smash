// 🎬 촬영 모드 (개발용, `npm run dev`에서만 — 배포 파일에는 안 들어감) — docs/dev/xmas.md 9장 움직이는 카드
// 주소 ?film=smash → 로그인한 뒤 광장에서 저절로 혼자 하기를 시작하고, 내 쪽은 자동으로 늘 PERFECT로 친다.
//  · 랠리가 chanceAt(기본 7)을 넘으면 김제빵이 약한 공(찬스볼)을 줌 → 내가 스매시 → 그다음 공은 일부러 놓쳐 랠리 끝(&snowfx=1이면 득점 연출)
//  · 연출 고르기: &smashfx=fire|bolt|comic (smashLook.js) · 배경은 그 계정이 장착한 것(로컬 서버면 아래 equipBg로 바꿈)
//  · 녹화는 Playwright page.clock으로 시계를 멈추고 1/30초씩 넘기며 한 장씩 찍음(scripts 밖, 작업용 스크립트)
//  · 조절: window.__film = { auto, chanceAt, missAfterSmash, done }
import { game, world } from '../ui/state.js';
import { AI } from '../match.js';
import { account, buyItem, equipItem, testCoins } from '../account.js';
import { startAI } from '../ui/ai.js';

const Q = new URLSearchParams(location.search);
const AI0 = { ...AI };
const film = (window.__film = { auto: true, chanceAt: +(Q.get('chanceAt') || 7), missAfterSmash: true, smashed: false, done: false, state: 'wait' });

// 로컬 가짜 서버: 배경 아이템을 사서 장착 (?filmbg=bg_snow)
async function equipBg(id) {
  if (!id || !account.loggedIn || account.player?.equip?.bg === id) return;
  await testCoins(99999);
  if (!(account.player?.owned || []).includes(id)) await buyItem(id, 'coins');
  await equipItem('bg', id);
}
film.equipBg = equipBg;

function stroke(g, t) {
  // 위로 밀면서 누르기 = 스윙(블록 아님), 좌우 움직임 없음 = 가운데
  const x = innerWidth / 2, y = innerHeight * 0.6;
  g.mouse.hist.push({ t: t - 0.05, x, y: y + 40 }, { t: t + 0.03, x, y: y - 40 });
  g.click(t, x, y);
}

// 글자 숨기기(12/13 사용자 확정): 점수판·안내 글·판정 글자·업적 알림·김제빵 이름표 — 3D 화면만. &filmui=1이면 그대로
const HIDE_UI = Q.get('filmui') !== '1';
if (HIDE_UI) {
  const st = document.createElement('style');
  st.textContent = '#hud, #toast, #ach-pop, #crash, .howto-pop { visibility: hidden !important; }';
  document.head.appendChild(st);
}

function tick() {
  requestAnimationFrame(tick);
  const g = game;
  if (g && HIDE_UI) world.team[1][0].setTag(null);
  if (!film.auto || !g || g.paused || g.spectator) return;
  const now = performance.now() / 1000 + g.offset;
  const who = g.order?.[g.turn];
  const rally = g.net?.rally || 0;
  // 김제빵: 랠리가 chanceAt을 넘으면 찬스볼(BAD)만, 그 전엔 깔끔하게
  if (!film.smashed && rally >= film.chanceAt) Object.assign(AI, { perfect: 0, good: 0, block: 0, bad: 1 });
  else Object.assign(AI, AI0, { bad: 0, block: 0 });
  if (g.net?.incoming === 'smash' || g.smash) film.smashed = true;
  if (g.pendingHit) return;
  if (g.phase === 'serve' && who && g.isMe(who.side, who.slot)) {
    if (film.done) return;
    film.state = 'serve';
    g.click(now, innerWidth / 2, innerHeight * 0.6);
    return;
  }
  const ex = g.expect;
  if (!ex || !g.isMe(ex.side, ex.slot) || ex.whiffed || now < ex.t) return;
  if (film.smashed && film.missAfterSmash) { film.done = true; film.state = 'miss'; return; } // 스매시 뒤엔 일부러 놓침 → 랠리 끝
  film.state = g.net?.incoming === 'chance' ? 'smash' : 'hit';
  stroke(g, ex.t);
}

// 광장이 보이면 한 번 시작
const go = setInterval(async () => {
  const lobby = document.getElementById('lobby');
  if (!lobby || lobby.classList.contains('hidden') || !account.loggedIn) return;
  clearInterval(go);
  await equipBg(Q.get('filmbg'));
  document.querySelectorAll('.howto-pop').forEach((e) => e.classList.add('hidden'));
  startAI();
  requestAnimationFrame(tick);
  film.state = 'started';
}, 300);
