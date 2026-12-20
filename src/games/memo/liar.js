// 🕵️ 라이어 게임 (docs/dev/memo.md 3장, 3단계) — 오른쪽 댓글 칸 안 #game 자리에서
//  - 방 = 채팅 목록의 라이어게임 (1)·(2)(share.js ROOMS) · 방마다 참가 8명 · 3명부터 · 로그인한 사람만 참가, 손님은 구경 · 모두 같은 제시어, 라이어 한 명만 모름(분류는 모두 앎)
//  - 대기실 '표 1. 참가자' + ☐ 레디 → 모두 레디 + 3명 이상이면 5초 뒤 시작(12/17, 저절로 시작 없앰) · 대기실에서 자리 비움 1분 = 관전 · 판이 끝나면 레디 풀림
//  - 지난 판에 차례도 넘기고(시간 지남) 투표도 안 한 사람 = '쉬는 중' → 다음 판에서 빠짐, [다음 판 참가]를 누르면 돌아옴
//  - 차례대로 한 줄 설명(30자, 60초) → 한 바퀴 끝날 때마다 💬 토론 20초(그동안 '한 바퀴 더 / 투표하기' 고르기, 끝나면 많은 쪽 ·
//    같으면 투표 · 3바퀴째 뒤엔 고르기 없이 토론만 — 12/16 사용자) → 투표(10초, 12/19 사용자: 토론 20초 그대로·투표 10초) →
//    모두 투표해도 마지막으로 바꾼 뒤 3초는 기다림(바꾸다가 끝나 버리지 않게) → 가장 많이 뽑힌 사람이 라이어면
//    라이어가 제시어 맞히기(주관식 20자, 40초 — 12/16 사용자: 객관식은 너무 쉬움)
//  - 3-2 💰 서버가 판을 정함(supabase/132): 라이어·제시어는 서버만 알고 각자 자기 역할만 받음(liar_role) · 투표·맞히기·결과·코인도 서버
//    코인 = 모두 30+10n · 이긴 쪽 +20+5n · 하루 4000코인까지(147, 처음 30판) (n = 참가 인원)
//  - 진행자 = 로그인한 사람 중 먼저 들어온 사람(판 중이면 그 판 참가자 중) — 시계·차례를 정해 모두에게 보냄('lg'), 서버 단계 넘기기(deal·vote_open·tally)
//    참가자 동작('la')은 설명(say)·채팅(chat)·반응(rx)은 진행자에게, 투표·맞히기는 각자 서버에 + 진행자에게 알림
//  - 3-6 친절한 채팅 칸(12/16 사용자): 위 = 단계 줄 + 지금 할 일(내 차례면 큰 파란 띠) + 🔒 제시어(눌러서 보기) + 📋 설명판(발언 순서대로
//    사람별 한 줄, 설명마다 반응 😂🤔👀 — 손님도) · 아래 = 일반 채팅(30자, 2초 간격, 이번 판 참가자만 · 끝난 뒤엔 로그인한 사람 모두)
//    · 처음 온 사람에게 '게임 방법' 카드(❓로 다시) · 칸을 접어 두면 새 글 수를 빨간 숫자로, 내 차례면 💬 흔들림
//  - 11장 손보기 2(12/17 사용자): 단계 줄·안내 띠·결과 상자 → 머리 한 줄 + 채팅 칸 안내 글로(자리 아끼기) · 🪪 증명사진(share.pfOf)
//    · 내 차례·단계가 바뀌면 채팅 칸이 번쩍(창 색 알림, 다른 창을 보고 있으면 제목 앞 (1)) · 방장(진행)이 대기실에서 [관전으로] 보내기
//  - 관전 = away 목록(쉬는 중·자리 비움 1분과 같은 자리, [다음 판 참가]로 돌아옴) · 내가 고른 관전은 새로고침해도 유지
import { share, whoAmI, rpc, token, MAX_SEATS } from './share.js';
import { CATS, catById } from './words.js';
import { isHidden, hideNick } from '../../ui/plazaHide.js';

export const MIN_PLAYERS = 3, MAX_TEXT = 30;
// 147: 하루 한도 글자 — 서버가 day_coins를 주면 '코인', 147 실행 전 서버면 예전처럼 '판' (텔레스트레이션도 씀)
export const dayTxt = (m) => (m.day_coins != null ? `오늘 ${m.day_coins}/${m.day_cap}코인` : `오늘 ${Math.min(m.day_games, m.day_cap || 30)}/${m.day_cap || 30}판`);
export const capTxt = (m) => (m.day_coins != null ? `${m.day_cap}코인` : `${m.day_cap || 30}판`);
const JOIN_MAX = 10e3; // 모두 '참가했어요'를 알릴 때까지 최대 기다림(느린 인터넷)
const TALK_MS = 60e3, DISC_MS = 20e3, MAX_LAPS = 3, VOTE_MS = 10e3, VOTE_SETTLE = 3000, GUESS_MS = 40e3, JOIN_MS = 2500;
// 📡 네트워크 아끼기(12/17 검토): 통째 상태('lg')는 바뀔 때·물어볼 때만 · 평소엔 시계만 담은 작은 심장 박동('lb')
//  판 중 5초 · 대기·결과 15초 · 방에 혼자면 안 보냄 (예전엔 3초마다 통째 7~10KB → 수업 내내 켜 두면 Supabase 월 한도를 다 씀)
const BEAT_GAME = 5000, BEAT_IDLE = 15000, ASK_GAP = 3000;
const BACKOFF = [1000, 2000, 4000, 8000, 15000]; // 서버 부름이 실패하면 다시 부르기까지 (예전엔 0.25초마다)
const READY_MS = 5e3, NEXT_MS = 20e3; // 모두 레디 → 5초 뒤 시작(12/17 사용자) / 받는 쪽 시계 상한
const AWAY_KICK_MS = 60e3; // 대기실에서 자리 비움 1분 넘으면 관전으로(레디 풀림)
const RX = ['😂', '🤔', '👀'], CHAT_GAP = 2000, MAX_CHAT = 60, KEEP_CHAT = 20; // 반응 · 채팅 간격 · 채팅 보관 · 다음 판에 남길 채팅
const LS_GUIDE = 'memo-liar-guide', SS_WATCH = 'memo-watch';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const firstChar = (n) => [...(n || '?')][0];
const lc = (n) => String(n || '').trim().toLowerCase();
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };

// 금칙어 (서버 pingpong__bad_text·localServer BAD_TEXT와 같은 목록) — 받는 쪽에서 글 전체를 ●●●로
const BAD_TEXT = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새끼', '미친놈', '미친년', '지랄', '섹스', 'fuck', 'shit', 'bitch'];
export const isBadText = (t) => { const flat = String(t || '').toLowerCase().replace(/[\s_.,!?~\-0-9]/g, ''); return BAD_TEXT.some((w) => flat.includes(w)); };

// S = 게임 상태(모두 같은 것, 비밀 없음) · null이면 대기
//  { n(판 번호), gid(서버 판), by(만든 진행자 id), ph: 'join'|'talk'|'more'|'prevote'|'vote'|'guess'|'end', cat, order:[id], names:{id:nick}, laps, turn,
//    in:[id](참가 알림), more:{id:1|0}(토론 중 '한 바퀴 더' 고르기), fin(마지막 토론 — 고르기 없음), said:[{id,tx,skip}],
//    chat:[{id,tx,at}|{sys,tx,at}](일반 채팅 — 다음 판에도 몇 개 남김), cc(이번 판 채팅 수), rx:{said 번호:{😂:[id]}},
//    votes:{id:id}(보이기용), top, res:{win, why, liar(id), word, guess, votes:[{id,n}]} }
let S = null;
// 💬 게임이 없을 때(판 시작 전)의 자유 채팅 — 진행자가 모아서 'lg' 소식에 실어 보냄(ic), 판이 열리면 S.chat으로 이어짐 (12/17 대개편 2단계)
const idle = { chat: [], cc: 0 };
// 🙋 나에게만 보이는 안내 한 줄(채팅 칸 안, 12/17) — 다음이 내 차례·내 코인·이겼어요
const notes = [];
const notedKeys = new Set();
function myNote(key, tx) { if (notedKeys.has(key)) return; notedKeys.add(key); notes.push({ mn: 1, tx, at: Date.now() }); if (notes.length > 10) notes.shift(); }
const chatBox = () => S || idle;
let until = 0;              // 이번 단계 끝나는 시각(내 시계)
let setup = { cat: 'any', mode: 'normal' }; // 진행자가 고르는 것 (mode: normal 일반 · fool 🤪 바보 · mix 🎲 섞기 — memo.md 10장 ③)
const MODES = [['normal', '일반'], ['fool', '🤪 바보 라이어'], ['mix', '🎲 섞기(가끔 바보)']];
const okMode = (m) => (MODES.some(([k]) => k === m) ? m : 'normal');
const amGuesser = () => !!S && S.ph === 'guess' && S.top === meId() && mine.gid === S.gid; // 뽑힌 라이어(바보 라이어도 — 서버가 라이어일 때만 맞히기로 넘김)
let peek = false;           // 🔒 내 제시어 보이기(판마다 가린 채로 시작)
let seen = { gid: null, total: 0 }; // 접어 둔 동안 새 글 세기
let guideOpen = !lsGet(LS_GUIDE); // 처음 온 사람 = 게임 방법 카드
let guideTop = guideOpen;          // 카드를 펼친 뒤 처음 그릴 때만 채팅 칸 맨 위로
let iWatch = (() => { try { return sessionStorage.getItem(SS_WATCH) === '1'; } catch { return false; } })(); // 내가 고른 관전(이 탭)
const setWatch = (on) => { iWatch = on; try { on ? sessionStorage.setItem(SS_WATCH, '1') : sessionStorage.removeItem(SS_WATCH); } catch { /* */ } };
let lastRest = 0;
const draft = { say: '', chat: '', guess: '' };
let typing = false;
let lastChat = 0;           // 내가 마지막으로 채팅한 시각
const chatAt = new Map();   // (진행자) 사람별 마지막 채팅 시각
let lastBeat = 0, lastSent = '', lastFull = 0, seq = 0; // (진행자) 마지막 심장 박동·통째 소식 시각, 통째 소식 번호
let gotQ = null, lastAsk = 0; // (받는 쪽) 마지막으로 받은 통째 소식 번호 · '다시 알려 줘'를 보낸 시각
let heard = Date.now(), lastRelay = 0; // 진행자 소식을 마지막으로 받은 시각 · 내가 대신 전한 시각
let nextUntil = 0;          // 다음 판 저절로 시작하는 시각(0 = 아직 아님)
let away = [];              // 쉬는 중·관전 중인 사람 id (진행자가 정해서 모두에게)
let rdy = [];               // ✔ 레디한 사람 id (진행자가 정해서 모두에게) — 판이 시작되면 모두 풀림
let verified = null;        // 내 로그인 닉네임(서버 확인) | null
let busy = false, lastTry = 0, joinEnd = 0, lastIn = 0; // 진행자 서버 부름 겹치지 않게
const mine = { gid: null, joined: false, role: null, pay: null, vote: null, sent: null, asking: false, fail: 0, retryAt: 0, stop: false }; // 이번 판 내 것 (서버에서 받음)

const meId = () => share.me?.id;
const nameOf = (id) => S?.names?.[id] || share.people.find((p) => p.id === id)?.nick || '?';
const present = (id) => share.people.some((p) => p.id === id);
// 참가할 사람: 로그인 + 쉬는 중 아님 · 같은 계정이 창 여러 개면 먼저 들어온 창 하나만(서버는 계정 하나 = 한 명)
// 방마다 참가는 먼저 온 8명까지(12/17 사용자 — 그 위는 구경)
const players = () => { const seen = new Set(); return share.people.filter((p) => p.li && !away.includes(p.id) && !seen.has(lc(p.nick)) && seen.add(lc(p.nick))).slice(0, MAX_SEATS); };
const seatFull = () => !!share.me?.li && !dupMe() && !away.includes(meId()) && !iWatch && !players().some((p) => p.id === meId());
const dupMe = () => !!share.me?.li && share.people.findIndex((p) => p.li && lc(p.nick) === lc(share.me.nick)) !== share.people.findIndex((p) => p.id === meId());
const inGame = () => !!S && S.ph !== 'end' && S.ph !== 'join' && S.order.includes(meId());
const turnId = () => (S && S.ph === 'talk' ? S.order[S.turn % S.order.length] : null);
// ⏭️ 다음 차례(이번 바퀴 안에서, 나간 사람은 건너뜀) — 12/16 사용자: 채팅 치다가 내 차례가 와서 채팅 글이 설명으로 올라가지 않게
const nextId = () => {
  if (!S || S.ph !== 'talk') return null;
  for (let k = S.turn + 1; k < S.order.length * S.laps; k++) { const id = S.order[k % S.order.length]; if (present(id)) return id; }
  return null;
};
const SAY_LOCK_MS = 3000;   // 내 차례 처음 3초는 [설명 올리기]·Enter 잠금
let lockKey = '', lockUntil = 0;
const sayLocked = () => Date.now() < lockUntil;
const lockLeft = () => Math.max(1, Math.ceil((lockUntil - Date.now()) / 1000));
const idOfNick = (n) => share.people.find((p) => p.li && lc(p.nick) === lc(n))?.id || `n:${n}`; // 없는 사람 = 'n:닉네임'(나간 사람)
// 진행자: 판이 돌고 있으면 그 판 참가자 중 먼저 온 사람(서버에 단계를 넘길 수 있어야 하니까), 아니면 로그인한 사람 중 먼저 온 사람
// (대기 중 진행자는 명단만으로 정해서 모두 같게 — 관전 중인 진행자는 판을 직접 열지 않고 참가할 사람에게 넘김, kick())
// s를 받는 건: 판 상태가 없는(새로 연·새로고침한) 탭도 받은 소식 기준으로 진행자를 알아보게(12/16 '시작 단추가 아무에게도 안 뜸' 고침)
function hostOf(s) {
  if (s && s.ph === 'join' && present(s.by)) return share.people.find((p) => p.id === s.by);
  if (s && s.ph !== 'end' && s.ph !== 'join') { const h = share.people.find((p) => p.li && s.order.includes(p.id)); if (h) return h; }
  return share.people.find((p) => p.li) || null;
}
const hostP = () => hostOf(S);
// 들어온 지 3초 안엔 진행자 노릇 안 함: 명단이 아직 '나 혼자'로 보여서, 판이 돌고 있는데 '판 없음'을 보내 모두의 판을 지우던 것 막기(12/16)
let entered = 0;
const isHost = () => !!meId() && Date.now() - entered > 3000 && hostP()?.id === meId();
const call = (fn, args = {}) => rpc(`pingpong_liar_${fn}`, { p_token: token(), ...args });

// ── 진행자: 진행 ──
function broadcast() {
  if (!isHost()) return;
  seq = (seq + 1) % 1e6;
  share.send({ t: 'lg', q: seq, s: S, setup, away, rdy, left: Math.max(0, until - Date.now()), next: nextUntil ? Math.max(0, nextUntil - Date.now()) : 0, ...(S ? {} : { ic: idle.chat }) });
  lastBeat = lastFull = Date.now();
}
function changed() { broadcast(); render(); }
// ph = 이 안내가 알리는 단계 — 지금 단계의 마지막 안내 줄 끝에 남은 시간이 같이 줄어듦(12/19 사용자: 처음 하는 사람은 채팅 칸만 봄)
function sys(tx, ph) { if (!S) return; S.chat.push({ sys: 1, tx, at: Date.now(), ...(ph ? { ph } : {}) }); if (S.chat.length > MAX_CHAT) S.chat.shift(); } // 채팅에 안내 한 줄

async function start() {
  if (busy) return;
  if (players().length < MIN_PLAYERS) return share.ui.toast(`로그인한 사람이 ${MIN_PLAYERS}명 있어야 시작할 수 있어요`);
  busy = true;
  const mode = okMode(setup.mode);
  const r = await call('start', { p_cat: setup.cat === 'any' || catById(setup.cat) ? setup.cat : 'any', ...(mode !== 'normal' ? { p_mode: mode } : {}) }); // 일반은 예전 함수(SQL 133 전에도 됨)
  busy = false;
  if (r?.status !== 'ok') { nextUntil = Date.now() + NEXT_MS; share.ui.toast('서버에 연결하지 못했어요 — 잠시 뒤 다시 해요'); return changed(); }
  nextUntil = 0;
  rdy = []; // 판이 시작되면 레디는 모두 풀림 → 끝나고 다시 레디
  const keep = chatBox().chat.slice(-KEEP_CHAT);
  S = { n: (S?.n || 0) + 1, gid: r.game, by: meId(), ph: 'join', cat: r.cat, mode: okMode(r.mode), order: [], names: {}, laps: 1, more: {}, fin: 0, in: [meId()],
    turn: 0, said: [], chat: keep, cc: 0, rx: {}, votes: {}, top: null, res: null };
  sys(`── ${S.n}판 시작 · 주제 ${catById(r.cat)?.name || ''}${S.mode !== 'normal' ? ` · ${MODES.find(([k]) => k === S.mode)[1]}` : ''} ──`);
  until = Date.now() + JOIN_MS; joinEnd = Date.now() + JOIN_MAX;
  Object.assign(mine, { gid: r.game, joined: true, role: null, pay: null, vote: null, sent: null });
  changed();
}
// 👑 방장: 대기실에서 레디 안 하는 사람을 관전으로 (12/17 사용자) — 그 사람은 [다음 판 참가]로 돌아올 수 있음
function sendSpec(id) {
  if (!isHost() || (S && S.ph !== 'end') || away.includes(id) || !present(id) || id === meId()) return;
  away.push(id); rdy = rdy.filter((x) => x !== id);
  const box = chatBox();
  box.chat.push({ sys: 1, tx: `👀 방장이 ${nameOf(id)} 님을 관전으로 보냈어요`, at: Date.now() });
  if (box.chat.length > MAX_CHAT) box.chat.shift();
  changed();
}
// 판 열기: 나도 참가할 사람이면 내가 열고, 관전·쉬는 중이면 참가할 사람 중 먼저 온 사람에게 부탁
let lastKick = 0;
function kick() {
  if (players().some((p) => p.id === meId())) return start();
  if (Date.now() - lastKick < 3000) return;
  lastKick = Date.now();
  const to = players()[0];
  if (to) share.send({ t: 'lgo', to: to.id, cat: setup.cat, mode: setup.mode });
}
function dealt(r) { // 서버가 나눠 줌 → 순서·이름
  if (r.phase === 'end') return setEnd(r);
  S.order = r.order.map(idOfNick);
  S.names = Object.fromEntries(r.order.map((n) => [idOfNick(n), n]));
  S.cat = r.cat;
  S.ph = 'talk';
  sys(`✍️ 설명 순서: ${S.order.map((id) => nameOf(id)).join(' → ')} — 차례가 오면 설명판 노란 칸에 한 줄 설명`, 'talk');
  until = Date.now() + TALK_MS;
  skipAway();
}
function nextTurn() {
  S.turn++;
  if (S.turn >= S.order.length * S.laps) { // 한 바퀴 끝 → 💬 토론 20초 (그동안 한 바퀴 더? 고르기, 3바퀴째 뒤엔 토론만)
    S.ph = 'more'; S.more = {}; S.fin = S.laps >= MAX_LAPS ? 1 : 0; until = Date.now() + DISC_MS;
    sys(`${S.laps}바퀴 끝 — 💬 ${DISC_MS / 1000}초 토론${S.fin ? ' (끝나면 투표)' : ' · 아래에서 🔁 한 바퀴 더 / 🗳️ 투표하기 골라요'}`, 'more');
    return;
  }
  until = Date.now() + TALK_MS;
  skipAway();
}
function skipAway() { // 나간 사람 차례는 바로 넘김
  while (S.ph === 'talk' && !present(turnId())) { S.said.push({ id: turnId(), tx: '', skip: 2 }); nextTurn(); }
}
function voters() { return S.order.filter(present); }
function moreDone() { // 한 바퀴 더(1)가 투표하기(0)보다 많으면 한 바퀴 더, 같으면 투표
  const v = Object.values(S.more || {}), yes = v.filter((x) => x === 1).length, no = v.length - yes;
  if (!S.fin && yes > no) { S.laps++; S.ph = 'talk'; until = Date.now() + TALK_MS; sys(`🔁 한 바퀴 더! (${yes}:${no}) — ${lapNo()}바퀴째 설명`, 'talk'); skipAway(); }
  else { S.ph = 'prevote'; until = 0; sys(S.fin ? '🗳️ 이제 투표해요' : `🗳️ 투표로 가요 (${yes}:${no})`); }
}
const lapNo = () => Math.floor(S.turn / S.order.length) + 1;
function tallied(r) {
  if (r.phase === 'guess') { S.ph = 'guess'; S.top = idOfNick(r.top); until = Date.now() + GUESS_MS; sys(`🎯 ${nameOf(S.top)} 님이 라이어였어요! 라이어가 제시어를 맞히면 역전승`, 'guess'); }
  else if (r.phase === 'end') setEnd(r);
}
function setEnd(r) {
  // 차례도 시간 지남 + 투표도 안 한 사람 → 쉬는 중 (다음 판에서 빠짐)
  if (r.win !== 'none') for (const id of S.order) if (S.said.some((x) => x.id === id && x.skip === 1) && !S.votes[id] && !away.includes(id) && present(id)) away.push(id);
  S.ph = 'end';
  S.res = { win: r.win, why: r.why, top: r.top ? idOfNick(r.top) : null, liar: r.liar ? idOfNick(r.liar) : null, word: r.word || '', guess: r.guess || '', fool: !!r.fool, fake: r.fool ? str(r.fake, 20) : '',
    votes: (r.votes || []).map((v) => ({ id: idOfNick(v.nick), n: v.n })) };
  for (const id of [S.res.top, S.res.liar, ...S.res.votes.map((v) => v.id)]) if (id?.startsWith('n:')) S.names[id] = id.slice(2);
  // 결과도 채팅 칸에 (12/17 사용자: 결과 상자 없앰 — 자리 아끼기)
  const R = S.res, nm = (id) => nameOf(id);
  if (r.win === 'none') sys(r.why === 'few' ? '참가한 사람이 3명이 안 돼서 이번 판은 쉬어요 (같은 계정은 한 명)' : r.why === 'error' ? '서버와 연결이 끊겨 이번 판은 끝났어요' : '사람들이 나가서 이번 판은 끝났어요');
  else {
    if (R.votes.length) sys(`🗳️ 투표 결과: ${R.votes.slice().sort((a, b) => b.n - a.n).map((v) => `${nm(v.id)} ${v.n}표`).join(' · ')}`);
    const why = { tie: '표가 한 사람에게 모이지 않았어요', wrong: `${nm(R.top)} 님은 라이어가 아니었어요`, guessed: `라이어가 '${R.guess}'(으)로 제시어를 맞혔어요`,
      missed: `라이어의 답 '${isBadText(R.guess) ? '●●●' : R.guess}' — 틀렸어요`, timeout: '라이어가 시간 안에 못 맞혔어요' }[r.why];
    if (why) sys(why);
    sys(`${R.fool ? '🤪 바보 ' : '🕵️ '}라이어는 ${nm(R.liar)} 님 · 제시어 '${R.word}'${R.fool ? ` · 라이어가 받은 낱말 '${R.fake}'` : ''}`);
    sys(`── ${S.n}판 끝 · ${r.win === 'liar' ? '🕵️ 라이어' : '🎉 시민'} 승리 ──`);
  }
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
  else if (r?.status === 'not_player' || r?.status === 'no_game') { S.ph = 'end'; S.res = { win: 'none', why: 'error', votes: [] }; sys('서버와 연결이 끊겨 이번 판은 끝났어요'); changed(); }
}
function hostAct(from, a, v) {
  if (a === 'in') { if (S?.ph === 'join' && !(S.in ||= []).includes(from)) { S.in.push(from); changed(); } return; }
  if (a === 'back') { if (away.includes(from)) { away = away.filter((x) => x !== from); changed(); } return; }
  if (a === 'rest') { if (present(from) && !away.includes(from)) { away.push(from); rdy = rdy.filter((x) => x !== from); changed(); } return; } // 관전할래요
  if (a === 'ready') { // ✔ 레디 (판이 없거나 끝났을 때, 참가 자리(8명) 안의 사람만)
    if (S && S.ph !== 'end') return;
    if (!players().some((p) => p.id === from)) return;
    const on = v === true || v === 1;
    if (on === rdy.includes(from)) return;
    rdy = on ? [...rdy, from] : rdy.filter((x) => x !== from);
    if (!on) nextUntil = 0;
    return changed();
  }
  if (a === 'chat' || a === 'rx') return hostChat(from, a, v);
  if (!S || S.ph === 'end') return;
  if (a === 'say' && S.ph === 'talk' && from === turnId()) {
    const tx = str(v, MAX_TEXT);
    if (!tx) return;
    S.said.push({ id: from, tx });
    nextTurn();
  } else if (a === 'more' && S.ph === 'more' && !S.fin && S.order.includes(from) && (v === 1 || v === 0)) {
    (S.more ||= {})[from] = v;
  } else if (a === 'vote' && S.ph === 'vote' && S.order.includes(from) && S.order.includes(v) && v !== from) {
    S.votes[from] = v; S.vat = Date.now(); // 보이기용(진짜 표는 각자 서버에) · 마지막으로 바꾼 때
  } else if (a === 'guess' && S.ph === 'guess') {
    lastTry = 0; step('tally', tallied); return; // 라이어가 서버에 골랐다고 함 → 결과 받아 오기
  } else return;
  changed();
}
const keyOk = (k) => /^\d+$/.test(String(k)) && +k < S.said.length && !S.said[+k].skip;
const canChat = (id) => { // 채팅 쓸 수 있는 사람
  const p = share.people.find((x) => x.id === id);
  if (!p?.li) return false;
  if (!S) return true; // 게임이 없을 땐 로그인한 사람 모두 자유 채팅
  if (S.ph === 'join') return false;
  return S.ph === 'end' || S.order.includes(id);
};
function hostChat(from, a, v) {
  if (!v || typeof v !== 'object' || !present(from)) return;
  if (a === 'chat') {
    const tx = str(v.tx, MAX_TEXT), now = Date.now(), box = chatBox();
    if (!tx || !canChat(from) || now - (chatAt.get(from) || 0) < CHAT_GAP - 300) return;
    chatAt.set(from, now);
    box.chat.push({ id: from, tx, at: now });
    if (box.chat.length > MAX_CHAT) box.chat.shift();
    box.cc = (+box.cc || 0) + 1;
  } else {
    if (!S) return;
    if (!keyOk(v.k) || !RX.includes(v.e)) return;
    const box = ((S.rx[String(v.k)] ||= {})[v.e] ||= []);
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
    if (S.ph === 'more' && now >= until) { moreDone(); return changed(); } // 토론은 20초 다 함(일찍 안 끝남)
    if (S.ph === 'prevote') step('vote_open', () => { S.ph = 'vote'; S.votes = {}; S.vat = 0; until = Date.now() + VOTE_MS; sys(`🗳️ 투표 ${VOTE_MS / 1000}초 — 아래에서 라이어 같은 사람을 골라요 (바꿔도 돼요)`, 'vote'); });
    if (S.ph === 'vote' && (now >= until || (voters().every((id) => S.votes[id]) && now - (+S.vat || 0) > VOTE_SETTLE))) step('tally', tallied);
    if (S.ph === 'guess' && now >= until) step('tally', tallied);
  } else {
    // 대기·결과 화면 (12/17 사용자: 저절로 시작 없앰): 자리 비움 1분 = 관전 · 참가 자리 모두 레디 + 3명 이상 → 5초 뒤 시작
    const now = Date.now();
    const gone = share.people.filter((p) => p.li && p.st === 'away' && p.aw && now - p.aw > AWAY_KICK_MS && !away.includes(p.id));
    if (gone.length) { for (const p of gone) away.push(p.id); rdy = rdy.filter((x) => !gone.some((p) => p.id === x)); return changed(); }
    const ps = players();
    const keepR = rdy.filter((x) => ps.some((p) => p.id === x));
    if (keepR.length !== rdy.length) { rdy = keepR; return changed(); }
    const all = ps.length >= MIN_PLAYERS && ps.every((p) => rdy.includes(p.id));
    if (!all && nextUntil) { nextUntil = 0; return changed(); }
    if (all && !nextUntil) { nextUntil = now + READY_MS; return changed(); }
    if (all && now >= nextUntil) return kick();
  }
  away = away.filter(present);
  beat();
}
// 심장 박동: 시계 + 통째 소식 번호(q)만 — 번호가 다르면(놓쳤으면) 받는 쪽이 'lq'로 다시 물어봄 · p = 판 진행 중(목록 엿보기용)
const playing = () => !!S && S.ph !== 'end';
function beat() {
  if (share.people.length < 2) return; // 혼자면 들을 사람 없음(목록 엿보는 사람은 '빈 방·대기'로 보면 됨)
  const now = Date.now();
  if (now - lastBeat < (playing() ? BEAT_GAME : BEAT_IDLE)) return;
  lastBeat = now;
  share.send({ t: 'lb', q: seq, p: playing() ? 1 : 0, left: Math.max(0, until - now), next: nextUntil ? Math.max(0, nextUntil - now) : 0 });
}
// 진행자가 15초 넘게 조용하면(새로고침해서 판을 잊었을 수 있음) 내가 가진 판 상태를 대신 전함 → 진행자가 받아서 이어 감
function relay() {
  const now = Date.now();
  if (isHost() || !S || S.ph === 'end' || !share.code || now - heard < BEAT_GAME * 3 || now - lastRelay < BEAT_GAME * 2) return;
  lastRelay = now;
  share.send({ t: 'lg', relay: 1, s: S, setup, away, left: Math.max(0, until - now), next: nextUntil ? Math.max(0, nextUntil - now) : 0 });
}

// 통째 소식 다시 물어보기: 놓친 게 보일 때(force) · 방에 들어와서 아직 한 번도 못 받았을 때 — 3초에 한 번까지
function askFull(force = false) {
  const now = Date.now();
  if (!share.code || isHost() || now - lastAsk < ASK_GAP) return;
  if (!force && (gotQ !== null || now - entered < 1500 || !hostP() || hostP().id === meId())) return;
  lastAsk = now;
  share.send({ t: 'lq' });
}

// ── 모두: 내 것 서버에서 받기 (참가·역할·코인) ──
async function syncMine() {
  if (iWatch && share.me?.li && !away.includes(meId()) && hostP() && Date.now() - lastRest > 1500) { lastRest = Date.now(); act('rest'); } // 관전 고른 것 다시 알림
  askFull();
  if (!S?.gid || mine.asking || !share.me?.li) return;
  if (mine.gid !== S.gid) { Object.assign(mine, { gid: S.gid, joined: false, role: null, pay: null, vote: null, sent: null, fail: 0, retryAt: 0, stop: false }); peek = false; }
  if (mine.stop || Date.now() < mine.retryAt) return; // 실패하면 1→2→4…15초로 점점 늦게 · 로그인이 풀렸으면 이번 판은 그만
  const gid = S.gid;
  let fn = null;
  if (S.ph === 'join' && mine.joined && !(S.in || []).includes(meId()) && Date.now() - lastIn > 1000) { lastIn = Date.now(); act('in'); } // 진행자에게 '참가했어요'(못 받았으면 다시)
  if (S.ph === 'join' && !mine.joined && !away.includes(meId()) && !iWatch && !dupMe()) fn = 'join';
  else if (S.ph !== 'join' && S.ph !== 'end' && S.order.includes(meId()) && !mine.role) fn = 'role';
  else if (S.ph === 'end' && S.order.includes(meId()) && !mine.pay && S.res?.win !== 'none') fn = 'tally';
  if (!fn) return;
  mine.asking = true;
  const r = await call(fn, { p_game: gid });
  mine.asking = false;
  if (mine.gid !== gid) return;
  const st = r?.status;
  const done = st === 'ok' || (fn === 'join' && st === 'late') || (fn === 'role' && st === 'not_player');
  if (st === 'no_session' || (fn === 'tally' && (st === 'not_player' || (st === 'ok' && !r.me)))) mine.stop = true;
  else if (!done) { mine.fail = Math.min(BACKOFF.length, (mine.fail || 0) + 1); mine.retryAt = Date.now() + (st === 'wait' ? 1000 : BACKOFF[mine.fail - 1]); }
  else mine.fail = 0;
  if (fn === 'join') { mine.joined = r?.status === 'ok' || r?.status === 'late'; if (r?.status === 'ok') { lastIn = Date.now(); act('in'); } }
  else if (fn === 'role' && r?.status === 'ok') { mine.role = { liar: !!r.liar, word: str(r.word, 20) }; render(); }
  else if (fn === 'tally' && r?.status === 'ok' && r.me) {
    mine.pay = { ...r.me, total: r.coins };
    const res = S?.res || {}, won = S?.order.includes(meId()) && res.win !== 'none' && (res.win === 'liar') === (res.liar === meId());
    myNote(`pay:${gid}`, `${won ? '🏆 내가 이겼어요! ' : ''}🪙 ${mine.pay.coins > 0 ? `+${mine.pay.coins}` : '오늘 받을 코인을 다 받았어요'} · ${dayTxt(mine.pay)}`);
    render();
  }
  else if (fn === 'role' && r?.status === 'not_player') mine.role = { none: true };
}
async function vote(id) {
  if (!inGame() || S.ph !== 'vote' || id === meId()) return;
  const prev = mine.sent || null; // 서버에 들어간 마지막 표 (바꾸다 실패하면 그 표로 되돌림 — 12/17 '다른 사람을 누르면 체크가 아예 안 됨' 고침)
  mine.vote = id;
  render();
  const gid = S.gid;
  const r = await call('vote', { p_game: gid, p_nick: nameOf(id) });
  if (mine.gid !== gid || S?.gid !== gid) return;
  if (r?.status !== 'ok') {
    if (mine.vote === id) mine.vote = prev;
    share.ui.toast(r?.status === 'phase' ? '투표가 이미 끝났어요' : '투표를 못 했어요 — 다시 눌러 주세요');
    render(); return;
  }
  mine.sent = id;
  if (mine.vote === id) act('vote', id); // 그 사이 또 바꿨으면 그 표가 따로 알림
}
let guessing = false;
async function guess(w) {
  if (!amGuesser() || guessing) return;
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
  if (!S && a !== 'back' && a !== 'rest' && a !== 'chat' && a !== 'ready') return;
  if (isHost()) hostAct(meId(), a, v);
  else share.send({ t: 'la', n: S?.n || 0, a, v });
}
const active = () => share.room?.kind === 'liar';
function onMsg(m) {
  if (!active()) return;
  if (m.t === 'lgo') { // 관전 중인 진행자가 '네가 판을 열어 줘' (판을 연 사람은 서버에서 저절로 참가자라서)
    if (m.to === meId() && m.from === hostP()?.id && (!S || S.ph === 'end') && share.me?.li && !iWatch && !away.includes(meId()) && !dupMe()) {
      if (m.cat === 'any' || catById(m.cat)) setup.cat = m.cat;
      setup.mode = okMode(m.mode);
      start();
    }
    return;
  }
  if (m.t === 'la') { if (isHost() && typeof m.a === 'string' && (m.a === 'back' || m.a === 'rest' || m.a === 'ready' || (S && m.n === S.n) || (!S && m.a === 'chat'))) hostAct(m.from, m.a, m.v); return; }
  if (m.t === 'lq') { if (isHost() && Date.now() - lastFull > 1000) broadcast(); return; } // 누가 놓쳤대요 → 통째로 한 번 더
  if (m.t === 'lb') { // 심장 박동: 진행자 것만 · 시계만 맞추고, 통째 소식을 놓쳤으면 다시 물어봄
    if (m.from !== hostP()?.id) return;
    if (m.p || !S || S.ph === 'end') heard = Date.now();
    if (m.p && S && S.ph !== 'end') until = Date.now() + Math.min(Math.max(+m.left || 0, 0), TALK_MS);
    nextUntil = +m.next > 0 ? Date.now() + Math.min(+m.next, NEXT_MS) : 0;
    if (m.q !== gotQ) askFull(true);
    return updateClock();
  }
  if (m.t !== 'lg') return;
  const s = m.s && typeof m.s === 'object' ? m.s : null;
  if (s && !(Array.isArray(s.order) && Array.isArray(s.said) && typeof s.ph === 'string' && catById(s.cat) && typeof s.gid === 'string')) return;
  if (s) {
    for (const k of ['in', 'chat']) if (!Array.isArray(s[k])) s[k] = [];
    for (const k of ['rx', 'more', 'votes']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    if (!(+s.laps >= 1)) s.laps = 1;
  }
  // 진행은 진행자 것만 (판이 바뀌는 순간엔 새 판을 연 사람 것도)
  // + 판 상태가 없거나 끝난 탭: 받은 소식 기준으로 진행자면 믿음(새로 연 탭이 관전·쉬는 사람 명단을 아직 몰라도)
  // + 대신 전한 소식(relay): 새로고침해서 판을 잊은 진행자가, '네가 진행자야'라는 소식을 받아 이어서 진행
  const ok = m.relay ? !S && s && s.ph !== 'end' && hostOf(s)?.id === meId()
    : m.from === hostP()?.id || (s && s.ph === 'join' && s.by === m.from) || ((!S || S.ph === 'end') && m.from === hostOf(s)?.id);
  if (!ok) return;
  if (!s && S && S.ph !== 'end') return; // 판이 도는 중엔 '판 없음' 소식으로 지우지 않음(새로고침한 진행자 등)
  heard = Date.now();
  if (!m.relay) gotQ = m.q;
  if (!s) { // 게임 없음: 자유 채팅 받기
    const ic = Array.isArray(m.ic) ? m.ic.filter((x) => x && typeof x === 'object' && typeof x.tx === 'string').slice(-MAX_CHAT) : [];
    if (ic.length > idle.chat.length) idle.cc += ic.length - idle.chat.length;
    idle.chat = ic;
  }
  const key = JSON.stringify([s, m.setup, m.away, m.rdy, !!m.next, s ? 0 : idle.chat.length, s ? 0 : idle.chat.at(-1)?.at]);
  until = Date.now() + Math.min(Math.max(+m.left || 0, 0), TALK_MS);
  nextUntil = +m.next > 0 ? Date.now() + Math.min(+m.next, NEXT_MS) : 0;
  away = Array.isArray(m.away) ? m.away.filter((x) => typeof x === 'string').slice(0, 100) : [];
  rdy = Array.isArray(m.rdy) ? m.rdy.filter((x) => typeof x === 'string').slice(0, 20) : [];
  if (key === lastSent) return updateClock(); // 같은 내용(심장 박동)이면 시계만
  lastSent = key;
  S = s;
  if (m.setup && typeof m.setup === 'object') setup = { cat: m.setup.cat === 'any' || catById(m.setup.cat) ? m.setup.cat : 'any', mode: okMode(m.setup.mode) };
  render();
}

// ── 그리기 ── (#game은 share.render가 다시 만들 수 있어서 매번 통째로 그림 · 쓰던 글·커서·스크롤은 지킴)
function av(id) {
  const p = share.people.find((x) => x.id === id);
  const pf = share.pfOf(id); // 🪪 광장에서 꾸민 얼굴(없으면 이름 첫 글자)
  if (pf) return `<img class="av sm pf" src="${pf}" alt="" />`;
  return `<span class="av sm" style="background:${p ? share.colorOf(id) : '#9aa0a6'}">${esc(firstChar(nameOf(id)))}</span>`;
}
function showText(id, tx) {
  if (isHidden(nameOf(id))) return '<span class="muted">숨긴 사람의 글</span>';
  return isBadText(tx) ? '●●●' : esc(tx);
}
function needMe() {
  if (!inGame()) return false;
  if (S.ph === 'talk') return turnId() === meId();
  if (S.ph === 'vote') return !mine.vote;
  if (S.ph === 'more') return !S.fin && !(meId() in (S.more || {}));
  if (S.ph === 'guess') return amGuesser();
  return false;
}
function countUnread() { // 접어 둔 동안 새로 달린 설명·채팅 수
  const gid = S?.gid || 'idle';
  const total = (S ? S.said.filter((x) => !x.skip).length : 0) + (+chatBox().cc || 0);
  if (share.hidden) { const add = gid === seen.gid ? Math.max(0, total - seen.total) : total; if (add > 0) share.addUnread(add); }
  seen = { gid, total };
}
const clk = () => `<span class="clk">${mmss(until - Date.now())}</span>`;

// 맨 위 한 줄(12/17 사용자: 단계 줄·안내 띠는 없애고 채팅 칸 안내 글로 — 자리 아끼기)
//  🕵️ 라이어 N판 [🤪 모드] · [지금 단계 칩(내가 할 차례면 파란색)] · 남은 시간 · 🔒 내 제시어 · ❓
function phaseChip() {
  if (!S || S.ph === 'end') return ['대기실', false];
  if (S.ph === 'join') return [`모이는 중 ${(S.in || []).length}/${Math.max(players().length, (S.in || []).length)}`, false];
  if (S.ph === 'talk') {
    const who = turnId();
    if (who === meId()) return ['✍️ 내 차례! 설명판 노란 칸에', true];
    return [`${nextId() === meId() ? '⏭️ 다음이 나 · ' : ''}✍️ ${esc(nameOf(who))} 설명 중 · ${lapNo()}바퀴`, false];
  }
  if (S.ph === 'more') return [needMe() ? '💬 토론 · 아래에서 골라요' : '💬 토론', needMe()];
  if (S.ph === 'prevote') return ['🗳️ 투표 준비', false];
  if (S.ph === 'vote') return [needMe() ? '🗳️ 투표해요!' : `🗳️ 투표 ${voters().filter((id) => S.votes[id]).length}/${voters().length}`, needMe()];
  if (S.ph === 'guess') {
    if (amGuesser() && !mine.role?.liar) return ['🤪 사실 내가 라이어! 진짜 제시어 맞히기', true];
    if (amGuesser()) return ['🎯 들켰어요! 제시어 맞히기', true];
    return [`🎯 ${esc(nameOf(S.top))} 님이 맞히는 중`, false];
  }
  return ['', false];
}
function headHtml() {
  const [chip, me] = phaseChip();
  const timed = S && ['talk', 'more', 'vote', 'guess'].includes(S.ph);
  const md = S && S.ph !== 'end' && S.mode && S.mode !== 'normal' ? ` <small class="md" title="${S.mode === 'fool' ? '라이어도 다른 낱말을 받아요 — 자기가 라이어인 줄 몰라요' : '판마다 몰래 바보 라이어가 나올 수 있어요'}">${S.mode === 'fool' ? '🤪 바보' : '🎲 섞기'}</small>` : '';
  return `<div class="lg-head"><b>🕵️ 라이어${S ? ` <small>${S.n}판</small>` : ''}${md}</b><span class="ph${me ? ' me' : ''}">${chip}</span>${timed ? clk() : ''}${lockHtml()}<button class="link q" id="lg-help" title="게임 방법">❓</button></div>`;
}
function lockHtml() { // 🔒 내 제시어 (눌러서 보기/가리기) — 머리 줄 오른쪽 작은 칩
  if (!S || S.ph === 'end' || S.ph === 'join' || !S.order.includes(meId())) return '';
  const role = mine.gid === S.gid ? mine.role : null;
  if (!role || role.none) return '<span class="pk off">🔒 받는 중…</span>';
  const shown = role.liar ? '나는 <b>라이어</b>!' : `<b>${esc(role.word)}</b>`;
  return `<button class="pk${peek ? ' on' : ''}" id="lg-peek" title="${peek ? '눌러서 가리기' : '눌러서 내 제시어 보기 (옆 사람이 못 보게)'}">${peek ? `🔓 ${shown}` : '🔒 내 제시어'}</button>`;
}
// 📋 설명판: 발언 순서대로 사람별 한 줄
function boardHtml() {
  if (!S || !S.order.length) return '';
  const t = turnId(), votes = Object.fromEntries((S.res?.votes || []).map((v) => [v.id, v.n]));
  const rows = S.order.map((id, i) => {
    const ds = S.said.map((x, k) => [x, k]).filter(([x]) => x.id === id).map(([x, k]) => x.skip
      ? `<div class="d skip">${x.skip === 2 ? '자리 비움' : '시간 지남'}</div>`
      : `<div class="d"><span class="tx">${showText(id, x.tx)}</span>${rxHtml(k)}</div>`).join('');
    const tag = id === t ? `<span class="st now">✍️ 입력 중 ${clk()}</span>`
      : id === nextId() ? '<span class="st next">⏭️ 다음</span>'
      : S.ph === 'end' && S.res?.liar === id ? '<span class="st liar">🕵️ 라이어</span>' : '';
    const vn = S.ph === 'end' && votes[id] ? `<span class="st muted">${votes[id]}표</span>` : '';
    const inp = id === t && id === meId() && S.ph === 'talk' ? sayRowHtml() : '';
    return `<div class="row${id === t ? ' turn' : ''}${id === meId() ? ' me' : ''}" data-id="${esc(id)}"><span class="no">${i + 1}</span>${av(id)}
      <div class="who"><div class="nm"><b>${esc(nameOf(id))}</b>${id === meId() ? '<small class="tag">나</small>' : ''}${tag}${vn}<button class="more" data-more="${esc(id)}" title="더 보기">⋯</button></div>${ds || (id === t ? '' : '<div class="d wait">—</div>')}${inp}</div></div>`;
  }).join('');
  return `<div class="lg-board" id="lg-board"><div class="bd-hd">📋 설명판 · <b>${esc(catById(S.cat)?.name || '')}</b><span class="muted small hint">번호 = 발언 순서</span></div>${rows}</div>`;
}
// ✍️ 내 차례 입력 칸 = 설명판 내 줄 안(채팅 줄과 다른 자리·노란색 — 채팅으로 잘못 보내지 않게, memo.md 10장 ②)
function sayRowHtml() {
  return `<div class="say-in"><input id="lg-say" data-mode="say" maxlength="${MAX_TEXT}" placeholder="✍️ 설명 (${MAX_TEXT}자)" autocomplete="off" /><button id="lg-send"${sayLocked() ? ` class="lock" disabled title="잘못 보내지 않게 잠깐 잠가 둬요">${lockLeft()}초` : '>올리기'}</button></div>`;
}
function rxHtml(k) {
  const rx = S.rx?.[k] || {};
  return `<span class="rxs">${RX.map((e) => { const n = rx[e]?.length || 0, on = rx[e]?.includes(meId()); return `<button class="rx${on ? ' on' : ''}${n ? '' : ' z'}" data-rx="${k}|${e}">${e}${n ? ` ${n}` : ''}</button>`; }).join('')}</span>`;
}
// 💬 채팅: 채팅 + 들어옴/나감 알림을 시간 순서로
function chatHtml() {
  const items = [...chatBox().chat, ...notes, ...share.log.map((l) => ({ note: 1, tx: l.id ? `${l.nick} ${l.text}` : l.text, at: l.at }))]
    .filter((x) => x && typeof x.tx === 'string').sort((a, b) => (+a.at || 0) - (+b.at || 0)).slice(-80);
  let h = guideOpen ? guideHtml() : '';
  const live = liveNotice();
  h += items.map((x) => {
    if (x === live) return liveHtml(x);
    if (x.sys) return `<div class="m sys${/^── /.test(x.tx) ? ' line' : ''}">${esc(x.tx)}</div>`;
    if (x.mn) return `<div class="m sys mn">${esc(x.tx)}</div>`;
    if (x.note) return `<div class="m note">${esc(x.tx)}</div>`;
    const p = share.people.find((q) => q.id === x.id);
    return `<div class="m${x.id === meId() ? ' mine-m' : ''}" data-id="${esc(x.id)}"><b style="color:${p ? share.colorOf(x.id) : '#80868b'}">${esc(nameOf(x.id))}</b> ${showText(x.id, x.tx)}<button class="more" data-more="${esc(x.id)}" title="더 보기">⋯</button></div>`;
  }).join('');
  if (!items.length && !guideOpen) h += '<div class="m note">아직 채팅이 없어요</div>';
  if (!S) h = '<div class="m note" style="text-align:center">— 게임이 없을 땐 자유롭게 이야기해요 —</div>' + h;
  return `<div class="lg-chat" id="lg-chat">${h}</div>`;
}
// 📢 지금 단계의 마지막 안내 줄(남은 시간이 같이 줄어듦 · 내가 할 일이면 파랑) — 12/19 사용자: 위 머리 줄만 보고 헷갈리지 않게
function liveNotice() {
  if (!S || !['talk', 'more', 'vote', 'guess'].includes(S.ph) || !until) return null;
  for (let i = S.chat.length - 1; i >= 0; i--) { const c = S.chat[i]; if (c?.sys && c.ph === S.ph) return c; }
  return null;
}
function liveHtml(x) {
  let now = '', me = needMe();
  if (S.ph === 'talk') { const t = turnId(); me = t === meId(); now = me ? ' · <b>✍️ 내 차례!</b>' : ` · 지금 ✍️ <b>${esc(nameOf(t))}</b>`; }
  else if (S.ph === 'guess') now = amGuesser() ? ' · <b>아래 칸에 제시어를 써요!</b>' : '';
  return `<div class="m sys live${me ? ' me' : ''}">${esc(x.tx)}${now} <span class="tm">⏱️ <span class="clk">${mmss(until - Date.now())}</span></span></div>`;
}
function guideHtml() {
  return `<div class="guide"><b>🕵️ 라이어 게임 방법</b>
    <ol><li>채팅방 목록에서 방을 골라 [열기] → 모두 <b>☐ 레디</b>를 누르면 5초 뒤 시작해요(3~8명). 다른 창을 1분 넘게 쓰면 관전으로 빠져요.</li>
    <li>모두 같은 <b>제시어</b>를 받아요. 단 한 명, <b>라이어</b>만 몰라요. (🔒를 눌러 확인 — 옆 사람이 못 보게!)</li>
    <li>차례가 오면 제시어를 <b>한 줄로 설명</b>해요. 너무 쉬우면 라이어가 눈치채요.</li>
    <li>한 바퀴 돌면 <b>${DISC_MS / 1000}초 토론</b>(한 바퀴 더/투표 고르기) → 라이어 같은 사람에게 <b>투표</b>(${VOTE_MS / 1000}초). 라이어가 뽑혀도 제시어를 맞히면 라이어 역전승!</li></ol>
    <div class="muted small">🪙 한 판마다 코인 · 이기면 더 · 판이 끝나면 다시 레디 · Esc = 채팅 칸 숨기기</div>
    <button class="ok" id="lg-guide-ok">알겠어요</button></div>`;
}
// 단계마다 할 것 (토론 고르기·투표·맞히기·결과·대기실)
function actHtml() {
  if (!S) return lobbyHtml();
  const joined = S.order.includes(meId());
  if (S.ph === 'more' && !S.fin) {
    const v = Object.values(S.more || {}), yes = v.filter((x) => x === 1).length, my = S.more?.[meId()];
    return `<div class="lg-act"><div class="muted small">토론 끝나면 많은 쪽으로(같으면 투표) · ${v.length}/${voters().length}명</div>
      <div class="pick${joined ? '' : ' off'}">${[[1, '🔁 한 바퀴 더', yes], [0, '🗳️ 투표하기', v.length - yes]].map(([x, l, n]) =>
        `<button class="${my === x ? 'on' : ''}" data-more-v="${x}" ${joined ? '' : 'disabled'}>${l} <small>${n}</small></button>`).join('')}</div></div>`;
  }
  if (S.ph === 'vote') {
    return `<div class="lg-act"><div class="poll${joined ? '' : ' off'}">${S.order.filter((id) => id !== meId()).map((id) =>
      `<label class="${mine.vote === id ? 'on' : ''}" data-vote="${esc(id)}"><input type="radio" name="lg-v" ${mine.vote === id ? 'checked' : ''} ${joined ? '' : 'disabled'} /> ${av(id)} ${esc(nameOf(id))}</label>`).join('')}</div></div>`;
  }
  if (amGuesser()) {
    return `<div class="lg-act"><div class="mine turn"><input id="lg-guess" maxlength="20" placeholder="제시어가 뭘까요? (주관식)" autocomplete="off" /><div class="row"><span>마지막 기회 · 한 번만</span><button id="lg-gsend">맞히기</button></div></div></div>`;
  }
  if (S.ph === 'end') return lobbyHtml(); // 결과는 채팅 칸에 (12/17)
  // 판 중에 온 사람 = 아래 입력 자리 한 줄로 안내
  return '';
}
function composer() {
  if (S && S.ph === 'join') return '';
  if (S && S.ph === 'talk' && turnId() === meId()) return ''; // 설명은 설명판 내 줄에서 (sayRowHtml)
  if (amGuesser()) return ''; // 맞히는 라이어는 맞히기 칸만
  if (!canChat(meId())) {
    const t = !share.me?.li ? '손님은 구경만 — 게임에 로그인하고 다시 들어오면 같이 해요'
      : dupMe() ? '이 계정은 다른 창에서 이미 들어와 있어요 (이 창은 구경)'
      : S && S.ph === 'join' ? '' : '👀 구경 중 — 이 판이 끝나면 ☐ 레디로 같이 해요 · 채팅은 참가자만 (반응 😂🤔👀은 돼요)';
    return t ? `<div class="lg-ro muted small">${t}</div>` : '';
  }
  const canReady = (!S || S.ph === 'end') && players().some((p) => p.id === meId());
  const rb = canReady ? `<button class="ready${isReady(meId()) ? ' on' : ''}" id="lg-ready" title="${isReady(meId()) ? '누르면 레디 취소' : '준비됐으면 눌러요 — 모두 레디하면 5초 뒤 시작'}"><span class="box">${isReady(meId()) ? '✓' : ''}</span>레디</button>` : '';
  return `<div class="mine one"><input id="lg-say" data-mode="chat" maxlength="${MAX_TEXT}" placeholder="💬 채팅 — 모두에게 보여요 (${MAX_TEXT}자)" autocomplete="off" /><button id="lg-send">보내기</button>${rb}</div>`;
}

// 🔔 창 색 알림(12/17 사용자): 내 차례·내가 할 일이 생기면 파랗게, 단계가 바뀌면 노랗게 채팅 칸이 세 번 번쩍
//  다른 창을 보고 있으면 탭 제목 앞에 (1) — 이 창으로 돌아오면 지움 (웹 페이지는 작업 표시줄을 직접 깜빡일 수 없어서 이것으로)
let alertPh, alertNeed = false, flashT = 0; // alertPh: undefined = 아직 처음(들어오자마자는 안 번쩍)
function alertCheck() {
  const ph = S && S.ph !== 'join' && S.order.includes(meId()) ? `${S.gid}|${S.ph}|${S.laps}` : null;
  const need = needMe(), first = alertPh === undefined;
  if (!first && need && !alertNeed) flash('me');
  else if (!first && ph && ph !== alertPh) flash('ph');
  alertPh = ph; alertNeed = need;
}
function flash(kind) {
  const el = $('side');
  if (!el) return;
  el.classList.remove('fl-me', 'fl-ph');
  void el.offsetWidth; // 애니메이션 처음부터
  el.classList.add(kind === 'me' ? 'fl-me' : 'fl-ph');
  clearTimeout(flashT);
  flashT = setTimeout(() => el.classList.remove('fl-me', 'fl-ph'), 2700);
  if (!document.hasFocus() && !/^\(1\) /.test(document.title)) document.title = '(1) ' + document.title;
}
addEventListener('focus', () => { if (/^\(1\) /.test(document.title)) document.title = document.title.slice(4); });

// ⌨️ 한글 조합 지키기(10장 ①): 입력 칸을 다시 만들면 치던 글자('ㅎ'+'ㅏ')가 끊겨 오타가 남
// → 화면은 통째로 바꾸지 않고 바뀐 곳만 고침(morph — 입력 칸은 그대로) + 조합 중엔 다시 그리기를 잠깐 미룸(최대 0.8초)
let composing = false, composeAt = 0, renderLater = false;
const isEnter = (e) => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229; // 229 = 조합 중(맥 사파리 등)
function trackIme(el) {
  el.addEventListener('compositionstart', () => { composing = true; composeAt = Date.now(); });
  el.addEventListener('compositionend', () => { composing = false; if (renderLater) { renderLater = false; setTimeout(render, 0); } });
  el.addEventListener('blur', () => { composing = false; if (renderLater) { renderLater = false; setTimeout(render, 0); } });
}
// 같은 자리·같은 종류(태그·id·data-* 이름)면 그 요소를 두고 속성·글자만 맞춤, 아니면 새것으로 바꿈
const sig = (el) => el.nodeName + '#' + el.id + '|' + [...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-')).sort().join(',');
function morph(a, b) {
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  if (a.nodeName === 'INPUT' || a.nodeName === 'TEXTAREA') return; // 쓰던 글·커서·조합 그대로
  const ac = [...a.childNodes], bc = [...b.childNodes];
  bc.forEach((n, i) => {
    const o = ac[i];
    if (!o) a.appendChild(n);
    else if (o.nodeType === 3 && n.nodeType === 3) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
    else if (o.nodeType === 1 && n.nodeType === 1 && sig(o) === sig(n)) morph(o, n);
    else a.replaceChild(n, o);
  });
  for (let i = bc.length; i < ac.length; i++) ac[i].remove();
}
function render() {
  if (composing && Date.now() - composeAt < 800) { renderLater = true; return; }
  composing = false; renderLater = false;
  countUnread();
  const tk = S && turnId() === meId() && meId() ? `${S.gid}:${S.n}:${S.turn}` : '';
  if (tk && tk !== lockKey) { lockKey = tk; lockUntil = Date.now() + SAY_LOCK_MS; draft.say = ''; } // 설명 칸은 빈 칸으로 시작(12/17 사용자: 쓰던 채팅 글을 옮기지 않음 — 채팅 글은 차례 뒤 채팅 줄에 그대로) // 내 차례 시작 → 3초 잠금 · 설명 칸은 빈 칸으로(치던 채팅 글은 채팅 칸에)
  share.dot(share.hidden && needMe());
  if (S && S.ph === 'talk' && turnId() !== meId() && nextId() === meId()) myNote(`next:${S.gid}:${S.turn}`, '⏭️ 다음이 내 차례예요 — 설명을 미리 생각해 두세요');
  alertCheck();
  const g = $('game');
  if (!g || !share.me) return;
  // 쓰던 글·커서·스크롤 지키기
  const old = document.activeElement?.id === 'lg-say' || document.activeElement?.id === 'lg-guess' ? document.activeElement : null;
  const keep = old ? [old.id, old.selectionStart, old.selectionEnd, old.dataset.mode] : null;
  const ch = $('lg-chat'), atBottom = !ch || ch.scrollHeight - ch.scrollTop - ch.clientHeight < 40;
  const chTop = ch?.scrollTop || 0, bdTop = $('lg-board')?.scrollTop || 0;
  const board = boardHtml();
  const tpl = document.createElement('div');
  tpl.innerHTML = headHtml() + board + chatHtml() + actHtml() + composer();
  morph(g, Object.assign(tpl, { className: g.className, id: g.id })); // 바뀐 곳만 (입력 칸·스크롤 그대로)
  g.classList.toggle('has-board', !!board); // 세로로 긴 창: 설명판 | 채팅 나란히 (memo.css)
  const say = $('lg-say');
  const fresh = say && !say.__bound;
  if (say) say.__bound = 1;
  if (fresh) {
    const mode = say.dataset.mode;
    say.value = draft[mode];
    if ((keep && keep[0] === 'lg-say') || typing || mode === 'say') { say.focus({ preventScroll: true }); if (keep && keep[3] === mode) say.setSelectionRange(keep[1], keep[2]); }
    say.oninput = () => { draft[mode] = say.value; };
    say.onfocus = () => { typing = true; };
    say.onblur = () => { typing = false; };
    say.onkeydown = (e) => { if (isEnter(e)) { e.preventDefault(); sendSay(); } };
    trackIme(say);
  }
  if ($('lg-send')) $('lg-send').onclick = sendSay;
  g.querySelectorAll('[data-rx]').forEach((el) => { el.onclick = () => { const [k, e] = el.dataset.rx.split('|'); act('rx', { k, e }); }; });
  g.querySelectorAll('[data-more-v]').forEach((el) => { el.onclick = () => { if (inGame() && S.ph === 'more') act('more', +el.dataset.moreV); }; });
  g.querySelectorAll('[data-vote]').forEach((el) => { el.onclick = (e) => { e.preventDefault(); vote(el.dataset.vote); }; });
  g.querySelectorAll('[data-more]').forEach((el) => { el.onclick = () => moreMenu(el.dataset.more); });
  const pk = $('lg-peek');
  if (pk) pk.onclick = () => { peek = !peek; render(); };
  $('lg-help').onclick = () => { guideOpen = !guideOpen; guideTop = guideOpen; render(); };
  const gok = $('lg-guide-ok');
  if (gok) gok.onclick = () => { guideOpen = false; lsSet(LS_GUIDE, '1'); render(); };
  const gIn = $('lg-guess');
  if (gIn && !gIn.__bound) {
    gIn.__bound = 1;
    gIn.value = draft.guess;
    if (!keep || keep[0] === 'lg-guess') { gIn.focus({ preventScroll: true }); if (keep) gIn.setSelectionRange(keep[1], keep[2]); }
    gIn.oninput = () => { draft.guess = gIn.value; };
    const go = () => { const w = str(gIn.value, 20); if (w) guess(w); };
    gIn.onkeydown = (e) => { if (isEnter(e)) { e.preventDefault(); go(); } };
    trackIme(gIn);
    $('lg-gsend').onclick = go;
  }
  const back = $('lg-back');
  if (back) back.onclick = () => { setWatch(false); act('back'); render(); };
  const rest = $('lg-rest');
  if (rest) rest.onclick = () => { setWatch(true); lastRest = Date.now(); act('rest'); render(); share.ui.toast('관전할게요 — [다음 판 참가]로 언제든 돌아와요'); };
  const cs = $('lg-cat');
  if (cs) cs.onchange = (e) => { setup.cat = e.target.value; broadcast(); };
  const ms = $('lg-mode');
  if (ms) ms.onchange = (e) => { setup.mode = okMode(e.target.value); broadcast(); };
  const tb = $('lg-tbl');
  if (tb) tb.onclick = () => { tblOpen = tb.nextElementSibling.hidden; render(); };
  g.querySelectorAll('[data-spec]').forEach((el) => { el.onclick = () => sendSpec(el.dataset.spec); });
  const rb = $('lg-ready');
  if (rb) rb.onclick = () => { act('ready', !isReady(meId())); };
  // 스크롤: 채팅은 맨 아래를 보고 있었으면 따라 내려감(처음 안내 카드는 위) · 설명판은 지금 차례 줄이 보이게
  const ch2 = $('lg-chat');
  // (12/17 고침: 예전엔 '게임 방법' 카드를 안 닫은 사람(대개 처음 온 관전자)은 그릴 때마다 맨 위로 끌려 올라갔음 → 처음 한 번만 위)
  if (ch2) { ch2.scrollTop = guideTop ? 0 : atBottom ? ch2.scrollHeight : chTop; guideTop = false; }
  const bd = $('lg-board');
  if (bd) { bd.scrollTop = bdTop; const tr = bd.querySelector('.row.turn'); if (tr && (tr.offsetTop < bd.scrollTop || tr.offsetTop + tr.offsetHeight > bd.scrollTop + bd.clientHeight)) bd.scrollTop = tr.offsetTop - 30; }
}
// 내 제시어가 글에 들어 있나(띄어쓰기·기호 빼고) — 시민이 실수로 정답을 말하지 않게(10장 ②). 라이어는 제시어를 모르니 해당 없음
const squash = (t) => String(t || '').toLowerCase().replace(/[\s_.,!?~\-]/g, '');
function hasMyWord(tx) {
  const r = S && S.ph !== 'end' && mine.gid === S.gid ? mine.role : null;
  const w = r && !r.liar && !r.none ? squash(r.word) : '';
  return !!w && squash(tx).includes(w);
}
function sendSay() {
  const el = $('lg-say');
  const tx = str(el?.value, MAX_TEXT);
  if (!tx) return;
  if (isBadText(tx)) { share.ui.toast('그 말은 쓸 수 없어요'); return; }
  if (hasMyWord(tx)) { share.ui.toast('🔒 제시어가 들어 있어요! 다른 말로 써 주세요'); return; }
  if (el.dataset.mode === 'chat') {
    if (Date.now() - lastChat < CHAT_GAP) { share.ui.toast('조금 천천히 써 주세요'); return; }
    lastChat = Date.now();
    draft.chat = ''; el.value = '';
    act('chat', { tx });
    return;
  }
  if (sayLocked()) { share.ui.toast(`잘못 보내지 않게 ${lockLeft()}초만 기다려 주세요`); return; }
  draft.say = ''; el.value = '';
  act('say', tx);
}
// 📋 대기실(판 전·판 끝난 뒤): '표 1. 참가자' + 한 줄 요약(레디·시작·주제) — 12/17 사용자: 문서 표 모양, 모두 레디 + 3명이면 5초 뒤 시작
const isReady = (id) => rdy.includes(id);
let tblOpen = null; // 참가자 표 펼침: null = 저절로(판 끝난 뒤 접힘) · true/false = 내가 고름
function stateOf(p, ps) {
  if (!p.li) return ['손님 · 구경', 'off'];
  if (ps.some((x) => x.id === p.id)) return isReady(p.id) ? ['<span class="ck">☑</span> 레디', 'rd'] : ['<span class="ck">☐</span> 대기', ''];
  if (away.includes(p.id)) return [p.st === 'away' ? '🌙 자리 비움 · 관전' : '관전', 'off'];
  const same = share.people.find((x) => x.li && lc(x.nick) === lc(p.nick));
  if (same && same.id !== p.id) return ['다른 창 · 구경', 'off'];
  return ['자리 없음 · 구경', 'off'];
}
function lobbyHtml() {
  const ps = players(), host = hostP(), iHost = isHost();
  // 판이 끝난 뒤엔 표를 접어 둠(12/17: 표가 채팅 칸을 다 가려서 결과·채팅을 못 보던 것) — 제목 줄을 누르면 펼침
  const open = tblOpen ?? !(S && S.ph === 'end');
  const nR = ps.filter((p) => isReady(p.id)).length;
  const shown = []; const seenNick = new Set();
  for (const p of share.people) { const k = p.li ? lc(p.nick) : 'g:' + p.id; if (p.id !== meId() && seenNick.has(k)) continue; seenNick.add(k); shown.push(p); }
  const rows = shown.map((p, i) => {
    const [st, cls] = stateOf(p, ps);
    const note = [p.id === host?.id ? '👑 방장' : '', p.id === meId() ? '나' : '', p.st === 'away' && !away.includes(p.id) ? '🌙' : ''].filter(Boolean).join(' · ');
    // 👑 방장(진행)은 레디 안 하는 사람을 관전으로 보낼 수 있음 (12/17 사용자)
    const kick = iHost && p.id !== meId() && ps.some((x) => x.id === p.id) ? `<button class="lnk kick" data-spec="${esc(p.id)}" title="이 사람을 관전으로 보내요 (다음 판 참가를 누르면 돌아와요)">관전으로</button>` : '';
    const pf = share.pfOf(p.id);
    return `<tr class="${cls}${p.id === meId() ? ' me' : ''}"><td class="tc">${i + 1}</td><td>${pf ? `<img class="pf-s" src="${pf}" alt="" />` : ''}${esc(p.nick)}</td><td>${st}</td><td class="muted">${note}${kick}</td></tr>`;
  }).join('');
  const all = ps.length >= MIN_PLAYERS && nR === ps.length;
  const when = all && nextUntil ? `<b><span class="clk2">${mmss(nextUntil - Date.now())}</span> 뒤 시작</b>` : ps.length < MIN_PLAYERS ? `${MIN_PLAYERS}명부터 (지금 ${ps.length}명)` : '모두 레디하면';
  const c = setup.cat === 'any' ? '아무거나' : catById(setup.cat)?.name || '';
  const cat = isHost()
    ? `<select id="lg-cat"><option value="any">아무거나</option>${CATS.map((x) => `<option value="${x.id}" ${setup.cat === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`
    : esc(c);
  const mdName = MODES.find(([k]) => k === okMode(setup.mode))[1];
  const mode = isHost()
    ? `<select id="lg-mode" title="🤪 바보 = 라이어도 다른 낱말을 받아 자기가 라이어인 줄 몰라요">${MODES.map(([k, n]) => `<option value="${k}" ${okMode(setup.mode) === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`
    : esc(mdName);
  let mine2 = '';
  if (share.me.li && !dupMe() && (away.includes(meId()) || iWatch)) mine2 = `<div class="wait watch"><div>👀 <b>관전 중</b>이에요${away.includes(meId()) && !iWatch && share.me.st === 'away' ? ' — 자리를 1분 넘게 비웠어요' : ''}</div><button class="go" id="lg-back">다음 판 참가</button></div>`;
  else if (seatFull()) mine2 = `<div class="wait note">방이 꽉 찼어요(${MAX_SEATS}명) — 구경하다 자리가 나면 같이 해요</div>`;
  else if (!share.me.li) mine2 = `<div class="wait note">손님은 구경만 할 수 있어요 — 게임에 로그인하고 다시 들어오면 같이 해요</div>`;
  else if (dupMe()) mine2 = `<div class="wait note">이 계정은 다른 창에서 이미 들어와 있어요(이 창은 구경)</div>`;
  return `<div class="lg-act lobby lg-room">
    <div class="cap fold-cap" id="lg-tbl" title="${open ? '표 접기' : '표 펼치기'}"><b>표 1.</b> 참가자 (${ps.length}/${MAX_SEATS}) <span class="arr">${open ? '▾ 접기' : '▸ 펼치기'}</span>${open ? '' : ` <span class="muted">${ps.map((p) => `${isReady(p.id) ? '☑' : '☐'}${esc(p.nick)}`).join(' ')}</span>`}</div>
    <div class="tbl"${open ? '' : ' hidden'}><table class="t"><tr><th style="width:26px" class="tc">#</th><th>이름</th><th style="width:96px">준비</th><th style="width:${iHost ? 104 : 64}px">비고</th></tr>${rows}</table></div>
    <div class="kv"><span><b>레디</b> ${nR}/${ps.length}</span><span><b>시작</b> ${when}</span><span><b>주제</b> ${cat}</span><span><b>모드</b> ${mode}</span>${ps.some((p) => p.id === meId()) ? '<button class="lnk" id="lg-rest" title="레디 안 하고 이번 판은 구경해요">관전하기</button>' : ''}</div>
    ${mine2}</div>`;
}
function updateClock() {
  const sb = document.querySelector('#game #lg-send.lock');
  if (sb) { if (sayLocked()) { const t = `${lockLeft()}초`; if (sb.textContent !== t) sb.textContent = t; } else { sb.classList.remove('lock'); sb.disabled = false; sb.removeAttribute('title'); sb.textContent = '올리기'; } }
  const left = mmss(until - Date.now());
  document.querySelectorAll('#game .clk').forEach((el) => { if (el.textContent !== left) el.textContent = left; });
  const nx = mmss(nextUntil - Date.now());
  document.querySelectorAll('#game .clk2').forEach((el) => { if (el.textContent !== nx) el.textContent = nx; });
}

// ⋯ 숨기기·신고 (광장과 같은 목록·같은 신고)
async function moreMenu(id) {
  const nick = nameOf(id);
  const v = await share.ui.modal(`${nick} 님의 글`, `<p class="muted">숨기면 이 사람 글이 내 화면에서 안 보여요(광장에서도). 욕설은 신고해 주세요.</p>`,
    [{ l: '닫기', v: null }, { l: '숨기기', v: 'hide' }, { l: '신고', v: 'report', cls: 'pri' }]);
  if (v === 'hide') { hideNick(nick); share.ui.toast(`${nick} 님을 숨겼어요`); render(); }
  if (v === 'report') {
    if (!(verified ??= await whoAmI())) return share.ui.toast('신고는 게임에 로그인한 사람만 할 수 있어요');
    const tx = [...(S?.said || []), ...chatBox().chat].filter((x) => x.id === id && x.tx).map((x) => x.tx).join(' / ').slice(0, 100) || '';
    const r = await rpc('pingpong_report', { p_token: token(), p_target_nick: nick, p_kind: 'swear', p_text: `[필기 노트] ${tx}`.slice(0, 100) });
    share.ui.toast({ ok: '신고했어요 — 고마워요', already: '오늘 이미 신고한 사람이에요', too_many: '오늘은 신고를 더 할 수 없어요', own: '나는 신고할 수 없어요' }[r?.status] || '신고하지 못했어요 (손님은 신고 대상이 아니에요)');
  }
}

export function initLiar() {
  share.on('msg', onMsg);
  let listSig = '';
  share.on('list', (ps) => { // 명단이 정말 바뀌었을 때만(들어옴·나감·자리 비움) 통째로 — 같은 명단이 다시 와도 안 보냄
    if (!active()) return;
    render();
    const sig = (ps || share.people).map((p) => `${p.id}:${p.li ? 1 : 0}:${p.st}`).join(',');
    if (sig === listSig) return;
    listSig = sig;
    if (isHost()) broadcast();
  });
  share.on('room', (on) => {
    if (on && active()) entered = Date.now();
    if (!on || !active()) {
      S = null; idle.chat = []; idle.cc = 0; draft.say = draft.chat = draft.guess = ''; lastSent = ''; gotQ = null; nextUntil = 0; away = []; setup = { cat: 'any', mode: 'normal' }; peek = false; seen = { gid: null, total: 0 };
      Object.assign(mine, { gid: null, joined: false, role: null, pay: null, vote: null, sent: null, fail: 0, retryAt: 0, stop: false });
      notes.length = 0; notedKeys.clear(); alertPh = undefined; tblOpen = null; share.dot(false);
      $('game')?.classList.remove('has-board');
    }
  });
  setInterval(() => { if (!active()) return; hostTick(); relay(); syncMine(); updateClock(); }, 250);
  if (import.meta.env.DEV) window.__liar = { get S() { return S; }, get mine() { return mine; }, get host() { return hostP()?.nick; }, start, act }; // 시험용(개발 서버만)
}
