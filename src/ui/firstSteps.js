// 🧭 처음 할 일 카드 (HANDOVER E-07 '첫 로그인 뒤 다음 단계 안내', 시안 A 사용자 확정 12/12)
//  새로 가입한 회원만(손님·원래 회원 X). 광장 왼쪽에 작은 카드: 튜토리얼 읽기 · 김제빵과 한 판 · 뽑기 한 번 · 옷장에서 갈아입기
//  하면 저절로 ✓ (login.js 튜토리얼 닫기 · ai.js 혼자 하기 시작 · dress.js 뽑기/장착 성공 → markStep)
//  '가기 ›' = 그곳으로 걸어가서 열기(plazaApi). ✕ 또는 다 하면 사라짐. 이 브라우저에만 저장(닉네임별), 서버·코인 없음
import { account } from '../account.js';
import { playUI } from '../audio.js';
import { hud } from './hud.js';
import { plazaApi } from './plazaAddons.js';
import { $, IS_MOBILE } from './state.js';

const KEY = (nick) => `smash-first-steps:${nick}`;
const STEPS = [
  { id: 'tut', html: '📖 <b>튜토리얼</b> 읽기', go: () => $('btn-howto').click() },
  { id: 'kim', html: '🍞 <b>김제빵</b>과 한 판 치기', go: () => plazaApi.kim?.() },
  { id: 'gacha', html: '🎁 <b>뽑기</b> 한 번 해 보기', go: () => plazaApi.goShop?.('shop') },
  { id: 'closet', html: '👕 <b>옷장</b>에서 갈아입기', go: () => plazaApi.goShop?.('closet') },
];

const load = () => {
  if (!account.loggedIn || !account.nick) return null;
  try { return JSON.parse(localStorage.getItem(KEY(account.nick)) || 'null'); } catch { return null; }
};
const save = (st) => { try { localStorage.setItem(KEY(account.nick), JSON.stringify(st)); } catch { /* 저장 안 되는 브라우저: 이번만 */ } };

// 📱 휴대폰 조용한 화면(ui/quietHud.js): 카드 대신 '처음 할 일' 한 줄 + 메뉴 판의 목록
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/^[^가-힣]+/, '');
export function stepsNow() {
  const st = load();
  if (!st || st.closed) return null;
  const list = STEPS.map((s) => ({ id: s.id, t: plain(s.html), ok: st.done.includes(s.id) })), left = list.filter((s) => !s.ok);
  return left.length ? { n: list.length - left.length, next: left[0].t, list } : null;
}

const box = document.createElement('div');
box.id = 'first-steps';
box.className = 'first-steps hidden';
$('lobby').appendChild(box);

// 가입 직후 한 번 (login.js doSignup)
export function startFirstSteps() {
  save({ done: [], closed: false });
  renderFirstSteps();
}

// 했음 표시 (카드가 없는 사람은 아무 일 없음)
export function markStep(id) {
  const st = load();
  if (!st || st.closed || st.done.includes(id)) return;
  st.done.push(id);
  if (STEPS.every((s) => st.done.includes(s.id))) {
    st.closed = true;
    hud.toast('🧭 처음 할 일을 다 했어요! 이제 오늘의 미션도 깨 보세요', 3200);
  }
  save(st);
  renderFirstSteps();
}

export function renderFirstSteps() {
  const st = load();
  if (!st || st.closed) { box.classList.add('hidden'); return; }
  const n = STEPS.filter((s) => st.done.includes(s.id)).length;
  box.innerHTML = `<div class="fs-h"><span>🧭 처음 할 일<small>${n}/${STEPS.length}</small></span><button type="button" class="fs-x" data-fs="x" aria-label="닫기">✕</button></div>
    ${STEPS.map((s) => {
      const ok = st.done.includes(s.id);
      return `<div class="fs-li${ok ? ' done' : ''}"><i>${ok ? '✓' : ''}</i><span>${s.html}</span>${ok ? '' : `<button type="button" class="fs-go" data-fs="${s.id}">가기 ›</button>`}</div>`;
    }).join('')}
    <p class="fs-foot">오늘의 미션(${/quiet-(hud|m)\b/.test(document.documentElement.className) ? '메뉴 안' : '오른쪽 위'})도 매일 3개씩 바뀌어요</p>`;
  box.classList.remove('hidden');
}

box.addEventListener('click', (e) => { const b = e.target.closest('[data-fs]'); if (b) stepsAct(b.dataset.fs); });
export function stepsAct(id) {
  if (id === 'x') {
    playUI('click');
    const st = load();
    if (st) { st.closed = true; save(st); }
    renderFirstSteps();
    hud.toast(`📖 튜토리얼은 ${document.documentElement.classList.contains('quiet-m') ? '메뉴' : IS_MOBILE ? '왼쪽 아래 버튼' : '오른쪽 위 메뉴'}에서 언제든 다시 볼 수 있어요`, 2600);
    return;
  }
  STEPS.find((s) => s.id === id)?.go();
}
