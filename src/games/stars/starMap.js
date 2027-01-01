// 🌟 소원 하늘 지도 — 소원 하나 = 별 하나, 8개쯤 이어 별자리 하나 (docs/dev/stars.md). 자리는 소원 번호로 정해져 늘 같은 곳
//   끌기 = 둘러보기 · 휠/두 손가락 = 크게 · 별을 누르면 onPick(wish). 창이 열렸을 때만 돌아감
export const STAR_COLOR = { ball: '#ff8f80', star: '#ffd070', cane: '#eceaff', gift: '#92e3c0' };
const TAU = Math.PI * 2, hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const CELL = [300, 240], PER = 8;
// 소원 번호(no, 서버가 처음부터 셈)대로 8개씩 한 별자리 → 새 소원이 생기거나 하나가 숨겨져도 있던 별은 그대로. 가운데부터 네모난 나선으로 채움
function cellAt(i) { let x = 0, y = 0, dx = 1, dy = 0, run = 1, left = 1, turn = 0; for (; i > 0; i--) { x += dx; y += dy; if (--left === 0) { [dx, dy] = [-dy, dx]; if (++turn % 2 === 0) run++; left = run; } } return [x, y]; }
export function layout(list) { // [소원…] → { stars: [{ w, x, y, c(별자리), lx·ly(별자리 안 자리) }], lines: [[별 번호, 별 번호]…] }
  const slots = new Map(list.map((w, i) => [(w.no || i + 1) - 1, w])), cons = [...new Set([...slots.keys()].map((n) => Math.floor(n / PER)))].sort((a, b) => a - b);
  const stars = [], lines = [];
  for (const c of cons) {
    const [gx, gy] = cellAt(c), cx = gx * CELL[0] + (hash(`cx${c}`) - 0.5) * 70, cy = gy * CELL[1] + (gx & 1 ? 70 : 0) + (hash(`cy${c}`) - 0.5) * 50, pts = [], idx = [];
    let a = hash(`a${c}`) * TAU, x = 0, y = 0; const bend = hash(`b${c}`) < 0.5 ? -1 : 1;
    for (let i = 0; i < PER; i++) { if (i) { let t = 0, nx, ny; do { a += bend * (hash(`t${c}-${i}-${t}`) * 1.7 - 0.45); const r = 42 + hash(`r${c}-${i}-${t}`) * 34; nx = x + Math.cos(a) * r; ny = y + Math.sin(a) * r * 0.85; } while (++t < 12 && pts.some((p) => Math.hypot(p[0] - nx, p[1] - ny) < 38)); x = nx; y = ny; } pts.push([x, y]); }
    const mx = (Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2, my = (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2;
    for (let i = 0; i < PER; i++) { const w = slots.get(c * PER + i); if (!w) continue; idx[i] = stars.length; stars.push({ w, c, lx: pts[i][0] - mx, ly: pts[i][1] - my, x: cx + pts[i][0] - mx, y: cy + pts[i][1] - my, tw: hash(w.id) * TAU }); let from = i === 5 && hash(`k${c}`) < 0.5 ? 2 : i - 1; while (from >= 0 && idx[from] == null) from--; if (from >= 0) lines.push([idx[from], idx[i]]); } // 숨겨진 별은 건너뛰고 이음
  }
  return { stars, lines };
}
export function createStarMap(cv, { onPick } = {}) {
  const g = cv.getContext('2d'), glow = {}, cam = { x: 0, y: 0, z: 1 }, pts = new Map(); let L = { stars: [], lines: [] }, W = 1, H = 1, D = 1, bg = null, raf = 0, sel = null, hov = null, goal = null, moved = 0, gap = 0, fresh = null, freshAt = 0;
  const sprite = (c) => (glow[c] ||= (() => { const o = document.createElement('canvas'); o.width = o.height = 96; const k = o.getContext('2d'), r = k.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, `${c}ff`); r.addColorStop(0.2, `${c}88`); r.addColorStop(0.5, `${c}1c`); r.addColorStop(1, `${c}00`); k.fillStyle = r; k.fillRect(0, 0, 96, 96); return o; })());
  function resize() { // 바탕(은하수·잔별)은 한 번만 그려 둠
    W = cv.clientWidth || 1; H = cv.clientHeight || 1; D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const k = bg.getContext('2d'); k.scale(D, D);
    const s = k.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#070b1e'); s.addColorStop(0.6, '#121a40'); s.addColorStop(1, '#2a2c5c'); k.fillStyle = s; k.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const t = hash(`m${i}`), x = t * W * 1.2 - W * 0.1, y = H * (0.86 - t * 0.66) + (hash(`n${i}`) - 0.5) * H * 0.2, r = (0.1 + hash(`o${i}`) * 0.2) * H, q = k.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 3 ? '#8fa0ff12' : '#ffc9a80e'); q.addColorStop(1, '#8fa0ff00'); k.fillStyle = q; k.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < (W * H) / 1500; i++) { k.fillStyle = `rgba(226,232,255,${0.12 + hash(`p${i}`) ** 3 * 0.6})`; k.beginPath(); k.arc(hash(`x${i}`) * W, hash(`y${i}`) * H, 0.35 + hash(`r${i}`) * 0.7, 0, TAU); k.fill(); }
  }
  const sx = (s) => W / 2 + (s.x - cam.x) * cam.z, sy = (s) => H / 2 + (s.y - cam.y) * cam.z, size = (s) => (2.3 + Math.min(4.2, Math.sqrt(s.w.likes || 0) * 0.85)) * Math.max(0.8, Math.min(1.7, cam.z));
  const find = (x, y) => { let b = null, m = 22; for (const s of L.stars) { const d = Math.hypot(sx(s) - x, sy(s) - y) - size(s); if (d < m) { m = d; b = s; } } return b; };
  function frame(ms) {
    raf = requestAnimationFrame(frame); const t = ms / 1000; if (goal) { for (const k of ['x', 'y', 'z']) cam[k] += (goal[k] - cam[k]) * 0.12; if (Math.abs(goal.x - cam.x) + Math.abs(goal.y - cam.y) < 0.3) goal = null; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.setTransform(D, 0, 0, D, 0, 0); g.lineWidth = Math.max(0.8, cam.z); const on = sel?.c;
    for (const [a, b] of L.lines) { const A = L.stars[a], B = L.stars[b], x0 = sx(A), y0 = sy(A), x1 = sx(B), y1 = sy(B), l = Math.hypot(x1 - x0, y1 - y0) || 1, e = Math.min(0.3, (9 * cam.z) / l), lit = sel && A.c === on; g.strokeStyle = lit ? 'rgba(255,226,170,.8)' : 'rgba(200,210,255,.34)'; g.beginPath(); g.moveTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); g.lineTo(x1 - (x1 - x0) * e, y1 - (y1 - y0) * e); g.stroke(); }
    for (const s of L.stars) { const x = sx(s), y = sy(s); if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue; const born = s.w.id === fresh ? Math.max(0, Math.min(1, (ms - freshAt) / 1400)) : 1, r = size(s) * (born < 1 ? Math.max(0, born) * (1 + Math.sin(born * Math.PI) * 1.6) : 1), c = STAR_COLOR[s.w.ornament] || STAR_COLOR.star, k = 0.82 + Math.sin(t * 1.3 + s.tw) * 0.18, R = r * 5.4; g.globalAlpha = 0.85 * k; g.drawImage(sprite(c), x - R, y - R, R * 2, R * 2); g.globalAlpha = 1; g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x, y, r * 0.72, 0, TAU); g.fill();
      if (r > 4.2) { g.strokeStyle = c; g.globalAlpha = 0.7 * k; g.lineWidth = 1; g.beginPath(); g.moveTo(x - r * 3, y); g.lineTo(x + r * 3, y); g.moveTo(x, y - r * 3); g.lineTo(x, y + r * 3); g.stroke(); g.globalAlpha = 1; }
      if (born < 1) { g.strokeStyle = c; g.globalAlpha = 1 - born; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8 + born * 70, 0, TAU); g.stroke(); g.globalAlpha = 1; } // 새 별
      if (s.w.is_mine || s === sel || s === hov) { g.strokeStyle = s.w.is_mine ? '#ffd48a' : '#efe0c2'; g.lineWidth = s === sel ? 2 : 1.3; g.beginPath(); g.arc(x, y, r + 7, 0, TAU); g.stroke(); } }
  }
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, zoom = (k, x, y) => { const z = Math.max(0.35, Math.min(3, cam.z * k)), f = 1 / cam.z - 1 / z; cam.x += (x - W / 2) * f; cam.y += (y - H / 2) * f; cam.z = z; goal = null; };
  cv.style.touchAction = 'none'; cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); moved = pts.size > 1 ? 99 : 0; gap = 0; goal = null; });
  cv.addEventListener('pointermove', (e) => { const p = pos(e), o = pts.get(e.pointerId); if (!o) { hov = find(...p); cv.style.cursor = hov ? 'pointer' : 'grab'; return; } pts.set(e.pointerId, p); if (pts.size > 1) { const [a, b] = [...pts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(n / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = n; return; } cam.x -= (p[0] - o[0]) / cam.z; cam.y -= (p[1] - o[1]) / cam.z; moved += Math.hypot(p[0] - o[0], p[1] - o[1]); });
  const up = (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); gap = 0; if (p && e.type === 'pointerup' && moved < 6) { sel = find(...p); onPick?.(sel?.w || null); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0014), ...pos(e)); }, { passive: false });
  return {
    setWishes(list) { const id = sel?.w.id; L = layout(list); sel = L.stars.find((s) => s.w.id === id) || null; hov = null; }, resize, zoom: (k) => zoom(k, W / 2, H / 2),
    birth(id) { fresh = id; freshAt = performance.now() + 500; }, start() { if (!raf) { resize(); raf = requestAnimationFrame(frame); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    fit() { if (!L.stars.length) return; const x = L.stars.map((s) => s.x), y = L.stars.map((s) => s.y), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), e = Math.max(...y); Object.assign(cam, { x: (a + b) / 2, y: (c + e) / 2 - 30, z: Math.max(0.5, Math.min(1.3, Math.max((W - 60) / (b - a), (H - 60) / (e - c)) * 0.92)) }); goal = null; },
    focus(id, jump = false) { sel = L.stars.find((s) => s.w.id === id) || null; if (!sel) return; goal = { x: sel.x, y: sel.y, z: Math.max(1.35, cam.z) }; if (jump) { Object.assign(cam, goal); goal = null; } }, select(id) { sel = L.stars.find((s) => s.w.id === id) || null; }, at(id) { const s = L.stars.find((q) => q.w.id === id); return s && [sx(s), sy(s)]; },
  };
}
