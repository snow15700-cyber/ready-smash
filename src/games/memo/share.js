// 📝 필기 노트 — 💬 채팅 칸(목록·방) (docs/dev/memo.md 8장 2번 · 9장 대개편 2단계)
//  - 💬 채팅 탭을 열면 먼저 '표 1. 채팅방 현황'(목록) → [열기] = 그 방에 들어감 · 칸 머리 '목록 ›' = 방에서 나와 목록으로
//  - 방 = 라이어게임 (1)·(2)(채널 따로) + 캐치마인드 (1)(준비 중) · 목록을 보는 동안만 방 채널을 엿봄(내 이름은 안 올림)
//  - 내 필기는 공유 안 함 — 오른쪽 칸만 같이 봄
//  - 명단 = Supabase presence(net.js joinMemo, 들어올 때 한 번만 track) · 방장 = 가장 먼저 연 사람(at이 제일 작은)
//  - 🙈 Esc 또는 [접기]·💬 = 댓글 칸 접기/펴기 (접어도 방에는 그대로 있음) · 접은 동안 새 글 수를 빨간 숫자로(12/16 사용자)
//  - 새로고침해도 같은 탭이면 그 문서에 다시 들어감(sessionStorage)
import { ONLINE, getClient, joinMemo } from '../../net.js';
import { isBadNick } from '../../nickRules.js';
import { online } from './online.js';

// 12/17 사용자: 채팅방 여러 개(라이어게임 (1)·(2), 캐치마인드는 추가 예정) · 방마다 참가 8명(그 위는 구경) — liar.js MAX_SEATS
export const ROOMS = [
  { id: 'LIAR1', name: '라이어게임 (1)', short: '라이어 (1)' },
  { id: 'LIAR2', name: '라이어게임 (2)', short: '라이어 (2)' },
  { id: 'CATCH1', name: '캐치마인드 (1)', short: '캐치마인드', soon: 1 },
];
export const MAX_SEATS = 8;
const roomOf = (id) => ROOMS.find((r) => r.id === id && !r.soon);
const MAX_PEOPLE = 60; // 구경꾼 포함 고장 대비 안전선
const SS_ROOM = 'memo-room', SS_ID = 'memo-id', LS_NICK = 'memo-nick';
// 🪪 증명사진(12/17 사용자): 광장에서 꾸민 얼굴·어깨 — 게임(src/ui/myPortrait.js)이 이 브라우저에 찍어 둔 작은 그림을 명단 정보로 같이 보냄
const PF_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const okPf = (u) => (typeof u === 'string' && u.length < 12000 && PF_RE.test(u) ? u : '');
const LEAVE_WAIT = 3000; // 명단에서 잠깐 빠졌다 돌아오는 것(새로고침·인터넷 끊김)은 '닫았어요'로 안 셈
// ⚡ 빠른 매치로 처음 왔을 때 빈 문서에 보이는 회색 안내 (12/16 사용자) — 아무 글자나 치면 사라짐(진짜 글이 아니라 저장도 안 됨)
const QM_GUIDE = `📝 이 문서는 나만 볼 수 있어요.
다른 사람에게 공유되지 않고, 이 컴퓨터(이 브라우저)에만 저절로 저장돼요.

· 수업 필기를 여기에 적어 두세요 — 제목·굵게·목록 같은 서식도 돼요.
· 파일 메뉴 → 텍스트 파일로 내려받기(.txt) · 전체 복사 · 인쇄
· 다른 PC로 옮길 땐 '전체 복사'나 '내려받기'로 가져가세요.

🤫 그리고 비밀 하나.
오른쪽(또는 아래) 💬 채팅 칸에서는 다른 사람들과 🕵️ 라이어 게임을 할 수 있어요.
방에 들어가 모두 ☐ 레디하면 시작해요 (3~8명).
(내 필기는 거기에 안 보여요 · Esc = 채팅 칸 열기/숨기기)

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
export const myId = ss.get(SS_ID) || (() => { const v = Math.random().toString(36).slice(2, 12); ss.set(SS_ID, v); return v; })();
function myPf(nick) { // 로그인한 그 닉네임으로 찍은 것만
  try { const v = JSON.parse(ls.get('smash-portrait' + (ACCT ? `-${ACCT}` : '')) || 'null'); return v && String(v.nick || '').toLowerCase() === String(nick).toLowerCase() ? okPf(v.url) : ''; } catch { return ''; }
}
export const myNick = () => str(ls.get(LS_NICK), 10) || str(ls.get('smash-nick'), 10) || '';

let ui = null;            // { toast }
let link = null, code = '', me = null;
let people = [];          // [{ id, nick, at, li }] 들어온 순서
const gone = new Map();   // id → 나간 것으로 칠 타이머
const log = [];           // 댓글 칸에 보이는 알림 [{ t, who, text }]
let hidden = false;
let listOpen = false;
let enteredAt = 0;    // 방 밖에서 💬 칸(목록)을 펼쳐 둠
let unread = 0, dotOn = false; // 접은 동안 새 글 수 · 내 차례 점
const listeners = { list: [], msg: [], room: [] };

export const share = {
  get code() { return code; },
  get room() { return roomOf(code); },
  get me() { return me; },
  get people() { return people; },
  get host() { return people[0] || null; },
  get isHost() { return !!me && people[0]?.id === me.id; },
  get hidden() { return hidden; },
  get ui() { return ui; },
  get log() { return log; }, // 들어옴·나감 알림 — 라이어 채팅 칸에 시간 순서로 섞어 보임
  dot(on) { dotOn = !!on; $('fold')?.classList.toggle('dot', dotOn); }, // 댓글 칸을 접어 둔 동안 내 차례·투표면 작은 점
  addUnread(n) { unread = Math.min(99, unread + n); badge(); },
  render: () => render(),
  on(ev, fn) { listeners[ev].push(fn); },
  send(payload) { if (link) link.send({ ...payload, from: myId }); },
  colorOf,
  pfOf: (id) => people.find((p) => p.id === id)?.pf || '', // 🪪 증명사진(없으면 '')
};

function colorOf(id) { const i = people.findIndex((p) => p.id === id); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }

// 🌙 내 온라인/자리 비움을 방 명단에도 (online.js가 정함) — 진행자가 자리 비움 1분 넘은 사람을 관전으로 (12/17 사용자)
function stNow() { const m = online.mine; return m?.st === 'away' ? { st: 'away', aw: m.since } : { st: 'on', aw: 0 }; }
function syncSt() {
  if (!me || !link) return;
  const n = stNow();
  if (n.st === me.st) return;
  me = { ...me, ...n };
  people = people.map((p) => (p.id === me.id ? me : p));
  link.track(me);
  listeners.list.forEach((f) => f(people));
}

// ── 들어가기·나가기 ──
function enter(nick, li, c) {
  if (!roomOf(c)) return;
  leave(true);
  stopPeek();
  code = c;
  const at = +ss.get(SS_ROOM + '-at') && ss.get(SS_ROOM) === c ? +ss.get(SS_ROOM + '-at') : Date.now();
  me = { id: myId, nick, at, li: li ? 1 : 0, ...stNow() };
  const pf = li ? myPf(nick) : '';
  if (pf) me.pf = pf;
  ss.set(SS_ROOM, c); ss.set(SS_ROOM + '-at', String(at)); ss.set(SS_ROOM + '-nick', nick); // 새로고침 땐 이 탭이 쓰던 이름 그대로
  people = [me];
  enteredAt = Date.now();
  hidden = false; unread = 0;
  document.body.classList.remove('game-hidden');
  log.length = 0;
  note('', '채팅에 들어왔어요');
  link = joinMemo(c, onList, onMsg);
  link.track(me);
  document.body.classList.add('shared');
  render();
  listeners.room.forEach((f) => f(true));
}
function leave(silent = false) {
  if (!link) return;
  listOpen = !silent; // [목록]으로 나오면 목록이 보임
  link.untrack(); link.leave(); link = null;
  for (const t of gone.values()) clearTimeout(t);
  gone.clear();
  code = ''; me = null; people = [];
  ss.set(SS_ROOM, null); ss.set(SS_ROOM + '-at', null); ss.set(SS_ROOM + '-nick', null);
  document.body.classList.remove('shared');
  render();
  listeners.room.forEach((f) => f(false));

}

function onList(list) {
  if (!me) return;
  const cur = new Map();
  for (const m of list) {
    if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 16) continue;
    cur.set(m.id, { id: m.id, nick: str(m.nick, 10) || '손님', at: Number.isFinite(+m.at) ? +m.at : Date.now(), li: m.li ? 1 : 0, st: m.st === 'away' ? 'away' : 'on', aw: Number.isFinite(+m.aw) ? Math.min(+m.aw, Date.now()) : 0, pf: m.li ? okPf(m.pf) : '' });
  }
  cur.set(me.id, me);
  const before = new Map(people.map((p) => [p.id, p]));
  // 새로 온 사람
  for (const [id, p] of cur) {
    if (gone.has(id)) { clearTimeout(gone.get(id)); gone.delete(id); continue; }
    if (!before.has(id) && id !== me.id && Date.now() - enteredAt > 2500) note(id, '님이 들어왔어요', p.nick); // 들어온 직후 받는 명단(원래 있던 사람)은 안 셈
  }
  // 빠진 사람: 잠깐 기다렸다가 그래도 없으면 '닫았어요'
  for (const [id, p] of before) {
    if (cur.has(id) || gone.has(id)) continue;
    cur.set(id, p); // 기다리는 동안은 명단에 둠
    gone.set(id, setTimeout(() => {
      gone.delete(id);
      people = people.filter((x) => x.id !== id);
      note(id, '님이 나갔어요', p.nick);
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
  // 오른쪽 댓글 칸
  const side = $('side');
  // 대개편(12/17): [공유] 단추·창 없음 — 접힌 💬 채팅 탭이 늘 있고, 펼치면 방 밖 = 목록 · 방 안 = 게임 칸
  side.hidden = false;
  const open = me ? !hidden : listOpen;
  $('grip').hidden = !open;
  side.classList.toggle('folded', !open);
  if (!open) {
    stopPeek();
    side.innerHTML = `<button class="fold${dotOn ? ' dot' : ''}" id="fold" title="채팅 펼치기 (Esc)"><span class="ic">💬</span><span class="lbl">채팅</span><span class="badge" id="unread" hidden></span><span class="arr"></span></button>`;
    $('fold').onclick = () => toggleHide(false);
    badge();
    return;
  }
  if (!me) return renderList();
  const rm = roomOf(code);
  const th = $('thread');
  if (th && th.dataset.room === code && $('game')) {
    // 같은 방이면 틀은 그대로 두고 글자만 바꿈 — 게임 칸·입력 칸을 다시 만들면 치던 한글이 끊김(memo.md 10장 ①)
    $('th-n').textContent = `· ${people.length}명`;
    $('th-alone').hidden = people.length >= 2;
  } else {
    side.innerHTML = `<div class="thread" id="thread" data-room="${esc(code)}">
    <div class="th-hd"><span class="path">💬 채팅 · <a class="crumb" id="to-list" title="방에서 나와 목록으로">목록</a> › <b>${esc(rm?.name || '')}</b> <span class="muted" id="th-n">· ${people.length}명</span></span><button class="link fold-x" id="fold-x" title="채팅 칸 접기 (Esc)">접기</button></div>
    <div class="alone muted small" id="th-alone"${people.length < 2 ? '' : ' hidden'}>아직 혼자예요 — 다른 사람이 이 방을 열면 같이 해요</div>
    <div class="game" id="game"></div>
  </div>`;
  }
  $('to-list').onclick = () => leave();
  $('fold-x').onclick = () => toggleHide(true);
  listeners.list.forEach((f) => f(people)); // 게임 칸(#game) 다시 그리기
}
// ── 📋 목록: '표 1. 채팅방 현황' + '그림 1. 접속 현황' (문서 표·막대그래프 모양, 12/17 사용자) ──
//  목록을 보는 동안만(자리 비움이면 멈춤) 방 채널을 엿봄: 명단(presence) = 인원 · 진행자 소식('lg'·'lb') = 대기/진행 중
const peeks = new Map(); // 방 id → { link, ids:[], li:Set(닉네임), play, heard }
function startPeek() {
  for (const r of ROOMS) {
    if (r.soon || peeks.has(r.id)) continue;
    const pk = { link: null, ids: [], li: new Set(), play: false, heard: 0 };
    pk.link = joinMemo(r.id, (list) => {
      pk.ids = [...new Set(list.map((m) => m?.id).filter((x) => typeof x === 'string'))];
      pk.li = new Set(list.filter((m) => m?.li && typeof m.nick === 'string').map((m) => m.nick.trim().toLowerCase()));
      if (!pk.ids.length) pk.play = false;
      renderList();
    }, (m) => {
      if (!m || (m.t !== 'lg' && m.t !== 'lb')) return; // lb = 진행자 심장 박동(p = 판 진행 중)
      const play = m.t === 'lb' ? !!m.p : !!(m.s && typeof m.s === 'object' && typeof m.s.ph === 'string' && m.s.ph !== 'end');
      pk.heard = Date.now();
      if (play !== pk.play) { pk.play = play; renderList(); }
    });
    peeks.set(r.id, pk);
  }
}
function stopPeek() { for (const pk of peeks.values()) pk.link.leave(); peeks.clear(); }
const peekOf = (id) => peeks.get(id) || { ids: [], li: new Set(), play: false };
function renderList() {
  const side = $('side');
  if (me || !listOpen || !side) return;
  // 🌙 다른 창을 쓰는 동안(자리 비움)엔 엿보기를 멈춤 — 방 소식을 받을 필요가 없음(12/17 네트워크 아끼기). 돌아오면 다시
  if (online.mine?.st === 'away') { stopPeek(); return; }
  startPeek();
  const rows = ROOMS.map((r) => {
    if (r.soon) return `<tr class="off"><td>${esc(r.name)}</td><td>준비 중</td><td class="n">–</td><td class="tc">–</td></tr>`;
    const pk = peekOf(r.id), n = pk.ids.length, full = pk.li.size >= MAX_SEATS;
    const st = !n ? '빈 방' : pk.play ? '진행 중' : '대기';
    return `<tr><td>${esc(r.name)}</td><td>${st}</td><td class="n">${Math.min(pk.li.size, MAX_SEATS)}/${MAX_SEATS}${n > pk.li.size ? ` <span class="muted">+${n - pk.li.size}</span>` : ''}</td>
      <td class="tc"><button class="lnk" data-room="${r.id}" title="${full || pk.play ? '들어가서 구경해요' : '들어가요'}">${full || pk.play ? '보기' : '열기'}</button></td></tr>`;
  }).join('');
  // 접속 현황: 방마다 사람 수 + 문서만 보는 사람 + 자리 비움 (온라인 명단 기준)
  const ps = online.people, away = ps.filter((p) => p.st === 'away').length;
  const inRooms = ROOMS.filter((r) => !r.soon).map((r) => [r.short, peekOf(r.id).ids.length]);
  const docOnly = Math.max(0, ps.length - away - inRooms.reduce((a, [, n]) => a + n, 0));
  const bars = [...inRooms, ['문서만', docOnly], ['자리 비움', away, 'g']];
  const top = Math.max(4, ...bars.map((b) => b[1]));
  const step = Math.max(1, Math.ceil(top / 3));
  const ax = [0, step, step * 2, step * 3];
  const chart = bars.map(([l, n, g]) => `<div class="bar"><span>${esc(l)}</span><span class="tr"><i${g ? ' class="g"' : ''} style="width:${(n / ax[3]) * 100}%"></i></span><span>${n}명</span></div>`).join('');
  side.innerHTML = `<div class="thread sheet" id="thread">
    <div class="th-hd"><span class="path">💬 채팅 · <b>목록</b></span><button class="link fold-x" id="fold-x" title="채팅 칸 접기 (Esc)">접기</button></div>
    <div class="sh-bd">
      <div><div class="cap"><b>표 1.</b> 채팅방 현황</div>
      <table class="t"><tr><th>채팅방</th><th style="width:64px">상태</th><th style="width:58px" class="tc">인원</th><th style="width:44px"></th></tr>${rows}</table></div>
      <div><div class="cap"><b>그림 1.</b> 접속 현황 (${ps.length}명)</div>
      <div class="chart">${chart}<div class="axis"><span></span><div>${ax.map((x) => `<span>${x}</span>`).join('')}</div><span></span></div></div></div>
      <div class="note">채팅방을 열면 게임이 없을 땐 자유롭게 이야기해요. 방마다 ${MAX_SEATS}명까지 같이 하고, 그 위는 구경해요.</div>
    </div></div>`;
  $('fold-x').onclick = () => toggleHide(true);
  side.querySelectorAll('[data-room]').forEach((b) => { b.onclick = () => join(b.dataset.room); });
}

function badge() { const b = $('unread'); if (!b) return; b.hidden = !unread; b.textContent = unread > 99 ? '99+' : String(unread); }

// ── 🙈 숨기기 ──
export function toggleHide(force) {
  if (!me) { listOpen = typeof force === 'boolean' ? !force : !listOpen; render(); return true; }
  hidden = typeof force === 'boolean' ? force : !hidden;
  if (!hidden) unread = 0;
  document.body.classList.toggle('game-hidden', hidden);
  render();
  return true;
}

// ── 💬 채팅 열기 = 방 들어가기 (대개편 1단계, 12/17 — 예전 [공유] 창 없앰) ──
//  로그인 = 게임 닉네임 · 손님 = 게임에서 쓰던 이름(없으면 '손님'), 구경만
let joining = false;
async function join(room) {
  if (me || joining || !roomOf(room)) return;
  joining = true;
  const acc = await whoAmI();
  joining = false;
  if (me) return;
  const g = myNick();
  enter(acc || (g && !isBadNick(g) ? g : '손님'), !!acc, room);
  if (!acc) ui.toast('손님은 구경만 할 수 있어요 — 게임에 로그인하면 같이 해요');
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
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.modal-bg, .dd')) return;
    if (toggleHide()) e.preventDefault();
  });
  addEventListener('beforeunload', () => { if (link) { link.untrack(); link.leave(); } });
  const again = ss.get(SS_ROOM);
  const againNick = str(ss.get(SS_ROOM + '-nick'), 10) || myNick();
  render();
  const q = new URLSearchParams(location.search);
  if (q.has('liar')) ss.set('memo-qm', '1');
  if (ss.get('memo-qm')) { const ed = $('ed'); if (ed) ed.dataset.ph = QM_GUIDE; } // 빠른 매치로 온 탭: 빈 문서에 회색 안내(글자를 치면 사라짐)
  if (q.has('liar')) { // ⚡ 빠른 매치 [📝 빈 문서]에서 열림 → 목록을 펼치고 2초 뒤 '모이는 중인 방'에 저절로 들어감
    history.replaceState(null, '', location.pathname + (q.get('acct') ? `?acct=${q.get('acct')}` : ''));
    listOpen = true; render();
    setTimeout(() => { if (!me && listOpen) join(bestRoom()); }, 2000);
  } else if (roomOf(again) && againNick) whoAmI().then((acc) => { if (!me) enter(acc || againNick, !!acc, again); }); // 새로고침 → 그 방에 다시 들어감
  online.on(() => { renderList(); syncSt(); }); // 접속 현황 그래프 고치기 · 내 자리 비움을 방에도
}
// 빠른 매치: 게임 중이 아니고 자리가 남은 방 중 사람이 가장 많은 방(없으면 자리가 남은 첫 방)
function bestRoom() {
  const rs = ROOMS.filter((r) => !r.soon).map((r) => ({ r, pk: peekOf(r.id) })).filter((x) => x.pk.li.size < MAX_SEATS);
  const wait = rs.filter((x) => !x.pk.play).sort((a, b) => b.pk.li.size - a.pk.li.size);
  return (wait[0] || rs[0] || { r: ROOMS[0] }).r.id;
}
