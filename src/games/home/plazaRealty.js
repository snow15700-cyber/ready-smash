// 🏢 광장 서쪽 섬 부동산을 누르면 → 진열창 앞까지 걸어가서 집 사기 창(realEstate.js, 처음 열 때 불러옴) — docs/dev/home.md 7단계
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';
import { hud } from '../../ui/hud.js';
import { closeDoor, doorReady, openDoor, prepDoor } from './plazaShopDoor.js';
import { HOME_OPEN, HOME_CLOSED_MSG } from './rules.js';

const RE = ISLAND_BUILDINGS.realestate;
export const REALTY_FRONT = toWorld(RE, 0.6, 3.6); // 진열창 앞 (왼쪽 탁구 원탁·오른쪽 문 옆 의자 사이)
let mod = null, req = null;
const load = () => (req ||= import('./realEstate.js').catch((e) => { req = null; throw e; })); // 누르는 순간부터 받기 시작 (걸어가는 동안)
async function open(id) {
  try { mod ||= await load(); await doorReady(); } catch { hud.toast('부동산을 불러오지 못했어요. 다시 눌러 주세요', 2200); return; }
  openDoor('realestate'); // 🎬 문이 열리는 동시에 창이 뜸 (cutscene.md 4-3장)
  mod.openRealty(typeof id === 'string' ? id : undefined, { onClose: closeDoor, visit: (q) => { closeDoor(); addon('home')?.visit?.(q); } });
}
registerAddon({
  id: 'realty',
  yieldTo: () => mod?.closeRealty(), // ⚡ 창을 연 채 빠른 매치가 잡히면 닫음
  spots: { realestate: () => (HOME_OPEN ? (load().catch(() => {}), prepDoor('realestate'), plazaApi.walkNear(REALTY_FRONT, open)) : hud.toast(HOME_CLOSED_MSG, 2200)) }, // 🚧 닫힘이면 안내만
  reopen: (id) => open(id), // 🏡 모델 하우스에서 나오면 그 집으로 다시 엶 (plazaHome.js)
});
export const realtyDebug = { open };
