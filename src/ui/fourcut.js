// 🖼️ 네컷 사진 그리기 (docs/dev/xmas.md 7-3b) — 사진 4장 + 배치 + 프레임 → 2D 캔버스 한 장
// 배치: 'strip' 세로 1×4 · 'grid' 2×2 (사용자 확정 12/10: 둘 다). 칸은 가로 4:3.
// 프레임 아래 = 날짜 + '준비하시고, 스매시!' 로고 (사용자 확정 12/10)
// crops[i] = { cx, cy, z }: 사진에서 칸 가운데로 올 점(0~1)과 확대(1 = 칸을 꽉 채우는 가장 작은 배율). 없으면 가운데·1배.
// 매 프레임 일이 아니라 고를 때·자를 때만 그린다.

const FONT_UI = "'Pretendard Variable', Pretendard, system-ui, sans-serif";
const JUA = `'Jua', ${FONT_UI}`;

export const LAYOUTS = {
  strip: { name: '세로 1×4', cols: 1, rows: 4, cw: 600, ch: 450, pad: 36, gap: 22, bottom: 190 },
  grid: { name: '2×2', cols: 2, rows: 2, cw: 560, ch: 420, pad: 36, gap: 22, bottom: 150 },
};

// 프레임: bg 바탕 · text 글자 · accent '스매시!' · date 날짜 색 · deco 꾸미기 · xmas = 연말에만 고를 수 있음
export const FRAMES = [
  { id: 'white', name: '기본 흰색', bg: '#ffffff', text: '#2b2a33', accent: '#D7262E', date: '#8a8172', line: 'rgba(0,0,0,.10)' },
  { id: 'black', name: '기본 검정', bg: '#151515', text: '#ffffff', accent: '#ff4a4f', date: 'rgba(255,255,255,.6)', line: 'rgba(255,255,255,.12)' },
  { id: 'red', name: '탁구 빨강', bg: '#D7262E', text: '#ffffff', accent: '#ffffff', date: 'rgba(255,255,255,.8)', line: 'rgba(0,0,0,.18)', deco: 'balls' },
  { id: 'blue', name: '탁구 파랑', bg: '#1F4E9C', text: '#ffffff', accent: '#FF8A3D', date: 'rgba(255,255,255,.8)', line: 'rgba(0,0,0,.2)', deco: 'table' },
  { id: 'night', name: '광장 밤하늘', bg: ['#141b3d', '#3a2560'], text: '#ffffff', accent: '#ffd98a', date: 'rgba(255,217,138,.85)', line: 'rgba(255,255,255,.15)', deco: 'stars' },
  { id: 'xmas', name: '🎄 크리스마스', xmas: true, bg: ['#1F4529', '#2b5c37'], text: '#E5D0AC', accent: '#ffffff', date: '#E5D0AC', line: '#E5D0AC', deco: 'xmas' },
];
export const frameOf = (id) => FRAMES.find((f) => f.id === id) || FRAMES[0];

const two = (n) => String(n).padStart(2, '0');
export const dateText = (d = new Date()) => `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`;

// 칸 자리들 + 전체 크기
export function cellRects(layoutId) {
  const L = LAYOUTS[layoutId] || LAYOUTS.strip;
  const W = L.pad * 2 + L.cols * L.cw + (L.cols - 1) * L.gap;
  const H = L.pad + L.rows * L.ch + (L.rows - 1) * L.gap + L.bottom;
  const cells = [];
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) cells.push({ x: L.pad + c * (L.cw + L.gap), y: L.pad + r * (L.ch + L.gap), w: L.cw, h: L.ch });
  return { W, H, cells, L };
}

// 사진 한 칸: 칸을 꽉 채우게(넘치는 쪽은 잘림) + 확대·위치
export function cropSource(img, w, h, crop = {}) {
  const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
  const z = Math.max(1, crop.z || 1);
  const scale = Math.max(w / iw, h / ih) * z;
  const sw = w / scale, sh = h / scale;
  const cx = crop.cx ?? 0.5, cy = crop.cy ?? 0.5;
  const sx = Math.min(iw - sw, Math.max(0, cx * iw - sw / 2));
  const sy = Math.min(ih - sh, Math.max(0, cy * ih - sh / 2));
  return { sx, sy, sw, sh, iw, ih };
}

// imgs: 이미지(또는 캔버스) 4개(빈칸은 null) → 새 캔버스
// into = 미리 보기처럼 같은 캔버스에 다시 그릴 때 (크기는 여기서 맞춤)
export function drawFourCut(imgs, { layout = 'strip', frame = 'white', crops = [], date = dateText(), into = null } = {}) {
  const { W, H, cells, L } = cellRects(layout);
  const F = frameOf(frame);
  const c = into || document.createElement('canvas');
  if (c.width !== W) c.width = W;
  if (c.height !== H) c.height = H;
  const g = c.getContext('2d');

  // 바탕
  if (Array.isArray(F.bg)) { const gr = g.createLinearGradient(0, 0, W * 0.3, H); gr.addColorStop(0, F.bg[0]); gr.addColorStop(1, F.bg[1]); g.fillStyle = gr; }
  else g.fillStyle = F.bg;
  g.fillRect(0, 0, W, H);
  decoBack(g, F, W, H, cells, L, layout);

  // 사진 칸
  cells.forEach((r, i) => {
    const img = imgs[i];
    if (img) {
      const s = cropSource(img, r.w, r.h, crops[i]);
      g.drawImage(img, s.sx, s.sy, s.sw, s.sh, r.x, r.y, r.w, r.h);
    } else {
      g.fillStyle = 'rgba(128,128,128,.25)';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = F.text; g.globalAlpha = 0.6;
      g.font = `700 ${r.h * 0.18}px ${FONT_UI}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), r.x + r.w / 2, r.y + r.h / 2);
      g.globalAlpha = 1; g.textAlign = 'left';
    }
    g.strokeStyle = F.line; g.lineWidth = F.deco === 'xmas' ? 4 : 2;
    g.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  });
  decoFront(g, F, W, H, cells, L);

  // 아래: 로고 + 날짜
  const top = H - L.bottom;
  if (layout === 'strip') {
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = F.text; g.font = `${26}px ${JUA}`;
    g.fillText('준비하시고,', W / 2, top + 58);
    g.fillStyle = F.accent; g.font = `${62}px ${JUA}`;
    g.fillText('스매시!', W / 2, top + 122);
    g.fillStyle = F.date; g.font = `600 ${22}px ${FONT_UI}`;
    g.fillText(F.deco === 'xmas' ? `Merry Christmas · ${date}` : date, W / 2, top + 162);
  } else {
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.fillStyle = F.text; g.font = `${26}px ${JUA}`;
    g.fillText('준비하시고,', L.pad + 4, top + 50);
    g.fillStyle = F.accent; g.font = `${58}px ${JUA}`;
    g.fillText('스매시!', L.pad + 4, top + 112);
    g.textAlign = 'right';
    g.fillStyle = F.date; g.font = `600 ${24}px ${FONT_UI}`;
    if (F.deco === 'xmas') g.fillText('Merry Christmas', W - L.pad - 4, top + 72);
    g.fillText(date, W - L.pad - 4, top + 108);
  }
  g.textAlign = 'left';
  return c;
}

/* ───────── 프레임 꾸미기 ───────── */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const inCells = (cells, x, y, m) => cells.some((r) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m);

// 사진 뒤 (여백에만 보이는 것)
function decoBack(g, F, W, H, cells, L, layout) {
  const rand = rng(1225);
  const inText = (y) => y > H - L.bottom + 8; // 아래 로고·날짜 자리는 비움 (탁구공 점박이만 예외)
  if (F.deco === 'balls') { // 탁구공 점박이
    for (let i = 0; i < 90; i++) {
      const x = rand() * W, y = rand() * H, r = 5 + rand() * 9;
      if (inCells(cells, x, y, r)) continue;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill();
    }
  } else if (F.deco === 'table') { // 탁구대 흰 테두리 선
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 6;
    g.strokeRect(12, 12, W - 24, H - 24);
  } else if (F.deco === 'stars') { // 별 + 초승달
    for (let i = 0; i < 120; i++) {
      const x = rand() * W, y = rand() * H, r = 0.8 + rand() * 2.2;
      if (inCells(cells, x, y, r) || (inText(y) && Math.abs(x - W / 2) > W * 0.25 && layout === 'grid')) continue;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = `rgba(255,240,200,${0.35 + rand() * 0.55})`; g.fill();
    }
    const mx = layout === 'grid' ? W / 2 : W - 56, my = layout === 'grid' ? H - L.bottom / 2 : H - 60; // 2×2는 로고(왼쪽)·날짜(오른쪽) 사이
    g.beginPath(); g.arc(mx, my, 22, 0, Math.PI * 2); g.fillStyle = '#ffe7a8'; g.fill();
    g.beginPath(); g.arc(mx + 10, my - 7, 20, 0, Math.PI * 2);
    g.fillStyle = Array.isArray(F.bg) ? F.bg[1] : F.bg; g.fill();
  } else if (F.deco === 'xmas') { // 흐린 눈송이
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
      const x = rand() * W, y = rand() * H, s = 6 + rand() * 12;
      const a0 = rand();
      if (inCells(cells, x, y, s) || inText(y)) continue;
      g.lineWidth = s * 0.18;
      g.beginPath();
      for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3 + a0; g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
      g.stroke();
    }
  }
}
// 사진 위 (칸 모서리에 걸치는 것)
function decoFront(g, F, W, H, cells, L) {
  if (F.deco !== 'xmas') return;
  const s = L.cw * 0.16;
  holly(g, cells[0].x + 6, cells[0].y + 6, s, -0.6);
  const tr = cells[L.cols - 1];
  holly(g, tr.x + tr.w - 6, tr.y + 6, s, 3.7);
  ribbon(g, W / 2, L.pad * 0.55, L.cw * 0.1);
}
// 🎄 호랑가시나무: 뾰족한 잎 3장 + 빨간 열매 3알. (x, y) = 가지가 모이는 곳, a = 펼치는 방향
function holly(g, x, y, s, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  for (const [ang, len, col] of [[-0.55, 1, '#2f6b3a'], [0.45, 0.95, '#3a7d45'], [1.35, 0.85, '#2a5e33']]) {
    g.save(); g.rotate(ang); leaf(g, s * len, col); g.restore();
  }
  for (const [bx, by] of [[0.02, -0.06], [0.14, 0.05], [-0.1, 0.09]]) {
    const R = s * 0.11;
    g.beginPath(); g.arc(bx * s, by * s, R, 0, Math.PI * 2); g.fillStyle = '#c8202c'; g.fill();
    g.beginPath(); g.arc(bx * s - R * 0.35, by * s - R * 0.35, R * 0.3, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  }
  g.restore();
}
// 잎 하나 (오른쪽으로 길게, 가장자리가 톱니)
function leaf(g, L, col) {
  const pts = [];
  const N = 5;
  for (let i = 0; i <= N; i++) { const t = i / N, w = Math.sin(Math.PI * t) * L * 0.3; pts.push([L * t, -w * (i % 2 ? 0.72 : 1.08)]); }
  for (let i = N - 1; i > 0; i--) { const t = i / N, w = Math.sin(Math.PI * t) * L * 0.3; pts.push([L * t, w * (i % 2 ? 0.72 : 1.08)]); }
  g.beginPath(); g.moveTo(0, 0);
  for (const [px, py] of pts) g.lineTo(px, py);
  g.closePath(); g.fillStyle = col; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = L * 0.025;
  g.beginPath(); g.moveTo(L * 0.05, 0); g.lineTo(L * 0.92, 0); g.stroke(); // 잎맥
}
// 🎀 빨간 리본: 고리 두 개 + 매듭 + 꼬리 두 개
function ribbon(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#c8202c'; g.strokeStyle = '#8f1520'; g.lineWidth = s * 0.05;
  for (const d of [-1, 1]) {
    g.beginPath(); g.moveTo(0, s * 0.1); g.lineTo(d * s * 0.45, s * 0.95); g.lineTo(d * s * 0.3, s * 0.85); g.lineTo(d * s * 0.22, s * 1.0); g.lineTo(d * s * 0.05, s * 0.15);
    g.closePath(); g.fill(); g.stroke();
  }
  for (const d of [-1, 1]) {
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(d * s * 0.5, -s * 0.55, d * s * 0.95, -s * 0.2, d * s * 0.75, s * 0.2);
    g.bezierCurveTo(d * s * 0.6, s * 0.4, d * s * 0.25, s * 0.15, 0, 0);
    g.closePath(); g.fill(); g.stroke();
  }
  g.beginPath(); g.ellipse(0, s * 0.02, s * 0.16, s * 0.2, 0, 0, Math.PI * 2);
  g.fillStyle = '#a81823'; g.fill(); g.stroke();
  g.restore();
}
