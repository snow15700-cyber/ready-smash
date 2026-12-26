// 📸 사진 찍기 (docs/dev/xmas.md 7단계) — 연말이 끝나도 남는 기능
// 7-1: 왼쪽 아래 [사진] → 광장 버튼·채팅을 숨기고 뷰파인더만 → 셔터(찰칵 + 하얀 번쩍) → 바로 저장·복사 창 (사용자 확정 12/9)
// 사진 = 3D 캔버스만(버튼·글자 없이). 3D를 그린 바로 뒤(main.js photoAfterRender)에 옮겨 담아서 preserveDrawingBuffer 없이도 찍힌다.
// 7-2: 🤳 셀카(카메라가 내 앞 약간 위, 끌기 = 내 둘레 돌기 · 휠 = 멀리/가까이) + 포즈 줄
//      (내 4칸 = 친구들 화면에도 · 나머지 가진 감정표현 = 내 화면에서만) · ⏱ 3초 타이머 · 🏷 이름표 숨기기(scene.js setNameTagsHidden)
// 7-3a (12/10 사용자 확정): 📷 후면 = 늘 1인칭(내 눈에 보이는 풍경, 내가 나오는 사진은 셀카에서 둘레를 돌아 찍음) + 휠·두 손가락 = 망원 줌(×1~×4)
//      · 찍은 사진은 이 기기 앨범(ui/photoAlbum.js)에 최근 30장 자동 보관 · [앨범] 버튼 (폴라로이드는 버리고 7-3b 네컷으로)
// 📱 찍는 동안 손에 폰을 듦(친구들에게도 보임) → ui/photoPhone.js
// 🏘️ 찍는 곳(at) = 광장(plazaAt) | 겨울 마을(home/plazaHome.js의 photoAt → openPhoto(곳)). 화면·앨범·폰은 같이 쓰고 카메라·그림판만 곳마다 다름 (village.md 29장)
// 켜지 않으면 매 프레임 하는 일 0 (photoAfterRender·photoFocus가 바로 돌아감).
import { account, myEquip } from '../account.js';
import { playCountdown, playUI } from '../audio.js';
import { ic } from '../icons.js';
import { ITEM, emoteSlots, swatch } from '../items.js';
import { PLAZA } from '../arena-plaza.js';
import { CAM } from '../plazaView.js';
import { setNameTagsHidden } from '../scene.js';
import { fishDebug } from './fishing.js';
import { hud } from './hud.js';
import { ALBUM_MAX, addShot, copyBlob, fileName, openAlbum, saveBlob, watchCount } from './photoAlbum.js';
import { plazaApi } from './plazaAddons.js';
import { doEmote } from './plazaEmote.js';
import { curScreen } from './screen.js';
import { $, QUIET_M, esc, game, world } from './state.js';
import { enableWheelX } from '../util.js';

// mode: 'back' 후면(1인칭) | 'self' 셀카 (이 탭에서 마지막으로 쓴 것) · timer: 3초 타이머 켬 · noTags: 이름표 숨김
// zoom: 후면 망원 배율 · wasFp: 사진 찍기를 열기 전에 1인칭이었는지(닫으면 그대로) · shot: 방금 찍은 화면(캔버스)
const ph = { on: false, want: false, shot: null, mode: 'back', timer: false, noTags: false, cd: 0, cdT: null, yaw0: 0, zoom: 1, wasFp: false };
const ZOOM_MAX = 4;
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;

// 화면 조각 (body 맨 끝에 한 번)
const el = document.createElement('div');
el.id = 'photo-cam';
el.className = 'photo-cam hidden';
el.innerHTML = `
  <div class="pc-frame"><i></i><i></i><i></i><i></i></div>
  <p class="pc-tip"></p>
  <p class="pc-zoom hidden"></p>
  <button class="pc-close" type="button" aria-label="사진 찍기 끝내기">${ic('x')}</button>
  <div class="pc-poses hidden"></div>
  <div class="pc-bar">
    <div class="pc-modes">
      <button class="pc-mode" type="button" data-mode="self">${ic('smile')}<span>셀카</span></button>
      <button class="pc-mode" type="button" data-mode="back">${ic('camera')}<span>후면</span></button>
    </div>
    <button class="pc-shutter" type="button" aria-label="찍기"><b></b></button>
    <div class="pc-opts">
      <button class="pc-opt pc-timer" type="button">${ic('timer')}<span>3초</span></button>
      <button class="pc-opt pc-tags" type="button">${ic('tag')}<span>이름표</span></button>
      <button class="pc-opt pc-album" type="button">${ic('image')}<span>앨범</span><b class="pc-n"></b></button>
    </div>
  </div>
  <div class="pc-count"></div>
  <div class="pc-flash"></div>
  <div class="pc-result hidden">
    <div class="pc-card">
      <canvas class="pc-out" aria-label="찍은 사진"></canvas>
      <p class="pc-kept">${ic('image')} 앨범에 보관했어요 (최근 ${ALBUM_MAX}장)</p>
      <div class="pc-btns">
        <button class="pc-save" type="button">${ic('save')} 사진 저장</button>
        <button class="pc-copy" type="button">${ic('copy')} 복사</button>
      </div>
      <button class="pc-again" type="button">${ic('camera')} 다시 찍기</button>
    </div>
  </div>`;
document.body.appendChild(el);
const q = (s) => el.querySelector(s);
const resultEl = q('.pc-result'), outEl = q('.pc-out'), flashEl = q('.pc-flash'), posesEl = q('.pc-poses'), countEl = q('.pc-count'), zoomEl = q('.pc-zoom');
const TIPS = {
  back: IS_TOUCH ? '내 눈으로 보는 풍경 · 손가락으로 둘러보기 · 두 손가락으로 당겨 찍기' : '내 눈으로 보는 풍경 · 끌어서 둘러보기 · 휠로 당겨 찍기 · 걸어서 자리 옮기기',
  self: IS_TOUCH ? '손가락으로 내 둘레 돌기 · 두 손가락으로 멀리/가까이 · 아래 포즈를 눌러 보세요' : '끌어서 내 둘레 돌기 · 휠로 멀리/가까이 · 아래 포즈를 눌러 보세요',
};
if (QUIET_M) { TIPS.back = '끌어서 둘러보고, 두 손가락으로 당겨 찍어요'; TIPS.self = '끌어서 내 둘레를 돌고, 두 손가락으로 멀리·가까이'; }
watchCount((n) => { q('.pc-n').textContent = n ? String(n) : ''; });

// 찍는 곳: { ok() 지금 찍어도 되나, no 안 될 때 안내, canvas(), start(), mode('self'|'back'), zoom(배율), hook(fn|null), end(), emote(동작) }
const plazaAt = {
  ok: () => !game && curScreen === 'lobby' && !fishDebug.on && !plazaApi.view?.riding, // 광장에서 아무것도 안 하고 있을 때만 (경기·낚시·창이 열려 있으면 안 됨)
  canvas: () => world.renderer.domElement,
  start() { ph.wasFp = !!plazaApi.view?.isFirstPerson(); },
  mode(m) {
    const v = plazaApi.view;
    if (m === 'back') { v?.setFirstPerson(true); return; }
    if (v?.isFirstPerson()) v.setFirstPerson(false, CAM.fpRestoreDist); // 셀카는 늘 내가 보이게
    ph.yaw0 = v?.cam.yaw ?? 0; // 여기서부터 끈 만큼 내 둘레를 돈다
  },
  zoom: (k) => plazaApi.view?.setZoom(k),
  hook: (fn) => plazaApi.view?.setZoomHook(fn),
  end() { const v = plazaApi.view; if (v && v.isFirstPerson() !== ph.wasFp) v.setFirstPerson(ph.wasFp, CAM.fpRestoreDist); }, // 원래 보던 시점으로
  emote: doEmote,
};
let at = plazaAt;

export function openPhoto(where = plazaAt) {
  if (ph.on) return;
  if (!where.ok()) { hud.toast(where.no || '지금은 사진을 찍을 수 없어요', 1800); return; }
  at = where;
  ph.on = true;
  at.start();
  document.body.classList.add('photo-on');
  el.classList.remove('hidden');
  setMode(ph.mode);
  setNameTagsHidden(ph.noTags);
  renderOpts();
  plazaApi.sendInfo?.(); // 📱 친구들 화면에서 폰을 듦 (ui/photoPhone.js)
}
export function closePhoto() {
  if (!ph.on) return;
  ph.on = ph.want = false;
  stopCount();
  hideResult();
  setNameTagsHidden(false);
  setZoomOn(false);
  at.end();
  at = plazaAt;
  document.body.classList.remove('photo-on');
  el.classList.add('hidden');
  plazaApi.sendInfo?.(); // 📱 폰 내려놓기
}

// 📷 후면 망원 줌: 휠·두 손가락 → 배율 (1인칭 화각을 좁힘)
function setZoom(k) {
  ph.zoom = Math.min(ZOOM_MAX, Math.max(1, k));
  if (ph.zoom < 1.03) ph.zoom = 1;
  at.zoom(ph.zoom);
  zoomEl.textContent = `×${ph.zoom.toFixed(1)}`;
  zoomEl.classList.toggle('hidden', ph.zoom === 1);
}
function setZoomOn(on) {
  at.hook(on ? (f) => setZoom(ph.zoom * f) : null);
  if (!on) ph.zoom = 1;
  setZoom(ph.zoom);
}

// 📷 후면(1인칭 고정) ↔ 🤳 셀카
function setMode(m) {
  ph.mode = m;
  if (!ph.on) return; // 열기 전이면 기억만
  if (m === 'self') setZoomOn(false);
  at.mode(m);
  if (m === 'self') renderPoses(); else setZoomOn(true);
  posesEl.classList.toggle('hidden', m !== 'self');
  for (const b of el.querySelectorAll('.pc-mode')) b.classList.toggle('on', b.dataset.mode === m);
  const tip = q('.pc-tip'); tip.textContent = TIPS[m];
  if (QUIET_M) { tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = ''; } // 📱 안내 글은 잠깐 떴다 사라짐 (모드를 바꾸면 다시)
  plazaApi.sendInfo?.(); // 📱 한 손(셀카) ↔ 두 손(후면)
}
// 📱 지금 폰을 어떻게 드는지 (ui/photoPhone.js): null = 안 듦 · 'self' 한 손 · 'back' 두 손
export const photoHold = () => (ph.on ? ph.mode : null);
function renderOpts() {
  q('.pc-timer').classList.toggle('on', ph.timer);
  q('.pc-tags').classList.toggle('on', ph.noTags);
  q('.pc-tags span').textContent = ph.noTags ? '이름표 숨김' : '이름표';
}

// 매 프레임 (ui/plaza.js → plazaWinCam windowFrame의 photo): 셀카 카메라 자리, 아니면 null
// 셀카: 내가 보는 쪽 앞, 셀카봉 높이에서 내 얼굴을 본다. 끌기(cam.yaw·pitch) = 내 둘레 돌기·높이, 휠(cam.dist) = 멀리/가까이
// 후면: 1인칭이 풀렸으면 다시 1인칭으로
export function photoFocus() {
  if (!ph.on || at !== plazaAt) return null;
  const v = plazaApi.view;
  if (ph.mode === 'back') { if (v && !v.isFirstPerson()) v.setFirstPerson(true); return null; }
  const me = v?.figs.get(plazaApi.myId());
  if (!me?.disp) return null;
  if (v.isFirstPerson()) v.setFirstPerson(false, CAM.minDist); // 휠을 끝까지 당겨도 1인칭으로 안 감
  const a = me.yaw + (v.cam.yaw - ph.yaw0);
  const fx = -Math.sin(a), fz = -Math.cos(a); // 내 앞쪽
  const R = 1.8 + (v.cam.dist - CAM.minDist) * 0.3; // 3.2 → 1.8m · 8.5(처음) → 3.4m · 15 → 5.3m (옆 친구들까지 들어오게)
  const pitch = Math.min(0.9, Math.max(-0.05, v.cam.pitch - 0.12));
  const x = me.disp[0], z = me.disp[1];
  const lookY = (PLAZA.heightAt?.(x, z) || 0) + 0.95; // 가슴 높이를 가운데로 → 얼굴은 조금 위, 발까지 (계단·데크·낚시 판도)
  return { pos: [x + fx * Math.cos(pitch) * R, lookY + Math.sin(pitch) * R + 0.15, z + fz * Math.cos(pitch) * R], look: [x, lookY, z], rate: 12 };
}

// 포즈 줄: 옷장에서 고른 감정표현 4칸만 (친구들 화면에도 보임 — 12/14 사용자 요청, 탁구 승리 포즈·대어잡이 기념사진과 같게)
function renderPoses() {
  if (!account.loggedIn) { posesEl.innerHTML = '<p class="pc-pmsg">로그인하면 감정표현 포즈를 쓸 수 있어요</p>'; return; }
  const slots = emoteSlots(myEquip()).filter((id) => id && ITEM[id]);
  if (!slots.length) { posesEl.innerHTML = '<p class="pc-pmsg">꾸미기 → 감정표현에서 4칸을 고르면 여기서 포즈를 할 수 있어요</p>'; return; }
  const btn = (it) => `<button type="button" class="pc-pose g-${it.grade} mine" data-emo="${it.emote}" title="${esc(it.name)}">${swatch(it)}<span>${esc(it.name)}</span></button>`;
  posesEl.innerHTML = `<div class="pc-pgrp"><b>내 감정표현 4칸</b><div>${slots.map((id) => btn(ITEM[id])).join('')}</div></div>`;
}

// ⏱ 3초 타이머: 3 · 2 · 1 · 찰칵 (숫자는 화면 글자라 사진에는 안 찍힘). 세는 중에 셔터를 다시 누르면 취소
function stopCount() {
  clearTimeout(ph.cdT); ph.cdT = null; ph.cd = 0;
  countEl.textContent = ''; el.classList.remove('counting');
}
function count(n) {
  if (!ph.on) return;
  if (n === 0) { stopCount(); shootNow(); return; }
  ph.cd = n;
  countEl.textContent = n;
  countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
  playCountdown('beep');
  ph.cdT = setTimeout(() => count(n - 1), 1000);
}
function hideResult() {
  resultEl.classList.add('hidden');
  el.classList.remove('res');
  ph.shot = null;
}

function shoot() {
  if (!ph.on || ph.want || !resultEl.classList.contains('hidden')) return;
  if (ph.cd) { playUI('click'); stopCount(); return; } // 세는 중 → 취소
  if (ph.timer) { el.classList.add('counting'); count(3); return; }
  shootNow();
}
function shootNow() {
  ph.want = true; // 다음 3D 그리기 바로 뒤에 담는다
  playUI('shutter');
  flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
}

// 3D를 그린 바로 뒤에 매 프레임: 광장 = main.js world.render() 뒤 · 마을 = homeView.js drawScene() 뒤(where = 그 찍는 곳)
export function photoAfterRender(where = plazaAt) {
  if (!ph.on) return;
  if (at !== where || !at.ok()) { closePhoto(); return; } // 가게로 걸어가 창이 열리거나 경기·낚시가 시작되면 끝
  if (!ph.want) return;
  ph.want = false;
  const src = at.canvas();
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  ph.shot = c;
  outEl.width = c.width; outEl.height = c.height;
  outEl.getContext('2d').drawImage(c, 0, 0);
  resultEl.classList.remove('hidden');
  el.classList.add('res');
  addShot(c); // 📁 앨범에 자동 보관 (최근 30장)
  import('./missions.js').then((m) => m.reportMissionEvent('xm_photo')).catch(() => {});
}

const outBlob = () => new Promise((res) => outEl.toBlob(res, 'image/png'));
async function save() {
  if (!ph.shot) return;
  playUI('click');
  const b = await outBlob();
  if (b) saveBlob(b, fileName());
}
function copy() {
  if (!ph.shot) return;
  playUI('click');
  copyBlob(outBlob());
}
function showAlbum() {
  playUI('click');
  stopCount();
  el.classList.add('hidden'); // 앨범 창이 화면을 덮는 동안 (닫으면 다시 사진 찍기)
  openAlbum(() => { if (ph.on) el.classList.remove('hidden'); });
}

$('btn-photo').addEventListener('click', () => { playUI('click'); openPhoto(); });
q('.pc-close').addEventListener('click', () => { playUI('click'); closePhoto(); });
q('.pc-shutter').addEventListener('click', shoot);
q('.pc-save').addEventListener('click', save);
q('.pc-copy').addEventListener('click', copy);
q('.pc-again').addEventListener('click', () => { playUI('click'); hideResult(); });
q('.pc-album').addEventListener('click', showAlbum);
for (const b of el.querySelectorAll('.pc-mode')) b.addEventListener('click', () => { if (ph.mode !== b.dataset.mode) { playUI('click'); setMode(b.dataset.mode); } });
q('.pc-timer').addEventListener('click', () => { playUI('click'); ph.timer = !ph.timer; if (!ph.timer) stopCount(); renderOpts(); });
q('.pc-tags').addEventListener('click', () => { playUI('click'); ph.noTags = !ph.noTags; setNameTagsHidden(ph.noTags); renderOpts(); });
posesEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-emo]');
  if (b) at.emote(b.dataset.emo);
});
enableWheelX(posesEl);
addEventListener('keydown', (e) => {
  if (!ph.on || e.code !== 'Escape') return;
  e.stopPropagation();
  if (!resultEl.classList.contains('hidden')) hideResult(); else if (ph.cd) stopCount(); else closePhoto();
}, true);

export const photoDebug = { get on() { return ph.on; }, get mode() { return ph.mode; }, get zoom() { return ph.zoom; }, open: () => openPhoto(), close: closePhoto, shoot, setMode, setZoom };
