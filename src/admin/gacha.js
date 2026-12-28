// 🎰 뽑기 · 🎒 보유 아이템 관리자 화면 (SQL 174 pingpong_gacha_log · pingpong_admin_gacha_feed · pingpong_admin_player_extra)
//  · renderGachaFeed: 🎰 뽑기 탭 — 최근 7일 등급별 요약 + 전체 뽑기 실시간 피드(등급 필터 · 개수)
//  · playerItemsAndGachaHtml / fillPlayerItemsAndGacha: 👥 사람 자세히(#people/<id>) 안의 보유 아이템 & 뽑기 기록 카드
//  · 이름·종류는 게임의 src/items.js에서 — 3D 라이브러리가 따라오므로 이 화면을 열 때만 지연 로드(items.js와 같은 방식)
import { api } from './api.js';
import { debounce, esc, kst, num } from './ui.js';

let G = null;
const loadGame = () => (G ? Promise.resolve(G) : import('../items.js').then((m) => (G = m)).catch(() => null));

const POOL_NAME = {
  char: '🎽 캐릭터',
  arena: '🏓 탁구',
  xmas: '🎄 크리스마스',
  car: '🚗 자동차',
  fish: '🎣 낚시',
};

const CAR_NAME = {
  roadster: '로드스터',
  suv: 'SUV',
  light: '경차',
  drift: '드리프트카',
  time: '타임머신',
  sleigh: '루돌프 눈썰매',
};

const GRADE_LABEL = {
  myth: '🔴 신화',
  legend: '🌟 전설',
  rare: '고급',
  common: '일반',
  car: '🚗 차량',
  default: '기본',
};

const GRADE_ORDER = { myth: 0, legend: 1, car: 2, rare: 3, common: 4, default: 5 };

const FEED_FILTERS = [
  ['', '전체'],
  ['high', '🔴 신화·🌟 전설'],
  ['myth', '🔴 신화'],
  ['legend', '🌟 전설'],
  ['car', '🚗 차량'],
  ['rare', '고급'],
  ['common', '일반'],
];

const OWNED_FILTERS = [
  ['', '전체'],
  ['myth', '🔴 신화'],
  ['legend', '🌟 전설'],
  ['rare', '고급'],
  ['common', '일반'],
];

const LIMITS = [50, 100, 200];

const SUMMARY_TILES = [
  ['all', '전체 뽑기', ''],
  ['myth', '🔴 신화', 'adm-g-myth'],
  ['legend', '🌟 전설', 'adm-g-legend'],
  ['rare', '고급', 'adm-g-rare'],
  ['common', '일반', 'adm-g-common'],
  ['car', '🚗 차량', ''],
];

const poolName = (p) => POOL_NAME[p] || p || '—';
const carName = (id) => CAR_NAME[id] || id || '—';
const isCarEntry = (pool, grade) => pool === 'car' || grade === 'car';
const itemName = (id, pool, grade) => (isCarEntry(pool, grade) ? carName(id) : (G?.ITEM?.[id]?.name || id || '—'));
const catName = (cat) => (cat ? (G?.CATS?.[cat]?.name || cat) : '');

function gradeBadge(grade) {
  const g = String(grade || '');
  const label = GRADE_LABEL[g] || g || '—';
  // 기존 admin.css 알약(.adm-pill.bad / .half / .on / .off)을 바탕으로 등급 전용 클래스(.adm-gp-*)를 덧붙임
  const cls = g === 'myth'
    ? 'bad adm-gp-myth'
    : g === 'legend'
      ? 'half adm-gp-legend'
      : g === 'rare'
        ? 'adm-gp-rare'
        : g === 'car'
          ? 'on adm-gp-car'
          : 'off adm-gp-common';
  return `<span class="adm-pill ${cls}">${esc(label)}</span>`;
}

function pullFlagsHtml(row) {
  const tags = [row.is_dup ? '<span class="adm-pill off">중복</span>' : '<span class="adm-pill on">신규</span>'];
  if (row.used_free) tags.push('<span class="adm-pill half">무료</span>');
  if (row.pity_hit) tags.push('<span class="adm-pill bad">천장</span>');
  return tags.join(' ');
}

function equipIdSet(equip) {
  const set = new Set();
  if (!equip || typeof equip !== 'object') return set;
  for (const [k, v] of Object.entries(equip)) {
    if (k === 'carry') continue;
    if (typeof v === 'string' && v) set.add(v);
    else if (Array.isArray(v)) {
      for (const x of v) if (typeof x === 'string' && x) set.add(x);
    }
  }
  return set;
}

// ── 🎰 뽑기 탭 (admin.js) ──
let feedGrade = '';
let feedLimit = 50;
let feedReq = 0;

export async function renderGachaFeed(box, ctx) {
  if (!box.querySelector('.adm-gacha')) {
    box.innerHTML = `
      <section class="adm-card adm-gacha">
        <div class="adm-head"><h2>🎰 뽑기 요약 <span class="adm-dim">(최근 7일)</span></h2></div>
        <p class="adm-dim"><code>pingpong_gacha_log</code> 기록은 <b>174번 SQL을 실행한 때부터</b> 쌓여서 그 전 뽑기는 보이지 않아요.</p>
        <div class="adm-tiles" id="adm-gacha-sum"><p class="adm-dim">불러오는 중…</p></div>
      </section>
      <section class="adm-card">
        <div class="adm-head">
          <h2>📜 최근 뽑기 기록</h2>
          <label class="adm-dim">표시 개수
            <select class="adm-input adm-sel" id="adm-gacha-limit">
              ${LIMITS.map((n) => `<option value="${n}" ${n === feedLimit ? 'selected' : ''}>${n}개</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="adm-item-bar">
          <span class="adm-chips" id="adm-gacha-chips">
            ${FEED_FILTERS.map(([v, label]) => `<button type="button" class="adm-chip ${v === feedGrade ? 'on' : ''}" data-ggrade="${v}">${label}</button>`).join('')}
          </span>
        </div>
        <div id="adm-gacha-body"><p class="adm-dim">불러오는 중…</p></div>
      </section>`;

    box.querySelectorAll('[data-ggrade]').forEach((b) => {
      b.onclick = () => {
        feedGrade = b.dataset.ggrade;
        box.querySelectorAll('[data-ggrade]').forEach((x) => x.classList.toggle('on', x.dataset.ggrade === feedGrade));
        loadGachaFeed(box, ctx);
      };
    });
    box.querySelector('#adm-gacha-limit').onchange = (e) => {
      feedLimit = Number(e.target.value) || 50;
      loadGachaFeed(box, ctx);
    };
  }
  await loadGachaFeed(box, ctx);
}

async function loadGachaFeed(box, ctx) {
  const myReq = ++feedReq;
  const sumEl = box.querySelector('#adm-gacha-sum');
  const bodyEl = box.querySelector('#adm-gacha-body');
  if (!sumEl || !bodyEl) return;

  const [r] = await Promise.all([api.gachaFeed(feedGrade, feedLimit), loadGame()]);
  if (myReq !== feedReq) return;
  if (r.status === 'no_admin') return ctx.kick();
  if (!sumEl.isConnected || !bodyEl.isConnected) return;
  if (r.status !== 'ok') {
    sumEl.innerHTML = '';
    bodyEl.innerHTML = '<p class="adm-bad">뽑기 기록을 불러오지 못했어요. 서버에 174번 SQL을 실행했는지 확인하고 다시 시도해 주세요.</p>';
    return;
  }

  // 최근 7일 등급별 요약 타일
  const sumRows = Array.isArray(r.summary_7d) ? r.summary_7d : [];
  const byGrade = new Map();
  let totalN = 0;
  let totalDup = 0;
  for (const s of sumRows) {
    const n = Number(s.n) || 0;
    const dup = Number(s.dup_n) || 0;
    byGrade.set(s.grade, { n, dup });
    totalN += n;
    totalDup += dup;
  }
  sumEl.innerHTML = SUMMARY_TILES.map(([key, label, cls]) => {
    const entry = key === 'all' ? { n: totalN, dup: totalDup } : (byGrade.get(key) || { n: 0, dup: 0 });
    const pct = totalN > 0 ? ((entry.n / totalN) * 100).toFixed(key === 'all' ? 0 : 1) : '0';
    return `
      <div class="adm-tile">
        <span class="${cls}">${label}</span>
        <b>${num(entry.n)}</b>
        <span class="adm-dim">${key === 'all' ? `중복 ${num(entry.dup)}건` : `${pct}% · 중복 ${num(entry.dup)}건`}</span>
      </div>`;
  }).join('');

  // 최근 뽑기 표
  const rows = Array.isArray(r.rows) ? r.rows : [];
  if (!rows.length) {
    bodyEl.innerHTML = `<p class="adm-dim">${feedGrade ? '선택한 등급의 뽑기 기록이 아직 없어요.' : '아직 뽑기 기록이 없어요. (174번 SQL 실행 이후 뽑기부터 기록돼요)'}</p>`;
    return;
  }
  bodyEl.innerHTML = `
    <p class="adm-dim">최근 ${num(rows.length)}건 표시 · 닉네임을 누르면 그 사람 상세 화면으로 이동해요.</p>
    <div class="adm-scroll">
      <table class="adm-tbl adm-gacha-tbl">
        <thead><tr><th>언제</th><th>닉네임</th><th>통</th><th>아이템</th><th>등급</th><th>비고</th></tr></thead>
        <tbody>${rows.map((x) => {
          const name = itemName(x.item_id, x.pool, x.grade);
          const nickHtml = x.player_id
            ? `<a class="adm-link" href="#people/${encodeURIComponent(x.player_id)}">${esc(x.nick || '알 수 없음')}</a>`
            : `<b>${esc(x.nick || '알 수 없음')}</b>`;
          const meta = !isCarEntry(x.pool, x.grade) && G?.ITEM?.[x.item_id]?.cat ? ` · ${esc(catName(G.ITEM[x.item_id].cat))}` : '';
          return `<tr class="${x.grade === 'myth' ? 'adm-gr-myth' : x.grade === 'legend' ? 'adm-gr-legend' : ''}">
            <td>${kst(x.at)}</td>
            <td>${nickHtml}</td>
            <td>${esc(poolName(x.pool))}</td>
            <td><b>${esc(name)}</b><div class="adm-dim"><code>${esc(x.item_id)}</code>${meta}</div></td>
            <td>${gradeBadge(x.grade)}</td>
            <td class="adm-gacha-flags">${pullFlagsHtml(x)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>`;
}

// ── 👥 사람 자세히 (#people/<id>): 보유 아이템 & 이 사람의 뽑기 기록 ──
export const playerItemsAndGachaHtml = () => `
  <section class="adm-card" id="adm-p-owned">
    <h2>🎒 보유 아이템 &amp; 최근 뽑기</h2>
    <div class="adm-owned-body"><p class="adm-dim">불러오는 중…</p></div>
  </section>
  <section class="adm-card" id="adm-p-gacha">
    <h2>🎰 이 사람의 뽑기 기록</h2>
    <div class="adm-pgacha-body"><p class="adm-dim">불러오는 중…</p></div>
  </section>`;

export async function fillPlayerItemsAndGacha(box, data) {
  const ownedCard = box.querySelector('#adm-p-owned');
  const gachaCard = box.querySelector('#adm-p-gacha');
  if (!ownedCard && !gachaCard) return;

  if (!data || data.status !== 'ok') {
    const err = '<p class="adm-bad">아이템·뽑기 기록을 불러오지 못했어요. (174번 SQL 실행 여부를 확인해 주세요)</p>';
    if (ownedCard) ownedCard.querySelector('.adm-owned-body').innerHTML = err;
    if (gachaCard) gachaCard.querySelector('.adm-pgacha-body').innerHTML = err;
    return;
  }

  await loadGame();
  if (ownedCard && !ownedCard.isConnected && gachaCard && !gachaCard.isConnected) return;

  if (ownedCard && ownedCard.isConnected) {
    renderOwnedCard(ownedCard, data);
  }
  if (gachaCard && gachaCard.isConnected) {
    renderPlayerGachaCard(gachaCard, data);
  }
}

function renderOwnedCard(card, data) {
  const body = card.querySelector('.adm-owned-body');
  if (!body) return;

  const owned = Array.isArray(data.owned) ? data.owned : [];
  const cars = Array.isArray(data.cars) ? data.cars : [];
  const equipped = equipIdSet(data.equip);

  const countByGrade = { myth: 0, legend: 0, rare: 0, common: 0 };
  let equippedCount = 0;
  for (const it of owned) {
    if (it.grade in countByGrade) countByGrade[it.grade] += 1;
    if (equipped.has(it.id)) equippedCount += 1;
  }

  const carsHtml = cars.length
    ? `<div class="adm-gacha-cars">
        <span class="adm-dim">🚗 보유 차량 (${num(cars.length)}대)</span>
        <span class="adm-chips">${cars.map((c) => `<span class="adm-pill off">${esc(carName(c))} <code class="adm-dim">${esc(c)}</code></span>`).join('')}</span>
      </div>`
    : `<p class="adm-dim">🚗 보유 차량이 없어요.</p>`;

  body.innerHTML = `
    ${carsHtml}
    <div class="adm-item-bar">
      <span class="adm-chips" id="adm-po-chips">
        ${OWNED_FILTERS.map(([v, label]) => {
          const cnt = v ? countByGrade[v] || 0 : owned.length;
          return `<button type="button" class="adm-chip ${v === '' ? 'on' : ''}" data-ograde="${v}">${label} <span class="adm-dim">${num(cnt)}</span></button>`;
        }).join('')}
      </span>
      <input class="adm-input" id="adm-po-q" placeholder="이름·아이디·종류 찾기" autocomplete="off" spellcheck="false">
    </div>
    <div id="adm-po-list"></div>`;

  let gFilter = '';
  let q = '';
  const listEl = body.querySelector('#adm-po-list');

  const drawList = () => {
    const filtered = owned
      .filter((it) => {
        if (gFilter && it.grade !== gFilter) return false;
        if (!q) return true;
        const name = itemName(it.id, it.pool, it.grade).toLowerCase();
        const cat = catName(it.cat).toLowerCase();
        return name.includes(q) || String(it.id || '').toLowerCase().includes(q) || cat.includes(q);
      })
      .sort((a, b) => (GRADE_ORDER[a.grade] ?? 9) - (GRADE_ORDER[b.grade] ?? 9)
        || (new Date(b.got_at || 0) - new Date(a.got_at || 0)));

    if (!owned.length) {
      listEl.innerHTML = '<p class="adm-dim">아직 보유한 아이템이 없어요.</p>';
      return;
    }
    const summary = `<p class="adm-dim">총 <b>${num(owned.length)}</b>개 · 표시 ${num(filtered.length)}개 · 장착 중 ${num(equippedCount)}개</p>`;
    if (!filtered.length) {
      listEl.innerHTML = `${summary}<p class="adm-dim">조건에 맞는 아이템이 없어요.</p>`;
      return;
    }
    listEl.innerHTML = `${summary}
      <div class="adm-scroll">
        <table class="adm-tbl adm-gacha-tbl">
          <thead><tr><th>아이템</th><th>종류</th><th>등급</th><th>통</th><th>상태</th><th>받은 때</th></tr></thead>
          <tbody>${filtered.map((it) => {
            const on = equipped.has(it.id);
            return `<tr class="${it.grade === 'myth' ? 'adm-gr-myth' : it.grade === 'legend' ? 'adm-gr-legend' : ''}">
              <td><b>${esc(itemName(it.id, it.pool, it.grade))}</b><div class="adm-dim"><code>${esc(it.id)}</code></div></td>
              <td>${esc(catName(it.cat) || '—')}</td>
              <td>${gradeBadge(it.grade)}</td>
              <td>${esc(poolName(it.pool))}</td>
              <td>${on ? '<span class="adm-pill on">장착 중</span>' : '<span class="adm-dim">—</span>'}</td>
              <td>${kst(it.got_at)}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </div>`;
  };

  body.querySelectorAll('[data-ograde]').forEach((b) => {
    b.onclick = () => {
      gFilter = b.dataset.ograde;
      body.querySelectorAll('[data-ograde]').forEach((x) => x.classList.toggle('on', x.dataset.ograde === gFilter));
      drawList();
    };
  });
  const applyQ = debounce(drawList, 120);
  body.querySelector('#adm-po-q').oninput = (e) => {
    q = e.target.value.trim().toLowerCase();
    applyQ();
  };
  drawList();
}

function renderPlayerGachaCard(card, data) {
  const body = card.querySelector('.adm-pgacha-body');
  if (!body) return;

  const logs = Array.isArray(data.gacha_log) ? data.gacha_log : [];
  if (!logs.length) {
    body.innerHTML = '<p class="adm-dim">아직 뽑기 기록이 없어요. (174번 SQL 실행 이후 뽑기부터 기록돼요)</p>';
    return;
  }

  let dupN = 0;
  let freeN = 0;
  let pityN = 0;
  for (const x of logs) {
    if (x.is_dup) dupN += 1;
    if (x.used_free) freeN += 1;
    if (x.pity_hit) pityN += 1;
  }

  body.innerHTML = `
    <p class="adm-dim">최근 <b>${num(logs.length)}</b>건 · 신규 ${num(logs.length - dupN)} / 중복 ${num(dupN)} · 무료 ${num(freeN)} · 천장 ${num(pityN)} <span class="adm-dim">(174번 SQL 실행 이후 기록)</span></p>
    <div class="adm-scroll">
      <table class="adm-tbl adm-gacha-tbl">
        <thead><tr><th>언제</th><th>통</th><th>아이템</th><th>등급</th><th>신규/중복</th><th>무료/천장</th></tr></thead>
        <tbody>${logs.map((x) => {
          const special = [
            x.used_free ? '<span class="adm-pill half">무료</span>' : '',
            x.pity_hit ? '<span class="adm-pill bad">천장</span>' : '',
          ].filter(Boolean).join(' ');
          return `<tr class="${x.grade === 'myth' ? 'adm-gr-myth' : x.grade === 'legend' ? 'adm-gr-legend' : ''}">
            <td>${kst(x.at)}</td>
            <td>${esc(poolName(x.pool))}</td>
            <td><b>${esc(itemName(x.item_id, x.pool, x.grade))}</b><div class="adm-dim"><code>${esc(x.item_id)}</code></div></td>
            <td>${gradeBadge(x.grade)}</td>
            <td>${x.is_dup ? '<span class="adm-pill off">중복</span>' : '<span class="adm-pill on">신규</span>'}</td>
            <td class="adm-gacha-flags">${special || '<span class="adm-dim">—</span>'}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>`;
}
