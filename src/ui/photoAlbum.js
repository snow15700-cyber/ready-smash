// 📁 사진 앨범 (docs/dev/xmas.md 7-3a) — 찍은 사진을 이 기기 브라우저(IndexedDB)에 최근 30장까지 자동 보관 (사용자 확정 12/10)
// 서버에는 안 올림(다른 PC에서는 안 보임, 브라우저 기록을 지우면 같이 지워짐). IndexedDB가 안 되면(사생활 보호 창 등) 이 탭 안에서만 기억.
// 앨범 창이 떠 있는 동안은 광장 3D를 쉬게 한다(body.photo-cover → main.js 루프).
// 7-3b: [네컷 만들기] → 4장을 순서대로 고르기 → ui/fourcutMaker.js 창
import { playUI } from '../audio.js';
import { ic } from '../icons.js';
import { closeFourCut, fourCutOpen, openFourCut } from './fourcutMaker.js';
import { funLine } from './funLines.js';
import { hud } from './hud.js';
import { closeLightbox, lightboxOpen, openLightbox } from './lightbox.js';
import { registerAddon } from './plazaAddons.js';
import { QUIET_M } from './state.js';

export const ALBUM_MAX = 30;
const DB = 'smash-photos', STORE = 'shots';

/* ───────── 보관 (IndexedDB) ───────── */
let dbP = null;
const mem = []; // IndexedDB를 못 쓸 때: { id, blob }
function db() {
  dbP ||= new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
  return dbP;
}
function tx(d, mode, fn) {
  return new Promise((res) => {
    const t = d.transaction(STORE, mode), st = t.objectStore(STORE);
    const out = fn(st);
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = t.onabort = () => res(null);
  });
}
// 새 것이 앞
export async function listShots() {
  const d = await db();
  if (!d) return [...mem].sort((a, b) => b.id - a.id);
  const all = (await tx(d, 'readonly', (st) => st.getAll())) || [];
  return all.sort((a, b) => b.id - a.id);
}
export async function deleteShot(id) {
  const d = await db();
  if (!d) { const i = mem.findIndex((x) => x.id === id); if (i >= 0) mem.splice(i, 1); return; }
  await tx(d, 'readwrite', (st) => st.delete(id));
}
let lastId = 0;
// 찍은 화면(캔버스) → JPEG로 보관, 30장을 넘으면 오래된 것부터 지움
export async function addShot(canvas) {
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
  if (!blob) return null;
  const id = Math.max(Date.now(), lastId + 1);
  lastId = id;
  const rec = { id, blob, w: canvas.width, h: canvas.height };
  const d = await db();
  if (!d) mem.push(rec);
  else await tx(d, 'readwrite', (st) => st.put(rec));
  const all = await listShots();
  for (const old of all.slice(ALBUM_MAX)) await deleteShot(old.id);
  albumCount = Math.min(all.length, ALBUM_MAX);
  onCount?.(albumCount);
  return rec;
}
let albumCount = 0, onCount = null;
export function watchCount(fn) { onCount = fn; listShots().then((a) => { albumCount = a.length; fn(albumCount); }); }

/* ───────── 저장·복사 (사진 찍기 저장 창도 같이 씀) ───────── */
const two = (n) => String(n).padStart(2, '0');
export function fileName(d = new Date(), ext = 'png') {
  return `smash-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${ext}`;
}
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  hud.toast('사진을 저장했어요 (다운로드 폴더)', 2000);
}
// blobP = Blob 또는 Promise<Blob> (사파리는 '누른 순간'에 Promise로 넘겨야 함). 클립보드는 PNG만 받는 브라우저가 많아 PNG로 바꿔 넣음
export async function copyBlob(blobP) {
  try {
    const png = Promise.resolve(blobP).then((b) => (b.type === 'image/png' ? b : toPng(b)));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    hud.toast(QUIET_M ? '복사했어요. 단톡방에 붙여 넣으세요' : '복사했어요 · 단톡방에 붙여 넣기(Ctrl+V) 하세요', 2400);
  } catch {
    hud.toast('이 브라우저는 사진 복사가 안 돼요 · [사진 저장]을 눌러 주세요', 2800);
  }
}
async function toPng(blob) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  bmp.close?.();
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

/* ───────── 앨범 창 ───────── */
const el = document.createElement('div');
el.id = 'photo-album';
el.className = 'photo-album hidden';
el.innerHTML = `
  <div class="pa-card">
    <div class="pa-head"><b>${ic('image')} 앨범 <small class="pa-n"></small></b>
      <span class="pa-tools"><button class="pa-4cut" type="button">${ic('fourcut')} 네컷 만들기</button><button class="pa-close" type="button" aria-label="앨범 닫기">${ic('x')}</button></span></div>
    <p class="pa-note">이 기기에 최근 ${ALBUM_MAX}장까지 보관돼요 · 다른 기기에서는 안 보여요</p>
    <div class="pa-pick hidden">
      <span>네컷에 넣을 사진을 <b>순서대로 4장</b> 눌러 주세요 <em class="pa-pn">0/4</em></span>
      <button class="pa-pcancel" type="button">취소</button>
      <button class="pa-pgo" type="button" disabled>${ic('fourcut')} 만들기</button>
    </div>
    <div class="pa-grid"></div>
    <div class="pa-view hidden">
      <img class="pa-img" alt="사진">
      <div class="pa-btns">
        <button class="pa-save" type="button">${ic('save')} 사진 저장</button>
        <button class="pa-copy" type="button">${ic('copy')} 복사</button>
      </div>
      <div class="pa-btns">
        <button class="pa-back" type="button">${ic('back')} 앨범으로</button>
        <button class="pa-del" type="button">${ic('x')} 지우기</button>
      </div>
    </div>
  </div>`;
document.body.appendChild(el);
const q = (s) => el.querySelector(s);
const gridEl = q('.pa-grid'), viewEl = q('.pa-view'), imgEl = q('.pa-img');
// pick: 네컷 고르기 중이면 고른 사진 id 배열(고른 순서), 아니면 null
const al = { open: false, shots: [], urls: new Map(), cur: null, onClose: null, pick: null };

function urlOf(s) {
  if (!al.urls.has(s.id)) al.urls.set(s.id, URL.createObjectURL(s.blob));
  return al.urls.get(s.id);
}
function freeUrls() { for (const u of al.urls.values()) URL.revokeObjectURL(u); al.urls.clear(); }

async function renderGrid() {
  al.shots = await listShots();
  q('.pa-n').textContent = `${al.shots.length}/${ALBUM_MAX}`;
  gridEl.innerHTML = al.shots.length
    ? al.shots.map((s) => `<button type="button" class="pa-th" data-id="${s.id}"><img src="${urlOf(s)}" alt=""><b class="pa-ord"></b></button>`).join('')
    : `<p class="pa-empty">아직 찍은 사진이 없어요 · 셔터를 눌러 찍어 보세요<small>${funLine('album')}</small></p>`;
  gridEl.classList.remove('hidden'); viewEl.classList.add('hidden');
  if (al.pick) al.pick = al.pick.filter((id) => al.shots.some((s) => s.id === id));
  syncPick();
}
// 네컷 고르기: 고른 사진에 순서 번호
function syncPick() {
  const on = !!al.pick;
  el.classList.toggle('picking', on);
  q('.pa-pick').classList.toggle('hidden', !on);
  q('.pa-4cut').classList.toggle('hidden', on);
  gridEl.querySelectorAll('.pa-th').forEach((b) => {
    const n = on ? al.pick.indexOf(Number(b.dataset.id)) + 1 : 0;
    b.classList.toggle('picked', n > 0);
    b.querySelector('.pa-ord').textContent = n || '';
  });
  if (!on) return;
  q('.pa-pn').textContent = `${al.pick.length}/4`;
  q('.pa-pgo').disabled = al.pick.length !== 4;
}
function startPick() {
  if (al.shots.length < 4) { hud.toast(`네컷은 사진이 4장 있어야 만들 수 있어요 (지금 ${al.shots.length}장)`, 2600); return; }
  al.pick = [];
  renderGrid();
}
function togglePick(id) {
  const i = al.pick.indexOf(id);
  if (i >= 0) al.pick.splice(i, 1); // 다시 누르면 빠지고, 뒤 번호가 당겨짐
  else if (al.pick.length >= 4) { hud.toast('4장까지 고를 수 있어요 · 고른 사진을 다시 누르면 빠져요', 2200); return; }
  else al.pick.push(id);
  syncPick();
}
function goFourCut() {
  if (al.pick?.length !== 4) return;
  const shots = al.pick.map((id) => al.shots.find((s) => s.id === id));
  openFourCut(shots, () => {}); // 닫으면 고르던 앨범 그대로 (다른 사진으로 바꿔 다시 만들 수 있게)
}
function showOne(id) {
  const s = al.shots.find((x) => x.id === id);
  if (!s) return;
  al.cur = s;
  imgEl.src = urlOf(s);
  gridEl.classList.add('hidden'); viewEl.classList.remove('hidden');
}

// onClose: 닫을 때 부를 것 (사진 찍기 화면으로 돌아가기)
export function openAlbum(onClose = null) {
  if (al.open) return;
  al.open = true; al.onClose = onClose;
  el.classList.remove('hidden');
  document.body.classList.add('photo-cover'); // 3D 쉬기 (main.js)
  renderGrid();
}
export function closeAlbum() {
  if (!al.open) return;
  if (fourCutOpen()) closeFourCut();
  al.open = false; al.cur = null; al.pick = null;
  el.classList.add('hidden');
  document.body.classList.remove('photo-cover');
  freeUrls();
  const f = al.onClose; al.onClose = null; f?.();
}
export const albumOpen = () => al.open;
registerAddon({ id: 'album', yieldTo: () => { if (al.open) { al.onClose = null; closeAlbum(); } } }); // ⚡ 보는 중에 매칭되면 닫힘

q('.pa-close').addEventListener('click', () => { playUI('click'); closeAlbum(); });
gridEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  playUI('click');
  if (al.pick) togglePick(Number(b.dataset.id)); else showOne(Number(b.dataset.id));
});
q('.pa-4cut').addEventListener('click', () => { playUI('click'); startPick(); });
q('.pa-pcancel').addEventListener('click', () => { playUI('click'); al.pick = null; syncPick(); });
q('.pa-pgo').addEventListener('click', () => { playUI('click'); goFourCut(); });
q('.pa-back').addEventListener('click', () => { playUI('click'); renderGrid(); });
imgEl.addEventListener('click', () => {
  if (!al.cur) return;
  playUI('click');
  openLightbox({ src: urlOf(al.cur), type: 'image', alt: '앨범 사진', caption: QUIET_M ? '바깥을 누르면 닫혀요' : 'Esc 또는 바깥 클릭으로 닫기' });
});
q('.pa-save').addEventListener('click', () => { if (!al.cur) return; playUI('click'); saveBlob(al.cur.blob, fileName(new Date(al.cur.id), 'jpg')); });
q('.pa-copy').addEventListener('click', () => { if (!al.cur) return; playUI('click'); copyBlob(al.cur.blob); });
q('.pa-del').addEventListener('click', async () => {
  if (!al.cur) return;
  playUI('click');
  await deleteShot(al.cur.id);
  const u = al.urls.get(al.cur.id); if (u) { URL.revokeObjectURL(u); al.urls.delete(al.cur.id); }
  al.cur = null;
  await renderGrid();
  onCount?.(al.shots.length);
});
addEventListener('keydown', (e) => {
  if (!al.open || e.code !== 'Escape') return;
  e.stopImmediatePropagation(); // 사진 찍기 화면(photoCam)의 Esc까지 가지 않게 (이 파일이 먼저 불려서 먼저 등록됨)
  if (lightboxOpen()) closeLightbox(); // 크게 보기만 닫기
  else if (!viewEl.classList.contains('hidden')) renderGrid();
  else if (al.pick) { al.pick = null; syncPick(); }
  else closeAlbum();
}, true);

export const albumDebug = { listShots, openAlbum, closeAlbum, get open() { return al.open; }, get pick() { return al.pick; } };
