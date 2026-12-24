// 🖱️ 주요 버튼 마우스 호버 '틱' 소리 (design.md 1-1장):
// 카드 그리드(.item-grid·.card·.t-list·.rank-list·횟집·도감 등)는 제외하고, 큰 버튼·메뉴 알약·탭에만 아주 작게.
import { playUI } from '../audio.js';

const SEL = [
  'button.big',
  'button.lb-help',
  'button.pz-pill',
  'button.pz-say',
  'button.lb-free',
  'button.icon-btn',
  'button.entry-enter-btn',
  'button.gear',
  '.gbtns button',
  '.pzt-btns button',
  '#qm .qm-go',
  '#qm .qm-btn',
  '#exit',
  '#hud-snd',
  '.me-menu button',
  '.me-stats span.me-stat',
  '.tu-tabs button',
  '.seg button',
  '.chips button',
].join(',');

const canHover = () => typeof matchMedia !== 'function' || matchMedia('(hover: hover) and (pointer: fine)').matches;
let lastEl = null;

document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || !canHover()) return;
  const el = e.target?.closest?.(SEL);
  if (!el || el === lastEl) return;
  if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('[data-no-hover-sfx], .item-grid, .t-list, .rank-list, .pz-phrases, #fshop, #fbag, #dex, #anniv .an-grid')) return;
  lastEl = el;
  playUI('hover');
}, true);

document.addEventListener('pointerout', (e) => {
  if (!lastEl) return;
  if (e.relatedTarget && lastEl.contains(e.relatedTarget)) return;
  if (e.target === lastEl || lastEl.contains(e.target)) lastEl = null;
}, true);
