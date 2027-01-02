// 🏷️ 아이템 탭 — 아이템 하나씩 판매 중지 (HANDOVER A-01, 서버 = supabase/98_admin_item_sale.sql)
//  · 목록: pingpong_admin_items → 통(캐릭터·경기장·크리스마스)별, 찾기, '판매 중지만'
//  · 바꾸기: pingpong_admin_item_sale(id, on) — 이유 필수, 변경 기록 action 'item_sale' {on_sale} → 되돌리기 = before.on_sale로
//  · 🎄 크리스마스 통·🏆 업적 보상 옷은 하나씩 못 바꿈(서버가 item_locked) — 크리스마스는 운영 탭 '모두 켜기/끄기'
//  · 이름·그림은 게임의 src/items.js에서 — 3D 라이브러리가 같이 오므로 이 탭을 처음 열 때만 불러옴(다른 탭은 가볍게)
import { api } from './api.js';
import { openChange } from './change.js';
import { debounce, esc, num } from './ui.js';

let G = null; // 게임 아이템 목록 모듈 (이름·그림·종류·등급 이름)
const loadGame = () => (G ? Promise.resolve(G) : import('../items.js').then((m) => (G = m)).catch(() => null));

let rows = [];          // 서버 목록 [{ id, pool, cat, grade, on_sale, owners, lock }]
const onSale = new Map(); // id → on_sale (변경 기록 되돌리기용, 운영 탭에서도 채움)
let pool = 'char';
let q = '';
let onlyOff = false;

const POOL_ORDER = ['char', 'arena', 'fish', 'earn', 'xmas'];
const POOL_NAME = { char: '🎽 캐릭터 뽑기', arena: '🏓 탁구 뽑기', fish: '🎣 낚시 (해금 뒤 구매)', earn: '🎖️ 획득 전용', xmas: '🎄 크리스마스' };
const GRADE_NAME = { common: '일반', rare: '고급', legend: '전설', myth: '신화' };
const LOCK_TEXT = { xmas: '🎄 운영 탭에서 한꺼번에', ach: '🏆 업적·단골 보상 (안 팖)', kimch: '🍞 챌린지를 깬 사람만 구매' };
const saleHtml = (on) => (on ? '<span class="adm-pill on">판매 중</span>' : '<span class="adm-pill bad">판매 중지</span>');

const nameOf = (id) => G?.ITEM?.[id]?.name || id;
const catOf = (c) => G?.CATS?.[c]?.name || c;

// 서버 목록 받아 오기 (운영 탭의 변경 기록 되돌리기도 이걸로 지금 값을 앎)
export async function loadItems() {
  const r = await api.items();
  if (r.status === 'ok') {
    rows = Array.isArray(r.items) ? r.items : [];
    onSale.clear();
    for (const it of rows) onSale.set(it.id, !!it.on_sale);
  }
  return r;
}

export async function renderItems(box, ctx) {
  if (!box.querySelector('.adm-items')) {
    box.innerHTML = `
      <section class="adm-card adm-items">
        <div class="adm-head"><h2>🏷️ 아이템 판매</h2></div>
        <p class="adm-dim">아이템을 <b>하나씩</b> 판매 중지할 수 있어요. 판매 중지 = 뽑기에서 안 나오고 직접 사기·조각 교환도 안 돼요.
          <b>이미 가진 사람은 그대로</b> 써요. 학생 화면에는 꾸미기 창을 새로 불러올 때(새로고침·뽑기·사기) 반영돼요.
          가게 전체를 막으려면 운영 탭의 🚨 상점 닫기를 써 주세요.</p>
        <div class="adm-item-bar">
          <span class="adm-chips" id="adm-it-pools"></span>
          <input class="adm-input" id="adm-it-q" placeholder="이름·아이디로 찾기" value="${esc(q)}" autocomplete="off" spellcheck="false">
          <label class="adm-check"><input type="checkbox" id="adm-it-off" ${onlyOff ? 'checked' : ''}> 판매 중지만</label>
        </div>
        <div id="adm-it-body"><p class="adm-dim">불러오는 중…</p></div>
      </section>`;
    const applyQ = debounce(() => draw(box, ctx), 150);
    box.querySelector('#adm-it-q').oninput = (e) => { q = e.target.value.trim().toLowerCase(); applyQ(); };
    box.querySelector('#adm-it-off').onchange = (e) => { onlyOff = e.target.checked; draw(box, ctx); };
  }
  const [r] = await Promise.all([loadItems(), loadGame()]);
  if (r.status === 'no_admin') return ctx.kick();
  if (!box.querySelector('#adm-it-body')) return; // 기다리는 동안 탭을 옮겼으면 그리지 않기
  if (r.status !== 'ok') {
    box.querySelector('#adm-it-body').innerHTML = '<p class="adm-bad">불러오지 못했어요. 서버에 98번 SQL을 실행했는지 확인하고, 잠시 뒤 다시 해 주세요.</p>';
    return;
  }
  draw(box, ctx);
}

function draw(box, ctx) {
  const pools = POOL_ORDER.filter((p) => rows.some((i) => i.pool === p));
  if (!pools.includes(pool)) pool = pools[0] || 'char';
  box.querySelector('#adm-it-pools').innerHTML = pools.map((p) => {
    const off = rows.filter((i) => i.pool === p && !i.on_sale && !i.lock).length;
    return `<button type="button" class="adm-chip ${p === pool ? 'on' : ''}" data-pool="${p}">${POOL_NAME[p] || esc(p)}${off ? ` <span class="adm-pill bad">중지 ${off}</span>` : ''}</button>`;
  }).join('');
  box.querySelectorAll('[data-pool]').forEach((b) => { b.onclick = () => { pool = b.dataset.pool; draw(box, ctx); }; });

  const inPool = rows.filter((i) => i.pool === pool);
  const free = inPool.filter((i) => !i.lock);
  const nOn = free.filter((i) => i.on_sale).length;
  const commonOn = free.filter((i) => i.on_sale && i.grade === 'common').length;
  let sum;
  if (pool === 'xmas') sum = '🎄 크리스마스 아이템은 하나씩 못 바꿔요 — 🛠️ 운영 탭 \'🛍️ 크리스마스 아이템 판매\'에서 <b>모두 켜기/끄기</b>로만 바꿔요.';
  else {
    sum = `판매 중 <b>${num(nOn)}</b>종 · 판매 중지 <b>${num(free.length - nOn)}</b>종`;
    if (!commonOn) sum += ' · <span class="adm-bad">⚠️ 일반 등급이 모두 꺼져서 이 뽑기는 \'잠시 닫힘\'이에요</span>';
    else if (commonOn <= 2) sum += ` · <span class="adm-bad">일반 등급이 ${commonOn}종 남았어요 (모두 끄면 뽑기가 닫혀요)</span>`;
  }

  const gOrder = { myth: -1, legend: 0, rare: 1, common: 2 };
  const catOrder = Object.keys(G?.CATS || {});
  const list = inPool
    .filter((i) => (!onlyOff || (!i.on_sale && !i.lock)) && (!q || i.id.toLowerCase().includes(q) || nameOf(i.id).toLowerCase().includes(q)))
    .sort((a, b) => catOrder.indexOf(a.cat) - catOrder.indexOf(b.cat) || gOrder[a.grade] - gOrder[b.grade] || (nameOf(a.id) < nameOf(b.id) ? -1 : 1));

  const pic = (id) => { const it = G?.ITEM?.[id]; try { return it ? G.swatch(it) : ''; } catch { return ''; } };
  box.querySelector('#adm-it-body').innerHTML = `<p class="adm-dim">${sum}</p>` + (list.length ? `
    <div class="adm-scroll"><table class="adm-tbl adm-itbl">
      <thead><tr><th></th><th>이름</th><th>종류</th><th>등급</th><th>가진 사람</th><th>판매</th><th></th></tr></thead>
      <tbody>${list.map((i) => `<tr class="${i.on_sale || i.lock ? '' : 'off'}">
        <td class="adm-it-pic">${pic(i.id)}</td>
        <td><b>${esc(nameOf(i.id))}</b><div class="adm-dim"><code>${esc(i.id)}</code></div></td>
        <td>${esc(catOf(i.cat))}</td>
        <td><span class="adm-g-${esc(i.grade)}">${GRADE_NAME[i.grade] || esc(i.grade)}</span></td>
        <td>${num(i.owners)}명</td>
        <td>${i.lock ? `<span class="adm-pill off">${LOCK_TEXT[i.lock] || '못 바꿈'}</span>` : saleHtml(i.on_sale)}</td>
        <td class="adm-act">${i.lock ? '' : i.on_sale
          ? `<button class="adm-btn ghost sm" data-it="${esc(i.id)}" data-on="0" type="button">판매 중지</button>`
          : `<button class="adm-btn blue sm" data-it="${esc(i.id)}" data-on="1" type="button">다시 팔기</button>`}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="adm-dim">해당하는 아이템이 없어요.</p>');
  box.querySelectorAll('[data-it]').forEach((b) => { b.onclick = () => onToggle(b.dataset.it, b.dataset.on === '1', ctx); });
}

async function onToggle(id, on, ctx) {
  const i = rows.find((x) => x.id === id);
  if (!i) return;
  const lastCommon = !on && i.grade === 'common' && rows.filter((x) => x.pool === i.pool && !x.lock && x.on_sale && x.grade === 'common').length <= 1;
  const r = await openChange({
    title: `🏷️ 「${esc(nameOf(id))}」 ${on ? '다시 팔기' : '판매 중지'}`,
    now: saleHtml(i.on_sale),
    preview: () => ({ html: saleHtml(on), value: on }),
    note: (on ? '뽑기와 직접 사기에 <b>다시 들어가요</b>.'
      : `뽑기에서 안 나오고 직접 사기·조각 교환도 안 돼요. 이미 가진 <b>${num(i.owners)}명</b>은 그대로 써요.`)
      + (lastCommon ? '<br><b class="adm-bad">⚠️ 이 뽑기의 마지막 일반 아이템이에요 — 멈추면 뽑기가 \'잠시 닫힘\'이 돼요.</b>' : ''),
    danger: lastCommon,
    reasonHint: on ? '예: 그림 고침' : '예: 그림이 깨져서 잠시 멈춤',
    okLabel: on ? '다시 팔기' : '판매 중지',
    run: (v, reason) => api.itemSale(id, v, reason),
  });
  ctx.after(r, on ? `「${nameOf(id)}」 다시 팔아요` : `「${nameOf(id)}」 판매를 멈췄어요`);
}

// ── 변경 기록 (admin.js가 부름) ──
export function itemLogVal(v) {
  if (!v || !('on_sale' in v)) return null;
  return saleHtml(!!v.on_sale);
}
export const itemLogName = (id) => (G?.ITEM?.[id] ? ` <b>${esc(nameOf(id))}</b>` : '') + ` <code>${esc(id)}</code>`;

export function itemUndoPlan(row) {
  const b = row.before;
  if (!b || !('on_sale' in b) || !row.target) return null;
  const on = !!b.on_sale;
  const known = onSale.has(row.target);
  return {
    title: `🏷️ ${esc(row.target)} ${on ? '다시 팔기' : '판매 중지'}로 되돌리기`,
    now: known ? saleHtml(onSale.get(row.target)) : '<span class="adm-dim">모름</span>',
    html: saleHtml(on),
    same: known && onSale.get(row.target) === on,
    run: (reason) => api.itemSale(row.target, on, reason),
  };
}
