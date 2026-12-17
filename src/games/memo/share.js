// 📝 필기 노트 2단계 — 공유 문서(방) (docs/dev/memo.md 8장 2번)
//  - [공유] → 새 공유 문서 만들기(문서 번호 4자리) / 문서 번호로 열기. 같은 번호를 연 사람끼리 한 방.
//  - 내 필기는 공유 안 함 — 오른쪽 '댓글' 칸만 같이 봄(3단계부터 라이어 게임이 여기서)
//  - 명단 = Supabase presence(net.js joinMemo, 들어올 때 한 번만 track) · 방장 = 가장 먼저 연 사람(at이 제일 작은)
//  - 🙈 Esc 또는 [접기]·💬 = 댓글 칸 접기/펴기 (접어도 방에는 그대로 있음) · 접은 동안 새 글 수를 빨간 숫자로(12/16 사용자)
//  - 새로고침해도 같은 탭이면 그 문서에 다시 들어감(sessionStorage)
import { ONLINE, getClient, joinMemo } from '../../net.js';
import { isBadNick } from '../../nickRules.js';

// 12/16 사용자: 방은 딱 하나(문서 번호 없음) · 인원 제한 없음 · 언제든 들어와 관전하다 다음 판부터 참가
export const ROOM = 'LIAR';
const MAX_PEOPLE = 60; // 제한 없음(사용자) — 고장 대비 안전선만
const SS_ROOM = 'memo-room', SS_ID = 'memo-id', LS_NICK = 'memo-nick';
const LEAVE_WAIT = 3000; // 명단에서 잠깐 빠졌다 돌아오는 것(새로고침·인터넷 끊김)은 '닫았어요'로 안 셈
// ⚡ 빠른 매치로 처음 왔을 때 빈 문서에 보이는 회색 안내 (12/16 사용자) — 아무 글자나 치면 사라짐(진짜 글이 아니라 저장도 안 됨)
const QM_GUIDE = `📝 이 문서는 나만 볼 수 있어요.
다른 사람에게 공유되지 않고, 이 컴퓨터(이 브라우저)에만 저절로 저장돼요.

· 수업 필기를 여기에 적어 두세요 — 제목·굵게·목록 같은 서식도 돼요.
· 파일 메뉴 → 텍스트 파일로 내려받기(.txt) · 전체 복사 · 인쇄
· 다른 PC로 옮길 땐 '전체 복사'나 '내려받기'로 가져가세요.

🤫 그리고 비밀 하나.
오른쪽 '공유 문서' 칸에서는 다른 사람들과 🕵️ 라이어 게임을 할 수 있어요.
(내 필기는 거기에 안 보여요 · Esc = 그 칸 숨기기)

— 아무 글자나 치면 이 안내는 사라져요 —`;
const COLORS = ['#e0333c', '#2f9e6e', '#2f6fe0', '#b0712f', '#8e44ad', '#d35400', '#16a085', '#c2185b'];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const ss = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* */ } } };
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* */ } } };

// 로그인: 게임과 같은 열쇠(smash-token, ?acct=2면 smash-token-2 — account.js와 같게)를 서버에 한 번 물어 진짜 닉네임을 받음.
//  로그인한 사람 = 그 닉네임으로만 보임(신고 때문에 이름 못 바꿈) · 자유 글자(라이어 설명)는 로그인한 사람만 (memo.md 5장)
const ACCT = new URLSearchParams(location.search).get('acct');
const TOKEN_KEY = 'smash-token' + (ACCT ? `-${ACCT}` : '');
export const token = () => ls.get(TOKEN_KEY);
export async function rpc(fn, args) {
  try {
    if (!ONLINE) return (await import('../../localServer.js')).localServer(fn, args);
    const { data, error } = await getClient().rpc(fn, args);
    if (error) throw error;
    return data || { status: 'error' };
  } catch (e) { console.warn('[memo]', fn, e); return { status: 'error' }; }
}
let whoP = null;
export function whoAmI() { // → 닉네임 | null(손님)
  if (!token()) return Promise.resolve(null);
  return (whoP ||= rpc('pingpong_me', { p_token: token() }).then((r) => (r?.status === 'ok' && r.player?.nick ? str(r.player.nick, 10) : null)).then((n) => { if (!n) whoP = null; return n; }));
}
const myId = ss.get(SS_ID) || (() => { const v = Math.random().toString(36).slice(2, 12); ss.set(SS_ID, v); return v; })();
const myNick = () => str(ls.get(LS_NICK), 10) || str(ls.get('smash-nick'), 10) || '';

let ui = null;            // { toast }
let link = null, code = '', me = null;
let people = [];          // [{ id, nick, at, li }] 들어온 순서
const gone = new Map();   // id → 나간 것으로 칠 타이머
const log = [];           // 댓글 칸에 보이는 알림 [{ t, who, text }]
let hidden = false;
let unread = 0, dotOn = false; // 접은 동안 새 글 수 · 내 차례 점
const listeners = { list: [], msg: [], room: [] };

export const share = {
  get code() { return code; },
  get me() { return me; },
  get people() { return people; },
  get host() { return people[0] || null; },
  get isHost() { return !!me && people[0]?.id === me.id; },
  get hidden() { return hidden; },
  get ui() { return ui; },
  get log() { return log; }, // 들어옴·나감 알림 — 라이어 채팅 칸에 시간 순서로 섞어 보임
  dot(on) { dotOn = !!on; $('share')?.classList.toggle('dot', dotOn); $('fold')?.classList.toggle('dot', dotOn); }, // 댓글 칸을 접어 둔 동안 내 차례·투표면 작은 점
  addUnread(n) { unread = Math.min(99, unread + n); badge(); },
  render: () => render(),
  on(ev, fn) { listeners[ev].push(fn); },
  send(payload) { if (link) link.send({ ...payload, from: myId }); },
  colorOf,
};

function colorOf(id) { const i = people.findIndex((p) => p.id === id); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }
const firstChar = (n) => [...(n || '?')][0];

// ── 들어가기·나가기 ──
function enter(nick, li) {
  const c = ROOM;
  leave(true);
  code = c;
  const at = +ss.get(SS_ROOM + '-at') && ss.get(SS_ROOM) === c ? +ss.get(SS_ROOM + '-at') : Date.now();
  me = { id: myId, nick, at, li: li ? 1 : 0 };
  ss.set(SS_ROOM, c); ss.set(SS_ROOM + '-at', String(at)); ss.set(SS_ROOM + '-nick', nick); // 새로고침 땐 이 탭이 쓰던 이름 그대로
  people = [me];
  log.length = 0;
  note('', '공유 문서를 열었어요');
  link = joinMemo(c, onList, onMsg);
  link.track(me);
  document.body.classList.add('shared');
  render();
  listeners.room.forEach((f) => f(true));
}
function leave(silent = false) {
  if (!link) return;
  link.untrack(); link.leave(); link = null;
  for (const t of gone.values()) clearTimeout(t);
  gone.clear();
  code = ''; me = null; people = [];
  ss.set(SS_ROOM, null); ss.set(SS_ROOM + '-at', null); ss.set(SS_ROOM + '-nick', null);
  document.body.classList.remove('shared');
  render();
  listeners.room.forEach((f) => f(false));
  if (!silent) ui.toast('공유 문서에서 나왔어요 — 내 필기는 그대로예요');
}

function onList(list) {
  if (!me) return;
  const cur = new Map();
  for (const m of list) {
    if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 16) continue;
    cur.set(m.id, { id: m.id, nick: str(m.nick, 10) || '손님', at: Number.isFinite(+m.at) ? +m.at : Date.now(), li: m.li ? 1 : 0 });
  }
  cur.set(me.id, me);
  const before = new Map(people.map((p) => [p.id, p]));
  // 새로 온 사람
  for (const [id, p] of cur) {
    if (gone.has(id)) { clearTimeout(gone.get(id)); gone.delete(id); continue; }
    if (!before.has(id) && id !== me.id) note(id, '님이 문서를 열었어요', p.nick);
  }
  // 빠진 사람: 잠깐 기다렸다가 그래도 없으면 '닫았어요'
  for (const [id, p] of before) {
    if (cur.has(id) || gone.has(id)) continue;
    cur.set(id, p); // 기다리는 동안은 명단에 둠
    gone.set(id, setTimeout(() => {
      gone.delete(id);
      people = people.filter((x) => x.id !== id);
      note(id, '님이 문서를 닫았어요', p.nick);
      render();
    }, LEAVE_WAIT));
  }
  people = [...cur.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  // 8명 넘으면 늦게 온 내가 나감
  const idx = people.findIndex((p) => p.id === me.id);
  if (idx >= MAX_PEOPLE) { leave(true); ui.toast('사람이 너무 많아요 — 잠시 뒤에 다시 들어와 주세요'); return; }
  render();
}
function onMsg(m) {
  if (!m || typeof m !== 'object' || typeof m.from !== 'string' || m.from === myId) return;
  if (!people.some((p) => p.id === m.from)) return; // 명단에 없는 사람 메시지는 무시
  listeners.msg.forEach((f) => f(m));
}

function note(id, text, nick = '') {
  const d = new Date();
  log.push({ id, nick, text, at: d.getTime(), t: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` });
  if (log.length > 30) log.shift();
}

// ── 그리기 ──
function render() {
  // 위쪽 동그라미: 같이 보는 사람 (6명까지 + 나머지 숫자)
  const avs = $('avs');
  if (!me) { avs.innerHTML = `<span class="av" id="me" title="${esc(myNick() || '나')}">${esc(firstChar(myNick() || '나'))}</span>`; }
  else {
    const shown = people.slice(0, 6);
    avs.innerHTML = shown.map((p) => `<span class="av${p.id === me.id ? ' mine' : ''}" style="background:${colorOf(p.id)}" title="${esc(p.nick)}${p.id === me.id ? ' (나)' : ''}">${esc(firstChar(p.nick))}</span>`).join('') +
      (people.length > 6 ? `<span class="av more">+${people.length - 6}</span>` : '');
  }
  $('share').textContent = me ? `공유 중 · ${people.length}` : '공유';
  $('share').classList.toggle('on', !!me);
  // 오른쪽 댓글 칸
  const side = $('side');
  side.hidden = !me;
  $('grip').hidden = !me || hidden;
  if (!me) { side.innerHTML = ''; return; }
  side.classList.toggle('folded', hidden);
  if (hidden) {
    side.innerHTML = `<button class="fold${dotOn ? ' dot' : ''}" id="fold" title="댓글 펼치기 (Esc)"><span class="ic">💬</span><span class="lbl">댓글</span><span class="badge" id="unread" hidden></span><span class="arr"></span></button>`;
    $('fold').onclick = () => toggleHide(false);
    badge();
    return;
  }
  const host = people[0];
  side.innerHTML = `<div class="thread" id="thread">
    <div class="th-hd"><b>공유 문서</b><span class="muted">· ${people.length}명</span><button class="link fold-x" id="fold-x" title="댓글 칸 접기 (Esc)">접기</button></div>
    ${people.length < 2 ? `<div class="alone muted small">아직 혼자예요 — 다른 사람이 [공유]로 들어오면 같이 해요</div>` : ''}
    <div class="game" id="game"></div>
    <div class="th-ft"><span class="muted">${host ? `${esc(host.nick)}${host.id === me.id ? ' (나)' : ''} 님이 진행` : ''}</span><button class="link" id="leave">나가기</button></div>
  </div>`;
  $('leave').onclick = () => leave();
  $('fold-x').onclick = () => toggleHide(true);
  listeners.list.forEach((f) => f(people)); // 게임 칸(#game) 다시 그리기
}
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); ui.toast(msg); } catch { ui.toast(`문서 번호: ${t}`); }
}

function badge() { const b = $('unread'); if (!b) return; b.hidden = !unread; b.textContent = unread > 99 ? '99+' : String(unread); }

// ── 🙈 숨기기 ──
export function toggleHide(force) {
  if (!me) return false;
  hidden = typeof force === 'boolean' ? force : !hidden;
  if (!hidden) unread = 0;
  document.body.classList.toggle('game-hidden', hidden);
  render();
  return true;
}

// ── [공유] 창 ──
let opening = false;
async function openDialog() {
  if (document.querySelector('.modal-bg') || opening) return;
  opening = true;
  const acc = me ? null : await whoAmI();
  opening = false;
  if (document.querySelector('.modal-bg')) return;
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  const nick = acc || myNick();
  bg.innerHTML = me ? `<div class="modal share-dlg" role="dialog">
      <h3>공유 문서</h3>
      <p>${people.length}명이 같이 보고 있어요</p>
      <p class="muted">오른쪽 댓글 칸만 같이 봐요. 내 필기는 공유되지 않고, 나가도 그대로 남아요.</p>
      <div class="btns"><button data-a="leave">나가기</button><button data-a="x" class="pri">확인</button></div>
    </div>` : `<div class="modal share-dlg" role="dialog">
      <h3>공유</h3>
      <label class="fld">내 이름 <input id="sh-nick" maxlength="10" value="${esc(nick)}" placeholder="다른 사람에게 보일 이름" ${acc ? 'disabled' : ''} />
        <span class="muted small">${acc ? '로그인한 이름으로 보여요' : '손님은 구경만 할 수 있어요 — 게임에 로그인하면 같이 해요'}</span></label>
      <div class="opt"><b>공유 문서 들어가기</b><p class="muted">모두 같은 문서 하나예요. 언제든 들어오면 진행 중인 판은 구경하고, 다음 판부터 같이 해요.</p><button data-a="new" class="pri">들어가기</button></div>
      <p class="muted small">내 필기는 공유되지 않아요. 오른쪽 댓글 칸만 같이 봐요.</p>
      <div class="btns"><button data-a="x">닫기</button></div>
    </div>`;
  const close = () => { bg.remove(); removeEventListener('keydown', key, true); };
  const key = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
    if (e.key === 'Enter' && e.target.id === 'sh-nick') { e.preventDefault(); act('new'); }
  };
  const getNick = () => {
    const n = str($('sh-nick')?.value, 10);
    if (!n) { ui.toast('내 이름을 적어 주세요'); $('sh-nick').focus(); return null; }
    if (acc) return acc;
    if (isBadNick(n)) { ui.toast('그 이름은 쓸 수 없어요'); $('sh-nick').focus(); return null; }
    ls.set(LS_NICK, n);
    return n;
  };
  const act = (a) => {
    if (a === 'x') return close();
    if (a === 'leave') { close(); return leave(); }
    if (a === 'new') { const n = getNick(); if (!n) return; close(); enter(n, !!acc); }
  };
  bg.addEventListener('click', (e) => { if (e.target === bg) close(); const b = e.target.closest('button[data-a]'); if (b) act(b.dataset.a); });
  addEventListener('keydown', key, true);
  document.body.append(bg);
  ($('sh-nick') && !nick ? $('sh-nick') : bg.querySelector('.opt .pri, .btns .pri'))?.focus();
}

// ↔/↕ 댓글 칸 크기 조절 (12/17 사용자) — 넓은 창 = 폭, 세로로 긴 창·휴대폰(칸이 아래) = 높이 · 이 브라우저에 기억
const VERT = matchMedia('(orientation: portrait), (max-width: 560px)');
function applySize() {
  const side = $('side'), v = +ls.get(VERT.matches ? 'memo-side-h' : 'memo-side-w');
  side.classList.toggle('sized', v > 0);
  side.style.setProperty(VERT.matches ? '--side-h' : '--side-w', v + 'px');
}
function initGrip() {
  const g = $('grip');
  g.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const side = $('side'), box = side.parentElement.getBoundingClientRect();
    g.classList.add('drag'); g.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (VERT.matches) ls.set('memo-side-h', String(Math.round(Math.min(box.height - 80, Math.max(140, box.bottom - ev.clientY)))));
      else ls.set('memo-side-w', String(Math.round(Math.min(box.width - 220, Math.max(220, box.right - ev.clientX)))));
      applySize();
    };
    const up = () => { g.classList.remove('drag'); g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
  g.addEventListener('dblclick', () => { ls.set(VERT.matches ? 'memo-side-h' : 'memo-side-w', '0'); applySize(); }); // 두 번 누르면 원래 크기
  VERT.addEventListener('change', applySize);
  applySize();
}

export function initShare(deps) {
  ui = deps;
  initGrip();
  $('share').onclick = openDialog;
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.modal-bg')) return;
    if (toggleHide()) e.preventDefault();
  });
  addEventListener('beforeunload', () => { if (link) { link.untrack(); link.leave(); } });
  const again = ss.get(SS_ROOM);
  const againNick = str(ss.get(SS_ROOM + '-nick'), 10) || myNick();
  render();
  const q = new URLSearchParams(location.search);
  if (q.has('liar')) ss.set('memo-qm', '1');
  if (ss.get('memo-qm')) { const ed = $('ed'); if (ed) ed.dataset.ph = QM_GUIDE; } // 빠른 매치로 온 탭: 빈 문서에 회색 안내(글자를 치면 사라짐)
  if (q.has('liar')) { // ⚡ 빠른 매치 [🕵️ 라이어]에서 열림 → 로그인했으면 바로 들어가기, 손님은 창
    history.replaceState(null, '', location.pathname + (q.get('acct') ? `?acct=${q.get('acct')}` : ''));
    whoAmI().then((acc) => { if (me) return; if (acc) enter(acc, true); else openDialog(); });
  } else if (again === ROOM && againNick) whoAmI().then((acc) => { if (!me) enter(acc || againNick, !!acc); }); // 새로고침 → 다시 들어감
}
