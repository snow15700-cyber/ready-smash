// 📱 휴대폰에서 사람 대결 자리를 눌렀을 때 (HANDOVER E-15, 사용자 확정 12/10)
//  처음 한 번은 '왜 PC에서만인지 + 휴대폰으로 할 수 있는 것' 창, 그다음부터는 짧은 알림(MOBILE_MSG)만
import { style } from './crash.js';
import { hud } from './hud.js';
import { MOBILE_MSG, QUIET_M } from './state.js';

const SEEN = 'smash-mobile-why';
export function mobileBlocked() {
  let seen = false;
  try { seen = localStorage.getItem(SEEN) === '1'; } catch { /* 못 읽으면 창을 보여 줌 */ }
  if (seen || document.getElementById('mobile-why')) { hud.toast(MOBILE_MSG, 2200); return; }
  try { localStorage.setItem(SEEN, '1'); } catch { /* 그만 */ }
  style();
  const d = document.createElement('div');
  d.id = 'mobile-why';
  d.className = 'sm-crash soft';
  d.innerHTML = `<div class="sm-card"><div class="em">🖱️</div><h2>사람 대결은 PC에서만 해요</h2>
<p style="text-align:left">탁구채는 <b>마우스를 휘두르는 속도·방향</b>으로 공을 쳐요. 손가락은 화면에 닿기 전 움직임을 알 수 없어서, 휴대폰으로는 PC와 공정하게 겨룰 수 없어요.</p>
${QUIET_M ? '<p><b>휴대폰으로 할 수 있는 것</b></p><ul><li>김제빵과 혼자 하기</li><li>경기 관전과 응원</li><li>낚시</li><li>09시 출근길</li></ul>' : '<p style="text-align:left;margin-top:8px;line-height:1.8">📱 휴대폰으로는<br>🍞 김제빵과 혼자 하기<br>👀 경기 관전 · 응원<br>🎣 낚시 · 🚗 09시 출근길</p>'}
<div class="sm-btns"><button class="sm-b">알겠어요</button></div></div>`;
  const close = () => d.remove();
  d.querySelector('button').onclick = close;
  d.addEventListener('pointerdown', (e) => { if (e.target === d) close(); }); // 바깥 눌러도 닫힘
  document.body.appendChild(d);
}
