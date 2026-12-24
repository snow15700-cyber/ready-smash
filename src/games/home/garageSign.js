// 🪧 섬 차고 위 안내 상자 '🏘️ 겨울 마을 가기 · 차고를 누르면 차로 출발!' (village.md 26-9, 12/24 사용자) — 탁구대·대어잡이 배 위 판과 같은 모양(plazaSigns.js)
// - 상자를 눌러도 차고를 누른 것과 같음 (arena-plaza.js PLAZA.spots garage 상자가 판 높이까지)
// - 카메라 바로 앞이면 흐리게·관전 거품 안이면 숨김 = plazaView.js addSign · 차 타고 드나드는 장면에서도 숨김
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';
import { drawSign, makeSign } from '../../plazaSigns.js';
import { HOME_OPEN } from './rules.js';

let sign = null;
function frame() {
  const view = plazaApi.view;
  if (sign || !view || !HOME_OPEN) return;
  sign = makeSign(4);
  const [x, z] = toWorld(ISLAND_BUILDINGS.garage, 0, 1.2); // 지붕 앞쪽(셔터 쪽) 위
  sign.sp.position.set(x, 4.15, z);
  sign.sp.material.fog = false; // 뒤가 하얀 눈·안개라 글자가 뿌옇게 묻히지 않게
  sign.sp.userData.noBake = true; sign.sp.name = 'garageSign';
  drawSign(sign, ['🏘️ 겨울 마을 가기', '차고를 누르면 차로 출발!'], '#7ad35a');
  view.addSign(sign, () => !!addon('home')?.takesOver());
}
registerAddon({ id: 'garageSign', frame });
