// 🤝 다 같이 목표 (주간 협동 이벤트, accounts.md 8-2 · supabase/59_team_goal.sql)
//  · 광장이 보이는 동안 1분마다 서버에서 숫자를 불러옴 → 전광판(plazaBoards.js)이 goal.data를 그린다
//  · 목표를 채운 걸 처음 보면 '🎉 다 같이 목표 달성!' 알림 (주마다 이 기기에서 한 번)
//  · 받을 보상(todo)이 있으면 광장에서 '🎁 보상 받기' 창 → 무료 뽑기 + 칭호 [드림팀]
import { account, goalClaim, goalStatus, store } from '../account.js';
import { ACH } from '../achievements.js';
import { initAudio, playUI } from '../audio.js';
import { renderFreeGacha } from './freeGacha.js';
import { hud } from './hud.js';
import { renderMe } from './login.js';
import { $, QUIET_M, esc, pillHtml } from './state.js';

const POLL_MS = 60e3;
export const goal = { data: null, at: 0 };
let busy = false, who = null, claiming = false, skipped = new Set();

// 광장에 서 있을 때만 (낚시·09시·뽑기 연출·관전·앉기 중엔 창을 안 띄움)
const BUSY = ['fishing-on', 'cover-on', 'gacha-on', 'intro', 'pz-bubble', 'scope-on', 'pz-seated'];
const inPlaza = () => !$('lobby').classList.contains('hidden') && !document.hidden;
const calm = () => inPlaza() && $('dress').classList.contains('hidden') && !BUSY.some((c) => document.body.classList.contains(c))
  && ![...document.querySelectorAll('.howto-pop, #rank, #login, #pin-change')].some((el) => !el.classList.contains('hidden')); // 업데이트 창·랭킹 등이 열려 있으면 닫은 뒤에

// 🚪 접속 화면 뒤에서 숫자만 먼저 받음 → 전광판을 들어가기 전에 그려 둠 (plazaBoards.js boardsPrep). 알림·보상 창은 들어간 뒤 평소대로
let early = false;
const meKey = () => (account.loggedIn ? account.player?.id || account.nick : '');
export async function goalPrefetch() {
  if (busy || goal.data) return;
  busy = true; const me = meKey();
  try {
    const r = await goalStatus();
    if (r && me === meKey()) { goal.data = r; goal.at = performance.now(); who = me; early = true; }
  } catch { /* 들어간 뒤 평소대로 다시 */ } finally { busy = false; }
}

async function refresh() {
  busy = true;
  try {
    const r = await goalStatus();
    if (r) { goal.data = r; goal.at = performance.now(); }
  } finally { busy = false; }
  afterLoad();
}

function afterLoad() {
  const d = goal.data;
  if (!d?.week) return;
  // 달성 알림: 이 주에 이 기기에서 처음 '달성'을 봤을 때 한 번 (받을 보상이 있으면 그 창이 대신 알려 줌)
  const k = `smash-goal-done-${d.week.id}`;
  if (d.done && !d.ended && !store.get(k)) {
    store.set(k, '1');
    if (d.week.approved === false) { hud.toast('🎉 다 같이 목표 달성! 보상은 곧 나눠 드려요', 4200); playUI('rare'); } // 60: 운영자 허락 전
    else if (!d.todo?.length) { hud.toast(`🎉 다 같이 목표 달성! 함께한 ${d.people}명 모두 🎁 무료 뽑기 ${d.week.pulls}회 + 칭호 [${ACH[d.week.title]?.title || ''}]`, 4200); playUI('rare'); }
  }
  showGift();
}

// 🎁 보상 받기 창
function showGift() {
  const t = goal.data?.todo?.find((x) => !skipped.has(x.week));
  const el = $('goal-gift');
  if (!t || !account.loggedIn || !calm()) { if (!claiming && el && !t) el.classList.add('hidden'); return; }
  if (!el.classList.contains('hidden')) return;
  const title = ACH[t.title]?.title || '';
  el.innerHTML = `<div class="gg-card"><div class="gg-head">${QUIET_M ? '' : '🎉 '}다 같이 목표 달성!</div>`
    + `<p class="gg-sub">함께해 줘서 고마워요. 모두의 힘으로 채웠어요!</p>`
    + `<div class="gg-gift"><span class="gg-box">🎁</span><b>무료 뽑기 <em>${t.pulls}회</em></b></div>`
    + `<div class="gg-title">칭호 ${pillHtml(t.title, title)}</div>`
    + `<div class="gg-btns"><button class="primary" data-goal="${esc(t.week)}">받기</button><button class="ghost small" data-later>나중에</button></div></div>`;
  el.classList.remove('hidden');
  playUI('legend');
}

$('goal-gift').addEventListener('click', async (e) => {
  const el = $('goal-gift');
  if (e.target.closest('[data-later]')) { // 나중에 = 이번 접속 동안만 안 띄움 (새로 들어오면 다시)
    playUI('click');
    for (const t of goal.data?.todo || []) skipped.add(t.week);
    el.classList.add('hidden');
    return;
  }
  const b = e.target.closest('button[data-goal]');
  if (!b || claiming) return;
  initAudio();
  claiming = true;
  b.disabled = true;
  b.textContent = '받는 중…';
  const r = await goalClaim(b.dataset.goal);
  claiming = false;
  if (r.status === 'ok' || r.status === 'already') {
    if (goal.data?.todo) goal.data.todo = goal.data.todo.filter((x) => x.week !== b.dataset.goal);
    el.classList.add('hidden');
    if (r.status === 'ok') {
      playUI('coin');
      hud.toast(`🎁 무료 뽑기 ${r.pulls}회를 받았어요! 칭호 [${ACH[r.title]?.title || ''}]은 꾸미기 → 칭호에서 달 수 있어요`, 4200);
      renderFreeGacha();
      if (!$('lobby').classList.contains('hidden')) renderMe();
    }
    setTimeout(showGift, 800);
  } else {
    b.disabled = false;
    b.textContent = '다시 받기';
    hud.toast(r.status === 'wait' ? '보상은 곧 나눠 드려요. 조금만 기다려 주세요' : r.status === 'not_in' ? '이번 주에 낚시나 09시를 한 기록이 없어요' : '보상을 받지 못했어요. 잠시 뒤 다시 눌러 주세요', 2600);
  }
});

// 3초마다 살펴보고: 광장이 보이면 1분마다(로그인 계정이 바뀌면 바로) 불러오기 · 창 띄울 때 기다리기
setInterval(() => {
  if (!inPlaza() || busy) return;
  const me = meKey();
  if (me !== who) { early = false; who = me; skipped = new Set(); refresh(); return; }
  if (!goal.data || performance.now() - goal.at > POLL_MS) { refresh(); return; }
  if (early) { early = false; afterLoad(); return; }
  showGift();
}, 3000);

// 점검·디버그용
export const goalDebug = { goal, refresh };
