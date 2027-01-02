// 🍣 횟집 창 — B 주식 앱 (12/21 사용자 확정, docs/dev/fishing/market.md 7-1, 시안 /fish-shop-mock.html?v=B)
//   맨 위 가로 전체 📈 큰 꺾은선(고른 물고기 · 지난 8번 · 점선 = 평소 · '지금' 금빛 점)
//   → 아래 왼쪽 종류 줄(내 가방 물고기 = 평소보다 비싼 순 · 그 아래 '다른 물고기 시세') · 오른쪽 그 물고기 한 마리씩(cm·별·값·[팔기])
//   '평소' = 지난 24번 쉬는 시간 평균, ±12%↑ = 🔺 비싸요(빨강) / 🔻 싸요(파랑). 칸은 낮게(사용자: 세로폭 줄이기).
// 규칙은 market.js, 코인은 서버(account.js fishSell·fishSellOne)가 그 순간 시세로 — 서버·SQL은 그대로(138 한 마리 팔기 · 종류 팔기).
// 시세로 파는 곳은 여기뿐 — 선착장 횟집 건물·📈 칠판까지 걸어가야 열림(ui/fishing.js openMarket). 어디서나 도매가로 파는 🎒 가방 창은 bag.js
import { watchIcons } from '../../emojiIcons.js';
import { FOOD_LABEL } from '../props/rules.js';
import { account, fishBagLoad, fishNews, fishSell, fishSellOne, marketNow } from '../../account.js';
import { liveWx } from '../../plazaSky.js';
import { CATCH, SPECIES, scoreOfCm, sizeTier } from './rules.js';
import { BAG_MAX, BIG_FISH, MARKET_FISH, bagCount, history, nextLabel, periodLabel, priceOf, sellPlan, stars } from './market.js';
import { SELLING, SLOW_LINE, trySell } from './selling.js';
import { modelImage } from './dex.js';
import { playUI } from '../../audio.js';
import { countUp, enableWheelX } from '../../util.js';

const css = `
#fshop { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.55); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#fshop.open { display: flex; animation: uiFadeIn .18s var(--ease-out) both; }
#fshop .box { width: min(860px, calc(100vw - 24px)); height: min(680px, calc(100vh - 48px)); height: min(680px, calc(100dvh - 56px - env(safe-area-inset-top) - env(safe-area-inset-bottom))); display: flex; flex-direction: column; border-radius: 22px; background: rgb(17,28,54); border: 1px solid rgba(255,255,255,.18); box-shadow: var(--shadow-pop); overflow: hidden; }
#fshop button { font: 700 14px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; transition: transform .14s var(--ease-out), opacity .14s var(--ease-out); }
#fshop button:active:not(:disabled) { transform: scale(var(--press-scale)); }
#fshop button:disabled { opacity: .45; cursor: default; }
#fshop button.wait:disabled { opacity: 1; }
#fshop .top { display: flex; align-items: center; gap: 10px; padding: 12px 16px 6px; }
#fshop h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; }
#fshop h3 small { font: 600 14px 'Pretendard Variable', sans-serif; font-variant-numeric: tabular-nums; color: rgba(255,255,255,.75); margin-left: 8px; }
#fshop .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; }
#fshop .sub { display: flex; gap: 6px 10px; align-items: center; padding: 0 16px 8px; font-size: 13px; color: rgba(255,255,255,.75); flex-wrap: wrap; }
#fshop .sub b { color: #ffd36b; }
#fshop .sub .news:empty { display: none; }
#fshop .sub .news { padding: 3px 10px; border-radius: 99px; background: rgba(255,230,120,.14); border: 1px solid rgba(255,220,110,.35); color: #fff; }
#fshop .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px 10px; contain: content; }
#fshop .foot { padding: 8px 16px 12px; border-top: 1px solid rgba(255,255,255,.1); display: flex; gap: 8px; align-items: center; }
#fshop .boss { flex: 1; display: flex; gap: 6px; align-items: center; font-size: 13px; min-width: 0; }
#fshop .boss > span:first-child { font-size: 24px; }
#fshop .boss .say { background: rgba(255,255,255,.12); border-radius: 12px; padding: 6px 10px; }
#fshop .all { height: 44px; padding: 0 18px; font-size: 15px; font-weight: 800; background: linear-gradient(180deg, #ff8a1f, #e8590c); box-shadow: 0 6px 16px rgba(232,89,12,.35); white-space: nowrap; }
#fshop .up { color: #ff6b6b; } #fshop .dn { color: #6bb7ff; } #fshop .eq { color: rgba(255,255,255,.55); }
#fshop .coin { font: 400 17px Jua, sans-serif; font-variant-numeric: tabular-nums; color: #ffe08a; white-space: nowrap; }
#fshop .sig { display: inline-flex; align-items: center; justify-content: center; padding: 1px 4px; border-radius: 99px; font: 800 11px 'Pretendard Variable', sans-serif; font-variant-numeric: tabular-nums; white-space: nowrap; }
#fshop .sig.hi { background: rgba(255,90,90,.22); color: #ff8b8b; box-shadow: inset 0 0 0 1px rgba(255,107,107,.5); }
#fshop .sig.mid { background: rgba(255,255,255,.1); color: rgba(255,255,255,.75); }
#fshop .sig.lo { background: rgba(80,160,255,.2); color: #8cc6ff; box-shadow: inset 0 0 0 1px rgba(107,183,255,.45); }
#fshop .st { color: #ffd23a; letter-spacing: -1px; font: 400 14px Jua, sans-serif; }
#fshop .st.no { color: rgba(255,255,255,.5); }
#fshop .tier { font-size: 11.5px; font-weight: 800; padding: 1px 6px; border-radius: 99px; background: rgba(255,194,26,.16); white-space: nowrap; }
#fshop img.f { display: block; }
/* 고른 물고기 이름 + 지금 팔면 좋은지 */
#fshop .ones .ttl { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
#fshop .ones .ttl .n { display: block; font: 400 21px/1.3 Jua, sans-serif; }
#fshop .ones .ttl .msg { font-size: 14px; }
/* 📈 아래 그래프 */
#fshop .chart { border-radius: 14px; background: rgba(255,255,255,.05); padding: 6px 12px 2px; }
#fshop .chart svg.g { width: 100%; height: 120px; display: block; }
/* 왼쪽 종류 · 오른쪽 한 마리씩 팔기 → 그래프 (1/1 사용자: 내 물고기·팔기 먼저, 그래프는 아래) */
#fshop .bwrap { display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 10px 22px; margin-top: 4px; align-items: start; }
@media (min-width: 641px) { html:not(.quiet-m) #fshop .bwrap { grid-template: "t o" auto "t c" 1fr / 320px minmax(0, 1fr); } html:not(.quiet-m) #fshop .ticks { grid-area: t; } html:not(.quiet-m) #fshop .ones { grid-area: o; } html:not(.quiet-m) #fshop .chart { grid-area: c; } }
#fshop .hd { font: 400 14px Jua, sans-serif; color: rgba(255,255,255,.7); margin: 2px 2px 6px; display: flex; justify-content: space-between; gap: 8px; }
#fshop .hd.oth { margin-top: 10px; }
#fshop .tk { display: grid; grid-template-columns: 30px 1fr auto 86px; gap: 8px; align-items: center; padding: 2px 10px; border-radius: 10px; margin-bottom: 4px; background: rgba(255,255,255,.05); cursor: pointer; transition: transform .15s var(--ease-out), background .15s var(--ease-out); }
@media (hover: hover) and (pointer: fine) {
  #fshop .tk:hover { transform: translate3d(0, -2px, 0); background: rgba(255,255,255,.1); }
  #fshop .one:hover { transform: translate3d(0, -2px, 0); background: rgba(255,255,255,.09); }
}
#fshop .tk:not(.mine) { opacity: .78; }
#fshop .tk.hot { background: linear-gradient(90deg, rgba(255,120,40,.3), rgba(255,255,255,.04)); }
#fshop .tk.on { opacity: 1; background: rgba(255,138,31,.18); box-shadow: inset 0 0 0 2px #ff8a1f; }
#fshop .tk .n { font: 400 15px Jua, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#fshop .tk .n small { font: 700 11px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.55); margin-left: 4px; }
#fshop .one { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; align-items: center; padding: 3px 6px 3px 12px; border-radius: 10px; background: rgba(255,255,255,.05); margin-bottom: 4px; transition: transform .15s var(--ease-out), background .15s var(--ease-out); }
#fshop .one > span:first-child { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
#fshop .one .cm { font: 400 16px Jua, sans-serif; font-variant-numeric: tabular-nums; }
#fshop .one .cm.unk { color: rgba(255,255,255,.6); }
#fshop .one small { font-size: 11.5px; color: rgba(255,255,255,.5); }
#fshop .one .sell { padding: 5px 12px; font-size: 13px; font-weight: 800; background: rgba(255,255,255,.16); white-space: nowrap; }
#fshop .one .sell.hot { background: linear-gradient(180deg, #ff8a1f, #e8590c); }
#fshop .kind { width: 100%; height: 36px; margin-top: 2px; background: rgba(255,255,255,.14); font-size: 14px; }
#fshop .empty { padding: 18px 6px; text-align: center; color: rgba(255,255,255,.6); font-size: 14px; border-radius: 10px; background: rgba(255,255,255,.04); }
/* 휴대폰: 그래프 → 종류는 옆으로 밀어 보는 줄 → 한 마리씩 */
@media (max-width: 640px) {
  #fshop .bwrap { grid-template-columns: minmax(0, 1fr); }
  #fshop .ticks { display: flex; gap: 6px; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; padding-bottom: 2px; }
  #fshop .ticks .hd { display: none; }
  #fshop .tk { flex: none; grid-template-columns: 26px auto auto; margin: 0; scroll-snap-align: start; }
  #fshop .tk .sig, #fshop .ones .hd span:last-child { display: none; }
  #fshop .foot { flex-wrap: wrap; } #fshop .all { flex: 1; }
}
`;
let el = null, busy = '', /* 지금 파는 단추 = 'one:번호' · 'unk:종류:별' · 'kind:종류' · 'all' */ selId = null, selMine = false, picked = false, bossLine = '어서 와요! 팔 물고기를 골라 주세요.';
const name = (id) => CATCH[id]?.name || id;
const coin = (p10) => (p10 / 10).toFixed(1).replace(/\.0$/, '');
const cmTxt = (cm) => `${(+cm).toFixed(1).replace(/\.0$/, '')}cm`;
const tierOf = (id, cm) => sizeTier(scoreOfCm(id, +cm));
const dayTxt = (at) => { const d = new Date(at); return Number.isFinite(d.getTime()) ? `${d.getMonth() + 1}/${d.getDate()}` : ''; };
const img = (id, px) => { const i = modelImage(id).cloneNode(); i.className = 'f'; i.style.width = i.style.height = px + 'px'; i.alt = ''; return i.outerHTML; };
const order = (id) => SPECIES.findIndex((s) => s.id === id);

// 📈 평소 값 = 지난 24번 쉬는 시간 평균 → 지금이 몇 % 비싼지
const HIST_N = 24, SIG_PCT = 12;
function marketView(ms) {
  const hist = history(ms, HIST_N), cur = hist.at(-1);
  const avg = (id) => hist.reduce((a, h) => a + (h.list[id] || 0), 0) / hist.length;
  const pct = (id) => { const a = avg(id); return a ? Math.round((cur.list[id] / a - 1) * 100) : 0; };
  const sig = (id) => { const p = pct(id); return p >= SIG_PCT ? 'hi' : p <= -SIG_PCT ? 'lo' : 'mid'; };
  return { hist, cur, last8: hist.slice(-8), avg, pct, sig };
}
const sigHtml = (mv, id) => { const s = mv.sig(id), p = mv.pct(id); return `<span class="sig ${s}">${pctTxt(p)}</span>`; };
const pctTxt = (p) => (p > 0 ? `${p}% 비싸요` : p < 0 ? `${-p}% 싸요` : '평소 값'); // 늘 '평소보다' 기준

function build() {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'fshop';
  el.innerHTML = `<div class="box"><div class="top"><h3>🍣 횟집<small></small></h3><button class="x" type="button">✕</button></div>
    <div class="sub"><span class="when"></span><span class="news"></span><span class="day"></span></div>
    <div class="body"><div class="bwrap"><div class="ticks"></div><div class="ones"></div><div class="chart"></div></div></div>
    <div class="foot"><div class="boss"><span>🧑‍🍳</span><span class="say"></span></div><button class="all" type="button"></button></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  enableWheelX(el.querySelector('.ticks'));
  for (const ev of ['pointerdown', 'pointerup', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeShop();
    const one = e.target.closest('[data-one]');
    if (one) { if (!one.disabled) sellOne(+one.dataset.one); return; }
    const unk = e.target.closest('[data-unk]');
    if (unk) { if (!unk.disabled) sellOne(null, unk.dataset.unk, +unk.dataset.q); return; }
    const b = e.target.closest('[data-sell]');
    if (b) { if (!b.disabled) sell(b.dataset.sell || null); return; }
    const tk = e.target.closest('.tk[data-id]');
    if (tk && tk.dataset.id !== selId) { selId = tk.dataset.id; selMine = false; picked = true; playUI('click'); render(); }
  });
}
// 큰 꺾은선: 지난 8번 쉬는 시간, 점선 = 평소 값, 마지막 금빛 점 = 지금
function graph(mv, id) {
  const W = Math.round(Math.max(280, (el.querySelector('.chart')?.clientWidth || 844) - 24)); // 창 폭 그대로(휴대폰에서 글자가 눌리지 않게)
  const vals = mv.last8.map((h) => h.list[id] || 0), a = mv.avg(id), H = 120, L = 30, R = 14, T = 14, Bm = 22;
  const lo = Math.min(...vals, a) * 0.92, hi = Math.max(...vals, a) * 1.05 || 1, span = hi - lo || 1;
  const x = (i) => L + (i / (vals.length - 1)) * (W - L - R), y = (v) => T + (1 - (v - lo) / span) * (H - T - Bm);
  const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(' '), col = vals.at(-1) >= a ? '#ff6b6b' : '#6bb7ff';
  const labels = mv.last8.map((h, i) => (i % 2 === 1 || i === vals.length - 1) ? `<text x="${x(i)}" y="${H - 5}" fill="rgba(255,255,255,.55)" font-size="11" text-anchor="middle">${i === vals.length - 1 ? '지금' : periodLabel(h.p)}</text>` : '').join('');
  return `<svg class="g" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="fshop-gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${x(0)},${H - Bm} ${pts} ${x(vals.length - 1)},${H - Bm}" fill="url(#fshop-gf)"/>
    <line x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}" stroke="rgba(255,255,255,.45)" stroke-dasharray="5 5"/><text x="${L}" y="${y(a) - 4}" fill="rgba(255,255,255,.6)" font-size="11">평소 ${coin(a)}</text>
    <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>
    ${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === vals.length - 1 ? 6 : 3}" fill="${i === vals.length - 1 ? '#ffd23a' : col}"/>`).join('')}${labels}</svg>`;
}
// 가방 → 한 마리씩 [{ id, q, cm, at, i }] + 크기 모름 [{ id, q, n }]
function bagFish(bag) {
  const fish = [], unk = [];
  for (const b of bag) {
    const o = Array.isArray(b.one) ? b.one : [];
    for (const f of o) fish.push({ id: b.id, q: b.q, cm: +f.cm, at: f.at, i: f.i });
    if (b.n - o.length > 0) unk.push({ id: b.id, q: b.q, n: b.n - o.length });
  }
  return { fish, unk };
}
const wait = (k) => (busy === k ? ' wait' : ''), label = (k, t) => (busy === k ? SELLING : t);
let lastSelId = null, lastShopCoins = null, lastShopNick = '';
function render() {
  const ms = marketNow(), mv = marketView(ms), cur = mv.cur, bag = account.loggedIn ? account.fishBag || [] : [], n = bagCount(bag);
  const fd = account.fishDay, dis = busy ? 'disabled' : '';
  const headSmall = el.querySelector('h3 small');
  if (account.loggedIn) {
    const curCoins = account.player?.coins ?? 0, curNick = account.nick || '';
    let numEl = headSmall.querySelector('.coin-num');
    const bagTxt = ` · 🎒 ${n}/${BAG_MAX}`;
    if (!numEl || headSmall.dataset.bag !== bagTxt) {
      headSmall.dataset.bag = bagTxt;
      headSmall.innerHTML = `🪙 <span class="coin-num"></span>${bagTxt}`;
      numEl = headSmall.querySelector('.coin-num');
    }
    if (lastShopNick === curNick && lastShopCoins != null && lastShopCoins !== curCoins) {
      countUp(numEl, lastShopCoins, curCoins);
    } else numEl.textContent = curCoins.toLocaleString();
    lastShopCoins = curCoins; lastShopNick = curNick;
  } else { headSmall.textContent = ''; headSmall.dataset.bag = ''; lastShopCoins = null; lastShopNick = ''; }
  el.querySelector('.when').innerHTML = `값은 쉬는 시간마다 바뀌어요 · 다음은 <b>${nextLabel(ms)}</b>`;
  el.querySelector('.news').innerHTML = cur.news ? `📰 ${cur.news.text}` : ''; // 13-1 ④ 소식
  el.querySelector('.day').innerHTML = fd ? `오늘 번 코인 <b>${fd.coins}</b>` : '';

  // 종류: 내 가방 물고기(평소보다 비싼 순) → 다른 물고기 시세(🔥 대박 → 일반 → 희귀 → 전설)
  const mineIds = [...new Set(bag.filter((b) => b.n > 0).map((b) => b.id))].filter((id) => cur.list[id] != null).sort((a, b) => mv.pct(b) - mv.pct(a) || order(a) - order(b));
  const mine = new Set(mineIds), others = [cur.jackpot, ...MARKET_FISH.filter((id) => id !== cur.jackpot), ...BIG_FISH].filter((id) => !mine.has(id));
  // 처음 · 고른 내 물고기를 다 팔았으면 → 내 물고기 중 가장 비싼 때인 것(없으면 🔥 대박)
  if (!selId || cur.list[selId] == null || (selMine && !mine.has(selId))) selId = mineIds[0] || cur.jackpot;
  const cnt = (id) => bag.filter((b) => b.id === id).reduce((a, b) => a + b.n, 0);
  const tk = (id) => `<div class="tk${mine.has(id) ? ' mine' : ''}${id === cur.jackpot ? ' hot' : ''}${id === selId ? ' on' : ''}" data-id="${id}">${img(id, 30)}<span class="n">${id === cur.jackpot ? '🔥' : ''}${name(id)}${mine.has(id) ? `<small>×${cnt(id)}</small>` : ''}</span><span class="coin">${coin(cur.list[id])}</span>${sigHtml(mv, id)}</div>`;
  el.querySelector('.ticks').innerHTML = (mineIds.length ? `<div class="hd"><span>🎒 내 물고기</span><span>한 마리 코인 · 평소보다</span></div>${mineIds.map(tk).join('')}` : '')
    + `<div class="hd${mineIds.length ? ' oth' : ''}"><span>📈 ${mineIds.length ? '다른 물고기' : '오늘 물고기 값'}</span>${mineIds.length ? '' : '<span>한 마리 코인 · 평소보다</span>'}</div>${others.map(tk).join('')}`;

  // 📈 맨 위 그래프: 고른 물고기
  const id = selId, s = mv.sig(id);
  const msg = s === 'hi' ? `<span class="up">평소보다 ${mv.pct(id)}% 비싸요. 팔기 좋은 때예요!</span>` : s === 'lo' ? `<span class="dn">평소보다 ${-mv.pct(id)}% 싸요. 다음 쉬는 시간을 기다려 봐도 좋아요</span>` : '<span class="eq">평소와 비슷한 값이에요</span>';
  el.querySelector('.chart').innerHTML = `<div class="hd"><span>${name(id)} 값이 움직인 모습</span><span>지금 한 마리 ${coin(cur.list[id])}코인</span></div>${graph(mv, id)}`;

  // 오른쪽: 그 물고기 한 마리씩 (값 비싼 것 → 긴 것) + 크기 모름 + 모두 팔기
  const ones = el.querySelector('.ones');
  const ttl = `<div class="ttl">${img(id, 44)}<div><b class="n">${name(id)}</b><span class="msg">${msg}</span></div></div>`;
  const animOne = id !== lastSelId;
  lastSelId = id;
  let oIdx = 0;
  if (!account.loggedIn) ones.innerHTML = ttl + '<div class="empty">로그인하면 잡은 물고기가 가방에 들어가요</div>';
  else if (!mine.has(id)) ones.innerHTML = `${ttl}<div class="empty">${n ? '내 가방에는 없는 물고기예요' : '가방이 비었어요 · 물고기를 낚아 오세요 🎣'}</div>`;
  else {
    const { fish, unk } = bagFish(bag.filter((b) => b.id === id));
    fish.sort((a, b) => priceOf(b.id, ms, b.q) - priceOf(a.id, ms, a.q) || b.cm - a.cm);
    const hot = s === 'hi' ? ' hot' : '', total = cnt(id);
    const plan = sellPlan(bag.filter((b) => b.id === id).map((b) => [b.id, b.n, b.q]), ms);
    const stAttr = () => (animOne ? ` style="--i:${Math.min(oIdx++, 11)}"` : '');
    const stCls = animOne ? ' stagger-in' : '';
    ones.innerHTML = `${ttl}<div class="hd"><span>내 ${name(id)} ${total}마리</span><span>별이 많을수록 비싸요</span></div>`
      + fish.map((f) => { const t = tierOf(f.id, f.cm);
        return `<div class="one${stCls}"${stAttr()}><span><span class="cm">📏 ${cmTxt(f.cm)}</span>${t ? `<span class="tier" style="color:${t.color}">${t.icon} ${t.label}</span>` : ''}<span class="st${f.q ? '' : ' no'}">${stars(f.q)}</span><small>${dayTxt(f.at)}</small></span><span class="coin">🪙 ${coin(priceOf(f.id, ms, f.q))}</span><button class="sell${hot}${wait(`one:${f.i}`)}" type="button" data-one="${f.i}" ${dis}>${label(`one:${f.i}`, '팔기')}</button></div>`; }).join('')
      + unk.map((u) => `<div class="one${stCls}"${stAttr()}><span><span class="cm unk">❔ 크기 모름</span><span class="st${u.q ? '' : ' no'}">${stars(u.q)}</span><small>×${u.n} · 예전에 잡은 것</small></span><span class="coin">🪙 ${coin(priceOf(u.id, ms, u.q))}</span><button class="sell${hot}${wait(`unk:${u.id}:${u.q ?? 1}`)}" type="button" data-unk="${u.id}" data-q="${u.q ?? 1}" ${dis}>${label(`unk:${u.id}:${u.q ?? 1}`, '1마리 팔기')}</button></div>`).join('')
      + (total > 1 ? `<button class="kind${wait(`kind:${id}`)}" type="button" data-sell="${id}" ${dis}>${label(`kind:${id}`, `${name(id)} ${total}마리 모두 팔기 · 약 ${plan.coins}코인`)}</button>` : '');
  }

  // 🍣 모두 팔기 (비싼 것부터, market.js sellPlan = 서버)
  const all = el.querySelector('.all'), plan = sellPlan(bag.map((b) => [b.id, b.n, b.q]), ms);
  all.dataset.sell = ''; all.disabled = !!busy || !n; all.classList.toggle('wait', busy === 'all');
  all.textContent = busy === 'all' ? SELLING : !n ? '모두 팔기' : `가방에 있는 것 모두 팔기 · 약 ${plan.coins}코인`;
  el.querySelector('.say').textContent = bossLine;
  selMine = mine.has(selId);
}
const failLine = (st) => (st === 'unsold' ? '연결이 끊겨서 안 팔렸어요. 다시 눌러 주세요' : st === 'unknown' ? '인터넷 연결이 불안해요. 잠시 뒤 창을 다시 열어 확인해 주세요' : st === 'capped' ? '그 물고기는 지금 못 사요 😅' : st === 'no_fish' || st === 'empty' ? '그 물고기는 가방에 없네요? 😅' : '앗, 계산이 안 됐어요. 다시 눌러 주세요');
const foodTxt = (r) => (r.food_coins ? `(${FOOD_LABEL[r.food] || '간식'} +${r.food_coins}) ` : ''); // 49 🐟 붕어빵·🥫 캔 효과
function afterSold(r) {
  playUI('coin'); // 🪙 띠링
  onSold?.(r);
  import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
}
// 누른 단추를 '파는 중…'으로 바꾸고 보내기. 답을 놓쳤는데 팔려 있었으면 여기서 마무리하고 null
async function send(key, fn) {
  busy = key; render();
  const r = await trySell(fn, () => { bossLine = SLOW_LINE; render(); });
  busy = '';
  if (r.status !== 'late') return r;
  bossLine = '늦었지만 잘 팔렸어요. 코인도 들어왔어요';
  afterSold(r); render();
  return null;
}
// 🍣 한 마리만 (138): one = 그 물고기 번호 · 없으면 그 칸의 크기 모름 1마리
async function sellOne(one, id = null, q = null) {
  const r = await send(one != null ? `one:${one}` : `unk:${id}:${q}`, () => fishSellOne(one, id, q));
  if (!r) return;
  if (r.status === 'ok') {
    const s = r.sold?.[0], t = s?.cm != null ? tierOf(s.id, s.cm) : null;
    bossLine = `🪙 +${r.coins}코인! ${foodTxt(r)}` + (t ? `${cmTxt(s.cm)}짜리 ${name(s.id)}라니… ${t.label}이네요! 😮` : s?.cm != null ? `${cmTxt(s.cm)} ${name(s.id)}, 잘 손질해 둘게요!` : '고마워요, 또 와요~');
    afterSold(r);
  } else bossLine = failLine(r.status);
  render();
}
async function sell(id) {
  const r = await send(id ? `kind:${id}` : 'all', () => fishSell(id));
  if (!r) return;
  if (r.status === 'ok') {
    const big = (r.sold || []).find((s) => CATCH[s.id]?.grade !== 'common');
    const hot = (r.sold || []).find((s) => s.id === history(marketNow(), 1)[0].jackpot);
    const top = (r.sold || []).some((s) => s.q === 3);
    bossLine = `🪙 +${r.coins}코인! ${foodTxt(r)}` + (r.kept ? `오늘은 여기까지 살게요. ${r.kept}마리는 내일 다시 가져와요 🙏` : top && !big ? '★★★! 손질이 필요 없을 만큼 싱싱하네요 ✨' : big ? `${name(big.id)}! 오늘 장사 잘 되겠네요 😆` : hot ? `${name(hot.id)} 오늘 금값인데, 타이밍 좋아요!` : '고마워요, 또 와요~');
    afterSold(r);
  } else bossLine = failLine(r.status);
  render();
}
let onSold = null;
export function openShop(opt = {}) {
  onSold = opt.onSold || null;
  if (!el) build();
  selId = null; picked = false; // 열 때마다 내 물고기 중 가장 비싼 때인 것부터
  el.classList.add('open'); render();
  fishNews(liveWx()).then((ok) => ok && el.classList.contains('open') && render());
  if (account.loggedIn) fishBagLoad().then(() => { if (!picked) selId = null; if (el.classList.contains('open')) render(); }); // 가방이 늦게 와도 내 물고기부터;
}
export function closeShop() { el?.classList.remove('open'); }
export const shopOpen = () => !!el?.classList.contains('open');
