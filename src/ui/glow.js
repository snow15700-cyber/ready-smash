// ✨ 은은하게 깜빡이기 (사용자 요청 12/8, docs/dev/design.md 7장)
//  · 하루 첫 광장 입장: ⚡ 빠른 매치 판 · ❓ 튜토리얼 · 📢 업데이트 버튼이 은은하게 깜빡임
//  · 광장 사람이 늘어날 때마다: ⚡ 빠른 매치 판만 다시
//  · 아무 데나 한 번 클릭(톡)하면 모두 원래대로 (안내 창 안의 클릭은 빼고)
// 가볍게: 버튼 뒤 ::after 빛 테두리의 opacity만 움직임(그리기 다시 안 함, GPU 합성) · 매 프레임 하는 일은 숫자 하나 비교
import { registerAddon, plazaApi } from './plazaAddons.js';
import { QM_ON } from './quickMatch.js';
import { curScreen } from './screen.js';
import { $ } from './state.js';

const DAY_KEY = 'smash-glow-day';
const css = document.createElement('style');
css.textContent = `
.pz-glow:not(#qm), #qm.pz-glow .qm-board { position: relative; }
.pz-glow:not(#qm)::after, #qm.pz-glow .qm-board::after { content: ''; position: absolute; inset: -2px; border-radius: inherit; pointer-events: none;
  box-shadow: 0 0 0 2px rgba(255, 214, 120, .75), 0 0 16px 3px rgba(255, 196, 90, .55); opacity: 0; animation: pz-glow 2.4s ease-in-out infinite; }
@keyframes pz-glow { 0%, 100% { opacity: 0; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .pz-glow:not(#qm)::after, #qm.pz-glow .qm-board::after { animation: none; opacity: .7; } }`;
document.head.appendChild(css);

const today = () => new Date().toLocaleDateString('sv'); // 내 PC 날짜 (YYYY-MM-DD)
const els = () => [QM_ON && $('qm'), $('btn-howto'), $('btn-updates')].filter(Boolean);
let started = 0, lastN = -1, connAt = 0;

function glow(list) { for (const el of list) el.classList.add('pz-glow'); }
function stop(e) {
  if (e.target.closest?.('.howto-pop')) return; // 저절로 뜬 업데이트·튜토리얼 창을 닫는 클릭은 빼고
  for (const el of document.querySelectorAll('.pz-glow')) el.classList.remove('pz-glow');
}
document.addEventListener('pointerdown', stop, true);

registerAddon({
  id: 'glow',
  frame() {
    if (curScreen !== 'lobby' || $('lobby').classList.contains('hidden')) return; // 로그인 창이 떠 있는 동안은 아직
    const now = performance.now();
    if (!started) {
      if (document.querySelector('#lobby .howto-pop:not(.hidden)')) return; // 업데이트·튜토리얼 창이 저절로 떠 있으면 닫은 뒤에 (닫는 클릭에 바로 꺼지지 않게)
      started = now;
      let seen = null;
      try { seen = localStorage.getItem(DAY_KEY); localStorage.setItem(DAY_KEY, today()); } catch { /* 저장 못 하면 매번 */ }
      if (seen !== today()) glow(els());
    }
    if (!QM_ON) return;
    if (!plazaApi.connected?.()) { connAt = 0; lastN = -1; return; }
    connAt ||= now;
    const n = plazaApi.people?.().size ?? 0;
    // 광장에 연결되고 명단을 받는 4초 동안은 '늘어남'으로 치지 않음 (원래 있던 사람)
    if (lastN >= 0 && n > lastN && now - connAt > 4000) glow([$('qm')]);
    lastN = n;
  },
});
