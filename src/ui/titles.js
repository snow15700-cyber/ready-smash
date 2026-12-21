import { ic } from '../icons.js';
import { account, checkAch, myTitle, setTitle } from '../account.js';
import { ACH, ACHS, ACH_CATS, ACH_GROUPS, REWARD, titleText } from '../achievements.js';
import { playUI } from '../audio.js';
import { SHOP_MSG, renderDress, setMsg } from './dress.js';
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
      + `<div class="ap-coin"><i class="coin-dot"></i> +${coins} 코인 · 칭호는 꾸미기 → 칭호에서 달 수 있어요</div>`;
    el.className = 'show';
    playUI(all.some((x) => ACH[x.id].grade === 3) ? 'legend' : 'rare');
    setTimeout(() => playUI('coin'), 500);
    setTimeout(() => { el.className = ''; setTimeout(() => { achPop.busy = false; showAchPop(); }, 400); }, 4600);
    return;
  }
  const a = ACH[n.id];
  el.innerHTML = `<div class="ap-head">${ic('medal')} 업적 달성!</div><div class="ap-name">${esc(a.name)} <span class="stars">${'★'.repeat(a.grade)}</span></div>`
    + `${pillHtml(a.id, titleText(a.id, myNemesis()))}<div class="ap-coin"><i class="coin-dot"></i> +${n.coins} 코인 · 칭호는 꾸미기 → 칭호에서 달 수 있어요</div>`;
  el.className = 'show';
  playUI(a.grade === 3 ? 'legend' : 'rare');
  setTimeout(() => playUI('coin'), 500);
  setTimeout(() => {
    el.className = '';
    setTimeout(() => { achPop.busy = false; showAchPop(); }, 400);
  }, 3200);
}

// 꾸미기 '🏅 칭호' 탭: 지금 단 칭호 + 분류별 업적 목록 (깬 것은 '달기'. 칭호 글자는 깨기 전에 '???')
let titleBusy = false;
let titleGroup = 'pong'; // 🏅 칭호 큰 탭 (ACH_GROUPS)
export function renderTitles() {
  const got = account.ach?.got;
  const box = $('pane-title');
  if (!got) { box.innerHTML = '<p class="msg">불러오는 중…</p>'; return; }
  const cur = myTitle();
  const n = ACHS.filter((a) => got.has(a.id)).length;
  let html = `<div class="t-now"><span>지금 단 칭호</span>${cur ? tpill(cur, myNemesis()) : '<em>없음</em>'}`
    + (cur ? `<button class="small ghost" data-title="" ${titleBusy ? 'disabled' : ''}>떼기</button>` : '')
    + `<span class="t-count">업적 ${n} / ${ACHS.length}</span>`;
  const grp = ACH_GROUPS.find((g) => g[0] === titleGroup) || ACH_GROUPS[0];
  html += '</div><div class="seg sub t-groups">' + ACH_GROUPS.map(([g, name, cats]) => {
    const all = ACHS.filter((a) => cats.includes(a.cat)), k = all.filter((a) => got.has(a.id)).length;
    return `<button class="${g === grp[0] ? 'on' : ''}" data-tgroup="${g}">${name}<small>${k}/${all.length}</small></button>`;
  }).join('') + '</div><div class="t-list">';
  for (const [cat, catName] of ACH_CATS.filter(([c]) => grp[2].includes(c))) {
    html += `<h4>${catName}</h4><ul>`;
    for (const a of ACHS.filter((x) => x.cat === cat)) {
      const have = got.has(a.id);

      const on = cur === a.id;
      let right;
      if (on) right = `<span class="t-on">${ic('check')} 달고 있음</span>`;
      else if (have) right = `<button class="small primary" data-title="${a.id}" ${titleBusy ? 'disabled' : ''}>달기</button>`;
      else right = a.gift ? `<span class="t-lock">${ic('lock')} <span class="t-gift">🎁 ${esc(a.gift)}</span></span>` // 이벤트 칭호: 코인 대신 선물
        : `<span class="t-lock">${ic('lock')} <i class="coin-dot"></i> ${REWARD[a.grade]}${a.prize ? ` <span class="t-gift">+ 🎁 ${esc(a.prize)}</span>` : ''}${a.live ? '' : '<small>준비 중</small>'}</span>`; // prize = 코인과 같이 주는 옷 (대어잡이)
      html += `<li class="ach${have ? ' got' : ''}${on ? ' on' : ''}"><div class="a-main">`
        + `<div class="a-name">${esc(a.name)} <span class="stars">${'★'.repeat(a.grade)}</span></div>`
        + `<div class="a-cond">${esc(a.cond)}</div>`
        + `${pillHtml(a.id, have ? titleText(a.id, myNemesis()) : '칭호 ???', !have)}</div>${right}</li>`;
    }
    html += '</ul>';
  }
  box.innerHTML = html + '</div>';
}
$('pane-title').addEventListener('click', async (e) => {
  const gb = e.target.closest('button[data-tgroup]');
  if (gb) { if (gb.dataset.tgroup !== titleGroup) { playUI('click'); titleGroup = gb.dataset.tgroup; renderTitles(); } return; }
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
