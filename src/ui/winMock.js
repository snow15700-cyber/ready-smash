// 업데이트 내역·차 강화 창 시안 (win-mock.html) — 고르면 진짜 창(login.js·carupPanel.js)으로 옮기고 이 파일은 지움
import './winMock.css';
import { UPDATES } from '../updates.js';
import { CARUP_CARS, CARUP_LEVELS, MAX_LEVEL } from '../games/carup/levels.js';
import { ENHANCE_TABLE, DENT_DROP, PART_COST, PITY_MAX, PROTECT_MIN_LV, bonusPctForCar } from '../games/carup/rules.js';
import { SHORT_NAME } from '../games/carup/carupPanel.js';

const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const st = { v: Q.get('v') || 'updA', lv: +(Q.get('lv') || 6), ticket: Q.has('ticket'), day: 0, open: new Set([0]) };
const plain = (s) => s.replace(/^[^\p{L}\p{N}]+/u, ''); // 앞 이모지 떼기
const first = (d) => d.split('<br>')[0].replace(/^· /, '').match(/^.*?[요다]\.(?= |$)|^.*$/)[0]; // 접었을 때 = 첫 문장
const small = (u) => (u.small.length ? `<details class="small"><summary>자잘한 고침 ${u.small.length}가지</summary><ul>${u.small.map((t) => `<li>${t}</li>`).join('')}</ul></details>` : '');

const V = {
  updA() {
    const u = UPDATES[st.day];
    return `<section class="win updA"><div class="top"><h2>업데이트 내역</h2><button class="x" aria-label="닫기">×</button></div><div class="cols">
      <nav class="side scroll"><button class="link"><span>새해 맞이 대단장 다시 보기</span></button><button class="link"><span class="dot">09시 계정 연동</span></button><hr>
      ${UPDATES.map((d, i) => `<button data-day="${i}" class="${i === st.day ? 'on' : ''}"><small>${d.date}</small><span>${plain(d.tag || '')}</span></button>`).join('')}</nav>
      <div class="page scroll"><h3>${plain(u.tag || '')}</h3><p class="when">${u.date}</p>
      ${u.big.map(([, t, d], i) => { const s = first(d), only = s === d, on = only || st.open.has(i); return `<button data-it="${i}" class="it${on ? ' open' : ''}${only ? ' only' : ''}" aria-expanded="${on}"><b>${t}</b><p>${on ? d : s}</p></button>`; }).join('')}${small(u)}</div></div></section>`;
  },
  updB() {
    return `<section class="win updB"><div class="top"><h2>업데이트 내역</h2><button class="x" aria-label="닫기">×</button></div>
      <div class="quick"><button class="rim">새해 맞이 대단장 다시 보기</button><button class="rim"><span class="dot">09시 계정 연동</span></button></div>
      <div class="list scroll">${UPDATES.map((u, i) => `<div class="day${i === st.day ? ' open' : ''}"><button data-day="${i}"><b>${u.date}</b><span>${plain(u.tag || '')}</span></button>
      ${i === st.day ? `<div class="in">${u.big.map(([, t, d]) => `<div class="it"><b>${t}</b><p>${d}</p></div>`).join('')}${small(u)}</div>` : ''}</div>`).join('')}</div></section>`;
  },
  upA() {
    const o = odds();
    return `<div class="upA">${head()}<aside class="panel"><button class="back">← 광장으로</button>${tabs()}
      <div class="sec step"><div><b>${st.lv}강</b><small>${CARUP_LEVELS[st.lv].label}<br>09시 보너스 +${bonusPctForCar(st.lv)}%</small></div><em>→</em><div class="nx"><b>${st.lv + 1}강</b><small>${CARUP_LEVELS[st.lv + 1].label}<br>09시 보너스 +${bonusPctForCar(st.lv + 1)}%</small></div></div>
      <div class="sec"><div class="odds">${o.map((x) => `<i class="${x.k}" style="flex:${x.p} 0 0"></i>`).join('')}</div><div class="key">${o.map((x) => `<div class="${x.k}"><span>${x.t}</span><b>${pct(x.p)}</b></div>`).join('')}</div></div>
      <div class="sec">${tick()}</div>
      <div class="sec">${go()}</div>
      <div class="sec last">${earn()}<details class="small"><summary>최근 기록</summary><p class="dim">로드스터 5 → 6강, 성공</p></details></div></aside></div>`;
  },
  upB() {
    const lv = st.lv, row = ENHANCE_TABLE[lv], ok = row.rate * 100, prot = st.ticket && lv >= PROTECT_MIN_LV;
    const cell = (n) => {
      if (n === lv + 1) return ['next', `성공 ${pct(ok)}`];
      if (n === lv) return ['now', prot ? `실패 ${pct(100 - ok)}` : '지금'];
      if (n > lv) return ['', ''];
      const p = prot || ok >= 100 ? 0 : ((100 - ok) * row.failDrops[n - 1]) / 100;
      return p ? [lv - n >= DENT_DROP ? 'fall dent' : 'fall past', `실패 ${pct(p)}`] : ['past', ''];
    };
    return `<div class="upB"><div class="veil"></div>${head()}<button class="back">← 광장으로</button><div class="tabsB">${tabs()}</div>
      <div class="base"><div class="ladder">${Array.from({ length: MAX_LEVEL }, (_, i) => { const [c, t] = cell(i + 1); return `<div class="${c}"><small>${t}</small><u></u><b>${i + 1}${c === 'now' ? '강' : ''}</b></div>`; }).join('')}</div>
      <div class="row3"><div><h3>${lv + 1}강 · ${CARUP_LEVELS[lv + 1].label}</h3><p>${CARUP_LEVELS[lv + 1].desc}</p><p class="${prot ? 'blue' : 'bad'}">${prot ? `실패해도 ${lv}강 그대로예요.` : lv > DENT_DROP ? '빨간 칸까지 떨어지면 찌그러져요.' : ''}</p></div>
      <div class="mid">${tick()}${go()}</div><div>${earn()}</div></div></div></div>`;
  },
};
const pct = (p) => `${p >= 10 || Number.isInteger(p) ? Math.round(p) : p < 1 ? '1% 미만'.replace('%', '') : p.toFixed(1)}%`.replace('1 미만%', '1% 미만');
function odds() { // 성공 / 조금 떨어짐 / 찌그러짐 (보호권이면 그대로)
  const lv = st.lv, r = ENHANCE_TABLE[lv], ok = r.rate * 100, no = 100 - ok, out = [{ k: 'o', p: ok, t: `성공 · ${lv + 1}강` }];
  if (!no) return out;
  if (st.ticket && lv >= PROTECT_MIN_LV) return [...out, { k: 'k', p: no, t: `실패 · ${lv}강 그대로` }];
  const part = (f) => { const a = r.failDrops.map((p, i) => [i + 1, p]).filter(([n]) => f(lv - n)); return { p: (no * a.reduce((s, x) => s + x[1], 0)) / 100, a: a.map((x) => x[0]) }; }, nm = (a) => (a.length > 1 ? `${a[0]}~${a.at(-1)}강` : `${a[0]}강`);
  const m = part((d) => d < DENT_DROP), d = part((x) => x >= DENT_DROP);
  if (m.p) out.push({ k: '', p: m.p, t: `실패 · ${nm(m.a)}으로` });
  if (d.p) out.push({ k: 'd', p: d.p, t: `크게 실패 · ${nm(d.a)}으로, 찌그러짐` });
  return out;
}
const head = () => '<header class="head"><h2>차 강화</h2><div class="res"><span>부품<b>85</b></span><span>보호권<b>2</b></span><span>코인<b>2,500</b></span></div></header>';
const tabs = () => `<div class="tabs">${CARUP_CARS.map(({ id }, i) => `<button class="${i ? 'lock' : 'on'}">${SHORT_NAME[id]}<b>${i ? '잠김' : `${st.lv}강`}</b></button>`).join('')}</div>`;
const tick = () => { const no = st.lv < PROTECT_MIN_LV; return `<div class="tick"><button data-ticket class="${st.ticket && !no ? 'on' : ''}" aria-pressed="${st.ticket && !no}"${no ? ' disabled' : ''}><i></i><span><b>보호권 쓰기</b><small>${no ? `${PROTECT_MIN_LV}강부터 쓸 수 있어요` : `실패해도 안 떨어져요 · 2장 있음`}</small></span></button><button class="rim">200코인에 사기</button></div><p class="pity">보호권 없이 ${PITY_MAX - 3}번 더 강화하면 1장을 받아요</p>`; };
const go = () => `<button class="main go">${st.lv + 1}강 도전하기<small>부품 ${PART_COST}개 사용</small></button>`;
const earn = () => `<div class="earn"><h3>부품 모으기<span>오늘 40/300</span></h3><div class="best"><span>09시</span><u></u><b>1분에 약 15개</b></div>${['탁구', '낚시', '대어잡이'].map((n) => `<div><span>${n}</span><u style="width:66%"></u><b>1분에 약 10개</b></div>`).join('')}</div>`;

function paint() {
  const up = st.v.startsWith('upd'), keep = $('.side')?.scrollTop || 0, page = $('.page')?.scrollTop || 0;
  document.documentElement.style.setProperty('--s', Math.max(0.68, Math.min(1.25, innerWidth / 1600, innerHeight / 900)).toFixed(3));
  $('#app').innerHTML = `<div id="bg" class="${up ? 'shade' : st.v === 'upB' ? 'lift' : ''}" style="background-image:url(/docs/dev/ref/hud/${up ? 'winmock-plaza' : 'winmock-carup'}.jpg)"></div><div id="ui">${V[st.v]()}</div>
    ${Q.get('bar') === '0' ? '' : `<div id="bar">${[['updA', '업데이트 A'], ['updB', '업데이트 B'], ['upA', '강화 A'], ['upB', '강화 B']].map(([k, n]) => `<button data-v="${k}" class="${st.v === k ? 'on' : ''}">${n}</button>`).join('')}${up ? '' : `<button data-lv="-1">◀</button>${st.lv}강<button data-lv="1">▶</button>`}</div>`}`;
  if ($('.side')) $('.side').scrollTop = keep; if ($('.page')) $('.page').scrollTop = page;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.v) st.v = d.v; else if (d.lv) st.lv = Math.max(1, Math.min(MAX_LEVEL - 1, st.lv + +d.lv)); else if (d.day) { st.day = +d.day; st.open = new Set([0]); } else if (d.it) st.open.has(+d.it) ? st.open.delete(+d.it) : st.open.add(+d.it); else if ('ticket' in d) st.ticket = !st.ticket; else return;
  paint(); if (d.day && $('.page')) $('.page').scrollTop = 0;
});
addEventListener('resize', paint);
paint();
