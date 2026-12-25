// 광장 → 가챠샵 (plaza.md 7장 ⓒ, 12/25 사용자 확정 '문으로 들어가기'): 뽑으면 카메라가 뽑기방 열린 문으로 걸어 들어가며 어두워짐 → 가챠샵 화면(src/gachaShop.js)
// 동전·손잡이·캡슐은 가챠샵 안에서 함. 광장 쪽(ui/plaza.js)은 gachaIntro(광장이 보일 때만 부름) · gachaFrame(매 프레임) · gachaFocus(창 카메라)만 씀
import { playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { SHOP_D } from '../campusShops.js';
import { toWorld } from '../campusLayout.js';
import { dressTabNow } from './dress.js';
import { curScreen } from './screen.js';

const GA = { walk: 0.25, dark: 0.75, end: 1.15 }; // 시간표 (초): 문 앞에 섬 → 걸어 들어감 → 어두워짐 → 끝
const DOOR = [-1.55, SHOP_D / 2]; // 뽑기방 문 (가게 안쪽 좌표 x, z — campusShops.js gachaShop의 doorX)
let gm = null; // { t0, resolve, dark }
const toP = (p) => { const [x, z] = toWorld(PLAZA.gacha.shop, p[0], p[2]); return [x, p[1], z]; };
// 연출 중이면 카메라 자리 {pos, look}, 아니면 null (창 카메라 windowFrame이 먼저 씀)
export function gachaFocus(now) {
  if (!gm) return null;
  const k = Math.min(1, Math.max(0, (now - gm.t0 - GA.walk) / (GA.end - GA.walk)));
  return { pos: toP([DOOR[0] + 0.25 * (1 - k), 1.75, DOOR[1] + 4.2 - 3.3 * k * k]), look: toP([DOOR[0], 1.6, DOOR[1] - 2]), rate: 9 };
}
export function gachaFrame(now) {
  if (!gm) return;
  const t = now - gm.t0;
  if (t > GA.dark && !gm.dark) { gm.dark = true; shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: (GA.end - GA.dark) * 1000 - 30, easing: 'ease-in', fill: 'forwards' }); }
  if (t > GA.end) endGachaIntro();
}
const shade = Object.assign(document.createElement('div'), { className: 'pz-flash' });
shade.style.background = '#1b1626'; // 가챠샵 안 어둠과 같은 색
document.body.appendChild(shade);
function endGachaIntro() {
  if (!gm) return;
  const { resolve, dark } = gm;
  gm = null;
  resolve();
  // 가챠샵 화면이 뜬 뒤 걷음 (느린 PC에서 어두워질 틈도 없이 끝났으면 그냥 넘어감)
  shade.getAnimations().forEach((a) => a.cancel());
  if (dark) shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 120, easing: 'ease-out', fill: 'backwards' });
}
export function gachaIntro() {
  if (gm || curScreen !== 'dress' || dressTabNow() !== 'gacha') return null;
  document.body.classList.add('pz-gacha'); // 꾸미기 창을 숨김 (뽑기를 마치고 나가면 dress.js가 되돌림)
  playUI('tap');
  return new Promise((resolve) => {
    gm = { t0: performance.now() / 1000, resolve };
    setTimeout(() => { if (gm?.resolve === resolve) endGachaIntro(); }, 3500); // 화면이 멈춰 있어도(다른 탭 등) 가챠샵은 열리게
  });
}
