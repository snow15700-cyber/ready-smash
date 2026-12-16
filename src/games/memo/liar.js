// 🕵️ 라이어 게임 (docs/dev/memo.md 3장, 3단계) — 오른쪽 댓글 칸 안 #game 자리에서
//  - 방 하나·인원 제한 없음(12/16 사용자) · 3명부터 · 로그인한 사람만 참가, 손님은 구경 · 모두 같은 제시어, 라이어 한 명만 모름(분류는 모두 앎)
//  - 판이 끝나면 20초 뒤 다음 판 저절로(처음엔 3명 모이고 15초) · 중간에 온 사람은 구경하다 다음 판부터 저절로 참가
//  - 지난 판에 차례도 넘기고(시간 지남) 투표도 안 한 사람 = '쉬는 중' → 다음 판에서 빠짐, [다음 판 참가]를 누르면 돌아옴
//  - 차례대로 한 줄 설명(30자, 60초) → 한 바퀴 돌 때마다 '한 바퀴 더 / 바로 투표' 투표(15초, 더 많은 쪽 · 같으면 바로 투표 · 3바퀴까지 — 12/16 사용자)
//    → 투표(30초) → 가장 많이 뽑힌 사람이 라이어면 라이어가 제시어 맞히기(주관식 20자, 40초 — 12/16 사용자: 객관식은 너무 쉬움)
//  - 3-2 💰 서버가 판을 정함(supabase/132): 라이어·제시어는 서버만 알고 각자 자기 역할만 받음(liar_role) · 투표·맞히기·결과·코인도 서버
//    코인 = 모두 30+10n · 이긴 쪽 +20+5n · 하루 30판 (n = 참가 인원)
//  - 진행자 = 로그인한 사람 중 먼저 들어온 사람(판 중이면 그 판 참가자 중) — 시계·차례를 정해 모두에게 보냄('lg'), 서버 단계 넘기기(deal·vote_open·tally)
//    참가자 동작('la')은 설명 글(say)·답글(re)·반응(rx)은 진행자에게, 투표·맞히기는 각자 서버에 + 진행자에게 알림
//  - 3-1c 💬 답글 + 반응(12/16 사용자 A안): 아무 설명(또는 맨 위 '토론')에 답글 30자 — 언제든(설명 중·투표 중·끝난 뒤),
//    이번 판 참가자만(끝난 뒤엔 로그인한 사람 모두) · 2초에 1번 · 반응 😂🤔👀은 구경꾼·손님도
//  - 🔒 내 제시어·라이어 여부는 가려 두고 눌러야 보임(다시 누르면 가림 — 옆 사람이 화면을 볼 수 있어서, 12/16 사용자)
//  - 댓글 칸을 접어 두면 새 설명·답글 수를 빨간 숫자로(share.addUnread)
import { share, whoAmI, rpc, token } from './share.js';
import { CATS, catById } from './words.js';
import { isHidden, hideNick } from '../../ui/plazaHide.js';

export const MIN_PLAYERS = 3, MAX_TEXT = 30;
const JOIN_MAX = 10e3; // 모두 '참가했어요'를 알릴 때까지 최대 기다림(느린 인터넷)
const TALK_MS = 60e3, MORE_MS = 15e3, MAX_LAPS = 3, VOTE_MS = 30e3, GUESS_MS = 40e3, BEAT_MS = 3000, JOIN_MS = 2500;
const FIRST_MS = 15e3, NEXT_MS = 20e3; // 처음 3명 모였을 때 / 판 끝난 뒤 다음 판까지
const RX = ['😂', '🤔', '👀'], CHAT_GAP = 2000, MAX_RE = 30; // 반응 · 답글 간격 · 한 댓글에 답글 최대

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const firstChar = (n) => [...(n || '?')][0];
const lc = (n) => String(n || '').trim().toLowerCase();

// 금칙어 (서버 pingpong__bad_text·localServer BAD_TEXT와 같은 목록) — 받는 쪽에서 글 전체를 ●●●로
const BAD_TEXT = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새끼', '미친놈', '미친년', '지랄', '섹스', 'fuck', 'shit', 'bitch'];
export const isBadText = (t) => { const flat = String(t || '').toLowerCase().replace(/[\s_.,!?~\-0-9]/g, ''); return BAD_TEXT.some((w) => flat.includes(w)); };

// S = 게임 상태(모두 같은 것, 비밀 없음) · null이면 대기
//  { n(판 번호), gid(서버 판), by(만든 진행자 id), ph: 'join'|'talk'|'more'|'prevote'|'vote'|'guess'|'end', cat, order:[id], names:{id:nick}, laps, turn,
//    more:{id:1|0}(한 바퀴 더 투표), said:[{id,tx,skip}], rc(답글 수 누적), re:{키:[{id,tx}]}, rx:{키:{😂:[id]}} (키 = 'h' 맨 위 토론 | said 번호), votes:{id:id}(보이기용), top, res:{win, why, liar(id), word, guess, votes:[{id,n}]} }
let S = null;
let until = 0;              // 이번 단계 끝나는 시각(내 시계)
let setup = { cat: 'any' }; // 진행자가 고르는 것
let peek = false;           // 🔒 내 제시어 보이기(판마다 가린 채로 시작)
let seen = { gid: null, total: 0 }; // 접어 둔 동안 새 글 세기
const draft = { say: '', re: '', guess: '' };
let typing = false;
let replyTo = null;         // 답글 달 곳(키) — null = 가장 최근 설명
let lastChat = 0;           // 내가 마지막으로 답글 단 시각
const chatAt = new Map();   // (진행자) 사람별 마지막 답글 시각
let lastBeat = 0, lastSent = '';
let nextUntil = 0;          // 다음 판 저절로 시작하는 시각(0 = 아직 아님)
let away = [];              // 쉬는 중인 사람 id (진행자가 정해서 모두에게)
let verified = null;        // 내 로그인 닉네임(서버 확인) | null
let busy = false, lastTry = 0, joinEnd = 0, lastIn = 0; // 진행자 서버 부름 겹치지 않게
const mine = { gid: null, joined: false, role: null, pay: null, vote: null, asking: false }; // 이번 판 내 것 (서버에서 받음)

const meId = () => share.me?.id;
const nameOf = (id) => S?.names?.[id] || share.people.find((p) => p.id === id)?.nick || '?';
const present = (id) => share.people.some((p) => p.id === id);
// 참가할 사람: 로그인 + 쉬는 중 아님 · 같은 계정이 창 여러 개면 먼저 들어온 창 하나만(서버는 계정 하나 = 한 명)
const players = () => { const seen = new Set(); return share.people.filter((p) => p.li && !away.includes(p.id) && !seen.has(lc(p.nick)) && seen.add(lc(p.nick))); };
const dupMe = () => !!share.me?.li && share.people.findIndex((p) => p.li && lc(p.nick) === lc(share.me.nick)) !== share.people.findIndex((p) => p.id === meId());
const inGame = () => !!S && S.ph !== 'end' && S.ph !== 'join' && S.order.includes(meId());
const turnId = () => (S && S.ph === 'talk' ? S.order[S.turn % S.order.length] : null);
const idOfNick = (n) => share.people.find((p) => p.li && lc(p.nick) === lc(n))?.id || `n:${n}`; // 없는 사람 = 'n:닉네임'(나간 사람)
// 진행자: 판이 돌고 있으면 그 판 참가자 중 먼저 온 사람(서버에 단계를 넘길 수 있어야 하니까), 아니면 로그인한 사람 중 먼저 온 사람
function hostP() {
  if (S && S.ph === 'join' && present(S.by)) return share.people.find((p) => p.id === S.by);
  if (S && S.ph !== 'end' && S.ph !== 'join') { const h = share.people.find((p) => p.li && S.order.includes(p.id)); if (h) return h; }
  return share.people.find((p) => p.li) || null;
}
const isHost = () => !!meId() && hostP()?.id === meId();
const call = (fn, args = {}) => rpc(`pingpong_liar_${fn}`, { p_token: token(), ...args });

// ── 진행자: 진행 ──
function broadcast() {
  if (!isHost()) return;
  share.send({ t: 'lg', s: S, setup, away, left: Math.max(0, until - Date.now()), next: nextUntil ? Math.max(0, nextUntil - Date.now()) : 0 });
  lastBeat = Date.now();
}
function changed() { broadcast(); render(); }

async function start() {
  if (busy) return;
  if (players().length < MIN_PLAYERS) return share.ui.toast(`로그인한 사람이 ${MIN_PLAYERS}명 있어야 시작할 수 있어요`);
  busy = true;
  const r = await call('start', { p_cat: setup.cat === 'any' || catById(setup.cat) ? setup.cat : 'any' });
  busy = false;
  if (r?.status !== 'ok') { nextUntil = Date.now() + NEXT_MS; share.ui.toast('서버에 연결하지 못했어요 — 잠시 뒤 다시 해요'); return changed(); }
  nextUntil = 0;
  S = { n: (S?.n || 0) + 1, gid: r.game, by: meId(), ph: 'join', cat: r.cat, order: [], names: {}, laps: 1, more: {}, in: [meId()],
    turn: 0, rc: 0, said: [], re: {}, rx: {}, votes: {}, top: null, res: null };
  replyTo = null;
  until = Date.now() + JOIN_MS; joinEnd = Date.now() + JOIN_MAX;
  Object.assign(mine, { gid: r.game, joined: true, role: null, pay: null, vote: null });
  changed();
}
function dealt(r) { // 서버가 나눠 줌 → 순서·이름
  if (r.phase === 'end') return setEnd(r);
  S.order = r.order.map(idOfNick);
  S.names = Object.fromEntries(r.order.map((n) => [idOfNick(n), n]));
  S.cat = r.cat;
  S.ph = 'talk';
  until = Date.now() + TALK_MS;
  skipAway();
}
function nextTurn() {
  S.turn++;
  if (S.turn >= S.order.length * S.laps) { // 한 바퀴 끝 → 한 바퀴 더? (3바퀴까지)
    if (S.laps < MAX_LAPS) { S.ph = 'more'; S.more = {}; until = Date.now() + MORE_MS; } else { S.ph = 'prevote'; until = 0; }
    return;
  }
  until = Date.now() + TALK_MS;
  skipAway();
}
function skipAway() { // 나간 사람 차례는 바로 넘김
  while (S.ph === 'talk' && !present(turnId())) { S.said.push({ id: turnId(), tx: '', skip: 2 }); nextTurn(); }
}
function voters() { return S.order.filter(present); }
function moreDone() { // 한 바퀴 더(1) 표가 바로 투표(0)보다 많으면 한 바퀴 더, 같으면 바로 투표
  const v = Object.values(S.more || {}), yes = v.filter((x) => x === 1).length, no = v.length - yes;
  if (yes > no) { S.laps++; S.ph = 'talk'; until = Date.now() + TALK_MS; skipAway(); }
  else { S.ph = 'prevote'; until = 0; }
}
const lapStep = () => `${Math.floor(S.turn / S.order.length) + 1}바퀴 · ${(S.turn % S.order.length) + 1}/${S.order.length}`;
function tallied(r) {
  if (r.phase === 'guess') { S.ph = 'guess'; S.top = idOfNick(r.top); until = Date.now() + GUESS_MS; }
  else if (r.phase === 'end') setEnd(r);
}
function setEnd(r) {
  // 차례도 시간 지남 + 투표도 안 한 사람 → 쉬는 중 (다음 판에서 빠짐)
  if (r.win !== 'none') for (const id of S.order) if (S.said.some((x) => x.id === id && x.skip === 1) && !S.votes[id] && !away.includes(id) && present(id)) away.push(id);
  S.ph = 'end';
  S.res = { win: r.win, why: r.why, top: r.top ? idOfNick(r.top) : null, liar: r.liar ? idOfNick(r.liar) : null, word: r.word || '', guess: r.guess || '',
    votes: (r.votes || []).map((v) => ({ id: idOfNick(v.nick), n: v.n })) };
  for (const id of [S.res.top, S.res.liar, ...S.res.votes.map((v) => v.id)]) if (id?.startsWith('n:')) S.names[id] = id.slice(2);
  until = 0;
}
// 서버 단계 넘기기 (진행자만, 1초에 한 번까지)
async function step(fn, apply) {
  if (busy || Date.now() - lastTry < 1000) return;
  busy = true; lastTry = Date.now();
  const gid = S.gid;
  const r = await call(fn, { p_game: gid });
  busy = false;
  if (!S || S.gid !== gid) return;
  if (r?.status === 'ok') { apply(r); changed(); }
  else if (r?.status === 'not_player' || r?.status === 'no_game') { S.ph = 'end'; S.res = { win: 'none', why: 'error', votes: [] }; changed(); }
}
function hostAct(from, a, v) {
  if (a === 'in') { if (S?.ph === 'join' && !(S.in ||= []).includes(from)) { S.in.push(from); changed(); } return; }
  if (a === 'back') { if (away.includes(from)) { away = away.filter((x) => x !== from); changed(); } return; }
  if (a === 're' || a === 'rx') return hostChat(from, a, v);
  if (!S || S.ph === 'end') return;
  if (a === 'say' && S.ph === 'talk' && from === turnId()) {
    const tx = str(v, MAX_TEXT);
    if (!tx) return;
    S.said.push({ id: from, tx });
    nextTurn();
  } else if (a === 'more' && S.ph === 'more' && S.order.includes(from) && (v === 1 || v === 0)) {
    (S.more ||= {})[from] = v;
  } else if (a === 'vote' && S.ph === 'vote' && S.order.includes(from) && S.order.includes(v) && v !== from) {
    S.votes[from] = v; // 보이기용(진짜 표는 각자 서버에)
  } else if (a === 'guess' && S.ph === 'guess') {
    lastTry = 0; step('tally', tallied); return; // 라이어가 서버에 골랐다고 함 → 결과 받아 오기
  } else return;
  changed();
}
const keyOk = (k) => k === 'h' || (/^\d+$/.test(String(k)) && +k < S.said.length && !S.said[+k].skip);
const canChat = (id) => { // 답글 쓸 수 있는 사람
  const p = share.people.find((x) => x.id === id);
  if (!p?.li || !S || S.ph === 'join') return false;
  return S.ph === 'end' || S.order.includes(id);
};
function hostChat(from, a, v) {
  if (!S || !v || typeof v !== 'object' || !keyOk(v.k) || !present(from)) return;
  const k = String(v.k);
  if (a === 're') {
    const tx = str(v.tx, MAX_TEXT), now = Date.now();
    if (!tx || !canChat(from) || now - (chatAt.get(from) || 0) < CHAT_GAP - 300) return;
    chatAt.set(from, now);
    (S.re[k] ||= []).push({ id: from, tx });
    S.rc = (+S.rc || 0) + 1;
    if (S.re[k].length > MAX_RE) S.re[k].shift();
  } else {
    if (!RX.includes(v.e)) return;
    const box = ((S.rx[k] ||= {})[v.e] ||= []);
    const i = box.indexOf(from);
    if (i >= 0) box.splice(i, 1); else box.push(from);
  }
  changed();
}
function hostTick() {
  if (!isHost() || !share.code) return;
  if (S && S.ph !== 'end') {
    const now = Date.now();
    if (S.ph === 'join') { // 2.5초 뒤 + 모두 참가 알림이 오면(늦어도 10초) 나눠 주기
      const ready = players().every((p) => (S.in || []).includes(p.id));
      if (now >= until && (ready || now >= joinEnd)) step('deal', dealt);
      return beat();
    }
    if ((S.ph === 'talk' || S.ph === 'more') && voters().length < 2) { step('abort', setEnd); return beat(); } // 다 나가고 혼자 → 코인 없이 끝
    if (S.ph === 'talk') {
      if (now >= until) { S.said.push({ id: turnId(), tx: '', skip: 1 }); nextTurn(); return changed(); }
      if (!present(turnId())) { skipAway(); return changed(); }
    }
    if (S.ph === 'more' && (now >= until || voters().every((id) => id in S.more))) { moreDone(); return changed(); }
    if (S.ph === 'prevote') step('vote_open', () => { S.ph = 'vote'; S.votes = {}; until = Date.now() + VOTE_MS; });
    if (S.ph === 'vote' && (now >= until || voters().every((id) => S.votes[id]))) step('tally', tallied);
    if (S.ph === 'guess' && now >= until) step('tally', tallied);
  } else {
    // 대기·결과 화면: 3명 모이면 다음 판 저절로
    const enough = players().length >= MIN_PLAYERS;
    if (!enough && nextUntil) { nextUntil = 0; return changed(); }
    if (enough && !nextUntil) { nextUntil = Date.now() + (S ? NEXT_MS : FIRST_MS); return changed(); }
    if (enough && Date.now() >= nextUntil) return start();
  }
  away = away.filter(present);
  beat();
}
function beat() { if (Date.now() - lastBeat > BEAT_MS) broadcast(); } // 늦게 온 사람·새로고침한 사람도 따라오게

// ── 모두: 내 것 서버에서 받기 (참가·역할·코인) ──
async function syncMine() {
  if (!S?.gid || mine.asking || !share.me?.li) return;
  if (mine.gid !== S.gid) { Object.assign(mine, { gid: S.gid, joined: false, role: null, pay: null, vote: null }); peek = false; }
  const gid = S.gid;
  let fn = null;
  if (S.ph === 'join' && mine.joined && !(S.in || []).includes(meId()) && Date.now() - lastIn > 1000) { lastIn = Date.now(); act('in'); } // 진행자에게 '참가했어요'(못 받았으면 다시)
  if (S.ph === 'join' && !mine.joined && !away.includes(meId()) && !dupMe()) fn = 'join';
  else if (S.ph !== 'join' && S.ph !== 'end' && S.order.includes(meId()) && !mine.role) fn = 'role';
  else if (S.ph === 'end' && S.order.includes(meId()) && !mine.pay && S.res?.win !== 'none') fn = 'tally';
  if (!fn) return;
  mine.asking = true;
  const r = await call(fn, { p_game: gid });
  mine.asking = false;
  if (mine.gid !== gid) return;
  if (fn === 'join') { mine.joined = r?.status === 'ok' || r?.status === 'late'; if (r?.status === 'ok') { lastIn = Date.now(); act('in'); } }
  else if (fn === 'role' && r?.status === 'ok') { mine.role = { liar: !!r.liar, word: str(r.word, 20) }; render(); }
  else if (fn === 'tally' && r?.status === 'ok' && r.me) { mine.pay = { ...r.me, total: r.coins }; render(); }
  else if (fn === 'role' && r?.status === 'not_player') mine.role = { none: true };
}
async function vote(id) {
  if (!inGame() || S.ph !== 'vote' || id === meId()) return;
  mine.vote = id;
  render();
  const r = await call('vote', { p_game: S.gid, p_nick: nameOf(id) });
  if (r?.status !== 'ok') { share.ui.toast('투표를 못 했어요 — 다시 눌러 주세요'); mine.vote = null; render(); return; }
  act('vote', id);
}
let guessing = false;
async function guess(w) {
  if (S?.ph !== 'guess' || !mine.role?.liar || guessing) return;
  if (isBadText(w)) return share.ui.toast('그 말은 쓸 수 없어요');
  guessing = true;
  const r = await call('guess', { p_game: S.gid, p_word: w });
  guessing = false;
  if (r?.status !== 'ok') return share.ui.toast(r?.status === 'phase' ? '시간이 지났어요' : '보내지 못했어요 — 다시 눌러 주세요');
  draft.guess = '';
  act('guess', w);
}

// ── 모두: 받기·보내기 ──
function act(a, v) {
  if (!S && a !== 'back') return;
  if (isHost()) hostAct(meId(), a, v);
  else share.send({ t: 'la', n: S?.n || 0, a, v });
}
function onMsg(m) {
  if (m.t === 'la') { if (isHost() && typeof m.a === 'string' && (m.a === 'back' || (S && m.n === S.n))) hostAct(m.from, m.a, m.v); return; }
  if (m.t !== 'lg') return;
  const s = m.s && typeof m.s === 'object' ? m.s : null;
  if (s && !(Array.isArray(s.order) && Array.isArray(s.said) && typeof s.ph === 'string' && catById(s.cat) && typeof s.gid === 'string')) return;
  if (s) { if (!Array.isArray(s.in)) s.in = []; for (const k of ['re', 'rx', 'more']) if (!s[k] || typeof s[k] !== 'object') s[k] = {}; if (!(+s.laps >= 1)) s.laps = 1; }
  if (s && S && s.gid !== S.gid) replyTo = null;
  // 진행은 진행자 것만 (판이 바뀌는 순간엔 새 판을 연 사람 것도)
  const h = hostP();
  if (m.from !== h?.id && !(s && s.ph === 'join' && s.by === m.from)) return;
  const key = JSON.stringify([s, m.setup, m.away, !!m.next]);
  until = Date.now() + Math.min(Math.max(+m.left || 0, 0), TALK_MS);
  nextUntil = +m.next > 0 ? Date.now() + Math.min(+m.next, NEXT_MS) : 0;
  away = Array.isArray(m.away) ? m.away.filter((x) => typeof x === 'string').slice(0, 100) : [];
  if (key === lastSent) return updateClock(); // 같은 내용(심장 박동)이면 시계만
  lastSent = key;
  S = s;
  if (m.setup && typeof m.setup === 'object') setup = { cat: m.setup.cat === 'any' || catById(m.setup.cat) ? m.setup.cat : 'any' };
  render();
}

// ── 그리기 ── (#game은 share.render가 다시 만들 수 있어서 매번 통째로 그림 · 쓰던 글과 커서는 지킴)
function av(id) {
  const p = share.people.find((x) => x.id === id);
  return `<span class="av sm" style="background:${p ? share.colorOf(id) : '#9aa0a6'}">${esc(firstChar(nameOf(id)))}</span>`;
}
function showText(id, tx) {
  if (isHidden(nameOf(id))) return '<span class="muted">숨긴 사람의 댓글</span>';
  return isBadText(tx) ? '●●●' : esc(tx);
}
function needMe() {
  if (!inGame()) return false;
  if (S.ph === 'talk') return turnId() === meId();
  if (S.ph === 'vote') return !mine.vote;
  if (S.ph === 'more') return !(meId() in (S.more || {}));
  if (S.ph === 'guess') return !!mine.role?.liar;
  return false;
}
function countUnread() { // 접어 둔 동안 새로 달린 설명·답글 수
  if (!S) return;
  const total = S.said.filter((x) => !x.skip).length + (+S.rc || 0);
  if (share.hidden) { const add = S.gid === seen.gid ? Math.max(0, total - seen.total) : total; if (add > 0) share.addUnread(add); }
  seen = { gid: S.gid, total };
}
function render() {
  countUnread();
  share.dot(share.hidden && needMe());
  const g = $('game');
  if (!g || !share.me) return;
  let h = '';
  if (S) {
    const cat = catById(S.cat);
    const joined = S.order.includes(meId());
    const role = mine.gid === S.gid ? mine.role : null;
    const secret = S.ph === 'join' ? (mine.joined ? '참가했어요 — 곧 시작해요' : share.me.li && !away.includes(meId()) && !dupMe() ? '참가하는 중…' : '구경 중이에요')
      : !joined ? (share.me.li ? '구경 중 — 다음 판부터 같이 해요' : '구경 중이에요')
      : !role || role.none ? '받는 중…' : null;
    const lock = secret != null ? `<div class="t lock">🔒 나만 보임 · ${secret}</div>`
      : `<button class="peek${peek ? ' on' : ''}" id="lg-peek" title="${peek ? '눌러서 가리기' : '눌러서 보기'}">🔒 ${peek ? (role.liar ? '나는 <b>라이어</b> — 제시어를 몰라요. 들키지 않게!' : `제시어 · <b>${esc(role.word)}</b>`)
        : '내 제시어 — <u>눌러서 보기</u>'}${peek ? ' <span class="muted small">· 가리기</span>' : ''}</button>`;
    h += `<div class="c lg-top">${av(S.order[0] || hostP()?.id)}<div><b>토론</b><small>라이어 게임 ${S.n}판${S.order.length ? ` · ${S.order.length}명` : ''}</small>
      <div class="t">주제: <b>${esc(cat.name)}</b> · 한 줄씩 의견 부탁해요</div>
      ${S.ph !== 'end' ? lock : ''}${S.ph !== 'join' ? extras('h') : ''}</div></div>`;
    h += S.said.map((x, i) => x.skip
      ? `<div class="c sys"><div class="t">${esc(nameOf(x.id))} 님 ${x.skip === 2 ? '자리 비움' : '시간 지남'} — 넘어감</div></div>`
      : `<div class="c said" data-id="${esc(x.id)}">${av(x.id)}<div class="g1"><b>${esc(nameOf(x.id))}</b><small class="tag">설명</small><button class="more" data-more="${esc(x.id)}" title="더 보기">⋯</button>
         <div class="t">${showText(x.id, x.tx)}</div>${extras(i)}</div></div>`).join('');
    if (S.ph === 'talk') {
      const who = turnId();
      const step = lapStep();
      if (who !== meId()) h += `<div class="c sys"><div class="t">${esc(nameOf(who))} 님이 입력 중 <span class="turn-dots"><i></i><i></i><i></i></span> <span class="muted">${step}</span></div><small class="clk">${mmss(until - Date.now())}</small></div>`;
    } else if (S.ph === 'more') {
      const v = Object.values(S.more || {}), yes = v.filter((x) => x === 1).length, my = S.more?.[meId()];
      h += `<div class="c sys"><div class="t">${S.laps}바퀴 끝 — 한 바퀴 더 할까요? · ${v.length}/${voters().length}명</div><small class="clk">${mmss(until - Date.now())}</small></div>`;
      h += `<div class="poll${joined ? '' : ' off'}">${[[1, '🔁 한 바퀴 더', yes], [0, '🗳️ 바로 투표', v.length - yes]].map(([x, l, n]) =>
        `<label class="${my === x ? 'on' : ''}" data-more-v="${x}"><input type="radio" name="lg-m" ${my === x ? 'checked' : ''} ${joined ? '' : 'disabled'} /> ${l}<span class="muted small" style="margin-left:auto">${n}</span></label>`).join('')}</div>`;
    } else if (S.ph === 'prevote') {
      h += `<div class="c sys"><div class="t">투표 준비 중 <span class="turn-dots"><i></i><i></i><i></i></span></div></div>`;
    } else if (S.ph === 'vote') {
      const done = voters().filter((id) => S.votes[id]).length;
      h += `<div class="c sys"><div class="t">이 중 누가 다를까요? · ${done}/${voters().length}명</div><small class="clk">${mmss(until - Date.now())}</small></div>`;
      h += `<div class="poll${joined ? '' : ' off'}">${S.order.filter((id) => id !== meId()).map((id) =>
        `<label class="${mine.vote === id ? 'on' : ''}" data-vote="${esc(id)}"><input type="radio" name="lg-v" ${mine.vote === id ? 'checked' : ''} ${joined ? '' : 'disabled'} /> ${av(id)} ${esc(nameOf(id))}</label>`).join('')}</div>`;
    } else if (S.ph === 'guess') {
      h += `<div class="c sys"><div class="t"><b>${esc(nameOf(S.top))}</b> 님이 가장 많이 뽑혔어요 — 라이어가 맞아요! 마지막 기회: 제시어 맞히기</div><small class="clk">${mmss(until - Date.now())}</small></div>`;
      h += mine.role?.liar && mine.gid === S.gid
        ? `<div class="mine turn"><input id="lg-guess" maxlength="20" placeholder="제시어가 뭘까요? (주관식)" autocomplete="off" /><div class="row"><span>마지막 기회 · 한 번만</span><button id="lg-gsend">맞히기</button></div></div>`
        : `<div class="c sys"><div class="t">${esc(nameOf(S.top))} 님이 제시어를 고르는 중 <span class="turn-dots"><i></i><i></i><i></i></span></div></div>`;
    } else if (S.ph === 'end') {
      h += resultHtml();
    }
    h += composer();
  }
  if (!S || S.ph === 'end') h += lobbyHtml();
  else if (S.ph === 'join') h += `<div class="c sys"><div class="t">참가하는 사람을 모으는 중 <span class="turn-dots"><i></i><i></i><i></i></span> <span class="muted">${(S.in || []).length}/${Math.max(players().length, (S.in || []).length)}</span></div></div>`;
  // 쓰던 글·커서 지키기
  const old = document.activeElement?.id === 'lg-say' || document.activeElement?.id === 'lg-guess' ? document.activeElement : null;
  const keep = old ? [old.id, old.selectionStart, old.selectionEnd] : null;
  const box = $('side'), atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 60; // 맨 아래를 보고 있을 때만 따라 내려감
  g.innerHTML = h;
  const say = $('lg-say');
  if (say) {
    const mode = say.dataset.mode;
    say.value = draft[mode];
    if ((keep && keep[0] === 'lg-say') || (typing && !keep)) { say.focus({ preventScroll: true }); if (keep) say.setSelectionRange(keep[1], keep[2]); }
    say.oninput = () => { draft[mode] = say.value; };
    say.onfocus = () => { typing = true; };
    say.onblur = () => { typing = false; };
    say.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendSay(); } };
    $('lg-send').onclick = sendSay;
  }
  g.querySelectorAll('[data-reply]').forEach((el) => { el.onclick = () => { replyTo = el.dataset.reply; render(); $('lg-say')?.focus({ preventScroll: true }); }; });
  g.querySelectorAll('[data-rx]').forEach((el) => { el.onclick = () => { const [k, e] = el.dataset.rx.split('|'); act('rx', { k, e }); }; });
  const rt = $('lg-rt');
  if (rt) rt.onclick = () => { replyTo = null; render(); };
  g.querySelectorAll('[data-more-v]').forEach((el) => { el.onclick = (e) => { e.preventDefault(); if (inGame() && S.ph === 'more') act('more', +el.dataset.moreV); }; });
  const pk = $('lg-peek');
  if (pk) pk.onclick = () => { peek = !peek; render(); };
  g.querySelectorAll('[data-vote]').forEach((el) => { el.onclick = (e) => { e.preventDefault(); vote(el.dataset.vote); }; });
  const gIn = $('lg-guess');
  if (gIn) {
    gIn.value = draft.guess;
    if (!keep || keep[0] === 'lg-guess') { gIn.focus({ preventScroll: true }); if (keep) gIn.setSelectionRange(keep[1], keep[2]); }
    gIn.oninput = () => { draft.guess = gIn.value; };
    const go = () => { const w = str(gIn.value, 20); if (w) guess(w); };
    gIn.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } };
    $('lg-gsend').onclick = go;
  }
  const back = $('lg-back');
  if (back) back.onclick = () => act('back');
  g.querySelectorAll('[data-more]').forEach((el) => { el.onclick = () => moreMenu(el.dataset.more); });
  const st = $('lg-start');
  if (st) {
    $('lg-cat').onchange = (e) => { setup.cat = e.target.value; broadcast(); };
    st.onclick = start;
  }
  if (box && atBottom && S) box.scrollTop = box.scrollHeight;
}
// 답글 칸 + 반응 줄 (키 = 'h' | said 번호)
function extras(k) {
  const rx = S.rx?.[k] || {}, re = S.re?.[k] || [];
  const btns = RX.map((e) => { const n = rx[e]?.length || 0, on = rx[e]?.includes(meId()); return `<button class="rx${on ? ' on' : ''}${n ? '' : ' z'}" data-rx="${k}|${e}">${e}${n ? ` ${n}` : ''}</button>`; }).join('');
  const reply = canChat(meId()) ? `<button class="link rp" data-reply="${k}">답글</button>` : '';
  return `<div class="rxs">${btns}${reply}</div>` + (re.length ? `<div class="res-list">${re.map((x) =>
    `<div class="re" data-id="${esc(x.id)}"><b>${esc(nameOf(x.id))}</b> ${showText(x.id, x.tx)}<button class="more" data-more="${esc(x.id)}" title="더 보기">⋯</button></div>`).join('')}</div>` : '');
}
function lastKey() { for (let i = S.said.length - 1; i >= 0; i--) if (!S.said[i].skip) return String(i); return 'h'; }
function composer() {
  if (S.ph === 'join') return '';
  const myTurn = S.ph === 'talk' && turnId() === meId();
  if (myTurn) {
    const step = lapStep();
    return `<div class="mine turn"><input id="lg-say" data-mode="say" maxlength="${MAX_TEXT}" placeholder="설명 달기 (${MAX_TEXT}자) — 내 차례" autocomplete="off" /><div class="row"><span>내 차례 ${step} · <span class="clk">${mmss(until - Date.now())}</span></span><button id="lg-send">설명</button></div></div>`;
  }
  if (!canChat(meId())) return '';
  const k = replyTo != null && keyOk(replyTo) ? String(replyTo) : lastKey();
  const to = k === 'h' ? '토론' : `${nameOf(S.said[+k].id)} 님 설명`;
  return `<div class="mine"><input id="lg-say" data-mode="re" data-k="${k}" maxlength="${MAX_TEXT}" placeholder="답글 달기 (${MAX_TEXT}자)" autocomplete="off" /><div class="row"><span>↳ ${esc(to)}에 ${replyTo != null ? '<button class="link" id="lg-rt" title="가장 최근 설명으로">✕</button>' : ''}</span><button id="lg-send">답글</button></div></div>`;
}
function sendSay() {
  const el = $('lg-say');
  const tx = str(el?.value, MAX_TEXT);
  if (!tx) return;
  if (isBadText(tx)) { share.ui.toast('그 말은 쓸 수 없어요'); return; }
  if (el.dataset.mode === 're') {
    if (Date.now() - lastChat < CHAT_GAP) { share.ui.toast('조금 천천히 써 주세요'); return; }
    lastChat = Date.now();
    draft.re = '';
    replyTo = null;
    act('re', { k: el.dataset.k, tx });
    return;
  }
  draft.say = '';
  act('say', tx);
}
function resultHtml() {
  const r = S.res || {};
  if (r.win === 'none') return `<div class="c sys"><div class="t">${r.why === 'few' ? '참가한 사람이 3명이 안 돼서 이번 판은 쉬어요 (같은 계정은 한 명으로 세요)' : r.why === 'error' ? '서버와 연결이 끊겨 이번 판은 끝났어요' : '사람들이 나가서 이번 판은 끝났어요'}</div></div>`;
  const liar = nameOf(r.liar);
  const head = r.win === 'liar' ? `라이어 <b>${esc(liar)}</b> 님 승리!` : '시민 승리!';
  const why = {
    tie: '투표가 한 사람에게 모이지 않았어요', wrong: `<b>${esc(nameOf(r.top))}</b> 님은 라이어가 아니었어요`,
    guessed: `라이어가 '${esc(r.guess)}'(으)로 제시어를 맞혔어요`, missed: `라이어의 답 '${isBadText(r.guess) ? '●●●' : esc(r.guess)}' — 틀림`, timeout: '라이어가 시간 안에 못 골랐어요',
  }[r.why] || '';
  const votes = (r.votes || []).map((v) => `${esc(nameOf(v.id))} ${v.n}표${v.id === r.liar ? ' 🕵️' : ''}`).join(' · ');
  const iWon = S.order.includes(meId()) && ((r.win === 'liar') === (r.liar === meId()));
  const pay = mine.gid === S.gid && mine.pay ? `<div class="t muted small">🪙 ${mine.pay.coins > 0 ? `+${mine.pay.coins}` : '오늘 코인 판 수를 다 썼어요'} · 오늘 ${Math.min(mine.pay.day_games, mine.pay.day_cap)}/${mine.pay.day_cap}판</div>` : '';
  return `<div class="c res">${av(r.liar)}<div><b>결과</b>${iWon ? '<small>내가 이겼어요</small>' : ''}
    <div class="t">${head}</div>${why ? `<div class="t muted">${why}</div>` : ''}
    <div class="t">라이어 <b>${esc(liar)}</b> · 제시어 <b>${esc(r.word)}</b></div>
    ${votes ? `<div class="t muted small">투표: ${votes}</div>` : ''}${pay}</div></div>`;
}
function lobbyHtml() {
  const ps = players();
  const ok = ps.length >= MIN_PLAYERS;
  const c = setup.cat === 'any' ? '아무거나' : catById(setup.cat)?.name || '';
  let h = '';
  if (!share.me.li) h += `<div class="c sys"><div class="t">손님은 구경만 할 수 있어요 — 게임에 로그인하고 다시 들어오면 같이 해요</div></div>`;
  else if (dupMe()) h += `<div class="c sys"><div class="t">이 계정은 다른 창에서 이미 들어와 있어요 — 한 계정은 한 창에서만 참가해요(이 창은 구경)</div></div>`;
  else if (away.includes(meId())) h += `<div class="c sys"><div class="t">지난 판에 자리를 비워서 쉬는 중이에요</div><button class="link" id="lg-back">다음 판 참가</button></div>`;
  const when = !ok ? `${MIN_PLAYERS - ps.length}명 더 있으면 시작해요` : nextUntil ? `다음 판 <span class="clk2">${mmss(nextUntil - Date.now())}</span>` : '곧 시작해요';
  if (!isHost()) return h + `<div class="c sys"><div class="t">${when} · 주제 ${esc(c)} · 참가 ${ps.length}명</div></div>`;
  const opts = `<option value="any">아무거나</option>` + CATS.map((x) => `<option value="${x.id}" ${setup.cat === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  return h + `<div class="lg-setup">
    <div class="hd"><b>${S ? '다음 판' : '라이어 게임'}</b><span class="muted small">참가 ${ps.length}명 · 3명부터</span></div>
    <div class="row"><label>주제 <select id="lg-cat">${opts}</select></label><span class="muted small">설명은 한 바퀴씩 — 더 할지는 투표로</span></div>
    <div class="row"><span class="muted small">${when}</span><button id="lg-start" ${ok ? '' : 'disabled'}>지금 시작</button></div>
  </div>`;
}
function updateClock() {
  const left = mmss(until - Date.now());
  document.querySelectorAll('#game .clk').forEach((el) => { if (el.textContent !== left) el.textContent = left; });
  const nx = mmss(nextUntil - Date.now());
  document.querySelectorAll('#game .clk2').forEach((el) => { if (el.textContent !== nx) el.textContent = nx; });
}

// ⋯ 숨기기·신고 (광장과 같은 목록·같은 신고)
async function moreMenu(id) {
  const nick = nameOf(id);
  const v = await share.ui.modal(`${nick} 님의 댓글`, `<p class="muted">숨기면 이 사람 댓글이 내 화면에서 안 보여요(광장에서도). 욕설은 신고해 주세요.</p>`,
    [{ l: '닫기', v: null }, { l: '숨기기', v: 'hide' }, { l: '신고', v: 'report', cls: 'pri' }]);
  if (v === 'hide') { hideNick(nick); share.ui.toast(`${nick} 님을 숨겼어요`); render(); }
  if (v === 'report') {
    if (!(verified ??= await whoAmI())) return share.ui.toast('신고는 게임에 로그인한 사람만 할 수 있어요');
    const tx = [...(S?.said || []), ...Object.values(S?.re || {}).flat()].filter((x) => x.id === id && x.tx).map((x) => x.tx).join(' / ').slice(0, 100) || '';
    const r = await rpc('pingpong_report', { p_token: token(), p_target_nick: nick, p_kind: 'swear', p_text: `[필기 노트] ${tx}`.slice(0, 100) });
    share.ui.toast({ ok: '신고했어요 — 고마워요', already: '오늘 이미 신고한 사람이에요', too_many: '오늘은 신고를 더 할 수 없어요', own: '나는 신고할 수 없어요' }[r?.status] || '신고하지 못했어요 (손님은 신고 대상이 아니에요)');
  }
}

export function initLiar() {
  share.on('msg', onMsg);
  share.on('list', () => { render(); if (isHost()) broadcast(); });
  share.on('room', (on) => { if (!on) { S = null; draft.say = draft.re = draft.guess = ''; replyTo = null; lastSent = ''; nextUntil = 0; away = []; setup = { cat: 'any' }; peek = false; seen = { gid: null, total: 0 }; Object.assign(mine, { gid: null, joined: false, role: null, pay: null, vote: null }); share.dot(false); } });
  setInterval(() => { hostTick(); syncMine(); updateClock(); }, 250);
  if (import.meta.env.DEV) window.__liar = { get S() { return S; }, get mine() { return mine; }, start, act }; // 시험용(개발 서버만)
}
