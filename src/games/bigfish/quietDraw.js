// 🌙 대어잡이 화면(캔버스)을 '조용한 모양'으로 그리는 도우미 (docs/dev/design.md 0장·4-6장, PC만)
//  상자 없이 글자 + 그림자 · 이모지 없음 · 판정·외침 = 꽉 찬 색 + 아래로 단단한 그림자(빛 번짐 없음) · 큰 제목만 고운바탕
import { SERIF } from '../fishing/ring.js';

export const Q = { ink: '#efe0c2', sub: '#eadfca', gold: '#ffd48a', dim: '#c9bda9', dark: '#24182e', red: '#ff8a7a' };
export const qS = (W, H) => Math.max(0.68, Math.min(1.25, W / 1600, H / 900)); // 1600×900에서 잰 크기 × 이 값 (quietHud.js와 같음)
const PIC = /(?![★◀▶])\p{Extended_Pictographic}\uFE0F?\s*/gu;
export const plain = (t) => String(t).replace(PIC, '').replace(/ {2,}/g, ' ').trim();
export const PRE = (w, px) => `${w} ${px}px 'Pretendard Variable', system-ui, sans-serif`;
// 예전 노랑·하양은 크림·금색으로 (원 색과 짝인 파랑·초록·빨강·보라 글자는 뜻이 있어서 그대로)
const COL = { '#ffd23a': Q.gold, '#ffe875': Q.gold, '#ffb02e': Q.gold, '#ffd23f': Q.gold, '#fff': '#fff3dc', '#ffffff': '#fff3dc', '#8fe0ff': Q.ink, '#fff4c2': Q.ink };

// 그림자 글자: 그림자 번짐은 매 프레임 그리면 무거워서 한 번 그린 그림을 다시 씀
const CACHE = new Map();
export function soft(g, t, x, y, font, col = Q.ink, align = 'center') {
  t = plain(t); if (!t) return;
  const k = Math.min(3, Math.max(1, Math.round(g.getTransform().a * 4) / 4)), key = `${t}|${font}|${col}|${k}|${document.fonts?.status}`;
  let s = CACHE.get(key);
  if (!s) {
    if (CACHE.size > 90) CACHE.clear();
    const c = document.createElement('canvas'), q = c.getContext('2d'), P = 18; q.font = font;
    const px = +/(\d+(?:\.\d+)?)px/.exec(font)[1], w = Math.ceil(q.measureText(t).width);
    c.width = (w + P * 2) * k; c.height = (px * 1.6 + P * 2) * k; q.scale(k, k);
    q.font = font; q.textBaseline = 'middle'; q.fillStyle = col; q.shadowColor = 'rgba(18,14,32,.9)'; q.shadowBlur = 9 * k; q.shadowOffsetY = k;
    q.lineJoin = 'round'; q.lineWidth = Math.max(2, px * 0.13); q.strokeStyle = 'rgba(24,18,38,.72)'; q.strokeText(t, P, P + px * 0.8); // 하얀 배 위에서도 읽히게 얇은 어두운 테
    q.shadowColor = 'transparent'; q.fillText(t, P, P + px * 0.8);
    s = { c, w, W: w + P * 2, H: px * 1.6 + P * 2, P }; CACHE.set(key, s);
  }
  g.drawImage(s.c, x - s.P - (align === 'center' ? s.w / 2 : align === 'right' ? s.w : 0), y - s.H / 2, s.W, s.H);
}

// 외침·판정 글자: 색 + 단단한 그림자. serif = 고운바탕(막 제목 같은 큰 순간)
export function word(g, t, x, y, px, col, serif = false) {
  t = plain(t); if (!t) return;
  g.font = serif ? SERIF(px) : PRE(800, Math.round(px * 0.94)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const d = Math.max(1.5, px * 0.055);
  g.lineWidth = Math.max(2.5, px * 0.085); g.strokeStyle = g.fillStyle = Q.dark;
  g.strokeText(t, x, y); g.strokeText(t, x, y + d); g.fillText(t, x, y + d);
  g.fillStyle = COL[col] || col; g.fillText(t, x, y);
}

export function bar(g, x, y, w, h, k, col) { // 얇은 막대: 어두운 테 + 옅은 바닥 + 채운 만큼
  g.fillStyle = 'rgba(24,16,34,.62)'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = 'rgba(239,224,194,.3)'; g.fillRect(x, y, w, h);
  g.fillStyle = col; g.fillRect(x, y, w * k, h);
}

// 아래쪽 설명 띠: 테두리·둥근 알약 없이 양옆으로 스러지는 어둠 + 앞에 그 원 색깔 고리
export function hintBand(g, txt, px, W, dots) {
  const t = plain(txt); let ring = null; for (const [e, c] of dots) if (txt.startsWith(e)) ring = c;
  g.font = PRE(600, px); const rw = ring ? px * 1.35 : 0, tw = g.measureText(t).width + rw, h = px * 1.95, bw = Math.min(W, tw + px * 9);
  const lg = g.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  for (const [k, a] of [[0, 0], [0.2, 0.84], [0.8, 0.84], [1, 0]]) lg.addColorStop(k, `rgba(30,24,45,${a})`);
  g.fillStyle = lg; g.fillRect(-bw / 2, -h / 2, bw, h);
  if (ring) { g.lineWidth = px * 0.16; g.strokeStyle = ring; g.beginPath(); g.arc(-tw / 2 + px * 0.45, 0, px * 0.38, 0, 7); g.stroke(); }
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = Q.ink; g.fillText(t, -tw / 2 + rw, 1);
}

// 📱 폭을 넘는 글은 그만큼만 작게 (긴 막 제목·외침)
export const fitPx = (g, t, font, px, w) => { g.font = font(px); const tw = g.measureText(plain(t)).width; return tw > w ? Math.floor(px * w / tw * 10) / 10 : px; };
// 📱 설명 띠: 화면 폭 가득, 길면 두 줄로 (글자를 줄이지 않음)
export function hintBandM(g, txt, px, W, dots) {
  const t = plain(txt).replace(/\s+([.,!?])/g, '$1'); let ring = null; for (const [e, c] of dots) if (txt.startsWith(e)) ring = c;
  g.font = PRE(600, px); const rw = ring ? px * 1.35 : 0, max = W - 32 - rw, ws = t.split(' '), wd = (a) => g.measureText(a).width; let lines = [t];
  if (wd(t) > max) { let best = null; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), m = Math.max(wd(a), wd(b)) - (/[—→!)·]$/.test(a) ? px * 2 : 0); if (!best || m < best.m) best = { m, l: [a, b] }; } if (best) lines = best.l; }
  const lh = px * 1.45, h = lh * lines.length + px * 0.9, bw = Math.min(W, Math.max(...lines.map(wd)) + rw + px * 7), k = Math.min(1, max / Math.max(...lines.map(wd)));
  const lg = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); for (const [p, a] of [[0, 0], [0.12, 0.84], [0.88, 0.84], [1, 0]]) lg.addColorStop(p, `rgba(30,24,45,${a})`);
  g.fillStyle = lg; g.fillRect(-bw / 2, -h / 2, bw, h); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * lh, tw = wd(l), r = i ? 0 : rw; if (r) { g.lineWidth = px * 0.16; g.strokeStyle = ring; g.beginPath(); g.arc(-(tw + r) / 2 + px * 0.45, y, px * 0.38, 0, 7); g.stroke(); } g.fillStyle = Q.ink; g.fillText(l, r / 2, y + 1); });
}

export function fishMark(g, x, y, s, col) { // 물고기 그림자 하나 (오른쪽 = 수면으로 감)
  g.save(); g.translate(x, y); g.scale(-s, s); g.fillStyle = col; g.strokeStyle = 'rgba(30,20,40,.85)'; g.lineWidth = 3; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-13, 0); g.bezierCurveTo(-7, -9, 4, -8, 8, -1.5); g.lineTo(15, -7); g.lineTo(13, 0); g.lineTo(15, 7); g.lineTo(8, 1.5); g.bezierCurveTo(4, 8, -7, 9, -13, 0); g.closePath(); g.stroke(); g.fill(); g.restore();
}

// 분할선: 얇은 짙은 줄 + 내 칸 양옆만 크림 한 줄, 내 칸 바닥에 금색 줄 (주황 테두리·모서리 괄호 대신)
export function splitLines(g, W, H, rects, me, alpha, prog, showMe) {
  if (alpha <= 0.01 || prog <= 0.01) return;
  const r = rects[me], port = rects[0].portrait;
  g.save(); g.globalAlpha = alpha;
  const line = (x, y, w, h) => { g.fillStyle = 'rgba(30,24,45,.92)'; g.fillRect(x, y, w, h); };
  if (!port) for (const x of [rects[1].x, rects[2].x]) line(Math.round(x) - 2, H * (1 - prog) / 2, 5, H * prog);
  else { const s = Math.max(...rects.filter((q) => q.top).map((q) => q.x)); line(s - 2, 0, 5, r.y * prog); line(W * (1 - prog) / 2, r.y - 2, W * prog, 5); }
  if (showMe) {
    g.fillStyle = Q.ink;
    if (!port) for (const x of [r.x + 3, r.x + r.w - 4]) g.fillRect(x, H * (1 - prog) / 2, 2, H * prog);
    g.fillStyle = Q.gold; const w = r.w * prog; g.fillRect(r.x + (r.w - w) / 2 + 3, r.y + r.h - 5, w - 6, 5);
  }
  g.restore();
}
