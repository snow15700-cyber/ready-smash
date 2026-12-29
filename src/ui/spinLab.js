// 🧪 김제빵 연습 화면의 테스트용 조절판 (docs/dev/gameplay-spin.md 5장). 값·규칙은 src/spinLab.js
// 내 PC·개발·미리보기에서만 뜬다. 바꾼 값은 다음 공부터 적용.
import { LAB_DEF, LAB_ENV, LAB_KNOBS, lab, labCustom, resetLab, saveLab } from '../spinLab.js';
import { IS_MOBILE, game } from './state.js';

const GROUPS = [['자리', ['back1', 'back2', 'move', 'slow']], ['스핀 공', ['spinT', 'bend', 'minSpin']], ['상대 스핀을 받을 때', ['cutT', 'cutBend', 'addT', 'addBend']], ['스매시·타이밍 원', ['smash', 'ring']]];
const LOCKS = [[null, '자동'], [0, '0단계'], [1, '1단계'], [2, '2단계']];
const FEEDS = [[null, '평소대로'], ['spin', '스핀'], ['chance', '찬스볼'], ['smash', '스매시']];
const HOW = { fast: '직선으로 빠르게', cut: '같은 쪽으로 빠르게', add: '반대쪽으로 스핀 더 세게' };
let open = !IS_MOBILE, timer = 0;

const seg = (name, list) => `<div class="sl-seg" data-seg="${name}">${list.map(([, t], i) => `<button type="button" data-i="${i}">${t}</button>`).join('')}</div>`;

export function closeSpinLab() {
  clearInterval(timer);
  document.getElementById('spinlab')?.remove();
}

export function openSpinLab() {
  closeSpinLab();
  if (!LAB_ENV) return;
  const el = document.createElement('div');
  el.id = 'spinlab';
  el.innerHTML = `
    <button type="button" class="sl-head" data-act="fold"></button>
    <div class="sl-body">
      <label class="sl-on"><input type="checkbox" data-chk="on"> 새 규칙 쓰기 <small>끄면 지금까지의 김제빵</small></label>
      <label class="sl-on"><input type="checkbox" data-chk="counter"> 스핀 받는 법에 따라 다른 공</label>
      <p class="sl-now"></p>
      <h4>내 자리 고정</h4>${seg('lock', LOCKS)}
      <h4>김제빵이 보낼 공</h4>${seg('feed', FEEDS)}
      ${GROUPS.map(([t, ks]) => `<h4>${t}</h4>${ks.map((k) => {
    const [, lo, hi, step, name] = LAB_KNOBS[k];
    return `<label class="sl-row"><span>${name}</span><b data-v="${k}"></b><input type="range" data-k="${k}" min="${lo}" max="${hi}" step="${step}"></label>`;
  }).join('')}`).join('')}
      <p class="sl-warn">바꾼 값으로 친 랠리는 최고 기록과 코인이 남지 않아요.</p>
      <div class="sl-foot"><button type="button" class="main" data-act="copy">값 복사</button><button type="button" data-act="reset">처음 값으로</button></div>
    </div>`;
  document.getElementById('hud').append(el);

  const $ = (q) => el.querySelector(q);
  const paint = () => {
    el.classList.toggle('fold', !open);
    el.classList.toggle('off', !lab.on);
    $('.sl-head').textContent = open ? '테스트 조절판 접기' : '테스트 조절판 열기';
    $('.sl-head').setAttribute('aria-expanded', open);
    el.querySelectorAll('[data-chk]').forEach((c) => { c.checked = lab[c.dataset.chk]; });
    for (const [k, a] of Object.entries(LAB_KNOBS)) {
      $(`[data-k=${k}]`).value = lab[k];
      $(`[data-v=${k}]`).textContent = a[5](lab[k]);
      $(`[data-v=${k}]`).classList.toggle('ch', Math.abs(lab[k] - LAB_DEF[k]) > 1e-9);
    }
    for (const [name, list] of [['lock', LOCKS], ['feed', FEEDS]]) {
      el.querySelectorAll(`[data-seg=${name}] button`).forEach((b, i) => { b.classList.toggle('sel', list[i][0] === lab[name]); b.setAttribute('aria-pressed', list[i][0] === lab[name]); });
    }
    $('.sl-warn').style.visibility = labCustom() ? '' : 'hidden';
  };
  // 조절판을 누르는 것이 스윙이 되지 않게
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) lab[k] = +e.target.value;
    else if (e.target.dataset.chk) lab[e.target.dataset.chk] = e.target.checked;
    else return;
    saveLab();
    paint();
  });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur(); // 스페이스·엔터가 다시 누르지 않게
    const name = b.parentElement.dataset.seg;
    if (name) lab[name] = (name === 'lock' ? LOCKS : FEEDS)[+b.dataset.i][0];
    else if (b.dataset.act === 'fold') open = !open;
    else if (b.dataset.act === 'reset') resetLab();
    else if (b.dataset.act === 'copy') {
      const txt = '스핀 조절값\n' + Object.entries(LAB_KNOBS).map(([k, a]) => `- ${a[4]}: ${a[5](lab[k])} (${k}=${lab[k]}${Math.abs(lab[k] - a[0]) > 1e-9 ? `, 처음 ${a[5](a[0])}` : ''})`).join('\n');
      try { await navigator.clipboard.writeText(txt); b.textContent = '복사했어요'; setTimeout(() => { b.textContent = '값 복사'; }, 1500); }
      catch { window.prompt('아래 글을 복사해 주세요', txt.replace(/\n/g, ' ')); }
    }
    paint();
  });
  paint();
  timer = setInterval(() => {
    if (!el.isConnected) { clearInterval(timer); return; }
    if (!open || !game) return;
    const L = game.levels || [0, 0], sp = game.lastLocal?.spin, how = HOW[game.lastLocal?.counter];
    $('.sl-now').textContent = `나 ${L[0]}단계 · 김제빵 ${L[1]}단계 · 방금 내 스핀 ${sp == null ? '-' : sp ? `${sp > 0 ? '오른쪽' : '왼쪽'} ${Math.round(Math.abs(sp) * 100)}%` : '없음'}${how ? ` · ${how}` : ''}`;
  }, 150);
}
