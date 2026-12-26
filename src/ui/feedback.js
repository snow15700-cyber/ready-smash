// 📮 건의·버그 제보 창 (docs/dev/feedback.md, 서버 SQL 166) — 메뉴 '건의·버그 제보'(quietHud.js)나 Ctrl+K를 누를 때 불러온다
//  · 로그인한 사람만 보냄(손님은 로그인 안내) · 보낸 글은 관리자 화면 '건의·버그' 탭으로
//  · 버그일 때만, 본인이 켜 둔 경우 기기 정보와 최근 오류(ui/crash.js가 모아 둔 'smash-errs')를 같이 보냄
//  · 쓰다가 닫거나 보내기에 실패해도 글은 이 페이지를 닫을 때까지 남음
import { account, sendFeedback } from '../account.js';
import { playUI } from '../audio.js';
import { IS_TEST } from '../net.js';
import { setKeyGuard } from './keyGuard.js';
import { $, QUIET_M } from './state.js';

const MAX = 500;
const KINDS = [
  ['bug', '버그', '어디서 무엇을 하다가 어떻게 됐는지 적어 주세요.\n예: 광장에서 낚시하러 갔는데 화면이 멈췄어요.'],
  ['idea', '건의', '있으면 좋겠는 것, 바꿨으면 하는 것을 적어 주세요.'],
  ['etc', '기타', '하고 싶은 말을 적어 주세요.'],
];
const MSG = {
  already: '같은 글을 오늘 이미 보냈어요.',
  too_many: '하루에 10개까지 보낼 수 있어요. 내일 다시 보내 주세요.',
  bad: '글은 2자에서 500자까지 쓸 수 있어요.',
  no_session: '로그인이 풀렸어요. 다시 로그인한 뒤 보내 주세요.',
  guest: '로그인하면 보낼 수 있어요.',
  error: '보내지 못했어요. 쓴 글은 그대로 있으니 잠시 뒤 다시 눌러 주세요.',
};
const draft = { kind: 'bug', text: '', info: true };
let box = null, busy = false, place = '';

function collect() {
  let errors = [];
  try {
    const from = Date.now() - 3 * 86400000; // 사흘 안의 것만, 5개까지
    errors = JSON.parse(localStorage.getItem('smash-errs') || '[]').filter((e) => Date.parse(e?.t) > from).slice(-5)
      .map((e) => ({ t: e.t, kind: e.kind, msg: String(e.msg || '').slice(0, 200), stack: String(e.stack || '').slice(0, 400) }));
  } catch { /* 오류 기록이 없거나 깨짐 */ }
  return { ua: navigator.userAgent.slice(0, 300), screen: `${innerWidth}×${innerHeight}`, place, ver: IS_TEST ? 'test' : 'main', errors };
}

export function closeFeedback() {
  box?.remove();
  box = null;
  setKeyGuard(null);
}

const X = QUIET_M ? '<button type="button" class="mw-x" data-f="close" aria-label="닫기"></button>' : '';
function paintForm(msg = '') {
  const k = KINDS.find((x) => x[0] === draft.kind);
  box.innerHTML = `<div class="howto" role="dialog" aria-modal="true" aria-label="건의·버그 제보">${X}
    <b class="howto-title">건의·버그 제보</b>
    ${account.loggedIn ? `<div class="tu-tabs">${KINDS.map(([id, t]) => `<button type="button" data-kind="${id}" class="${id === draft.kind ? 'on' : ''}" aria-pressed="${id === draft.kind}">${t}</button>`).join('')}</div>
    <textarea class="fbk-text" maxlength="${MAX}" rows="6" aria-label="내용"></textarea>
    <p class="fbk-n"></p>
    <label class="fbk-info${draft.kind === 'bug' ? '' : ' hidden'}"><input type="checkbox"${draft.info ? ' checked' : ''}><span>기기 정보와 최근 오류 같이 보내기<small>브라우저 종류, 화면 크기, 최근 오류 기록이에요. 운영자만 볼 수 있어요.</small></span></label>
    <p class="fbk-msg" role="alert"></p>
    <div class="fbk-acts">${QUIET_M ? '' : '<button type="button" data-f="close">닫기</button>'}<button type="button" class="big" data-f="send">보내기</button></div>`
    : `<p class="fbk-note">로그인하면 건의나 버그 제보를 보낼 수 있어요.</p>
    <div class="fbk-acts">${QUIET_M ? '' : '<button type="button" data-f="close">닫기</button>'}<button type="button" class="big" data-f="login">로그인하기</button></div>`}
  </div>`;
  const ta = box.querySelector('textarea');
  if (!ta) return;
  ta.placeholder = k[2];
  ta.value = draft.text;
  box.querySelector('.fbk-msg').textContent = msg;
  sync();
}
function sync() {
  const n = draft.text.trim().length;
  box.querySelector('.fbk-n').textContent = `${draft.text.length} / ${MAX}`;
  const b = box.querySelector('[data-f="send"]');
  b.disabled = busy || n < 2;
  b.textContent = busy ? '보내는 중' : '보내기';
}
function paintDone() {
  box.innerHTML = `<div class="howto" role="dialog" aria-modal="true" aria-label="건의·버그 제보">${X}
    <b class="howto-title">잘 받았어요</b>
    <p class="fbk-note" role="status">알려 주셔서 고마워요. 운영자가 직접 읽어 볼게요.<br>답장은 따로 가지 않아요.</p>
    <div class="fbk-acts"><button type="button" class="big" data-f="close">닫기</button></div></div>`;
  box.querySelector('.big').focus();
}

async function send() {
  if (busy || draft.text.trim().length < 2) return;
  const me = box;
  busy = true;
  box.querySelector('.fbk-msg').textContent = '';
  box.querySelector('textarea').readOnly = true;
  sync();
  const r = await sendFeedback(draft.kind, draft.text, draft.kind === 'bug' && draft.info ? collect() : null);
  busy = false;
  if (r.status === 'ok') draft.text = '';
  if (box !== me) { if (box?.querySelector('textarea')) paintForm(); return; } // 보내는 동안 닫았거나 다시 열었음
  if (r.status === 'ok') { playUI('click'); paintDone(); } else paintForm(MSG[r.status] || MSG.error);
}

export function openFeedback(where = '') {
  closeFeedback();
  place = where;
  box = document.createElement('div');
  box.id = 'fbk';
  box.className = 'howto-pop gx';
  document.body.appendChild(box);
  setKeyGuard((e) => { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); closeFeedback(); } }); // 열린 동안 글쇠는 이 창에서만
  paintForm();
  box.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 걷기로 안 넘어가게
  box.addEventListener('input', (e) => {
    if (e.target.matches('textarea')) { draft.text = e.target.value; box.querySelector('.fbk-msg').textContent = ''; sync(); }
    else if (e.target.matches('.fbk-info input')) draft.info = e.target.checked;
  });
  box.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (e.target === box) { if (!draft.text.trim()) closeFeedback(); return; } // 바깥을 누르면 닫기 (쓰던 글이 있으면 그대로)
    if (!b || busy && b.dataset.f !== 'close') return;
    if (b.dataset.kind) { playUI('click'); draft.kind = b.dataset.kind; paintForm(); if (!QUIET_M) box.querySelector('textarea').focus(); }
    else if (b.dataset.f === 'send') send();
    else if (b.dataset.f === 'close') { playUI('click'); closeFeedback(); }
    else if (b.dataset.f === 'login') { closeFeedback(); $('btn-logout').click(); } // 손님의 '로그인하기' = 메뉴와 같은 단추
  });
  if (!QUIET_M) box.querySelector('textarea, .big')?.focus(); // 휴대폰은 키보드가 바로 올라오지 않게
}
