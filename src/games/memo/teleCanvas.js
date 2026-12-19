// 🎨 텔레스트레이션 그림판 공용 도구 (docs/dev/tele.md 3·4장)
//  - 가상 좌표계 400×280 고정 (창 크기가 달라도 그림이 안 잘림)
//  - 정수 선 좌표 배열 [[colorIdx, widthIdx, x0, y0, x1, y1, ...], ...] (지우개 colorIdx = -1)
export const CW = 400;
export const CH = 280;
export const PALETTE = ['#202124', '#70757a', '#d93025', '#1a73e8', '#1e8e3e', '#e37400'];
export const WIDTHS = [2, 4, 9];
export const ERASER_W = 14;
export const MAX_STROKES = 120;
export const MAX_POINTS = 900;

const clampInt = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));

export function cleanStrokes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let pts = 0;
  for (const s of raw) {
    if (out.length >= MAX_STROKES || pts >= MAX_POINTS) break;
    if (!Array.isArray(s) || s.length < 4 || s.length % 2 !== 0) continue;
    const c = Math.trunc(Number(s[0]));
    const w = Math.trunc(Number(s[1]));
    if (!Number.isFinite(c) || c < -1 || c >= PALETTE.length) continue;
    if (!Number.isFinite(w) || w < 0 || w >= WIDTHS.length) continue;
    const line = [c, w];
    for (let i = 2; i < s.length; i += 2) {
      if (pts >= MAX_POINTS) break;
      const x = s[i], y = s[i + 1];
      if (!Number.isFinite(Number(x)) || !Number.isFinite(Number(y))) continue;
      line.push(clampInt(x, 0, CW), clampInt(y, 0, CH));
      pts++;
    }
    if (line.length >= 4) out.push(line);
  }
  return out;
}

export function countPoints(strokes) {
  let n = 0;
  for (const s of strokes || []) if (Array.isArray(s) && s.length >= 4) n += (s.length - 2) / 2;
  return n;
}

export function strokesBytes(strokes) {
  if (!strokes || !strokes.length) return '0.0 KB';
  return (JSON.stringify(strokes).length / 1024).toFixed(1) + ' KB';
}

export function renderStrokes(canvas, strokes) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, CW, CH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes || []) {
    if (!s || s.length < 4) continue;
    const c = s[0];
    ctx.strokeStyle = c === -1 ? '#fff' : (PALETTE[c] || PALETTE[0]);
    ctx.lineWidth = c === -1 ? ERASER_W : (WIDTHS[s[1]] || WIDTHS[1]);
    ctx.beginPath();
    ctx.moveTo(s[2], s[3]);
    if (s.length === 4) {
      ctx.lineTo(s[2] + 0.1, s[3]);
    } else {
      for (let i = 4; i < s.length; i += 2) ctx.lineTo(s[i], s[i + 1]);
    }
    ctx.stroke();
  }
}

export function bindDrawCanvas(canvas, getState, handlers = {}) {
  if (!canvas || canvas.__tlBound) return;
  canvas.__tlBound = 1;
  let drawing = false, cur = null;
  const toPt = (ev) => {
    const r = canvas.getBoundingClientRect();
    const w = r.width || CW, h = r.height || CH;
    return [
      clampInt((ev.clientX - r.left) * CW / w, 0, CW),
      clampInt((ev.clientY - r.top) * CH / h, 0, CH),
    ];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const st = getState();
    if (!st || st.disabled) return;
    if (st.strokes.length >= MAX_STROKES || countPoints(st.strokes) >= MAX_POINTS) {
      handlers.onLimit?.();
      return;
    }
    e.preventDefault();
    drawing = true;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* */ }
    const [x, y] = toPt(e);
    cur = [st.erasing ? -1 : st.color, st.width, x, y];
    st.strokes.push(cur);
    renderStrokes(canvas, st.strokes);
    handlers.onStart?.();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || !cur) return;
    const st = getState();
    if (!st || st.disabled) { drawing = false; cur = null; handlers.onEnd?.(); return; }
    const [x, y] = toPt(e);
    const lx = cur[cur.length - 2], ly = cur[cur.length - 1];
    if (Math.hypot(x - lx, y - ly) < 2) return;
    if (countPoints(st.strokes) >= MAX_POINTS) {
      handlers.onLimit?.();
      return;
    }
    cur.push(x, y);
    renderStrokes(canvas, st.strokes);
    handlers.onMove?.();
  });
  const end = () => {
    if (!drawing) return;
    drawing = false; cur = null;
    handlers.onEnd?.();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}
