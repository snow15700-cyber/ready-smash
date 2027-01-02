// 📱 휴대폰 김제빵 경기 왼쪽 위(나가기 아래): 치는 방법 두 가지를 바꿔 가며 쳐 보기 (docs/dev/pingpong-solo.md 2장). 하나로 정해지면 지운다
import { IS_MOBILE } from './state.js';
import { setTouchMode, touchMode } from '../touchHand.js';
import { playUI } from '../audio.js';

if (IS_MOBILE) {
  const b = document.createElement('button');
  b.id = 'touch-pick'; b.type = 'button';
  const draw = () => { b.innerHTML = [['down', '대면 치기'], ['swipe', '그으면 치기']].map(([k, n]) => `<span class="${touchMode() === k ? 'on' : ''}">${n}</span>`).join(''); b.setAttribute('aria-label', `치는 방법 바꾸기, 지금 ${touchMode() === 'down' ? '대면 치기' : '그으면 치기'}`); };
  b.addEventListener('click', () => { playUI('click'); setTouchMode(touchMode() === 'down' ? 'swipe' : 'down'); draw(); });
  draw();
  document.getElementById('hud').append(b);
}
