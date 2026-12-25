// 🖼️ 네컷 만들기 창 (docs/dev/xmas.md 7-3b) — 앨범에서 순서대로 고른 4장 → 배치·프레임 고르기 → 칸마다 자르기 → 저장·복사
// 그리기는 ui/fourcut.js. 이 창이 떠 있는 동안도 광장 3D는 쉰다(앨범이 건 body.photo-cover 그대로).
// 칸 자르기: 미리 보기에서 칸을 눌러 고르고 → 끌기 = 옮기기 · 휠/두 손가락/아래 막대 = 확대(×1~×3) · [처음대로]
// 마지막에 고른 배치·프레임은 이 기기에 기억(smash-fourcut).
import { noIcon } from './nearPin.js';
import { annivEvent } from '../account.js';
import { playUI } from '../audio.js';
import { ic } from '../icons.js';
import { SEASON_XMAS } from '../xmas/flag.js';
import { FRAMES, LAYOUTS, cellRects, cropSource, dateText, drawFourCut } from './fourcut.js';
import { copyBlob, fileName, saveBlob } from './photoAlbum.js';

const Z_MAX = 3;
const PREF = 'smash-fourcut';
// 연말 프레임은 연말 동안만 (SEASON_XMAS)
const frameList = () => FRAMES.filter((f) => !f.xmas || SEASON_XMAS);

const el = document.createElement('div');
el.id = 'photo-fourcut';
el.className = 'photo-fourcut hidden';
el.innerHTML = `
  <div class="fc-card">
    <div class="fc-head"><b>${ic('fourcut')} 네컷 만들기</b><button class="fc-close" type="button" aria-label="네컷 만들기 닫기">${ic('x')}</button></div>
    <div class="fc-body">
      <div class="fc-stage"><canvas class="fc-cv" aria-label="네컷 미리 보기"></canvas></div>
      <div class="fc-side">
        <p class="fc-lbl">배치</p>
        <div class="fc-layouts">${Object.entries(LAYOUTS).map(([id, L]) => `<button type="button" data-lay="${id}"><i class="fc-lay-${id}"><s></s><s></s><s></s><s></s></i>${L.name}</button>`).join('')}</div>
        <p class="fc-lbl">프레임</p>
        <div class="fc-frames"></div>
        <p class="fc-lbl">사진 자르기</p>
        <p class="fc-hint"></p>
        <div class="fc-crop">
          <button class="fc-zout" type="button" aria-label="작게">−</button>
          <input class="fc-z" type="range" min="1" max="${Z_MAX}" step="0.01" value="1" aria-label="확대">
          <button class="fc-zin" type="button" aria-label="크게">+</button>
          <button class="fc-reset" type="button">처음대로</button>
        </div>
        <div class="fc-btns">
          <button class="fc-save" type="button">${ic('save')} 사진 저장</button>
          <button class="fc-copy" type="button">${ic('copy')} 복사</button>
        </div>
      </div>
    </div>
  </div>`;
document.body.appendChild(el);
const q = (s) => el.querySelector(s);
const cv = q('.fc-cv'), zEl = q('.fc-z'), hintEl = q('.fc-hint');

// imgs: ImageBitmap 4개 · crops: 칸마다 { cx, cy, z } · sel: 고른 칸(-1 = 없음)
const fc = { open: false, imgs: [], crops: [], sel: -1, layout: 'strip', frame: 'white', date: dateText(), onClose: null, raf: 0 };
try {
  const p = JSON.parse(localStorage.getItem(PREF) || '{}');
  if (LAYOUTS[p.layout]) fc.layout = p.layout;
  if (frameList().some((f) => f.id === p.frame)) fc.frame = p.frame;
} catch { /* 기억 없음 */ }
const remember = () => { try { localStorage.setItem(PREF, JSON.stringify({ layout: fc.layout, frame: fc.frame })); } catch { /* 저장 못 해도 괜찮음 */ } };

function renderFrames() {
  q('.fc-frames').innerHTML = frameList().map((f) => {
    const bg = Array.isArray(f.bg) ? `linear-gradient(160deg, ${f.bg[0]}, ${f.bg[1]})` : f.bg;
    return `<button type="button" data-fr="${f.id}"><i style="background:${bg}"><b style="color:${f.accent}">!</b></i>${noIcon(f.name)}</button>`;
  }).join('');
}
function syncSide() {
  el.querySelectorAll('[data-lay]').forEach((b) => b.classList.toggle('on', b.dataset.lay === fc.layout));
  el.querySelectorAll('[data-fr]').forEach((b) => b.classList.toggle('on', b.dataset.fr === fc.frame));
  el.dataset.layout = fc.layout;
  const on = fc.sel >= 0;
  q('.fc-crop').classList.toggle('off', !on);
  zEl.disabled = !on;
  zEl.value = on ? fc.crops[fc.sel].z : 1;
  hintEl.textContent = on
    ? `${fc.sel + 1}번 사진: 끌어서 옮기고, ${matchMedia('(pointer: coarse)').matches ? '두 손가락' : '마우스 휠'}이나 아래 막대로 확대해요`
    : '미리 보기에서 사진을 누르면 그 칸을 잘라 맞출 수 있어요';
}

/* ───────── 그리기 ───────── */
function paint() {
  fc.raf = 0;
  if (!fc.open) return;
  drawFourCut(fc.imgs, { layout: fc.layout, frame: fc.frame, crops: fc.crops, date: fc.date, into: cv });
  if (fc.sel >= 0) { // 고른 칸 표시 (미리 보기에만, 저장본엔 없음)
    const r = cellRects(fc.layout).cells[fc.sel];
    const g = cv.getContext('2d');
    g.save();
    g.lineWidth = 8; g.strokeStyle = '#FFD23F'; g.setLineDash([22, 12]);
    g.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    g.restore();
  }
}
const redraw = () => { fc.raf ||= requestAnimationFrame(paint); };

// 사진이 칸 밖으로 나가지 않게 가운데 점을 붙잡음
function clampCrop(i) {
  const r = cellRects(fc.layout).cells[i], img = fc.imgs[i], c = fc.crops[i];
  c.z = Math.min(Z_MAX, Math.max(1, c.z));
  const s = cropSource(img, r.w, r.h, c);
  const hx = s.sw / s.iw / 2, hy = s.sh / s.ih / 2;
  c.cx = Math.min(1 - hx, Math.max(hx, c.cx));
  c.cy = Math.min(1 - hy, Math.max(hy, c.cy));
}
function zoomSel(z) {
  if (fc.sel < 0) return;
  fc.crops[fc.sel].z = z;
  clampCrop(fc.sel);
  zEl.value = fc.crops[fc.sel].z;
  redraw();
}

/* ───────── 열기·닫기 ───────── */
// shots: 앨범 기록 [{ id, blob }] 4개 (고른 순서). onClose: 앨범으로 돌아갈 때
export async function openFourCut(shots, onClose = null) {
  if (fc.open) return;
  fc.imgs = await Promise.all(shots.map((s) => createImageBitmap(s.blob)));
  fc.crops = fc.imgs.map(() => ({ cx: 0.5, cy: 0.5, z: 1 }));
  fc.sel = -1;
  fc.date = dateText(new Date(Math.max(...shots.map((s) => s.id)))); // 가장 나중에 찍은 날
  fc.onClose = onClose;
  fc.open = true;
  renderFrames(); syncSide();
  el.classList.remove('hidden');
  try { await document.fonts.load("62px 'Jua'"); } catch { /* 글꼴 없으면 기본 글꼴 */ }
  redraw();
}
export function closeFourCut() {
  if (!fc.open) return;
  fc.open = false;
  el.classList.add('hidden');
  for (const b of fc.imgs) b.close?.();
  fc.imgs = []; fc.crops = [];
  const f = fc.onClose; fc.onClose = null; f?.();
}
export const fourCutOpen = () => fc.open;

/* ───────── 버튼 ───────── */
q('.fc-close').addEventListener('click', () => { playUI('click'); closeFourCut(); });
q('.fc-layouts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lay]'); if (!b || b.dataset.lay === fc.layout) return;
  playUI('click'); fc.layout = b.dataset.lay; remember();
  fc.crops.forEach((_, i) => clampCrop(i)); // 칸 모양이 바뀌면 다시 맞춤
  syncSide(); redraw();
});
q('.fc-frames').addEventListener('click', (e) => {
  const b = e.target.closest('[data-fr]'); if (!b) return;
  playUI('click'); fc.frame = b.dataset.fr; remember(); syncSide(); redraw();
});
zEl.addEventListener('input', () => zoomSel(Number(zEl.value)));
q('.fc-zin').addEventListener('click', () => zoomSel(Number(zEl.value) + 0.25));
q('.fc-zout').addEventListener('click', () => zoomSel(Number(zEl.value) - 0.25));
q('.fc-reset').addEventListener('click', () => {
  if (fc.sel < 0) return;
  playUI('click'); fc.crops[fc.sel] = { cx: 0.5, cy: 0.5, z: 1 }; syncSide(); redraw();
});
function render() { return drawFourCut(fc.imgs, { layout: fc.layout, frame: fc.frame, crops: fc.crops, date: fc.date }); }
const outName = () => fileName(new Date(), 'png').replace('smash-', 'smash-4cut-');
q('.fc-save').addEventListener('click', () => {
  playUI('click');
  render().toBlob((b) => b && saveBlob(b, outName()), 'image/png');
  annivEvent('netcut'); // 🎂 도장판 '사진 4장 → 네컷' (네컷을 저장하거나 복사하면)
});
q('.fc-copy').addEventListener('click', () => {
  playUI('click');
  const c = render();
  copyBlob(new Promise((res) => c.toBlob(res, 'image/png'))); // 사파리: 누른 순간에 Promise로
  annivEvent('netcut');
});

/* ───────── 미리 보기에서 자르기 (끌기·휠·두 손가락) ───────── */
const pts = new Map(); // pointerId → { x, y }
let pinch0 = 0;
function toCanvas(e) {
  const b = cv.getBoundingClientRect();
  return { x: (e.clientX - b.left) * (cv.width / b.width), y: (e.clientY - b.top) * (cv.height / b.height), k: cv.width / b.width };
}
const cellAt = (x, y) => cellRects(fc.layout).cells.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
cv.addEventListener('pointerdown', (e) => {
  const p = toCanvas(e);
  if (pts.size === 0) {
    const i = cellAt(p.x, p.y);
    if (i !== fc.sel) { fc.sel = i; syncSide(); redraw(); }
  }
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 손가락 */ }
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
});
cv.addEventListener('pointermove', (e) => {
  const old = pts.get(e.pointerId);
  if (!old || fc.sel < 0) return;
  const now = { x: e.clientX, y: e.clientY };
  pts.set(e.pointerId, now);
  if (pts.size >= 2) { // 두 손가락 = 확대
    const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0 > 0) zoomSel(fc.crops[fc.sel].z * (d / pinch0));
    pinch0 = d;
    return;
  }
  // 끌기: 화면에서 움직인 만큼 사진이 따라옴
  const i = fc.sel, r = cellRects(fc.layout).cells[i], c = fc.crops[i];
  const s = cropSource(fc.imgs[i], r.w, r.h, c);
  const k = toCanvas(e).k * (s.sw / r.w); // 화면 1px = 사진 몇 px
  c.cx -= ((now.x - old.x) * k) / s.iw;
  c.cy -= ((now.y - old.y) * k) / s.ih;
  clampCrop(i); redraw();
});
const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  const p = toCanvas(e), i = cellAt(p.x, p.y);
  if (i < 0) return;
  if (i !== fc.sel) { fc.sel = i; syncSide(); }
  zoomSel(fc.crops[i].z * Math.exp(-e.deltaY * 0.0015));
}, { passive: false });

addEventListener('keydown', (e) => {
  if (!fc.open || e.code !== 'Escape') return;
  e.stopImmediatePropagation(); // 앨범·사진 찍기의 Esc까지 가지 않게 (이 파일이 앨범보다 먼저 불림)
  closeFourCut();
}, true);

export const fourCutDebug = { get state() { return fc; }, openFourCut, closeFourCut };
