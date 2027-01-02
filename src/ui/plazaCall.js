// 광장 ⑤ 모집 알림('사람 구해요')·콕 집어 초대·👥 사람 목록·김제빵 부르기 (plaza.md 4·5장)
// ui/plaza.js에서 떼어 냄 (cleanup.md 10-3). 광장 상태(pz)·3D(view)·광장 함수들은 plaza.js가 처음에 initCall로 넘겨 준다.
// 광장 메시지 모양은 그대로: {k:'call', id, t} · {k:'inv', id, to, t} · 김제빵은 내 상태의 kc
import { account, reportPlayer } from '../account.js';
import { playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { posAt } from '../plazaView.js';
import { hud } from './hud.js';
import { myId, room } from './room.js';
import { $, IS_MOBILE, QUIET_M, esc, myNick } from './state.js';
import { addons } from './plazaAddons.js';
import { isVt, tName } from '../tableIds.js';
import { hideNick, unhideNick } from './plazaHide.js'; // 🙈 이 사람 숨기기 (HANDOVER E-14)

let pz, view, tableState, renderTables, onTable, walkTo, say, sendInfo, rsvOf, faceOf, kimLocal, rebuild;
export function initCall(ctx) { ({ pz, view, tableState, renderTables, onTable, walkTo, say, sendInfo, rsvOf, faceOf, kimLocal, rebuild } = ctx); }

export const CALL_GAP = 15000; // 같은 탁구대 '사람 구해요'는 15초에 한 번 (보내는 쪽 잠금 + 받는 쪽도 무시)
const INV_GAP = 15000; // 같은 사람에게 초대는 15초에 한 번
export const KIM_WAIT = 10000; // '사람 구해요'를 보내고 이만큼 아무도 안 오면 '김제빵 부르기'
export const needText = (st) => (st.n <= 1 ? '1대1, 1명' : `2대2, ${4 - st.n}명`);
export function sendCall() {
  const st = pz.seat && tableState(pz.seat.t);
  if (!st || st.busy || room || st.n >= 4) return;
  if (Date.now() - (pz.callT[st.t] || 0) < CALL_GAP) return;
  playUI('click');
  pz.callT[st.t] = Date.now();
  pz.link?.send({ k: 'call', id: myId, t: st.t });
  hud.toast(`📣 ${isVt(st.t) ? '광장과 마을' : '광장'}에 '${tName(st.t)} ${needText(st)} 구해요!'를 알렸어요`, 2200);
  renderTables(true);
}
let callTimer = 0;
export function onCall(m) {
  const p = pz.people.get(m.id);
  if (!p || !Number.isInteger(m.t) || p.seat?.t !== m.t) return; // 그 탁구대에 선 사람이 보낸 것만
  if (Date.now() - (pz.callT[m.t] || 0) < CALL_GAP * 0.9) return; // 같은 탁구대는 15초에 한 번
  pz.callT[m.t] = Date.now();
  const st = tableState(m.t);
  if (pz.seat?.t === m.t || st.busy || st.n >= (st.mob || IS_MOBILE ? 2 : 4)) return;
  if (addons().find((a) => a.id === 'home')?.hearCall?.(m.t, needText(st))) return; // 🏓 집·마을에 있으면 광장 띠 대신 알림 글
  const el = $('pz-call');
  el.innerHTML = `🏓 <b>${tName(m.t)}</b> ${needText(st)} 구해요! <button type="button" data-go="${m.t}">가기</button>`;
  el.classList.remove('hidden');
  playUI('turn');
  clearTimeout(callTimer);
  callTimer = setTimeout(() => el.classList.add('hidden'), 8000);
}
$('pz-call').addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  $('pz-call').classList.add('hidden');
  onTable(+b.dataset.go);
});
// 다른 사람을 누르면: 이름 + '초대하기' (내가 빈자리 있는 탁구대에 서 있을 때)
// 이 사람을 초대할 수 없는 까닭 (없으면 '') — 캐릭터 누르기·사람 목록이 같이 씀
function inviteWhy(p) {
  const st = pz.seat && tableState(pz.seat.t);
  if (!st) return '탁구대에 먼저 서야 초대할 수 있어요';
  if (st.busy || room) return '경기를 시작하는 중이에요';
  if (st.n >= (st.mob ? 2 : 4)) return '탁구대 자리가 다 찼어요';
  if (p.seat?.t === st.t) return '이미 같은 탁구대에 있어요';
  if (p.mob && st.n >= 2) return '휴대폰은 1대1만 돼요';
  if (p.seat && tableState(p.seat.t)?.busy) return '경기 중이에요';
  if (Date.now() - (pz.invT.get(p.id) || 0) < INV_GAP) return '방금 초대했어요 (15초에 한 번)';
  return '';
}
export function onPerson(id) {
  const p = pz.people.get(id);
  if (!p) return;
  playUI('click');
  pz.popFor = id;
  const st = pz.seat && tableState(pz.seat.t);
  // 📱 휴대폰은 사람 목록과 같은 단추(가기·숨기기·신고)를 줄로 (onWho가 받음) · 초대는 탁구대에 서 있고 부를 수 있을 때만
  if (QUIET_M) {
    const ad = !p.kim && adRow(p), line = (d, t) => `<button type="button" ${d}>${esc(t)}</button>`;
    $('pz-pop').innerHTML = `${popX}<b>${esc(p.nick)}</b><small>${esc([p.title, ad ? ad.where : whereText(p)].filter(Boolean).join(' · '))}</small>`
      + (ad ? (ad.btn ? line(`data-ad="${esc(ad.ad)}" data-pid="${esc(id)}"`, ad.btn) : '') : p.kim ? '' : (inviteWhy(p) ? '' : line('data-inv', '탁구 치자고 초대하기')) + line(`data-go="${esc(id)}"`, '이 사람에게 가기'))
      + line(`data-hide="${esc(id)}"`, '이 사람 숨기기') + (account.loggedIn ? line(`data-rep="${esc(p.nick)}"`, '신고하기') : '');
    $('pz-pop').classList.remove('hidden');
    return;
  }
  const why = inviteWhy(p);
  $('pz-pop').innerHTML = `<b>${esc(p.nick)}</b>${p.title ? `<small>${esc(p.title)}</small>` : ''}`
    + `<button type="button" class="big" data-inv ${why ? 'disabled' : ''}>🏓 ${st ? `${tName(st.t)}로 ` : ''}초대하기</button>${why ? `<p>${why}</p>` : ''}<button type="button" class="small" data-x>닫기</button>`;
  $('pz-pop').classList.remove('hidden');
}
// 🙈 숨기기 확인 창 (pz-pop 자리, E-14)
function askHide(id) {
  const p = pz.people.get(id);
  if (!p) return;
  playUI('click');
  pz.popFor = id;
  $('pz-who').classList.add('hidden');
  $('pz-pop').innerHTML = `<b>${esc(p.nick)}</b><small>이 사람을 숨길까요?</small>`
    + '<p style="text-align:left">내 화면에서만 이 사람의 캐릭터·이름표·말풍선·채팅·초대가 안 보여요.<br>상대방은 숨긴 걸 몰라요. 광장 사람 목록에서 언제든 다시 보이게 할 수 있어요.</p>'
    + '<button type="button" class="big" data-hideok>🙈 숨기기</button><button type="button" class="small" data-x>취소</button>';
  $('pz-pop').classList.remove('hidden');
}
// ───── 🚩 신고 (95): 사유 4개 + 한 줄(100자) → 보내기 전 확인 → 결과 알림 ─────
const REP_KINDS = [['swear', '🤬 욕설'], ['spam', '📢 도배'], ['fake', '🎭 사칭'], ['etc', '❓ 기타']];
const REP_MSG = {
  ok: '신고했어요, 운영자가 확인해요',
  already: '오늘 이미 신고했어요',
  too_many: '오늘은 더 신고할 수 없어요',
  own: '나 자신은 신고할 수 없어요',
  no_session: '로그인이 풀렸어요. 다시 로그인한 뒤 신고해 주세요',
  guest: '신고는 로그인한 사람만 할 수 있어요',
};
let rep = null; // { nick, kind, text, busy }
function askReport(nick) {
  if (!account.loggedIn || !nick) return;
  playUI('click');
  rep = { nick, kind: '', text: '', busy: false };
  $('pz-who').classList.add('hidden');
  renderReport();
  $('pz-pop').classList.remove('hidden');
}
function renderReport(confirm = false) {
  const el = $('pz-pop'), label = REP_KINDS.find((k) => k[0] === rep.kind)?.[1] || '';
  el.innerHTML = confirm
    ? `<b>${esc(rep.nick)}</b><small>이대로 신고할까요?</small>`
      + `<p style="text-align:left">사유: <b>${esc(label)}</b>${rep.text ? `<br>내용: ${esc(rep.text)}` : ''}<br>운영자에게만 보이고, 상대방은 누가 신고했는지 몰라요.</p>`
      + `<button type="button" class="big" data-repsend ${rep.busy ? 'disabled' : ''}>${rep.busy ? '보내는 중…' : '🚩 보내기'}</button><button type="button" class="small" data-repback>돌아가기</button>`
    : `<b>${esc(rep.nick)}</b><small>왜 신고하나요?</small>`
      + `<div class="pz-rep-kinds">${REP_KINDS.map(([k, t]) => `<button type="button" data-repkind="${k}" class="${rep.kind === k ? 'on' : ''}">${t}</button>`).join('')}</div>`
      + `<input id="pz-rep-text" class="pz-rep-text" type="text" maxlength="100" placeholder="한 줄로 알려 주세요 (안 써도 돼요, 100자까지)" value="${esc(rep.text)}">`
      + `<button type="button" class="big" data-repnext ${rep.kind ? '' : 'disabled'}>다음</button><button type="button" class="small" data-x>취소</button>`;
}
async function sendReport() {
  if (!rep || rep.busy) return;
  rep.busy = true; renderReport(true);
  const r = await reportPlayer(rep.nick, rep.kind, rep.text);
  rep = null;
  $('pz-pop').classList.add('hidden');
  playUI(r.status === 'ok' ? 'coin' : 'click');
  hud.toast(REP_MSG[r.status] || '신고를 보내지 못했어요. 잠시 뒤 다시 해 주세요', 2600);
}
$('pz-pop').addEventListener('input', (e) => { if (rep && e.target.id === 'pz-rep-text') rep.text = e.target.value.slice(0, 100); });
$('pz-pop').addEventListener('click', (e) => {
  if (!rep) return;
  const kb = e.target.closest('[data-repkind]');
  if (kb) { playUI('click'); rep.kind = kb.dataset.repkind; renderReport(); return; }
  if (e.target.closest('[data-repnext]') && rep.kind) { playUI('click'); renderReport(true); return; }
  if (e.target.closest('[data-repback]') && !rep.busy) { playUI('click'); renderReport(); return; }
  if (e.target.closest('[data-repsend]')) { sendReport(); return; }
  if (e.target.closest('[data-x]')) rep = null;
});
export function sendInvite(id = pz.popFor) {
  const p = pz.people.get(id), st = pz.seat && tableState(pz.seat.t);
  $('pz-pop').classList.add('hidden');
  if (!p || !st || inviteWhy(p)) return;
  playUI('click');
  pz.invT.set(id, Date.now());
  pz.link?.send({ k: 'inv', id: myId, to: id, t: st.t });
  hud.toast(`${p.nick}님에게 초대를 보냈어요`, 1800);
  renderWho();
}
// ───── 👥 광장 사람 목록 ('광장 N명' 누르면): 이름 · 어디 있는지 · [🚶 가기] · [🏓 초대] ─────
// 이름 뒤 '와/과' (마지막 글자 받침으로 — 숫자는 읽는 소리, 영어 등은 '와')
function waGwa(name) {
  const c = name.charCodeAt(name.length - 1) || 0;
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? '과' : '와';
  if (c >= 48 && c <= 57) return '0136781'.includes(name.at(-1)) ? '과' : '와';
  return '와';
}
// 콘텐츠가 정한 목록 줄 (🐋 대어잡이 중 등): { where, btn, go() } 또는 null — plazaAddons.js whoRow
const adRow = (p) => { for (const a of addons()) { const r = a.whoRow?.(p); if (r) return { ...r, ad: a.id }; } return null; };
function whereText(p) {
  if (p.kim) return '🥖 김제빵과 대결 중';
  if (p.seat) return `🏓 ${tName(p.seat.t)}${tableState(p.seat.t)?.busy ? ' · 경기 중' : ''}`;
  return p.mob ? '📱 휴대폰' : '광장';
}
// 🚩 신고 버튼 (95): 회원만 보임 · 대상은 닉네임 (손님도 신고 대상)
const repBtn = (nick) => (account.loggedIn ? `<button type="button" class="rep" data-rep="${esc(nick)}" title="신고하기" aria-label="${esc(nick)}님 신고하기">🚩</button>` : '');
// 👤 손님 딱지 (N-01): 회원과 같은 이름이어도 구별되게
const gTag = (p) => (p.guest ? '<em class="g-chip">손님</em>' : '');
// 🏓 경기 중인 선수 한 줄 (광장 채널 밖, plaza.js playingPpl)
const playText = (p) => `🏓 ${p.t != null ? `${tName(p.t)} · ` : ''}${p.vs.length ? `vs ${p.vs.join('·')}${waGwa(p.vs.at(-1))} 탁구 중` : '탁구 중'}`;
// 👥 나 말고 접속한 모든 사람 [{ id, nick, guest, hid, where, btn, go, ad, plaza }] — plaza = 광장에서 걷는 중(goPerson으로 갈 수 있음)
//  — btn·go는 콘텐츠가 정한 것만(🏠 놀러 가기 등) · 🏘️ 마을 사람 목록이 씀
export function whoList() {
  const row = (p, where, r) => ({ id: p.id, nick: p.nick, guest: !!p.guest, hid: !!p.hid, where, btn: r?.btn || '', go: r?.go, ad: r?.ad || '' });
  return [
    ...[...pz.people.values()].sort((a, b) => a.nick.localeCompare(b.nick, 'ko')).map((p) => { const r = adRow(p); return { ...row(p, r ? r.where : whereText(p), r), plaza: !r }; }),
    ...pz.playing.map((p) => row(p, playText(p))), ...pz.kimPpl.map((p) => row(p, whereText(p))),
  ];
}
let whoQ = '';
const popX = QUIET_M ? '<button type="button" class="mw-x" data-x aria-label="닫기"></button>' : ''; // 📱 판 오른쪽 위 ✕ (quietMobileWin.css)
function ensureWhoShell(el) {
  let inp = el.querySelector('#pz-who-q');
  if (inp) return { h: el.querySelector('.pz-who-h'), inp, body: el.querySelector('.pz-who-body') };
  el.innerHTML = popX + '<h4 class="pz-who-h"></h4><input type="search" id="pz-who-q" class="pz-who-q hidden" placeholder="닉네임으로 찾기…" autocomplete="off" spellcheck="false"><div class="pz-who-body"></div>';
  inp = el.querySelector('#pz-who-q');
  inp.addEventListener('input', () => { whoQ = inp.value; pz.whoHtml = ''; renderWho(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (inp.value) { inp.value = ''; whoQ = ''; pz.whoHtml = ''; renderWho(); }
      else toggleWho(false);
      return;
    }
    e.stopPropagation();
  });
  return { h: el.querySelector('.pz-who-h'), inp, body: el.querySelector('.pz-who-body') };
}
export function renderWho() {
  const el = $('pz-who');
  if (el.classList.contains('hidden')) return;
  const { h, inp, body } = ensureWhoShell(el);
  const st = pz.seat && tableState(pz.seat.t);
  const ppl = [...pz.people.values()].sort((a, b) => a.nick.localeCompare(b.nick, 'ko'));
  const total = ppl.length + pz.kimPpl.length + pz.playing.length + 1;
  h.textContent = `👥 지금 광장에 ${total}명`;
  const showFilter = total >= 2;
  inp.classList.toggle('hidden', !showFilter);
  if (!showFilter && whoQ) { whoQ = ''; inp.value = ''; }
  const q = whoQ.trim().toLowerCase();
  const matchNick = (nick) => !q || String(nick || '').toLowerCase().includes(q);
  const row = (p) => {
    if (p.kim) return `<li><span class="who"><b>${esc(p.nick)}${gTag(p)}</b><small>${whereText(p)}</small></span></li>`;
    const ad = adRow(p);
    if (ad) return `<li><span class="who"><b>${esc(p.nick)}${gTag(p)}</b><small>${esc(ad.where)}</small></span>` + (ad.btn ? `<button type="button" data-ad="${esc(ad.ad)}" data-pid="${esc(p.id)}">${esc(ad.btn)}</button>` : '') + repBtn(p.nick) + '</li>';
    const why = inviteWhy(p);
    return `<li><span class="who"><b>${esc(p.nick)}${gTag(p)}</b><small>${whereText(p)}</small></span>`
      + `<button type="button" data-go="${esc(p.id)}">🚶 가기</button>`
      + (st ? `<button type="button" class="inv" data-inv="${esc(p.id)}" ${why ? `disabled title="${esc(why)}"` : ''}>🏓 초대</button>` : '')
      + `<button type="button" data-hide="${esc(p.id)}">숨기기</button>${repBtn(p.nick)}</li>`;
  };
  // 🙈 숨긴 사람 (E-14): 아래 칸에 따로 + [다시 보이기]
  const hidRow = (p) => `<li class="who-hid"><span class="who"><b>${esc(p.nick)}${gTag(p)}</b><small>내 화면에서 안 보여요</small></span><button type="button" data-unhide="${esc(p.id)}">다시 보이기</button>${repBtn(p.nick)}</li>`;
  const shown = ppl.filter((p) => !p.hid && matchNick(p.nick));
  const hid = ppl.filter((p) => p.hid && matchNick(p.nick));
  const playing = pz.playing.filter((p) => matchNick(p.nick));
  const kimPpl = pz.kimPpl.filter((p) => matchNick(p.nick));
  const meShow = matchNick(myNick());
  const me = meShow ? `<li><span class="who"><b>${esc(myNick())} (나)${account.loggedIn ? '' : '<em class="g-chip">손님</em>'}</b><small>${pz.seat ? `🏓 ${tName(pz.seat.t)}` : '광장'}</small></span></li>` : '';
  // 🏓 경기 중인 선수: 'vs ○○와 탁구 중' + [👀 관전하기] = 그 탁구대 누르기
  const playRow = (p) => `<li><span class="who"><b>${esc(p.nick)}</b><small>${esc(playText(p))}</small></span>`
    + (p.t != null ? `<button type="button" data-watch="${p.t}">👀 관전하기</button>` : '') + repBtn(p.nick) + '</li>';
  const mainRows = `${me}${shown.map(row).join('')}${playing.map(playRow).join('')}${kimPpl.map(row).join('')}`;
  const html = (mainRows ? `<ul>${mainRows}</ul>` : (q && !hid.length ? `<p>'${esc(whoQ.trim())}'에 맞는 사람이 없어요</p>` : ''))
    + (hid.length ? `<h4 class="who-hid-h">🙈 숨긴 사람 ${hid.length}명</h4><ul>${hid.map(hidRow).join('')}</ul>` : '')
    + (st ? '' : '<p>탁구대에 서 있으면 [🏓 초대] 버튼이 생겨요</p>')
    + '<p>숨기면 내 화면에서만 캐릭터·이름표·말풍선·채팅이 안 보여요</p>'
    + (account.loggedIn && !QUIET_M ? '<p>🚩 = 운영자에게 신고 (욕설·도배·사칭 등)</p>' : '');
  if (html !== pz.whoHtml) body.innerHTML = html;
  pz.whoHtml = html;
}
function toggleWho(show = $('pz-who').classList.contains('hidden')) {
  const el = $('pz-who'), top = document.querySelector('#lobby .qh-place') || document.querySelector('.pz-top'); // 🌙 조용한 HUD면 곳 이름 아래
  el.classList.toggle('hidden', !show);
  if (!show) { whoQ = ''; const inp = el.querySelector('#pz-who-q'); if (inp) inp.value = ''; }
  if (show && top && el.offsetParent) el.style.top = `${(top.getBoundingClientRect().bottom - el.offsetParent.getBoundingClientRect().top) / (el.currentCSSZoom || 1) + 8}px`; // 알약 바로 아래 (휴대폰은 두 줄일 수 있음)
  pz.whoHtml = '';
  renderWho();
}
$('pz-count').addEventListener('click', () => { if (pz.full) return; playUI('click'); toggleWho(); });
function onWho(e) {
  if (e.target.closest('.mw-x')) { playUI('click'); toggleWho(false); return; }
  const hb = e.target.closest('[data-hide]'), ub = e.target.closest('[data-unhide]');
  if (hb) { askHide(hb.dataset.hide); return; }
  const rb = e.target.closest('[data-rep]');
  if (rb) { askReport(rb.dataset.rep); return; }
  if (ub) { const p = pz.people.get(ub.dataset.unhide); if (p) { playUI('click'); unhideNick(p.nick); rebuild(); pz.whoHtml = ''; renderWho(); hud.toast(`${p.nick}님이 다시 보여요`, 1600); } return; }
  const inv = e.target.closest('[data-inv]');
  if (inv) { sendInvite(inv.dataset.inv); return; }
  const watch = e.target.closest('[data-watch]');
  if (watch) { playUI('click'); toggleWho(false); onTable(+watch.dataset.watch); return; }
  const adb = e.target.closest('[data-ad]');
  if (adb) {
    const a = addons().find((x) => x.id === adb.dataset.ad), p = pz.people.get(adb.dataset.pid), r = p && a?.whoRow?.(p);
    if (r?.go) { playUI('click'); toggleWho(false); r.go(); }
    return;
  }
  const go = e.target.closest('[data-go]');
  if (!go || !pz.people.has(go.dataset.go)) return;
  playUI('click');
  toggleWho(false);
  goPerson(go.dataset.go);
}
export function goPerson(id) { // 광장의 그 사람에게 걸어가기 → 있나 (🏘️ 마을 목록의 [가기]도 광장으로 나온 뒤 씀)
  const p = pz.people.get(id); if (!p) return false;
  // 그 사람 바로 앞(내 쪽으로 1m)까지 걸어감
  const now = Date.now(), at = posAt(p.w, now), me = posAt(pz.myW, now);
  const dx = me[0] - at[0], dz = me[1] - at[1], d = Math.hypot(dx, dz) || 1;
  walkTo(d < 1.2 ? me : [at[0] + (dx / d) * 1, at[1] + (dz / d) * 1]);
  return true;
}
$('pz-who').addEventListener('click', onWho);
if (QUIET_M) {
  $('pz-pop').addEventListener('click', (e) => { if (e.target.closest('[data-go],[data-ad],[data-hide],[data-rep]')) { $('pz-pop').classList.add('hidden'); onWho(e); } });
  const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
  document.addEventListener('pointerdown', (e) => {
    if (e.target.matches?.('.qh-dim') && document.querySelector('#pz-who:not(.hidden), #pz-pop:not(.hidden)')) { document.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', eat, true), 500); } // 닫는 손가락이 판 밑의 단추(곳 이름)를 또 눌러 다시 열리지 않게
    if (!e.target.closest?.('#pz-pop')) { $('pz-pop').classList.add('hidden'); rep = null; } if (!e.target.closest?.('#pz-who, #pz-count, .qh-place')) toggleWho(false); }, true); // 판 바깥을 누르면 닫기
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#pz-who, #pz-count')) $('pz-who').classList.add('hidden'); });
let invTimer = 0;
export function onInvite(m) {
  if (m.to !== myId) return;
  const p = pz.people.get(m.id);
  if (!p || p.hid || !Number.isInteger(m.t) || p.seat?.t !== m.t) return; // 🙈 숨긴 사람의 초대는 안 받음
  if (Date.now() - (pz.invGotT.get(m.id) || 0) < INV_GAP * 0.9) return; // 같은 사람 15초에 한 번
  pz.invGotT.set(m.id, Date.now());
  const el = $('pz-invite');
  el.innerHTML = `<p>📩 <b>${esc(p.nick)}</b>님이 <b>${tName(m.t)}</b>로 초대했어요!</p><div><button type="button" class="big" data-ok="${m.t}">🏓 수락</button><button type="button" class="small" data-no>🙏 다음에</button></div>`;
  el.classList.remove('hidden');
  playUI('turn');
  clearTimeout(invTimer);
  invTimer = setTimeout(() => el.classList.add('hidden'), 12000);
}
$('pz-pop').addEventListener('click', (e) => {
  if (e.target.closest('[data-hideok]')) {
    const p = pz.people.get(pz.popFor);
    $('pz-pop').classList.add('hidden');
    if (p) { playUI('click'); hideNick(p.nick); rebuild(); hud.toast(`🙈 ${p.nick}님을 숨겼어요 · 광장 사람 목록에서 다시 보이게 할 수 있어요`, 2600); }
    return;
  }
  if (e.target.closest('[data-inv]')) sendInvite();
  else if (e.target.closest('[data-x]')) { playUI('click'); $('pz-pop').classList.add('hidden'); }
});
$('pz-invite').addEventListener('click', (e) => {
  const ok = e.target.closest('[data-ok]');
  if (ok) { $('pz-invite').classList.add('hidden'); onTable(+ok.dataset.ok); return; }
  if (e.target.closest('[data-no]')) { $('pz-invite').classList.add('hidden'); say('9'); } // 머리 위에 '🙏 다음에 해요'
});
// 김제빵 부르기: 방장만, 2대2 탁구대에 사람 3명(한쪽 2·한쪽 1)이고 '사람 구해요'를 보낸 뒤 10초 동안 아무도 안 왔을 때
export function kimCan(st) {
  if (!st || isVt(st.t) || !st.host?.me || st.kim || st.busy || room || st.humans !== 3) return null;
  if (!((st.n0 === 2 && st.n1 === 1) || (st.n0 === 1 && st.n1 === 2))) return null;
  const s = [0, 1, 2, 3].find((i) => !st.seats[i]);
  return s == null ? null : s;
}
export function callKim() {
  const st = pz.seat && tableState(pz.seat.t), s = kimCan(st);
  if (s == null || Date.now() - (pz.callT[st.t] || 0) < KIM_WAIT) return;
  playUI('click');
  pz.kim = { t: st.t, s, at: Date.now(), bye: null };
  pz.lastAct = Date.now();
  sendInfo();
  renderTables(true);
}
// 김제빵 돌려보내기 (경기가 끝났거나, 사람이 3명이 아니게 됐거나, 방장이 내려옴)
// bread: 방장이 직접 내보낼 때 빵 번호 ('이번엔 ○○을 만들어 볼까나...')
export function kimBye(delay = 0, bread = null) {
  if (!pz.kim || pz.kim.bye) return;
  pz.kim = { ...pz.kim, bye: Date.now() + delay, ...(bread != null ? { b: bread } : {}) };
  sendInfo();
  const k = pz.kim;
  setTimeout(() => { if (pz.kim === k) { pz.kim = null; sendInfo(); } }, delay + 9000); // 다 뛰어간 뒤 지움
}
export function kimCheck() {
  const k = pz.kim;
  if (!k || k.bye || room) { pz.kimBad = 0; return; }
  const mine = pz.seat || rsvOf(null); // 🔀 랜덤 매칭: 예약된 자리(곧 순간이동)에서 부른 김제빵도
  const st = mine?.t === k.t ? tableState(k.t) : null;
  if (st && st.host?.me && st.humans === 3) { pz.kimBad = 0; return; }
  if (!st) { kimBye(0); return; } // 방장이 내려옴
  pz.kimBad ||= Date.now();
  if (Date.now() - pz.kimBad > 2500) kimBye(0); // 사람이 3명이 아니게 된 지 2.5초 (명단이 잠깐 흔들린 건 무시)
}
// 화면의 뛰어오는 김제빵들 (모든 사람의 상태에서)
export function syncKimRuns() {
  const list = [];
  const add = (id, k) => {
    if (!k) return;
    const T = PLAZA.tables[k.t];
    list.push({ key: `${id}:${k.at}`, seat: T.seats[k.s], face: faceOf({ t: k.t, s: k.s }), at: kimLocal(id, k.at), bye: k.bye ? kimLocal(id + 'b', k.bye) : null, b: k.b ?? null });
  };
  add(myId, pz.kim);
  for (const p of pz.people.values()) add(p.id, p.called);
  view.setKimRuns(list);
}
