import { ic } from '../icons.js';
import { SOLO } from '../solo/flag.js'; // 🏓 탁구만 여는 입구: 낚시·09시 것은 숨김 (docs/dev/pingpong-solo.md 7장)
import { account, buyItem, equipEmotes, equipItem, gacha, loadShop, myEquip, npcMe, testCoins, testEmotes, xmasGiftStatus } from '../account.js';
import { initAudio, playHit, playTable, playUI } from '../audio.js';
import { ACH } from '../achievements.js';
import { gachaMyth, MYTH_PADDLES, PADDLE_PAIR, CATS, DEFAULTS, EMOTE_SLOTS, GACHA_PRICE, GRADES, MYTH_OWNED, GRADE_ORDER, ITEM, ITEMS, POOLS, SALE_OFF, emoteSlots, equipped, forSale, inPool, isHigh, poolOpen, poolPity, swatch } from '../items.js';
import { SEASON_XMAS } from '../xmas/flag.js';
import { xmasLeftText } from '../xmas/ending.js';
import { IS_TEST, ONLINE } from '../net.js';
import { hud } from './hud.js';
import { closeWindow, curScreen, show } from './screen.js';
import { $, QUIET_M, esc, preview, setPreview, world } from './state.js';
import { SERIES_NEED, seriesHave, seriesOf, setOf, setsWith, setBonusText } from '../sets.js';
import { arrange, closetTools, emptyNote, splitOwned } from './closetTools.js';
import { poolList, poolPeek } from './poolList.js';
import { renderTitles, runAchCheck } from './titles.js';
import { markStep } from './firstSteps.js';
import { clearUnseen, peekUnseen, saveUnseen } from '../gachaUnseen.js';
import { initOutfitSets, lookWith, renderOutfitSets, resetOutfitSets } from './outfitSetsBar.js';
import { CUT_RALLY, CUT_SCORE } from '../match.js';
import { countUp, enableWheelX, flipList } from '../util.js';
import { gearState } from '../games/fishing/gear.js';
import { NPC } from '../games/npc/data.js';
import { CARRY, myCarry, setMyCarry } from '../carry.js';
import { gearHow, gearNow, myGear } from './gearText.js';
import { isMythicEmote } from '../mythicEmotes/index.js';
import { startMythicPreview, stopMythicPreview } from '../mythicEmotes/preview.js';

// 뽑기 화면 = 가챠샵 3D (src/gachaShop.js). 꾸미기를 열 때 파일을 불러 두고, 뽑기 탭을 열면 장면을 미리 만들어 둠
// 3D를 못 만들거나 도중에 꺼졌으면 예전 2D 화면(src/gachaShow.js)이 대신함. ?gacha=old = 예전 화면과 비교
let gachaMod = null, gachaLoad = null, gachaOld = new URLSearchParams(location.search).get('gacha') === 'old';
async function pickGacha() {
  if (!gachaOld) { const m = await import('../gachaShop.js'); if (m.prepareGacha()) return m; gachaOld = true; }
  return import('../gachaShow.js');
}
function loadGacha() {
  if (gachaMod && !(gachaMod.gachaBroken?.() && !gachaMod.gachaState.active)) return Promise.resolve(gachaMod);
  if (gachaMod) { gachaMod = null; gachaLoad = null; } // 도중에 3D가 꺼졌음 → 예전 화면으로
  return (gachaLoad ||= pickGacha().then((m) => (gachaMod = m)).catch((e) => { gachaLoad = null; throw e; }));
}

/* ───────── 꾸미기 (옷장 · 뽑기 · 칭호를 한 화면에) ─────────
   뽑기·구매·장착은 서버(supabase/06_shop.sql)가 정하고, 화면은 결과만 보여 준다.
   패널은 오른쪽, 왼쪽에는 내 캐릭터(입어 보기)와 고른 아이템을 크게 보여 주는 카드(#spot). */
let dressTab = 'closet'; // closet | gacha | title
export const dressTabNow = () => dressTab;
// 광장이 연결 (ui/plaza.js → ui/plazaGacha.js): gachaIntro() = 카메라가 뽑기방 문으로 들어가는 연출 (Promise, 못 하면 바로 끝남)
export const dressHooks = { needLogin: null, gachaIntro: null, smashDemo: null, smashBusy: null, paddleDrop: null }; // smashDemo(look) = 랠리에서 내가 스매시 (main.js) // 광장 카메라가 뽑기 탭이면 뽑기 기계를 비춘다 (ui/plaza.js)
let shopTab = 'char'; // 뽑기 통 (char | arena | xmas)
let poolCat = null; // 🗂️ 뽑기 [전체 보기]에서 고른 종류 (null = 닫힘, 'all' = 전체)
let closetCat = 'head'; // 옷장에서 보는 카테고리
let closetGroup = 'char'; // 옷장 큰 탭 (char | pong, shop.md 8장)
let selId = null; // 고른(입어 보는) 아이템. null이면 지금 장착한 것
let shopBusy = false;
let sureId = null; // '정말 살까요?' 확인 중인 버튼
let sureTimer = 0;
let pickSlot = -1; // 😀 감정표현: 바꿀 칸으로 고른 칸 (0~3, -1 = 안 고름)
const gradeName = (g) => (g === 'default' ? '기본' : GRADES[g].name);
const owns = (id) => ITEM[id]?.grade === 'default' || !!account.shop?.owned.has(id);
// 🧭 아직 못 찾은 숨은 단골의 옷·머리: 모두 똑같은 그림자 + '???', 입어 보기 X (숨은 자리의 힌트가 되니까, npc.md 4장)
const kimVeil = (it) => !!it?.kimch && !owns(it.id) && (account.shop?.kim | 0) < it.kimch; // 🌑 챌린지를 아직 못 깸: 까만 윤곽 + ??? + 수수께끼 (kimch-dark.md 4장)
const veilPic = (it) => (it.kimch ? swatch(it).replace('class="sw', 'class="sw silh') : VEIL_PIC);
const veiled = (it) => kimVeil(it) || !!it?.npc && NPC[it.npc].hidden && !owns(it.id) && !account.npc?.[it.npc];
const VEIL_PIC = '<svg class="sw img veil" viewBox="0 0 66 74" aria-hidden="true"><circle cx="33" cy="30" r="15"/><path d="M7 74c0-17 11-26 26-26s26 9 26 26z"/></svg>'; // 단골 수첩의 빈 그림자와 같은 모양
export const SHOP_MSG = {
  error: '서버에 연결하지 못했어요. 잠시 뒤 다시 해 보세요',
  no_coins: '코인이 모자라요',
  no_pieces: '조각이 모자라요',
  empty: '아직 이 뽑기에는 아이템이 없어요',
  closed: '이 뽑기는 잠시 닫혀 있어요',
  shop_closed: '지금은 상점을 잠시 닫았어요. 코인은 그대로예요', // 🚨 관리자가 상점 닫음 (SQL 96)
  owned: '이미 가지고 있어요',
  not_owned: '가지고 있지 않은 아이템이에요',
  locked: '아직 살 수 없어요. 조건을 채우면 열려요', // 🎣 165
  bad: '저장하지 못했어요. 다시 해 보세요',
  no_session: '로그인이 풀렸어요. 다시 로그인해 주세요',
};
const CAT_ICON = { paddle: ic('paddle'), head: ic('hat'), face: ic('smile'), acc: ic('glasses'), body: ic('shirt'), smash: ic('trail'), table: ic('table'), bg: ic('image'), ball: ic('ball'), emote: ic('hand'), rod: ic('rod'), bob: ic('bob') };

function needLogin() {
  if (account.loggedIn) return false;
  playUI('click');
  if (dressHooks.needLogin) { dressHooks.needLogin(); return true; } // 🏓 탁구 입구: 로그인 화면으로 (solo/home.js)
  hud.toast('로그인하면 꾸미기(상점·옷장)를 쓸 수 있어요', 2400);
  return true;
}

export const setMsg = (html, ok = false) => {
  if (QUIET_M) html = msgM(html || '');
  $('dress-msg').innerHTML = html; $('dress-msg').classList.toggle('ok', ok);
};
// 📱 휴대폰: 안내 글은 캐릭터 아래에 잠깐 떴다 사라짐 · 그림 글자 없이 · '바로 사거나…'는 바로 아래 사기 단추가 있어서 뺌
function msgM(html) {
  if (html.includes('왼쪽 카드에서')) return '';
  const el = $('dress-msg');
  for (const a of el.getAnimations()) a.cancel();
  if (html) el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: html.length > 60 ? 7000 : 3500, fill: 'forwards' });
  return html.replace(/[\p{Extended_Pictographic}✔]\uFE0F? ?/gu, '');
}
const ARENA_CATS = ['bg', 'table', 'ball', 'paddle', 'smash']; // 🏓 탁구 탭은 모두 랠리 화면 (shop.md 8장 ②)
// 💥 스매시 연출: 랠리에서 내가 한 번 스매시해서 보여 줌
const showSmash = (it, cut = false) => { if (it?.cat === 'smash') dressHooks.smashDemo?.(it.fx || 'basic', cut ? { label: account.player?.nick || '' } : null); };
// 🔴 뽑기에서 신화 스매시 공을 깬 순간: 뒤를 🏓 랠리 화면으로 바꾸고 그림 준비 → 뽑기 화면을 숨기고(hide) 바로 그 🎬 컷신 → 끝나면 원래대로
//   (gachaShop.js cutScene이 끝나길 기다렸다가 빛기둥 등장을 이어서 함)
async function mythCut(it, hide) {
  if (it?.cat === 'paddle') return paddleCut(it, hide);
  if (it?.cat === 'emote' && isMythicEmote(it?.emote)) {
    const t0 = performance.now();
    await new Promise((ok) => {
      const w = () => (world.isWarm !== false || performance.now() - t0 > 1200 ? ok() : requestAnimationFrame(w));
      requestAnimationFrame(w);
    });
    hide();
    await new Promise((ok) => {
      let done = false;
      const fin = () => { if (done) return; done = true; clearTimeout(guard); ok(); };
      const guard = setTimeout(() => { stopMythicPreview(); fin(); }, 8500);
      startMythicPreview(world, it.emote, {
        look: myEquip(),
        winnerName: account.player?.nick || '나',
        sound: true,
        onEnd: fin,
      });
    });
    return;
  }
  if (it?.cat === 'body' && it.grade === 'myth') {
    const old = preview;
    setPreview({ look: { ...myEquip(), body: it.id }, front: true, arena: true, center: true });
    world.rewarm?.();
    const t0 = performance.now();
    await new Promise((ok) => { const w = () => (world.isWarm !== false || performance.now() - t0 > 1200 ? ok() : requestAnimationFrame(w)); requestAnimationFrame(() => requestAnimationFrame(w)); });
    const me = world.team?.[0]?.[0];
    me?.setFirstPerson?.(false);
    me?.setRally?.(0);
    hide();
    await new Promise((ok) => setTimeout(ok, 700));
    me?.setRally?.(10);
    playUI('point');
    await new Promise((ok) => setTimeout(ok, 850));
    me?.setRally?.(20);
    playHit('perfect', null, null, null);
    await new Promise((ok) => setTimeout(ok, 950));
    me?.setRally?.(0);
    setPreview(old);
    return;
  }
  if (!it?.fx || !dressHooks.smashDemo) return;
  const old = preview;
  setPreview({ look: { ...myEquip(), smash: it.id }, arena: true });
  world.rewarm?.();
  const t0 = performance.now();
  await new Promise((ok) => { const w = () => (world.isWarm !== false || performance.now() - t0 > 1500 ? ok() : requestAnimationFrame(w)); requestAnimationFrame(() => requestAnimationFrame(w)); });
  hide();
  dressHooks.smashDemo(it.fx, { label: account.player?.nick || '', now: true });
  const t1 = performance.now();
  await new Promise((ok) => { const w = () => (!dressHooks.smashBusy?.() || performance.now() - t1 > 7000 ? ok() : requestAnimationFrame(w)); requestAnimationFrame(() => requestAnimationFrame(w)); });
  await new Promise((ok) => setTimeout(ok, 350)); // 스매시가 날아가는 끝자락까지 조금
  setPreview(old);
}
// 🎰 신화 탁구채 등장 장면 (paddleDrop.js, paddle-myth.md 13장): 캡슐 빛이 화면을 덮은 동안 그림 준비를 다 끝내고 → 장면 → 다시 빛으로 덮고 뽑기방
async function paddleCut(it, hide) {
  const drop = dressHooks.paddleDrop, pair = PADDLE_PAIR[it.model];
  if (!drop || !pair) return;
  const raf = () => new Promise(requestAnimationFrame), el = document.createElement('div'), old = preview;
  const fade = (to, ms) => el.firstChild.animate([{ opacity: +getComputedStyle(el.firstChild).opacity }, { opacity: to }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
  el.id = 'smash-drop'; el.innerHTML = `<i></i><p>'${esc(ITEM['smash_' + pair].name.replace(/\(.*/, ''))}' 스매시 연출은 따로 얻어요</p>`;
  document.body.append(el);
  try {
    await fade(1, 260);
    setPreview({ look: { ...myEquip(), paddle: it.id }, arena: true });
    drop.prep(it, pair);
    const t0 = performance.now(), late = (ms) => performance.now() - t0 > ms;
    await raf(); await raf();
    while (world.arenaBusy && !late(3000)) await raf(); // 경기 배경부터
    world.rewarm?.();
    let ok = false;
    drop.warm().then(() => { ok = true; });
    await raf(); await raf();
    while ((!ok || world.isWarm === false) && !late(4500)) await raf();
    hide();
    for (let i = 0; i < 3; i++) await raf(); // 첫 몇 장면은 빛 아래에서 그림
    if (!drop.on) return;
    drop.play(); fade(0, 520);
    const t1 = performance.now(), past = (ms) => performance.now() - t1 > ms;
    while (!past(2900) && drop.on) await raf();
    el.classList.add('say');
    while (!drop.over && !past(9000)) await raf();
    el.classList.remove('say');
    await fade(1, 260);
  } finally {
    drop.stop(); setPreview(old);
    fade(0, 420).then(() => el.remove()); // 뽑기방이 빛 아래에서 다시 나타남
  }
}
// 아이템 고르기 = 캐릭터에 입혀 보기
function select(id) {
  selId = id;
  stopMythicPreview();
  if (id && veiled(ITEM[id])) { setPreview({ look: myEquip() }); return; } // 🧭 입어 보기 X
  // 😀 감정표현: 내 캐릭터가 앞을 보고 그 동작을 한 번 해 봄 (고를 때마다 처음부터). 신화는 더미/NPC 패자와 풀 승리 컷신 프리뷰
  const emo = id ? ITEM[id].cat === 'emote' : dressTab === 'closet' && closetCat === 'emote';
  if (emo) {
    const it = id && ITEM[id];
    if (it && isMythicEmote(it.emote)) {
      setPreview({ look: myEquip(), cam: 'emoteFar', emote: null });
      startMythicPreview(world, it.emote, {
        look: myEquip(),
        winnerName: account.player?.nick || '나',
        sound: true,
      });
      return;
    }
    setPreview({ look: myEquip(), cam: it?.grade === 'legend' ? 'emoteFar' : 'emote', emote: it ? { id: it.emote, at: performance.now() } : null });
    return;
  }
  // 얼굴·악세사리를 고르는 중이면 카메라가 앞으로 돌아가 얼굴을 비춘다 (사용자 확정, main.js의 PV_FRONT)
  const front = id ? ITEM[id].cat === 'face' || ITEM[id].cat === 'acc' : dressTab === 'closet' && (closetCat === 'face' || closetCat === 'acc');
  // 배경·탁구대·탁구공 칩이면 장착한 것을 눌러도 그 경기장 랠리를 계속 보여 준다 (plaza.js arenaPreview)
  const arena = id ? ARENA_CATS.includes(ITEM[id].cat) : dressTab === 'closet' && ARENA_CATS.includes(closetCat);
  // 🎣 낚싯대·찌: 내 캐릭터가 낚싯대를 들어 보임 (ui/fishing.js gearView)
  const gc = id ? ITEM[id].cat : dressTab === 'closet' ? closetCat : '', gear = GROUPS.fish.cats.includes(gc) ? gc : null;
  setPreview({ look: id ? { ...myEquip(), [ITEM[id].cat]: id } : myEquip(), front, arena, gear, cat: gc, ...(gear ? { cam: gear } : {}) });
}

export async function openDress(tab, cat = null) { // cat: 옷장 칩 (광장 말하기 → '옷장에서 고르기'는 'emote')
  if (needLogin()) return;
  playUI('click');
  dressTab = tab; poolCat = null;
  if (cat && CATS[cat]) { closetCat = cat; closetGroup = groupOf(cat); pickSlot = -1; }
  sureId = null;
  resetOutfitSets();
  select(null);
  $('gacha-result').innerHTML = '';
  setMsg('');
  // 🎁 지난번 뽑기 연출을 끝까지 못 봤으면(오류·새로고침) 그 결과를 뽑기 탭에 다시 보여 준다 (gachaUnseen.js)
  const unseen = HOME() ? null : peekUnseen();
  if (unseen) { dressTab = 'gacha'; if (POOLS[unseen.pool]) shopTab = unseen.pool; }
  show('dress');
  renderDress();
  if (account.npc === null) npcMe().then((r) => { if (r.status === 'ok' && curScreen === 'dress') renderDress(); }); // 🧭 찾은 단골 (veiled)
  if (!gachaOld) import('../gachaShop.js').catch(() => {}); // 파일만 미리 (장면은 뽑기 탭에서)
  if (!account.shop) {
    setMsg('불러오는 중…');
    const r = await loadShop();
    setMsg(r.status === 'ok' ? '' : SHOP_MSG[r.status] || SHOP_MSG.error);
    renderDress();
  }
  else freshGear();
  if (unseen && dressTab === 'gacha') showUnseen(unseen);
}
// 🎣 [낚시]를 열 때: 그사이 낚은 마릿수·대어잡이 귀항을 조용히 다시 받음 (해금 진행)
async function freshGear() {
  if (closetGroup !== 'fish' || dressTab !== 'closet' || !account.shop || shopBusy) return;
  const was = JSON.stringify(account.shop.gear);
  await loadShop();
  if (curScreen === 'dress' && JSON.stringify(account.shop?.gear) !== was) renderDress();
}

// ✋ 평소 손에 드는 것 (carry.js): 옷장 탁구채·낚싯대 칸 맨 위. 이 기기에 저장, 광장·집·마을에서만 보임
function renderCarry(on) {
  const el = $('carry-row'); el.classList.toggle('hidden', !on); if (!on) return;
  const now = myCarry() || 'paddle';
  el.innerHTML = `<span>평소 손에</span>${Object.entries(CARRY).map(([k, n]) => `<button type="button" data-carry="${k}" class="${k === now ? 'on' : ''}" aria-pressed="${k === now}">${n}</button>`).join('')}`;
}
$('carry-row').addEventListener('click', (e) => {
  const b = e.target.closest('[data-carry]'); if (!b) return;
  playUI('click'); setMyCarry(b.dataset.carry); selId = null; renderDress();
  setPreview({ look: myEquip() }); // 광장에 선 내 모습으로 바로 보이기
  setMsg('광장·집·마을에서 이렇게 다녀요. 탁구를 칠 땐 늘 탁구채를 들어요', true);
});

let lastWallet = null;
function setWalletNum(el, iconHtml, val, prev) {
  let numEl = el.querySelector('.val-num');
  if (!numEl) {
    el.innerHTML = `${iconHtml} <span class="val-num"></span>`;
    numEl = el.querySelector('.val-num');
  }
  if (prev != null && prev !== val) countUp(numEl, prev, val);
  else numEl.textContent = val.toLocaleString();
}
function renderWallet() {
  const p = account.player || {};
  const id = account.loggedIn ? (account.nick || '') : null;
  const coins = p.coins ?? 0, pieces = p.pieces ?? 0;
  const same = lastWallet && lastWallet.id === id;
  setWalletNum($('shop-coins'), '<i class="coin-dot"></i>', coins, same ? lastWallet.coins : null);
  setWalletNum($('shop-pieces'), ic('puzzle'), pieces, same ? lastWallet.pieces : null);
  lastWallet = id != null ? { id, coins, pieces } : null;
}

export function renderDress() {
  renderWallet();
  for (const t of ['closet', 'gacha', 'title']) $(`tab-${t}`).classList.toggle('on', dressTab === t);
  const g = dressTab === 'gacha', tt = dressTab === 'title';
  $('pane-gacha').classList.toggle('hidden', !g);
  $('pane-title').classList.toggle('hidden', !tt);
  $('cat-chips').classList.toggle('hidden', g || tt);
  $('item-grid').classList.toggle('hidden', g || tt);
  showTools(!g && !tt && closetGroup !== 'fish');
  $('emote-slots').classList.toggle('hidden', g || tt || closetCat !== 'emote');
  renderOutfitSets(dressTab === 'closet');
  renderCarry(!SOLO && !g && !tt && (closetCat === 'paddle' || closetCat === 'rod'));
  if (tt) { renderTitles(); $('spot').classList.add('hidden'); if (!account.ach) runAchCheck(); return; }
  if (g) { renderGacha(); setTimeout(() => { if (dressTab === 'gacha') loadGacha().catch(() => {}); }, 400); }
  else { renderChips(); renderGrid(); if (closetCat === 'emote') renderSlots(); }
  renderSpot();
}

// 🗂️ 옷장 큰 탭 (shop.md 8장, 12/12): 👤 캐릭터 / 🏓 탁구 → 그 아래 세부 칩. 크리스마스 한정은 각 칸 맨 위에 (🎄 탭은 없앰, 12/12 사용자)
// 아이템이 아직 없는 카테고리는 숨김 (HANDOVER P-03, 12/10). 크리스마스 악세사리처럼 나중에 생기면 저절로 보임
const GROUPS = {
  char: { name: '캐릭터', icon: '👤', cats: ['head', 'face', 'acc', 'body', 'emote'] },
  pong: { name: '탁구', icon: '🏓', cats: ['bg', 'paddle', 'ball', 'table', 'smash'] },
  fish: { name: '낚시', icon: '🎣', cats: ['rod', 'bob'] }, // 해금 → 구매 (fishing/items.md 5장)
};
const groupOf = (cat) => Object.keys(GROUPS).find((g) => GROUPS[g].cats.includes(cat)) || 'pong';
// 🎣 낚싯대·찌 칸: 0 가진 것 · 1 해금됐고 아직 안 산 것(지금 살 수 있음) · 2 잠긴 것(판매 중지 포함)
const gearKind = (it) => (owns(it.id) ? 0 : !gearLocked(it) && !SALE_OFF.has(it.id) ? 1 : 2);
const GEAR_SEP = ['가지고 있어요', '지금 살 수 있어요', '아직 잠겨 있어요'];
const gearLocked = (it) => !!it.gear && !owns(it.id) && !gearState(it.gear, myGear()).open;
const visibleInCloset = (it) => owns(it.id) || (SOLO && (it.ach || it.npc) ? false : it.kimch ? account.shop?.kim != null : it.pool !== 'xmas' || SEASON_XMAS); // kim이 없으면 198 전 서버
const inGroup = (it, cat) => it.cat === cat && visibleInCloset(it);
const groupKeys = () => Object.keys(GROUPS).filter((g) => !SOLO || g !== 'fish');
const HOME = () => document.body.classList.contains('home-dress'); // 👕 내 집 서랍장에서 연 옷장 (plazaHome.js openCloset): 캐릭터 옷만
const catsOf = (g) => GROUPS[g].cats.filter((cat) => ITEMS.some((i) => i.grade !== 'default' && i.cat === cat && visibleInCloset(i)));
function renderChips() {
  const cats = catsOf(closetGroup);
  if (QUIET_M) { // 📱 큰 탭 없이 한 줄로 (밀어 보기). 묶음 사이엔 얇은 금
    const old = $('cat-chips').querySelector('.chip-row')?.scrollLeft || 0;
    $('cat-chips').innerHTML = '<div class="chip-row">' + (HOME() ? ['char'] : groupKeys()).map((g) => { const has = catsOf(g); return GROUPS[g].cats.filter((c) => c === closetCat || has.includes(c)).map((c) =>
      `<button class="${c === closetCat ? 'on' : ''}" data-cat="${c}">${CATS[c].name}</button>`).join(''); }).join('<i class="chip-gap"></i>') + '</div>';
    const row = $('cat-chips').querySelector('.chip-row'), on = row.querySelector('.on');
    row.scrollLeft = old;
    if (on) row.scrollLeft = Math.min(Math.max(old, on.offsetLeft + on.offsetWidth + 60 - row.clientWidth), on.offsetLeft - 60);
    return;
  }
  $('cat-chips').innerHTML = '<div class="seg sub group-tabs">' + groupKeys().map((g) =>
    `<button class="${g === closetGroup ? 'on' : ''}" data-group="${g}">${GROUPS[g].icon} ${GROUPS[g].name}</button>`).join('') + '</div>'
    + '<div class="chip-row">' + GROUPS[closetGroup].cats.filter((cat) => cat === closetCat || cats.includes(cat)).map((cat) =>
      `<button class="${cat === closetCat ? 'on' : ''}" data-cat="${cat}">${CAT_ICON[cat] || ''} ${CATS[cat].name}</button>`,
    ).join('') + '</div>';
  enableWheelX($('cat-chips').querySelector('.chip-row'));
}
// 🎖️ 획득 전용(뽑기에서 안 나옴)은 맨 아래에 따로 모음 (사용자 확정 1/2)
// 각 칸에서 크리스마스 한정을 맨 위에 따로 모으고 줄을 그어 구별 (사용자 확정 12/12)
function withXmasTop(list, card, split = false) { // split = 가진 것 / 없는 것 제목으로 나눔 (낚시 칸은 따로 나눔)
  const mid = (l) => (split ? splitOwned(l, owns, card) : l.map(card).join(''));
  const x = list.filter((i) => i.pool === 'xmas'), e = list.filter((i) => i.pool === 'earn');
  if (!x.length && !e.length) return mid(list);
  return (x.length ? `<li class="grid-sep xmas">🎄 크리스마스 한정${xmasLeftText() ? ` · 12/31까지 (${xmasLeftText()})` : ''}</li>` + x.map(card).join('') : '')
    + (x.length && !split ? '<li class="grid-sep">기본 아이템</li>' : '') + mid(list.filter((i) => i.pool !== 'xmas' && i.pool !== 'earn'))
    + (e.length ? '<li class="grid-sep">획득 전용 · 뽑기에서 나오지 않아요</li>' + e.map(card).join('') : '');
}

const showTools = closetTools($('item-grid'), () => { playUI('click'); renderGrid(); });
// 아이템 카드: 가진 것 먼저(없는 건 🔒 흐리게). 없는 건 '크게 보기' 카드에서 사기
let lastGridKey = '';
const cardRevHtml = (it, have, isOn) => {
  const txt = kimVeil(it) ? '???' : isOn ? '장착 중' : have || (it.gear && gearKind(it) === 1) ? gradeName(it.grade) : gearLocked(it) ? gearNow(it.gear, myGear()) : it.ach ? '업적' : it.npc ? '단골 보상' : it.price ? it.price.toLocaleString() : GRADES[it.grade] ? `${GRADES[it.grade].buy.toLocaleString()}` : gradeName(it.grade);
  return `<span class="card-rev">${esc(txt)}</span>`;
};
const skelCardsHtml = (n = 8) => Array.from({ length: n }, () => '<li class="card skel-card" aria-hidden="true"><span class="skel sk-img"></span><span class="skel sk-ln"></span></li>').join('');
function renderGrid() {
  if (!account.shop) {
    lastGridKey = '';
    $('item-grid').innerHTML = skelCardsHtml(8);
    return;
  }
  if (closetCat === 'emote') { renderEmoteGrid(); return; }
  const gridKey = `${closetGroup}:${closetCat}:shop`;
  const anim = gridKey !== lastGridKey;
  lastGridKey = gridKey;
  const on = equipped(myEquip(), closetCat)?.id;
  const tidy = closetGroup !== 'fish', all = ITEMS.filter((i) => inGroup(i, closetCat));
  const list = tidy ? arrange(all, owns, kimVeil) : all.sort((a, b) => (owns(b.id) - owns(a.id)) || (closetGroup === 'fish' ? gearKind(a) - gearKind(b) : 0) || (a.grade === 'default' ? -1 : b.grade === 'default' ? 1 : 0));
  let idx = 0;
  const grid = $('item-grid');
  let sep = -1; // 🎣 지금까지 제목을 붙인 칸 (items.md 5장)
  const write = () => {
    grid.innerHTML = list.length ? withXmasTop(list, (it) => {
      const have = owns(it.id), isOn = it.id === on, hid = veiled(it);
      const kind = closetGroup === 'fish' ? gearKind(it) : -1, open = kind === 1; // 🎣 해금은 됐고 아직 안 산 것: 자물쇠 없이 또렷하게 + 값
      const head = kind > sep ? `<li class="grid-sep">${GEAR_SEP[sep = kind]}</li>` : '';
      const price = open ? `<span class="card-price"><i class="coin-dot"></i>${GRADES[it.grade].buy.toLocaleString()}</span>` : '';
      const cls = ['card', `g-${kimVeil(it) ? 'default' : it.grade}`, isOn ? 'on' : '', it.id === selId ? 'sel' : '', have || open ? '' : 'locked', anim ? 'stagger-in' : ''].filter(Boolean).join(' ');
      const st = anim ? ` style="--i:${Math.min(idx++, 11)}"` : '';
      const corner = isOn ? `<span class="corner on">${ic('check')}</span>` : have || open ? '' : `<span class="corner">${ic('lock')}</span>`;
      return `${head}<li class="${cls}" data-id="${it.id}"${st}>${cardRevHtml(it, have, isOn)}${corner}${hid ? veilPic(it) : swatch(it)}<span class="nm">${hid ? '???' : esc(it.name)}</span>${price}<i class="bar"></i></li>`;
    }, tidy) + (tidy ? emptyNote(list) : '') : all.length ? emptyNote(list) : '<li class="empty-msg">곧 열려요!</li>';
  };
  if (anim) write();
  else flipList(grid, 'li[data-id]', (el) => el.dataset.id, write);
}

// 😀 감정표현 (emotes.md 2단계): 위에 고른 4칸, 아래에 감정표현 카드(칸에 든 것은 칸 번호). 일반 → 고급 → 전설 순
function renderEmoteGrid() {
  const gridKey = `${closetGroup}:emote:shop`;
  const anim = gridKey !== lastGridKey;
  lastGridKey = gridKey;
  const slots = emoteSlots(myEquip());
  const list = arrange(ITEMS.filter((i) => inGroup(i, 'emote')), owns);
  let idx = 0;
  const grid = $('item-grid');
  const write = () => {
    grid.innerHTML = withXmasTop(list, (it) => {
      const have = owns(it.id), n = slots.indexOf(it.id), isOn = n >= 0;
      const cls = ['card', `g-${it.grade}`, isOn ? 'on' : '', it.id === selId ? 'sel' : '', have ? '' : 'locked', anim ? 'stagger-in' : ''].filter(Boolean).join(' ');
      const st = anim ? ` style="--i:${Math.min(idx++, 11)}"` : '';
      const corner = isOn ? `<span class="corner on num">${n + 1}</span>` : have ? '' : `<span class="corner">${ic('lock')}</span>`;
      return `<li class="${cls}" data-id="${it.id}"${st}>${cardRevHtml(it, have, isOn)}${corner}${swatch(it)}<span class="nm">${esc(it.name)}</span><i class="bar"></i></li>`;
    }, true) + emptyNote(list);
  };
  if (anim) write();
  else flipList(grid, 'li[data-id]', (el) => el.dataset.id, write);
}
const EMO_USE = SOLO ? '승리 포즈' : '광장·승리 포즈';
function renderSlots() {
  const slots = emoteSlots(myEquip());
  $('emote-slots').innerHTML = `<div class="es-head">${ic('hand')} 내 감정표현 <small>${EMO_USE}에 쓸 ${EMOTE_SLOTS}개</small></div><div class="es-row">`
    + slots.map((id, i) => {
      const it = id && ITEM[id];
      const cls = ['es-slot', it ? `g-${it.grade}` : 'empty', pickSlot === i ? 'pick' : '', it && it.id === selId ? 'sel' : ''].join(' ');
      return `<button class="${cls}" data-slot="${i}"><span class="es-n">${i + 1}</span>${it ? swatch(it) + `<span class="nm">${esc(it.name)}</span><i class="es-x" data-rm="${i}" title="빼기">${ic('x')}</i>` : '<span class="nm">빈칸</span>'}</button>`;
    }).join('') + '</div>'
    + (ONLINE ? '' : '<button id="btn-test-emotes" class="small">🧪 감정표현 모두 받기 (이 브라우저에서만)</button>');
}
// 4칸 저장 (서버 67_emotes.sql). 고른 감정표현 미리 보기는 그대로 둠
async function saveSlots(slots, msg) {
  shopBusy = true;
  renderSpot();
  const r = await equipEmotes(slots);
  shopBusy = false;
  pickSlot = -1;
  if (r.status === 'ok') { playUI('click'); setMsg(msg, true); } else setMsg(SHOP_MSG[r.status] || SHOP_MSG.error);
  renderDress();
}
// 감정표현 카드를 누름: 미리 보기 + 가진 것이면 칸에 넣기(고른 칸 → 없으면 첫 빈칸)
function emoteCard(it) {
  select(it.id);
  const slots = emoteSlots(myEquip()), n = slots.indexOf(it.id);
  if (!owns(it.id)) { setMsg('🔒 아직 없어요. 왼쪽 카드에서 바로 사거나 캐릭터 뽑기로 얻을 수 있어요'); pickSlot = -1; renderDress(); return; }
  if (n >= 0 && pickSlot < 0) { setMsg(`${n + 1}번 칸에 들어 있어요`); renderDress(); return; }
  putEmote(it, pickSlot);
}
function putEmote(it, at = -1) {
  const slots = emoteSlots(myEquip()), n = slots.indexOf(it.id);
  const to = at >= 0 ? at : slots.indexOf(null);
  if (to < 0) { setMsg('칸이 꽉 찼어요 · 바꿀 칸을 먼저 누른 뒤 골라 주세요'); renderDress(); $('emote-slots').querySelector('.es-row')?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return; }
  if (n === to) { pickSlot = -1; renderDress(); return; }
  if (n >= 0) slots[n] = slots[to]; // 다른 칸에 있던 것이면 자리 바꾸기
  slots[to] = it.id;
  saveSlots(slots, `✔ ${esc(it.name)} → ${to + 1}번 칸`);
}

// 이 아이템이 들어 있는 세트 안내 (src/sets.js): 머리 + 몸 = 세트, 세 번째까지 = 완전 세트. 입고 있는 건 ✓
function setInfo(it) {
  const look = selId ? { ...myEquip(), [it.cat]: it.id } : myEquip();
  return setsWith(it.id).map((st) => {
    const on = (id) => look[ITEM[id].cat] === id;
    const piece = (id) => `<b class="${on(id) ? 'on' : ''}">${on(id) ? '✓ ' : ''}${esc(ITEM[id].name)}</b>`;
    if (st.noBonus) {
      if (QUIET_M) return `<div class="spot-set">세트 「${esc(st.name)}」 ${piece(st.head)} + ${piece(st.body)}, 전용 칭호 해금 <i>더 보기</i>`
        + `<p>${piece(st.third)}까지 입으면 상위 전용 칭호 해금</p></div>`;
      return `<div class="spot-set">${ic('sparkle')} 세트 「${esc(st.name)}」: ${piece(st.head)} + ${piece(st.body)} → 전용 칭호 해금`
        + `<br>완전 세트: + ${piece(st.third)} → 상위 전용 칭호 해금</div>`;
    }
    if (QUIET_M) return `<div class="spot-set">세트 「${esc(st.name)}」 ${piece(st.head)} + ${piece(st.body)}, ${setBonusText(st)} <i>더 보기</i>` // 📱 한 줄만, 누르면 완전 세트까지
      + `<p>${piece(st.third)}까지 입으면 ${setBonusText(st, true)}, 칭호도 받아요</p></div>`;
    return `<div class="spot-set">${ic('sparkle')} 세트 「${esc(st.name)}」: ${piece(st.head)} + ${piece(st.body)} → ${setBonusText(st)}`
      + `<br>완전 세트: + ${piece(st.third)} → ${setBonusText(st, true)} · 칭호도 받아요</div>`;
  }).join('') + seriesInfo(it);
}
// 🧩 시리즈 완성 ★★★ 안내 (sets.js SERIES): 아무거나 5개 모으기, 지금 몇 개
function seriesInfo(it) {
  const x = seriesOf(it.id);
  return x ? `<div class="spot-set">「${esc(x.name)}」 시리즈 ${SERIES_NEED}개 모으기: <b class="on">${Math.min(seriesHave(x, account.shop?.owned), SERIES_NEED)} / ${SERIES_NEED}</b> → 전용 칭호</div>` : '';
}

// ✨ 전설 탁구채·공·🎄 크리스마스 전설 아이템이 하는 일 (크게 보기 카드에 한 줄)
//  실제 효과: fx.js(탁구채) · balls.js · tables-legend.js · faces.js · outfits.js · xmas/tables.js · arena-snow.js · hats.js · outfits.js — 효과를 바꾸면 여기도
const LEGEND_FX = {
  paddle_pan: '칠 때 기름이 탁! 튀고 김이 모락',
  paddle_guitar: '칠 때 음표가 둥실',
  paddle_keyboard: '칠 때 키캡이 톡톡',
  paddle_mouse: '칠 때 클릭 물결·화살표',
  paddle_phone: '칠 때 하트·좋아요가 뿅뿅',
  paddle_duck: '칠 때 물이 첨벙·비눗방울',
  paddle_hammer: "칠 때 별이 팡 + '뿅!'",
  paddle_katana: '공마다 다르게 베어요 · 랠리 10회·20회에 번개가 깨어나요 · 득점하면 칼날을 훑고 찰칵',
  paddle_revolver: '총구로 공을 쏴요 · 랠리 10회·20회에 불씨가 살아나요 · 득점하면 빙글 돌리고 후~',
  paddle_gauntlet: '주먹으로 공을 쳐요 · 랠리 10회·20회에 별자리가 켜져요 · 득점하면 손바닥에 쿵',
  paddle_keytar: '칠 때마다 가락이 이어져요 · 랠리 10회·20회에 연주가 풍성해져요 · 득점하면 곡 한 마디',
  paddle_xmas_cane: '칠 때 황금 별·눈가루가 반짝',
  paddle_xmas_gift: '칠 때 리본·별이 팡!',
  ball_asteroid: '튈 때 충격파·돌 조각 + 탁구대에 충돌 자국 · 불꼬리',
  ball_dragon: '튈수록 금이 더 가고 불씨가 튀어요 · 스매시 때 날개를 펼쳐요',
  ball_sun: '튈 때 불꽃 + 탁구대에 불꽃 자국 · 스매시면 플레어 폭발',
  ball_xmas_snow: '튈 때 눈가루 · 날아갈 때 눈꽃 꼬리',
  table_arcade: '공이 튈 때마다 화면에 점수·외계인이 퐁 · 랠리가 길면 COMBO · 스매시 득점 때 K.O.!',
  table_carpet: '공이 튀면 양탄자가 물결 · 스매시 득점 때 램프에서 지니가 나와요',
  table_turtle: '거북이가 공을 따라봐요 · 공이 튀면 물방울 · 스매시 득점 때 등껍질에 쏙 들어갔다 빼꼼',
  table_cake: '공이 튀면 촛불이 일렁 · 스매시 득점 때 촛불이 훅 꺼졌다 하나씩 다시 켜져요',
  table_cloud: '공이 튀면 폭신 · 랠리가 길수록 반짝반짝 · 득점 때 하트 풍선이 둥실',
  table_xmas_ginger: '공이 튀면 창문이 반짝·젤리 별',
  table_xmas_sled: '공이 튀면 금빛 반짝·별',
  bg_snow: '스매시 득점 시 특별한 연출',
  face_mood: '퍼펙트·스매시 때 >▽< · 득점하면 의기양양 · 실점하면 X_X',
  face_laser: '눈이 붉게 빛나요 · 퍼펙트·스매시 때 레이저 발사',
  face_fire: '랠리가 길수록 눈의 불꽃이 커지고 · 퍼펙트·스매시 때 확 타올라요',
  head_crown: '보석이 반짝 · 퍼펙트·스매시·득점 때 빛줄기와 별이 솟아요',
  head_halo: '빛 고리가 빙글 · 날개가 파닥 · 퍼펙트·스매시·득점 때 고리가 번쩍',
  head_cloud: '가끔 보슬비·무지개 · 퍼펙트·스매시 때 번개가 찌릿',
  head_flame: '랠리가 길수록 불이 커지고 · 퍼펙트·스매시 때 확 타올라요',
  head_bear: '퍼펙트·득점 때 하트가 퐁퐁 · 놓치면 찌그러져요',
  head_xmas_crown: '머리 위로 눈송이가 빙글빙글 · 스매시·득점 때 얼음꽃',
  body_cape: '움직이면 망토가 휘날려요 · 칠 때 휙 + 금빛 별',
  body_duck: '물결 위에 둥둥 · 칠 때마다 출렁 + 물방울',
  body_mirror: '무대 조명이 빙글빙글 · 칠 때 번쩍 + 반짝이 폭발',
  body_knight: '갑옷에 빛이 쓱 지나가요 · 칠 때 번쩍 + 천이 휙',
  body_bear: '꼬리 살랑 · 걸으면 몸이 말랑 출렁 · 칠 때 하트 뿅',
  body_xmas_tree: '꼬마전구가 차례로 반짝여요',
};

// 🏷️ 효과 태그 (중간 방법, 12/15 사용자 확정): 카드에는 태그만, 마우스를 올리거나 누르면 위 문장(LEGEND_FX)이 말풍선으로
const TAG = {
  sound: '🔊 특별한 소리', hit: '✨ 칠 때 효과', bounce: '🏓 튈 때 효과',
  perfect: '⭐ 퍼펙트·스매시 반응', rally: '🔥 긴 랠리 반응', smash: '💥 스매시 득점 연출', glow: '🌟 늘 반짝여요',
  special: '✨ 특별한 연출', hurt: '💔 점수를 잃으면 무너져요', cut: '🎬 매치 포인트·긴 랠리 땐 컷신',
};
const FX_TAGS = {
  paddle_pan: ['hit'], paddle_guitar: ['hit'], paddle_keyboard: ['hit'], paddle_mouse: ['hit'], paddle_phone: ['hit'],
  paddle_duck: ['hit'], paddle_hammer: ['hit'], paddle_katana: ['hit', 'rally'], paddle_revolver: ['hit', 'rally'], paddle_gauntlet: ['hit', 'rally'], paddle_keytar: ['hit', 'rally'], paddle_xmas_cane: ['hit'], paddle_xmas_gift: ['hit'],
  ball_asteroid: ['bounce'], ball_dragon: ['bounce'], ball_sun: ['bounce'], ball_xmas_snow: ['bounce'],
  table_arcade: ['bounce', 'rally', 'smash'], table_carpet: ['bounce', 'smash'], table_turtle: ['bounce', 'smash'],
  table_cake: ['bounce', 'smash'], table_cloud: ['bounce', 'rally'], table_xmas_ginger: ['bounce'], table_xmas_sled: ['bounce'],
  bg_snow: ['smash'],
  face_mood: ['perfect'], face_laser: ['perfect'], face_fire: ['perfect', 'rally'],
  head_crown: ['perfect'], head_halo: ['perfect'], head_cloud: ['perfect'], head_flame: ['perfect', 'rally'], head_bear: ['perfect'], head_xmas_crown: ['perfect'],
  body_cape: ['hit'], body_duck: ['hit'], body_mirror: ['hit'], body_knight: ['hit'], body_bear: ['hit'], body_xmas_tree: ['glow'],
};
// 아이템 하나의 태그 목록 + 자세한 문장
function fxInfo(it) {
  const keys = [...(FX_TAGS[it.id] || [])];
  const more = [];
  if (it.sound) keys.unshift('sound'); // 소리 이름은 보여 주지 않는다 (사용자 결정)
  if (it.hatch && !keys.includes('smash')) { keys.push('smash'); more.push('스매시로 득점하면 알이 깨져요'); } // 계란·드래곤 알
  if (it.cat === 'table' && it.grade === 'rare') keys.push('bounce');
  if (LEGEND_FX[it.id]) more.unshift(LEGEND_FX[it.id]);
  if (it.effect) { keys.push(it.cat === 'acc' ? 'hurt' : it.cat === 'paddle' ? 'hit' : 'glow'); more.unshift(it.effect); } // 🌑 darkItems.js
  // 💥 스매시 연출(12/16 사용자 확정): 고급 = 특별한 연출 · 신화 = + 컷신 (조건은 match.js CUT_SCORE·CUT_RALLY)
  if (it.cat === 'smash' && (it.grade === 'rare' || it.grade === 'myth')) keys.push('special');
  if (it.cat === 'smash' && it.grade === 'myth') { keys.push('cut'); more.push(`한 팀이라도 ${CUT_SCORE}점 · 랠리 ${CUT_RALLY}회 넘으면 스매시마다 컷신`); }
  return { keys, text: more.join(' · ') };
}
function fxTagsHtml(it) {
  const { keys, text } = fxInfo(it);
  if (!keys.length) return '';
  const pills = keys.map((k) => `<span class="fx-tag">${TAG[k]}</span>`).join('');
  return text
    ? `<span class="fx-tags has-more" tabindex="0">${pills}<span class="fx-i">?</span><span class="fx-more">${esc(text)}</span></span>`
    : `<span class="fx-tags">${pills}</span>`;
}

// 왼쪽 아래 '크게 보기' 카드: 고른 아이템(없으면 지금 장착한 것)과 할 수 있는 일(장착·사기·소리 듣기)
function renderSpot() {
  const it = selId ? ITEM[selId] : dressTab === 'gacha' ? null : equipped(myEquip(), closetCat);
  const spot = $('spot');
  spot.classList.toggle('hidden', !it);
  if (!it) return;
  if (it.cat === 'emote') { renderEmoteSpot(it); return; }
  if (veiled(it)) {
    const kv = kimVeil(it);
    spot.className = `spot g-${kv ? 'default' : it.grade}`;
    $('spot-pic').innerHTML = veilPic(it).replace('class="sw', 'class="sw big');
    $('spot-grade').textContent = kv ? '' : gradeName(it.grade);
    $('spot-name').textContent = '???';
    $('spot-desc').innerHTML = kv ? esc(it.hint) : '아직 못 찾은 단골의 것이에요';
    $('spot-acts').innerHTML = buyButtons(it);
    return;
  }
  const have = owns(it.id);
  const isOn = equipped(myEquip(), it.cat)?.id === it.id;
  spot.className = `spot g-${it.grade}`;
  $('spot-pic').innerHTML = swatch(it).replace('class="sw', 'class="sw big');
  $('spot-grade').textContent = gradeName(it.grade);
  $('spot-name').textContent = it.name;
  const status = isOn ? '장착 중' : have ? '가지고 있어요' : it.gear || it.id === DEFAULTS.rod || it.id === DEFAULTS.bob ? '들어 보는 중' : '입어 보는 중';
  const smashNote = it.cat === 'smash' ? ` · ${ic('sparkle')} 내가 스매시할 때 모두에게 보여요` : '';
  $('spot-desc').innerHTML = (QUIET_M ? '' : status) + (QUIET_M ? smashNote.replace(' · ', '') : smashNote) + (it.gear ? gearInfo(it, have) : '') + fxTagsHtml(it) + setInfo(it); // 📱 '장착 중·입어 보는 중'은 단추로 알 수 있어 뺌
  let acts = '';
  if (isOn) acts += `<span class="pill">${ic('check')} 장착 중</span>`;
  else if (have) acts += `<button class="small primary" data-act="equip" ${shopBusy ? 'disabled' : ''}>장착하기</button>`;
  else acts += buyButtons(it);
  if (it.cat === 'paddle' || it.cat === 'ball') acts += '<button class="small" data-act="sound" title="소리 들어 보기">' + ic('volume') + '</button>';
  if (it.cat === 'rod' && isHigh(it.grade)) acts += `<button class="small" data-act="gearsound">${ic('volume')} 소리 듣기</button>`; // 🎼 이 낚싯대의 악기 (gearDemo.js)
  if (it.cat === 'smash') acts += '<button class="small" data-act="smash" title="랠리에서 한 번 더 스매시">▶ 스매시 보기</button>';
  if (it.cat === 'smash' && it.grade === 'myth') acts += '<button class="small" data-act="smashcut" title="매치 포인트·랠리 30회+에 나오는 긴 연출">🎬 컷신 보기</button>';
  $('spot-acts').innerHTML = acts;
}

// 🎣 낚싯대·찌: 하는 일 + (아직 안 샀으면) 살 수 있는 조건과 지금 진행
function gearInfo(it, have) {
  const g = it.gear, p = myGear(), s = gearState(g, p);
  const cond = have ? '' : `<span class="gear-cond${s.open ? ' open' : ''}"><b>${s.open ? '살 수 있어요' : '이렇게 하면 살 수 있어요'}</b>${esc(gearHow(g))}${s.open ? '' : `<i>${esc(p ? gearNow(g, p, true) : '아직 준비 중이에요')}</i>${s.need > 1 ? `<u style="--p:${s.have / s.need}"></u>` : ''}`}</span>`;
  return `<span class="gear-desc">${esc(g.desc)}</span>${cond}`;
}

// 사기 단추 2개(코인 · 조각). 한 번 더 눌러야 삼('정말 살까요?')
function buyButtons(it) {
  if (it.grade === 'default' || kimVeil(it)) return '';
  if (it.ach) return `<span class="pill ach">🏆 업적 「${ACH[it.ach]?.name || ''}」 보상</span>`; // 뽑기·구매 X — 업적으로만 (대어잡이 사장님 옷)
  if (it.npc) return '<span class="pill ach">숨은 단골의 부탁을 들어주면 받아요</span>'; // 🧭 npc.md 6장
  if (gearLocked(it)) return ''; // 🎣 조건은 설명 칸에 (gearInfo)
  if (!it.kimch && SALE_OFF.has(it.id)) return '<span class="pill">판매 중지</span>'; // 🏷️ 관리자가 판매를 멈춤 (98) — 이미 가진 사람은 그대로
  const p = account.player || {};
  const g = GRADES[it.grade];
  const b = (pay, label, cost, has) => {
    const sure = sureId === `${it.id}/${pay}`;
    return `<button class="small${pay === 'coins' ? ' primary' : ''}${sure ? ' sure' : ''}" data-buy="${it.id}" data-pay="${pay}" ${has < cost || shopBusy ? 'disabled' : ''}>${sure ? '정말 살까요?' : `${label} ${cost.toLocaleString()}`}</button>`;
  };
  if (it.kimch) return b('coins', '<i class="coin-dot"></i>', it.price, p.coins ?? 0); // 🌑 코인으로만
  return b('coins', '<i class="coin-dot"></i>', g.buy, p.coins ?? 0) + b('pieces', ic('puzzle'), g.pieces, p.pieces ?? 0);
}

// 감정표현 크게 보기: 다시 보기 · 칸에 넣기 / 빼기 · (없으면) 사기
function renderEmoteSpot(it) {
  const have = owns(it.id), n = emoteSlots(myEquip()).indexOf(it.id);
  $('spot').className = `spot g-${it.grade}`;
  $('spot-pic').innerHTML = swatch(it).replace('class="sw', 'class="sw big');
  $('spot-grade').textContent = gradeName(it.grade);
  $('spot-name').textContent = it.name;
  $('spot-desc').innerHTML = QUIET_M ? (n >= 0 ? `${n + 1}번 칸에 들어 있어요` : '') : (n >= 0 ? `${n + 1}번 칸에 들어 있어요` : have ? '가지고 있어요' : '해 보는 중 · 아직 없어요')
    + (it.grade !== 'common' ? ` · ${ic('volume')} 효과음` : '') + (it.grade === 'legend' ? ` · ${ic('sparkle')} 배경 효과` : '');
  let acts = `<button class="small" data-act="replay">${ic('play')} 다시 보기</button>`;
  if (n >= 0) acts += `<button class="small" data-act="unslot" ${shopBusy ? 'disabled' : ''}>칸에서 빼기</button>`;
  else if (have) acts += `<button class="small primary" data-act="slot" ${shopBusy ? 'disabled' : ''}>${pickSlot >= 0 ? `${pickSlot + 1}번 칸에 넣기` : '칸에 넣기'}</button>`;
  else acts += buyButtons(it);
  $('spot-acts').innerHTML = acts;
}

// 뽑기 탭
const MYTH_WORD = { emote: '감정표현(승리 포즈)' };
const SHOP_TABS = SEASON_XMAS ? ['char', 'arena', 'xmas'] : ['char', 'arena'];
// 🎄 크리스마스가 끝났는지 (HANDOVER E-04, 사용자 확정 12/10) — 서버 '끝나는 날'(SQL 90 xmas_end)을 선물 상자 상태로 읽음
//  null = 아직 모름 · true = 끝남(탭은 남기고 '이벤트가 끝났어요' + 뽑기 막음) · false = 진행 중
let xmasEnded = null, xmasAsking = null;
function askXmasEnded() {
  xmasAsking ||= xmasGiftStatus().then((r) => {
    xmasAsking = null;
    xmasEnded = !!r?.ended; // 못 물어보면 '진행 중'으로 (뽑을 때 서버가 막으면 그때 다시 물어봄)
    return xmasEnded;
  }).catch(() => { xmasAsking = null; return (xmasEnded = false); });
  return xmasAsking;
}
function renderGacha() {
  $('shop-tab-xmas')?.classList.toggle('hidden', !SEASON_XMAS);
  if (!SEASON_XMAS && shopTab === 'xmas') shopTab = 'char';
  for (const t of SHOP_TABS) $(`shop-tab-${t}`)?.classList.toggle('on', shopTab === t);
  const pool = shopTab;
  const items = ITEMS.filter((i) => inPool(i, pool) && forSale(i));
  const coins = account.player?.coins ?? 0;
  const ready = !!account.shop;
  const headIcon = pool === 'char' ? ic('shirt') : pool === 'arena' ? ic('paddle') : '🎄';
  const left = pool === 'xmas' ? xmasLeftText() : '';
  let showAll = null; // 전체 목록 (열 수 있는 통만)
  const head = `<b>${headIcon} ${POOLS[pool].name}</b><span class="g-cats">${POOLS[pool].desc}</span>${left ? `<div class="pity-row"><em>12/31(목) 밤 12시까지 · ${left}</em><small>그 뒤엔 뽑기도, 코인으로 사기도 할 수 없어요. 가진 것은 그대로 남아요</small></div>` : ''}`;
  if (pool === 'xmas' && xmasEnded === null) askXmasEnded().then(() => { if (shopTab === 'xmas') renderGacha(); });
  const ended = pool === 'xmas' && xmasEnded === true;
  const open = poolOpen(pool) && !ended;
  const pityMax = poolPity(pool);
  if (ended) {
    $('gacha-desc').innerHTML = `<b>${headIcon} ${POOLS[pool].name}</b><p class="soon-box">🎄 크리스마스 이벤트가 끝났어요<br><small>그동안 고마웠어요! 뽑은 아이템은 옷장에 그대로 있어요</small></p>`;
  } else if (!items.length) {
    $('gacha-desc').innerHTML = `${head}<p class="soon-box">곧 열려요! 아직 아이템을 만드는 중이에요 🛠️</p>`;
  } else if (!open) {
    // 잠시 닫힘 (일반 아이템이 아직 없음). 무엇이 들어 있는지는 보여 주고, 누르면 왼쪽 '크게 보기'에
    const list = items.map((it) => `<li class="g-${it.grade}" data-id="${it.id}">${swatch(it)}<span>${esc(it.name)}</span></li>`).join('');
    $('gacha-desc').innerHTML = `${head}<p class="soon-box">${ic('lock')} 잠시 닫혀 있어요<br><small>일반 아이템이 들어오면 열려요</small></p>`
      + `<div class="pity-row">지금 들어 있는 것 ${items.length}종</div><ul class="pool-peek">${list}</ul>`;
  } else {
    const hasLegend = items.some((i) => isHigh(i.grade));
    const used = account.shop?.pity[pool] ?? 0;
    // 🔴 판매 중인 신화가 없으면 그 2%는 일반으로 (서버 126과 같게) → 신화 칸은 안 보임
    const hasMyth = items.some((i) => i.grade === 'myth');
    //    신화를 이미 가졌으면 0.5%, 줄어든 만큼 일반으로 (서버 131·165와 같게) — 12/27 사용자: 화면에도 알림
    const hadMyth = hasMyth && ITEMS.some((i) => gachaMyth(i) && owns(i.id)), cut = hadMyth ? GRADES.myth.rate - MYTH_OWNED : 0;
    const kinds = (gr) => [...new Set(items.filter((i) => i.grade === gr).map((i) => MYTH_WORD[i.cat] || CATS[i.cat].name))].join(' · '); // 이 통에서 그 등급으로 나오는 종류
    const rate = (g) => GRADES[g].rate + (g === 'common' ? (hasMyth ? cut : GRADES.myth.rate) : g === 'myth' ? -cut : 0);
    const rates = GRADE_ORDER.filter((g) => g !== 'myth' || hasMyth).map((g) => `<span class="gbadge g-${g}">${GRADES[g].name} ${Math.round(rate(g) * 1000) / 10}%${g === 'myth' ? `<small>(${hadMyth ? '신화를 가지고 있어서' : `신화를 가진 뒤에는 ${MYTH_OWNED * 100}%`})</small>` : ''}</span>`).join('');
    $('gacha-desc').innerHTML = `${head}<div class="rates">${rates}</div>`
      + (hasLegend
        ? `<div class="pity-row">전설 보장까지 <em>${Math.max(0, pityMax - used)}번</em></div><div class="pity"><i style="width:${Math.min(100, (used / pityMax) * 100)}%"></i></div>`
        : '<div class="pity-row">전설 아이템은 아직 준비 중이에요</div>')
      + poolPeek(items, { owns, kinds, sel: selId })
      + `<small>중복이면 ${ic('puzzle')} 조각으로 바뀌어요</small>`;
    showAll = () => poolList(items, poolCat, { owns, sel: selId, rate: (g) => Math.round(rate(g) * 1000) / 10 });
  }
  renderPool(showAll);
  const row = $('gacha-desc').querySelector('.pl-row'); if (row) enableWheelX(row);
  // 무료 뽑기(25): 남은 횟수가 뽑을 횟수만큼 있으면 코인 대신 무료
  const free = account.shop?.free ?? 0;
  for (const n of [1, 10]) {
    const b = $(`btn-gacha-${n}`), f = free >= n;
    b.innerHTML = `${n}회 뽑기<small>${f ? '🎁 무료' : `<i class="coin-dot"></i> ${GACHA_PRICE[n]}`}</small>`;
    b.classList.toggle('free', f);
    b.disabled = shopBusy || !ready || !open || (!f && coins < GACHA_PRICE[n]);
  }
  if (open && free > 0) $('gacha-desc').insertAdjacentHTML('afterbegin', `<div class="free-row">🎁 무료 뽑기 <b>${free}회</b> 남았어요<small>🎉 무료 뽑기 횟수는 모든 뽑기 통에서 <b>같이 쓰는</b> 횟수예요. 나눠서 뽑아 보세요!</small></div>`);
}

// 🗂️ 전체 목록 (poolList.js): 뽑기 창 자리에 그대로 펼침. 다시 그려도 보던 자리 유지
const poolBox = Object.assign(document.createElement('div'), { id: 'pool-list' });
$('pane-gacha').append(poolBox);
function renderPool(make) {
  const on = poolCat !== null && !!make, at = poolBox.querySelector('.pl-scroll')?.scrollTop || 0;
  $('pane-gacha').classList.toggle('pool-open', on);
  poolBox.innerHTML = on ? make() : '';
  if (on) poolBox.querySelector('.pl-scroll').scrollTop = at;
}
$('pane-gacha').addEventListener('click', (e) => {
  const c = e.target.closest('[data-pool-cat]'), open = e.target.closest('[data-pool-all]'), back = e.target.closest('[data-pool-back]'), li = e.target.closest('#pool-list li[data-id]');
  if (shopBusy || !(c || open || back || li)) return;
  playUI('click');
  if (li) { pickPool(li.dataset.id); return; }
  poolCat = back ? null : c ? c.dataset.poolCat : 'all';
  if (back && selId) select(null);
  renderGacha(); renderSpot();
  const sc = poolBox.querySelector('.pl-scroll'); if (sc) sc.scrollTop = 0;
});
function pickPool(id) { // 목록에서 고르기: 왼쪽에 크게 (목록은 다시 안 그림)
  select(id); renderSpot();
  for (const x of $('pane-gacha').querySelectorAll('li.card[data-id]')) x.classList.toggle('sel', x.dataset.id === id);
}

// 뽑기: 뽑기방 문으로 들어가 가챠샵 화면(src/gachaShop.js)이 뜨고, 서버 결과가 오면 동전부터 시작한다.
// 연출 화면의 '한 번 더'는 여기로 다시 오고, '나가기'를 누르면 결과를 오른쪽 목록에 남기고 가장 좋은 것을 입혀 보여 준다.
let lastPull = null;
const pullPool = () => shopTab;
function gachaPity(pool) {
  const hasLegend = ITEMS.some((i) => inPool(i, pool) && isHigh(i.grade) && forSale(i));
  return hasLegend ? { used: account.shop?.pity[pool] ?? 0, max: poolPity(pool) } : null;
}
async function doGacha(count) {
  if (shopBusy && !gachaMod?.gachaState.active) return;
  initAudio();
  shopBusy = true;
  const pool = pullPool();
  let req = null;
  const gachaP = loadGacha();
  if (!gachaMod?.gachaState.active) {
    playUI('click');
    renderGacha();
    setMsg('');
    $('gacha-result').innerHTML = '';
    lastPull = null;
    // 광장: 카메라가 뽑기방 문으로 들어감 (plaza.md 7장 ⓒ). 서버 요청·연출 모듈 로딩은 그동안 같이
    req = gacha(pool, count);
    const canPay = !account.shopClosed && ((account.shop?.free ?? 0) >= count || (account.player?.coins ?? 0) >= (GACHA_PRICE[count] ?? 0)); // 코인이 모자라거나 상점이 닫혔으면 연출 없이 바로 안내
    if (canPay) await (dressHooks.gachaIntro?.() || null);
    let gs;
    try { gs = await gachaP; } catch {
      document.body.classList.remove('pz-gacha');
      shopBusy = false;
      setMsg(SHOP_MSG.error);
      renderDress();
      return;
    }
    gs.openGacha({ pool, coins: () => account.player?.coins ?? 0, free: () => account.shop?.free ?? 0, price: GACHA_PRICE, pity: gachaPity(pool), onAgain: (n) => doGacha(n), onExit: exitGacha, onMyth: mythCut });
  }
  let gs;
  try { gs = await gachaP; } catch {
    document.body.classList.remove('pz-gacha');
    shopBusy = false;
    setMsg(SHOP_MSG.error);
    renderDress();
    return;
  }
  const r = await (req || gacha(pool, count));
  if (r.status === 'ok') markStep('gacha'); // 🧭 처음 할 일
  account.shopClosed = r.status === 'shop_closed'; // 다음 뽑기는 기계 연출 없이 바로 안내 (다시 열리면 ok가 와서 풀림)
  if (r.status !== 'ok') {
    let why = SHOP_MSG[r.status] || SHOP_MSG.error;
    if (r.status === 'closed' && pool === 'xmas') { // 🎄 서버가 막음: 끝났는지 / 아직 안 열렸는지 (E-04)
      xmasEnded = null;
      why = (await askXmasEnded()) ? '🎄 크리스마스 이벤트가 끝났어요' : '🎄 크리스마스 뽑기는 아직 열리지 않았어요';
    }
    gs.gachaError(why);
    return;
  }
  renderWallet();
  lastPull = r.results;
  saveUnseen(pool, r.results); // 연출 중 화면이 꺼져도 다음에 다시 볼 수 있게 (나가기에서 지움)
  gs.playGacha(r.results.map((x) => ({ it: ITEM[x.item] || { id: x.item, name: x.item, grade: x.grade, cat: '' }, grade: x.grade, dup: x.dup, pieces: x.pieces })), gachaPity(pool));
}
let exiting = false;
function exitGacha() {
  if (exiting) return;
  exiting = true;
  shopBusy = false;
  stopMythicPreview();
  clearUnseen();
  const res = lastPull || [];
  renderPull(res);
  // 마지막에 뽑은 것 중 가장 좋은 아이템을 캐릭터에 입혀 크게 보여 주기
  const rank = (g) => GRADE_ORDER.indexOf(g);
  const best = [...res].sort((a, b) => rank(b.grade) - rank(a.grade))[0];
  if (best && ITEM[best.item]) select(best.item);
  renderDress();
  // 🛟 뽑기 화면은 덮은 채로 뒤의 3D(입어 보기·🏓 랠리)부터 다시 돌려 그림 준비(셰이더)를 그래픽 카드가 따로 끝낸 뒤에 걷는다 (최대 1.5초)
  //   예전엔 걷는 순간 한꺼번에 만들어 멈칫 → 약한 노트북은 그래픽이 리셋될 수도 (12/15)
  world.rewarm?.();
  gachaMod?.uncoverBehind?.();
  const t0 = performance.now();
  const done = () => {
    exiting = false;
    gachaMod?.closeGacha();
    document.body.classList.remove('pz-gacha'); // 꾸미기 창 다시 (뽑기 기계 연출 때 숨김)
    runAchCheck(400); // 업적 알림은 연출이 끝난 뒤에
  };
  const wait = () => (world.isWarm !== false || performance.now() - t0 > 1500 ? done() : requestAnimationFrame(wait));
  requestAnimationFrame(() => requestAnimationFrame(wait)); // 뒤 3D가 한 프레임 돌아 준비를 시작한 뒤부터 확인
}
// 🎁 못 본 뽑기 결과 다시 보기 (새로고침 뒤 꾸미기를 열 때) — 한 번 보여 주면 지운다
function showUnseen(u) {
  clearUnseen();
  renderPull(u.results);
  const t = new Date(u.at), hm = `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`;
  setMsg(`🎁 지난번에 끝까지 못 본 뽑기 결과예요 (${hm}, ${u.results.length}회)<br><small>아이템은 옷장에 들어 있어요 · 이미 가진 것은 조각으로 바뀌었어요</small>`, true);
}
// 뽑기 결과 카드 목록 (오른쪽 뽑기 탭 아래)
function renderPull(res) {
  const box = $('gacha-result');
  box.className = `gacha-result${res.length === 1 ? ' one' : ''}`;
  box.innerHTML = res.map((x, i) => {
    const it = ITEM[x.item] || { name: x.item, grade: x.grade };
    return `<li class="card g-${x.grade}" data-id="${ITEM[x.item] ? x.item : ''}" style="animation-delay:${(Math.min(i, 11) * 0.035).toFixed(3)}s">`
      + `${x.dup ? '' : '<span class="new">NEW</span>'}${swatch(it)}<span class="nm">${esc(it.name)}</span>`
      + `<span class="tag">${x.dup ? `중복 ${ic('puzzle')}+${x.pieces}` : gradeName(x.grade)}</span><i class="bar"></i></li>`;
  }).join('');
}
// 자동 점검용 (scripts/check.cjs)
window.__gachaTest = {
  finishNow: () => gachaMod?.gachaFinishNow(),
  turn: () => gachaMod?.gachaTurn?.(), // 손잡이를 한 번에 돌리기
  get dbg() { return gachaMod?.gachaDebug?.(); },
  get mode() { return gachaMod?.gachaState.mode ?? null; },
  get active() { return gachaMod?.gachaState.active ?? false; },
};

async function doEquip(it) {
  const prevEquip = account.player?.equip ? { ...account.player.equip } : null;
  const nextVal = it.grade === 'default' ? null : it.id;
  shopBusy = true;
  setMsg('');
  if (account.player) {
    const nextEquip = { ...(account.player.equip || {}) };
    if (nextVal == null) delete nextEquip[it.cat];
    else nextEquip[it.cat] = nextVal;
    account.player.equip = nextEquip;
  }
  select(null);
  renderDress();
  // 기본 아이템은 '장착 해제'로 저장한다
  const r = await equipItem(it.cat, nextVal);
  shopBusy = false;
  if (r.status === 'ok') {
    markStep('closet'); // 🧭 처음 할 일
    playUI('coin');
    const st = setOf(myEquip());
    if (st && setsWith(it.id).includes(st.set)) {
      setMsg(`${ic('sparkle')} 세트 「${esc(st.set.name)}」${st.full ? ' 완전' : ''} 완성! ${setBonusText(st.set, st.full)}`, true);
      runAchCheck(300); // 세트 칭호
    } else setMsg(`✔ ${esc(it.name)} 장착!`, true);
  } else {
    if (account.player && prevEquip) account.player.equip = prevEquip;
    setMsg(SHOP_MSG[r.status] || SHOP_MSG.error);
  }
  select(null);
  renderDress();
}

// 👕 옷 세트 3칸 (ui/outfitSetsBar.js, 🏠 내 집 1단계)
initOutfitSets({
  msg: setMsg,
  err: (st) => (st === 'empty' ? '빈 칸이에요. 먼저 지금 옷을 저장해 주세요' : SHOP_MSG[st] || SHOP_MSG.error),
  // 세트 칸을 누르면 그 세트를 입혀 봄 (null = 지금 옷)
  preview: (look) => {
    if (!look) { select(null); return; }
    selId = null;
    setPreview({ look: lookWith(myEquip(), look), arena: closetGroup === 'pong' });
  },
  worn: (slot, miss) => {
    markStep('closet');
    select(null);
    const st = setOf(myEquip());
    let html = `👕 ${slot}번 세트를 입었어요!`;
    if (st) html += ` ${ic('sparkle')} 「${esc(st.set.name)}」${st.full ? ' 완전' : ''} 세트`;
    if (miss.length) html += `<br><small>지금 없는 아이템은 빼고 입었어요: ${miss.map(esc).join(', ')}</small>`;
    setMsg(html, true);
    if (st) runAchCheck(300); // 세트 칭호
    renderDress();
  },
});

async function doBuy(id, pay) {
  const key = `${id}/${pay}`;
  playUI('click');
  if (sureId !== key) { // 한 번 더 눌러야 산다 (실수 방지)
    sureId = key;
    clearTimeout(sureTimer);
    sureTimer = setTimeout(() => { sureId = null; renderSpot(); }, 3000);
    renderSpot();
    return;
  }
  sureId = null;
  shopBusy = true;
  renderSpot();
  const r = await buyItem(id, pay);
  shopBusy = false;
  if (r.status === 'shop_closed' || r.status === 'ok') account.shopClosed = r.status === 'shop_closed';
  if (r.status === 'ok') {
    runAchCheck(900);
    playUI(ITEM[id].grade === 'common' ? 'card' : ITEM[id].grade);
    setMsg(`🎉 ${esc(ITEM[id].name)}을(를) 얻었어요! ${ITEM[id].cat === 'emote' ? "'칸에 넣기'를 누르면 " + EMO_USE + '에 써요' : "'장착하기'를 누르면 바로 써요"}`, true);
  } else if (r.status === 'bad') { // 창을 연 사이 관리자가 판매를 멈췄을 수 있음 (98) → 상점 정보 다시 받아 '판매 중지' 표시
    await loadShop();
    setMsg(SALE_OFF.has(id) ? '지금은 판매가 중지된 아이템이에요' : SHOP_MSG.bad);
  } else setMsg(SHOP_MSG[r.status] || SHOP_MSG.error);
  renderDress();
}

// 탭 · 카테고리 · 카드 · 크게 보기 카드
for (const t of ['closet', 'gacha', 'title']) {
  $(`tab-${t}`).addEventListener('click', () => {
    if (dressTab === t) return;
    playUI('click');
    dressTab = t; poolCat = null;
    sureId = null;
    resetOutfitSets();
    select(null);
    setMsg('');
    renderDress();
  });
}
for (const t of ['char', 'arena', 'xmas']) {
  $(`shop-tab-${t}`)?.addEventListener('click', () => {
    if (shopTab === t || shopBusy) return;
    playUI('click');
    shopTab = t; if (poolCat) poolCat = 'all';
    $('gacha-result').innerHTML = '';
    setMsg('');
    select(null);
    renderGacha();
    renderSpot();
  });
}
$('cat-chips').addEventListener('click', (e) => {
  const gb = e.target.closest('button[data-group]');
  if (gb) {
    if (gb.dataset.group === closetGroup) return;
    playUI('click');
    closetGroup = gb.dataset.group;
    resetOutfitSets();
    const cats = catsOf(closetGroup);
    if (!cats.includes(closetCat)) closetCat = cats[0] || GROUPS[closetGroup].cats[0];
    pickSlot = -1;
    select(null);
    setMsg('');
    renderDress();
    freshGear();
    return;
  }
  const b = e.target.closest('button[data-cat]');
  if (!b || b.disabled || b.dataset.cat === closetCat) return;
  playUI('click');
  closetCat = b.dataset.cat;
  closetGroup = groupOf(closetCat); // 📱 한 줄 탭은 묶음을 건너뛰어 고름
  resetOutfitSets();
  select(null);
  if (closetCat === 'smash') showSmash(equipped(myEquip(), 'smash'));
  setMsg('');
  renderDress();
  if (QUIET_M) $('item-grid').scrollTop = 0; // 📱 새 종류는 맨 위부터
});
$('item-grid').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-id]');
  if (!li || shopBusy) return;
  const it = ITEM[li.dataset.id];
  playUI('click');
  sureId = null;
  resetOutfitSets();
  if (dressTab === 'closet' && it.cat === 'emote') { emoteCard(it); return; }
  showSmash(it);
  // 옷장: 가진 것을 누르면 바로 장착. 나머지는 입어 보기
  if (dressTab === 'closet' && owns(it.id) && equipped(myEquip(), it.cat).id !== it.id) { doEquip(it); return; }
  select(it.id);
  setMsg(owns(it.id) || it.gear || kimVeil(it) ? '' : it.ach ? `🔒 아직 없어요. 칭호 탭의 업적 「${ACH[it.ach]?.name || ''}」을 깨면 받아요` : it.npc ? '🔒 아직 없어요. 숨은 단골의 부탁을 들어주면 받아요' : it.kimch ? '🔒 아직 없어요. 왼쪽 카드에서 코인으로 살 수 있어요' : '🔒 아직 없어요. 왼쪽 카드에서 바로 사거나 뽑기로 얻을 수 있어요');
  renderDress();
});
// 닫힌 뽑기의 '지금 들어 있는 것' 목록: 누르면 왼쪽 '크게 보기'에 (배경이면 미리 보기)
$('gacha-desc').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-id]');
  if (!li || shopBusy) return;
  playUI('click');
  pickPool(li.dataset.id);
});
$('gacha-result').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-id]');
  if (!li || !li.dataset.id || shopBusy) return;
  playUI('click');
  select(li.dataset.id);
  renderSpot();
});
$('spot-desc').addEventListener('click', (e) => { // 🏷️ 태그 누르면 자세한 설명 열고 닫기 (휴대폰)
  const t = e.target.closest('.fx-tags.has-more');
  if (t) t.classList.toggle('open');
  if (QUIET_M) e.target.closest('.spot-set')?.classList.toggle('open');
});
$('spot-acts').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const it = selId ? ITEM[selId] : equipped(myEquip(), closetCat);
  if (b.dataset.act === 'replay') { playUI('click'); select(it.id); return; }
  if (b.dataset.act === 'slot') { putEmote(it, pickSlot); return; }
  if (b.dataset.act === 'unslot') { const sl = emoteSlots(myEquip()); sl[sl.indexOf(it.id)] = null; saveSlots(sl, `${esc(it.name)}을(를) 칸에서 뺐어요`); return; }
  if (b.dataset.buy) doBuy(b.dataset.buy, b.dataset.pay);
  else if (b.dataset.act === 'equip') { playUI('click'); doEquip(it); }
  else if (b.dataset.act === 'gearsound') import('../games/fishing/gearDemo.js').then((m) => m.gearDemo(it.id)).catch(() => {});
  else if (b.dataset.act === 'smash') { initAudio(); showSmash(it); }
  else if (b.dataset.act === 'smashcut') { initAudio(); showSmash(it, true); }
  else if (b.dataset.act === 'sound' && it.cat === 'ball') { initAudio(); playTable(4.5, null, null, it.sound || null); } // 탁구공: 튀는 소리
  else if (b.dataset.act === 'sound') { initAudio(); playHit('perfect', null, null, it.sound || null); world.hitFx(world.team[0][0], null, 'perfect'); }
});

// 😀 감정표현 칸: 누르면 '이 칸을 바꿀게요'(다시 누르면 취소) + 든 감정표현 미리 보기 · × = 빼기
$('emote-slots').addEventListener('click', async (e) => {
  if (e.target.closest('#btn-test-emotes')) { playUI('coin'); await testEmotes(); setMsg('🧪 감정표현을 모두 받았어요 (이 브라우저에서만)', true); renderDress(); return; }
  const b = e.target.closest('[data-slot]');
  if (!b || shopBusy) return;
  const i = +b.dataset.slot, slots = emoteSlots(myEquip());
  const rm = e.target.closest('[data-rm]');
  if (rm && slots[i]) { const name = ITEM[slots[i]].name; slots[i] = null; saveSlots(slots, `${esc(name)}을(를) 칸에서 뺐어요`); return; }
  playUI('click');
  // 감정표현을 고른 채로 칸을 누르면 그 칸에 넣음 (아직 칸에 없는 가진 것)
  const it = selId && ITEM[selId];
  if (it?.cat === 'emote' && owns(it.id) && !slots.includes(it.id) && pickSlot < 0) { putEmote(it, i); return; }
  pickSlot = pickSlot === i ? -1 : i;
  if (pickSlot >= 0 && slots[i]) select(slots[i]);
  setMsg(pickSlot >= 0 ? `${i + 1}번 칸에 넣을 감정표현을 아래에서 골라 주세요` : '');
  renderDress();
});
if (SOLO) $('btn-dress-back').lastChild.textContent = ' 처음 화면으로';
$('btn-closet').addEventListener('click', () => openDress('closet'));
$('btn-dress-back').addEventListener('click', () => { playUI('click'); closeWindow(); });
$('btn-gacha-1').addEventListener('click', () => doGacha(1));
$('btn-gacha-10').addEventListener('click', () => doGacha(10));
// 서버 없이 도는 테스트 모드에서만: 뽑기를 시험해 볼 코인
$('btn-test-coins').classList.toggle('hidden', ONLINE);
$('btn-test-coins').addEventListener('click', async () => { playUI('coin'); await testCoins(1000); renderDress(); });
// 🧪 신화 연출 보기 (테스트 버전·개발만, 12/15 사용자): 서버·코인 없이 가짜 결과로 연출만. 뽑은 것은 저장되지 않음
//   1회 = 신화 하나 · 10회('한 번 더 10회') = 신화 하나 + 나머지 일반·고급
for (const id of ['btn-myth-demo', 'btn-myth-demo10']) $(id).classList.toggle('hidden', !(IS_TEST || import.meta.env.DEV || !ONLINE)); // !ONLINE = 내 PC에서 켠 연습용(게임 켜기.bat)
let mythTurn = Math.max(0, MYTH_PADDLES.findIndex((it) => it.model === new URLSearchParams(location.search).get('myth'))); // 새 탁구채 넷을 먼저 차례로(주소 ?myth=revolver|gauntlet|keytar면 그것부터), 그다음부터 아무 신화나
async function mythDemo(n = 1) {
  if (shopBusy && !gachaMod?.gachaState.active) return;
  initAudio();
  shopBusy = true;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const myth = ITEMS.filter((it) => it.grade === 'myth'), low = ITEMS.filter((it) => it.grade === 'common' || it.grade === 'rare');
  const at = Math.floor(Math.random() * n);
  const list = Array.from({ length: n }, (_, i) => { const it = i === at ? MYTH_PADDLES[mythTurn++] || pick(myth) : pick(low); return { it, grade: it.grade, dup: false, pieces: 0 }; });
  let gs;
  try { gs = await loadGacha(); } catch { shopBusy = false; return; }
  lastPull = null;
  if (!gs.gachaState.active) gs.openGacha({ pool: 'arena', coins: () => Infinity, free: () => 0, price: GACHA_PRICE, pity: null, onAgain: (k) => mythDemo(k), onExit: exitGacha, onMyth: mythCut });
  gs.playGacha(list, null);
}
$('btn-myth-demo').addEventListener('click', () => { playUI('click'); mythDemo(1); });
$('btn-myth-demo10').addEventListener('click', () => { playUI('click'); mythDemo(10); });
