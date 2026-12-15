import { account, loadShop } from '../account.js';
import { initAudio, playUI } from '../audio.js';
import { openDress } from './dress.js';
import { $ } from './state.js';
import { SEASON_XMAS } from '../xmas/flag.js';

/* ───────── 무료 뽑기 50회 선물 (supabase/25_free_pulls.sql, 2026-11-23) ─────────
   광장 오른쪽 아래에 금빛 카드(11/25 메뉴 정리로 작게, 휴대폰은 선물 상자 아이콘만). 누르면 꾸미기 → 뽑기 탭으로 바로 간다.
   남은 횟수는 상점 정보(account.shop.free). 다 쓰면 사라진다. 손님에게는 '로그인하면 받아요'. */
const GIFT = 50;
let loading = false;

// 🙏 12/15 뽑기 중 화면 오류 사과 선물(전원 +10회, SQL 121) — 12/22까지만 사과 문구, 그 뒤엔 예전 문구로 저절로
const SORRY = Date.now() < Date.parse('2026-12-23T00:00:00+09:00');
// 위 작은 글씨
const tagText = (left) => (!account.loggedIn ? '🎉 가입 선물!' : SORRY ? '🙏 뽑기 오류 사과 선물' : SEASON_XMAS ? '🎄 크리스마스 선물!' : left > GIFT ? '🤝 다 같이 목표 선물!' : '🎉 오픈 1주일 기념 선물!');
export function renderFreeGacha() {
  const el = $('lb-free');
  if (account.loggedIn && !account.shop) {
    // 상점 정보를 아직 안 불렀으면 불러와서 다시 그린다
    el.classList.add('hidden');
    if (!loading) { loading = true; loadShop().finally(() => { loading = false; if (account.shop) renderFreeGacha(); }); }
    return;
  }
  const left = account.loggedIn ? account.shop?.free ?? 0 : GIFT;
  const show = left > 0;
  el.classList.toggle('hidden', !show);
  $('btn-closet').classList.toggle('free-dot', show && account.loggedIn);
  if (!show) return;
  el.dataset.left = account.loggedIn ? left : GIFT; // 휴대폰: 선물 상자 + 숫자 딱지만 (style.css '광장 메뉴 정리')
  el.title = account.loggedIn ? `${SORRY ? '뽑기 오류 사과 선물 · ' : ''}무료 뽑기 ${left}회 남음` : '로그인하면 무료 뽑기 50회';
  el.innerHTML = `<span class="lf-gift">🎁</span>`
    + `<span class="lf-text"><span class="lf-tag">${tagText(left)}</span><b>무료 뽑기 <em>${account.loggedIn ? left : GIFT}회</em></b>`
    + `<small>${account.loggedIn ? `${SORRY ? `불편을 드려 죄송해요 · 남은 <i>${left}회</i>` : `남은 <i>${left}회</i> · 모든 뽑기에서 같이 써요`}` : '로그인하면 받을 수 있어요'}</small></span>`
    + `<span class="lf-go">${account.loggedIn ? '뽑기' : '로그인'}</span>`;
}

// 5초마다 한 번 반짝 + 선물 상자 깡충 (로비가 보일 때만)
setInterval(() => {
  const el = $('lb-free');
  if (el.classList.contains('hidden') || $('lobby').classList.contains('hidden') || document.hidden) return;
  el.classList.remove('go');
  void el.offsetWidth; // 애니메이션 다시 시작
  el.classList.add('go');
  setTimeout(() => el.classList.remove('go'), 1300);
}, 5000);

$('lb-free').addEventListener('click', () => {
  initAudio();
  if (!account.loggedIn) { playUI('click'); $('btn-logout').click(); return; } // 손님: 로그인 화면으로 ('로그인' 버튼과 같음)
  openDress('gacha');
});
