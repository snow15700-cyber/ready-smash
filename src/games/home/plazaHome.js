// 🏠 내 집 들어가기 (docs/dev/home.md 2단계) — 광장 왼쪽 아래 [🏠 내 집] 버튼 → 문 열림 → 집 장면(homeView.js) → [🚪 광장으로] → 섬 차고 앞.
//  · 집이 없거나 손님이면 버튼이 [🏘️ 마을 가기] → 집 안을 거치지 않고 마을로 (village.md 24장)
//  · 집에 있는 동안 광장 3D는 쉼(main.js body.home-on) · 광장 채널은 그대로 → 내 상태 칸 'hm'(1 = 집에 있음, ⚠️ 바꾸지 않기)
//    다른 사람 화면: 광장에서 내 캐릭터가 안 보이고, 👥 사람 목록에 '🏠 집에 있음'(탁구 초대 버튼 없음, Q17). 놀러 가기는 5단계
//  · 경기·낚시·대어잡이·09시 중에는 못 들어감(하던 것 먼저)
import { boardsPrep } from '../../ui/plazaBoards.js';
import { CLUES, read as readClue, shut as shutClue } from '../stealth/clues.js';
import { DECO } from '../village/snowDeco.js';
import { account, catList, catPet, bfPhotos, checkAch, fishBagLoad, fishDex, fishDexImport, loadFurn, loadHome, loadShop, loadTankFish, loadHomes, myEquip, commuteMe, saveHomeCar, saveHomeDeco, saveHomeWin, saveHomeLayout, tankFree, tankPut } from '../../account.js';
import { SPECIES, scoreOfCm, sizeTier } from '../fishing/rules.js';
import { stars } from '../fishing/market.js';
import { TANK_SAMPLE, cmText } from './furnitureTank.js';
import { PHOTO_SAMPLE } from './furniturePhoto.js';
import { gotAch } from '../../ui/titles.js';
import { withCarry } from '../../carry.js';
import { openStars } from '../stars/plazaStars.js';
import { openBook } from '../tips/plazaTips.js';
import { ACH } from '../../achievements.js';
import { ITEM, swatch, emoteSlots } from '../../items.js';
import { setShowSource, autoPaddles, isPaddle } from './furnitureShow.js';
import { hud } from '../../ui/hud.js';
import { QUIET_M, myNick, myNemesis, world } from '../../ui/state.js';
import { myTitle } from '../../account.js';
import { titleText } from '../../achievements.js';
import { closePhoto, openPhoto, photoAfterRender, photoHold } from '../../ui/photoCam.js';
import { createPhones, palHold } from '../../ui/photoPhone.js';
import { warmScenes } from './homeWarm.js';
import { clubSong, toggleClubSong } from '../village/clubSwitch.js';
import { openHomeLink, makeHomeCode, cleanCode, cleanHome, cleanPos, showKey, HOME_MAX, OWNER_WAIT, DOOR, cleanDoor, KNOCK_WAIT, cleanIds, cleanNick } from './homeVisit.js';
import { cleanUse } from './furnUse.js';
import { cleanPlay } from './furnPlay.js';
import { cleanLight, cleanLights } from './homeLight.js';
import { createWalkSender, cleanWalkMsg, HOME_SPEED } from './homeWalk.js';
import { playUI, playMeow } from '../../audio.js';
import { CAT_NAME, HOME_CAT_HEART, heartOf, heartProgress, heartsText } from '../cats/rules.js';
import { COATS } from '../cats/models.js';
import { cleanCatGoal, packCatGoal } from './homeCat.js';
import { myPhrase, phraseText } from '../../ui/plazaChat.js';
import { logSay } from '../../ui/plazaLog.js';
import { addon, addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { ISLAND_SHOW } from '../../campusLayout.js';
import { watchIcons } from '../../emojiIcons.js';
import { createNearPin, noIcon } from '../../ui/nearPin.js';
import { QUIET } from '../../quietTag.js';
import { createLineKey, lineStep, lineTitle } from './lineKey.js'; // 🌙 조용한 모양: 열쇠 대신 선으로 그린 집·탁구대
import { HOUSE_PLANS } from './plans.js';
import { FURN_MAX, SIZE_NAME, HOME_OPEN, HOME_CLOSED_MSG, TANK_CAP, PHOTO_CAP } from './rules.js';
import { FURNITURE } from './furniture.js';
import { SURF_PRICE } from './rules.js';
import { FURN_CATS, furnCatOf, furnThumb } from './furnCats.js';
import { WALLPAPERS, FLOORS, surfSwatch } from './surfaces.js';
import { REALTY_FRONT } from './plazaRealty.js';
import { HOME_CARS } from './homeCars.js';
import { carSeats } from '../village/carMesh.js';
import { myLook, readyLook } from '../carup/carLook.js';
import { openVillage } from '../village/villageLink.js';
import { createSnowFight } from '../village/snowFight.js';
import { createRideAsk } from '../village/rideAsk.js';
import { posAt } from '../../plazaView.js';
import { HOMES, settle } from '../npc/homes.js';
import { strollHome } from '../npc/stroll.js';
import { homeName, neighbors, note, noted } from '../npc/neighbor.js';
import { NPC } from '../npc/data.js';
import { ask as askNpc } from '../npc/talk.js';
import { cleanSpot, layVillage, pickIn, pickSpot, spotKey } from '../village/allot.js';
import { crossArrive, crossCover } from '../village/crossing.js';
import { STORM_IN, stormHtml, stormShut, stormText, stormOpen, stormOff } from '../village/stormScreen.js';
import { FAR_ON, farGate } from '../village/farVillage.js';
import { LOTS, PARK_BY, PARK_TABLE, walkY } from '../village/map.js';
import { villagePlace } from '../village/placeName.js';
import { createShelterPlay } from '../village/shelterPlay.js';
import { isVt, vtN, vtOf } from '../../tableIds.js';
import { farLights } from '../village/farLights.js';
import { openShowChoice } from '../carup/plazaCarup.js';
import { homeDue, noteHouse, noteStart, noteVillage } from '../../ui/startPlace.js';
import { saveHomePic } from '../../ui/entryPics.js';

// 🏆 6단계 전시 가구가 그릴 기록 (furnitureShow.js) — 내 집 = 내 기록 · 🚪 친구 집(visit) = 주인 화면이 보낸 기록(vis.home.sh)
const ownedPaddles = () => [...(account.shop?.owned || [])].filter(isPaddle);
const EMPTY_SHOW = { paddleRack: { paddles: [] }, trophyCase: { cups: {} }, recordFrame: { rec: [] }, bookshelf: { dex: { got: 0, total: 1 } }, tank: { fish: [] }, tankBig: { fish: [] }, photoFrame: { photos: [] }, photoBoard: { photos: [] } };
setShowSource((id, it) => {
  if (mode === 'visit' && it && 'x' in it) {
    const d = vis?.home.sh[showKey(id, Math.round(it.x * 4), Math.round(it.z * 4))];
    if (PHOTO_CAP[id]) return photoShow(d?.rows || []);
    return d || EMPTY_SHOW[id] || null;
  }
  return ownShow(id, it);
});
function ownShow(id, it) {
  const P = account.player || {};
  if (id === 'paddleRack') return { paddles: it?.p ? it.p.map((q) => (q && (q === 'paddle_red' || account.shop?.owned?.has(q)) ? q : null)) : autoPaddles(ownedPaddles()) };
  if (id === 'trophyCase') {
    const c = { g: 0, s: 0, b: 0 };
    for (const k of account.ach?.got?.keys() || []) { const gr = ACH[k]?.grade; if (gr === 3) c.g++; else if (gr === 2) c.s++; else if (gr === 1) c.b++; }
    return { cups: c };
  }
  if (id === 'recordFrame') {
    const w = (P.wins_1v1 | 0) + (P.wins_2v2 | 0), l = (P.losses_1v1 | 0) + (P.losses_2v2 | 0);
    return { rec: [['총 승리', `${w.toLocaleString('ko-KR')}승`], ['승률', w + l ? `${Math.round(w * 100 / (w + l))}%` : '-'], ['김제빵 랠리', (P.best_rally | 0).toLocaleString('ko-KR')]] };
  }
  if (id === 'bookshelf') return dexMod ? { dex: dexMod.dexProgress() } : { dex: { got: 0, total: 1 } };
  if (TANK_CAP[id]) { // 🐟 6-3: 그 수조(종류·번호)에 넣은 물고기 · 가구점 미리보기(놓인 줄 없음)는 보기 물고기
    if (!it || !('x' in it)) return { fish: TANK_SAMPLE[id] };
    return { fish: mode === 'own' && it.n ? tankOf(id, it.n).map((h) => ({ f: h.f, cm: h.cm, c: h.c, top: h.top, wk: h.wk })) : [] };
  }
  if (PHOTO_CAP[id]) { // 🐋 6-5: 걸 귀항 사진 (it.p = 고른 배 번호 · 없으면 큰 대어 순) · 가구점 미리보기 = 보기 사진
    if (!it || !('x' in it)) return PHOTO_SAMPLE();
    if (mode !== 'own') return { photos: [] };
    const rows = account.bfPhotos || [];
    if (!photoMod && rows.length && !it.p) loadPhotoMod().then(() => view?.deco.redraw(id));
    return photoShow(ownPhotoRows(id, it));
  }
  return null;
}
// 그 액자·보드에 걸 내 귀항 기록 (고른 것 · 없으면 큰 대어 순)
function ownPhotoRows(id, it) {
  const rows = account.bfPhotos || [], byV = new Map(rows.map((r) => [r.v, r]));
  return it.p ? it.p.map((v) => (v && byV.get(v)) || null) : photoMod ? photoMod.sortPhotos(rows).slice(0, PHOTO_CAP[id]) : [];
}
function photoShow(list) {
  if (!photoMod && list.some(Boolean)) loadPhotoMod().then(() => { view?.deco.redraw('photoFrame'); view?.deco.redraw('photoBoard'); });
  wantPhotos(list.filter(Boolean));
  return { photos: list.map((r) => r && { img: photoImg.get(r.v) || null, wait: !photoImg.has(r.v), ...(photoMod ? photoMod.photoCaption(r) : {}) }) };
}
// 🚪 손님에게 보낼 내 집 모습 + 전시 기록 (놓인 자리마다)
function ownSnapshot() {
  const H = account.home || {}, sh = {};
  for (const e of H.layout || []) {
    if (!(e.f in EMPTY_SHOW)) continue;
    sh[showKey(e.f, e.x, e.z)] = PHOTO_CAP[e.f] ? { rows: ownPhotoRows(e.f, e) } : ownShow(e.f, e);
  }
  return { k: 'hd', plan: H.house, layout: H.layout || [], deco: H.deco || [], car: H.car || 'roadster', lk: myLook(H.car || 'roadster'), win: H.win || null, wyaw: H.wyaw || 0, dong: spot?.n || null, lot: spot?.lot || null, nick: myNick(), sh, cats: ownCats().map((c) => ({ id: c.id, o: c.wear })) };
}
// 🐱 6-6 우리 집 고양이들 (♥6 · 여러 마리 · 서버가 정할 때 확인, 여기선 보이기만) → [{ id, wear }]
function ownCats() {
  return (account.home?.cats || []).filter((id) => heartOf(account.cats?.[id]?.pts || 0) >= HOME_CAT_HEART).map((id) => ({ id, wear: { ...(account.cats[id].outfit || {}) } }));
}
const homeCats = () => (mode === 'own' ? ownCats() : mode === 'visit' ? vis?.home?.cats || [] : []);
const isHomeCat = (id) => homeCats().some((c) => c.id === id);
const meowCat = (id) => playMeow('happy', COATS[id]?.meow || 1);
// 내가 쓰다듬음 (homeView가 고양이 앞에 닿았을 때) — 주인 = 친밀도 ½점(광장과 같은 1시간 규칙) · 손님 = 연출만 · 같은 집 사람들에게 'cpet'
let petLast = -9e9;
async function onCatPet(id) {
  if (!isHomeCat(id)) return;
  meowCat(id);
  const q = view?.myPos();
  if (q) link?.send({ k: 'cpet', c: id, x: Math.round(q.x * 100), z: Math.round(q.z * 100) });
  const nm = CAT_NAME[id];
  if (mode !== 'own' || !account.loggedIn) { hud.toast(`💕 ${nm}가 좋아해요`, 1800); return; }
  const before = account.cats?.[id]?.pts || 0;
  const r = await catPet(id).catch(() => null);
  if (r?.status === 'ok') hud.toast(r.up || heartOf(r.pts) > heartOf(before) ? `💗 ${nm}와(과) 더 친해졌어요! ${heartsText(r.pts)}` : `💕 ${nm}가 좋아해요 · 친밀도 +½ (${(heartProgress(r.pts)[0] || '') + (r.half ? '½' : '') || 0}/10)`, 2600);
  else if (r?.status === 'wait') hud.toast(`💕 ${nm}가 좋아해요 · 친밀도는 ${Math.max(1, Math.ceil(r.wait / 60))}분 뒤에 또 올라요`, 2400);
  else hud.toast(`💕 ${nm}가 좋아해요`, 1800);
}
function onCatClick(id) {
  if (performance.now() - petLast < 3000) return; // 쓰다듬는 중
  petLast = performance.now();
  view?.petCat(id);
}
// 🐋 6-5 폴라로이드 사진: 귀항 기록 → 장면을 다시 그려 한 장씩 (photoScene.js, 처음 필요할 때 불러옴) · 그린 사진은 이번 접속 동안 모아 둠
let photoMod = null;
const photoImg = new Map(), photoQ = [];
let photoBusy = false;
const loadPhotoMod = async () => (photoMod ||= await import('./photoScene.js'));
function wantPhotos(list) {
  for (const r of list) if (!photoImg.has(r.v) && !photoQ.includes(r)) photoQ.push(r);
  if (photoQ.length && !photoBusy) drawPhotos();
}
async function drawPhotos() {
  photoBusy = true;
  try {
    await loadPhotoMod();
    while (photoQ.length && view) {
      const r = photoQ.shift();
      if (photoImg.has(r.v)) continue;
      await new Promise((ok) => requestAnimationFrame(ok)); // 한 프레임에 한 장씩 (멈칫 줄이기)
      if (!view) break;
      let c = null;
      try { c = await photoMod.drawPhoto(r, (sc, cm, px) => view.snap(sc, cm, px)); } catch (e) { console.warn('[내 집] 폴라로이드 사진', e); }
      photoImg.set(r.v, c);
      for (const f of Object.keys(PHOTO_CAP)) view?.deco.redraw(f);
      if (cover?.classList.contains('picking') && isPhotoPick()) renderPick();
    }
  } finally { photoBusy = false; }
}
const tankOf = (k, n) => (account.tankFish || []).filter((h) => h.k === k && h.n === n);
let dexMod = null; // 🎣 낚시 도감 (games/fishing/dex.js — 📚 도감 책장 · 누르면 도감 창)
// 전시 가구에 쓸 기록을 아직 안 불러왔으면 불러옴 (최대 2.5초 기다림)
export async function showReady(ids) {
  if (!account.loggedIn) return;
  const need = new Set(ids), jobs = [];
  if (need.has('paddleRack') && !account.shop) jobs.push(loadShop());
  if (need.has('trophyCase') && !account.ach) jobs.push(checkAch().then((r) => { gotAch(r); return r; }));
  if ((need.has('tank') || need.has('tankBig')) && !account.tankFish) jobs.push(loadTankFish());
  if ((need.has('photoFrame') || need.has('photoBoard')) && !(Date.now() - (account.bfPhotosAt || 0) < 60e3)) // 🐋 6-5 귀항 사진 목록 (1분 지나면 다시 — 새 귀항)
    jobs.push(bfPhotos().then((r) => { if (r.status === 'ok') { account.bfPhotos = r.rows; account.bfPhotosAt = Date.now(); } }), loadPhotoMod());
  if (need.has('bookshelf')) jobs.push((async () => { const fresh = !dexMod; dexMod ||= await import('../fishing/dex.js'); if (fresh || !dexMod.dexProgress().ok) await dexMod.useServerDex(fishDex, fishDexImport); })());
  if (jobs.length) await Promise.race([Promise.allSettled(jobs), wait(2500)]);
}

export const GARAGE_FRONT = ISLAND_SHOW.front; // 섬 강화 전시대 앞 (나올 때 서는 곳)
// 🔑 들어가기 화면 (12/20 사용자: 문 막 → '금 열쇠' · 시안 /home-enter-mock.html ①): 열쇠가 구멍에 들어가 흔들리는 동안 막 뒤에서 모두 불러옴
//  핀 5개 = 가구 그림 · 고양이 · 집 짓기 · 마을 짓기 · 그림 준비 → 다 되면 '찰칵' 돌고 열쇠 구멍 모양으로 집이 열림. 움직임은 CSS만(무거운 계산 중에도 부드럽게)
const KEY_STEPS = ['가구 그림 준비', '고양이 데려오기', '집 짓기', '마을 짓기', '그림 준비'];
const KEY_BACK = ['집 정리', '문 잠그기', '광장 깨우기', '자리 옮기기', '그림 준비']; // 광장으로 갈 때 (12/20 사용자: '광장으로 갈 때도 똑같이')
const KEY_HOP = ['집 정리', '문 잠그기']; // 마을에서 다른 집으로 바로 옮겨 갈 때 (선 그림은 새 집을 지으면서부터 그려짐)
const KEY_MIN = 800, KEY_TURN = 520, KEY_OPEN = 720, KEY_CLOSE = 480;
const keyHole = () => cover.querySelector('.hk-hole');
let keySteps = KEY_STEPS, line = null; // line = 🌙 선 그림 (lineKey.js, ?hud=old는 없음). 있으면 열쇠 그림 대신
const keyText = (t) => { cover.querySelector('.hk-title').textContent = line ? lineTitle(t) : t; };
const stepText = (i, end = '') => (i < 0 ? '' : i < keySteps.length ? (line ? lineStep(keySteps[i]) : keySteps[i] + '…') : end);
const fogText = (t, s) => stormText(cover, t == null ? null : line ? lineTitle(t) : t, s == null ? null : noIcon(s));
let entry = null; // 🚪 접속 화면 뒤에서 짓는 중 { step(0~1), at } (아래 prepareEntry)
function keyShut(title, steps = KEY_STEPS) {
  keySteps = steps;
  keyText(title);
  if (line && !line.on) line.show('home'); // 다른 집에서 바로 옮겨 올 땐 이미 덮여 있음
  keyStep(-1);
  const h = keyHole(); h.style.transition = 'none'; h.style.transform = 'scale(0)';
  cover.classList.remove('key-done', 'key-open', 'fade-out');
  cover.classList.add('on', 'key-shut');
}
function keyStep(i) {
  if (entry) { entry.step(Math.max(0, i) / 5.5); return; }
  fogText(null, stepText(i)); if (keySteps !== KEY_HOP) line?.step(i); // 🌨️ 차로 갈 때는 안개 화면에
  cover.querySelectorAll('.hk-pins i').forEach((p, k) => p.classList.toggle('on', k < i));
  cover.querySelector('.hk-step').textContent = stepText(i, '다 됐어요');
}
async function keyOpen() {
  if (cover.classList.contains('storm-shut')) { await stormOpen(cover); return; }
  if (line) { cover.classList.add('key-open'); await line.open(); cover.classList.remove('key-shut', 'key-open'); return; }
  cover.classList.add('key-done'); playUI('click'); // 찰칵
  await wait(KEY_TURN);
  cover.classList.add('key-open');
  const h = keyHole(); h.style.transition = `transform ${KEY_OPEN}ms cubic-bezier(.6,0,.4,1)`;
  requestAnimationFrame(() => { h.style.transform = 'scale(60)'; });
  await wait(KEY_OPEN);
  cover.classList.remove('key-shut', 'key-done', 'key-open');
}
async function keyClose(to, car = false) { // to = 다른 집으로 바로 갈 때의 글 · car = 🚗 차로 (열쇠 대신 안개)
  const title = to || '광장으로 가는 중…';
  if (car || cover.classList.contains('storm-shut')) { const had = cover.classList.contains('storm-shut'); stormShut(cover, ''); fogText(title); keySteps = KEY_BACK; if (!had) await wait(STORM_IN); return; }
  if (line) {
    const shut = cover.classList.contains('key-shut'), at = to ? 'home' : 'plaza'; keySteps = to ? KEY_HOP : KEY_BACK; keyText(title); // 이미 덮여 있으면(집을 못 불러옴) 그림만 바꿈
    cover.classList.remove('key-open'); cover.classList.add('key-shut', 'key-closing'); if (shut) line.show(at); else { const end = line.close(at); keyStep(0); await end; } cover.classList.remove('key-closing'); return;
  }
  const h = keyHole(); h.style.transition = 'none'; h.style.transform = 'scale(60)';
  keySteps = KEY_BACK; keyStep(0);
  cover.querySelector('.hk-title').textContent = title;
  cover.classList.remove('key-done', 'key-open');
  cover.classList.add('key-shut', 'key-closing');
  requestAnimationFrame(() => requestAnimationFrame(() => { h.style.transition = `transform ${KEY_CLOSE}ms cubic-bezier(.5,0,.6,1)`; h.style.transform = 'scale(0)'; }));
  await wait(KEY_CLOSE + 60);
  cover.classList.remove('key-closing');
}
// 광장이 다시 그려지기 시작한 뒤, 한 장 그리는 데 걸리는 시간이 두 번 연속 짧아질 때까지(최대 1.5초) — 멈칫은 막 뒤에서
async function plazaSettled(maxMs = 1500) {
  const t0 = performance.now(); let prev = t0, ok = 0, n = 0;
  while (performance.now() - t0 < maxMs) {
    const t = await new Promise((r) => requestAnimationFrame(r));
    const dt = t - prev; prev = t; n++;
    ok = n > 2 && dt < 40 ? ok + 1 : 0;
    if (ok >= 2) return;
  }
}
const $ = (id) => document.getElementById(id);

let cover = null, view = null, inHome = false, mode = 'own', modelId = '', moving = false, homeLoad = { busy: false, at: -1e9 };
// 🚪 5단계: 집 채널 (주인 = 내 집에 있는 동안 늘 · 손님 = 친구 집에 있는 동안) · vis = 손님일 때 { code, host(주인 광장 id), home(cleanHome), people }
let hostCode = null, link = null, vis = null, people = [], posTimer = 0, goneT = 0, knocking = false;
// 🚪 5-2 문 규칙 (주인): door = 1 누구나 · 2 두드리기 · 3 잠금 (이 브라우저에 기억) · admit = 들여보낸 손님 id · invited = 내가 초대한 id
//  banned = 👋 내보낸 사람 (이번 접속 동안 — 새로고침 전까지) · knocks = 문 두드리는 중 {nick, t}
const DOOR_KEY = 'smash-home-door';
let door = cleanDoor(+(() => { try { return localStorage.getItem(DOOR_KEY); } catch { return 2; } })()) || 2; // 고른 적 없으면 두드리기 (12/28 사용자)
const admit = new Set(), invited = new Set(), banned = new Set(), bannedNick = new Set(), knocks = new Map(), invSent = new Map();
// 손님 쪽: 받은 초대 (주인 id → 시각) — 5분 동안은 잠긴 문·두드리기 없이 들어감
const gotInv = new Map(), INV_KEEP = 5 * 60000;
const invOk = (id) => Date.now() - (gotInv.get(id) || 0) < INV_KEEP;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 지금 들어가면 안 되는 이유 (없으면 '')
function busyWhy() {
  if (plazaApi.busy?.()) return '🏓 경기를 마치고 들어갈 수 있어요';
  const bc = document.body.classList;
  if (bc.contains('cover-on')) return '🚗 출근길을 마치고 들어갈 수 있어요';
  if (addons().some((a) => a.id !== 'home' && a.takesOver?.())) return '🎣 하던 것을 마치고 들어갈 수 있어요';
  if (addon('bigfishCrew')?.state?.()) return '🐋 배에서 내린 뒤 들어갈 수 있어요';
  return '';
}

function build() {
  cover = document.createElement('div');
  cover.id = 'home-cover';
  cover.className = 'home-cover';
  cover.innerHTML = `<canvas class="hm-cv"></canvas>
    <div class="hm-top"><span class="hm-pill hm-name"></span><button type="button" class="hm-pill hm-count" title="지금 접속한 사람 보기"></button><button type="button" class="hm-pill hm-pov" title="시점 전환 (휠 확대/축소로도 가능)">👁️ 3인칭</button><button type="button" class="hm-pill hm-edit">✏️ 꾸미기</button><button type="button" class="hm-pill hm-emo" title="감정표현">😊<span class="hm-pt">감정표현</span></button><button type="button" class="hm-pill hm-photo" title="사진 찍기">📸<span class="hm-pt">사진</span></button><button type="button" class="hm-pill hm-song"></button><button type="button" class="hm-pill hm-guests" title="문 규칙 · 손님 · 초대"></button></div>
    <div class="hm-emos"></div>
    <div class="hm-ppl"></div>
    <div class="hm-who"></div>
    <div class="hm-knocks"></div>
    <div class="hm-deco">
      <div class="hmd-bar"><b class="hmd-title">✏️ 꾸미기</b><span class="hmd-n"></span><span class="hmd-sp"></span>
        <button type="button" class="hmd-btn hmd-cancel">↩️ 취소</button><button type="button" class="hmd-btn hmd-done">✅ 완료</button></div>
      <div class="hmd-tabs">${FURN_CATS.map((c) => `<button type="button" class="hmd-tab" data-tab="furn" data-cat="${c.k}">${c.name}</button>`).join('')}<button type="button" class="hmd-tab" data-tab="surf">🎨 벽지·바닥</button><button type="button" class="hmd-tab" data-tab="car">🚗 차고</button><button type="button" class="hmd-tab" data-tab="win">🌅 창밖</button></div>
      <div class="hmd-car"><div class="hmd-row"><b>내 차</b><div class="hmd-sws hmd-cars"></div></div><p class="hmd-cnote">09시에서 가진 차만 세울 수 있어요 · 🔒 잠긴 차는 09시 차고 뽑기에서</p></div>
      <div class="hmd-win"><div class="hmd-row"><b>창밖</b><div class="hmd-sws hmd-wins"></div></div>
        <div class="hmd-row"><b>구도</b><div class="hmd-turn"><button type="button" class="hmd-btn" data-d="-1">◀</button><span class="hmd-deg">0°</span><button type="button" class="hmd-btn" data-d="1">▶</button></div></div>
        <p class="hmd-cnote">🪟 집 <b>안에서</b> 창을 보면 고른 풍경이 보여요(밖은 그대로 마을) · 1인칭(${QUIET_M ? '메뉴의 시점' : '휠로 가까이'})이 잘 보여요 · 🔒 잠긴 배경은 상점 🏓 탁구 뽑기에서</p></div>
      <div class="hmd-surf"><div class="hmd-rooms"></div>
        <div class="hmd-row"><b>벽지</b><div class="hmd-sws" data-k="w"></div></div>
        <div class="hmd-row"><b>바닥</b><div class="hmd-sws" data-k="f"></div></div></div>
      <div class="hmd-held"><span class="hmd-hname"></span>
        <button type="button" class="hmd-btn hmd-pick">🏓 탁구채 고르기</button><button type="button" class="hmd-btn hmd-rot">🔄 돌리기</button><button type="button" class="hmd-btn hmd-stow">📥 넣기</button><button type="button" class="hmd-btn hmd-put">✔ 놓기</button></div>
      <div class="hmd-list"></div>
    </div>
    <div class="hm-pick"><div class="hmp-box"><b class="hmp-head">🏓 벽걸이에 걸 탁구채 <small>누른 순서대로 왼쪽부터 · 3개까지</small></b>
      <div class="hmp-sel"></div><div class="hmp-list"></div>
      <div class="hmp-btns"><button type="button" class="hmd-btn hmp-auto">✨ 등급 높은 순</button><span class="hmd-sp"></span><button type="button" class="hmd-btn hmp-ok">✔ 걸기</button></div></div></div>
    <div class="hm-tank"><div class="hmp-box hmt-box"><div class="hmt-look"></div><div class="hmt-top"><b class="hmt-title"></b><button type="button" class="hmd-btn hmt-x">✕</button></div>
      <div class="hmt-sec">🐠 수조 속</div><div class="hmt-in"></div>
      <div class="hmt-sec">🎒 가방에서 넣기</div><div class="hmt-bag"></div>
      <p class="hmt-note">넣은 물고기는 팔 수 없고 가방으로 돌아오지 않아요 · 🌊 놓아주면 바다로 돌아가요(코인 없음)</p></div></div>
    <div class="hm-chat qc-match pz-chat"><div class="hm-row"><button type="button" class="hm-say">💬 채팅</button><button type="button" class="hm-fight"></button></div></div>
    <p class="hm-help"></p>
    <button type="button" class="hm-out">🏘️ 마을로 나가기</button>
    <button type="button" class="hm-near"></button><button type="button" class="hm-near hm-lt"></button>
    <button type="button" class="hm-dance"></button>
    <div class="lobby hm-tt"></div>
    <div class="hm-goal"><b></b><p></p></div>
    <div class="hm-ride"><b></b><p></p><div><button type="button" class="hmr-go">지금 출발</button><button type="button" class="hmr-off">내리기</button></div></div>
    <div class="hm-car"></div>
    <div class="hm-snow"></div>
    <button type="button" class="hm-exit">🚪 광장으로</button>
    <div class="hm-fade"></div>
    ${stormHtml}
    <div class="hm-key">
      <svg class="hk-lid" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs>
        <radialGradient id="hk-bg" cx="50%" cy="46%" r="75%"><stop offset="0" stop-color="#2d5aa8" /><stop offset=".45" stop-color="#183566" /><stop offset="1" stop-color="#0d1d3d" /></radialGradient>
        <mask id="hk-mask"><rect width="1600" height="900" fill="#fff" /><g class="hk-hole"><path d="M800 396 a 34 34 0 1 1 0.1 0 Z M786 448 L 772 514 L 828 514 L 814 448 Z" fill="#000" /></g></mask>
      </defs><rect width="1600" height="900" fill="url(#hk-bg)" mask="url(#hk-mask)" /></svg>
      <div class="hk-in">
        <div class="hk-wrap">
          <div class="hk-pins"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="hk-plate"></div>
          <div class="hk-key"><svg viewBox="0 0 300 100" width="100%"><defs><linearGradient id="hk-kg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a6" /><stop offset=".5" stop-color="#f2bd2c" /><stop offset="1" stop-color="#b47708" /></linearGradient></defs>
            <path d="M0 44 L 175 44 L 175 56 L 60 56 L 60 70 L 50 70 L 50 56 L 38 56 L 38 66 L 28 66 L 28 56 L 0 56 Z" fill="url(#hk-kg)" stroke="#8a5a06" stroke-width="2" />
            <path d="M170 27 L 236 -19 L 300 27 L 300 73 L 170 73 Z" fill="url(#hk-kg)" stroke="#8a5a06" stroke-width="3" />
            <path d="M222 42 L 236 31 L 250 42 L 250 58 L 222 58 Z" fill="#183566" /></svg></div>
          <svg class="hk-holetop" viewBox="0 0 100 100"><path d="M50 40.5 a 4.2 4.2 0 1 1 0.01 0 Z M48.3 46.5 L 46.8 55 L 53.2 55 L 51.7 46.5 Z" fill="#1a1206" /></svg>
          <div class="hk-click">찰칵!</div>
        </div>
        <div class="hk-cap"><b class="hk-title">우리 집 문을 여는 중…</b><span class="hk-step"></span></div>
      </div>
    </div>`;
  document.body.appendChild(cover);
  if (QUIET()) line = createLineKey(cover.querySelector('.hm-key'));
  if (QUIET_M) new ResizeObserver(([e]) => { const d = e.target, W = d.offsetWidth, side = W < innerWidth * 0.7; view?.inset?.(side ? W : 0, side ? 0 : d.offsetHeight); }).observe(cover.querySelector('.hm-deco')); // 📱 꾸미기 판에 안 가린 자리 한가운데에 집이 오게
  watchIcons(cover); pinNear = createNearPin(cover, (k) => view?.nearAt(k));
  cover.querySelector('.hm-exit').addEventListener('click', () => { playUI('click'); exitHere(); });
  cover.querySelector('.hm-out').addEventListener('click', () => { playUI('click'); if (view?.inStore()) swapDoor('store-out'); else if (view?.isOut()) swapDoor('in'); else if (!view?.toDoor()) swapDoor('out'); }); // 안 = 문까지 걸어가서 나감 · 밖 = 어디서든 바로 집으로
  cover.querySelector('.hmr-go').addEventListener('click', () => view?.sled()?.act());
  cover.querySelector('.hmr-off').addEventListener('click', () => view?.sled()?.stand());
  cover.querySelector('.hm-snow').addEventListener('click', (e) => { // ⛄ 눈사람: 꾸미기 고르기 · 완성 · 눈덩이 내려놓기
    const b = e.target.closest('button'), s = view?.snow(); if (!b || !s || b.disabled) return;
    if (b.dataset.i) s.pick(+b.dataset.i, +b.dataset.v); else if (b.dataset.a === 'fin') s.finish(); else if (b.dataset.a === 'drop') { playUI('click'); s.letGo(); }
  });
  cover.querySelector('.hm-car').addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.c; if (k && k !== 'boost') { if (k !== 'horn' && k !== 'jump') playUI('click'); carLink.act(k); } }); // 🚗
  cover.querySelector('.hm-car').addEventListener('pointerdown', (e) => { if (!e.target.closest('[data-c="boost"]')) return; e.preventDefault(); view?.car()?.boost(true); const end = () => { view?.car()?.boost(false); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); }; addEventListener('pointerup', end); addEventListener('pointercancel', end); }); // 🔥 부스터 단추 = 누르는 동안
  fightLink.paint(false); cover.querySelector('.hm-fight').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); fightLink.toggle(); });
  cover.querySelector('.hm-dance').addEventListener('click', (e) => { e.currentTarget.blur(); danceLink.toggle(); });
  cover.querySelector('.hm-near').addEventListener('click', () => { playUI('click'); useNear(); });
  cover.querySelector('.hm-lt').addEventListener('click', () => view?.light().toggle('room')); // 💡 누운 채 방 불
  cover.querySelector('.hm-pov').addEventListener('click', () => { playUI('click'); view?.setFP(!view.isFP()); });
  cover.querySelector('.hm-edit').addEventListener('click', () => { playUI('click'); startEdit(); });
  { const b = cover.querySelector('.hm-song'), paint = () => { b.innerHTML = clubSong() ? '🎵 노래 켬' : '🔇 노래 끔'; b.title = clubSong() ? '얼음 클럽 노래 끄기' : '얼음 클럽 노래 켜기'; }; paint(); b.addEventListener('click', () => { playUI('click'); toggleClubSong(); paint(); b.blur(); }); } // 🪩 스케이트장에서만 보임
  cover.querySelector('.hm-emo').addEventListener('click', () => { playUI('click'); cover.classList.remove('ppl-on', 'who-on'); if (cover.classList.toggle('emo-on')) renderEmos(); });
  cover.querySelector('.hm-guests').addEventListener('click', () => { playUI('click'); cover.classList.remove('emo-on', 'who-on'); if (cover.classList.toggle('ppl-on')) renderPpl(); });
  cover.querySelector('.hm-count').addEventListener('click', (e) => { playUI('click'); e.currentTarget.blur(); cover.classList.remove('emo-on', 'ppl-on'); cover.classList.toggle('who-on'); renderWho(); });
  cover.querySelector('.hm-who').addEventListener('click', onWhoClick);
  cover.querySelector('.hm-photo').addEventListener('click', (e) => { e.currentTarget.blur(); playUI('click'); cover.classList.remove('emo-on', 'ppl-on', 'who-on'); openPhoto(photoAt); });
  cover.querySelector('.hm-ppl').addEventListener('click', onPplClick);
  cover.querySelector('.hm-say').addEventListener('click', (e) => { e.stopPropagation(); playUI('click'); cover.classList.remove('emo-on', 'ppl-on', 'who-on'); plazaApi.chat?.toggle(); });
  cover.querySelector('.hm-knocks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-yes],[data-no]'), id = b?.closest('[data-k]')?.dataset.k;
    if (!id) return;
    playUI('click');
    if (b.dataset.yes != null) letIn(id); else { reply(id, 'busy'); dropKnock(id); }
  });
  cover.querySelector('.hm-emos').addEventListener('click', (e) => { const b = e.target.closest('[data-emo]'); if (b) { cover.classList.remove('emo-on'); doHomeEmote(b.dataset.emo); } });
  cover.querySelector('.hmd-done').addEventListener('click', () => { playUI('click'); finishEdit(); });
  cover.querySelector('.hmd-cancel').addEventListener('click', () => { playUI('click'); cancelEdit(); });
  cover.querySelector('.hmd-rot').addEventListener('click', () => { playUI('click'); view?.deco.rotate(); });
  cover.querySelector('.hmd-pick').addEventListener('click', () => { playUI('click'); openPick(); });
  cover.querySelector('.hm-pick').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) { closePick(); return; }
    const b = e.target.closest('[data-p]');
    if (b) {
      playUI('click');
      const id = b.dataset.p, i = pick.indexOf(id), cap = pickCap();
      if (i >= 0) pick.splice(i, 1); else if (pick.length < cap) pick.push(id); else if (cap === 1) pick = [id]; else hud.toast(`${cap}개까지 걸 수 있어요 · 걸린 것을 눌러 빼 주세요`, 1600);
      renderPick(); return;
    }
    if (e.target.closest('.hmp-auto')) { playUI('click'); view?.deco.setHeldPick(null); closePick(); return; }
    if (e.target.closest('.hmp-ok')) { playUI('click'); view?.deco.setHeldPick(pick.length ? [...pick] : Array(pickCap()).fill(null)); closePick(); }
  });
  cover.querySelector('.hm-tank').addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target.closest('.hmt-x')) { playUI('click'); closeTank(); return; }
    if (e.target.closest('.hml-back')) { playUI('click'); cover.querySelector('.hm-tank').classList.remove('looking'); return; }
    const look = e.target.closest('[data-look]');
    if (look) { playUI('click'); openLook(+look.dataset.look); return; }
    const put = e.target.closest('[data-put]'), free = e.target.closest('[data-free]');
    if (put) tankDo('put', put.dataset.put);
    else if (free) tankDo('free', free.dataset.free, free);
  });
  cover.querySelector('.hmd-stow').addEventListener('click', () => { playUI('click'); view?.deco.stow(); });
  cover.querySelector('.hmd-put').addEventListener('click', () => { if (view?.deco.place()) playUI('click'); });
  cover.querySelector('.hmd-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { playUI('click'); setTab(b.dataset.tab, b.dataset.cat); } });
  cover.querySelector('.hmd-surf').addEventListener('click', (e) => {
    const r = e.target.closest('[data-room]');
    if (r) { playUI('click'); room = +r.dataset.room; renderSurf(); return; }
    const b = e.target.closest('[data-s]');
    if (b) pickSurf(b.closest('.hmd-sws').dataset.k, b.dataset.s);
  });
  cover.querySelector('.hmd-car').addEventListener('click', (e) => { const b = e.target.closest('[data-car]'); if (b) pickCar(b.dataset.car); });
  cover.querySelector('.hmd-win').addEventListener('click', (e) => {
    const b = e.target.closest('[data-win]'); if (b) { pickWin(b.dataset.win); return; }
    const t = e.target.closest('[data-d]'); if (t) turnWin(+t.dataset.d);
  });
  cover.querySelector('.hmd-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b || !view) return;
    if (b.classList.contains('off')) { hud.toast(b.dataset.why || '', 1800); return; }
    playUI('click'); view.deco.hold(b.dataset.f);
  });
  setHelp();
}
// ── 🚶 문 열고 나가 마을 걷기 (docs/dev/village.md 15장) — 1단계: 나 혼자 (집에 있는 친구 화면에서는 안 보이게)
let nearK = null, swapping = false;
// 🏘️ 마을 자리 (village.md 16장): spot = 이번에 이 집이 놓인 곳 { n(마을 번호), lot } | null(모델 하우스·모름) · homesAll = 집 가진 모든 사람
let spot = null, homesAll = [], landT = 0;
const claims = () => new Map([...(plazaApi.people?.().values() || [])].filter((p) => p.vl && !p.guest).map((p) => [p.nick, p.vl])); // 지금 자기 집에 있는 사람들의 자리
const settled = new Map(); // 🏠 이사 온 단골 → 저번에 놓인 땅 (npc.md 11장, 내 화면에만)
function villageHomes() {
  if (!spot) return [];
  const folk = neighbors(), laid = homesAll.length ? laidHomes() : []; if (!folk.length) return laid;
  const in1 = villBack?.npc && mode === 'model' ? villBack : null; // 그 집 안에 있으면 그 땅은 비워 둠
  return settle(laid, in1 ? folk.filter((f) => f.id !== in1.npc) : folk, settled, mode === 'walk' ? null : spot.lot).map((h) => (h.npc && !noted('lit', h.npc) ? { ...h, on: false } : h)); // 처음엔 불이 꺼져 있음 → 가까이 가면 켜짐 (meetNeighbor)
}
function laidHomes() {
  const c = claims(), on = plazaApi.online?.() || new Set();
  if (mode === 'own') c.set(myNick(), spot); else if (account.loggedIn) on.add(myNick()); // 나도 접속 중
  if (mode === 'visit' && vis?.home) c.set(vis.home.nick, spot);
  return layVillage(spot.n, homesAll, c, on);
}
const npcOut = () => (villBack.plaza ? '광장으로 나가기' : '마을로 나가기'); // 🏠 단골 집 문
const NEAR_TXT = { scope: '망원경으로 소원 별 보기', get out() { return villBack?.npc ? npcOut() : mode === 'model' ? '🏢 부동산으로 돌아가기' : '🚪 문 열고 나가기'; }, in: '🏠 집에 들어가기', plaza: '🏓 광장으로 가기', get park() { return mode === 'walk' ? '🅿️ 주차장에 세우기' : '🅿️ 차고에 넣기'; }, get gar() { return villBack?.npc ? npcOut() : mode === 'model' ? '🏢 부동산으로 가기' : '🚗 광장으로 가기'; } };
const BOOK_TXT = { ice: '얼음 호수 길잡이 보기', sled: '눈썰매 길잡이 보기', snowman: '눈사람 길잡이 보기', shelter: '탁구 쉼터 길잡이 보기' };
let pinNear = () => {}; // 🌙 안내를 문·물건 옆에 (ui/nearPin.js)
function setNear(k) {
  nearK = k; if (k === 'sh:furn') view?.prepStore(); // 🛋️ 문 앞에 서면 가게 안을 미리 준비
  const b = cover?.querySelector('.hm-near'); if (!b) return;
  const D = k?.startsWith('lt:') ? { text: view?.light().text(), go: () => view?.light().act() } : k?.startsWith('pl:') ? { text: view?.play().text(), go: () => view?.play().act() } : k?.startsWith('us:') ? { text: k.startsWith('us:up') ? '일어나기' : k.startsWith('us:lie') ? '눕기' : '앉기', go: () => view?.furn().act() } : k?.startsWith('np:') ? { text: '말 걸기', go: () => {} } : k?.startsWith('rn:') ? { text: `${view?.folk()?.name(k.slice(3))}에게 말 걸기`, go: () => {} } : k?.startsWith('cl:') ? { text: CLUES[k.slice(3)].act, go: () => {} } : k?.startsWith('rs:') ? { text: view?.resident()?.text() || '', go: () => view?.resident()?.play() } : k?.startsWith('tp:') ? { text: BOOK_TXT[k.slice(3)], go: () => {} } : k?.startsWith('d:') ? doorInfo(k.slice(2)) : k?.startsWith('sl:') ? sledInfo(k.slice(3)) : k?.startsWith('sm:') ? snowInfo(k.slice(3)) : k?.startsWith('tr:') ? trainInfo(k.slice(3)) : k?.startsWith('rd:') ? palInfo(k.slice(3)) : k?.startsWith('sh:') ? shopInfo(k.slice(3)) : k === 'tt' ? shelter.info() : k && view?.inStore() ? storeInfo(k) : null, on = !!(k && (D || NEAR_TXT[k]));
  if (on) { const h = `${noIcon(D ? D.text : NEAR_TXT[k])}${TOUCH() || (D && !D.go) ? '' : ' <kbd>E</kbd>'}`; if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } }
  b.classList.toggle('on', on); b.classList.toggle('note', !!(D && !D.go));
  const lt = cover.querySelector('.hm-lt'), lie = !!k?.startsWith('us:up:lie'); lt.classList.toggle('on', lie); if (lie) lt.innerHTML = `방 불 ${k.endsWith('1') ? '끄기' : '켜기'}${TOUCH() ? '' : ' <kbd>F</kbd>'}`; // 💡 침대에서
}
// 🏓 마을 탁구 쉼터에서 사람끼리 한 판 (village/shelterPlay.js, village.md 31장)
const shelter = createShelterPlay({
  api: plazaApi, view: () => view, cover: () => cover, n: () => spot?.n || 0,
  out: () => outNow() && !swapping && !shooting(), inside: () => inHome && !!view?.isOut(),
  plaza: () => needPlaza(), isNear: () => nearK === 'tt', near: () => { if (nearK === 'tt') setNear('tt'); }, sound: () => playUI('rare'),
  go: () => { // 마을은 치우지 않고 쉬게만 (끝나면 바로 이 자리) · 마을 채널에서 빠짐 = 경기 중엔 마을 소식 0건
    closePhoto(); shutShop(); moving = true; cover.classList.add('tt-go'); cover.classList.remove('emo-on', 'ppl-on', 'who-on');
    villClose(true); plazaApi.chat?.setHost(null); view.stop(); document.body.classList.remove('home-on');
  },
  back: () => { document.body.classList.add('home-on', 'tt-back'); cover.classList.add('on'); view.start(); plazaApi.join?.(); },
  // 👀 관전: 마을 채널엔 그대로 있음 (친구 화면엔 탁구대 옆에 서 있는 모습) — 말은 경기장 안 사람끼리
  onFoot: () => { const w = view?.walkInfo(); return !!w && !w.ride && !w.carried && !w.train && !view.inStore(); },
  look: () => { closePhoto(); shutShop(); moving = true; cover.classList.add('tt-go'); cover.classList.remove('emo-on', 'ppl-on', 'who-on'); plazaApi.chat?.setHost(null); view.stop(); document.body.classList.remove('home-on', 'tt-join'); document.body.classList.add('tt-watch'); },
  seen: () => { document.body.classList.remove('tt-back', 'tt-watch', 'tt-join'); document.body.classList.add('home-on'); cover.classList.add('on'); cover.classList.remove('tt-go'); view?.start(); moving = false; plazaApi.chat?.setHost(chatHost()); if (nearK === 'tt') setNear('tt'); },
  done: () => { document.body.classList.remove('tt-back'); cover.classList.remove('tt-go'); moving = false; plazaApi.chat?.setHost(chatHost()); villOpen(); refreshVillage(); if (nearK === 'tt') setNear('tt'); },
});
// 광장에서 [가기]: 그 마을 쉼터 탁구대 옆으로 → 빈자리에 서기 (그 마을에 내 땅이 있으면 내 집 주인으로, 없으면 걷기만)
async function toShelter(t) {
  const n = vtN(t);
  if (inHome) { if (outNow() && spot?.n === n) { if (plazaApi.table(t).busy) shelter.watch(); else shelter.sit(); } return; }
  if (moving || trip) return;
  const why = busyWhy(); if (why) { hud.toast(why, 2200); return; }
  const since = performance.now();
  if (account.loggedIn && !account.home) await loadHome().catch(() => {});
  const plan = account.loggedIn && account.home?.lot && pickIn(n, account.home.lot, claims()) ? HOUSE_PLANS.find((p) => p.id === account.home.house) : null;
  await go(plan || HOUSE_PLANS[0], plan ? 'own' : 'walk', { since, n, at: PARK_BY });
  if (inHome && !moving && spot?.n === n && !plazaApi.table(t).busy) shelter.sit(); // 경기 중이면 가까이 온 것만으로 관전이 시작됨
}
function useNear(k = nearK) {
  if (view?.inStore()) { if (k) storeInfo(k)?.go(); return; }
  if (k === 'plaza' && view?.car()?.on) leave(false, false, true); // 🚗 다리 끝에서 차로
  else if (k === 'gar') exitHere();
  else if (k === 'plaza') leave(); // 길 끝 · 🚗 집 옆 차고 (→ 섬 차고 앞)
  else if (k === 'park') view?.car()?.park();
  else if (k === 'tt') shelter.info()?.go?.();
  else if (k?.startsWith('lt:')) view?.light().act(); // 💡 스위치·스탠드·벽난로
  else if (k?.startsWith('pl:')) view?.play().act(); // 🧸 머그잔·스노볼·옷장
  else if (k?.startsWith('us:')) view?.furn().act(); // 🪑 앉기·눕기·일어나기 (furniture-use.md)
  else if (k?.startsWith('cl:')) readClue(k.slice(3)); // 🕵️ 횟집 예고 물건
  else if (k?.startsWith('rn:')) view?.folk()?.talk(k.slice(3)); // 🏘️ AI 주민 (residents.md)
  else if (k?.startsWith('np:')) view?.npc()?.talk(k.slice(3)); // 🧭 숨은 단골 (npc.md)
  else if (k?.startsWith('rs:')) view?.resident()?.play(); // 🏠 단골 집의 놀거리
  else if (k?.startsWith('tp:')) openBook(k.slice(3), outNow); // 📖 길잡이 책 (tips.md)
  else if (k === 'scope') openStars(outNow, true); // 🔭 소원 별 (stars.md)
  else if (k?.startsWith('d:')) doorInfo(k.slice(2))?.go?.();
  else if (k?.startsWith('sl:')) sledInfo(k.slice(3))?.go?.();
  else if (k?.startsWith('sm:')) snowInfo(k.slice(3))?.go?.();
  else if (k?.startsWith('tr:')) trainInfo(k.slice(3))?.go?.();
  else if (k?.startsWith('rd:')) palInfo(k.slice(3))?.go?.();
  else if (k?.startsWith('sh:')) shopInfo(k.slice(3)).go();
  else if (k) swapDoor(k);
}
// 🛋️🏢 마을 가구점·부동산 (village.md 30장): 문 앞에서 [E]·건물 누르기 → 광장 가게와 같은 창. shop = 지금 연 창의 닫기 함수 · villBack = 마을 부동산에서 모델 하우스에 간 때 돌아올 곳 { n, id }
let shop = null, shopBusy = false, villBack = null;
const shopInfo = (k) => ({ text: k === 'furn' ? '🛋️ 가구점 들어가기' : '🏢 부동산 들어가기', go: () => (k === 'furn' ? swapDoor('store') : openShop(k)) });
// 가구점 안에서 가까운 것 (village/store.js): it:가구·벽지 id · ck 점원 · up/dn 계단 · sx 나가는 문
const storeInfo = (k) => (k.startsWith('it:') ? { text: `${esc(FURN_NAME(k.slice(3)))} 자세히 보기`, go: () => openShop('furn', k.slice(3)) } : k === 'ck' ? { text: '🐧 점원에게 물어보기', go: () => openShop('furn', 'starter') } : k === 'up' ? { text: '🪜 2층 테마관으로', go: () => swapDoor('up') } : k === 'dn' ? { text: '🪜 1층으로', go: () => swapDoor('dn') } : k === 'sx' ? { text: '🏘️ 마을로 나가기', go: () => swapDoor('store-out') } : null);
const FURN_NAME = (id) => { const f = FURNITURE.find((q) => q.id === id); return f ? `${f.icon} ${f.name.replace(/ · .*/, '')}` : `${id[0] === 'w' ? '🎨' : '🪵'} ${[...WALLPAPERS, ...FLOORS].find((q) => q.id === id)?.name || ''}`; };
async function openShop(k, id) {
  const ok = () => outNow() || (k === 'furn' && inHome && !moving && !swapping && !!view?.inStore());
  if (shop || shopBusy || !ok()) return;
  shopBusy = true; closePhoto(); if (k !== 'real' || !view.shopFx()) playUI('click'); // 🎬 부동산 = 누르는 순간 문이 열림 (cutscene.md 4-3장)
  const v = view, [m] = await Promise.all([(k === 'furn' ? import('./furnShop.js') : import('./realEstate.js')).catch(() => null), k === 'real' && account.loggedIn && !account.home ? loadHome().catch(() => {}) : 0]);
  shopBusy = false;
  if (!m) { v?.shopShut(); hud.toast('가게를 불러오지 못했어요. 다시 눌러 주세요', 2200); return; }
  if (view !== v || !ok()) { v?.shopShut(); return; } // 기다리는 동안 다른 곳으로 감
  if (k === 'furn') { shop = m.closeFurnShop; v.storeBusy(true, id); m.openFurnShop(id, { onClose: (n) => { shop = null; v.storeBusy(false); if (n) v.storeThanks(); } }); return; } // 🐧 n = 산 개수 → 닫으면 고맙다고 함
  const knew = !!account.home, was = account.home?.house;
  shop = m.closeRealty;
  m.openRealty(id, {
    moves: true,
    visit: (q) => { shop = null; v.shopShut(); visitFromShop(q); },
    onClose: () => { shop = null; v.shopShut(); if (knew && account.home?.house && account.home.house !== was) moveIn(); }, // 🚚 집을 샀음 → 창을 닫으면 새 집으로
  });
}
const shutShop = () => { const close = shop; shop = null; close?.(); };
addEventListener('keydown', (e) => { // 창이 열린 동안 걷기·E 등이 마을로 새지 않게
  if (!shop) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); shutShop(); } else if (!e.target?.closest?.('#realty, #furnshop')) e.stopImmediatePropagation();
}, true);
async function moveIn() {
  const plan = HOUSE_PLANS.find((q) => q.id === account.home?.house); if (!plan || !outNow()) return;
  const n = spot?.n || 0;
  await leaveHere('🚚 새 집으로 가는 중…');
  await go(plan, 'own', { n });
}
// 👀 마을 부동산에서 모델 하우스 구경 → 나올 때 마을 부동산 앞으로
async function visitFromShop(id) {
  const plan = HOUSE_PLANS.find((q) => q.id === id); if (!plan || !outNow() || knocking) return;
  if (account.loggedIn && account.home?.house === id) { if (mode === 'own' && modelId === id) hud.toast('🏠 지금 살고 있는 집이에요 · 집 문으로 들어가 보세요', 2600); else await moveIn(); return; }
  if (guestStay()) return;
  const n = spot?.n || villBack?.n || 0;
  await leaveHere('모델 하우스로 가는 중…');
  villBack = { n, id };
  await go(plan, 'model');
}
async function backToShop() {
  const b = villBack; if (!b || !inHome || moving || swapping) return;
  const plan = account.loggedIn && HOUSE_PLANS.find((q) => q.id === account.home?.house);
  await leaveHere('겨울 마을로 돌아가는 중…');
  await go(plan || HOUSE_PLANS[0], plan ? 'own' : 'walk', { n: b.n, at: b.at || 'real' });
  if (!b.npc && outNow()) openShop('real', b.id); // 보던 집으로 창을 다시 엶
}
const exitHere = () => (mode === 'model' && villBack && !villBack.plaza ? backToShop() : leave());
// 🛷 눈썰매 (village.md 19장, village/sledRide.js)
function sledInfo(k) {
  const s = view?.sled(); if (!s) return null;
  if (k === 'up') return { text: '🛷 언덕 위로 가서 또 타기', go: () => view?.toSled(0) };
  const q = s.text(+k);
  return { text: esc(q.t), go: q.no ? null : () => s.sit(+k) };
}
const sledLink = {
  send: (m) => vill?.send(m), count: () => vill?.count || 0, end: () => {},
  ui(u) {
    const b = cover?.querySelector('.hm-ride'); if (!b) return;
    b.classList.toggle('on', !!u); if (!u) return;
    b.querySelector('b').textContent = noIcon(u.big); b.querySelector('p').textContent = u.sub || '';
    b.classList.toggle('wait', !!u.wait); b.classList.toggle('push', !!u.push);
  },
};
// 🚗 내 차 운전 (village.md 26장, village/carDrive.js): 타기 단추 · 운전 중 빠르기와 [알아서 집까지]·[내리기]
const RIDE_TXT = { home: '🚗 내 차 타기', road: '🚗 내 차 타기', call: '🚗 내 차 불러서 타기' };
const carLink = {
  t: -9e9, horn() { const n = performance.now(); if (n - this.t > 1400) { this.t = n; vill?.send({ k: 'hn' }); } }, // 📣 남에게도
  exit: () => leave(false, false, true), // 광장 쪽 다리 끝까지 몰고 감
  seat: () => setHelp(),
  // 👥 친구 태우기 (village/carRiders.js): 집 앞에 내려 준 친구 = 5분 동안 초대받은 것과 같음 (12/23 사용자)
  send: (m) => vill?.send(m), say: (t) => hud.toast(t, 2200),
  out(why, ids) { if (why === 1 && mode === 'own') for (const id of ids) invited.add(id); if (ids.length && why < 3) hud.toast('👋 친구를 내려 주고 주차해요', 1800); },
  outOf(why, id) { if (why === 3) { rideHome(id); return; } const n = view?.nickOf('v:' + id); if (why === 1) gotInv.set(id, Date.now()); hud.toast(why === 1 ? `🏠 ${n}님 집에 도착! 문 앞에서 들어갈 수 있어요` : '🅿️ 도착! 주차장 앞이에요', 2800); },
  ui(u) {
    const b = cover?.querySelector('.hm-car'); if (!b) return;
    const kb = (t) => (TOUCH() ? '' : ` <kbd>${t}</kbd>`), drive = !!u?.drive;
    b.classList.toggle('on', !!u); b.classList.toggle('drive', drive); if (!u) return;
    if (u.pal) { b.classList.add('drive'); b.dataset.k = ''; b.innerHTML = `<span class="hmc-pal">${noIcon('🚗 ')}${esc(u.pal)}님 차</span><button type="button" data-c="off">${noIcon(u.want ? '🚪 멈추면 내려요' : '🚪 내리기')}${kb('F')}</button>`; return; } // 👥 옆자리
    if (!drive) { b.innerHTML = `<button type="button" data-c="ride">${noIcon(mode === 'walk' ? RIDE_TXT[u.ride].replace('내 차', '차') : RIDE_TXT[u.ride])}${kb('F')}</button>`; b.dataset.k = ''; return; }
    const key = `${u.auto}|${u.shot}|${u.home}|${!!u.boost}|${u.jump}`;
    if (b.dataset.k !== key) { b.dataset.k = key; b.innerHTML = `<span class="hmc-kmh"><b></b> km/h</span>${u.shot ? '' : `${u.auto ? `<button type="button" data-c="manual">${noIcon('✋ 직접 운전')}</button>` : `<button type="button" data-c="home">${noIcon(mode === 'walk' ? '🅿️ 알아서 주차장까지' : '🏠 알아서 집까지')}${kb('H')}</button>`}<button type="button" data-c="off">${noIcon('🚪 내리기')}${kb('F')}</button>`}${u.boost ? `<button type="button" data-c="boost">부스터${kb('Shift')}</button>` : ''}${u.jump ? `<button type="button" data-c="jump">점프${kb('Space')}</button>` : ''}<button type="button" data-c="horn" title="빵빵">${noIcon('📣') || '빵빵'}</button>`; }
    b.querySelector('b').textContent = u.kmh; b.querySelector('[data-c="boost"]')?.classList.toggle('on', u.boost === 2);
  },
  act(k) { const q = view?.pals(); if (q?.on) { if (k === 'off') q.off(); return; } const c = view?.car(); if (!c) return; if (k === 'ride') c.rideNear(); else if (k === 'home') c.goHome(); else if (k === 'manual') c.manual(); else if (k === 'off') c.off(); else if (k === 'horn') c.horn(); else if (k === 'jump') c.jump(); },
};
addEventListener('keydown', (e) => {
  if ((e.code !== 'KeyF' && e.code !== 'KeyH') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !inHome || moving || swapping || shooting() || !view?.isOut()) return;
  const c = view.car(), pal = view.pals()?.on; if ((!c && !pal) || ['INPUT', 'TEXTAREA'].includes(e.target?.tagName) || e.target?.isContentEditable) return;
  if (e.code === 'KeyF') carLink.act(pal || c.on ? 'off' : 'ride'); else if (c?.on) c.goHome();
});
// 📸 집 안·마을에서 사진 찍기 (village.md 29장): 화면·앨범은 광장과 같은 ui/photoCam.js, 카메라는 homeView.js photo
const shooting = () => document.body.classList.contains('photo-on');
const photoAt = {
  ok: () => inHome && !moving && !swapping && !!view?.photo.ok(), no: '🚗🛷 내린 뒤에 찍을 수 있어요',
  canvas: () => cover.querySelector('.hm-cv'),
  start: () => view.photo.start(), mode: (m) => view?.photo.mode(m), zoom: (k) => view?.photo.zoom(k), hook: (fn) => view?.photo.hook(fn), end: () => view?.photo.end(),
  emote: (k) => doHomeEmote(k),
};
// 📱 손에 든 폰: 나 = 셀카 때만(후면은 1인칭이라 안 보임) · 친구(집 = id · 마을 = 'v:' + id) = 광장 상태 칸 'ph'
const rawId = (id) => (id.startsWith('v:') ? id.slice(2) : id);
const phones = createPhones((id) => (id === 'me' ? (photoHold() === 'self' ? 'self' : null) : palHold(rawId(id))));
const photoLink = {
  frame(me, others) { if (photoHold() || phones.held.size || [...others.keys()].some((k) => palHold(rawId(k)))) phones.tick(new Map([['me', me], ...others])); },
  drawn: () => photoAfterRender(photoAt), end: () => phones.clear(),
};
// 🏒 얼음 호수 퍽 (village.md 23장, village/puckPlay.js) — 골이면 큰 글자 2.4초
let goalT = 0;
const puckLink = {
  send: (m) => vill?.send(m), lead: () => vill?.lead() ?? true,
  goal(name, kmh) {
    const b = cover?.querySelector('.hm-goal'); if (!b) return;
    b.querySelector('b').textContent = noIcon(`🎉 ${name} 골!`); b.querySelector('p').textContent = noIcon(`🏒 시속 ${kmh}km`);
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(goalT); goalT = setTimeout(() => b.classList.remove('on'), 2400);
  },
};
// 🚂 얼음 위 기차놀이 (village.md 23장, village/trainPlay.js)
const trainInfo = (id) => { const t = view?.train(); return !t ? null : id === 'off' ? { text: '👋 손 놓기', go: () => { playUI('click'); t.free(); } } : { text: `🚂 ${esc(view.nickOf('v:' + id))}님 뒤에 붙기`, go: () => t.hold(id) }; };
const palInfo = (id) => { const q = view?.pals(), n = view && esc(view.nickOf('v:' + id)); return q && (q.full(id) ? { text: `🚗 ${n}님 차는 자리가 꽉 찼어요` } : { text: `🚗 ${n}님 차 타기`, go: () => q.sit(id) }); }; // 👥
const trainLink = { send: (m) => vill?.send(m), say: (t) => hud.toast(t, 2200) };
// 🕺 얼음 클럽에서 같이 춤추기 (iceclub.md 6장, village/clubParty.js): 스케이트장에 멈춰 서면 단추 · G키
const danceLink = {
  send: (m) => vill?.send(m), toggle() { const p = view?.party(); if (!p) return; const was = p.on; p.toggle(); if (p.on !== was) playUI('click'); },
  ui(u) {
    const b = cover?.querySelector('.hm-dance'); if (!b) return; b.classList.toggle('on', u.on || u.can); b.classList.toggle('stop', u.on);
    const h = `${noIcon(u.on ? '✋ 그만 추기' : '🕺 같이 춤추기')}${u.n > (u.on ? 1 : 0) ? ` · ${u.n}명` : ''}${TOUCH() ? '' : ' <kbd>G</kbd>'}`; if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  },
};
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyG' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !inHome || moving || swapping || !view?.isOut()) return;
  if (!['INPUT', 'TEXTAREA'].includes(e.target?.tagName) && !e.target?.isContentEditable) danceLink.toggle();
});
// ❄️ 마을 눈싸움 (village.md 28장, village/snowFight.js): 바깥이면 어디서나 단추 · Q키
const fightLink = {
  make: (h) => createSnowFight({ ...h, layer: cover, myId: () => plazaApi.myId?.() || 'me', send: (m) => vill?.send(m), onMode: (on) => fightLink.paint(on), cool: (b) => cover?.querySelector('.hm-fight')?.classList.toggle('cooling', b) }),
  toggle() {
    const f = view?.fight(); if (!f) return; const was = f.on; f.toggle(); if (f.on !== was) playUI('click');
    if (f.on && !was) hud.toast(TOUCH() ? '❄️ 바닥이나 친구를 눌러 던져요 · 오래 모을수록 다른 기차가 더 많이 끊어져요! · 끄려면 단추를 한 번 더' : '❄️ 바닥이나 친구를 클릭해 던져요 · 꾹 눌러 오래 모을수록 다른 기차가 더 많이 끊어져요! · 움직이기는 WASD · 끄기는 Q', 3200);
  },
  paint(on) {
    const b = cover?.querySelector('.hm-fight'); if (!b) return; b.classList.toggle('on', on); b.classList.remove('cooling');
    b.innerHTML = `❄️ ${on ? '그만하기' : '눈싸움'}${TOUCH() ? '' : ' <kbd>Q</kbd>'}`; if (view) setHelp();
  },
};
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyQ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !inHome || moving || swapping || !view?.isOut()) return;
  if (!['INPUT', 'TEXTAREA'].includes(e.target?.tagName) && !e.target?.isContentEditable) fightLink.toggle();
});
// ⛄ 눈사람 만들기 (village.md 22장, village/snowPlay.js)
const snowInfo = (k) => { const s = view?.snow(); return s && { roll: { text: '⛄ 눈덩이 굴리기', go: s.roll }, put: { text: '⬆️ 눈덩이 올리기', go: s.put }, small: { text: '조금 더 굴려서 키워 오세요' }, look: { text: '⛄ 받침 앞으로 가서 같이 꾸며요' } }[k]; };
const snowLink = {
  send: (m) => vill?.send(m), lead: () => vill?.lead() ?? true, village: () => spot?.n || 1, say: (t) => hud.toast(t, 2600),
  ui(u) {
    const b = cover?.querySelector('.hm-snow'); if (!b) return;
    b.classList.toggle('on', !!u); b.classList.toggle('deco', !!u?.deco); if (!u) return;
    const bar = (v, c) => `<i class="hms-bar ${c}"><s style="width:${v}%"></s></i>`;
    b.innerHTML = u.deco
      ? `<b>${noIcon('⛄ 다 같이 꾸미기')}</b>${DECO.map(([t, L], i) => `<div><span>${t}</span>${L.map((e, v) => `<button type="button" data-emoji data-i="${i}" data-v="${v}"${u.deco[i] === v ? ' class="sel"' : ''}>${e}</button>`).join('')}</div>`).join('')}<button type="button" class="hms-fin" data-a="fin"${u.ready ? '' : ' disabled'}>${u.ready ? noIcon('⛄ 완성!') : '네 가지를 다 골라 주세요'}</button>`
      : `${u.roll === undefined ? '' : `<div><span>내 눈덩이</span>${bar(u.roll, 'my')}<em>${u.roll}%</em><button type="button" data-a="drop" title="내려놓기">✕</button></div>`}<div><span>눈사람</span>${bar(u.team, '')}<em>${u.team}%</em></div>${u.roll === undefined ? '' : `<p>${u.both ? noIcon('👫 ') + '같이 굴려서 1.5배 빨리 커져요!' : u.roll >= 100 ? '다 컸어요! 받침으로 가져가세요' : '눈밭을 걸으면 커져요 · 다 되면 받침으로'}</p>`}`;
  },
};
// 🔔 마을의 이웃 집 문 앞 (village.md 18장) → { text, go(없으면 안내만) }
let layNow = [];
function doorInfo(lot) {
  const h = layNow.find((q) => q.lot === lot); if (!h) return null;
  if (h.npc) return { text: `${h.nick}의 집에 들어가기`, go: () => visitNeighbor(h.npc, lot) }; // 🏠
  if (account.loggedIn && h.nick === myNick()) return { text: '🏠 내 집에 들어가기', go: goMyHome };
  const p = [...(plazaApi.people?.().values() || [])].find((q) => !q.guest && q.nick === h.nick), n = esc(h.nick);
  if (!p?.hc) return { text: `🌙 ${n}님은 지금 집에 없어요` };
  const inv = invOk(p.id);
  if (p.hdr === 3 && !inv) return { text: `🔒 ${n}님 집은 문이 잠겨 있어요` };
  return { text: p.hdr === 2 && !inv ? `🔔 ${n}님 집 문 두드리기` : `🚪 ${n}님 집에 놀러 가기`, go: () => visitFriend(p) };
}
// 🏠 이사 온 단골 집에 처음 다가가면 불이 켜짐
function meetNeighbor() {
  const p = view?.isOut() && view.myPos(); if (!p) return;
  for (const h of layNow) { if (!h.npc || h.on) continue; const q = view.frontAt(h.lot); if (!q || Math.hypot(q[0] - p.x, q[1] - p.z) > 15) continue; note('lit', h.npc); note('told', h.npc); playUI('rare'); hud.toast(`${h.nick}의 집에 불이 켜졌어요`, 3200); layNow = villageHomes(); view.setHomes(layNow); return; }
}
setInterval(() => { if (inHome && !moving && !swapping && !document.hidden) meetNeighbor(); }, 700);
// 🏠 이사 온 단골 집에 들어감 → 나오면 그 집 문 앞으로 (마을 부동산의 모델 하우스와 같은 길)
async function visitNeighbor(id, lot) {
  const plan = HOUSE_PLANS.find((q) => q.id === HOMES[id]?.plan), at = view?.frontAt(lot); if (!plan || !at || !outNow() || knocking || guestStay()) return;
  const n = spot?.n || 1;
  await leaveHere(`${NPC[id].name}의 집으로 가는 중…`);
  strollHome(id); villBack = { n, npc: id, lot, at: [...at] }; // 산책 중이었으면 먼저 돌아와 있음
  await go(plan, 'model');
}
// 🥖 광장 빵집 안으로 (김제빵의 부탁을 다 끝낸 사람, props/clockBakery.js) → 나오면 front([x, z]) 자리
async function enterBakery(front) {
  if (inHome || moving || trip) return; const why = busyWhy(); if (why) { hud.toast(why, 2200); return; }
  const H = HOMES.baker; villBack = { npc: 'baker', plaza: front }; note('told', 'baker'); await go({ ...HOUSE_PLANS.find((q) => q.id === H.plan), build: H.build }, 'model');
}
function refreshVillage() { askNpc(); layNow = villageHomes(); view?.setHomes(layNow); if (nearK?.startsWith('d:')) setNear(nearK); }
const nameText = () => { const plan = HOUSE_PLANS.find((p) => p.id === modelId); return villBack?.npc ? homeName(villBack.npc) : mode === 'visit' ? `🏠 ${vis?.home?.nick || '친구'}님의 집` : plan ? `${mode === 'model' ? '🏡 모델 하우스' : '🏠'} ${plan.name} · ${SIZE_NAME[plan.size]}` : ''; };
const VO = { 1: '🏘️ 겨울 마을 산책 중', 2: '🛋️ 마을 가구점 구경 중' };
let placeNow = '', vill = null; // vill = 🏘️ 마을 채널 (바깥에 나와 있는 동안만, village.md 17장)
const setPlace = (pl = placeNow) => { const ice = pl?.startsWith('⛸️'), was = placeNow?.startsWith('⛸️'); placeNow = pl; if (cover && ice !== was) setHelp(); cover?.classList.toggle('on-ice', !!ice); if (cover) cover.querySelector('.hm-name').textContent = pl ? `🏘️ ${spot?.n > 1 ? `${spot.n}번째 마을` : '겨울 마을'} · ${pl}` : nameText(); };
// 👥 마을에서 접속한 사람 보기 (village.md 17장): 왼쪽 위 [👥 마을 N명 · 전체 M명] → 이 마을 사람(🚶 가기) + 다른 곳에 있는 사람(🚪 놀러 가기 등)
//  [가기] (12/28 사용자): 집에 있는 사람 = 그 집 문 앞까지만(들어가지 않음) · 광장에 있는 사람 = 광장으로 나가서 그 사람 앞까지
let whoHtml = '';
const lotOf = (p) => { const q = plazaApi.people?.().get(p.id); return q?.hm === 1 && !q.guest ? layNow.find((h) => h.nick === q.nick)?.lot : null; };
const awayBtn = (p) => (lotOf(p) ? '집 앞으로 가기' : p.plaza ? '가기' : p.btn);
async function goAway(p) { // → 못 가면 까닭
  const lot = lotOf(p); if (lot) return view?.toFront(lot);
  if (p.ad === 'home') { p.go?.(); return ''; } // 다른 마을의 집: 문 규칙대로 (놀러 가기·두드리기)
  if (!p.plaza && !p.go) return '';
  if (!inHome || moving) return '잠시 뒤 다시 눌러 주세요';
  await leave(true); if (inHome || moving) return '';
  if (!p.plaza) p.go(); else if (!plazaApi.goPerson?.(p.id)) return `${p.nick}님이 다른 곳으로 갔어요`;
  return '';
}
function whoNow() {
  const here = [...(vill?.people || [])].sort((a, b) => a.nick.localeCompare(b.nick, 'ko')), ids = new Set(here.map((p) => p.id));
  return { here, away: (plazaApi.who?.() || []).filter((p) => !ids.has(p.id)) };
}
function renderWho() {
  if (!cover || !vill) return;
  const { here, away } = whoNow(), shop = !!view?.inStore(), b = cover.querySelector('.hm-count'), t = `👥 ${shop ? '가구점' : '마을'} ${here.length + 1}명${away.length ? `<span class="all"> · 전체 ${here.length + 1 + away.length}명</span>` : ''}`;
  if (b.dataset.t !== t) b.innerHTML = b.dataset.t = t; // 글자끼리 비교하면 안 됨 (이모지가 그림으로 바뀌어 있음)
  if (!cover.classList.contains('who-on')) return;
  const nbs = layNow.filter((h) => h.npc); // 🏠
  const ppl = plazaApi.people?.(), hid = (p) => !!(p.hid || ppl?.get(p.id)?.hid);
  const row = (p, sub, btn) => `<div class="hpp-row"><span>${esc(p.nick)}${p.guest ? ' <small>손님</small>' : ''}${sub ? `<br><small>${esc(sub)}</small>` : ''}</span>${btn}</div>`;
  const html = `${QUIET_M ? '<button type="button" class="mw-x" aria-label="닫기"></button>' : ''}<div class="hpp-sec">${shop ? '🛋️ 지금 가구점 안에' : '🏘️ 지금 이 마을에'} ${here.length + 1}명</div>
    <div class="hpp-row"><span>${esc(myNick())} (나)${account.loggedIn ? '' : ' <small>손님</small>'}</span></div>
    ${here.map((p) => (hid(p) ? row(p, '🙈 숨긴 사람', '') : row(p, view?.palPlace(p.id), `<button type="button" data-to="${esc(p.id)}">🚶 가기</button>`))).join('')}
    ${shop ? '' : nbs.map((h) => row({ nick: h.nick }, '이웃이 된 단골', `<button type="button" data-lot="${h.lot}">집 앞으로 가기</button>`)).join('')}
    <div class="hpp-sec">🌏 다른 곳에 ${away.length}명</div>
    ${away.map((p) => row(p, hid(p) ? '🙈 숨긴 사람' : p.where, awayBtn(p) && !hid(p) ? `<button type="button" data-ad="${esc(p.id)}">${esc(awayBtn(p))}</button>` : '')).join('') || '<p class="hpp-empty">아무도 없어요</p>'}`;
  if (html !== whoHtml) cover.querySelector('.hm-who').innerHTML = whoHtml = html;
}
function onWhoClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  playUI('click');
  if (b.dataset.lot) { const no = view?.toFront(b.dataset.lot); if (no) { hud.toast(no, 1800); return; } } else if (b.dataset.to) { const no = view?.toPal(b.dataset.to); if (no) { hud.toast(no, 1800); return; } } else { const p = whoNow().away.find((q) => q.id === b.dataset.ad); if (p) goAway(p).then((no) => { if (no) hud.toast(no, 1800); }); }
  cover.classList.remove('who-on');
}
setInterval(() => { if (inHome && vill && !document.hidden) renderWho(); }, 1000); // 다른 곳 사람이 바뀐 것
function outUI() {
  const on = !!view?.isOut(), st = !!view?.inStore();
  cover.classList.toggle('outside', on || st); cover.classList.toggle('in-store', st);
  cover.classList.toggle('can-out', on || st || (mode !== 'model' && !!view?.canOut()));
  cover.querySelector('.hm-out').textContent = on ? '🏠 집으로' : '🏘️ 마을로 나가기';
  setHelp();
}
const none = () => null, NO_PLAY = { sled: none, snow: none, puck: none, train: none, party: none, npc: none, fight: none, pals: none, skateOther: none, carOther: none, standOther: none, carHit: none, hornOther: none, jumpOther: none }; // 가게 안에는 마을 놀이가 없음
function villOpen() {
  villClose();
  const v = view, shop = !!v?.inStore(), on = shop ? Object.assign(Object.create(v), NO_PLAY) : v; // 🛋️ 가구점 안 = 그 마을 가게 채널 (안 사람끼리만, village.md 30장)
  vill = openVillage({ n: shop ? `${spot?.n || 1}-shop` : spot?.n || 1, speed: shop ? v.storeSpeed() : 0, me: () => myLinkMe(false), view: () => (view === v && (shop ? v.inStore() : v?.isOut()) ? on : null), hidden: (id) => !!plazaApi.people?.().get(id)?.hid, onCount: () => renderWho(), onSay: (p, m) => hearSay(p, m, 'v:' + p.id) });
  if (mode === 'model' || mode === 'walk') plazaApi.chat?.setHost(chatHost()); // 모델 하우스는 집 안에선 채팅이 없지만 마을에선 됨
  plazaApi.sendInfo?.(); // 👥 목록에 '마을 산책 중'
  renderWho();
}
function villClose(quiet = false) {
  if (!vill) return;
  vill.close(); vill = null; cover?.classList.remove('who-on');
  if (quiet) return;
  if (mode === 'model' || mode === 'walk') plazaApi.chat?.setHost(null);
  plazaApi.sendInfo?.();
}
// 🎬 가게 문·우리 집 현관·가구점 계단 (cutscene.md): 기기의 '애니메이션 끄기' 설정은 따르지 않음(12/25 사용자 확정)
const LIGHT = { store: 'warm', in: 'warm', 'store-out': 'snow', out: 'snow', up: 'soft', dn: 'soft' }; // 화면을 덮는 빛 (home.css .hm-fade)
async function swapDoor(way) {
  if (swapping || moving || !view || !inHome || view.deco.editing) return;
  if (way === 'out' && mode === 'model') { exitHere(); return; } // 🏡 구경하는 집은 밖이 없음 → 바로 부동산 (12/25 사용자)
  closePhoto();
  swapping = true;
  const v = view, fade = cover.querySelector('.hm-fade'); let hello = false;
  let why = '', ok = true;
  const lit = (ms, on) => { fade.style.transitionDuration = ms + 'ms'; fade.classList.toggle('on', on); };
  fade.className = 'hm-fade'; fade.style.transitionDuration = '';
  fade.classList.add(LIGHT[way]); cover.classList.add('door-cut');
  why = await v.doorGone(way, { light: (ms) => lit(ms, true) });
  if (why === 'far') { lit(240, true); await wait(260); why = 'done'; } // 문에서 먼 곳에서 단추를 누름
  else if (why === 'skip' || why === 'late') { lit(120, true); await wait(130); }
  if (view === v && !moving) { // moving = ⚡ 연출 도중 빠른 매치가 화면을 가져감
    if (way === 'store') { if (await v.goStore()) { villClose(true); villOpen(); hello = true; } else if (view === v && !moving) { ok = false; hud.toast('가구점을 불러오지 못했어요. 다시 눌러 주세요', 2200); } }
    else if (way === 'up' || way === 'dn') ok = await v.storeFloor(way === 'up' ? 1 : -1);
    else if (way === 'store-out') { if (v.leaveStore()) { villClose(true); villOpen(); } }
    else if (way === 'out') { ok = v.goOut(); if (ok) { sendAway(); villOpen(); } } else { villClose(); v.goIn(); walker?.reset(); }
    outUI();
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); // 처음 나갈 때 그림 준비를 막 뒤에서
  }
  const play = why === 'done' && ok && view === v && !moving, come = play ? v.doorCome(way, {}) : v.doorEnd();
  lit(play ? 340 : 160, false); if (hello && view === v) v.storeHello();
  await come; cover.classList.remove('door-cut');
  swapping = false;
}
const sendAway = () => link?.send({ k: 'away' });
addEventListener('keydown', (e) => {
  if ((e.code === 'KeyE' || e.code === 'Space') && view?.sled()?.on && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) { e.preventDefault(); if (!e.repeat) view.sled().act(); return; } // 🛷 밀기
  if (e.code !== 'KeyE' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || dressT || !nearK || !inHome || moving || shooting()) return;
  if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName) || e.target?.isContentEditable || view?.deco.editing) return;
  if (nearK.startsWith('rn:')) e.preventDefault(); // 💬 누른 e가 방금 열린 대화 칸에 적히지 않게
  useNear();
});
// 💡 침대에 누운 채 F = 방 불
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !inHome || moving || shooting() || !nearK?.startsWith('us:up:lie')) return;
  if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName) || e.target?.isContentEditable) return;
  e.preventDefault(); view?.light().toggle('room');
});
// 💡 내 집 불은 이 브라우저에만 기억 (furniture-use.md 3장). 손님이 보는 집은 늘 켜진 채로 시작
const LIGHT_KEY = 'smash-home-lights';
const readLights = (id) => { try { const s = JSON.parse(localStorage.getItem(LIGHT_KEY)); return s?.h === id ? s : null; } catch { return null; } };
const keepLights = (id, s) => { try { localStorage.setItem(LIGHT_KEY, JSON.stringify({ h: id, r: s.r, o: s.o.slice(-60) })); } catch {} };
const TOUCH = () => matchMedia('(pointer: coarse)').matches;
function setHelp(editing = false) {
  const t = TOUCH();
  cover.querySelector('.hm-help').textContent = editing && QUIET_M
    ? { surf: '방을 고르고 벽지나 바닥을 눌러 보세요', win: '풍경을 누르면 창밖이 바뀌어요', car: '차를 누르면 집 앞 차고에 세워져요' }[tab] || (view?.deco.state().held ? '놓을 곳을 눌러 주세요' : '가구를 골라 주세요. 놓인 가구를 누르면 다시 들어요')
    : editing && tab === 'surf'
    ? '방을 고르고 벽지·바닥을 누르면 바로 바뀌어요 · ✅ 완료로 저장 · 잠긴 것은 가구점에서 살 수 있어요'
    : editing && tab === 'win'
    ? '🌅 풍경을 누르면 창밖이 바로 바뀌어요 · ◀ ▶ 로 구도 돌리기 · 집 안에서 창을 보면 보여요 · ✅ 완료로 저장'
    : editing && tab === 'car'
    ? '🚗 차를 누르면 집 앞 차고에 바로 세워져요 · ✅ 완료로 저장'
    : editing
    ? (t ? '가구 고르기 → 놓을 곳 누르기 → ✔ 놓기 · 놓인 가구를 누르면 다시 들기' : '가구를 골라 놓을 곳을 클릭 · R 돌리기 · 놓인 가구를 클릭하면 다시 들기 · Esc 내려놓기 취소')
    : view?.pals()?.on ? (t ? '🚗 친구가 운전해요 · 끌어서 둘러보기' : '🚗 친구가 운전해요 · 끌어서 둘러보기 · F 내리기')
    : view?.car()?.on ? (t ? '🚗 길을 누르면 알아서 가요 · 끌어서 둘러보기' : '🚗 W 앞으로 · S 멈춤/뒤로 · A D 핸들 · 길을 클릭하면 알아서 감 · ' + (view.car().canJump ? 'B' : 'Space') + ' 빵빵' + (view.car().canBoost ? ' · Shift 부스터' : '') + (view.car().canJump ? ' · Space 점프' : ''))
    : view?.fight()?.on ? (t ? '❄️ 누른 곳으로 던지기 · 꾹 = 세게 · 🚂 다른 기차를 끊어요!' : '❄️ 클릭 = 던지기 · 꾹 = 세게 · WASD 움직이기 · 🚂 다른 기차를 끊어요!')
    : view?.inStore() ? (t ? '끌어서 돌리기 · 누른 곳으로 걷기 · 가구를 누르면 자세히 봐요' : '클릭하거나 WASD로 걷기 · 가구를 클릭하면 자세히 봐요 · 휠 가까이/멀리')
    : view?.isOut() && placeNow?.startsWith('⛸️') ? (t ? '⛸️ 누른 곳으로 미끄러져 가요 · 🏒 퍽을 누르면 달려가 부딪쳐요' : '⛸️ WASD로 밀기 · Space 힘주기 · 🏒 몸으로 부딪쳐 퍽을 골대에! · 🚂 친구 옆에서 E · 🕺 G 춤추기')
    : view?.isOut() && mode === 'walk' ? (t ? '끌어서 돌리기 · 누른 곳으로 걷기 · 이웃 집 문을 누르면 가 봐요 · 🚗 주차장의 차도 타 봐요' : '클릭하거나 WASD로 걷기 · 이웃 집 문을 클릭하면 가 봐요 · 🚗 주차장의 차도 타 봐요')
    : view?.isOut() ? (t ? '끌어서 돌리기 · 누른 곳으로 걷기 · 내 집 문 = 들어가기 · 차고 = 나가기' : '클릭하거나 WASD로 걷기 · 집 문 클릭 = 들어가기 · 차고 클릭 = 나가기')
    : (t ? '끌어서 돌리기 · 두 손가락으로 가까이/멀리 · 누른 곳으로 걷기' : `끌어서 돌리기 · 휠 가까이/멀리 · 클릭하거나 WASD로 걷기 · 현관문을 클릭하면 ${mode === 'model' && !villBack?.npc ? '부동산으로' : villBack?.plaza ? '광장으로' : '마을로'}`);
}

// 👕 서랍장·옷걸이 = 내 옷장 (furniture-use.md 4단계): 광장과 같은 창을 집 위에. 캐릭터 옷만 (탁구·낚시·뽑기·칭호는 광장에서)
let dressT = 0;
async function openCloset() {
  if (dressT || mode !== 'own' || !inHome || moving || shooting() || view?.deco.editing) return;
  const v = view, D = document.body.classList; let S, G, M, was = '', emoAt = 0;
  dressT = -1; D.add('home-dress');
  try { [S, G, M] = await Promise.all([import('../../ui/screen.js'), import('../../ui/state.js'), import('../../ui/dress.js')]); } catch { dressT = 0; D.remove('home-dress'); hud.toast('옷장을 열지 못했어요', 1600); return; }
  if (view !== v || !inHome || moving) { dressT = 0; D.remove('home-dress'); return; }
  M.openDress('closet', 'body'); v.dress(true);
  const esc1 = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); S.closeWindow(); } };
  addEventListener('keydown', esc1, true);
  const wear = (look) => { const k = JSON.stringify(look); if (k !== was) { was = k; v.wear(look); } };
  const end = () => {
    clearInterval(dressT); dressT = 0; removeEventListener('keydown', esc1, true); D.remove('home-dress'); if (view !== v) return;
    const look = withCarry(myEquip()); wear(look); v.dress(false); v.inset(0, 0); link?.relook(look);
  };
  dressT = setInterval(() => {
    if (view !== v || !inHome || moving) { if (S.curScreen === 'dress') S.closeWindow(); end(); return; }
    if (S.curScreen !== 'dress') { end(); return; }
    const r = document.querySelector('#dress .dress-panel').getBoundingClientRect(), low = r.width > innerWidth * 0.8; v.inset(low ? 0 : innerWidth - r.left, low ? innerHeight - r.top : 0); // 창을 피해 내가 가운데
    const p = G.preview; wear(withCarry(p?.look || myEquip()));
    if (p?.emote && p.emote.at !== emoAt) { emoAt = p.emote.at; v.emote('me', p.emote.id, true); }
  }, 90);
}

// 집에서 놓인 가구를 누름 (꾸미기 아닐 때) → true면 걷지 않음
function useFurn(it) {
  if (TANK_CAP[it.f]) { if (mode !== 'own') return false; playUI('click'); openTank(it); return true; }
  if (it.f !== 'bookshelf' || mode !== 'own') return false;
  playUI('click');
  (async () => { dexMod ||= await import('../fishing/dex.js'); if (account.loggedIn) dexMod.useServerDex(fishDex, fishDexImport); dexMod.openDex(); })().catch(() => hud.toast('도감을 열지 못했어요', 1600));
  return true;
}

// ── 🐟 수조 (6-3, 12/18 사용자): 집에서 수조를 누르면 → 수조 속 물고기(🌊 놓아주기) · 가방 물고기(넣기)
const FISH = Object.fromEntries(SPECIES.map((f) => [f.id, f]));
let tankAt = null, tankBusy = false;
async function openTank(it) {
  if (!it.n) { hud.toast('잠깐 뒤 다시 눌러 주세요 (수조 번호를 받는 중)', 1800); return; }
  tankAt = { k: it.f, n: it.n };
  dexMod ||= await import('../fishing/dex.js').catch(() => null);
  cover.classList.add('tanking'); renderTank();
  await Promise.allSettled([account.tankFish ? null : loadTankFish(), fishBagLoad()]);
  if (tankAt) renderTank();
}
function closeTank() { tankAt = null; cover?.classList.remove('tanking'); cover?.querySelector('.hm-tank')?.classList.remove('looking'); }
const fishPic = (id) => { try { return dexMod ? `<img src="${dexMod.modelImage(id, false, 120).src}" alt="">` : ''; } catch { return ''; } };
const fname = (id) => FISH[id]?.name || id;
const tierTag = (id, cm) => { const t = cm != null ? sizeTier(scoreOfCm(id, +cm)) : null; return t ? `<i class="hmt-tg">${t.icon} ${t.label}</i>` : ''; };
const caughtDay = (c) => { const d = c ? new Date(c) : null; return d && Number.isFinite(d.getTime()) ? `${d.getMonth() + 1}/${d.getDate()} 잡음` : ''; };
// 수조 속 물고기의 자랑거리 (명패와 같은 것): 👑 내 최고 · 🏆 이번 주 N위 · 월척/대물/괴물
const brag = (h) => [h.top ? '<i class="hmt-tg">👑 내 최고</i>' : '', h.wk ? `<i class="hmt-tg">🏆 이번 주 ${h.wk}위</i>` : '', h.top ? '' : tierTag(h.f, h.cm)].join('');
// 가방 물고기 한 마리씩: 크기 아는 것(크기 점수 큰 것부터) + 칸마다 크기 모름 묶음
function bagFish() {
  const known = [], unk = [];
  for (const b of account.fishBag || []) {
    if (!(b.n > 0) || !FISH[b.id]) continue;
    const one = Array.isArray(b.one) ? b.one : [];
    for (const o of one) known.push({ f: b.id, q: b.q, i: o.i, cm: +o.cm, at: o.at, s: scoreOfCm(b.id, +o.cm) });
    if (b.n > one.length) unk.push({ f: b.id, q: b.q, n: b.n - one.length });
  }
  return { known: known.sort((a, b) => b.s - a.s || b.cm - a.cm), unk };
}
function renderTank() {
  if (!tankAt || !cover) return;
  const { k, n } = tankAt, max = TANK_CAP[k], inT = tankOf(k, n), full = inT.length >= max;
  cover.querySelector('.hmt-title').textContent = `${k === 'tankBig' ? '🐠 큰 수조' : '🐟 작은 수조'} · ${inT.length}/${max}마리`;
  cover.querySelector('.hmt-in').innerHTML = inT.length
    ? inT.map((h) => `<div class="hmt-row g-${FISH[h.f]?.grade || 'common'}">${fishPic(h.f)}<span><b>${fname(h.f)}</b> <small>${stars(h.q)}</small><br><b class="hmt-cm">${h.cm != null ? `📏 ${cmText(h.cm)}` : '❔ 크기 모름'}</b>${brag(h)}</span>${h.cm != null ? `<button type="button" class="hmd-btn hmt-look-b" data-look="${h.id}">🔍 자세히</button>` : ''}<button type="button" class="hmd-btn hmt-free" data-free="${h.id}">🌊 놓아주기</button></div>`).join('')
    : '<p class="hmt-empty">아직 비어 있어요 · 아래 가방에서 넣어 보세요</p>';
  const { known, unk } = bagFish(), off = full ? ' off' : '';
  cover.querySelector('.hmt-bag').innerHTML = account.fishBag == null ? '<p class="hmt-empty">가방을 불러오는 중…</p>'
    : known.length || unk.length
    ? known.map((o) => `<div class="hmt-row g-${FISH[o.f].grade}">${fishPic(o.f)}<span><b>${fname(o.f)}</b> <small>${stars(o.q)}</small><br><b class="hmt-cm">📏 ${cmText(o.cm)}</b>${tierTag(o.f, o.cm)}<em>${caughtDay(o.at)}</em></span><button type="button" class="hmd-btn hmt-put${off}" data-put="o:${o.i}">넣기</button></div>`).join('')
      + unk.map((u) => `<div class="hmt-row g-${FISH[u.f].grade} unk">${fishPic(u.f)}<span><b>${fname(u.f)}</b> <small>${stars(u.q)}</small> <em>×${u.n}</em><br><b class="hmt-cm">❔ 크기 모름</b><em>예전에 잡은 물고기</em></span><button type="button" class="hmd-btn hmt-put${off}" data-put="u:${u.f}|${u.q}">넣기</button></div>`).join('')
    : '<p class="hmt-empty">🎒 가방에 물고기가 없어요 · 선착장에서 낚시해 보세요</p>';
}
// 🔍 자세히 보기: 크게 + 내 캐릭터 키(1.35m)와 나란히 · 자
const ME_CM = 135;
const PERSON = '<svg viewBox="0 0 45 135" preserveAspectRatio="none"><circle cx="22.5" cy="13" r="12"/><path d="M8 32 Q22.5 24 37 32 L40 78 Q38 82 34 80 L33 60 L33 130 Q33 135 28 135 L25 135 L23.5 92 L21.5 92 L20 135 L17 135 Q12 135 12 130 L12 60 L11 80 Q7 82 5 78 Z"/></svg>';
async function openLook(id) {
  const h = (account.tankFish || []).find((x) => x.id === id);
  if (!h || h.cm == null) return;
  dexMod ||= await import('../fishing/dex.js').catch(() => null);
  const box = cover.querySelector('.hm-tank');
  box.classList.add('looking');
  const el = cover.querySelector('.hmt-look'), cm = +h.cm;
  let side = null; try { side = dexMod?.sideImage(h.f); } catch { /* 그림 없이 */ }
  const fr = side?.frac || 0.9, hr = side?.hr || 0.4, fh = cm * hr;
  const W = Math.max(260, el.parentElement.clientWidth - 30), H = 230, gap = 22;
  const ppc = Math.min((W - 24) / (45 + gap + cm), (H - 46) / (Math.max(ME_CM, fh + 20) + 8));
  const floor = H - 22, pW = 45 * ppc, fx = 12 + pW + gap * ppc, fL = cm * ppc;
  const iw = fL / fr, cy = floor - Math.max(fh / 2 + 14, 62) * ppc;
  const tick = cm > 400 ? 100 : cm > 120 ? 50 : 10, r = cm / ME_CM;
  const rTxt = r >= 1 ? `내 키의 <b>${r >= 10 ? Math.round(r) : r.toFixed(1)}배!</b>` : `내 키(1.35m)의 ${r.toFixed(1)}배`;
  const tags = [h.top ? '👑 내 최고 기록' : '', h.wk ? `🏆 이번 주 월척 ${h.wk}위` : '', (sizeTier(scoreOfCm(h.f, cm)) || {}).label ? `${sizeTier(scoreOfCm(h.f, cm)).icon} ${sizeTier(scoreOfCm(h.f, cm)).label}` : '', caughtDay(h.c)].filter(Boolean).join(' · ');
  el.innerHTML = `<div class="hmt-top"><b>${fname(h.f)} <small>${stars(h.q)}</small></b><button type="button" class="hmd-btn hml-back">← 수조로</button></div>
    <div class="hml-stage" style="height:${H}px"><div class="hml-floor" style="top:${floor}px"></div>
      <div class="hml-me" style="left:12px;bottom:${H - floor}px;width:${pW}px;height:${ME_CM * ppc}px">${PERSON}<span>나 1.35m</span></div>
      ${side ? `<img class="hml-fish" src="${side.src}" alt="" style="left:${fx - (iw - fL) / 2}px;top:${cy - iw / 4}px;width:${iw}px;height:${iw / 2}px">` : `<div class="hml-fish" style="left:${fx}px;top:${cy - 10}px">${FISH[h.f]?.emoji || '🐟'}</div>`}
      <div class="hml-rule" style="left:${fx}px;top:${cy + (fh / 2) * ppc + 8}px;width:${fL}px;background-size:${tick * ppc}px 100%"><span>${cmText(cm)}</span></div>
    </div>
    <p class="hml-big">📏 ${cmText(cm)} · ${rTxt}</p><p class="hml-tags">${tags}</p>`;
}
async function tankDo(op, arg, btn) {
  if (!tankAt || tankBusy) return;
  const { k, n } = tankAt;
  if (op === 'put' && tankOf(k, n).length >= TANK_CAP[k]) { hud.toast(`🐟 이 수조는 ${TANK_CAP[k]}마리까지예요 · 먼저 놓아주세요`, 2000); return; }
  if (op === 'free' && !btn.classList.contains('sure')) { playUI('click'); btn.classList.add('sure'); btn.textContent = '정말 놓아줄까요?'; return; }
  tankBusy = true; playUI('click');
  // put: 'o:번호' = 가방 속 그 물고기(cm 함께) · 'u:종류|별' = 그 칸의 크기 모름 1마리
  let id = null, call;
  if (op === 'free') call = tankFree(+arg);
  else if (arg.startsWith('o:')) { const i = +arg.slice(2); id = bagFish().known.find((o) => o.i === i)?.f; call = tankPut(k, n, null, null, i); }
  else { const [f, q] = arg.slice(2).split('|'); id = f; call = tankPut(k, n, f, +q); }
  const r = await call.catch(() => ({ status: 'err' }));
  tankBusy = false;
  if (r.status === 'ok') { view?.deco.redraw(k); hud.toast(op === 'put' ? `🐟 ${FISH[id]?.name || ''}을(를) 수조에 넣었어요` : '🌊 바다로 놓아주었어요', 1600); }
  else hud.toast({ full: `🐟 이 수조는 ${r.max}마리까지예요`, no_fish: '🎒 가방에 그 물고기가 없어요', no_tank: '✏️ 꾸미기를 저장한 뒤 다시 눌러 주세요', guest: '🔒 로그인이 필요해요' }[r.status] || '잠깐 연결이 안 돼요 · 다시 눌러 주세요', 2200);
  renderTank();
}

// ── 🏓 탁구채 벽걸이 고르기 (6-1, 12/18 사용자 '내가 고르기') · 🐋 폴라로이드 사진 고르기 (6-5, 같은 창)
//  들고 있을 때 [🏓 탁구채 고르기] / [🐋 사진 고르기] → 누른 순서대로 · [✨ 저절로] = 고르지 않음(등급 높은 순 · 큰 대어 순)
let pick = [];
const PICKS = new Set(['paddleRack', ...Object.keys(PHOTO_CAP)]);
const pickCap = () => PHOTO_CAP[view?.deco.state().held] || 3;
const isPhotoPick = () => !!PHOTO_CAP[view?.deco.state().held];
async function openPick() {
  const s = view?.deco.state();
  if (!s || !PICKS.has(s.held)) return;
  await showReady([s.held]); // 꾸미기를 열자마자 눌렀으면 아직 못 받았을 수 있음
  if (view?.deco.state().held !== s.held) return;
  if (isPhotoPick()) {
    const mod = await loadPhotoMod();
    pick = (s.heldP || mod.sortPhotos(account.bfPhotos || []).slice(0, pickCap()).map((r) => r.v)).filter(Boolean);
  } else pick = (s.heldP || autoPaddles(ownedPaddles())).filter(Boolean);
  cover.classList.add('picking'); renderPick();
}
function closePick() { cover?.classList.remove('picking'); }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderPick() {
  const photo = isPhotoPick(), cap = pickCap();
  cover.querySelector('.hmp-head').innerHTML = photo
    ? `🐋 ${cap === 1 ? '액자에 걸 귀항 사진' : '보드에 꽂을 귀항 사진'} <small>${cap === 1 ? '한 장 고르기' : `누른 순서대로 · ${cap}장까지`}</small>`
    : '🏓 벽걸이에 걸 탁구채 <small>누른 순서대로 왼쪽부터 · 3개까지</small>';
  cover.querySelector('.hmp-auto').textContent = photo ? '✨ 큰 대어 순' : '✨ 등급 높은 순';
  cover.querySelector('.hm-pick').classList.toggle('photo', photo);
  if (photo) {
    const rows = photoMod ? photoMod.sortPhotos(account.bfPhotos || []) : [], byV = new Map(rows.map((r) => [r.v, r]));
    const card = (r, i) => { const c = photoMod.photoCaption(r), img = photoImg.get(r.v); return `${img ? `<img src="${img.toDataURL('image/jpeg', 0.8)}" alt="">` : '<span class="hmp-ph">📸</span>'}<em>${esc(c.cap)}</em><small>${esc(c.sub)}</small>${i >= 0 ? `<i>${i + 1}</i>` : ''}`; };
    cover.querySelector('.hmp-sel').innerHTML = Array.from({ length: cap }, (_, i) => { const r = byV.get(pick[i]); return `<span class="hmp-slot">${r ? card(r, -1) : '<em>빈 칸</em>'}</span>`; }).join('');
    cover.querySelector('.hmp-list').innerHTML = rows.length
      ? rows.map((r) => { const i = pick.indexOf(r.v); return `<button type="button" class="hmp-it hmp-photo${i >= 0 ? ' on' : ''}" data-p="${r.v}">${card(r, i)}</button>`; }).join('')
      : '<p class="hmd-empty">🐋 아직 귀항 사진이 없어요 · 선착장에서 친구와 대어잡이를 하고 들고 돌아오면 생겨요</p>';
    wantPhotos(rows.filter((r) => !photoImg.has(r.v)).slice(0, 12)); // 목록 그림 (앞 12장만 먼저)
    return;
  }
  const all = [...new Set(['paddle_red', ...ownedPaddles()])].map((id) => ITEM[id]).filter(Boolean);
  cover.querySelector('.hmp-sel').innerHTML = [0, 1, 2].map((i) => { const it = ITEM[pick[i]]; return `<span class="hmp-slot">${it ? `${swatch(it)}<em>${it.name}</em>` : '<em>빈 칸</em>'}</span>`; }).join('');
  cover.querySelector('.hmp-list').innerHTML = all.map((it) => { const i = pick.indexOf(it.id); return `<button type="button" class="hmp-it g-${it.grade}${i >= 0 ? ' on' : ''}" data-p="${it.id}" title="${it.name}">${swatch(it)}${i >= 0 ? `<i>${i + 1}</i>` : ''}</button>`; }).join('');
}

// ── ✏️ 꾸미기 (3단계 ③): 가진 가구 목록 → 들기 → 격자에 놓기/돌리기/넣기 → [✅ 완료] = 서버에 한 번 저장
let saving = false;
const SHOW_IDS = ['paddleRack', 'trophyCase', 'bookshelf', 'tank', 'tankBig', 'photoFrame', 'photoBoard'];
async function startEdit() {
  if (!view || mode !== 'own' || view.deco.editing) return;
  if (!account.furn) {
    const r = await loadFurn().catch(() => ({ status: 'err' }));
    if (r.status !== 'ok') { hud.toast('잠깐 연결이 안 돼요. 다시 눌러 주세요', 2200); return; }
    if (!view) return;
  }
  closeTank();
  decoSaved = normDeco(account.home?.deco); decoCur = normDeco(decoSaved); room = view.zoneHere();
  carSaved = carCur = account.home?.car || 'roadster';
  winSaved = { id: account.home?.win || null, deg: account.home?.wyaw || 0 }; winCur = { ...winSaved };
  const own = account.furn?.furn || {}, v = view, old = new Set(v.deco.items);
  tab = 'furn'; heldWas = null; cat = (FURN_CATS.find((c) => c.ids.some((id) => own[id] > 0)) || FURN_CATS[0]).k; // 가진 가구가 있는 첫 분류부터
  v.deco.start();
  setTab('furn');
  showReady(SHOW_IDS).then(() => { if (view === v && v.deco.editing) v.deco.refresh(SHOW_IDS, old); }).catch(() => {}); // 🏆 전시 기록은 창을 먼저 띄우고 받음 (기다리느라 늦게 뜨던 것)
  if (!Object.entries(own).some(([k, n]) => n > 0 && !/^[wf]_/.test(k))) hud.toast('🛋️ 아직 가진 가구가 없어요 · 가구점에서 살 수 있어요', 2800);
}
// ── 🎨 벽지·바닥 탭 (3단계 ④-3): 방 고르기 → 가진 벽지·바닥 누르면 바로 바뀜 → [✅ 완료] 때 배치와 같이 저장(SQL 135)
let tab = 'furn', cat = 'base', heldWas = null, room = 0, decoSaved = [], decoCur = [];
const normDeco = (d) => (view?.zones() || []).map((_, i) => { const e = d?.[i] || {}; const o = {}; if (e.w) o.w = e.w; if (e.f) o.f = e.f; return o; });
const decoDirty = () => JSON.stringify(decoCur) !== JSON.stringify(decoSaved);
// 가구는 가구점과 같은 분류(furnCats.js)로 나눠 보여 줌: t = 'furn'이면 c = 분류
function setTab(t, c) {
  tab = t;
  if (c && c !== cat) { cat = c; cover.querySelector('.hmd-list').scrollLeft = 0; }
  if (t === 'surf' && view?.deco.state().held) view.deco.cancel(); // 들고 있던 가구는 내려놓기 취소
  if ((t === 'car' || t === 'win') && view?.deco.state().held) view.deco.cancel();
  cover.querySelector('.hm-deco').classList.toggle('win', t === 'win');
  cover.querySelector('.hm-deco').classList.toggle('surf', t === 'surf');
  cover.querySelector('.hm-deco').classList.toggle('car', t === 'car');
  view?.lookGarage(t === 'car'); // 🚗 카메라가 차고 앞으로
  for (const b of cover.querySelectorAll('.hmd-tab')) b.classList.toggle('on', b.dataset.tab === t && (t !== 'furn' || b.dataset.cat === cat));
  cover.querySelector('.hmd-tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // 휴대폰: 탭 줄이 옆으로 밀림
  setHelp(!!view?.deco.editing);
  if (t === 'surf') renderSurf();
  if (t === 'win') { renderWins(); if (!account.shop) loadShop().then(() => { if (tab === 'win') renderWins(); }).catch(() => {}); }
  if (t === 'car') { renderCars(); if (!account.cmSave) commuteMe().then(() => { if (tab === 'car') renderCars(); }).catch(() => {}); }
  if (view) renderDeco(view.deco.state());
}
// ── 🚗 집 앞 차고 탭 (6-4 ②): 09시에서 가진 차를 누르면 바로 바뀜 → [✅ 완료] 때 저장(SQL 139)
let carSaved = 'roadster', carCur = 'roadster';
const ownedCars = () => new Set(['roadster', ...(account.cmSave?.cars || [])]);
function renderCars() {
  const own = ownedCars();
  cover.querySelector('.hmd-cars').innerHTML = HOME_CARS.map((c) => `<button type="button" class="hmd-sw hmd-carsw${carCur === c.id ? ' on' : ''}${own.has(c.id) ? '' : ' lock'}" data-car="${c.id}"><i style="background:#${c.color.toString(16).padStart(6, '0')}">${c.id === 'sleigh' ? '🛷' : '🚗'}</i><span>${c.name}</span></button>`).join('');
}
function pickCar(id) {
  if (!view || saving || id === carCur) return;
  if (!ownedCars().has(id)) { hud.toast(account.cmSave ? '🔒 09시 차고 뽑기에서 얻을 수 있어요' : '잠깐만요 · 가진 차를 불러오는 중이에요', 2000); return; }
  playUI('click');
  carCur = id; view.setCar(id); renderCars(); renderDeco(view.deco.state());
}
// ── 🌅 창밖 탭 (8단계 마법 창, SQL 149): 가진 바깥 경기장을 누르면 바로 바뀜 · 구도 15°씩 → [✅ 완료] 때 저장
const WINS = [['commute', '출근길'], ['evening', '퇴근길'], ['picnic', '소풍길'], ['beach', '해변'], ['snow', '눈 오는 밤']];
const ARENA_IMG = (import.meta.env?.BASE_URL || '/') + 'arenas/';
let winSaved = { id: null, deg: 0 }, winCur = { id: null, deg: 0 };
const winDirty = () => winCur.id !== winSaved.id || (winCur.id && winCur.deg !== winSaved.deg);
const ownsWin = (id) => !!account.shop?.owned?.has('bg_' + id);
function renderWins() {
  cover.querySelector('.hmd-wins').innerHTML = `<button type="button" class="hmd-sw hmd-winsw${!winCur.id ? ' on' : ''}" data-win=""><i class="vil">🏘️</i><span>마을 그대로</span></button>`
    + WINS.map(([id, nm]) => `<button type="button" class="hmd-sw hmd-winsw${winCur.id === id ? ' on' : ''}${ownsWin(id) ? '' : ' lock'}" data-win="${id}"><i style="background-image:url(${ARENA_IMG}${id}.jpg)"></i><span>${nm}</span></button>`).join('');
  cover.querySelector('.hmd-deg').textContent = `${winCur.deg}°`;
  cover.querySelector('.hmd-turn').classList.toggle('off', !winCur.id);
}
function pickWin(id) {
  id = id || null;
  if (!view || saving || id === winCur.id) return;
  if (id && !ownsWin(id)) { hud.toast(account.shop ? '🔒 상점 🏓 탁구 뽑기에서 얻을 수 있는 배경이에요' : '잠깐만요 · 가진 배경을 불러오는 중이에요', 2000); return; }
  playUI('click');
  winCur = { id, deg: winCur.deg }; view.setWin(id, winCur.deg); renderWins(); renderDeco(view.deco.state());
}
function turnWin(d) {
  if (!view || saving || !winCur.id) return;
  playUI('click');
  winCur.deg = (winCur.deg + d * 15 + 360) % 360; view.setWin(winCur.id, winCur.deg); renderWins(); renderDeco(view.deco.state());
}
function renderSurf() {
  if (!view) return;
  const names = view.zones(), own = account.furn?.furn || {};
  room = Math.min(room, names.length - 1);
  cover.querySelector('.hmd-rooms').innerHTML = names.length > 1 ? names.map((n, i) => `<button type="button" class="hmd-room${i === room ? ' on' : ''}" data-room="${i}">${n}</button>`).join('') : `<span>🏠 ${names[0] || '방'} 전체</span>`;
  const cur = decoCur[room] || {};
  for (const [k, list] of [['w', WALLPAPERS], ['f', FLOORS]]) {
    cover.querySelector(`.hmd-sws[data-k="${k}"]`).innerHTML = `<button type="button" class="hmd-sw${!cur[k] ? ' on' : ''}" data-s=""><i class="base"></i><span>처음 모습</span></button>`
      + list.map((d) => `<button type="button" class="hmd-sw${cur[k] === d.id ? ' on' : ''}${own[d.id] > 0 ? '' : ' lock'}" data-s="${d.id}">${furnThumb(d.id) ? `<i class="pic" style="background-image:url(${furnThumb(d.id)})"></i>` : `<i style="background:${surfSwatch(d.id)}"></i>`}<span>${d.name}</span></button>`).join('');
  }
}
function pickSurf(k, id) {
  if (!view || saving) return;
  if (id && !(account.furn?.furn?.[id] > 0)) { hud.toast(`🔒 가구점에서 살 수 있어요 (🪙 ${SURF_PRICE.toLocaleString('ko-KR')})`, 2000); return; }
  playUI('click');
  const e = { ...(decoCur[room] || {}) };
  if (id) e[k] = id; else delete e[k];
  decoCur[room] = e;
  view.setDeco(decoCur);
  renderSurf();
  renderDeco(view.deco.state());
}
let listKey = '';
function renderDeco(s) {
  if (!cover) return;
  cover.classList.toggle('editing', s.editing);
  setHelp(s.editing);
  if (!s.editing) { listKey = ''; closePick(); return; }
  if (!PICKS.has(s.held)) closePick();
  const own = account.furn?.furn || {}, placed = s.count, total = Object.values(placed).reduce((a, b) => a + b, 0);
  cover.querySelector('.hmd-n').textContent = `놓은 가구 ${total}/${FURN_MAX}`;
  cover.querySelector('.hmd-done').textContent = saving ? '💾 저장 중…' : s.dirty || decoDirty() || carCur !== carSaved || winDirty() ? '✅ 완료(저장)' : '✅ 완료';
  const took = s.held && s.held !== heldWas; heldWas = s.held;
  if (took && (tab !== 'furn' || cat !== furnCatOf(s.held))) { setTab('furn', furnCatOf(s.held)); return; } // 놓인 가구를 눌러 들면 그 가구 분류로 (들고 다른 분류를 구경하는 건 그대로)
  const heldRow = cover.querySelector('.hmd-held');
  heldRow.classList.toggle('on', !!s.held);
  if (s.held) {
    const d = FURNITURE.find((f) => f.id === s.held);
    cover.querySelector('.hmd-hname').textContent = `${d.icon} ${d.name} ${s.ok ? '' : '· 🚫 여기엔 못 놓아요'}`;
    heldRow.classList.toggle('bad', !s.ok);
    cover.querySelector('.hmd-rot').disabled = !!d.wall;
    cover.querySelector('.hmd-pick').style.display = PICKS.has(s.held) ? '' : 'none';
    cover.querySelector('.hmd-pick').textContent = PHOTO_CAP[s.held] ? '🐋 사진 고르기' : '🏓 탁구채 고르기';
  }
  const key = JSON.stringify([cat, s.held, placed, own]);
  if (key === listKey) return; // 마우스를 움직일 때마다 다시 그리지 않게
  listKey = key;
  const any = FURNITURE.some((f) => own[f.id] > 0), C = FURN_CATS.find((c) => c.k === cat), list = FURNITURE.filter((f) => own[f.id] > 0 && C.ids.includes(f.id));
  for (const b of cover.querySelectorAll('.hmd-tab[data-cat]')) b.classList.toggle('none', !FURN_CATS.find((c) => c.k === b.dataset.cat).ids.some((id) => own[id] > 0)); // 가진 게 없는 분류는 흐리게
  cover.querySelector('.hmd-list').innerHTML = list.length
    ? list.map((f) => {
      const left = own[f.id] - (placed[f.id] || 0), full = total >= FURN_MAX && s.held !== f.id;
      const why = left <= 0 ? '모두 놓았어요 · 가구점에서 더 살 수 있어요' : full ? `한 집에 ${FURN_MAX}개까지 놓을 수 있어요` : '';
      return `<button type="button" class="hmd-card${s.held === f.id ? ' held' : ''}${why ? ' off' : ''}" data-f="${f.id}" data-why="${why}">${furnThumb(f.id) ? `<u><img src="${furnThumb(f.id)}" alt=""></u>` : `<i>${f.icon}</i>`}<span>${f.name}</span><em>×${Math.max(0, left)}</em></button>`;
    }).join('')
    : `<p class="hmd-empty">🛋️ ${any ? '이 분류엔 가진 가구가' : '가진 가구가'} 없어요 · 가구점에서 살 수 있어요</p>`;
}
async function finishEdit() {
  if (!view?.deco.editing || saving) return;
  const deco = view.deco;
  if (deco.state().held) deco.cancel();
  const lDirty = deco.state().dirty, dDirty = decoDirty(), cDirty = carCur !== carSaved, wDirty = winDirty();
  if (!lDirty && !dDirty && !cDirty && !wDirty) { endEdit(false); hud.toast('✏️ 꾸미기를 마쳤어요', 1400); return; }
  saving = true; renderDeco(deco.state());
  let r = lDirty ? await saveHomeLayout(deco.layout()).catch(() => ({ status: 'err' })) : { status: 'ok' };
  if (r.status === 'ok' && dDirty) {
    const want = decoCur.map((e) => ({ ...e }));
    r = await saveHomeDeco(want).catch(() => ({ status: 'err' }));
    if (r.status === 'ok') decoSaved = normDeco(r.deco);
  }
  if (r.status === 'ok' && cDirty) {
    r = await saveHomeCar(carCur).catch(() => ({ status: 'err' }));
    if (r.status === 'ok') carSaved = r.car;
    else if (r.status === 'not_owned') r = { status: 'car_not_owned' };
  }
  if (r.status === 'ok' && wDirty) {
    r = await saveHomeWin(winCur.id, winCur.id ? winCur.deg : 0).catch(() => ({ status: 'err' }));
    if (r.status === 'ok') winSaved = { id: r.win || null, deg: r.wyaw || 0 };
    else if (r.status === 'not_owned') r = { status: 'win_not_owned' };
  }
  saving = false;
  if (!view || view.deco !== deco) return;
  if (r.status === 'ok') { endEdit(false); hud.toast('💾 꾸민 집을 저장했어요', 1800); sendHome(); snapHome(); return; }
  renderDeco(deco.state());
  const why = r.status === 'not_owned' && /^paddle_/.test(r.f || '') ? '🏓 안 가진 탁구채가 벽걸이에 걸려 있어요 · 다시 골라 주세요' : r.status === 'not_owned' && r.id ? '🔒 아직 안 가진 벽지·바닥이에요 · 가구점에서 살 수 있어요' : { not_owned: '가진 가구보다 많이 놓였어요 · 가구점 창을 다시 열어 확인해 주세요', too_many: `한 집에 ${FURN_MAX}개까지 놓을 수 있어요`, no_house: '집이 없어요 · 부동산에서 살 수 있어요', guest: '🔒 로그인이 필요해요', car_not_owned: '🚗 09시에서 아직 안 가진 차예요 · 다른 차를 골라 주세요', win_not_owned: '🌅 아직 안 가진 배경이에요 · 다른 창밖을 골라 주세요' }[r.status];
  hud.toast(why || '저장하지 못했어요 · 잠깐 뒤 다시 눌러 주세요', 2600);
}
function cancelEdit() {
  if (!view?.deco.editing || saving) return;
  const dirty = view.deco.state().dirty || decoDirty() || carCur !== carSaved || winDirty();
  endEdit(true);
  if (carCur !== carSaved) { carCur = carSaved; view.setCar(carSaved); } // 🚗 들어올 때 차로
  if (winDirty()) { winCur = { ...winSaved }; view.setWin(winSaved.id, winSaved.deg); } // 🌅 들어올 때 창밖으로
  if (decoDirty()) { decoCur = normDeco(decoSaved); view.setDeco(decoSaved); } // 🎨 들어올 때 모습으로
  if (dirty) hud.toast('↩️ 바꾼 것을 되돌렸어요', 1600);
}
function endEdit(revert) { view.inset?.(0, 0, true); view.lookGarage(false); cover.querySelector('.hm-deco').classList.remove('car', 'win'); view.deco.stop(revert); }
const setPov = (fp) => { const b = cover?.querySelector('.hm-pov'); if (b) b.textContent = fp ? '👁️ 1인칭' : '👁️ 3인칭'; };

// ── 🚪 친구 놀러 오기 (5단계 5-1): 집 채널 · 같이 걷기 · 감정표현 · 주인이 나가면 손님은 광장으로
const myLinkMe = (own) => ({ id: plazaApi.myId?.() || 'me', nick: myNick(), look: withCarry(myEquip()), title: titleText(myTitle(), myNemesis()), g: !account.loggedIn, own });
//  K = 문 앞에서 이미 붙어 있던 채널을 이어받음 (askIn)
function openLink(code, own, K = null) {
  closeLink();
  people = K?.people || [];
  link = K?.link || openHomeLink(code, myLinkMe(own), { onPeople, onMsg: onHomeMsg });
  // 내 걷기 보내기: 자리를 계속 보내지 않고 '갈 길'만 (homeWalk.js)
  walker = createWalkSender((m) => link?.send(m), HOME_SPEED);
  posTimer = setInterval(sendPos, 80);
}
const sendPos = () => {
  if (!view || !link || !inHome) return;
  if (!people.length || view.isAway()) { walker.reset(); return; } // 혼자거나 마을에 나가 있으면 안 보냄
  walker.tick(view.walkInfo(), view.walkAhead, performance.now());
};
// 새로 온 사람에게 지금 내 모습: 선 자리 → 앉은 자리 (마을에 나가 있으면 '없음')
function tellHere() {
  if (view?.isAway()) { sendAway(); return; }
  walker?.reset(); sendPos();
  const q = view?.furn().wire(), c = view?.play().wire(); if (q?.f) link?.send({ k: 'use', ...q }); if (c) link?.send({ k: 'mug', ...c });
}
// 💡 집 불은 주인 화면이 기준: 손님이 켜고 끈 것도 주인이 모아 모두에게 전부 다시 알림 (잇달아 바뀌면 한 번에)
let ltT = 0;
const sendLights = () => { clearTimeout(ltT); ltT = setTimeout(() => { if (link && people.length && mode === 'own' && inHome && view) link.send({ k: 'lts', ...view.light().wire() }); }, 120); };
function closeLink(bye = false) {
  clearInterval(posTimer); posTimer = 0;
  clearTimeout(goneT); goneT = 0;
  if (!link) return;
  const L = link;
  link = null;
  if (bye) { L.send({ k: 'bye' }); setTimeout(() => L.leave(), 400); } else L.leave();
  people = [];
}
let walker = null, hdT = 0;
const sendHome = () => { clearTimeout(hdT); hdT = setTimeout(() => { if (link && mode === 'own' && inHome) { link.send(ownSnapshot()); sendIn(); sendLights(); for (const [id, g] of view?.catGoals() || []) link.send({ k: 'cat', ...packCatGoal(id, g) }); } }, 250); }; // 🐱 고양이 지금 할 일도 // 여럿이 한꺼번에 물어도 한 번
const sendIn = () => { if (link && mode === 'own' && inHome) link.send({ k: 'in', ids: [...admit] }); }; // 들여보낸 손님 명단 (손님 화면은 이 사람들만 그림)
const reply = (to, why) => link?.send({ k: 'no', to, why }); // 못 들어옴: lock · full · ban · busy(다음에)
// 화면에 그릴 사람: 주인 = 들여보낸 손님 · 손님 = 주인 + 들어온 손님 (문 앞에서 기다리는 사람은 안 그림)
const shown = (id) => (mode === 'own' ? admit.has(id) : !!vis && (id === vis.host || vis.ins.has(id)));
function refreshPeople() {
  view?.setPeople(people.filter((p) => shown(p.id)).slice(0, HOME_MAX + 2).map((p) => ({ id: p.id, nick: p.nick, look: p.look, title: p.title, guest: p.guest })));
  renderGuestsPill();
  if (cover?.classList.contains('ppl-on')) renderPpl();
}
function onPeople(list) {
  const known = new Set(people.map((p) => p.id));
  people = list;
  if (list.some((p) => !known.has(p.id))) tellHere(); // 새 사람에게 내 자리(걷는 중이면 갈 길)를 바로 한 번 더
  if (vis) {
    // 주인이 명단에서 빠지면 조금 기다렸다가 (새로고침·잠깐 끊김)
    if (list.some((p) => p.id === vis.host)) { clearTimeout(goneT); goneT = 0; }
    else if (!goneT && inHome) goneT = setTimeout(ownerGone, OWNER_WAIT);
  }
  if (mode === 'own' && inHome) { // 나간 손님·두드리다 간 사람 정리
    const here = new Set(list.map((p) => p.id));
    let gone = false;
    for (const id of admit) if (!here.has(id)) { admit.delete(id); gone = true; }
    for (const id of knocks.keys()) if (!here.has(id)) dropKnock(id);
    if (gone) sendIn();
  }
  refreshPeople();
}
// 🔔 누가 문 앞에 왔을 때 (주인): 문 규칙대로 들여보내거나 · 두드림 카드 · 거절
function onKnock(id, nick, guest) {
  if (banned.has(id) || (!guest && nick && bannedNick.has(nick))) { reply(id, 'ban'); return; }
  if (admit.has(id)) { sendHome(); return; } // 다시 물음 (늦게 붙음)
  if (admit.size >= HOME_MAX - 1) { reply(id, 'full'); return; }
  if (door === 1 || invited.has(id)) { letIn(id); return; }
  if (door === 3) { reply(id, 'lock'); return; }
  link?.send({ k: 'wait', to: id });
  if (knocks.has(id)) return;
  const t = setTimeout(() => { reply(id, 'busy'); dropKnock(id); }, KNOCK_WAIT); // 10초 안 답 없으면 '다음에'
  knocks.set(id, { nick: nick || '누군가', t });
  playUI('turn');
  renderKnocks();
}
function letIn(id) {
  dropKnock(id);
  if (admit.size >= HOME_MAX - 1) { reply(id, 'full'); hud.toast(`🏠 집이 꽉 찼어요 (${HOME_MAX}명까지)`, 2000); return; }
  admit.add(id);
  sendHome(); // 집 모습 + 들어온 사람 명단
  refreshPeople();
}
function dropKnock(id) {
  const k = knocks.get(id);
  if (!k) return;
  clearTimeout(k.t); knocks.delete(id);
  renderKnocks();
}
function renderKnocks() {
  const el = cover?.querySelector('.hm-knocks');
  if (!el) return;
  el.innerHTML = [...knocks].map(([id, k]) => `<div class="hmk" data-k="${esc(id)}"><p>🔔 <b>${esc(k.nick)}</b>님이 문을 두드려요</p><div><button type="button" class="hmk-yes" data-yes>🚪 들어오세요</button><button type="button" class="hmk-no" data-no>🙏 다음에</button></div></div>`).join('');
}
// 👋 내보내기 (이번 접속 동안 다시 못 들어옴)
function kick(id) {
  const p = people.find((q) => q.id === id);
  admit.delete(id); banned.add(id);
  if (p && !p.guest) bannedNick.add(p.nick);
  link?.send({ k: 'out', to: id });
  // 메시지가 한 번 사라져도 되게: 그 사람이 집 채널에 남아 있으면 1.5초마다 다시 (최대 6번)
  let n = 0;
  const again = setInterval(() => {
    if (++n > 6 || !link || mode !== 'own' || !people.some((q) => q.id === id)) { clearInterval(again); return; }
    link.send({ k: 'out', to: id });
  }, 1500);
  sendIn();
  refreshPeople();
  hud.toast(`👋 ${p?.nick || '손님'}님을 내보냈어요 · 이번 접속 동안 다시 못 들어와요`, 2400);
}
function setDoor(d) {
  if (!cleanDoor(d) || d === door) return;
  door = d;
  try { localStorage.setItem(DOOR_KEY, String(d)); } catch {}
  plazaApi.sendInfo?.(); // 광장 사람 목록 버튼이 바뀜 (🚪 놀러 가기 · 🔔 두드리기 · 🔒)
  if (d === 1) for (const id of [...knocks.keys()]) letIn(id); // 누구나로 바꾸면 기다리던 사람 들어옴
  if (d === 3) for (const id of [...knocks.keys()]) { reply(id, 'lock'); dropKnock(id); }
  hud.toast(`${DOOR[d].ic} 문: ${DOOR[d].name}`, 1400);
  renderGuestsPill(); renderPpl();
}
// 🏠 초대 (R9): 광장 채널로 그 사람에게만 → 상대 화면 '○○님이 집에 초대했어요 [갈래요][다음에]'
function sendInv(id) {
  const p = plazaApi.people?.().get(id);
  if (!p || !hostCode) return;
  if (Date.now() - (invSent.get(id) || 0) < 15000) { hud.toast('같은 사람은 15초 뒤에 다시 초대할 수 있어요', 1600); return; }
  invSent.set(id, Date.now()); invited.add(id);
  plazaApi.send?.({ k: 'hinv', to: id, c: hostCode });
  hud.toast(`📩 ${p.nick}님을 초대했어요`, 1600);
  renderPpl();
}
const renderGuestsPill = () => { const b = cover?.querySelector('.hm-guests'); if (b) b.textContent = `${DOOR[door].ic} 손님 ${admit.size}`; };
const DOOR_NOTE = { 1: '광장 사람 누구나 바로 들어와요', 2: '문을 두드리면 내가 [들어오세요]를 눌러야 들어와요', 3: '내가 초대한 사람만 들어와요' };
function renderPpl() {
  const el = cover?.querySelector('.hm-ppl');
  if (!el || mode !== 'own') return;
  const here = people.filter((p) => admit.has(p.id));
  const plaza = [...(plazaApi.people?.().values() || [])].filter((p) => !admit.has(p.id) && !p.hid).sort((a, b) => a.nick.localeCompare(b.nick, 'ko')).slice(0, 40);
  const where = (p) => (p.hm === 1 ? '자기 집' : p.hm === 2 ? '모델 하우스' : p.hm === 3 ? '친구 집' : '');
  el.innerHTML = `${QUIET_M ? '<button type="button" class="mw-x" aria-label="닫기"></button><b class="hpp-t">우리 집 손님</b>' : ''}<div class="hpp-door"><b>🚪 문</b>${[1, 2, 3].map((d) => `<button type="button" data-door="${d}" class="${d === door ? 'on' : ''}">${DOOR[d].ic} ${DOOR[d].name}</button>`).join('')}</div>
    <p class="hpp-note">${DOOR_NOTE[door]}</p>
    <div class="hpp-sec">🏠 우리 집 손님 (${here.length + 1}/${HOME_MAX}명)</div>
    ${here.map((p) => `<div class="hpp-row"><span>${esc(p.nick)}${p.guest ? ' <small>손님</small>' : ''}</span><button type="button" data-kick="${esc(p.id)}">👋 내보내기</button></div>`).join('') || '<p class="hpp-empty">아직 아무도 없어요</p>'}
    <div class="hpp-sec">🏓 광장 사람 · 초대하기</div>
    ${plaza.map((p) => { const w = where(p), sent = Date.now() - (invSent.get(p.id) || 0) < 15000;
      return `<div class="hpp-row"><span>${esc(p.nick)}${w ? ` <small>${w}</small>` : ''}</span>${w ? '' : `<button type="button" data-inv="${esc(p.id)}" ${sent ? 'disabled' : ''}>${sent ? '✓ 초대함' : '🏠 초대'}</button>`}</div>`; }).join('') || '<p class="hpp-empty">광장에 다른 사람이 없어요</p>'}`;
}
function onPplClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  playUI('click');
  if (b.matches('.mw-x')) cover.classList.remove('ppl-on');
  else if (b.dataset.door) setDoor(+b.dataset.door);
  else if (b.dataset.kick) kick(b.dataset.kick);
  else if (b.dataset.inv) sendInv(b.dataset.inv);
}
// 📩 받은 초대 (광장 채널 'hinv') → 위쪽에 [🚪 갈래요][🙏 다음에] 12초
let invEl = null, invT = 0;
function onInvite(m, from) {
  if (m.to !== plazaApi.myId?.() || !from) return;
  const code = cleanCode(m.c);
  if (!code || inHome || moving || knocking) return;
  if (Date.now() - (gotInv.get(from.id) || 0) < 13000) return; // 같은 사람 15초에 한 번
  gotInv.set(from.id, Date.now());
  if (!invEl) {
    invEl = document.createElement('div');
    invEl.className = 'pz-pop pz-invite hm-invite hidden';
    const anchor = document.getElementById('pz-invite');
    if (anchor) anchor.after(invEl); else document.body.appendChild(invEl);
    invEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go],[data-no]');
      if (!b) return;
      playUI('click');
      invEl.classList.add('hidden');
      if (b.dataset.go != null) { const p = plazaApi.people?.().get(invEl.dataset.from); visitFriend(p ? { ...p, hc: invEl.dataset.code } : null); }
    });
  }
  invEl.dataset.from = from.id; invEl.dataset.code = code;
  invEl.innerHTML = `<p>🏠 <b>${esc(from.nick)}</b>님이 집에 초대했어요!</p><div><button type="button" class="big" data-go>🚪 갈래요</button><button type="button" class="small" data-no>🙏 다음에</button></div>`;
  invEl.classList.remove('hidden');
  playUI('turn');
  clearTimeout(invT);
  invT = setTimeout(() => invEl.classList.add('hidden'), 12000);
}
const emoGot = new Map();
function onHomeMsg(m) {
  if (m.k === 'q') { // 문 앞에 옴 (주인만 답함)
    if (mode !== 'own' || !inHome || vis) return;
    const q = people.find((x) => x.id === m.id);
    onKnock(m.id, q?.nick || cleanNick(m.n), q ? q.guest : true);
    return;
  }
  if (vis && m.id === vis.host && hostSays(vis, m)) { // 주인이 보낸 것
    if (!inHome || mode !== 'visit' || !view) return;
    if (m.k === 'hd') { view.applyHome(vis.home); renderBtnName(); view.setCats(vis.home.cats); }
    else if (m.k === 'cat') { for (const [id, g] of [cleanCatGoal(m, vis.home.cats.map((c) => c.id))]) view.catGoal(id, g); } // 🐱 주인 화면이 정한 고양이 할 일
    else if (m.k === 'in') refreshPeople();
    else if (m.k === 'lts') view.light().set(vis.lights);
    else if (m.k === 'out' && m.to === plazaApi.myId?.()) { hud.toast(`👋 ${vis.home?.nick || '주인'}님이 집에서 내보냈어요`, 2400); vis.gone = true; leave(true); }
    return;
  }
  const p = people.find((q) => q.id === m.id && shown(q.id));
  if (!p && m.k !== 'bye') return;
  if (m.k === 'away') { view?.awayOther(p.id); return; } // 🚶 그 사람이 마을에 나감
  if (m.k === 'pq') { tellHere(); sendLights(); return; } // 막 들어온 사람에게 내 자리 다시
  if (m.k === 'w') { const a = cleanWalkMsg(m); if (a) view?.walkOther(p.id, a.s, a.p); return; }
  if (m.k === 'p') { const a = cleanPos(m); if (a) view?.moveOther(p.id, a[0], a[1], a[2]); return; }
  if (m.k === 'use') { const a = cleanUse(m); if (a) view?.useOther(p.id, a); return; } // 🪑 앉음·일어남
  if (m.k === 'lt') { const a = mode === 'own' && cleanLight(m); if (a && view) { view.light().put(...a); sendLights(); } return; } // 💡 손님이 불을 켜고 끔 (주인만 받아 모두에게)
  if (m.k === 'mug' || m.k === 'snow' || m.k === 'clock') { const a = cleanPlay(m); if (a) view?.playOther(p.id, a); return; } // 🧸 잔을 듦·스노볼
  if (m.k === 'cpet') { // 🐱 누가 우리 집 고양이를 쓰다듬음 (연출만 · 주인에게 알림)
    const now = performance.now(), id = m.c;
    if (!isHomeCat(id) || now - (petGot.get(p.id) ?? -9e9) < 2500) return;
    petGot.set(p.id, now);
    const x = Number.isInteger(m.x) ? m.x / 100 : null, z = Number.isInteger(m.z) ? m.z / 100 : null;
    view?.catPetFx(id, x, z);
    if (mode === 'own') { meowCat(id); hud.toast(`💕 ${p.nick}님이 ${CAT_NAME[id]}를 쓰다듬었어요`, 2000); }
    return;
  }
  if (m.k === 'say') { // 💬 빠른 채팅 (번호 + 숫자만 → 글은 내가 만듦)
    if (!view?.isAway()) hearSay(p, m, p.id); // 나는 마을에 나가 있으면 집 안 말은 안 들림
    return;
  }
  if (m.k === 'emo') {
    if (typeof m.e !== 'string' || m.e.length > 20 || !emoteSlots(p.look).includes('emote_' + m.e)) return;
    const now = performance.now();
    if (now - (emoGot.get(p.id) ?? -9e9) < 1300) return;
    emoGot.set(p.id, now);
    view?.emote(p.id, m.e, true);
    return;
  }
  if (m.k === 'bye' && vis && m.id === vis.host) ownerGone();
}
function hearSay(p, m, figId) {
  const text = phraseText(String(m.c), m.v), now = performance.now();
  if (!text || now - (sayGot.get(p.id) ?? -9e9) < SAY_GAP * 0.9) return;
  sayGot.set(p.id, now);
  view?.say(figId, text, +m.c);
  logSay(p.nick, text, p.guest);
  plazaApi.chat?.heard(p, String(m.c), m.v, 0); // 2번 대답 대상
}
function ownerGone() {
  if (!vis || vis.gone || !inHome) return;
  vis.gone = true;
  hud.toast(`🚪 ${vis.home?.nick || '주인'}님이 집을 나갔어요 · 5초 뒤 광장으로 돌아가요`, 4600);
  setTimeout(() => { if (mode === 'visit' && inHome) leave(true); }, 5000);
}
const renderBtnName = () => { if (cover && mode === 'visit') cover.querySelector('.hm-name').textContent = `🏠 ${vis?.home?.nick || '친구'}님의 집`; };
// 👥 광장 사람 목록 [🚪 놀러 가기] — 그 사람 집 채널에 들어가 '집 보여 주세요' → 주인 화면이 집 모습을 보냄 (6초 안 오면 못 들어감)
// 주인이 보낸 것을 V(문 앞에서 기다리는 중 또는 지금 손님)에 적어 둠 → 주인 것이면 true, 못 쓰는 것·남에게 간 답이면 false
function hostSays(V, m) {
  const me = plazaApi.myId?.();
  if (m.k === 'hd') { const h = cleanHome(m); if (!h) return false; V.home = h; }
  else if (m.k === 'cat') { const r = cleanCatGoal(m, (V.home?.cats || []).map((c) => c.id)); if (!r) return false; V.catGoals.set(r[0], r[1]); return true; } // 들어가기 전에 온 것도 기억
  else if (m.k === 'lts') { const s = cleanLights(m); if (!s) return false; V.lights = s; return true; } // 💡 들어가기 전에 온 것도 기억
  else if (m.k === 'in') { const ids = cleanIds(m.ids); if (!ids) return false; V.ins = new Set(ids); }
  else if (m.k === 'no' || m.k === 'wait' || m.k === 'out') {
    if (m.to !== me) return true;
    if (m.k === 'wait') V.onWait?.(); else V.res?.({ no: m.k === 'out' ? 'ban' : String(m.why || '') });
    return true;
  } else return false;
  if (V.home && V.ins.has(me)) V.res?.({ h: V.home }); // 집 모습 + 들어와도 된다는 명단
  return true;
}
const NO_WHY = { lock: '🔒 문이 잠겨 있어요 · 초대받으면 들어갈 수 있어요', full: `🏠 집이 꽉 찼어요 (${HOME_MAX}명까지)`, ban: '🚫 지금은 이 집에 들어갈 수 없어요', busy: '🙏 지금은 어렵대요 · 다음에 놀러 가요' };
// 친구 집 문 앞에서 물어보기 → 들여보내 주면 V(채널에 붙은 채), 아니면 까닭을 알리고 null. 지금 있는 집의 채널은 그대로 둠
async function askIn(p, code, inv) {
  const V = { code, host: p.id, home: null, ins: new Set(), catGoals: new Map(), gone: false, res: null, onWait: null, people: [], link: null };
  let tmo = 0, waiting = false;
  const got = new Promise((res) => {
    V.res = res;
    tmo = setTimeout(() => res(null), 6000); // 6초 안에 답 없으면 못 들어감
    V.onWait = () => { // 🔔 두드리는 중 → 주인이 답할 때까지 (10초 + 여유)
      clearTimeout(tmo); tmo = setTimeout(() => res({ no: 'busy' }), KNOCK_WAIT + 4000);
      if (!waiting) hud.toast(`🔔 문을 두드렸어요 · ${p.nick}님이 열어 주길 기다려요`, 3200);
      waiting = true;
    };
  });
  hud.toast(p.hdr === 2 && !inv ? `🔔 ${p.nick}님 집 문을 두드려요…` : `🚪 ${p.nick}님 집으로 가는 중…`, 1800);
  V.link = openHomeLink(code, myLinkMe(false), {
    onPeople: (l) => { if (vis === V) onPeople(l); else V.people = l; },
    onMsg: (m) => { if (vis === V) onHomeMsg(m); else if (m.id === V.host) hostSays(V, m); },
  });
  const ask = () => V.link.send({ k: 'q', n: myNick() });
  ask();
  const again = setInterval(() => { if (!waiting) ask(); }, 2000); // 채널이 늦게 붙으면 한 번 더
  const r = await got;
  clearInterval(again); clearTimeout(tmo);
  V.res = V.onWait = null;
  if (r?.h) return V;
  V.link.leave();
  hud.toast(NO_WHY[r?.no] || `🏠 ${p.nick}님 집에 들어가지 못했어요 · 잠시 뒤 다시 해 주세요`, 2400);
  return null;
}
// 광장 목록에서 또는 🏘️ 마을에서 그 집 문 앞까지 걸어와서
let guestWarn = 0;
const guestStay = () => { if (mode !== 'own' || !admit.size || performance.now() - guestWarn <= 6000) return false; guestWarn = performance.now(); hud.toast('👥 우리 집에 손님이 있어요 · 내가 다른 집에 가면 손님은 광장으로 가요. 그래도 가려면 한 번 더', 4200); return true; }; // 손님이 있으면 한 번 알림 → true
const outNow = () => inHome && !moving && !swapping && !!view?.isOut();
async function visitFriend(p) {
  if (moving || knocking || (inHome && !outNow())) return;
  const code = cleanCode(p?.hc);
  if (!code) { hud.toast('🏠 지금은 들어갈 수 없는 집이에요', 2000); return; }
  const why = inHome ? '' : busyWhy();
  if (why) { hud.toast(why, 2200); return; }
  const inv = invOk(p.id);
  if (p.hdr === 3 && !inv) { hud.toast(`🔒 ${p.nick}님 집은 문이 잠겨 있어요 · 초대받으면 들어갈 수 있어요`, 2400); return; }
  if (inHome && guestStay()) return;
  knocking = true;
  const from = view, V = await askIn(p, code, inv);
  knocking = false;
  if (!V) return;
  if (from ? view !== from || !outNow() : inHome || moving || busyWhy()) { V.link.leave(); return; } // 기다리는 동안 다른 곳으로 감
  if (from) await leaveHere('친구 집으로 가는 중…');
  vis = V;
  openLink(code, false, V);
  await go(V.home.plan, 'visit');
}
// 🏠 친구 집·모델 하우스에서 나와 마을을 걷다가 내 집으로
async function goMyHome() {
  if (!outNow() || knocking || mode === 'own') return;
  const plan = HOUSE_PLANS.find((q) => q.id === account.home?.house); if (!plan) return;
  await leaveHere('우리 집으로 가는 중…');
  await go(plan, 'own');
}
// 😀 집에서 감정표현 (옷장에서 고른 4칸)
let emoLast = -9e9;
function renderEmos() {
  const el = cover.querySelector('.hm-emos');
  if (!account.loggedIn) { el.innerHTML = '<p>로그인하면 감정표현을 쓸 수 있어요</p>'; return; }
  const slots = emoteSlots(myEquip());
  el.innerHTML = slots.some(Boolean)
    ? slots.map((id) => { const it = id && ITEM[id]; return it ? `<button type="button" class="g-${it.grade}" data-emo="${it.emote}">${swatch(it)}<span>${esc(it.name)}</span></button>` : ''; }).join('')
    : '<p>광장 옷장에서 감정표현을 골라 두면 여기서도 쓸 수 있어요</p>';
}
function doHomeEmote(key) {
  if (!emoteSlots(myEquip()).includes('emote_' + key)) return false;
  const now = performance.now();
  if (now - emoLast < 1500) return false;
  if (!view?.emote('me', key, true)) { hud.toast('멈춰 서서 해 주세요', 1400); return false; }
  emoLast = now;
  (vill || link)?.send({ k: 'emo', e: key });
  return true;
}
// 💬 집 안 빠른 채팅 (5단계) — 광장의 키캡 줄(ui/quickChat.js)을 집 화면으로 빌려 옴 · 보내는 건 광장과 같은 {k:'say', c, v} → 집 채널로
const SAY_GAP = 2000;
let sayT = -9e9;
function homeSay(c) {
  const p = myPhrase(String(c));
  if (!p) return false;
  const now = performance.now();
  if (now - sayT < SAY_GAP) { hud.toast('잠깐만요, 조금 뒤에 말할 수 있어요', 1200); return false; }
  sayT = now;
  const m = { k: 'say', c: +c };
  if (p.v) m.v = p.v;
  (vill || link)?.send(m); // 마을에 나와 있으면 마을 사람들에게
  view?.say('me', p.text, +c);
  logSay(myNick(), p.text, !account.loggedIn);
  return true;
}
const chatHost = () => ({
  el: cover.querySelector('.hm-chat'),
  say: homeSay,
  emote: (k) => doHomeEmote(k),
  ctx: () => ({ scene: 'home' }),
  canKey: () => inHome && !moving && !view?.deco.editing && !cover.classList.contains('tanking') && !cover.classList.contains('picking'),
});
const sayGot = new Map(), petGot = new Map();

// car = 🚗 섬 전시대에서 차로 (village.md 26장 2단계): 다리를 건너 마을 길에서 운전 시작 · 단추([🏠 내 집]·[🏘️ 마을 가기])는 바로 집 안·마을 길
async function enter(car = false) {
  if (inHome || moving || trip) return;
  const since = performance.now(); car = car === true && FAR_ON;
  const why = busyWhy();
  if (why) { hud.toast(why, 2200); return; }
  if (!account.loggedIn) { await walkIn(car, since); return; } // 손님 = 마을만
  if (!(await homeReady())) return;
  const plan = HOUSE_PLANS.find((p) => p.id === account.home?.house);
  if (!plan) { await walkIn(car, since); return; } // 집이 없음 → 마을만 (집 사기는 섬 부동산)
  if (!car) { await go(plan, 'own', { since }); return; }
  const id = account.home.car || 'roadster', T = await together(id, () => (account.home.lot ? pickSpot(account.home.lot, claims()).n : 1)); if (!T) return;
  if (await driveOut(id, T.since, 0, myLook(id), T.pals)) await go(plan, 'own', { car, since: T.since, n: T.n });
}
// 🚪 집에서 시작 (docs/dev/entry.md 2장): 접속 화면 뒤에서 집을 다 지어 두고(prepareEntry → 됐나) 그리기는 쉼 → 들어오면 arriveEntry · [광장에서 시작하기]면 dropEntry
let cold = false; // 광장을 아직 통째로 준비하지 않음 → 처음 나갈 때 막 뒤에서 (warmCold)
async function prepareEntry(step) {
  const plan = HOUSE_PLANS.find((p) => p.id === account.home?.house);
  if (!plan || !HOME_OPEN || inHome || moving) return false;
  plazaApi.join?.(); // 먼저 와 있는 사람들 자리를 알아야 내 땅을 고름
  entry = { step, at: performance.now() }; cold = true;
  const mine = entry, ok = await go(plan, 'own', { hush: true });
  if (ok && entry === mine) return true;
  if (entry === mine) dropEntry();
  return false;
}
function arriveEntry() { if (!entry) return; entry = null; moving = false; view.start(); outUI(); }
function dropEntry() {
  if (!entry) return;
  entry = null; goN++; clearInterval(landT); view?.dispose(); view = null; setNear(null);
  villClose(true); plazaApi.chat?.setHost(null); closeLink(true); hostCode = null; vis = null; spot = null;
  cover?.classList.remove('on', 'hosting', 'can-out'); document.body.classList.remove('home-on');
  inHome = moving = cold = false; noteVillage(false); plazaApi.sendInfo?.();
}
const nextPaint = () => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 250); }); // 막·안내가 먼저 보이게
const buildPlazaNow = () => { if (!world.plaza) world.setPlaza(true); };
// 집에서 시작해 광장이 아직 없는데 ⚡ 빠른 매치·🏓 쉼터처럼 곧 쓸 일이 생김 → 잠깐 안내를 띄우고 지음 → 지어야 하면 true
let building = false;
function needPlaza() {
  if (world.plaza) return false;
  if (building) return true;
  building = true;
  const el = document.createElement('div'); el.className = 'hm-wait'; el.textContent = '경기장 준비하는 중…'; document.body.append(el);
  nextPaint().then(() => { try { buildPlazaNow(); } finally { building = false; el.remove(); } });
  return true;
}
async function warmCold() {
  cold = false;
  if (!world.plaza) { await nextPaint(); buildPlazaNow(); } // 🚪 집에서 시작한 날: 광장을 여기(막 뒤)에서 처음 지음
  await Promise.race([world.plaza?.ready, wait(6000)]);
  boardsPrep(); // 전광판 글자도 막 뒤에서
  const w = world.warmPlaza({}); await Promise.race([w.done, wait(12000)]); w.stop();
}
// 직접 로그인한 사람도 그날 첫 접속이면 집으로 (접속 화면은 이미 지나감 → 평소 열쇠 화면으로)
async function startIfDue() {
  const due = homeDue(); noteStart();
  if (!due || !HOME_OPEN) return;
  if (!account.home) await loadHome().catch(() => {});
  if (account.home?.house && !inHome && !moving && !busyWhy()) await enter();
}
const snapHome = () => { try { saveHomePic(myNick(), view?.entryShot()); } catch (e) { console.warn('[내 집 사진]', e); } };
// 🏘️ 마을 길로 바로 (🌅 대단장 바로 가기, ui/news3.js): 내 집이 있으면 들어갔다가 곧바로 문밖으로 · 없으면·손님이면 마을만 → 마을에 섰나
async function toVillage() {
  if (!HOME_OPEN) { hud.toast(HOME_CLOSED_MSG, 2200); return false; }
  await enter();
  if (inHome && mode === 'own' && !moving && view?.canOut()) await swapDoor('out');
  return inHome && !moving && !!view?.isOut();
}
async function homeReady() { // 내 집 정보를 읽어 둠 → 됐나
  if (!account.home) {
    const r = await loadHome();
    if (r.status !== 'ok') { hud.toast(r.status === 'guest' ? '🔒 로그인하면 내 집을 가질 수 있어요' : '잠깐 연결이 안 돼요. 다시 눌러 주세요', 2200); return false; }
  }
  return true;
}
const myRide = () => (account.loggedIn && account.home?.car) || 'roadster'; // 🚗 내 차 (섬 전시대·집 꾸미기에서 고름, 집 없어도 — SQL 156)
// 🏘️ 집 없는 사람·손님: 광장에서 바로 마을 길로 (12/22 사용자, village.md 24장) — 집 안을 거치지 않음
async function walkIn(car = false, since = performance.now()) {
  let n = 0; if (car) { const T = await together(myRide(), busyVillage); if (!T || !(await driveOut(myRide(), T.since, 0, myLook(myRide()), T.pals))) return; n = T.n; since = T.since; }
  await go(HOUSE_PLANS[0], 'walk', { car, since, n });
  if (inHome && mode === 'walk') hud.toast(account.loggedIn ? '🏘️ 마을 입구 부동산에서 집을 사면 이 마을에 내 집이 생겨요' : '🏘️ 겨울 마을에 왔어요 · 로그인하면 여기에 내 집도 가질 수 있어요', 3200);
}
// 👥 광장에서 친구와 같이 출발 (village.md 26-13의 4-2, village/rideAsk.js): 차고 앞 6m 안의 사람에게 묻고 → 운전자가 [출발] → 같은 마을 번호로 · 저마다 자기 화면에서 같은 장면
const lookOf = (id) => plazaApi.people?.().get(id)?.look || {}, inTrip = new Set(); // inTrip = 차에 탄 친구들 (광장에 서 있는 모습은 숨김)
const rideFree = () => HOME_OPEN && FAR_ON && !inHome && !moving && !trip && !busyWhy() && !plazaApi.seat?.(), canRide = () => rideFree() && !document.hidden;
const garageFar = () => { const p = plazaApi.pos(); return Math.hypot(p[0] - GARAGE_FRONT[0], p[1] - GARAGE_FRONT[1]); }; // 내가 전시대 앞에서 떨어진 m
const nearGarage = (r) => [...(plazaApi.people?.().values() || [])].filter((p) => { if (p.hid || p.seat || !p.w || addons().some((a) => a.away?.(p))) return false; const q = posAt(p.w, Date.now()); return Math.hypot(q[0] - GARAGE_FRONT[0], q[1] - GARAGE_FRONT[1]) < r; }).map((p) => ({ id: p.id, nick: p.nick }));
const rideAsk = createRideAsk({
  myId: () => plazaApi.myId?.() || '', person: (id) => plazaApi.people?.().get(id) || null, near: nearGarage, close: (r) => garageFar() < r, seats: carSeats, send: (m) => plazaApi.send(m), can: canRide, say: (t) => hud.toast(t, 2200), esc,
  stay: () => rideFree() && garageFar() < 3.5, onGo: (e) => rideWith(e).catch((x) => console.error(x)),
});
registerAddon({ id: 'homeRide', msgKind: 'ride', onMsg: (m, from) => rideAsk.onMsg(m, from) });
// 운전자: 물어보고 → { pals, n, since } | null(그만둠). pick() = 갈 마을 번호
async function together(id, pick) {
  const g = await rideAsk.gather(id); if (!g || !canRide()) return null;
  const n = pick(); rideAsk.go(g.l, g.asked, id, n, myLook(id));
  return { n, since: performance.now(), pals: g.l.map(([i, s]) => ({ id: i, s, look: lookOf(i) })) };
}
// 친구: 운전자가 출발함 → 같은 장면 → 같은 마을 (내 땅이 그 마을에 있으면 내 집 주인으로, 없으면 걷기만)
async function rideWith({ driver, c, lk = 0, n, seat, l }) {
  const since = performance.now(), nick = plazaApi.people().get(driver)?.nick || '친구'; if (!canRide()) return;
  if (account.loggedIn && !account.home) loadHome().catch(() => {});
  if (!(await driveOut(c, since, seat, lk, [{ id: driver, s: 0, look: lookOf(driver) }, ...l.filter((e) => e[0] !== plazaApi.myId()).map(([i, s]) => ({ id: i, s, look: lookOf(i) }))]))) return;
  const plan = account.loggedIn && account.home?.lot && pickIn(n, account.home.lot, claims()) ? HOUSE_PLANS.find((p) => p.id === account.home.house) : null;
  await go(plan || HOUSE_PLANS[0], plan ? 'own' : 'walk', { car: true, since, n, ride: { driver, seat, nick } });
}
// 마을에서 운전자가 다리로 나감 → 옆자리의 나도 같이 광장으로
function rideHome(id) {
  const q = view?.pals(); if (!q || q.driver !== id || !inHome || moving || swapping) return;
  const b = q.bye(); if (b) leave(false, false, true, { ...b, pals: [{ id, s: 0 }, ...q.mates(id)] });
}
// 막 뒤에서 운전자의 차가 달리기 시작할 때까지 → 'ok' | 'cut' | 'no'(안 옴 = 걸어감). 운전자가 마을에 있으면(불러오는 중) 더 기다림
const WAIT_CAR = 8000, WAIT_HERE = 20000, TRIP = 9000; // ms · TRIP = 광장 장면 길이 (내가 건너뛰었으면 그만큼 더)
async function waitDriver(ride, since, no) {
  const t0 = Math.max(performance.now(), since + TRIP), q = view.pals(); let on = 0;
  while (no === goN) {
    if (q.here) return 'ok';
    const now = performance.now(), w = view.driverAt(ride.driver); // 0 없음 · 1 들어오는 중이거나 차를 세워 둠 · 2 걷는 중(먼저 내렸음)
    on = w === 2 ? on || now : 0; if (now - t0 > (w ? WAIT_HERE : WAIT_CAR) || (on && now - on > 1500) || !q.driver) return 'no';
    fogText(null, `🚗 ${ride.nick}님을 기다리는 중…`); await wait(60);
  }
  return 'cut';
}
// 🚗 광장에서 차가 달리는 장면 (village/plazaDrive.js). trip = 지금 장면. 다리에 올라 안개가 다 덮이면 true (이어서 go) · 빠른 매치 등으로 끊기면 false
let trip = null;
const plazaNight = () => farGate.night.value;
const endTrip = (blend) => { trip?.dispose(blend); trip = null; document.body.classList.remove('trip-on'); if (inTrip.size) { inTrip.clear(); plazaApi.refresh?.(); } };
const hidePals = (pals) => { for (const p of pals) inTrip.add(p.id); if (pals.length) plazaApi.refresh?.(); };
const stormGone = () => { stormOff(cover); cover.classList.remove('on', 'to-plaza'); };
async function driveOut(id, since, seat = 0, lk = 0, pals = [], make = null) { // make(end) = 🌉 섬을 몰다가 그대로 다리로 (island/rideCross.js, 장면 대신)
  // lk = 그 차의 강화 모습 · seat = 내 자리 (0 = 내가 운전) · pals = 같이 탄 사람 [{ id, s, look }]
  const cut = () => cutAt > since;
  moving = true; prefetchHome(); if (!cover) build();
  if (plazaApi.seat?.()) plazaApi.unseat?.();
  try {
    const plazaTrip = make ? null : (await import('../village/plazaDrive.js')).plazaTrip;
    if (cut()) { moving = false; return false; }
    const why = await new Promise((end) => { trip = make ? make(end) : plazaTrip({ way: 'out', id, lk, look: myEquip(), seat, pals, onEnd: end }); hidePals(pals); document.body.classList.add('trip-on'); trip.go(); });
    if (why !== 'cut') { cover.classList.add('to-plaza'); crossCover(cover, why === 'gone' ? await trip.snap() : null, trip.night, 1, true); stormShut(cover, ''); fogText('겨울 마을로 가는 중…'); await wait(STORM_IN); }
    if (why === 'cut' || cut()) { stormGone(); endTrip(); moving = false; return false; }
  } catch (e) { console.error(e); endTrip(); stormGone(); } // 장면을 못 만들면 안개 없이 바로
  cover.classList.remove('to-plaza');
  return true;
}
// 🌉 새 광장 섬(island/plazaRide.js): 몰던 차 그대로 다리로 → 안개 → 마을. ride = 👥 친구 차에 탄 채로 { driver, seat, nick }
const crossOk = () => HOME_OPEN && FAR_ON && !inHome && !moving && !trip && !document.hidden && !plazaApi.busy?.() && !plazaApi.seat?.();
const myPlan = () => (account.loggedIn && account.home?.house && HOUSE_PLANS.find((p) => p.id === account.home.house)) || null;
const crossReady = () => { prefetchHome(); if (account.loggedIn && !account.home) loadHome().catch(() => {}); };
const crossTown = () => (myPlan() ? (account.home.lot ? pickSpot(account.home.lot, claims()).n : 1) : busyVillage()); // 운전자가 갈 마을 번호
async function crossDrive(make, n, ride = null) {
  const since = performance.now(), plan = !ride ? myPlan() : account.home?.lot && pickIn(n, account.home.lot, claims()) ? myPlan() : null;
  if (!(await driveOut(myRide(), since, ride?.seat || 0, 0, [], make))) return;
  await go(plan || HOUSE_PLANS[0], plan ? 'own' : 'walk', { car: true, since, n, ride });
}
// 마을이 둘 이상이면 지금 집에 있는 사람이 가장 많은 마을로 (같으면 앞 번호)
const busyVillage = () => { const n = {}; for (const c of claims().values()) n[c.n] = (n[c.n] || 0) + 1; return +(Object.keys(n).sort((a, b) => n[b] - n[a] || a - b)[0] || 1); };
// 🏡 모델 하우스 구경 (부동산 창 [👀 들어가 보기]) — 안 산 집도 혼자 들어가 걸어 보기 · 손님도 됨 · 내 집이면 그냥 내 집으로
async function visit(id) {
  if (inHome || moving || trip) return;
  const plan = HOUSE_PLANS.find((p) => p.id === id);
  if (!plan) return;
  const why = busyWhy();
  if (why) { hud.toast(why, 2200); return; }
  await go(plan, account.loggedIn && account.home?.house === id ? 'own' : 'model');
}
// ⚡ 들어오는 중에 빠른 매치 GO가 오면 그 자리에서 그만둠 (yieldTo): goN = 이번에 들어온 번호, cutAt = 그만두라고 한 때
let goN = 0, cutAt = -9e9, backTo = null; // backTo = 빠른 매치로 떠난 곳 { m, id, out } → 경기 뒤 [🏘️ 마을로 돌아가기]
async function go(plan, m, { car = false, since = performance.now(), n = 0, ride = null, at = null, hush = false } = {}) { // at = 마을 어디서 시작: 가게 문 앞('real') 또는 🏓 쉼터 자리([x, z]) · n = 정해 둔 마을 번호(0 = 알아서) · ride = 👥 친구 차에 탐 { driver, seat, nick } // since = 들어가려고 누른 때 (그 뒤에 온 '그만둠'만 셈 — 막 나온 자리의 cutAt은 아님)
  const no = ++goN, ok = async (p) => { const v = await p; if (no !== goN) throw new Error('cut'); return v; };
  backTo = null;
  mode = m; modelId = plan.id; if (m !== 'model') villBack = null;
  closePhoto(); moving = true; // 📸 광장에서 찍던 중이면 먼저 끝냄
  if (!cover) build();
  if (m === 'own') { hostCode = makeHomeCode(); admit.clear(); invited.clear(); invSent.clear(); for (const id of [...knocks.keys()]) dropKnock(id); } // 🚪 이번에 들어간 집 코드 (광장 상태 칸 'hc' → 친구 [🚪 놀러 가기])
  if (plazaApi.seat?.()) plazaApi.unseat?.(); // 탁구대 자리에서 내려옴
  const rs = m === 'model' ? villBack?.npc : null; // 🏠 이사 온 단골의 집
  cover.querySelector('.hm-name').textContent = rs ? homeName(rs) : m === 'walk' ? '🏘️ 겨울 마을' : `${m === 'model' ? '🏡 모델 하우스' : '🏠'} ${plan.name} · ${SIZE_NAME[plan.size]}`;
  renderBtnName();
  cover.querySelector('.hm-exit').textContent = rs ? (villBack.plaza ? '광장으로' : '🏘️ 마을로') : m === 'model' ? '🏢 부동산으로' : '🚪 광장으로';
  cover.classList.toggle('model', m === 'model' || m === 'walk'); cover.classList.toggle('walk', m === 'walk');
  cover.classList.toggle('visit', m === 'visit');
  cover.classList.toggle('hosting', m === 'own');
  cover.classList.remove('emo-on', 'ppl-on', 'who-on', 'outside', 'can-out', 'in-store'); setNear(null);
  renderGuestsPill();
  if (m === 'own' && !account.furn) loadFurn().catch(() => {}); // ✏️ 꾸미기 목록 미리
  const t0 = performance.now(); let storm = cover.classList.contains('storm-shut');
  const foot = m === 'walk' && !storm; // 🌫️ 집 없는 사람·손님의 [마을 가기]: 열쇠 대신 바다 안개 (cutscene.md 4-4장)
  if (foot) { storm = true; playUI('click'); cover.classList.add('to-plaza'); crossCover(cover, null, plazaNight(), 1, true, true); stormShut(cover, ''); fogText('겨울 마을로 가는 중…'); await wait(STORM_IN); cover.classList.remove('to-plaza'); }
  if (hush) { cover.classList.remove('key-done', 'key-open', 'fade-out'); cover.classList.add('on'); } // 🚪 접속 화면이 덮고 있음 → 열쇠 화면 없이
  else if (storm) { keySteps = KEY_STEPS; keyStep(-1); } else keyShut(m === 'walk' ? '겨울 마을로 가는 중…' : rs ? `${homeName(rs)} 문을 여는 중…` : m === 'model' ? '모델 하우스 문을 여는 중…' : m === 'visit' ? '친구 집 문을 여는 중…' : '우리 집 문을 여는 중…'); // 🔑 열쇠 화면이 먼저 덮음
  if (!storm && !hush) { playUI('click'); await wait(260); }
  if (cutAt > since) { endTrip(); cover.classList.remove('on', 'key-shut'); line?.off(); stormOff(cover); if (link) closeLink(); hostCode = null; vis = null; mode = 'own'; moving = false; return; }
  document.body.classList.add('home-on'); // main.js: 광장 3D 쉬기
  endTrip();
  inHome = true; if (account.home) noteHouse(account.home.house); if (m !== 'model') noteVillage(!!account.home?.house); // 마을에서 끄면 다음엔 집에서 시작 (startPlace.js)
  // 🏘️ 어느 땅에 놓일지 먼저 정함 (늦거나 안 되면 장식 집만으로 지음)
  spot = null;
  const lkOk = readyLook(); // 🚗 내 차의 강화 단계 (집에서 바로 시작한 날은 아직 안 읽었음)
  const homes = m === 'model' && !villBack?.lot ? [] : (await Promise.race([loadHomes().catch(() => null), wait(2500)])) || [];
  if (no !== goN) return; // 그사이 나감
  homesAll = homes;
  if (m === 'own' && account.home?.lot) { const on = plazaApi.online?.() || new Set(), busy = new Set(homesAll.filter((h) => on.has(h.nick)).map((h) => h.lot)); spot = (n && pickIn(n, account.home.lot, claims(), busy)) || pickSpot(account.home.lot, claims(), busy); }
  else if (m === 'visit' && vis?.home?.lot) spot = { n: vis.home.dong, lot: vis.home.lot };
  else if (m === 'walk') spot = { n: n || busyVillage() };
  else if (rs && villBack.lot) spot = { n: villBack.n, lot: villBack.lot };
  const spotT = performance.now();
  plazaApi.sendInfo?.(); // 다른 사람에게 '🏠 집에 있음' + 자리
  try {
    view?.dispose();
    keyStep(0);
    if (m === 'own') await ok(showReady((account.home?.layout || []).map((e) => e.f)));
    keyStep(1);
    if (m === 'own' && account.home?.cats?.length && !account.cats) await ok(catList().catch(() => {})); // 🐱 우리 집 고양이 하트·옷
    if (m === 'own' && (account.home?.layout || []).some((e) => TANK_CAP[e.f] && !e.n)) await ok(saveHomeLayout(account.home.layout).catch(() => {})); // 🐟 6-3 전에 놓은 수조 = 번호 받기
    keyStep(2);
    const { createHomeView } = await ok(import('./homeView.js')); await ok(lkOk);
    if (hush && spot) { await ok(wait(Math.max(0, 1500 - (performance.now() - entry.at)))); spot = pickSpot(account.home.lot, claims(), new Set(homesAll.filter((h) => plazaApi.online?.().has(h.nick)).map((h) => h.lot))); plazaApi.sendInfo?.(); } // 광장 채널에 막 붙음 → 먼저 와 있는 사람들 소식을 듣고 자리를 고름
    // 거의 같은 순간에 들어온 사람과 땅이 같으면 id가 큰 쪽이 다시 고름
    if (spot && m === 'own') {
      await ok(wait(Math.max(0, 700 - (performance.now() - spotT))));
      const me = plazaApi.myId?.() || '';
      if ([...(plazaApi.people?.().values() || [])].some((p) => spotKey(p.vl) === spotKey(spot) && p.id < me)) { spot = (n && pickIn(n, account.home.lot, claims())) || pickSpot(account.home.lot, claims()); plazaApi.sendInfo?.(); }
    }
    const land = { walk: m === 'walk', lot: spot?.lot, nick: m === 'own' ? myNick() : m === 'visit' ? vis.home.nick : rs ? NPC[rs].name : '', homes: villageHomes(), bare: !!villBack?.plaza };
    clearInterval(landT); landT = setInterval(refreshVillage, 3000); // 🏘️ 접속·나감에 맞춰 문패·불빛 (받은 광장 명단만 봄 = 보내는 것 없음)
    // 들어갈 때마다 새 그림판 (나올 때 그래픽 연결을 완전히 놓아서, 같은 그림판은 다시 못 씀)
    const cv = document.createElement('canvas'); cv.className = 'hm-cv';
    cover.querySelector('.hm-cv').replaceWith(cv);
    cover.classList.remove('editing');
    const H = m === 'own' ? account.home || {} : m === 'visit' ? vis.home : rs ? { layout: HOMES[rs].layout } : {};
    view = createHomeView(cv, { plan, land, resident: rs, look: withCarry(myEquip()), nick: myNick(), onPov: setPov, layout: H.layout || [], deco: H.deco || [], car: m === 'walk' ? myRide() : H.car || 'roadster', carLook: m === 'own' || m === 'walk' ? myLook : null, carLk: H.lk || 0, win: H.win || null, wyaw: H.wyaw || 0, onNear: setNear, onDrawn: () => { pinNear(nearK); photoLink.drawn(); }, onTable: (s) => { if (outNow()) shelter.sit(s < 0 ? null : s); }, onPlace: setPlace, onDoor: useNear, myId: () => plazaApi.myId?.() || '', onSnow: snowLink, onPuck: puckLink, onTrain: trainLink, onDance: danceLink, onTalk: (on) => cover?.classList.toggle('npc-talk', on), fight: fightLink.make, photo: photoLink, onSled: sledLink, drive: m === 'own' || m === 'walk', onCar: carLink, inShop: (id) => { const q = plazaApi.people?.().get(id); return q && !q.hid ? q.vo || 0 : 0; }, // 1 마을 · 2 가구점 안 (세워 둔 차를 남길지)
      onDeco: renderDeco, onMsg: (t) => hud.toast(t, 1800), onUse: useFurn, lights: m === 'own' ? readLights(plan.id) : m === 'visit' ? vis.lights : null,
      onLights: (s, i, v) => { if (m === 'own') { keepLights(plan.id, s); sendLights(); } else if (m === 'visit') link?.send({ k: 'lt', i, v }); }, onSeat: (q) => { if (people.length) link?.send({ k: 'use', ...q }); }, onPlay: (k, q) => { if (people.length) link?.send({ k, ...q }); }, onDress: m === 'own' ? openCloset : null, // 💡🪑🧸 같은 집 친구에게
      catAuth: m === 'own', onCatGoal: (id, g) => link?.send({ k: 'cat', ...packCatGoal(id, g) }), onCatClick, onPet: onCatPet, onCatGreet: meowCat }); // 🐱 6-6
    view.setCats(m === 'own' ? ownCats() : m === 'visit' ? vis.home.cats : []);
    if (m === 'visit') for (const [id, g] of vis.catGoals) view.catGoal(id, g, true); // 문 앞에서 받은 고양이 자리
    setPov(false);
    view.start(true); // 🎁 그리기는 warm()이 끝난 뒤부터
    if (m === 'own') openLink(hostCode, true); // 🚪 친구가 올 수 있게 집 채널을 엶
    if (m !== 'model' && m !== 'walk') plazaApi.chat?.setHost(chatHost()); // 💬 빠른 채팅 줄을 집 화면으로
    if (m === 'visit') { onPeople(people); link?.send({ k: 'pq' }); } // 손님: 문 앞에서 이미 받은 명단 (주인이 없으면 기다리기 시작) + 이제 화면이 있으니 '다들 어디 있어요?' (들어오는 중에 온 자리는 그릴 화면이 없어 버려졌음)
    keyStep(3); await ok(view.loaded()); // 🏘️ 마을·바깥 배경까지 다 지음
    keyStep(4);
    const outside = m === 'walk' || ((car || at) && view.canOut());
    if (outside) { // 🏘️ 막 뒤에서 바로 마을 길로 · 🚗 차로 왔으면 다리 위 운전석에
      if (!view.goOut(Array.isArray(at) ? at : null)) throw new Error('마을 없음');
      refreshVillage(); if (m === 'own') sendAway(); villOpen(); if (ride) view.rideIn(ride.driver, ride.seat); else if (car) view.driveIn(); else if (typeof at === 'string') view.atShop(at);
    }
    await ok(view.warm()); // 그림 준비(셰이더·모양을 조금씩) + 첫 화면 몇 장
    keyStep(5);
    if (m === 'own' && !outside) snapHome(); // 🚪 다음 접속 화면에 쓸 사진
    refreshVillage(); outUI(); // 🚶 마을을 다 지었으면 [마을로 나가기]
    if (hush) { view.stop(); return true; } // 들어올 때까지 그리기를 쉼
  } catch (e) {
    if (no !== goN) return; // ⚡ 빠른 매치 등으로 이미 나감
    console.error(e);
    if (hush) return false;
    hud.toast(`${m === 'walk' ? '마을' : '집'}을 불러오지 못했어요. 다시 눌러 주세요`, 2400);
    moving = false;
    await leave(true);
    return;
  }
  await wait(storm && !foot ? 0 : Math.max(80, KEY_MIN - (performance.now() - t0))); // 너무 빨리 끝나도 잠깐은 보여 줌 (깜빡임 방지)
  if (no !== goN) return;
  if (ride && view.pals()?.waiting !== undefined) {
    const w = await waitDriver(ride, since, no); if (w === 'cut') return;
    if (w === 'ok' && storm && view.fogGo(0, 1)) { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await crossArrive(cover, await view.snapCar()); if (no !== goN) return; view.fogGo(-1); } // 🌫️ 친구 차 옆자리에서 안개가 걷힘
    else if (w === 'no') { const at = view.rideOff(ride.driver); hud.toast(at ? `🚗 ${ride.nick}님은 먼저 도착해서 내렸어요` : `🚗 ${ride.nick}님이 오지 않아서 걸어서 왔어요`, 3000); }
  }
  if (storm && view.car()?.on) { await crossArrive(cover, await view.snapCar()); if (no !== goN) return; } // 🌫️ 막을 지금 3D와 똑같게 맞춘 뒤
  view.car()?.start(); // 🚗 눈이 걷히면서 바로 달림
  await keyOpen(); // '찰칵' 돌고 → 열쇠 구멍 모양으로 집이 열림
  if (no === goN) moving = false;
}

// 지금 집(또는 마을)을 닫고 치움
async function shutHere(title, car = false) {
  closePhoto(); goN++; shutShop(); shelter.leave();
  await keyClose(title, car);
  closeTank();
  if (view?.deco.editing) view.deco.stop(true); // 저장 안 한 꾸미기는 버림
  villClose(true);
  plazaApi.chat?.setHost(null); // 💬 채팅 줄을 광장으로 되돌림
  closeLink(mode === 'own'); // 주인이 나가면 손님에게 '나갔어요'
  hostCode = null; vis = null;
  for (const id of [...knocks.keys()]) dropKnock(id);
  admit.clear(); invited.clear();
  cover.classList.remove('ppl-on', 'who-on');
  keyStep(1);
  clearInterval(landT); view?.dispose(); view = null; setNear(null);
  cover.classList.remove('editing');
  inHome = false; spot = null; noteVillage(false);
}
// 🏘️ 마을에서 다른 집으로 바로 옮겨 갈 때 (광장을 거치지 않음 → 이어서 go)
async function leaveHere(title) { moving = true; await shutHere(title); mode = 'own'; }

// quiet: 알림 없이 · stay: 차고 앞으로 옮기지 않음(⚡ 빠른 매치처럼 다른 곳으로 옮겨 가는 중)
async function leave(quiet = false, stay = false, car = false, ride = null) { shutClue(); // car = 🚗 차로 다리를 건너서 · ride = 👥 친구 차 옆자리에서 { car, seat, driver, pals: [{ id, s }] }
  if (!inHome || (moving && !quiet) || (swapping && car)) return;
  closePhoto(); moving = true; view?.doorEnd(); car &&= FAR_ON;
  const t0 = performance.now(), carId = ride?.car || (mode === 'own' || mode === 'walk' ? myRide() : 'roadster'), seat = ride?.seat || 0;
  const pals = car ? (ride?.pals || view.pals()?.mates(plazaApi.myId?.()) || []).map((p) => ({ ...p, look: lookOf(p.id) })) : [];
  if (car) { const c = view.car(); if (ride) view.fogGo(1); else c?.exit(); for (let i = 0; i < 60 && (c?.on || c?.fogged) && c.mist < 1; i++) await wait(40); crossCover(cover, await view.snapCar(), c?.night ?? 1, plazaNight()); if (!ride && pals.length) await wait(350); /* 친구 화면이 차를 다 찍을 때까지 채널에 남음 */ } // 🌫️ 안개가 다 짙어진 뒤에 덮음
  const foot = !car && !stay && mode === 'walk'; if (foot) crossCover(cover, null, 1, plazaNight(), false, true); // 🌫️ 집 없는 사람은 돌아올 때도 안개 (4-4장)
  await shutHere(undefined, car || foot); // 열쇠 구멍 모양으로 닫힘 → 그대로 '광장으로 가는 중' 열쇠 화면
  cover.classList.add('to-plaza'); // 덮개 바탕을 비워 열쇠 구멍 너머로 광장이 보이게
  keyStep(2);
  if (cold && !stay) await warmCold();
  if (!car || stay) document.body.classList.remove('home-on'); // 🚗 차로 오면 광장 그림을 올린 뒤에 (아래)
  const model = mode === 'model' && !villBack?.npc, front = villBack?.plaza; villBack = null;
  mode = 'own';
  const isle = car && !stay && addon('iride')?.canBack?.() ? addon('iride') : null; isle?.setComing(true); // 🌉 새 광장 섬: 다리를 건너와 그대로 직접 운전 (island/plazaRide.js comeBack)
  const mod = car && !stay && !isle ? await import('../village/plazaDrive.js').catch(() => null) : null;
  if (!stay) plazaApi.jump?.(mod ? mod.homeSpot(seat).p : front || (model ? REALTY_FRONT : GARAGE_FRONT)); // 내 집 = 섬 전시대 앞 · 모델 하우스 = 부동산 진열창 앞 (카메라도 거기로)
  keyStep(3);
  plazaApi.sendInfo?.();
  if (stay) { cover.classList.remove('on', 'key-shut', 'key-done', 'fade-out', 'to-plaza'); line?.off(); stormOff(cover); moving = false; return; } // ⚡ 다른 화면이 바로 가져감 — 기다리지 않음
  const since = performance.now(); let why = '', came = null;
  if (mod) { const f = plazaApi.view.figs.get(plazaApi.myId()); if (f) f.yaw = mod.homeSpot(seat).yaw; document.body.classList.add('trip-on'); came = new Promise((end) => { trip = mod.plazaTrip({ way: 'in', id: carId, lk: ride ? ride.lk || 0 : myLook(carId), look: myEquip(), seat, pals, onEnd: end }); hidePals(pals); trip.hold(); }); // 🚗 다리 위에 세워 두고
    trip.frame(); await warmScenes(world.renderer, [{ scene: world.scene, cam: world.camera, view: true }], () => cutAt <= since).catch((e) => console.warn('[광장] 그림 준비', e)); } // 🎁 다리에서 보이는 광장을 조금씩 올림 (한 번에 올리면 안개가 끊김)
  if (isle) {
    document.body.classList.add('trip-on');
    try {
      let end; came = new Promise((r) => { end = r; }); trip = await isle.comeBack(ride, end); trip.after(world.camera);
      await warmScenes(world.renderer, [{ scene: world.scene, cam: world.camera, view: true }], () => cutAt <= since).catch((e) => console.warn('[광장] 그림 준비', e));
    } catch (e) { console.error(e); came = null; isle.setComing(false); isle.stow(); endTrip(); }
  }
  document.body.classList.remove('home-on');
  for (const q = performance.now(); !world.isWarm && performance.now() - q < 6000;) await new Promise((r) => requestAnimationFrame(r)); // 집에서 시작한 날: 광장이 처음 그려질 때까지
  await plazaSettled(); // 광장 3D가 다시 부드럽게 돌 때까지 막 뒤에서 기다림
  keyStep(4); for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
  keyStep(5);
  await wait(Math.max(80, KEY_MIN - (performance.now() - t0)));
  if (isle && trip && !(await trip.ready())) { endTrip(); came = null; if (cutAt > since) why = 'cut'; else if (ride) hud.toast('친구 차를 못 만나서 전시대 앞에 내렸어요', 2400); }
  if (trip) await crossArrive(cover, await trip.snap());
  if (cutAt > since) trip?.cut(); else trip?.go(); // 눈이 걷히면서 바로 달림
  await keyOpen(); // '찰칵' → 열쇠 구멍 모양으로 광장이 열림
  cover.classList.remove('on', 'key-shut', 'key-done', 'fade-out', 'to-plaza');
  if (came) { why = await came; endTrip(why !== 'cut'); }
  moving = false;
  if (why === 'cut') return;
  if (model && !stay) { if (!quiet) addon('realty')?.reopen?.(modelId); } // 부동산 창을 그 집으로 다시 열기
  else if (!quiet && !isle) hud.toast(front ? '광장으로 나왔어요' : '🏓 광장으로 나왔어요 · 섬 전시대 앞', 1800);
}

// 광장 왼쪽 아래 버튼: 집이 있으면 '🏠 내 집' · 손님·집 없는 사람은 '🏘️ 마을 가기' (12/22 사용자)
let btnKey = '';
function renderBtn() {
  const b = $('btn-home');
  if (!b) return;
  const has = account.home?.house, key = !HOME_OPEN /* 🚧 내 집 닫힘이면 숨김 */ ? 'shut' : !account.loggedIn || (account.home && !has) ? 'walk' : 'home';
  if (key === btnKey) return;
  btnKey = key; if (account.home) noteHouse(has);
  b.classList.toggle('hidden', key === 'shut');
  b.textContent = key === 'walk' ? '🏘️ 마을 가기' : '🏠 내 집';
}
$('btn-home')?.addEventListener('click', () => { playUI('click'); enter(); });
// 🔑 [🏠 내 집]에 마우스를 올리거나 누르는 순간 집 화면 코드를 미리 받아 둠 (열쇠 화면 시간 줄이기)
let preHome = null;
const prefetchHome = () => {
  if (preHome) return;
  const vq = new URLSearchParams(location.search).get('village') ?? '1'; // 기본 = ❄️ 겨울 마을 (12/22)
  preHome = Promise.all([import('./homeView.js'), vq === 'flat' ? import('./homeVillage.js') : vq === 'hill' ? import('./homeHill.js') : vq !== '0' ? import('./homeWinter.js') : null]).catch(() => { preHome = null; });
};
for (const ev of ['pointerenter', 'pointerdown', 'focus']) $('btn-home')?.addEventListener(ev, prefetchHome);

// 🏠✨ 광장에서 보이는 먼 마을: 접속한 사람 집에 불빛 (village.md 27장) — 3초마다 받은 광장 명단만 봄 · 집 목록은 처음 한 번 + 내 집이 바뀌면 + 10분마다 서버에서
const FAR_HOMES = 600000;
let farAt = -1e9, farMine = '', farBusy = false;
async function farTick() {
  if (document.hidden || inHome || moving || !plazaApi.view) return;
  const my = account.loggedIn ? `${account.home?.house || ''}${account.home?.lot || ''}` : '', now = performance.now();
  if (!farBusy && (now - farAt > FAR_HOMES || (my !== farMine && now - farAt > 5000))) {
    farBusy = true; farAt = now; farMine = my;
    const h = await loadHomes().catch(() => null); farBusy = false;
    if (h) homesAll = h; else farAt = performance.now() - FAR_HOMES + 60000; // 안 되면 1분 뒤 다시
    if (inHome || moving) return;
  }
  const on = plazaApi.online?.() || new Set(); if (account.loggedIn) on.add(myNick());
  farLights.set(layVillage(busyVillage(), homesAll, claims(), on).filter((h) => h.on).map((h) => h.lot));
}
if (FAR_ON) setInterval(farTick, 3000);

function frame() {
  trip?.frame();
  // 로그인한 사람은 집이 있는지 한 번 알아 둠 (버튼 글자 — 안 되면 30초 뒤 다시)
  if (HOME_OPEN && account.loggedIn && !account.home && !homeLoad.busy && performance.now() - homeLoad.at > 30000) {
    homeLoad.busy = true; homeLoad.at = performance.now();
    loadHome().catch(() => {}).finally(() => { homeLoad.busy = false; });
  }
  renderBtn();
}

setInterval(() => { if (backTo && !inHome && !moving && !plazaApi.seat?.() && !plazaApi.busy?.()) backTo = null; }, 1500); // 자리에서 내려와 광장을 다니면 잊음
async function goBack() {
  const b = backTo, why = busyWhy(); if (!b || inHome || moving) return;
  if (why) { hud.toast(why, 2200); return; }
  if (b.m !== 'model' && account.loggedIn && !account.home) await loadHome().catch(() => {});
  if (b.at) { // 🏓 쉼터에서 떠났으면 집 안을 거치지 않고 바로 그 자리로
    const own = account.loggedIn && b.m !== 'model' && HOUSE_PLANS.find((q) => q.id === account.home?.house);
    await go(own || (b.m === 'model' && HOUSE_PLANS.find((q) => q.id === b.id)) || HOUSE_PLANS[0], own ? 'own' : b.m === 'model' ? 'model' : 'walk', { at: b.at, n: b.n });
    return;
  }
  if (b.m === 'walk' || (b.m !== 'model' && account.home?.house)) await enter(); else await visit(b.m === 'model' ? b.id : HOUSE_PLANS[0].id);
  if (b.out && inHome && mode === 'own' && !moving && view?.canOut()) swapDoor('out');
}
// 지금 자리로 돌아올 표 { m, id, out, n 마을 번호, at 쉼터에 있었으면 그 자리 }
const backTicket = () => {
  if (villBack?.plaza) return null; // 🥖 빵집 안이었으면 광장 그대로
  if (mode === 'model' && villBack?.npc) return { m: 'walk', id: '', out: true, n: villBack.n, at: villBack.at }; // 🏠 단골 집에 있었으면 그 집 앞으로
  const out = !!view?.isOut(), p = out ? view.myPos() : null;
  return { m: mode, id: modelId, out: !!view?.isAway(), n: spot?.n || 0, at: p && Math.hypot(p.x - PARK_TABLE[0], p.z - PARK_TABLE[1]) < 6 ? [p.x, p.z] : null };
};
registerAddon({
  id: 'home',
  key: 'hm', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 1 = 내 집에 있음
  state: () => (inHome ? (mode === 'model' || mode === 'walk' ? 2 : mode === 'visit' ? 3 : 1) : null), // 1 = 내 집 · 2 = 🏡 모델 하우스 구경 · 3 = 🚪 친구 집에 놀러 감
  clean: (v) => (v === 1 || v === 2 || v === 3 ? v : null),
  away: (p) => (plazaApi.watching?.() ? p.wt !== plazaApi.watching() : !!p.hm || inTrip.has(p.id)), // 👀 쉼터 경기장 안에선 같이 보는 사람만 // 광장에서 그 사람 캐릭터를 안 그림
  whoRow: (p) => (p.wt ? { where: '👀 마을 탁구 쉼터에서 관전 중' } : p.hm === 1 ? homeRow(p)
    : p.vo ? { where: VO[p.vo] } : p.hm === 2 ? { where: '🏡 집 구경 중' } : p.hm === 3 ? { where: '🚪 친구 집에 놀러 감' } : null),
  crossOk, crossReady, crossTown, crossDrive: (...a) => crossDrive(...a).catch((e) => console.error(e)),
  calm: () => inHome && !moving && !entry && !trip && !shop && !shopBusy && !shelter.playing && !shooting() && !/ (key-shut|key-closing|storm-shut|to-plaza|tt-go|editing|tanking|picking) /.test(` ${cover.className} `), // 🌅 대단장 창이 떠도 되나 (ui/login.js)
  leave: () => (inHome ? leave() : null), // 🌅 대단장 바로 가기: 광장으로 나간 뒤
  visit, toVillage, enterBakery, needPlaza, prepare: prepareEntry, arrive: arriveEntry, drop: dropEntry, startIfDue, // 🚪 접속 (ui/entrySplash.js, main.js)
  spots: { garage: () => (HOME_OPEN ? plazaApi.walkNear(GARAGE_FRONT, () => openShowChoice(() => enter(true))) : hud.toast(HOME_CLOSED_MSG, 2200)) }, // 🚗 섬 전시대 누르기 = [차 강화하기]·[겨울 마을 출발] 고르는 창 (12/25 사용자, carup.md) → 출발 = 고른 차를 타고 마을로 (26장)
  takesOver: () => !!trip, noWalk: () => !!trip || shelter.joining,
  yieldTo: () => { // ⚡ 빠른 매치 GO 등 다른 일이 화면을 가져갈 때
    cutAt = performance.now(); rideAsk.cancel(); trip?.cut();
    if (!inHome) return;
    shelter.cut(); shutShop();
    const b = backTicket();
    leave(true, true); backTo = b;
  },
  // 경기 뒤 자리 판: 마을(집)에서 빠른 매치로 왔으면 그리로 돌아가기 (village.md 21장)
  afterBtn: (st, after) => (after && backTo ? `<button class="big" data-pzt="ad:home:back">${backTo.out ? '🏘️ 마을로 돌아가기' : '🏠 집으로 돌아가기'}</button>` : ''),
  panelClick: (k) => { if (k === 'back') goBack(); },
  toShelter, roomEnd: (r) => shelter.end(r),
  hearCall: (t, need) => { // 📣 '구해요': 집·마을에 있는 동안 (광장 띠는 가려짐)
    if (!inHome) return false;
    if (isVt(t) && view?.isOut() && vtOf(spot?.n || 0) === t && !shelter.playing) { hud.toast(`🏓 탁구 쉼터에서 ${need} 구해요!`, 3600); playUI('turn'); }
    return true;
  },
  frame,
  hidden: renderBtn,
});

// 🚪 집 코드 (5단계): 내 집에 있는 동안만 · 친구 화면의 [🚪 놀러 가기]가 이 코드로 집 채널에 들어옴 (⚠️ 칸 이름 'hc' 바꾸지 않기)
//  + 📩 초대 메시지 'hinv' (5-2, R9: 광장 채널로 그 사람에게만)
registerAddon({ id: 'homeDoor', key: 'hc', state: () => (inHome && mode === 'own' ? hostCode : null), clean: cleanCode, msgKind: 'hinv', onMsg: onInvite });
// 🚪 5-2 문 규칙 (⚠️ 칸 이름 'hdr'·숫자 바꾸지 않기): 1 누구나 · 2 두드리기 · 3 잠금
registerAddon({ id: 'homeDoorRule', key: 'hdr', state: () => (inHome && mode === 'own' ? door : null), clean: cleanDoor });
// 🏘️ 마을 자리 (⚠️ 칸 이름 'vl' 바꾸지 않기): 내 집에 있는 동안 '마을 번호:땅'
registerAddon({ id: 'homeSpot', key: 'vl', state: () => (inHome && mode === 'own' ? spotKey(spot) : null), clean: cleanSpot });
// 🏘️ 마을 바깥에 나와 있음 (⚠️ 칸 이름 'vo' 바꾸지 않기)
registerAddon({ id: 'homeOut', key: 'vo', state: () => (inHome && vill ? (view?.inStore() ? 2 : 1) : null), clean: (v) => (v === 1 || v === 2 ? v : null), where: () => { const p = view?.isOut() && view.myPos(); return p ? villagePlace(p.x, p.z) : ''; } }); // where = 📍 왼쪽 위 곳 이름(quietHud.js) · 1 마을 · 2 가구점 안
// 🗺️ 지도 (docs/dev/map.md): 마을 길을 걷는 동안만 열림 · house = 내 집 자리(지도에 '내 집')
registerAddon({
  id: 'homeMap', out: () => !!view?.isOut(),
  ok: () => { if (!outNow() || shooting() || shop || shopBusy || shelter.playing || view.inStore()) return false; const w = view.walkInfo(); return !!w && !w.ride && !w.carried && !w.train; },
  go: (p) => !!view?.mapWalk(p), pos: () => { const p = view.myPos(); return [p.x, walkY(p.x, p.z), p.z]; },
  house: () => { const l = account.home?.house && LOTS.find((q) => q.id === (spot?.lot || account.home.lot)); return l ? [l.x, l.y + 5, l.z] : null; },
});
// 👀 쉼터 경기를 관전 중 (⚠️ 칸 이름 'wt' 바꾸지 않기): 그 탁구대 번호 — 같은 번호끼리만 경기장 안에서 서로 보임
registerAddon({ id: 'shelterWatch', key: 'wt', state: () => plazaApi.watching?.() || null, clean: (v) => (isVt(v) ? v : null) });
// 👥 광장 사람 목록에서 '🏠 집에 있음' 줄 — 문 규칙대로 버튼 (초대받았으면 5분 동안 잠금·두드리기 없이)
function homeRow(p) {
  const at = p.vo ? VO[p.vo] : '🏠 집에 있음';
  if (!p.hc || !HOME_OPEN) return { where: at };
  const d = p.hdr || 1, inv = invOk(p.id);
  if (d === 3 && !inv) return { where: `${at} · 🔒 잠김` };
  if (d === 2 && !inv) return { where: at, btn: '🔔 문 두드리기', go: () => visitFriend(p) };
  return { where: inv && d !== 1 ? `${at} · 📩 초대받음` : at, btn: '🚪 놀러 가기', go: () => visitFriend(p) };
}

export const homeDebug = { toVillage, enterBakery, get api() { return view; }, sendHome, rideAsk, shelter, get trip() { return trip; }, garage: (dx = 0, dz = 0) => plazaApi.jump([GARAGE_FRONT[0] + dx, GARAGE_FRONT[1] + dz]), petCat: (id) => onCatClick(id || view?.catIds()[0]), enter, visit, visitFriend, leave, get people() { return people; }, get hostCode() { return hostCode; }, get admit() { return [...admit]; }, get knocks() { return [...knocks.keys()]; }, setDoor, letIn, kick, sendInv, get door() { return door; }, get mode() { return mode; }, get view() { return view?.debug; }, get inHome() { return inHome; } };
