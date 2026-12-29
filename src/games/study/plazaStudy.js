// 📖 광장 → 독서실 (docs/dev/study.md): 본관 1층 유리 로비를 누르거나 앞에서 E → 유리문이 열리고 걸어 들어감(village/doorCut.js) → 엘리베이터 → 카페·독서실(studyView.js, 처음 갈 때 불러옴)
//  · 안에 있는 동안 광장 3D는 쉬고(body.cover-on) 같은 그림판에 독서실만 그림. 남에게는 광장 칸 'sd' 하나만(1 = 안에 있음, 2 = 앉아서 공부 중, 10 + 자리 번호 = 손님이 앉음)
//  · 창을 닫아도 서버는 이어서 재므로, 다시 접속하면 광장에서 [자리로 가기]·[그만하기]를 알려 줌
import * as THREE from 'three';
import { STUDY, toWorld } from '../../campusLayout.js';
import { PLAZA } from '../../arena-plaza.js';
import { account, myEquip, studyCall } from '../../account.js';
import { applyLook } from '../../items.js';
import { makeCharacter } from '../../scene.js';
import { canvasTex } from '../../util.js';
import { hud } from '../../ui/hud.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { hm, RUN_KEY } from './clock.js';
import { FLOORS, SEATS, STUDY_OPEN } from './rules.js';
import './study.css';

const DOOR = [STUDY.x, STUDY.z], PIN = [STUDY.x + 0.95, STUDY.z + 0.4], FRONT = toWorld(STUDY, ...STUDY.front), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let libs = null, lib = null, view = null, cut = null, me = null, blob = null, scene3 = null, pin = null, sign = null, near = false, light = null, no = 0; // no = 몇 번째 들어가기인가 (끊기면 +1)
const load = () => (libs ||= Promise.all([import('./studyView.js'), import('../village/doorCut.js')]).then(([a, b]) => (lib = { ...a, ...b })).catch((e) => { libs = null; throw e; }));
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
const free = () => !cut && !view && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && !document.querySelector('.howto-pop:not(.hidden)') && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !addons().some((a) => a.id !== 'study' && a.takesOver?.());
const glow = (on, ms = 300) => { if (!light) { light = document.createElement('div'); light.className = 'sd-light'; document.body.append(light); void light.offsetWidth; } light.style.transitionDuration = `${ms}ms`; light.classList.toggle('on', on); };

/* 문 연출: 내 캐릭터 사본이 걸어감 (진짜 자리는 문 앞 그대로 → 소식 0건) */
function actor() {
  const root = plazaApi.view.root; if (scene3 === root && me) { applyLook(me, myEquip()); return; }
  if (!me) { me = makeCharacter('#e0333c'); me.setTag?.(null); blob = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.22, depthWrite: false })); me.group.visible = blob.visible = false; }
  applyLook(me, myEquip()); root.add(me.group, blob); scene3 = root;
}
const spot = () => ({ kind: 'hall', scene: plazaApi.view.root, x: DOOR[0], y: STUDY.y, z: DOOR[1], rot: STUDY.yaw });
function play(phase) { // phase 'go' = 들어감 · 'arrive' = 나옴
  const V = plazaApi.view, cam = world.camera, p = plazaApi.pos(), F = V.figs.get(plazaApi.myId?.()); actor();
  const door = (play.door ||= lib.createDoorCut({ ren: world.renderer, camera: cam }));
  cut = { door, st: { x: p[0], z: p[1], yaw: phase === 'go' ? F?.yaw ?? 0 : STUDY.yaw + Math.PI }, phase, pos: cam.position.clone(), look: V.camLook(), last: performance.now() };
  me.group.visible = blob.visible = true; document.body.classList.add('trip-on'); if (phase === 'go') V.setCamOff(true); plazaApi.sendInfo?.(); plazaApi.refresh?.();
  return door[phase](spot(), { light: (ms) => glow(true, ms) });
}
function stop(turned) { // 연출 치우기
  if (!cut) return; cut.door.end(); cut = null; me.group.visible = blob.visible = false; const V = plazaApi.view, F = V.figs.get(plazaApi.myId?.()); if (turned && F) F.yaw = STUDY.yaw + Math.PI;
  V.setCamOff(false); document.body.classList.remove('trip-on'); plazaApi.refresh?.();
}
const fail = (e) => { console.error('[독서실]', e); shut(); hud.toast('독서실에 들어가지 못했어요. 다시 눌러 주세요', 2400); };
async function enter() {
  if (!free()) return; const my = ++no, was = plazaApi.pos();
  try { await load(); } catch (e) { console.warn('[독서실]', e); hud.toast('독서실을 불러오지 못했어요. 다시 눌러 주세요', 2400); return; }
  const p = plazaApi.pos(); if (my !== no || !free() || Math.hypot(p[0] - was[0], p[1] - was[1]) > 1.5) return; // 기다리는 사이 다른 데로 감
  try { const why = await play('go'); if (my !== no || why === 'cut') return; glow(true, 120); await wait(130); if (my !== no) return; await inside(my); } catch (e) { if (my === no) fail(e); }
}
async function inside(my) {
  stop(); view = lib.createStudy({ world, look: myEquip(), light: glow, onOut: outside, onState: () => plazaApi.sendInfo?.(), myId: plazaApi.myId?.(), others: () => { const L = []; for (const p of plazaApi.people?.()?.values() || []) if (p.sd && p.id !== plazaApi.myId?.()) L.push(p); return L; }, onGift: () => plazaApi.send?.({ k: 'sdg' }) }); document.body.append(view.el); document.body.classList.add('cover-on', 'study-on'); paintKeep(); plazaApi.sendInfo?.();
  const run = view.run(); run.catch(() => {}); for (let i = 0; i < 80 && my === no && !view.painted; i++) await wait(40); if (my === no) glow(false, 380); await run;
}
async function resume() { // 하던 자리로 바로
  if (!free()) { hud.toast('지금 하던 것을 마치고 눌러 주세요', 2000); return; } const my = ++no;
  try { await load(); if (my !== no || !free()) return; glow(true, 260); await wait(280); if (my !== no) return; await inside(my); } catch (e) { if (my === no) fail(e); }
}
async function outside() { // 문을 지나 광장으로
  const my = ++no; close(); const V = plazaApi.view, F = V.figs.get(plazaApi.myId?.()), p = plazaApi.pos(), here = Math.hypot(p[0] - FRONT[0], p[1] - FRONT[1]) < 4; if (here && F) F.yaw = STUDY.yaw + 0.42; V.resetCam(true);
  if (here) { try { const q = play('arrive'); await wait(60); if (my !== no) return; glow(false, 380); await q; } catch (e) { console.warn('[독서실] 나오기', e); } } else await wait(60); // 다시 접속해서 바로 자리로 갔던 때는 원래 있던 곳에 그대로
  if (my === no) { stop(true); glow(false); plazaApi.sendInfo?.(); }
}
function close() { if (!view) return; view.dispose(); view = null; document.body.classList.remove('cover-on', 'study-on'); plazaApi.sendInfo?.(); }
function shut() { no++; const run = view?.clock.run && !view.clock.guest; stop(); close(); glow(false, 200); if (run) keepStop(true); } // 바로 닫기 (빠른 매치 · 화면 바뀜) → 공부 시간도 여기까지

/* 공부 시간을 재는 중인데 독서실 밖일 때 (창을 닫았다 다시 옴) */
let keep = null, asked = '', run = null;
const mark = (on) => { try { if (!on) localStorage.removeItem(RUN_KEY); } catch { /* 없어도 됨 */ } };
async function keepStop(quiet) { const r = await studyCall('stop'); if (r.status !== 'ok') { if (!quiet) hud.toast('서버에 닿지 않았어요. 다시 눌러 주세요', 2200); return; } run = null; mark(false); paintKeep(); if (r.lost) hud.toast('확인이 없어서 마지막 확인 뒤의 시간은 빠졌어요', 3000); else if (r.got >= 60) hud.toast(`${hm(r.got)} 공부했어요`, 2600); }
function paintKeep() {
  if (!run || view || cut) { keep?.remove(); keep = null; return; } if (keep) return;
  keep = Object.assign(document.createElement('div'), { className: 'sd-keep' }); keep.innerHTML = '<span>독서실에서 공부 시간을 재는 중이에요</span><button type="button">자리로 가기</button><button type="button">그만하기</button>'; const [a, b] = keep.querySelectorAll('button'); a.onclick = resume; b.onclick = () => keepStop(); document.body.append(keep);
}
async function askKeep() { // 이 기기에서 재던 표시가 있을 때만 서버에 한 번 물음
  const id = account.loggedIn ? String(account.player?.id ?? '') : ''; if (asked === id || view) return; asked = id; run = null; let has = null; try { has = localStorage.getItem(RUN_KEY); } catch { /* 없음 */ }
  if (id && has === id) { const r = await studyCall('me'); if (r.status === 'ok') { run = r.run; if (!run) mark(false); if (r.lost) hud.toast('독서실에서 확인이 없어 자리를 비웠어요. 마지막 확인 뒤의 시간은 빠졌어요', 4000); } else asked = ''; } paintKeep();
}

/* 로비 차양 위 간판 */
function hang(root) {
  sign = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 0.78), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 170, () => {}), transparent: true, depthWrite: false, fog: false, toneMapped: false })); sign.material.color.setScalar(1.7); sign.position.set(STUDY.x, STUDY.y + 4.72, STUDY.z + 1.45); sign.name = 'study-sign'; root.add(sign);
  const draw = () => { const c = sign.material.map.image.getContext('2d'); c.clearRect(0, 0, 1024, 170); c.font = "700 104px 'Gowun Batang', serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ffb75c'; c.shadowBlur = 16; c.fillStyle = '#fff1d2'; c.fillText('집중하시고, 스터디!', 512, 90); sign.material.map.needsUpdate = true; }; draw(); document.fonts?.load("700 104px 'Gowun Batang'", '집중하시고, 스터디!').then(draw).catch(() => {});
}
const v = new THREE.Vector3(), offPin = () => { near = false; pin?.classList.remove('on'); }; let askT = 0, countT = 0, giftT = 0;
function frame(_, p) {
  const V = plazaApi.view; if (!V) return; if (sign?.parent !== V.root) hang(V.root); const now = performance.now(), d = Math.hypot(p[0] - FRONT[0], p[1] - FRONT[1]); if (d < 9 && !libs) load().catch(() => {}); // 가까이 오면 미리 받기
  if (now > askT) { askT = now + 2000; askKeep(); }
  if (cut) { const dt = Math.min(0.06, (now - cut.last) / 1000), cam = world.camera; cut.last = now; if (!cut.door.on) return; if (cut.phase === 'go') { cam.position.copy(cut.pos); cam.lookAt(cut.look); } else cut.look.copy(V.camLook()); cut.door.pose(dt, cut.st, me, blob, PLAZA.heightAt); cut.door.cam(cut.look, false); return; }
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: `${IS_MOBILE ? '' : '<kbd>E</kbd>'}<span>독서실 올라가기</span>` }); pin.onclick = enter; document.body.append(pin); }
  if (now > countT) { countT = now + 1000; let n = 0; for (const p of plazaApi.people?.()?.values() || []) if (p.sd >= 2) n++; const t = n ? `독서실 올라가기, ${n}명 공부 중` : '독서실 올라가기', q = pin.querySelector('span'); if (q.textContent !== t) q.textContent = t; } near = d < 1.8 && free(); pin.classList.toggle('on', near); if (!near) return;
  const s = Math.max(0.62, Math.min(1.4, innerWidth / 1600, innerHeight / 900)); pin.style.setProperty('--s', s.toFixed(3)); v.set(PIN[0], STUDY.y + 1.6, PIN[1]); V.root.localToWorld(v).project(world.camera);
  const x = v.z < 1 ? (v.x * 0.5 + 0.5) * innerWidth : innerWidth / 2, y = v.z < 1 ? (0.5 - v.y * 0.5) * innerHeight : innerHeight * 0.6; pin.style.transform = `translate(${Math.max(16, Math.min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(120 * s, Math.min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}
addEventListener('keydown', (e) => { if (e.code !== 'KeyE' || !near || !free() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); offPin(); enter(); }, true);

if (STUDY_OPEN) registerAddon({ // 🚧 닫혀 있으면 광장에 아무것도 안 붙음 (간판·E·지도·이어서 앉기)
  id: 'study',
  key: 'sd', // 광장 상태 칸 (⚠️ 바꾸지 않기)
  state: () => (view ? (view.mode === 'sit' ? (view.clock.guest ? 10 + view.spot : 2) : 1) : null), clean: (x) => (x === 1 || x === 2 || (Number.isInteger(x) && x >= 10 && x < 10 + SEATS * FLOORS) ? x : null),
  msgKind: 'sdg', onMsg: () => { clearTimeout(giftT); giftT = setTimeout(() => view?.sync(), 300 + Math.random() * 1500); }, // 누가 책상에 무엇을 놓음 (무엇인지는 서버에서 받음)
  away: (p) => !!p.sd, whoRow: (p) => (p.sd ? { where: p.sd >= 2 ? '독서실에서 공부 중' : '독서실에 있음' } : null),
  spots: { study: () => { load().catch(() => {}); plazaApi.walkNear(FRONT, enter); } },
  nearE: () => near, takesOver: () => !!cut, noWalk: () => !!cut,
  yieldTo: shut, frame, hidden: () => { offPin(); if (cut) shut(); },
});
export const studyDebug = { enter, shut, resume, FRONT, get view() { return view; }, get cut() { return cut; }, get keep() { return run; } };
