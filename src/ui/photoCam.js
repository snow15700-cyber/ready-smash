// 📸 사진 찍기 (docs/dev/xmas.md 7단계) — 연말이 끝나도 남는 기능
// 7-1: 왼쪽 아래 [사진] → 광장 버튼·채팅을 숨기고 뷰파인더만 → 셔터(찰칵 + 하얀 번쩍) → 바로 저장·복사 창 (사용자 확정 12/9)
// 카메라는 광장 카메라 그대로(끌어서 돌리기 · 휠/두 손가락으로 당기기, 끝까지 당기면 1인칭 · 걸어서 자리 옮기기).
// 사진 = 3D 캔버스만(버튼·글자 없이). 3D를 그린 바로 뒤(main.js photoAfterRender)에 옮겨 담아서 preserveDrawingBuffer 없이도 찍힌다.
// 켜지 않으면 매 프레임 하는 일 0 (photoAfterRender가 바로 돌아감).
import { playUI } from '../audio.js';
import { ic } from '../icons.js';
import { fishDebug } from './fishing.js';
import { hud } from './hud.js';
import { curScreen } from './screen.js';
import { $, game, world } from './state.js';

const ph = { on: false, want: false, blob: null, url: '' };
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;

// 화면 조각 (body 맨 끝에 한 번)
const el = document.createElement('div');
el.id = 'photo-cam';
el.className = 'photo-cam hidden';
el.innerHTML = `
  <div class="pc-frame"><i></i><i></i><i></i><i></i></div>
  <p class="pc-tip">${IS_TOUCH ? '손가락으로 돌리기 · 두 손가락으로 당기기' : '끌어서 돌리기 · 휠로 당기기(끝까지 = 1인칭) · 걸어서 자리 옮기기'}</p>
  <button class="pc-close" type="button" aria-label="사진 찍기 끝내기">${ic('x')}</button>
  <button class="pc-shutter" type="button" aria-label="찍기"><b></b></button>
  <div class="pc-flash"></div>
  <div class="pc-result hidden">
    <div class="pc-card">
      <img class="pc-img" alt="찍은 사진">
      <div class="pc-btns">
        <button class="pc-save" type="button">${ic('save')} 사진 저장</button>
        <button class="pc-copy" type="button">${ic('copy')} 복사</button>
      </div>
      <button class="pc-again" type="button">${ic('camera')} 다시 찍기</button>
    </div>
  </div>`;
document.body.appendChild(el);
const q = (s) => el.querySelector(s);
const resultEl = q('.pc-result'), imgEl = q('.pc-img'), flashEl = q('.pc-flash');

// 광장에서 아무것도 안 하고 있을 때만 (경기·낚시·창이 열려 있으면 안 됨)
const canShoot = () => !game && curScreen === 'lobby' && !fishDebug.on;

function open() {
  if (ph.on) return;
  if (!canShoot()) { hud.toast('지금은 사진을 찍을 수 없어요', 1800); return; }
  ph.on = true;
  document.body.classList.add('photo-on');
  el.classList.remove('hidden');
}
function close() {
  if (!ph.on) return;
  ph.on = ph.want = false;
  hideResult();
  document.body.classList.remove('photo-on');
  el.classList.add('hidden');
}
function hideResult() {
  resultEl.classList.add('hidden');
  el.classList.remove('res');
  if (ph.url) URL.revokeObjectURL(ph.url);
  ph.url = ''; ph.blob = null;
}

function shoot() {
  if (!ph.on || ph.want || !resultEl.classList.contains('hidden')) return;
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
  c.toBlob((b) => {
    if (!b || !ph.on) return;
    ph.blob = b; ph.url = URL.createObjectURL(b);
    imgEl.src = ph.url;
    resultEl.classList.remove('hidden');
    el.classList.add('res');
  }, 'image/png');
}

const two = (n) => String(n).padStart(2, '0');
function fileName() {
  const d = new Date();
  return `smash-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;
}
function save() {
  if (!ph.url) return;
  playUI('click');
  const a = document.createElement('a');
  a.href = ph.url; a.download = fileName();
  document.body.appendChild(a); a.click(); a.remove();
  hud.toast('사진을 저장했어요 (다운로드 폴더)', 2000);
}
async function copy() {
  if (!ph.blob) return;
  playUI('click');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': ph.blob })]);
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
addEventListener('keydown', (e) => {
  if (!ph.on || e.code !== 'Escape') return;
  e.stopPropagation();
  if (!resultEl.classList.contains('hidden')) hideResult(); else close();
}, true);

export const photoDebug = { get on() { return ph.on; }, open, close, shoot };
