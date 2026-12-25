import { account, bannedText, changePin, checkGuestNick, claimDaily, cleanNick, fmtRecCode, getMyRanks, lastNick, login, logout, logoutAll, playAsGuest, recover, recoverCode, recoverInfo, signup, store, takeSessionLost, validPin } from '../account.js';
import { initAudio, playUI } from '../audio.js';
import { hud } from './hud.js';
import { show } from './screen.js';
import { $, esc, HOWTO_KEY, QUIET_M } from './state.js';
import { runAchCheck } from './titles.js';
import { renderMissions } from './missions.js';
import { renderFreeGacha } from './freeGacha.js';
import { openRank } from './rank.js';
import { addon, plazaApi } from './plazaAddons.js';
import { PARKING } from '../campusLayout.js';
import { CM_COURSE_NAME } from '../games/commute/rules.js';
import { iconize } from '../emojiIcons.js';
import { markStep, renderFirstSteps, startFirstSteps } from './firstSteps.js';
import { peekUnseen } from '../gachaUnseen.js'; // 🎁 못 본 뽑기 결과
import { teaserCard } from '../xmas/teaserTime.js'; // 🎄 연말 예고 카드 (docs/dev/xmas.md 7장)
import { newsCard, newsDue, openNews } from '../xmas/news.js'; // ❄️ 겨울 맞이 대단장 창 (docs/dev/xmas.md 9장)
import { news2Card, news2Due, openNews2 } from './news2.js'; // ❄️ 겨울 맞이 대단장 2 (9-2장)
import { countUp } from '../util.js';

/* ───────── 로그인 (PIN 계정 / 손님) ───────── */
const LOGIN_MSG = {
  error: '서버에 연결하지 못했어요. 잠시 뒤 다시 해 보세요',
  taken: '방금 누가 이 닉네임으로 가입했어요. 다른 닉네임을 써 주세요',
  bad_nick: '이 닉네임은 쓸 수 없어요. 1~10글자로, 나쁜 말 없이 해 주세요',
  bad_pin: 'PIN은 숫자 4자리로 해 주세요',
  wrong_pin: '현재 PIN이 틀렸어요',
  need_old_pin: '현재 PIN을 입력해 주세요. PIN을 바꾸려면 현재 PIN이 필요해요',
};
// E-09: 로그인이 풀렸을 때 안내 (서버는 30일 지남·다른 기기에서 모두 로그아웃·PIN 바꿈을 구분해 주지 않아 다 아우름)
const SESSION_LOST_MSG = '로그인이 풀렸어요 (30일이 지났거나, 다른 기기에서 로그아웃·PIN 바꾸기를 했어요). 닉네임·PIN으로 다시 로그인하면 기록이 그대로 돌아와요';
const waitText = (sec) => (sec >= 60 ? `${Math.ceil(sec / 60)}분` : `${sec}초`);
let busy = false;

// 🏆 광장 오른쪽 위 내 순위 3칸 (탁구 총 승리 · 낚시 이번 주 · 09시 제일 높은 순위 맵)
const CM_SHORT = { morning: '출근길', evening: '퇴근길', night: '소풍길', gaiden: '네온' };
let myRanksAt = 0, myRanksNick = '', myRanksReq = 0;
function renderMyStats() {
  const el = $('me-stats');
  if (!account.player) {
    el.innerHTML = '<span class="guest">손님은 전적·코인이 저장되지 않아요</span>';
    return;
  }
  const r = account.myRanks;
  const ppVal = r?.pingpong ? `${r.pingpong.rank}위` : '-';
  const fishVal = r?.fish ? `${r.fish.rank}위` : '-';
  const cm = r?.commute;
  const cmLabel = cm ? `🚗 ${CM_SHORT[cm.course] || '09시'}` : '🚗 09시';
  const cmVal = cm ? `${cm.rank}위` : '-';
  const cmTip = cm
    ? `09시 ${CM_COURSE_NAME[cm.course] || ''} ${cm.kind === 'fame' ? '명예의 전당' : 'TOP 10'} 순위 (눌러서 보기)`
    : '09시 순위 (눌러서 명예의 전당 보기)';
  el.innerHTML =
    `<span class="me-stat" role="button" tabindex="0" data-rank="wins" title="탁구 총 승리 순위 (눌러서 명예의 전당 보기)">🏓 탁구<b>${ppVal}</b></span>`
    + `<span class="me-stat" role="button" tabindex="0" data-rank="fish" title="낚시 이번 주 순위 (눌러서 명예의 전당 보기)">🐟 이번주<b>${fishVal}</b></span>`
    + `<span class="me-stat" role="button" tabindex="0" data-rank="cm" title="${esc(cmTip)}">${esc(cmLabel)}<b>${cmVal}</b></span>`;
}
function refreshMyRanks(force = false) {
  if (!account.loggedIn) { myRanksAt = 0; myRanksNick = ''; return; }
  const now = Date.now();
  if (!force && account.myRanks && myRanksNick === account.nick && now - myRanksAt < 1500) return;
  myRanksAt = now;
  myRanksNick = account.nick;
  const req = ++myRanksReq;
  getMyRanks().then((r) => {
    if (req !== myRanksReq || !account.loggedIn || !r) return;
    renderMyStats();
  });
}
function openMyStatRank(el) {
  const kind = el?.dataset?.rank;
  if (!kind) return;
  playUI('click');
  if (kind === 'wins') openRank('wins');
  else if (kind === 'fish') openRank('fish', { fishKind: 'week' });
  else if (kind === 'cm') {
    const cm = account.myRanks?.commute;
    openRank('cm', { cmCourse: cm?.course || 'morning', cmKind: cm?.kind || 'fame' });
  }
}
$('me-stats').addEventListener('click', (e) => {
  openMyStatRank(e.target.closest('.me-stat'));
});
$('me-stats').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('.me-stat');
  if (!el) return;
  e.preventDefault();
  openMyStatRank(el);
});

export const meHooks = []; // renderMe 끝에 같이 그릴 것 (🎂 도장판 줄 ui/anniv.js — 서로 불러오지 않게)
let lastMeCoins = null, lastMeNick = '';
export function renderMe() {
  $('me-name').innerHTML = account.guest
    ? `${esc(account.nick)}<small>손님</small>`
    : `${esc(account.nick)}<small>님</small>`;
  $('btn-pin').classList.toggle('hidden', account.guest);
  $('btn-rec').classList.toggle('hidden', account.guest);
  renderFirstSteps(); // 🧭 처음 할 일 카드 (새로 가입한 회원만)
  const meCoins = $('me-coins');
  meCoins.classList.toggle('hidden', account.guest);
  if (!account.guest) {
    const coins = account.player?.coins ?? 0, nick = account.nick || '';
    let numEl = meCoins.querySelector('.coin-num');
    if (!numEl) {
      meCoins.innerHTML = '<i class="coin-dot"></i><span class="coin-num"></span>';
      numEl = meCoins.querySelector('.coin-num');
    }
    if (lastMeNick === nick && lastMeCoins != null && lastMeCoins !== coins) countUp(numEl, lastMeCoins, coins);
    else numEl.textContent = coins.toLocaleString();
    lastMeCoins = coins; lastMeNick = nick;
  } else { lastMeCoins = null; lastMeNick = ''; }
  $('btn-logout').textContent = account.guest ? '로그인' : '로그아웃';
  $('btn-logout-all').classList.toggle('hidden', account.guest);
  renderMyStats();
  refreshMyRanks();
  $('me-menu').classList.add('hidden');
  renderMissions();
  renderFreeGacha();
  for (const f of meHooks) f();
}

// 로비: ⚙️ 내 계정 메뉴 (PIN 바꾸기·박자 맞추기·로그아웃), 📖 튜토리얼 창
$('btn-me-menu').addEventListener('click', (e) => {
  e.stopPropagation();
  playUI('click');
  $('me-menu').classList.toggle('hidden');
});
document.addEventListener('click', (e) => {
  if (!$('me-menu').contains(e.target)) $('me-menu').classList.add('hidden');
});
// 🎵 박자 맞추기 (낚시 리듬의 소리 보정, docs/dev/fishing.md 18장) — 손님도 됨(이 기기에만 저장). 낚시 코드는 누를 때 불러옴
$('btn-sync').addEventListener('click', () => {
  playUI('click');
  $('me-menu').classList.add('hidden');
  import('../games/fishing/syncCal.js').then((m) => m.openSyncCal());
});
let tutMod = null, tutLoad = null;
// 튜토리얼 창(#howto)은 광장(#lobby) 안에 있어서, 로그인 화면에선(광장이 숨어 있음) 안 보임
//  → 그때만 잠깐 body로 꺼내 로그인 화면 위에 띄우고(login.css body > #howto), 닫으면 제자리로 (E-07)
let howtoHome = null;
function liftHowto() {
  const box = $('howto');
  if ($('login').classList.contains('hidden') || box.parentNode === document.body) return;
  howtoHome = document.createComment('howto');
  box.replaceWith(howtoHome);
  document.body.appendChild(box);
}
function returnHowto() {
  if (!howtoHome) return;
  howtoHome.replaceWith($('howto'));
  howtoHome = null;
}
export function openTutorial(tab = 0) {
  liftHowto();
  $('howto').classList.remove('hidden');
  if (tutMod) { tutMod.showTutorialTab(tab); return; }
  (tutLoad ||= import('./tutorial.js').then((m) => (tutMod = m)).catch((e) => { tutLoad = null; console.warn('[tutorial]', e); }))
    .then((m) => m?.showTutorialTab(tab));
}
$('btn-howto').addEventListener('click', () => { playUI('click'); openTutorial(0); }); // 📖 튜토리얼 (ui/tutorial.js)
$('btn-login-guide').addEventListener('click', () => { initAudio(); playUI('click'); openTutorial(0); }); // 로그인 화면 '처음 오셨나요? 1분 가이드' (E-07)
const closeHowto = () => {
  $('howto').classList.add('hidden');
  returnHowto();
  markStep('tut');
  try { localStorage.setItem(HOWTO_KEY, '1'); } catch { /* 무시 */ }
};
$('btn-howto-close').addEventListener('click', () => { playUI('click'); closeHowto(); });
$('howto').addEventListener('click', (e) => { if (e.target === $('howto')) closeHowto(); });

// 업데이트 내역 창 (src/updates.js). 아직 못 본 최신 업데이트가 있으면 아이콘에 N 표시 + 광장이 보일 때 한 번 저절로 (autoUpdates, design.md 5장)
const UPD_KEY = 'smash-updates-seen'; // 본 업데이트 id
let updMod = null, updLoad = null, updRendered = false;
const loadUpdates = () => (updMod ? Promise.resolve(updMod) : (updLoad ||= import('../updates.js').then((m) => (updMod = m)).catch((e) => { updLoad = null; throw e; })));
// 처음 해 보는 사람(이 브라우저에서 튜토리얼·업데이트 둘 다 본 적 없음)은 업데이트 창을 저절로 안 띄우고 N 표시도 없음 (xmas.md 9장 0번, 12/13)
//  → 처음 확인할 때 지금 최신 업데이트를 '본 것'으로 조용히 적어 둠. 다음 새 업데이트부터는 보통 사람처럼 뜸
let updFresh = false;
try { updFresh = !localStorage.getItem(UPD_KEY) && !localStorage.getItem(HOWTO_KEY); } catch { /* 무시 */ }
const FRESH = updFresh; // 처음 해 보는 사람 (❄️ 대단장 창도 안 띄움)
export function updSeen(latest = updMod?.LATEST_UPDATE) {
  if (!latest) return true;
  try {
    if (updFresh) { localStorage.setItem(UPD_KEY, latest); updFresh = false; return true; }
    return localStorage.getItem(UPD_KEY) === latest;
  } catch { return true; }
}
export function refreshUpdDot() {
  loadUpdates().then((m) => { $('upd-dot').classList.toggle('hidden', updSeen(m.LATEST_UPDATE)); }).catch(() => {});
}
// 📦 맨 위 이사 카드 (commute.md 7장 ③): 옛 09시로 가서(같은 탭) '코인과 데이터 싸들고 이사하기' · 주차장 바로 가기
//  · ?smash=<이 주소> → 옛 사이트가 이사 링크를 이 주소로 보냄(옛 사이트 move-out.js가 탁구 주소인지 확인) — test 미리보기에서도 돌아옴
const UNTIL09_OLD = 'https://until09-5zhx.vercel.app/';
const MOVE_CARD = `
  <section class="upd-move">
    <b>📦 옛 '09시까지 출근하세요' 데이터 옮기기</b>
    <p>09시 게임이 광장 🚗 주차장으로 이사 왔어요! 옛 09시에서 모은 <b>크레딧(→ 탁구 코인)·차·반려동물·기록</b>을 탁구 계정으로 옮길 수 있어요.</p>
    <p class="upd-move-how">옛 09시에 들어가서 <b>'📦 코인과 데이터 싸들고 이사하기'</b>를 누르면 이 광장으로 돌아와요.</p>
    <div class="upd-move-btns">
      <button type="button" data-cm="old">📦 옛 09시에서 이사하기</button>
      <button type="button" data-cm="park">🚗 주차장 바로 가기</button>
    </div>
  </section>`;
function renderUpdates(m) {
  if (updRendered) return;
  updRendered = true;
  $('upd-list').innerHTML = iconize(news2Card() + newsCard() + teaserCard() + MOVE_CARD + m.UPDATES.map((u, i) => `
  <section class="upd-day${i === 0 ? ' open' : ''}">
    <button type="button" class="upd-head" aria-expanded="${i === 0}"><span class="upd-date">${u.date}</span>${i === 0 ? '<span class="upd-new">NEW</span>' : ''}${u.tag ? `<span class="upd-tag">${u.tag}</span>` : ''}<span class="upd-arrow">▾</span></button>
    <div class="upd-body">
    <ul class="upd-big">${u.big.map(([ico, t, d]) => `<li><i>${ico}</i><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ul>
    ${u.small.length ? `<details><summary>자잘한 변경·고침 ${u.small.length}개</summary><ul>${u.small.map((t) => `<li>${t}</li>`).join('')}</ul></details>` : ''}
    </div>
  </section>`).join('')); // 이모지 → 선 아이콘 (emojiIcons.js)
}
// 날짜별 접기·펴기 (12/13 사용자 요청, 09시 '업데이트 소식'처럼): 처음엔 맨 위(최신)만 펼침 · 하나를 펴면 나머지는 접힘 · 다시 누르면 접힘
function toggleUpdDay(sec) {
  const open = !sec.classList.contains('open');
  for (const d of $('upd-list').querySelectorAll('.upd-day.open')) { d.classList.remove('open'); d.querySelector('.upd-head').setAttribute('aria-expanded', 'false'); }
  if (open) { sec.classList.add('open'); sec.querySelector('.upd-head').setAttribute('aria-expanded', 'true'); sec.scrollIntoView({ block: 'nearest' }); }
  syncUpdProg();
}
$('upd-list').addEventListener('click', (e) => {
  const nw = e.target.closest('[data-news]');
  if (nw) { playUI('click'); closeUpdates(); (nw.dataset.news === '2' ? openNews2 : openNews)(); return; } // ❄️ 대단장 다시 보기
  const head = e.target.closest('.upd-head');
  if (head) { playUI('click'); toggleUpdDay(head.parentElement); return; }
  const b = e.target.closest('[data-cm]');
  if (!b) return;
  playUI('click');
  if (b.dataset.cm === 'old') { location.href = UNTIL09_OLD + '?smash=' + encodeURIComponent(location.origin); return; }
  closeUpdates();
  if (plazaApi.walkNear) plazaApi.walkNear(PARKING.gate, () => hud.toast('🚗 주차 빌딩에 도착! 건물을 누르면 출근길로 출발해요', 3200));
});
let updProgBar = null, updProgRaf = 0;
function syncUpdProg() {
  if (!updProgBar) return;
  const box = $('upd-list');
  const max = Math.max(0, box.scrollHeight - box.clientHeight);
  updProgBar.style.transform = `scaleX(${max > 1 ? Math.min(1, Math.max(0, box.scrollTop / max)).toFixed(3) : 0})`;
}
function ensureUpdProg() {
  if (updProgBar) return;
  const box = $('upd-list');
  const wrap = document.createElement('div');
  wrap.className = 'upd-prog';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = '<i></i>';
  box.before(wrap);
  updProgBar = wrap.firstElementChild;
  box.addEventListener('scroll', () => {
    if (updProgRaf) return;
    updProgRaf = requestAnimationFrame(() => { updProgRaf = 0; syncUpdProg(); });
  }, { passive: true });
}
$('btn-updates').addEventListener('click', async () => {
  playUI('click');
  ensureUpdProg();
  $('upd-list').scrollTop = 0;
  syncUpdProg();
  $('updates').classList.remove('hidden');
  $('upd-dot').classList.add('hidden');
  if (!updMod && !updRendered) $('upd-list').innerHTML = '<p class="note">불러오는 중…</p>';
  try {
    const m = await loadUpdates();
    renderUpdates(m);
    syncUpdProg();
    try { localStorage.setItem(UPD_KEY, m.LATEST_UPDATE); } catch { /* 무시 */ }
  } catch {
    if (!updRendered) $('upd-list').innerHTML = '<p class="note">업데이트 내역을 불러오지 못했어요. 다시 열어 주세요</p>';
  }
});
// 새 업데이트를 아직 안 봤으면 광장이 보이고 잠깐 뒤 한 번 저절로 (plaza.js 매 프레임) — 다른 창(치는 방법·이사 창)이 닫힌 뒤, 이사 링크를 들고 온 탭은 이사가 먼저
let updAutoDone = false, updAutoAt = 0;
export const updAutoIsDone = () => updAutoDone; // 🎂 도장판 첫 안내 창이 업데이트 창 뒤에 뜨게 (ui/anniv.js)
export function autoUpdates() {
  if (updAutoDone) return;
  if ($('lobby').classList.contains('hidden') || document.querySelector('.howto-pop:not(.hidden)')) { updAutoAt = 0; return; } // 로그인한 뒤 광장(로비)에서만
  if (!updMod) { loadUpdates().catch(() => {}); return; }
  const news = news2Due(FRESH) ? openNews2 : newsDue(FRESH) ? openNews : null; // ❄️ 아직 안 봤으면 업데이트 창 대신 대단장 창 (N 표시는 남음) · 둘 다 안 봤으면 2탄만
  if (!news && updSeen(updMod.LATEST_UPDATE)) { updAutoDone = true; return; }
  let moving = false;
  try { moving = !!sessionStorage.getItem('smash-cm-move'); } catch { /* 무시 */ }
  const now = performance.now();
  if (moving) { updAutoDone = true; return; } // 이사 링크를 들고 온 탭: 이사 창이 먼저 — 이번엔 안 띄움(N 표시는 남음)
  if (!updAutoAt) { updAutoAt = now; return; }
  if (now - updAutoAt < 1200) return;
  updAutoDone = true;
  if (news) { news(); return; }
  $('btn-updates').click();
}
const closeUpdates = () => $('updates').classList.add('hidden');
$('btn-updates-close').addEventListener('click', () => { playUI('click'); closeUpdates(); });
$('updates').addEventListener('click', (e) => { if (e.target === $('updates')) closeUpdates(); });
export const showLobby = () => show('lobby');

// 로그인하면 하루 첫 접속 코인 받기 (한국 시간으로 하루 한 번)
export async function checkDaily(nudge = true) {
  runAchCheck(2600);
  if (nudge) recNudge();
  // 🎁 지난번 뽑기를 끝까지 못 봤으면(오류·새로고침) 알려 줌 — 꾸미기를 열면 뽑기 탭에 그 결과가 나온다 (ui/dress.js)
  if (peekUnseen()) setTimeout(() => { if (peekUnseen()) hud.toast('🎁 끝까지 못 본 뽑기 결과가 있어요 · 꾸미기를 열면 보여요', 4200); }, 4500);
  const got = await claimDaily();
  if (!got) return;
  if (!$('lobby').classList.contains('hidden')) renderMe();
  setTimeout(() => { playUI('coin'); hud.toast(`🎁 오늘 첫 접속! +${got} 코인`, 2600); }, 1200);
}

export function showLogin(msg = '') {
  if (takeSessionLost() && !msg) msg = SESSION_LOST_MSG; // E-09: 자동 로그인 때 열쇠가 풀렸으면 (main.js는 빈 문구로 부름)
  $('login-form').classList.remove('hidden');
  $('signup-form').classList.add('hidden');
  $('forgot-form').classList.add('hidden');
  $('login-nick').value = $('login-nick').value || lastNick();
  $('login-pin').value = '';
  $('login-msg').textContent = msg;
  show('login');
  if (!QUIET_M) ($('login-nick').value ? $('login-pin') : $('login-nick')).focus(); // 📱 휴대폰은 키보드가 바로 올라와 화면을 가리지 않게
}

async function doLogin() {
  if (busy) return;
  initAudio();
  playUI('click');
  const nick = cleanNick($('login-nick').value);
  const pin = $('login-pin').value;
  const msg = $('login-msg');
  if (!nick) { msg.textContent = '닉네임을 입력해 주세요'; $('login-nick').focus(); return; }
  if (!validPin(pin)) { msg.textContent = 'PIN은 숫자 4자리예요'; $('login-pin').focus(); return; }
  busy = true;
  msg.textContent = '확인 중…';
  const r = await login(nick, pin);
  busy = false;
  if (r.status === 'ok') { msg.textContent = ''; showLobby(); hud.toast(`어서 와요, ${account.nick}님!`); checkDaily(); addon('home')?.startIfDue?.(); return; }
  if (r.status === 'no_user') {
    msg.textContent = '';
    $('signup-nick').textContent = `'${nick}'`;
    $('signup-pin').value = '';
    $('signup-msg').textContent = '';
    $('login-form').classList.add('hidden');
    $('signup-form').classList.remove('hidden');
    $('signup-pin').focus();
    return;
  }
  $('login-pin').value = '';
  if (r.status === 'wrong_pin') msg.textContent = `PIN이 틀렸어요 (${r.left}번 더 틀리면 5분 동안 잠겨요)`;
  else if (r.status === 'locked') msg.textContent = `PIN을 5번 틀려서 잠겼어요. ${waitText(r.wait)} 뒤에 다시 해 주세요 (PIN을 잊었다면 아래 'PIN을 잊었어요')`;
  else if (r.status === 'banned') msg.textContent = bannedText(r); // 95 ⛔
  else msg.textContent = LOGIN_MSG[r.status] || LOGIN_MSG.error;
  $('login-pin').focus();
}

async function doSignup() {
  if (busy) return;
  playUI('click');
  const msg = $('signup-msg');
  if ($('signup-pin').value !== $('login-pin').value) {
    msg.textContent = '처음 입력한 PIN과 달라요. 다시 입력해 주세요';
    $('signup-pin').value = '';
    $('signup-pin').focus();
    return;
  }
  busy = true;
  msg.textContent = '가입 중…';
  const pin = $('login-pin').value;
  const r = await signup($('login-nick').value, pin);
  if (r.status === 'ok') {
    // 🔑 가입 직후 복구 코드 바로 보여 주기 (N-04). 못 만들면 그냥 광장 — 다음 접속 때 한 번 안내
    msg.textContent = '복구 코드 만드는 중…';
    const rc = await recoverCode(pin);
    busy = false;
    msg.textContent = '';
    hud.toast(`가입 완료! 반가워요, ${account.nick}님`, 2400);
    startFirstSteps(); // 🧭 처음 할 일 카드 (E-07)
    if (rc.status === 'ok') { showRecCode(rc.code, 'signup'); checkDaily(false); }
    else { showLobby(); checkDaily(); }
    return;
  }
  busy = false;
  msg.textContent = LOGIN_MSG[r.status] || LOGIN_MSG.error;
}

async function doGuest() {
  if (busy) return;
  initAudio();
  playUI('click');
  const nick = cleanNick($('login-nick').value), msg = $('login-msg');
  if (!nick) { msg.textContent = '손님도 닉네임은 입력해 주세요'; $('login-nick').focus(); return; }
  // 👤 손님 닉네임 검사 (N-01): 금칙어 · 회원 닉네임 사칭 막기 (서버 87, 못 물어보면 금칙어만)
  busy = true;
  msg.textContent = '확인 중…';
  const st = await checkGuestNick(nick);
  busy = false;
  if (st !== 'ok') {
    msg.textContent = st === 'taken' ? `'${nick}'은(는) 이미 회원이 쓰는 닉네임이에요. 내 계정이면 PIN을 넣고 로그인해 주세요` : '이 닉네임은 쓸 수 없어요. 다른 닉네임을 써 주세요';
    $('login-nick').focus();
    return;
  }
  msg.textContent = '';
  playAsGuest(nick);
  showLobby();
}

async function doChangePin() {
  if (busy) return;
  playUI('click');
  const old = $('pin-old').value, a = $('pin-new').value, b = $('pin-new2').value, msg = $('pin-msg');
  if (!validPin(old)) { msg.textContent = '현재 PIN을 입력해 주세요'; $('pin-old').focus(); return; }
  if (!validPin(a)) { msg.textContent = 'PIN은 숫자 4자리예요'; $('pin-new').focus(); return; }
  if (a !== b) { msg.textContent = '두 번 입력한 PIN이 달라요'; $('pin-new2').value = ''; $('pin-new2').focus(); return; }
  busy = true;
  msg.textContent = '바꾸는 중…';
  const r = await changePin(a, old);
  busy = false;
  if (r.status === 'ok') { showLobby(); hud.toast('PIN을 바꿨어요'); return; }
  if (r.status === 'no_session') { showLogin(SESSION_LOST_MSG); return; }
  if (r.status === 'wrong_pin') { msg.textContent = '현재 PIN이 틀렸어요'; $('pin-old').value = ''; $('pin-old').focus(); return; }
  msg.textContent = LOGIN_MSG[r.status] || LOGIN_MSG.error;
}

const onlyDigits = (e) => { e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 4); };
for (const id of ['login-pin', 'signup-pin', 'pin-old', 'pin-new', 'pin-new2']) $(id).addEventListener('input', onlyDigits);
$('btn-login').addEventListener('click', doLogin);
$('login-nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('login-pin').focus(); });
$('login-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
$('btn-signup').addEventListener('click', doSignup);
$('signup-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') doSignup(); });
$('btn-signup-cancel').addEventListener('click', () => { playUI('click'); showLogin(); });
$('btn-guest').addEventListener('click', doGuest);
$('btn-logout').addEventListener('click', async () => {
  playUI('click');
  if (!account.guest) { await logout(); showLogin('로그아웃했어요'); }
  else showLogin();
});
// 📵 모든 기기에서 로그아웃 (S-07): ⚙️ 메뉴 맨 아래, 로그아웃 바로 밑. index.html을 안 건드리려고 여기서 만든다
const logoutAllBtn = document.createElement('button');
logoutAllBtn.id = 'btn-logout-all';
logoutAllBtn.className = 'small hidden';
logoutAllBtn.textContent = '📵 모든 기기에서 로그아웃';
$('btn-logout').after(logoutAllBtn);
logoutAllBtn.addEventListener('click', async () => {
  if (busy || account.guest) return;
  playUI('click');
  $('me-menu').classList.add('hidden');
  if (!confirm('다른 휴대폰·컴퓨터에 켜져 있는 로그인까지 모두 풀려요. 이 기기도 로그아웃돼요. 할까요?')) return;
  busy = true;
  const r = await logoutAll();
  busy = false;
  if (r.status === 'ok' || r.status === 'no_session') { showLogin('모든 기기에서 로그아웃했어요'); return; }
  hud.toast(LOGIN_MSG.error, 2600); // 서버 연결 실패: 다른 기기가 안 풀렸을 수 있어 이 기기도 그대로
});
$('btn-pin').addEventListener('click', () => {
  playUI('click');
  $('pin-old').value = '';
  $('pin-new').value = '';
  $('pin-new2').value = '';
  $('pin-msg').textContent = '';
  pinPanel('pin');
  $('pin-old').focus();
});
$('btn-pin-go').addEventListener('click', doChangePin);
$('pin-old').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('pin-new').focus(); });
$('pin-new').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('pin-new2').focus(); });
$('pin-new2').addEventListener('keydown', (e) => { if (e.key === 'Enter') doChangePin(); });
$('btn-pin-cancel').addEventListener('click', () => { playUI('click'); showLobby(); });

/* ───────── 🔑 복구 코드 · PIN을 잊었어요 (서버 89·95, HANDOVER N-04·L-19, docs/dev/accounts.md 1-1) ───────── */
// 복구 코드 칸: 영어·숫자만, 대문자, 4글자 뒤 '-' (붙여 넣어도 정리됨)
$('forgot-code').addEventListener('input', (e) => {
  const v = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 8);
  e.target.value = v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4)}` : v;
});
for (const id of ['forgot-pin', 'forgot-pin2', 'rec-pin']) $(id).addEventListener('input', onlyDigits);

function showForgot() {
  playUI('click');
  $('login-form').classList.add('hidden');
  $('signup-form').classList.add('hidden');
  $('forgot-form').classList.remove('hidden');
  $('forgot-nick').value = cleanNick($('login-nick').value) || lastNick();
  for (const id of ['forgot-code', 'forgot-pin', 'forgot-pin2']) $(id).value = '';
  $('forgot-msg').textContent = '';
  ($('forgot-nick').value ? $('forgot-code') : $('forgot-nick')).focus();
}
async function doForgot() {
  if (busy) return;
  initAudio();
  playUI('click');
  const nick = cleanNick($('forgot-nick').value), code = $('forgot-code').value.replace(/[^0-9A-Z]/g, '');
  const a = $('forgot-pin').value, b = $('forgot-pin2').value, msg = $('forgot-msg');
  if (!nick) { msg.textContent = '닉네임을 입력해 주세요'; $('forgot-nick').focus(); return; }
  if (code.length !== 8) { msg.textContent = '복구 코드 8글자를 입력해 주세요'; $('forgot-code').focus(); return; }
  if (!validPin(a)) { msg.textContent = '새 PIN은 숫자 4자리예요'; $('forgot-pin').focus(); return; }
  if (a !== b) { msg.textContent = '두 번 입력한 PIN이 달라요'; $('forgot-pin2').value = ''; $('forgot-pin2').focus(); return; }
  busy = true;
  msg.textContent = '확인 중…';
  const r = await recover(nick, code, a);
  busy = false;
  if (r.status === 'ok') {
    msg.textContent = '';
    $('login-nick').value = account.nick;
    hud.toast('PIN을 새로 정했어요! 다른 기기의 로그인은 모두 풀렸어요', 3200);
    showRecCode(r.code, 'reset');
    checkDaily(false);
    return;
  }
  if (r.status === 'wrong_code') { msg.textContent = `복구 코드가 틀렸어요 (${r.left}번 더 틀리면 잠겨요)`; $('forgot-code').focus(); return; }
  if (r.status === 'locked') { msg.textContent = `여러 번 틀려서 잠겼어요. ${waitText(r.wait)} 뒤에 다시 해 주세요`; return; }
  if (r.status === 'banned') { msg.textContent = bannedText(r); return; } // 95 ⛔ (정지 중엔 PIN도 안 바뀜)
  if (r.status === 'no_user') { msg.textContent = '그런 닉네임이 없어요. 닉네임을 다시 확인해 주세요'; $('forgot-nick').focus(); return; }
  if (r.status === 'no_code') { msg.textContent = '이 계정은 복구 코드를 만든 적이 없어요. 운영자에게 말해 주세요'; return; }
  msg.textContent = LOGIN_MSG[r.status] || LOGIN_MSG.error;
}
$('btn-forgot').addEventListener('click', showForgot);
$('btn-forgot-go').addEventListener('click', doForgot);
$('btn-forgot-back').addEventListener('click', () => { playUI('click'); showLogin(); });
$('forgot-nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('forgot-code').focus(); });
$('forgot-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('forgot-pin').focus(); });
$('forgot-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('forgot-pin2').focus(); });
$('forgot-pin2').addEventListener('keydown', (e) => { if (e.key === 'Enter') doForgot(); });

// PIN 화면(#pin-change) 안의 판 셋 중 하나만: 'pin' | 'make' | 'show'
function pinPanel(which) {
  $('pin-panel').classList.toggle('hidden', which !== 'pin');
  $('rec-make').classList.toggle('hidden', which !== 'make');
  $('rec-show').classList.toggle('hidden', which !== 'show');
  show('pin-change');
}

// ⚙️ 메뉴 → 🔑 복구 코드: 현재 PIN 확인 뒤 만들기 / 새로 만들기
async function openRecMake() {
  playUI('click');
  $('me-menu').classList.add('hidden');
  $('rec-pin').value = '';
  $('rec-msg').textContent = '';
  $('rec-make-sub').textContent = '확인 중…';
  $('btn-rec-go').textContent = '만들기';
  pinPanel('make');
  $('rec-pin').focus();
  const r = await recoverInfo();
  if (r.status === 'no_session') { showLogin(SESSION_LOST_MSG); return; }
  const has = r.status === 'ok' && r.has;
  $('btn-rec-go').textContent = has ? '새로 만들기' : '만들기';
  $('rec-make-sub').textContent = has
    ? `이미 복구 코드가 있어요${r.made_at ? ` (${new Date(r.made_at).toLocaleDateString('ko-KR')} 만듦)` : ''}. 잃어버렸으면 새로 만들 수 있어요 — 새로 만들면 예전 코드는 못 써요.`
    : 'PIN을 잊었을 때 쓸 복구 코드를 만들어요. 현재 PIN을 입력해 주세요.';
}
async function doRecMake() {
  if (busy) return;
  playUI('click');
  const pin = $('rec-pin').value, msg = $('rec-msg');
  if (!validPin(pin)) { msg.textContent = '현재 PIN을 입력해 주세요'; $('rec-pin').focus(); return; }
  busy = true;
  msg.textContent = '만드는 중…';
  const r = await recoverCode(pin);
  busy = false;
  $('rec-pin').value = '';
  if (r.status === 'ok') { msg.textContent = ''; showRecCode(r.code, 'make'); return; }
  if (r.status === 'no_session') { showLogin(SESSION_LOST_MSG); return; }
  if (r.status === 'wrong_pin') msg.textContent = `현재 PIN이 틀렸어요 (${r.left}번 더 틀리면 잠겨요)`;
  else if (r.status === 'locked') msg.textContent = `PIN을 5번 틀려서 잠겼어요. ${waitText(r.wait)} 뒤에 다시 해 주세요`;
  else msg.textContent = LOGIN_MSG[r.status] || LOGIN_MSG.error;
  $('rec-pin').focus();
}
$('btn-rec').addEventListener('click', openRecMake);
$('btn-rec-go').addEventListener('click', doRecMake);
$('rec-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') doRecMake(); });
$('btn-rec-cancel').addEventListener('click', () => { playUI('click'); showLobby(); });

// 코드 보여 주기 — '적어 뒀어요'를 눌러야 확인 버튼이 켜짐. why: 'signup' | 'reset' | 'make'
export function showRecCode(code, why = 'make') {
  $('rec-code').textContent = fmtRecCode(code);
  $('rec-show-sub').textContent = why === 'signup'
    ? '가입 완료! PIN을 잊었을 때 이 코드로 PIN을 새로 정할 수 있어요'
    : why === 'reset'
      ? '방금 쓴 코드는 이제 못 써요. 다음에 PIN을 잊으면 이 새 코드를 쓰세요'
      : 'PIN을 잊었을 때 이 코드로 PIN을 새로 정할 수 있어요';
  $('rec-ok').checked = false;
  $('btn-rec-done').disabled = true;
  $('btn-rec-copy').textContent = '복사';
  pinPanel('show');
}
$('rec-ok').addEventListener('change', () => { $('btn-rec-done').disabled = !$('rec-ok').checked; });
$('btn-rec-copy').addEventListener('click', async () => {
  playUI('click');
  try { await navigator.clipboard.writeText($('rec-code').textContent); $('btn-rec-copy').textContent = '복사됨 ✓'; }
  catch { $('btn-rec-copy').textContent = '직접 적어 주세요'; }
});
$('btn-rec-done').addEventListener('click', () => {
  playUI('click');
  $('rec-code').textContent = ''; // 화면에 남겨 두지 않기
  showLobby();
  hud.toast('🔑 복구 코드를 잘 보관해 주세요', 2400);
});

// 🔑 복구 코드가 없는 사람에게 한 번 안내 (이 기기·이 계정당 한 번). 다른 창(튜토리얼·업데이트)이 닫힌 뒤 광장에서
const nudgeKey = () => 'smash-rec-nudged:' + (account.nick || '').trim().toLowerCase();
async function recNudge() {
  if (!account.loggedIn || store.get(nudgeKey())) return;
  const r = await recoverInfo();
  if (r.status !== 'ok' || r.has) return;
  const key = nudgeKey();
  let tries = 0;
  const t = setInterval(() => {
    if (++tries > 120 || !account.loggedIn || nudgeKey() !== key) { clearInterval(t); return; }
    if ($('lobby').classList.contains('hidden') || document.querySelector('.howto-pop:not(.hidden)')) return;
    clearInterval(t);
    store.set(key, '1');
    $('rec-nudge').classList.remove('hidden');
  }, 1000);
}
const closeNudge = () => $('rec-nudge').classList.add('hidden');
$('btn-nudge-go').addEventListener('click', () => { closeNudge(); openRecMake(); });
$('btn-nudge-later').addEventListener('click', () => { playUI('click'); closeNudge(); });
