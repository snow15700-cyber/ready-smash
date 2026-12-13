// 🖱️ 화면 돌리기 좌우·상하 반전 (docs/dev/plaza/basics.md 1장, 12/12 사용자 요청)
//  · 오른쪽 위 내 카드 ⚙️ 메뉴 안 켜기·끄기 2개. 이 기기에 기억(src/camPrefs.js), 바로 적용
import { $ } from './state.js';
import { playUI } from '../audio.js';
import { camInvert, setCamInvert } from '../camPrefs.js';

for (const ax of ['x', 'y']) {
  const el = $('cam-inv-' + ax);
  if (!el) continue;
  el.checked = camInvert()[ax];
  el.addEventListener('change', () => { setCamInvert(ax, el.checked); playUI('click'); });
}
