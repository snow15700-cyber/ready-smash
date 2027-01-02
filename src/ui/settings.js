// 🖱️ 화면 돌리기 좌우·상하 반전 + 🖥️ 화면 화질 5단계 (docs/dev/plaza/basics.md 1장)
//  · 오른쪽 위 내 카드 ⚙️ 메뉴. 이 기기에 기억(src/camPrefs.js · src/plazaLook.js), 바로 적용
import { $, world } from './state.js';
import { playUI } from '../audio.js';
import { camInvert, setCamInvert } from '../camPrefs.js';
import { QUAL, QUAL_DEF, lite, pickQual, qualPicked } from '../plazaLook.js';
import { homeStep, onHomeStep } from '../games/home/homeLite.js';
import { hud } from './hud.js';

for (const ax of ['x', 'y']) {
  const el = $('cam-inv-' + ax);
  if (!el) continue;
  el.checked = camInvert()[ax];
  el.addEventListener('change', () => { setCamInvert(ax, el.checked); playUI('click'); });
}

// 🖥️ 화질 5단계 (12/27 사용자 확정, 이름·규칙은 plazaLook.js QUAL): 고르기 전엔 느리면 저절로 낮추고, 고르면 그대로 지킴
const box = $('qual-btns'), note = $('qual-step');
const nowStep = () => (document.body.classList.contains('home-on') ? homeStep() : lite.step); // 내 집·마을은 자기 단계가 더 낮을 수 있음
function syncQual() {
  const n = nowStep();
  [...box.children].forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', String(i === n)); });
  note.textContent = qualPicked() ? '' : n > QUAL_DEF ? '느려서 저절로 낮췄어요' : '느리면 저절로 낮춰요';
}
if (box) {
  box.innerHTML = QUAL.map((t) => `<button type="button" class="small">${t}</button>`).join('');
  box.addEventListener('click', (e) => {
    const i = [...box.children].indexOf(e.target.closest('button'));
    if (i < 0) return;
    pickQual(i, world);
    playUI('click');
    hud.toast(`화질을 '${QUAL[i]}'${/[상중]$/.test(QUAL[i]) ? '으' : ''}로 바꿨어요`, 2000);
  });
  addEventListener('smash-lite-change', syncQual);
  onHomeStep(syncQual);
  $('btn-me-menu')?.addEventListener('click', syncQual);
  addEventListener('hud:settings', syncQual); // 🌙 조용한 HUD에서 설정을 열 때
  syncQual();
}
