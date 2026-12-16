// 🕵️ 라이어 게임 (docs/dev/memo.md 3장, 3단계) — 오른쪽 댓글 칸 안 #game 자리에서
//  - 방 하나·인원 제한 없음(12/16 사용자) · 3명부터 · 로그인한 사람만 참가, 손님은 구경 · 모두 같은 제시어, 라이어 한 명만 모름(분류는 모두 앎)
//  - 판이 끝나면 20초 뒤 다음 판 저절로(처음엔 3명 모이고 15초) · 중간에 온 사람은 구경하다 다음 판부터 저절로 참가
//  - 지난 판에 차례도 넘기고(시간 지남) 투표도 안 한 사람 = '쉬는 중' → 다음 판에서 빠짐, [다음 판 참가]를 누르면 돌아옴
//  - 차례대로 한 줄 설명(30자, 60초) → 투표(30초) → 가장 많이 뽑힌 사람이 라이어면 라이어가 제시어 맞히기(8개 중 하나, 30초)
//  - 방장(share.host)이 진행: 상태를 정하고 모두에게 보냄('lg'), 참가자는 동작만 방장에게('la'). 방장이 나가면 다음 사람이 이어받음
//  - 비밀(라이어·제시어)은 방장 브라우저가 정해 모두에게 보냄 → 개발자 도구로 엿볼 수는 있음(코인 붙일 때 서버로, memo.md 5장)
import { share, whoAmI, rpc, token } from './share.js';
import { CATS, catById } from './words.js';
import { isHidden, hideNick } from '../../ui/plazaHide.js';

export const MIN_PLAYERS = 3, MAX_TEXT = 30;
const TALK_MS = 60e3, VOTE_MS = 30e3, GUESS_MS = 30e3, BEAT_MS = 3000, PICKS = 8;
const FIRST_MS = 15e3, NEXT_MS = 20e3; // 처음 3명 모였을 때 / 판 끝난 뒤 다음 판까지

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const firstChar = (n) => [...(n || '?')][0];

// 금칙어 (서버 pingpong__bad_text·localServer BAD_TEXT와 같은 목록) — 받는 쪽에서 글 전체를 ●●●로
const BAD_TEXT = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새끼', '미친놈', '미친년', '지랄', '섹스', 'fuck', 'shit', 'bitch'];
export const isBadText = (t) => { const flat = String(t || '').toLowerCase().replace(/[\s_.,!?~\-0-9]/g, ''); return BAD_TEXT.some((w) => flat.includes(w)); };

// S = 게임 상태(모두 같은 것) · null이면 대기
//  { n(판 번호), ph: 'talk'|'vote'|'guess'|'end', cat, word, liar, order:[id], names:{id:nick}, laps, turn, said:[{id,tx,skip}],
//    votes:{id:id}, picks:[], guess, res:{win:'liar'|'city'|'none', why, top} }
let S = null;
let until = 0;              // 이번 단계 끝나는 시각(내 시계)
let setup = { cat: 'any', laps: 1 }; // 방장이 고르는 것
let draft = '', typing = false;
let lastBeat = 0, lastSent = '';
let nextUntil = 0;          // 다음 판 저절로 시작하는 시각(0 = 아직 아님)
let away = [];              // 쉬는 중인 사람 id (방장이 정해서 모두에게)
let verified = null;        // 내 로그인 닉네임(서버 확인) | null

const meId = () => share.me?.id;
const nameOf = (id) => S?.names?.[id] || share.people.find((p) => p.id === id)?.nick || '?';
const present = (id) => share.people.some((p) => p.id === id);
const players = () => share.people.filter((p) => p.li && !away.includes(p.id));
const inGame = () => !!S && S.ph !== 'end' && S.order.includes(meId());
const turnId = () => (S && S.ph === 'talk' ? S.order[S.turn % S.order.length] : null);

// ── 방장: 진행 ──
function broadcast() {
  if (!share.isHost) return;
  const msg = { t: 'lg', s: S, setup, away, left: Math.max(0, until - Date.now()), next: nextUntil ? Math.max(0, nextUntil - Date.now()) : 0 };
  share.send(msg);
  lastBeat = Date.now();
}
function changed() { broadcast(); render(); }

function start() {
  const ps = players();
  if (ps.length < MIN_PLAYERS) return share.ui.toast(`로그인한 사람이 ${MIN_PLAYERS}명 있어야 시작할 수 있어요`);
  const cat = setup.cat === 'any' ? pick(CATS) : catById(setup.cat) || pick(CATS);
  const order = shuffle(ps.map((p) => p.id));
  nextUntil = 0;
  S = {
    n: (S?.n || 0) + 1, ph: 'talk', cat: cat.id, word: pick(cat.words), liar: pick(order), order,
    names: Object.fromEntries(order.map((id) => [id, nameOf(id)])), laps: setup.laps === 2 ? 2 : 1,
    turn: 0, said: [], votes: {}, picks: [], guess: null, res: null,
  };
  until = Date.now() + TALK_MS;
  skipAway();
  changed();
}
function nextTurn() {
  S.turn++;
  if (S.turn >= S.order.length * S.laps) { S.ph = 'vote'; S.votes = {}; until = Date.now() + VOTE_MS; return; }
  until = Date.now() + TALK_MS;
  skipAway();
}
function skipAway() { // 나간 사람 차례는 바로 넘김
  while (S.ph === 'talk' && !present(turnId())) { S.said.push({ id: turnId(), tx: '', skip: 2 }); nextTurn(); }
}
function voters() { return S.order.filter(present); }
function endVote() {
  const cnt = {};
  for (const [v, t] of Object.entries(S.votes)) if (S.order.includes(v) && S.order.includes(t)) cnt[t] = (cnt[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(cnt));
  const tops = Object.keys(cnt).filter((k) => cnt[k] === max);
  if (!max || tops.length > 1) return finish('liar', 'tie', null);
  const top = tops[0];
  if (top !== S.liar) return finish('liar', 'wrong', top);
  S.ph = 'guess';
  S.top = top;
  const others = shuffle(catById(S.cat).words.filter((w) => w !== S.word)).slice(0, PICKS - 1);
  S.picks = shuffle([S.word, ...others]);
  until = Date.now() + GUESS_MS;
}
function finish(win, why, top) {
  // 차례도 시간 지남 + 투표도 안 한 사람 → 쉬는 중 (다음 판에서 빠짐)
  if (win !== 'none') for (const id of S.order) if (S.said.some((x) => x.id === id && x.skip === 1) && !S.votes[id] && !away.includes(id)) away.push(id);
  S.ph = 'end';
  S.res = { win, why, top: top ?? S.top ?? null };
  until = 0;
}
function hostAct(from, a, v) {
  if (a === 'back') { if (away.includes(from)) { away = away.filter((x) => x !== from); changed(); } return; }
  if (!S || S.ph === 'end') return;
  if (a === 'say' && S.ph === 'talk' && from === turnId()) {
    const tx = str(v, MAX_TEXT);
    if (!tx) return;
    S.said.push({ id: from, tx });
    nextTurn();
  } else if (a === 'vote' && S.ph === 'vote' && S.order.includes(from) && S.order.includes(v) && v !== from) {
    S.votes[from] = v;
    if (voters().every((id) => S.votes[id])) endVote();
  } else if (a === 'guess' && S.ph === 'guess' && from === S.liar && S.picks.includes(v)) {
    S.guess = v;
    finish(v === S.word ? 'liar' : 'city', v === S.word ? 'guessed' : 'missed');
  } else return;
  changed();
}
function hostTick() {
  if (!share.isHost || !share.code) return;
  if (S && S.ph !== 'end') {
    if (!present(S.liar)) { finish('none', 'left'); return changed(); }
    if (Date.now() >= until) {
      if (S.ph === 'talk') { S.said.push({ id: turnId(), tx: '', skip: 1 }); nextTurn(); }
      else if (S.ph === 'vote') endVote();
      else if (S.ph === 'guess') finish('city', 'timeout');
      return changed();
    }
    if (S.ph === 'talk' && !present(turnId())) { skipAway(); return changed(); }
  } else {
    // 대기·결과 화면: 3명 모이면 다음 판 저절로
    const enough = players().length >= MIN_PLAYERS;
    if (!enough && nextUntil) { nextUntil = 0; return changed(); }
    if (enough && !nextUntil) { nextUntil = Date.now() + (S ? NEXT_MS : FIRST_MS); return changed(); }
    if (enough && Date.now() >= nextUntil) return start();
  }
  away = away.filter(present);
  if (Date.now() - lastBeat > BEAT_MS) broadcast(); // 늦게 온 사람·새로고침한 사람도 따라오게
}

// ── 모두: 받기·보내기 ──
function act(a, v) {
  if (!S && a !== 'back') return;
  if (share.isHost) hostAct(meId(), a, v);
  else share.send({ t: 'la', n: S?.n || 0, a, v });
}
function onMsg(m) {
  if (m.t === 'la') { if (share.isHost && typeof m.a === 'string' && (m.a === 'back' || (S && m.n === S.n))) hostAct(m.from, m.a, m.v); return; }
  if (m.t !== 'lg' || m.from !== share.host?.id) return; // 진행은 방장 것만
  const s = m.s && typeof m.s === 'object' ? m.s : null;
  if (s && !(Array.isArray(s.order) && Array.isArray(s.said) && typeof s.ph === 'string' && catById(s.cat))) return;
  const key = JSON.stringify([s, m.setup, m.away, !!m.next]);
  until = Date.now() + Math.min(Math.max(+m.left || 0, 0), TALK_MS);
  nextUntil = +m.next > 0 ? Date.now() + Math.min(+m.next, NEXT_MS) : 0;
  away = Array.isArray(m.away) ? m.away.filter((x) => typeof x === 'string').slice(0, 100) : [];
  if (key === lastSent) return updateClock(); // 같은 내용(심장 박동)이면 시계만
  lastSent = key;
  S = s;
  if (m.setup && typeof m.setup === 'object') setup = { cat: m.setup.cat === 'any' || catById(m.setup.cat) ? m.setup.cat : 'any', laps: m.setup.laps === 2 ? 2 : 1 };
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
  if (S.ph === 'vote') return !S.votes[meId()];
  if (S.ph === 'guess') return S.liar === meId();
  return false;
}
function render() {
  share.dot(share.hidden && needMe());
  const g = $('game');
  if (!g || !share.me) return;
  let h = '';
  if (S) {
    const cat = catById(S.cat);
    const mine = S.order.includes(meId());
    const secret = !mine ? (share.me.li ? '구경 중 — 다음 판부터 같이 해요' : '구경 중이에요')
      : S.liar === meId() ? '나는 <b>라이어</b> — 제시어를 몰라요. 들키지 않게!' : `제시어 · <b>${esc(S.word)}</b>`;
    h += `<div class="c lg-top">${av(S.order[0])}<div><b>토론</b><small>라이어 게임 ${S.n}판 · ${S.order.length}명</small>
      <div class="t">주제: <b>${esc(cat.name)}</b> · 한 줄씩 의견 부탁해요</div>
      ${S.ph !== 'end' ? `<div class="t lock">🔒 나만 보임 · ${secret}</div>` : ''}</div></div>`;
    h += S.said.map((x) => x.skip
      ? `<div class="c sys"><div class="t">${esc(nameOf(x.id))} 님 ${x.skip === 2 ? '자리 비움' : '시간 지남'} — 넘어감</div></div>`
      : `<div class="c said" data-id="${esc(x.id)}">${av(x.id)}<div class="g1"><b>${esc(nameOf(x.id))}</b><button class="more" data-more="${esc(x.id)}" title="더 보기">⋯</button>
         <div class="t">${showText(x.id, x.tx)}</div></div></div>`).join('');
    if (S.ph === 'talk') {
      const who = turnId();
      const step = `${S.turn + 1}/${S.order.length * S.laps}`;
      h += who === meId()
        ? `<div class="mine"><input id="lg-say" maxlength="${MAX_TEXT}" placeholder="댓글 달기 (${MAX_TEXT}자)" autocomplete="off" /><div class="row"><span>내 차례 ${step} · <span class="clk">${mmss(until - Date.now())}</span></span><button id="lg-send">댓글</button></div></div>`
        : `<div class="c sys"><div class="t">${esc(nameOf(who))} 님이 입력 중 <span class="turn-dots"><i></i><i></i><i></i></span> <span class="muted">${step}</span></div><small class="clk">${mmss(until - Date.now())}</small></div>`;
    } else if (S.ph === 'vote') {
      const done = voters().filter((id) => S.votes[id]).length;
      h += `<div class="c sys"><div class="t">이 중 누가 다를까요? · ${done}/${voters().length}명</div><small class="clk">${mmss(until - Date.now())}</small></div>`;
      h += `<div class="poll${mine ? '' : ' off'}">${S.order.filter((id) => id !== meId()).map((id) =>
        `<label class="${S.votes[meId()] === id ? 'on' : ''}" data-vote="${esc(id)}"><input type="radio" name="lg-v" ${S.votes[meId()] === id ? 'checked' : ''} ${mine ? '' : 'disabled'} /> ${av(id)} ${esc(nameOf(id))}</label>`).join('')}</div>`;
    } else if (S.ph === 'guess') {
      h += `<div class="c sys"><div class="t"><b>${esc(nameOf(S.top))}</b> 님이 가장 많이 뽑혔어요 — 라이어가 맞아요! 마지막 기회: 제시어 맞히기</div><small class="clk">${mmss(until - Date.now())}</small></div>`;
      h += S.liar === meId()
        ? `<div class="picks">${S.picks.map((w) => `<button data-guess="${esc(w)}">${esc(w)}</button>`).join('')}</div>`
        : `<div class="c sys"><div class="t">${esc(nameOf(S.liar))} 님이 제시어를 고르는 중 <span class="turn-dots"><i></i><i></i><i></i></span></div></div>`;
    } else if (S.ph === 'end') {
      h += resultHtml();
    }
  }
  if (!S || S.ph === 'end') h += lobbyHtml();
  // 쓰던 글·커서 지키기
  const old = $('lg-say');
  const keep = old && document.activeElement === old ? [old.selectionStart, old.selectionEnd] : null;
  g.innerHTML = h;
  const say = $('lg-say');
  if (say) {
    say.value = draft;
    if (keep || typing) { say.focus({ preventScroll: true }); if (keep) say.setSelectionRange(...keep); }
    say.oninput = () => { draft = say.value; };
    say.onfocus = () => { typing = true; };
    say.onblur = () => { typing = false; };
    say.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendSay(); } };
    $('lg-send').onclick = sendSay;
  }
  g.querySelectorAll('[data-vote]').forEach((el) => { el.onclick = (e) => { e.preventDefault(); if (S?.order.includes(meId())) act('vote', el.dataset.vote); }; });
  g.querySelectorAll('[data-guess]').forEach((el) => { el.onclick = () => act('guess', el.dataset.guess); });
  const back = $('lg-back');
  if (back) back.onclick = () => act('back');
  g.querySelectorAll('[data-more]').forEach((el) => { el.onclick = () => moreMenu(el.dataset.more); });
  const st = $('lg-start');
  if (st) {
    $('lg-cat').onchange = (e) => { setup.cat = e.target.value; broadcast(); };
    $('lg-laps').onchange = (e) => { setup.laps = +e.target.value === 2 ? 2 : 1; broadcast(); };
    st.onclick = start;
  }
  const th = $('thread');
  if (th && S && S.ph !== 'end') th.parentElement.scrollTop = th.parentElement.scrollHeight;
}
function sendSay() {
  const tx = str($('lg-say')?.value, MAX_TEXT);
  if (!tx) return;
  if (isBadText(tx)) { share.ui.toast('그 말은 쓸 수 없어요'); return; }
  draft = '';
  act('say', tx);
}
function resultHtml() {
  const r = S.res || {};
  const liar = nameOf(S.liar);
  const head = r.win === 'none' ? '라이어가 나가서 이번 판은 끝났어요'
    : r.win === 'liar' ? `라이어 <b>${esc(liar)}</b> 님 승리!` : '시민 승리!';
  const why = {
    tie: '투표가 한 사람에게 모이지 않았어요', wrong: `<b>${esc(nameOf(r.top))}</b> 님은 라이어가 아니었어요`,
    guessed: `라이어가 제시어를 맞혔어요`, missed: `라이어가 '${esc(S.guess || '')}'(을)를 골랐어요 — 틀림`, timeout: '라이어가 시간 안에 못 골랐어요', left: '',
  }[r.why] || '';
  const cnt = {};
  for (const t of Object.values(S.votes)) cnt[t] = (cnt[t] || 0) + 1;
  const votes = S.order.map((id) => `${esc(nameOf(id))}${cnt[id] ? ` ${cnt[id]}표` : ''}${id === S.liar ? ' 🕵️' : ''}`).join(' · ');
  const iWon = S.order.includes(meId()) && r.win !== 'none' && ((r.win === 'liar') === (S.liar === meId()));
  return `<div class="c res">${av(S.liar)}<div><b>결과</b>${iWon ? '<small>내가 이겼어요</small>' : ''}
    <div class="t">${head}</div>${why ? `<div class="t muted">${why}</div>` : ''}
    <div class="t">라이어 <b>${esc(liar)}</b> · 제시어 <b>${esc(S.word)}</b></div>
    ${Object.keys(S.votes).length ? `<div class="t muted small">투표: ${votes}</div>` : ''}</div></div>`;
}
function lobbyHtml() {
  const ps = players();
  const ok = ps.length >= MIN_PLAYERS;
  const c = setup.cat === 'any' ? '아무거나' : catById(setup.cat)?.name || '';
  let h = '';
  if (!share.me.li) h += `<div class="c sys"><div class="t">손님은 구경만 할 수 있어요 — 게임에 로그인하고 다시 들어오면 같이 해요</div></div>`;
  else if (away.includes(meId())) h += `<div class="c sys"><div class="t">지난 판에 자리를 비워서 쉬는 중이에요</div><button class="link" id="lg-back">다음 판 참가</button></div>`;
  const when = !ok ? `${MIN_PLAYERS - ps.length}명 더 있으면 시작해요` : nextUntil ? `다음 판 <span class="clk2">${mmss(nextUntil - Date.now())}</span>` : '곧 시작해요';
  if (!share.isHost) return h + `<div class="c sys"><div class="t">${when} · 주제 ${esc(c)} · 참가 ${ps.length}명</div></div>`;
  const opts = `<option value="any">아무거나</option>` + CATS.map((x) => `<option value="${x.id}" ${setup.cat === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  return h + `<div class="lg-setup">
    <div class="hd"><b>${S ? '다음 판' : '라이어 게임'}</b><span class="muted small">참가 ${ps.length}명 · 3명부터</span></div>
    <div class="row"><label>주제 <select id="lg-cat">${opts}</select></label>
      <label>설명 <select id="lg-laps"><option value="1">한 바퀴</option><option value="2" ${setup.laps === 2 ? 'selected' : ''}>두 바퀴</option></select></label></div>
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
    const tx = S?.said.filter((x) => x.id === id && x.tx).map((x) => x.tx).join(' / ').slice(0, 100) || '';
    const r = await rpc('pingpong_report', { p_token: token(), p_target_nick: nick, p_kind: 'swear', p_text: `[필기 노트] ${tx}`.slice(0, 100) });
    share.ui.toast({ ok: '신고했어요 — 고마워요', already: '오늘 이미 신고한 사람이에요', too_many: '오늘은 신고를 더 할 수 없어요', own: '나는 신고할 수 없어요' }[r?.status] || '신고하지 못했어요 (손님은 신고 대상이 아니에요)');
  }
}

export function initLiar() {
  share.on('msg', onMsg);
  share.on('list', () => { render(); if (share.isHost) broadcast(); });
  share.on('room', (on) => { if (!on) { S = null; draft = ''; lastSent = ''; nextUntil = 0; away = []; setup = { cat: 'any', laps: 1 }; share.dot(false); } });
  setInterval(() => { hostTick(); updateClock(); }, 250);
  window.__liar = { get S() { return S; }, start, act }; // 시험용
}
