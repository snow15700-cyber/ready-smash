// 💬 주민과 AI 대화 (docs/dev/residents.md 7-5) — 화면 아래 입력 칸 + 추천 말, 대답은 머리 위 말풍선(cast.js chat). PC만
//  · 대화는 내 화면에만. 옆 사람에게는 광장 상태 'rt'로 '대화 중'만 알려서 내 머리 위에 '…'가 보임
//  · 손님·꺼짐·이번 달 한도·서버 없음 = 미리 써 둔 대사(cast.talk) · 글은 어디에도 저장하지 않음(신고한 대화만 서버에)
import { account, resAgree, resMe, resReport, resTalk } from '../../../account.js';
import { PLAZA } from '../../../arena-plaza.js';
import { playUI } from '../../../audio.js';
import { setKeyGuard } from '../../../ui/keyGuard.js';
import { plazaApi } from '../../../ui/plazaAddons.js';
import { RES } from '../data.js';
import { askOf, byeOf, fill, greet, news } from '../friend.js';
import { AI_IDS, DAY_TURNS, HELP, HIST, LINES, MAX_Q, TIPS, check } from './rules.js';

const { hypot } = Math, REST = 5 * 60000, OVER = `오늘 ${DAY_TURNS}마디를 다 썼어요. 내일 또 이야기해요.`; // 한도·꺼짐이면 이만큼 뒤에 다시 물어봄
let S = null, offTill = 0, asking = false, seen = null; // S = 지금 대화 · seen = 서버에서 읽은 { agreed, left }
const el = (html) => Object.assign(document.createElement('template'), { innerHTML: html.trim() }).content.firstChild, $ = (q) => S?.box.querySelector(q);
export const chatting = () => !!S;

// 말 걸기 (plazaResidents.js). AI로 못 하면 정해진 말
export async function talkTo(cast, id) {
  if (S || asking) return;
  if (!AI_IDS.includes(id) || !account.loggedIn || Date.now() < offTill) return void cast.talk(id);
  asking = true; const at = plazaApi.pos(), r = await resMe(); asking = false;
  const q = cast.people().find((x) => x.id === id), p = plazaApi.pos(); // 물어보는 사이에 걸어갔으면 그만
  if (!q || S || !plazaApi.canWalk() || hypot(p[0] - at[0], p[1] - at[1]) > 1.5) return;
  if (r.status !== 'ok' || !r.on) { offTill = Date.now() + REST; return void cast.talk(id); }
  seen = r; open(cast, id, p);
}

// 어깨 너머 카메라: 나와 주민이 비스듬히 같이 보이게. 막히지 않은 쪽으로
function shot(p, r) {
  const d = hypot(r.x - p[0], r.z - p[1]) || 1, ux = (r.x - p[0]) / d, uz = (r.z - p[1]) / d, y = PLAZA.heightAt(r.x, r.z);
  const at = (e) => [p[0] - ux * 1.5 - uz * 1.5 * e, p[1] - uz * 1.5 + ux * 1.5 * e], e = PLAZA.nav.solid(...at(1)) && !PLAZA.nav.solid(...at(-1)) ? -1 : 1, [x, z] = at(e);
  return { pos: [x, PLAZA.heightAt(x, z) + 1.75, z], look: [r.x - ux * 0.3, y + 1.02, r.z - uz * 0.3], rate: 5, dur: 0.6 };
}
export const chatCam = () => S?.cam || null;

function open(cast, id, p) {
  const talk = cast.chat(id); if (!talk) return void cast.talk(id);
  const box = el(`<section id="res-chat" role="dialog" aria-label="${RES[id].name}와 대화">
    <header><b>${RES[id].name}</b><span>AI 주민</span><i></i><button type="button" data-c="close">닫기 <kbd>Esc</kbd></button></header><div class="rc-main"></div><p class="rc-live" aria-live="polite"></p></section>`);
  S = { id, cast, talk, box, hist: [], last: null, busy: false, cam: shot(p, talk.r), tips: TIPS[id] };
  document.body.append(box); document.body.classList.add('trip-on'); setKeyGuard(onKey); plazaApi.sendInfo?.(); playUI('click');
  for (const t of ['pointerdown', 'wheel']) box.addEventListener(t, (e) => e.stopPropagation());
  box.addEventListener('click', onClick); box.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  box.addEventListener('compositionend', () => { if (S?.enter) { S.enter = false; setTimeout(send); } }); // 한글을 조합하던 중에 Enter를 눌러도 한 번에 보냄
  // 첫마디 = 오늘 첫인사 → 내 소식 → 나에게 묻기. 내가 대답하면 무슨 말에 한 대답인지 AI도 알게 앞 대화에 넣음(닉네임은 {이름} 그대로)
  const now = cast.at, yo = greet(id, now, plazaApi.raining?.()), hi = yo || news(id, now) || askOf(id); S.hist.push({ q: '', a: hi }); talk.say(hi, yo ? 'wave' : 'talk'); if (seen.agreed) paint(); else paintAgree();
}
export function closeChat() {
  if (!S) return; const s = S; S = null; s.talk.end(); s.box.remove(); document.body.classList.remove('trip-on'); setKeyGuard(null); plazaApi.sendInfo?.();
}
function leave() { const { cast, id } = S, on = S.talk.on; closeChat(); if (on) cast.tell(id, byeOf(id, cast.at), 'wave'); } // 내가 닫으면 배웅 인사
// 매 프레임: 주민이 사라졌거나(눈앞에서 벗어남·장면 바뀜) 로그아웃하면 닫음
export function tickChat() { if (S && (!S.talk.on || !account.loggedIn)) closeChat(); }

function onKey(e) {
  if (!S) return;
  if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); playUI('click'); return leave(); }
  if (e.key === 'Enter' && e.target.matches?.('#res-chat input')) { if (e.isComposing) S.enter = true; else { e.preventDefault(); send(); } }
}
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !S) return;
  if (b.dataset.c === 'close') { playUI('click'); leave(); } else if (b.dataset.c === 'agree') agree(b); else if (b.dataset.c === 'report') report(b);
  else if (b.dataset.tip !== undefined) { const i = $('input'); i.value = S.tips[b.dataset.tip]; send(); }
}

function paintAgree(msg = '') {
  $('.rc-main').innerHTML = `<p class="rc-ask">처음이라 한 번만 확인할게요.</p>
    <ul><li>대답은 사람이 아니라 AI가 해요. 틀린 말을 할 수 있어요.</li><li>내가 쓴 글은 대답을 만들려고 AI 회사(구글)로 전송돼요.</li><li>이름, 연락처 같은 개인정보는 적지 마세요.</li><li>대화는 저장하지 않아요. 신고한 대화만 운영자가 봐요.</li></ul>
    <p class="rc-msg" role="alert">${msg}</p><div class="rc-acts"><button type="button" data-c="close">그만두기</button><button type="button" class="big" data-c="agree">동의하고 이야기하기</button></div>`;
  $('.big').focus();
}
async function agree(b) {
  const me = S; b.disabled = true; playUI('click'); const r = await resAgree(); if (S !== me) return;
  if (r.status === 'ok') { seen.agreed = true; paint(); } else paintAgree('동의를 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
}
function paint() {
  $('.rc-main').innerHTML = `<div class="rc-help" hidden><b>도움받을 곳</b>${HELP.map(([n, t]) => `<span><strong>${n}</strong> ${t}</span>`).join('')}<small>언제든 전화할 수 있어요. 24시간 받아요.</small></div>
    <div class="rc-tips"></div><form><input type="text" maxlength="${MAX_Q}" autocomplete="off" placeholder="하고 싶은 말을 적어 보세요" aria-label="하고 싶은 말"><button class="big">보내기</button></form>
    <div class="rc-foot"><span class="rc-msg" role="status"></span><button type="button" data-c="report" hidden>방금 대답 신고</button></div>`;
  sync(seen.left <= 0 ? OVER : ''); $('input').focus();
}
function sync(msg = '') {
  if (!$('form')) return; const left = seen.left, stop = S.busy || left <= 0;
  $('header i').textContent = `오늘 ${left}마디 남음`; $('.rc-tips').innerHTML = ''; S.tips.forEach((t, i) => $('.rc-tips').append(Object.assign(document.createElement('button'), { type: 'button', textContent: t, disabled: stop }))); $('.rc-tips').querySelectorAll('button').forEach((b, i) => { b.dataset.tip = i; });
  $('.big').disabled = stop; $('.rc-msg').textContent = msg; const rep = $('[data-c="report"]'); rep.hidden = !S.last; rep.disabled = false; rep.textContent = '방금 대답 신고';
}
const help = (on) => { const h = $('.rc-help'); if (h) h.hidden = !on; };
const WHY = { key: 'AI 키가 맞지 않아요. .env.local을 확인해 주세요.', http_429: 'AI 회사 쪽 한도에 걸렸어요. 충전 잔액과 사용량을 확인해 주세요.', http_403: 'AI 키를 쓸 수 없어요. 구글 결제 설정을 확인해 주세요.', http_404: '이 AI 모델을 찾을 수 없어요.' }; // 내 PC에서만 (진짜 서버는 까닭을 안 보냄)

async function send() {
  const me = S, i = $('form input'); if (!i || S.busy) return; const text = i.value.trim(), L = LINES[S.id]; if (!text || seen.left <= 0) return;
  const no = check(text); S.last = null;
  if (no) { // 금칙어·연락처·힘든 말: 보내지 않고 바로 답함 (마디 수도 안 줄어듦)
    help(no === 'hard'); if (no !== 'ban' && no !== 'info') i.value = ''; S.talk.say(L[no] || L.ban, no === 'hard' ? 'idle' : 'talk'); $('.rc-live').textContent = L[no] || ''; return sync();
  }
  S.busy = true; i.value = ''; playUI('click'); S.talk.say('…', 'idle'); sync();
  const r = await resTalk(S.id, text, S.hist.slice(-HIST)); if (S !== me) return;
  S.busy = false;
  if (r.status === 'ok') {
    seen.left = r.left ?? seen.left; S.hist.push({ q: text, a: r.say }); S.last = r.practice ? null : { ticket: r.ticket, q: text, a: r.say }; if (r.tips?.length) S.tips = r.tips; help(r.serious);
    S.talk.say(r.say, r.move); $('.rc-live').textContent = fill(r.say); sync(seen.left <= 0 ? OVER : r.practice ? '연습용 대답이에요. 이 PC에 AI 키를 넣으면 진짜로 대답해요.' : ''); $('form input').focus(); return;
  }
  const line = r.status === 'fail' || r.status === 'bad' ? L.fail : ['ban', 'info', 'hard'].includes(r.status) ? L[r.status] : L.tired; help(r.status === 'hard'); S.talk.say(line, 'talk'); $('.rc-live').textContent = fill(line);
  if (r.status === 'agree') { seen.agreed = false; return paintAgree(); }
  if (r.status === 'daily') seen.left = 0;
  if (r.status === 'budget' || r.status === 'off') { offTill = Date.now() + REST; seen.left = 0; }
  sync(r.status === 'daily' ? OVER : r.status === 'no_session' ? '로그인이 풀렸어요. 다시 로그인해 주세요.' : r.status === 'fail' ? WHY[r.why] || '대답을 받지 못했어요. 남은 마디는 줄지 않았어요.' : ['budget', 'off'].includes(r.status) ? '지금은 AI 대화를 쉬고 있어요.' : '');
  if (seen.left <= 0 && r.status !== 'daily' && $('header i')) $('header i').textContent = ''; if (r.status === 'fail') $('form input').value = text;
}
async function report(b) {
  const me = S, t = S.last; if (!t) return; b.disabled = true; playUI('click'); const r = await resReport(t.ticket, t.q, t.a); if (S !== me || S.last !== t) return;
  if (r.status === 'ok' || r.status === 'already') { b.textContent = '신고했어요'; $('.rc-msg').textContent = '이 대화를 운영자에게 보냈어요.'; } else { b.disabled = false; $('.rc-msg').textContent = '신고하지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }
}

// 옆 사람이 AI와 이야기하는 중이면 그 사람 머리 위에 '…' (무슨 말인지는 안 옴)
let dotAt = 0;
export function otherDots(now) {
  if (now - dotAt < 2400) return; dotAt = now; for (const [pid, q] of plazaApi.people()) if (q.rt && pid !== plazaApi.myId()) plazaApi.view.say(pid, '…');
}
export const chatDebug = { get S() { return S; }, closeChat, rest() { offTill = 0; } };
