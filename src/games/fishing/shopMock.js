// 🍣 횟집 창 재디자인 시안 (fish-shop-mock.html) — A 한 줄 목록 · B 주식 앱 · C 한 마리 카드
// 시세는 진짜 규칙(market.js), 가방은 가짜. 팔면 이 화면에서만 빠짐.
import { watchIcons } from '../../emojiIcons.js';
import { nowMs } from '../../breaks.js';
import { CATCH, scoreOfCm, sizeTier } from './rules.js';
import { DAY_CAP, history, nextLabel, periodLabel, priceOf, stars } from './market.js';
import { modelImage } from './dex.js';

const Q = new URLSearchParams(location.search);
const V = (Q.get('v') || 'A').toUpperCase(), PHONE = Q.get('phone') === '1';
let tab = Q.get('tab') || 'bag';
const ms = nowMs(), hist = history(ms, 24), cur = hist.at(-1), prev = hist.at(-2), last8 = hist.slice(-8);
const name = (id) => CATCH[id]?.name || id;
const grade = (id) => CATCH[id]?.grade || 'common';
const coin = (p10) => (p10 / 10).toFixed(1).replace(/\.0$/, '');
const cmTxt = (cm) => `${(+cm).toFixed(1).replace(/\.0$/, '')}cm`;
const img = (id, px) => { const i = modelImage(id).cloneNode(); i.className = 'f'; i.style.width = i.style.height = px + 'px'; return i.outerHTML; };
// 평소 값 = 지난 24번 쉬는 시간 평균 → 지금이 몇 % 비싼지 (±12% 넘으면 신호)
const avg = (id) => hist.reduce((a, h) => a + h.list[id], 0) / hist.length;
const pct = (id) => Math.round((cur.list[id] / avg(id) - 1) * 100);
const sigOf = (id) => { const p = pct(id); return p >= 12 ? 'hi' : p <= -12 ? 'lo' : 'mid'; };
const SIG_TXT = { hi: '비싸요', mid: '보통', lo: '싸요' };
const sigHtml = (id, short = false) => { const s = sigOf(id), p = pct(id); return `<span class="sig ${s}">${s === 'hi' ? '🔺' : s === 'lo' ? '🔻' : '•'} ${short ? (p > 0 ? '+' : '') + p + '%' : `평소보다 ${p > 0 ? '+' : ''}${p}% · ${SIG_TXT[s]}`}</span>`; };
const tierHtml = (id, cm) => { const t = sizeTier(scoreOfCm(id, cm)); return t ? `<span class="tier" style="color:${t.color}">${t.icon} ${t.label}</span>` : ''; };
const stHtml = (q) => `<span class="st${q ? '' : ' no'}">${stars(q)}</span>`;

// 가짜 가방: 한 마리씩 (같은 고등어라도 길이마다 따로)
let uid = 0;
const bag = [
  ['mackerel', 2, 38.2], ['mackerel', 2, 41], ['mackerel', 2, 47.5], ['mackerel', 2, 158.6], ['mackerel', 3, 51],
  ['squid', 1, 33], ['squid', 1, 61.2], ['seabream', 2, 88], ['yellowtail', 3, 104], ['yellowtail', 3, 170.4],
  ['puffer', 0, 30], ['goldball', 2, 77], ['horse', 1, 44.1], ['rockfish', 2, 36.8],
].map(([id, q, cm], i) => ({ i: ++uid, id, q, cm, at: ms - i * 5.3e6 }));
const val = (f) => priceOf(f.id, ms, f.q);
const sorted = () => [...bag].sort((a, b) => val(b) - val(a) || b.cm - a.cm);
let coins = 1240, sold = 120, say = '어서 와요! 비싼 것부터 보여 드릴게요.', checked = new Set(), selId = null;

function sell(list) {
  if (!list.length) return;
  const t = Math.floor(list.reduce((a, f) => a + val(f), 0) / 10);
  for (const f of list) bag.splice(bag.indexOf(f), 1), checked.delete(f.i);
  coins += t; sold += t;
  const top = list.reduce((a, f) => (val(f) > val(a) ? f : a));
  say = list.length === 1 ? `🪙 +${t}! ${cmTxt(top.cm)} ${name(top.id)}, 잘 손질해 둘게요!` : `🪙 +${t}! ${list.length}마리 고마워요~`;
  render();
}
const frame = (inner, foot) => `<div class="top"><h3>🍣 횟집<small>🪙 ${coins}</small></h3><button class="x">✕</button></div>
  <div class="sub"><span>📈 ${periodLabel(cur.p)} 쉬는 시간 시세 · 다음 <b>${nextLabel(ms)}</b></span>${cur.news ? `<span class="news">📰 ${cur.news.text}</span>` : ''}<span>오늘 판 코인 <b>${sold}</b> / ${DAY_CAP}</span></div>
  ${inner}<div class="foot"><div class="boss"><span>🧑‍🍳</span><span class="say">${say}</span></div>${foot}</div>`;
const allBtn = () => `<button class="big" data-all ${bag.length ? '' : 'disabled'}>🍣 모두 팔기 · 🪙 ${Math.floor(bag.reduce((a, f) => a + val(f), 0) / 10)}</button>`;

// ── A: 한 줄 목록 (비싼 순, 체크해서 팔기) + 📈 시세 탭(평소보다 몇 % 막대) ──
function A() {
  const tabs = `<div class="tabs"><button data-tab="bag" class="${tab === 'bag' ? 'on' : ''}">🎒 내 가방 (${bag.length})</button><button data-tab="market" class="${tab === 'market' ? 'on' : ''}">📈 오늘 시세</button></div>`;
  if (tab === 'market') return frame(tabs + `<div class="body">${bars()}</div>`, allBtn());
  const rows = sorted().map((f) => `<div class="one ${grade(f.id)}${checked.has(f.i) ? ' chk' : ''}" data-ck="${f.i}"><span class="ck">${checked.has(f.i) ? '✓' : ''}</span>${img(f.id, PHONE ? 44 : 56)}
    <div><div class="nm">${name(f.id)} ${stHtml(f.q)}</div><div class="meta"><span class="cm">📏 ${cmTxt(f.cm)}</span>${tierHtml(f.id, f.cm)}</div></div>
    <span class="sigc">${sigHtml(f.id)}</span><span class="coin">🪙 ${coin(val(f))}</span><button class="sell${sigOf(f.id) === 'hi' ? ' hot' : ''}" data-one="${f.i}">팔기</button></div>`).join('');
  const sel = bag.filter((f) => checked.has(f.i));
  const foot = sel.length ? `<button class="big" data-sel>✓ 고른 ${sel.length}마리 팔기 · 🪙 ${Math.floor(sel.reduce((a, f) => a + val(f), 0) / 10)}</button>` : allBtn();
  return frame(tabs + `<div class="body lst"><div class="hd"><span>💰 비싼 것부터</span><span>✓ 눌러서 여러 마리 고르기</span></div>${rows || '<div class="hd">가방이 비었어요 🎣</div>'}</div>`, foot);
}
// 📈 시세 막대: 가운데 = 평소 값, 오른쪽 빨강 = 비쌈, 왼쪽 파랑 = 쌈. 내가 가진 물고기는 위로 + 밝게
function bars(onlyMine = false) {
  const mine = new Set(bag.map((f) => f.id));
  const ids = Object.keys(cur.list).filter((id) => !CATCH[id]?.cond || CATCH[id].cond !== 'xmas');
  const list = ids.filter((id) => !onlyMine || mine.has(id)).sort((a, b) => (mine.has(b) - mine.has(a)) || pct(b) - pct(a));
  const row = (id) => { const p = pct(id), w = Math.min(50, Math.abs(p) * 1.25), s = sigOf(id);
    return `<div class="bar${mine.has(id) ? ' mine' : ''}">${img(id, 36)}<span class="n">${id === cur.jackpot ? '🔥' : ''}${name(id)}<small>🪙 ${coin(cur.list[id])}${mine.has(id) ? ' · 🎒 있음' : ''}</small></span>
      <span class="track"><i class="fill ${p >= 0 ? 'hi' : 'lo'}" style="${p >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></i></span><span class="pct ${s === 'hi' ? 'up' : s === 'lo' ? 'dn' : 'eq'}">${p > 0 ? '+' : ''}${p}%</span></div>`; };
  return `<div class="bars"><div class="legend"><span>🔻 평소보다 싸요</span><span>평소</span><span>비싸요 🔺</span></div>${list.map(row).join('')}</div>`;
}

// ── B: 주식 앱 — 왼쪽 내 종목(가진 물고기 종류, 비싼 신호 순) · 오른쪽 큰 그래프 + 한 마리씩 ──
function B() {
  const kinds = [...new Set(bag.map((f) => f.id))].sort((a, b) => pct(b) - pct(a));
  if (!kinds.includes(selId)) selId = kinds[0] || null;
  const left = kinds.map((id) => { const n = bag.filter((f) => f.id === id).length, d = cur.list[id] - prev.list[id];
    return `<div class="tick${id === selId ? ' on' : ''}" data-sel-id="${id}">${img(id, 30)}<span class="n">${name(id)}<small>×${n}</small></span>
      <span class="coin">${coin(cur.list[id])}</span>${sigHtml(id, true)}</div>`; }).join('');
  let chart = '', right = '<div class="hd">가방이 비었어요 🎣</div>';
  if (selId) {
    const id = selId, s = sigOf(id), fish = bag.filter((f) => f.id === id).sort((a, b) => val(b) - val(a) || b.cm - a.cm);
    const msg = s === 'hi' ? '<span class="up">🔺 지금 평소보다 비싸요 — 팔기 좋은 때!</span>' : s === 'lo' ? '<span class="dn">🔻 지금은 싸요 — 다음 쉬는 시간을 기다려 봐도 좋아요</span>' : '<span class="eq">• 평소 값이에요</span>';
    chart = `<div class="chart"><div class="ttl">${img(id, 40)}<span class="n">${name(id)}</span><span class="msg">${msg}</span><span class="coin">🪙 ${coin(cur.list[id])}</span></div>${graph(id)}</div>`;
    right = `<div class="ones"><div class="hd"><span>🎒 내 ${name(id)} ${fish.length}마리 · 길이마다 따로</span><span>⭐ 별이 많을수록 비싸요</span></div>
      ${fish.map((f) => `<div class="one"><span><span class="cm">📏 ${cmTxt(f.cm)}</span> ${tierHtml(f.id, f.cm)} ${stHtml(f.q)}</span><span class="coin">🪙 ${coin(val(f))}</span><button class="sell${s === 'hi' ? ' hot' : ''}" data-one="${f.i}">팔기</button></div>`).join('')}
      ${fish.length > 1 ? `<button class="big sec" style="width:100%" data-kind="${id}">${name(id)} ${fish.length}마리 모두 팔기 · 🪙 ${Math.floor(fish.reduce((a, f) => a + val(f), 0) / 10)}</button>` : ''}</div>`;
  }
  // 📈 그래프 = 맨 위 가로 전체(12/21 사용자: 주식창을 위로) → 아래 왼쪽 종류 · 오른쪽 한 마리씩
  return frame(`<div class="body">${chart}<div class="bwrap"><div class="ticks">${left}</div><div>${right}</div></div></div>`, allBtn());
}
// 큰 꺾은선: 지난 8번 쉬는 시간, 점선 = 평소 값, 마지막 점 = 지금
function graph(id) {
  const vals = last8.map((h) => h.list[id]), a = avg(id), W = 820, H = 120, L = 30, R = 14, T = 14, Bm = 24;
  const lo = Math.min(...vals, a) * 0.92, hi = Math.max(...vals, a) * 1.05;
  const x = (i) => L + (i / (vals.length - 1)) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - Bm);
  const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(' '), up = vals.at(-1) >= a;
  const col = up ? '#ff6b6b' : '#6bb7ff';
  const labels = last8.map((h, i) => (i % 2 === 1 || i === vals.length - 1) ? `<text x="${x(i)}" y="${H - 6}" fill="rgba(255,255,255,.55)" font-size="11" text-anchor="middle">${i === vals.length - 1 ? '지금' : periodLabel(h.p)}</text>` : '').join('');
  return `<svg class="g" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${x(0)},${H - Bm} ${pts} ${x(vals.length - 1)},${H - Bm}" fill="url(#gf)"/>
    <line x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}" stroke="rgba(255,255,255,.45)" stroke-dasharray="5 5"/><text x="${L}" y="${y(a) - 4}" fill="rgba(255,255,255,.6)" font-size="11">평소 ${coin(a)}</text>
    <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>
    ${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === vals.length - 1 ? 6 : 3}" fill="${i === vals.length - 1 ? '#ffd23a' : col}"/>`).join('')}${labels}</svg>`;
}

// ── C: 왼쪽 시세 막대(내 물고기만 위) · 오른쪽 한 마리 카드(비싼 순, 비쌀 때 빨간 테두리) ──
function C() {
  const cards = sorted().map((f) => `<div class="card ${grade(f.id)} ${sigOf(f.id) === 'hi' ? 'hi' : ''}">${stHtml(f.q)}${sigHtml(f.id, true)}${img(f.id, 84)}${tierHtml(f.id, f.cm)}
    <div class="nm">${name(f.id)}</div><div class="cm">📏 ${cmTxt(f.cm)}</div><button class="sell${sigOf(f.id) === 'hi' ? ' hot' : ''}" data-one="${f.i}">팔기 · 🪙 ${coin(val(f))}</button></div>`).join('');
  return frame(`<div class="body"><div class="cwrap"><div><div class="hd"><span>📈 평소보다 얼마나?</span></div>${bars()}</div>
    <div><div class="hd"><span>🎒 내 가방 ${bag.length}/30 · 💰 비싼 것부터</span></div><div class="cards">${cards}</div></div></div></div>`, allBtn());
}

function render() {
  const box = document.getElementById('box');
  box.classList.toggle('phone', PHONE);
  if (PHONE) box.style.width = '390px', box.style.height = 'calc(100vh - 50px)';
  box.innerHTML = V === 'B' ? B() : V === 'C' ? C() : A();
  watchIcons(box);
}
document.getElementById('pick').innerHTML = ['A', 'B', 'C'].map((v) => `<a href="?v=${v}${PHONE ? '&phone=1' : ''}" class="${v === V ? 'on' : ''}">${v} ${{ A: '한 줄 목록', B: '주식 앱', C: '한 마리 카드' }[v]}</a>`).join('')
  + `<a href="?v=${V}${PHONE ? '' : '&phone=1'}">${PHONE ? '🖥️ PC' : '📱 휴대폰'}</a>`;
document.getElementById('box').addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('[data-tab]')) { tab = t.closest('[data-tab]').dataset.tab; return render(); }
  if (t.closest('[data-one]')) return sell(bag.filter((f) => f.i === +t.closest('[data-one]').dataset.one));
  if (t.closest('[data-all]')) return sell([...bag]);
  if (t.closest('[data-sel]')) return sell(bag.filter((f) => checked.has(f.i)));
  if (t.closest('[data-kind]')) return sell(bag.filter((f) => f.id === t.closest('[data-kind]').dataset.kind));
  if (t.closest('[data-sel-id]')) { selId = t.closest('[data-sel-id]').dataset.selId; return render(); }
  const ck = t.closest('[data-ck]');
  if (ck) { const i = +ck.dataset.ck; checked.has(i) ? checked.delete(i) : checked.add(i); render(); }
});
render();
