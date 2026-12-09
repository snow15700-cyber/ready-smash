// 📸 사진 찍기 (docs/dev/xmas.md 7단계) — 연말이 끝나도 남는 기능
// 7-1: 왼쪽 아래 [사진] → 광장 버튼·채팅을 숨기고 뷰파인더만 → 셔터(찰칵 + 하얀 번쩍) → 바로 저장·복사 창 (사용자 확정 12/9)
// 카메라는 광장 카메라 그대로(끌어서 돌리기 · 휠/두 손가락으로 당기기, 끝까지 당기면 1인칭 · 걸어서 자리 옮기기).
// 사진 = 3D 캔버스만(버튼·글자 없이). 3D를 그린 바로 뒤(main.js photoAfterRender)에 옮겨 담아서 preserveDrawingBuffer 없이도 찍힌다.
// 7-2: 모드 두 가지 — 📷 후면(위 그대로) · 🤳 셀카(카메라가 내 앞 약간 위, 끌기 = 둘레 돌기 · 휠 = 멀리/가까이) + 포즈 줄
//      (내 4칸 = 친구들 화면에도 · 나머지 가진 감정표현 = 내 화면에서만) · ⏱ 3초 타이머 · 🏷 이름표 숨기기(scene.js setNameTagsHidden)
// 7-3: 🎞️ 폴라로이드(셀카·후면 둘 다) — 켜면 가운데 정사각형 안내선, 찍으면 인화지(ui/polaroid.js)에 날짜 + 한 줄 글 + 도장.
//      저장 창에서 글을 쓰면 바로 다시 그림. 🎄 크리스마스 액자는 SEASON_XMAS일 때만 고를 수 있고(그때는 처음부터 크리스마스), 연말 뒤엔 기본만.
// 켜지 않으면 매 프레임 하는 일 0 (photoAfterRender·photoFocus가 바로 돌아감).
import { account, loadShop, myEquip } from '../account.js';
import { playCountdown, playUI } from '../audio.js';
import { ic } from '../icons.js';
import { ITEM, emoteSlots, swatch } from '../items.js';
import { PLAZA } from '../arena-plaza.js';
import { CAM } from '../plazaView.js';
import { setNameTagsHidden } from '../scene.js';
import { SEASON_XMAS } from '../xmas/flag.js';
import { fishDebug } from './fishing.js';
import { hud } from './hud.js';
import { plazaApi } from './plazaAddons.js';
import { drawPolaroid, loadPolaroidFonts, two } from './polaroid.js';
import { doEmote } from './plazaEmote.js';
import { curScreen } from './screen.js';
import { $, esc, game, world } from './state.js';

// mode: 'back' 후면 | 'self' 셀카 (이 탭에서 마지막으로 쓴 것) · timer: 3초 타이머 켬 · noTags: 이름표 숨김
// pola: 폴라로이드 켬 · frame: 'basic' | 'xmas' · caption: 한 줄 글(다음 사진에도 그대로) · shot: 찍은 화면 그대로(캔버스)
const ph = { on: false, want: false, shot: null, mode: 'back', timer: false, noTags: false, cd: 0, cdT: null, yaw0: 0,
  pola: false, frame: SEASON_XMAS ? 'xmas' : 'basic', caption: '' };
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;

// 화면 조각 (body 맨 끝에 한 번)
const el = document.createElement('div');
el.id = 'photo-cam';
el.className = 'photo-cam hidden';
el.innerHTML = `
  <div class="pc-frame"><i></i><i></i><i></i><i></i></div>
  <div class="pc-sq"></div>
  <p class="pc-tip">${IS_TOUCH ? '손가락으로 돌리기 · 두 손가락으로 당기기' : '끌어서 돌리기 · 휠로 당기기(끝까지 = 1인칭) · 걸어서 자리 옮기기'}</p>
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
      <button class="pc-opt pc-pola" type="button">${ic('image')}<span>폴라로이드</span></button>
    </div>
  </div>
  <div class="pc-count"></div>
  <div class="pc-flash"></div>
  <div class="pc-result hidden">
    <div class="pc-card">
      <canvas class="pc-out" aria-label="찍은 사진"></canvas>
      <div class="pc-polabox hidden">
        <input class="pc-cap" type="text" maxlength="24" placeholder="한 줄 남기기 (예: 쉬는 시간 단체샷!)" autocomplete="off" />
        ${SEASON_XMAS ? `<div class="pc-frames"><button type="button" data-frame="basic">기본 액자</button><button type="button" data-frame="xmas">🎄 크리스마스 액자</button></div>` : ''}
      </div>
      <div class="pc-btns">
        <button class="pc-save" type="button">${ic('save')} 사진 저장</button>
        <button class="pc-copy" type="button">${ic('copy')} 복사</button>
      </div>
      <button class="pc-again" type="button">${ic('camera')} 다시 찍기</button>
    </div>
  </div>`;
document.body.appendChild(el);
const q = (s) => el.querySelector(s);
const resultEl = q('.pc-result'), outEl = q('.pc-out'), capEl = q('.pc-cap'), flashEl = q('.pc-flash'), posesEl = q('.pc-poses'), countEl = q('.pc-count');
const TIPS = {
  back: IS_TOUCH ? '손가락으로 돌리기 · 두 손가락으로 당기기' : '끌어서 돌리기 · 휠로 당기기(끝까지 = 1인칭) · 걸어서 자리 옮기기',
  self: IS_TOUCH ? '손가락으로 내 둘레 돌기 · 두 손가락으로 멀리/가까이 · 아래 포즈를 눌러 보세요' : '끌어서 내 둘레 돌기 · 휠로 멀리/가까이 · 아래 포즈를 눌러 보세요',
};

// 광장에서 아무것도 안 하고 있을 때만 (경기·낚시·창이 열려 있으면 안 됨)
const canShoot = () => !game && curScreen === 'lobby' && !fishDebug.on;

function open() {
  if (ph.on) return;
  if (!canShoot()) { hud.toast('지금은 사진을 찍을 수 없어요', 1800); return; }
  ph.on = true;
  document.body.classList.add('photo-on');
  el.classList.remove('hidden');
  setMode(ph.mode);
  setNameTagsHidden(ph.noTags);
  renderOpts();
}
function close() {
  if (!ph.on) return;
  ph.on = ph.want = false;
  stopCount();
  hideResult();
  setNameTagsHidden(false);
  document.body.classList.remove('photo-on');
  el.classList.add('hidden');
}

// 📷 후면 ↔ 🤳 셀카
function setMode(m) {
  ph.mode = m;
  const v = plazaApi.view;
  if (m === 'self') {
    if (v?.isFirstPerson()) v.setFirstPerson(false, CAM.fpRestoreDist); // 셀카는 늘 내가 보이게
    ph.yaw0 = v?.cam.yaw ?? 0; // 여기서부터 끈 만큼 내 둘레를 돈다
    renderPoses();
  }
  posesEl.classList.toggle('hidden', m !== 'self');
  for (const b of el.querySelectorAll('.pc-mode')) b.classList.toggle('on', b.dataset.mode === m);
  q('.pc-tip').textContent = TIPS[m];
}
function renderOpts() {
  q('.pc-timer').classList.toggle('on', ph.timer);
  q('.pc-tags').classList.toggle('on', ph.noTags);
  q('.pc-tags span').textContent = ph.noTags ? '이름표 숨김' : '이름표';
  q('.pc-pola').classList.toggle('on', ph.pola);
  el.classList.toggle('pola', ph.pola); // 가운데 정사각형 안내선
}

// 🤳 셀카 카메라 자리 (ui/plaza.js → plazaWinCam windowFrame이 매 프레임 setFocus). 셀카가 아니면 null
// 내가 보는 쪽 앞, 셀카봉 높이에서 내 얼굴을 본다. 끌기(cam.yaw·pitch) = 내 둘레 돌기·높이, 휠(cam.dist) = 멀리/가까이
export function photoFocus() {
  if (!ph.on || ph.mode !== 'self') return null;
  const v = plazaApi.view, me = v?.figs.get(plazaApi.myId());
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

// 포즈 줄: 내 4칸(친구들 화면에도 보임) | 나머지 가진 감정표현(내 화면에서만)
function renderPoses() {
  if (!account.loggedIn) { posesEl.innerHTML = '<p class="pc-pmsg">로그인하면 감정표현 포즈를 쓸 수 있어요</p>'; return; }
  if (!account.shop) { posesEl.innerHTML = '<p class="pc-pmsg">감정표현 불러오는 중…</p>'; loadShop().then(() => { if (ph.on && ph.mode === 'self') renderPoses(); }); return; }
  const slots = emoteSlots(myEquip()).filter(Boolean);
  const rest = Object.values(ITEM).filter((it) => it.cat === 'emote' && account.shop.owned.has(it.id) && !slots.includes(it.id)).sort((a, b) => (a.no || 0) - (b.no || 0));
  const btn = (it, mine) => `<button type="button" class="pc-pose g-${it.grade}${mine ? ' mine' : ''}" data-emo="${it.emote}" title="${esc(it.name)}${mine ? '' : ' (내 화면에서만)'}">${swatch(it)}<span>${esc(it.name)}</span></button>`;
  if (!slots.length && !rest.length) { posesEl.innerHTML = '<p class="pc-pmsg">아직 가진 감정표현이 없어요 · 뽑기에서 얻을 수 있어요</p>'; return; }
  posesEl.innerHTML = (slots.length ? `<div class="pc-pgrp"><b>내 4칸 · 친구들도 보여요</b><div>${slots.map((id) => btn(ITEM[id], true)).join('')}</div></div>` : '')
    + (rest.length ? `<div class="pc-pgrp"><b>다른 포즈 · 내 화면에서만</b><div>${rest.map((it) => btn(it, false)).join('')}</div></div>` : '');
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
// 저장 창 사진 다시 그리기 (폴라로이드면 인화지에, 아니면 찍은 그대로)
function renderOut() {
  if (!ph.shot) return;
  const src = ph.pola ? drawPolaroid(ph.shot, { caption: ph.caption, frame: SEASON_XMAS ? ph.frame : 'basic' }) : ph.shot;
  outEl.width = src.width; outEl.height = src.height;
  outEl.getContext('2d').drawImage(src, 0, 0);
  for (const b of el.querySelectorAll('[data-frame]')) b.classList.toggle('on', b.dataset.frame === ph.frame);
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

// main.js: world.render() 바로 뒤에 매 프레임
export function photoAfterRender() {
  if (!ph.on) return;
  if (!canShoot()) { close(); return; } // 가게로 걸어가 창이 열리거나 경기·낚시가 시작되면 끝
  if (!ph.want) return;
  ph.want = false;
  const src = world.renderer.domElement;
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  ph.shot = c;
  q('.pc-polabox').classList.toggle('hidden', !ph.pola);
  capEl.value = ph.caption;
  renderOut();
  resultEl.classList.remove('hidden');
  el.classList.add('res');
  if (ph.pola) loadPolaroidFonts().then(() => { if (ph.shot === c) renderOut(); }); // 글꼴이 늦게 오면 한 번 더
}

function fileName() {
  const d = new Date();
  return `smash-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;
}
const outBlob = () => new Promise((res) => outEl.toBlob(res, 'image/png'));
async function save() {
  if (!ph.shot) return;
  playUI('click');
  const b = await outBlob();
  if (!b) return;
  const url = URL.createObjectURL(b), a = document.createElement('a');
  a.href = url; a.download = fileName();
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  hud.toast('사진을 저장했어요 (다운로드 폴더)', 2000);
}
async function copy() {
  if (!ph.shot) return;
  playUI('click');
  try {
    // 그림을 약속(Promise)으로 넘겨야 사파리도 '누른 순간'으로 쳐 줌
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': outBlob() })]);
    hud.toast('복사했어요 · 단톡방에 붙여 넣기(Ctrl+V) 하세요', 2400);
  } catch {
    hud.toast('이 브라우저는 사진 복사가 안 돼요 · [사진 저장]을 눌러 주세요', 2800);
  }
}

$('btn-photo').addEventListener('click', () => { playUI('click'); open(); });
q('.pc-close').addEventListener('click', () => { playUI('click'); close(); });
q('.pc-shutter').addEventListener('click', shoot);
q('.pc-save').addEventListener('click', save);
q('.pc-copy').addEventListener('click', copy);
q('.pc-again').addEventListener('click', () => { playUI('click'); hideResult(); });
for (const b of el.querySelectorAll('.pc-mode')) b.addEventListener('click', () => { if (ph.mode !== b.dataset.mode) { playUI('click'); setMode(b.dataset.mode); } });
q('.pc-timer').addEventListener('click', () => { playUI('click'); ph.timer = !ph.timer; if (!ph.timer) stopCount(); renderOpts(); });
q('.pc-tags').addEventListener('click', () => { playUI('click'); ph.noTags = !ph.noTags; setNameTagsHidden(ph.noTags); renderOpts(); });
q('.pc-pola').addEventListener('click', () => { playUI('click'); ph.pola = !ph.pola; renderOpts(); if (ph.pola) loadPolaroidFonts(); });
capEl.addEventListener('input', () => { ph.caption = capEl.value; renderOut(); });
capEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') capEl.blur(); if (e.key !== 'Escape') e.stopPropagation(); }); // 글 쓰는 동안 광장 단축키 안 먹게
for (const b of el.querySelectorAll('[data-frame]')) b.addEventListener('click', () => { playUI('click'); ph.frame = b.dataset.frame; renderOut(); });
posesEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-emo]');
  if (b) doEmote(b.dataset.emo, { anyOwned: true });
});
addEventListener('keydown', (e) => {
  if (!ph.on || e.code !== 'Escape') return;
  e.stopPropagation();
  if (!resultEl.classList.contains('hidden')) hideResult(); else if (ph.cd) stopCount(); else close();
}, true);

export const photoDebug = { get on() { return ph.on; }, get mode() { return ph.mode; }, open, close, shoot, setMode };
