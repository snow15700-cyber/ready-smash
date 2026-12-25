// 📡 인터넷 끊김 안내 (docs/public-launch/HANDOVER.md P-08, 사용자 확정 12/10)
//  브라우저가 'offline'을 알리면 1.5초 기다렸다가(잠깐 끊김은 무시) 아래 가운데에 계속 떠 있는 알림.
//  다시 'online'이 되면 '✅ 다시 연결됐어요'를 3초 보여 주고 사라짐.
//  와이파이는 붙어 있는데 서버만 안 될 때는 여기서 못 알아챔(E-11 몫).
import { plain, style } from './crash.js';

const CSS = `
.sm-net{bottom:calc(22px + var(--sa-b, 0px));z-index:99999}
.sm-net.off{border-color:rgba(255,170,80,.85)}
.sm-net.on{border-color:rgba(120,220,140,.85);padding-right:16px}
.sm-net .spin{flex:none;width:14px;height:14px;margin-right:8px;box-sizing:border-box;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:sm-spin .9s linear infinite}
@keyframes sm-spin{to{transform:rotate(360deg)}}
`;
let el = null, waitT = 0, hideT = 0, shown = false;

function show(kind, text) {
  style();
  if (!document.getElementById('sm-net-css')) {
    const s = document.createElement('style');
    s.id = 'sm-net-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  clearTimeout(hideT);
  if (!el) {
    el = document.createElement('div');
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.className = `sm-pill sm-net ${kind}`;
  el.innerHTML = '<span></span>' + (kind === 'off' ? '<span class="spin" aria-hidden="true"></span>' : '');
  el.firstChild.textContent = plain(text);
  requestAnimationFrame(() => el?.classList.add('show'));
}
function hide() {
  const e = el;
  el = null;
  if (!e) return;
  e.classList.remove('show');
  setTimeout(() => e.remove(), 300);
}
function goOff() {
  clearTimeout(waitT);
  waitT = setTimeout(() => {
    if (navigator.onLine) return;
    shown = true;
    show('off', '📡 인터넷이 끊겼어요 · 다시 연결되면 이어서 할 수 있어요');
  }, 1500);
}
function goOn() {
  clearTimeout(waitT);
  if (!shown) return;
  shown = false;
  show('on', '✅ 다시 연결됐어요');
  hideT = setTimeout(hide, 3000);
}
addEventListener('offline', goOff);
addEventListener('online', goOn);
if (navigator.onLine === false) goOff();

export const offlineDebug = { off: goOff, on: goOn, get shown() { return shown; } };
