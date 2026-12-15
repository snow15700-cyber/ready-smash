// 🏢 광장 서쪽 섬 부동산을 누르면 → 진열창 앞까지 걸어가서 집 사기 창(realEstate.js, 처음 열 때 불러옴) — docs/dev/home.md 7단계
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';
import { hud } from '../../ui/hud.js';
import { HOME_OPEN, HOME_CLOSED_MSG } from './rules.js';

const RE = ISLAND_BUILDINGS.realestate;
export const REALTY_FRONT = toWorld(RE, 0.6, 3.6); // 진열창 앞 (왼쪽 탁구 원탁·오른쪽 문 옆 의자 사이)
let mod = null;
async function open(id) {
  try { mod ||= await import('./realEstate.js'); } catch { hud.toast('부동산을 불러오지 못했어요. 다시 눌러 주세요', 2200); return; }
  mod.openRealty(typeof id === 'string' ? id : undefined);
}
registerAddon({
  id: 'realty',
  spots: { realestate: () => (HOME_OPEN ? plazaApi.walkNear(REALTY_FRONT, open) : hud.toast(HOME_CLOSED_MSG, 2200)) }, // 🚧 닫힘이면 안내만
  reopen: (id) => open(id), // 🏡 모델 하우스에서 나오면 그 집으로 다시 엶 (plazaHome.js)
});
export const realtyDebug = { open };
