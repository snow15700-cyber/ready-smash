// 🎡 쉿, 낚시 금지 — 물가의 등급 룰렛 (docs/dev/stealth-fishing.md 2장). 보기만 함: 결과는 서버가 정한 차례(run)
//  · 🔦 D 경비 손전등(사용자 1/1 고름) · 칸 크기 = 진짜 확률(rules.js GREED.big) · 칸 가운데에는 안 멈춤 · 감은 만큼 돌다가 WHEEL.stop에서 멈추며 등급이 드러남 (놓으면 거꾸로 풀림)
import { GREED, WHEEL } from './rules.js';

export const GRADES = ['일반', '희귀', '전설'];
const { PI, sin, cos } = Math;
/* n마리를 들고 있을 때 다음 물고기의 등급별 확률(%) */
export const oddsOf = (n, sunja) => { const r = Math.round(GREED.big[n] * 100); return sunja ? [0, 0, 100] : [100 - r, r, 0]; };

export function makeWheel(root) {
  root.innerHTML = `<div class="st-wheel"><canvas width="480" height="480"></canvas></div><p class="st-grade"></p>`;
  const g = root.querySelector('canvas').getContext('2d'), word = root.querySelector('.st-grade'); let key = '', shot = '', segs = [], end = 0, slot = -1;
  function paint(sunja, n, big) {
    const odds = oddsOf(n, sunja), part = 360 / WHEEL.turns; let a = 0; segs = [];
    for (let i = 0; i < WHEEL.turns; i++) odds.forEach((p, q) => { if (p) { segs.push([a, a + (part * p) / 100, q]); a += (part * p) / 100; } });
    const L = segs.filter((q) => q[2] === big), [x, y] = L[(Math.random() * L.length) | 0] || segs[0], d = WHEEL.edge[0] + Math.random() * (WHEEL.edge[1] - WHEEL.edge[0]); end = Math.random() < WHEEL.over ? x + d : y - d; // 겨우 넘어왔거나 아슬아슬하게 못 넘어간 자리
  }
  /* 🔦 경비 손전등이 둘레의 칸을 비춤. deg = 빛 방향(위에서 시계 방향), lit = 켜졌나 */
  const rad = (d) => ((d - 90) * PI) / 180, ON = ['#a9bac8', '#a877ee', '#ffc04d'], OFF = ['#3d4957', '#523a7c', '#7a5418'];
  function draw(deg, lit, now) {
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 240, 240); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    segs.forEach(([a, b, q], i) => { const on = lit && i === now, m = rad((a + b) / 2); g.beginPath(); g.arc(120, 120, 116, rad(a + 0.6), rad(b - 0.6)); g.arc(120, 120, 74, rad(b - 1), rad(a + 1), true); g.closePath(); g.fillStyle = (on ? ON : OFF)[q]; g.fill();
      g.font = `700 ${b - a < 34 ? 16 : 20}px Pretendard, sans-serif`; g.lineWidth = 4; g.strokeStyle = '#181226'; const x = 120 + cos(m) * 95, y = 120 + sin(m) * 95; g.strokeText(GRADES[q], x, y); g.fillStyle = on ? '#fff' : '#d2c7b4'; g.fillText(GRADES[q], x, y); });
    g.save(); g.translate(120, 120); g.rotate(rad(deg));
    if (lit) { const v = g.createRadialGradient(0, 0, 14, 0, 0, 116); v.addColorStop(0, '#fff2c4f0'); v.addColorStop(0.62, '#fff2c466'); v.addColorStop(1, '#fff2c41a'); g.beginPath(); g.moveTo(16, -9); g.lineTo(116, -11); g.lineTo(116, 11); g.lineTo(16, 9); g.fillStyle = v; g.fill(); } // 가는 빛: 어느 칸인지 헷갈리지 않게
    g.beginPath(); g.moveTo(74, -6); g.lineTo(74, 6); g.lineTo(86, 0); g.fillStyle = lit ? '#ffd48a' : '#8c8069'; g.fill(); // 한가운데를 가리키는 바늘
    g.fillStyle = '#26365e'; g.fillRect(-32, -9, 40, 18); g.fillStyle = '#3d5288'; g.beginPath(); g.moveTo(6, -10); g.lineTo(23, -16); g.lineTo(23, 16); g.lineTo(6, 10); g.fill(); g.fillStyle = lit ? '#fff2c4' : '#6f6a5c'; g.fillRect(22, -14, 5, 28); g.fillStyle = '#efe0c2'; g.fillRect(-14, -4, 9, 8); g.restore();
  }
  return {
    /* known = 이미 드러난 물고기. 돌려줌: 칸이 바뀐 순간이면 true (딸깍 소리) */
    tick({ on, sunja, n, big, reel, known, pull, id }) {
      root.classList.toggle('on', on); if (!on) return false;
      const k = `${id}|${sunja}|${n}|${big}`; if (k !== key) { key = k; paint(sunja, n, big); slot = -1; }
      const u = known ? 1 : Math.min(1, reel / WHEEL.stop), deg = (1 - (1 - u) ** 3.4) * (360 * WHEEL.spins + end), at = ((deg % 360) + 360) % 360, now = Math.max(0, segs.findIndex(([x, y]) => at >= x && at < y)), lit = known || u > 0; // 늘 맨 위에서 출발(멈출 자리가 미리 안 보이게), 끝은 아주 천천히
      const sh = `${key}|${deg.toFixed(1)}|${lit}`; if (sh !== shot) { shot = sh; draw(deg, lit, now); }
      const cls = `st-side on${known ? ` g${big}` : ''}`; if (root.className !== cls) root.className = cls; const t = known ? GRADES[big] : pull ? '' : `${n + 1}번째 물고기`; if (word.textContent !== t) word.textContent = t;
      const hit = now !== slot && slot >= 0 && !known; slot = now; return hit;
    },
  };
}
