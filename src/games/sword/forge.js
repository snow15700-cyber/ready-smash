// ⚔️ 강화 작업대 장면 (docs/dev/sword.md 3장) — 김제빵이 망치 3번 → 멈춤 → 성공(노란 테두리) / 실패('깡!') / '뿅!' 하고 웃긴 검
//  - 그림은 '지금 몇 초째인지'만으로 정해짐(움직임 상태를 쌓지 않음) → 느린 PC에서도 길이가 같고, 점검 때 아무 순간이나 그려 볼 수 있음
//  - 소리·화면 번쩍임 없음(memo.md 1장). 쉴 때는 1초 8번, 움직일 때만 30번 그림 · 안 보이면 멈춤
import { Px, COL, WORD } from './px.js';
import { blade, half } from './blades.js';

export const ZOOM = 2; // 픽셀 1개 = 화면 2칸
const clamp = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - clamp(t)) ** 3;
const hash = (i, k = 0) => { const s = Math.sin(i * 91.7 + k * 47.3) * 9341.7; return s - Math.floor(s); };

// 망치질 시간표(초): 낮은 단계는 빨리, 높은 단계일수록 마지막 멈춤이 길다
const HIT = [0.3, 0.62, 1.12]; // 망치가 닿는 순간 세 번
const HOLD = [0, 0.12, 0.12, 0.25, 0.35, 0.45, 0.8, 1.0, 1.25, 1.5, 2.0]; // 셋째 망치질 뒤 멈춤 ([도전하는 단계])
const RESULT = { ok: 1.25, fail: 0.95, funny: 1.9 };
const SELL = 1.05;

export function createForge(canvas) {
  const g = new Px(canvas);
  let cx = 60, H = 116, base = 0; // 가운데 줄 · 높이 · 세로 밀림
  let sword = { lv: 0, funny: null };
  let act = null; // { type:'forge'|'sell', t, to, kind, hold, end, done }
  let clock = 0, last = 0, raf = 0, off = false, bornAt = -9;

  const redraw = () => { g.bg = null; draw(); };
  function resize(cssW, cssH) {
    const w = Math.max(90, Math.floor(cssW / ZOOM)), h = Math.max(96, Math.floor(cssH / ZOOM));
    if (w === g.w && h === H) return;
    H = h; cx = w >> 1; base = H > 116 ? Math.round((H - 116) * 0.65) : H - 116 + Math.max(0, Math.min(12, 108 - H)); // 낮은 칸이면 책상 다리 쪽을 자르고 모자는 남김
    canvas.style.width = w * ZOOM + 'px'; canvas.style.height = h * ZOOM + 'px';
    g.resize(w, h); redraw();
  }

  // ── 방(한 번만 그림): 교실 벽·칠판 게시판·시계·캐비닛·정수기 ──
  function room(p) {
    const f = base + 82; // 벽과 바닥이 만나는 줄
    p.rect(0, 0, p.w, f, (u, v) => 0.08 + 0.1 * v, 1);
    p.rect(0, f - 5, p.w, 4, 0.3); p.line(0, f - 6, p.w, f - 6, 0.5); p.line(0, f - 1, p.w, f - 1, 0.8);
    p.rect(0, f, p.w, H - f, (u, v) => 0.1 - 0.06 * v, 1);
    for (let y = f + 3, s = 5; y < H; y += s, s += 2) p.line(0, y, p.w, y, 0.2);
    for (let k = -24; k <= 24; k++) p.line(cx + k * 14, f, cx + k * 23, H, 0.2);
    const y = base + 10;
    p.ball(cx - 42, y + 10, 8.5, 0); p.line(cx - 42, y + 10, cx - 42, y + 5, 1); p.line(cx - 42, y + 10, cx - 38, y + 12, 1); // 시계
    p.box(cx + 31, y - 1, 25, 29, 0.28, 1); p.box(cx + 34, y + 2, 10, 13, 0, 0, 0.6); p.box(cx + 46, y + 3, 8, 9, 0.12, 0, 0.6); p.box(cx + 36, y + 18, 17, 7, 0, 0, 0.6); // 게시판
    for (let i = 0; i < 3; i++) p.line(cx + 36, y + 5 + i * 3, cx + 41 - (i % 2) * 2, y + 5 + i * 3, 0.55);
    p.line(cx + 38, y + 21, cx + 50, y + 21, 0.55);
    const c = cx + 74; // 캐비닛 + 상자
    p.box(c, f - 44, 32, 46, 0.32, 1); for (let i = 0; i < 3; i++) { p.box(c + 3, f - 40 + i * 13, 26, 11, 0.2, 1); p.line(c + 12, f - 35 + i * 13, c + 20, f - 35 + i * 13, 1); }
    p.box(c + 4, f - 52, 13, 9, 0.5, 1); p.box(c + 18, f - 56, 11, 13, 0.12, 1);
    p.box(c + 42, f - 28, 17, 31, 0.12, 1); p.box(c + 43, f - 46, 15, 18, (u, v) => 0.12 + 0.3 * v, 1); p.line(c + 46, f - 42, c + 46, f - 32, 0); // 정수기
    p.px(c + 47, f - 20, 1); p.px(c + 53, f - 20, 1); p.line(c + 47, f - 15, c + 53, f - 15, 1);
    const b = cx - 132; // 칠판
    p.box(b, base + 8, 66, 42, 0.75, 1); p.rect(b + 2, base + 10, 62, 1, 0.5); p.box(b - 2, base + 50, 70, 4, 0.2); p.rect(b + 8, base + 49, 7, 2, 0); p.rect(b + 40, base + 48, 9, 3, 0.4);
    for (let i = 0; i < 3; i++) p.line(b + 8, base + 18 + i * 8, b + 44 - i * 9, base + 18 + i * 8, 0.1);
    p.disc(b + 53, base + 34, 6, 6, 0.1); p.disc(b + 53, base + 34, 5, 5, 0.75, 1);
    // 그림자 + 교실 책상
    p.disc(cx, base + 111, 52, 4, 0.42, 1);
    for (const x of [cx - 41, cx + 36]) { p.rect(x, base + 96, 6, 15, 1); p.rect(x + 1, base + 96, 3, 14, 0.45, 1); }
    p.rect(cx - 35, base + 102, 71, 2, 0.8);
  }
  function bench(p) { // 책상 윗판 + 모루 (김제빵 앞에 그려짐)
    const y = base;
    p.box(cx - 47, y + 91, 95, 6, 0.18, 1); p.line(cx - 46, y + 92, cx + 46, y + 92, 0);
    p.poly([[cx - 20, y + 91], [cx - 15, y + 85], [cx + 15, y + 85], [cx + 20, y + 91]], 0.85, 0);
    p.rect(cx - 12, y + 80, 25, 6, 1); p.rect(cx - 11, y + 80, 23, 6, 0.7);
    p.poly([[cx - 40, y + 75], [cx - 24, y + 73], [cx + 28, y + 73], [cx + 31, y + 80], [cx - 22, y + 82], [cx - 30, y + 79]], 0.72, 0);
    p.line(cx - 24, y + 74, cx + 27, y + 74, 0.35); p.line(cx - 34, y + 75, cx - 25, y + 74, 0.2);
  }

  // ── 김제빵: 요리사 모자·앞치마. face: idle | hit | wait | win | oops ──
  function smith(face, bob) {
    const y = base + bob, x = cx - 1;
    // 몸
    g.poly([[x - 21, y + 76], [x - 19, y + 58], [x - 12, y + 52], [x + 12, y + 52], [x + 19, y + 58], [x + 21, y + 76]], 0.04, 0);
    g.box(x - 11, y + 56, 22, 22, 0); g.line(x - 11, y + 56, x - 14, y + 53, 1); g.line(x + 10, y + 56, x + 13, y + 53, 1); g.rect(x - 5, y + 65, 10, 6, 0.15); g.line(x - 5, y + 65, x + 4, y + 65, 0.7);
    // 왼팔: 검 손잡이 쪽을 누르고 있음 (이겼을 땐 만세)
    if (face === 'win') { g.limb(x - 18, y + 60, x - 27, y + 41, 3, 0.12, 1); g.ball(x - 28, y + 37, 4.2, 0); }
    // 얼굴
    g.rect(x - 13, y + 30, 26, 22, 1); g.rect(x - 15, y + 33, 30, 16, 1); g.rect(x - 14, y + 32, 28, 18, 1);
    g.rect(x - 12, y + 31, 24, 20, 0); g.rect(x - 13, y + 33, 26, 16, 0); g.rect(x - 14, y + 34, 28, 14, 0);
    g.disc(x - 9, y + 45, 2.6, 1.6, 0.3, 1); g.disc(x + 8, y + 45, 2.6, 1.6, 0.3, 1);
    g.rect(x - 14, y + 34, 2, 6, 0.8); g.rect(x + 12, y + 34, 2, 6, 0.8);
    const eye = (ex) => {
      if (face === 'hit') { const s = ex < x ? 1 : -1; for (let i = 0; i < 3; i++) { g.px(ex - s + i * s, y + 39 + i, 1); g.px(ex - s + i * s, y + 43 - i, 1); } }
      else if (face === 'wait') { g.line(ex - 2, y + 41, ex + 2, y + 41, 1); g.px(ex - 2, y + 42, 1); g.px(ex + 2, y + 42, 1); }
      else if (face === 'win') { g.line(ex - 2, y + 42, ex, y + 39, 1); g.line(ex, y + 39, ex + 2, y + 42, 1); }
      else if (face === 'oops') { g.ball(ex, y + 40, 4, 0); g.rect(ex, y + 40, 1, 1, 1); }
      else if (clock % 3.1 < 0.14) g.line(ex - 1, y + 41, ex + 1, y + 41, 1);
      else { g.rect(ex - 1, y + 38, 3, 5, 1); g.px(ex - 1, y + 38, 0); }
    };
    eye(x - 7); eye(x + 6);
    if (face === 'win') { g.disc(x - 0.5, y + 46, 4, 2.6, 1); g.rect(x - 2, y + 47, 4, 1, 0.5); }
    else if (face === 'oops') { g.disc(x - 0.5, y + 47, 2, 2.6, 1); }
    else if (face === 'wait') { for (let i = -3; i <= 3; i++) g.px(x + i, y + 46 + (i & 1), 1); }
    else if (face === 'hit') g.line(x - 2, y + 46, x + 2, y + 46, 1);
    else { g.line(x - 2, y + 46, x + 1, y + 46, 1); g.px(x - 3, y + 45, 1); g.px(x + 2, y + 45, 1); }
    // 모자
    const hy = y + (face === 'oops' ? -5 : 0);
    [[-9, 21, 7], [9, 21, 7], [0, 17, 9]].forEach(([a, b, r]) => g.disc(x + a, hy + b, r, r, 1));
    [[-9, 21, 6], [9, 21, 6], [0, 17, 8]].forEach(([a, b, r]) => g.disc(x + a, hy + b, r, r, 0));
    g.rect(x - 8, hy + 20, 16, 7, 0); g.disc(x + 9, hy + 23, 4, 3, 0.18, 1); g.line(x - 4, hy + 18, x - 4, hy + 24, 0.3); g.line(x + 4, hy + 17, x + 4, hy + 24, 0.3);
    g.box(x - 13, hy + 26, 26, 6, 0.08, 1);
    if (face === 'wait' || face === 'oops') { const s = (clock * 1.4) % 1; g.disc(x + 18, y + 34 + s * 8, 1.6, 2.4, 1); g.disc(x + 18, y + 34 + s * 8, 0.7, 1.4, 0); } // 식은땀
  }
  // 망치 든 오른팔: k = 0(들어 올림) ~ 1(내리침), lift = 마지막에 더 높이
  function hammer(k, topY, bob, lift = 0, win = false) {
    const sx = cx + 17, sy = base + 60 + bob;
    let hx, hy, a;
    if (win) { hx = cx + 28; hy = base + 38 + bob; a = -1.2; }
    else { hx = mix(cx + 27, cx + 33, k); hy = mix(base + 36 - lift + bob, topY - 5, k); a = mix(-0.75 - lift * 0.03, -Math.PI, k); }
    g.limb(sx, sy, hx, hy, 3, 0.12, 1);
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [hx + u * c - v * s, hy + u * s + v * c];
    const [e0, e1] = at(-4, 0), [f0, f1] = at(17, 0);
    g.limb(e0, e1, f0, f1, 1.2, 0.35);
    g.poly([at(15, -8), at(26, -8), at(26, 8), at(15, 8)], 0.62, 1); g.poly([at(16, -7), at(18, -7), at(18, 7), at(16, 7)], 0.25, 0, null);
    g.ball(hx, hy, 3.8, 0);
  }

  // ── 효과 ──
  function sparks(x, y, t, n, pow, gold) { // 불꽃 조각: t초 전에 튐
    if (t < 0 || t > 0.55) return;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.08 + 0.84 * hash(i, n)), v = pow * (0.5 + hash(i, 7)), px = x + Math.cos(a) * v * t, py = y + Math.sin(a) * v * t + 150 * t * t, z = t < 0.3 ? 2 : 1;
      g.rect(px - 1, py - 1, z + 2, z + 2, 1); g.rect(px, py, z, z, 0, 0, gold && i % 2 ? COL.gold : 0);
    }
  }
  function star(x, y, r, n, rot = 0, k = 0) { const pts = []; for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r * 0.5 : r; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } g.poly(pts, 0, 0, 1, k); }
  function word(x, y, rows, z, r) { // 뾰족한 말풍선 안의 '깡!' · '뿅!'
    star(x, y, r, 11, 0.15); g.disc(x, y, r * 0.66, r * 0.6, 0);
    g.sign(Math.round(x - (rows[0].length * z) / 2), Math.round(y - (rows.length * z) / 2), rows, z);
  }
  function puff(x, y, t, n, size, spread) { // 연기: t = 0~1
    if (t <= 0 || t >= 1) return;
    const list = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + hash(i) * 0.6, d = spread * ease(t) * (0.55 + 0.6 * hash(i, 3)); return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62 - t * 8, size * (0.6 + 0.5 * hash(i, 5)) * (1 - t * t)]; });
    for (const o of [1, 0]) list.forEach(([a, b, r]) => r > 0.8 && g.disc(a, b, r + o, r + o, o ? 1 : 0));
    list.forEach(([a, b, r]) => r > 2.5 && g.disc(a + r * 0.25, b + r * 0.35, r * 0.55, r * 0.45, 0.14, 1));
  }
  // 웃긴 검마다 다른 몸짓 · t = 나타난 뒤 지난 초
  function gag(f, t) {
    const early = Math.max(0, 1 - t / 2.4), beat = clock % 3.4;
    if (f === 'leek') return { warp: (u) => (Math.max(0, u - 40) / 50) ** 2 * (4 + Math.sin(clock * 3 + u * 0.06) * (2.5 + early * 5)) };
    if (f === 'fish') { const flap = t < 2.2 || beat < 0.7; const s = flap ? Math.sin(clock * 26) : 0; return { warp: (u) => ((u - 45) / 45) ** 2 * s * 6, dy: flap ? -Math.abs(Math.sin(clock * 13)) * 5 : 0 }; }
    if (f === 'toy') { const q = t < 1.6 ? Math.abs(Math.sin(t * 9)) * early : beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI) : 0; return { sy: 1 - q * 0.34, sx: 1 + q * 0.08 }; }
    if (f === 'ruler') { const amp = t < 2.4 ? 9 * early : beat < 0.9 ? 6 * (1 - beat / 0.9) : 0; return { warp: (u) => (Math.max(0, u - 30) / 72) ** 2 * Math.sin(clock * 42) * amp }; }
    if (f === 'brolly') { const c = t < 0.5 ? 0 : t < 1.7 ? ease((t - 0.5) * 5) : beat > 2.5 ? ease((beat - 2.5) * 6) * ease((3.4 - beat) * 5) : 0; return { open: c, dy: -c * 12 }; }
    return {}; // 바게트는 김제빵이 좋아함(smith 표정)
  }

  function draw() {
    g.begin(room);
    const a = act, ty = a?.type;
    let { lv, funny } = sword, face = 'idle', bob = Math.sin(clock * 2.4) > 0.3 ? 1 : 0;
    let k = -1, lift = 0, win = false;
    let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, rim = !funny && lv >= 7 ? (lv - 6) / 4 : 0, hide = false, dark = false, shake = 0;
    const post = []; // 검 위에 그릴 것
    const SY = base + 71; // 검이 놓인 가운데 줄 아래쪽
    const top = (l, f) => SY - half(l, f) * 0.5;

    if (ty === 'forge') {
      const t = a.t, th = HIT[2] + a.hold, end = t - th;
      bob = 0;
      if (end < 0) {
        const i = t < HIT[0] ? 0 : t < HIT[1] ? 1 : 2, from = i ? HIT[i - 1] : 0, at = HIT[i], hold = t >= at;
        const since = t - from, up = at - 0.09;
        if (hold) k = 1; // 마지막 망치질 뒤 멈춤
        else if (t >= up) k = ((t - up) / 0.09) ** 2;
        else if (i && since < 0.07) k = 1; // 닿은 순간 잠깐 멈춤
        else k = i ? 1 - ease((since - 0.07) / (up - from - 0.13)) : 0;
        lift = i === 2 && !hold ? 7 * ease(since / 0.3) : 0;
        face = hold ? 'wait' : 'hit';
        const imp = HIT.filter((h) => t >= h).pop();
        if (imp != null) {
          const s = t - imp, big = imp === HIT[2];
          shake = s < 0.1 ? (big ? 2 : 1) * (Math.floor(s * 40) % 2 ? 1 : -1) : 0;
          sy = s < 0.08 ? 0.72 : 1; dy = s < 0.08 ? 2 : 0;
          post.push(() => { const y = top(lv, funny) - 1; if (s < 0.09) star(cx + 12, y, big ? 15 : 10, 8, 0.2); sparks(cx + 12, y, s, big ? 14 : 7, big ? 115 : 80, lv >= 6); });
        }
        if (hold) { // 두근두근: 검이 점점 세게 떨림
          const h = (t - at) / a.hold;
          if (a.hold > 0.3) { dx = Math.round(Math.sin(t * 70) * (0.5 + h * 1.3)); k = 1 - ease((t - at - 0.1) / 0.25) * 0.55; post.push(() => { for (let i = 0; i < 3; i++) { const p = (t * 1.6 + i / 3) % 1; if (t - at > 0.15) puffDot(cx - 26 + i * 24, base + 58 - p * 18, 2.6 * (1 - p)); } }); }
        }
      } else if (a.kind === 'ok') {
        ({ lv, funny } = a.to); face = 'win'; win = true; bob = -Math.round(Math.abs(Math.sin(end * 9)) * 3 * Math.max(0, 1 - end));
        const p = clamp(end / 0.34); dy = -Math.round(Math.sin(p * Math.PI) * 13); sy = p < 0.25 ? 0.4 + p * 3 : 1; sx = p < 0.25 ? 1.12 : 1; dark = end < 0.06;
        rim = Math.max(rim, end < 1 ? 1 : 0.34);
        if (end >= 0.34 && end < 0.42) sy = 0.8;
        post.unshift(() => { if (end < 0.5) for (let i = 0; i < 16; i++) { const q = (i / 16) * Math.PI * 2 + 0.1, r0 = 20 + end * 110, r1 = r0 + 16 * (1 - end * 2); g.line(cx + Math.cos(q) * r0 * 1.2, SY - 6 + Math.sin(q) * r0 * 0.7, cx + Math.cos(q) * r1 * 1.2, SY - 6 + Math.sin(q) * r1 * 0.7, i % 2 ? 1 : 0.4, 1, i % 2 && lv >= 7 ? COL.gold : 0); } });
        post.push(() => { if (lv >= 6) for (let i = 0; i < 6 + lv * 2; i++) { const q = hash(i, 2) * 2 - 1, v = 40 + hash(i, 4) * 60, y = SY - 10 - v * end + 95 * end * end; if (end < 1.2) g.rect(cx + q * (12 + 60 * end), y, 2, 2 + (i % 2), 0.9, 0, lv >= 7 && i % 3 ? (i % 3 === 1 ? COL.gold : COL.pale) : 0); }
          const z = end < 0.08 ? 2 : 3, up = ease(end / 0.25) * 6; g.num(cx + (g.w > 150 ? 48 : 0), base + (g.w > 150 ? 34 : 12) - up, `+${lv}!`, z, lv >= 7 ? COL.gold : COL.white); });
      } else if (a.kind === 'fail') {
        ({ lv, funny } = a.to); face = 'oops'; k = Math.max(0, 1 - ease(end / 0.2)); lift = 3;
        const p = clamp(end / 0.4), q = clamp((end - 0.4) / 0.2); dy = -Math.round(Math.sin(p * Math.PI) * 12 + Math.sin(q * Math.PI) * 3); rot = Math.sin(p * Math.PI * 2) * 0.22; shake = end < 0.08 ? 1 : 0;
        post.push(() => { puff(cx, SY - 6, end / 0.8, 6, 5, 24); if (end < 0.85) word(cx + (g.w > 150 ? 52 : 37), Math.max(29, base + 24) - Math.round(ease(end * 5) * 4), WORD.kkang, 2, 25); });
      } else { // 🥬 뿅!
        ({ lv, funny } = a.to); rim = 0; const p = end;
        face = funny === 'bread' && p > 0.75 ? 'win' : p < 0.12 ? 'wait' : 'oops'; k = Math.max(0, 0.45 - ease(p / 0.2)); lift = 3;
        hide = p < 0.3; const q = clamp((p - 0.3) / 0.3); dy = -Math.round(Math.sin(q * Math.PI) * 16); if (p >= 0.3 && p < 0.42) { sx = 0.7; sy = 1.25; }
        post.push(() => { puff(cx, SY - 6, p < 0.36 ? (p / 0.36) * 0.34 : 0.34 + (p - 0.36) * 1.15, 13, 17, 36);
          if (p < 1.45) word(cx + (g.w > 150 ? 54 : 34), Math.max(29, base + 28) - Math.round(ease(p * 4) * 4) + (p < 0.4 ? Math.round(Math.sin(p * 60) * 2) : 0), WORD.ppyong, p < 0.08 ? 1 : 2, p < 0.08 ? 14 : 25); });
      }
    } else if (ty === 'sell') {
      const t = a.t;
      face = 'win'; k = 0;
      if (t < 0.45) { const p = t / 0.45; dx = Math.round(p * p * (g.w / 2 + 60)); dy = -Math.round(Math.sin(p * 2.4) * 34); rot = p * 5; }
      else { ({ lv, funny } = a.to); rim = 0; const p = clamp((t - 0.45) / 0.3); dy = -Math.round((1 - p * p) * 70); if (p >= 1 && t < 0.82) sy = 0.75; }
      post.push(() => { for (let i = 0; i < Math.min(26, 5 + a.from * 2); i++) { const s = t - 0.12 - hash(i) * 0.3; if (s < 0) continue; const x = cx + (hash(i, 8) * 2 - 1) * (14 + 70 * s), y = base + 30 - (50 + 40 * hash(i, 9)) * s + 190 * s * s; if (y < H) { g.disc(x, y, 3, 3, 1); g.disc(x, y, 2, 2, 0.12); g.px(x, y, 0.8); } }
        g.num(cx, base + 8 - Math.round(ease(t * 3) * 3), `+${a.gain.toLocaleString('en-US')}`, a.gain >= 100000 && g.w < 130 ? 2 : 3, COL.white); });
    }

    const since = clock - bornAt;
    let open = 0, warp = null;
    if (funny && !hide && (!a || a.kind === 'funny')) { const q = gag(funny, a ? Math.max(0, a.t - HIT[2] - a.hold - 0.6) : since); warp = q.warp; dy += Math.round(q.dy || 0); sx *= q.sx || 1; sy *= q.sy || 1; open = q.open || 0; if (!a && funny === 'bread' && clock % 5 < 1.4) face = 'win'; }
    if (!a && face === 'win') win = false;

    smith(face, bob);
    const back = !win && ty === 'forge' && a.t > HIT[2] + a.hold + 0.16; // 결과가 나온 뒤엔 팔이 검 뒤로
    if (win) hammer(0, 0, bob, 0, true); else if (back) hammer(k, top(lv, funny), bob, lift);
    bench(g);
    const s = blade(lv, funny, open), h = half(lv, funny);
    if (!hide) g.blit(s, cx + dx, SY - Math.round(h * 0.5) + dy + 2, { a: rot, sx, sy, warp, rim, t: clock, dark, halo: true });
    if (!a || (ty === 'forge' && a.t < HIT[2] + a.hold)) g.ball(cx - 26 + dx, SY - Math.round(h * 0.5) - 3 + dy, 3.8, 0); // 왼손으로 손잡이 쪽을 누름
    if (!win && !back) hammer(k < 0 ? 0 : k, top(sword.lv, sword.funny), bob, lift);
    // 많이 강화한 검: 반짝이
    if (!hide && !funny && lv >= 7 && ty !== 'sell') for (let i = 0; i < lv - 5; i++) { const p = (clock * 0.7 + i * 0.37) % 1, x = cx - 40 + ((i * 37 + Math.floor(clock * 0.7 + i * 0.37) * 53) % 84), y = SY - 6 + dy - ((i * 23) % 16) + 4; const r = p < 0.5 ? p * 6 : (1 - p) * 6; g.line(x - r, y, x + r, y, 0, 1, COL.gold); g.line(x, y - r, x, y + r, 0, 1, COL.gold); }
    post.forEach((f) => f());
    eraser(a);
    if (shake) { g.buf.copyWithin(shake > 0 ? shake : 0, shake > 0 ? 0 : -shake); }
    g.end();
  }
  function puffDot(x, y, r) { if (r > 0.7) { g.disc(x, y, r + 1, r + 1, 1); g.disc(x, y, r, r, 0); } }
  // 구경하는 지우개(사냥터 1의 작은 몬스터): 망치질마다 움찔, 실패하면 데굴데굴 웃음
  const ER = ['..##########.', '.#wwwww####d#', '#wwwwww#dddd#', '#wEwwEw#dddd#', '#wwwwww#dddd#', '#wwmmww#dddd#', '.###########.', '..#......#...', '.##.....##...'];
  function eraser(a) {
    const x = cx - (g.w > 150 ? 66 : 53), end = a?.type === 'forge' ? a.t - HIT[2] - a.hold : -1;
    let y = base + 99;
    if (a?.type === 'forge' && end < 0 && HIT.some((h) => a.t >= h && a.t < h + 0.12)) y -= 3;
    if (end > 0 && a.kind !== 'ok') y -= Math.floor(Math.abs(Math.sin(end * 16)) * 4);
    if (end > 0 && a.kind === 'ok') y -= Math.floor(Math.abs(Math.sin(end * 8)) * 7);
    g.disc(x + 6, base + 108, 7, 1, 0.4, 1);
    g.rows(x, y, ER, { '#': 1, w: 0, E: 1, m: end > 0 ? 1 : 0.7, d: 0.6 });
  }

  // ── 시계 ──
  function tick(now) {
    raf = off ? 0 : requestAnimationFrame(tick);
    const gap = act || clock - bornAt < 3 || (sword.funny && clock % 3.4 < 1) ? 30 : 110;
    if (now - last < gap - 4) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    step(dt);
  }
  function step(dt) {
    clock += dt;
    if (act) {
      act.t += dt * (act.fast || 1);
      if (act.reveal && act.t >= act.show) { const f = act.reveal; act.reveal = null; f(); } // 결과가 보이는 순간 표도 같이 바뀜
      if (act.t >= act.end) { const a = act; act = null; sword = { ...a.to }; if (sword.funny) bornAt = a.kind === 'funny' ? clock - 1.3 : bornAt; draw(); a.done(); return; }
    }
    draw();
  }
  const run = (a) => new Promise((done) => { act = { t: 0, ...a, done }; });
  return {
    resize, draw: redraw,
    get busy() { return !!act; },
    set(s) { sword = { lv: s.lv, funny: s.funny || null }; act = null; bornAt = clock; draw(); },
    // 서버(시안에선 rules.js)가 정한 결과를 보여 줌
    hammer(res, reveal = null) { const target = sword.lv + 1, kind = res.ok ? 'ok' : res.changed ? 'funny' : 'fail', hold = HOLD[target]; return run({ type: 'forge', to: { lv: res.lv, funny: res.funny }, kind, hold, fast: target <= 4 ? 1.4 : 1, reveal, show: HIT[2] + hold + (kind === 'funny' ? 0.35 : 0.05), end: HIT[2] + hold + RESULT[kind] }); },
    sell(gain) { return run({ type: 'sell', to: { lv: 0, funny: null }, gain, from: sword.lv, end: SELL }); },
    skip() { if (act?.type === 'forge') { const th = HIT[2] + act.hold; if (act.t < th) act.t = th; } }, // 누르면 바로 결과로
    pause(v) { off = !!v; if (!off && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    // 점검용: 멈춰 놓고 원하는 순간을 그림
    at(t) { off = true; if (act) act.t = t; clock = 1 + t; draw(); },
  };
}
