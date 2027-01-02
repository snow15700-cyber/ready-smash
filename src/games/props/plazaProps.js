// 광장 물건 상호작용 ②-1 (docs/dev/plaza.md 10장): 🚚 푸드트럭 · 🥤 자판기 · 🪑 앉기 (트럭 의자·광장 벤치·전망대 벤치)
//  · 사용자 확정 11/28: 메뉴 창 = 카드 4장 · 손에 든 모양 = 실제 크기(HOLD.A) · 앉기 = 쏙 앉기(SIT.A)
//  · 남들도 보임: 손에 든 음식·앉은 자리는 광장 상태 칸 'pr' 하나에 (바뀔 때만 sendInfo). 받는 쪽은 clean으로 목록에 있는 값만
//  · ②-2: 사기는 서버(supabase/49_plaza_food.sql pingpong_plaza_buy)가 코인을 빼고 효과를 적음 → 경기·혼자 하기·횟집 정산에 더해짐 (규칙 ./rules.js)
//    로그인 안 했으면 못 삼('로그인하면…'). 내 화면 왼쪽 위에 '☕ 대결 +30% · 8:12' 알약
import { watchIcons } from '../../emojiIcons.js';
import { uiScale } from '../../util.js';
import * as THREE from 'three';
import { account, plazaBuy } from '../../account.js';
import { playUI } from '../../audio.js';
import { EDGE_BENCHES, HALL, PIER, SPOTS, POND_BENCHES, TRAIL_BENCHES, toWorld } from '../../campusLayout.js';
import { VEND_OUT } from '../../campusProps.js';
import { hud } from '../../ui/hud.js';
import { renderMe } from '../../ui/login.js';
import { world } from '../../ui/state.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { FOOD_FX, foodSummary } from './rules.js';
import { EAT, FOOD, HOLD, TRUCK_MENU, foodIconURL, holdFood, makeFood, sitPose } from './models.js';
import { SEASON_WINTER, SEASON_XMAS } from '../../xmas/flag.js';
import { CAMPFIRE_SEATS } from '../../xmas/cozy.js';

const HOLD_STYLE = 'A', SIT_STYLE = 'A'; // 사용자 확정 (props.html 6번 · 9번)
const nowS = () => Date.now() / 1000;
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)); // 캐릭터 앞 = −z

// ── 앉는 자리: { x, z, y(앉는 면 높이), yaw(바라볼 쪽), stand(걸어갈 곳), group(같은 의자·벤치) } — 번호 = 목록 순서 (⚠️ 순서 바꾸지 않기: 남들과 번호로 주고받음)
const T = SPOTS.truck, TABLE = toWorld(T, -0.5, 2.6);
const BENCH_Y = 0.52; // 무료 모델 벤치(Bench_1, 길이 1.8m) 앉는 면 · 등받이는 벤치의 +z 쪽
export const SEATS = [];
// 🚚 트럭 탁자 의자 2개 (campusProps.js foodTruck: 탁자 (−0.5, 2.6), 의자 x −0.5 ± 0.85, 앉는 면 0.505)
for (const sx of [-1, 1]) {
  const [x, z] = toWorld(T, -0.5 + sx * 0.85, 2.6);
  SEATS.push({ x, z, y: 0.505, yaw: yawTo(x, z, TABLE[0], TABLE[1]), stand: toWorld(T, -0.5 + sx * 1.5, 2.6), group: 'truck' });
}
// 🪑 광장 가장자리 벤치 4개 (campusBuild.js: x ±21.6, z 9·20, 돌림 ±π/2 → 앉으면 광장 쪽을 봄). 벤치마다 2자리. 걸어가는 곳은 광장 안쪽
for (const [n, B] of EDGE_BENCHES.entries()) {
  for (const lx of [-0.42, 0.42]) {
    const [x, z] = toWorld(B, lx, 0.05);
    SEATS.push({ x, z, y: BENCH_Y, yaw: B.yaw, stand: toWorld(B, lx, -0.9), group: `b${n}` });
  }
}
// 🌊 전망대 데크 벤치 2개 (campusProps.js deck: 데크 안쪽 x ±5.2, z 0.4, 돌림 π → 바다를 봄). 데크 바닥 0.25m
for (const dx of [-5.2, 5.2]) {
  const D = SPOTS.deck;
  for (const lx of [-0.42, 0.42]) {
    const x = D.x + dx - lx, z = D.z + 0.4 - 0.05;
    SEATS.push({ x, z, y: 0.25 + BENCH_Y, yaw: Math.PI, stand: [x, D.z - 0.45], group: `d${dx}` });
  }
}
// ⚓ 항구 연결로 벤치 2개 (campusPier.js: x −16.6 · −12.6, z 40.35, 돌림 π → 바다를 봄). 바닥 높이 PIER.y
for (const bx of [-16.6, -12.6]) {
  for (const lx of [-0.42, 0.42]) {
    const x = bx - lx, z = 40.35 - 0.05;
    SEATS.push({ x, z, y: PIER.y + BENCH_Y, yaw: Math.PI, stand: [x, 41.25], group: `hb${bx}` });
  }
}
// 🔥 연말 모닥불 쉼터 벤치 2개 (docs/dev/xmas.md 3단계 — 끝에 붙여 기존 좌석 번호 보존)
if (SEASON_WINTER) SEATS.push(...CAMPFIRE_SEATS);
// 🚶 둘레길 벤치 3개 (campusLayout.js TRAIL_BENCHES, xmas.md 8단계 — 영구). 맨 끝에 붙임(번호 보존). 걸어가는 곳 = 벤치 앞
for (const [n, B] of TRAIL_BENCHES.entries()) {
  for (const lx of [-0.42, 0.42]) {
    const [x, z] = toWorld(B, lx, 0.05);
    SEATS.push({ x, z, y: BENCH_Y, yaw: B.yaw, stand: toWorld(B, lx, -0.95), group: `tr${n}` });
  }
}

// 🌿 본관 아래 연못 정원 벤치 2개 (campusLayout.js POND_BENCHES) — 맨 끝에 붙임(번호 보존)
for (const [n, B] of POND_BENCHES.entries()) for (const lx of [-0.42, 0.42]) {
  const [x, z] = toWorld(B, lx, 0.05);
  SEATS.push({ x, z, y: HALL[2] + BENCH_Y, yaw: B.yaw, stand: toWorld(B, lx, -0.95), group: `pd${n}` });
}

// ── 내 상태 · 다른 사람 모습 ──
const me = { h: null, s: null, busy: false }; // h = [음식, 받은 시각(ms), 무늬] · s = 앉은 자리 번호
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function clean(v) {
  if (!v || typeof v !== 'object') return null;
  let h = null, s = null;
  if (Array.isArray(v.h) && Object.hasOwn(FOOD, v.h[0]) && fin(v.h[1]) && Math.abs(Date.now() - v.h[1]) < (EAT.life + 5) * 1000)
    h = [v.h[0], v.h[1], Number.isInteger(v.h[2]) ? Math.abs(v.h[2]) % 3 : 0];
  if (Number.isInteger(v.s) && v.s >= 0 && v.s < SEATS.length) s = v.s;
  return h || s != null ? { h, s } : null;
}
export const holding = () => me.h?.[0] || null; // 지금 손에 든 음식 (🥖 빵집이 씀)
const myState = () => (me.h || me.s != null ? { h: me.h, s: me.s } : null);
const send = () => plazaApi.sendInfo?.();

// 캐릭터마다 붙인 것: f.prop = { key, hold, sit, sitK, seat }
function holdOn(f, h) {
  const key = h ? h.join(':') : '';
  const P = (f.prop ||= { key: '', hold: null, sit: null, sitK: 0, seat: null });
  if (P.key === key) return P;
  P.hold?.drop(); P.hold = null; P.key = key;
  if (h) P.hold = holdFood(f.c, h[0], HOLD_STYLE, h[1] / 1000, h[2]);
  return P;
}
function seatTaken(i) {
  for (const p of plazaApi.people().values()) if (p.pr?.s === i) return true;
  return false;
}
// 같은 의자·벤치 묶음에서 비어 있는 자리 (누른 자리 → 가까운 순)
function freeSeat(i) {
  const S = SEATS[i];
  const list = SEATS.map((s, j) => j).filter((j) => SEATS[j].group === S.group && !seatTaken(j))
    .sort((a, b) => Math.hypot(SEATS[a].x - S.x, SEATS[a].z - S.z) - Math.hypot(SEATS[b].x - S.x, SEATS[b].z - S.z));
  return list.length ? list[0] : null;
}
function sitAt(i) {
  const j = freeSeat(i);
  if (j == null) { hud.toast('🪑 자리가 다 찼어요', 1600); return; }
  const S = SEATS[j];
  plazaApi.walkNear(S.stand, () => {
    if (seatTaken(j)) { hud.toast('🪑 누가 먼저 앉았어요', 1600); return; }
    me.s = j;
    playUI('click');
    send();
  });
}
// ⌨️ E로 앉기 (ui/plazaNearE.js): p에서 r(m) 안의 가장 가까운 빈자리 { d, go } 또는 null
export function seatAt(p, r) {
  let best = null, bd = r;
  SEATS.forEach((S, i) => { const d = Math.hypot(S.stand[0] - p[0], S.stand[1] - p[1]); if (d < bd && !seatTaken(i)) { bd = d; best = i; } });
  return best == null ? null : { d: bd, go: () => sitAt(best) };
}
function standUp() {
  if (me.s == null) return;
  me.s = null;
  send();
}

// ── 손에 들기 (날아가는 음식 → 손) ──
const flying = []; // { g, from, to(함수), t0, dur, then }
export function giveFood(id, fromWorld, { delay = 0, drop = false, yaw = 0, onGo = null } = {}) { // onGo = 떠날 때 부름. 그때까지 안 보임 (이모님이 들고 있는 동안)
  const seed = id === 'can' ? (Math.random() * 3) | 0 : 0;
  const g = makeFood(id, seed);
  g.position.copy(fromWorld); g.rotation.y = yaw; g.visible = !onGo;
  if (id === 'can') g.rotation.z = Math.PI / 2; // 누워서 떨어짐
  plazaApi.view.root.add(g);
  const f0 = performance.now() / 1000 + delay;
  flying.push({ g, id, seed, t0: f0, drop, from: fromWorld.clone(), dur: 0.55, onGo });
}
const handW = new THREE.Vector3();
function myHand() {
  const f = plazaApi.view.figs.get(plazaApi.myId());
  if (!f) return null;
  handW.set(HOLD.A.x, HOLD.A.y, HOLD.A.z);
  f.c.body.localToWorld(handW);
  return plazaApi.view.root.worldToLocal(handW);
}
function tickFlying(now) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const F = flying[i], g = F.g;
    g.userData.tick?.(now);
    let a = now - F.t0;
    if (F.drop) { // 🥤 자판기: 꺼내는 곳 안으로 툭 떨어져 '덜컹' → 잠깐 → 손으로
      if (a < 0) continue;
      if (a < 0.3) { const k = a / 0.3; g.position.y = F.from.y + 0.35 * (1 - k * k); continue; }
      if (!F.clunk) { F.clunk = true; g.position.y = F.from.y; playUI('clunk'); }
      if (a < 0.75) continue;
      a -= 0.75;
    } else if (a < 0) continue;
    const to = myHand();
    if (!to) continue;
    if (!g.visible) { g.visible = true; F.onGo(); }
    const k = Math.min(1, a / F.dur), e = k * k * (3 - 2 * k);
    g.position.lerpVectors(F.from, to, e); g.position.y += Math.sin(k * Math.PI) * 0.35;
    if (F.id === 'can') g.rotation.z = (Math.PI / 2) * (1 - e);
    if (k >= 1) {
      plazaApi.view.root.remove(g);
      flying.splice(i, 1);
      me.h = [F.id, Date.now(), F.seed];
      playUI('coin');
      send();
    }
  }
}

// ── 🚚 메뉴 창 (카드 4장, 화면 디자인 '탁구 색 + 유리') ──
const css = document.createElement('style');
css.textContent = `
#prop-pop { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 30; width: min(360px, calc(100vw - 32px));
  background: rgba(255,255,255,.22); border: 1px solid rgba(255,255,255,.55); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  border-radius: 18px; color: #fff; padding: 12px; box-shadow: 0 6px 24px rgba(30,40,80,.18); }
#prop-pop h3 { margin: 0 0 8px; font-family: Jua, sans-serif; font-size: 18px; font-weight: normal; text-shadow: 0 1px 2px rgba(0,0,0,.25); }
#prop-pop .x { position: absolute; right: 8px; top: 6px; border: 0; background: none; color: #fff; font-size: 20px; cursor: pointer; text-shadow: 0 1px 2px rgba(0,0,0,.3); }
#prop-pop .cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
#prop-pop .card { background: rgba(255,255,255,.9); color: #23304a; border: 0; border-radius: 14px; padding: 8px 6px; text-align: center; cursor: pointer; font: inherit; }
#prop-pop .card:hover { background: #fff; }
#prop-pop .card:disabled { opacity: .5; cursor: default; }
#food-pill { position: fixed; left: 24px; top: 72px; z-index: 12; display: inline-flex; align-items: center; gap: 6px; background: rgba(43,42,51,.55); color: #fff; border-radius: 999px; padding: 4px 12px 4px 4px; font: 700 13px/1.2 'Pretendard Variable', system-ui, sans-serif; backdrop-filter: blur(8px); pointer-events: none; }
#food-pill img { width: 24px; height: 24px; background: #fff; border-radius: 50%; }
@media (max-width: 700px) { #food-pill { left: 12px; top: 58px; font-size: 12px; } }
#prop-pop .card img { width: 58px; height: 58px; display: block; margin: 0 auto 2px; }
#prop-pop .card b { display: block; font-family: Jua, sans-serif; font-weight: normal; font-size: 16px; }
#prop-pop .card em { display: block; font-style: normal; font-size: 11px; color: #5a6a80; margin: 2px 0 6px; }
#prop-pop .coin { display: inline-flex; align-items: center; gap: 4px; border-radius: 999px; padding: 4px 12px; background: #e0333c; color: #fff; font: 700 13px/1.2 'Pretendard Variable', system-ui, sans-serif; }
#prop-pop .coin::before { content: ''; width: 12px; height: 12px; border-radius: 50%; background: #ff9a3d; box-shadow: inset 0 0 0 2px #fff6; }
#prop-pop .sm { margin-top: 8px; font-size: 12px; text-align: center; opacity: .9; text-shadow: 0 1px 2px rgba(0,0,0,.3); }
`;
document.head.appendChild(css);
let pop = null, icons = null;
// 그림: 음식 6가지 + 🍀 행운(⛲ 분수, 음식 아님 — 이모지 그림)
function foodIcons() {
  const o = Object.fromEntries(Object.keys(FOOD).map((id) => [id, foodIconURL(id)]));
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d'); x.font = '64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🍀', 48, 54);
  o.lucky = c.toDataURL();
  return o;
}
const emoOf = (id) => FOOD[id]?.emo || (id === 'lucky' ? '🍀' : '🍽️');
function closePop() { pop?.el.remove(); pop = null; }
function openTruck() {
  closePop();
  icons ||= foodIcons();
  const el = document.createElement('div'); el.id = 'prop-pop';
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  const coins = account.player?.coins ?? 0, cur = myFood();
  const note = !account.loggedIn ? '🔒 로그인하면 사 먹고 코인 효과를 받을 수 있어요'
    : cur ? `지금 ${emoOf(cur.id)} ${foodSummary(cur.id)} 중 · 새로 사면 바뀌어요 (효과는 하나만)` : '효과는 한 번에 하나 · 경기·혼자 하기·낚시 판매 코인에 붙어요';
  el.innerHTML = `<button class="x">×</button><h3>${SEASON_XMAS ? '🎄 연말 간식 트럭' : SEASON_WINTER ? '겨울 간식 트럭' : '🚚 간식 트럭'}</h3><div class="cards">${TRUCK_MENU.map((id) => `<button class="card" data-id="${id}"${account.loggedIn && coins < FOOD_FX[id].price ? ' disabled' : ''}><img src="${icons[id]}" alt=""><b>${FOOD[id].name}</b><em>${FOOD[id].fx}</em><span class="coin">${FOOD_FX[id].price}</span></button>`).join('')}</div>
    <div class="sm">${note}</div>`;
  el.querySelector('.x').onclick = closePop;
  el.querySelectorAll('.card').forEach((b) => (b.onclick = () => buyTruck(b.dataset.id)));
  document.body.appendChild(el); watchIcons(el);
  pop = { el, at: plazaApi.pos() };
}
const COUNTER = (() => { const [x, z] = toWorld(T, -0.27, 1.35); return new THREE.Vector3(x, 1.3, z); })(); // 판매창 계산대 위
async function buyTruck(id) {
  if (me.busy) return;
  if (!account.loggedIn) { hud.toast('🔒 로그인하면 사 먹을 수 있어요', 2000); return; }
  closePop();
  playUI('click');
  me.busy = true;
  const r = await plazaBuy(id);
  setTimeout(() => (me.busy = false), 600);
  if (!bought(r)) return;
  const s = plazaApi.view.serveSnack?.(makeFood(id)); // 🚚 이모님이 내밀어 줌 (안 보이면 예전처럼 계산대에서 날아옴)
  if (s) giveFood(id, s.at, { delay: s.wait, yaw: s.yaw, onGo: s.release }); else giveFood(id, COUNTER, { delay: 0.1 });
  hud.toast(`${FOOD[id].emo} ${FOOD[id].name} · 10분 동안 ${foodSummary(id)}!`, 2400);
  // 받은 뒤 옆 탁자 빈 의자로 (사용자 확정 흐름: 판매창에서 받아 손에 듦 → 옆 탁자 의자에 앉기)
  setTimeout(() => {
    if (me.s != null || plazaApi.seat?.()) return;
    const i = SEATS.findIndex((s) => s.group === 'truck');
    if (freeSeat(i) != null) sitAt(i);
  }, s ? 1700 : 1000);
}
// 서버 결과 → 알림. 산 것이면 true
function bought(r) {
  if (r.status === 'ok') { renderMe(); return true; }
  if (r.status === 'coins') hud.toast(`🪙 코인이 모자라요 (${r.price}코인)`, 2000);
  else if (r.status === 'guest') hud.toast('🔒 로그인하면 살 수 있어요', 2000);
  else if (r.status !== 'busy') hud.toast('잠깐 연결이 안 돼요. 다시 눌러 주세요', 2000);
  return false;
}
// 지금 효과 중인 음식 { id, until(이 PC 시각 ms) } — 서버가 준 선수 정보(food·food_left)로
let foodSeen = null, foodCur = null;
function myFood() {
  const pl = account.loggedIn ? account.player : null;
  if (pl !== foodSeen) { foodSeen = pl; foodCur = pl?.food && pl.food_left > 0 ? { id: pl.food, until: Date.now() + pl.food_left * 1000 } : null; }
  return foodCur && foodCur.until > Date.now() ? foodCur : null;
}
// 왼쪽 위 알약 '☕ 대결 +30% · 8:12'
let pillEl = null, pillKey = '';
// 빠른 매치 판(#qm)이 같은 왼쪽 위에 있으면 그 바로 아래로 (겹침 고침 12/16)
let pillTop = '';
function placePill() {
  const qm = document.getElementById('qm');
  let top = '';
  if (qm && !qm.classList.contains('hidden') && qm.offsetParent !== null) {
    const b = qm.getBoundingClientRect(), z = uiScale();
    top = `${(b.bottom + 8) / z}px|${b.left / z}px`;
  }
  if (top === pillTop) return;
  pillTop = top;
  const [t, l] = top.split('|');
  for (const [k, v] of [['top', t], ['left', l]]) { if (v) pillEl.style[k] = v; else pillEl.style.removeProperty(k); }
}
function pillFrame(on) {
  const f = on ? myFood() : null;
  if (pillEl && f) placePill();
  const key = f ? `${f.id}|${Math.ceil((f.until - Date.now()) / 1000)}` : '';
  if (key === pillKey) return;
  pillKey = key;
  if (!f) { pillEl?.remove(); pillEl = null; pillTop = ''; return; }
  if (!pillEl) { pillEl = document.createElement('div'); pillEl.id = 'food-pill'; document.body.appendChild(pillEl); watchIcons(pillEl); placePill(); }
  const left = Math.ceil((f.until - Date.now()) / 1000);
  icons ||= foodIcons();
  pillEl.innerHTML = `<img src="${icons[f.id]}" alt="">${foodSummary(f.id)} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
// 판매창 앞에 서는 곳 (탁자와 트럭 사이는 좁아서 운전석 쪽 끝)
export const TRUCK_FRONT = toWorld(T, 1.05, 1.95);

// ── 🥤 자판기 ──
const V = SPOTS.vending;
export const VEND_FRONT = toWorld(V, -0.12, 1.25);
const VEND_CAN = (() => { const [x, z] = toWorld(V, VEND_OUT[0], 0.5); return new THREE.Vector3(x, VEND_OUT[1] - 0.12, z); })();
function useVending() {
  if (!account.loggedIn) { hud.toast(`🔒 로그인하면 뽑을 수 있어요 (🥫 ${FOOD_FX.can.price}코인 · 5분 동안 ${foodSummary('can')})`, 2400); return; }
  plazaApi.walkNear(VEND_FRONT, async () => {
    if (me.busy) return;
    me.busy = true;
    playUI('click');
    const r = await plazaBuy('can');
    setTimeout(() => (me.busy = false), 1400);
    if (!bought(r)) return;
    giveFood('can', VEND_CAN, { drop: true });
    if (r.lucky) setTimeout(() => { playUI('rare'); hud.toast('🎉 하나 더! 이번 캔은 공짜예요', 2600); }, 700);
    else setTimeout(() => hud.toast(`🥫 캔 음료 · 5분 동안 ${foodSummary('can')}!`, 2200), 700);
  });
}

// ── 누르기: 의자·벤치 (작은 상자) ──
function addSeatPicker() {
  const box = new THREE.Box3(), hit = new THREE.Vector3();
  plazaApi.view.addPicker((ray) => {
    let best = null;
    SEATS.forEach((S, i) => {
      box.min.set(S.x - 0.32, S.y - 0.5, S.z - 0.32); box.max.set(S.x + 0.32, S.y + 0.35, S.z + 0.32);
      if (ray.intersectBox(box, hit)) { const d = hit.distanceTo(ray.origin); if (!best || d < best.d) best = { d, click: () => sitAt(i) }; }
    });
    return best;
  });
}

// ── 매 프레임 ──
let built = false, lastRt = 0;
function frame(now, p, walking) {
  if (!built) { built = true; addSeatPicker(); }
  const t = nowS(), rt = performance.now() / 1000, dt = Math.min(0.1, rt - (lastRt || rt));
  lastRt = rt;
  if (me.s != null && walking) standUp(); // 걸으면 일어남
  if (me.h && Date.now() - me.h[1] > (EAT.life + 1.6) * 1000) { me.h = null; send(); } // 다 먹음
  if (pop && Math.hypot(p[0] - pop.at[0], p[1] - pop.at[1]) > 2.5) closePop(); // 걸어가면 창 닫기
  if (addon('fishing')?.spot?.()) { if (me.s != null) standUp(); }
  tickFlying(rt);
  pillFrame(true);
  const people = plazaApi.people(), myId = plazaApi.myId();
  for (const [id, f] of plazaApi.view.figs) {
    const st = id === myId ? myState() : people.get(id)?.pr || null;
    if (!st && !f.prop) continue;
    const P = holdOn(f, st?.h || null);
    const s = st?.s ?? null;
    if (s !== P.seat) {
      if (s != null) { P.sit?.stand(); P.sit = sitPose(f.c, SIT_STYLE, SEATS[s].y); P.seatIdx = s; P.seatY = SEATS[s].y; }
      P.seat = s;
    }
    // 앉기 ↔ 서기를 0.3초에 부드럽게 (서 있는 자리 → 의자 위)
    P.sitK = Math.max(0, Math.min(1, P.sitK + (s != null ? 1 : -1) * (dt / 0.3)));
    const g = f.c.group;
    if (P.hold) { P.hold.tick(t); if (!f.w || Math.hypot(f.w.to[0] - f.disp[0], f.w.to[1] - f.disp[1]) < 0.05) f.c.body.rotation.x = P.hold.nod; }
    if (P.sitK > 0 && P.seatIdx != null) {
      const S = SEATS[P.seatIdx], e = P.sitK * P.sitK * (3 - 2 * P.sitK), gy = g.position.y;
      P.sit.tick(rt, P.hold?.nod || 0);
      const sy = g.position.y; // sitPose가 정한 높이
      g.position.x += (S.x - g.position.x) * e; g.position.z += (S.z - g.position.z) * e;
      g.position.y = gy + (sy - gy) * e + Math.sin(P.sitK * Math.PI) * 0.12; // 폴짝
      let d = S.yaw - f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      g.rotation.y = f.yaw + d * e;
      if (P.sitK >= 1) f.yaw = S.yaw;
      if (P.sitK < 1 && s == null) f.c.body.rotation.x *= e;
    } else if (P.sit && s == null) { P.sit.stand(); P.sit = null; P.seatIdx = null; P.seatY = null; }
    if (!P.hold && !P.sit && P.key === '') f.prop = null;
  }
  tickFpFood(t, walking);
}

// ── 1인칭 손에 든 음식·음료 뷰모델 (커피·에이드·붕어빵·핫도그·캔·빵 6종, 탁구채·낚싯대는 안 보임) ──
const fp = { grp: null, item: null, holder: null, key: '' };
const fpEase = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
function clearFpFood() {
  if (fp.item && fp.holder) fp.holder.remove(fp.item);
  fp.item = null; fp.key = '';
  if (fp.grp) fp.grp.visible = false;
}
function tickFpFood(t, walking) {
  const cam = plazaApi.view?.cam, fpK = cam?.fpK || 0;
  const h = me.h;
  const show = fpK > 0.55 && !!h && !!plazaApi.view?.root?.visible;
  if (!show) { if (fp.grp) fp.grp.visible = false; return; }
  const age = t - h[1] / 1000;
  if (age > EAT.life + 0.35) { clearFpFood(); return; }
  if (!fp.grp) {
    fp.grp = new THREE.Group();
    fp.grp.name = 'fpFoodView';
    fp.holder = new THREE.Group();
    // 둥근 떠 있는 손(왼손 — 3인칭 음식 들기와 같은 쪽)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), new THREE.MeshLambertMaterial({ color: 0xf6f2ea }));
    hand.position.set(-0.045, -0.02, 0.02);
    fp.holder.add(hand);
    fp.grp.add(fp.holder);
    plazaApi.view.root.add(fp.grp);
  }
  const key = h.join(':');
  if (fp.key !== key) {
    if (fp.item) fp.holder.remove(fp.item);
    fp.item = makeFood(h[0], h[2]);
    fp.item.scale.setScalar(0.5);
    fp.holder.add(fp.item);
    fp.key = key;
  }
  fp.item.userData.tick?.(t);
  // 카메라 위치·방향에 딱 맞춤 (로컬 좌표: 왼쪽 아래 x -0.24, y -0.22, z -0.45)
  fp.grp.visible = true;
  fp.grp.position.copy(world.camera.position);
  fp.grp.quaternion.copy(world.camera.quaternion);
  const enter = Math.min(1, (fpK - 0.55) / 0.35);
  const eIn = enter * enter * (3 - 2 * enter);
  // 주기적으로 입 쪽으로 가져와 한 입/한 모금 먹는 모션 (holdFood와 같은 타이밍)
  const bites = Math.floor(age / EAT.every), ph = age - bites * EAT.every;
  let m = 0, dip = 0, chew = 0;
  if (age >= 1 && age <= EAT.life && ph < EAT.bite) {
    if (ph < 0.22) dip = Math.sin((ph / 0.22) * Math.PI);
    else if (ph < 0.45) m = fpEase((ph - 0.22) / 0.23);
    else if (ph < 0.75) { m = 1; chew = (ph - 0.45) / 0.3; }
    else m = 1 - fpEase((ph - 0.75) / 0.45);
  }
  const bobX = walking ? Math.sin(t * 8.5) * 0.008 * (1 - m) : 0;
  const bobY = walking ? Math.abs(Math.sin(t * 8.5)) * 0.01 * (1 - m) : Math.sin(t * 2.2) * 0.005 * (1 - m);
  const bx = -0.24 + (-0.03 + 0.24) * m + bobX;
  const by = -0.22 - (1 - eIn) * 0.22 + (-0.09 + 0.22) * m - dip * 0.025 + bobY;
  const bz = -0.45 + (-0.34 + 0.45) * m;
  fp.holder.position.set(bx, by, bz);
  fp.holder.rotation.set(0.18 + m * 0.32, 0.35 - m * 0.25, -m * 0.38);
  const size = age > EAT.life ? Math.max(0.01, 1 - (age - EAT.life) / 0.35) : 1 - 0.06 * Math.min(bites, 5);
  const sq = chew ? 1 - Math.sin(chew * Math.PI) * 0.08 : 1;
  fp.item.scale.set(0.5 * size / Math.sqrt(sq), 0.5 * size * sq, 0.5 * size / Math.sqrt(sq));
}
function hidden() { closePop(); pillFrame(false); if (fp.grp) fp.grp.visible = false; }

registerAddon({
  id: 'props',
  key: 'pr', // 광장 상태 칸 (⚠️ 바꾸지 않기) — { h: [음식, 받은 시각 ms, 무늬], s: 앉은 자리 번호 }
  state: myState,
  clean,
  seated: () => me.s != null,
  face: (p) => (p.pr?.s != null ? SEATS[p.pr.s].yaw : null),
  // 😀 감정표현 못 함 (emotes.md): 음식을 들었거나 앉아 있으면. p = 다른 사람(없으면 나)
  noEmote: (p) => { const v = p ? p.pr : me; return v?.h ? '음식을 들고 있으면 감정표현을 할 수 없어요' : v?.s != null ? '앉아 있을 때는 감정표현을 할 수 없어요' : null; },
  spots: {
    truck: () => plazaApi.walkNear(TRUCK_FRONT, openTruck),
    vending: useVending,
  },
  frame,
  hidden,
});
export { myFood, bought };
export const propsDebug = { me, SEATS, sitAt, standUp, openTruck, buyTruck, useVending, get pop() { return pop; } };
