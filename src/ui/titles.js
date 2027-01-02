import { ic } from '../icons.js';
import { SOLO } from '../solo/flag.js';
import { account, checkAch, myTitle, setTitle, testTitles } from '../account.js';
import { ONLINE } from '../net.js';
import { seriesTitle } from '../titleColors.js';
import { ACH, ACHS, ACH_CATS, ACH_GROUPS, REWARD, titleText } from '../achievements.js';
import { playUI } from '../audio.js';
import { GEAR, gearOfAch, gearState, GEAR_SLOT } from '../games/fishing/gear.js';
import { GRADES, ITEM, swatch } from '../items.js';
import { SERIES, SERIES_NEED, seriesHave } from '../sets.js';
import { SHOP_MSG, renderDress, setMsg } from './dress.js';
import { myGear } from './gearText.js';
import { renderMe } from './login.js';
import { $, esc, myNemesis, pillHtml, tpill } from './state.js';

/* ───────── 업적·칭호 (supabase/10_achievements.sql, 기획서 11장) ─────────
   업적 달성은 서버가 정한다. 화면은 로그인 직후·경기 뒤·뽑기 뒤 등에 checkAch를 불러 새로 깬 업적을 받고
   '🏅 업적 달성!' 알림을 차례로 띄운다. 칭호는 꾸미기 화면의 '🏅 칭호' 탭에서 단다. */
const achPop = { queue: [], busy: false, notBefore: 0 };
let achTimer = 0;
export function runAchCheck(delay = 0) {
  if (!account.loggedIn) return;
  clearTimeout(achTimer);
  achTimer = setTimeout(async () => {
    gotAch(await checkAch());
  }, delay);
}
// 서버가 알려 준 새 업적을 알림 줄에 넣기
export function gotAch(r) {
  if (r.status !== 'ok') return;
  {
    if (r.new?.length) {
      achPop.queue.push(...r.new.filter((n) => ACH[n.id]));
      showAchPop();
      if (!$('lobby').classList.contains('hidden')) renderMe();
    }
    if (!$('dress').classList.contains('hidden')) renderDress();
  }
}
function showAchPop() {
  if (achPop.busy) return;
  const n = achPop.queue.shift();
  if (!n) return;
  // 경기 결과 띠가 떠 있으면 사라진 뒤에
  if (!$('result').classList.contains('hidden')) { achPop.queue.unshift(n); setTimeout(showAchPop, 500); return; }
  achPop.busy = true;
  const el = $('ach-pop');
  // 한꺼번에 3개 넘게 깨면(처음 열 때 쌓인 기록 등) 하나로 묶어서
  if (achPop.queue.length >= 2) {
    const all = [n, ...achPop.queue.splice(0)];
    const coins = all.reduce((t, x) => t + x.coins, 0);
    el.innerHTML = `<div class="ap-head">${ic('medal')} 업적 ${all.length}개 달성!</div><div class="ap-many">${all.map((x) => pillHtml(x.id, titleText(x.id, myNemesis()))).join('')}</div>`
      + `<div class="ap-coin"><i class="coin-dot"></i> +${coins} 코인 · 칭호는 ${SOLO ? '옷장' : '꾸미기'} → 칭호에서 달 수 있어요</div>`;
    el.className = 'show';
    playUI(all.some((x) => ACH[x.id].grade === 3) ? 'legend' : 'rare');
    setTimeout(() => playUI('coin'), 500);
    setTimeout(() => { el.className = ''; setTimeout(() => { achPop.busy = false; showAchPop(); }, 400); }, 4600);
    return;
  }
  const a = ACH[n.id];
  el.innerHTML = `<div class="ap-head">${ic('medal')} 업적 달성!</div><div class="ap-name">${esc(a.name)} <span class="stars">${'★'.repeat(a.grade)}</span></div>`
    + `${pillHtml(a.id, titleText(a.id, myNemesis()))}<div class="ap-coin"><i class="coin-dot"></i> +${n.coins} 코인 · 칭호는 ${SOLO ? '옷장' : '꾸미기'} → 칭호에서 달 수 있어요</div>`;
  el.className = 'show';
  playUI(a.grade === 3 ? 'legend' : 'rare');
  setTimeout(() => playUI('coin'), 500);
  setTimeout(() => {
    el.className = '';
    setTimeout(() => { achPop.busy = false; showAchPop(); }, 400);
  }, 3200);
}

// 🎣 이 업적으로 해금되는 낚시 아이템의 작은 그림 (fishing/items.md 4장). 마우스를 대면(휴대폰은 누르면) 상세 정보 카드
const GEAR_PICS = import.meta.glob('../thumbs/gear/*.webp', { eager: true, query: '?no-inline', import: 'default' });
const gearPic = (id) => GEAR_PICS[`../thumbs/gear/${id}.webp`] || '';
const gearOpen = (g) => gearState(g, myGear() || { ach: [...(account.ach?.got?.keys?.() || [])] }).open; // 마릿수·귀항 수는 서버가 준 진행(gearProg)으로
const gearBtns = (achId) => gearOfAch(achId).map((g) => `<button type="button" class="a-gear g-${g.grade}${gearOpen(g) ? ' open' : ''}" data-gear="${g.id}" aria-label="해금 아이템: ${esc(g.name)} ${GEAR_SLOT[g.slot]}"><img src="${gearPic(g.id)}" alt="" /></button>`).join('');
let gearTip = null, gearOn = null, gearTop = 0;
function hideGear() { gearOn = null; gearTip?.classList.remove('show'); }
function showGear(btn) {
  const g = GEAR.find((x) => x.id === btn.dataset.gear);
  if (!g) return;
  if (!gearTip) { gearTip = document.createElement('div'); gearTip.id = 'gear-tip'; gearTip.setAttribute('role', 'tooltip'); document.body.append(gearTip); }
  gearOn = btn; gearTop = btn.getBoundingClientRect().top;
  const open = gearOpen(g), G = GRADES[g.grade];
  gearTip.innerHTML = `<div class="gt-in g-${g.grade}"><img src="${gearPic(g.id)}" alt="" /><div class="gt-name">${esc(g.name)}</div><div class="gt-kind"><b>${G.name}</b> ${GEAR_SLOT[g.slot]}</div>`
    + `<p>${esc(g.desc)}</p><dl><dt>해금</dt><dd>${open ? '해금됨' : esc(g.unlock.need || ACH[g.unlock.ach].cond)}</dd><dt>값</dt><dd>${G.buy.toLocaleString()}코인</dd></dl>`
    + `<small>${account.shop?.owned.has(g.id) ? '가지고 있어요.' : open ? '옷장의 [낚시]에서 살 수 있어요.' : '해금하면 옷장의 [낚시]에서 살 수 있어요.'}</small></div>`;
  // 자리: 창 옆 빈 곳(왼쪽 → 오른쪽), 없으면(휴대폰) 그림 위나 아래
  const b = btn.getBoundingClientRect(), p = (btn.closest('.dress-panel') || btn).getBoundingClientRect(), w = gearTip.offsetWidth, h = gearTip.offsetHeight, m = 10;
  let x, y = b.top + b.height / 2 - h / 2;
  if (p.left >= w + m * 2) x = p.left - w - m;
  else if (innerWidth - p.right >= w + m * 2) x = p.right + m;
  else { x = b.right - w; y = b.top - h - m >= m ? b.top - h - m : b.bottom + m; }
  gearTip.style.left = `${Math.max(m, Math.min(innerWidth - w - m, x))}px`;
  gearTip.style.top = `${Math.max(m, Math.min(innerHeight - h - m, y))}px`;
  gearTip.classList.add('show');
}
{
  const pane = $('pane-title'), of = (e) => e.target.closest?.('.a-gear');
  pane.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && of(e)) showGear(of(e)); });
  pane.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && of(e) && !of(e).contains(e.relatedTarget)) hideGear(); });
  pane.addEventListener('focusin', (e) => { if (of(e)?.matches(':focus-visible')) showGear(of(e)); });
  pane.addEventListener('focusout', (e) => { if (of(e)) hideGear(); });
  document.addEventListener('click', (e) => { // 휴대폰: 누르면 켜고, 다시 누르거나 다른 곳을 누르면 끔 (마우스는 대고 있는 동안 그대로)
    const btn = of(e);
    if (!btn) hideGear();
    else if (e.pointerType !== 'mouse') { if (gearOn === btn && gearTip.classList.contains('show') && e.detail) hideGear(); else showGear(btn); }
  });
  document.addEventListener('scroll', () => { if (gearOn && Math.abs(gearOn.getBoundingClientRect().top - gearTop) > 2) hideGear(); }, true); // 그림이 진짜로 밀려났을 때만
}

// 🧩 시리즈 완성 ★★★ (sets.js SERIES): 시리즈 아이템 작은 그림 — 가진 것은 밝게, 없는 것은 흐리게
const seriesDone = (achId) => (achId.startsWith('done_series_') ? SERIES.find((x) => achId === 'done_series_' + x.k) : null);
const seriesPics = (achId) => {
  const x = seriesDone(achId);
  return x ? `<div class="a-series">${x.items.map((i) => `<span class="${account.shop?.owned.has(i) ? 'have' : ''}" title="${esc(ITEM[i].name)}">${swatch(ITEM[i])}</span>`).join('')}</div>` : '';
};

// 꾸미기 '🏅 칭호' 탭: 지금 단 칭호 + 분류별 업적 목록 (깬 것은 '달기'. 칭호 글자는 깨기 전에 '???')
// 지금 몇까지 했는지 [지금, 목표, 단위] — 이 PC가 이미 받아 둔 숫자로 아는 업적만 (나머지는 조건만 보임)
function progOf(id) {
  const sr = seriesDone(id);
  if (sr) return account.shop ? [seriesHave(sr, account.shop.owned), SERIES_NEED, '개'] : null;
  const p = account.player || {}, W = (p.wins_1v1 || 0) + (p.wins_2v2 || 0), L = (p.losses_1v1 || 0) + (p.losses_2v2 || 0);
  return { win30: [W, 30, '승'], win100: [W, 100, '승'], games50: [W + L, 50, '경기'], streak5: [p.win_streak || 0, 5, '연승'], streak10: [p.win_streak || 0, 10, '연승'], rally15: [p.best_rally || 0, 15, '회'], rally30: [p.best_rally || 0, 30, '회'] }[id] || null;
}
const GROUPS = ACH_GROUPS.filter(([g]) => !SOLO || (g !== 'fish' && g !== 'commute')); // 🏓 탁구만 여는 입구: 낚시·09시는 숨김 (사용자 확정 1/2)
const SEEN = SOLO ? ACHS.filter((a) => GROUPS.some((g) => g[2].includes(a.cat))) : ACHS;
let titleBusy = false;
let titleGroup = 'pong'; // 🏅 칭호 큰 탭 (ACH_GROUPS)
export function renderTitles() {
  const gearWas = gearOn?.dataset.gear; // 보고 있는 동안 목록을 다시 그려도(업적 확인 등) 카드가 안 꺼지게
  hideGear();
  const got = account.ach?.got;
  const box = $('pane-title');
  if (!got) { box.innerHTML = '<p class="msg">불러오는 중…</p>'; return; }
  const cur = myTitle();
  const n = SEEN.filter((a) => got.has(a.id)).length;
  let html = `<div class="t-now"><span>지금 단 칭호</span>${cur ? tpill(cur, myNemesis()) : '<em>없음</em>'}`
    + (cur ? `<button class="small ghost" data-title="" ${titleBusy ? 'disabled' : ''}>떼기</button>` : '')
    + `<span class="t-count">깬 업적 ${n} / ${SEEN.length}</span>`;
  const grp = GROUPS.find((g) => g[0] === titleGroup) || GROUPS[0];
  html += '</div><p class="t-hint">업적을 깨면 코인과 칭호를 받아요. 어떤 칭호인지는 깨면 보여요.</p><div class="seg sub t-groups">' + GROUPS.map(([g, name, cats]) => {
    const all = ACHS.filter((a) => cats.includes(a.cat)), k = all.filter((a) => got.has(a.id)).length;
    return `<button class="${g === grp[0] ? 'on' : ''}" data-tgroup="${g}">${name}<small>${k}/${all.length}</small></button>`;
  }).join('') + '</div>' + (ONLINE || ACHS.every((a) => got.has(a.id) || !seriesTitle(a.title)) ? '' : '<button id="btn-test-titles" class="small">🧪 시리즈 칭호 모두 받기 (이 브라우저에서만)</button>') + '<div class="t-list">';
  for (const [cat, catName] of ACH_CATS.filter(([c]) => grp[2].includes(c))) {
    html += `<h4>${catName}</h4><ul>`;
    const near = (a) => { const q = !got.has(a.id) && progOf(a.id); return q && q[0] / q[1] >= 0.5 ? 1 : 0; };
    for (const a of ACHS.filter((x) => x.cat === cat).sort((a, b) => (cat === 'series' ? 0 : near(b) - near(a)))) { // 반 넘게 한 것을 위로 (시리즈는 ★ · ★★ · ★★★ 순서 그대로)
      const have = got.has(a.id), q = !have && progOf(a.id);

      const on = cur === a.id;
      let right;
      if (on) right = `<span class="t-on">${ic('check')} 달고 있음</span>`;
      else if (have) right = `<button class="small primary" data-title="${a.id}" ${titleBusy ? 'disabled' : ''}>달기</button>`;
      else right = a.gift ? `<span class="t-lock">깨면 <span class="t-gift">🎁 ${esc(a.gift)}</span></span>` // 이벤트 칭호: 코인 대신 선물
        : `<span class="t-lock">깨면 <i class="coin-dot"></i> ${REWARD[a.grade]}${a.prize ? ` <span class="t-gift">+ 🎁 ${esc(a.prize)}</span>` : ''}${a.live ? '' : '<small>준비 중</small>'}</span>`; // prize = 코인과 같이 주는 옷 (대어잡이)
      html += `<li class="ach${have ? ' got' : ''}${on ? ' on' : ''}"><div class="a-main">`
        + `<div class="a-name">${esc(a.name)} <span class="stars">${'★'.repeat(a.grade)}</span></div>`
        + `<div class="a-cond">${esc(a.cond)}${q ? `<b>지금 ${Math.min(q[0], q[1])} / ${q[1]}${q[2]}</b>` : ''}</div>${q ? `<div class="a-bar"><i style="width:${Math.min(100, (q[0] / q[1]) * 100)}%"></i></div>` : ''}${seriesPics(a.id)}`
        + `${have ? pillHtml(a.id, titleText(a.id, myNemesis())) : ''}</div>${SOLO ? '' : gearBtns(a.id)}${right}</li>`;
    }
    html += '</ul>';
  }
  box.innerHTML = html + '</div>';
  const again = gearWas && box.querySelector(`[data-gear="${gearWas}"]`);
  if (again) showGear(again);
}
$('pane-title').addEventListener('click', async (e) => {
  const gb = e.target.closest('button[data-tgroup]');
  if (gb) { if (gb.dataset.tgroup !== titleGroup) { playUI('click'); titleGroup = gb.dataset.tgroup; renderTitles(); } return; }
  if (e.target.closest('#btn-test-titles')) { // 🧪 받은 뒤 꾸미기 묶음의 시리즈 칭호 자리로
    playUI('coin'); await testTitles(); titleGroup = 'deco'; renderTitles();
    $('pane-title').querySelector('.tpill.sr')?.closest('li')?.scrollIntoView({ block: 'start' });
    setMsg('🧪 시리즈 칭호를 모두 받았어요 (이 브라우저에서만)', true); return;
  }
  const b = e.target.closest('button[data-title]');
  if (!b || b.disabled || titleBusy) return;
  playUI('click');
  const nextTitle = b.dataset.title || null;
  const prevTitle = myTitle();
  titleBusy = true;
  if (account.player) account.player.title = nextTitle;
  renderTitles();
  const r = await setTitle(nextTitle);
  titleBusy = false;
  if (r.status === 'ok') setMsg(nextTitle ? `🏅 칭호 「${esc(titleText(nextTitle, myNemesis()))}」을(를) 달았어요` : '칭호를 뗐어요', true);
  else {
    if (account.player) account.player.title = prevTitle;
    setMsg(SHOP_MSG[r.status] || SHOP_MSG.error);
  }
  renderTitles();
});
