// 👕 옷 세트 3칸 — 옷장 위 한 줄 (🏠 내 집 1단계, docs/dev/home.md · 서버 supabase/119_outfit_sets.sql)
// 칸을 누르면 그 세트를 캐릭터에 입혀 보고, 아래 줄에 [👕 입기] [💾 지금 옷 저장] + 아이콘 고르기.
// 저장은 서버가 지금 장착을 그대로 복사, 입기는 서버가 가진 것만 입힘(없는 것은 skipped).
import { account, loadOutfitSets, saveOutfitSet, setOutfitIcon, wearOutfitSet } from '../account.js';
import { playUI } from '../audio.js';
import { ITEM } from '../items.js';
import { SET_CATS, SET_ICONS, SET_ICON_START, SET_SLOTS } from '../outfitSets.js';
import { $, esc } from './state.js';

let pick = 0; // 고른 칸 (1~3, 0 = 안 고름)
let busy = false;
let sure = 0; // 덮어쓰기 확인 중인 칸
let sureTimer = 0;
let iconPick = null; // 빈 칸에 처음 저장할 때 고른 아이콘
let loading = false;
let failed = false;
let hooks = { preview: null, worn: null, msg: null }; // dress.js가 연결

export function initOutfitSets(h) { hooks = { ...hooks, ...h }; }
const setAt = (slot) => account.outfitSets?.find((s) => s.slot === slot) || null;
// 세트를 지금 장착 위에 입혀 본 모습 (세트에 없는 칸 = 기본)
export function lookWith(equip, look) {
  const out = { ...equip };
  for (const c of SET_CATS) { if (look[c]) out[c] = look[c]; else delete out[c]; }
  return out;
}
// 이 세트에 들어 있는 아이템 이름 (짧게)
const names = (look) => SET_CATS.map((c) => ITEM[look[c]]?.name).filter(Boolean);

export function resetOutfitSets() { pick = 0; sure = 0; iconPick = null; failed = false; }

export async function renderOutfitSets(show) {
  const el = $('outfit-sets');
  el.classList.toggle('hidden', !show);
  if (!show) return;
  if (!account.outfitSets && !loading && !failed) {
    loading = true;
    const r = await loadOutfitSets();
    loading = false;
    failed = r.status !== 'ok';
  }
  const cards = Array.from({ length: SET_SLOTS }, (_, i) => {
    const n = i + 1, s = setAt(n);
    return `<button class="os-card${s ? '' : ' empty'}${pick === n ? ' on' : ''}" data-slot="${n}" title="${s ? esc(names(s.look).join(' · ') || '기본 옷') : '빈 칸'}">`
      + `<span class="os-ic">${s ? s.icon : '＋'}</span><span class="os-n">${n}</span></button>`;
  }).join('');
  let acts = '';
  if (failed) acts = '<div class="os-acts os-note">옷 세트를 불러오지 못했어요 (서버 준비 중일 수 있어요)</div>';
  else if (pick) {
    const s = setAt(pick), cur = s ? s.icon : iconPick || SET_ICON_START[pick - 1];
    acts = '<div class="os-acts">'
      + (s ? `<button class="small primary" data-act="wear" ${busy ? 'disabled' : ''}>👕 입기</button>` : '')
      + `<button class="small${s ? '' : ' primary'}" data-act="save" ${busy ? 'disabled' : ''}>${sure === pick ? '한 번 더 누르면 덮어써요' : '💾 지금 옷 저장'}</button>`
      + `<span class="os-icons">${SET_ICONS.map((x) => `<button class="os-icon${x === cur ? ' on' : ''}" data-icon="${x}" ${busy ? 'disabled' : ''}>${x}</button>`).join('')}</span>`
      + '</div>';
  }
  el.innerHTML = `<div class="os-row"><span class="os-label">옷 세트</span>${cards}</div>${acts}`;
}

const msg = (html, ok) => hooks.msg?.(html, ok);
const rerender = () => renderOutfitSets(true);

async function save() {
  const s = setAt(pick);
  if (s && sure !== pick) { // 이미 든 칸은 두 번 눌러야 덮어씀 (실수 방지)
    playUI('click');
    sure = pick;
    clearTimeout(sureTimer);
    sureTimer = setTimeout(() => { sure = 0; rerender(); }, 3000);
    rerender();
    return;
  }
  sure = 0;
  busy = true; rerender();
  const slot = pick, r = await saveOutfitSet(slot, s ? s.icon : iconPick || SET_ICON_START[slot - 1]);
  busy = false; iconPick = null;
  if (r.status === 'ok') { playUI('coin'); msg(`💾 지금 옷을 ${slot}번 세트에 저장했어요`, true); }
  else msg(hooks.err?.(r.status));
  rerender();
}

async function wear() {
  const slot = pick;
  busy = true; rerender();
  const r = await wearOutfitSet(slot);
  busy = false;
  if (r.status === 'ok') {
    playUI('coin');
    const miss = (r.skipped || []).map((id) => ITEM[id]?.name || id);
    hooks.worn?.(slot, miss);
  } else msg(hooks.err?.(r.status));
  rerender();
}

async function icon(x) {
  const s = setAt(pick);
  playUI('click');
  if (!s) { iconPick = x; rerender(); return; } // 빈 칸: 저장할 때 씀
  if (s.icon === x) return;
  busy = true; rerender();
  const r = await setOutfitIcon(pick, x);
  busy = false;
  if (r.status !== 'ok') msg(hooks.err?.(r.status));
  rerender();
}

$('outfit-sets').addEventListener('click', (e) => {
  if (busy) return;
  const c = e.target.closest('[data-slot]');
  if (c) {
    const n = +c.dataset.slot;
    playUI('click');
    sure = 0; iconPick = null;
    pick = pick === n ? 0 : n;
    const s = pick && setAt(pick);
    hooks.preview?.(s ? s.look : null); // 입혀 보기 (다시 누르면 지금 옷으로)
    msg(pick && !s ? `${n}번 칸이 비어 있어요. 아이콘을 고르고 '지금 옷 저장'을 누르세요` : '');
    rerender();
    return;
  }
  const b = e.target.closest('button');
  if (!b || b.disabled || !pick) return;
  if (b.dataset.act === 'save') save();
  else if (b.dataset.act === 'wear') wear();
  else if (b.dataset.icon) icon(b.dataset.icon);
});
