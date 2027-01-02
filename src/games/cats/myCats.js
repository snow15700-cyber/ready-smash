// 🐱 내 고양이 창 (docs/dev/cats.md 3c): 6마리 하트·다음 밥 시간·있는 곳·옷 스위치·하트마다 하는 일(끄고 켜기, 12/25 A안)
// 여는 곳: 낚시 화면 오른쪽 위 '🐱' 버튼(ui/fishing.js) · 고양이 말풍선의 '🐱 내 고양이'(plazaCats.js)
import { watchIcons } from '../../emojiIcons.js';
import * as THREE from 'three';
import { account, catList, catWear, loadHome, saveHomeCat } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { esc } from '../../ui/state.js';
import { CAT_NAME, CAT_IDS, DUTIES, HOME_CAT_HEART, PER_HEART, OUTFITS, canWear, heartOf, heartProgress, heartsText } from './rules.js';
import { HOME_OPEN } from '../home/rules.js';
import { COATS } from './models.js';
import { makeNewCat } from './newCat.js';
import { createHomeCut } from './homeCut.js';
import { followChoice, setFollowing } from './plazaCats.js';
import { cheerCat, does, placeOf, setDoes } from './follow.js';

const css = document.createElement('style');
css.textContent = `
#mycats { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.45); backdrop-filter: blur(4px); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#mycats.open { display: flex; }
#mycats .box { position: relative; width: min(440px, calc(100vw - 36px)); max-height: calc(100vh - 64px); max-height: calc(100dvh - 72px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); display: flex; flex-direction: column; border-radius: 22px; background: rgba(15,25,50,.9); border: 1px solid rgba(255,255,255,.18); overflow: hidden; }
#mycats .top { display: flex; align-items: center; gap: 10px; padding: 14px 16px 4px; }
#mycats h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; }
#mycats button { font: 700 13px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; }
#mycats .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; }
#mycats .page { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 12px 6px; touch-action: pan-y; }
#mycats .card { display: flex; flex-direction: column; text-align: left; gap: 8px; border-radius: 18px; padding: 9px 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1); }
#mycats .card.new .pic img { opacity: .6; }
#mycats .hd { display: flex; gap: 12px; align-items: center; }
#mycats .hd > div:last-child { flex: 1; min-width: 0; }
#mycats .pic { flex: none; width: 84px; aspect-ratio: 1; border-radius: 18px; background: radial-gradient(circle at 50% 60%, rgba(255,214,170,.35), rgba(255,255,255,.04)); }
#mycats .pic img { width: 100%; height: 100%; display: block; }
#mycats .nm { font: 400 23px/1.1 Jua, sans-serif; }
#mycats .nm small { font: 500 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.65); margin-left: 6px; }
#mycats .ht { color: #ff8fb0; font-size: 17px; line-height: 1.3; letter-spacing: 1px; }
#mycats .bar { height: 6px; border-radius: 4px; background: rgba(255,255,255,.14); overflow: hidden; }
#mycats .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff9db8, #ff5f8f); }
#mycats .meal { margin-top: 5px; font-size: 12px; line-height: 1.35; color: rgba(255,255,255,.8); }
#mycats .tt { display: flex; justify-content: space-between; align-items: baseline; margin: 2px 2px -3px; font-size: 13px; font-weight: 700; }
#mycats .tt i { font-style: normal; font-weight: 500; font-size: 11.5px; color: rgba(255,255,255,.6); }
#mycats .sw { flex: none; display: block; position: relative; width: 40px; height: 23px; border-radius: 99px; background: rgba(255,255,255,.2); transition: background .15s; }
#mycats .sw::after { content: ''; position: absolute; left: 3px; top: 3px; width: 17px; height: 17px; border-radius: 50%; background: #fff; transition: left .15s; }
#mycats [aria-checked=true] .sw { background: #3fae62; }
#mycats [aria-checked=true] .sw::after { left: 20px; }
#mycats .wear { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
#mycats .wear button { min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 52px; padding: 6px 2px; border-radius: 13px; background: rgba(0,0,0,.2); border: 1.5px solid transparent; box-shadow: none; font-size: 12.5px; white-space: nowrap; }
#mycats .wear button[aria-checked=true] { border-color: #3fae62; background: rgba(63,174,98,.16); }
#mycats .wear button:disabled { opacity: .5; cursor: default; }
#mycats .wear small { font-size: 11.5px; font-weight: 600; }
#mycats .duty { display: flex; flex-direction: column; gap: 4px; }
#mycats .duty > * { box-sizing: border-box; width: 100%; min-height: 40px; display: flex; align-items: center; gap: 9px; padding: 4px 8px; border-radius: 12px; background: rgba(0,0,0,.2); box-shadow: none; text-align: left; }
#mycats .duty .h { flex: none; width: 28px; font-size: 13px; font-weight: 700; color: #ff8fb0; white-space: nowrap; }
#mycats .duty .d { flex: 1; min-width: 0; }
#mycats .duty b { display: block; font-size: 13.5px; font-weight: 700; }
#mycats .duty small { display: block; font-size: 11.5px; font-weight: 500; line-height: 1.3; color: rgba(255,255,255,.68); }
#mycats .duty em { flex: none; padding: 4px 8px; border-radius: 99px; font-style: normal; font-size: 11.5px; font-weight: 700; white-space: nowrap; color: rgba(255,255,255,.8); background: rgba(255,255,255,.12); }
#mycats .duty em.now { background: rgba(255,210,63,.2); color: #ffd98a; }
#mycats .duty .rest .h, #mycats .duty .rest .d { opacity: .5; }
#mycats .where .seg { display: flex; gap: 4px; padding: 4px; border-radius: 16px; background: rgba(0,0,0,.22); }
#mycats .where .seg button { flex: 1; min-width: 0; padding: 9px 4px; border-radius: 12px; font-size: 13.5px; background: transparent; white-space: nowrap; }
#mycats .where .seg button.on { background: linear-gradient(180deg, #ffd23f, #f0a500); color: #3a2a00; box-shadow: 0 3px 10px rgba(240,165,0,.3); }
#mycats .where .seg button:disabled { opacity: .45; cursor: default; }
#mycats .sum:empty { display: none; }
#mycats .sum { padding: 4px 16px 0; font-size: 13px; font-weight: 700; color: #ffd98a; }
#mycats .nav { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 8px 16px 12px; }
#mycats .nav .ar { width: 44px; height: 44px; font-size: 20px; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.22); }
#mycats .dots { display: flex; gap: 6px; align-items: center; }
#mycats .dots button { width: 10px; height: 10px; padding: 0; background: rgba(255,255,255,.3); box-shadow: none; border: 0; transform: none; }
#mycats .dots button.on { width: 22px; background: #ff8fb0; }
#mycats .pg { font-size: 12px; color: rgba(255,255,255,.6); min-width: 34px; }
#mycats .how { padding: 0 16px 4px; font-size: 14px; line-height: 1.45; color: rgba(255,255,255,.72); }
#mycats .duty .soon .h, #mycats .duty .soon .d { opacity: 1; }
#mycats .col { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
@media (max-height: 800px) and (min-width: 700px) { #mycats .box { width: min(740px, calc(100vw - 36px)); } #mycats .card { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } } /* 낮은 노트북·가로 휴대폰 = 두 칸 */
`;
document.head.appendChild(css);
const el = document.createElement('div'); el.id = 'mycats';
el.innerHTML = `<div class="box"><div class="top"><h3>🐱 내 고양이</h3><button class="x">닫기</button></div><div class="how"><b>선착장 고양이를 눌러 생선을 주면 하트가 차요.</b> 한 마리에 1시간마다 한 번, 하트는 줄지 않아요.</div><div class="sum"></div><div class="page"></div>
<div class="nav"><button class="ar prev" aria-label="이전 고양이">◀</button><div class="dots"></div><span class="pg"></span><button class="ar next" aria-label="다음 고양이">▶</button></div></div>`;
document.body.appendChild(el); watchIcons(el);
for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
el.addEventListener('click', (e) => { if (e.target === el) closeMyCats(); });
el.querySelector('.x').onclick = () => closeMyCats();
// 한 페이지에 한 마리 · ◀ ▶ · 점 · 옆으로 밀기 · 키보드 ←→
let page = 0;
function goPage(n) { page = (n + CAT_IDS.length) % CAT_IDS.length; render(); }
el.querySelector('.prev').onclick = () => goPage(page - 1);
el.querySelector('.next').onclick = () => goPage(page + 1);
el.querySelector('.dots').innerHTML = CAT_IDS.map((id, i) => `<button data-i="${i}" aria-label="${esc(CAT_NAME[id])}"></button>`).join('');
for (const d of el.querySelectorAll('.dots button')) d.onclick = () => goPage(+d.dataset.i);
let swipe = null;
const pageEl = el.querySelector('.page');
pageEl.addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY }; });
pageEl.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) goPage(page + (dx < 0 ? 1 : -1));
});
pageEl.addEventListener('pointercancel', () => { swipe = null; });
window.addEventListener('keydown', (e) => {
  if (!open) return;
  if (e.key === 'ArrowLeft') { goPage(page - 1); e.stopPropagation(); }
  else if (e.key === 'ArrowRight') { goPage(page + 1); e.stopPropagation(); }
  else if (e.key === 'Escape') { closeMyCats(); e.stopPropagation(); }
}, true);

// ── 고양이 사진 (옷 입은 모습, 처음 한 번 찍어 둠)
let snap = null;
const pics = {};
function catPic(id, outfit) {
  const key = id + ':' + Object.keys(outfit || {}).sort().join(',');
  if (pics[key]) return pics[key];
  if (!snap) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setSize(300, 300, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c4b0, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(1.5, 3, 4); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20); cam.position.set(0.35, 0.7, 2.0); cam.lookAt(0, 0.36, 0);
    snap = { renderer, scene, cam };
  }
  const m = makeNewCat(id); m.userData.wear(outfit); m.rotation.y = 0.25; m.userData.anim(0.4, 'sit');
  snap.scene.add(m); snap.renderer.setClearColor(0, 0); snap.renderer.render(snap.scene, snap.cam); snap.scene.remove(m);
  pics[key] = snap.renderer.domElement.toDataURL();
  return pics[key];
}

let open = false, busy = false, timer = 0;
let cut = null; // 🏠 우리 집 고양이가 된 순간 (homeCut.js)
export function closeMyCats() { cut?.end(); open = false; el.classList.remove('open'); clearInterval(timer); }
export async function openMyCats() {
  if (!account.loggedIn) { hud.toast('🐱 로그인하면 고양이와 친해질 수 있어요', 2200); return; }
  open = true; el.classList.add('open');
  const fol = CAT_IDS.indexOf(followChoice() || CAT_IDS.find((id) => placeOf(id) === 'home')); // 데리고 다니는 고양이부터 (없으면 우리 집 고양이)
  if (fol >= 0) page = fol;
  render();
  await Promise.all([catList(), HOME_OPEN && !account.home ? loadHome().catch(() => null) : null]); render();
  clearInterval(timer); timer = setInterval(render, 30000); // 'n분 뒤' 고치기
}
function render() {
  if (!open) return;
  const fo = document.activeElement?.closest?.('#mycats .page button')?.dataset, back = fo && (fo.slot ? `[data-slot="${fo.slot}"]` : fo.duty ? `[data-duty="${fo.duty}"]` : `[data-place="${fo.place}"]`); // 다시 그려도 누르던 단추에 그대로 (키보드)
  const mine = account.cats || {};
  el.querySelector('.page').innerHTML = [CAT_IDS[page]].map((id) => {
    const me = mine[id], pts = me?.pts || 0, [a, b] = heartProgress(pts), out = me?.outfit || {};
    const left = me ? Math.ceil((me.readyAt - Date.now()) / 60000) : 0;
    const meal = !me ? '생선 <b>10마리</b>를 주면 하트 1개' : `${heartOf(pts) >= HOME_CAT_HEART ? '하트를 다 채웠어요' : `하트까지 생선 <b>${b - a}마리</b>`} · ${left > 0 ? `밥은 ${left}분 뒤에` : '지금 줄 수 있어요'}`;
    const more = (heart) => `하트 ${heart}개면 입어요`, next = DUTIES.find((d) => heartOf(pts) < d.heart);
    const wear = OUTFITS.filter((o) => !o.later).map((o) => {
      if (!canWear(pts, o.slot)) return `<button disabled>${esc(o.name)}<small>${more(o.heart)}</small></button>`;
      return `<button role="switch" aria-checked="${!!out[o.slot]}" data-cat="${id}" data-slot="${o.slot}">${esc(o.name)}<span class="sw"></span></button>`;
    }).join('');
    // 있는 곳 고르기: 광장 · 우리 집(♥6, 집이 있을 때만) · 선착장 — 한 곳에만 (12/25)
    const at = placeOf(id), h = heartOf(pts), house = HOME_OPEN && !!account.home?.house;
    const seg = (to, text, no = '') => `<button class="${at === to ? 'on' : ''}" data-place="${to}" data-cat="${id}" aria-pressed="${at === to}"${no ? ` disabled title="${no}"` : ''}>${no ? '🔒 ' : ''}${text}</button>`;
    const go = !at ? '' : `<div class="where"><div class="seg">${seg('plaza', '🐾 광장')}${house ? (h >= HOME_CAT_HEART ? seg('home', '🏠 우리 집') : seg('home', `♥${HOME_CAT_HEART} 🏠 집`, `♥${HOME_CAT_HEART}에 열려요`)) : ''}${seg('pier', '⚓ 선착장')}</div></div>`;
    // 하트마다 하는 일: 🔒 n점 더 · 지금 있는 곳에서 못 하면 그 까닭 · 하는 중 · 끄고 켜는 스위치
    const cheer = cheerCat();
    const duty = DUTIES.map((d) => {
      const no = h < d.heart ? (d === next ? '다음 차례' : ' ')
        : d.k === 'rub' && at === 'plaza' ? '이미 옆에 있어요'
          : (d.k === 'follow' || d.k === 'greet') && at !== 'plaza' ? '광장에서만'
            : d.k === 'cheer' && at === 'home' ? '집에선 쉬어요'
              : d.k === 'live' && at !== 'home' ? (house ? '우리 집에서만' : '집이 필요해요') : '';
      const desc = d.k === 'cheer' && !no && does(id, 'cheer') && cheer && cheer !== id ? `한 마리만 와요 · 지금은 ${CAT_NAME[cheer]} 차례` : d.desc;
      const t = `<span class="h">♥ ${d.heart}</span><span class="d"><b>${d.name}</b><small>${desc}</small></span>`;
      return no ? `<div class="rest${d === next ? ' soon' : ''}">${t}<em>${no}</em></div>` : d.sw ? `<button role="switch" aria-checked="${does(id, d.k)}" data-cat="${id}" data-duty="${d.k}">${t}<span class="sw"></span></button>` : `<div>${t}<em class="now">하는 중</em></div>`;
    }).join('');
    return `<div class="card${me ? '' : ' new'}"><div class="col"><div class="hd"><div class="pic"><img alt="" src="${catPic(id, out)}"></div>
      <div><div class="nm">${esc(CAT_NAME[id])}<small>${esc(COATS[id].note)}</small></div><div class="ht">${heartsText(pts)}</div><div class="bar"><i style="width:${(a / b) * 100}%"></i></div><div class="meal">${meal}</div></div></div>
      ${go}<div class="tt">옷<i>${h >= 1 ? '누르면 입고, 또 누르면 벗어요' : ''}</i></div><div class="wear">${wear}</div></div>
      <div class="col"><div class="tt">하트가 차면 하는 일<i>${duty.includes('role="switch"') ? '끄고 켤 수 있어요' : ''}</i></div><div class="duty">${duty}</div></div></div>`;
  }).join('');
  el.querySelectorAll('.dots button').forEach((d, i) => d.classList.toggle('on', i === page));
  el.querySelector('.pg').textContent = `${page + 1} / ${CAT_IDS.length}`;
  for (const bt of el.querySelectorAll('.wear button[data-slot]')) bt.onclick = () => toggle(bt.dataset.cat, bt.dataset.slot);
  for (const bt of el.querySelectorAll('.where button[data-place]')) bt.onclick = () => place(bt.dataset.cat, bt.dataset.place);
  for (const bt of el.querySelectorAll('.duty button')) bt.onclick = () => { setDoes(bt.dataset.cat, bt.dataset.duty, !does(bt.dataset.cat, bt.dataset.duty)); render(); };
  if (back) el.querySelector('.page ' + back)?.focus();
  const at = CAT_IDS.map(placeOf), n = (k) => at.filter((x) => x === k).length;
  el.querySelector('.sum').textContent = at.filter(Boolean).length > 1 ? [['🐾 광장', n('plaza')], ['🏠 우리 집', n('home')], ['⚓ 선착장', n('pier')]].filter((x) => x[1]).map(([t, k]) => `${t} ${k}마리`).join(' · ') : ''; // 여러 마리면 어디에 몇 마리인지
}
const josa = (id, a, b) => CAT_NAME[id] + ((CAT_NAME[id].charCodeAt(CAT_NAME[id].length - 1) - 0xac00) % 28 ? a : b); // 샴이 · 치즈가
// 고양이를 옮김: 집에 넣고 빼는 것만 서버(SQL 144), 광장·선착장은 이 PC
async function place(id, to) {
  const from = placeOf(id); if (busy || !from || from === to) return;
  if (from === 'home' || to === 'home') {
    busy = true;
    const r = await saveHomeCat(id, to === 'home').catch(() => ({ status: 'err' }));
    busy = false;
    if (r.status !== 'ok') { hud.toast({ locked: `♥${HOME_CAT_HEART}이 되면 데려갈 수 있어요`, no_house: '🏢 집이 있어야 해요 · 섬의 부동산에서 살 수 있어요' }[r.status] || '잠깐 연결이 안 돼요. 다시 눌러 주세요', 2200); render(); return; }
  }
  if (to !== 'home') setFollowing(id, to === 'plaza');
  render();
  if (to === 'home' && open) { catPic(id, account.cats?.[id]?.outfit); await (cut ||= createHomeCut(el.querySelector('.box'), snap.renderer)).play(id, account.cats?.[id]?.outfit, CAT_NAME[id]); }
  hud.toast(to === 'home' ? `🏠 ${josa(id, '은', '는')} 이제 우리 집에 있어요 · 내 집에 들어가면 만날 수 있어요` : to === 'plaza' ? `🐾 ${josa(id, '이', '가')} 광장에서 따라다녀요${heartOf(account.cats[id].pts) >= 5 ? ' · 탁구할 때 탁구대 옆에서 응원해요!' : ''}` : `⚓ ${josa(id, '은', '는')} 선착장으로 돌아갔어요`, 2600);
}
async function toggle(cat, slot) {
  if (busy) return;
  busy = true;
  const on = !account.cats?.[cat]?.outfit?.[slot];
  const r = await catWear(cat, slot, on);
  busy = false;
  if (r.status === 'locked') hud.toast(`♥${r.need}이 되면 입을 수 있어요`, 1800);
  else if (r.status !== 'ok') hud.toast('잠깐 연결이 안 돼요. 다시 눌러 주세요', 1800);
  render();
}
