// 🎄 연말 업데이트 예고편 (docs/dev/xmas.md 7장) — 켜짐 조건·남은 시간·📢 업데이트 창 예고 카드
// - 연말 숨김 스위치(SEASON_XMAS)가 꺼져 있고, 안전 마감(12/21) 전이면 예고가 보임
// - 스위치는 'auto'라 12/14 09:00 뒤에 연 화면에선 예고가 저절로 사라지고 트리가 나옴 (9시 전에 연 화면은 표지판이 새로고침 안내)
// - 시험: ?teaser=1(늘 켬) · ?teaser=0(끔) · ?teaserAt=2026-12-14T08:30(지금 시각 흉내, 한국 시간)
import { SEASON_XMAS, XMAS_OPEN, xmasNow } from './flag.js';

export { XMAS_OPEN };
const TEASER_END = Date.UTC(2026, 11, 21, 0, 0); // 스위치를 깜빡해도 이 뒤엔 예고를 안 보임
const Q = new URLSearchParams(location.search);
export const teaserNow = xmasNow;

export const XMAS_TEASER = !SEASON_XMAS && (Q.has('teaser') ? Q.get('teaser') === '1' : teaserNow() < TEASER_END);

const KST = 9 * 3600e3, DAY = 86400e3;
// 표지판 글: [큰 줄, 작은 줄]
export function teaserLines(now = teaserNow()) {
  if (now >= XMAS_OPEN) return ['🎄 열렸어요!', '새로고침(F5) 하면 보여요'];
  const days = Math.floor((XMAS_OPEN + KST) / DAY) - Math.floor((now + KST) / DAY);
  if (days >= 1) return [`D-${days}`, '12월 14일(월) 오전 9시 오픈'];
  const min = Math.ceil((XMAS_OPEN - now) / 60e3);
  const h = Math.floor(min / 60), m = min % 60;
  return ['오늘 오전 9시!', h ? `${h}시간 ${m}분 남았어요` : `${m}분 남았어요`];
}
