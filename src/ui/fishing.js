// 광장에서 낚시하기 (docs/dev/fishing.md 12장, 사용자 확정 11/25)
//  · 🌊 바다를 톡 누르면(광장 어디서든) 알맞은 자리로 걸어가고, 카메라가 낚시 화면으로 이어짐 (pier.md 3장, 자리 고르기 castPlan.js)
//    낚시 중에도 같은 조작: 꾹 = 힘 모아 던지기(catch.md 4-1) · 바다 톡 = 그 앞으로 자리 옮기기 · 땅 톡·WASD = 그만하고 걷기 · 끌기 = 둘러보기
//  · 낚시 중: 화면은 낚시 시안과 같음(src/games/fishing/session.js), 다른 사람은 반투명으로 보이고 채팅은 화면 왼쪽에 (나는 보기만)
//  · 다른 사람에게는 걷기처럼 내 상태(fi: 낚시 중·찌 자리)와 '잡았다' 한 번만 (광장 채널). 경기 중인 선수 PC에는 안 감(광장 채널 밖)
//  · 희귀·전설·전설 탁구채를 낚으면 광장 모두에게 알림
import * as THREE from 'three';
import { account, fishBagLoad, fishDex, fishDexImport, myEquip, srvNow, syncServerClock } from '../account.js';
import { PLAZA } from '../arena-plaza.js';
import { applyLook } from '../items.js';
import { activeBubbles, ALL_LEGEND_PADDLES, CATCH, GENRE_LABEL, landingPoint, standGenre, castHeading } from '../games/fishing/rules.js';
import { isSea, planCast } from '../games/fishing/castPlan.js';
import { initSound, quietSound } from '../games/fishing/sound.js';
import { dropGeo, hidePaddle, makeBobber, makeBubbleFx, makeLine, makeRod, seaHeight, showPaddle } from '../games/fishing/world.js';
import { makeWaterSplash } from '../games/fishing/splash.js';
import { BF_DOCK, BOARD, PIER, SEA_Y, STAIRS, onBfDock, stairAt } from '../campusLayout.js';
import { camInvert } from '../camPrefs.js';
import { addon, addons, plazaApi, registerAddon } from './plazaAddons.js';
import { note } from '../games/residents/friend.js';
import { pinFind } from './chatPin.js';
import { myPhrase, noteCatch, setDexCounter } from './plazaChat.js';
import { doEmote } from './plazaEmote.js';
import { endLift, liftFx, startLift, tickLift } from './fishLift.js';
import { bubble } from '../crowd.js';
import { logNews } from './plazaLog.js';
import { easeInOut, orbitBlend } from '../plazaView.js';
import { hud as toastHud } from './hud.js';
import { curScreen } from './screen.js';
import { openDress } from './dress.js';
import { gearShow } from './gearShow.js';
import { renderMe } from './login.js';
import { $, IS_MOBILE, myNick, world, preview } from './state.js';
import { paintSoundBtns } from './soundBtn.js';
import { plazaPlace } from './placeNames.js';
import { QUIET, QUIET_M } from './quietHud.js';
import { qIcon } from './quietIcons.js';
import { setVolLevel, volume } from '../volume.js';
import { initAudio, playUI } from '../audio.js';
import { watchIcons } from '../emojiIcons.js';

const onSpot = (x, z) => PLAZA.onPier(x, z) || (onBfDock(x, z, 0.3) && !stairAt(x, z)); // 낚시할 수 있는 판 위 (선착장 + ⚓ 항구, 20장 3단계)
const OTHERS_OP = 0.35; // 낚시하는 동안 다른 사람 반투명 (사용자 확정)
const BLEND_IN = 1.3, BLEND_OUT = 1.2; // 광장 카메라 ↔ 낚시 카메라 넘어가는 시간(초) — 랭킹·꾸미기 창처럼 카메라가 따라감
const camFrom = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55, t: 1 };
const camTo = new THREE.Vector3();
const NEAR = 3; // 자리까지 남은 길이 이만큼(m, 약 0.6초)이면 걸어가는 동안 카메라가 먼저 낚시 화면으로 이어짐
let F = null, mod = null, dexMod = null, lastT = 0, hiddenAt = 0;
// on = 낚시 화면 · walk = 낚시 화면인데 걸어가는 중(광장 캐릭터가 걷고 카메라가 따라감)
// goal = 낚시하러 가는 곳 { x, z(설 자리), tx, tz(노리는 바다), fn(도착하면 할 일) } — 광장에서 걸어가는 동안은 on = false
let on = false, walk = false, goal = null;
const me = { b: null }; // 다른 사람에게 보낼 내 찌 자리

// ── 화면: 버튼 · 낚시 화면(2D 캔버스) · 그만하기 · 도감 · 채팅은 광장 기록 창(왼쪽 아래, ui/plazaLog.js)
const root = Object.assign(document.createElement('div'), { id: 'fish-ui', className: 'fish-ui' });
root.innerHTML = `
  <button id="fish-start" class="fish-start hidden" type="button">🌊 바다를 톡 누르면 낚시해요</button>
  <canvas id="fish-hud" class="fish-hud hidden"></canvas>
  <div id="fish-genre" class="fish-genre hidden"></div>
  <div id="fish-bar" class="fish-bar hidden">
    <button id="fish-bag" class="hidden" type="button">🎒 가방</button>
    <button id="fish-cats" class="hidden" type="button">🐱</button>
    <button id="fish-snd" class="snd-btn" type="button">🔊</button>
    <button id="fish-dex" type="button">📖 도감</button>
    <button id="fish-stop" type="button">그만하기</button>
  </div>
  <div id="fish-chat" class="pz-chat fish-chat hidden"><button id="fish-say" class="pz-say" type="button" title="채팅 · 감정표현">💬<span class="t"> 채팅</span></button></div>`;
($('lobby') || document.body).appendChild(root);
paintSoundBtns(); // 🔊 단추 그림 (soundBtn.js)
const QH = QUIET; // 🌙 조용한 모양 (design.md 4-3장): 이모지 없이 글자만
if (QH || QUIET_M) $('fish-start').textContent = '바다를 누르면 낚시해요'; // 광장 선착장에 뜨는 글
if (QH) { $('fish-cats').textContent = '고양이'; $('fish-dex').textContent = '도감'; }
if (QUIET_M) { // 📱 (quiet-mobile.md 8장, 모양 styles/quietMobileFish.css): 왼쪽 위 그만하기 · 오른쪽 위 소리 · 나머지는 아래 한 줄. 단추는 그대로, 자리만 옮김
  root.append($('fish-stop'), $('fish-snd'));
  root.insertAdjacentHTML('beforeend', '<div class="fm-dim"></div>');
  $('fish-bar').prepend($('fish-say')); $('fish-bar').append($('fish-cats'));
  $('fish-stop').innerHTML = '<svg width="11" height="20" viewBox="0 0 11 20" aria-hidden="true"><path d="M10 1L1.5 10L10 19" fill="none" stroke="currentColor" stroke-width="2"/></svg>그만하기';
  for (const [id, k, t] of [['fish-say', 'chat', '채팅'], ['fish-bag', 'bag', '가방'], ['fish-dex', 'dex', '도감'], ['fish-cats', 'cat', '고양이']]) $(id).innerHTML = `${qIcon(k, 36)}<em>${t}</em>`;
  const dim = root.querySelector('.fm-dim');
  dim.addEventListener('pointerdown', (e) => e.stopPropagation()); dim.addEventListener('click', (e) => { e.stopPropagation(); plazaApi.chat.close(); }); // 채팅 판 바깥 = 닫기만 (던지지 않게)
}
const hudCv = $('fish-hud'), hg = hudCv.getContext('2d');
const css = document.createElement('style');
css.textContent = `
#fish-ui.fish-ui { position: fixed; inset: var(--sa-t, 0px) var(--sa-r, 0px) var(--sa-b, 0px) var(--sa-l, 0px); /* 노치 피하기 (HANDOVER E-12) */ pointer-events: none !important; z-index: 6; background: none; padding: 0; margin: 0; } /* 덮개는 클릭을 그대로 아래(광장)로 */
#fish-ui .fish-hud { pointer-events: none !important; }
.fish-ui button { pointer-events: auto; font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); cursor: pointer; border: 0; }
.fish-start { position: absolute; left: 50%; bottom: 122px; transform: translateX(-50%); height: 44px; padding: 0 22px; border-radius: 999px; font-weight: 800; font-size: 16px; color: #fff; white-space: nowrap; background: linear-gradient(180deg, rgba(46,163,230,.92), rgba(27,111,184,.92)); box-shadow: 0 8px 22px rgba(0,0,0,.25), inset 0 1px 0 rgba(255,255,255,.3); }
.fish-ui .fish-start.going { pointer-events: none; background: rgba(15,25,50,.6); }
@keyframes fishFade { from { opacity: 0; } to { opacity: 1; } }
.fish-hud, .fish-bar { animation: fishFade .8s ease .7s both; } /* 카메라가 내려앉는 동안 낚시 글자가 천천히 나타남 */
.fish-hud { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; } /* 100vh는 휴대폰 주소창까지 넣은 높이라 아래가 잘림 → 보이는 화면에 맞춤 */
.fish-bar { position: absolute; right: 16px; top: 14px; display: flex; gap: 8px; }
.fish-bar button { height: 40px; padding: 0 16px; border-radius: 999px; font-weight: 700; font-size: 15px; color: #fff; background: rgba(15,25,50,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.22); backdrop-filter: blur(8px); }
.fish-bar #fish-stop { background: rgba(224,51,60,.85); }
.fish-bar #fish-bag.full { background: rgba(232,89,12,.92); }
.fish-genre { position: absolute; left: 16px; top: 12px; height: 32px; padding: 0 14px; display: flex; align-items: center; border-radius: 999px; font: 800 14px var(--font-ui, system-ui); color: #fff; background: rgba(15,25,50,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.22); backdrop-filter: blur(8px); pointer-events: none; animation: fishFade .8s ease .7s both; } /* 13-3 ⑤ 이 자리 장르 — 밑에 '잡은 물고기 n마리'(hud.js, y 52)가 있어서 그 위에 (휴대폰은 오른쪽 버튼 줄과 안 겹치게 그 아래) */
.fish-ui .hidden { display: none !important; }
body.fish-fade #lobby > *:not(#fish-ui), body.fish-fade #lb-free, body.fish-fade .lb-bottom, body.fish-fade .lb-icons { transition: opacity .5s ease, visibility 0s; }
body.fishing-on #lobby > *:not(#fish-ui), body.fishing-on #lb-free, body.fishing-on .lb-bottom, body.fishing-on .lb-icons { visibility: hidden; opacity: 0; transition: opacity .5s ease, visibility 0s linear .5s; }
/* 💬 낚시 중 채팅·감정표현 (chat.md): 왼쪽 아래 단추 → 옆으로 키캡 줄, 위로 목록 · 물고기를 낚는 동안(.off)은 숨김 */
.lobby #fish-ui .fish-chat { left: 16px; bottom: 16px; transform: none; flex-direction: row-reverse; justify-content: flex-end; align-items: center; gap: 8px; animation: fishFade .8s ease .7s both; transition: opacity .2s; }
.lobby #fish-ui .fish-chat .pz-say { height: 40px; padding: 0 16px; font-size: 15px; white-space: nowrap; }
.lobby #fish-ui .fish-chat .pz-qlist { position: absolute; left: 0; bottom: calc(100% + 8px); }
.fish-chat :is(.pz-qbar, .pz-qlist) { pointer-events: auto; }
.fish-chat.off { visibility: hidden; }
@media (max-width: 560px) { .lobby #fish-ui .fish-chat { left: 10px; bottom: 10px; gap: 5px; } .lobby #fish-ui .fish-chat .pz-say { padding: 0 12px; } .lobby #fish-ui .fish-chat .pz-say .t { display: none; } }
@media (max-width: 560px) { .fish-start { bottom: 170px; } .fish-genre { top: 72px; height: 30px; padding: 0 12px; font-size: 13px; } .fish-genre.fight { display: none; } .fish-bar button { height: 36px; padding: 0 12px; font-size: 13px; } }
`;
document.head.appendChild(css);

const startBtn = $('fish-start');
$('fish-start').addEventListener('click', (e) => { e.stopPropagation(); start(); });
$('fish-stop').addEventListener('click', (e) => { e.stopPropagation(); stop(); });
$('fish-dex').addEventListener('click', (e) => { e.stopPropagation(); if (F && !F.busy()) mod.openDex(); });
// 🎒 가방 (fishing/market.md 7장): 낚시 화면에서는 도매가로만 팔고, 시세로 팔려면 🍣 횟집까지 걸어감. 손님이면 가방을 몰라서 숨김
let shopMod = null, bagMod = null;
const saleOpen = () => !!(shopMod?.shopOpen() || bagMod?.bagOpen()); // 횟집·가방 창
const closeSale = () => { shopMod?.closeShop(); bagMod?.closeBag(); };
$('fish-bag').addEventListener('click', (e) => { e.stopPropagation(); openBagWin(); });
export async function openBagWin() {
  if (on && F?.busy()) { toastHud.toast('물고기를 다 낚은 뒤에 열어요', 1800); return; }
  if (!account.loggedIn) { toastHud.toast('🎒 로그인하면 잡은 물고기가 가방에 모여요', 2400); return; }
  try { bagMod ||= await import('../games/fishing/bag.js'); } catch { toastHud.toast('가방을 불러오지 못했어요. 다시 눌러 주세요', 2200); return; }
  bagMod.openBag({ onSold: () => { renderMe(); bagBtn(); }, onWalk: walkToMarket });
}
// 낚시를 그만하고 횟집 문 앞까지 걸어가서 횟집 창 (건물을 누른 것과 같음)
export function walkToMarket() { if (on || goal) stop(); plazaApi.spot('market'); }
async function openShopWin() {
  try { shopMod ||= await import('../games/fishing/shop.js'); } catch { toastHud.toast('횟집을 불러오지 못했어요. 다시 눌러 주세요', 2200); return; }
  const g = F && mod?.TUNE.genre; // 13-3 ⑤ 낚시 중이면 지금 자리 장르를 시세표에
  shopMod.openShop({ genre: g !== 'off' && GENRE_LABEL[g] ? g : null, onSold: () => { renderMe(); bagBtn(); } });
}
// 선착장 🍣 횟집 건물·📈 칠판을 누르면 (14장 1b, ui/plaza.js onSpot → 문 앞까지 걸어간 뒤) 낚시 안 해도 횟집 창
async function openMarket() {
  if (on && F?.busy()) return;
  if (!account.loggedIn) { toastHud.toast('🍣 로그인하면 잡은 물고기를 가방에 모아 여기서 팔 수 있어요', 2600); return; }
  openShopWin();
}
function bagBtn() {
  const b = account.fishBag, el = $('fish-bag');
  el.classList.toggle('hidden', !account.loggedIn || !Array.isArray(b));
  $('fish-cats').classList.toggle('hidden', !account.loggedIn || !Array.isArray(b)); // 🐱 내 고양이 (cats.md 3c, 35 전 서버면 숨김)
  if (!Array.isArray(b)) return;
  const n = b.reduce((a, x) => a + x.n, 0);
  if (QUIET_M) el.querySelector('em').textContent = `가방 ${n}/30`; else el.textContent = `${QH ? '' : '🎒 '}가방 ${n}/30`;
  el.classList.toggle('full', n >= 30); // 꽉 참 = 주황 (이제 잡으면 저절로 도매가로 팔림)
}
$('fish-cats').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (F?.busy()) { toastHud.toast('물고기를 다 낚은 뒤에 봐요', 1800); return; }
  (await import('../games/cats/myCats.js')).openMyCats();
});
for (const id of ['fish-start', 'fish-say', 'fish-snd', 'fish-stop', 'fish-dex', 'fish-bag', 'fish-cats']) $(id).addEventListener('pointerdown', (e) => e.stopPropagation());

// ── 시작 · 그만
// 팔 안쪽 울타리(src/campusPier.js): 내가 낚시하는 동안은 숨김 (카메라·찌를 가리지 않게, 11/28 사용자 요청)
// 🎷 가운데 앞 판에서 낚시하면 뒤(북쪽) 돌계단·손잡이가 카메라를 가려서 반투명 (11/28 사용자 요청)
const setArmFence = (v) => {
  const root = world.plaza?.root, f = root?.getObjectByName('armFence');
  if (f) f.visible = v;
  root?.getObjectByName('pierStairs')?.traverse((o) => {
    if (!o.isMesh) return;
    o.material.transparent = !v; o.material.opacity = v ? 1 : 0.18; o.material.depthWrite = v; o.castShadow = v;
    o.material.needsUpdate = true;
  });
};
// 📈 시세 칠판은 카메라(3m 뒤)와 나 사이에 끼므로, 그 둘레에서 낚시하는 동안만 숨김 (12/25 사용자)
let board = null;
const boardClear = (x, z) => {
  const root = world.plaza?.root; if (!root) return;
  if (board?.root !== root) board = { root, o: root.getObjectByName('priceBoard') };
  if (board.o) board.o.visible = x == null || Math.hypot(x - BOARD.x, z - BOARD.z) > 5;
};
// 🔊 낚시 소리 안내 (plaza.md 10-3 ①, 사용자 확정 12/1 · 12/23 바다를 누를 때마다 뜨지 않게 접속당 한 번): 낚시는 리듬(박자)을 들어야 잘 잡힘
//  · 소리가 꺼져 있으면 처음 바다를 누를 때 큰 창: [🔊 소리 켜기](보통으로) / [그냥 할게요] → 어느 쪽이든 던지러 감
//  · 켜져 있으면 짧은 알림 '🔊 리듬을 들어 보세요'를 처음 3번만 (localStorage)
const SND_TIP = 'smash-fish-sndtip';
let sndBox = null, sndAsked = false;
function soundCheck(go) {
  if (sndBox) return;
  if (sndAsked) { go(); return; }
  sndAsked = true;
  if (volume() > 0) {
    let n = 0;
    try { n = +localStorage.getItem(SND_TIP) || 0; } catch {}
    if (n < 3) { try { localStorage.setItem(SND_TIP, String(n + 1)); } catch {} toastHud.toast('🔊 리듬을 들어 보세요 · 박자에 맞춰 누르면 더 잘 잡혀요', 2600); }
    go();
    return;
  }
  sndBox = document.createElement('div');
  sndBox.className = 'howto-pop gx fish-snd';
  sndBox.innerHTML = `<div class="howto">
    <b class="howto-title">🔇 소리가 꺼져 있어요</b>
    <p class="fish-snd-sub">🔊 소리를 켜면 <b>리듬</b>이 들려요.<br>박자에 맞춰 누르면 더 잘 잡혀요!</p>
    <button class="big fish-snd-on">🔊 소리 켜기</button>
    <button class="fish-snd-no">그냥 할게요</button></div>`;
  document.body.appendChild(sndBox); watchIcons(sndBox);
  const done = () => { sndBox?.remove(); sndBox = null; go(); };
  sndBox.addEventListener('pointerdown', (e) => e.stopPropagation());
  sndBox.querySelector('.fish-snd-on').onclick = () => { initAudio(); setVolLevel(0); playUI('click'); toastHud.toast('🔊 소리를 켰어요 · 리듬을 들어 보세요', 2200); done(); };
  sndBox.querySelector('.fish-snd-no').onclick = () => { playUI('click'); done(); };
}

// ── 불러오기: 판에 들어서거나 바다를 누르면 미리 (도착했을 때 멈칫하지 않게)
let loadP = null, lookKey = '';
const loadFish = () => (loadP ||= Promise.all([import('../games/fishing/session.js'), import('../games/fishing/dex.js')])
  .then(([m, d]) => { mod = m; dexMod = d; setDexCounter(d.dexHave); return true; }) // 💬 채팅 '📖 도감 O/O'
  .catch(() => { loadP = null; return false; }));
function prepare() { // 낚시 캐릭터·찌 등 만들기(한 번) + 지금 꾸미기 입히기
  if (!F) {
    mod.TUNE.fish = 'random'; mod.TUNE.bubbles = 'normal'; mod.TUNE.size = 'random'; mod.TUNE.cond = 'auto'; // 광장은 기획대로 (시험 설정 없음)
    F = mod.createFishing({
      scene: world.scene, camera: world.camera,
      isOnline: () => account.loggedIn, clock: srvNow, rainNow: plazaApi.raining, onEvent,
    });
    F.setActive(false);
  }
  const k = JSON.stringify(myEquip());
  if (k === lookKey) return;
  lookKey = k;
  applyLook(F.me, myEquip());
  F.setGear(F.me.gear); // 🎣 옷장에서 장착한 낚싯대·찌
  F.me.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  hidePaddle(F.me);
}

// ── 🌊 바다 톡 → 걸어가서 낚시 화면
// 누른 바닥 점(광장 계산은 바다를 판 높이로 봄) → 진짜 바다 높이에서의 점. 바다가 아니면 null
function seaTap(pt) {
  if (plazaApi.view.frameT != null || !isSea(pt[0], pt[1])) return null; // 경기장 거품 안(관전 중)은 걷기만
  const c = world.camera.position, k = c.y > PIER.y + 0.3 ? (c.y - SEA_Y) / (c.y - PIER.y) : 1;
  const x = c.x + (pt[0] - c.x) * k, z = c.z + (pt[1] - c.z) * k;
  return isSea(x, z) ? [x, z] : [pt[0], pt[1]];
}
const myPos = () => { const d = plazaApi.view.figs.get(plazaApi.myId())?.disp; return on && !walk && F ? [F.S.standX, F.S.standZ] : d ? [...d] : plazaApi.pos(); };
const anglers = () => [...plazaApi.people().values()].filter((p) => p.fi && p.w?.to).map((p) => p.w.to); // 다른 낚시꾼 자리 (겹쳐 서지 않게)
function goSea([x, z], here = false) {
  const plan = planCast(x, z, myPos(), { taken: anglers(), free: plazaApi.view.walkable, here });
  if (!plan) return;
  initAudio(); initSound(); // 누른 순간(손짓)에 소리를 열어 둠 — 휴대폰은 이때만 열림
  if (!on) quietSound(); // 걸어가는 동안은 파도 소리 없이
  soundCheck(() => go(plan));
}
async function go(plan) {
  const g = { ...plan };
  g.fn = () => { reach(g); };
  goal = g;
  showRing(g.tx, g.tz);
  if (!mod && !(await loadFish())) { if (goal === g) { goal = null; hideRing(); } toastHud.toast('낚시를 불러오지 못했어요. 다시 눌러 주세요', 2400); return; }
  if (goal !== g) return;
  prepare();
  const p = myPos(), d = Math.hypot(p[0] - g.x, p[1] - g.z);
  if (on && !walk) {
    if (d < 0.6) { // 이미 그 앞에 서 있음: 그쪽으로 돌아서고 던지는 법을 알려 줌
      goal = null; hideRing();
      if (F.S.mode === 'result') F.toReady();
      F.turnTo(g.tx, g.tz); F.hint('꾹 누르고 있다가 떼면 던져요'); return;
    }
    walkOn(); // 낚시 화면 그대로 카메라가 따라감
  } else if (d < 0.6) { plazaApi.walkTo(p, { then: g.fn }); return; } // 이미 그 자리 (앉아 있었으면 일어나기 등은 걷기와 같게)
  plazaApi.walkTo([g.x, g.z], { then: g.fn });
}
// 자리에 도착 → 낚시 캐릭터가 이어받고 누른 바다 쪽을 봄
function reach(g) {
  if (goal !== g) return;
  goal = null;
  const p = plazaApi.pos();
  if (!F || curScreen !== 'lobby' || plazaApi.seat() || !onSpot(p[0], p[1])) { hideRing(); if (on) stop(); return; } // 길이 막혀 판까지 못 옴 등
  arrive(p); hideRing();
  F.turnTo(g.tx, g.tz);
}
// 자리에 섬 (걸어왔거나, 서 있던 그 자리에서)
function arrive(p) {
  const f = plazaApi.view.figs.get(plazaApi.myId()), first = !on;
  if (first) enter();
  walk = false;
  F.arrive(p[0], p[1], f?.yaw ?? Math.PI, first);
  const genre = standGenre(p[0], p[1]); // 13-3 ⑤ 선 자리 = 장르
  mod.TUNE.genre = genre;
  if (QH || QUIET_M) { const g = $('fish-genre'); g.textContent = plazaPlace(p[0], p[1]); g.dataset.g = genre === 'off' ? '' : `${GENRE_LABEL[genre].replace(/^\P{L}+/u, '')} 자리`; } // 큰 글자 = 서 있는 구역, 장르는 아래 줄(hud.js)
  else $('fish-genre').textContent = `${GENRE_LABEL[genre]} 자리`;
  $('fish-genre').classList.remove('hidden');
}
// 낚시 화면 안에서 다른 자리로 걷기 시작: 광장 캐릭터가 낚시 캐릭터 자리에서 이어받음
function walkOn() {
  if (F.S.mode !== 'ready') F.toReady();
  const f = plazaApi.view.figs.get(plazaApi.myId());
  if (f) f.yaw = F.me.group.rotation.y;
  walk = true;
  F.follow(F.S.standX, F.S.standZ, castHeading(goal.x, goal.z));
  if (!QH) $('fish-genre').classList.add('hidden');
}
// '🌊 바다를 톡…' 단추를 직접 누르면: 서 있는 곳에서 바로 (휴대폰에서 바다가 화면에 안 보일 때도)
function start() {
  if (on || goal) return;
  const p = myPos(), L = landingPoint(p[0], 0, 0.5, p[1]);
  goSea([L.x, L.z], true);
}
// 낚시 화면으로 들어감: 지금 광장 카메라 자리에서 출발해 낚시 카메라(어깨 높이)로 이어짐
function enter() {
  F.setActive(true);
  on = true; me.b = null; lastT = 0;
  setArmFence(false);
  document.body.classList.add('fishing-on');
  plazaApi.chat.setHost(chatHost);
  for (const id of ['fish-hud', 'fish-bar', 'fish-chat']) $(id).classList.remove('hidden');
  $('fish-start').classList.add('hidden');
  camFrom.pos.copy(world.camera.position); camFrom.look.copy(plazaApi.view.camLook()); camFrom.fov = world.camera.fov; camFrom.t = 0;
  document.body.classList.add('fish-fade');
  plazaApi.view.setCamOff(true);
  if (account.loggedIn) { syncServerClock(); dexMod.useServerDex(fishDex, fishDexImport); fishBagLoad().then(bagBtn); }
  bagBtn();
  resize();
}
function stop() {
  goal = null; ptr = null; hideRing();
  if (!on) return;
  mouseOff();
  const wasWalk = walk;
  on = false; walk = false; me.b = null;
  shopMod?.closeShop();
  setArmFence(true); boardClear();
  const face = F.me.group.rotation.y, cam = F.S.cam.h + F.S.cam.yaw;
  F.setActive(false);
  document.body.classList.remove('fishing-on');
  plazaApi.chat.setHost(null); if (myBub) myBub.visible = false;
  for (const id of ['fish-hud', 'fish-bar', 'fish-genre', 'fish-chat']) $(id).classList.add('hidden');
  hg.clearRect(0, 0, hudCv.width, hudCv.height);
  // 낚시 카메라 자리에서 광장 카메라로 부드럽게 이어짐. 보는 쪽은 그대로(WASD로 바로 걸어 나가도 화면이 휙 안 돌게)
  const v = plazaApi.view, mf = v.figs.get(plazaApi.myId());
  if (mf && !wasWalk) mf.yaw = face; // 광장 캐릭터도 낚시 캐릭터처럼 바다를 보고 서 있게 (툭 돌지 않게)
  v.cam.yaw = cam + Math.PI; v.cam.manual = true;
  v.blendFrom(world.camera.position, F.S.camLook, world.camera.fov, camFrom.t < 1 ? BLEND_OUT * Math.max(0.4, camFrom.t) : BLEND_OUT);
  camFrom.t = 1;
  clearTimeout(fadeT); fadeT = setTimeout(() => document.body.classList.remove('fish-fade'), 900);
  v.setCamOff(false); v.setMeHidden(false);
  if (curScreen === 'lobby') v.setInput(true); // 바로 이어서 WASD·클릭으로 걸을 수 있게 (다음 프레임부터는 광장이 정함)
  for (const f of v.figs.values()) if (!f.me && f.fishOp) { f.c.setOpacity(1, 1); f.fishOp = false; }
  plazaApi.sendInfo();
  renderMe();
  import('./missions.js').then((m) => m.syncMissions()).catch(() => {});
}
// ── 💬😀 낚시 중 채팅·감정표현 (chat.md · emotes.md): 광장의 키캡 줄을 빌려 옴. 물고기를 낚는 동안(줄다리기·들어 올리기)만 막음
const chatOk = () => on && (walk || !['fight', 'land'].includes(F.S.mode));
let myBub = null, myBubT = 0; // 내 말풍선 (광장의 내 캐릭터는 숨어 있어서 낚시 캐릭터 머리 위에 따로)
const chatHost = {
  el: $('fish-chat'),
  ctx: () => ({ scene: 'pier' }),
  canKey: () => chatOk() && !winOpen() && !mod.dexOpen(),
  emote: (k) => { initAudio(); playUI('click'); return doEmote(k); },
  say: (c) => {
    const text = myPhrase(String(c))?.text;
    if (!chatOk() || !plazaApi.say(c)) return false;
    if (walk) return true; // 걸어가는 중엔 광장 캐릭터가 보임
    if (!myBub) { myBub = bubble(); myBub.scale.multiplyScalar(1.4); F.me.group.add(myBub); }
    myBub.draw(text); myBub.visible = true; myBubT = performance.now() / 1000;
    return true;
  },
};
$('fish-say').addEventListener('click', (e) => { e.stopPropagation(); playUI('click'); plazaApi.chat.toggle(); });
$('fish-chat').addEventListener('click', () => document.activeElement?.blur?.()); // 스페이스(챔질)가 방금 누른 단추를 또 누르지 않게
function chatFrame(now) {
  const off = !chatOk(), el = $('fish-chat');
  if (QUIET_M) $('fish-bar').classList.toggle('off', !walk && (F.busy() || !!F.S.charge || F.S.result?.swap?.btns?.length > 0)); // 📱 던지고 낚는 동안·넣을지 고르는 동안은 아래 줄을 치움 (잘못 누르지 않게)
  if (off !== el.classList.contains('off')) { el.classList.toggle('off', off); if (off) plazaApi.chat.close(); }
  if (myBub?.visible && (now - myBubT > 3 || off)) myBub.visible = false;
}
// 누른 바다 점의 흰 고리 (누른 순간 ~ 자리에 도착할 때까지)
let ring = null;
function showRing(x, z) {
  if (!ring) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    ring = new THREE.Group();
    ring.add(new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40), mat), new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), mat));
    ring.rotation.x = -Math.PI / 2; ring.renderOrder = 3;
    world.scene.add(ring);
  }
  ring.userData.at = [x, z]; ring.visible = true;
}
function hideRing() { if (ring) ring.visible = false; }
function ringFrame(now) {
  if (!ring?.visible) return;
  if (!goal) { hideRing(); return; }
  const [x, z] = ring.userData.at;
  ring.position.set(x, seaHeight(x, z, now) + 0.08, z);
  ring.scale.setScalar(1 + Math.sin(now * 6) * 0.1);
}
let fadeT = 0, lastFrameT = 0;

// 낚시 한 판의 일 → 광장 사람들에게
function onEvent(ev) {
  addon('cats')?.fishEvent?.(ev); // 🐱 옆에 앉은 고양이가 반응
  if (ev.k === 'cast') { me.b = ev.to.map((v) => Math.round(v * 100) / 100); plazaApi.sendInfo(); }
  else if (ev.k === 'catch') {
    me.b = null; plazaApi.sendInfo();
    const c = ev.c;
    plazaApi.send({ k: 'fish', a: 'catch', item: c.id, cm: c.kind === 'fish' ? ev.cm : 0 });
    const n = catchName({ item: c.id, cm: c.kind === 'fish' ? ev.cm : 0 });
    if (n?.big) note('fish'); // 💛 주민이 아는 척 (residents/friend.js)
    if (n?.big) logNews(`🎣 ${myNick()}님이 ${n.name || n.txt}을(를) 낚았어요!${n.legend ? ' 🌟' : ''}`); // 📜 내 월척도 기록 창에
    noteCatch(c, ev.cm); // 💬 채팅 '방금 Ocm 잡았어요'·'오늘 O마리' (ui/plazaChat.js)
    setTimeout(() => renderMe(), 2500); // 서버가 준 코인을 오른쪽 위 카드에
  } else if (ev.k === 'bag') { bagBtn(); renderMe();
  } else if (ev.k === 'miss' || ev.k === 'ready') { if (me.b) { me.b = null; plazaApi.sendInfo(); } }
}

// ── 입력 (낚시 중에만): 입질·리듬은 누르는 순간 바로
//  · 🖱️ PC(12/27 사용자): 왼쪽 = 던지기·챔질·리듬만, 오른쪽을 누른 채 끌기 = 화면 돌리기만 (아래 mouse). 그만하기는 WASD·ESC·단추
//  · 📱 손가락·펜: 꾹 = 힘 모아 던지기, 톡 = 자리 옮기기/걷기, 끌기 = 둘러보기
const cv = world.renderer.domElement;
let ptr = null; // 톡·꾹·끌기 중 무엇인지 보는 중 { id, x, y, x0, y0, moved, hold(기 모으는 중) }
const winOpen = () => saleOpen() || !!sndBox;
const idle = () => walk || F.S.mode === 'ready' || F.S.mode === 'result';
addEventListener('contextmenu', (e) => { if (on && (e.target === cv || performance.now() - lookT < 400)) e.preventDefault(); });
// 🖱️ 두 단추를 겹쳐 누르면 pointerdown/up은 처음·마지막에만 오고 사이 것은 pointermove로 옴 → e.button(바뀐 단추)·e.buttons(눌린 단추)로 따로 봄
const L_BTN = 1, R_BTN = 2;
let mL = null, mR = null, lookT = -9e9; // mL = 왼쪽을 누른 것 { x, y, hold(기 모으는 중), t } · mR = 오른쪽으로 돌리는 중 { x, y } · lookT = 마지막으로 돌린 때
const canLook = () => idle() || F.S.mode === 'cast' || F.S.mode === 'wait'; // 줄다리기·잡는 장면은 카메라 연출이 있어서 뺌
function mouse(e) {
  const down = e.type !== 'pointerup' && e.target === cv && !winOpen();
  if (mR && !(e.buttons & R_BTN)) { mR = null; F.S.looking = false; lookT = performance.now(); }
  if (mL && !(e.buttons & L_BTN)) leftUp();
  if (down && !mR && e.button === 2 && e.buttons & R_BTN) mR = { x: e.clientX, y: e.clientY };
  if (down && !mL && e.button === 0 && e.buttons & L_BTN) leftDown(e.clientX, e.clientY);
  if (e.type === 'pointerdown') { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* 시험용 가짜 누름 */ } }
  if (mR) {
    F.S.looking = true; lookT = performance.now();
    if (canLook()) { const inv = camInvert(); F.look((e.clientX - mR.x) * (inv.x ? -1 : 1), (e.clientY - mR.y) * (inv.y ? -1 : 1)); }
    mR.x = e.clientX; mR.y = e.clientY;
  } else if (mL) {
    mL.x = e.clientX; mL.y = e.clientY;
    if (mL.hold) F.chargeTo(mL.x, mL.y); // 모으는 동안 밀면 그쪽으로
  } else if (e.type === 'pointermove' && e.target === cv) hover(e.clientX, e.clientY);
}
function leftDown(x, y) {
  mL = { x, y, hold: false, t: 0 };
  if (!idle()) { F.press({ x, y }); return; }
  initSound();
  if (walk) return;
  if (F.swapPress({ x, y })) return; // 🎒 넣을까요? 단추
  if (F.canCast() && F.onCard(x, y)) { F.toReady(); return; } // 카드 위 = 카드 닫기
  if (F.canCast()) mouseHold(mL);
}
// 기 모으기 (카메라가 자리 잡는 중이면 끝날 때까지 기다렸다가)
function mouseHold(m) {
  if (mL !== m || !on || winOpen()) return;
  if (camFrom.t < 0.7) { setTimeout(mouseHold, 60, m); return; }
  if (F.charge(m.x, m.y)) { m.hold = true; m.t = performance.now(); }
}
function leftUp() {
  const m = mL; mL = null;
  if (m.hold && F.S.charge && performance.now() - m.t < mod.HOLD_MS) { F.cancel(); F.hint('꾹 누르고 있다가 떼면 던져요'); return; } // 톡 눌린 것은 안 던짐
  F.release();
}
function mouseOff() { mL = mR = null; if (F) F.S.looking = false; }
cv.addEventListener('pointerdown', (e) => {
  if (!on || winOpen()) return;
  if (e.pointerType === 'mouse') { mouse(e); return; }
  e.preventDefault();
  if (idle()) {
    initSound();
    if (ptr || F.S.charge) return;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: e.button !== 0 };
    if (!ptr.moved && (walk || F.canCast())) setTimeout(holdStart, mod.HOLD_MS, ptr);
    return;
  }
  F.press({ x: e.clientX, y: e.clientY });
});
addEventListener('pointermove', (e) => {
  if (!on) return;
  if (e.pointerType === 'mouse') { mouse(e); return; }
  if (ptr?.id !== e.pointerId) return;
  if (ptr.hold) { F.chargeTo(e.clientX, e.clientY); return; } // 모으는 동안 밀면 그쪽으로
  if (Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0) > 10) ptr.moved = true;
  if (ptr.moved && idle()) { const inv = camInvert(); F.look((e.clientX - ptr.x) * (inv.x ? -1 : 1), (e.clientY - ptr.y) * (inv.y ? -1 : 1)); }
  ptr.x = e.clientX; ptr.y = e.clientY;
});
addEventListener('pointerup', (e) => {
  if (!on) return;
  if (e.pointerType === 'mouse') { mouse(e); return; }
  const p = ptr;
  if (p && p.id !== e.pointerId) return; // 다른 손가락
  ptr = null;
  F.release();
  if (p && !p.moved && !p.hold && idle()) tap(e.clientX, e.clientY);
});
addEventListener('pointercancel', () => { ptr = null; mouseOff(); if (on) F.cancel(); });
addEventListener('blur', () => { ptr = null; mouseOff(); if (on) F.cancel(); });
// 안 움직이고 누르고 있음 → 기 모으기 (카메라가 자리 잡는 중이거나 걸어가는 중이면 끝날 때까지 기다렸다가)
function holdStart(p) {
  if (ptr !== p || p.moved || !on || winOpen()) return;
  if (walk || camFrom.t < 0.7) { setTimeout(holdStart, 60, p); return; }
  if (F.charge(p.x, p.y)) p.hold = true;
}
function tap(x, y) {
  if (!walk) {
    if (F.swapPress({ x, y }) || !F.canCast()) return; // 🎒 넣을까요? 단추 · 결과 카드가 막 뜬 0.7초
    if (F.onCard(x, y)) { F.toReady(); return; } // 카드 위 = 카드 닫기
  }
  const h = plazaApi.view.pick(x, y), t = h?.ground && seaTap(h.ground);
  if (t) { goSea(t); return; }
  if (!h) return; // 하늘
  stop(); plazaApi.view.tap(x, y); // 땅·횟집·고양이 등: 낚시를 그만하고 광장에서 누른 것과 같게
}
// 누르면 닫히는 결과 카드 위에서만 손가락 커서
function hover(x, y) { cv.style.cursor = !winOpen() && F.S.mode === 'result' && F.onCard(x, y) ? 'pointer' : ''; }
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
// ⌨️ WASD·방향키 = 그만하고 그대로 걷기 (줄다리기·잡는 중은 무시). capture = 광장 걷기(plazaKeys.js)보다 먼저 받아서 같은 누름으로 바로 걸어가게
addEventListener('keydown', (e) => {
  if (!on || !MOVE_KEYS.has(e.code) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e) || winOpen() || mod.dexOpen() || !idle() || F.S.charge) return; // 모으는 중 ←→는 방향
  stop();
}, true);
addEventListener('keydown', (e) => {
  if (!on && e.code === 'Escape' && saleOpen()) { closeSale(); return; } // 광장에서 연 횟집·가방 창
  if (!on || typing(e)) return;
  if (saleOpen()) { if (e.code === 'Escape') closeSale(); return; } // 횟집·가방 창이 떠 있으면 낚시 키 안 먹음
  if (e.code === 'Escape') { if (!mod.dexOpen() && !e.defaultPrevented) stop(); return; } // 채팅 줄이 열려 있었으면 그것만 닫힘 (quickChat.js)
  if ((MOVE_KEYS.has(e.code) && !F.S.charge) || walk || sndBox) return;
  F.keyDown(e); // 스페이스: 꾹 눌러 던지기(←→ 방향) · 챔질 · 리듬
});
addEventListener('keyup', (e) => { if (on) F.keyUp(e); });
document.addEventListener('visibilitychange', () => {
  if (!on) return;
  if (document.hidden) hiddenAt = performance.now() / 1000;
  else if (hiddenAt) { F.resumeAfter(performance.now() / 1000 - hiddenAt); hiddenAt = 0; lastT = 0; }
});
function resize() {
  const d = Math.min(2, devicePixelRatio);
  hudCv.width = innerWidth * d; hudCv.height = innerHeight * d; hg.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', () => { if (on) resize(); });

// ── 다른 사람 낚시 모습 (fishing.md 12장 ③): 낚싯대를 들고 바다를 봄 · 던진 곳에 찌(물결 따라) · 줄 · 잡으면 말풍선·물보라
// + 낚싯대 들고 다니기 (11/26 사용자): 광장에서 계단에 들어서면(선착장 쪽) 탁구채 대신 낚싯대, 광장으로 올라가면 다시 탁구채.
//   나·다른 사람 모두, 각 PC가 캐릭터 위치로 계산 (메시지 없음 · 보기만 다름)
// + 감정표현을 하거나 잡은 물고기를 들어 올리는 동안은 낚싯대를 발 옆에 세워 둠 (down)
const others = new Map(); // id → { rod, bob, line, b, at, down, lift(ui/fishLift.js), from(마지막 찌 자리) }
const tipW = new THREE.Vector3(), toV = new THREE.Vector3();
const rodZone = (x, z) => !!stairAt(x, z) || onSpot(x, z);
const gearView = () => (curScreen === 'dress' && preview?.gear) || null; // 🎣 옷장 [낚시]에서 고르는 중 — 어디 서 있든 내 캐릭터가 낚싯대를 들어 보임 (내 화면에서만)
const CARRY_PITCH = -0.32; // 들고 걸을 때: 거의 세워서 조금 앞으로
function otherOf(id, f) {
  let o = others.get(id);
  const gk = `${f.c.gear?.rod || ''}|${f.c.gear?.bob || ''}`; // 🎣 그 사람이 장착한 낚싯대·찌 (items.js applyLook)
  if (o && (o.fig !== f || o.gk !== gk)) { dropOther(id); o = null; }
  if (!o) {
    const rod = makeRod(f.c.gear?.rod);
    rod.place(0);
    f.c.group.add(rod.root);
    rod.grip(f.c.hands); // 양손으로 쥐기 (hands.md 4단계)
    const bob = makeBobber(f.c.gear?.bob); bob.visible = false; plazaApi.view.root.add(bob);
    const line = makeLine(); line.line.visible = false; plazaApi.view.root.add(line.line);
    o = { fig: f, gk, rod, bob, line, b: null, at: 0, pitch: CARRY_PITCH, down: false, dk: 0, turn: 0, lift: null, from: null };
    others.set(id, o);
  }
  return o;
}
function dropOther(id) {
  const o = others.get(id); if (!o) return;
  o.show?.drop();
  if (o.lift) endLift(o.lift);
  o.rod.ungrip(o.fig.c.hands);
  o.fig.c.group.remove(o.rod.root);
  plazaApi.view.root.remove(o.bob, o.line.line);
  dropGeo(o.rod.root); dropGeo(o.bob); dropGeo(o.line.line);
  showPaddle(o.fig.c);
  others.delete(id);
}
function othersFrame(now, dt) {
  const people = plazaApi.people(), figs = plazaApi.view.figs;
  const photo = addon('photo'); // 📱 사진 찍는 중(폰을 든 사람)은 낚싯대 안 듦 (ui/photoPhone.js)
  const bare = addons().some((a) => a.noHold?.()); // 📦 잠입 놀이 중인 나는 빈손
  const wants = (f, id) => f && !(f.me && bare) && f.c.group.visible && f.disp && (rodZone(f.disp[0], f.disp[1]) || (f.me && gearView())) && !photo?.holds?.(id);
  for (const id of [...others.keys()]) if (!wants(figs.get(id), id)) dropOther(id);
  for (const [id, f] of figs) {
    if (!wants(f, id)) continue;
    const o = otherOf(id, f);
    if (o.lift && tickLift(o.lift, now)) { endLift(o.lift); o.lift = null; }
    const down = !!f.emo || !!o.lift;
    if (down !== o.down) { o.down = down; if (down) { if (!o.lift) o.rod.ungrip(f.c.hands); showPaddle(f.c); } else o.rod.grip(f.c.hands); }
    if (!f.emo) hidePaddle(f.c);
    o.dk += ((down ? 1 : 0) - o.dk) * Math.min(1, dt * 12); 
    // 잡은 물고기를 들어 올리는 동안만 사람들 쪽(뭍)으로 돌아섬 · 감정표현은 바다를 본 채로 (사용자 확정 12/24)
    o.turn += ((o.lift ? Math.PI : 0) - o.turn) * Math.min(1, dt * 9); if (o.turn < 0.01) o.turn = 0;
    if (o.turn) f.c.group.rotation.y += o.turn; // 광장이 매 프레임 바다 쪽으로 다시 놓은 뒤에 더함
    o.rod.place(o.dk, o.turn);
    if (f.me && gearView() && !down) { (o.show ||= gearShow(o, f.c, plazaApi.view.root)).frame(now, dt); continue; } // 🎣 옷장: 줄에 찌를 매달고 박자에 맞춰 효과까지
    if (o.show) { o.show.drop(); o.show = null; }
    const fi = f.me ? null : people.get(id)?.fi;
    const b = fi?.b ?? null;
    o.rod.tick(now, dt, {}); o.bob.userData.tick?.(now, dt, 0); o.bob.userData.alert?.(!!b && now - o.at < 0.7);
    if (String(b) !== String(o.b)) { o.b = b; o.at = now; if (b) { o.from = b; if (f.emo) plazaApi.view.emote(id, null); } } // 던지면 감정표현은 끝
    const landed = b && now - o.at > 0.7; // 던지고 날아가는 동안은 찌를 안 보임
    const want = down ? -0.5 : fi ? (b ? -1.05 : -0.95) : CARRY_PITCH; // 낚시 중이면 바다 쪽으로 눕힘, 아니면 들고 다님
    o.pitch += (want - o.pitch) * Math.min(1, dt * 6);
    o.rod.pose(o.pitch, b ? 0.12 : 0.05, 0, 0);
    o.bob.visible = !!landed;
    o.line.line.visible = !!landed;
    if (landed) {
      o.bob.position.set(b[0], seaHeight(b[0], b[1], now), b[1]);
      o.bob.rotation.set(Math.sin(now * 1.3 + b[0]) * 0.08, 0, Math.cos(now * 1.1) * 0.08);
      o.bob.userData.glow.material.opacity = 0.6 + 0.4 * Math.sin(now * 5);
      f.c.group.updateMatrixWorld(true);
      o.rod.tip.getWorldPosition(tipW);
      toV.copy(o.bob.position); toV.y += 0.8;
      o.line.set(tipW, toV, Math.min(1.4, tipW.distanceTo(toV) * 0.12), 0, now);
    }
  }
}
// '잡았다' 메시지: 그 사람 머리 위 말풍선 · 희귀·전설·전설 탁구채면 광장 모두에게 알림
function catchName(m) {
  const c = CATCH[m.item], pad = ALL_LEGEND_PADDLES.find(([x]) => x === m.item);
  if (!c && !pad) return null;
  const cm = Number.isFinite(m.cm) && m.cm > 0 && m.cm < 1000 ? Math.round(m.cm * 10) / 10 : 0;
  if (pad) return { txt: `🏓 전설 탁구채 「${pad[1]}」`, big: true };
  return { txt: `${c.emoji || '🐟'} ${c.name}${cm ? ` ${cm}cm` : ''}`, big: c.kind === 'fish' && c.grade !== 'common', name: `${c.name}${cm ? `(${cm}cm)` : ''}`, legend: c.grade === 'legend' };
}
const lastCatch = new Map();
function onCatchMsg(m, p) {
  if (m.a !== 'catch') return;
  const now = performance.now() / 1000;
  if (now - (lastCatch.get(m.id) ?? -9) < 3) return; // 너무 자주 오면 무시 (한 마리 잡는 데 몇 초 걸림)
  lastCatch.set(m.id, now);
  const n = catchName(m); if (!n) return;
  plazaApi.view.say(m.id, `🎣 ${n.txt}!`);
  liftFish(m, now);
  if (n.big) { const t = `🎣 ${p.nick}님이 ${n.name || n.txt}을(를) 낚았어요!${n.legend ? ' 🌟' : ''}`; toastHud.toast(t, 3200); logNews(t); }
}
// 잡은 물고기를 머리 위로 들어 올림 (내 화면에 그 사람이 보일 때만)
function liftFish(m, now) {
  const o = others.get(m.id), f = o?.fig;
  if (!f || f.me) return;
  if (f.emo) plazaApi.view.emote(m.id, null);
  if (o.lift) { endLift(o.lift); o.lift = null; }
  o.rod.ungrip(f.c.hands);
  const g = f.c.group, from = o.from || [g.position.x - Math.sin(g.rotation.y) * 5, g.position.z - Math.cos(g.rotation.y) * 5];
  o.lift = startLift(f.c, plazaApi.view.root, m.item, Number.isFinite(m.cm) ? m.cm : 0, from, now);
}
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

// ── 낚시 안 할 때도 낚시터(계단에 들어선 순간부터 판 위)에서는 기포가 보임 (11/25 사용자: 그래야 자리를 옮겨 다님)
//  낚시 중에는 낚시 화면(session.js)이 같은 기포를 그림. 시각 = 서버 시각(모든 사람이 같은 곳·같은 때)
const inPierZone = (p) => p[1] > STAIRS[0].z0 - 0.3 && p[0] > BF_DOCK[0].x0 - 0.5 && p[0] < PIER.x1 + 0.5;
let pb = null, pbSync = false;
const pbSeen = new Set();
// 💬 📍 '🫧 여기 기포!' — 지금 올라와 있는 기포 중 40m 안 가장 가까운 자리
pinFind.bubble = (x, z) => {
  let best = null, bd = 40;
  for (const b of activeBubbles(srvNow() / 1000)) { const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = [b.x, b.z]; } }
  return best;
};
function pierBubbles(now, p) {
  const zone = !!p && !on && curScreen === 'lobby' && inPierZone(p);
  if (!pb) { if (!zone) return; const fx = makeWaterSplash(world.scene); fx.warm(world.renderer, world.camera, world.scene); /* 낚시터에 들어설 때 미리 */ pb = { fx, bfx: makeBubbleFx(world.scene, fx), last: now, was: false }; }
  if (!zone) { // 낚시터를 떠나면(낚시 시작·광장 화면을 떠남 포함) 기포·방울을 한 번에 치움
    if (pb.was) { pb.bfx.update([], now, 10, seaHeight); pb.fx.update(10); pb.was = false; }
    return;
  }
  if (!pbSync) { pbSync = true; syncServerClock().catch(() => {}); }
  const dt = Math.min(0.05, Math.max(0, now - pb.last));
  pb.last = now; pb.was = true;
  const list = activeBubbles(srvNow() / 1000);
  pb.bfx.update(list, now, dt, seaHeight);
  pb.fx.update(dt);
  for (const b of list) if (!pbSeen.has(b.id)) { pbSeen.add(b.id); toastHud.toast(`🫧 ${GENRE_LABEL[b.genre] || ''} 자리 바다에 기포가 올라왔어요! ${Math.ceil(b.left)}초 동안 — 기포 위로 던지면 잘 잡혀요`, 2600); } // 13-3 🫧 어느 자리인지
}
function frame(now, p, walking) {
  // 안내 단추: 낚시 판 위에 서 있거나(누르면 그 자리에서 시작), 걸어가는 중
  if (goal && (plazaApi.pending() !== goal.fn && !walk) && mod) { goal = null; hideRing(); } // 다른 데를 누르거나 WASD로 걸으면 던지러 가던 것은 그만
  const can = !on && curScreen === 'lobby' && !plazaApi.seat() && !sndBox && (!!goal || (!walking && onSpot(p[0], p[1])));
  startBtn.classList.toggle('hidden', !can);
  if (can) {
    const t = goal ? '🎣 낚시하러 가는 중… · 땅을 누르면 취소' : `🌊 바다를 톡 누르면 낚시해요 · ${GENRE_LABEL[standGenre(p[0], p[1])]}`; // 13-3 ⑤ 이 자리 장르
    if (startBtn.dataset.t !== t) { startBtn.dataset.t = t; startBtn.textContent = QH || QUIET_M ? t.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '').trim() : t; startBtn.classList.toggle('going', !!goal); } // 글 속 이모지는 선 아이콘으로 바뀌므로(emojiIcons.js) 마지막 글을 따로 기억
  }
  if (can && !mod) loadFish(); // 판에 들어서면 미리 불러 둠
  ringFrame(now);
  const fdt = lastFrameT ? Math.min(0.1, now - lastFrameT) : 0.016; lastFrameT = now;
  othersFrame(now, fdt); // 계단·선착장에서는 낚싯대 (나·다른 사람)
  liftFx(fdt);
  pierBubbles(now, p);
  // 걸어가다 자리가 가까워지면(판 위, 남은 길 3m) 카메라가 먼저 낚시 화면으로 이어짐
  if (goal && !on && F && onSpot(p[0], p[1]) && plazaApi.left() < NEAR) { enter(); walk = true; F.follow(p[0], p[1], castHeading(goal.x, goal.z), true); }
  if (!on) return;
  const pulled = plazaApi.pulled?.(); // 🔀 랜덤 매칭 GO로 다른 곳(🐋 배)에 옴
  if (pulled) {
    const lost = F.S.mode === 'fight';
    stop();
    toastHud.toast(lost ? `${pulled} · 물고기는 놓아줬어요` : pulled, 2600);
    return;
  }
  if (curScreen !== 'lobby' || plazaApi.seat()) {
    const lost = F.S.mode === 'fight' && !!plazaApi.seat(); // ⚡ 빠른 매치 GO로 탁구대에 섬 (줄다리기 중이었으면 물고기를 놓아줌)
    stop();
    if (plazaApi.seat()) toastHud.toast(lost ? '⚡ 빠른 매치로 탁구대에 왔어요 · 물고기는 놓아줬어요' : '⚡ 빠른 매치로 탁구대에 왔어요', 2600);
    return;
  }
  const rdt = lastT ? Math.min(0.05, now - lastT) : 0.016;
  lastT = now;
  if (walk) {
    if (!goal || plazaApi.pending() !== goal.fn) { stop(); return; } // 다른 일로 걷게 됨
    const d = myPos(); F.follow(d[0], d[1], castHeading(goal.x, goal.z));
  }
  F.frame(rdt);
  boardClear(F.S.standX, F.S.standZ); // 좌우로 걸어도 따라가게 매 프레임
  chatFrame(now);
  $('fish-genre').classList.toggle('fight', F.S.mode === 'fight'); // 휴대폰: 줄다리기 중엔 거리 게이지와 겹쳐서 숨김
  if (camFrom.t < 1) { // 광장 카메라 → 낚시 카메라 (부드럽게 출발·도착)
    camFrom.t = Math.min(1, camFrom.t + rdt / BLEND_IN);
    const e = easeInOut(camFrom.t), c = world.camera;
    orbitBlend(c, camFrom.pos, camFrom.look, camTo.copy(c.position), F.S.camLook, e);
    c.fov = camFrom.fov + (c.fov - camFrom.fov) * e; c.updateProjectionMatrix();
  }
  // 다른 사람 반투명 (새로 들어온 사람도)
  for (const f of plazaApi.view.figs.values()) if (!f.me && !f.fishOp) { f.c.setOpacity(OTHERS_OP, 1); f.fishOp = true; }
}

// ── 광장에 꽂기 (ui/plazaAddons.js, cleanup.md 12번)
registerAddon({
  id: 'fishing',
  key: 'fi', // 광장 상태 메시지의 칸 이름 (바꾸지 않기)
  state: () => (on && !walk ? { b: me.b } : null), // 내 찌 자리 (걸어서 자리 옮기는 동안은 그냥 걷는 사람)
  clean: (v) => (v && typeof v === 'object' ? { b: Array.isArray(v.b) && v.b.length === 2 && v.b.every(fin) && Math.abs(v.b[0]) < 80 && Math.abs(v.b[1]) < 120 ? [v.b[0], v.b[1]] : null } : null),
  msgKind: 'fish',
  onMsg: onCatchMsg,
  spots: {
    gearStand: (sp) => plazaApi.walkNear(sp.door, () => openDress('closet', 'rod')), // 🎣 낚싯대 진열대 → 옷장 [낚시] (items.md 5장)
    market: (sp) => plazaApi.walkNear(sp.door, openMarket), // 🍣 횟집·📈 칠판 (14장 1b): 문 앞으로 걸어가서 횟집 창
  },
  ground: (pt) => { const t = seaTap(pt); if (t) goSea(t); else if (goal) { goal = null; hideRing(); } return !!t; }, // 🌊 바다 톡 (땅을 누르면 가던 것은 취소)
  hot: (pt) => !!seaTap(pt),
  takesOver: () => on, showMe: () => walk,
  noEmote: (p) => { // 😀 emotes.md: 물고기를 낚는 동안만 못 함
    if (p) return others.get(p.id)?.lift ? true : null;
    return !on || walk || F.canEmote() ? null : chatOk() ? '찌가 떨어진 뒤에 할 수 있어요' : '물고기를 낚는 중에는 감정표현을 할 수 없어요';
  },
  playMine: (key) => on && !walk && F.emote(key), // 광장의 내 캐릭터는 숨어 있으니 낚시 캐릭터가 함
  face: (p) => { // 낚시 중이면 찌를, 던지기 전이면 바다를 봄 (팔에서는 서·동쪽)
    const w = p.fi && p.w?.to;
    if (!p.fi) return null;
    return w && p.fi.b ? Math.atan2(-(p.fi.b[0] - w[0]), -(p.fi.b[1] - w[1])) : Math.PI + (w ? castHeading(w[0], w[1]) : 0);
  },
  spot: () => (on && F ? (walk && goal ? { x: goal.x, z: goal.z, mode: 'ready' } : { x: F.S.standX, z: F.S.standZ, mode: F.S.mode }) : null), // 고양이가 옆에 앉을 자리
  frame,
  hidden: () => { if (on || goal) stop(); closeSale(); $('fish-start').classList.add('hidden'); pierBubbles(0, null); },
});
// main.js: 3D를 그린 뒤 (찌 확대 창 · 낚시 화면 글자)
export function fishAfterRender() {
  if (!on) return;
  const W = innerWidth, H = innerHeight;
  F.renderZoom(world.renderer, W, H);
  F.hud(hg, W, H);
}
export const fishDebug = { api: plazaApi, get F() { return F; }, get on() { return on; }, get goal() { return goal; }, get walk() { return walk; }, goSea, start, stop, others, get mobile() { return IS_MOBILE; } };
