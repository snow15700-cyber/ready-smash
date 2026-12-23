// 🌨️ 차로 광장 ↔ 마을을 건널 때의 사이 화면 (village.md 26-3): 눈보라가 앞유리를 덮고 와이퍼가 움직이는 동안 불러옴 → 다 되면 바로 걷힘
//  그림·움직임은 CSS(transform·opacity)만 (home.css .hm-storm) — 마을을 짓느라 화면이 바빠도 부드럽게 돎. 열쇠 화면(plazaHome.js key…)과 부르는 법이 같음
export const STORM_IN = 850, STORM_OUT = 900; // 덮이는 시간 · 걷히는 시간 (ms, home.css와 같게)
export const stormHtml = `<div class="hm-storm" aria-hidden="true">
  <div class="hs-sky"></div>${[0, 1, 2, 3].map((i) => `<div class="hs-snow" style="--i:${i}"></div>`).join('')}
  <svg class="hs-wipe" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">${[[520, 0], [1010, 1]].map(([x, k]) => `<g class="hs-arm" style="transform-origin:${x}px 905px"><path d="M${x} 905 L${x} 330" stroke="#1b2230" stroke-width="11" stroke-linecap="round"/><path d="M${x - 13} 640 L${x - 13} 235" stroke="#10151f" stroke-width="15" stroke-linecap="round"/></g>`).join('')}
    <path d="M0 900 V842 Q800 768 1600 842 V900 Z" fill="#1c2536"/><path d="M0 846 Q800 772 1600 846" stroke="#33415c" stroke-width="5" fill="none"/></svg>
  <div class="hs-cap"><b></b><span></span></div></div>`;
export function stormShut(cover, title) { stormText(cover, title, ''); cover.classList.remove('storm-open'); cover.classList.add('on', 'storm-shut'); }
export function stormText(cover, title, sub) { const c = cover.querySelector('.hs-cap'); if (title != null) c.querySelector('b').textContent = title; if (sub != null) c.querySelector('span').textContent = sub; }
export async function stormOpen(cover) { cover.classList.add('storm-open'); await new Promise((r) => setTimeout(r, STORM_OUT)); stormOff(cover); }
export const stormOff = (cover) => cover.classList.remove('storm-shut', 'storm-open');
