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
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, CW, CH);
  ctx.beginPath();
  ctx.rect(0, 0, CW, CH);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes || []) {
    if (!s || s.length < 4) continue;
    const c = s[0];
    ctx.strokeStyle = c === -1 ? '#fff' : (PALETTE[c] || PALETTE[0]);
    ctx.lineWidth = c === -1 ? ERASER_W : (WIDTHS[s[1]] || WIDTHS[1]);
    ctx.beginPath();
    ctx.moveTo(s[2], s[3]);
    if (s.length === 4) ctx.lineTo(s[2] + 0.1, s[3]);
    else for (let i = 4; i < s.length; i += 2) ctx.lineTo(s[i], s[i + 1]);
    ctx.stroke();
  }
  ctx.restore();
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
