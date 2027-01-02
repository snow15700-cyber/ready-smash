// 🌙 조용한 HUD (docs/dev/design.md 4장, 12/25 사용자 '이대로 만들기') — 광장·겨울 마을 PC 화면의 새 메인 메뉴
//  · 상자·유리 없이 크림색 글자와 그림 아이콘만. 왼쪽 위 = 곳 이름·사람 수 / 오른쪽 위 = 코인·메뉴·받을 것 / 가운데 아래 = 하는 일 4개 / 오른쪽 아래 = 빠른 매치
//  · 하는 일은 원래 단추(숨겨 둠)를 대신 눌러 줌 → 규칙·코드는 그대로, 보이는 곳만 바뀜. 값(코인·사람 수·미션)도 원래 자리에서 읽음
//  · 판(#qh) 하나를 광장(#lobby)과 마을(#home-cover) 사이로 옮겨 다님 → 낚시·사진·문 연출 때 숨는 규칙을 그대로 따름
//  · 📱 휴대폰(QUIET_M, docs/dev/quiet-mobile.md A안) = 같은 값·같은 동작에 배치만 다름: 아래 한 줄에 다섯 개(메뉴까지), 메뉴는 아래에서 올라오는 판. 모양은 styles/quietMobile.css, 판 이름은 #qhm(PC 모양이 안 섞이게)
//  · 예전 화면과 비교 = 주소에 ?hud=old (PC·휴대폰 둘 다)
import { playUI } from '../audio.js';
import { account, carupMe } from '../account.js';
import { VOL_LEVELS, setVolLevel, volLevel } from '../volume.js';
import { funLine } from './funLines.js';
import { addon, plazaApi } from './plazaAddons.js';
import { X, qIcon } from './quietIcons.js';
import { plazaPlace } from './placeNames.js';
import { hasBook, openBook } from '../games/npc/plazaNpc.js';
import { QM_ON, qm, toggleQm } from './quickMatch.js';
import { stepsNow, stepsAct } from './firstSteps.js';
import { cmLinkDue, openCmLink } from './cmLink.js';
import { clubSong } from '../games/village/clubSwitch.js';
import { openPlazaMap } from '../games/map/plazaMap.js';
import { fieldOn, setFieldOn } from '../field/prefs.js';
import { noIcon } from './nearPin.js';
import { $, IS_MOBILE, QUIET_M, esc } from './state.js';

const NEW = new URLSearchParams(location.search).get('hud') !== 'old';
export const QUIET = !IS_MOBILE && NEW; // PC
export { QUIET_M }; // 휴대폰 (state.js)
const root = document.documentElement, body = document.body;
const NAMES_MS = 10000; // 들어온 뒤 아이콘 이름을 보여 주는 시간
const ACTS = [['chat', '채팅', '1'], ['emote', '감정표현', '0'], ['snow', '눈싸움', 'Q'], ['photo', '사진', '']];
const COIN = '<svg class="qh-coin" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="url(#qh-ball)"/><path d="M5 13c8 4 18 4 26 0" fill="none" stroke="#8a4a1c" stroke-opacity=".5" stroke-width="1.6"/></svg>';
const BARS = '<svg width="60" height="34" viewBox="0 0 60 34" aria-hidden="true"><path d="M15 5h30v3H15zM15 15.5h30v3H15zM15 26h30v3H15z"/><circle cx="7" cy="17" r="2.5"/><circle cx="53" cy="17" r="2.5"/><circle cx="11" cy="11" r="1.3"/><circle cx="11" cy="23" r="1.3"/><circle cx="49" cy="11" r="1.3"/><circle cx="49" cy="23" r="1.3"/></svg>';

let el = null, village = false, inside = false, /* 📱 inside = 집 안 (village도 참: 단추가 집 화면 것) */ page = '', namesT = 0, seenKey = '';
const q = (s) => el.querySelector(s);
const cover = () => $('home-cover');
const shown = (b) => !!b && !b.classList.contains('hidden');
const press = (b) => b?.click();
const set = (n, html) => { if (n.dataset.h !== html) { n.dataset.h = html; n.innerHTML = html; } };
const count = (b) => { const t = b?.textContent || ''; return (/전체 (\d+)명/.exec(t) || /(\d+)명/.exec(t))?.[1] || '1'; }; // 광장·마을을 합친 모두 (12/27 사용자: 어디 있든 같은 숫자)

function build() {
  el = document.createElement('div');
  el.id = QUIET_M ? 'qhm' : 'qh';
  const defs = `<svg width="0" height="0" class="qh-defs" aria-hidden="true"><defs>
      <linearGradient id="qh-ink" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f8e9c9"/><stop offset="1" stop-color="#cdb587"/></linearGradient>
      <radialGradient id="qh-ball" cx=".36" cy=".3" r=".8"><stop stop-color="#ffd9a0"/><stop offset=".55" stop-color="#ee9a45"/><stop offset="1" stop-color="#a95a22"/></radialGradient></defs></svg>`;
  el.innerHTML = QUIET_M ? `${defs}
    <div class="qh-shade"></div>
    <button type="button" class="qh-place"><b></b><span></span></button>
    <button type="button" class="qh-todo" hidden></button>
    <div class="qh-me"><div class="qh-wal"><button type="button" class="qh-coins"></button><dl class="qh-more"></dl></div></div>
    <button type="button" class="qh-get"></button>
    <div class="qh-leave" hidden><button type="button" data-m="house"></button><button type="button" data-m="plaza"></button></div>
    <div class="qh-act">${[...ACTS, ['deco', '꾸미기']].map(([k, t]) => `<button type="button" data-k="${k}">${qIcon(k, 36)}<em>${t}</em></button>`).join('')}<button type="button" class="qh-bars" aria-expanded="false"><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M7 14h46v5H7zM7 27.5h46v5H7zM7 41h46v5H7z"/></svg><em>메뉴</em></button></div>
    <button type="button" class="qh-play"><u>${qIcon('bat', 34)}</u><span>빠른 매치</span></button>
    <div class="qh-dim"></div>
    <div class="qh-menu" role="dialog" aria-label="메뉴"><b class="qh-t">메뉴</b><button type="button" class="qh-x" aria-label="닫기">${X}</button><div class="qh-list"></div><div class="qh-set"></div><p class="qh-fun"></p></div>` : `${defs}
    <div class="qh-shade"></div>
    <button type="button" class="qh-place" title="지금 있는 사람 보기"><b></b><span></span></button>
    <div class="qh-menu" role="dialog" aria-label="메뉴"><div class="qh-list"></div><div class="qh-set"></div><p class="qh-fun"></p></div>
    <div class="qh-me"><div class="qh-wal"><button type="button" class="qh-coins"></button><dl class="qh-more"></dl></div><button type="button" class="qh-bars" aria-label="메뉴" aria-expanded="false">${BARS}</button></div>
    <button type="button" class="qh-get"></button>
    <div class="qh-act">${ACTS.map(([k, t, key]) => `<button type="button" data-k="${k}" aria-label="${t}">${qIcon(k, 46)}<em>${t}${key ? ` <i>${key}</i>` : ''}</em></button>`).join('')}</div>
    <button type="button" class="qh-play"><u>${qIcon('bat', 50)}</u><span>빠른 매치</span></button>`;
  $('lobby').prepend(el);
  q('.qh-set').append($('me-menu')); // ⚙️ 설정 = 예전 톱니바퀴 메뉴를 통째로 (단추·스위치 그대로)
  if (!QM_ON) q('.qh-play')?.remove();

  el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 걷기로 안 넘어가게
  el.addEventListener('click', (e) => {
    if (e.target.matches('.qh-dim')) { e.stopPropagation(); openPage(''); plazaApi.chat?.close(); return; } // 📱 판 바깥을 누르면 닫기만 (걸어가지 않게)
    const b = e.target.closest('button');
    if (village && b?.closest('#me-menu') && page === 'acct') openPage(''); // 계정 창은 마을 화면 위에 뜸 (login.js)
    if (!b || b.closest('#me-menu')) return;
    e.stopPropagation();
    if (e.detail) b.blur(); // 마우스로 눌렀으면 스페이스·엔터가 또 누르지 않게
    if (b.dataset.k) act(b.dataset.k);
    else if (b.dataset.m) MENU[b.dataset.m]?.();
    else if (b.dataset.fs) { openPage(''); stepsAct(b.dataset.fs); }
    else if (b.matches('.qh-x')) { playUI('click'); openPage(''); }
    else if (b.matches('.qh-todo')) { playUI('click'); openPage('todo'); }
    else if (b.matches('.qh-place')) { openPage(''); if (!inside) press(village ? cover().querySelector('.hm-count') : $('pz-count')); else if (hosting()) MENU.guests(); }
    else if (b.matches('.qh-bars')) { playUI('click'); openPage(page ? '' : 'main'); }
    else if (b.matches('.qh-coins')) { if (!account.loggedIn) press($('btn-logout')); else if (QUIET_M) tapMore(); }
    else if (b.matches('.qh-get')) { const g = gifts(); if (g.length === 1) MENU[g[0][0]](); else { playUI('click'); openPage('main'); } }
    else if (b.matches('.qh-play')) { $('qm').classList.remove('pz-glow'); toggleQm(); paint(); }
  });
  // 바깥을 누르면 닫기 (열려 있던 마을 사람 목록·손님 판도)
  document.addEventListener('pointerdown', (e) => {
    const t = e.target.closest ? e.target : null;
    if (page && !t?.closest('.qh-menu, .qh-bars, .qh-get, .qh-dim')) openPage('');
    if (el.classList.contains('more-on') && !t?.closest('.qh-wal')) el.classList.remove('more-on');
    if (qm.menu && root.classList.contains('qh-on') && !t?.closest('#qm, .qh-play')) toggleQm(false);
    if (village && !t?.closest('.hm-who, .hm-ppl, .qh-place, .qh-menu')) cover()?.classList.remove('who-on', 'ppl-on');
  }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !(page || (qm.menu && root.classList.contains('qh-on')))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (page && page !== 'main') openPage(up(page)); else { openPage(''); toggleQm(false); }
  }, true);
  new MutationObserver(paintCoins).observe($('me-coins'), { childList: true, characterData: true, subtree: true, attributes: true });
  q('.qh-wal').addEventListener('pointerenter', moreOn);
  q('.qh-wal').addEventListener('pointerleave', () => { moreIn = false; });
  if (!QUIET_M) { addEventListener('resize', fit); fit(); } // 📱 휴대폰 크기는 quietMobile.css의 --m
  paintCoins(); tick();
  setInterval(tick, 250);
}
// 1600×900에서 정한 크기를 화면에 맞춰 같이 줄이고 늘림
function fit() { root.style.setProperty('--qh-s', Math.max(0.68, Math.min(1.25, innerWidth / 1600, innerHeight / 900)).toFixed(3)); }

function act(k) {
  openPage('');
  if (k === 'chat') press(village ? cover().querySelector('.hm-say') : $('btn-say'));
  else if (k === 'emote') { playUI('click'); plazaApi.chat?.open(0); }
  else if (k === 'snow') press(village ? cover().querySelector('.hm-fight') : $('btn-xmas-snow'));
  else if (k === 'deco') press(cover().querySelector('.hm-edit'));
  else if (k === 'photo') press(village ? cover().querySelector('.hm-photo') : $('btn-photo'));
}

// 받을 것: [메뉴 이름, 글, 값]
function gifts() {
  if (village) return [];
  const free = $('lb-free'), out = [];
  if ($('pz-xmas-gift')?.classList.contains('ready')) out.push(['gift', '오늘의 선물', '열기']);
  if (shown(free)) out.push(['free', '무료 뽑기', `${free.dataset.left}회`]);
  if (shown($('lb-anniv')) && $('lb-anniv').classList.contains('claim')) out.push(['anniv', '한 달 도장판', '보상 받기']);
  return out;
}

const hosting = () => cover().classList.contains('hosting');
const go = (id) => () => { openPage(''); press(typeof id === 'string' ? $(id) : id()); };
const keep = (f) => () => { f(); setTimeout(paintPage, 60); }; // 메뉴를 연 채로 값만 바뀜
const hm = (c) => () => cover().querySelector(c);
const MENU = {
  gift: go('pz-xmas-gift'), free: go('lb-free'), anniv: go('lb-anniv'),
  regulars: () => { playUI('click'); openPage(''); openBook(); },
  home: go('btn-home'), plaza: go(hm('.hm-exit')), house: go(hm('.hm-out')), guests: go(hm('.hm-guests')), song: keep(() => press(cover().querySelector('.hm-song'))),
  mission: () => { playUI('click'); openPage('mission'); }, record: () => { playUI('click'); openPage('record'); }, set: () => { playUI('click'); openPage('set'); dispatchEvent(new Event('hud:settings')); },
  ...Object.fromEntries(['my', 'info', 'acct'].map((k) => [k, () => { playUI('click'); openPage(k); }])),
  back: () => { playUI('click'); openPage(up(page)); },
  map: () => { openPage(''); openPlazaMap(); },
  link: () => { playUI('click'); openPage(''); openCmLink(); },
  news: go('btn-updates'), help: go('btn-howto'), install: go('pz-install'), full: go('pz-full'), login: go('btn-logout'),
  feedback: () => { playUI('click'); openPage(''); import('./feedback.js').then((m) => m.openFeedback(inside ? '집 안' : village ? '겨울 마을' : '광장')); },
  sound: keep(() => { setVolLevel(volLevel() + 1); playUI('click'); }),
  carol: keep(() => press($('pz-xmas-carol'))),
  field: keep(() => setFieldOn(!fieldOn())),
  pov: keep(() => press(village ? cover().querySelector('.hm-pov') : $('pz-pov'))),
  wins: () => rank('wins'), fish: () => rank('fish'), cm: () => rank('cm'),
};
const rank = (k) => { openPage(''); press($('me-stats').querySelector(`[data-rank="${k}"]`)); };
const plain = (s) => s.replace(/[^\p{L}\p{N}\s%/.,~·+-]/gu, '').trim(); // 그림 글자를 뺀 글
// dot = 글자 오른쪽 위 빛나는 점: 'new' 안 본 소식 · 'red' 할 일(09시 연동) — 안 본 것이 묶음 안에 있으면 묶음에도 (12/27 사용자)
const item = (m, t, v = '', cls = '', dot = '') => `<button type="button" data-m="${m}"${cls ? ` class="${cls}"` : ''}>${dot ? `<span class="qh-dot ${dot}"${dot === 'new' ? ' title="안 본 소식"' : ''}>${esc(t)}</span>` : esc(t)}${v ? `<i>${esc(v)}</i>` : ''}</button>`;

const missionN = () => $('lb-missions')?.querySelector('.lm-n')?.textContent.trim() || '';
const GROUP = {
  my() {
    const a = $('lb-anniv'), list = [item('mission', '오늘의 미션', missionN())];
    if (account.loggedIn && !village) list.push(item('record', '내 순위'));
    if (hasBook()) list.push(item('regulars', '단골 수첩'));
    if (!village && shown(a) && !a.classList.contains('claim')) list.push(item('anniv', '한 달 도장판', /\d+\/\d+/.exec(a.textContent)?.[0] || ''));
    return list;
  },
  info: () => [...(village ? [] : [item('news', '업데이트', '', '', newsDot()), item('help', '튜토리얼')]), item('feedback', '건의·버그 제보')],
};
const newsDot = () => (!village && shown($('upd-dot')) ? 'new' : '');
const group = (k, t, v, dot) => { const l = GROUP[k](); return l.length > 1 ? item(k, t, v, '', dot) : l[0]; }; // 하나뿐이면 묶지 않고 바로
const up = (p) => { const g = { mission: 'my', record: 'my', acct: 'set' }[p]; return !g || (GROUP[g] && GROUP[g]().length < 2) ? 'main' : g; }; // '뒤로' 갈 쪽

const PAGES = {
  todo: () => { const s = stepsNow(); return `${back('처음 할 일')}${s ? s.list.map((x) => (x.ok ? `<p class="qh-row done">${esc(x.t)}<i>했어요</i></p>` : `<button type="button" data-fs="${x.id}">${esc(x.t)}<i>가기</i></button>`)).join('') : ''}<button type="button" data-fs="x" class="dim">그만 보기</button>`; },
  // 📋 첫 쪽 = 받을 것(있을 때만) + 가는 곳 + 묶음 셋 (12/27 사용자 확정, design.md 4장). 새 항목은 첫 쪽에 바로 놓지 말고 아래 묶음에
  main() {
    const c = cover(), list = gifts().map(([m, t, v]) => item(m, t, v, 'gold'));
    const canOut = village && c.classList.contains('can-out') && (!c.classList.contains('walk') || c.classList.contains('in-store'));
    if (!account.loggedIn && !village) list.push(item('login', '로그인', '', 'gold'));
    if (cmLinkDue()) list.push(item('link', '09시 계정 연동', '', 'red', 'red'));
    if (!inside) list.push(item('map', '지도', QUIET_M ? '' : 'M'));
    if (village) {
      list.push(item('plaza', inside ? leaveTxt('.hm-exit') : '광장으로'));
      if (canOut) list.push(item('house', inside || c.classList.contains('in-store') ? '마을로' : '집으로'));
      if (c.classList.contains('hosting')) list.push(item('guests', '우리 집 손님'));
    } else if (shown($('btn-home'))) list.push(item('home', /마을/.test($('btn-home').textContent) ? '겨울 마을로' : '내 집으로'));
    list.push(group('my', '내 기록', missionN() && `미션 ${missionN()}`), group('info', '소식·도움말', '', newsDot()), item('set', '설정'));
    return list.join('');
  },
  my: () => back('내 기록') + GROUP.my().join(''),
  info: () => back('소식·도움말') + GROUP.info().join(''),
  mission() {
    const box = $('lb-missions'), rows = [...box.querySelectorAll('.lm-list li')].map((li) => {
      const s = li.querySelector('span'), n = s.querySelector('em')?.textContent.trim() || '', done = li.classList.contains('done');
      return `<p class="qh-row${done ? ' done' : ''}">${esc(s.firstChild.textContent.trim())}${n ? ` ${esc(n)}` : ''}<i>${done ? '받음' : esc(li.querySelector('small').textContent)}</i></p>`;
    });
    const note = plain(box.querySelector('.lm-note')?.textContent || '');
    return `${back('오늘의 미션')}${rows.join('') || '<p class="qh-row">불러오는 중</p>'}${note ? `<p class="qh-note">${esc(note)}</p>` : ''}`;
  },
  record() {
    const rows = [...$('me-stats').querySelectorAll('.me-stat')].map((s) => {
      const v = s.querySelector('b').textContent, name = { wins: '탁구 총 승리', fish: '낚시 이번 주' }[s.dataset.rank] || `09시 ${plain(s.textContent.replace(v, '')).replace('09시', '')}`.trim();
      return item(s.dataset.rank, name, v === '-' ? '기록 없음' : v);
    });
    return `${back(`${account.nick || ''}님의 순위`)}${rows.join('')}`;
  },
  set() {
    const vol = VOL_LEVELS[volLevel()].label.replace(/^소리\s*:?\s*/, ''), pov = plain((village ? cover().querySelector('.hm-pov') : $('pz-pov')).textContent);
    const list = [item('sound', '소리', vol)];
    // 광장·마을 똑같은 구성 (12/28 사용자). 배경음악 = 광장은 광장 음악, 마을은 얼음 클럽 노래
    if (village) list.push(item('song', '배경음악', clubSong() ? '켜짐' : '꺼짐'));
    else if ($('pz-xmas-carol')) list.push(item('carol', '배경음악', $('pz-xmas-carol').classList.contains('off') ? '꺼짐' : '켜짐'));
    list.push(item('field', '발소리, 배경 소리', fieldOn() ? '켜짐' : '꺼짐')); // 👟
    list.push(item('pov', '시점', pov));
    if (shown($('pz-full'))) list.push(item('full', document.fullscreenElement ? '전체화면 끄기' : '전체화면'));
    if (shown($('pz-install'))) list.push(item('install', '바탕화면에 설치'));
    list.push(item('acct', '계정'));
    return back('설정') + list.join('');
  },
  acct: () => back('계정'), // 단추들은 #me-menu 것 (설정에는 화질·화면 돌리기·박자, 여기엔 PIN·복구 코드·약관·로그아웃 — quietHud.css)
};
const back = (t) => `<button type="button" data-m="back" class="qh-back" aria-label="${esc(t)}, 뒤로">${esc(t)}</button>`;

function openPage(p) {
  if (p && qm.menu) toggleQm(false);
  if (p) { cover()?.classList.remove('who-on', 'ppl-on', 'emo-on'); $('pz-who').classList.add('hidden'); }
  if (page === p) { if (p) paintPage(); return; }
  if (p && !page) q('.qh-fun').textContent = funLine('menu'); // 메뉴를 열 때마다 사소한 문구 하나 (첫 쪽에만 보임)
  page = p;
  el.dataset.page = p;
  root.classList.toggle('qh-menu-on', !!p);
  q('.qh-bars').setAttribute('aria-expanded', String(!!p));
  if (p) { paintPage(); q('.qh-menu').scrollTop = 0; }
}
const paintPage = () => { if (page) set(q('.qh-list'), PAGES[page]()); };

// 코인: 바뀔 때마다 숫자를 옮겨 적고 살짝 커졌다 돌아옴 (150ms)
let coinT = 0;
function paintCoins() {
  const n = $('me-coins').querySelector('.coin-num')?.textContent, b = q('.qh-coins'), had = b.dataset.h;
  set(b, account.loggedIn && n != null ? `${COIN}<span>${esc(n)}</span>` : '<span class="login">로그인하기</span>');
  b.disabled = account.loggedIn && !QUIET_M; // 📱 휴대폰은 누르면 부품·조각 수가 나옴
  q('.qh-wal').classList.toggle('mine', !!account.loggedIn);
  paintMore();
  if (!had || had === b.dataset.h || !account.loggedIn || performance.now() - coinT < 200) return;
  coinT = performance.now();
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}

// 코인에 마우스를 대면 아래에 강화 부품·퍼즐 조각 수 (보이고 숨기는 것은 quietHud.css)
//  조각은 내 기록에 늘 있고, 부품은 서버에만 있어서 댈 때 다시 읽음(5초 안이면 읽은 것 그대로). 읽는 동안은 전에 읽은 수
const MORE_MS = 5000;
let moreT = 0;
function tapMore() { // 📱 코인을 누르면 5초 동안 아래에
  playUI('click'); clearTimeout(moreT);
  if (el.classList.toggle('more-on')) { moreOn(); moreT = setTimeout(() => el.classList.remove('more-on'), 5000); }
}
let moreIn = false, moreAt = 0, moreOf = null, moreWait = false, moreFail = false;
function moreOn() {
  moreIn = true;
  const id = account.player?.id;
  if (account.loggedIn && !moreWait && (moreFail || moreOf !== id || performance.now() - moreAt > MORE_MS)) {
    moreWait = true; moreFail = false;
    carupMe().then((r) => { moreFail = r?.status !== 'ok'; }, () => { moreFail = true; })
      .finally(() => { moreWait = false; moreAt = performance.now(); moreOf = id; paintMore(); });
  }
  paintMore();
}
function paintMore() {
  if (!moreIn || !account.loggedIn) return;
  const w = account.carup?.of === account.player?.id ? account.carup?.wallet : null, n = (v) => (Number(v) || 0).toLocaleString('ko-KR');
  set(q('.qh-more'), `<div><dt>강화 부품</dt><dd>${w ? n(w.parts) : moreFail ? '못 불러왔어요' : '…'}</dd></div><div><dt>퍼즐 조각</dt><dd>${n(account.player?.pieces)}</dd></div>`);
}

// 📍 곳 이름 (design.md 4-4): 화면에 들어오면(낚시·집에서 돌아와도) 바로 서 있는 구역, 걸어서 옮기면 새 구역에 1.5초 이어서 있어야 바뀜 (경계를 오가도 안 깜빡이게)
const PLACE_STAY = 1500;
let placeNow = '', placeNext = '', placeNextT = 0;
const leaveTxt = (s) => noIcon(cover().querySelector(s).textContent).replace(' 나가기', '');
const homeName = () => noIcon(cover().querySelector('.hm-name').textContent).split(' · '); // 📱 '집 이름 · 크기'
function placeName(store) {
  if (inside) { placeNow = ''; return homeName()[0]; }
  if (store) { placeNow = ''; return '가구점'; }
  const whole = village ? '겨울 마을' : '탁구 광장';
  const p = village ? null : plazaApi.view?.figs?.get(plazaApi.myId?.())?.disp || plazaApi.pos?.();
  const n = (village ? addon('homeOut')?.where?.() : p && plazaPlace(p[0], p[1])) || whole;
  if (!placeNow) placeNow = placeNext = n;
  else if (n !== placeNext) { placeNext = n; placeNextT = performance.now(); }
  else if (performance.now() - placeNextT > PLACE_STAY) placeNow = n;
  return placeNow;
}

function paint() {
  const c = cover();
  const name = placeName(village && c.classList.contains('in-store'));
  const time = village ? (c.classList.contains('in-store') ? '' : '밤') : (plazaApi.sky?.() || '').split(' · ')[0].replace(/^\S+\s/, '');
  const src = village ? c.querySelector('.hm-count') : $('pz-count');
  const full = !village && /꽉/.test(src.textContent);
  const pb = q('.qh-place b');
  if (pb.dataset.h !== name) { set(pb, name); pb.classList.remove('new'); void pb.offsetWidth; pb.classList.add('new'); }
  if (inside) set(q('.qh-place span'), hosting() ? `손님 ${/\d+/.exec(c.querySelector('.hm-guests').textContent)?.[0] || 0}명` : esc(homeName()[1] || ''));
  else set(q('.qh-place span'), full ? '사람이 꽉 찼어요' : `${time ? `${time}, ` : ''}${count(src)}명`);
  const g = gifts();
  set(q('.qh-get'), g.length ? `받을 것 <i>${g.length}</i>` : '');
  q('.qh-get').hidden = !g.length;
  q('.qh-bars').classList.toggle('new', !!newsDot());
  q('.qh-bars').classList.toggle('red', cmLinkDue());
  const snow = village ? c.querySelector('.hm-fight') : $('btn-xmas-snow'), sb = q('[data-k="snow"]');
  const ride = village && !!c.querySelector('.hm-car.drive, .hm-ride.on');
  sb.hidden = inside || !snow || ride || (village && c.classList.contains('in-store'));
  sb.classList.toggle('on', !!snow?.classList.contains('on'));
  if (QUIET_M) {
    const L = q('.qh-leave'), out = inside && c.classList.contains('can-out'); L.hidden = !inside; q('[data-k="deco"]').hidden = !inside || !hosting(); // 🏠 집 안: 오른쪽 위 = 나가는 곳, 아래 줄 = 눈싸움 대신 꾸미기
    if (inside) { const [a, b] = L.children; a.hidden = !out; set(a, leaveTxt('.hm-out')); set(b, leaveTxt('.hm-exit')); }
    q('[data-k="chat"]').hidden = q('[data-k="emote"]').hidden = inside && c.classList.contains('model'); // 모델 하우스엔 채팅이 없음
    const s = village ? null : stepsNow(), t = q('.qh-todo'); set(t, s ? `처음 할 일: ${esc(s.next)} <i>${s.n}/${s.list.length}</i>` : ''); t.hidden = !s;
    q('[data-k="chat"]').classList.toggle('new', !!document.querySelector('#pz-qbar .hear')); // 나한테 온 말에 대답할 수 있는 8초
  }
  const play = q('.qh-play');
  if (play) {
    play.hidden = inside; // 📱 집 안
    set(play.querySelector('span'), qm.mine ? '모집 중' : qm.menu ? '닫기' : qm.join ? '참가했어요' : '빠른 매치');
    el.classList.toggle('picking', qm.menu);
    play.classList.toggle('glow', $('qm').classList.contains('pz-glow') || !!qm.mine);
  }
}

function tick() {
  const c = cover(), lobby = $('lobby');
  const vil = body.classList.contains('home-on') && !!c?.classList.contains('outside') && !c.classList.contains('key-shut');
  const plaza = !body.classList.contains('home-on') && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden');
  const inn = QUIET_M && !vil && body.classList.contains('home-on') && !!c?.classList.contains('on') && !c.classList.contains('outside') && !/ (key-shut|storm-shut|to-plaza|tt-go) /.test(` ${c.className} `); // 📱 집 안
  const on = (vil || inn || plaza) && !body.classList.contains('fishing-on') && !body.classList.contains('cover-on');
  if (on && inn !== inside) { openPage(''); inside = inn; el.classList.toggle('in', inn); }
  if (on && (vil || inn) !== village) { // 광장 ↔ 마을·집: 판을 옮김
    openPage(''); village = vil || inn;
    if (village) c.querySelector('.hm-cv').after(el); else lobby.prepend(el);
    el.classList.toggle('vil', village);
  }
  root.classList.toggle('qh-on', on);
  root.classList.toggle('qh-home', body.classList.contains('home-on') && !!c?.classList.contains('on') && !vil && !c.classList.contains('outside')); // 🏠 집 안: 모집 중 줄도 글자만
  root.classList.toggle('qh-fish', !on && plaza && body.classList.contains('fishing-on')); // 🎣 낚시 중: 빠른 매치 판도 글자만 (quietFish.css)
  root.classList.toggle('qh-cover', !on && body.classList.contains('cover-on')); // 🚗 09시 화면 위: 빠른 매치를 오른쪽 아래 글자로 (quietEtc.css)
  if (!on && root.classList.contains('qc-open') && !root.classList.contains('qh-fish')) plazaApi.chat?.close();
  if (!on) { seenKey = ''; if (page) openPage(''); return; }
  const key = inn ? 'h' : vil ? 'v' : 'p';
  if (key !== seenKey) { seenKey = key; placeNow = ''; namesT = performance.now() + NAMES_MS; } // 들어온 뒤 10초는 이름을 보여 줌
  el.classList.toggle('names', performance.now() < namesT);
  paint();
  if (page) paintPage();
  if (vil || inn) help(c.querySelector('.hm-help'));
}
// 마을 조작 안내: 글이 바뀔 때마다 12초만 (광장 안내와 같은 뜻)
let helpTxt = '', helpAt = 0;
function help(h) {
  if (h.textContent !== helpTxt) { helpTxt = h.textContent; helpAt = performance.now(); }
  h.classList.toggle('qh-old', performance.now() - helpAt > 12000);
}

if (QUIET) root.classList.add('quiet-hud'); // 휴대폰의 quiet-m은 state.js가 먼저 붙임
if (QUIET || QUIET_M) build();
export const quietDebug = { openPage: (p) => openPage(p), tick, get page() { return page; } };
