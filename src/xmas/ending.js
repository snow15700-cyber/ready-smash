// 🎄 '곧 끝나요' 안내 (docs/dev/xmas.md 9-4장, 12/27 사용자): 공지 띠(ui/notice.js) · 크리스마스 뽑기 탭·옷장 한정 줄(ui/dress.js) · 낚시 도감(games/fishing/dex.js)
//  끝나는 시각은 flag.js XMAS_END 하나만 봄. 1/1 0시가 지나면 모두 저절로 빠짐
import { SEASON_XMAS, XMAS_END, xmasNow } from './flag.js';

const DAY = 86400e3;
// 남은 날: 12/27 → 4, 12/31 → 0(오늘 밤) · 끝났거나 크리스마스가 꺼져 있으면 null
export const xmasLeft = () => (SEASON_XMAS && xmasNow() < XMAS_END ? Math.floor((XMAS_END - 1 - xmasNow()) / DAY) : null);
export function xmasLeftText() {
  const n = xmasLeft();
  return n == null ? '' : n ? `${n}일 남음` : '오늘 밤 12시까지';
}
// 공지 띠 한 줄. 닫으면 다시 안 뜨지만 마지막 날엔 글이 달라져 한 번 더 뜸
export function xmasEndNotice() {
  const n = xmasLeft();
  if (n == null) return null;
  const until = new Date(XMAS_END).toISOString();
  return n ? { level: 'info', until, text: '크리스마스 뽑기와 한정 물고기는 12/31(목) 밤 12시까지예요. 그 뒤엔 코인으로도 살 수 없어요' }
    : { level: 'warn', until, text: '크리스마스 뽑기와 한정 물고기가 오늘 밤 12시에 끝나요. 그 뒤엔 코인으로도 살 수 없어요' };
}
