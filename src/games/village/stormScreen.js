// 🌫️ 차로 광장 ↔ 마을을 건널 때 화면을 덮는 막을 닫고 여는 틀 (village.md 26-11). 막 안의 안개·도로·차 그림 = crossing.js
//  움직임은 CSS(transform·opacity)만 (home.css .hm-storm) — 마을을 짓느라 화면이 바빠도 부드럽게 돎. 열쇠 화면(plazaHome.js key…)과 부르는 법이 같음 (이름 storm = 처음 만들 때 눈보라였던 것)
import { crossOff } from './crossing.js';
export const STORM_IN = 320, STORM_OUT = 380; // 덮이는 시간 · 걷히는 시간 (ms, home.css와 같게)
export const stormHtml = '<div class="hm-storm" aria-hidden="true"><div class="hs-cap"><b></b><span></span></div></div>';

let fullT = 0; // 다 덮인 뒤엔 막 뒤의 것(집 화면·유리 단추)을 안 그림
export function stormShut(cover, title) {
  stormText(cover, title, ''); cover.classList.remove('storm-open'); cover.classList.add('on', 'storm-shut');
  clearTimeout(fullT); fullT = setTimeout(() => cover.classList.add('storm-full'), STORM_IN);
}
export function stormText(cover, title, sub) { const c = cover.querySelector('.hs-cap'); if (title != null) c.querySelector('b').textContent = title; if (sub != null) c.querySelector('span').textContent = sub; }
export async function stormOpen(cover) { clearTimeout(fullT); cover.classList.remove('storm-full'); cover.classList.add('storm-open'); await new Promise((r) => setTimeout(r, STORM_OUT)); stormOff(cover); }
export const stormOff = (cover) => { clearTimeout(fullT); cover.classList.remove('storm-shut', 'storm-open', 'storm-full'); crossOff(cover); };
