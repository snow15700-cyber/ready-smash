// 🏓 탁구 첫 화면 (docs/dev/pingpong-solo.md 6장). 뒤는 빵집에서 김제빵과 랠리하는 3D(main.js dressCam), 그 위에 글자와 단추. 모양은 styles/solo.css
//  광장의 '로비' 자리(curScreen 'lobby')를 그대로 씀 → 경기·챌린지가 끝나 show('lobby')를 부르면 여기로 돌아옴
import { account } from '../account.js';
import { initAudio, playUI } from '../audio.js';
import { LAST, SHOWN, STAGES } from '../games/kimch/brain.js';
import { openKim } from '../games/kimch/hook.js';
import { learned, prog, sync } from '../games/kimch/progress.js';
import { startAI } from '../ui/ai.js';
import { dressHooks, openDress } from '../ui/dress.js';
import gymLight from '../look/rooms/gym/light.webp';
import { duoCode, duoInvite, duoOn } from '../ui/duo.js';
import { soloQm } from '../ui/quickMatch.js';
import { rmBusy } from '../ui/randomMatch.js';
import { room } from '../ui/room.js';
import { meHooks, showLobby, showLogin } from '../ui/login.js';
import { arenaPreview } from '../ui/plaza.js';
import { closeWindow, curScreen } from '../ui/screen.js';
import { paintSoundBtns } from '../ui/soundBtn.js';
import { $, IS_MOBILE, esc, game, preview, world } from '../ui/state.js';
import { myEquip } from '../account.js';
import { SOLO } from './flag.js';

const MET = 'smash-solo-met'; // 이 기기에서 첫 수업을 한 번 띄웠나
const met = () => { try { return !!localStorage.getItem(MET); } catch { return true; } };
// 김제빵 챌린지가 부르는 쪽 (광장에서는 plaza.js kimHost). 여기선 물결 없이 바로
const host = { go: (start) => start(), rally: () => startAI() };
const plaza = () => { const a = new URLSearchParams(location.search).get('acct'); return `/${a ? `?acct=${encodeURIComponent(a)}` : ''}`; };

// 지금 가장 할 만한 것 하나
function next() {
  const p = prog(), n = p.stage + 1;
  if (!p.stage && !(p.lessons & 1)) return { t: '치는 법 배우기', s: '김제빵이 차근차근 알려 줘요', go: () => openKim(host, true) };
  if (n > SHOWN) return { t: '김제빵과 겨루기', s: p.stage >= LAST ? '모두 이겼어요' : '', go: () => openKim(host) }; // 9·10단계는 비밀이라 적지 않음
  return { t: `${n}단계 도전하기`, s: `이번 상대는 ${STAGES[n - 1].rank}`, go: () => openKim(host, { stage: n }) };
}

// 카톡·인스타 안 브라우저 → 바깥 브라우저로 (로그인이 남고 화면이 넓음). 되는 길이 있을 때만: 카톡 = 카톡이 주는 주소, 안드로이드 = intent (09시 share.js와 같음)
const UA = navigator.userAgent, IOS = /iP(hone|ad|od)/.test(UA);
const outside = /KAKAOTALK/i.test(UA) ? () => `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`
  : /Android/.test(UA) && /Instagram|FBAN|FBAV|Barcelona|NAVER\(|Line\/|DaumApps|; wv\)/i.test(UA) ? () => `intent://${location.href.replace(/^https?:\/\//, '').replace(/#.*/, '')}#Intent;scheme=https;action=android.intent.action.VIEW;end` : null;

let wait = null;
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// [빠른 매치] 단추: 평소 · 기다리는 사람이 있음 · 찾는 중(시간, 누르면 그만)
function paintQm() {
  const q = soloQm.state(), b = el.querySelector('.so-qm'), h = q.on ? `<b>상대 찾는 중 ${mmss(q.sec)}</b><small>누르면 그만 찾기</small>` : `<b>빠른 매치</b>${q.who ? `<small>${esc(q.who)}님이 기다려요</small>` : ''}`;
  if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; b.classList.toggle('on', q.on); }
}

let el = null, key = '', was = '';
// 손님으로 배운 수업을 방금 로그인한 계정으로 (코인은 서버가 처음 한 번만). 옮긴 뒤 손님 것은 지움
async function carry() {
  let g = null; try { g = JSON.parse(localStorage.getItem('smash-kimch:') || 'null'); } catch { /* 없음 */ }
  await sync();
  if (g?.lessons && account.loggedIn) {
    for (let k = 1; k <= 4; k++) if (g.lessons & (1 << (k - 1)) && !(prog().lessons & (1 << (k - 1)))) { const r = await learned(k); if (r.fail) return; }
    try { localStorage.setItem('smash-kimch:', JSON.stringify({ ...g, lessons: 0 })); } catch { /* 그대로 */ }
  }
  paint();
}

function build() {
  el = Object.assign(document.createElement('div'), { id: 'solo', hidden: true });
  el.innerHTML = `<div class="so-top">${outside ? `<button type="button" class="so-out" data-a="out">${IOS ? '사파리' : '크롬'}로 열기</button>` : ''}<div class="so-me"></div><button type="button" class="snd-btn"></button></div>
    <div class="so-main"><h1>준비하시고, <span>스매시!</span></h1><p class="so-sub"></p>
      <div class="so-acts"><button type="button" class="so-go" data-a="go"></button>
        <div class="so-two"><button type="button" class="so-rim so-qm" data-a="quick"></button><button type="button" class="so-rim" data-a="friend">친구와 하기</button></div><button type="button" class="so-rim" data-a="pick">단계와 연습 고르기</button>
        <div class="so-two"><button type="button" class="so-rim" data-a="closet">옷장 · 상점</button><button type="button" class="so-rim" data-a="gacha">뽑기<em></em></button></div></div>
      <div class="so-join"></div></div>
    <div class="so-foot"><a data-a="plaza">광장 구경 가기</a><span></span><a href="/privacy.html" target="_blank" rel="noopener">개인정보처리방침</a><a href="/terms.html" target="_blank" rel="noopener">이용약관</a></div>`;
  document.body.append(el);
  wait = Object.assign(document.createElement('div'), { id: 'so-wait', hidden: true, innerHTML: '<span></span><button type="button">그만 찾기</button>' }); // 김제빵과 치면서 기다리는 동안
  wait.lastChild.addEventListener('click', () => soloQm.stop());
  for (const t of ['pointerdown', 'mousedown', 'touchstart']) wait.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); // 눌러도 스윙이 안 되게
  document.body.append(wait);
  el.querySelector('[data-a=plaza]').href = plaza();
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    initAudio(); if (!['plaza', 'closet', 'gacha', 'quick'].includes(a)) playUI('click'); // 옷장·뽑기는 openDress가 소리를 냄
    if (a === 'out') { location.href = outside(); return; }
    if (a === 'quick') { if (soloQm.state().on) soloQm.stop(); else soloQm.start(); paintQm(); return; }
    if (a === 'friend') { if (rmBusy()) return; if (soloQm.state().on) soloQm.stop(); duoInvite(); return; }
    if (a === 'go') next().go(); else if (a === 'pick') openKim(host); else if (a === 'closet' || a === 'gacha') openDress(a); else if (a === 'login') showLogin(); else if (a === 'out') $('btn-logout').click();
  });
  const back = Object.assign(document.createElement('button'), { type: 'button', className: 'small ghost link-btn', textContent: '처음 화면으로' });
  back.addEventListener('click', () => { playUI('click'); showLobby(); });
  $('login').querySelector('.panel').append(back); // 로그인 화면에서 돌아오는 길
  dressHooks.needLogin = () => showLogin('로그인하거나 가입하면 옷장과 뽑기를 쓸 수 있어요');
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && curScreen === 'dress' && !/gacha-on|pz-gacha|myth-cut/.test(document.body.className)) closeWindow(); });
  meHooks.push(paint);
  paintSoundBtns(); setInterval(tick, 150); tick();
}
function paint() {
  const g = !account.loggedIn, n = next(), free = g ? 0 : account.shop?.free ?? 0;
  if (!g && was !== account.nick) { was = account.nick; carry(); } else if (g) was = '';
  const k = JSON.stringify([g, account.nick, account.player?.coins, n.t, n.s, free]);
  if (k === key) return; key = k;
  el.querySelector('.so-me').innerHTML = g ? '' : `<b>${esc(account.nick)}</b><span><i></i>${(account.player?.coins ?? 0).toLocaleString()}</span><button type="button" data-a="out">로그아웃</button>`;
  el.querySelector('.so-sub').textContent = IS_MOBILE ? '손가락 하나로 치는 탁구' : '마우스 하나로 치는 탁구';
  el.querySelector('.so-go').innerHTML = `<b>${n.t}</b>${n.s ? `<small>${esc(n.s)}</small>` : ''}`;
  el.querySelector('.so-two em').textContent = free ? `무료 ${free}회` : '';
  el.querySelector('.so-join').innerHTML = g ? '<p>가입하면 코인과 기록이 남아요</p><button type="button" data-a="login">로그인 · 가입하기</button>' : '';
}
function tick() {
  const q = game && !room && !rmBusy() && soloQm.state(), on = curScreen === 'lobby' && !game && !duoOn();
  wait.hidden = !q?.on; if (q?.on) wait.firstChild.textContent = `상대 찾는 중 ${mmss(q.sec)}`;
  if (on) { paint(); paintQm(); }
  if (on === !el.hidden) return;
  el.hidden = !on;
}

// main.js 매 프레임: 뒤에서 랠리하는 두 사람을 옆에서. 글자는 왼쪽(세로 화면은 아래)이라 사람은 그 반대쪽에
const V = { land: [[3.4, 1.7, 4.4], [-1.5, 0.85, 0.9]], port: [[3.6, 2.3, 5.6], [0.35, -0.1, 0.25]] };
export function soloCam() {
  const c = world.camera, [p, l] = innerWidth > innerHeight ? V.land : V.port;
  c.position.set(...p); c.lookAt(...l);
}
// 배경: 첫 화면은 늘 빵집. 랠리 연습은 내가 산 배경이 있으면 그것
//  옷장: 🏓 탁구 탭은 입어 보는 배경(기본 배경이면 빵집, 단 '배경' 칸에서는 체육관도 그대로 보여 줌) · 나머지 탭은 지금 있는 배경 그대로 (탭마다 배경을 새로 짓지 않게)
let bgNow = 'bg_bakery';
export function soloLook() {
  const e = myEquip();
  if (curScreen === 'dress' && !game && preview) {
    if (arenaPreview()) { bgNow = preview.look.bg || (preview.cat === 'bg' ? null : 'bg_bakery'); return { ...preview.look, bg: bgNow }; }
    return { ...e, bg: bgNow };
  }
  bgNow = (game && e.bg) || 'bg_bakery';
  return { ...e, bg: bgNow };
}

// main.js: 접속 화면을 누르고 들어옴. r = 자동 로그인 결과
export function enterSolo(r) {
  if (r !== 'ok') { account.guest = true; account.nick = ''; }
  if (r === 'error') { showLogin('서버에 연결하지 못해 자동 로그인을 못 했어요. 다시 로그인하거나 처음 화면으로 가 주세요'); return; }
  showLobby();
  setTimeout(() => { new Image().src = gymLight; }, 2500); // 경기 기본 배경(체육관)의 그늘 그림을 미리
  import('../games/kimch/run.js').catch(() => {}); // 누르면 바로 시작하게 미리 받기
  const code = duoCode(); // 친구 초대 링크로 옴 → 바로 그 방 (첫 수업은 다음에)
  if (code) { duoInvite(code); return; }
  if (r === 'ok' || met() || prog().lessons || prog().stage) return;
  try { localStorage.setItem(MET, '1'); } catch { /* 저장 못 하면 다음에도 */ }
  openKim(host, true); // 처음 온 사람은 바로 첫 수업
}
if (SOLO) build();
