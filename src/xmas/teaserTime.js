// 🎄 연말 업데이트 예고편 (docs/dev/xmas.md 7장) — 켜짐 조건·남은 시간·📢 업데이트 창 예고 카드
// - 연말 숨김 스위치(SEASON_XMAS)가 꺼져 있고, 안전 마감(12/21) 전이면 예고가 보임
// - 오픈 날 SEASON_XMAS_DEFAULT = true로 바꾸면 예고는 저절로 사라지고 트리가 나옴
// - 시험: ?teaser=1(늘 켬) · ?teaser=0(끔) · ?teaserAt=2026-12-14T08:30(지금 시각 흉내, 한국 시간)
import { SEASON_XMAS } from './flag.js';

export const XMAS_OPEN = Date.UTC(2026, 11, 14, 0, 0); // 12/14(월) 09:00 한국 시간
const TEASER_END = Date.UTC(2026, 11, 21, 0, 0); // 스위치를 깜빡해도 이 뒤엔 예고를 안 보임
const Q = new URLSearchParams(location.search);
const FAKE = Q.get('teaserAt') ? Date.parse(Q.get('teaserAt') + '+09:00') : NaN;
const offset = Number.isFinite(FAKE) ? FAKE - Date.now() : 0;
export const teaserNow = () => Date.now() + offset;

export const XMAS_TEASER = !SEASON_XMAS && (Q.has('teaser') ? Q.get('teaser') === '1' : teaserNow() < TEASER_END);

const KST = 9 * 3600e3, DAY = 86400e3;
// 표지판 글: [큰 줄, 작은 줄]
export function teaserLines(now = teaserNow()) {
  if (now >= XMAS_OPEN) return ['곧 열려요!', '조금만 기다려 주세요'];
  const days = Math.floor((XMAS_OPEN + KST) / DAY) - Math.floor((now + KST) / DAY);
  if (days >= 1) return [`D-${days}`, '12월 14일(월) 오전 9시 오픈'];
  const min = Math.ceil((XMAS_OPEN - now) / 60e3);
  const h = Math.floor(min / 60), m = min % 60;
  return ['오늘 오전 9시!', h ? `${h}시간 ${m}분 남았어요` : `${m}분 남았어요`];
}

// 📢 업데이트 창 맨 위 예고 카드 (ui/login.js renderUpdates)
const SIL = import.meta.glob('./teaser/*.webp', { eager: true, query: '?no-inline', import: 'default' });
const sil = (id) => SIL[`./teaser/${id}.webp`] || '';
export function teaserCard() {
  if (!XMAS_TEASER) return '';
  const [big] = teaserLines();
  const items = ['head_xmas_antler', 'body_xmas_tree', 'paddle_xmas_cane', 'table_xmas_sled']
    .map((id) => `<span class="xt-sil"><img src="${sil(id)}" alt="" /><i>?</i></span>`).join('');
  return `
  <section class="upd-xmas-teaser">
    <div class="xt-head"><b>🎄 연말 업데이트 예고</b><span class="xt-dday">${big}</span></div>
    <p class="xt-when">12월 14일(월) 오전 9시에 광장이 겨울 옷을 입어요!</p>
    <ul>
      <li>🎄 광장 한가운데 커다란 트리 · 소원을 적어 걸 수 있어요</li>
      <li>🎁 크리스마스 한정 뽑기 · 이런 그림자들이…?</li>
    </ul>
    <div class="xt-sils">${items}</div>
    <ul>
      <li>🚗 09시 출근길에 새 탈것이…?</li>
      <li>🎁 매일 하나씩 열어 보는 선물 상자</li>
      <li>❄️ 그리고 몇 가지 더! 분수 위 선물 상자를 눌러 보세요</li>
    </ul>
  </section>`;
}
