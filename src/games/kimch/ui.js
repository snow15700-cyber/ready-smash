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
function openWin(html, acts, onEsc, cls = '', after = '') {
  const w = el('kc-win'); w.className = cls; w.hidden = false;
  w.innerHTML = `<div class="kc-box" role="dialog" aria-modal="true">${html}<div class="kc-acts">${acts.map((a, i) => `<button type="button" data-i="${i}" class="${a.main ? 'kc-main' : a.text ? 'kc-text' : 'kc-rim'}">${a.t}</button>`).join('')}</div>${after}</div>`;
  w.querySelectorAll('.kc-acts [data-i]').forEach((b) => b.addEventListener('click', () => { playUI('click'); acts[+b.dataset.i].fn(); }));
  closeFn = onEsc;
  setKeyGuard((e) => { if (e.key === 'Escape') { e.preventDefault(); closeFn?.(); } });
  w.querySelector('.kc-main')?.focus({ preventScroll: true });
  return w;
}

// ── 고르는 창: 위 = 다음 상대와 큰 단추 하나 · 아래 = 점수 없는 연습(줄을 누르면 바로 시작) ──
const CHECK = '<svg viewBox="0 0 24 24" aria-label="이김"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
export function menuWin({ onStage, onLesson, onRally, onClose, onTalk = null, side = false }) { // side = 광장: 창을 오른쪽에 (왼쪽에 김제빵이 보이게)
  const p = prog(), n = shownStages(), first = !p.lessons && !p.stage;
  let cur = Math.min(p.stage + 1, n);
  const drill = (id, name, right) => `<button type="button" class="kc-drill" data-d="${id}"><b>${name}</b><em>${right}</em></button>`;
  const w = openWin(`<button type="button" class="kc-x">닫기</button><h2>김제빵을 이겨라</h2>
    <div class="kc-road" style="--n:${n}">${STAGES.slice(0, n).map((s) => `<button type="button" data-n="${s.n}" class="${s.n <= p.stage ? 'won' : s.n > p.stage + 1 ? 'lock' : ''}${RED(s.n) ? ' dark' : ''}" aria-label="${s.n}단계 ${s.rank}"><i>${s.n <= p.stage ? CHECK : s.n}</i><span>${s.rank}</span></button>`).join('')}</div>
    <div class="kc-foe"></div>`,
  [{ t: '', main: true, fn: () => onStage(cur) }, ...(onTalk ? [{ t: '수다 떨기', fn: onTalk }] : [])], onClose, `menu${side ? ' side' : ''}`,
  `<div class="kc-prac"><h3>점수 없이 연습하기</h3><p>${first ? '처음이라면 타이밍과 방향부터 배워 보세요.' : '누르면 바로 시작해요.'}</p>
    <div>${LESSONS.map((l, i) => drill(i + 1, l.name, p.lessons & (1 << i) ? '배웠어요' : `${LESSON_COINS}코인`)).join('')}${drill('rally', '랠리 연습', '계속 주고받기')}</div></div>`);
  const go = w.querySelector('.kc-main'), foe = w.querySelector('.kc-foe');
  const paint = () => {
    const s = STAGES[cur - 1], won = cur <= p.stage, lock = cur > p.stage + 1;
    w.querySelectorAll('[data-n]').forEach((b) => { const on = +b.dataset.n === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    foe.className = `kc-foe${RED(cur) ? ' dark' : ''}`;
    foe.innerHTML = `<small>${won ? '이긴 상대' : lock ? '아직 못 만나는 상대' : '이번 상대'}</small><b>${cur}단계 ${s.rank}</b>
      <dl><dt>이기려면</dt><dd>5점을 먼저 따세요</dd>${RED(cur) ? '' : `<dt>잘 통하는 기술</dt><dd>${s.weak}</dd>`}<dt>상금</dt><dd>${won ? '이미 받았어요' : `<u>${s.coins}</u>코인`}</dd></dl>`;
    go.disabled = lock; go.textContent = lock ? `${cur - 1}단계를 이기면 열려요` : won ? '다시 겨루기' : '도전하기';
  };
  w.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { playUI('click'); cur = +b.dataset.n; paint(); }));
  w.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { playUI('click'); const d = b.dataset.d; if (d === 'rally') onRally(); else onLesson(+d); }));
  w.querySelector('.kc-x').addEventListener('click', () => { playUI('click'); onClose(); });
  paint(); go.focus({ preventScroll: true });
  return true;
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
