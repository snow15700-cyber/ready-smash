// 🛋️ 가구점 창 — 🎁 스타터팩 + 가구 9개 구경 · 돌아가는 3D 미리보기 · 가격 (docs/dev/home.md 3단계 ①)
// 광장 서쪽 섬 가구점 건물을 누르면 열림(plazaFurn.js). 가구 모양·크기는 furniture.js, 가격은 rules.js.
// [🪙 사기] = 서버 SQL 123(pingpong_furn_buy, 3단계 ②): 가격은 서버 · 두 번 눌러야 삼(방금 산 것은 '➕ 하나 더' 한 번에) · 🎁 스타터팩은 한 번만.
// 🎨 벽지 8 · 바닥 6(3단계 ④-2, SQL 125 → 136 값 2배): 하나 1,000 · 하나만 가짐(한 번 사면 모든 방에) · 미리보기 = 작은 방 모서리(벽 2장 + 바닥).
// 🛋️ 새 가구(3-5단계, SQL 136): 생활 8 · 🏓 탁구장 5 · ❄️ 겨울 오두막 5 + 세트 묶음(set_pong·set_winter, 스타터팩처럼 한 번만).
import * as THREE from 'three';
import { watchIcons } from '../../emojiIcons.js';
import { account, buyFurn, loadFurn, loadShop } from '../../account.js';
import { renderMe } from '../../ui/login.js';
import { hud } from '../../ui/hud.js';
import { playUI } from '../../audio.js';
import { houseKit, setGrid, toon, wall, COL } from './homeBuild.js';
import { HOUSE_PLANS } from './plans.js';
import { FURNITURE, makeFurniture } from './furniture.js';
import { FURN_MAX, FURN_PRICE, STARTER, SETS, SURF_PRICE } from './rules.js';
import { NEW_FURNITURE } from './furnitureNew.js';
import { WALLPAPERS, FLOORS } from './surfaces.js';

const css = `
#furnshop { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.55); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#furnshop.open { display: flex; }
#furnshop .box { width: min(900px, calc(100vw - 36px)); max-height: calc(100vh - 64px); max-height: calc(100dvh - 72px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); display: flex; flex-direction: column; border-radius: 22px; background: rgb(17,28,54); border: 1px solid rgba(255,255,255,.18); overflow: hidden; }
#furnshop .top { display: flex; align-items: center; gap: 10px; padding: 14px 16px 8px; }
#furnshop h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; min-width: 0; }
#furnshop h3 small { font: 600 14px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.7); margin-left: 8px; }
#furnshop button { font: 700 14px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; }
#furnshop .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; }
#furnshop .body { display: grid; grid-template-columns: 1.15fr 1fr; gap: 12px; padding: 4px 16px 16px; overflow-y: auto; overscroll-behavior: contain; }
#furnshop .panel { display: block; width: auto; max-height: none; overflow: visible; box-shadow: none; border-radius: 16px; padding: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); min-width: 0; } /* 공용 .panel(base.css) 덮어쓰기 */
#furnshop .view { position: relative; flex: none; aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; background: linear-gradient(#f6ecdc, #e9d6bd); touch-action: none; cursor: grab; }
#furnshop .view canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#furnshop .view .hint { position: absolute; left: 8px; bottom: 6px; font-size: 11.5px; color: rgba(70,50,30,.7); pointer-events: none; }
#furnshop .info h4 { margin: 10px 0 2px; font: 400 20px Jua, sans-serif; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
#furnshop .info h4 small { font: 600 13px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.65); }
#furnshop .info .nt { font-size: 13.5px; color: rgba(255,255,255,.8); line-height: 1.45; }
#furnshop .info .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 0; }
#furnshop .info .tags span { font-size: 12px; padding: 2px 8px; border-radius: 99px; background: rgba(255,255,255,.1); }
#furnshop .buy { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
#furnshop .buy .pr { flex: 1; font: 400 22px Jua, sans-serif; color: var(--tt-ball, #ffb02e); }
#furnshop .buy .pr small { font: 600 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); margin-left: 6px; }
#furnshop .buy button { padding: 11px 18px; font-size: 15px; background: var(--tt-red, #e0333c); box-shadow: 0 6px 16px rgba(224,51,60,.35); transition: transform .08s; }
#furnshop .buy button:active { transform: scale(.96); }
#furnshop .buy button:disabled { background: rgba(255,255,255,.14); box-shadow: none; color: rgba(255,255,255,.55); cursor: default; }
#furnshop .list h5 { margin: 4px 0 6px; font: 400 15px Jua, sans-serif; }
#furnshop .list h5.sh { margin-top: 14px; }
#furnshop .list h5 small { font: 600 11.5px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); margin-left: 4px; }
#furnshop .grp { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#furnshop .card { position: relative; padding: 4px 4px 6px; border-radius: 12px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); display: flex; flex-direction: column; align-items: center; gap: 2px; font-weight: 600 !important; font-size: 12px !important; line-height: 1.25; }
#furnshop .card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 9px; background: #f1e4cf; }
#furnshop .card b { font-weight: 700; color: var(--tt-ball, #ffb02e); font-size: 11.5px; }
#furnshop .card .own { position: absolute; right: 6px; top: 6px; padding: 1px 7px; border-radius: 99px; background: var(--tt-blue, #2f6fd6); font-size: 10.5px; font-weight: 700; }
#furnshop .card.off img { filter: grayscale(.8) opacity(.6); }
#furnshop .buy button.sure { background: #f08a24; box-shadow: 0 6px 16px rgba(240,138,36,.4); }
#furnshop .warn { margin-top: 8px; font-size: 12.5px; color: #ffd27a; min-height: 1em; line-height: 1.4; }
#furnshop .card.on { box-shadow: inset 0 0 0 2px #fff; background: rgba(255,255,255,.16); }
#furnshop .card.pack { flex-direction: row; gap: 10px; padding: 6px 10px 6px 6px; margin-bottom: 12px; text-align: left; background: linear-gradient(135deg, rgba(255,154,82,.22), rgba(240,106,31,.12)); box-shadow: inset 0 0 0 1px rgba(255,176,100,.45); }
#furnshop .card.pack.on { box-shadow: inset 0 0 0 2px #ffcf8a; }
#furnshop .grp + .card.pack, #furnshop h5 + .card.pack { margin-bottom: 8px; }
#furnshop .card.pack.set_pong { background: linear-gradient(135deg, rgba(63,111,181,.38), rgba(224,51,60,.16)); box-shadow: inset 0 0 0 1px rgba(140,180,240,.5); }
#furnshop .card.pack.set_winter { background: linear-gradient(135deg, rgba(160,200,235,.28), rgba(217,100,90,.18)); box-shadow: inset 0 0 0 1px rgba(200,225,245,.5); }
#furnshop .card.pack.set_pong.on, #furnshop .card.pack.set_winter.on { box-shadow: inset 0 0 0 2px #fff; }
#furnshop .card.pack img { width: 42%; flex: none; }
#furnshop .card.pack .pt { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; font-size: 13px; }
#furnshop .card.pack .pn { font: 400 17px Jua, sans-serif; }
#furnshop .card.pack .ps { font-size: 11.5px; color: rgba(255,255,255,.72); font-weight: 600; }
#furnshop .card.pack b { font-size: 15px; }
#furnshop .card.pack b s, #furnshop .buy .pr s { font: 600 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.5); margin-left: 6px; }
#furnshop .foot { margin-top: 10px; font-size: 12px; color: rgba(255,255,255,.62); line-height: 1.5; }
@media (max-width: 680px) { #furnshop .body { grid-template-columns: 1fr; } }
`;

const fmt = (n) => n.toLocaleString('ko-KR');
const PACK = 'starter';
// 묶음: 스타터팩 + 테마 세트 — 미리보기는 원룸 1-A에 놓은 모습 (spots = [id, x, z, 돌림, 높이])
const PACKS = {
  starter: { ...STARTER, name: '🎁 스타터팩', sub: '기본 가구 8개 한 번에', note: '처음 집을 꾸밀 때 딱 좋은 기본 세트예요. 따로 사는 것보다 싸요! (세우는 액자는 따로)',
    spots: [['bed', 1.5, -1.25], ['lamp', 2.25, -2.0], ['tank', -1.0, -1.95], ['deskB', -2.17, 0.5, Math.PI / 2], ['chair', -1.6, 0.5, -Math.PI / 2], ['rug', 0.25, 0.5], ['plant', -2.1, 1.85], ['frame', -2.42, -1.0, Math.PI / 2, 1.6]] },
  set_pong: { ...SETS.set_pong, sub: '탁구장 가구 5개 한 번에', note: '방을 작은 탁구장으로! 다섯 개를 한 번에 사면 훨씬 싸요.',
    spots: [['ppTable', -0.3, 0.2], ['ballLamp', -0.3, 0.2], ['paddleChair', -1.6, -1.5, 0.4], ['netDivider', 1.9, -0.6, Math.PI / 2], ['scoreClock', -0.9, -2.17, 0, 1.55]] },
  set_winter: { ...SETS.set_winter, sub: '겨울 오두막 가구 5개 한 번에', note: '불 피운 벽난로 앞 털 러그와 흔들의자 — 포근한 겨울 오두막! 다섯 개를 한 번에 사면 훨씬 싸요.',
    spots: [['fireplace', -0.9, -1.95], ['furRug', -0.7, -0.4], ['rockingChair', 0.8, -0.6, -Math.PI / 2 - 0.4], ['firewood', -2.15, -1.1, Math.PI / 2], ['wallShelf', -2.42, 0.9, Math.PI / 2, 1.55]] },
};
const isPack = (id) => Object.hasOwn(PACKS, id || '');
const byId = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));
const NEW_IDS = new Set(NEW_FURNITURE.map((f) => f.id));
const surfById = Object.fromEntries([...WALLPAPERS.map((w) => [w.id, { ...w, kind: 'w' }]), ...FLOORS.map((f) => [f.id, { ...f, kind: 'f' }])]);
const isSurf = (id) => !!surfById[id];
const priceOf = (id) => (isPack(id) ? PACKS[id].price : isSurf(id) ? SURF_PRICE : FURN_PRICE[id]);
const packSum = (id) => PACKS[id].items.reduce((a, f) => a + (FURN_PRICE[f] || 0), 0); // 따로 사면 (스타터 4,400 · 🏓 6,200 · ❄️ 7,750)
const packHad = (id, F) => (id === PACK ? !!F?.starter : !!F?.sets?.includes(id));
let el = null, cur = PACK, sure = false, busy = false, again = null; // again = 방금 산 가구 (다음은 한 번에)
let fSt = 'idle'; // 가진 가구: 'load' 불러오는 중 · 'ok' · 'err' 서버 안 됨(123 실행 전 등)
const thumbs = {}; // id → 그림 주소 (한 번 찍으면 계속 씀)

/* ── 3D 미리보기: 창이 열려 있는 동안만 작은 렌더러 하나 (닫으면 정리) — 부동산 창(realEstate.js)과 같은 방식 */
let ren = null, scene = null, cam = null, shown = null, raf = 0, yaw = -0.5, drag = null, idleAt = 0, swingDir = 1;
function stage() {
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.6));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.9); sun.position.set(-6, 14, 9); scene.add(sun);
  cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 200);
}
function disposeTree(o) {
  o.traverse((m) => {
    m.geometry?.dispose?.();
    for (const mt of [].concat(m.material || [])) if (!mt.isMeshToonMaterial) { mt.map?.dispose(); mt.dispose?.(); } // 만화 재질은 같이 씀 → 지우지 않음
  });
}
// 가구 하나: 둥근 받침 위에(벽 가구는 작은 벽에 걸어서) → { root, span, cy }
function buildOne(id) {
  const it = byId[id], g = new THREE.Group();
  const r = Math.max(0.55, Math.hypot(it.w, it.d || 0.5) / 2 + 0.25);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.04, 0.08, 40), toon(0xf8efdf)); base.position.y = -0.04; g.add(base);
  const f = makeFurniture(id);
  if (it.hang) { base.visible = false; g.add(f); return { root: g, span: 1.3, cy: 2.0 }; } // 천장 등: 공 둘레만
  if (it.wall) { wall(g, [-0.55, -0.06], [0.55, -0.06], { h: 1.3, paint: COL.cream }); f.position.set(0, 0.68, 0.02); }
  g.add(f);
  return { root: g, span: Math.max(it.w, it.d || 0.3, it.wall ? 1.3 : it.h) + 0.5, cy: it.wall ? 0.68 : Math.max(0.12, it.h * 0.45) };
}
// 🎁 묶음: 원룸 1-A에 놓은 모습 (스타터팩 = 시안 F-2 · 🏓 = N-5와 같은 자리)
function buildPack(id) {
  const kit = houseKit(); HOUSE_PLANS.find((p) => p.id === '1-A').build(kit);
  const r = kit.root, Y = 0.05;
  for (const [f, x, z, ry = 0, y = Y] of PACKS[id].spots) { const o = makeFurniture(f); o.position.set(x, y, z); o.rotation.y = ry; r.add(o); }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const q of kit.rooms) { x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); z0 = Math.min(z0, q.z0); z1 = Math.max(z1, q.z1); }
  const g = new THREE.Group(); r.position.set(-(x0 + x1) / 2, 0, -(z0 + z1) / 2); g.add(r);
  return { root: g, span: Math.max(x1 - x0, z1 - z0), cy: 0.7, pack: true };
}
// 🎨 벽지·바닥: 작은 방 모서리 (바닥 2.5m + 뒤·왼쪽 벽) — 벽지는 나무 마루 위, 바닥은 크림 벽 안에서
function buildSurf(id) {
  const d = surfById[id], kit = houseKit(), S = 2.5;
  kit.room('', 0, 0, S, S, { color: COL.oak, seed: 41 });
  kit.wall([0, 0], [S, 0], { paint: COL.cream, h: 2.0 }).wall([0, S], [0, 0], { paint: COL.cream, h: 2.0 });
  kit.restyle([d.kind === 'w' ? { w: id } : { w: 'w_cream', f: id }]); setGrid(kit, false);
  const g = new THREE.Group(); kit.root.position.set(-S / 2, 0, -S / 2); g.add(kit.root);
  return { root: g, span: 2.2, cy: 0.55, dist: 7.4, up: 0.95, swing: true };
}
const buildFor = (id) => (isPack(id) ? buildPack(id) : isSurf(id) ? buildSurf(id) : buildOne(id));
function aim(o) {
  const d = o.dist ?? (o.pack ? o.span * 2.4 + 4.5 : o.span * 2.6 + 0.6);
  const dir = new THREE.Vector3(0, o.up ?? (o.pack ? 0.95 : 0.55), 1).normalize();
  cam.position.copy(dir.multiplyScalar(d)).add(new THREE.Vector3(0, o.cy, 0));
  cam.lookAt(0, o.cy, 0);
}
function sizeRen() {
  const c = ren.domElement, w = c.clientWidth | 0, h = c.clientHeight | 0;
  if (w && h && (c.width !== Math.round(w * ren.getPixelRatio()) || c.height !== Math.round(h * ren.getPixelRatio()))) { ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
}
function makeThumbs() {
  const todo = [...Object.keys(PACKS), ...FURNITURE.map((f) => f.id), ...Object.keys(surfById)].filter((id) => !thumbs[id]);
  if (!todo.length) return;
  const keep = [ren.domElement.width, ren.domElement.height];
  ren.setSize(240, 180, false); cam.aspect = 4 / 3; cam.updateProjectionMatrix();
  ren.setClearColor(0xf1e4cf, 1); // 그림(jpeg)은 투명이 없으니 연한 바탕색
  for (const id of todo) {
    const o = buildFor(id);
    o.root.rotation.y = o.swing ? -0.7 : -0.5; scene.add(o.root); aim(o);
    ren.render(scene, cam);
    thumbs[id] = ren.domElement.toDataURL('image/jpeg', 0.82);
    scene.remove(o.root); disposeTree(o.root);
  }
  ren.setSize(keep[0] / ren.getPixelRatio(), keep[1] / ren.getPixelRatio(), false);
  ren.setClearColor(0x000000, 0);
}
function show(id) {
  if (shown) { scene.remove(shown.root); disposeTree(shown.root); }
  shown = buildFor(id);
  scene.add(shown.root); aim(shown);
  yaw = shown.swing ? -0.7 : -0.5; swingDir = 1; idleAt = 0;
}
function loop(t) {
  raf = requestAnimationFrame(loop);
  if (!ren || !shown) return;
  sizeRen();
  if (!drag && t > idleAt) yaw += 0.0045 * swingDir; // 손을 떼고 2초 뒤부터 천천히 빙글
  if (shown.swing) { // 🎨 방 모서리는 안쪽만 보이게 왔다 갔다 (벽 바깥이 안 보이게)
    if (yaw > -0.2) { yaw = -0.2; swingDir = -1; } else if (yaw < -1.25) { yaw = -1.25; swingDir = 1; }
  }
  shown.root.rotation.y = yaw;
  ren.render(scene, cam);
}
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
  show(cur);
  raf = requestAnimationFrame(loop);
}
function stopView() {
  cancelAnimationFrame(raf); raf = 0;
  if (shown) { disposeTree(shown.root); shown = null; }
  if (ren) { ren.dispose(); ren.forceContextLoss?.(); ren.domElement.remove(); ren = null; }
  scene = null;
}

/* ── 창 */
function build() {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'furnshop';
  const card = (f) => `<button class="card" type="button" data-id="${f.id}"><img alt=""><span>${f.name.replace(' · ', ' ')}</span><b>🪙 ${fmt(FURN_PRICE[f.id])}</b></button>`;
  const pcard = (id) => { const P = PACKS[id]; return `<button class="card pack ${id}" type="button" data-id="${id}"><img alt=""><div class="pt"><div class="pn">${P.name}</div><div class="ps">${P.sub}</div><b>🪙 ${fmt(P.price)}<s>${fmt(packSum(id))}</s></b></div></button>`; };
  const grp = (list) => `<div class="grp">${list.map(card).join('')}</div>`;
  const scard = (f) => `<button class="card" type="button" data-id="${f.id}"><img alt=""><span>${f.name}</span><b>🪙 ${fmt(SURF_PRICE)}</b></button>`;
  el.innerHTML = `<div class="box"><div class="top"><h3>🛋️ 가구점<small class="now"></small></h3><button class="x" type="button">✕</button></div>
    <div class="body"><div class="panel"><div class="view"><span class="hint">끌어서 돌려 보기</span></div>
      <div class="info"><h4><span class="nm"></span><small class="sz"></small></h4><div class="nt"></div><div class="tags"></div></div>
      <div class="buy"><span class="pr"></span><button type="button" class="go"></button></div><div class="warn"></div></div>
    <div class="panel list">
      ${pcard(PACK)}
      <h5>🏠 기본 가구</h5>${grp(FURNITURE.filter((f) => !NEW_IDS.has(f.id) && !f.show))}
      <h5 class="sh">🛋️ 생활 가구</h5>${grp(FURNITURE.filter((f) => NEW_IDS.has(f.id) && !f.set))}
      <h5 class="sh">🏓 탁구장 세트 <small>세트로 사면 싸요</small></h5>${pcard('set_pong')}${grp(FURNITURE.filter((f) => f.set === 'pong'))}
      <h5 class="sh">❄️ 겨울 오두막 세트 <small>세트로 사면 싸요</small></h5>${pcard('set_winter')}${grp(FURNITURE.filter((f) => f.set === 'winter'))}
      <h5 class="sh">🏆 전시 가구 <small>놓으면 내 기록이 저절로 채워져요</small></h5>${grp(FURNITURE.filter((f) => f.show === 'pong'))}
      <h5 class="sh">🎨 벽지 <small>방마다 붙여요</small></h5><div class="grp">${WALLPAPERS.map(scard).join('')}</div>
      <h5 class="sh">🪵 바닥 <small>방마다 깔아요</small></h5><div class="grp">${FLOORS.map(scard).join('')}</div>
      <div class="foot">🛋️ 산 가구는 집에서 <b>✏️ 꾸미기</b>로 놓아요 · 집이 없어도 미리 사 둘 수 있어요<br>🎨 벽지·바닥은 <b>한 번 사면 모든 방에</b> 몇 번이든 써요<br>🎁 묶음(스타터팩·세트)은 한 사람 한 번만 · 더 필요한 가구는 하나씩 사요<br>🚚 다른 집으로 이사하면 놓아 둔 가구는 <b>가진 가구</b>로 돌아와요 — 잃어버리는 것 없어요.</div></div></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'wheel']) el.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') closeFurnShop(); });
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeFurnShop();
    const c = e.target.closest('.card');
    if (c) { pick(c.dataset.id); return; }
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
  el.querySelector('.nm').textContent = pack ? P.name : sf ? `${sf.kind === 'w' ? '🎨' : '🪵'} ${sf.name}` : `${it.icon} ${it.name}`;
  el.querySelector('.sz').textContent = pack ? `가구 ${P.items.length}개` : sf ? (sf.kind === 'w' ? '벽지' : '바닥') : it.wall ? '벽 가구' : it.hang ? '천장에 매다는 가구' : it.on ? '바닥 · 책상 위' : it.flat ? '바닥에 까는 러그' : '바닥 가구';
  el.querySelector('.nt').textContent = pack ? P.note : it.note;
  el.querySelector('.tags').innerHTML = pack
    ? P.items.map((id) => `<span>${byId[id].icon} ${byId[id].name.replace(/ · .*/, '')}</span>`).join('')
    : sf ? `<span>🏠 방마다 골라 ${sf.kind === 'w' ? '붙여요' : '깔아요'}</span><span>♾️ 한 번 사면 모든 방에</span>`
    : it.hang ? '<span>📐 바닥 1칸 위 천장에 매달아요</span><span>🚶 길을 막지 않아요 · 밑에 탁자 OK</span>'
    : `<span>📐 ${it.wall ? `벽 ${cells(it.w)}칸` : `${cells(it.w)}×${cells(it.d)}칸`} (${it.w}${it.wall ? '' : `×${it.d}`}m)</span><span>↕ 높이 ${it.h}m</span>`;
  const price = priceOf(cur), coins = account.player?.coins ?? 0;
  el.querySelector('.pr').innerHTML = `🪙 ${fmt(price)}${pack ? `<s>${fmt(packSum(cur))}</s>` : ''}${account.loggedIn ? `<small>내 코인 ${fmt(coins)}</small>` : ''}`;
  const F = account.furn, have = F?.furn || {}, n = pack ? 0 : have[cur] || 0;
  const had = (pack && packHad(cur, F)) || (sf && n > 0), off = !!F?.off?.includes(cur), full = !pack && !sf && n >= FURN_MAX;
  const wait = account.loggedIn && fSt !== 'ok';
  const total = Object.entries(have).reduce((a, [k, v]) => a + (isSurf(k) ? 0 : v), 0), surfN = Object.keys(have).filter((k) => isSurf(k) && have[k] > 0).length;
  if (account.loggedIn) el.querySelector('.now').textContent = fSt === 'load' ? '가진 가구 확인 중…' : fSt === 'err' ? '서버 준비 중이에요' : `가진 가구 ${total}개${surfN ? ` · 벽지·바닥 ${surfN}개` : ''}`;
  const go = el.querySelector('.go');
  go.classList.toggle('sure', sure);
  go.disabled = !account.loggedIn || wait || busy || had || off || full || coins < price;
  go.textContent = !account.loggedIn ? '🔒 로그인하면 살 수 있어요' : fSt === 'load' ? '확인 중…' : fSt === 'err' ? '🚧 서버 준비 중' : busy ? '사는 중…'
    : had ? (sf ? '✔ 가지고 있어요' : '✔ 이미 샀어요') : off ? '판매 중지' : full ? `${FURN_MAX}개까지 가질 수 있어요` : coins < price ? '🪙 코인이 모자라요'
    : sure ? '✔ 정말 살래요' : again === cur ? '➕ 하나 더 사기' : '🪙 사기';
  el.querySelector('.warn').textContent = sure ? `한 번 더 누르면 ${fmt(price)}코인으로 사요.`
    : had && sf ? `🎨 이미 가지고 있어요 — 집 ✏️ 꾸미기에서 어느 방에든 ${sf.kind === 'w' ? '붙여요' : '깔아요'}.`
    : had ? `${P.name}은 한 사람 한 번만 살 수 있어요. 더 필요한 가구는 하나씩 사요.`
    : n ? `🛋️ 지금 ${n}개 가지고 있어요.` : '';
  for (const c of el.querySelectorAll('.card')) {
    const id = c.dataset.id;
    c.classList.toggle('on', id === cur);
    c.classList.toggle('off', !!F?.off?.includes(id));
    const img = c.querySelector('img'); if (thumbs[id] && img.src !== thumbs[id]) img.src = thumbs[id];
    const tag = isPack(id) ? (packHad(id, F) ? '✔ 샀어요' : '') : isSurf(id) ? (have[id] ? '✔' : '') : have[id] ? `×${have[id]}` : '';
    let t = c.querySelector('.own');
    if (tag && !t) { t = document.createElement('span'); t.className = 'own'; c.appendChild(t); }
    if (t) { if (tag) t.textContent = tag; else t.remove(); }
  }
}
async function onBuy() {
  if (busy) return;
  if (!sure && again !== cur) { sure = true; playUI('click'); render(); return; } // 두 번 눌러야 삼 (방금 산 것은 '하나 더' 한 번에)
  sure = false; busy = true; render();
  const id = cur, r = await buyFurn(id);
  busy = false;
  if (r.status === 'ok') {
    playUI('coin'); renderMe(); again = isPack(id) || isSurf(id) ? null : id;
    hud.toast(isPack(id) ? `${PACKS[id].name} — 가구 ${PACKS[id].items.length}개가 들어왔어요!` : isSurf(id) ? `${surfById[id].kind === 'w' ? '🎨' : '🪵'} ${surfById[id].name}을(를) 샀어요! 모든 방에 쓸 수 있어요` : `🛋️ ${byId[id].name.replace(/ · .*/, '')}을(를) 샀어요! (가진 ${r.furn?.[id] || 1}개)`, 2600);
  } else if (r.status === 'coins') { hud.toast(`🪙 코인이 모자라요 (${fmt(r.price)}코인)`, 2200); if (account.player && Number.isFinite(r.coins)) account.player.coins = r.coins; }
  else if (r.status === 'had' && isSurf(id)) { hud.toast('🎨 이미 가지고 있어요', 2000); if (account.furn) account.furn.furn[id] = 1; }
  else if (r.status === 'had') { hud.toast(`${PACKS[id]?.name || '묶음'}은 이미 샀어요`, 2000); if (account.furn) { if (id === PACK) account.furn.starter = true; else (account.furn.sets ||= []).push(id); } }
  else if (r.status === 'max') hud.toast(`${FURN_MAX}개까지 가질 수 있어요`, 2000);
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

export function openFurnShop(id) {
  if (!el) build();
  if (el.classList.contains('open')) { if (id) pick(id); return; } // 이미 열려 있으면 고르기만
  if (id && (isPack(id) || byId[id] || isSurf(id))) cur = id;
  sure = false; again = null;
  el.classList.add('open');
  startView();
  render();
  fetchFurn();
}
export function closeFurnShop() {
  if (!el?.classList.contains('open')) return;
  el.classList.remove('open');
  stopView();
}
export const furnShopOpen = () => !!el?.classList.contains('open');
