// ⚔️ 흑백 픽셀 그림판 (docs/dev/sword.md 2장) — 회색 6단계 + 점 섞기, 색은 뜻이 있을 때만(빨강 = 위험, 노랑 = 많이 강화한 검)
//  진하기 l: 0 = 흰색 … 1 = 검정 · d = 1이면 점을 섞어 중간 진하기를 냄 · k = 색(COL)이면 그 색 그대로
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => ((v + 0.5) / 16) * 0.9);
const STEPS = 6;
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); }; // 캔버스 메모리 순서(ABGR)
const GRAY = Array.from({ length: STEPS + 1 }, (_, q) => { const v = Math.round(255 - (q * 229) / STEPS); return (255 << 24) | (v << 16) | (v << 8) | v; });
export const COL = { white: rgb('#ffffff'), gold: rgb('#f9ab00'), pale: rgb('#fde293'), red: rgb('#d93025') };

export class Px {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.resize(canvas.width, canvas.height); }
  resize(w, h) {
    this.w = this.cv.width = w; this.h = this.cv.height = h;
    this.img = this.g.createImageData(w, h);
    this.buf = new Uint32Array(this.img.data.buffer);
    this.bg = null;
  }
  // 바닥 그림은 한 번만 그려 두고 매번 복사
  begin(paintBg) {
    if (!this.bg) { this.buf.fill(GRAY[0]); paintBg(this); this.bg = this.buf.slice(); } else this.buf.set(this.bg);
  }
  end() { this.g.putImageData(this.img, 0, 0); }
  px(x, y, l, d = 0, k = 0) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    let c = k;
    if (!c) { const q = d ? Math.floor(l * STEPS + BAYER[(y & 3) * 4 + (x & 3)]) : Math.round(l * STEPS); c = GRAY[q < 0 ? 0 : q > STEPS ? STEPS : q]; }
    this.buf[y * this.w + x] = c;
  }
  rect(x, y, w, h, l, d = 0, k = 0) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, typeof l === 'function' ? l(i / w, j / h) : l, d, k); }
  box(x, y, w, h, l, d = 0, o = 1) { this.rect(x, y, w, h, o); this.rect(x + 1, y + 1, w - 2, h - 2, l, d); }
  line(x0, y0, x1, y1, l, t = 1, k = 0) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.px(x + a, y + b, l, 0, k); }
  }
  // 테두리 있는 굵은 선(팔·막대)
  limb(x0, y0, x1, y1, r, l, d = 0) { this.stroke(x0, y0, x1, y1, r + 1, 1, 0); this.stroke(x0, y0, x1, y1, r, l, d); }
  stroke(x0, y0, x1, y1, r, l, d) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) this.disc(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, r, l, d); }
  disc(cx, cy, rx, ry, l, d = 0, k = 0) { for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) if ((x * x) / (rx * rx + 0.3) + (y * y) / (ry * ry + 0.3) <= 1) this.px(cx + x, cy + y, l, d, k); }
  ball(cx, cy, r, l, d = 0, o = 1) { this.disc(cx, cy, r, r, o); this.disc(cx, cy, r - 1, r - 1, l, d); }
  poly(pts, l, d = 0, o = 1, k = 0) {
    const ys = pts.map((p) => p[1]);
    if (l != null || k) for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach(([a, b], i) => { const [c, e] = pts[(i + 1) % pts.length]; if ((b <= y && e > y) || (e <= y && b > y)) xs.push(a + ((y - b) * (c - a)) / (e - b)); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.px(x, y, typeof l === 'function' ? l(x, y) : l, d, k);
    }
    if (o != null) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.line(p[0], p[1], q[0], q[1], o); });
  }
  // 글자 그림: ch마다 진하기 (없는 글자 = 안 그림)
  rows(x, y, rows, map, z = 1) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const v = map[r[i]]; if (v == null) continue; for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) this.px(x + i * z + a, y + j * z + b, v); } }); }
  // 흰 테두리를 두른 글자 그림
  sign(x, y, rows, z = 1, k = 0) {
    for (const pass of [1, 0]) rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { const X = x + i * z, Y = y + j * z; if (pass) this.rect(X - 1, Y - 1, z + 2, z + 2, k ? 1 : 0); else this.rect(X, Y, z, z, 1, 0, k); } });
  }
  num(cx, y, s, z, k = 0) { let x = Math.round(cx - ((s.length * 4 - 1) * z) / 2); for (const c of s) { this.sign(x, y, DIGIT[c] || DIGIT['-'], z, k); x += 4 * z; } }
  // 조각 그림(sprite) 찍기: 기준점(ax, ay)을 (x, y)에. a = 기울기, sx·sy = 늘이기, warp(u) = 휘어짐, rim = 노란 빛 테두리(0~1), t = 시각
  blit(s, x, y, { a = 0, sx = 1, sy = 1, warp = null, rim = 0, t = 0, dark = false, halo = false } = {}) {
    const c = Math.cos(a), n = Math.sin(a), R = Math.ceil(Math.hypot(s.w * Math.abs(sx), s.h * Math.abs(sy)) + (warp ? 14 : 0));
    x = Math.round(x); y = Math.round(y);
    const y0 = Math.max(-R, -y), y1 = Math.min(R, this.h - 1 - y), x0 = Math.max(-R, -x), x1 = Math.min(R, this.w - 1 - x);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const u = (i * c + j * n) / sx + s.ax; let v = (-i * n + j * c) / sy + s.ay;
      if (warp) v -= warp(u);
      const U = Math.round(u), V = Math.round(v);
      if (U < 0 || V < 0 || U >= s.w || V >= s.h) continue;
      const p = V * s.w + U, m = s.m[p];
      if (m === 1) { if (dark) this.px(x + i, y + j, 1); else this.px(x + i, y + j, s.l[p], s.d[p], s.k[p]); }
      else if (m >= 2 && rim > 0 && m - 1 <= rim * 3 + 0.01 && (((U * 1.3 + V * 2 - t * 9) % 5) + 5) % 5 < 2.4) this.px(x + i, y + j, 0, 0, COL.gold);
      else if (m === 2 && halo) this.px(x + i, y + j, 0); // 흰 테두리: 뒤 그림과 안 섞이게
    }
  }
}

// 조각 그림 만들기: f(u, v) → null(빈칸) | 진하기 | [진하기, 점섞기, 색]. 바깥 테두리 1칸은 저절로 검정, 그 밖 3칸은 빛 테두리 자리
const PAD = 5;
export function sprite(w, h, ax, ay, f) {
  const W = w + PAD * 2, H = h + PAD * 2, s = { w: W, h: H, ax: ax + PAD, ay: ay + PAD, m: new Uint8Array(W * H), l: new Float32Array(W * H), d: new Uint8Array(W * H), k: new Int32Array(W * H) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = f(x - PAD, y - PAD - ay);
    if (q == null) continue;
    const p = y * W + x; s.m[p] = 1;
    if (Array.isArray(q)) { s.l[p] = q[0]; s.d[p] = q[1] || 0; s.k[p] = q[2] || 0; } else s.l[p] = q;
  }
  const grow = (from, to, l) => { const add = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (!s.m[p] && (from(s.m[p - 1]) || from(s.m[p + 1]) || from(s.m[p - W]) || from(s.m[p + W]))) add.push(p); } add.forEach((p) => { s.m[p] = to; s.l[p] = l; }); };
  grow((m) => m === 1, 1, 1);
  for (let i = 2; i <= 4; i++) grow((m) => m > 0 && m < i, i, 0);
  return s;
}

const DIGIT = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
  '+': ['...', '.#.', '###', '.#.', '...'], '-': ['...', '...', '###', '...', '...'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'],
};
export const WORD = {
  kkang: ['####.####..#.', '...#....#..#.', '...#....#..#.', '...#....#..###', '..#....#...#.', '.#....#....#.', '...........#.', '....#####....', '...#.....#...', '...#.....#...', '....#####....'],
  ppyong: ['.#..#.#..#.', '.#..#.#..#.', '.####.####.', '.#..#.#..#.', '.####.####.', '...........', '...#...#...', '...#...#...', '###########', '...........', '....###....', '...#...#...', '...#...#...', '....###....'],
};
