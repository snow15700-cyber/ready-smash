// 🎡 쉿, 낚시 금지 — 물가의 등급 룰렛과 물고기 목록 (docs/dev/stealth-fishing.md 2장). 보기만 함: 결과는 서버가 정한 차례(run)
//  · 칸 크기 = 진짜 확률(rules.js GREED.big) · 감은 만큼 돌다가 WHEEL.stop에서 멈추며 등급이 드러남 (놓으면 거꾸로 풀림)
import { FISH, GREED, WHEEL } from './rules.js';
import { prog } from './progress.js';

export const GRADES = ['일반', '희귀', '전설'];
const KINDS = GRADES.map((_, g) => Object.keys(FISH).filter((k) => (FISH[k].big || 0) === g));
/* n마리를 들고 있을 때 다음 물고기의 등급별 확률(%) */
export const oddsOf = (n, sunja) => { const r = Math.round(GREED.big[n] * 100); return sunja ? [0, 0, 100] : [100 - r, r, 0]; };
const pct = (x) => `${+x.toFixed(1)}%`;

export function makeWheel(root) {
  root.innerHTML = `<div class="st-wheel"><div class="st-disc"></div><i></i></div><p class="st-grade"></p>
    <div class="st-kinds">${KINDS.map((L, g) => `<h4 class="g${g}"><b>${GRADES[g]}</b><span></span></h4><ul class="g${g}">${L.map((k) => `<li data-k="${k}"><img alt=""><em>${FISH[k].name}</em></li>`).join('')}</ul>`).join('')}</div>`;
  const disc = root.querySelector('.st-disc'), word = root.querySelector('.st-grade'); let key = '', odds = [100, 0, 0], end = 0, slot = -1, pics = '';
  const part = 360 / WHEEL.turns;
  function paint(sunja, n, big) {
    odds = oddsOf(n, sunja); const stops = [], tags = []; let a = 0;
    for (let i = 0; i < WHEEL.turns; i++) odds.forEach((p, g) => { if (!p) return; const w = (part * p) / 100; stops.push(`var(--g${g}) ${a}deg ${a + w - 0.8}deg, #1e182d ${a + w - 0.8}deg ${a + w}deg`); tags.push(`<span style="transform:rotate(${a + w / 2}deg)">${GRADES[g]}</span>`); a += w; });
    disc.style.background = `conic-gradient(${stops.join()})`; disc.innerHTML = tags.join('');
    const before = odds.slice(0, big).reduce((x, y) => x + y, 0), w = odds[big] || 100; end = part * ((Math.random() * WHEEL.turns) | 0) + (part / 100) * (before + w * (0.18 + Math.random() * 0.64)); // 멈출 자리 = 그 등급 칸 안쪽
    root.querySelectorAll('h4 span').forEach((q, g) => { q.textContent = odds[g] ? `${pct(odds[g])} (한 마리에 ${pct(odds[g] / KINDS[g].length)})` : '0%'; q.parentNode.classList.toggle('no', !odds[g]); q.parentNode.nextElementSibling.classList.toggle('no', !odds[g]); });
  }
  return {
    /* 그림은 놀이를 시작할 때 하나씩 (한꺼번에 그리면 멈칫함). 못 만난 물고기 = 그림자 */
    load() {
      const now = Object.keys(FISH).filter((k) => prog().fish[k] > 0).join(); if (pics === now + '!') return; pics = now + '!';
      import('../fishing/dex.js').then(async (D) => { for (const li of root.querySelectorAll('li')) { await new Promise((f) => setTimeout(f, 60)); if (pics !== now + '!') return; li.classList.toggle('dark', !(prog().fish[li.dataset.k] > 0)); li.firstChild.src = D.modelImage(li.dataset.k, !(prog().fish[li.dataset.k] > 0)).src; } }).catch(() => { pics = ''; });
    },
    /* known = 이미 드러난 물고기. 돌려줌: 칸이 바뀐 순간이면 true (딸깍 소리) */
    tick({ on, sunja, n, big, reel, known, pull, id }) {
      root.classList.toggle('on', on); if (!on) return false;
      const k = `${id}|${sunja}|${n}|${big}`; if (k !== key) { key = k; paint(sunja, n, big); slot = -1; }
      const u = known ? 1 : Math.min(1, reel / WHEEL.stop), e = 1 - (1 - u) ** 2.4; disc.style.transform = `rotate(${(-end - (1 - e) * 360 * WHEEL.spins).toFixed(1)}deg)`;
      root.className = `st-side on${known ? ` g${big}` : ''}`; const t = known ? GRADES[big] : pull ? '' : `${n + 1}번째 물고기`; if (word.textContent !== t) word.textContent = t;
      const s = Math.floor((((1 - e) * 360 * WHEEL.spins + end) / part) * 2), hit = s !== slot && slot >= 0 && !known; slot = s; return hit;
    },
  };
}
