// 📢 공지 띠 (HANDOVER A-06, supabase/96_notice_shop_switch.sql — 관리자가 쓴 한 줄)
//  들어올 때 + 5분마다 pingpong_notice()를 불러, 공지가 있으면 화면 맨 위에 얇은 띠(info 파랑 · warn 주황). 손님도.
//  ✕로 닫으면 같은 글(종류+내용)은 이 기기에서 다시 안 뜸(smash-notice-hidden). 글이 바뀌면 다시 뜸.
//  띠 높이만큼 --notice-h를 올려 --sa-t(노치 피하기)에 더함 → 광장·경기 화면 위쪽 버튼이 띠에 안 가려짐.
//  같이 받은 shop_closed는 account.shopClosed에 기억(🚨 상점 닫기 — 뽑기 연출 건너뛰기용).
import { account, getNotice, store } from '../account.js';
import { watchIcons } from '../emojiIcons.js';
import { QUIET } from '../quietTag.js';
import { xmasEndNotice } from '../xmas/ending.js';

const EVERY = 5 * 60 * 1000;
const HIDE_KEY = 'smash-notice-hidden', HIDE_XMAS = 'smash-notice-xmas'; // 관리자 공지 · 🎄 곧 끝나요(관리자 공지가 없을 때만)
const CSS = `
.sm-notice{position:fixed;left:0;right:0;top:0;z-index:99990;display:flex;align-items:center;justify-content:center;gap:8px;
  padding:calc(5px + env(safe-area-inset-top, 0px)) 44px 5px;min-height:28px;box-sizing:border-box;
  font:600 13px/1.35 var(--font-ui, sans-serif);color:#fff;text-align:center;pointer-events:none;
  background:rgba(31,78,156,.94);border-bottom:1px solid rgba(255,255,255,.28);box-shadow:0 2px 10px rgba(0,0,0,.18);
  transform:translateY(-100%);transition:transform .25s ease}
.sm-notice.show{transform:none}
.sm-notice.warn{background:rgba(232,120,20,.95)}
html.has-notice:not(.quiet-m) .screen:not(.lobby),html.has-notice .screen:not(.lobby, #dress, #rank),html.has-notice:not(.quiet-m) .howto-pop,html.has-notice .howto-pop:not(.xn-pop){padding-top:calc(max(16px, env(safe-area-inset-top, 0px)) + var(--notice-h, 0px)) !important}
.sm-notice .t{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:keep-all;overflow-wrap:anywhere}
.sm-notice .x{all:unset;pointer-events:auto;position:absolute;right:6px;bottom:1px;width:30px;height:26px;border-radius:8px;
  display:flex;align-items:center;justify-content:center;color:#fff;font:700 15px/1 var(--font-ui, sans-serif);cursor:pointer;opacity:.85}
.sm-notice .x:hover{background:rgba(255,255,255,.18);opacity:1}
`;
let el = null, cur = null, timer = 0, lastAsk = 0;

const keyOf = (n) => `${n.level}|${n.text}`;
const hidden = (n) => store.get(n.key || HIDE_KEY) === keyOf(n);

function setH(px) {
  document.documentElement.style.setProperty('--notice-h', `${px}px`);
  document.documentElement.classList.toggle('has-notice', px > 0); // 가운데 창(.screen)도 띠 아래로
}

function render(n) {
  if (!document.getElementById('sm-notice-css')) {
    const s = document.createElement('style');
    s.id = 'sm-notice-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  if (!el) {
    el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="t"></span><button class="x" type="button" aria-label="공지 닫기" title="닫기">✕</button>';
    el.querySelector('.x').addEventListener('click', close);
    document.body.appendChild(el);
    watchIcons(el);
  }
  el.className = `sm-notice ${n.level === 'warn' ? 'warn' : 'info'}`;
  el.querySelector('.t').textContent = QUIET() ? n.text : `${n.level === 'warn' ? '⚠️' : '📢'} ${n.text}`;
  requestAnimationFrame(() => {
    if (!el) return;
    el.classList.add('show');
    setH(el.offsetHeight - (parseFloat(getComputedStyle(el).paddingTop) - 5)); // 노치 부분은 --sa-t에 이미 들어 있음
  });
}
function remove() {
  setH(0);
  const e = el;
  el = null;
  if (!e) return;
  e.classList.remove('show');
  setTimeout(() => e.remove(), 300);
}
function close() {
  if (cur) store.set(cur.key || HIDE_KEY, keyOf(cur));
  remove();
}
function apply(n) {
  const ok = n && typeof n.text === 'string' && n.text.trim() && !(n.until && Date.parse(n.until) <= Date.now());
  cur = ok ? { text: n.text.trim().slice(0, 120), level: n.level === 'warn' ? 'warn' : 'info', until: n.until || null } : null;
  if (!cur || hidden(cur)) { const x = xmasEndNotice(); cur = x && { ...x, key: HIDE_XMAS }; }
  if (!cur || hidden(cur)) { remove(); return; }
  render(cur);
}

async function ask() {
  lastAsk = Date.now();
  const r = await getNotice();
  if (r?.status !== 'ok') { if (!cur) apply(null); return; } // 서버가 안 되면 지금 띠는 그대로
  account.shopClosed = !!r.shop_closed;
  apply(r.notice);
}
function schedule() {
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden) ask(); }, EVERY);
}
// 탭을 오래 숨겼다 돌아오면 바로 한 번
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastAsk >= EVERY) { ask(); schedule(); } });
// 정해 둔 시간(until)이 지나면 다음 확인 전에도 띠 내리기
setInterval(() => { if (cur?.until && Date.parse(cur.until) <= Date.now()) { cur = null; remove(); } }, 30 * 1000);

ask();
schedule();

// 시험용: __smash.notice.show({ text, level }) · .ask() · .reset()(닫은 기억 지우기)
export const noticeDebug = {
  ask,
  show: (n) => apply(n),
  reset: () => store.set(HIDE_KEY, null),
  get current() { return cur; },
  get shown() { return !!el; },
};
