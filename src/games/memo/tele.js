// 🎨 빈 문서 속 텔레스트레이션 — 1단계 (docs/dev/tele.md)
//  - 방 = 채팅 목록의 텔레스트레이션 (1)·(2) (share.js ROOMS, kind: 'tele') · 방마다 참가 8명 · 3명부터 · 로그인만 참가, 손님은 구경만
//  - 대기실 '표 1. 참가자' + ☐ 레디 → 모두 레디 + 3명 이상이면 5초 뒤 시작 · 자리 비움 1분 = 관전 · 방장 [관전으로]
//  - 모드: ✍️ 자유 제시어(기본, [🎲 랜덤 추천]) / 🎲 랜덤 제시어(바로 그림부터) · 그리기 45/60/90초 · 길이 전원/짧게
//  - 네트워크 아끼기: 그림은 제출 시 `ts`로 딱 1번 방송(정수 좌표 배열, ~1~4KB) · 진행자 상태 `tg`엔 그림 미포함 · 심장 박동 `tb`
//  - 마지막 결과 감상: 방장이 [◀ 이전] [다음 장 ▶] [다음 스케치북 ▶]으로 한 장씩 공개 · 반응 😂🤔👀(손님도) · 자유 채팅
import { share, whoAmI, rpc, token, MAX_SEATS } from './share.js';
import { isBadText } from './liar.js';
import { isHidden, hideNick } from '../../ui/plazaHide.js';
import { pickRandomPrompt } from './telePrompts.js';
import { CW, CH, PALETTE, WIDTHS, cleanStrokes, strokesBytes, renderStrokes, bindDrawCanvas, exportBookPng } from './teleCanvas.js';

export const MIN_PLAYERS = 3;
const MAX_PROMPT = 25, MAX_TEXT = 30;
const PROMPT_MS = 30e3, GUESS_MS = 30e3, VOTE_MS = 20e3, DRAW_OPTS = [45, 60, 90], EARLY_MS = 1000, GRACE_MS = 1800;
const READY_MS = 5e3, NEXT_MS = 20e3, AWAY_KICK_MS = 60e3;
const BEAT_GAME = 5000, BEAT_IDLE = 15000, ASK_GAP = 3000, NEED_GAP = 1500;
const RX = ['😂', '🤔', '👀'], VT = ['👍', '👎'], CHAT_GAP = 2000, MAX_CHAT = 60, KEEP_CHAT = 20;
const LS_GUIDE = 'memo-tele-guide', SS_WATCH = 'memo-tele-watch';
const call = (fn, args = {}) => rpc(`pingpong_tele_${fn}`, { p_token: token(), ...args });

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const firstChar = (n) => [...(n || '?')][0];
const lc = (n) => String(n || '').trim().toLowerCase();
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
const active = () => share.room?.kind === 'tele';

// S = 진행자 상태(그림 데이터 없음):
//  { n, gid, sv, svVote, ph:'prompt'|'draw'|'guess'|'reveal'|'awards'|'end', mode:'free'|'rand', drawSec, len:'all'|'short',
//    order:[id], names:{id:nick}, r, lastR, offset, done:[bookIdx], rev:{b, step}, awards:{best,worst,maxUp,maxDown}, res:{...}, rx:{'b:r':{👍:[id],👎:[id],😂:[id]}}, chat:[...], cc }
let S = null;
const idle = { chat: [], cc: 0 };
const chatBox = () => S || idle;
const cache = new Map(); // `${gid}:${b}:${r}` → { k:'prompt'|'draw'|'guess', by, tx?, st?, auto?, skip? }
const cacheKey = (gid, b, r) => `${gid}:${b}:${r}`;
const shownHidden = new Set(); // 숨긴 사람의 그림을 임시로 [보기] 누른 키

let until = 0, earlyAt = 0, nextUntil = 0;
let setup = { mode: 'free', drawSec: 60, len: 'all' };
let away = [], rdy = [], tblOpen = null;
let guideOpen = !lsGet(LS_GUIDE), guideTop = guideOpen;
let iWatch = (() => { try { return sessionStorage.getItem(SS_WATCH) === '1'; } catch { return false; } })();
const setWatch = (on) => { iWatch = on; try { on ? sessionStorage.setItem(SS_WATCH, '1') : sessionStorage.removeItem(SS_WATCH); } catch { /* */ } };

// 내 작업 상태 (라운드 바뀔 때 초기화, Esc 접기·펴기 때는 그대로 유지)
let roundKey = '', autoSubKey = '';
let draftPrompt = '', draftGuess = '', draftChat = '';
let myStrokes = [], curColor = 0, curWidth = 1, curTool = 'pen', erasing = false, wordHidden = false;
let isDrawing = false, typing = false, lastChat = 0, lastRest = 0, lastLimitToast = 0;
const chatAt = new Map();

// 서버 코인·투표 상태 (145_memo_tele.sql — 30+5n · 하루 30판)
let svJoinedGid = '', svDealtGid = '', svVotedGid = '', svTallyGid = '', svStartAt = 0, awStartAt = 0, lastDealTry = 0, lastTallyTry = 0;
let openingVote = false, voteBusy = false, tallying = false;
let myPickDraw = '', myPickGuess = '', myCoinRes = null;

let seq = 0, gotQ = null, lastBeat = 0, lastFull = 0, lastSent = '', lastAsk = 0, lastNeed = 0, lastMiss = 0, lastKick = 0;
let heard = Date.now(), lastRelay = 0, entered = 0, verified = null;
let seen = { gid: null, total: 0 };
let alertPh, alertNeed = false, flashT = 0, lastRevKey = '';
let composing = false, composeAt = 0, renderLater = false;
const isEnter = (e) => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229;

const meId = () => share.me?.id;
const nameOf = (id) => S?.names?.[id] || share.people.find((p) => p.id === id)?.nick || '?';
const present = (id) => share.people.some((p) => p.id === id);
const dupMe = () => !!share.me?.li && share.people.findIndex((p) => p.li && lc(p.nick) === lc(share.me.nick)) !== share.people.findIndex((p) => p.id === meId());
const players = () => { const s = new Set(); return share.people.filter((p) => p.li && !away.includes(p.id) && !s.has(lc(p.nick)) && s.add(lc(p.nick))).slice(0, MAX_SEATS); };
const seatFull = () => !!share.me?.li && !dupMe() && !away.includes(meId()) && !iWatch && !players().some((p) => p.id === meId());
const inGame = () => !!S && S.ph !== 'end' && S.order.includes(meId());
const playing = () => !!S && S.ph !== 'end';
const isReady = (id) => rdy.includes(id);

function hostOf(s) {
  if (s && s.ph !== 'end') { const h = share.people.find((p) => p.li && s.order.includes(p.id)); if (h) return h; }
  return share.people.find((p) => p.li) || null;
}
const hostP = () => hostOf(S);
const isHost = () => active() && !!meId() && Date.now() - entered > 3000 && hostP()?.id === meId();

// ── 스케치북 순환 수학 ──
const roundKind = (r) => (r === 0 ? 'prompt' : r % 2 === 1 ? 'draw' : 'guess');
const bookFor = (pIdx, r, N, offset) => (pIdx - ((r - offset) % N) + N * 4) % N;
const playerFor = (b, r, N, offset) => (b + r - offset + N * 4) % N;
const myBookOf = (s = S) => {
  if (!s || !s.order.includes(meId())) return -1;
  return bookFor(s.order.indexOf(meId()), s.r, s.order.length, s.offset);
};
const totalSteps = (s = S) => (s ? s.lastR + 1 : 0);
const stepNo = (s = S) => {
  if (!s) return 0;
  return s.mode === 'rand' ? s.r : s.r + 1;
};
const stepTotal = (s = S) => {
  if (!s) return 0;
  return s.mode === 'rand' ? s.lastR : s.lastR + 1;
};
const phaseMs = (ph, s = S) => (ph === 'prompt' ? PROMPT_MS : ph === 'guess' ? GUESS_MS : ((s?.drawSec || 60) * 1000));
const canChat = (id) => {
  const p = share.people.find((x) => x.id === id);
  if (!p?.li) return false;
  if (!S || S.ph === 'end' || S.ph === 'reveal' || S.ph === 'awards') return true;
  return false;
};

// ── 단계 데이터 정리·검증 ──
function cleanStep(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.k === 'prompt' || raw.k === 'guess') {
    const max = raw.k === 'prompt' ? MAX_PROMPT : MAX_PROMPT;
    return { k: raw.k, by: typeof raw.by === 'string' ? raw.by.slice(0, 20) : '', tx: str(raw.tx, max), ...(raw.auto ? { auto: 1 } : {}), ...(raw.skip ? { skip: 1 } : {}) };
  }
  if (raw.k === 'draw') {
    return { k: 'draw', by: typeof raw.by === 'string' ? raw.by.slice(0, 20) : '', st: cleanStrokes(raw.st), ...(raw.skip ? { skip: 1 } : {}) };
  }
  return null;
}

// ── 진행자: 방송·진행 ──
function sys(tx, ph) { if (!S) return; S.chat.push({ sys: 1, tx, at: Date.now(), ...(ph ? { ph } : {}) }); if (S.chat.length > MAX_CHAT) S.chat.shift(); }
function broadcast() {
  if (!isHost()) return;
  seq = (seq + 1) % 1e6;
  share.send({ t: 'tg', q: seq, s: S, setup, away, rdy, left: Math.max(0, until - Date.now()), next: nextUntil ? Math.max(0, nextUntil - Date.now()) : 0, ...(S ? {} : { ic: idle.chat }) });
  lastBeat = lastFull = Date.now();
}
function changed() { broadcast(); render(); }

function storeAndSendStep(gid, b, r, st) {
  cache.set(cacheKey(gid, b, r), st);
  share.send({ t: 'ts', gid, b, r, st });
}

function start() {
  if (!active()) return;
  const ps = players();
  if (ps.length < MIN_PLAYERS) return share.ui.toast(`로그인한 사람이 ${MIN_PLAYERS}명 있어야 시작할 수 있어요`);
  // 순서를 살짝 섞어 매 판 다른 조합으로
  const order = ps.map((p) => p.id).sort(() => Math.random() - 0.5);
  const names = Object.fromEntries(ps.map((p) => [p.id, p.nick]));
  const N = order.length;
  const mode = setup.mode === 'rand' ? 'rand' : 'free';
  const drawSec = DRAW_OPTS.includes(+setup.drawSec) ? +setup.drawSec : 60;
  const len = setup.len === 'short' ? 'short' : 'all';
  const offset = mode === 'rand' ? 1 : 0;
  const pairs = len === 'short' ? 2 : Math.max(2, Math.floor(N / 2)); // 3~5명 2세트, 6~7명 3세트, 8명 4세트
  const lastR = pairs * 2; // 짝수 → 마지막 단계는 항상 '맞히기'
  const startR = mode === 'rand' ? 1 : 0;
  const startPh = roundKind(startR);
  const gid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const keep = chatBox().chat.slice(-KEEP_CHAT);
  nextUntil = 0; earlyAt = 0; rdy = [];
  shownHidden.clear();
  myPickDraw = ''; myPickGuess = ''; myCoinRes = null;
  svJoinedGid = ''; svDealtGid = ''; svVotedGid = ''; svTallyGid = ''; svStartAt = 0; awStartAt = 0; lastDealTry = 0; lastTallyTry = 0; openingVote = false; voteBusy = false; tallying = false;
  S = { n: (S?.n || 0) + 1, gid, sv: null, svVote: 0, ph: startPh, mode, drawSec, len, order, names, r: startR, lastR, offset, done: [], rev: { b: 0, step: 1 }, voted: [], awards: null, res: null, rx: {}, chat: keep, cc: 0 };
  if (mode === 'rand') {
    const used = new Set();
    for (let b = 0; b < N; b++) {
      const tx = pickRandomPrompt(used);
      storeAndSendStep(gid, b, 0, { k: 'prompt', by: '', tx, auto: 1 });
    }
    sys(`── ${S.n}판 시작 · 🎲 랜덤 제시어 · 그림 ${pairs}번·맞히기 ${pairs}번 (${drawSec}초) ──`);
    sys(`1/${stepTotal(S)} 그림 그리기 (${drawSec}초)`, `r:${S.r}`);
  } else {
    sys(`── ${S.n}판 시작 · ✍️ 자유 제시어 · 그림 ${pairs}번·맞히기 ${pairs}번 (${drawSec}초) ──`);
    sys(`1/${stepTotal(S)} 제시어 쓰기 (30초)`, `r:${S.r}`);
  }
  until = Date.now() + phaseMs(startPh, S);
  roundKey = ''; autoSubKey = ''; draftPrompt = ''; draftGuess = ''; myStrokes = []; wordHidden = false;
  changed();
  // 서버 판 생성(코인용, 145_memo_tele.sql) — 실패해도 게임은 그대로 진행
  const myGid = gid;
  call('start').then((r) => {
    if (r?.status !== 'ok' || !r.game) return;
    if (!S || S.gid !== myGid || S.ph === 'end') { call('abort', { p_game: r.game }); return; }
    S.sv = r.game; svJoinedGid = r.game; svStartAt = Date.now();
    changed();
  }).catch((e) => console.warn('[tele] start', e));
}

function kick() {
  if (players().some((p) => p.id === meId())) return start();
  if (Date.now() - lastKick < 3000) return;
  lastKick = Date.now();
  const to = players()[0];
  if (to) share.send({ t: 'tgo', to: to.id, setup });
}

function sendSpec(id) {
  if (!isHost() || (S && S.ph !== 'end') || away.includes(id) || !present(id) || id === meId()) return;
  away.push(id); rdy = rdy.filter((x) => x !== id);
  const box = chatBox();
  box.chat.push({ sys: 1, tx: `👀 방장이 ${nameOf(id)} 님을 관전으로 보냈어요`, at: Date.now() });
  if (box.chat.length > MAX_CHAT) box.chat.shift();
  changed();
}

function autoFillMissing() {
  if (!S) return;
  const N = S.order.length, k = roundKind(S.r);
  const used = new Set();
  for (let b = 0; b < N; b++) {
    if (S.done.includes(b)) continue;
    const owner = S.order[playerFor(b, S.r, N, S.offset)];
    let st;
    if (k === 'prompt') st = { k: 'prompt', by: owner, tx: pickRandomPrompt(used), auto: 1 };
    else if (k === 'draw') st = { k: 'draw', by: owner, st: [], skip: 1 };
    else st = { k: 'guess', by: owner, tx: '(모르겠어요)', skip: 1 };
    storeAndSendStep(S.gid, b, S.r, st);
    S.done.push(b);
  }
}

function advanceRound() {
  if (!S || !['prompt', 'draw', 'guess'].includes(S.ph)) return;
  autoFillMissing();
  earlyAt = 0;
  if (S.r >= S.lastR) {
    S.ph = 'reveal'; S.rev = { b: 0, step: 1 }; S.done = []; until = 0;
    sys(`📖 결과 감상 시작 — 방장(${nameOf(hostP()?.id)})이 한 장씩 넘겨 줘요 · 그림마다 👍/👎를 눌러 주세요!`);
    changed();
    return;
  }
  S.r++;
  S.ph = roundKind(S.r);
  S.done = [];
  until = Date.now() + phaseMs(S.ph, S);
  const label = S.ph === 'draw' ? `그림 그리기 (${S.drawSec}초)` : '그림 맞히기 (30초)';
  sys(`${stepNo(S)}/${stepTotal(S)} ${label}`, `r:${S.r}`);
  changed();
}

function endGame(msg, abortSv = true) {
  if (!S) return;
  if (abortSv && S.sv && S.ph !== 'end' && S.ph !== 'awards' && isHost()) {
    const sv = S.sv;
    call('abort', { p_game: sv }).catch(() => {});
  }
  S.ph = 'end'; until = 0; earlyAt = 0;
  if (msg) sys(msg);
  changed();
}

function computeAwards(s) {
  const N = s.order.length, maxR = totalSteps(s);
  const list = [];
  let maxUp = 0, maxDown = 0;
  for (let b = 0; b < N; b++) {
    for (let r = 0; r < maxR; r++) {
      if (roundKind(r) !== 'draw') continue;
      const rx = s.rx?.[`${b}:${r}`] || {};
      const up = (rx['👍'] || []).filter((id) => s.order.includes(id)).length;
      const down = (rx['👎'] || []).filter((id) => s.order.includes(id)).length;
      const by = cache.get(cacheKey(s.gid, b, r))?.by || s.order[playerFor(b, r, N, s.offset)];
      list.push({ b, r, by, up, down });
      if (up > maxUp) maxUp = up;
      if (down > maxDown) maxDown = down;
    }
  }
  return {
    best: maxUp > 0 ? list.filter((x) => x.up === maxUp) : [],
    worst: maxDown > 0 ? list.filter((x) => x.down === maxDown) : [],
    maxUp,
    maxDown,
  };
}

async function openAwards() {
  if (!isHost() || !S || S.ph !== 'reveal' || openingVote) return;
  openingVote = true;
  const gid = S.gid;
  try {
    S.awards = computeAwards(S);
    S.ph = 'awards'; S.voted = []; earlyAt = 0; until = 0; awStartAt = Date.now();
    // 수상 그림이 다른 사람 캐시에도 보이도록 바로 방송
    for (const c of [...S.awards.best, ...S.awards.worst]) {
      const st = cache.get(cacheKey(gid, c.b, c.r));
      if (st) share.send({ t: 'ts', gid, b: c.b, r: c.r, st });
    }
    const bNames = [...new Set(S.awards.best.map((x) => nameOf(x.by)))];
    const wNames = [...new Set(S.awards.worst.map((x) => nameOf(x.by)))];
    sys(`🏆 투표 결과 · 👍 최고의 그림: ${bNames.length ? bNames.join(', ') : '없음'} · 👎 최악의 그림: ${wNames.length ? wNames.join(', ') : '없음'}`);
    changed();
    // 기존 145_memo_tele.sql 함수를 그대로 써서 코인 지급 (새 SQL 없음)
    if (S.sv) {
      if (svDealtGid !== S.sv) {
        const d = await call('deal', { p_game: S.sv });
        if (d?.status === 'ok' && d.phase === 'play') svDealtGid = S.sv;
        else if (d?.status === 'ok' && d.phase === 'end') { S.sv = null; return; }
      }
      if (S.sv && S.gid === gid) {
        const r = await call('vote_open', { p_game: S.sv });
        if (r?.status === 'ok' && S?.gid === gid) {
          S.svVote = 1;
          changed();
          sendMyAwardVote();
        }
      }
    }
  } catch (e) {
    console.warn('[tele] openAwards', e);
  } finally {
    openingVote = false;
  }
}

async function sendMyAwardVote() {
  if (!S || S.ph !== 'awards' || !S.sv || !S.svVote || !inGame() || svVotedGid === S.gid) return;
  const gid = S.gid;
  svVotedGid = gid;
  const pickOther = (arr) => {
    const id = arr?.find((x) => x.by && x.by !== meId())?.by;
    return id ? nameOf(id) : '';
  };
  const dNick = pickOther(S.awards?.best);
  const wNick = pickOther(S.awards?.worst);
  try {
    if (dNick || wNick) {
      await call('vote', { p_game: S.sv, p_best_draw: dNick, p_best_guess: wNick });
    }
    act('voted');
  } catch (e) {
    console.warn('[tele] auto vote', e);
  }
}

async function tallyAwards() {
  if (!isHost() || !S || S.ph !== 'awards' || !S.sv || !S.svVote || tallying || S.res) return;
  tallying = true;
  const gid = S.gid, sv = S.sv;
  try {
    const r = await call('tally', { p_game: sv });
    if (r?.status === 'wait') return;
    if (r?.status === 'ok' && r.phase === 'end' && S && S.gid === gid) {
      svTallyGid = gid;
      S.res = {
        best_draw: r.best_draw || [],
        best_guess: r.best_guess || [],
        draw_votes: r.draw_votes || [],
        guess_votes: r.guess_votes || [],
      };
      if (r.me) { myCoinRes = { ...r.me, gid }; notifyCoins(myCoinRes); }
      changed();
    }
  } catch (e) {
    console.warn('[tele] tallyAwards', e);
  } finally {
    tallying = false;
  }
}

function notifyCoins(me) {
  if (!me || me.coins == null) return;
  if (me.coins <= 0) share.ui.toast(`오늘 코인 상한(${me.day_cap || 30}판)에 닿았어요`);
  else if (me.bonus > 0) share.ui.toast(`🪙 +${me.coins}코인! (보너스 +${me.bonus} 포함)`);
  else share.ui.toast(`🪙 +${me.coins}코인 받았어요! (오늘 ${me.day_games}/${me.day_cap || 30}판)`);
}

function hostMoveReveal(dir) {
  if (!isHost() || !S || S.ph !== 'reveal') return;
  const N = S.order.length, maxStep = totalSteps(S);
  let { b, step } = S.rev || { b: 0, step: 1 };
  if (dir === 'next') {
    if (step < maxStep) { step++; sys(`${nameOf(S.order[b])} 님의 ${step}장 공개`); }
    else if (b < N - 1) { b++; step = 1; sys(`다음 스케치북: ${nameOf(S.order[b])}`); }
    else return openAwards();
  } else if (dir === 'prev') {
    if (step > 1) step--;
    else if (b > 0) { b--; step = maxStep; }
    else return;
  } else if (typeof dir === 'number' && dir >= 0 && dir < N) {
    b = dir; step = 1;
    sys(`스케치북 보기: ${nameOf(S.order[b])}`);
  }
  S.rev = { b, step };
  // 새로 공개된 장은 방장 캐시에 있으면 바로 함께 방송 (늦게 온 관전자가 '불러오는 중' 없이 즉시 보게)
  if (dir === 'next' || typeof dir === 'number') {
    const curSt = cache.get(cacheKey(S.gid, b, step - 1));
    if (curSt) share.send({ t: 'ts', gid: S.gid, b, r: step - 1, st: curSt });
  }
  changed();
}

function hostAct(from, a, v) {
  if (a === 'back') { if (away.includes(from)) { away = away.filter((x) => x !== from); changed(); } return; }
  if (a === 'rest') { if (present(from) && !away.includes(from)) { away.push(from); rdy = rdy.filter((x) => x !== from); changed(); } return; }
  if (a === 'ready') {
    if (S && S.ph !== 'end') return;
    if (!players().some((p) => p.id === from)) return;
    const on = v === true || v === 1;
    if (on === rdy.includes(from)) return;
    rdy = on ? [...rdy, from] : rdy.filter((x) => x !== from);
    if (!on) nextUntil = 0;
    return changed();
  }
  if (a === 'chat') return hostChat(from, v);
  if (a === 'rx') return hostRx(from, v);
  if (a === 'voted' && S && S.ph === 'awards' && S.order.includes(from)) {
    if (!S.voted.includes(from)) {
      S.voted.push(from);
      if (S.order.every((id) => !present(id) || S.voted.includes(id))) earlyAt = Date.now() + 400;
      changed();
    }
    return;
  }
  if (a === 'unsub' && S && ['prompt', 'draw', 'guess'].includes(S.ph) && S.order.includes(from)) {
    const b = bookFor(S.order.indexOf(from), S.r, S.order.length, S.offset);
    if (S.done.includes(b)) { S.done = S.done.filter((x) => x !== b); earlyAt = 0; changed(); }
  }
}

function hostChat(from, v) {
  if (!v || typeof v !== 'object' || !present(from)) return;
  const tx = str(v.tx, MAX_TEXT), now = Date.now(), box = chatBox();
  if (!tx || !canChat(from) || now - (chatAt.get(from) || 0) < CHAT_GAP - 300) return;
  chatAt.set(from, now);
  box.chat.push({ id: from, tx, at: now });
  if (box.chat.length > MAX_CHAT) box.chat.shift();
  box.cc = (+box.cc || 0) + 1;
  changed();
}

function hostRx(from, v) {
  if (!S || S.ph !== 'reveal' || !present(from) || !v || typeof v !== 'object') return;
  if (!/^\d+:\d+$/.test(String(v.k))) return;
  const isVt = VT.includes(v.e);
  if (!isVt && !RX.includes(v.e)) return;
  if (isVt && !S.order.includes(from)) return; // 👍/👎 투표는 참가자만
  const box = ((S.rx[String(v.k)] ||= {})[v.e] ||= []);
  const i = box.indexOf(from);
  if (i >= 0) box.splice(i, 1); else box.push(from);
  changed();
}

function hostStep(from, m) {
  if (!S || m.gid !== S.gid || !['prompt', 'draw', 'guess'].includes(S.ph)) return;
  const N = S.order.length, b = Math.trunc(Number(m.b)), r = Math.trunc(Number(m.r));
  if (!Number.isInteger(b) || b < 0 || b >= N || !Number.isInteger(r) || r !== S.r) return;
  const expected = S.order[playerFor(b, r, N, S.offset)];
  if (from !== expected) return;
  const st = cleanStep(m.st);
  if (!st || st.k !== roundKind(r)) return;
  st.by = from;
  cache.set(cacheKey(S.gid, b, r), st);
  if (!S.done.includes(b)) S.done.push(b);
  checkEarly();
  changed();
}

function checkEarly() {
  if (!S || !['prompt', 'draw', 'guess'].includes(S.ph)) return;
  const N = S.order.length;
  const allPresentDone = S.order.every((id, i) => !present(id) || S.done.includes(bookFor(i, S.r, N, S.offset)));
  if (allPresentDone) {
    if (!earlyAt) earlyAt = Date.now() + EARLY_MS;
  } else {
    earlyAt = 0;
  }
}

function hostTick() {
  if (!isHost() || !active() || !share.code) return;
  const now = Date.now();
  if (S && S.ph !== 'end') {
    if (S.sv && svDealtGid !== S.sv && svStartAt && now - svStartAt > 2500 && now - lastDealTry > 2000 && ['prompt', 'draw', 'guess', 'reveal'].includes(S.ph)) {
      lastDealTry = now;
      const sv = S.sv;
      call('deal', { p_game: sv }).then((r) => {
        if (r?.status === 'ok' && r.phase === 'play' && S?.sv === sv) svDealtGid = sv;
      }).catch(() => {});
    }
    if (['prompt', 'draw', 'guess'].includes(S.ph)) {
      const alive = S.order.filter(present).length;
      if (alive < 2) return endGame('참가자가 나가 이번 판은 끝났어요');
      checkEarly();
      if (earlyAt && now >= earlyAt) return advanceRound();
      if (now >= until + GRACE_MS) return advanceRound();
    }
    if (S.ph === 'reveal') {
      // 방장 본인이 현재 공개된 장을 잃었으면 참가자들에게 재전송 요청
      askMissingForHost();
    }
    if (S.ph === 'awards' && S.sv && S.svVote && !S.res) {
      const allVoted = S.order.every((id) => !present(id) || S.voted.includes(id));
      if (allVoted && !earlyAt) earlyAt = now + 400;
      if (((earlyAt && now >= earlyAt) || (awStartAt && now - awStartAt > 2200)) && now - lastTallyTry > 1000) {
        lastTallyTry = now;
        tallyAwards();
      }
    }
    return beat();
  }
  const gone = share.people.filter((p) => p.li && p.st === 'away' && p.aw && now - p.aw > AWAY_KICK_MS && !away.includes(p.id));
  if (gone.length) { for (const p of gone) away.push(p.id); rdy = rdy.filter((x) => !gone.some((p) => p.id === x)); return changed(); }
  const ps = players();
  const keepR = rdy.filter((x) => ps.some((p) => p.id === x));
  if (keepR.length !== rdy.length) { rdy = keepR; return changed(); }
  const all = ps.length >= MIN_PLAYERS && ps.every((p) => rdy.includes(p.id));
  if (!all && nextUntil) { nextUntil = 0; return changed(); }
  if (all && !nextUntil) { nextUntil = now + READY_MS; return changed(); }
  if (all && now >= nextUntil) return kick();
  away = away.filter(present);
  beat();
}

function beat() {
  if (share.people.length < 2) return;
  const now = Date.now();
  if (now - lastBeat < (playing() ? BEAT_GAME : BEAT_IDLE)) return;
  lastBeat = now;
  share.send({ t: 'tb', q: seq, p: playing() ? 1 : 0, left: Math.max(0, until - now), next: nextUntil ? Math.max(0, nextUntil - now) : 0 });
}

function relay() {
  const now = Date.now();
  if (!active() || isHost() || !S || S.ph === 'end' || !share.code || now - heard < BEAT_GAME * 3 || now - lastRelay < BEAT_GAME * 2) return;
  lastRelay = now;
  share.send({ t: 'tg', relay: 1, s: S, setup, away, rdy, left: Math.max(0, until - now), next: nextUntil ? Math.max(0, nextUntil - now) : 0 });
}

function neededSteps() {
  if (!S || S.ph === 'end') return [];
  const need = [];
  if (['prompt', 'draw', 'guess'].includes(S.ph)) {
    const b = myBookOf(S);
    if (b >= 0 && S.r > 0 && !cache.has(cacheKey(S.gid, b, S.r - 1))) need.push([b, S.r - 1]);
  } else if (S.ph === 'reveal') {
    const b = S.rev?.b ?? 0, max = Math.min(S.rev?.step || 1, totalSteps(S));
    for (let r = 0; r < max; r++) {
      if (!cache.has(cacheKey(S.gid, b, r))) need.push([b, r]);
    }
  } else if (S.ph === 'awards' && S.awards) {
    for (const c of [...(S.awards.best || []), ...(S.awards.worst || [])]) {
      if (!cache.has(cacheKey(S.gid, c.b, c.r))) need.push([c.b, c.r]);
    }
  }
  return need.slice(0, 10);
}

function askMissingForHost() {
  const need = neededSteps();
  if (!need.length || Date.now() - lastMiss < NEED_GAP) return;
  lastMiss = Date.now();
  share.send({ t: 'tmiss', gid: S.gid, need });
}

let lastNeedSig = '';
function askFull(force = false) {
  const now = Date.now();
  if (!active() || !share.code || isHost()) return;
  const need = neededSteps();
  if (need.length) {
    const sig2 = `${S?.gid || ''}|${need.map((x) => x.join(':')).join(',')}`;
    const gap = sig2 !== lastNeedSig ? 300 : NEED_GAP;
    if (now - lastNeed >= gap) {
      lastNeed = now; lastNeedSig = sig2;
      share.send({ t: 'tq', gid: S?.gid || '', need });
    }
    return;
  }
  lastNeedSig = '';
  if (now - lastAsk < ASK_GAP) return;
  if (!force && (gotQ !== null || now - entered < 1500 || !hostP() || hostP().id === meId())) return;
  lastAsk = now;
  share.send({ t: 'tq' });
}

function respondNeed(gid, need) {
  if (!S || gid !== S.gid || !Array.isArray(need)) return;
  for (const pair of need.slice(0, 10)) {
    if (!Array.isArray(pair) || pair.length !== 2) continue;
    const b = Math.trunc(Number(pair[0])), r = Math.trunc(Number(pair[1]));
    const st = cache.get(cacheKey(gid, b, r));
    if (st) share.send({ t: 'ts', gid, b, r, st });
  }
}

// ── 모두: 보내기·받기 ──
function act(a, v) {
  if (!active()) return;
  if (!S && a !== 'back' && a !== 'rest' && a !== 'chat' && a !== 'ready') return;
  if (isHost()) hostAct(meId(), a, v);
  else share.send({ t: 'ta', n: S?.n || 0, a, v });
}

function syncRoundState() {
  if (!S || !['prompt', 'draw', 'guess'].includes(S.ph)) { roundKey = ''; autoSubKey = ''; return; }
  const rk = `${S.gid}:${S.r}`;
  if (rk !== roundKey) {
    roundKey = rk;
    draftPrompt = ''; draftGuess = ''; myStrokes = []; wordHidden = false; erasing = false; curTool = 'pen';
  }
}

function submitMine(auto = false) {
  if (!inGame() || !['prompt', 'draw', 'guess'].includes(S.ph)) return;
  const b = myBookOf(S), r = S.r;
  if (b < 0) return;
  const ak = `${S.gid}:${r}`;
  if (auto && autoSubKey === ak) return;
  if (S.done.includes(b)) return;
  let st;
  if (S.ph === 'prompt') {
    const raw = str(draftPrompt, MAX_PROMPT);
    if (!auto && raw && isBadText(raw)) return share.ui.toast('그 말은 쓸 수 없어요');
    const tx = raw && !isBadText(raw) ? raw : pickRandomPrompt();
    if (!raw && !auto) draftPrompt = tx;
    st = { k: 'prompt', by: meId(), tx, ...(raw ? {} : { auto: 1 }) };
  } else if (S.ph === 'draw') {
    st = { k: 'draw', by: meId(), st: cleanStrokes(myStrokes), ...(myStrokes.length ? {} : { skip: 1 }) };
  } else {
    const raw = str(draftGuess, MAX_PROMPT);
    if (!auto && !raw) return share.ui.toast('그림을 보고 답을 적어 주세요');
    if (!auto && raw && isBadText(raw)) return share.ui.toast('그 말은 쓸 수 없어요');
    const tx = raw && !isBadText(raw) ? raw : '(모르겠어요)';
    st = { k: 'guess', by: meId(), tx, ...(raw ? {} : { skip: 1 }) };
  }
  autoSubKey = ak;
  cache.set(cacheKey(S.gid, b, r), st);
  const msg = { t: 'ts', gid: S.gid, b, r, st };
  if (isHost()) { share.send(msg); hostStep(meId(), msg); }
  else {
    share.send(msg);
    if (!S.done.includes(b)) S.done.push(b); // 화면에 바로 반영 (tg 오면 최종 동기화)
    render();
  }
}

function unsubmitMine() {
  if (!inGame() || !['prompt', 'draw', 'guess'].includes(S.ph)) return;
  autoSubKey = '';
  act('unsub');
}

function syncTick() {
  if (!active() || !share.code) return;
  if (iWatch && share.me?.li && !away.includes(meId()) && hostP() && Date.now() - lastRest > 1500) { lastRest = Date.now(); act('rest'); }
  if (S?.sv && S.ph !== 'end' && inGame() && svJoinedGid !== S.sv) {
    const sv = S.sv;
    svJoinedGid = sv;
    call('join', { p_game: sv }).catch((e) => console.warn('[tele] join', e));
  }
  if (S?.sv && S.ph === 'awards' && S.svVote && inGame() && svVotedGid !== S.gid) {
    sendMyAwardVote();
  }
  if (S?.sv && (S.ph === 'awards' || S.ph === 'end') && S.res && S.order.includes(meId()) && svTallyGid !== S.gid) {
    const gid = S.gid, sv = S.sv;
    svTallyGid = gid;
    call('tally', { p_game: sv }).then((r) => {
      if (r?.status === 'ok' && r.me && S?.gid === gid) {
        myCoinRes = { ...r.me, gid };
        notifyCoins(myCoinRes);
        render();
      }
    }).catch(() => {});
  }
  if (S && ['prompt', 'draw', 'guess'].includes(S.ph) && inGame() && until > 0 && until - Date.now() <= 350) {
    const b = myBookOf(S);
    if (b >= 0 && !S.done.includes(b)) submitMine(true);
  }
  askFull();
}

function onMsg(m) {
  if (!active() || !m || typeof m !== 'object') return;
  if (m.t === 'tgo') {
    if (m.to === meId() && m.from === hostP()?.id && (!S || S.ph === 'end') && share.me?.li && !iWatch && !away.includes(meId()) && !dupMe()) {
      if (m.setup && typeof m.setup === 'object') setup = { mode: m.setup.mode === 'rand' ? 'rand' : 'free', drawSec: DRAW_OPTS.includes(+m.setup.drawSec) ? +m.setup.drawSec : 60, len: m.setup.len === 'short' ? 'short' : 'all' };
      start();
    }
    return;
  }
  if (m.t === 'ta') {
    if (isHost() && typeof m.a === 'string' && (m.a === 'back' || m.a === 'rest' || m.a === 'ready' || (S && m.n === S.n) || (!S && m.a === 'chat'))) hostAct(m.from, m.a, m.v);
    return;
  }
  if (m.t === 'ts') {
    if (!m.gid || !m.st) return;
    const b = Math.trunc(Number(m.b)), r = Math.trunc(Number(m.r));
    if (!Number.isInteger(b) || !Number.isInteger(r) || b < 0 || b >= MAX_SEATS || r < 0 || r > MAX_SEATS) return;
    const st = cleanStep(m.st);
    if (!st) return;
    const key = cacheKey(m.gid, b, r);
    // 이미 검증된 단계거나, 현재 판에서 해당 담당자/진행자가 보낸 것만 수용
    if (S && m.gid === S.gid) {
      const expected = S.order[playerFor(b, r, S.order.length, S.offset)];
      if (m.from !== expected && m.from !== hostP()?.id && !cache.has(key)) {
        // 재전송 응답(tmiss/tq)일 수 있음 → 현재 라운드 이전이면 빈 칸에 한해 허용
        if (r >= S.r && S.ph !== 'reveal') return;
      }
      cache.set(key, st);
      if (isHost() && r === S.r && ['prompt', 'draw', 'guess'].includes(S.ph) && m.from === expected) {
        hostStep(m.from, { ...m, st });
        return;
      }
    } else {
      cache.set(key, st);
    }
    render();
    return;
  }
  if (m.t === 'tq') {
    if (isHost()) {
      if (m.need && m.gid) respondNeed(m.gid, m.need);
      else if (Date.now() - lastFull > 1000) broadcast();
    }
    return;
  }
  if (m.t === 'tmiss') {
    if (S && m.gid === S.gid && Array.isArray(m.need)) {
      const delay = 100 + Math.random() * 400;
      setTimeout(() => { if (S && S.gid === m.gid) respondNeed(m.gid, m.need); }, delay);
    }
    return;
  }
  if (m.t === 'tb') {
    if (m.from !== hostP()?.id) return;
    if (m.p || !S || S.ph === 'end') heard = Date.now();
    if (m.p && S && S.ph !== 'end') until = Date.now() + Math.min(Math.max(+m.left || 0, 0), 95e3);
    nextUntil = +m.next > 0 ? Date.now() + Math.min(+m.next, NEXT_MS) : 0;
    if (m.q !== gotQ) askFull(true);
    return updateClock();
  }
  if (m.t !== 'tg') return;
  const s = m.s && typeof m.s === 'object' ? m.s : null;
  if (s && !(Array.isArray(s.order) && typeof s.ph === 'string' && typeof s.gid === 'string')) return;
  if (s) {
    for (const k of ['done', 'chat', 'voted']) if (!Array.isArray(s[k])) s[k] = [];
    if (!s.rx || typeof s.rx !== 'object') s.rx = {};
    if (!s.rev || typeof s.rev !== 'object') s.rev = { b: 0, step: 1 };
    if (!s.names || typeof s.names !== 'object') s.names = {};
  }
  const ok = m.relay ? !S && s && s.ph !== 'end' && hostOf(s)?.id === meId()
    : m.from === hostP()?.id || ((!S || S.ph === 'end') && m.from === hostOf(s)?.id);
  if (!ok) return;
  if (!s && S && S.ph !== 'end') return;
  heard = Date.now();
  if (!m.relay) gotQ = m.q;
  if (!s) {
    const ic = Array.isArray(m.ic) ? m.ic.filter((x) => x && typeof x === 'object' && typeof x.tx === 'string').slice(-MAX_CHAT) : [];
    if (ic.length > idle.chat.length) idle.cc += ic.length - idle.chat.length;
    idle.chat = ic;
  }
  const key = JSON.stringify([s, m.setup, m.away, m.rdy, !!m.next, s ? 0 : idle.chat.length, s ? 0 : idle.chat.at(-1)?.at]);
  until = Date.now() + Math.min(Math.max(+m.left || 0, 0), 95e3);
  nextUntil = +m.next > 0 ? Date.now() + Math.min(+m.next, NEXT_MS) : 0;
  away = Array.isArray(m.away) ? m.away.filter((x) => typeof x === 'string').slice(0, 100) : [];
  rdy = Array.isArray(m.rdy) ? m.rdy.filter((x) => typeof x === 'string').slice(0, 20) : [];
  if (key === lastSent) return updateClock();
  lastSent = key;
  S = s;
  if (m.setup && typeof m.setup === 'object') setup = { mode: m.setup.mode === 'rand' ? 'rand' : 'free', drawSec: DRAW_OPTS.includes(+m.setup.drawSec) ? +m.setup.drawSec : 60, len: m.setup.len === 'short' ? 'short' : 'all' };
  syncRoundState();
  render();
}

// ── 알림·한글 조합·DOM 부분 갱신 ──
function needMe() {
  if (!inGame() || !['prompt', 'draw', 'guess'].includes(S.ph)) return false;
  const b = myBookOf(S);
  return b >= 0 && !S.done.includes(b);
}
function alertCheck() {
  const ph = S ? `${S.gid}|${S.ph}|${S.r}` : null;
  const need = needMe(), first = alertPh === undefined;
  if (!first && need && (!alertNeed || ph !== alertPh)) flash('me');
  else if (!first && ph && ph !== alertPh) flash('ph');
  alertPh = ph; alertNeed = need;
}
function flash(kind) {
  const el = $('side'); if (!el) return;
  el.classList.remove('fl-me', 'fl-ph');
  void el.offsetWidth;
  el.classList.add(kind === 'me' ? 'fl-me' : 'fl-ph');
  clearTimeout(flashT);
  flashT = setTimeout(() => el.classList.remove('fl-me', 'fl-ph'), 2700);
  if (!document.hasFocus() && !/^\(1\) /.test(document.title)) document.title = '(1) ' + document.title;
}
addEventListener('focus', () => { if (/^\(1\) /.test(document.title)) document.title = document.title.slice(4); });

function trackIme(el) {
  if (el.__imeBound) return;
  el.__imeBound = 1;
  el.addEventListener('compositionstart', () => { composing = true; composeAt = Date.now(); });
  el.addEventListener('compositionend', () => { composing = false; if (renderLater) { renderLater = false; setTimeout(render, 0); } });
  el.addEventListener('blur', () => { composing = false; if (renderLater) { renderLater = false; setTimeout(render, 0); } });
}
const sig = (el) => el.nodeName + '#' + el.id + '|' + [...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-')).sort().join(',');
function morph(a, b) {
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  // 쓰던 글·커서·한글 조합·그리던 그림판 캔버스 DOM 보존
  if (a.nodeName === 'INPUT' || a.nodeName === 'TEXTAREA' || (a.nodeName === 'CANVAS' && a.id === 'tl-cv')) return;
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

function showText(id, tx) {
  if (id && isHidden(nameOf(id))) return '<span class="muted">숨긴 사람의 글</span>';
  return isBadText(tx) ? '●●●' : esc(tx);
}

function countUnread() {
  const gid = S?.gid || 'idle';
  const total = (chatBox().cc || 0) + (S?.ph === 'reveal' ? (S.rev?.b || 0) * 10 + (S.rev?.step || 0) : 0);
  if (share.hidden) { const add = gid === seen.gid ? Math.max(0, total - seen.total) : total; if (add > 0) share.addUnread(add); }
  seen = { gid, total };
}

// ── HTML 조각 ──
function headHtml() {
  if (!S || S.ph === 'end') {
    return `<div class="tl-head"><b>🎨 텔레스트레이션${S ? ` <small>${S.n}판</small>` : ''}</b><span class="chip">대기실</span><button class="link q" id="tl-help" title="게임 방법">❓</button></div>`;
  }
  if (S.ph === 'reveal') {
    const tabs = S.order.map((id, i) => `<button type="button" class="${i === S.rev.b ? 'on' : ''}" data-tl-bk="${i}" ${isHost() ? '' : 'disabled'}>${i + 1}. ${esc(nameOf(id).slice(0, 5))}</button>`).join('');
    return `<div class="tl-head"><b>🎨 텔레 ${S.n}판</b><span class="chip">📖 감상</span><span class="clk">${S.rev.b + 1}/${S.order.length}권</span><div class="tl-tabs">${tabs}</div><button class="link q" id="tl-help" title="게임 방법">❓</button></div>`;
  }
  if (S.ph === 'awards') {
    return `<div class="tl-head"><b>🎨 텔레 ${S.n}판</b><span class="chip">🏆 결과</span><span class="sub">최고 · 최악의 그림</span><button class="link q" id="tl-help" title="게임 방법">❓</button></div>`;
  }
  const labels = { prompt: '제시어 쓰기', draw: '그림 그리기', guess: '그림 맞히기' };
  const label = `${stepNo(S)}/${stepTotal(S)} ${labels[S.ph] || ''}`;
  const me = needMe();
  return `<div class="tl-head"><b>🎨 텔레 ${S.n}판</b><span class="chip${me ? ' me' : ''}">${label}</span><span class="clk tl-clk">${mmss(until - Date.now())}</span><span class="sub">제출 ${S.done.length}/${S.order.length}</span><button class="link q" id="tl-help" title="게임 방법">❓</button></div>`;
}

function guideHtml() {
  return `<div class="guide"><b>🎨 텔레스트레이션 방법</b>
    <ol><li>방에서 모두 <b>☐ 레디</b>하면 5초 뒤 시작해요(3~8명). 다른 창을 1분 넘게 쓰면 관전으로 빠져요.</li>
    <li>제시어 → <b>그림 → 맞히기 → 그림 → 맞히기</b>(최소 2세트). <b>진행 중엔 집중하도록 채팅이 꺼져요!</b></li>
    <li>감상 때 그림마다 <b>👍(최고)·👎(최악)</b>를 횟수 제한 없이 눌러요. 끝에 <b>수상 그림</b>과 코인(<b>30+5×인원수</b>, 보너스 +15씩, 하루 30판)이 나와요.</li></ol>
    <div class="muted small">그림은 제출할 때 한 번만 보내서 가벼워요 · [🖼️ 저장] · Esc = 채팅 칸 숨기기</div>
    <button class="ok" id="tl-guide-ok">알겠어요</button></div>`;
}

function liveNotice() {
  if (!S || !['prompt', 'draw', 'guess'].includes(S.ph) || !until) return null;
  const tag = `r:${S.r}`;
  for (let i = S.chat.length - 1; i >= 0; i--) { const c = S.chat[i]; if (c?.sys && c.ph === tag) return c; }
  return null;
}
function liveHtml(x) {
  const me = needMe();
  const tail = me ? ' · <b>내가 할 일!</b>' : inGame() ? ' · 제출 완료 ✓' : '';
  return `<div class="m sys live${me ? ' me' : ''}">${esc(x.tx)}${tail} <span class="tm">⏱️ <span class="tl-clk">${mmss(until - Date.now())}</span></span></div>`;
}

function chatHtml() {
  const items = [...chatBox().chat, ...share.log.map((l) => ({ note: 1, tx: l.id ? `${l.nick} ${l.text}` : l.text, at: l.at }))]
    .filter((x) => x && typeof x.tx === 'string').sort((a, b) => (+a.at || 0) - (+b.at || 0)).slice(-80);
  let h = guideOpen ? guideHtml() : '';
  const live = liveNotice();
  h += items.map((x) => {
    if (x === live) return liveHtml(x);
    if (x.sys) return `<div class="m sys${/^── /.test(x.tx) ? ' line' : ''}">${esc(x.tx)}</div>`;
    if (x.note) return `<div class="m note">${esc(x.tx)}</div>`;
    const p = share.people.find((q) => q.id === x.id);
    return `<div class="m${x.id === meId() ? ' mine-m' : ''}" data-id="${esc(x.id)}"><b style="color:${p ? share.colorOf(x.id) : '#80868b'}">${esc(nameOf(x.id))}</b> ${showText(x.id, x.tx)}<button class="more" data-tl-more="${esc(x.id)}" title="더 보기">⋯</button></div>`;
  }).join('');
  if (!items.length && !guideOpen) h += '<div class="m note">아직 채팅이 없어요</div>';
  if (!S) h = '<div class="m note" style="text-align:center">— 게임이 없을 땐 자유롭게 이야기해요 —</div>' + h;
  return `<div class="lg-chat tl-chat" id="tl-chat">${h}</div>`;
}

function composerHtml() {
  if (!canChat(meId())) {
    const t = !share.me?.li ? '손님은 구경만 — 감상할 때 반응 😂🤔👀은 돼요'
      : dupMe() ? '이 계정은 다른 창에서 이미 들어와 있어요 (이 창은 구경)'
      : '👀 구경 중 — 끝나면 ☐ 레디로 같이 해요';
    return `<div class="lg-ro muted small">${t}</div>`;
  }
  const canReady = (!S || S.ph === 'end') && players().some((p) => p.id === meId());
  const rb = canReady ? `<button class="ready${isReady(meId()) ? ' on' : ''}" id="tl-ready"><span class="box">${isReady(meId()) ? '✓' : ''}</span>레디</button>` : '';
  return `<div class="mine one"><input id="tl-chat-in" maxlength="${MAX_TEXT}" placeholder="💬 채팅 (${MAX_TEXT}자)" autocomplete="off" /><button id="tl-chat-send">보내기</button>${rb}</div>`;
}

function subBoxHtml() {
  if (!S || !['prompt', 'draw', 'guess'].includes(S.ph)) return '';
  const N = S.order.length;
  const chips = S.order.map((id, i) => {
    const b = bookFor(i, S.r, N, S.offset);
    const ok = S.done.includes(b), out = !present(id), me = id === meId();
    return `<span class="tl-chip${ok ? ' ok' : ''}${me ? ' me' : ''}${out ? ' off' : ''}">${ok ? '☑' : out ? '–' : '☐'} ${esc(nameOf(id))}</span>`;
  }).join('');
  return `<div class="tl-sub"><div class="cap" style="margin:0"><b>제출 현황</b><span class="meta">${S.done.length}/${N}명</span></div><div class="tl-chips">${chips}</div></div>`;
}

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
  const open = tblOpen ?? !(S && S.ph === 'end');
  const nR = ps.filter((p) => isReady(p.id)).length;
  const shown = []; const seenNick = new Set();
  for (const p of share.people) { const k = p.li ? lc(p.nick) : 'g:' + p.id; if (p.id !== meId() && seenNick.has(k)) continue; seenNick.add(k); shown.push(p); }
  const rows = shown.map((p, i) => {
    const [st, cls] = stateOf(p, ps);
    const note = [p.id === host?.id ? '👑 방장' : '', p.id === meId() ? '나' : '', p.st === 'away' && !away.includes(p.id) ? '🌙' : ''].filter(Boolean).join(' · ');
    const kick = iHost && p.id !== meId() && ps.some((x) => x.id === p.id) ? `<button class="lnk kick" data-tl-spec="${esc(p.id)}">관전으로</button>` : '';
    const pf = share.pfOf(p.id);
    return `<tr class="${cls}${p.id === meId() ? ' me' : ''}"><td class="tc">${i + 1}</td><td>${pf ? `<img class="pf-s" src="${pf}" alt="" />` : ''}${esc(p.nick)}</td><td>${st}</td><td class="muted">${note}${kick}</td></tr>`;
  }).join('');
  const all = ps.length >= MIN_PLAYERS && nR === ps.length;
  const when = all && nextUntil ? `<b><span class="tl-clk2">${mmss(nextUntil - Date.now())}</span> 뒤 시작</b>` : ps.length < MIN_PLAYERS ? `${MIN_PLAYERS}명부터 (지금 ${ps.length}명)` : '모두 레디하면';
  const modeLabel = setup.mode === 'rand' ? '🎲 랜덤 제시어' : '✍️ 자유 제시어';
  const allP = Math.max(2, Math.floor(Math.max(ps.length, MIN_PLAYERS) / 2));
  const lenLabel = setup.len === 'short' ? '짧게 (2세트)' : `전원 (${allP}세트)`;
  const modeHtml = iHost ? `<select id="tl-mode"><option value="free"${setup.mode === 'free' ? ' selected' : ''}>✍️ 자유 제시어</option><option value="rand"${setup.mode === 'rand' ? ' selected' : ''}>🎲 랜덤 제시어</option></select>` : modeLabel;
  const secHtml = iHost ? `<select id="tl-sec">${DRAW_OPTS.map((d) => `<option value="${d}"${+setup.drawSec === d ? ' selected' : ''}>${d}초</option>`).join('')}</select>` : `${setup.drawSec}초`;
  const lenHtml = iHost ? `<select id="tl-len"><option value="all"${setup.len === 'all' ? ' selected' : ''}>전원 (${allP}세트)</option><option value="short"${setup.len === 'short' ? ' selected' : ''}>짧게 (2세트)</option></select>` : lenLabel;
  let mine2 = '';
  if (share.me.li && !dupMe() && (away.includes(meId()) || iWatch)) mine2 = `<div class="wait watch"><div>👀 <b>관전 중</b>이에요</div><button class="go" id="tl-back">다음 판 참가</button></div>`;
  else if (seatFull()) mine2 = `<div class="wait note">방이 꽉 찼어요(${MAX_SEATS}명) — 구경하다 자리가 나면 같이 해요</div>`;
  else if (!share.me.li) mine2 = `<div class="wait note">손님은 구경만 할 수 있어요 — 게임에 로그인하고 다시 들어오면 같이 해요</div>`;
  else if (dupMe()) mine2 = `<div class="wait note">이 계정은 다른 창에서 이미 들어와 있어요(이 창은 구경)</div>`;
  return `<div class="lg-act lobby lg-room tl-lobby">
    <div class="cap fold-cap" id="tl-tbl"><b>표 1.</b> 참가자 (${ps.length}/${MAX_SEATS}) <span class="arr">${open ? '▾ 접기' : '▸ 펼치기'}</span>${open ? '' : ` <span class="muted">${ps.map((p) => `${isReady(p.id) ? '☑' : '☐'}${esc(p.nick)}`).join(' ')}</span>`}</div>
    <div class="tbl"${open ? '' : ' hidden'}><table class="t"><tr><th style="width:26px" class="tc">#</th><th>이름</th><th style="width:92px">준비</th><th style="width:${iHost ? 104 : 64}px">비고</th></tr>${rows}</table></div>
    <div class="kv"><span><b>레디</b> ${nR}/${ps.length}</span><span><b>시작</b> ${when}</span><span><b>모드</b> ${modeHtml}</span><span><b>그리기</b> ${secHtml}</span><span><b>길이</b> ${lenHtml}</span>${ps.some((p) => p.id === meId()) ? '<button class="lnk" id="tl-rest">관전하기</button>' : ''}</div>
    ${mine2}</div>`;
}

function workHtml() {
  if (!inGame()) return `<div class="tl-main"><div class="wait note">👀 이번 판을 구경 중이에요 — 끝나면 ☐ 레디를 눌러 같이 해요</div></div>`;
  const b = myBookOf(S), done = S.done.includes(b);
  const prev = S.r > 0 ? cache.get(cacheKey(S.gid, b, S.r - 1)) : null;

  if (S.ph === 'prompt') {
    return `<div class="tl-main">
      <div class="tl-card">
        <div class="cap" style="margin:0"><b>표 1.</b> 첫 제시어 입력<span class="meta" id="tl-pr-cnt">${draftPrompt.length}/${MAX_PROMPT}</span></div>
        <div class="note">친구들이 그리기 재밌는 상황 문장을 써 보세요. 막히면 <b>[🎲 랜덤 추천]</b>!</div>
        <input class="inp" id="tl-pr-in" maxlength="${MAX_PROMPT}" placeholder="예: 치킨 먹는 고양이 (${MAX_PROMPT}자)" autocomplete="off"${done ? ' disabled' : ''} />
        <div class="row">
          <button class="tl-btn" id="tl-rand"${done ? ' disabled' : ''}>🎲 랜덤 추천</button>
          <button class="tl-btn pri${done ? ' done' : ''}" id="tl-sub-btn" style="margin-left:auto">${done ? '☑ 제출됨 (수정)' : '제출하기'}</button>
        </div>
      </div>
      <div class="note">· 제출한 제시어는 다음 사람 그림판에만 보여요.<br/>· 시간이 지나면 랜덤 문장이 자동으로 채워져요.</div>
    </div>`;
  }

  if (S.ph === 'draw') {
    const word = prev ? (prev.by && isHidden(nameOf(prev.by)) ? '숨긴 사람의 제시어' : isBadText(prev.tx) ? '●●●' : prev.tx) : '';
    const swHtml = PALETTE.map((c, i) => `<button class="tl-sw${!erasing && curColor === i ? ' on' : ''}" data-tl-c="${i}" style="background:${c}" title="색 ${i + 1}"${done ? ' disabled' : ''}></button>`).join('');
    const wdHtml = WIDTHS.map((w, i) => `<button class="tl-wd${!erasing && curTool !== 'fill' && curWidth === i ? ' on' : ''}" data-tl-w="${i}" title="굵기 ${w}"${done ? ' disabled' : ''}><i style="width:${w + 3}px;height:${w + 3}px"></i></button>`).join('');
    const tools = [['pen', '펜'], ['line', '선'], ['rect', '네모'], ['circle', '원'], ['fill', '채우기']];
    const toolHtml = tools.map(([id, lb]) => `<button class="tl-btn sm${!erasing && curTool === id ? ' on' : ''}" data-tl-t="${id}"${done ? ' disabled' : ''}>${lb}</button>`).join('');
    return `<div class="tl-main">
      <div class="tl-word"><span>${wordHidden ? '🔒 제시어 가려짐' : prev ? `제시어: <b>“${esc(word)}”</b>` : '제시어 불러오는 중…'}</span><button id="tl-hide-w">${wordHidden ? '보기' : '가리기'}</button></div>
      <div class="tl-fig">
        <div class="cap" style="width:100%"><b>그림 1.</b> 스케치<span class="meta" id="tl-size">${myStrokes.length}획 · ${strokesBytes(myStrokes)}</span></div>
        <canvas id="tl-cv" width="${CW}" height="${CH}" class="${erasing ? 'erasing' : ''}"></canvas>
      </div>
      <div class="tl-dtools">
        <div class="tl-drow">${swHtml}<span class="tl-sep"></span>${wdHtml}<span class="tl-sep"></span><button class="tl-btn sm${erasing ? ' on' : ''}" id="tl-erase"${done ? ' disabled' : ''}>지우개</button></div>
        <div class="tl-drow">${toolHtml}<span class="tl-sep"></span><button class="tl-btn sm" id="tl-undo" title="되돌리기 (Ctrl+Z)"${done ? ' disabled' : ''}>↶</button><button class="tl-btn sm" id="tl-clear"${done ? ' disabled' : ''}>지우기</button><button class="tl-btn sm pri${done ? ' done' : ''}" id="tl-sub-btn" style="margin-left:auto">${done ? '☑ 제출됨 (수정)' : '제출하기'}</button></div>
      </div>
    </div>`;
  }

  // guess
  const hiddenBy = prev?.by && isHidden(nameOf(prev.by));
  const hideKey = cacheKey(S.gid, b, S.r - 1);
  const figBody = !prev ? `<div class="tl-wait-fig">그림 불러오는 중…</div>`
    : hiddenBy && !shownHidden.has(hideKey) ? `<div class="tl-wait-fig">숨긴 사람의 그림이에요 <button class="lnk" data-tl-show="${esc(hideKey)}">보기</button></div>`
    : prev.skip && !(prev.st || []).length ? `<div class="tl-wait-fig">빈 그림이에요 — 자유롭게 상상해서 써 보세요!</div>`
    : `<canvas id="tl-guess-cv" width="${CW}" height="${CH}"></canvas>`;
  return `<div class="tl-main">
    <div class="tl-fig">
      <div class="cap" style="width:100%"><b>그림 1.</b> ${prev?.by ? `${esc(nameOf(prev.by))} 님의 스케치` : '스케치'}<span class="meta" id="tl-gu-cnt">${draftGuess.length}/${MAX_PROMPT}</span></div>
      ${figBody}
    </div>
    <div class="row">
      <input class="inp" id="tl-gu-in" maxlength="${MAX_PROMPT}" placeholder="이 그림은 무엇일까요? (${MAX_PROMPT}자)" autocomplete="off"${done ? ' disabled' : ''} />
      <button class="tl-btn pri${done ? ' done' : ''}" id="tl-sub-btn">${done ? '☑ 제출됨 (수정)' : '제출하기'}</button>
    </div>
  </div>`;
}

function revealHtml() {
  const b = S.rev?.b ?? 0, maxR = totalSteps(S), step = Math.min(S.rev?.step || 1, maxR);
  const cards = [];
  for (let r = 0; r < step; r++) {
    const key = cacheKey(S.gid, b, r);
    const st = cache.get(key);
    const kind = roundKind(r);
    const ownerId = st?.by || (r === 0 && S.mode === 'rand' ? '' : S.order[playerFor(b, r, S.order.length, S.offset)]);
    const ownerLabel = !ownerId ? '랜덤 제시어' : nameOf(ownerId);
    const label = `${r + 1}. ${kind === 'prompt' ? '제시어' : kind === 'draw' ? '그림' : '맞히기'}`;
    let body = '';
    if (!st) body = '<div class="tl-wait-fig sm">불러오는 중…</div>';
    else if (kind === 'draw') {
      if (ownerId && isHidden(nameOf(ownerId)) && !shownHidden.has(key)) body = `<div class="tl-wait-fig sm">숨긴 사람의 그림 <button class="lnk" data-tl-show="${esc(key)}">보기</button></div>`;
      else if (st.skip && !(st.st || []).length) body = '<div class="tl-wait-fig sm">시간 초과 (빈 그림)</div>';
      else body = `<canvas data-tl-rv="${r}" width="${CW}" height="${CH}"></canvas>`;
    } else {
      body = `<div class="tl-rev-tx">“${showText(ownerId, st.tx || '')}”${st.auto ? ' <small class="muted">(랜덤)</small>' : st.skip ? ' <small class="muted">(시간 지남)</small>' : ''}</div>`;
    }
    const rxKey = `${b}:${r}`;
    const rx = S.rx?.[rxKey] || {};
    const vtBtns = kind === 'draw'
      ? `<span class="tl-vt">${VT.map((e) => {
          const n = (rx[e] || []).filter((id) => S.order.includes(id)).length;
          const on = (rx[e] || []).includes(meId());
          const ttl = e === '👍' ? '최고의 그림 추천 (횟수 제한 없음)' : '최악의 그림 체크 (횟수 제한 없음)';
          return `<button class="rx vt${e === '👍' ? ' up' : ' dn'}${on ? ' on' : ''}${n ? '' : ' z'}" data-tl-rx="${rxKey}|${e}" title="${ttl}"${inGame() ? '' : ' disabled'}>${e}${n ? ` ${n}` : ''}</button>`;
        }).join('')}</span>`
      : '';
    const rxBtns = RX.map((e) => { const n = rx[e]?.length || 0, on = rx[e]?.includes(meId()); return `<button class="rx${on ? ' on' : ''}${n ? '' : ' z'}" data-tl-rx="${rxKey}|${e}">${e}${n ? ` ${n}` : ''}</button>`; }).join('');
    const more = ownerId ? `<button class="more" data-tl-more="${esc(ownerId)}" title="더 보기">⋯</button>` : '';
    cards.push(`<div class="tl-rev-card${kind === 'draw' ? '' : ' text'}">
      <div class="tl-rev-hd"><span class="st-tag">${label}</span><b>${esc(ownerLabel)}</b>${vtBtns}${more}</div>
      ${body}
      <div class="rxs">${rxBtns}</div>
    </div>`);
  }
  const iHost = isHost();
  const isLastStep = step >= maxR, isLastAll = b >= S.order.length - 1 && isLastStep;
  const nextLabel = !isLastStep ? '다음 장 ▶' : !isLastAll ? '다음 스케치북 ▶' : '결과 보기 ▶';
  const saveBtn = `<button class="tl-btn sm" id="tl-rv-save" title="지금까지 공개된 장을 그림(.png)으로 저장해요">🖼️ 저장</button>`;
  const ctrl = iHost
    ? `<div class="tl-rev-ctrl"><span>👑 <b>${step}/${maxR}</b></span><div class="btns">${saveBtn}<button class="tl-btn sm" id="tl-rv-prev"${b === 0 && step <= 1 ? ' disabled' : ''}>◀ 이전</button><button class="tl-btn sm pri" id="tl-rv-next">${nextLabel}</button><button class="tl-btn sm" id="tl-rv-end">끝내기</button></div></div>`
    : `<div class="tl-rev-ctrl"><span>👑 ${esc(nameOf(hostP()?.id))} 진행 · <b>${step}/${maxR}</b></span><div class="btns">${saveBtn}</div></div>`;
  return `<div class="tl-main fill"><div class="tl-rev-list" id="tl-rev-list">${cards.join('')}</div>${ctrl}</div>`;
}

function awardSectionHtml(title, emoji, cls, list, countKey) {
  if (!list || !list.length) {
    return `<div class="tl-aw-sec ${cls}"><div class="tl-aw-hd">${title}</div><div class="muted small">받은 표가 없어요</div></div>`;
  }
  const cards = list.map((c) => {
    const key = cacheKey(S.gid, c.b, c.r);
    const st = cache.get(key);
    const prev = c.r > 0 ? cache.get(cacheKey(S.gid, c.b, c.r - 1)) : null;
    const ownerId = st?.by || c.by;
    const promptTxt = prev?.tx ? `제시어: “${showText(prev.by, prev.tx)}”` : '';
    const fig = !st ? '<div class="tl-wait-fig sm">불러오는 중…</div>'
      : ownerId && isHidden(nameOf(ownerId)) && !shownHidden.has(key) ? `<div class="tl-wait-fig sm">숨긴 사람의 그림 <button class="lnk" data-tl-show="${esc(key)}">보기</button></div>`
      : st.skip && !(st.st || []).length ? '<div class="tl-wait-fig sm">시간 초과 (빈 그림)</div>'
      : `<canvas data-tl-aw="${c.b}:${c.r}" width="${CW}" height="${CH}"></canvas>`;
    return `<div class="tl-rev-card tl-aw-card">
      <div class="tl-rev-hd"><span class="st-tag">${emoji} ${c[countKey]}표</span><b>${esc(nameOf(ownerId))}</b><span class="muted small" style="margin-left:auto">${c.b + 1}권 · ${c.r + 1}장</span></div>
      ${promptTxt ? `<div class="tl-aw-pr">${promptTxt}</div>` : ''}
      ${fig}
    </div>`;
  }).join('');
  return `<div class="tl-aw-sec ${cls}"><div class="tl-aw-hd">${title}</div>${cards}</div>`;
}

function awardsHtml() {
  const aw = S.awards || { best: [], worst: [] };
  const myCoin = myCoinRes && myCoinRes.gid === S.gid
    ? `<div class="tl-res-coin">${myCoinRes.coins > 0 ? `🪙 <b>+${myCoinRes.coins}코인</b>${myCoinRes.bonus > 0 ? ` (보너스 +${myCoinRes.bonus} 포함)` : ''} · 오늘 ${myCoinRes.day_games}/${myCoinRes.day_cap || 30}판` : `오늘 코인 상한(${myCoinRes.day_cap || 30}판)에 닿았어요`}</div>`
    : (S.sv && inGame() ? `<div class="muted small">코인 계산 중…</div>` : '');
  const ctrl = isHost()
    ? `<div class="tl-rev-ctrl"><span>${myCoin || `🏆 ${S.n}판 결과`}</span><div class="btns"><button class="tl-btn sm pri" id="tl-aw-done">대기실로 ✓</button></div></div>`
    : `<div class="tl-rev-ctrl"><span>${myCoin || `👑 ${esc(nameOf(hostP()?.id))} 진행`}</span></div>`;
  return `<div class="tl-main fill"><div class="tl-rev-list" id="tl-aw-list">
    ${awardSectionHtml('👍 최고의 그림', '👍', 'best', aw.best, 'up')}
    ${awardSectionHtml('👎 최악의 그림', '👎', 'worst', aw.worst, 'down')}
  </div>${ctrl}</div>`;
}

function resultBannerHtml() {
  if (!S || S.ph !== 'end' || (!S.res && !S.awards)) return '';
  const bNames = S.awards ? [...new Set((S.awards.best || []).map((x) => nameOf(x.by)))] : (S.res?.best_draw || []);
  const wNames = S.awards ? [...new Set((S.awards.worst || []).map((x) => nameOf(x.by)))] : (S.res?.best_guess || []);
  const bd = bNames.length ? bNames.map(esc).join(', ') : '없음';
  const bg = wNames.length ? wNames.map(esc).join(', ') : '없음';
  const myCoin = myCoinRes && myCoinRes.gid === S.gid
    ? `<div class="tl-res-coin">${myCoinRes.coins > 0 ? `🪙 <b>+${myCoinRes.coins}코인</b>${myCoinRes.bonus > 0 ? ` (보너스 +${myCoinRes.bonus} 포함)` : ''} · 오늘 ${myCoinRes.day_games}/${myCoinRes.day_cap || 30}판` : `오늘 코인 상한(${myCoinRes.day_cap || 30}판)에 닿았어요`}</div>`
    : '';
  return `<div class="tl-res"><b>🏆 ${S.n}판 결과</b><div>👍 최고의 그림: <b>${bd}</b> · 👎 최악의 그림: <b>${bg}</b></div>${myCoin}</div>`;
}

// ── 화면 그리기 ──
function render() {
  if (!active()) return;
  if ((isDrawing || (composing && Date.now() - composeAt < 800))) { renderLater = true; return; }
  composing = false; renderLater = false;
  syncRoundState();
  countUnread();
  share.dot(share.hidden && needMe());
  alertCheck();
  const g = $('game');
  if (!g || !share.me) return;

  const focused = document.activeElement;
  const keepId = focused && ['tl-chat-in', 'tl-pr-in', 'tl-gu-in'].includes(focused.id) ? focused.id : '';
  const keepPos = keepId ? [focused.selectionStart, focused.selectionEnd] : null;
  const ch = $('tl-chat'), atBottom = !ch || ch.scrollHeight - ch.scrollTop - ch.clientHeight < 40;
  const chTop = ch?.scrollTop || 0;
  const rlPrev = $('tl-rev-list');
  const revAtBottom = !rlPrev || rlPrev.scrollHeight - rlPrev.scrollTop - rlPrev.clientHeight < 40;
  const revTop = rlPrev?.scrollTop || 0;

  const inWork = !!S && ['prompt', 'draw', 'guess'].includes(S.ph);
  const inEndView = !!S && ['reveal', 'awards'].includes(S.ph);
  const inPlay = inWork || inEndView;
  let inner = headHtml();
  if (inWork) {
    // 게임 진행 중엔 그림·맞히기에 집중할 수 있도록 채팅을 완전히 숨김
    inner += `<div class="tl-focus">${subBoxHtml()}${workHtml()}</div>`;
  } else if (inEndView) {
    const main = S.ph === 'awards' ? awardsHtml() : revealHtml();
    inner += `<div class="tl-split">${main}<div class="tl-side">${chatHtml()}${composerHtml()}</div></div>`;
  } else {
    inner += chatHtml() + resultBannerHtml() + lobbyHtml() + composerHtml();
  }

  const tpl = document.createElement('div');
  tpl.innerHTML = inner;
  morph(g, Object.assign(tpl, { className: g.className, id: g.id }));
  g.classList.remove('has-board');
  g.classList.toggle('tl-active', inEndView);
  g.classList.toggle('tl-focus-on', inWork);

  bindEvents(g, keepId, keepPos);
  drawCanvases(g);

  const ch2 = $('tl-chat');
  if (ch2) { ch2.scrollTop = guideTop ? 0 : atBottom ? ch2.scrollHeight : chTop; guideTop = false; }
  const rl2 = $('tl-rev-list');
  if (rl2) {
    const rk = S?.ph === 'reveal' ? `${S.gid}:${S.rev?.b ?? 0}:${S.rev?.step ?? 1}` : '';
    const force = rk && rk !== lastRevKey;
    lastRevKey = rk;
    rl2.scrollTop = force || revAtBottom ? rl2.scrollHeight : revTop;
  } else {
    lastRevKey = '';
  }
}

function drawCanvases(g) {
  if (S?.ph === 'draw') {
    const cv = $('tl-cv');
    if (cv) {
      renderStrokes(cv, myStrokes);
      bindDrawCanvas(cv, () => ({
        strokes: myStrokes,
        color: curColor,
        width: curWidth,
        tool: curTool,
        erasing,
        disabled: !inGame() || S.done.includes(myBookOf(S)),
      }), {
        onStart() { isDrawing = true; updateSize(); },
        onMove() { updateSize(); },
        onEnd() {
          isDrawing = false;
          updateSize();
          if (renderLater) { renderLater = false; setTimeout(render, 0); }
        },
        onLimit() {
          if (Date.now() - lastLimitToast > 2000) { lastLimitToast = Date.now(); share.ui.toast('획이 너무 많아요 — 지우개나 되돌리기를 써 주세요'); }
        },
      });
    }
  } else if (S?.ph === 'guess') {
    const cv = $('tl-guess-cv');
    if (cv) {
      const b = myBookOf(S);
      const prev = cache.get(cacheKey(S.gid, b, S.r - 1));
      if (prev?.k === 'draw') renderStrokes(cv, prev.st || []);
    }
  } else if (S?.ph === 'reveal') {
    const b = S.rev?.b ?? 0;
    g.querySelectorAll('canvas[data-tl-rv]').forEach((cv) => {
      const st = cache.get(cacheKey(S.gid, b, +cv.dataset.tlRv));
      if (st?.k === 'draw') renderStrokes(cv, st.st || []);
    });
  } else if (S?.ph === 'awards') {
    g.querySelectorAll('canvas[data-tl-aw]').forEach((cv) => {
      const [b, r] = cv.dataset.tlAw.split(':').map(Number);
      const st = cache.get(cacheKey(S.gid, b, r));
      if (st?.k === 'draw') renderStrokes(cv, st.st || []);
    });
  }
}

function updateSize() {
  const el = $('tl-size');
  if (el) el.textContent = `${myStrokes.length}획 · ${strokesBytes(myStrokes)}`;
}

function sendChat() {
  const el = $('tl-chat-in');
  const tx = str(el?.value, MAX_TEXT);
  if (!tx) return;
  if (isBadText(tx)) return share.ui.toast('그 말은 쓸 수 없어요');
  if (Date.now() - lastChat < CHAT_GAP) return share.ui.toast('조금 천천히 써 주세요');
  lastChat = Date.now();
  draftChat = ''; el.value = '';
  act('chat', { tx });
}

function bindEvents(g, keepId, keepPos) {
  const bindInput = (id, getVal, setVal, onEnter) => {
    const el = $(id); if (!el) return;
    if (!el.__tlBound) {
      el.__tlBound = 1;
      el.value = getVal();
      el.oninput = () => {
        setVal(el.value);
        if (id === 'tl-pr-in') { const c = $('tl-pr-cnt'); if (c) c.textContent = `${el.value.length}/${MAX_PROMPT}`; }
        if (id === 'tl-gu-in') { const c = $('tl-gu-cnt'); if (c) c.textContent = `${el.value.length}/${MAX_PROMPT}`; }
      };
      el.onfocus = () => { typing = true; };
      el.onblur = () => { typing = false; };
      el.onkeydown = (e) => { if (isEnter(e)) { e.preventDefault(); onEnter(); } };
      trackIme(el);
    }
    if (keepId === id) { el.focus({ preventScroll: true }); if (keepPos) el.setSelectionRange(keepPos[0], keepPos[1]); }
  };
  bindInput('tl-chat-in', () => draftChat, (v) => { draftChat = v; }, sendChat);
  bindInput('tl-pr-in', () => draftPrompt, (v) => { draftPrompt = v; }, () => submitMine(false));
  bindInput('tl-gu-in', () => draftGuess, (v) => { draftGuess = v; }, () => submitMine(false));

  if ($('tl-chat-send')) $('tl-chat-send').onclick = sendChat;
  if ($('tl-help')) $('tl-help').onclick = () => { guideOpen = !guideOpen; guideTop = guideOpen; render(); };
  if ($('tl-guide-ok')) $('tl-guide-ok').onclick = () => { guideOpen = false; lsSet(LS_GUIDE, '1'); render(); };
  if ($('tl-ready')) $('tl-ready').onclick = () => act('ready', !isReady(meId()));
  if ($('tl-back')) $('tl-back').onclick = () => { setWatch(false); act('back'); render(); };
  if ($('tl-rest')) $('tl-rest').onclick = () => { setWatch(true); lastRest = Date.now(); act('rest'); render(); share.ui.toast('관전할게요 — [다음 판 참가]로 언제든 돌아와요'); };
  if ($('tl-tbl')) $('tl-tbl').onclick = () => { tblOpen = $('tl-tbl').nextElementSibling.hidden; render(); };
  if ($('tl-mode')) $('tl-mode').onchange = (e) => { setup.mode = e.target.value === 'rand' ? 'rand' : 'free'; broadcast(); render(); };
  if ($('tl-sec')) $('tl-sec').onchange = (e) => { setup.drawSec = DRAW_OPTS.includes(+e.target.value) ? +e.target.value : 60; broadcast(); render(); };
  if ($('tl-len')) $('tl-len').onchange = (e) => { setup.len = e.target.value === 'short' ? 'short' : 'all'; broadcast(); render(); };
  g.querySelectorAll('[data-tl-spec]').forEach((el) => { el.onclick = () => sendSpec(el.dataset.tlSpec); });

  if ($('tl-rand')) $('tl-rand').onclick = () => {
    draftPrompt = pickRandomPrompt();
    const inp = $('tl-pr-in'); if (inp) inp.value = draftPrompt;
    const cnt = $('tl-pr-cnt'); if (cnt) cnt.textContent = `${draftPrompt.length}/${MAX_PROMPT}`;
  };
  if ($('tl-sub-btn')) $('tl-sub-btn').onclick = () => {
    const b = myBookOf(S);
    if (S?.done?.includes(b)) unsubmitMine();
    else submitMine(false);
  };
  if ($('tl-hide-w')) $('tl-hide-w').onclick = () => { wordHidden = !wordHidden; render(); };
  g.querySelectorAll('[data-tl-c]').forEach((el) => { el.onclick = () => { curColor = +el.dataset.tlC; erasing = false; render(); }; });
  g.querySelectorAll('[data-tl-w]').forEach((el) => { el.onclick = () => { curWidth = +el.dataset.tlW; erasing = false; render(); }; });
  g.querySelectorAll('[data-tl-t]').forEach((el) => { el.onclick = () => { curTool = el.dataset.tlT; erasing = false; render(); }; });
  if ($('tl-erase')) $('tl-erase').onclick = () => { erasing = !erasing; render(); };
  if ($('tl-undo')) $('tl-undo').onclick = undoStroke;
  if ($('tl-clear')) $('tl-clear').onclick = () => {
    myStrokes = [];
    const cv = $('tl-cv'); if (cv) renderStrokes(cv, myStrokes);
    updateSize();
  };
  g.querySelectorAll('[data-tl-show]').forEach((el) => { el.onclick = () => { shownHidden.add(el.dataset.tlShow); render(); }; });
  g.querySelectorAll('[data-tl-rx]').forEach((el) => { el.onclick = () => { const [k, e] = el.dataset.tlRx.split('|'); act('rx', { k, e }); }; });
  g.querySelectorAll('[data-tl-more]').forEach((el) => { el.onclick = () => moreMenu(el.dataset.tlMore); });
  g.querySelectorAll('[data-tl-bk]').forEach((el) => { el.onclick = () => hostMoveReveal(+el.dataset.tlBk); });
  if ($('tl-rv-save')) $('tl-rv-save').onclick = saveCurrentBook;
  if ($('tl-rv-prev')) $('tl-rv-prev').onclick = () => hostMoveReveal('prev');
  if ($('tl-rv-next')) $('tl-rv-next').onclick = () => hostMoveReveal('next');
  if ($('tl-rv-end')) $('tl-rv-end').onclick = () => endGame(`── ${S.n}판 끝! 다시 ☐ 레디하면 새 판을 해요 ──`);
  if ($('tl-aw-done')) $('tl-aw-done').onclick = () => endGame(`── ${S.n}판 끝! 다시 ☐ 레디하면 새 판을 해요 ──`, false);
}

function saveCurrentBook() {
  if (!S || S.ph !== 'reveal') return;
  const b = S.rev?.b ?? 0, maxR = totalSteps(S), step = Math.min(S.rev?.step || 1, maxR);
  const items = [];
  for (let r = 0; r < step; r++) {
    const key = cacheKey(S.gid, b, r);
    const st = cache.get(key);
    const kind = roundKind(r);
    const ownerId = st?.by || (r === 0 && S.mode === 'rand' ? '' : S.order[playerFor(b, r, S.order.length, S.offset)]);
    const author = !ownerId ? '랜덤 제시어' : nameOf(ownerId);
    const label = `${r + 1}. ${kind === 'prompt' ? '제시어' : kind === 'draw' ? '그림' : '맞히기'}`;
    if (!st) items.push({ label, author, kind: 'text', text: '(불러오지 못함)' });
    else if (kind === 'draw') {
      const hidden = ownerId && isHidden(nameOf(ownerId)) && !shownHidden.has(key);
      if (hidden) items.push({ label, author, kind: 'draw', strokes: [], note: '숨긴 사람의 그림' });
      else if (st.skip && !(st.st || []).length) items.push({ label, author, kind: 'draw', strokes: [], note: '시간 초과 (빈 그림)' });
      else items.push({ label, author, kind: 'draw', strokes: st.st || [] });
    } else {
      const text = ownerId && isHidden(nameOf(ownerId)) ? '숨긴 사람의 글' : isBadText(st.tx || '') ? '●●●' : (st.tx || '');
      const note = st.auto ? '(랜덤)' : st.skip ? '(시간 지남)' : '';
      items.push({ label, author, kind: 'text', text, note });
    }
  }
  const bookOwner = nameOf(S.order[b]);
  const ok = exportBookPng({
    title: `텔레스트레이션 ${S.n}판 · ${bookOwner}`,
    subtitle: `${b + 1}/${S.order.length}권 · ${step}/${maxR}장`,
    filename: `tele-${S.n}p-book${b + 1}-${bookOwner}.png`,
  }, items);
  if (ok) share.ui.toast('스케치북 그림을 저장했어요');
}

function undoStroke() {
  if (!active() || !S || S.ph !== 'draw' || S.done.includes(myBookOf(S)) || !myStrokes.length) return;
  myStrokes.pop();
  const cv = $('tl-cv'); if (cv) renderStrokes(cv, myStrokes);
  updateSize();
}

function updateClock() {
  if (!active()) return;
  const rem = until - Date.now();
  const left = mmss(rem);
  const warn = !!S && ['prompt', 'draw', 'guess'].includes(S.ph) && rem > 0 && rem <= 10000;
  document.querySelectorAll('#game .tl-clk').forEach((el) => {
    if (el.textContent !== left) el.textContent = left;
    el.classList.toggle('warn', warn);
  });
  const nx = mmss(nextUntil - Date.now());
  document.querySelectorAll('#game .tl-clk2').forEach((el) => { if (el.textContent !== nx) el.textContent = nx; });
}

async function moreMenu(id) {
  const nick = nameOf(id);
  const v = await share.ui.modal(`${nick} 님`, `<p class="muted">숨기면 이 사람 글·그림이 내 화면에서 가려져요(광장에서도). 욕설은 신고해 주세요.</p>`,
    [{ l: '닫기', v: null }, { l: '숨기기', v: 'hide' }, { l: '신고', v: 'report', cls: 'pri' }]);
  if (v === 'hide') { hideNick(nick); share.ui.toast(`${nick} 님을 숨겼어요`); render(); }
  if (v === 'report') {
    if (!(verified ??= await whoAmI())) return share.ui.toast('신고는 게임에 로그인한 사람만 할 수 있어요');
    const tx = chatBox().chat.filter((x) => x.id === id && x.tx).map((x) => x.tx).join(' / ').slice(0, 100);
    const r = await rpc('pingpong_report', { p_token: token(), p_target_nick: nick, p_kind: 'swear', p_text: `[텔레스트레이션] ${tx}`.slice(0, 100) });
    share.ui.toast({ ok: '신고했어요 — 고마워요', already: '오늘 이미 신고한 사람이에요', too_many: '오늘은 신고를 더 할 수 없어요', own: '나는 신고할 수 없어요' }[r?.status] || '신고하지 못했어요 (손님은 신고 대상이 아니에요)');
  }
}

function resetState() {
  S = null; idle.chat = []; idle.cc = 0; cache.clear(); shownHidden.clear();
  roundKey = ''; autoSubKey = ''; draftPrompt = draftGuess = draftChat = '';
  myStrokes = []; curColor = 0; curWidth = 1; curTool = 'pen'; erasing = false; wordHidden = false; isDrawing = false;
  svJoinedGid = ''; svDealtGid = ''; svVotedGid = ''; svTallyGid = ''; svStartAt = 0; awStartAt = 0; lastDealTry = 0; lastTallyTry = 0;
  openingVote = false; voteBusy = false; tallying = false; myPickDraw = ''; myPickGuess = ''; myCoinRes = null;
  until = 0; earlyAt = 0; nextUntil = 0; away = []; rdy = []; tblOpen = null;
  setup = { mode: 'free', drawSec: 60, len: 'all' };
  lastSent = ''; gotQ = null; seen = { gid: null, total: 0 }; alertPh = undefined; alertNeed = false; lastRevKey = '';
  $('game')?.classList.remove('tl-active', 'tl-focus-on');
  share.dot(false);
}

export function initTele() {
  share.on('msg', onMsg);
  let listSig = '';
  share.on('list', (ps) => {
    if (!active()) return;
    render();
    const sig2 = (ps || share.people).map((p) => `${p.id}:${p.li ? 1 : 0}:${p.st}`).join(',');
    if (sig2 === listSig) return;
    listSig = sig2;
    if (isHost()) broadcast();
  });
  share.on('room', (on) => {
    if (on && active()) { entered = Date.now(); listSig = ''; render(); }
    else resetState();
  });
  addEventListener('keydown', (e) => {
    if (!active() || !S || S.ph !== 'draw') return;
    const ae = document.activeElement;
    const editing = ae && (ae.id === 'ed' || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
    if (!editing && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoStroke();
    }
  });
  setInterval(() => { if (!active()) return; hostTick(); relay(); syncTick(); updateClock(); }, 250);
  if (import.meta.env.DEV) window.__tele = { get S() { return S; }, get cache() { return cache; }, get host() { return hostP()?.nick; }, get strokes() { return myStrokes; }, get myCoinRes() { return myCoinRes; }, start, act, submitMine, openAwards };
}
