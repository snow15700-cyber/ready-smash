// 🌙 상호작용 안내 '조용한 모양' (docs/dev/design.md 4-8장, 12/25 사용자 시안 C) — PC만(html.quiet-hud). 휴대폰·?hud=old는 예전 자리(화면 아래 단추)
//  동그란 글쇠(E·F·G) + 글자가 문·물건 옆에 떠 있음. 둘 이상이면 세로로 한 줄씩. 모양은 styles/quietAct.css, 자리는 homeView.js nearAt()
import { QUIET } from '../quietTag.js';

export const noIcon = (t) => (QUIET() ? t.replace(/^(\p{Extended_Pictographic}[\u200d\uFE0F]*)+\s*/u, '') : t); // 글 앞 그림 글자 떼기
const mix = (a, b, k) => a + (b - a) * k;

// cover = 단추들이 들어 있는 화면 · at(k) = { x, y, me: { l, r, t, b } | null } | null (화면 px)
export function createNearPin(cover, at) {
  const near = cover.querySelector('.hm-near'), car = cover.querySelector('.hm-car'), dance = cover.querySelector('.hm-dance');
  let ox = 0, last = 0, key = ''; // ox = 내 몸을 비켜 오른쪽으로 민 만큼 (부드럽게)
  return function tick(k) {
    if (!QUIET()) return;
    const L = [near, car, dance].filter((e) => e.classList.contains('on') && !e.classList.contains('drive') && !e.classList.contains('stop'));
    if (!L.length) { key = ''; return; }
    const p = at(L[0] === near ? k : L[0] === car ? 'car' : 'me'); if (!p) return;
    const s = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--qh-s')) || 1, row = 44 * s, w = Math.max(...L.map((e) => e.offsetWidth)), h = row * L.length, half = 17 * s;
    let x = p.x - half, y = p.y - row / 2, want = 0; const m = p.me;
    if (m && x < m.r + 10 * s && x + w > m.l - 10 * s && y < m.b && y + h > m.t) want = m.r + 14 * s - x;
    const now = performance.now(), id = k + L.length; ox = id === key ? mix(ox, want, 1 - Math.exp(-(now - last) / 90)) : want; key = id; last = now;
    x = Math.max(54 * s, Math.min(innerWidth - 54 * s - w, x + ox)); y = Math.max(130 * s, Math.min(innerHeight - 190 * s - h, y));
    L.forEach((e, i) => { e.style.setProperty('--pin', `translate(${x.toFixed(1)}px, ${(y + i * row).toFixed(1)}px)`); });
  };
}
