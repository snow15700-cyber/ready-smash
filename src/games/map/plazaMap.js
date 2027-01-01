// 🗺️ 지도 (docs/dev/map.md): M 또는 메뉴 [지도] → 조감도에서 곳을 누르면 그 앞까지 '걸어서' 감. 도착하면 원래 있던 'E ~하기' 안내가 뜸
//  · 다른 쪽(광장 ↔ 겨울 마을)은 지금 있는 길 그대로: 광장 → 마을 = addon('home').toVillage() (차 장면 없음) · 마을 → 광장 = [광장으로] 단추. 차로 가는 길은 전시대에서 그대로
import { hud } from '../../ui/hud.js';
import { playUI } from '../../audio.js';
import { PARKING } from '../../campusLayout.js';
import { PLAZA } from '../../arena-plaza.js';
import { WALK_SPEED } from '../../plazaView.js';
import { setKeyGuard } from '../../ui/keyGuard.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { $ } from '../../ui/state.js';
import { LAYOUT } from '../island/layouts.js';
import { DOCK_AT } from '../bigfish/plazaCrew.js';
import { FURN_FRONT } from '../home/plazaFurn.js';
import { REALTY_FRONT } from '../home/plazaRealty.js';
import { PARK_BY, SHOPS, SPOTS } from '../village/map.js';

const body = document.body, shop = (id) => () => PLAZA.shops.find((s) => s.id === id).door, spot = (id) => () => PLAZA.spots.find((s) => s.id === id).door;
// 곳 → 서는 자리 [x, z]
const PLAZA_AT = {
  gacha: shop('shop'), closet: shop('closet'), fame: shop('rank'), museum: spot('museum'), stars: spot('starRing'), study: spot('study'), market: spot('market'), kim: () => PLAZA.kim.spot, realestate: () => REALTY_FRONT, furniture: () => FURN_FRONT, parking: () => PARKING.gate, bigfish: () => DOCK_AT,
  pitch: () => [LAYOUT.pitch[0], LAYOUT.pitch[1] + 10], tables: () => [21.4, 24.4], fishing: () => [11, 46.5],
};
const VILLAGE_AT = { view: [SPOTS.view.x, SPOTS.view.z], lake: [0, 20], park: PARK_BY, furn: SHOPS.furn.front, real: SHOPS.real.front, snow: [SPOTS.snow.x - 4, SPOTS.snow.z - 7], sled: [SPOTS.sled.x, SPOTS.sled.z] };

let map = null, timer = 0, busy = false;
const home = () => addon('homeMap');
// 지금 지도를 열 수 있는 곳: 'plaza' | 'village' | null
function where() {
  if (body.matches('.trip-on, .cover-on, .photo-on, .intro, .fishing-on')) return null;
  if (body.classList.contains('home-on')) return home()?.ok() ? 'village' : null;
  return plazaApi.canWalk?.() ? 'plaza' : null;
}
// 다른 창이 화면을 덮고 있나
function covered() {
  for (let el = document.elementFromPoint(innerWidth / 2, innerHeight * 0.45); el && el !== body; el = el.parentElement) {
    if (['c', 'lobby', 'home-cover'].includes(el.id) || el.tagName === 'CANVAS') continue;
    const r = el.getBoundingClientRect(); if (r.width > innerWidth * 0.9 && r.height > innerHeight * 0.9) return true;
  }
  return false;
}
export async function openPlazaMap() {
  if (map || busy) return; const at = where();
  if (!at) { if (body.classList.contains('home-on')) hud.toast(home()?.out() ? '내려서 걸을 때 지도를 볼 수 있어요' : '집 밖으로 나가면 지도를 볼 수 있어요', 2000); return; }
  busy = true; const m = await import('./mapView.js').catch(() => null); busy = false;
  if (!m) { hud.toast('지도를 못 불러왔어요. 다시 눌러 주세요', 2200); return; }
  if (map || where() !== at) return;
  playUI('click'); body.classList.add('map-on'); // 지도가 화면을 다 덮는 동안 뒤 3D는 그리지 않음 (scene.js·homeView.js) — 걷기는 그대로
  map = m.openMap(body, {
    place: at, onClose: closeMap, onGo: (g) => { playUI('click'); closeMap(); go(at, g); }, onCross: (to) => { playUI('click'); closeMap(); cross(to); },
    me: (w) => { if (w !== at) return null; if (w === 'village') return home().pos(); const p = plazaApi.pos(); return [p[0], PLAZA.heightAt(p[0], p[1]), p[1]]; },
    extra: (w) => { const h = w === 'village' && home()?.house(); return h ? [{ id: 'myhome', name: '내 집', at: h }] : []; },
    far: (w, id) => { if (w !== at) return w === 'village' ? '마을로 건너가서 걸어가기' : '광장으로 건너가서 걸어가기'; const me = at === 'village' ? home().pos() : plazaApi.pos(), q = at === 'village' ? VILLAGE_AT[id] : id === 'carshow' ? null : PLAZA_AT[id](); return q ? `걸어서 ${Math.max(1, Math.round((Math.hypot(me[0] - q[0], (at === 'village' ? me[2] : me[1]) - q[1]) * 1.2) / WALK_SPEED))}초쯤` : ''; },
  });
  setKeyGuard((e) => { if (e.repeat) return; if (e.code === 'KeyM' || e.key === 'Escape') { e.preventDefault(); closeMap(); } });
  timer = setInterval(() => { if (where() !== at) closeMap(); }, 300); // 빠른 매치가 잡히는 등 다른 일이 화면을 가져가면 닫힘
}
export function closeMap() { if (!map) return; clearInterval(timer); setKeyGuard(null); map.close(); map = null; body.classList.remove('map-on'); }

function walk(place, id) {
  if (place === 'village') { if (!home()?.go(id === 'myhome' ? null : VILLAGE_AT[id])) hud.toast('이미 그 앞이에요', 1600); return; }
  if (id === 'carshow') { plazaApi.spot('garage'); return; } // 전시대 = 지금처럼 걸어가서 [강화]·[차로 겨울 마을 출발] 고르기
  plazaApi.walkTo(PLAZA_AT[id]());
}
async function go(at, { place, id }) { if (place === at || await cross(place)) walk(place, id); }
// 광장 ↔ 마을 → 도착했나
async function cross(to) {
  if (busy) return false; busy = true;
  try {
    if (to === 'village') { if (!(await addon('home').toVillage())) return false; } else $('home-cover')?.querySelector('.hm-exit')?.click();
    for (let i = 0; i < 100; i++) { if (where() === to) return true; await new Promise((r) => setTimeout(r, 150)); }
    return false;
  } finally { busy = false; }
}

addEventListener('keydown', (e) => {
  if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]') || body.classList.contains('cover-on') || (where() && covered())) return;
  if (where() || body.classList.contains('home-on')) openPlazaMap();
});
// 지도 그림 미리 받기: 걸을 수 있게 되고 8초 뒤 한가할 때, 지금 있는 곳 것만 (열 때 멈칫하지 않게)
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200)), ready = new Set(); let since = 0, seen = null;
setInterval(() => {
  const at = document.hidden ? null : where(); if (at !== seen) { seen = at; since = performance.now(); }
  if (!at || ready.has(at) || performance.now() - since < 8000) return; ready.add(at);
  idle(() => import('./mapView.js').then((m) => m.prepMap(at)).catch(() => ready.delete(at)), { timeout: 3000 }); // 느린 PC는 한가한 틈이 없어서 늦어도 3초 안에
}, 2000);
registerAddon({ id: 'map', yieldTo: closeMap });
export const mapDebug = { open: openPlazaMap, where, PLAZA_AT, VILLAGE_AT };
