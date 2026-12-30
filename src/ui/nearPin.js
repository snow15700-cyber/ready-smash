// 🌙 상호작용 안내 '조용한 모양' (docs/dev/design.md 4-8장, 12/25 사용자 시안 C) — PC(html.quiet-hud)·휴대폰(html.quiet-m, 글쇠 대신 동그란 점, 모양은 styles/quietMobile.css). ?hud=old는 예전 자리(화면 아래 단추)
//  동그란 글쇠(E·F·G) + 글자가 문·물건 옆에 떠 있음. 둘 이상이면 세로로 한 줄씩. 모양은 styles/quietAct.css, 자리는 homeView.js nearAt()
import { QUIET } from '../quietTag.js';

export const noIcon = (t) => (QUIET() ? t.replace(/^(\p{Extended_Pictographic}[\u200d\uFE0F]*)+\s*/u, '') : t); // 글 앞 그림 글자 떼기
const mix = (a, b, k) => a + (b - a) * k;

// cover = 단추들이 들어 있는 화면 · at(k) = { x, y, me: { l, r, t, b } | null } | null (화면 px)
export function createNearPin(cover, at) {
  const near = cover.querySelector('.hm-near'), lt = cover.querySelector('.hm-lt'), car = cover.querySelector('.hm-car'), dance = cover.querySelector('.hm-dance');
  let ox = 0, last = 0, key = ''; // ox = 내 몸을 비켜 오른쪽으로 민 만큼 (부드럽게)
  return function tick(k) {
    if (!QUIET()) return;
    const L = [near, lt, car, dance].filter((e) => e?.classList.contains('on') && !e.classList.contains('drive') && !e.classList.contains('stop'));
    if (!L.length) { key = ''; return; }
    const p = at(L[0] === near ? k : L[0] === car ? 'car' : 'me'); if (!p) return;
    const css = getComputedStyle(document.documentElement), num = (k) => parseFloat(css.getPropertyValue(k)) || 0, M = document.documentElement.classList.contains('quiet-m');
    const s = num(M ? '--m' : '--qh-s') || 1, row = M ? Math.max(44, 48 * s) : 44 * s, [side, up, down] = M ? [14, (cover.querySelector('.qh-place')?.getBoundingClientRect().bottom || 70 * s) + 10, num('--row') + num('--sa-b') + 14] : [54 * s, 130 * s, 190 * s]; // 화면 가장자리에서 비워 둘 만큼 (휴대폰 = 위 글자·아래 단추 줄)
    const w = Math.max(...L.map((e) => e.offsetWidth)), h = row * L.length, half = 17 * s;
    let x = p.x - half, y = p.y - row / 2, want = 0; const m = p.me;
    if (m && x < m.r + 10 * s && x + w > m.l - 10 * s && y < m.b && y + h > m.t) want = m.r + 14 * s - x;
    const now = performance.now(), id = k + L.length; ox = id === key ? mix(ox, want, 1 - Math.exp(-(now - last) / 90)) : want; key = id; last = now;
    x = Math.max(side, Math.min(innerWidth - side - w, x + ox)); y = Math.max(up, Math.min(innerHeight - down - h, y));
    L.forEach((e, i) => { e.style.setProperty('--pin', `translate(${x.toFixed(1)}px, ${(y + i * row).toFixed(1)}px)`); });
  };
}
