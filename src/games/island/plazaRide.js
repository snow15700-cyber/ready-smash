// 🚗 섬 드라이브를 광장에 붙이는 곳 (docs/dev/plaza/redesign.md '섬 드라이브') — 새 광장 섬(ISLE)에서만
//  전시대 창의 [섬 드라이브](carup/plazaCarup.js) → drive.js(처음 탈 때 불러옴) · F 타고 내리기 · 아래 안내줄 · 보기용 차가 피할 사람들
//  남에게 보이기: 광장 칸 'dv'(1 = 운전 중 → 광장 캐릭터는 안 그림) + 광장 소식 'iv'(키가 바뀔 때만, village/carLink.js) → 받는 쪽 = rideOthers.js. 친구 태우기는 다음 단계
import * as THREE from 'three';
import { ISLE } from './flag.js';
import { PLAZA } from '../../arena-plaza.js';
import { account, myEquip } from '../../account.js';
import { initAudio } from '../../audio.js';
import { islandGarage } from '../../campusIsland.js';
import { hud } from '../../ui/hud.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { myLook, readyLook } from '../carup/carLook.js';
import { snowFight } from '../../xmas/snowball.js';
import { createCarSender, packStand } from '../village/carLink.js';
import { packHit } from '../village/carBump.js';
import { ISLE_WAY } from './rideWay.js';

let lib = null, drv = null, busy = false, bar = null, pin = null, near = false, helpT = 0, barKey = '', obsN = 0;
const keys = new Set(), v = new THREE.Vector3();
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const load = () => (lib ||= import('./drive.js').catch((e) => { lib = null; throw e; }));
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
const free = () => !drv?.on && !busy && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && !document.querySelector('.howto-pop:not(.hidden)') && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !addons().some((a) => a.id !== 'iride' && a.takesOver?.());
const traffic = () => PLAZA.isle?.cars || null;

/* 👥 남에게 알리기 · 남의 차 (redesign.md '섬 드라이브' 2단계) */
const GAP = 80, ASK = 3000, LAG = Math.min(2000, +new URLSearchParams(location.search).get('lag') || 0); // 살펴보는 간격 ms · 차 소식을 못 받았을 때 되묻기 ms · ?lag=200 = 느린 인터넷 흉내
let others = null, othersP = null, crowd = new Set(), tellT = 0, askT = 0, stillKey = '', wakeT = -1e9, resentT = -1e9, inbox = [], shown = false; // shown = 남의 화면에 내 차가 있음
const tell = (m) => { if (crowd.size) { const q = { ...m, k: 'iv' }; if (LAG) setTimeout(() => plazaApi.send(q), LAG); else plazaApi.send(q); } };
const sender = createCarSender((m) => tell({ ...m, a: 'cr' }), ISLE_WAY), again = () => { sender.reset(); stillKey = ''; };
const awake = () => performance.now() - wakeT < 1500; // 광장이 보이는 중
function onMsg(m, p) {
  if (m.a === 'q') { if (performance.now() - resentT > 1500 && (!Array.isArray(m.to) || m.to.includes(plazaApi.myId?.()))) { resentT = performance.now(); again(); } return; }
  if (!awake() || !traffic()) return; if (others) { others.onMsg(m, p); return; }
  if (m.a !== 'cr' && m.a !== 'cs') return; inbox.push([m, p, performance.now()]); if (inbox.length > 40) inbox.shift();
  othersP ||= Promise.all([import('./rideOthers.js'), readyLook()]).then(([L]) => {
    others = L.createRideOthers({ root: plazaApi.view.root, me: spot, onChange: () => plazaApi.refresh?.(), onHit: struck }); for (const [q, w, t] of inbox) if (performance.now() - t < 1200) others.onMsg(q, w); inbox = []; ask();
  }).catch((e) => { othersP = null; console.error('[섬 드라이브]', e); });
}
const spot = () => { const c = drv?.on ? drv.spot : null, p = c ? [c.x, c.z] : plazaApi.pos?.(); return p || [0, 0]; };
const ask = (to) => { askT = performance.now() + ASK; tell(to ? { a: 'q', to } : { a: 'q' }); };
function struck(p, h, at, vol) { // 남의 차에 누가 치임 (닿았는지는 운전자 화면이 정함)
  const V = plazaApi.view, f = V.figs.get(h.id), mine = h.id === plazaApi.myId?.(); if (!f?.disp || Math.hypot(f.disp[0] - at[0], f.disp[1] - at[1]) > 14 || (mine ? drv?.on || plazaApi.seat?.() || addons().some((a) => a.takesOver?.()) : !f.c.group.visible)) return;
  if (snowFight.knock?.(h.id, -Math.sin(h.yaw), -Math.cos(h.yaw), h.p, 2.1, vol) && mine) hud.toast(`${p.nick || '친구'}님 차에 부딪혔어요`, 1800);
}
function link(now, dt) { // 매 프레임: 알리기 · 남의 차 굴리기
  const P = plazaApi.people?.(); if (!P) return; const slept = !awake(); wakeT = now;
  if (slept) { others?.clear(); again(); }
  if (now > tellT) {
    tellT = now + GAP; const ids = new Set([...P.keys()].filter((id) => id !== plazaApi.myId?.())); let fresh = false; for (const id of ids) if (!crowd.has(id)) fresh = true; crowd = ids; if (fresh) again(); // 새로 온 사람이 있으면 지금 모습을 한 번 더
    if (slept) ask(); else if (now > askT) { const lost = [...P.values()].filter((p) => p.dv && !p.hid && ids.has(p.id) && !others?.has(p.id)).map((p) => p.id); if (lost.length) ask(lost); else askT = now + 1000; }
    if (!crowd.size) again(); else {
      const w = drv?.wire(), s = !w && drv?.parked;
      if (w) { stillKey = ''; shown = true; sender.tick(w, crowd.size); } else {
        sender.reset(); if (s) { const m = packStand(s), key = JSON.stringify(m); if (key !== stillKey) { stillKey = key; shown = true; tell({ ...m, a: 'cs' }); } } else if (shown) { shown = false; tell({ a: 'cs' }); } // 전시대로 되돌림 = 치움
      }
    }
  }
  others?.tick(dt, P);
}

/* 광장에 서 있는 다른 사람 (차에 치일 수 있는) */
function people(me = false) {
  const V = plazaApi.view, my = plazaApi.myId?.(), P = plazaApi.people?.(), L = [];
  for (const [id, f] of V.figs) { if (!f.disp || (id === my ? !me : !f.c.group.visible || P?.get(id)?.seat)) continue; L.push({ id, x: f.disp[0], z: f.disp[1] }); }
  return L;
}
async function go() { // 전시대에서 출발 · 길가에 세운 차 다시 타기
  if (!ISLE || !free() || !traffic()) return; initAudio(); busy = true;
  try {
    const [{ createIsleDrive }] = await Promise.all([load(), readyLook()]); busy = false; if (!free()) return;
    const id = (account.loggedIn && account.home?.car) || 'roadster', lk = myLook(id);
    if (drv && (drv.id !== id || drv.lk !== lk)) { drv.dispose(); drv = null; }
    drv ||= createIsleDrive({ traffic: traffic(), keys, look: myEquip, carId: id, lk, people, onUI: draw, onOut: out, tell, others: () => others?.blocks().filter((c) => c.move) || [], otherCars: () => others?.cars() || [], onHit: (id, h) => { const { k, ...m } = packHit(id, h); tell({ ...m, a: 'ch' }); } });
    keys.clear(); drv.start(); helpT = performance.now() + 14000; document.body.classList.add('isle-ride'); offPin(); told(); draw(null);
  } catch (e) { busy = false; console.error('[섬 드라이브]', e); stow(); hud.toast('차를 꺼내지 못했어요. 다시 눌러 주세요', 2400); }
}
const told = () => { plazaApi.sendInfo?.(); plazaApi.refresh?.(); };
function out(p, yaw) { // 내림: 그 자리에 서서 걸어 다님
  ended(); plazaApi.jump(p); const f = plazaApi.view.figs.get(plazaApi.myId?.()); if (f) f.yaw = yaw; told();
}
function ended() { document.body.classList.remove('isle-ride'); keys.clear(); }
function stow() { if (!drv || drv.mode === 'home') return; const was = drv.on; drv.home(); ended(); offPin(); if (was) told(); } // 차를 전시대로

/* 아래 안내줄: 빠르기 · 알아서 한 바퀴 · 내리기 */
function draw(u) {
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'isle-bar'; document.body.append(bar);
    bar.addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.c; if (k === 'lap') drv?.lap(); else if (k === 'off') drv?.off(); else if (k === 'jump') drv?.jump(); });
    const jet = (on) => (e) => { if (e.target.closest?.('[data-c="boost"]') || !on) drv?.boost(on); }; bar.addEventListener('pointerdown', jet(true)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (IS_MOBILE) drv?.boost(false); }); bar.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  bar.classList.toggle('on', !!drv?.on); if (!u) { barKey = ''; return; }
  const kb = (t) => (IS_MOBILE ? '' : `<kbd>${t}</kbd>`), key = `${u.out}|${u.tour}|${u.stop}|${!!u.boost}|${u.jump}`;
  if (key !== barKey) {
    barKey = key; bar.innerHTML = `<p class="ib-help">${IS_MOBILE ? '[알아서 한 바퀴]를 누르면 섬을 돌아요' : `W 앞으로 · S 멈춤과 뒤로 · A D 핸들 · ${u.jump ? 'B' : 'Space'} 빵빵`}</p><div><span class="ib-kmh"><b></b> km/h</span>${u.out ? '' : `<button type="button" data-c="lap">${kb('H')}${u.tour ? '직접 운전' : '알아서 한 바퀴'}</button><button type="button" data-c="off">${kb('F')}${u.stop ? '멈추면 내려요' : '내리기'}</button>${u.boost ? `<button type="button" data-c="boost">${kb('Shift')}부스터</button>` : ''}${u.jump ? `<button type="button" data-c="jump">${kb('Space')}점프</button>` : ''}`}</div>`;
  }
  bar.querySelector('b').textContent = u.kmh; bar.querySelector('[data-c="boost"]')?.classList.toggle('on', u.boost === 2);
  bar.classList.toggle('help', performance.now() < helpT);
}

const offPin = () => { near = false; pin?.classList.remove('on'); };
function pinFrame() { // 세워 둔 차 옆: F 내 차 타기
  if (!drv || drv.on) { if (near) offPin(); return; }
  near = drv.near() && free(); if (!near) { pin?.classList.remove('on'); return; }
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: `${IS_MOBILE ? '' : '<kbd>F</kbd>'}<span>내 차 타기</span>` }); pin.onclick = go; document.body.append(pin); }
  pin.classList.add('on'); const s = Math.max(0.62, Math.min(1.4, innerWidth / 1600, innerHeight / 900)), c = drv.spot; pin.style.setProperty('--s', s.toFixed(3)); v.set(c.x, c.y + 1.5, c.z); plazaApi.view.root.localToWorld(v).project(world.camera);
  const x = v.z < 1 ? (v.x * 0.5 + 0.5) * innerWidth : innerWidth / 2, y = v.z < 1 ? (0.5 - v.y * 0.5) * innerHeight : innerHeight * 0.6; pin.style.transform = `translate(${Math.max(16, Math.min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(120 * s, Math.min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}
let was = 0;
function frame() {
  const T = traffic(); if (!T || !plazaApi.view) return; const n = performance.now(), dt = Math.min(0.1, (n - was) / 1000); was = n;
  if (obsN++ % 6 === 0) T.men = people(!drv?.on).map((p) => ({ x: p.x, z: p.z, half: 0.28, nose: 0.28, man: true })); // 보기용 차가 앞에서 서 줄 사람들 (0.1초마다)
  link(n, dt); const b = drv?.block, L = others?.blocks() || []; T.obs = b ? [...T.men, ...L, b] : L.length ? [...T.men, ...L] : T.men; T.duo = (others?.size || 0) + (drv?.on ? 1 : 0) > 1;
  if (drv && drv.mode !== 'home') { if (islandGarage.car?.visible && !document.body.classList.contains('trip-on')) islandGarage.car.visible = false; drv.rest(dt); }
  pinFrame();
}

if (ISLE) {
  const ok = (e) => drv?.on && !typing(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat && !drv?.on && near && free() && !typing(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); go(); return; }
    if (!ok(e)) return; const k = KEYS[e.code];
    if (k) { if (e.code.startsWith('Arrow')) e.preventDefault(); if (drv.mode !== 'tour' || !e.repeat) keys.add(k); return; }
    if (e.code === 'Space' || e.code === 'KeyB') { e.preventDefault(); if (!e.repeat && !(e.code === 'Space' && drv.jump())) drv.horn(); return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (!e.repeat) drv.boost(true); return; }
    if (e.repeat) return; if (e.code === 'KeyF') drv.off(); else if (e.code === 'KeyH') drv.lap();
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) keys.delete(k); if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') drv?.boost(false); });
  document.addEventListener('visibilitychange', () => { const w = document.hidden && crowd.size && drv?.wire(); if (w) sender.halt(w); }); // 창이 가려짐 → 남의 화면에서 혼자 계속 달리지 않게
  addEventListener('blur', () => { keys.clear(); drv?.boost(false); });
  registerAddon({
    id: 'iride',
    key: 'dv', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 섬을 운전하는 중
    state: () => (drv?.on ? 1 : null), clean: (x) => (x ? 1 : null), away: (p) => !!p.dv || !!others?.has(p.id), msgKind: 'iv', onMsg, whoRow: (p) => (p.dv ? { where: '차로 섬을 도는 중' } : null),
    noEmote: (p) => (p ? !!p.dv : drv?.on ? '차에서 내린 뒤에 할 수 있어요' : null),
    takesOver: () => !!drv?.on, noWalk: () => !!drv?.on, yieldTo: () => { if (drv?.on) stow(); }, frame, hidden: () => { offPin(); if (drv?.on) stow(); },
    go, stow, prep: () => load().catch(() => {}), // 전시대 창(plazaCarup.js)이 부름
  });
}
export const rideDebug = { go, stow, get drv() { return drv; }, get traffic() { return traffic(); }, get others() { return others; }, keys };
