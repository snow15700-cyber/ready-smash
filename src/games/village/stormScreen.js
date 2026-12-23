// 🌨️ 차로 광장 ↔ 마을을 건널 때의 사이 화면 (village.md 26-3): 눈보라가 앞유리를 덮고 와이퍼가 움직이는 동안 불러옴 → 다 되면 바로 걷힘
//  움직임은 CSS(transform·opacity)만 (home.css .hm-storm) — 마을을 짓느라 화면이 바빠도 부드럽게 돎. 열쇠 화면(plazaHome.js key…)과 부르는 법이 같음
//  눈은 미리 그린 작은 그림 4장(FLAKE)을 크게 늘려 움직임, 와이퍼는 조각마다 따로 → 움직이는 동안 다시 칠하는 것이 없음 (optimization.md 15번)
import { CROSS, crossOff } from './crossing.js';
export const STORM_IN = CROSS ? 320 : 850, STORM_OUT = CROSS ? 380 : 900; // 덮이는 시간 · 걷히는 시간 (ms, home.css와 같게)
const FLAKE = 1024, WORLD = 1500; // 눈 그림 한 변(점) · 그 안에 담는 넓이(예전 CSS 무늬의 px)
const arm = (x) => `<div class="hs-arm" style="left:${(x - 30) / 16}%"><svg viewBox="${x - 30} 225 60 680"><path d="M${x} 905 L${x} 330" stroke="#1b2230" stroke-width="11" stroke-linecap="round"/><path d="M${x - 13} 640 L${x - 13} 235" stroke="#10151f" stroke-width="15" stroke-linecap="round"/></svg></div>`;
export const stormHtml = `<div class="hm-storm" aria-hidden="true">
  <div class="hs-sky"></div>${[0, 1, 2, 3].map((i) => `<canvas class="hs-snow" width="1" height="1" style="--i:${i}"></canvas>`).join('')}
  <div class="hs-wipe">${arm(520)}${arm(1010)}
    <svg class="hs-dash" viewBox="0 760 1600 140"><path d="M0 900 V842 Q800 768 1600 842 V900 Z" fill="#1c2536"/><path d="M0 846 Q800 772 1600 846" stroke="#33415c" stroke-width="5" fill="none"/></svg></div>
  <div class="hs-cap"><b></b><span></span></div></div>`;

// 눈송이 세 크기 [칸 가로, 세로, 처음 자리 x, y, 단단한 반지름, 번지는 반지름, 진하기]
const DOTS = [[97, 113, 0, 0, 3, 4.5, 1], [173, 149, 31, 57, 5, 9, 1], [61, 71, 11, 23, 2, 3.5, 0.85]];
function drawSnow(g) {
  const k = FLAKE / WORLD; g.setTransform(k, 0, 0, k, 0, 0);
  for (const [w, h, x0, y0, r, R, a] of DOTS) {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, `rgba(255,255,255,${a})`); f.addColorStop(r / R, `rgba(255,255,255,${a})`); if (R > 6) f.addColorStop(6 / R, 'rgba(255,255,255,.5)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f;
    for (let y = y0 + h / 2 - h; y < WORLD + R; y += h) for (let x = x0 + w / 2 - w; x < WORLD + R; x += w) { g.setTransform(k, 0, 0, k, x * k, y * k); g.fillRect(-R, -R, 2 * R, 2 * R); }
  }
}
// 눈 그림 올리기 (막이 덮일 때) · 걷히면 1점으로 줄여 메모리를 돌려줌
function snowOn(cover) {
  const list = [...cover.querySelectorAll('.hs-snow')]; if (list[0]?.width > 1) return;
  const src = document.createElement('canvas'); src.width = src.height = FLAKE; drawSnow(src.getContext('2d', { willReadFrequently: true }));
  for (const c of list) { c.width = c.height = FLAKE; c.getContext('2d').drawImage(src, 0, 0); }
}
const snowOff = (cover) => { for (const c of cover.querySelectorAll('.hs-snow')) c.width = c.height = 1; };

let fullT = 0; // 다 덮인 뒤엔 막 뒤의 것(집 화면·유리 단추)을 안 그림
export function stormShut(cover, title) {
  stormText(cover, title, ''); snowOn(cover); cover.classList.remove('storm-open'); cover.classList.add('on', 'storm-shut');
  clearTimeout(fullT); fullT = setTimeout(() => cover.classList.add('storm-full'), STORM_IN);
}
export function stormText(cover, title, sub) { const c = cover.querySelector('.hs-cap'); if (title != null) c.querySelector('b').textContent = title; if (sub != null) c.querySelector('span').textContent = sub; }
export async function stormOpen(cover) { clearTimeout(fullT); cover.classList.remove('storm-full'); cover.classList.add('storm-open'); await new Promise((r) => setTimeout(r, STORM_OUT)); stormOff(cover); }
export const stormOff = (cover) => { clearTimeout(fullT); if (cover.classList.contains('storm-shut')) snowOff(cover); cover.classList.remove('storm-shut', 'storm-open', 'storm-full'); if (CROSS) crossOff(cover); };
