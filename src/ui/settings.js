// 🖱️ 화면 돌리기 좌우·상하 반전 + 🖥️ 화면 화질 고사양/저사양 (docs/dev/plaza/basics.md 1장)
//  · 오른쪽 위 내 카드 ⚙️ 메뉴. 이 기기에 기억(src/camPrefs.js · src/plazaLook.js), 바로 적용
import { $, world } from './state.js';
import { playUI } from '../audio.js';
import { camInvert, setCamInvert } from '../camPrefs.js';
import { lite, setLiteStep } from '../plazaLook.js';
import { hud } from './hud.js';

for (const ax of ['x', 'y']) {
  const el = $('cam-inv-' + ax);
  if (!el) continue;
  el.checked = camInvert()[ax];
  el.addEventListener('change', () => { setCamInvert(ax, el.checked); playUI('click'); });
}

const hi = $('btn-qual-hi'), lo = $('btn-qual-lo'), stepEl = $('qual-step');
function syncQual() {
  if (!hi || !lo) return;
  const isLow = lite.step >= 4;
  hi.classList.toggle('on', !isLow);
  lo.classList.toggle('on', isLow);
  if (stepEl) stepEl.textContent = `${lite.step}단계`;
}
if (hi && lo) {
  syncQual();
  window.addEventListener('smash-lite-change', syncQual);
  $('btn-me-menu')?.addEventListener('click', syncQual);
  hi.addEventListener('click', () => {
    setLiteStep(0, world);
    playUI('click');
    hud.toast('🖥️ 고사양 모드로 바꿨어요 (0단계부터 시작)', 2200);
  });
  lo.addEventListener('click', () => {
    setLiteStep(4, world);
    playUI('click');
    hud.toast('⚡ 저사양 모드로 바꿨어요 (4단계 고정)', 2200);
  });
}
