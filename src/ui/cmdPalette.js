// ⌘ 커맨드 팔레트 (Ctrl+K / Cmd+K 빠른 이동 — 광장·상점·도감·랭킹·도움말·소리)
//  · 경기 중(game != null)엔 열리지 않게 하여 타격 조작과 충돌 방지
//  · 열린 동안 keydown 전파를 막아 WASD·M·1~0 빠른 채팅과 충돌 방지
import { account, fishDex, fishDexImport } from '../account.js';
import { playUI } from '../audio.js';
import { closeWindow } from './screen.js';
import { game } from './state.js';
import { openDress } from './dress.js';
import { renderMe } from './login.js';
import { openRank } from './rank.js';
import { VOL_LEVELS, setVolLevel, volLevel } from '../volume.js';
import { hud } from './hud.js';

const ACTIONS = [
  { id: 'plaza', label: '광장으로 돌아가기', kw: 'plaza home 로비 광장 닫기', run: () => closeWindow() },
  { id: 'map', label: '지도 (M)', kw: 'map 지도 이동 걸어가기', run: () => import('../games/map/plazaMap.js').then((m) => m.openPlazaMap()) },
  { id: 'closet', label: '꾸미기 · 옷장', kw: 'dress closet shop 옷장 꾸미기', run: () => openDress('closet') },
  { id: 'gacha', label: '뽑기방', kw: 'gacha draw 뽑기 가챠', run: () => openDress('gacha') },
  { id: 'title', label: '칭호 · 업적', kw: 'title ach 칭호 업적', run: () => openDress('title') },
  { id: 'rank', label: '랭킹 · 명예의 전당', kw: 'rank leaderboard 랭킹 순위', run: () => openRank() },
  { id: 'dex', label: '낚시 도감', kw: 'fish dex 도감 낚시', run: () => import('../games/fishing/dex.js').then((m) => { if (account.loggedIn) m.useServerDex(fishDex, fishDexImport); m.openDex(); }) },
  { id: 'fshop', label: '횟집까지 걸어가기 (시세 · 판매)', kw: 'fish shop market 횟집 시세 판매', run: () => { closeWindow(); return import('./fishing.js').then((m) => m.walkToMarket()); } },
  { id: 'fbag', label: '물고기 가방 (바로 팔기)', kw: 'fish bag 가방 물고기 도매 판매', run: () => import('./fishing.js').then((m) => m.openBagWin()) },
  { id: 'album', label: '사진 앨범', kw: 'photo album 사진 앨범 네컷', run: () => import('./photoAlbum.js').then((m) => m.openAlbum()) },
  { id: 'howto', label: '튜토리얼 · 도움말', kw: 'help tutorial guide 튜토리얼 도움말', run: () => document.getElementById('btn-howto')?.click() },
  { id: 'feedback', label: '건의 · 버그 제보', kw: 'feedback bug report 건의 버그 제보 신고 문의 오류', run: () => import('./feedback.js').then((m) => m.openFeedback('빠른 이동')) },
  { id: 'updates', label: '업데이트 내역', kw: 'news update 업데이트 소식', run: () => document.getElementById('btn-updates')?.click() },
  { id: 'sound', label: '소리 크기 전환', kw: 'sound mute audio volume 소리 음소거', run: () => { setVolLevel(volLevel() + 1); const L = VOL_LEVELS[volLevel()]; hud.toast(`${L.icon} ${L.label}`, 1200); } },
];

const css = `
#cmd-pal { position: fixed; inset: 0; z-index: 9200; display: none; align-items: flex-start; justify-content: center;
  padding: max(8vh, 36px) 16px 16px; background: rgba(8,14,32,.52); backdrop-filter: blur(4px); }
#cmd-pal.open { display: flex; animation: uiFadeIn .16s var(--ease-out, ease-out) both; }
#cmd-pal .cp-box { width: min(460px, 100%); max-height: min(80vh, 520px); display: flex; flex-direction: column; overflow: hidden;
  border-radius: 18px; background: rgba(20,28,52,.94); border: 1px solid var(--glass-line, rgba(255,255,255,.32));
  box-shadow: var(--shadow-pop, 0 18px 44px rgba(0,0,0,.4)); color: #fff; font-family: var(--font-ui, system-ui); }
#cmd-pal .cp-head { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-bottom: 1px solid rgba(255,255,255,.12); }
#cmd-pal input { flex: 1; min-width: 0; border: 0; background: transparent; color: #fff; font: 600 15px var(--font-ui, system-ui); outline: none; }
#cmd-pal input::placeholder { color: rgba(255,255,255,.45); }
#cmd-pal kbd { font: 700 11px var(--font-ui, system-ui); padding: 2px 6px; border-radius: 6px; background: rgba(255,255,255,.12); color: rgba(255,255,255,.78); }
#cmd-pal ul { list-style: none; margin: 0; padding: 6px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
#cmd-pal li button { width: 100%; display: flex; align-items: center; justify-content: space-between; padding: 7px 12px; border: 0; border-radius: 10px;
  background: transparent; color: rgba(255,255,255,.9); font: 600 14px var(--font-ui, system-ui); text-align: left; cursor: pointer; box-shadow: none; }
#cmd-pal li button:hover, #cmd-pal li button.on { background: rgba(255,255,255,.14); color: #fff; transform: none; }
#cmd-pal li.empty { padding: 18px 12px; text-align: center; color: rgba(255,255,255,.55); font-size: 13px; }
html.lite-glass #cmd-pal { backdrop-filter: none; background: rgba(8,14,32,.72); }
@media (prefers-reduced-motion: reduce) { #cmd-pal.open { animation: none !important; } }
`;

let el = null, inp = null, listEl = null, filtered = ACTIONS, idx = 0;

function ensure() {
  if (el) return;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  el = document.createElement('div');
  el.id = 'cmd-pal';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '빠른 이동 명령 팔레트');
  el.innerHTML = `<div class="cp-box"><div class="cp-head"><input type="text" placeholder="어디로 갈까요? (예: 옷장, 도감, 랭킹)" autocomplete="off" spellcheck="false"><kbd>ESC</kbd></div><ul></ul></div>`;
  document.body.appendChild(el);
  inp = el.querySelector('input');
  listEl = el.querySelector('ul');
  el.addEventListener('click', (e) => {
    if (e.target === el) { closePal(); return; }
    const b = e.target.closest('button[data-id]');
    if (b) runById(b.dataset.id);
  });
  inp.addEventListener('input', () => { idx = 0; render(); });
}

function render() {
  const q = (inp?.value || '').trim().toLowerCase();
  filtered = q ? ACTIONS.filter((a) => `${a.label} ${a.kw}`.toLowerCase().includes(q)) : ACTIONS;
  if (idx >= filtered.length) idx = 0;
  listEl.innerHTML = filtered.length
    ? filtered.map((a, i) => `<li><button type="button" data-id="${a.id}" class="${i === idx ? 'on' : ''}"><span>${a.label}</span>${i === idx ? '<kbd>↵</kbd>' : ''}</button></li>`).join('')
    : '<li class="empty">일치하는 메뉴가 없어요</li>';
  listEl.querySelector('button.on')?.scrollIntoView({ block: 'nearest' });
}

function runById(id) {
  const a = ACTIONS.find((x) => x.id === id);
  if (!a) return;
  playUI('click');
  closePal();
  Promise.resolve(a.run()).catch(() => {});
}

export function openPal() {
  if (game || document.body.classList.contains('stealth-on')) return; // 경기 중 · '쉿, 낚시 금지' 작전 중에는 차단
  ensure();
  inp.value = '';
  idx = 0;
  render();
  el.classList.add('open');
  playUI('click');
  setTimeout(() => inp?.focus(), 0);
}

export function closePal() {
  el?.classList.remove('open');
}

addEventListener('keydown', (e) => {
  if (el?.classList.contains('open')) {
    if (e.code === 'Escape' || ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closePal();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopImmediatePropagation();
      idx = (idx + 1) % Math.max(1, filtered.length);
      render();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopImmediatePropagation();
      idx = (idx - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length);
      render();
      return;
    }
    if (e.key === 'Enter' && !e.isComposing && filtered[idx]) {
      e.preventDefault();
      e.stopImmediatePropagation();
      runById(filtered[idx].id);
      return;
    }
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
    if (game) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openPal();
  }
}, true);

export const cmdPaletteDebug = { open: openPal, close: closePal, get openNow() { return !!el?.classList.contains('open'); } };
