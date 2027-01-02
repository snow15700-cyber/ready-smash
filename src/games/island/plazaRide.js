// 🚗 섬 드라이브를 광장에 붙이는 곳 (docs/dev/plaza/redesign.md '섬 드라이브') — 새 광장 섬(ISLE)에서만
//  전시대 창의 [섬 드라이브](carup/plazaCarup.js) → drive.js(처음 탈 때 불러옴) · F 타고 내리기 · 아래 안내줄 · 보기용 차가 피할 사람들
//  남에게 보이기: 광장 칸 'dv'(1 = 운전 중 → 광장 캐릭터는 안 그림) + 광장 소식 'iv'(키가 바뀔 때만, village/carLink.js) → 받는 쪽 = rideOthers.js
//  친구 차 타기: 멈춘 차 옆에서 F → 'dv' = { c: 운전자, s: 자리 } → ridePals.js
import * as THREE from 'three';
import { ISLE } from './flag.js';
import { PLAZA } from '../../arena-plaza.js';
import { account, myEquip } from '../../account.js';
import { initAudio } from '../../audio.js';
import { islandGarage } from '../../campusIsland.js';
import { hud } from '../../ui/hud.js';
import { IS_MOBILE, esc, world } from '../../ui/state.js';
import { addon, addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { myLook, readyLook } from '../carup/carLook.js';
import { snowFight } from '../../xmas/snowball.js';
import { createCarSender, goodId, goodSeat, packStand } from '../village/carLink.js';
import { packHit } from '../village/carBump.js';
import { GATE, ISLE_WAY } from './rideWay.js';
import { farBridgeAt, farGate } from '../village/farVillage.js';

let lib = null, drv = null, busy = false, bar = null, pin = null, near = false, helpT = 0, barKey = '', obsN = 0;
const keys = new Set(), v = new THREE.Vector3();
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const load = () => (lib ||= import('./drive.js').catch((e) => { lib = null; throw e; }));
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
const riding = () => !!pals?.on, inCar = () => !!drv?.on || riding();
const free = () => !inCar() && !busy && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && !document.querySelector('.howto-pop:not(.hidden)') && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !addons().some((a) => a.id !== 'iride' && a.takesOver?.());
const traffic = () => PLAZA.isle?.cars || null;

/* 👥 남에게 알리기 · 남의 차 (redesign.md '섬 드라이브' 2단계) */
const GAP = 80, ASK = 3000, LAG = Math.min(2000, +new URLSearchParams(location.search).get('lag') || 0); // 살펴보는 간격 ms · 차 소식을 못 받았을 때 되묻기 ms · ?lag=200 = 느린 인터넷 흉내
let others = null, pals = null, othersP = null, crowd = new Set(), tellT = 0, askT = 0, stillKey = '', wakeT = -1e9, resentT = -1e9, inbox = [], shown = false; // shown = 남의 화면에 내 차가 있음
const tell = (m) => { if (crowd.size) { const q = { ...m, k: 'iv' }; if (LAG) setTimeout(() => plazaApi.send(q), LAG); else plazaApi.send(q); } };
const sender = createCarSender((m) => tell({ ...m, a: 'cr' }), ISLE_WAY), again = () => { sender.reset(); stillKey = ''; };
const awake = () => performance.now() - wakeT < 1500; // 광장이 보이는 중
function onMsg(m, p) {
  if (m.a === 'go') { if (riding() && pals.driver === p.id && !cross && Number.isInteger(m.n) && m.n >= 1 && m.n <= 9) crossWith(p.id, m.n); return; } // 🌉 내가 탄 차가 다리로 감
  if (m.a === 'q') { if (performance.now() - resentT > 1500 && (!Array.isArray(m.to) || m.to.includes(plazaApi.myId?.()))) { resentT = performance.now(); again(); } return; }
  if (!awake() || !traffic()) return; if (others) { others.onMsg(m, p); return; }
  if (m.a !== 'cr' && m.a !== 'cs') return; inbox.push([m, p, performance.now()]); if (inbox.length > 40) inbox.shift();
  needOthers();
}
function needOthers() { // 남이 달리거나 친구 차에 타면 그때 불러옴
  othersP ||= Promise.all([import('./rideOthers.js'), import('./ridePals.js'), readyLook()]).then(([L, R]) => {
    others = L.createRideOthers({ root: plazaApi.view.root, me: spot, onChange: () => plazaApi.refresh?.(), onHit: struck });
    pals = R.createPals({ api: plazaApi, look: myEquip, others, host: () => drv?.host() || null, tell: () => told(), fp: fpNow, hideMe, say: (t) => hud.toast(t, 2000), onUI: (u) => { palU = u; draw(null); }, onSeat });
    for (const [q, w, t] of inbox) if (performance.now() - t < 1200) others.onMsg(q, w); inbox = []; ask();
  }).catch((e) => { othersP = null; console.error('[섬 드라이브]', e); });
}
/* 🌉 다리로 몰고 가면 겨울 마을로 (rideCross.js 안개 + home/plazaHome.js 막·마을). 운전자가 다리에 들어서면 탄 친구에게 'go' { n: 마을 번호 } → 저마다 자기 화면에서 같이 */
let cross = null, bar3 = 0, coming = false; // bar3 = 차단기 0~1 · coming = 마을에서 차로 돌아오는 중(아직 막 뒤)
const fpNow = () => (cross?.pull > 0.15 ? 0 : plazaApi.view.fpK), hideMe = () => !!cross && plazaApi.view.fpK > 0.5 && cross.pull < 0.55, // hideMe = 1인칭에서 카메라가 뒤로 빠지는 동안 내 뒤통수가 가리지 않게
  home = () => addon('home'), canCross = () => !cross && !!home()?.crossOk?.();
const crossFx = () => import('./rideCross.js');
function makeCross(M, groups, end) { // 끝나면(마을로 넘어감·빠른 매치 등으로 끊김) 차는 전시대로
  cross = M.createCross({ groups, end, done: () => { cross = null; leaveCar(); } }); plazaApi.view.setRide({ after: (cam) => cross?.after(cam) }); return cross;
}
/* 🌉 마을에서 차로 돌아옴 (home/plazaHome.js leave): 막 뒤에서 차를 다리에 세워 두고 → 안개가 걷히며 달려 들어와 → 그대로 직접 운전. ride = 👥 친구 차 { driver, seat } */
const setComing = (v) => { if (ISLE) coming = !!v; };
async function comeBack(ride, end) {
  const M = await readyCross(); if (!M || !traffic()) throw new Error('다리');
  const done = (why) => { cross = null; coming = false; if (why !== 'home') { leaveCar(); ended(); } else { helpT = performance.now() + 9000; told(); draw(null); } }, V = plazaApi.view;
  pals?.clear(); others?.clear(); again(); askT = 0;
  if (ride) {
    needOthers(); await othersP; if (!pals) throw new Error('친구 차'); pals.come(ride.driver, ride.seat); const t0 = performance.now(), x = GATE[0] - 14, y = farBridgeAt(x)[1], eye = new THREE.Vector3(x, y + 1.2, GATE[1]);
    cross = M.createCross({ back: true, groups: () => pals.bodies(ride.driver), end, done, settled: () => true, ready: () => waitPal(ride.driver, t0) });
    V.setRide({ x, z: GATE[1], y, yaw: -Math.PI / 2, speed: 0, eye, roll: 0, step: palStep, after: (cam) => cross?.after(cam) });
  } else {
    await Promise.all([load(), readyLook()]); await makeDrv(); drv.home(); drv.comeIn();
    cross = M.createCross({ back: true, groups: () => [drv.body, drv.me, ...(pals?.bodies(plazaApi.myId?.()) || [])], end, done, settled: () => drv?.mode !== 'cross', onGo: () => { coming = false; drv.goIn(); told(); } });
    V.setRide({ after: (cam) => cross?.after(cam) });
  }
  document.body.classList.add('isle-ride'); offPin(); return cross;
}
async function waitPal(id, t0) { // 막 뒤에서 친구 차가 나타날 때까지 → 앉았나
  while (cross && !cross.over) { if (pals.here) return true; if (!pals.on || performance.now() - t0 > (plazaApi.people?.().get(id)?.dv ? 20000 : 10000)) return false; await new Promise((r) => setTimeout(r, 60)); } return false;
}
let crossM = null; const readyCross = () => crossFx().then((M) => (crossM = M)).catch(() => null);
function startCross() { // drive.js: 내 차가 다리 앞길에 들어섬
  const my = plazaApi.myId?.(), n = home().crossTown(); if (pals?.guests.length) tell({ a: 'go', n });
  home().crossDrive((end) => makeCross(crossM, () => (drv ? [drv.body, drv.me, ...(pals?.bodies(my) || [])] : []), end), n);
}
function crossWith(id, n) { const b = pals.bye(); if (!b) return; if (!canCross() || !crossM) { pals.quit(); return; } home().crossDrive((end) => makeCross(crossM, () => pals.bodies(id), end), n, b); }
function gateFrame(dt) { // 🚧 다리로 가는 차가 다가오면 차단기를 올림 (전시대 창에서 떠나는 장면은 그쪽이 정함)
  if (!cross && document.body.classList.contains('trip-on')) { bar3 = 0; return; }
  const mine = drv?.on && drv.atGate(), up = !!cross || (mine && canCross()) || (!!others?.size && others.gate()) || traffic().gate(); if (mine && !crossM) readyCross();
  const q = Math.min(1, Math.max(0, bar3 + (up ? dt / 0.5 : -dt / 0.8))); if (q !== bar3) farGate.set((bar3 = q));
}

/* 👥 친구 차에 앉음·내림 */
let palU = null, moved = 0, pulledOut = false, palCar = null; // palU = 안내줄 · moved = 이번 장면에 이미 굴렸나(친구 차에 탄 동안은 카메라보다 먼저) · palCar = 옆에 멈춘 친구 차의 운전자
const palRide = () => { const m = pals.mine; return m && m.eye && { x: pals.st.x, z: pals.st.z, y: m.y, yaw: m.yaw, speed: Math.min(1.3, Math.max(0, m.v) / 12), eye: m.eye, roll: m.roll, step: palStep }; };
function palStep() { const n = performance.now(), dt = Math.min(0.1, (n - was) / 1000); moved = 1; others.tick(dt, plazaApi.people()); pals.tick(dt); const r = riding() && palRide(); if (r) plazaApi.view.setRide(r); }
function onSeat(on, p, yaw) {
  const V = plazaApi.view, cam = world.camera, from = [cam.position.clone(), V.camLook(), cam.fov];
  if (on) { coming = false; document.body.classList.add('isle-ride'); offPin(); told(); return; }
  V.setRide(null); document.body.classList.remove('isle-ride'); palU = null; draw(null); if (pulledOut) { told(); return; }
  plazaApi.jump(p); const f = V.figs.get(plazaApi.myId?.()); if (f) f.yaw = yaw; told(); V.blendFrom(...from, 0.8);
}
function getIn(id) { // 옆에 멈춘 친구 차에 탐
  if (!free() || !pals) return; if (pals.full(id)) { hud.toast('자리가 꽉 찼어요', 1800); return; } initAudio();
  const V = plazaApi.view, cam = world.camera, from = [cam.position.clone(), V.camLook(), cam.fov]; readyCross(); home()?.crossReady?.(); if (!pals.sit(id)) return;
  pals.tick(0); const r = palRide(); if (r) { V.setRide(r); V.blendFrom(...from, 0.9); }
}
const spot = () => { const c = drv?.on ? drv.spot : riding() ? pals.st : null, p = c ? [c.x, c.z] : plazaApi.pos?.(); return p || [0, 0]; };
const ask = (to) => { askT = performance.now() + ASK; tell(to ? { a: 'q', to } : { a: 'q' }); };
function struck(p, h, at, vol) { // 남의 차에 누가 치임 (닿았는지는 운전자 화면이 정함)
  const V = plazaApi.view, f = V.figs.get(h.id), mine = h.id === plazaApi.myId?.(); if (!f?.disp || Math.hypot(f.disp[0] - at[0], f.disp[1] - at[1]) > 14 || (mine ? inCar() || plazaApi.seat?.() || addons().some((a) => a.takesOver?.()) : !f.c.group.visible)) return;
  if (snowFight.knock?.(h.id, -Math.sin(h.yaw), -Math.cos(h.yaw), h.p, 2.1, vol) && mine) { hud.toast(`${p.nick || '친구'}님 차에 부딪혔어요`, 1800); addon('guards')?.hit('hurt'); } // 🦺 주차 담당이 챙기러 옴
}
function link(now, dt) { // 매 프레임: 알리기 · 남의 차 굴리기
  const P = plazaApi.people?.(); if (!P) return; const slept = !awake(); wakeT = now;
  if (slept) { if (!coming) { pals?.clear(); others?.clear(); } again(); }
  if (now > tellT) {
    tellT = now + GAP; const ids = new Set([...P.keys()].filter((id) => id !== plazaApi.myId?.())); let fresh = false; for (const id of ids) if (!crowd.has(id)) fresh = true; crowd = ids; if (fresh) again(); // 새로 온 사람이 있으면 지금 모습을 한 번 더
    if (slept) ask(); else if (now > askT) { const lost = [...P.values()].filter((p) => p.dv === 1 && !p.hid && ids.has(p.id) && !others?.has(p.id)).map((p) => p.id); if (lost.length) ask(lost); else askT = now + 1000; }
    if (!crowd.size) again(); else {
      const w = drv?.wire(), s = !w && drv?.parked;
      if (w) { stillKey = ''; shown = true; sender.tick(w, crowd.size); } else {
        sender.reset(); if (s) { const m = packStand(s), key = JSON.stringify(m); if (key !== stillKey) { stillKey = key; shown = true; tell({ ...m, a: 'cs' }); } } else if (shown) { shown = false; tell({ a: 'cs' }); } // 전시대로 되돌림 = 치움
      }
    }
  }
  if (!others) { for (const p of P.values()) if (p.dv?.c && !p.hid && p.id !== plazaApi.myId?.()) needOthers(); return; }
  if (moved) moved = 0; else { others.tick(dt, P); pals.tick(dt); }
}

/* 광장에 서 있는 다른 사람 (차에 치일 수 있는) */
function people(me = false) {
  const V = plazaApi.view, my = plazaApi.myId?.(), P = plazaApi.people?.(), L = [];
  for (const [id, f] of V.figs) { if (!f.disp || (id === my ? !me : !f.c.group.visible || P?.get(id)?.seat)) continue; L.push({ id, x: f.disp[0], z: f.disp[1] }); }
  return L;
}
async function makeDrv() { // 내 차 (고른 차나 강화 모습이 바뀌면 새로)
  const id = (account.loggedIn && account.home?.car) || 'roadster', lk = myLook(id);
  if (drv && (drv.id !== id || drv.lk !== lk)) { drv.dispose(); drv = null; }
  const { createIsleDrive } = await load(); drv ||= createIsleDrive({ traffic: traffic(), keys, look: myEquip, carId: id, lk, people, onUI: draw, onOut: out, tell, fp: fpNow, hideMe, canCross: () => !!crossM && canCross(), onCross: startCross, others: () => others?.blocks().filter((c) => c.move) || [], otherCars: () => others?.cars() || [], onHit: (id, h, self) => { if (self) addon('guards')?.hit('did'); const { k, ...m } = packHit(id, h); tell({ ...m, a: 'ch' }); } });
}
async function go() { // 전시대에서 출발 · 길가에 세운 차 다시 타기
  if (!ISLE || !free() || !traffic()) return; initAudio(); busy = true;
  try {
    await Promise.all([load(), readyLook(), readyCross()]); busy = false; if (!free()) return;
    await makeDrv();
    home()?.crossReady?.(); keys.clear(); drv.start(); helpT = performance.now() + 14000; document.body.classList.add('isle-ride'); offPin(); told(); draw(null);
  } catch (e) { busy = false; console.error('[섬 드라이브]', e); stow(); hud.toast('차를 꺼내지 못했어요. 다시 눌러 주세요', 2400); }
}
const told = () => { plazaApi.sendInfo?.(); plazaApi.refresh?.(); };
function out(p, yaw) { // 내림: 그 자리에 서서 걸어 다님
  ended(); plazaApi.jump(p); const f = plazaApi.view.figs.get(plazaApi.myId?.()); if (f) f.yaw = yaw; told();
}
function leaveCar() { cross?.dispose(); if (riding()) { pulledOut = true; pals.quit(); pulledOut = false; } if (drv?.on) stow(); } // 다른 화면·다른 자리로 불려 감
function ended() { document.body.classList.remove('isle-ride'); keys.clear(); }
function stow() { if (!drv || drv.mode === 'home') return; const was = drv.on; drv.home(); ended(); offPin(); if (was) told(); } // 차를 전시대로

/* 아래 안내줄: 빠르기 · 알아서 한 바퀴 · 내리기 */
function draw(u) {
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'isle-bar'; document.body.append(bar);
    bar.addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.c; if (k === 'lap') drv?.lap(); else if (k === 'off') { if (riding()) pals.off(); else drv?.off(); } else if (k === 'jump') drv?.jump(); });
    const jet = (on) => (e) => { if (e.target.closest?.('[data-c="boost"]') || !on) drv?.boost(on); }; bar.addEventListener('pointerdown', jet(true)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (IS_MOBILE) drv?.boost(false); }); bar.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  bar.classList.toggle('on', inCar());
  if (palU && !drv?.on) { barKey = ''; bar.classList.remove('help'); bar.innerHTML = `<div><span class="ib-pal">${esc(palU.pal)}님 차</span><button type="button" data-c="off">${IS_MOBILE ? '' : '<kbd>F</kbd>'}${palU.want ? '멈추면 내려요' : '내리기'}</button></div>`; return; }
  if (!u) { barKey = ''; return; }
  const kb = (t) => (IS_MOBILE ? '' : `<kbd>${t}</kbd>`), key = `${u.out}|${u.tour}|${u.stop}|${u.gate}|${!!u.boost}|${u.jump}`;
  if (key !== barKey) {
    barKey = key; bar.innerHTML = `<p class="ib-help">${u.gate ? '이대로 다리를 건너면 겨울 마을이에요' : IS_MOBILE ? '[알아서 한 바퀴]를 누르면 섬을 돌아요' : `W 앞으로 · S 멈춤과 뒤로 · A D 핸들 · ${u.jump ? 'B' : 'Space'} 빵빵${crowd.size ? ' · 세우면 친구가 탈 수 있어요' : ''}`}</p><div><span class="ib-kmh"><b></b> km/h</span>${u.out ? '' : `<button type="button" data-c="lap">${kb('H')}${u.tour ? '직접 운전' : '알아서 한 바퀴'}</button><button type="button" data-c="off">${kb('F')}${u.stop ? '멈추면 내려요' : '내리기'}</button>${u.boost ? `<button type="button" data-c="boost">${kb('Shift')}부스터</button>` : ''}${u.jump ? `<button type="button" data-c="jump">${kb('Space')}점프</button>` : ''}`}</div>`;
  }
  bar.querySelector('b').textContent = u.kmh; bar.querySelector('[data-c="boost"]')?.classList.toggle('on', u.boost === 2);
  bar.classList.toggle('help', u.gate || performance.now() < helpT);
}

const offPin = () => { near = false; pin?.classList.remove('on'); };
function pinFrame() { // 세워 둔 내 차·멈춘 친구 차 옆: F 타기
  if (inCar()) { if (near) offPin(); return; }
  let c = drv?.near() ? drv.spot : null; palCar = null; if (!c && pals && others.size) { pals.at(plazaApi.pos()); palCar = pals.near(); if (palCar) c = others.at(palCar); } // 내 차가 먼저, 다음은 옆에 멈춘 친구 차
  near = !!c && free(); if (!near) { pin?.classList.remove('on'); return; }
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: `${IS_MOBILE ? '' : '<kbd>F</kbd>'}<span></span>` }); pin.onclick = () => (palCar ? getIn(palCar) : go()); document.body.append(pin); }
  const text = palCar ? `${plazaApi.people().get(palCar)?.nick || '친구'}님 차 타기` : '내 차 타기', tx = pin.querySelector('span'); if (tx.textContent !== text) tx.textContent = text;
  pin.classList.add('on'); const s = Math.max(0.62, Math.min(1.4, innerWidth / 1600, innerHeight / 900)); pin.style.setProperty('--s', s.toFixed(3)); v.set(c.x, c.y + 1.5, c.z); plazaApi.view.root.localToWorld(v).project(world.camera);
  const x = v.z < 1 ? (v.x * 0.5 + 0.5) * innerWidth : innerWidth / 2, y = v.z < 1 ? (0.5 - v.y * 0.5) * innerHeight : innerHeight * 0.6; pin.style.transform = `translate(${Math.max(16, Math.min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(120 * s, Math.min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}
let was = 0;
function frame() {
  const T = traffic(); if (!T || !plazaApi.view) return; const n = performance.now(), dt = Math.min(0.1, (n - was) / 1000); was = n;
  if (obsN++ % 6 === 0) T.men = [...people(!inCar() && !addons().some((a) => a.noBrake?.())), ...(addon('residents')?.walkers?.() || [])].map((p) => ({ x: p.x, z: p.z, half: 0.28, nose: 0.28, man: true })); // 보기용 차가 앞에서 서 줄 사람들 (0.1초마다)
  link(n, dt); const b = drv?.block, L = others?.blocks() || []; T.obs = b ? [...T.men, ...L, b] : L.length ? [...T.men, ...L] : T.men; T.duo = (others?.size || 0) + (drv?.on ? 1 : 0) > 1;
  T.hush = !!cross || coming || document.body.classList.contains('trip-on'); T.hold = !!(drv?.on && drv.atGate()) || !!(others?.size && others.gate()); // 🌉 사람이 다리를 쓰는 동안 보기용 차는 비킴
  if (drv && drv.mode !== 'home') { if (islandGarage.car?.visible && !document.body.classList.contains('trip-on')) islandGarage.car.visible = false; drv.rest(dt); }
  gateFrame(dt); pinFrame();
}

if (ISLE) {
  const ok = (e) => drv?.on && !typing(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat && !drv?.on && (near || riding()) && !typing(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) { if (riding()) pals.off(); else if (free()) { if (palCar) getIn(palCar); else go(); } else return; e.preventDefault(); return; }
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
    key: 'dv', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 섬을 운전하는 중 · { c: 운전자 id, s: 자리 } = 친구 차에 탐 · 2 = 마을에서 차로 돌아오는 중
    state: () => (coming ? 2 : drv?.on ? 1 : pals?.state || null), clean: (x) => (x === 2 ? 2 : x && typeof x === 'object' ? (goodId(x.c) && goodSeat(x.s) ? { c: x.c, s: x.s } : null) : x ? 1 : null), away: (p) => !!p.dv || !!others?.has(p.id) || !!pals?.has(p.id), msgKind: 'iv', onMsg, whoRow: (p) => (p.dv === 1 ? { where: '차로 섬을 도는 중' } : p.dv === 2 ? { where: '차로 돌아오는 중' } : p.dv ? { where: `${plazaApi.people?.().get(p.dv.c)?.nick || (p.dv.c === plazaApi.myId?.() ? '내' : '친구')}${p.dv.c === plazaApi.myId?.() ? '' : '님'} 차에 타고 있어요` } : null),
    noEmote: (p) => (p ? !!p.dv : inCar() ? '차에서 내린 뒤에 할 수 있어요' : null),
    takesOver: inCar, noWalk: inCar, yieldTo: leaveCar, frame, hidden: () => { offPin(); leaveCar(); },
    at: () => (inCar() ? spot() : null), mine: () => { const b = drv?.on && drv.block; return b ? { x: b.x, z: b.z, half: b.half, v: b.v, yaw: drv.debug.D.yaw } : null; }, // 차에 탄 내 자리 · 내가 모는 차 (🦺 guards)
    parked: () => { const b = !drv?.on && drv?.parked && drv.block; return b ? { x: b.x, z: b.z, half: b.half, nose: b.nose, yaw: drv.parked.yaw, body: drv.body } : null; }, // 길가에 세워 둔 내 차
    go, stow, canBack: () => ISLE && !!traffic(), setComing, comeBack, prep: () => load().catch(() => {}), // 전시대 창(plazaCarup.js)이 부름
  });
}
export const rideDebug = { go, stow, get drv() { return drv; }, get traffic() { return traffic(); }, get others() { return others; }, get pals() { return pals; }, get cross() { return cross; }, getIn, keys };
