// 🏢 부동산 창 — 집 8채(원룸 3 · 투룸 3 · 쓰리룸 2) 고르기 · 돌아가는 3D 미리보기 · 가격 · [🔑 이 집 사기] (docs/dev/home.md 7단계)
// 광장 서쪽 섬 부동산 건물을 누르면 열림(plazaRealty.js). 집 모양은 plans.js(시안 0단계와 같은 것), 가격은 rules.js.
// ✅ 12/15 사용자: 집은 한 채만(새로 사면 이사, 코인은 안 돌려줌) · 크기 순서 없이 아무거나 바로.
import * as THREE from 'three';
import { watchIcons } from '../../emojiIcons.js';
import { account, buyHome, loadHome, myEquip } from '../../account.js';
import { renderMe } from '../../ui/login.js';
import { QUIET_M } from '../../ui/state.js';
import { hud } from '../../ui/hud.js';
import { playUI } from '../../audio.js';
import { addon } from '../../ui/plazaAddons.js';
import { IS_TEST } from '../../net.js';
import { houseKit } from './homeBuild.js';
import { buildRoof } from './roofs.js';
import { lodgeOf } from './lodgeSkin.js';
import { LOOK } from '../village/facade.js';
import { HOUSE_PLANS } from './plans.js';
import { HOUSE_PRICE, SIZE_NAME } from './rules.js';

const css = `
#realty { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.55); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#realty.open { display: flex; }
#realty .box { width: min(900px, calc(100vw - 36px)); max-height: calc(100vh - 64px); max-height: calc(100dvh - 72px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); display: flex; flex-direction: column; border-radius: 22px; background: rgb(17,28,54); border: 1px solid rgba(255,255,255,.18); overflow: hidden; }
#realty .top { display: flex; align-items: center; gap: 10px; padding: 14px 16px 8px; }
#realty h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; min-width: 0; }
#realty h3 small { font: 600 14px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.7); margin-left: 8px; }
#realty button { font: 700 14px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; }
#realty .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; }
#realty .body { display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; padding: 4px 16px 16px; overflow-y: auto; overscroll-behavior: contain; }
#realty .panel { display: block; width: auto; max-height: none; overflow: visible; box-shadow: none; border-radius: 16px; padding: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); min-width: 0; } /* 공용 .panel(base.css) 덮어쓰기 */
#realty .view { position: relative; flex: none; aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; background: linear-gradient(#cfe6f2, #f4ead8); touch-action: none; cursor: grab; }
#realty .view canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#realty .view .hint { position: absolute; left: 8px; bottom: 6px; font-size: 11.5px; color: rgba(40,50,70,.7); pointer-events: none; }
#realty .view .mine { position: absolute; left: 8px; top: 8px; padding: 3px 10px; border-radius: 99px; background: var(--tt-blue, #2f6fd6); font-size: 12.5px; font-weight: 700; display: none; }
#realty .view .mine.on { display: block; }
#realty .view .peek { position: absolute; right: 8px; bottom: 8px; padding: 8px 14px; background: linear-gradient(135deg, #ff9a52, #f06a1f); box-shadow: 0 4px 12px rgba(200,90,20,.35); font-size: 14px; }
#realty .view .peek:hover { filter: brightness(1.06); }
#realty .view .roofbtn { position: absolute; right: 8px; top: 8px; padding: 5px 11px; font-size: 12.5px; background: rgba(20,30,52,.62); box-shadow: inset 0 0 0 1px rgba(255,255,255,.3); }
#realty .info h4 { margin: 10px 0 2px; font: 400 20px Jua, sans-serif; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
#realty .info h4 small { font: 600 13px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.65); }
#realty .info .nt { font-size: 13.5px; color: rgba(255,255,255,.8); line-height: 1.45; }
#realty .info .rooms { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 0; }
#realty .info .rooms span { font-size: 12px; padding: 2px 8px; border-radius: 99px; background: rgba(255,255,255,.1); }
#realty .buy { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
#realty .buy .pr { flex: 1; font: 400 22px Jua, sans-serif; color: var(--tt-ball, #ffb02e); }
#realty .buy .pr small { font: 600 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); margin-left: 6px; }
#realty .buy button { padding: 11px 18px; font-size: 15px; background: var(--tt-red, #e0333c); box-shadow: 0 6px 16px rgba(224,51,60,.35); transition: transform .08s; }
#realty .buy button:active { transform: scale(.96); }
#realty .buy button.sure { background: #f08a24; box-shadow: 0 6px 16px rgba(240,138,36,.4); }
#realty .buy button:disabled { background: rgba(255,255,255,.14); box-shadow: none; color: rgba(255,255,255,.55); cursor: default; }
#realty .warn { margin-top: 8px; font-size: 12.5px; color: #ffd27a; min-height: 1em; line-height: 1.4; }
#realty .list h5 { margin: 4px 0 6px; font: 400 15px Jua, sans-serif; display: flex; justify-content: space-between; }
#realty .list h5 small { font: 600 12px 'Pretendard Variable', sans-serif; color: var(--tt-ball, #ffb02e); }
#realty .list .grp + h5 { margin-top: 12px; }
#realty .grp { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#realty .card { position: relative; padding: 4px 4px 6px; border-radius: 12px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); display: flex; flex-direction: column; align-items: center; gap: 3px; font-weight: 600 !important; font-size: 12px !important; line-height: 1.25; }
#realty .card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 9px; background: linear-gradient(#cfe6f2, #f4ead8); }
#realty .card.on { box-shadow: inset 0 0 0 2px #fff; background: rgba(255,255,255,.16); }
#realty .card .tag { position: absolute; right: 6px; top: 6px; padding: 1px 6px; border-radius: 99px; background: var(--tt-blue, #2f6fd6); font-size: 10.5px; }
#realty .foot .demo { margin-top: 8px; padding: 7px 13px; font-size: 12.5px; background: rgba(255,255,255,.14); }
#realty .foot { margin-top: 10px; font-size: 12px; color: rgba(255,255,255,.62); line-height: 1.5; }
@media (max-width: 680px) { #realty .body { grid-template-columns: 1fr; } }
`;

const ORDER = ['1-A', '1-B', '1-C', '2-A', '2-B', '2-C', '3-A', '3-B'];
const PLANS = ORDER.map((id) => HOUSE_PLANS.find((p) => p.id === id)).filter(Boolean);
const fmt = (n) => n.toLocaleString('ko-KR');
const myHouse = () => account.home?.house || null; // 서버 값(122 pingpong_home_get) — 창을 열 때 불러옴
let homeSt = 'idle', busy = false; // homeSt: 'load' 불러오는 중 · 'ok' · 'err' 서버 안 됨(122 실행 전 등)

let el = null, cur = PLANS[0], sure = false, roofOn = true; // roofOn = 미리보기에 지붕 (끄면 방 배치가 보임)
const thumbs = {}; // id → 그림 주소 (한 번 찍으면 계속 씀)

/* ── 3D 미리보기: 창이 열려 있는 동안만 작은 렌더러 하나 (닫으면 정리) */
let ren = null, scene = null, cam = null, house = null, raf = 0, yaw = -0.35, drag = null, idleAt = 0, fit = null;
function stage() {
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.6));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.9); sun.position.set(-6, 14, 9); scene.add(sun);
  cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 200);
}
function disposeTree(o) {
  o.traverse((m) => {
    m.geometry?.dispose?.();
    // 만화 재질(toon)은 homeBuild가 모아 두고 광장 건물도 같이 씀 → 지우지 않음 (지우면 광장 화면이 다시 준비하느라 끊김)
    for (const mt of [].concat(m.material || [])) if (!mt.isMeshToonMaterial) { mt.map?.dispose(); mt.dispose?.(); } else if (mt.map) mt.dispose(); // 무늬 있는 만화 재질(지붕 등)은 모아 두지 않으니 재질만 지움(무늬 그림은 같이 씀)
  });
}
// 집 한 채 짓기 → { root(가운데가 0인 그룹), span } — 🏠 9단계: 벽 다 메움 + 지붕 얹은 바깥 모습 (roof = 지붕 그룹, [🏠 지붕 벗기기]로 숨김)
function buildHouse(plan) {
  const lodge = lodgeOf(plan.id), kit = houseKit({ closed: true, frontWins: !!lodge, lodge }); // 🏔️ 마을에 서 있는 산장과 같은 겉모습 (앞벽 창까지)
  plan.build(kit);
  const roof = lodge ? lodge.roof() : buildRoof(plan.id); kit.root.add(roof);
  kit.root.traverse((m) => { if (m.userData.eave) m.visible = false; }); // 지붕 없던 때의 처마 판·지붕 뼈대
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const r of kit.rooms) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
  const g = new THREE.Group();
  kit.root.position.set(-(x0 + x1) / 2, 0, -(z0 + z1) / 2);
  const turn = new THREE.Group(); turn.rotation.y = lodge ? -(kit.roadYaw || 0) : 0; turn.add(kit.root); g.add(turn); // 마을처럼 현관(길 쪽)이 앞을 봄
  return { root: g, span: Math.max(x1 - x0, z1 - z0), rooms: kit.rooms, roof, kit };
}
function aim(span) {
  const low = LOOK && roofOn ? 0.52 : 0.95, y = low < 0.9 ? 1.25 : 0.7; // 지붕을 얹고 볼 땐 벽·문이 보이게 낮게, 벗기면 방이 보이게 높게
  const d = span * 2.4 + 4.5;
  const dir = new THREE.Vector3(0, low, 1).normalize();
  cam.position.copy(dir.multiplyScalar(d)).add(new THREE.Vector3(0, y, 0));
  cam.lookAt(0, y, 0);
}
function sizeRen() {
  const c = ren.domElement, w = c.clientWidth | 0, h = c.clientHeight | 0;
  if (w && h && (c.width !== Math.round(w * ren.getPixelRatio()) || c.height !== Math.round(h * ren.getPixelRatio()))) { ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
}
// 목록 그림: 처음 열 때 한 번씩 찍어 둠 (같은 렌더러로, 미리보기 전에)
function makeThumbs() {
  const todo = PLANS.filter((p) => !thumbs[p.id]);
  if (!todo.length) return;
  const keep = [ren.domElement.width, ren.domElement.height];
  ren.setSize(240, 180, false); cam.aspect = 4 / 3; cam.updateProjectionMatrix();
  ren.setClearColor(0xe6ecea, 1); // 그림(jpeg)은 투명이 없으니 연한 바탕색
  for (const p of todo) {
    const h = buildHouse(p);
    h.root.rotation.y = -0.35; scene.add(h.root); aim(h.span);
    ren.render(scene, cam);
    thumbs[p.id] = ren.domElement.toDataURL('image/jpeg', 0.82);
    scene.remove(h.root); disposeTree(h.root);
  }
  ren.setSize(keep[0] / ren.getPixelRatio(), keep[1] / ren.getPixelRatio(), false);
  ren.setClearColor(0x000000, 0);
}
function showRoof() { house.roof.visible = roofOn; house.kit.root.traverse((m) => { if (m.userData.hood) m.visible = roofOn; }); } // 문 위 작은 지붕도 같이
function showHouse(plan) {
  if (house) { scene.remove(house.root); disposeTree(house.root); }
  house = buildHouse(plan);
  scene.add(house.root); aim(house.span); fit = house.span;
  showRoof();
  yaw = -0.35; idleAt = 0;
}
function loop(t) {
  raf = requestAnimationFrame(loop);
  if (!ren || !house || cut?.on) return; // 🔑 집 산 장면이 그림판을 쓰는 중
  sizeRen();
  if (!drag && t > idleAt) yaw += 0.0045; // 손을 떼고 2초 뒤부터 천천히 빙글
  house.root.rotation.y = yaw;
  ren.render(scene, cam);
}
// 🔑 집을 산 순간 장면 (keyCut.js, cutscene.md 4-5장): [정말 살래요]를 묻는 동안 미리 받아서 만들어 둠
let cut = null, cutMod = null, cutReady = null;
const getCut = async () => (cutMod ||= await import('./keyCut.js'));
async function prepCut() {
  const r = ren, plan = cur;
  try { await getCut(); } catch { return; } // 못 받으면 예전처럼 글로만 알림
  if (!sure && !busy || !r || ren !== r || cur !== plan) return;
  cut ||= cutMod.createKeyCut(el.querySelector('.box'), ren); cut.prep(plan, myEquip());
}
async function demo() { // 🧪 테스트 버전에만: 사지 않고 고른 집으로 장면만
  const r = ren, plan = cur; try { await getCut(); } catch { return; } if (!r || ren !== r || cur !== plan || busy) return;
  cut ||= cutMod.createKeyCut(el.querySelector('.box'), ren); cut.play({ plan, look: myEquip(), text: `🎉 ${plan.name}, 내 집이 생겼어요!`, sub: '🧪 미리 보기 — 정말 산 것은 아니에요', enter: goIn, done: giveBack });
}
function giveBack() { const v = el.querySelector('.view'); if (ren) v.prepend(ren.domElement); } // 그림판을 미리보기로
function goIn() { const id = cur.id, v = opt.visit || addon('home')?.visit; opt = {}; closeRealty(); v?.(id); } // 🏡 모델 하우스 구경 · 내 집이면 내 집으로 (plazaHome.js)
function startView() {
  const box = el.querySelector('.view');
  const canvas = document.createElement('canvas');
  box.prepend(canvas);
  ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  ren.outputColorSpace = THREE.SRGBColorSpace;
  ren.setClearColor(0x000000, 0);
  stage();
  makeThumbs();
  sizeRen();
  showHouse(cur);
  raf = requestAnimationFrame(loop);
}
function stopView() {
  cut?.dispose(); cut = null;
  cancelAnimationFrame(raf); raf = 0;
  if (house) { disposeTree(house.root); house = null; }
  if (ren) { ren.dispose(); ren.forceContextLoss?.(); ren.domElement.remove(); ren = null; }
  scene = null;
}

/* ── 창 */
function build() {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'realty';
  const grp = (size) => `<h5>${SIZE_NAME[size]} <small>🪙 ${fmt(HOUSE_PRICE[size])}</small></h5><div class="grp">${PLANS.filter((p) => p.size === size)
    .map((p) => `<button class="card" type="button" data-id="${p.id}"><img alt=""><span>${p.name}</span></button>`).join('')}</div>`;
  el.innerHTML = `<div class="box"><div class="top"><h3>🏢 부동산<small class="now"></small></h3><button class="x" type="button">✕</button></div>
    <div class="body"><div class="panel"><div class="view"><span class="mine">🏠 지금 사는 집</span><span class="hint">끌어서 돌려 보기</span><button type="button" class="roofbtn">🏠 지붕 벗기기</button><button type="button" class="peek">👀 들어가 보기</button></div>
      <div class="info"><h4><span class="nm"></span><small class="sz"></small></h4><div class="nt"></div><div class="rooms"></div></div>
      <div class="buy"><span class="pr"></span><button type="button" class="go"></button></div><div class="warn"></div></div>
    <div class="panel list">${grp(1)}${grp(2)}${grp(3)}
      <div class="foot">🔑 집은 <b>한 채</b>만 가질 수 있어요. 다른 집을 사면 그 집으로 <b>이사</b>해요 (살던 집 코인은 돌려받지 않아요).<br>🏠 산 집은 ${document.documentElement.classList.contains('quiet-hud') ? '광장 오른쪽 위 <b>메뉴</b>에서' : QUIET_M ? '광장 아래 <b>메뉴</b>에서' : '광장 왼쪽 아래 <b>[🏠 내 집]</b> 버튼으로'} 들어가요${QUIET_M ? '.' : ' · 🚧 가구는 가구점에서 사서 집 안에 놓아요.'}${IS_TEST || import.meta.env.DEV ? '<br><button type="button" class="demo">🎬 집 산 장면 보기 (테스트 버전에만, 코인 안 씀)</button>' : ''}</div></div></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'wheel']) el.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') closeRealty(); });
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeRealty();
    const c = e.target.closest('.card');
    if (c) { pick(c.dataset.id); return; }
    if (e.target.closest('.go')) onBuy();
    if (e.target.closest('.demo')) demo();
    if (e.target.closest('.roofbtn')) { // 🏠 지붕 벗겨 방 배치 보기 ↔ 🏠 지붕 덮기
      playUI('click'); roofOn = !roofOn; if (house) { showRoof(); aim(house.span); }
      e.target.closest('.roofbtn').textContent = roofOn ? '🏠 지붕 벗기기' : '🏠 지붕 덮기';
      return;
    }
    if (e.target.closest('.peek')) { playUI('click'); goIn(); }
  });
  // 끌어서 돌리기
  const v = el.querySelector('.view');
  // 단추 위에선 끌기 시작 안 함 (포인터를 잡으면 단추 클릭이 안 들어감)
  v.addEventListener('pointerdown', (e) => { if (e.target.closest('.peek, .roofbtn')) return; drag = { x: e.clientX, y0: yaw }; v.setPointerCapture(e.pointerId); v.style.cursor = 'grabbing'; });
  v.addEventListener('pointermove', (e) => { if (drag) yaw = drag.y0 + (e.clientX - drag.x) * 0.012; });
  const up = () => { if (!drag) return; drag = null; idleAt = performance.now() + 2000; v.style.cursor = ''; };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
}
// 방 넓이 (집마다 한 번만 계산)
const areas = {};
function roomAreas(plan) {
  const kit = houseKit(); plan.build(kit);
  const by = {}; let tot = 0;
  for (const r of kit.rooms) { const n = r.name || '거실'; by[n] = (by[n] || 0) + r.area; tot += r.area; }
  disposeTree(kit.root);
  return { by, tot };
}
function render() {
  const mine = myHouse(), owned = mine === cur.id;
  const mp = PLANS.find((p) => p.id === mine);
  const waitSv = account.loggedIn && homeSt !== 'ok';
  el.querySelector('.now').textContent = !account.loggedIn ? '손님은 집을 살 수 없어요' : homeSt === 'load' ? '내 집 확인 중…' : homeSt === 'err' ? '서버 준비 중이에요' : mp ? `지금 사는 집: ${mp.name}` : '아직 집이 없어요';
  el.querySelector('.nm').textContent = cur.name;
  el.querySelector('.sz').textContent = SIZE_NAME[cur.size];
  el.querySelector('.nt').textContent = cur.note;
  el.querySelector('.mine').classList.toggle('on', owned);
  const { by, tot } = areas[cur.id] ||= roomAreas(cur);
  const f1 = (a) => a.toFixed(1).replace('.0', '');
  el.querySelector('.rooms').innerHTML = (Object.keys(by).length > 1 ? Object.entries(by).map(([n, a]) => `<span>${n} ${f1(a)}㎡</span>`).join('') : '') + `<span>바닥 ${f1(tot)}㎡</span>`;
  const price = HOUSE_PRICE[cur.size], coins = account.player?.coins ?? 0;
  el.querySelector('.pr').innerHTML = `🪙 ${fmt(price)}${account.loggedIn ? `<small>내 코인 ${fmt(coins)}</small>` : ''}`;
  const go = el.querySelector('.go');
  go.classList.toggle('sure', sure);
  go.disabled = !account.loggedIn || waitSv || busy || owned || coins < price;
  go.textContent = !account.loggedIn ? '🔒 로그인하면 살 수 있어요' : homeSt === 'load' ? '확인 중…' : homeSt === 'err' ? '🚧 서버 준비 중' : busy ? '사는 중…' : owned ? '🏠 살고 있어요' : coins < price ? '🪙 코인이 모자라요' : sure ? (mine ? '✔ 정말 이사할래요' : '✔ 정말 살래요') : (mine ? '🔑 이 집으로 이사' : '🔑 이 집 사기');
  el.querySelector('.warn').textContent = sure ? (mine ? `⚠️ 지금 집(${mp?.name || mine})은 없어지고 코인은 돌려받지 않아요. 한 번 더 누르면 ${fmt(price)}코인으로 이사해요.` : `한 번 더 누르면 ${fmt(price)}코인으로 사요.`) : '';
  for (const c of el.querySelectorAll('.card')) {
    c.classList.toggle('on', c.dataset.id === cur.id);
    const img = c.querySelector('img'); if (thumbs[c.dataset.id] && img.src !== thumbs[c.dataset.id]) img.src = thumbs[c.dataset.id];
    let tag = c.querySelector('.tag');
    if (c.dataset.id === mine && !tag) { tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = '내 집'; c.appendChild(tag); } else if (c.dataset.id !== mine && tag) tag.remove();
  }
}
function pick(id) {
  const p = PLANS.find((q) => q.id === id);
  if (!p || p === cur) return;
  playUI('click');
  cur = p; sure = false;
  if (ren) showHouse(p);
  render();
}
async function onBuy() {
  if (busy) return;
  if (!sure) { sure = true; playUI('click'); render(); cutReady = prepCut(); return; } // 두 번 눌러야 삼 (실수 막기)
  sure = false; busy = true; render();
  const plan = cur, r = await buyHome(plan.id);
  busy = false;
  if (r.status === 'ok') {
    playUI('coin'); renderMe();
    await Promise.race([cutReady, new Promise((f) => setTimeout(f, 1500))]); // 빨리 두 번 눌렀으면 장면이 준비될 때까지 잠깐
    const lot = account.home?.lot ? `🏘️ 내 땅 ${account.home.lot}번` : '';
    if (cut && ren && cur === plan && el?.classList.contains('open')) cut.play({ plan, look: myEquip(), text: r.moved_from ? `🚚 ${plan.name}, 새 집으로 이사했어요!` : `🎉 ${plan.name}, 내 집이 생겼어요!`, sub: lot, later: opt.moves ? '🏢 더 둘러보기' : '나중에', enter: () => { playUI('click'); goIn(); }, done: giveBack });
    else hud.toast((r.moved_from ? `🚚 ${plan.name}(으)로 이사했어요!` : `🎉 ${plan.name} — 내 집이 생겼어요!`) + (lot && ` · ${lot}`), 3200);
  } else if (r.status === 'same') hud.toast('🏠 이미 이 집에 살고 있어요', 2000);
  else if (r.status === 'coins') { hud.toast(`🪙 코인이 모자라요 (${fmt(r.price)}코인)`, 2200); if (account.player && Number.isFinite(r.coins)) account.player.coins = r.coins; }
  else if (r.status === 'shop_closed') hud.toast('🚨 지금은 상점이 잠시 닫혀 있어요', 2400);
  else if (r.status === 'no_session') hud.toast('🔒 로그인이 풀렸어요. 다시 로그인해 주세요', 2400);
  else hud.toast('잠깐 연결이 안 돼요. 다시 눌러 주세요', 2200);
  if (el?.classList.contains('open')) render();
}
async function fetchHome() {
  if (!account.loggedIn) return;
  if (!account.home) homeSt = 'load';
  else homeSt = 'ok'; // 이미 아는 값으로 먼저 보여 주고 새로 받음
  render();
  const r = await loadHome();
  homeSt = r.status === 'ok' ? 'ok' : account.home ? 'ok' : 'err';
  if (r.status === 'ok' && el?.classList.contains('open')) { const p = PLANS.find((q) => q.id === myHouse()); if (p && cur !== p && !sure && homeSt === 'ok' && firstLoad) { cur = p; if (ren) showHouse(p); } }
  firstLoad = false;
  if (el?.classList.contains('open')) render();
}
let firstLoad = true;

let opt = {}; // 🏘️ 마을에서 열 때 { visit(id) 들어가 보기, onClose, moves = 집을 샀으면 창을 닫을 때 새 집으로 } (plazaHome.js)
export function openRealty(id, o = {}) {
  if (!el) build();
  opt = o;
  const mine = myHouse();
  cur = PLANS.find((p) => p.id === (id || mine)) || cur;
  sure = false; firstLoad = !account.home;
  el.classList.add('open');
  startView();
  render();
  fetchHome();
  if (account.loggedIn) setTimeout(() => getCut().catch(() => {}), 400); // 장면 파일은 창이 뜬 뒤 미리 받아 둠
}
export function closeRealty() {
  if (!el?.classList.contains('open')) return;
  el.classList.remove('open');
  stopView();
  const f = opt.onClose; opt = {}; f?.();
}
export const realtyOpen = () => !!el?.classList.contains('open');
