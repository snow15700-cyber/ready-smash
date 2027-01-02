// 🧭 숨은 단골들 — 말하기·단골 수첩 (docs/dev/npc.md 5·7장). 광장(plazaNpc.js)과 겨울 마을(villageNpc.js)이 같이 씀
//  무대 H = { root(말풍선을 붙일 곳), camera(), at(id) → 말풍선 자리 [x, y, z], onTalk(말하는 중인가), say() → 집에서 차례로 할 말(이사 온 단골 집만, resident.js), party(종류, 보상 | null) = 잔치 장면(광장만) } — 부르는 쪽이 open(id, H)으로 넘김
import { account, npcClaim, npcMe, npcMeet, npcParty, npcTake, store } from '../../account.js';
import { initAudio, playUI } from '../../audio.js';
import { hud } from '../../ui/hud.js';
import { renderMe } from '../../ui/login.js';
import { talkBubble } from '../village/kid.js';
import { hushVoice, speak } from '../residents/voice.js';
import { canChat, chatOpen, startChat, stopChat, tickNpcChat } from '../residents/npcChat.js';
import { NPC, OPEN, PARTIES, fmt, partyReady } from './data.js';
import { npcDoneToast } from './done.js';
import { HOMES } from './homes.js';
import { isMoved, isNeighbor, note } from './neighbor.js';
import { LEAD, fillHints, openRumors, rumorOf } from './hints.js';
import { PICS } from './pics.js';
import { RIDDLE_STEP, riddleRows } from './starData.js';
import { bookHtml, talkHtml } from './talkUi.js';

const { min, max } = Math;
let ui = null, bub = null, talk = null, book = null, host = null, askT = 0;

export const uiSize = () => min(1.25, max(0.5, min(innerWidth / 1600, innerHeight / 900)));
function build() {
  if (ui) return;
  ui = document.createElement('div'); ui.id = 'npc-ui'; document.body.append(ui); bub = talkBubble(); bub.s.visible = false;
  ui.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.addEventListener('click', (e) => {
    const one = e.target.closest('.nb-one'); if (one && book) { playUI('click'); book.sel = one.dataset.npc; book.log = false; drawBook(); return; }
    const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
    if (a === 'next') next(); else if (a === 'later') { playUI('click'); if (talk) { talk.skip = true; now(); } } else if (a === 'again') { playUI('click'); const h = host, k = seen(); close(); h?.party(k, null); } else if (a === 'log') { playUI('click'); if (book) { book.log = !book.log; drawBook(); ui.querySelector('.nb-side').scrollTop = 0; } } else if (a === 'chat') chatOn(); else if (a === 'book') { playUI('click'); openBook(talk?.id); } else if (book) closeBook(); else close();
  });
  const size = () => ui.style.setProperty('--s', uiSize()); addEventListener('resize', size); size();
}
export const opened = () => (account.loggedIn && account.npcOpen ? OPEN.filter((id) => account.npcOpen.includes(id)) : OPEN);
export const mine = (id) => account.npc?.[id] || null;
// 다른 단골 소문 (hints.js): 이 기기에 적어 둔 것 + 새로 들을 것
function rumors() {
  const k = `smash-npc-rumor:${account.player?.id}`; let said = {}; try { said = JSON.parse(store.get(k)) || {}; } catch { /* 깨졌으면 새로 */ }
  if (account.npc && fillHints(said, account.npc, opened())) store.set(k, JSON.stringify(said)); return said;
}
export const talkNow = () => talk, bookNow = () => book, busy = () => !!(talk || book);
export const off = () => account.loggedIn && account.npc === false; // 서버에 아직 없음 (SQL 실행 전) → 아무도 없는 것처럼
export function ask() { // 아직 안 읽었으면 한 번 (1분에 한 번까지)
  const t = performance.now() / 1000; if (!account.loggedIn || account.npc !== null || t < askT) return;
  askT = t + 60; npcMe().then((r) => r.status === 'ok' && npcDoneToast());
}

/* ── 말하기 ── */
// 💬 수다 떨기: 같은 자리·같은 말풍선에서 대화 창으로 (residents/npcChat.js). 김제빵은 처음부터, 숨은 단골은 다섯 번째 부탁까지 끝낸 뒤
const chatSub = (id) => (canChat(id) ? [['chat', '수다 떨기']] : []);
function chatOn() {
  const t = talk; if (!t || t.busy) return; playUI('click');
  startChat(t.id, { live: () => talk === t && !book, say(line, mood) { Object.assign(t, { stage: 'chat', line, tale: null, got: null }); bub.set(line); speak('npc', t.id, line, { mood }); draw(); }, menu(line) { set({ stage: 'end', line, tale: null, btn: '또 올게요', subs: [...chatSub(t.id), ...(hasBook() ? [['book', '수첩 보기']] : [])] }); }, close });
}
export async function open(id, H) {
  if (talk || book) return; build();
  initAudio(); playUI('click'); host = H; H.root.add(bub.s); H.onTalk?.(true);
  const n = NPC[id], t = talk = { id, stage: '', hello: 0, line: '', btn: '', busy: false, got: null };
  if (H.say) return now(); // 🏠 이사 온 집 (여기 올 수 있으면 이미 다 끝낸 사이)
  if (!account.loggedIn) return set({ stage: 'guest', line: n.hello[0], btn: '닫기', got: ['손님이에요', '로그인하면 부탁을 들을 수 있어요', ''] });
  if (!mine(id)) {
    set({ stage: 'hello', line: n.hello[0], btn: '듣기' });
    const r = await npcMeet(id); if (talk !== t) return;
    if (r.status !== 'ok') { close(); return fail(); }
    if (r.got) { playUI('coin'); renderMe(); set({ got: ['숨은 단골을 찾았어요', `<b>${fmt(r.got.coins)}</b>코인`, ''] }); }
    return;
  }
  now();
  if (mine(id).on) { const r = await npcMe(); if (talk === t && !t.busy && r.status === 'ok' && t.stage === 'doing') now(); } // 진행을 다시 셈
}
const party = () => (account.loggedIn ? partyReady(account.npc, account.npcParty, opened()) : null); // 🎉 잔치·정복을 열 수 있나 (164)
const seen = () => (account.npcParty?.master ? 'master' : account.npcParty?.party ? 'party' : null); // 이미 본 잔치 (다시 보기)
// 지금 진행에 맞는 말
function now() {
  if (host.say) { talk.tale = host.say(); talk.ti = 0; return set({ stage: 'end', line: talk.tale[0], btn: talk.tale.length > 1 ? '더 듣기' : '또 올게요', got: null, subs: [...chatSub(talk.id), ...(hasBook() ? [['book', '수첩 보기']] : [])] }); } // 🏠
  const n = NPC[talk.id], m = mine(talk.id), q = n.quests[m.step], subs = [['book', '수첩 보기']], ev = talk.id === 'baker' && host.party ? party() : null;
  if (talk.id === 'baker' && host.party && seen()) subs.push(['again', '잔치 다시 보기']);
  if (ev && !talk.skip && !(m.on && m.n >= m.goal)) return set({ stage: 'party', ev, line: PARTIES[ev].ask, btn: '좋아요, 가요', got: ['단골 모두가 모여요', PARTIES[ev].name, ''], subs: [['later', '나중에'], ...chatSub(talk.id)] });
  if (m.step >= 5) set({ stage: 'end', line: n.idle, btn: '또 올게요', got: null, subs: [...chatSub(talk.id), ...subs] });
  else if (!m.on) set({ stage: 'offer', line: q[3], btn: '들어줄게요', got: null, subs: [['close', '나중에'], ...chatSub(talk.id), ...subs.slice(1)] });
  else if (m.n >= m.goal) set({ stage: 'done', line: q[4], btn: '보상 받기', got: null, subs: [] });
  else set({ stage: 'doing', line: n.idle, btn: '더 하고 올게요', got: null, subs: [...chatSub(talk.id), ...subs] });
}
function set(o) { const line = talk.line; Object.assign(talk, o); if (talk.line !== line || !bub.s.visible) { bub.set(talk.line); speak('npc', talk.id, talk.line); } draw(); }
function draw() {
  if (book) return; const m = talk && mine(talk.id);
  ui.innerHTML = talk && talk.stage !== 'chat' ? talkHtml({ npc: NPC[talk.id], step: m ? m.step : null, prog: m ? min(m.n, m.goal || m.n) : 0, big: m?.big, ...talk }) : '';
}
const fail = () => hud.toast('지금은 이야기할 수 없어요. 잠시 뒤 다시 와 주세요', 2600);
export async function next() {
  if (!talk || talk.busy || book) return; const t = talk, n = NPC[t.id]; playUI('click');
  if (t.stage === 'hello') {
    if (t.hello < n.hello.length - 1) { t.hello++; return set({ line: n.hello[t.hello], btn: t.hello < n.hello.length - 1 ? '듣기' : '어떤 부탁인데요?', got: null }); }
    return mine(t.id) ? now() : null; // 아직 서버 대답을 기다리는 중
  }
  if (t.tale && t.ti < t.tale.length - 1) { t.ti++; return set({ line: t.tale[t.ti], btn: t.ti < t.tale.length - 1 ? '더 듣기' : '또 올게요' }); }
  if (t.stage === 'party') {
    set({ busy: true }); const h = host, ev = t.ev, r = await npcParty(ev); if (talk !== t) return; t.busy = false;
    if (r.status !== 'ok' && r.status !== 'already') { close(); return fail(); }
    renderMe(); close(); return h.party(ev, r.got || null);
  }
  if (t.stage === 'offer') {
    set({ busy: true }); const r = await npcTake(t.id); if (talk !== t) return; t.busy = false;
    if (r.status !== 'ok') { close(); return fail(); }
    const m = mine(t.id); close();
    if (t.id === 'star' && RIDDLE_STEP.includes(m.step)) openBook('star'); // 수수께끼 글은 수첩에
    else hud.toast(`부탁을 받았어요. ${n.quests[m.step][0]}`, 3400);
    return;
  }
  if (t.stage === 'done') {
    set({ busy: true }); const r = await npcClaim(t.id); if (talk !== t) return; t.busy = false;
    if (r.status !== 'ok' || !r.got) { if (r.status === 'not_yet') return now(); close(); return fail(); }
    playUI(r.got.item || r.got.title ? 'legend' : 'rare'); setTimeout(() => playUI('coin'), 400); renderMe();
    const L = [`<b>${fmt(r.got.coins)}</b>코인`]; if (r.got.free) L.push(`무료 뽑기 <b>${r.got.free}</b>회`);
    const slot = r.got.item?.startsWith('head') ? 'head' : r.got.item ? 'body' : ''; if (slot) L.push(n.items[slot]); if (r.got.title) L.push(`칭호 ‘${n.title}’`);
    return set({ stage: 'got', btn: r.got.step < 5 ? '다음 부탁 듣기' : '고마워요', tell: rumorOf(rumors(), t.id, r.got.step), got: ['받았어요', L.join(', '), slot ? '꾸미기의 옷장에서 입을 수 있어요' : r.got.title ? '꾸미기의 칭호에서 달 수 있어요' : ''] });
  }
  if (t.stage === 'got' && t.tell) return set({ stage: 'tell', line: LEAD[t.id], btn: mine(t.id).step < 5 ? '다음 부탁 듣기' : '고마워요', tell: '', got: ['아직 못 찾은 단골 이야기', t.tell, '단골 수첩에 적어 뒀어요'] }); // 🧭 ③·⑤ 뒤에 소문 하나
  if (['got', 'tell'].includes(t.stage) && mine(t.id).step < 5) return now();
  if (['got', 'tell'].includes(t.stage) && isNeighbor(t.id)) { note('told', t.id); return set({ stage: 'move', line: HOMES[t.id].move, btn: '놀러 갈게요', got: HOMES[t.id].where ? ['문이 열렸어요', `${n.map}, ${HOMES[t.id].where}`, '빵집을 누르면 안에 들어갈 수 있어요'] : ['새 이웃이 생겼어요', `겨울 마을, ${n.name}의 집`, '마을의 사람 목록에서 집 앞까지 갈 수 있어요'] }); } // 🏠
  close();
}
export function close() {
  if (!talk) return; const H = host, chatted = talk.stage === 'chat'; talk = null; host = null; hushVoice('npc'); bub.s.visible = false; bub.s.removeFromParent(); if (!book) ui.innerHTML = '';
  H?.onTalk?.(false); if (chatted) stopChat();
}
// 매 프레임: 말풍선 자리 (말하는 사람이 있는 화면이 부름)
export function tickBubble(dt) { tickNpcChat(); if (talk && host && bub.s.visible) { bub.s.position.set(...host.at(talk.id)); bub.fit(host.camera(), dt); } }

/* ── 단골 수첩 (메뉴 '단골 수첩' · 이야기 중 '수첩 보기') ── */
export const hasBook = () => !!account.npc && Object.keys(account.npc).length > 0;
export async function openBook(sel) {
  if (!hasBook()) return; build(); book = { sel: sel || 'baker' }; if (bub) bub.s.visible = false; drawBook();
  const b = book, r = await npcMe(); if (book === b && r.status === 'ok') drawBook();
}
function drawBook() { const said = rumors(); ui.innerHTML = bookHtml(Object.fromEntries(Object.values(account.npc || {}).map((m) => [m.id, { found: 1, home: isMoved(m.id), step: m.step, on: m.on, prog: m.n, big: m.big, rows: m.id === 'star' && m.on ? riddleRows(m) : null }])), PICS, book.sel, opened(), account.npcParty, { log: book.log, open: openRumors(said, account.npc || {}, opened()), told: (id) => [3, 5].map((lv) => rumorOf(said, id, lv)) }); const R = ui.querySelector('.nb-riddle'); if (R) { const S = ui.querySelector('.nb-side'); S.scrollTop = R.closest('li').offsetTop - S.offsetTop - 8; } } // 수수께끼는 바로 보이게
export function closeBook(quiet = false) { if (!book) return; book = null; if (!quiet) playUI('click'); if (talk && !quiet) { bub.set(talk.line); draw(); } else ui.innerHTML = ''; }

const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
addEventListener('keydown', (e) => {
  if (!(book || talk) || chatOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  if (!['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) return;
  if ((e.code === 'Enter' || e.code === 'Space') && ui.contains(document.activeElement)) return; // 초점이 있는 단추가 스스로 눌림
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code === 'Escape') { if (book) closeBook(); else close(); } else if (!book) next();
}, true);
