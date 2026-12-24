// 🎒 물고기 가방 창 — 어디서나 도매가로 팔기 (docs/dev/fishing/market.md 7장, 사용자 확정 12/23)
//   도매가 = 기본값의 60%, 늘 같은 값(market.js wsPrice). 시세·차트·소식·⭐ 별 값은 🍣 횟집(shop.js)에만 → 맨 위 [횟집까지 걸어가서 팔기]
//   종류마다 한 줄: [1마리](별 적은 것부터) · [모두]. 맨 아래 '모두 팔기'는 두 번 눌러야 팔림(귀한 물고기를 실수로 싸게 팔지 않게)
// 낚시 화면 오른쪽 위 '🎒 가방' 단추(ui/fishing.js) · 빠른 이동 창(ui/cmdPalette.js)이 엶. 서버 153 pingpong_fish_wholesale
import { watchIcons } from '../../emojiIcons.js';
import { account, fishBagLoad, fishWholesale } from '../../account.js';
import { playUI } from '../../audio.js';
import { CATCH, SPECIES } from './rules.js';
import { BAG_MAX, bagCount, stars, wsPlan, wsPrice } from './market.js';
import { modelImage } from './dex.js';

const css = `
#fbag { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.55); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#fbag.open { display: flex; animation: uiFadeIn .18s var(--ease-out) both; }
#fbag .box { width: min(460px, calc(100vw - 24px)); max-height: min(620px, calc(100vh - 48px)); max-height: min(620px, calc(100dvh - 48px - env(safe-area-inset-top) - env(safe-area-inset-bottom))); display: flex; flex-direction: column; border-radius: 22px; background: rgb(17,28,54); border: 1px solid rgba(255,255,255,.18); box-shadow: 0 24px 60px rgba(0,0,0,.45); overflow: hidden; }
#fbag button { font: 800 14px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; white-space: nowrap; transition: transform .14s var(--ease-out), opacity .14s var(--ease-out); }
#fbag button:active:not(:disabled) { transform: scale(var(--press-scale)); }
#fbag button:disabled { opacity: .45; cursor: default; }
#fbag .top { display: flex; align-items: center; gap: 10px; padding: 12px 16px 8px; }
#fbag h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; }
#fbag h3 small { font: 700 15px 'Pretendard Variable', sans-serif; font-variant-numeric: tabular-nums; color: rgba(255,255,255,.75); margin-left: 8px; }
#fbag h3 small.full { color: #ffb27a; }
#fbag .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; }
#fbag .walk { margin: 0 16px 10px; padding: 9px 16px; border-radius: 14px; font-size: 16px; line-height: 1.35; background: linear-gradient(180deg, #ff8a1f, #e8590c); box-shadow: 0 6px 16px rgba(232,89,12,.35); }
#fbag .walk small { display: block; font: 600 12.5px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.9); }
#fbag .walk.hidden { display: none; }
#fbag .hd { padding: 0 18px 6px; font-size: 13px; color: rgba(255,255,255,.7); }
#fbag .hd b { color: #ffd36b; }
#fbag .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px 8px; }
#fbag .row { display: grid; grid-template-columns: 38px minmax(0, 1fr) auto auto; gap: 8px; align-items: center; padding: 5px 8px; border-radius: 12px; background: rgba(255,255,255,.05); margin-bottom: 5px; }
#fbag .row img { display: block; width: 38px; height: 38px; }
#fbag .row .n { font: 400 16px Jua, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#fbag .row .n small { font: 700 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); margin-left: 4px; }
#fbag .row .p { font-size: 12.5px; color: rgba(255,255,255,.65); font-variant-numeric: tabular-nums; }
#fbag .row .p i { font-style: normal; color: #ffd23a; letter-spacing: -1px; }
#fbag .row button { height: 36px; padding: 0 13px; background: rgba(255,255,255,.15); font-variant-numeric: tabular-nums; }
#fbag .empty { padding: 26px 6px; text-align: center; color: rgba(255,255,255,.65); font-size: 14px; border-radius: 12px; background: rgba(255,255,255,.04); }
#fbag .foot { padding: 9px 16px 13px; border-top: 1px solid rgba(255,255,255,.1); display: flex; gap: 10px; align-items: center; }
#fbag .say { flex: 1; min-width: 0; font-size: 13px; line-height: 1.35; color: rgba(255,255,255,.8); }
#fbag .all { height: 42px; padding: 0 16px; background: rgba(255,255,255,.17); }
#fbag .all.sure { background: #e0333c; }
@media (max-width: 400px) { #fbag .row { gap: 6px; padding: 5px 6px; } #fbag .row button { padding: 0 10px; font-size: 13px; } }
`;
let el = null, busy = false, sure = 0, line = '', opt = {};
const coin = (p10) => (p10 / 10).toFixed(1).replace(/\.0$/, '');
const order = (id) => SPECIES.findIndex((s) => s.id === id);
const GR = { legend: 0, rare: 1, common: 2 };

function build() {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
  el = Object.assign(document.createElement('div'), { id: 'fbag' });
  el.innerHTML = `<div class="box"><div class="top"><h3>🎒 물고기 가방<small></small></h3><button class="x" type="button">✕</button></div>
    <button class="walk" type="button">🍣 횟집까지 걸어가서 팔기<small>오늘 시세에 ⭐ 별 값까지 — 보통 도매의 1.6배쯤 받아요</small></button>
    <div class="hd"></div>
    <div class="body"></div><div class="foot"><span class="say"></span><button class="all" type="button"></button></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  for (const ev of ['pointerdown', 'pointerup', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeBag();
    if (e.target.closest('.walk')) { closeBag(); opt.onWalk?.(); return; }
    const b = e.target.closest('[data-id]');
    if (b) { if (!b.disabled) sell(b.dataset.id, b.dataset.n ? +b.dataset.n : null); return; }
    if (e.target.closest('.all') && !el.querySelector('.all').disabled) {
      if (!sure) { playUI('click'); sure = setTimeout(() => { sure = 0; render(); }, 4000); render(); return; }
      sell(null, null);
    }
  });
}
function render() {
  const bag = account.fishBag || [], n = bagCount(bag), fd = account.fishDay, left = fd ? Math.max(0, fd.cap - fd.coins) : Infinity;
  const small = el.querySelector('h3 small');
  small.textContent = `${n}/${BAG_MAX}`; small.classList.toggle('full', n >= BAG_MAX);
  el.querySelector('.hd').innerHTML = n >= BAG_MAX ? '<b>가방이 꽉 찼어요</b> · 더 잡으면 저절로 도매가로 팔려요' : '여기서 바로 팔면 <b>도매가</b> · 늘 같은 값, 별은 안 쳐줘요';
  el.querySelector('.walk').classList.toggle('hidden', !opt.onWalk);
  const ids = [...new Set(bag.filter((b) => b.n > 0).map((b) => b.id))].sort((a, b) => GR[CATCH[a]?.grade] - GR[CATCH[b]?.grade] || order(a) - order(b));
  const body = el.querySelector('.body');
  body.innerHTML = ids.length ? ids.map((id) => {
    const cells = bag.filter((b) => b.id === id), cnt = cells.reduce((a, b) => a + b.n, 0), top = Math.max(...cells.map((b) => b.q ?? 1));
    const off = busy || left * 10 < wsPrice(id) ? 'disabled' : '';
    return `<div class="row"><span class="im" data-im="${id}"></span><div><div class="n">${CATCH[id]?.name || id}<small>×${cnt}</small></div><div class="p">한 마리 🪙 ${coin(wsPrice(id))}${top >= 2 ? ` · <i>${stars(top)}</i>` : ''}</div></div>`
      + (cnt > 1 ? `<button type="button" data-id="${id}" data-n="1" ${off}>1마리</button>` : '<span></span>')
      + `<button type="button" data-id="${id}" ${off}>${cnt > 1 ? '모두' : '팔기'} +${wsPlan(bag, { id, left }).coins}</button></div>`;
  }).join('') : '<div class="empty">가방이 비었어요 · 물고기를 낚아 오세요 🎣</div>';
  for (const s of body.querySelectorAll('[data-im]')) { const i = modelImage(s.dataset.im).cloneNode(); i.alt = ''; i.removeAttribute('style'); s.replaceWith(i); }
  const plan = wsPlan(bag, { left }), all = el.querySelector('.all');
  all.disabled = busy || !plan.sold.length; all.classList.toggle('sure', !!sure);
  all.textContent = n && !plan.sold.length ? '오늘은 다 팔았어요' : sure ? `한 번 더 누르면 팔려요 · +${plan.coins}` : `도매로 모두 팔기${n ? ` · +${plan.coins}` : ''}`;
  el.querySelector('.say').innerHTML = line || (fd ? `오늘 판 코인<br><b>${fd.coins}</b> / ${fd.cap}` : '');
}
async function sell(id, n) {
  clearTimeout(sure); sure = 0;
  busy = true; render();
  const r = await fishWholesale(id, n);
  busy = false;
  if (r.status === 'ok') {
    line = `🪙 +${r.coins}코인!${r.kept ? `<br>${r.kept}마리는 오늘 한도가 차서 남았어요` : ''}`;
    playUI('coin');
    opt.onSold?.(r);
    import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
  } else line = r.status === 'capped' ? '오늘 판매 한도(횟집과 합쳐서)가 다 찼어요' : r.status === 'empty' ? '그 물고기는 이제 가방에 없어요' : '지금은 도매로 못 팔아요 · 횟집에서는 팔 수 있어요';
  render();
}
// opt = { onSold(r), onWalk() = 횟집까지 걸어가기 }
export function openBag(o = {}) {
  opt = o; line = '';
  if (!el) build();
  el.classList.add('open'); render();
  fishBagLoad().then(() => el.classList.contains('open') && render());
}
export function closeBag() { clearTimeout(sure); sure = 0; el?.classList.remove('open'); }
export const bagOpen = () => !!el?.classList.contains('open');
