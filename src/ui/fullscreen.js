// ⛶ 전체화면 단추 + 안내 (docs/dev/plaza.md 10-3 ②, 사용자 확정 12/1)
//  · 광장 왼쪽 위 알약 줄(🔊 옆) 단추: 누르면 전체화면(F11과 같음), 다시 누르면 원래대로. 아이폰처럼 전체화면이 안 되는 브라우저는 단추 숨김
//  · 광장에 들어왔을 때 전체화면이 아니면 '⛶ 단추나 F11로 전체화면' 알림 — 하루 한 번(이 기기), 다른 창(치는 방법·업데이트 등)이 닫힌 뒤
//  · 설치한 앱 창(주소창 없음)에서는 알림 안 띄움
import { hud } from './hud.js';
import { $, IS_MOBILE } from './state.js';
import { playUI } from '../audio.js';
import { registerAddon } from './plazaAddons.js';

const btn = $('pz-full');
const d = document;
const can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled);
const fsEl = () => d.fullscreenElement || d.webkitFullscreenElement;
// F11로 켠 브라우저 전체화면은 fullscreenElement가 없어서 화면 크기로도 봄
const isFull = () => !!fsEl() || matchMedia('(display-mode: fullscreen)').matches || (innerHeight >= screen.height - 2 && innerWidth >= screen.width - 2);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const IC_IN = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
const IC_OUT = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>';
function paint() {
  if (!btn) return;
  const on = !!fsEl();
  btn.innerHTML = on ? IC_OUT : IC_IN;
  btn.title = on ? '전체화면 끄기' : '전체화면 (F11과 같아요)';
  btn.setAttribute('aria-label', btn.title);
}
async function toggle() {
  try {
    if (fsEl()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const el = d.documentElement; await (el.requestFullscreen || el.webkitRequestFullscreen).call(el); }
  } catch { hud.toast(IS_MOBILE ? '이 브라우저는 전체화면이 안 돼요' : 'F11을 눌러 전체화면으로 바꿔 보세요', 2400); }
}
if (btn) {
  if (!can) btn.classList.add('hidden');
  btn.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 걷기로 안 넘어가게
  btn.addEventListener('click', (e) => { e.stopPropagation(); playUI('click'); toggle(); btn.blur(); });
  d.addEventListener('fullscreenchange', paint);
  d.addEventListener('webkitfullscreenchange', paint);
  paint();
}

// 하루 한 번 안내 (한국 날짜)
const TIP = 'smash-full-tip';
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
let tipDone = false, seenAt = 0;
try { tipDone = localStorage.getItem(TIP) === today(); } catch {}
function frame() {
  if (tipDone) return;
  if (isFull() || standalone()) { tipDone = true; return; } // 이미 크게 하고 있으면 오늘은 안 띄움(저장은 안 함)
  if (d.querySelector('.howto-pop:not(.hidden)')) { seenAt = 0; return; } // 다른 창이 다 닫힌 뒤
  const now = performance.now();
  if (!seenAt) seenAt = now;
  if (now - seenAt < 2500) return; // 광장이 보이고 조금 뒤
  tipDone = true;
  try { localStorage.setItem(TIP, today()); } catch {}
  if (can) hud.toast(IS_MOBILE ? (document.documentElement.classList.contains('quiet-m') ? '메뉴의 전체화면으로 더 크게 즐겨요!' : '⛶ 왼쪽 위 전체화면 단추로 더 크게 즐겨요!') : '⛶ F11을 누르거나 메뉴의 전체화면으로 더 크게 즐겨요!', 4200);
  else if (!IS_MOBILE) hud.toast('F11을 누르면 전체화면으로 더 크게 즐길 수 있어요!', 4200);
}
registerAddon({ id: 'fullTip', order: 60, frame });

export const fullscreenDebug = { toggle, isFull, reset() { tipDone = false; seenAt = 0; try { localStorage.removeItem(TIP); } catch {} } };
