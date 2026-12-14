import { account, cheerMissionOpen, loadMissions, missionCheer, missionEvent, missionMatch, missionSync } from '../account.js';
import { playUI } from '../audio.js';
import { koreaDay, missionsOf, MISSIONS, MISSION_ALL, MISSION_COIN, MISSION_XMAS_ALL } from '../missions.js';
import { ic } from '../icons.js';
import { SEASON_XMAS } from '../xmas/flag.js';
import { hud } from './hud.js';
import { renderMe } from './login.js';
import { $, esc } from './state.js';

/* ───────── 오늘의 미션 v2 (supabase/115_missions_v2.sql, docs/dev/accounts.md '출석·일일 미션') ─────────
   로비 오른쪽 위(내 전적 아래) 카드. 머리줄을 누르면 접고 펼친다(브라우저에 기억).
   기본 3개(09시·탁구·낚시 각 1개) + 크리스마스 기간 2개 = 총 5개, 사람마다 매일 다른 미션.
   보상(B안): 개당 +30 · 기본 3개 올클 +50 · 🎄 2개 올클 +50. */
const FOLD_KEY = 'smash-missions-fold';
let loadedAt = 0;
let loading = false;

// 정한 적이 없으면: 휴대폰(좁은 화면)은 접어서 머리줄만, PC는 펼쳐서 (11/25 메뉴 정리 — 휴대폰에서 광장을 가리지 않게)
const folded = () => {
  let v = null;
  try { v = localStorage.getItem(FOLD_KEY); } catch { /* 무시 */ }
  return v === null ? matchMedia('(max-width: 760px)').matches : v === '1';
};

const BOXES = ['lb-missions'];
const paint = (fn) => BOXES.forEach((id) => { const el = $(id); if (el) fn(el); });

function renderItem(x, m) {
  const d = MISSIONS[x.id] || { ico: 'target', name: x.id, desc: '' };
  let prog = '';
  if (!x.done) {
    const cur = x.cur ?? (x.id === 'cheer3' ? m?.cheer : x.id === 'xm_snow5' ? m?.snow : null);
    const goal = x.goal ?? d.goal;
    if (cur != null && goal && cur > 0) prog = ` <em>${Math.min(cur, goal)}/${goal}</em>`;
  }
  return `<li class="${x.done ? 'done' : ''}${x.xmas ? ' xmas' : ''}" title="${esc(d.desc)}"><i>${ic(x.done ? 'circleCheck' : d.ico)}</i><span>${esc(d.name)}${prog}</span><small>+${MISSION_COIN}</small></li>`;
}

export function renderMissions() {
  const day = koreaDay();
  let m = account.missions;
  // 로그인했으면 서버에서 불러온다 (날짜가 바뀌었거나 1분 지났으면 다시)
  if (account.loggedIn && !loading && (!m || m.day !== day || Date.now() - loadedAt > 60e3)) {
    loading = true;
    loadMissions().then(() => { loadedAt = Date.now(); loading = false; renderMissions(); });
  }
  if (m && m.day !== day) m = null;
  if (account.loggedIn && !m) {
    paint((el) => { el.classList.toggle('hidden', !loading); if (loading) el.innerHTML = `<div class="lm-head"><span class="lm-title">${ic('clipboard')} 오늘의 미션</span><small>불러오는 중…</small></div>`; });
    return;
  }
  const list = m
    ? m.list
    : missionsOf(day, SEASON_XMAS).map((id, idx) => ({ id, done: false, xmas: idx >= 3 }));
  const baseList = list.filter((x) => !x.xmas);
  const xmasList = list.filter((x) => x.xmas);
  const n = list.filter((x) => x.done).length;
  const all = n === list.length && list.length > 0;
  const baseDone = baseList.length > 0 && baseList.every((x) => x.done);
  const xmasDone = xmasList.length > 0 && xmasList.every((x) => x.done);

  const note = !account.loggedIn
    ? '로그인하면 미션 코인을 받을 수 있어요'
    : all
      ? '오늘 미션 끝! 내일 새 미션이 와요'
      : xmasList.length
        ? (baseDone
          ? `기본 3개 끝! 🎄 2개 다 깨면 <b>+${MISSION_XMAS_ALL}</b> 더`
          : xmasDone
            ? `🎄 2개 끝! 기본 3개 다 깨면 <b>+${MISSION_ALL}</b> 더`
            : `기본 3개 <b>+${MISSION_ALL}</b> · 🎄 2개 <b>+${MISSION_XMAS_ALL}</b> 보너스`)
        : `다 깨면 <b>+${MISSION_ALL}</b> 더`;

  const html = `<button class="lm-head" type="button"><span class="lm-title">${ic('clipboard')} 오늘의 미션</span><b class="lm-n">${all ? ic('check') + ' ' : ''}${n}/${list.length}</b><span class="lm-fold">▾</span></button>`
    + `<ul class="lm-list">${baseList.map((x) => renderItem(x, m)).join('')}</ul>`
    + (xmasList.length
      ? `<div class="lm-sep"><span>🎄 크리스마스</span></div><ul class="lm-list lm-xmas">${xmasList.map((x) => renderItem(x, m)).join('')}</ul>`
      : '')
    + `<p class="lm-note">${note}</p>`;

  paint((el) => {
    el.classList.remove('hidden');
    el.classList.toggle('folded', folded());
    el.classList.toggle('all', all);
    if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  });
}

for (const id of BOXES) {
  const el = $(id);
  if (!el) continue;
  el.addEventListener('click', (e) => {
    if (!e.target.closest('.lm-head')) return;
    playUI('click');
    const f = !folded();
    try { localStorage.setItem(FOLD_KEY, f ? '1' : '0'); } catch { /* 무시 */ }
    paint((box) => box.classList.toggle('folded', f));
  });
}

// 서버가 알려 준 새 미션 → 코인 내역 줄 + 알림
export function missionItems(r) {
  if (r?.status !== 'ok' || !r.new?.length) return [];
  const items = r.new.map((id) => ({ label: MISSIONS[id]?.name || id, coins: MISSION_COIN, mission: true }));
  if (r.all) items.push({ label: '오늘의 기본 미션 3개 달성!', coins: MISSION_ALL, mission: true });
  if (r.xmas_all) items.push({ label: '🎄 크리스마스 미션 모두 달성!', coins: MISSION_XMAS_ALL, mission: true });
  return items;
}
export function missionToast(r, delay = 0) {
  const items = missionItems(r);
  if (!items.length) return;
  const names = r.new.map((id) => MISSIONS[id]?.name || id).join(' · ');
  const msg = r.all && r.xmas_all
    ? `오늘의 미션 모두 달성! +${r.coins} 코인`
    : r.xmas_all
      ? `🎄 크리스마스 미션 모두 달성! +${r.coins} 코인`
      : r.all
        ? `기본 미션 3개 모두 달성! +${r.coins} 코인`
        : `미션 달성! ${names} +${r.coins} 코인`;
  setTimeout(function go() {
    // 경기 결과 띠가 떠 있으면 사라진 뒤에
    const res = $('result');
    if (res && !res.classList.contains('hidden')) { setTimeout(go, 500); return; }
    playUI('coin');
    hud.toast(msg, 3000);
  }, delay);
}

// 경기가 끝난 뒤 (matchFinish 다음). 결과의 코인 내역에 붙일 줄을 돌려준다
export async function checkMatchMissions(mid, bonus) {
  const r = await missionMatch(mid, bonus);
  loadedAt = Date.now();
  renderMissions();
  return r;
}

// 관전 응원 한 번 (응원 미션이 있는 날만 서버에 알린다)
export async function cheerMission() {
  if (!cheerMissionOpen()) return;
  const r = await missionCheer();
  loadedAt = Date.now();
  renderMissions();
  if (r?.coins) renderMe();
  missionToast(r);
}

// 115: DB 기록 기반 미션 즉시 동기화 (09시·낚시·판매·대어잡이·소원/공감·선물상자 직후)
export async function syncMissions() {
  if (!account.loggedIn) return null;
  const r = await missionSync();
  loadedAt = Date.now();
  renderMissions();
  if (r?.coins) renderMe();
  missionToast(r);
  return r;
}

// 115: 광장 크리스마스 미션 이벤트 (눈싸움·둘레길·사진·모닥불)
export async function reportMissionEvent(kind) {
  if (!account.loggedIn) return null;
  const r = await missionEvent(kind);
  if (r?.status !== 'ok') return r;
  loadedAt = Date.now();
  renderMissions();
  if (r.coins) renderMe();
  missionToast(r);
  return r;
}
