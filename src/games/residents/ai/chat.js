// 💬 주민과 AI 대화 (docs/dev/residents.md 7-5) — 화면 아래 입력 칸 + 추천 말, 대답은 머리 위 말풍선(cast.js chat). PC만
//  · 대화는 내 화면에만. 옆 사람에게는 광장 상태 'rt'로 '대화 중'만 알려서 내 머리 위에 '…'가 보임
//  · 손님·꺼짐·이번 달 한도·서버 없음 = 미리 써 둔 대사(cast.talk) · 글은 어디에도 저장하지 않음(신고한 대화만 서버에)
import { account, resAgree, resMe, resReport, resSkipDay, resTalk } from '../../../account.js';
import { PLAZA } from '../../../arena-plaza.js';
import { playUI } from '../../../audio.js';
import { setKeyGuard } from '../../../ui/keyGuard.js';
import { plazaApi } from '../../../ui/plazaAddons.js';
import { walkY } from '../../village/map.js';
import { RES } from '../data.js';
import { FRIEND, byeOf, callOf, chat, dropMemo, fill, forgetMe, greet, memosOf, more, newDay, petDue, petOf, ready, setPet, talked } from '../friend.js';
import { WALL, WALL_P } from '../says.js';
import { AI_IDS, BEST_DAYS, DAY_TURNS, HELP, HIST, KNOWN_DAYS, LINES, MAX_Q, TIPS, check } from './rules.js';

const { hypot } = Math, REST = 5 * 60000, OVER = `오늘 ${DAY_TURNS}마디를 다 썼어요. 내일 또 이야기해요.`; // 한도·꺼짐이면 이만큼 뒤에 다시 물어봄
let S = null, offTill = 0, asking = false, seen = null, passed = ''; // S = 지금 대화 · passed = 안내를 보고 [다음에]를 누른 주민(다른 주민은 안내 없이 정해진 말만) · seen = 서버에서 읽은 { agreed, left }
const withJosa = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가'); // 김제빵이 · 공도사가
const el = (html) => Object.assign(document.createElement('template'), { innerHTML: html.trim() }).content.firstChild, $ = (q) => S?.box.querySelector(q);
// 어디서 이야기하나: pos 내 자리 · ok 걸을 수 있는 때인가 · height·solid = 카메라 자리 · rain · on(켜짐) = 화면 단추 숨기기. 마을 것은 villageResidents.js가 만듦
export const PLAZA_AT = { pos: () => plazaApi.pos(), ok: () => plazaApi.canWalk(), height: PLAZA.heightAt, solid: PLAZA.nav.solid, rain: () => plazaApi.raining?.(), on: (v) => { document.body.classList.toggle('trip-on', v); plazaApi.sendInfo?.(); } };
export const villageAt = (o) => ({ pos: o.pos, ok: o.ok, height: walkY, solid: o.solid, rain: () => false, on: o.on });
const isAt = (at) => !!S && (S.at === at || S.at.in === at); // in = 그곳에 딸린 자리 (김제빵은 광장 안, kimChat.js)
export const chatting = (at = null) => !!S && (!at || isAt(at));

// 말 걸기 (plazaResidents.js). AI로 못 하면 정해진 말
export async function talkTo(cast, id, E = PLAZA_AT) {
  if (S || asking) return;
  if (!AI_IDS.includes(id) || !account.loggedIn || matchMedia('(pointer: coarse)').matches /* 휴대폰은 아직 정해진 말만 */) return void cast.talk(id);
  asking = true; ready(); const at = E.pos(), r = Date.now() < offTill ? { status: 'off' } : await resMe(); asking = false;
  const q = cast.people().find((x) => x.id === id), p = E.pos(); // 물어보는 사이에 걸어갔으면 그만
  if (!q || S || !E.ok() || hypot(p[0] - at[0], p[1] - at[1]) > 1.5) return;
  if (r.status !== 'ok' || !r.on) { if (Date.now() >= offTill) offTill = Date.now() + REST; if (!petDue(id) && !memosOf(id).length) return void cast.talk(id); } // AI가 쉬어도 별명 묻기·기억 보기는 됨
  seen = r.status === 'ok' && r.on ? r : { off: true, agreed: true, left: 0 }; if (!seen.agreed && passed && passed !== id) return void cast.talk(id); open(cast, id, p, E);
}

// 어깨 너머 카메라: 나와 주민이 비스듬히 같이 보이게. 막히지 않은 쪽으로
function shot(p, r, E) {
  const d = hypot(r.x - p[0], r.z - p[1]) || 1, ux = (r.x - p[0]) / d, uz = (r.z - p[1]) / d, y = E.height(r.x, r.z);
  const at = (e) => [p[0] - ux * 1.5 - uz * 1.5 * e, p[1] - uz * 1.5 + ux * 1.5 * e], e = E.solid(...at(1)) && !E.solid(...at(-1)) ? -1 : 1, [x, z] = at(e);
  return { pos: [x, E.height(x, z) + 1.75, z], look: [r.x - ux * 0.3, y + 1.02, r.z - uz * 0.3], rate: 5, dur: 0.6 };
}
export const chatCam = (at = PLAZA_AT) => (isAt(at) && S.cam) || null;

function open(cast, id, p, E) {
  const talk = cast.chat(id); if (!talk) return void cast.talk(id);
  const box = el(`<section id="res-chat" role="dialog" aria-label="${RES[id].name} 대화">
    <header><b>${RES[id].name}</b><span>${RES[id].tag || '주민'}</span><i></i><button type="button" data-c="close">닫기 <kbd>Esc</kbd></button></header><div class="rc-main"></div><p class="rc-live" aria-live="polite"></p></section>`);
  S = { id, cast, talk, box, hist: [], last: null, busy: false, at: E, cam: 'cam' in E ? E.cam : shot(p, talk.r, E), tips: TIPS[id] };
  document.body.append(box); setKeyGuard(onKey); E.on(true); playUI('click');
  for (const t of ['pointerdown', 'wheel']) box.addEventListener(t, (e) => e.stopPropagation());
  box.addEventListener('click', onClick); box.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  box.addEventListener('compositionend', () => { if (S?.enter) { S.enter = false; setTimeout(send); } }); // 한글을 조합하던 중에 Enter를 눌러도 한 번에 보냄
  // 첫마디 = 오늘 첫인사 → 별명 묻기 → 들은 이야기·소식 → 나에게 묻기. 대답하면 무슨 말에 한 대답인지 AI도 알게 앞 대화에 넣음(닉네임은 {이름} 그대로)
  const now = cast.at, yo = greet(id, now, E.rain()), pet = !yo && petDue(id), hi = yo || (pet ? FRIEND[id].pet : more(id, now) || (Math.random() < WALL_P && WALL[id]) /* 가끔 제4의 벽 */ || chat(id, seen.off ? RES[id].lines : FRIEND[id].ask)); S.hist.push({ q: '', a: hi }); talk.say(hi, yo ? 'wave' : 'talk', 5); if (pet) paintPet(); else start();
}
const start = () => (seen.agreed ? paint() : paintAgree());
function paintPet() { // 단짝이 되면 한 번: 별명으로 불러도 되나
  $('.rc-main').innerHTML = `<div class="rc-tips rc-pet"><button type="button" class="big" data-c="pet-yes">좋아요</button><button type="button" data-c="pet-no">그냥 이름으로</button></div><p class="rc-msg" role="alert"></p>`; $('.big').focus();
}
async function pet(yes) {
  const me = S; playUI('click'); S.box.querySelectorAll('.rc-pet button').forEach((b) => { b.disabled = true; }); const r = await setPet(S.id, yes); if (S !== me) return;
  if (r.status !== 'ok') { S.box.querySelectorAll('.rc-pet button').forEach((b) => { b.disabled = false; }); $('.rc-msg').textContent = '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.'; return; }
  const a = FRIEND[S.id][yes ? 'yes' : 'no']; S.hist = [{ q: '', a }]; S.talk.say(a, 'talk', 5); start();
}
// 💛 이 주민이 기억하는 나: 메모 보기·한 줄 지우기·별명·모두 잊기
function paintMemo(msg = '', sure = false) {
  const id = S.id, L = memosOf(id), P = petOf(id), box = $('.rc-main'); box.innerHTML = `<p class="rc-ask"><b>${withJosa(RES[id].name)} 기억하는 나</b></p><ul class="rc-memo"></ul><p class="rc-note">나눈 이야기에서 다섯 줄까지만 적어 둬요. 암호로 잠가 내 계정에 보관하고, 운영자 화면에는 나오지 않아요. 60일 동안 이야기하지 않으면 지워져요.</p><p class="rc-msg" role="${sure ? 'alert' : 'status'}"></p>
    <div class="rc-acts">${sure ? '<button type="button" data-c="memo">그만두기</button><button type="button" class="big" data-c="forget">모두 잊기</button>' : `${resSkipDay ? '<span class="rc-test">연습용 <button type="button" data-skip="0">다음 날로</button><button type="button" data-skip="k">아는 사이로</button><button type="button" data-skip="b">단짝으로</button></span>' : ''}<button type="button" data-c="sure">나를 잊어 줘</button><button type="button" class="big" data-c="back">돌아가기</button>`}</div>`;
  const ul = $('.rc-memo'), row = (t, label, d) => { const li = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button', textContent: label }); Object.assign(b.dataset, d); b.setAttribute('aria-label', `${t} ${label}`); li.append(Object.assign(document.createElement('span'), { textContent: t }), b); ul.append(li); };
  if (P) row(`별명: ${P}`, '그냥 이름으로', { c: 'pet-off' }); for (const m of L) row(m.memo, '지우기', { del: m.id }); if (!P && !L.length) ul.append(Object.assign(document.createElement('li'), { textContent: '아직 적어 둔 이야기가 없어요.' }));
  $('.rc-msg').textContent = sure ? '적어 둔 이야기와 별명, 함께 만난 날이 모두 사라져요. 되돌릴 수 없어요.' : msg; $('.big').focus();
}
async function memoAct(run, done) { const me = S; playUI('click'); S.box.querySelectorAll('.rc-main button').forEach((b) => { b.disabled = true; }); const r = await run(); if (S === me) { if (r?.status === 'ok') { S.hist = []; S.last = null; } paintMemo(r?.status === 'ok' ? done : '바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.'); } }
async function skip(k) { const { id } = S, n = k === 'k' ? KNOWN_DAYS - 1 : k === 'b' ? BEST_DAYS - 1 : 0; await resSkipDay(id, n); await newDay(id); closeChat(); // 연습용: 닫으면 '다음 날'이라 다시 반김
}
export function closeChat(at = null) { // at = 그곳에서 하던 이야기만 닫음
  if (!S || (at && !isAt(at))) return; const s = S; S = null; s.talk.end(); s.box.remove(); setKeyGuard(null); s.at.on(false);
}
function leave() { if (!seen.agreed) passed = S.id; const { cast, id } = S, on = S.talk.on; closeChat(); if (on) cast.tell(id, byeOf(id, cast.at), 'wave'); } // 내가 닫으면 배웅 인사
// 매 프레임: 주민이 사라졌거나(눈앞에서 벗어남·장면 바뀜) 로그아웃하면 닫음
export function tickChat() { if (S && (!S.talk.on || !account.loggedIn)) closeChat(); }

function onKey(e) {
  if (!S) return;
  if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); playUI('click'); return leave(); }
  if (e.key === 'Enter' && e.target.matches?.('#res-chat input')) { if (e.isComposing) S.enter = true; else { e.preventDefault(); send(); } }
}
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !S) return;
  if (b.dataset.c === 'close') { playUI('click'); leave(); } else if (b.dataset.c === 'agree') agree(b); else if (b.dataset.c === 'pet-yes') pet(true); else if (b.dataset.c === 'pet-no') pet(false);
  else if (b.dataset.c === 'memo') { playUI('click'); paintMemo(); } else if (b.dataset.c === 'sure') { playUI('click'); paintMemo('', true); } else if (b.dataset.c === 'back') { playUI('click'); paint(); }
  else if (b.dataset.c === 'pet-off') memoAct(() => setPet(S.id, false), '이제 이름으로 불러요.'); else if (b.dataset.c === 'forget') memoAct(() => forgetMe(S.id), '모두 잊었어요.'); else if (b.dataset.del) memoAct(() => dropMemo(S.id, b.dataset.del), '지웠어요.'); else if (b.dataset.skip) skip(b.dataset.skip); else if (b.dataset.c === 'report') report(b);
  else if (b.dataset.tip !== undefined) { const i = $('input'); i.value = S.tips[b.dataset.tip]; send(); }
}

function paintAgree(msg = '') {
  // 화면에는 'AI'라는 말을 안 씀(사용자 1/2: 거부감) — 대신 대답을 구글 제미나이가 짓는다고 사실대로 알림. 안내는 처음 한 명에게만(passed).
  // 꼭 알릴 것: 제미나이가 지음 · 글이 구글로 감 · 메모를 잠가서 계정에 적음('운영자는 못 본다'고 쓰지 말 것 — 열쇠가 Vercel에 있어 기술적으로는 풀 수 있음, 그 말과 민감한 이야기는 개인정보 안내에) · 신고한 대화는 봄 · 연락처와 비밀번호 X. 말은 편하게(사용자 1/2: '거부감이 먼저 들어')
  $('.rc-main').innerHTML = `<p class="rc-ask">반가워요! 시작하기 전에 세 가지만 알려 드릴게요.</p>
    <ul><li>주민들의 대답은 구글 제미나이가 그때그때 지어요. 가끔 틀린 말을 해도 너그럽게 봐 주세요.</li><li>쓴 글은 구글로 보내요. 연락처나 비밀번호만 빼고 편하게 이야기해요.</li><li>나눈 이야기는 짧게 적어 뒀다가 다음에 반갑게 꺼내요. 암호로 잠가 보관하고, 운영자 화면에는 나오지 않아요. 신고한 대화만 확인해요.</li></ul>
    <p class="rc-msg" role="alert">${msg}</p><div class="rc-acts"><small class="rc-more">시작하면 위 내용에 동의하는 거예요. <a href="/privacy.html" target="_blank" rel="noopener">자세히 보기</a></small><button type="button" data-c="close">다음에</button><button type="button" class="big" data-c="agree">좋아요, 이야기해요</button></div>`;
  $('.big').focus();
}
async function agree(b) {
  const me = S; b.disabled = true; playUI('click'); const r = await resAgree(); if (S !== me) return;
  if (r.status === 'ok') { seen.agreed = true; paint(); } else paintAgree('동의를 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
}
function paint() {
  $('.rc-main').innerHTML = `<div class="rc-help" hidden><b>도움받을 곳</b>${HELP.map(([n, t]) => `<span><strong>${n}</strong> ${t}</span>`).join('')}<small>언제든 전화할 수 있어요. 24시간 받아요.</small></div>
    <div class="rc-tips"></div><form><input type="text" maxlength="${MAX_Q}" autocomplete="off" placeholder="하고 싶은 말을 적어 보세요" aria-label="하고 싶은 말"><button class="big">보내기</button></form>
    <div class="rc-foot"><span class="rc-msg" role="status"></span><button type="button" data-c="memo">나에 대한 기억</button><button type="button" data-c="report" hidden>방금 대답 신고</button></div>`;
  help(false); sync(seen.off ? '지금은 대화를 쉬고 있어요.' : seen.left <= 0 ? OVER : ''); $('input').focus();
}
function sync(msg = '') {
  if (!$('form')) return; const left = seen.left, stop = S.busy || left <= 0;
  $('header i').textContent = seen.off ? '' : `오늘 ${left}마디 남음`; $('[data-c="memo"]').disabled = S.busy; $('input').disabled = !!seen.off; $('.rc-tips').innerHTML = ''; S.tips.forEach((t, i) => $('.rc-tips').append(Object.assign(document.createElement('button'), { type: 'button', textContent: t, disabled: stop }))); $('.rc-tips').querySelectorAll('button').forEach((b, i) => { b.dataset.tip = i; });
  $('.big').disabled = stop; $('.rc-msg').textContent = msg; const rep = $('[data-c="report"]'); rep.hidden = !S.last; rep.disabled = false; rep.textContent = '방금 대답 신고';
}
const help = (on) => { const h = $('.rc-help'); if (h) h.hidden = !on; };
const WHY = { key: '키가 맞지 않아요. .env.local을 확인해 주세요.', http_429: '구글 쪽 한도에 걸렸어요. 충전 잔액과 사용량을 확인해 주세요.', http_403: '키를 쓸 수 없어요. 구글 결제 설정을 확인해 주세요.', http_404: '이 모델을 찾을 수 없어요.' }; // 내 PC에서만 (진짜 서버는 까닭을 안 보냄)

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
    talked(S.id, r.memos); seen.left = r.left ?? seen.left; S.hist.push({ q: text, a: r.say }); S.last = r.practice ? null : { ticket: r.ticket, q: text, a: r.say }; if (r.tips?.length) S.tips = r.tips; help(r.serious);
    S.talk.say(r.say, r.move, undefined, r.serious ? 'sad' : r.mood); $('.rc-live').textContent = fill(r.say, callOf(S.id)); sync(seen.left <= 0 ? OVER : r.practice ? '연습용 대답이에요. 이 PC에 키를 넣으면 진짜로 대답해요.' : r.kept ? '이 이야기를 기억해 둘게요.' : ''); $('form input').focus(); return;
  }
  const line = r.status === 'fail' || r.status === 'bad' ? L.fail : ['ban', 'info', 'hard'].includes(r.status) ? L[r.status] : L.tired; help(r.status === 'hard'); S.talk.say(line, 'talk'); $('.rc-live').textContent = fill(line, callOf(S.id));
  if (r.status === 'agree') { seen.agreed = false; return paintAgree(); }
  if (r.status === 'daily') seen.left = 0;
  if (r.status === 'budget' || r.status === 'off') { offTill = Date.now() + REST; seen.left = 0; }
  sync(r.status === 'daily' ? OVER : r.status === 'no_session' ? '로그인이 풀렸어요. 다시 로그인해 주세요.' : r.status === 'fail' ? WHY[r.why] || '대답을 받지 못했어요. 남은 마디는 줄지 않았어요.' : ['budget', 'off'].includes(r.status) ? '지금은 대화를 쉬고 있어요.' : '');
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
