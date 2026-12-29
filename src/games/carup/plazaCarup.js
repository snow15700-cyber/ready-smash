// 🚗 광장 서쪽 섬 강화 전시대 (docs/dev/carup.md 4-1): 가운데 = 내 차(또는 지금 강화 중인 차) · 뒤 = 상위 3대 · 누르면 고르는 창 → 강화 창
//  · 판정은 서버(account.carupEnhance)가 하고, 받은 결과로 연출(forgeAnim.js)만 돌림 → 다른 사람에겐 'cu' 메시지로 같은 연출
//  · 바닥·자리는 plazaStage.js(광장에 합침), 세워 둔 차는 idleCar.js(합친 차), 연출 중인 차만 진짜 튜닝카
import * as THREE from 'three';
import { account, carupAchDone, carupEnhance, carupGift, carupMe, carupTop3, commuteMe, loadHome, saveHomeCar } from '../../account.js';
import { createEngine, initAudio, playUI } from '../../audio.js';
import { islandGarage } from '../../campusIsland.js';
import { ISLAND_SHOW } from '../../campusLayout.js';
import { hud } from '../../ui/hud.js';
import { addon, addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { gotAch } from '../../ui/titles.js';
import { world } from '../../ui/state.js';
import { HOME_CARS } from '../home/homeCars.js';
import { ISLE } from '../island/flag.js';
import { PARK_K } from '../village/carMesh.js';
import { farGate } from '../village/farVillage.js';
import { closeChoice, createPanel, guardOf, openChoice, SHORT_NAME } from './carupPanel.js';
import { buildTunedCar } from './carTuner.js';
import { applyForgeFrame, createForgeFx, getAnimPlan } from './forgeAnim.js';
import { forgeSound } from './forgeSound.js';
import { dressLive, idleCar } from './idleCar.js';
import { CM_CAR_PRICE } from '../commute/rules.js';
import { CARUP_CARS, CARUP_LEVELS, MAX_LEVEL } from './levels.js';
import { tellNews } from './news.js';
import { DENT_DROP, ENHANCE_TABLE, PROTECT_MIN_LV } from './rules.js';

const S = ISLAND_SHOW, IDS = CARUP_CARS.map((c) => c.id), YAW = Math.PI, ORDER = 40; // ORDER = 암전 판 그리는 순서 (이보다 뒤에 그린 것만 환함)
const NEAR_X = S.x + 34.6, RANGE = [0, 18, 18, 30, 999]; // 이보다 서쪽에 오면 차를 세움 · 등급마다 암전이 닿는 거리(m) — 1~4강 없음 · 은 섬 · 금 다리 · 백금 광장 전체 (사용자 확정)
const TOP_EVERY = 5 * 60e3;
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const V = () => new THREE.Vector3();

let P = null; // 3D (처음 섬 가까이 왔을 때 만듦)
let panel = null, open = '', sel = 'roadster', guard = false, busy = false, failed = false, paint = null, pickN = 0, wantCar = '', saving = Promise.resolve(); // open = '' | 'choice'(고르는 창) | 'up'(강화 창) · sel = 강화 창에서 보는 차
let top = [], topAt = -1e9, topWait = false, meFor = null, meWait = false, meAt = -1e9; // 상위 3대 · 내 정보를 읽은 사람
const shows = []; // 지금 하는 강화들 [{ id, nick, car, plan, t0, at, mine }]
let cur = null; // 가운데에 보이는 강화

// ── 3D 준비
function plaque() {
  const c = document.createElement('canvas'); c.width = 448; c.height = 128;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); sp.scale.set(2.45, 0.7, 1); sp.renderOrder = ORDER + 6; sp.userData.noBake = true;
  let key = '';
  return { sp, set(a, b, line = '#efe0c266', col = '#ffd48a') {
    const k = a + '|' + b + line + col; if (k === key) return; key = k;
    const g = c.getContext('2d'); g.clearRect(0, 0, 448, 128); g.fillStyle = 'rgba(30,24,45,.94)'; g.beginPath(); g.roundRect(6, 6, 436, 116, 10); g.fill(); g.lineWidth = 4; g.strokeStyle = line; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#efe0c2'; g.font = '600 36px "Pretendard Variable", Pretendard, sans-serif'; g.fillText(a, 224, 44, 416); g.fillStyle = col; g.font = '700 32px "Pretendard Variable", Pretendard, sans-serif'; g.fillText(b, 224, 88, 416); t.needsUpdate = true;
  } };
}
function build() {
  const view = plazaApi.view, root = new THREE.Group(); root.name = 'carup'; root.position.set(S.x, S.h + 0.01, S.z); root.rotation.y = Math.PI / 2; root.scale.setScalar(PARK_K); view.root.add(root);
  const mid = new THREE.Group(); root.add(mid); islandGarage.car = mid; // 가운데 세워 둔 차 (차 타고 떠나는 장면이 숨김)
  const slots = S.rear.map((R, i) => {
    const g = new THREE.Group(); g.position.set(R.x, R.h + 0.03, R.z); g.rotation.y = -Math.PI / 2; g.scale.setScalar(PARK_K); view.root.add(g);
    const p = plaque(), on = { v: false }; p.sp.position.set(R.x, R.h + (i ? 1.95 : 2.2), R.z); view.addSign(p, () => !on.v || !!P?.cap.on); // 가까우면 흐리게·거품 안이면 숨김
    return { g, p, on, car: null, key: '' };
  });
  const cap = plaque(); cap.on = false; cap.sp.scale.set(3.1, 0.89, 1); cap.sp.position.set(S.x, 3.35, S.z); view.addSign(cap, () => !cap.on); // 구경꾼에게 보이는 '누가 몇 강 도전'
  P = { root, mid, midCar: null, midKey: '', slots, cap, fx: null, dark: null, aurora: null, cam: new THREE.PerspectiveCamera(), live: {}, night: -1 };
}
// 강화 연출용 (처음 강화할 때만 만듦): 빛·파편 + 화면 어둡게 하는 판 + 백금 오로라
const DARK = { none: 0x060814, silver: 0x070c22, gold: 0x140c24, platinum: 0x050b20, gloom: 0x2a303c };
function buildFx() {
  if (P.fx) return;
  P.fx = createForgeFx(P.root, { x: 0, y: 0, z: 0 });
  P.fx.root.traverse((o) => { if (o.material) { o.material.fog = false; o.material.transparent = true; o.renderOrder += ORDER + 3; } });
  P.fx.reset(); P.fx.root.visible = false;
  P.dark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, a: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform vec3 c; uniform float a; void main(){ gl_FragColor = vec4(c, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  P.dark.frustumCulled = false; P.dark.renderOrder = ORDER; P.dark.visible = false; world.scene.add(P.dark);
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  for (let x = 0; x < 512; x += 2) { const a = (x / 512) * Math.PI * 2, k = Math.max(0.15, 0.5 + 0.3 * Math.sin(a * 2) + 0.25 * Math.sin(a * 5 + 1.2)), q = g.createLinearGradient(0, 64, 0, 0); q.addColorStop(0, 'rgba(45,212,191,0)'); q.addColorStop(0.14, `rgba(60,215,220,${k.toFixed(2)})`); q.addColorStop(0.5, `rgba(110,231,183,${(k * 0.6).toFixed(2)})`); q.addColorStop(1, 'rgba(160,140,255,0)'); g.fillStyle = q; g.fillRect(x, 0, 2, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  P.aurora = new THREE.Mesh(new THREE.CylinderGeometry(120, 120, 60, 40, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  P.aurora.renderOrder = ORDER + 1; P.aurora.frustumCulled = false; P.aurora.visible = false; world.scene.add(P.aurora);
}

// ── 세워 둔 차
const mine = () => (account.loggedIn && meFor === account.player?.id ? account.carup : null);
const carOf = (id) => mine()?.cars.find((c) => c.car_id === id) || null;
const homeCar = () => (account.loggedIn && account.home?.car) || 'roadster'; // 내 차 = 타고 다니는 차·전시대에 서는 차·집 옆 차고 차 (SQL 139·156)
const owned = (id) => id === 'roadster' || !!account.cmSave?.cars?.includes(id) || !!carOf(id)?.owned; // 09시에서 가진 차
function setIdle(holder, slot, id, lv, dented) {
  const key = id ? `${id}:${lv}:${dented ? 1 : 0}` : ''; if (slot.key === key) return false;
  slot.key = key; slot.car?.dispose(); slot.car = null; if (!id) return true;
  slot.car = idleCar(id, { level: lv, dented, renderer: world.renderer, order: ORDER + 2 }); slot.car.night(farGate.night.value); holder.add(slot.car.g); return true;
}
const midSlot = { key: '', car: null };
function idleFrame(now) { // 한 프레임에 한 대씩만 새로 지음
  if (account.loggedIn && !mine() && now - (P.since ||= now) < 4) return; // 내 단계를 읽는 동안은 기다림
  settled = true;
  const id = open === 'up' ? sel : homeCar(), c = carOf(id);
  if (setIdle(P.mid, midSlot, id, c?.lv || 1, !!c?.dented)) return;
  for (let i = 0; i < 3; i++) {
    const s = P.slots[i], e = top[i];
    if (!setIdle(s.g, s, e?.car, e?.lv, e?.dented)) continue;
    s.on.v = !!e; if (e) s.p.set(`${i + 1}위 · ${e.nick}`, `${SHORT_NAME[e.car]} ${e.lv}강${e.dented ? ' · 찌그러짐' : ''}`, e.dented ? '#ff9a94' : ['#ffd48a', '#cfe0f2', '#d98a4e'][i], e.dented ? '#ff9a94' : '#ffd48a');
    return;
  }
}
const nightFrame = () => { const k = Math.max(farGate.night.value, P.dark?.visible ? Math.min(1, P.dark.material.uniforms.a.value * 1.6) : 0); if (Math.abs(k - P.night) > 0.02) { P.night = k; midSlot.car?.night(k); for (const s of P.slots) s.car?.night(k); } };

// ── 서버에서 읽기 (섬 가까이 왔을 때만)
const cleanTop = (rows) => (Array.isArray(rows) ? rows : []).filter((r) => r && IDS.includes(r.car_id) && r.lv >= 1 && r.lv <= MAX_LEVEL).slice(0, 3).map((r) => ({ nick: String(r.nick || '').slice(0, 10), car: r.car_id, lv: r.lv | 0, dented: !!r.dented }));
function loadTop() { if (topWait) return; topWait = true; topAt = performance.now(); carupTop3().then((r) => { if (r) top = cleanTop(r); }).catch(() => {}).finally(() => { topWait = false; }); }
function loadMe() {
  if (meWait || !account.loggedIn) return; meWait = true; meAt = performance.now(); const who = account.player?.id;
  carupMe().then((r) => { failed = r.status !== 'ok'; if (!failed) { meFor = who; if (!shows.length) top = cleanTop(r.top3); } }).catch(() => { failed = true; }).finally(() => { meWait = false; draw(); drawChoice(); });
}

// ── 강화 창 열고 닫기
const draw = () => { if (panel && open === 'up') panel.render({ data: mine(), coins: account.player?.coins || 0, car: sel, ride: homeCar(), guard, busy, playing: !!cur?.mine, fail: failed }); };
const drawChoice = () => { if (open === 'choice') paint?.({ guest: !account.loggedIn, car: homeCar(), fail: failed, cars: account.home && account.cmSave ? HOME_CARS.map(({ id }) => { const c = carOf(id); return { id, own: owned(id), lv: IDS.includes(id) ? c?.lv || 1 : 0, dented: !!c?.dented }; }) : null }); };
export function openShowChoice(go) { // 전시대를 누름 (plazaHome.js spots.garage) → 카메라가 전시대 앞으로 + 고르는 창
  const view = plazaApi.view; if (open || plazaApi.busy?.() || plazaApi.seat?.()) return;
  if (!P) build();
  const isle = ISLE ? addon('iride') : null; isle?.stow(); isle?.prep(); // 섬 어딘가에 세워 둔 차는 전시대로
  initAudio(); playUI('click'); open = 'choice'; failed = false; document.body.classList.add('trip-on'); // 광장 단추 숨김 (home.css)
  const cam = world.camera; P.shot = { t: 0, pos: cam.position.clone(), look: view.camLook(), fov: cam.fov }; view.setCamOff(true);
  paint = openChoice({ up: openUp, car: pickCar, x: () => { playUI('click'); shut(); }, go: () => { playUI('click'); shut(); setTimeout(() => { if (!open && !plazaApi.busy?.()) go(); }, 700); }, ride: isle && (() => { playUI('click'); shut(); setTimeout(() => { if (!open) isle.go(); }, 500); }) }); // 카메라가 내게 돌아온 뒤 출발 (떠나는 장면이 그 자리에서 이어짐)
  drawChoice(); if (!account.loggedIn) return;
  loadMe(); Promise.all([account.home ? 0 : loadHome(), account.cmSave ? 0 : commuteMe()]).then(() => { if (!account.home || !account.cmSave) failed = true; }).catch(() => { failed = true; }).finally(drawChoice);
}
// 내 차 바꾸기: 바로 바뀌어 보이고 저장 — 안 되면 되돌림
async function pickCar(id) {
  if (!account.home || id === homeCar()) return;
  if (!owned(id)) { hud.toast(id === 'sleigh' ? '아직 없는 차예요. 눈썰매는 연말 출석 선물이에요' : `아직 없는 차예요. 09시의 [차]에서 ${CM_CAR_PRICE[id]}코인에 살 수 있어요`, 2400); return; }
  const was = account.home.car, n = ++pickN; playUI('click'); account.home.car = wantCar = id; draw(); drawChoice();
  const r = await (saving = saving.then(() => saveHomeCar(id)).catch(() => null)); // 빨리 여러 번 눌러도 누른 차례대로 저장
  if (n !== pickN) { if (account.home) account.home.car = wantCar; return; }
  if (r?.status === 'ok') return;
  if (account.home) account.home.car = was; draw(); drawChoice();
  hud.toast(r?.status === 'no_house' ? '아직은 집이 있어야 차를 바꿀 수 있어요' : MSG[r?.status] || '잠깐 연결이 안 돼요. 다시 눌러 주세요', 2400);
}
function openUp() { // 고르는 창 → 강화 창
  if (open !== 'choice' || !account.loggedIn) return;
  closeChoice(); playUI('click'); open = 'up'; failed = false;
  panel ||= createPanel({ close: () => { if (!busy) { playUI('click'); shut(); } }, pick: (id) => { sel = id; guard = false; playUI('click'); draw(); }, ride: () => pickCar(sel), guard: () => { guard = !guard; playUI('click'); draw(); }, go: enhance, reload: loadMe });
  const h = homeCar(); sel = IDS.includes(h) ? h : 'roadster'; guard = false;
  loadMe(); draw(); panel.show(true); askGift();
}
// 🎁 부품 선물 알림 (173): 강화 창을 처음 열 때 딱 한 번 — 한 번만은 서버가 지킴. 받아 온 사이 창을 닫았거나 연출 중이면 다음에 보여 줌
let gift = { of: null, n: 0, wait: false };
async function askGift() {
  const who = account.player?.id; if (gift.of === who) { showGift(); return; } if (gift.wait) return; gift.wait = true;
  const r = await carupGift().catch(() => null); gift.wait = false; if (r?.status !== 'ok') return; // 안 되면 다음에 열 때 다시
  gift.of = who; gift.n = r.parts | 0; if (gift.n > 0 && account.player?.id === who) loadMe(); showGift();
}
function showGift() { if (!(gift.n > 0) || gift.of !== account.player?.id || open !== 'up' || busy) return; playUI('click'); panel.giftOn(gift.n); gift.n = 0; }
function shut(blend = true) { // 창을 닫고 카메라를 나에게
  if (!open) return; open = ''; closeChoice(); panel?.giftOff(); panel?.show(false); document.body.classList.remove('trip-on');
  const cam = world.camera, view = plazaApi.view; if (blend && P.shot) view.blendFrom(cam.position, P.look || view.camLook(), cam.fov, 0.9); view.setCamOff(false); P.shot = null;
}
const MSG = { no_session: '로그인이 풀렸어요. 다시 로그인해 주세요', not_owned: '아직 없는 차예요', max_lv: '이미 가장 높은 단계예요', bad_protect: `보호는 ${PROTECT_MIN_LV}강부터 할 수 있어요`, no_ticket: '새로고침한 뒤 다시 눌러 주세요', price: '보호 값이 바뀌었어요. 다시 확인해 주세요', no_parts: '부품이 모자라요', shop_closed: '지금은 상점을 잠시 닫았어요. 코인은 그대로예요', no_coins: '코인이 모자라요', guest: '로그인하면 강화할 수 있어요' };
const oops = (r) => { hud.toast(MSG[r?.status] || '잠깐 연결이 안 돼요. 다시 눌러 주세요', 2400); loadMe(); };

// ── 강화: 서버 판정 → 연출
const live = (id, lv, dented) => { const c = buildTunedCar(id, { level: lv, dented }); dressLive(c, world.renderer, ORDER + 2); c.root.rotation.order = 'YXZ'; c.root.visible = false; P.root.add(c.root); return c; };
const warm = (list) => { // 새 재질을 미리 데워 둠 (시작할 때 멈칫 없게) — 오래 걸리면 그냥 시작
  if (!world.renderer.compileAsync) return Promise.resolve();
  const vis = list.map((o) => o.visible); list.forEach((o) => { o.visible = true; }); let p; try { p = world.renderer.compileAsync(P.root, world.camera, world.scene); } catch { p = null; } list.forEach((o, i) => { o.visible = vis[i]; });
  return Promise.race([Promise.resolve(p).catch(() => {}), new Promise((f) => { setTimeout(f, 1200); })]);
};
const giveAch = (r) => { if (carupAchDone(r)) { gotAch({ status: 'ok', new: r.new }); draw(); } }; // 🏅 새 업적은 연출이 끝난 뒤에 알림 (157)
async function enhance() {
  const c = carOf(sel); if (busy || !c?.owned || c.lv >= MAX_LEVEL) return;
  const id = sel, g = guardOf(mine().wallet, c.lv, account.player?.coins || 0), price = guard && g.can ? g.cost : 0, was = { lv: c.lv, dented: !!c.dented };
  busy = true; draw(); initAudio(); buildFx();
  const a = live(id, was.lv, was.dented), ready = warm([a.root, P.fx.root]);
  const r = await carupEnhance(id, price).catch(() => null);
  if (r?.status !== 'ok') { a.dispose(); busy = false; oops(r); draw(); return; }
  if (r.from_lv !== was.lv) { a.dispose(); busy = false; hud.toast(`${r.to_lv}강이 됐어요`, 2400); giveAch(r); draw(); return; } // 다른 창에서 단계가 바뀌어 있었음 → 연출 없이
  await ready; if (!open) { a.dispose(); busy = false; topAt = -1e9; giveAch(r); return; }
  const res = { ok: r.ok, fromLv: r.from_lv, toLv: r.to_lv, drop: r.drop, protected: r.protected, dented: r.dented, becameDented: r.became_dented, recovered: r.recovered, usedProtection: r.used_ticket };
  plazaApi.send?.({ k: 'cu', c: IDS.indexOf(id), f: r.from_lv, t: r.to_lv, u: r.used_ticket ? 1 : 0, b: was.dented ? 1 : 0 });
  const plan = getAnimPlan(r.from_lv, res); tellNews('', account.nick, id, plan, true);
  shows.push({ id: '', nick: '나', car: id, plan, t0: performance.now(), mine: true, start: a, got: r });
}
// 남이 보낸 강화 (모양·숫자를 확률표와 맞춰 확인 — 보기만 하는 것이라 코인·기록과 상관없음)
function cleanShow(m) {
  const { c, f, t, u, b } = m; if (!Number.isInteger(c) || !IDS[c] || !Number.isInteger(f) || f < 1 || f >= MAX_LEVEL || !Number.isInteger(t)) return null;
  const was = b === 1, prot = u === 1 && f >= PROTECT_MIN_LV, drops = ENHANCE_TABLE[f].failDrops || [];
  if (t === f + 1) return { ok: true, fromLv: f, toLv: t, drop: 0, protected: false, dented: false, becameDented: false, recovered: was, usedProtection: prot };
  if (prot) return t === f ? { ok: false, fromLv: f, toLv: f, drop: 0, protected: true, dented: was, becameDented: false, recovered: false, usedProtection: true } : null;
  if (t < 1 || t > drops.length || !drops[t - 1]) return null;
  const dent = f - t >= DENT_DROP; return { ok: false, fromLv: f, toLv: t, drop: f - t, protected: false, dented: was || dent, becameDented: dent, recovered: false, usedProtection: false };
}
function onMsg(m, from) {
  const res = cleanShow(m); if (!res) return;
  const plan = getAnimPlan(res.fromLv, res); tellNews(from.id, from.nick, IDS[m.c], plan, false); // 멀리 있어도 소식은 받음
  if (!P || shows.some((s) => s.id === from.id) || shows.length > 12) return;
  shows.push({ id: from.id, nick: from.nick, car: IDS[m.c], plan, t0: performance.now(), mine: false });
}
const best = () => shows.reduce((a, s) => (!a || s.mine || (!a.mine && (s.plan.fromLv > a.plan.fromLv || (s.plan.fromLv === a.plan.fromLv && s.t0 > a.t0))) ? s : a), null); // 내 것 먼저 → 가장 높은 단계(동률이면 최근, 사용자 확정)
function begin(s) {
  stopShow(); cur = s; buildFx(); const r = s.plan.res, d0 = r.recovered || (r.protected ? r.dented : r.dented && !r.becameDented);
  s.start ||= live(s.car, r.fromLv, d0); s.end = r.toLv === r.fromLv ? s.start : live(s.car, r.toLv, r.dented);
  P.fx.reset(); P.fx.root.visible = true; s.snd = forgeSound(s.plan); if (s.mine) { s.eng = createEngine(0.45); draw(); }
}
function stopShow() {
  if (!cur) return; cur.snd?.stop(); cur.eng?.stop(); cur.start?.dispose(); if (cur.end !== cur.start) cur.end?.dispose(); cur.start = cur.end = cur.eng = null;
  P.fx.reset(); P.fx.root.visible = false; P.dark.visible = P.aurora.visible = false; P.cap.on = false; cur = null;
}
function finish(s) {
  const own = s.mine; stopShow(); topAt = performance.now() - TOP_EVERY + (own ? 0 : 1500 + Math.random() * 3000); // 뒤 3대 다시 읽기 (여럿이 한꺼번에 안 부르게 조금씩 늦춰서)
  if (!own) return; busy = false; panel?.anim(null, null); giveAch(s.got);
  if (!guardOf(mine()?.wallet, carOf(s.car)?.lv || 1, account.player?.coins || 0).can) guard = false; draw(); showGift();
}
const LINE = (s, h) => { const r = s.plan.res, i = h.impact; return !i || i.text === '실패' ? `${r.fromLv} → ${r.fromLv + 1}강 도전${r.usedProtection ? ' · 코인 보호' : ''}` : r.ok ? `${r.toLv}강 성공${r.recovered ? ' · 복구' : ''}` : r.protected ? `코인 보호으로 ${r.fromLv}강 유지` : `${r.fromLv} → ${r.toLv}강${r.becameDented ? ' · 찌그러짐' : ''}`; };
function showFrame(nowMs, dt, me) {
  for (let i = shows.length - 1; i >= 0; i--) if (nowMs - shows[i].t0 > shows[i].plan.totalDur * 1000) { const s = shows[i]; shows.splice(i, 1); if (s === cur) finish(s); else s.start?.dispose(); }
  const b = best(); if (b !== cur) { if (b) begin(b); else stopShow(); }
  if (!cur) return null;
  const s = cur, t = (nowMs - s.t0) / 1000, far = Math.hypot(me[0] - S.x, me[1] - S.z);
  if (s.mine) P.cam.fov = 42;
  const f = applyForgeFrame({ fx: P.fx, carObj: null, padCenter: { x: 0, y: 0, z: 0 }, camera: s.mine ? P.cam : null, baseCam: s.mine ? baseCam() : null, spectatorView: !s.mine, plan: s.plan, t });
  P.fx.banner.visible = false; // 이름까지 나오는 우리 판(cap)·창 글자가 대신
  const now = f.swapLv === s.plan.res.toLv && s.end !== s.start && (f.swapLv !== s.plan.fromLv) ? s.end : s.start, k = f.carTransform;
  s.start.root.visible = now === s.start; if (s.end !== s.start) s.end.root.visible = now === s.end;
  now.root.position.set(k.x, k.y, k.z); now.root.rotation.set(k.rx, k.ry, k.rz); now.root.scale.set(k.sx, k.sy, k.sz); now.update(dt, nowMs / 1000, { drive: f.drive, boost: f.boost, doors: false, night: Math.max(farGate.night.value, f.blackout > 0.25 ? 1 : 0) });
  // 암전: 등급마다 닿는 거리 안에서만 (가장자리 4m는 스르륵) · 다른 콘텐츠가 화면을 맡은 동안(낚시 등)은 없음
  const reach = RANGE[s.plan.tier], off = !s.mine && (addons().some((a) => a.id !== 'carup' && a.takesOver?.()) || document.body.classList.contains('pz-bubble')), a = off ? 0 : f.blackout * ss((reach - far) / 4);
  P.dark.visible = a > 0.01; P.dark.material.uniforms.a.value = a * (f.skyTheme === 'gloom' ? 0.6 : 0.8); P.dark.material.uniforms.c.value.setHex(DARK[f.skyTheme] ?? DARK.silver);
  P.aurora.visible = a > 0.01 && f.skyTheme === 'platinum'; if (P.aurora.visible) { P.aurora.material.opacity = a * (0.75 + 0.25 * f.skyPulse); P.aurora.material.map.offset.x = nowMs * 0.00001; P.aurora.position.set(world.camera.position.x, 25, world.camera.position.z); }
  if (s.mine) { panel.anim(s.plan, f); s.eng?.set(f.drive ? Math.min(1, t / s.plan.chargeDur) : 0, f.drive ? 0.6 : 0); }
  P.cap.on = !s.mine && far < 45; if (P.cap.on) P.cap.set(`${s.nick} · ${SHORT_NAME[s.car]}`, LINE(s, f.hud), '#ffd48a');
  s.snd.frame(t, s.mine ? 1 : off ? 0 : 0.6 * ss((14 - far) / 8)); // 옆 사람 강화는 가까이(14m 안)에서만 작게
  if (f.hud.impact && s.said !== f.hud.impact.kind + f.hud.impact.text) { s.said = f.hud.impact.kind + f.hud.impact.text; if (!s.plan.res.ok && !s.plan.res.protected && (s.mine || far < 12)) playUI('lose'); } // 성공·보호 소리는 forgeSound.js
  return f;
}

// ── 강화 창 카메라 (전시대 기준 자리, 시안과 같은 구도: 차는 화면 왼쪽·창은 오른쪽)
const WIDE = { pos: [-2.4, 5.66, 15.2], target: [2.8, 1.0, -3.4] }, TALL = { pos: [0, 7.4, 17.5], target: [0, -2.4, 0] };
const upY = (tall) => (tall ? -2.6 : innerHeight < 560 ? -4 : -2); // 강화 창은 아래에 글이 있어 그만큼 아래를 봄 → 차가 위로
let lift = 0; // 0 = 고르는 창·연출 중 · 1 = 강화 창
const baseCam = () => { const tall = world.camera.aspect < 1.1, B = tall ? TALL : WIDE, [x, y, z] = B.target; return { pos: B.pos, target: [x, y + upY(tall) * ss(lift), z] }; };
const vA = V(), vB = V();
function camFrame(dt, playing) {
  const s = P.shot; if (!s) return; s.t = Math.min(1, s.t + dt / 1.0); lift = Math.max(0, Math.min(1, lift + (open === 'up' && !playing ? dt : -dt) / 0.6)); const cam = world.camera, C = P.cam, B = baseCam(), e = ss(s.t);
  if (!playing) { C.position.set(...B.pos); C.lookAt(...B.target); }
  P.root.localToWorld(vA.copy(C.position)); C.getWorldDirection(vB).multiplyScalar(16).add(C.position); P.root.localToWorld(vB);
  P.look ||= V(); cam.position.lerpVectors(s.pos, vA, e); P.look.lerpVectors(s.look, vB, e); cam.lookAt(P.look);
  const fov = s.fov + (42 - s.fov) * e; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

let last = 0;
// 로딩 창 뒤에서 미리: 전시대 + 세워 둘 차를 지어 숨겨 둠 → 광장 통째 준비(plazaWarm.js)가 셰이더·모양까지 올림. 처음 섬 가까이 갈 때 보임 (전과 같음)
let seen = false, settled = false;
export function carupPrep() {
  if (P || !plazaApi.view) return;
  try { build(); P.root.visible = false; setIdle(P.mid, midSlot, homeCar(), carOf(homeCar())?.lv || 1, false); } catch (e) { console.warn('[강화 전시대 미리 준비]', e); }
}
function frame(_, me) {
  if (!plazaApi.view) return;
  const near = me[0] < NEAR_X, ms = performance.now(), dt = Math.min(0.05, Math.max(0.001, (ms - (last || ms)) / 1000)); last = ms;
  if (!P) { if (!near) return; build(); }
  if (!seen) { if (!near && !open && !cur && !shows.length) return; seen = true; }
  const trip = !!addon('home')?.takesOver?.();
  if (near && !trip) {
    if (ms - topAt > TOP_EVERY && !shows.length) loadTop();
    if (account.loggedIn && meFor !== account.player?.id && ms - meAt > 8000) loadMe();
    if (!cur) idleFrame(ms / 1000);
  }
  const f = shows.length || cur ? showFrame(ms, dt, me) : null;
  P.root.visible = !trip; if (midSlot.car) midSlot.car.g.visible = !cur && settled;
  if (midSlot.car) midSlot.car.g.rotation.y += ((open ? YAW - 0.34 : YAW) - midSlot.car.g.rotation.y) * (midSlot.car.turned ? 1 - Math.exp(-dt * 5) : 1), midSlot.car.turned = true; // 창을 열면 연출과 같은 각도로 살짝 돌아섬
  nightFrame(); if (open) camFrame(dt, !!(f && cur?.mine));
}
function away() { // 광장이 안 보임 (경기·다른 화면) → 창·연출 정리
  if (open) shut(false); if (cur || shows.length) { const own = shows.find((s) => s.mine); for (const s of shows) if (s !== cur) s.start?.dispose(); shows.length = 0; cur?.snd?.hush(); stopShow(); if (own) { busy = false; giveAch(own.got); } }
}
registerAddon({
  id: 'carup', order: 5, msgKind: 'cu', onMsg, frame, hidden: () => { if (P && (open || cur || shows.length)) away(); },
  takesOver: () => !!open, noWalk: () => !!open, yieldTo: away,
  onStage: () => !!open || !!cur, // 전시대 위 안내 상자를 숨길 때 (home/garageSign.js)
});
addEventListener('keydown', (e) => { // 이 창이 떠 있을 때는 Esc를 먼저 받음 (빠른 채팅 줄·메뉴가 가로채지 않게)
  if (e.key !== 'Escape' || !open) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (panel?.giftOff()) return; if (!busy) shut();
}, true);
export const carupDebug = { get P() { return P; }, get cur() { return cur; }, shows, midSlot, openUp, closeUp: shut, openShowChoice, pickCar, enhance, onMsg, get top() { return top; }, state: () => ({ open, sel, guard, busy }), levels: CARUP_LEVELS };
