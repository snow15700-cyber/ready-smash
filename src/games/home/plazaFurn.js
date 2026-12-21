// 🛋️ 광장 서쪽 섬 가구점을 누르면 → 유리 문 앞까지 걸어가서 가구점 창(furnShop.js, 처음 열 때 불러옴) — docs/dev/home.md 3단계
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';
import { hud } from '../../ui/hud.js';
import { HOME_OPEN, HOME_CLOSED_MSG } from './rules.js';

const FU = ISLAND_BUILDINGS.furniture;
export const FURN_FRONT = toWorld(FU, -0.6, 3.4); // 유리 문(가게 왼쪽)과 진열창 사이 앞
let mod = null, req = null;
const load = () => (req ||= import('./furnShop.js').catch((e) => { req = null; throw e; })); // 누르는 순간부터 받기 시작 (걸어가는 동안)
async function open(id) {
  try { mod ||= await load(); } catch { hud.toast('가구점을 불러오지 못했어요. 다시 눌러 주세요', 2200); return; }
  mod.openFurnShop(typeof id === 'string' ? id : undefined);
}
registerAddon({
  id: 'furnshop',
  spots: { furniture: () => (HOME_OPEN ? (load().catch(() => {}), plazaApi.walkNear(FURN_FRONT, open)) : hud.toast(HOME_CLOSED_MSG, 2200)) }, // 🚧 닫힘이면 안내만
});
export const furnDebug = { open };
