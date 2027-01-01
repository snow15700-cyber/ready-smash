// 🐱 가만히 있는 고양이의 딴짓 (docs/dev/cats.md '새 고양이') — 광장·선착장(plazaCats.js)과 내 집(homeCat.js)이 같이 씀
import { LEN } from './newCat.js';

export const h01 = (a, b) => { let x = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
// 가만히 있을 때 이따금 딴짓 (14초마다 한 번 정함, 반은 그대로). n·sec가 같으면 어느 PC에서나 같은 동작
const IDLE_S = 14, ODD = ['groom', 'groom', 'scratch', 'stretch', 'shake'];
export function idle(base, n, sec, now, soft) {
  const k = Math.floor(sec / IDLE_S), u = sec - k * IDLE_S, r = h01(n, k);
  if (soft && r < 0.3) return 'knead'; // 방석 위에선 꾹꾹이
  if (base === 'loaf') return r > 0.65 ? 'sleep' : 'loaf';
  if (r < 0.5) return base;
  const odd = ODD[Math.floor(h01(n, k + 7777) * ODD.length)];
  return u < LEN[odd] && (u < 0.5 || now === odd) ? odd : base; // 한 바퀴만, 늦게 도착했으면 안 함
}
