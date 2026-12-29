// 🧪 김제빵 연습 화면의 테스트용 조절판 (docs/dev/gameplay-spin.md 5장). 값·규칙은 src/spinLab.js
// 내 PC·개발·미리보기에서만 뜬다. 바꾼 값은 다음 공부터 적용.
import { LAB_DEF, LAB_ENV, LAB_KNOBS, lab, labCustom, mySpeed, resetLab, saveLab } from '../spinLab.js';
import { IS_MOBILE, game } from './state.js';

const GROUPS = [['스핀 (9시·3시)', ['spinAng', 'spinT', 'spinH', 'bend']], ['빠르게 휘둘렀을 때', ['fastPow', 'spinPow', 'bendPow']], ['보이기', ['bodyOp', 'padOp', 'ring']]];
const FEEDS = [[null, '평소대로'], ['straight', '직선'], ['spin', '스핀'], ['chance', '찬스볼'], ['smash', '스매시']];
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
      <p class="sl-now"></p>
      <h4>자세와 방향</h4>
      <label class="sl-on"><input type="checkbox" data-chk="front"> 탁구채를 몸 앞에 두기</label>
      <label class="sl-on"><input type="checkbox" data-chk="flip"> 스핀 좌우 뒤집기 <small>9시로 쓸면 오른쪽</small></label>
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
    for (const [name, list] of [['feed', FEEDS]]) {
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
    if (name) { lab[name] = FEEDS[+b.dataset.i][0]; saveLab(); }
    else if (b.dataset.act === 'fold') open = !open;
    else if (b.dataset.act === 'reset') resetLab();
    else if (b.dataset.act === 'copy') {
      const txt = `스핀 조절값 (좌우 뒤집기 ${lab.flip ? '켬' : '끔'}, 몸 앞 자세 ${lab.front ? '켬' : '끔'}, 내 속도 기준 ${mySpeed(IS_MOBILE).at.toFixed(1)})\n` + Object.entries(LAB_KNOBS).map(([k, a]) => `- ${a[4]}: ${a[5](lab[k])} (${k}=${lab[k]}${Math.abs(lab[k] - a[0]) > 1e-9 ? `, 처음 ${a[5](a[0])}` : ''})`).join('\n');
      try { await navigator.clipboard.writeText(txt); b.textContent = '복사했어요'; setTimeout(() => { b.textContent = '값 복사'; }, 1500); }
      catch { window.prompt('아래 글을 복사해 주세요', txt.replace(/\n/g, ' ')); }
    }
    paint();
  });
  paint();
  timer = setInterval(() => {
    if (!el.isConnected) { clearInterval(timer); return; }
    if (!open || !game) return;
    const l = game.lastLocal, r = l?.read;
    $('.sl-now').textContent = !l ? '아직 친 공이 없어요' : !l.up ? '방금: 블록' : `방금: ${l.spin ? `${r?.mx > 0 ? '3시' : '9시'}로 밀어 ${l.spin > 0 ? '오른쪽' : '왼쪽'} 스핀` : ['11시', '12시', '1시'][l.dir + 1] + ' 직선'} · ${l.power ? '빠르게' : '느리게'}${r?.up ? ` (속도 ${r.vel.toFixed(1)} · 내 기준 ${mySpeed(r.touch).at.toFixed(1)})` : ''}`;
  }, 150);
}
