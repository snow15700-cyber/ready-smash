// 리듬 '타이밍 원' 그리기 (2D 캔버스) — 혼자 낚시 줄다리기(hud.js)와 🐋 대어잡이(bigfish/hud.js)가 같이 씀
// 약속(fishing/catch.md 4-4): 가운데 고정된 기본 원에, 줄어드는 원이 닿을 때 누르기. 모양을 바꾸면 두 게임이 같이 바뀜.
const JUA = (px) => `${Math.round(px)}px Jua, 'Pretendard Variable', sans-serif`;
// 🌙 조용한 모양 (design.md 0장·4-3장): 광장 PC에서 연 낚시 + PC 대어잡이(bigfish.html 머리에서 켬)
const root = document.documentElement.classList;
export const quietM = () => root.contains('quiet-m'); // 📱 휴대폰 (quiet-mobile.md 8장) — 광장에서 연 낚시만
export const quiet = () => root.contains('quiet-hud') || quietM();
export const SERIF = (px) => `700 ${Math.round(px)}px 'Gowun Batang', Batang, serif`;

// 글자 + 진한 테두리 (의성어·판정 글자)
export function outText(g, txt, x, y, px, col, lw = 6, font = '') {
  g.font = font || (quiet() ? `900 ${Math.round(px * 0.94)}px 'Pretendard Variable', system-ui, sans-serif` : JUA(px)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = lw; g.strokeStyle = 'rgba(10,25,45,.75)'; g.strokeText(txt, x, y);
  g.fillStyle = col; g.fillText(txt, x, y);
}

// 기본 원 (반지름 pr, u = 화면 크기 배율): 어두운 속 + 진한 테두리 + 흰 테두리(rim) + 가운데 점(박마다 밝아짐 pulse 0~1)
export function drawBaseRing(g, x, y, pr, u, { rim = '#ffffff', pulse = 0 } = {}) {
  g.fillStyle = 'rgba(15,25,50,.35)'; g.beginPath(); g.arc(x, y, pr, 0, 7); g.fill();
  g.lineWidth = 6 * u; g.strokeStyle = 'rgba(10,25,45,.55)'; g.beginPath(); g.arc(x, y, pr, 0, 7); g.stroke();
  g.lineWidth = 3.5 * u; g.strokeStyle = rim; g.beginPath(); g.arc(x, y, pr, 0, 7); g.stroke();
  g.fillStyle = `rgba(255,255,255,${0.25 + pulse * 0.5})`; g.beginPath(); g.arc(x, y, 7 * u, 0, 7); g.fill();
}

// 줄어드는 원 (반지름 r): 진한 테두리 + 색 테두리. big = 굵은 원(마지막 큰 노트·한 방) — 속을 옅게 채움(fill 색)
export function drawNoteRing(g, x, y, r, u, color, { big = false, alpha = 1, fill = 'rgba(255,210,58,.12)' } = {}) {
  g.globalAlpha = alpha;
  g.lineWidth = (big ? 12 : 7) * u; g.strokeStyle = 'rgba(10,25,45,.5)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  g.lineWidth = (big ? 8 : 4) * u; g.strokeStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  if (big) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}

// 긴 원(꾹 누르고 끝 원에서 떼기 — 혼자 낚시 발라드 · 대어잡이 2막 줄 풀림): rIn(시작 원 또는 기본 원) ~ rOut(끝 원) 사이 보라 띠 + 점선 끝 원
// held = 꾹 누르는 중(띠가 밝고 가운데 '꾹~') · tail = 끝 원(점선)을 그릴지 (가까워지면)
export function drawHoldBand(g, x, y, rIn, rOut, u, { held = false, tail = true } = {}) {
  g.fillStyle = held ? 'rgba(217,194,255,.42)' : 'rgba(217,194,255,.2)';
  g.beginPath(); g.arc(x, y, rOut, 0, Math.PI * 2); g.moveTo(x + rIn, y); g.arc(x, y, rIn, Math.PI * 2, 0, true); g.fill(); // 2π로 딱 한 바퀴 (7을 쓰면 안쪽 구멍이 오른쪽 아래에서 덜 뚫림)
  if (tail) {
    g.setLineDash([10 * u, 7 * u]);
    g.lineWidth = 7 * u; g.strokeStyle = 'rgba(10,25,45,.45)'; g.beginPath(); g.arc(x, y, rOut, 0, 7); g.stroke();
    g.lineWidth = 4 * u; g.strokeStyle = '#d9c2ff'; g.beginPath(); g.arc(x, y, rOut, 0, 7); g.stroke();
    g.setLineDash([]);
  }
  if (held) outText(g, '꾹~', x, y, 22 * u, '#fff', 4);
}

// Perfect: 원이 터지며 불꽃 (k = 0 → 1 지난 정도, br = 기본 원 반지름)
export function drawBurst(g, x, y, br, u, k, big = false) {
  const n = big ? 24 : 14;
  g.globalAlpha = Math.max(0, 1 - k);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + i * 0.37, d = br * (1.1 + k * (big ? 3 : 1.8));
    g.strokeStyle = i % 2 ? '#ffd23a' : '#ffffff'; g.lineWidth = 3 * u;
    g.beginPath(); g.moveTo(x + Math.cos(ang) * d, y + Math.sin(ang) * d); g.lineTo(x + Math.cos(ang) * (d + 12 * u), y + Math.sin(ang) * (d + 12 * u)); g.stroke();
  }
  g.globalAlpha = 1;
}

// 색 달아오름(겹 v 0~3): 주황 → 분홍 → 금색 — 혼자 낚시 '달아오름'과 대어잡이 '열기'가 같이 씀
const HEAT_COLS = ['255,150,40', '255,150,40', '255,80,150', '255,215,70'];
export function mix(a, b, k) { const A = a.split(',').map(Number), B = b.split(',').map(Number); return A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(','); }
export function heatColor(v) { const i = Math.min(2, Math.floor(v)), k = Math.min(1, v - i); return mix(HEAT_COLS[i], HEAT_COLS[i + 1], k); }

// 유리 판 (낚시 HUD 공통)
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, Math.max(0, h), r); }
export function glass(g, x, y, w, h, r) {
  g.fillStyle = 'rgba(15,25,50,.58)'; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1;
  rr(g, x, y, w, h, r); g.fill(); g.stroke();
}
