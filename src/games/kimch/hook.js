// 🍞 김제빵 챌린지를 main.js·plaza.js에 꽂는 자리 (가벼운 파일). 챌린지 코드(run.js)는 김제빵 탁구대를 처음 누를 때 받는다
import { hud } from '../../ui/hud.js';
export const kc = { look: () => null, frame: null, before: null, cam: null }; // run.js가 채움
let mod = null;
export async function openKim(host, learn = false) { // learn = 고르는 창에서 안 멈추고 수업 1로
  try { (mod ||= await import('./run.js')).openMenu(host, learn ? 'L1' : null, learn); } catch (e) { console.warn('[kimch]', e); hud.toast('불러오지 못했어요. 잠시 뒤 다시 눌러 주세요', 2600); }
}
