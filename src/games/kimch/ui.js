// 🍞 챌린지 창·글 (docs/dev/kimch.md 1장) — '조용한 모양'(design.md 0장). 모양은 styles/quietKim.css
import { $, esc, IS_MOBILE } from '../../ui/state.js';
import { playUI } from '../../audio.js';
import { setKeyGuard } from '../../ui/keyGuard.js';
import { LAST, SHOWN, STAGES, LESSON_COINS } from './brain.js';
import { LESSONS } from './lessons.js';
import { prog } from './progress.js';

const el = (id, parent = document.body) => { let e = $(id); if (!e) { e = document.createElement('div'); e.id = id; e.hidden = true; parent.append(e); e.addEventListener('pointerdown', (x) => { if (x.target.closest('button, .kc-box')) x.stopPropagation(); }); } return e; };
const fit = () => { const w = innerWidth, h = innerHeight; document.documentElement.style.setProperty('--kc-s', IS_MOBILE ? 1 : Math.max(0.68, Math.min(1.25, w / 1600, h / 900)).toFixed(3)); };
fit(); addEventListener('resize', fit);

const RED = (n) => n > SHOWN;
export const shownStages = () => (prog().stage >= SHOWN ? LAST : SHOWN); // 8단계를 깨야 9·10단계가 보임

let closeFn = null;
export function closeWin() { const w = $('kc-win'); if (w) { w.hidden = true; w.innerHTML = ''; } setKeyGuard(null); closeFn = null; }
// acts = [{ t, main, fn }] — 첫 단추에 초점(Enter). onEsc = Esc·✕
function openWin(html, acts, onEsc, cls = '') {
  const w = el('kc-win'); w.className = cls; w.hidden = false;
  w.innerHTML = `<div class="kc-box" role="dialog" aria-modal="true">${html}<div class="kc-acts">${acts.map((a, i) => `<button type="button" data-i="${i}" class="${a.main ? 'kc-main' : a.text ? 'kc-text' : 'kc-rim'}">${a.t}</button>`).join('')}</div></div>`;
  w.querySelectorAll('.kc-acts [data-i]').forEach((b) => b.addEventListener('click', () => { playUI('click'); acts[+b.dataset.i].fn(); }));
  closeFn = onEsc;
  setKeyGuard((e) => { if (e.key === 'Escape') { e.preventDefault(); closeFn?.(); } });
  w.querySelector('.kc-main')?.focus({ preventScroll: true });
  return w;
}

// ── 고르는 창: 챌린지(수업 4 + 단계) · 랠리 연습 ──
export function menuWin({ onStage, onLesson, onRally, onClose, sel = null, side = false }) { // side = 광장: 창을 오른쪽에 (왼쪽에 김제빵이 보이게)
  const p = prog(), n = shownStages(), next = Math.min(p.stage + 1, n), all = p.stage >= n;
  const first = !p.lessons && !p.stage;
  let cur = sel || (first ? 'L1' : next);
  const row = (id, no, name, sub, right, lock) => `<button type="button" class="kc-row${typeof id === 'number' && RED(id) ? ' dark' : ''}" data-id="${id}" ${lock ? 'disabled' : ''}><i>${no}</i><b>${name}</b><small>${sub}</small><em>${right}</em></button>`;
  const w = openWin(`<h2>김제빵을 이겨라</h2>
    <p class="kc-sub">5점을 먼저 따면 다음 단계로 가요. 단계마다 약한 기술이 있어요.</p>
    <div class="kc-cols"><section><h3>수업</h3>${LESSONS.map((l, i) => row('L' + (i + 1), i + 1, l.name, '', p.lessons & (1 << i) ? '들음' : `+${LESSON_COINS}`)).join('')}
      <p class="kc-note">점수 없이 천천히 배워요. 안 듣고 바로 겨뤄도 돼요.</p></section>
    <section><h3>5점 내기</h3>${STAGES.slice(0, n).map((s) => row(s.n, s.n, s.rank, s.n <= p.stage + 1 ? (RED(s.n) ? '' : `약점: ${s.weak}`) : '', s.n <= p.stage ? '통과' : s.n === p.stage + 1 ? `+${s.coins}` : '', s.n > p.stage + 1)).join('')}</section></div>`,
  [{ t: '', main: true, fn: () => (typeof cur === 'number' ? onStage(cur) : onLesson(+cur.slice(1))) }, { t: '랠리 연습', fn: onRally }, { t: '닫기', text: true, fn: onClose }], onClose, `menu${side ? ' side' : ''}`);
  const go = w.querySelector('.kc-main');
  const paint = () => { w.querySelectorAll('.kc-row').forEach((b) => b.classList.toggle('on', b.dataset.id === String(cur))); go.textContent = typeof cur === 'number' ? `${cur}단계 ${cur <= p.stage ? '다시 ' : ''}도전` : `수업 ${cur.slice(1)} 듣기`; };
  w.querySelectorAll('.kc-row').forEach((b) => b.addEventListener('click', () => { playUI('click'); const id = b.dataset.id, was = cur; cur = id[0] === 'L' ? id : +id; paint(); if (was === cur && !IS_MOBILE) go.focus(); }));
  if (all && !sel) cur = n;
  paint();
  w.querySelector('.kc-row.on')?.scrollIntoView({ block: 'nearest' });
}

export const coinLine = (r) => (!r ? '' : r.guest ? '<p class="kc-note">로그인하면 처음 통과할 때 코인을 받아요</p>' : r.fail ? '<p class="kc-note">서버에 저장하지 못했어요. 코인은 다시 이기면 받을 수 있어요</p>' : r.coins ? `<p class="kc-coin">코인 <b>+${r.coins}</b></p>` : '');
export function resultWin(o) { return openWin(`<h2>${o.title}</h2>${o.say ? `<p class="kc-say">${esc(o.say)}</p>` : ''}${o.tip ? `<p class="kc-sub">${o.tip}</p>` : ''}${coinLine(o.got)}${o.titleGot ? `<p class="kc-coin">칭호 <b>${esc(o.titleGot)}</b></p>` : ''}`, o.acts, o.esc, `res${o.dark ? ' dark' : ''}`); }

// ── 자막(단계 소개·9·10단계 대사) ──
let subT = 0;
export function say(text, { sec = 0, big = '', small = '', red = false } = {}) {
  const e = el('kc-sub'); clearTimeout(subT);
  if (!text && !big && !small) { e.hidden = true; return; }
  e.className = red ? 'red' : ''; e.innerHTML = `${big ? `<b>${esc(big)}</b>` : ''}${text ? `<p>${esc(text)}</p>` : ''}${small ? `<small>${esc(small)}</small>` : ''}`;
  e.hidden = false; void e.offsetWidth; e.classList.add('in');
  if (sec) subT = setTimeout(() => { e.hidden = true; }, sec * 1000);
}

// ── 수업 안내 ──
const arrow = (deg, s) => `<svg viewBox="0 0 48 48" style="transform:rotate(${deg}deg)" class="${s.slow ? 'slow' : s.fast ? 'fast' : ''}" aria-hidden="true"><path d="M24 42V10M12 21 24 8l12 13"/></svg>`;
const tapIcon = '<svg viewBox="0 0 48 48" class="tap" aria-hidden="true"><circle cx="24" cy="24" r="6"/><circle cx="24" cy="24" r="15"/></svg>';
export function guide(l, i, n, onSkip) {
  const e = el('kc-guide'), L = LESSONS[l - 1], s = L.steps[i];
  if (!e.dataset.l || e.dataset.l !== `${l}|${i}`) {
    e.dataset.l = `${l}|${i}`;
    e.innerHTML = `<div class="kc-ar">${s.a.length ? s.a.map((d) => arrow(d, s)).join('') : tapIcon}</div><div class="kc-gt"><small>수업 ${l} · ${i + 1}/${L.steps.length}</small><b>${s.t}</b><p>${s.d}</p><div class="kc-dots"></div></div><button type="button" class="kc-text">건너뛰기</button>`;
    e.querySelector('button').onclick = () => { playUI('click'); onSkip(); };
  }
  e.querySelector('.kc-dots').innerHTML = Array.from({ length: s.need }, (_, j) => `<i class="${j < n ? 'on' : ''}"></i>`).join('');
  e.hidden = false; document.documentElement.classList.add('kc-lesson');
}
export const hideGuide = () => { document.documentElement.classList.remove('kc-lesson'); const e = $('kc-guide'); if (e) { e.hidden = true; delete e.dataset.l; } };
export const hideAll = () => { closeWin(); say(''); hideGuide(); };
