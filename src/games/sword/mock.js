// ⚔️ 검 강화 1단계 시안 (/sword-mock.html, docs/dev/sword.md 7장 1번) — 서버 없음, 돈·결과는 이 브라우저에서 정함
//  진짜 /memo.html과 같은 문서 화면·채팅 칸(memo.css) 안에 강화 칸만 넣어 봄
import '../memo/memo.css';
import { mountForge } from './panel.js';
import { LEVELS, FUNNY, FUNNY_IDS, forge as roll } from './rules.js';

const $ = (id) => document.getElementById(id);
const KEY = 'sword-mock', fresh = () => ({ lv: 0, funny: null, money: 5000, best: 0, tries: 0 });
let st = fresh(), force = null; // force = 시험용으로 정해 둔 다음 결과
try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* */ }
const P = new URLSearchParams(location.search);
if (P.has('lv')) st = { ...st, lv: Math.min(LEVELS.length - 1, +P.get('lv') || 0), funny: FUNNY[P.get('funny')] ? P.get('funny') : null, best: Math.max(st.best, +P.get('lv') || 0), money: +P.get('money') || 100000 };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* */ } };

const api = {
  state: () => st,
  async forge() {
    const cost = LEVELS[st.lv + 1].cost;
    let r = roll(st);
    if (force === 'ok') r = { ok: true, lv: st.lv + 1, funny: null, changed: false };
    else if (force) r = { ok: false, lv: Math.max(0, st.lv - 1), funny: force, changed: true };
    force = null; mark();
    st = { ...st, lv: r.lv, funny: r.funny, money: st.money - cost, best: Math.max(st.best, r.lv), tries: st.tries + 1 }; save();
    return r;
  },
  async sell() { const gain = LEVELS[st.lv].sell; st = { ...st, lv: 0, funny: null, money: st.money + gain }; save(); return { gain }; },
};

const panel = mountForge($('game'), api);
const change = (patch, text) => { if (panel.busy) return; st = { ...st, ...patch }; st.best = Math.max(st.best, st.lv); save(); panel.sync(text); };
$('hunt').onclick = () => change({ money: st.money + 5000 }, '사냥을 다녀온 셈 치고 5,000원을 받았어요. (시험용)');
$('t-rich').onclick = () => change({ money: st.money + 1000000 }, '1,000,000원을 받았어요. (시험용)');
$('t-reset').onclick = () => change(fresh(), '처음부터 다시 시작해요.');
$('t-lv').innerHTML = LEVELS.map((l, i) => `<button data-lv="${i}">+${i}</button>`).join('');
$('t-lv').onclick = (e) => { const b = e.target.closest('[data-lv]'); if (b) change({ lv: +b.dataset.lv, funny: null }, `+${b.dataset.lv} 검으로 바꿨어요. (시험용)`); };
$('t-next').innerHTML = `<button data-f="ok">성공</button>` + FUNNY_IDS.map((f) => `<button data-f="${f}">${FUNNY[f].name}</button>`).join('');
function mark() { $('t-next').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.f === force)); }
$('t-next').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; force = force === b.dataset.f ? null : b.dataset.f; mark(); };

// 🙈 접기/펴기 (Esc) — 진짜 /memo.html과 같은 모양
const side = $('side'), thread = $('thread'), fold = $('fold');
function toggle() { const f = !side.classList.contains('folded'); side.classList.toggle('folded', f); thread.hidden = f; fold.hidden = !f; $('grip').hidden = f; if (!f) panel.fit(); panel.pause(); }
fold.onclick = $('fold-x').onclick = toggle;
addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); toggle(); } });
// 칸 크기 조절
const VERT = matchMedia('(orientation: portrait), (max-width: 560px)');
$('grip').addEventListener('pointerdown', (e) => {
  e.preventDefault(); const g = $('grip'), b = side.parentElement.getBoundingClientRect(); g.setPointerCapture(e.pointerId); g.classList.add('drag');
  const move = (ev) => { side.classList.add('sized'); if (VERT.matches) side.style.setProperty('--side-h', Math.max(140, Math.min(b.height - 80, b.bottom - ev.clientY)) + 'px'); else side.style.setProperty('--side-w', Math.max(220, Math.min(b.width - 180, b.right - ev.clientX)) + 'px'); };
  const up = () => { g.classList.remove('drag'); g.removeEventListener('pointermove', move); };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', up, { once: true }); g.addEventListener('pointercancel', up, { once: true });
});
VERT.addEventListener('change', () => side.classList.remove('sized'));
window.__sword = { panel, api };
