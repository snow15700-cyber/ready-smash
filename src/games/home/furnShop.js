// 🛋️ 가구점 창 — 분류 탭 + 돌아가는 3D 미리보기 + 아래 고정 구매 줄 (docs/dev/home.md 3단계 · 12/21 사용자 'C안')
// 광장 서쪽 섬 가구점 건물을 누르면 열림(plazaFurn.js). 가구 모양·크기는 furniture.js, 가격은 rules.js, 3D 무대는 furnStage.js.
// [🪙 사기] = 서버 SQL 123(pingpong_furn_buy): 가격은 서버 · 아래 구매 줄에서 [사기] → 같은 자리 [✔ 살래요]로 한 번 더(방금 산 것은 '➕ 하나 더' 한 번에) · 🎁 묶음은 한 번만.
// 🎨 벽지 8 · 바닥 6(SQL 125 → 136): 하나 1,000 · 한 번 사면 모든 방에. 🛋️ 생활 8 · 🏓 탁구장 5 · ❄️ 겨울 오두막 5(겨울 한정 상품) + 세트 묶음.
// ⚡ 빨리 뜨게(12/21): 목록 그림은 미리 찍은 파일(npm run thumbs → src/thumbs/furn/) · 없는 것만 창을 띄운 뒤 한 장씩 · 3D 그림판은 한 번 만들어 계속 씀.
import * as THREE from 'three';
import { watchIcons } from '../../emojiIcons.js';
import { account, buyFurn, loadFurn, loadShop } from '../../account.js';
import { renderMe } from '../../ui/login.js';
import { hud } from '../../ui/hud.js';
import { playBox, playUI } from '../../audio.js';
import { FURNITURE } from './furniture.js';
import { isNeighbor } from '../npc/neighbor.js';
import { NPC } from '../npc/data.js';
import { ask as askNpc } from '../npc/talk.js';
import { FURN_MAX, FURN_NPC, FURN_PRICE, STARTER, SETS, SURF_PRICE } from './rules.js';
import { FURN_CATS, furnThumb } from './furnCats.js';
import { WALLPAPERS, FLOORS } from './surfaces.js';
import { createGift } from './giftBox.js';
import { aim, buildFor, disposeTree, makeStage, shootOne } from './furnStage.js';

const css = `
#furnshop { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.55); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#furnshop.open { display: flex; }
#furnshop .box { position: relative; width: min(940px, calc(100vw - 28px)); height: min(700px, calc(100vh - 56px)); height: min(700px, calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))); display: flex; flex-direction: column; border-radius: 22px; background: rgb(17,28,54); border: 1px solid rgba(255,255,255,.18); overflow: hidden; }
#furnshop .top { display: flex; align-items: center; gap: 10px; padding: 12px 14px 6px 16px; }
#furnshop h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#furnshop h3 small { font: 600 13.5px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.7); margin-left: 8px; }
#furnshop button { font: 700 14px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; }
#furnshop .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; flex: none; }
#furnshop .tabs { display: flex; gap: 6px; padding: 4px 14px 10px; overflow-x: auto; scrollbar-width: none; flex: none; }
#furnshop .tabs::-webkit-scrollbar { display: none; }
#furnshop .tab { flex: none; position: relative; padding: 8px 13px; font-size: 13.5px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); color: rgba(255,255,255,.82); }
#furnshop .tab:hover { background: rgba(255,255,255,.13); }
#furnshop .tab.on { background: #fff; color: rgb(17,28,54); box-shadow: none; }
#furnshop .tab .lim, #furnshop .lim { display: inline-block; margin-left: 5px; padding: 1px 6px; border-radius: 99px; font-size: 10.5px; font-weight: 800; background: #5aa9e6; color: #fff; vertical-align: 1px; }
#furnshop .body { flex: 1; min-height: 0; display: grid; grid-template-columns: 1.05fr 1fr; gap: 12px; padding: 0 14px 10px; }
#furnshop .side, #furnshop .list { min-height: 0; border-radius: 16px; padding: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); min-width: 0; }
#furnshop .side { display: flex; flex-direction: column; overflow-y: auto; }
#furnshop .list { overflow-y: auto; overscroll-behavior: contain; }
#furnshop .view { position: relative; flex: none; aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; background: linear-gradient(#f6ecdc, #e9d6bd); touch-action: none; cursor: grab; }
#furnshop .view canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#furnshop .view .hint { position: absolute; left: 8px; bottom: 6px; font-size: 11.5px; color: rgba(70,50,30,.7); pointer-events: none; }
#furnshop .info h4 { margin: 10px 0 2px; font: 400 20px Jua, sans-serif; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
#furnshop .info h4 small { font: 600 13px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.65); }
#furnshop .info .nt { font-size: 13.5px; color: rgba(255,255,255,.8); line-height: 1.45; }
#furnshop .info .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 0; }
#furnshop .info .tags span { font-size: 12px; padding: 2px 8px; border-radius: 99px; background: rgba(255,255,255,.1); }
#furnshop .info .tags span.lim { background: #5aa9e6; font-size: 12px; margin: 0; }
#furnshop .warn { margin-top: 8px; font-size: 12.5px; color: #ffd27a; min-height: 1em; line-height: 1.4; }
#furnshop .tip { margin: 0 0 8px; font-size: 12.5px; color: rgba(255,255,255,.7); line-height: 1.45; }
#furnshop .tip.lim-tip { padding: 7px 10px; border-radius: 10px; background: rgba(90,169,230,.18); box-shadow: inset 0 0 0 1px rgba(140,195,240,.45); color: #dcefff; }
#furnshop .grp { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#furnshop .card { position: relative; padding: 4px 4px 6px; border-radius: 12px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); display: flex; flex-direction: column; align-items: center; gap: 2px; font-weight: 600 !important; font-size: 12px !important; line-height: 1.25; }
#furnshop .card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 9px; background: #f1e4cf; }
#furnshop .card b { font-weight: 700; color: var(--tt-ball, #ffb02e); font-size: 11.5px; }
#furnshop .card .own { position: absolute; right: 6px; top: 6px; padding: 1px 7px; border-radius: 99px; background: var(--tt-blue, #2f6fd6); font-size: 10.5px; font-weight: 700; }
#furnshop .card.off img { filter: grayscale(.8) opacity(.6); }
#furnshop .card .veil { width: 100%; aspect-ratio: 4 / 3; border-radius: 9px; background: rgba(0,0,0,.28); display: grid; place-items: center; font-size: 26px; color: rgba(255,255,255,.35); }
#furnshop .card.lock img { filter: grayscale(.6) brightness(.75); }
#furnshop .card.on { box-shadow: inset 0 0 0 2px #fff; background: rgba(255,255,255,.16); }
#furnshop .card.pack { width: 100%; flex-direction: row; gap: 10px; padding: 6px 10px 6px 6px; margin-bottom: 8px; text-align: left; background: linear-gradient(135deg, rgba(255,154,82,.22), rgba(240,106,31,.12)); box-shadow: inset 0 0 0 1px rgba(255,176,100,.45); }
#furnshop .card.pack.on { box-shadow: inset 0 0 0 2px #ffcf8a; }
#furnshop .card.pack.set_pong { background: linear-gradient(135deg, rgba(63,111,181,.38), rgba(224,51,60,.16)); box-shadow: inset 0 0 0 1px rgba(140,180,240,.5); }
#furnshop .card.pack.set_winter { background: linear-gradient(135deg, rgba(160,200,235,.28), rgba(217,100,90,.18)); box-shadow: inset 0 0 0 1px rgba(200,225,245,.5); }
#furnshop .card.pack.set_pong.on, #furnshop .card.pack.set_winter.on { box-shadow: inset 0 0 0 2px #fff; }
#furnshop .card.pack img { width: 42%; flex: none; }
#furnshop .card.pack .pt { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; font-size: 13px; }
#furnshop .card.pack .pn { font: 400 17px Jua, sans-serif; }
#furnshop .card.pack .ps { font-size: 11.5px; color: rgba(255,255,255,.72); font-weight: 600; }
#furnshop .card.pack b { font-size: 15px; }
#furnshop .card.pack b s, #furnshop .bar .pr s { font: 600 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.5); margin-left: 6px; }
#furnshop .card .lim-c { position: absolute; left: 6px; top: 6px; padding: 1px 6px; border-radius: 99px; background: #5aa9e6; font-size: 10px; font-weight: 800; }
#furnshop .foot { margin-top: 12px; font-size: 12px; color: rgba(255,255,255,.62); line-height: 1.5; }
/* 아래 고정 구매 줄 — 무엇을 고르든 늘 여기 · [사기] → 같은 자리에 [✔ 살래요] */
#furnshop .bar { flex: none; display: flex; align-items: center; gap: 12px; padding: 10px 14px calc(10px + env(safe-area-inset-bottom)) 16px; background: rgba(255,255,255,.07); border-top: 1px solid rgba(255,255,255,.12); }
#furnshop .bar .bi { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
#furnshop .bar .bn { font: 600 13.5px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.85); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#furnshop .bar .pr { font: 400 22px Jua, sans-serif; color: var(--tt-ball, #ffb02e); white-space: nowrap; }
#furnshop .bar .pr small { font: 600 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); margin-left: 8px; }
#furnshop .bar .ask { display: none; font: 600 14px 'Pretendard Variable', sans-serif; color: #ffe2b8; }
#furnshop .bar.sure .ask { display: block; }
#furnshop .bar.sure .pr, #furnshop .bar.sure .bn { display: none; }
#furnshop .bar .no { display: none; padding: 12px 16px; font-size: 15px; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); }
#furnshop .bar.sure .no { display: block; }
#furnshop .bar .go { min-width: 150px; padding: 12px 20px; font-size: 16px; background: var(--tt-red, #e0333c); box-shadow: 0 6px 16px rgba(224,51,60,.35); transition: transform .08s; }
#furnshop .bar .go:active { transform: scale(.96); }
#furnshop .bar .go:disabled { background: rgba(255,255,255,.14); box-shadow: none; color: rgba(255,255,255,.55); cursor: default; }
#furnshop .bar.sure .go { background: #f08a24; box-shadow: 0 6px 16px rgba(240,138,36,.4); }
@media (max-width: 680px) {
  #furnshop .box { width: calc(100vw - 16px); height: calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); border-radius: 18px; }
  #furnshop .body { display: flex; flex-direction: column; gap: 8px; padding: 0 10px 8px; }
  #furnshop .side { flex: none; flex-direction: row; gap: 10px; padding: 8px; overflow: visible; }
  #furnshop .view { width: 46%; align-self: flex-start; }
  #furnshop .info { flex: 1; min-width: 0; }
  #furnshop .info h4 { margin-top: 0; font-size: 17px; }
  #furnshop .info .nt { font-size: 12.5px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  #furnshop .info .tags, #furnshop .side .warn { display: none; }
  #furnshop .list { flex: 1; padding: 8px; }
  #furnshop .bar .go { min-width: 120px; padding: 12px 14px; font-size: 15px; }
  #furnshop .bar .pr { font-size: 19px; }
}
`;

const fmt = (n) => n.toLocaleString('ko-KR');
const PACK = 'starter';
// 묶음: 스타터팩 + 테마 세트 — 미리보기는 원룸 1-A에 놓은 모습(furnStage.js PACK_SPOTS)
const PACKS = {
  starter: { ...STARTER, name: '🎁 스타터팩', sub: '기본 가구 8개 한 번에', note: '처음 집을 꾸밀 때 딱 좋은 기본 세트예요. 따로 사는 것보다 싸요! (세우는 액자는 따로)' },
  set_pong: { ...SETS.set_pong, sub: '탁구장 가구 5개 한 번에', note: '방을 작은 탁구장으로! 다섯 개를 한 번에 사면 훨씬 싸요.' },
  set_winter: { ...SETS.set_winter, sub: '❄️ 겨울 한정 · 가구 5개 한 번에', note: '불 피운 벽난로 앞 털 러그와 흔들의자 — 포근한 겨울 오두막! 겨울 동안만 파는 한정 상품이에요. 다섯 개를 한 번에 사면 훨씬 싸요.', lim: true },
};
const isPack = (id) => Object.hasOwn(PACKS, id || '');
const byId = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));
const surfById = Object.fromEntries([...WALLPAPERS.map((w) => [w.id, { ...w, kind: 'w' }]), ...FLOORS.map((f) => [f.id, { ...f, kind: 'f' }])]);
const isSurf = (id) => !!surfById[id];
const isLim = (id) => (isPack(id) ? !!PACKS[id].lim : byId[id]?.set === 'winter'); // ❄️ 겨울 한정 상품 (12/21 사용자)
const priceOf = (id) => (isPack(id) ? PACKS[id].price : isSurf(id) ? SURF_PRICE : FURN_PRICE[id]);
// 🏠 이웃의 가구 (npc.md 12장): 못 만난 단골 것 = '???' · 만났지만 부탁이 남음 = 보이기만 함
const lockedFurn = (id) => !!FURN_NPC[id] && !isNeighbor(FURN_NPC[id]), veiled = (id) => lockedFurn(id) && !account.npc?.[FURN_NPC[id]];
const packSum = (id) => PACKS[id].items.reduce((a, f) => a + (FURN_PRICE[f] || 0), 0); // 따로 사면 (스타터 4,400 · 🏓 6,200 · ❄️ 7,750)
const packHad = (id, F) => (id === PACK ? !!F?.starter : !!F?.sets?.includes(id));
const nameOf = (id) => (isPack(id) ? PACKS[id].name : isSurf(id) ? `${surfById[id].kind === 'w' ? '🎨' : '🪵'} ${surfById[id].name}` : `${byId[id].icon} ${byId[id].name}`);

// 분류 탭 (12/21 C안) — 가구 분류는 furnCats.js(집 꾸미기와 같이 씀) · 묶음 카드는 자기 탭에도 한 번 더
const cat = (k) => FURN_CATS.find((c) => c.k === k);
const TABS = [
  { k: 'pack', name: '🎁 묶음', ids: [PACK, 'set_pong', 'set_winter'], tip: '🎁 묶음은 한 사람 한 번만 살 수 있어요 · 따로 사는 것보다 싸요.' },
  cat('base'),
  cat('life'),
  { ...cat('pong'), ids: ['set_pong', ...cat('pong').ids], tip: '🏓 세트로 사면 싸요.' },
  { ...cat('winter'), lim: true, ids: ['set_winter', ...cat('winter').ids], tip: '❄️ <b>겨울 한정 상품</b>이에요 — 겨울 동안만 팔아요. 세트로 사면 싸요.' },
  { ...cat('show'), tip: '🏆 집에 놓으면 내 기록이 저절로 채워져요.' },
  { ...cat('npc'), tip: '숨은 단골의 마지막 부탁까지 들어주면 그 단골의 가구를 살 수 있어요.' },
  { k: 'wall', name: '🎨 벽지', ids: WALLPAPERS.map((w) => w.id), tip: '🎨 한 번 사면 모든 방에 몇 번이든 붙여요.' },
  { k: 'floor', name: '🪵 바닥', ids: FLOORS.map((f) => f.id), tip: '🪵 한 번 사면 모든 방에 몇 번이든 깔아요.' },
];
const tabOf = (id) => TABS.find((t) => t.ids.includes(id))?.k || 'pack';

let el = null, cur = PACK, tab = 'pack', sure = false, busy = false, again = null; // again = 방금 산 가구 (다음은 한 번에)
let fSt = 'idle'; // 가진 가구: 'load' 불러오는 중 · 'ok' · 'err' 서버 안 됨(123 실행 전 등)
const thumbs = {}; // 그림 파일이 없을 때 그 자리에서 찍은 그림 (한 번 찍으면 계속 씀)
const thumbOf = (id) => furnThumb(id) || thumbs[id] || '';

/* ── 3D 미리보기: 그림판은 처음 열 때 한 번 만들고 계속 씀(닫으면 그리기만 멈춤) */
let ren = null, st = null, shown = null, raf = 0, yaw = -0.5, drag = null, idleAt = 0, swingDir = 1;
const shootQ = []; // 그림 파일이 없는 것들 — 창을 띄운 뒤 한 프레임에 한 장씩
function sizeRen() {
  const c = ren.domElement, w = c.clientWidth | 0, h = c.clientHeight | 0;
  if (w && h && (c.width !== Math.round(w * ren.getPixelRatio()) || c.height !== Math.round(h * ren.getPixelRatio()))) { ren.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix(); }
}
function shootNext() {
  const id = shootQ.shift(); if (!id || thumbOf(id)) return;
  const c = ren.domElement, keep = [c.clientWidth, c.clientHeight];
  ren.setSize(240 / ren.getPixelRatio(), 180 / ren.getPixelRatio(), false); st.cam.aspect = 4 / 3; st.cam.updateProjectionMatrix();
  ren.setClearColor(0xf1e4cf, 1);
  shootOne(ren, st, id);
  thumbs[id] = c.toDataURL('image/jpeg', 0.82);
  ren.setClearColor(0x000000, 0);
  ren.setSize(keep[0], keep[1], false); st.cam.aspect = keep[0] / keep[1] || 4 / 3; st.cam.updateProjectionMatrix();
  for (const img of el.querySelectorAll(`.card[data-id="${id}"] img`)) img.src = thumbs[id];
  if (shown) aim(st.cam, shown);
}
let gift = null, lastT = 0; // 🎁 산 순간 상자 (giftBox.js)
function show(id) {
  gift?.end();
  if (shown) { st.scene.remove(shown.root); disposeTree(shown.root); }
  shown = buildFor(id);
  st.scene.add(shown.root); aim(st.cam, shown);
  yaw = shown.swing ? -0.7 : -0.5; swingDir = 1; idleAt = 0;
}
function loop(t) {
  raf = requestAnimationFrame(loop);
  if (!ren || !shown) return;
  if (shootQ.length) shootNext();
  sizeRen();
  if (!drag && t > idleAt) yaw += 0.0045 * swingDir; // 손을 떼고 2초 뒤부터 천천히 빙글
  if (shown.swing) { // 🎨 방 모서리는 안쪽만 보이게 왔다 갔다 (벽 바깥이 안 보이게)
    if (yaw > -0.2) { yaw = -0.2; swingDir = -1; } else if (yaw < -1.25) { yaw = -1.25; swingDir = 1; }
  }
  shown.root.rotation.y = yaw;
  gift?.tick(Math.min(0.1, (t - lastT) / 1000), yaw); lastT = t;
  ren.render(st.scene, st.cam);
}
function startView() {
  if (!ren) {
    const canvas = document.createElement('canvas');
    el.querySelector('.view').prepend(canvas);
    ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    ren.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    ren.outputColorSpace = THREE.SRGBColorSpace;
    ren.setClearColor(0x000000, 0);
    st = makeStage();
  }
  show(cur);
  raf = requestAnimationFrame(loop);
}
function stopView() {
  gift?.end();
  cancelAnimationFrame(raf); raf = 0;
  if (shown) { st.scene.remove(shown.root); disposeTree(shown.root); shown = null; }
}

/* ── 창 */
function cardHtml(id) {
  if (isPack(id)) {
    const P = PACKS[id];
    return `<button class="card pack ${id}" type="button" data-id="${id}"><img alt=""><div class="pt"><div class="pn">${P.name}${P.lim ? '<span class="lim">한정</span>' : ''}</div><div class="ps">${P.sub}</div><b>🪙 ${fmt(P.price)}<s>${fmt(packSum(id))}</s></b></div></button>`;
  }
  if (veiled(id)) return `<button class="card" type="button" data-id="${id}"><span class="veil">?</span><span>???</span></button>`;
  const nm = isSurf(id) ? surfById[id].name : byId[id].name.replace(' · ', ' ');
  return `<button class="card" type="button" data-id="${id}"><img alt=""><span>${nm}</span><b>🪙 ${fmt(priceOf(id))}</b>${isLim(id) ? '<span class="lim-c">한정</span>' : ''}</button>`;
}
function fillList() {
  const T = TABS.find((t) => t.k === tab);
  const packs = T.ids.filter(isPack), rest = T.ids.filter((id) => !isPack(id));
  const list = el.querySelector('.list');
  list.innerHTML = `${T.tip ? `<p class="tip${T.lim ? ' lim-tip' : ''}">${T.tip}</p>` : ''}${packs.map(cardHtml).join('')}${rest.length ? `<div class="grp">${rest.map(cardHtml).join('')}</div>` : ''}
    ${tab === 'pack' ? `<div class="foot">🛋️ 산 가구는 집에서 <b>✏️ 꾸미기</b>로 놓아요 · 집이 없어도 미리 사 둘 수 있어요<br>🚚 다른 집으로 이사하면 놓아 둔 가구는 <b>가진 가구</b>로 돌아와요 — 잃어버리는 것 없어요.</div>` : ''}`;
  list.scrollTop = 0;
  for (const img of list.querySelectorAll('.card img')) { const id = img.closest('.card').dataset.id, u = thumbOf(id); if (u) img.src = u; else if (!shootQ.includes(id)) shootQ.push(id); }
  watchIcons(list);
  for (const b of el.querySelectorAll('.tab')) b.classList.toggle('on', b.dataset.tab === tab);
}
function build() {
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
  el = document.createElement('div'); el.id = 'furnshop';
  el.innerHTML = `<div class="box"><div class="top"><h3>🛋️ 가구점<small class="now"></small></h3><button class="x" type="button">✕</button></div>
    <div class="tabs">${TABS.map((t) => `<button class="tab" type="button" data-tab="${t.k}">${t.name}${t.lim ? '<span class="lim">한정</span>' : ''}</button>`).join('')}</div>
    <div class="body"><div class="side"><div class="view"><span class="hint">끌어서 돌려 보기</span></div>
      <div class="info"><h4><span class="nm"></span><small class="sz"></small></h4><div class="nt"></div><div class="tags"></div><div class="warn"></div></div></div>
      <div class="list"></div></div>
    <div class="bar"><div class="bi"><span class="bn"></span><span class="pr"></span><span class="ask"></span></div><button type="button" class="no">아니요</button><button type="button" class="go"></button></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'wheel']) el.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') { if (sure) { sure = false; render(); } else closeFurnShop(); } });
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeFurnShop();
    const tb = e.target.closest('.tab');
    if (tb) { if (tb.dataset.tab !== tab) { playUI('click'); tab = tb.dataset.tab; fillList(); render(); tb.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return; }
    const c = e.target.closest('.card');
    if (c) { if (veiled(c.dataset.id)) hud.toast('아직 만나지 못한 단골의 가구예요', 2000); else pick(c.dataset.id); return; }
    if (e.target.closest('.no')) { sure = false; playUI('click'); render(); return; }
    if (e.target.closest('.go')) onBuy();
  });
  const v = el.querySelector('.view');
  v.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y0: yaw }; v.setPointerCapture(e.pointerId); v.style.cursor = 'grabbing'; });
  v.addEventListener('pointermove', (e) => { if (drag) yaw = drag.y0 + (e.clientX - drag.x) * 0.012; });
  const up = () => { if (!drag) return; drag = null; idleAt = performance.now() + 2000; v.style.cursor = ''; };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
}
const cells = (m) => Math.max(1, Math.round(m / 0.5));
function render() {
  const pack = isPack(cur), P = PACKS[cur], sf = surfById[cur], it = byId[cur] || sf;
  el.querySelector('.now').textContent = account.loggedIn ? '' : '손님은 구경만 할 수 있어요';
  el.querySelector('.nm').textContent = nameOf(cur);
  el.querySelector('.sz').textContent = pack ? `가구 ${P.items.length}개` : sf ? (sf.kind === 'w' ? '벽지' : '바닥') : it.wall ? '벽 가구' : it.hang ? '천장에 매다는 가구' : it.on ? '바닥 · 책상 위' : it.flat ? '바닥에 까는 러그' : '바닥 가구';
  el.querySelector('.nt').textContent = pack ? P.note : it.note;
  const lim = isLim(cur) ? '<span class="lim">❄️ 겨울 한정 상품</span>' : '';
  el.querySelector('.tags').innerHTML = lim + (pack
    ? P.items.map((id) => `<span>${byId[id].icon} ${byId[id].name.replace(/ · .*/, '')}</span>`).join('')
    : sf ? `<span>🏠 방마다 골라 ${sf.kind === 'w' ? '붙여요' : '깔아요'}</span><span>♾️ 한 번 사면 모든 방에</span>`
    : it.hang ? '<span>📐 바닥 1칸 위 천장에 매달아요</span><span>🚶 길을 막지 않아요 · 밑에 탁자 OK</span>'
    : `<span>📐 ${it.wall ? `벽 ${cells(it.w)}칸` : `${cells(it.w)}×${cells(it.d)}칸`} (${it.w}${it.wall ? '' : `×${it.d}`}m)</span><span>↕ 높이 ${it.h}m</span>`);
  const price = priceOf(cur), coins = account.player?.coins ?? 0;
  el.querySelector('.bn').textContent = nameOf(cur) + (isLim(cur) ? ' · 겨울 한정' : '');
  el.querySelector('.pr').innerHTML = `🪙 ${fmt(price)}${pack ? `<s>${fmt(packSum(cur))}</s>` : ''}${account.loggedIn ? `<small>내 코인 ${fmt(coins)}</small>` : ''}`;
  el.querySelector('.ask').textContent = `${nameOf(cur)} — 🪙 ${fmt(price)}코인으로 살까요?`;
  const F = account.furn, have = F?.furn || {}, n = pack ? 0 : have[cur] || 0;
  const had = (pack && packHad(cur, F)) || (sf && n > 0), off = !!F?.off?.includes(cur), full = !pack && !sf && n >= FURN_MAX, lock = lockedFurn(cur);
  const wait = account.loggedIn && fSt !== 'ok';
  const total = Object.entries(have).reduce((a, [k, v]) => a + (isSurf(k) ? 0 : v), 0), surfN = Object.keys(have).filter((k) => isSurf(k) && have[k] > 0).length;
  if (account.loggedIn) el.querySelector('.now').textContent = fSt === 'load' ? '가진 가구 확인 중…' : fSt === 'err' ? '서버 준비 중이에요' : `가진 가구 ${total}개${surfN ? ` · 벽지·바닥 ${surfN}개` : ''}`;
  const go = el.querySelector('.go');
  if (sure && (!account.loggedIn || wait || busy || lock || had || off || full || coins < price)) sure = false;
  el.querySelector('.bar').classList.toggle('sure', sure);
  go.disabled = !account.loggedIn || wait || busy || lock || had || off || full || coins < price;
  go.textContent = !account.loggedIn ? '🔒 로그인하면 살 수 있어요' : fSt === 'load' ? '확인 중…' : fSt === 'err' ? '🚧 서버 준비 중' : busy ? '사는 중…'
    : had ? (sf ? '✔ 가지고 있어요' : '✔ 이미 샀어요') : off ? '판매 중지' : lock ? '아직 살 수 없어요' : full ? `${FURN_MAX}개까지` : coins < price ? '🪙 코인이 모자라요'
    : sure ? '✔ 살래요' : again === cur ? '➕ 하나 더 사기' : '🪙 사기';
  el.querySelector('.warn').textContent = had && sf ? `🎨 이미 가지고 있어요 — 집 ✏️ 꾸미기에서 어느 방에든 ${sf.kind === 'w' ? '붙여요' : '깔아요'}.`
    : had ? `${P.name}은 한 사람 한 번만 살 수 있어요. 더 필요한 가구는 하나씩 사요.`
    : lock ? `${NPC[FURN_NPC[cur]].name}의 마지막 부탁까지 들어주면 살 수 있어요.`
    : n ? `🛋️ 지금 ${n}개 가지고 있어요.` : '';
  for (const c of el.querySelectorAll('.card')) {
    const id = c.dataset.id;
    c.classList.toggle('on', id === cur);
    c.classList.toggle('off', !!F?.off?.includes(id)); c.classList.toggle('lock', lockedFurn(id));
    const tag = isPack(id) ? (packHad(id, F) ? '✔ 샀어요' : '') : isSurf(id) ? (have[id] ? '✔' : '') : have[id] ? `×${have[id]}` : '';
    let t = c.querySelector('.own');
    if (tag && !t) { t = document.createElement('span'); t.className = 'own'; c.appendChild(t); }
    if (t) { if (tag) t.textContent = tag; else t.remove(); }
  }
}
async function onBuy() {
  if (busy) return;
  if (!sure && again !== cur) { sure = true; playUI('click'); render(); return; } // 한 번 더 확인 — [✔ 살래요]가 같은 자리에 (방금 산 것은 '하나 더' 한 번에)
  sure = false; busy = true; render();
  const id = cur, r = await buyFurn(id);
  busy = false;
  if (r.status === 'ok') {
    playUI('coin'); renderMe(); bought++; if (raf && shown && cur === id) { (gift ||= createGift()).start(st.scene, shown); playBox(); } again = isPack(id) || isSurf(id) ? null : id;
    hud.toast(isPack(id) ? `${PACKS[id].name} — 가구 ${PACKS[id].items.length}개가 들어왔어요!` : isSurf(id) ? `${surfById[id].kind === 'w' ? '🎨' : '🪵'} ${surfById[id].name}을(를) 샀어요! 모든 방에 쓸 수 있어요` : `🛋️ ${byId[id].name.replace(/ · .*/, '')}을(를) 샀어요! (가진 ${r.furn?.[id] || 1}개)`, 2600);
  } else if (r.status === 'coins') { hud.toast(`🪙 코인이 모자라요 (${fmt(r.price)}코인)`, 2200); if (account.player && Number.isFinite(r.coins)) account.player.coins = r.coins; }
  else if (r.status === 'had' && isSurf(id)) { hud.toast('🎨 이미 가지고 있어요', 2000); if (account.furn) account.furn.furn[id] = 1; }
  else if (r.status === 'had') { hud.toast(`${PACKS[id]?.name || '묶음'}은 이미 샀어요`, 2000); if (account.furn) { if (id === PACK) account.furn.starter = true; else (account.furn.sets ||= []).push(id); } }
  else if (r.status === 'max') hud.toast(`${FURN_MAX}개까지 가질 수 있어요`, 2000);
  else if (r.status === 'locked') hud.toast('마지막 부탁까지 들어준 단골의 가구만 살 수 있어요', 2400);
  else if (r.status === 'bad' && FURN_NPC[id]) hud.toast('아직 준비 중이에요. 조금만 기다려 주세요', 2400); // SQL 192 실행 전
  else if (r.status === 'off') hud.toast('지금은 판매 중지된 가구예요', 2000);
  else if (r.status === 'shop_closed') hud.toast('🚨 지금은 상점이 잠시 닫혀 있어요', 2400);
  else if (r.status === 'no_session') hud.toast('🔒 로그인이 풀렸어요. 다시 로그인해 주세요', 2400);
  else hud.toast('잠깐 연결이 안 돼요. 다시 눌러 주세요', 2200);
  if (el?.classList.contains('open')) render();
}
async function fetchFurn() {
  if (!account.loggedIn) return;
  fSt = account.furn ? 'ok' : 'load'; // 이미 아는 값으로 먼저 보여 주고 새로 받음
  render();
  if (!account.shop) loadShop().then(() => { if (ren && byId[cur]?.show && el?.classList.contains('open')) show(cur); }).catch(() => {}); // 🏓 벽걸이 미리보기 = 내 탁구채
  const r = await loadFurn();
  fSt = r.status === 'ok' || account.furn ? 'ok' : 'err';
  if (el?.classList.contains('open')) render();
}
function pick(id) {
  if (id === cur || (!isPack(id) && !byId[id] && !isSurf(id))) return;
  playUI('click');
  cur = id; sure = false;
  if (ren) show(id);
  render();
}

let onShut = null, bought = 0; // 🏘️ 마을에서 열 때 (plazaHome.js) onClose(이번에 산 개수)
export function openFurnShop(id, { onClose = null } = {}) {
  if (!el) build();
  if (!el.classList.contains('open')) bought = 0;
  onShut = onClose;
  if (el.classList.contains('open')) { if (id) { if (tabOf(id) !== tab) { tab = tabOf(id); fillList(); } pick(id); } return; } // 이미 열려 있으면 고르기만
  if (id && (isPack(id) || byId[id] || isSurf(id))) cur = id;
  if (veiled(cur)) cur = PACK;
  askNpc();
  tab = tabOf(cur);
  sure = false; again = null;
  el.classList.add('open');
  fillList();
  render();
  // 3D는 창이 먼저 그려진 다음 프레임에 (창이 바로 뜨게)
  requestAnimationFrame(() => setTimeout(() => { if (el.classList.contains('open') && !raf) startView(); }, 0));
  fetchFurn();
}
export function closeFurnShop() {
  if (!el?.classList.contains('open')) return;
  el.classList.remove('open');
  stopView();
  const f = onShut; onShut = null; f?.(bought);
}
export const furnShopOpen = () => !!el?.classList.contains('open');
