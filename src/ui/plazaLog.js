// 📜 광장 채팅 기록 창 (plaza/basics.md 2-2, 사용자 확정 12/4)
// - 광장 왼쪽 아래 반투명, 항상 열려 있음. 내가 들어온 때부터 한 줄씩 쌓임(서버 저장·불러오기 없음 → 서버 부담 0)
// - 채팅 + 시스템 소식(들어옴·나감 · 경기 결과 · 월척 · 09시 클리어·신기록). 감정표현은 안 적음
// - 창 아래 [접기/펴기] 단추(사용자 12/4): 접으면 기록은 아예 안 보이고 단추만(접은 뒤 새 줄 수), 이 PC에 기억
// - 휴대폰에선 안 보임. 낚시 중에도 왼쪽 아래에 그대로 보임(예전 낚시 화면 옆 채팅 줄을 대신함)
import { store } from '../account.js';
import { $, IS_MOBILE, esc } from './state.js';
import { noIcon } from './nearPin.js';
import { QUIET } from '../quietTag.js';

const news = (t) => (QUIET() ? noIcon(t).replace(/\s*🌟$/u, '') : t); // 🌙 조용한 화면: 소식 줄 앞뒤 그림 글자 없이

const KEEP = 40; // 이만큼만 들고 있음 (창에는 최근 몇 줄, 위로 굴리면 더)
const FOLD_KEY = 'pingpong_chatlog_fold';
const lines = [];
let wrap = null, el = null, btn = null, raf = 0, folded = store.get(FOLD_KEY) === '1', unread = 0;

function box() {
  if (wrap || IS_MOBILE) return wrap;
  wrap = document.createElement('div');
  wrap.id = 'pz-log-wrap';
  wrap.className = 'pz-log-wrap';
  wrap.innerHTML = '<div id="pz-log" class="pz-log" data-emoji></div><button type="button" class="pz-log-fold"></button>';
  el = wrap.firstChild; btn = wrap.lastChild;
  btn.addEventListener('click', (e) => { e.stopPropagation(); setFold(!folded); });
  $('lobby')?.appendChild(wrap);
  return wrap;
}
function setFold(f) {
  folded = f; unread = 0;
  store.set(FOLD_KEY, f ? '1' : null);
  draw();
  if (!f) el.scrollTop = el.scrollHeight;
}
function draw() {
  raf = 0;
  if (!box()) return;
  wrap.classList.toggle('empty', !lines.length);
  wrap.classList.toggle('folded', folded);
  btn.textContent = QUIET() ? (folded ? `채팅 펴기${unread ? ` · 새 글 ${unread}` : ''}` : '접기') : folded ? `💬 채팅 펴기 ▴${unread ? ` · 새 글 ${unread}` : ''}` : '접기 ▾';
  if (folded) return;
  const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24; // 위로 굴려 보는 중이면 그 자리 그대로
  el.innerHTML = lines.map((l) => (l.nick != null ? `<div><b>${esc(l.nick)}${l.g ? '<em class="g-chip">손님</em>' : ''}</b>${esc(l.text)}</div>` : `<div class="news">${esc(news(l.text))}</div>`)).join('');
  if (atEnd) el.scrollTop = el.scrollHeight;
}
function push(l) {
  if (IS_MOBILE) return;
  lines.push(l);
  if (folded) unread = Math.min(99, unread + 1);
  while (lines.length > KEEP) lines.shift();
  if (!raf) raf = requestAnimationFrame(draw); // 한 프레임에 여러 줄이 와도 한 번만 그림
}
// 누가 한 말 (머리 위 말풍선과 같은 글자)
export const logSay = (nick, text, guest = false) => push({ nick: String(nick || '플레이어'), text: String(text), g: !!guest });
// 시스템 소식 (같은 글이 5초 안에 또 오면 한 번만)
export function logNews(text) {
  const last = lines[lines.length - 1], now = performance.now();
  if (last && last.nick == null && last.text === text && now - last.t < 5000) return;
  push({ nick: null, text: String(text), t: now });
}
export const logDebug = () => lines.map((l) => (l.nick != null ? `${l.nick}: ${l.text}` : l.text));
if (!IS_MOBILE) draw();
