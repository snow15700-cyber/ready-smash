// 📜 광장 채팅 기록 창 (plaza/basics.md 2-2, 사용자 확정 12/4)
// - 광장 왼쪽 아래 반투명, 항상 열려 있음. 내가 들어온 때부터 한 줄씩 쌓임(서버 저장·불러오기 없음 → 서버 부담 0)
// - 채팅 + 시스템 소식(들어옴·나감 · 경기 결과 · 월척 · 09시 클리어·신기록). 감정표현은 안 적음
// - 휴대폰에선 안 보임. 낚시 중에도 왼쪽 아래에 그대로 보임(예전 낚시 화면 옆 채팅 줄을 대신함)
import { $, IS_MOBILE, esc } from './state.js';

const KEEP = 40; // 이만큼만 들고 있음 (창에는 최근 몇 줄, 위로 굴리면 더)
const lines = [];
let el = null, raf = 0;

function box() {
  if (el || IS_MOBILE) return el;
  el = document.createElement('div');
  el.id = 'pz-log';
  el.className = 'pz-log';
  el.setAttribute('data-emoji', '');
  $('lobby')?.appendChild(el);
  return el;
}
function draw() {
  raf = 0;
  if (!box()) return;
  const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24; // 위로 굴려 보는 중이면 그 자리 그대로
  el.innerHTML = lines.map((l) => (l.nick != null ? `<div><b>${esc(l.nick)}</b>${esc(l.text)}</div>` : `<div class="news">${esc(l.text)}</div>`)).join('');
  el.classList.toggle('empty', !lines.length);
  if (atEnd) el.scrollTop = el.scrollHeight;
}
function push(l) {
  if (IS_MOBILE) return;
  lines.push(l);
  while (lines.length > KEEP) lines.shift();
  if (!raf) raf = requestAnimationFrame(draw); // 한 프레임에 여러 줄이 와도 한 번만 그림
}
// 누가 한 말 (머리 위 말풍선과 같은 글자)
export const logSay = (nick, text) => push({ nick: String(nick || '플레이어'), text: String(text) });
// 시스템 소식 (같은 글이 5초 안에 또 오면 한 번만)
export function logNews(text) {
  const last = lines[lines.length - 1], now = performance.now();
  if (last && last.nick == null && last.text === text && now - last.t < 5000) return;
  push({ nick: null, text: String(text), t: now });
}
export const logDebug = () => lines.map((l) => (l.nick != null ? `${l.nick}: ${l.text}` : l.text));
if (!IS_MOBILE) { box(); el?.classList.add('empty'); }
