// 🎬 서쪽 섬 부동산·가구점: 문이 열리며 창이 뜸 (docs/dev/cutscene.md 4-3장). 문짝은 처음 누를 때 불러옴 (광장 첫 화면 무게 0)
import { plazaApi } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
import { ISLAND_BUILDINGS, toWorld } from '../../campusLayout.js';

const DOOR = { // 문턱 가운데 (건물 안쪽 좌표) · 보는 쪽 — plazaBuildings.js의 문 자리와 같게
  realestate: { kind: 'isleReal', at: [2.3, 0.6], y: 0.3, turn: Math.PI / 2 }, // 오른쪽 옆면
  furniture: { kind: 'isleFurn', at: [-1.3, 2.2], y: 0.18, turn: 0 },
};
let mod = null, req = null, doors = null, last = 0;
const spot = (id) => { const D = DOOR[id], B = ISLAND_BUILDINGS[id], [x, z] = toWorld(B, ...D.at); return { kind: D.kind, scene: plazaApi.view.root, x, y: D.y, z, rot: B.yaw + D.turn }; };
// 걸어가기 시작할 때 미리 (문짝·셰이더)
export const prepDoor = (id) => (req ||= import('../village/shopDoor.js').then((m) => { mod = m; doors = m.createShopDoor({ ren: world.renderer, camera: world.camera }); }).catch((e) => { req = null; console.warn('[가게 문]', e); })).then(() => { doors?.prep(spot(id)); });
export const doorReady = () => Promise.race([req, new Promise((r) => setTimeout(r, 700))]); // 창보다 문짝이 늦게 오면 잠깐 기다림 (안 와도 창은 뜸)
// 문 열기 → 창 쪽에 넘길 것 { pop(창), lag } · 문에서 멀거나 아직 못 불러왔으면 null (창만 바로 뜸)
export function openDoor(id) {
  const f = doors && plazaApi.view?.root.visible && spot(id), p = plazaApi.pos(); if (!f || mod.calm() || Math.hypot(p[0] - f.x, p[1] - f.z) > 7) return null;
  const at = doors.open(f); return { pop: (el) => mod.popFrom(el, at), lag: mod.POP_MS };
}
export const closeDoor = () => doors?.close();
export const doorFrame = () => { const n = performance.now(); if (doors?.on) doors.tick((n - last) / 1000); last = n; };
