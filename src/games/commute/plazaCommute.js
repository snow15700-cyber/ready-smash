// 🚗 광장 주차장 → '09시까지 출근하세요' (docs/dev/commute.md 3장, 사용자 확정 11/29)
// 2층 주차 빌딩(src/games/commute/parkingLot.js)을 누르면 정산소 앞까지 걸어가서, 같은 화면에서 09시 게임(public/until09/)을 연다.
// 돌아올 때는 09시 로비의 '🏓 광장으로 돌아가기'(→ /). 게임은 1단계라 탁구 코드와 안 섞음(three r128 그대로).
import { PARKING } from '../../campusLayout.js';
import { hud } from '../../ui/hud.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';

export const UNTIL09_URL = '/until09/';
let leaving = false;
addEventListener('pageshow', () => { leaving = false; }); // 09시 게임에서 브라우저 '뒤로'로 돌아왔을 때 다시 누를 수 있게
function go() {
  if (leaving) return;
  leaving = true;
  hud.toast('🚗 출근길로 출발! 09시까지 출근하세요', 1500);
  setTimeout(() => { location.href = UNTIL09_URL; }, 450);
}

registerAddon({
  id: 'commute',
  spots: { parking: () => plazaApi.walkNear(PARKING.gate, go) },
});
export const commuteDebug = { go, get leaving() { return leaving; } };
