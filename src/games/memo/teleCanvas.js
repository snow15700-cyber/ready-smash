// 🎨 텔레스트레이션 그림판 공용 도구 (docs/dev/tele.md 3·4장)
//  - 가상 좌표계 400×280 고정 (창 크기가 달라도 그림이 안 잘림)
//  - 정수 선·도형·채우기 배열:
//    · 자유선/지우개: [c(0..5 | -1), w(0..2), x0, y0, x1, y1, ...]
//    · 선/네모/원:    [-2|-3|-4, w, c, x0, y0, x1, y1]
//    · 채우기:        [-5, c, x, y]
export const CW = 400;
export const CH = 280;
export const PALETTE = ['#202124', '#70757a', '#d93025', '#1a73e8', '#1e8e3e', '#e37400'];
export const WIDTHS = [2, 4, 9];
export const ERASER_W = 14;
export const MAX_STROKES = 120;
export const MAX_POINTS = 900;

const SHAPE_CODE = { line: -2, rect: -3, circle: -4 };
const clampInt = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const hexRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const PALETTE_RGB = PALETTE.map(hexRgb);

export function cleanStrokes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let pts = 0;
  for (const s of raw) {
    if (out.length >= MAX_STROKES || pts >= MAX_POINTS) break;
    if (!Array.isArray(s) || s.length < 4) continue;
    const t = Math.trunc(Number(s[0]));
    if (!Number.isFinite(t)) continue;
    // 채우기: [-5, c, x, y]
    if (t === -5) {
      const c = Math.trunc(Number(s[1]));
      if (!Number.isFinite(c) || c < 0 || c >= PALETTE.length) continue;
      if (!Number.isFinite(Number(s[2])) || !Number.isFinite(Number(s[3]))) continue;
      out.push([-5, c, clampInt(s[2], 0, CW - 1), clampInt(s[3], 0, CH - 1)]);
      pts += 1;
      continue;
    }
    // 도형(선/네모/원): [-2|-3|-4, w, c, x0, y0, x1, y1]
    if (t === -2 || t === -3 || t === -4) {
      if (s.length < 7) continue;
      const w = Math.trunc(Number(s[1]));
      const c = Math.trunc(Number(s[2]));
      if (!Number.isFinite(w) || w < 0 || w >= WIDTHS.length) continue;
      if (!Number.isFinite(c) || c < 0 || c >= PALETTE.length) continue;
      if (![s[3], s[4], s[5], s[6]].every((v) => Number.isFinite(Number(v)))) continue;
      out.push([t, w, c, clampInt(s[3], 0, CW), clampInt(s[4], 0, CH), clampInt(s[5], 0, CW), clampInt(s[6], 0, CH)]);
      pts += 2;
      continue;
    }
    // 자유선/지우개: [c, w, x0, y0, ...]
    if (s.length % 2 !== 0) continue;
    const w = Math.trunc(Number(s[1]));
    if (t < -1 || t >= PALETTE.length) continue;
    if (!Number.isFinite(w) || w < 0 || w >= WIDTHS.length) continue;
    const line = [t, w];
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
  for (const s of strokes || []) {
    if (!Array.isArray(s) || s.length < 4) continue;
    if (s[0] === -5) n += 1;
    else if (s[0] <= -2 && s[0] >= -4) n += 2;
    else n += (s.length - 2) / 2;
  }
  return n;
}

export function strokesBytes(strokes) {
  if (!strokes || !strokes.length) return '0.0 KB';
  return (JSON.stringify(strokes).length / 1024).toFixed(1) + ' KB';
}

function floodFill(ctx, sx, sy, cIdx) {
  const x0 = clampInt(sx, 0, CW - 1), y0 = clampInt(sy, 0, CH - 1);
  const rgb = PALETTE_RGB[cIdx] || PALETTE_RGB[0];
  const img = ctx.getImageData(0, 0, CW, CH);
  const d = img.data;
  const p0 = (y0 * CW + x0) * 4;
  const tr = d[p0], tg = d[p0 + 1], tb = d[p0 + 2];
  if (Math.abs(tr - rgb[0]) + Math.abs(tg - rgb[1]) + Math.abs(tb - rgb[2]) <= 12) return;
  const tol = 64;
  const seen = new Uint8Array(CW * CH);
  const stack = new Int32Array(CW * CH);
  let sp = 0;
  stack[sp++] = y0 * CW + x0;
  seen[y0 * CW + x0] = 1;
  while (sp > 0) {
    const idx = stack[--sp];
    const p = idx * 4;
    d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; d[p + 3] = 255;
    const x = idx % CW, y = (idx / CW) | 0;
    if (x > 0) {
      const ni = idx - 1;
      if (!seen[ni]) {
        const np = ni * 4;
        if (Math.abs(d[np] - tr) + Math.abs(d[np + 1] - tg) + Math.abs(d[np + 2] - tb) <= tol) { seen[ni] = 1; stack[sp++] = ni; }
      }
    }
    if (x < CW - 1) {
      const ni = idx + 1;
      if (!seen[ni]) {
        const np = ni * 4;
        if (Math.abs(d[np] - tr) + Math.abs(d[np + 1] - tg) + Math.abs(d[np + 2] - tb) <= tol) { seen[ni] = 1; stack[sp++] = ni; }
      }
    }
    if (y > 0) {
      const ni = idx - CW;
      if (!seen[ni]) {
        const np = ni * 4;
        if (Math.abs(d[np] - tr) + Math.abs(d[np + 1] - tg) + Math.abs(d[np + 2] - tb) <= tol) { seen[ni] = 1; stack[sp++] = ni; }
      }
    }
    if (y < CH - 1) {
      const ni = idx + CW;
      if (!seen[ni]) {
        const np = ni * 4;
        if (Math.abs(d[np] - tr) + Math.abs(d[np + 1] - tg) + Math.abs(d[np + 2] - tb) <= tol) { seen[ni] = 1; stack[sp++] = ni; }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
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
    const t = s[0];
    if (t === -5) {
      floodFill(ctx, s[2], s[3], s[1]);
      continue;
    }
    if (t === -2 || t === -3 || t === -4) {
      if (s.length < 7) continue;
      ctx.strokeStyle = PALETTE[s[2]] || PALETTE[0];
      ctx.lineWidth = WIDTHS[s[1]] || WIDTHS[1];
      const [, , , x0, y0, x1, y1] = s;
      ctx.beginPath();
      if (t === -2) {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      } else if (t === -3) {
        ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      } else {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        ctx.ellipse(cx, cy, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
      continue;
    }
    ctx.strokeStyle = t === -1 ? '#fff' : (PALETTE[t] || PALETTE[0]);
    ctx.lineWidth = t === -1 ? ERASER_W : (WIDTHS[s[1]] || WIDTHS[1]);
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
  let drawing = false, cur = null, mode = 'pen';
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
    const [x, y] = toPt(e);
    const tool = st.erasing ? 'erase' : (st.tool || 'pen');
    if (tool === 'fill') {
      st.strokes.push([-5, st.color, clampInt(x, 0, CW - 1), clampInt(y, 0, CH - 1)]);
      renderStrokes(canvas, st.strokes);
      handlers.onStart?.();
      handlers.onEnd?.();
      return;
    }
    drawing = true;
    mode = tool;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* */ }
    if (SHAPE_CODE[tool]) {
      cur = [SHAPE_CODE[tool], st.width, st.color, x, y, x, y];
    } else {
      cur = [tool === 'erase' ? -1 : st.color, st.width, x, y];
    }
    st.strokes.push(cur);
    renderStrokes(canvas, st.strokes);
    handlers.onStart?.();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || !cur) return;
    const st = getState();
    if (!st || st.disabled) { drawing = false; cur = null; handlers.onEnd?.(); return; }
    const [x, y] = toPt(e);
    if (SHAPE_CODE[mode]) {
      if (cur[5] === x && cur[6] === y) return;
      cur[5] = x; cur[6] = y;
      renderStrokes(canvas, st.strokes);
      handlers.onMove?.();
      return;
    }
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

const FONT = "'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

function wrapText(ctx, text, maxW) {
  const lines = [];
  let cur = '';
  for (const ch of String(text || '')) {
    const next = cur + ch;
    if (cur && ctx.measureText(next).width > maxW) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function drawStrokesAt(ctx, strokes, x, y) {
  const tmp = document.createElement('canvas');
  tmp.width = CW;
  tmp.height = CH;
  renderStrokes(tmp, strokes);
  ctx.drawImage(tmp, x, y);
  ctx.strokeStyle = '#eef0f2';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1);
}

// 스케치북(지금까지 공개된 장들)을 문서 그림 카드 세로 스트립 PNG로 내려받기
export function exportBookPng(meta = {}, items = []) {
  if (!items.length) return false;
  const W = 440, PAD = 20, CARD_W = W - PAD * 2, HEAD_H = 44, ARROW_H = 22;
  const meas = document.createElement('canvas').getContext('2d');
  if (!meas) return false;
  meas.font = `600 17px ${FONT}`;

  const laid = items.map((it) => {
    if (it.kind === 'draw') {
      const has = Array.isArray(it.strokes) && it.strokes.length > 0;
      const bodyH = has ? CH : 72;
      return { it, has, bodyH, h: 32 + bodyH + 12 };
    }
    const text = `“${it.text || ''}”`;
    const lines = wrapText(meas, text, CARD_W - 24);
    const noteH = it.note ? 18 : 0;
    return { it, lines, noteH, h: 32 + lines.length * 24 + noteH + 12 };
  });

  const totalH = HEAD_H + laid.reduce((s, x, i) => s + x.h + (i > 0 ? ARROW_H : 0), 0) + PAD;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = totalH;
  const ctx = cv.getContext('2d');
  if (!ctx) return false;

  // 배경
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, 0, W, totalH);

  // 상단 제목 줄
  ctx.fillStyle = '#202124';
  ctx.font = `700 15px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(String(meta.title || '텔레스트레이션 스케치북'), PAD, HEAD_H / 2 + 2);
  if (meta.subtitle) {
    ctx.fillStyle = '#5f6368';
    ctx.font = `400 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(meta.subtitle), W - PAD, HEAD_H / 2 + 2);
  }

  let y = HEAD_H;
  ctx.textAlign = 'left';
  laid.forEach((row, idx) => {
    if (idx > 0) {
      ctx.fillStyle = '#9aa0a6';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('↓', W / 2, y + ARROW_H / 2);
      ctx.textAlign = 'left';
      y += ARROW_H;
    }
    const { it } = row;
    // 카드 상자
    ctx.fillStyle = it.kind === 'draw' ? '#fff' : '#fbfcfd';
    ctx.fillRect(PAD, y, CARD_W, row.h);
    ctx.strokeStyle = '#dadce0';
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD + 0.5, y + 0.5, CARD_W - 1, row.h - 1);

    // 머리 줄 (태그 + 작성자)
    ctx.font = `600 11px ${FONT}`;
    const tagText = String(it.label || '');
    const tagW = Math.ceil(ctx.measureText(tagText).width) + 12;
    ctx.fillStyle = '#f1f3f4';
    ctx.fillRect(PAD + 10, y + 8, tagW, 18);
    ctx.fillStyle = '#5f6368';
    ctx.fillText(tagText, PAD + 16, y + 17);

    ctx.fillStyle = '#202124';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(String(it.author || ''), PAD + 16 + tagW + 4, y + 17);

    if (it.kind === 'draw') {
      const boxY = y + 32;
      if (row.has) {
        drawStrokesAt(ctx, it.strokes, PAD, boxY);
      } else {
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(PAD + 10, boxY, CARD_W - 20, row.bodyH);
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#dadce0';
        ctx.strokeRect(PAD + 10.5, boxY + 0.5, CARD_W - 21, row.bodyH - 1);
        ctx.restore();
        ctx.fillStyle = '#80868b';
        ctx.font = `400 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(String(it.note || '빈 그림'), W / 2, boxY + row.bodyH / 2);
        ctx.textAlign = 'left';
      }
    } else {
      ctx.fillStyle = '#202124';
      ctx.font = `600 17px ${FONT}`;
      let ty = y + 46;
      for (const ln of row.lines) {
        ctx.fillText(ln, PAD + 12, ty);
        ty += 24;
      }
      if (it.note) {
        ctx.fillStyle = '#80868b';
        ctx.font = `400 11.5px ${FONT}`;
        ctx.fillText(String(it.note), PAD + 12, ty - 4);
      }
    }
    y += row.h;
  });

  const safeName = String(meta.filename || 'tele-sketchbook.png').replace(/[\\/:*?"<>|]/g, '_');
  const dl = (href, revoke) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = safeName;
    document.body.append(a);
    a.click();
    a.remove();
    if (revoke) setTimeout(() => URL.revokeObjectURL(href), 2000);
  };
  if (cv.toBlob) {
    cv.toBlob((blob) => {
      if (blob) dl(URL.createObjectURL(blob), true);
      else dl(cv.toDataURL('image/png'), false);
    }, 'image/png');
  } else {
    dl(cv.toDataURL('image/png'), false);
  }
  return true;
}
