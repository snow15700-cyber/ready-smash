// 🪧 섬 강화 전시대 위 안내 상자 '강화하시고, 출발! · 차 강화 · 겨울 마을 가기' (village.md 26-9 · carup.md 4-1, 12/25 차고 → 전시대) — 탁구대·대어잡이 배 위 판과 같은 모양(plazaSigns.js)
// - 상자를 눌러도 전시대를 누른 것과 같음 (arena-plaza.js PLAZA.spots garage 상자가 판 높이까지)
// - 카메라 바로 앞이면 흐리게·관전 거품 안이면 숨김 = plazaView.js addSign · 차 타고 드나드는 장면·강화하는 동안에도 숨김
import { ISLE } from '../island/flag.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_SHOW } from '../../campusLayout.js';
import { drawSign, makeSign } from '../../plazaSigns.js';
import { HOME_OPEN } from './rules.js';

let sign = null;
function frame() {
  const view = plazaApi.view;
  if (sign || !view || !HOME_OPEN) return;
  sign = makeSign(4);
  sign.sp.position.set(ISLAND_SHOW.x, 4.0, ISLAND_SHOW.z); // 가운데 자리 위
  sign.sp.material.fog = false; // 뒤가 하얀 눈·안개라 글자가 뿌옇게 묻히지 않게
  sign.sp.userData.noBake = true; sign.sp.name = 'garageSign';
  drawSign(sign, ['강화하시고, 출발!', ISLE ? '차 강화 · 섬 드라이브 · 겨울 마을' : '차 강화 · 겨울 마을 가기'], '#7ad35a');
  view.addSign(sign, () => !!addon('home')?.takesOver() || !!addon('iride')?.takesOver() || !!addon('carup')?.onStage());
}
registerAddon({ id: 'garageSign', frame });
