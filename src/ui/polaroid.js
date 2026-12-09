// 🎞️ 폴라로이드 인화지 그리기 (docs/dev/xmas.md 7-3) — 찍은 화면(캔버스)을 받아 2D 캔버스로 즉석 사진을 만든다
// 가운데 정사각형으로 자름 → 흰 인화지(아래 여백 넓게) + 한 줄 글(Jua) + 날짜 + 빨간 도장
// frame: 'basic' 기본 · 'xmas' 🎄 크리스마스(호랑가시나무·리본·눈송이, SEASON_XMAS일 때만 고를 수 있음)
// 매 프레임 일이 아니라 찍은 뒤·글을 고칠 때만 그린다.

const INK = '#D7262E';
const FONT_UI = "'Pretendard Variable', Pretendard, system-ui, sans-serif";

// 글꼴이 아직 안 왔으면 받고 나서 다시 그리게 (처음 한 번)
let fontsReady = null;
export function loadPolaroidFonts() {
  fontsReady ||= Promise.all([
    document.fonts?.load("40px 'Jua'"),
    document.fonts?.load(`600 40px ${FONT_UI}`),
  ].filter(Boolean)).catch(() => {});
  return fontsReady;
}

// 늘 같은 자리에 눈송이 (사진마다 같은 모양)
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const two = (n) => String(n).padStart(2, '0');
export const dateText = (d = new Date()) => `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`;

// shot = 찍은 화면 캔버스 → 새 캔버스
export function drawPolaroid(shot, { caption = '', frame = 'basic', date = dateText() } = {}) {
  const S = Math.min(shot.width, shot.height);
  const P = Math.round(Math.min(S, 1080)); // 사진 칸 한 변
  const B = Math.round(P * 0.065), BB = Math.round(P * 0.3); // 옆·위 여백 / 아래 여백
  const W = P + B * 2, H = P + B + BB;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const xmas = frame === 'xmas';

  // 인화지
  const paper = g.createLinearGradient(0, 0, W, H);
  if (xmas) { paper.addColorStop(0, '#fffaf1'); paper.addColorStop(1, '#f6ecdc'); }
  else { paper.addColorStop(0, '#ffffff'); paper.addColorStop(1, '#f3f1ec'); }
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  if (xmas) snowflakes(g, W, H, P, B, BB);

  // 사진 (가운데 정사각형)
  const sx = (shot.width - S) / 2, sy = (shot.height - S) / 2;
  g.drawImage(shot, sx, sy, S, S, B, B, P, P);
  g.strokeStyle = 'rgba(0,0,0,.12)';
  g.lineWidth = Math.max(1, P * 0.002);
  g.strokeRect(B + 0.5, B + 0.5, P - 1, P - 1);

  if (xmas) {
    holly(g, B + P * 0.02, B + P * 0.02, P * 0.13, -0.6);
    holly(g, B + P * 0.98, B + P * 0.02, P * 0.13, 3.7); // 오른쪽 위 (아래 오른쪽은 도장 자리)
    ribbon(g, W / 2, B * 0.9, P * 0.11);
  }

  // 아래 여백: 한 줄 글 + 날짜 (왼쪽) · 도장 (오른쪽)
  const r = BB * 0.34;
  const stX = W - B - r * 1.15, stY = P + B + BB * 0.5;
  const textW = stX - r * 1.3 - B * 1.3;
  const tx = B * 1.3;
  const cap = String(caption || '').trim();
  if (cap) {
    let fs = P * 0.072;
    g.font = `${fs}px 'Jua', ${FONT_UI}`;
    while (g.measureText(cap).width > textW && fs > P * 0.04) { fs *= 0.92; g.font = `${fs}px 'Jua', ${FONT_UI}`; }
    g.fillStyle = '#2b2a33';
    g.textBaseline = 'alphabetic';
    g.fillText(fit(g, cap, textW), tx, P + B + BB * 0.48);
  }
  g.font = `600 ${P * 0.042}px ${FONT_UI}`;
  g.fillStyle = xmas ? '#2f6b3a' : '#8a8172';
  g.fillText(date, tx, P + B + BB * (cap ? 0.8 : 0.6));
  stamp(g, stX, stY, r, xmas);
  return c;
}

// 너무 길면 … 로 자르기
function fit(g, s, w) {
  if (g.measureText(s).width <= w) return s;
  let t = s;
  while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t + '…';
}

// 빨간 둥근 도장: 이중 원 + '준비하시고 / 스매시! / ★★★' (연말은 아래 줄 'MERRY X-MAS'), 살짝 기울여 찍힘
function stamp(g, x, y, r, xmas) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.21);
  g.globalAlpha = 0.86;
  g.strokeStyle = INK; g.fillStyle = INK;
  g.lineWidth = r * 0.075;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.lineWidth = r * 0.035;
  g.beginPath(); g.arc(0, 0, r * 0.84, 0, Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${r * 0.22}px ${FONT_UI}`;
  g.fillText('준비하시고', 0, -r * 0.42);
  g.font = `${r * 0.5}px 'Jua', ${FONT_UI}`;
  g.fillText('스매시!', 0, r * 0.03);
  g.font = `700 ${r * (xmas ? 0.17 : 0.2)}px ${FONT_UI}`;
  g.fillText(xmas ? 'MERRY X-MAS' : '★ ★ ★', 0, r * 0.47);
  g.restore();
}

// 🎄 호랑가시나무: 뾰족한 잎 3장 + 빨간 열매 3알. (x, y) = 가지가 모이는 곳, a = 펼치는 방향
function holly(g, x, y, s, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  for (const [ang, len, col] of [[-0.55, 1, '#2f6b3a'], [0.45, 0.95, '#3a7d45'], [1.35, 0.85, '#2a5e33']]) {
    g.save();
    g.rotate(ang);
    leaf(g, s * len, col);
    g.restore();
  }
  for (const [bx, by] of [[0.02, -0.06], [0.14, 0.05], [-0.1, 0.09]]) {
    const R = s * 0.11;
    g.beginPath(); g.arc(bx * s, by * s, R, 0, Math.PI * 2);
    g.fillStyle = '#c8202c'; g.fill();
    g.beginPath(); g.arc(bx * s - R * 0.35, by * s - R * 0.35, R * 0.3, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  }
  g.restore();
}
// 잎 하나 (오른쪽으로 길게, 가장자리가 톱니)
function leaf(g, L, col) {
  const pts = [];
  const N = 5;
  for (let i = 0; i <= N; i++) { // 위 가장자리: 뾰족 · 오목 번갈아
    const t = i / N, x = L * t, w = Math.sin(Math.PI * t) * L * 0.3;
    pts.push([x, -w * (i % 2 ? 0.72 : 1.08)]);
  }
  for (let i = N - 1; i > 0; i--) {
    const t = i / N, x = L * t, w = Math.sin(Math.PI * t) * L * 0.3;
    pts.push([x, w * (i % 2 ? 0.72 : 1.08)]);
  }
  g.beginPath();
  g.moveTo(0, 0);
  for (const [px, py] of pts) g.lineTo(px, py);
  g.closePath();
  g.fillStyle = col; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = L * 0.025;
  g.beginPath(); g.moveTo(L * 0.05, 0); g.lineTo(L * 0.92, 0); g.stroke(); // 잎맥
}
// 🎀 빨간 리본: 고리 두 개 + 매듭 + 꼬리 두 개 (위 여백 가운데, 사진 위에 살짝 걸침)
function ribbon(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#c8202c';
  g.strokeStyle = '#8f1520'; g.lineWidth = s * 0.05;
  for (const d of [-1, 1]) { // 꼬리
    g.beginPath();
    g.moveTo(0, s * 0.1);
    g.lineTo(d * s * 0.45, s * 0.95);
    g.lineTo(d * s * 0.3, s * 0.85);
    g.lineTo(d * s * 0.22, s * 1.0);
    g.lineTo(d * s * 0.05, s * 0.15);
    g.closePath(); g.fill(); g.stroke();
  }
  for (const d of [-1, 1]) { // 고리
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(d * s * 0.5, -s * 0.55, d * s * 0.95, -s * 0.2, d * s * 0.75, s * 0.2);
    g.bezierCurveTo(d * s * 0.6, s * 0.4, d * s * 0.25, s * 0.15, 0, 0);
    g.closePath(); g.fill(); g.stroke();
  }
  g.beginPath(); g.ellipse(0, s * 0.02, s * 0.16, s * 0.2, 0, 0, Math.PI * 2); // 매듭
  g.fillStyle = '#a81823'; g.fill(); g.stroke();
  g.restore();
}
// ❄️ 여백에 흐린 눈송이 (글·도장 자리는 비움)
function snowflakes(g, W, H, P, B, BB) {
  const rand = rng(1225);
  g.save();
  g.strokeStyle = 'rgba(120,160,200,.45)';
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rand() * W, y = rand() * H, s = P * (0.012 + rand() * 0.02);
    const inPhoto = x > B - s && x < W - B + s && y > B - s && y < B + P + s;
    const inText = y > B + P + BB * 0.12 && y < H - BB * 0.08 && x > B * 0.6 && x < W - B * 0.6;
    if (inPhoto || inText) continue;
    g.lineWidth = s * 0.18;
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + rand();
      g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s);
      g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    }
    g.stroke();
  }
  g.restore();
}
