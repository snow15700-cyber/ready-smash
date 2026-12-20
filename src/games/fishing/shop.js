// 🍣 횟집 창: 📈 시세표(일반 7종 + 희귀 8 · 전설 2(13-1 ②) · ▲빨강/▼파랑 · 지난 8회 꺾은선 · 🔥 오늘의 대박) + 🎒 가방(종류 × ⭐ 별 칸 · 모두 팔기)
// 138(12/18 사용자 확정): 칸을 누르면 한 마리씩(cm) 펼쳐져 골라 팔기 · 138 전에 잡은 것은 '크기 모름' · 펼친 곳에 '이 칸 모두 팔기'
// docs/dev/fishing.md 14-6. 규칙은 market.js, 코인은 서버(account.js fishSell)가 그 순간 시세로.
// 낚시 화면 오른쪽 위 '🍣 횟집' 버튼(1a) · 선착장 횟집 건물·📈 칠판을 눌러도(1b, ui/fishing.js openMarket) 엶
import { watchIcons } from '../../emojiIcons.js';
import { FOOD_LABEL } from '../props/rules.js';
import { account, fishBagLoad, fishNews, fishSell, fishSellOne, marketNow } from '../../account.js';
import { liveWx } from '../../plazaSky.js';
import { CATCH, GENRE_LABEL, SPECIES, scoreOfCm, sizeTier } from './rules.js';
import { BAG_MAX, BIG_FISH, MARKET_FISH, QUAL_X, bagCount, history, nextLabel, periodLabel, priceOf, sellPlan, stars } from './market.js';
import { modelImage } from './dex.js';
import { playUI } from '../../audio.js';

const css = `
#fshop { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(8,16,34,.55); font-family: 'Pretendard Variable', system-ui, sans-serif; color: #fff; }
#fshop.open { display: flex; }
#fshop .box { width: min(820px, calc(100vw - 36px)); max-height: calc(100vh - 64px); max-height: calc(100dvh - 72px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); display: flex; flex-direction: column; border-radius: 22px; background: rgb(17,28,54); border: 1px solid rgba(255,255,255,.18); overflow: hidden; }
#fshop .top { display: flex; align-items: center; gap: 10px; padding: 14px 16px 8px; }
#fshop h3 { margin: 0; font: 400 22px Jua, sans-serif; flex: 1; }
#fshop h3 small { font: 600 14px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.7); margin-left: 8px; }
#fshop button { font: 700 14px 'Pretendard Variable', sans-serif; border: 0; border-radius: 99px; cursor: pointer; color: #fff; }
#fshop .x { background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); padding: 7px 12px; }
#fshop .body { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 4px 16px 16px; overflow-y: auto; overscroll-behavior: contain; will-change: transform; contain: content; }
#fshop .panel { border-radius: 16px; padding: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); min-width: 0; overflow: visible; } /* 공용 .panel의 overflow:auto면 휴대폰에서 칸이 눌려 잘림 */
#fshop .panel h4 { margin: 0 0 8px; font: 400 17px Jua, sans-serif; display: flex; justify-content: space-between; align-items: baseline; }
#fshop .panel h4 small { font: 600 12px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); }
#fshop .board { background: #1f3b2f; border: 4px solid #8a5a32; border-radius: 12px; padding: 8px 10px; font-family: Jua, sans-serif; } /* 칠판 */
#fshop .row { display: grid; grid-template-columns: 22px 1fr 64px 46px 56px; align-items: center; gap: 6px; padding: 4px 0; border-bottom: 1px dashed rgba(255,255,255,.14); font-size: 15px; }
#fshop .row > span:nth-child(2) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#fshop .row:last-child { border-bottom: 0; }
#fshop .row.hot { background: linear-gradient(90deg, rgba(255,120,40,.35), transparent); border-radius: 8px; padding-left: 4px; }
#fshop .row .p { text-align: right; font-size: 17px; }
#fshop .news { margin: 0 0 8px; padding: 7px 10px; border-radius: 10px; background: rgba(255,230,120,.14); border: 1px solid rgba(255,220,110,.35); font-size: 13.5px; line-height: 1.4; }
#fshop .news b { color: #ffe08a; margin-right: 4px; }
#fshop .row .nw { font-size: 11px; margin-left: 3px; }
#fshop .row .gn { font-size: 12px; margin-right: 3px; }
#fshop .sec { font-size: 13px; color: #ffe9a8; padding: 8px 0 2px; border-bottom: 1px solid rgba(255,255,255,.22); display: flex; justify-content: space-between; }
#fshop .sec small { font: 600 11px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.6); }
#fshop .row.leg { background: linear-gradient(90deg, rgba(255,210,60,.18), transparent); border-radius: 8px; padding-left: 4px; }
#fshop .up { color: #ff6b6b; } #fshop .dn { color: #6bb7ff; } #fshop .eq { color: rgba(255,255,255,.55); }
#fshop .row svg:not(.ic) { width: 56px; height: 20px; }
#fshop .note { font-size: 12px; color: rgba(255,255,255,.65); margin-top: 8px; line-height: 1.5; }
#fshop .bag { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
#fshop .fc { border-radius: 14px; padding: 4px 4px 8px; text-align: center; background: linear-gradient(180deg, rgba(191,230,251,.22), rgba(143,208,242,.1)); position: relative; }
#fshop .fc.rare { background: linear-gradient(180deg, rgba(110,160,255,.35), rgba(90,140,240,.15)); }
#fshop .fc.legend { background: linear-gradient(180deg, rgba(255,214,90,.45), rgba(255,170,60,.18)); }
#fshop .fc img { width: 100%; aspect-ratio: 1; display: block; }
#fshop .fc .nm { font: 400 14px Jua, sans-serif; }
#fshop .fc .st { position: absolute; left: 8px; top: 5px; font: 400 14px Jua, sans-serif; color: #ffd23a; text-shadow: 0 1px 2px rgba(0,0,0,.6); letter-spacing: -1px; }
#fshop .fc .st.no { color: rgba(255,255,255,.55); }
#fshop .fc .cnt { position: absolute; right: 8px; top: 6px; font: 800 13px 'Pretendard Variable', sans-serif; background: rgba(0,0,0,.45); border-radius: 99px; padding: 1px 7px; }
#fshop .fc button { margin-top: 4px; padding: 5px 10px; background: rgba(255,255,255,.14); font-size: 12px; }
#fshop .all { width: 100%; margin-top: 10px; height: 46px; font-size: 16px; background: linear-gradient(180deg, #ff8a1f, #e8590c); box-shadow: 0 6px 16px rgba(232,89,12,.35); }
#fshop .day { margin-top: 6px; font-size: 12px; text-align: center; color: rgba(255,255,255,.7); }
#fshop .day b { color: #ffd36b; }
#fshop .all:disabled, #fshop .fc button:disabled { opacity: .45; cursor: default; }
#fshop .empty { padding: 24px 6px; text-align: center; color: rgba(255,255,255,.6); font-size: 14px; }
#fshop .boss { display: flex; gap: 8px; align-items: center; margin-top: 10px; font-size: 13px; min-height: 34px; }
#fshop .boss span:first-child { font-size: 26px; }
#fshop .boss .say { background: rgba(255,255,255,.12); border-radius: 12px; padding: 6px 10px; }
#fshop .fc .sz { font: 700 11.5px 'Pretendard Variable', sans-serif; color: rgba(255,255,255,.75); }
#fshop .fc.on { box-shadow: 0 0 0 2px #ffd23a; }
#fshop .fc { cursor: pointer; }
#fshop .pick { grid-column: 1 / -1; border-radius: 14px; padding: 8px 10px; background: rgba(0,0,0,.25); border: 1px solid rgba(255,210,60,.45); }
#fshop .pick .ph { display: flex; align-items: center; justify-content: space-between; font: 400 15px Jua, sans-serif; margin-bottom: 4px; }
#fshop .pick .ph button { padding: 3px 9px; background: rgba(255,255,255,.12); font-size: 12px; }
#fshop .pick .one { display: flex; align-items: center; gap: 8px; padding: 5px 2px; border-bottom: 1px dashed rgba(255,255,255,.14); font-size: 14px; }
#fshop .pick .one:last-of-type { border-bottom: 0; }
#fshop .pick .one b { font: 400 17px Jua, sans-serif; min-width: 70px; }
#fshop .pick .one .tg { font-size: 12px; color: #ffd23a; }
#fshop .pick .one small { color: rgba(255,255,255,.55); font-size: 12px; flex: 1; }
#fshop .pick .one button { padding: 5px 11px; background: rgba(255,255,255,.16); font-size: 12px; }
#fshop .pick .one.unk b { color: rgba(255,255,255,.6); }
#fshop .pick .cellall { width: 100%; margin-top: 6px; padding: 7px; background: rgba(255,138,31,.35); font-size: 13px; }
#fshop .pick button:disabled { opacity: .45; cursor: default; }
@media (max-width: 640px) { #fshop .body { grid-template-columns: 1fr; } }
/* 좁은 칠판(휴대폰 세로·가로 2단): 숫자 칸을 줄여 이름이 들어가게 */
@media (max-width: 420px), (max-width: 900px) and (min-width: 641px) { #fshop .row { grid-template-columns: 20px 1fr 36px 44px 44px; gap: 4px; font-size: 14px; } #fshop .row .p { font-size: 15px; } #fshop .row svg { width: 44px; } }
`;
let el = null, busy = false, pickKey = null, bossLine = '어서 와요! 오늘 시세 한번 보고 가요.';
const name = (id) => CATCH[id]?.name || id;
const emoji = (id) => CATCH[id]?.emoji || '🐟';
const gIcon = (id) => (CATCH[id]?.genre ? `<span class="gn" title="${GENRE_LABEL[CATCH[id].genre]} 자리에서 잘 나와요">${GENRE_LABEL[CATCH[id].genre].split(' ')[0]}</span>` : ''); // 13-3 ⑤ 장르
const coin = (p10) => (p10 / 10).toFixed(1).replace(/\.0$/, '');

function build() {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'fshop';
  el.innerHTML = `<div class="box"><div class="top"><h3>🍣 횟집<small></small></h3><button class="x" type="button">✕</button></div>
    <div class="body"><div class="panel"><h4>📈 오늘의 시세 <small class="when"></small></h4><div class="news"></div><div class="board"></div><div class="note"></div></div>
    <div class="panel"><h4>🎒 내 가방 <small class="cnt"></small></h4><div class="bag"></div><button class="all" type="button"></button><div class="day"></div>
    <div class="boss"><span>🧑‍🍳</span><span class="say"></span></div></div></div></div>`;
  document.body.appendChild(el); watchIcons(el);
  for (const ev of ['pointerdown', 'pointerup', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return closeShop();
    const one = e.target.closest('[data-one]');
    if (one) { if (!one.disabled) sellOne(+one.dataset.one); return; }
    const unk = e.target.closest('[data-unk]');
    if (unk) { if (!unk.disabled) sellOne(null, unk.dataset.unk, +unk.dataset.q); return; }
    const b = e.target.closest('[data-sell]');
    if (b) { if (!b.disabled) sell(b.dataset.sell || null, b.dataset.q ? +b.dataset.q : null); return; }
    if (e.target.closest('.pick .px')) { pickKey = null; return render(); }
    const fc = e.target.closest('.fc[data-k]'); // 칸을 누르면 한 마리씩 펼침 (다시 누르면 접힘)
    if (fc) { pickKey = pickKey === fc.dataset.k ? null : fc.dataset.k; playUI('click'); render(); }
  });
}
// 꺾은선 (지난 8회)
function spark(vals) {
  const lo = Math.min(...vals), hi = Math.max(...vals), w = 56, h = 20;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * (w - 4) + 2},${hi === lo ? h / 2 : h - 3 - ((v - lo) / (hi - lo)) * (h - 6)}`).join(' ');
  const last = pts.split(' ').at(-1).split(',');
  return `<svg viewBox="0 0 ${w} ${h}"><polyline points="${pts}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="#ffd23a"/></svg>`;
}
function render() {
  const ms = marketNow(), hist = history(ms, 8), cur = hist.at(-1), prev = hist.at(-2);
  el.querySelector('.when').textContent = `${periodLabel(cur.p)} 쉬는 시간부터`;
  // 📰 소식 (13-1 ④): 그 물고기 값 ×1.3 / ×0.7 — 대구 날씨와 엮임
  el.querySelector('.news').innerHTML = cur.news ? `<b>📰</b>${cur.news.text}` : '';
  const dem = cur.demand || {};
  const order = [cur.jackpot, ...MARKET_FISH.filter((id) => id !== cur.jackpot)];
  const row = (id, cls = '') => {
    const v = cur.list[id], d = v - prev.list[id];
    const ch = d > 0 ? `<span class="up">▲${coin(d)}</span>` : d < 0 ? `<span class="dn">▼${coin(-d)}</span>` : '<span class="eq">–</span>';
    return `<div class="row${id === cur.jackpot ? ' hot' : ''}${cls}"><span>${emoji(id)}</span><span>${id === cur.jackpot ? '🔥 ' : ''}${gIcon(id)}${name(id)}${cur.news?.id === id ? `<span class="nw" title="오늘의 소식">📰${cur.news.dir > 0 ? '▲' : '▼'}</span>` : ''}${dem[id] ? `<span class="nw" title="지난 쉬는 시간에 ${dem[id] < 10 ? '많이' : '안'} 팔려서">🛒${dem[id] < 10 ? '▼' : '▲'}</span>` : ''}</span><span class="p">${coin(v)}</span>${ch}${spark(hist.map((h) => h.list[id]))}</div>`;
  };
  // 희귀·전설도 오르내림 (13-1 ②): 칸을 나눠서 아래에
  const grp = (g) => BIG_FISH.filter((id) => CATCH[id]?.grade === g);
  el.querySelector('.board').innerHTML = order.map((id) => row(id)).join('')
    + '<div class="sec">💎 희귀</div>' + grp('rare').map((id) => row(id)).join('')
    + '<div class="sec">👑 전설</div>' + grp('legend').map((id) => row(id, ' leg')).join('');
  el.querySelector('.note').innerHTML = `🔥 대박 ×2 · ⭐ 별이 많을수록 비싸요 · 다음 시세 <b>${nextLabel(ms)}</b>`;

  const bag = account.fishBag || [], n = bagCount(bag);
  el.querySelector('h3 small').textContent = account.loggedIn ? `🪙 ${account.player?.coins ?? 0}` : '';
  el.querySelector('.cnt').textContent = `${n} / ${BAG_MAX}`;
  const box = el.querySelector('.bag'); box.innerHTML = '';
  if (!account.loggedIn) box.innerHTML = '<div class="empty">로그인하면 잡은 물고기가 가방에 들어가요</div>';
  else if (!n) box.innerHTML = '<div class="empty">가방이 비었어요 · 물고기를 낚아 오세요 🎣</div>';
  // 같은 종류라도 별마다 따로 칸 (41 — 별을 모르는 옛 서버면 q 없음 → 별 안 그림)
  const sorted = [...bag].sort((a, b) => SPECIES.findIndex((s) => s.id === a.id) - SPECIES.findIndex((s) => s.id === b.id) || (b.q ?? 1) - (a.q ?? 1));
  if (pickKey && !sorted.some((b) => cellKey(b) === pickKey)) pickKey = null;
  for (const b of sorted) {
    const k = cellKey(b), d = document.createElement('div'); d.className = `fc ${CATCH[b.id]?.grade || ''}${k === pickKey ? ' on' : ''}`; d.dataset.k = k;
    d.appendChild(modelImage(b.id).cloneNode());
    const st = b.q == null ? '' : `<span class="st${b.q ? '' : ' no'}" title="품질 값 ×${QUAL_X[b.q] / 10}">${stars(b.q)}</span>`;
    d.insertAdjacentHTML('beforeend', `${st}<span class="cnt">×${b.n}</span><div class="nm">${name(b.id)}</div><div class="sz">${sizeRange(b)}</div><button type="button">${k === pickKey ? '접기 ▴' : '🔍 골라 팔기'}</button>`);
    box.appendChild(d);
    if (k === pickKey) box.insertAdjacentHTML('beforeend', pickHtml(b, ms));
  }
  const all = el.querySelector('.all');
  // 하루 한도(40, market.js DAY_CAP): 오늘 판 코인 · 남은 한도 안에서만 팔림
  const fd = account.fishDay, left = fd ? Math.max(0, fd.cap - fd.coins) : Infinity;
  const plan = sellPlan(bag.map((b) => [b.id, b.n, b.q]), ms, left);
  all.dataset.sell = ''; all.disabled = busy || !n || left <= 0;
  all.textContent = !n ? '🍣 모두 팔기' : left <= 0 ? '🍣 오늘은 다 팔았어요' : `🍣 모두 팔기 · 🪙 약 ${plan.coins}${plan.kept ? ` (${plan.kept}마리는 내일)` : ''}`;
  el.querySelector('.day').innerHTML = fd ? `오늘 판 코인 <b>${fd.coins}</b> / ${fd.cap}` : '';
  el.querySelector('.say').textContent = bossLine;
}
const cellKey = (b) => `${b.id}|${b.q ?? ''}`;
const ones = (b) => (Array.isArray(b.one) ? b.one : []);
const cmTxt = (cm) => `${(+cm).toFixed(1).replace(/\.0$/, '')}cm`;
const tierOf = (id, cm) => sizeTier(scoreOfCm(id, +cm));
const dayTxt = (at) => { const d = new Date(at); return Number.isFinite(d.getTime()) ? `${d.getMonth() + 1}/${d.getDate()} 잡음` : ''; };
// 칸 아래 작은 글씨: 크기 범위 (모르는 것만 있으면 '크기 모름')
function sizeRange(b) {
  const o = ones(b), unk = b.n - o.length;
  if (!o.length) return '❔ 크기 모름';
  const hi = +o[0].cm, lo = +o.at(-1).cm, t = tierOf(b.id, hi);
  return `${t ? t.icon + ' ' : ''}${o.length > 1 ? `${cmTxt(lo).replace('cm', '')}~${cmTxt(hi)}` : cmTxt(hi)}${unk > 0 ? ` +❔${unk}` : ''}`;
}
// 펼친 칸: 한 마리씩 (큰 것부터) + 크기 모름 + 이 칸 모두 팔기
function pickHtml(b, ms) {
  const p = priceOf(b.id, ms, b.q), dis = busy ? 'disabled' : '', o = ones(b), unk = b.n - o.length;
  const rows = o.map((f) => {
    const t = tierOf(b.id, f.cm);
    return `<div class="one"><b>📏 ${cmTxt(f.cm)}</b>${t ? `<span class="tg">${t.icon} ${t.label}</span>` : ''}<small>${dayTxt(f.at)}</small><button type="button" data-one="${f.i}" ${dis}>팔기 · ${coin(p)}</button></div>`;
  }).join('') + (unk > 0 ? `<div class="one unk"><b>❔ 크기 모름</b><small>×${unk} · 예전에 잡은 물고기</small><button type="button" data-unk="${b.id}" data-q="${b.q ?? 1}" ${dis}>1마리 팔기 · ${coin(p)}</button></div>` : '');
  return `<div class="pick"><div class="ph"><span>${emoji(b.id)} ${name(b.id)} ${b.q == null ? '' : stars(b.q)} · 한 마리씩 골라 팔기</span><button type="button" class="px">✕</button></div>${rows}
    ${b.n > 1 ? `<button type="button" class="cellall" data-sell="${b.id}" ${b.q == null ? '' : `data-q="${b.q}"`} ${dis}>이 칸 ${b.n}마리 모두 팔기 · ${coin(p * b.n)}</button>` : ''}</div>`;
}
// 🍣 한 마리만 (138): one = 그 물고기 번호 · 없으면 그 칸의 크기 모름 1마리
async function sellOne(one, id = null, q = null) {
  busy = true; render();
  const r = await fishSellOne(one, id, q);
  busy = false;
  if (r.status === 'ok') {
    playUI('coin');
    const s = r.sold?.[0], t = s?.cm != null ? tierOf(s.id, s.cm) : null;
    bossLine = `🪙 +${r.coins}코인! ${r.food_coins ? `(${FOOD_LABEL[r.food] || '간식'} +${r.food_coins}) ` : ''}`
      + (t ? `${cmTxt(s.cm)}짜리 ${name(s.id)}라니… ${t.label}이네요! 😮` : s?.cm != null ? `${cmTxt(s.cm)} ${name(s.id)}, 잘 손질해 둘게요!` : '고마워요, 또 와요~');
    onSold?.(r);
    import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
  } else bossLine = r.status === 'capped' ? '오늘은 더 못 사요 😅 내일 다시 와 주세요! (하루 4000코인까지)' : r.status === 'no_fish' ? '그 물고기는 가방에 없네요? 😅' : '앗, 계산이 안 됐어요. 다시 눌러 주세요';
  render();
}
async function sell(id, q = null) {
  busy = true; render();
  const r = await fishSell(id, q);
  busy = false;
  if (r.status === 'ok') {
    playUI('coin'); // 🪙 띠링
    const big = (r.sold || []).find((s) => CATCH[s.id]?.grade !== 'common');
    const hot = (r.sold || []).find((s) => s.id === history(marketNow(), 1)[0].jackpot);
    const top = (r.sold || []).some((s) => s.q === 3);
    bossLine = `🪙 +${r.coins}코인! ${r.food_coins ? `(${FOOD_LABEL[r.food] || '간식'} +${r.food_coins}) ` : ''}` + (r.kept ? `오늘은 여기까지 살게요. ${r.kept}마리는 내일 다시 가져와요 🙏` : top && !big ? '★★★! 손질이 필요 없을 만큼 싱싱하네요 ✨' : big ? `${name(big.id)}! 오늘 장사 잘 되겠네요 😆` : hot ? `${name(hot.id)} 오늘 금값인데, 타이밍 좋아요!` : '고마워요, 또 와요~'); // 49 🐟 붕어빵·🥫 캔 효과
    onSold?.(r);
    import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
  } else bossLine = r.status === 'capped' ? '오늘은 더 못 사요 😅 내일 다시 와 주세요! (하루 4000코인까지)' : r.status === 'empty' ? '가방이 비었는데요? 😅' : '앗, 계산이 안 됐어요. 다시 눌러 주세요';
  render();
}
let onSold = null;
export function openShop(opt = {}) {
  onSold = opt.onSold || null;
  if (!el) build();
  el.classList.add('open'); render();
  fishNews(liveWx()).then((ok) => ok && el.classList.contains('open') && render());
  if (account.loggedIn) fishBagLoad().then(() => el.classList.contains('open') && render());
}
export function closeShop() { el?.classList.remove('open'); }
export const shopOpen = () => !!el?.classList.contains('open');
