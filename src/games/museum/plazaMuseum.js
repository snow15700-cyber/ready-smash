// 🏛️ 광장 역사관 (docs/dev/museum.md): 건물을 누르거나 문 앞에서 E → 문이 열리고 걸어 들어감(village/doorCut.js) → 빛 → 안(museumView.js, 처음 갈 때 불러옴)
//  · 안에 있는 동안 광장 3D는 쉼(main.js: body.cover-on, 09시와 같음). 남에게는 광장 칸 'mz' 하나만
import * as THREE from 'three';
import { ISLE } from '../island/flag.js';
import { MUSEUM, SPOTS, toWorld } from '../../campusLayout.js';
import { PLAZA } from '../../arena-plaza.js';
import { myEquip } from '../../account.js';
import { applyLook } from '../../items.js';
import { makeCharacter } from '../../scene.js';
import { hud } from '../../ui/hud.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import './museum.css';

const DOOR = toWorld(MUSEUM, ...MUSEUM.door), PIN = toWorld(MUSEUM, MUSEUM.door[0] + 1.25, MUSEUM.door[1] + 0.3), FRONT = toWorld(MUSEUM, ...MUSEUM.front), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let libs = null, lib = null, view = null, cut = null, me = null, blob = null, scene3 = null, pin = null, near = false, light = null, no = 0; // no = 몇 번째 들어가기인가 (끊기면 +1)
const load = () => (libs ||= Promise.all([import('./museumView.js'), import('../village/doorCut.js')]).then(([a, b]) => (lib = { ...a, ...b })).catch((e) => { libs = null; throw e; }));
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
const free = () => !cut && !view && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && !document.querySelector('.howto-pop:not(.hidden)') && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !addons().some((a) => a.id !== 'museum' && a.takesOver?.());
const glow = (on, ms = 300) => { if (!light) { light = document.createElement('div'); light.className = 'mz-light'; document.body.append(light); void light.offsetWidth; } light.style.transitionDuration = `${ms}ms`; light.classList.toggle('on', on); };

/* 문 연출: 내 캐릭터 사본이 걸어감 (진짜 자리는 문 앞 그대로 → 소식 0건) */
function actor() {
  const root = plazaApi.view.root; if (scene3 === root && me) { applyLook(me, myEquip()); return; }
  if (!me) { me = makeCharacter('#e0333c'); me.setTag?.(null); blob = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.22, depthWrite: false })); me.group.visible = blob.visible = false; }
  applyLook(me, myEquip()); root.add(me.group, blob); scene3 = root;
}
const spot = () => ({ kind: 'muse', scene: plazaApi.view.root, x: DOOR[0], y: 0, z: DOOR[1], rot: MUSEUM.yaw });
function play(phase) { // phase 'go' = 들어감 · 'arrive' = 나옴
  const V = plazaApi.view, cam = world.camera, p = plazaApi.pos(), F = V.figs.get(plazaApi.myId?.()); actor();
  const door = (play.door ||= lib.createDoorCut({ ren: world.renderer, camera: cam }));
  cut = { door, st: { x: p[0], z: p[1], yaw: phase === 'go' ? F?.yaw ?? 0 : MUSEUM.yaw + Math.PI }, phase, pos: cam.position.clone(), look: V.camLook(), last: performance.now() };
  me.group.visible = blob.visible = true; document.body.classList.add('trip-on'); if (phase === 'go') V.setCamOff(true); plazaApi.sendInfo?.(); plazaApi.refresh?.();
  return door[phase](spot(), { light: (ms) => glow(true, ms) });
}
function stop(turned) { // 연출 치우기
  if (!cut) return; cut.door.end(); cut = null; me.group.visible = blob.visible = false; const V = plazaApi.view, F = V.figs.get(plazaApi.myId?.()); if (turned && F) F.yaw = MUSEUM.yaw + Math.PI; // 나온 뒤엔 바깥을 봄
  V.setCamOff(false); document.body.classList.remove('trip-on'); plazaApi.refresh?.();
}
async function enter() {
  if (!free()) return; const my = ++no, was = plazaApi.pos();
  try { await load(); } catch (e) { console.warn('[역사관]', e); hud.toast('역사관을 불러오지 못했어요. 다시 눌러 주세요', 2400); return; }
  const p = plazaApi.pos(); if (my !== no || !free() || Math.hypot(p[0] - was[0], p[1] - was[1]) > 1.5) return; // 기다리는 사이 다른 데로 감
  try { const why = await play('go'); if (my !== no || why === 'cut') return; glow(true, 120); await wait(130); if (my !== no) return; await inside(my); } catch (e) { console.error(e); shut(); hud.toast('역사관에 들어가지 못했어요. 다시 눌러 주세요', 2400); }
}
async function inside(my) {
  view = lib.createMuseum({ look: myEquip(), light: (on) => glow(on, 300), onOut: outside }); document.body.append(view.el); document.body.classList.add('cover-on'); stop(); plazaApi.sendInfo?.();
  await view.ready(); if (my !== no) return; view.start(); glow(false, 420);
}
async function outside() { // 문을 지나 광장으로
  const my = ++no; close(); const V = plazaApi.view, F = V.figs.get(plazaApi.myId?.()); if (F) F.yaw = MUSEUM.yaw + 0.5; V.resetCam(true); // 나온 뒤 화면: 트럭을 비켜 오른쪽 뒤에서 역사관을 봄
  try { const q = play('arrive'); await wait(60); if (my !== no) return; glow(false, 380); await q; } catch (e) { console.warn('[역사관] 나오기', e); }
  if (my === no) { stop(true); glow(false); plazaApi.sendInfo?.(); }
}
function close() { if (!view) return; view.dispose(); view = null; document.body.classList.remove('cover-on'); plazaApi.sendInfo?.(); }
function shut() { no++; stop(); close(); glow(false, 200); } // 바로 닫기 (빠른 매치 · 화면 바뀜)

const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function clearTruck(cam) { if (ISLE) return; // 새 섬에선 트럭이 멀리 있음
  // 문 앞 왼쪽 푸드트럭 속으로 카메라가 지나가지 않게: 낮아질수록 트럭 오른쪽으로 비켜 감 (보는 곳은 그대로)
  const c = cam.position, k = ease((4.3 - c.y) / 0.9) * ease((c.z - 0.3) / 0.7), x = SPOTS.truck.x + 1.75; if (!k || c.x >= x) return;
  cam.getWorldDirection(v); const far = Math.max(1, (c.z - me.group.position.z) / Math.max(0.2, -v.z)); v.multiplyScalar(far).add(c); c.x += (x - c.x) * k; cam.lookAt(v);
}
function frame(_, p) {
  const V = plazaApi.view; if (!V) return; const d = Math.hypot(p[0] - FRONT[0], p[1] - FRONT[1]); if (d < 9 && !libs) load().catch(() => {}); // 가까이 오면 미리 받기
  if (cut) {
    const now = performance.now(), dt = Math.min(0.06, (now - cut.last) / 1000), cam = world.camera; cut.last = now; if (!cut.door.on) return;
    if (cut.phase === 'go') { cam.position.copy(cut.pos); cam.lookAt(cut.look); } else cut.look.copy(V.camLook()); // 나올 때는 지금 광장 카메라로 이어짐
    cut.door.pose(dt, cut.st, me, blob, PLAZA.heightAt); cut.door.cam(cut.look, false); clearTruck(cam); return;
  }
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin mz-gate', innerHTML: `${IS_MOBILE ? '' : '<kbd>E</kbd>'}<span>역사관 들어가기</span>` }); pin.onclick = enter; document.body.append(pin); }
  near = d < 1.7 && free(); pin.classList.toggle('on', near); if (!near) return;
  const s = Math.max(0.62, Math.min(1.4, innerWidth / 1600, innerHeight / 900)); pin.style.setProperty('--s', s.toFixed(3)); v.set(PIN[0], 1.5, PIN[1]); V.root.localToWorld(v).project(world.camera);
  const x = v.z < 1 ? (v.x * 0.5 + 0.5) * innerWidth : innerWidth / 2, y = v.z < 1 ? (0.5 - v.y * 0.5) * innerHeight : innerHeight * 0.6; pin.style.transform = `translate(${Math.max(16, Math.min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(120 * s, Math.min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}
const v = new THREE.Vector3(), offPin = () => { near = false; pin?.classList.remove('on'); };
addEventListener('keydown', (e) => { if (e.code !== 'KeyE' || !near || !free() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); offPin(); enter(); }, true);

registerAddon({
  id: 'museum',
  key: 'mz', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 역사관 안에 있음
  state: () => (view ? 1 : null), clean: (x) => (x === 1 ? 1 : null), away: (p) => p.mz === 1, whoRow: (p) => (p.mz === 1 ? { where: '역사관 구경 중' } : null),
  spots: { museum: () => { load().catch(() => {}); plazaApi.walkNear(FRONT, enter); } },
  nearE: () => near, takesOver: () => !!cut, noWalk: () => !!cut,
  yieldTo: shut, frame, hidden: () => { offPin(); if (cut) shut(); },
});
export const museumDebug = { enter, shut, FRONT, get view() { return view; }, get cut() { return cut; } };
