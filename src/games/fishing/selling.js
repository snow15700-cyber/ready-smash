// 물고기 팔기 요청 하나를 끝까지 챙기기 — 횟집(shop.js)·가방(bag.js) 같이 씀 (fishing/market.md 7장)
//   늦으면 onSlow() 한 번 → 그래도 답이 없거나 끊기면 가방을 다시 읽어서 정말 팔렸는지 확인
// 결과 = 서버 답 그대로, 연결이 실패했을 때만 status: late(팔려 있었음) | unsold(안 팔림) | unknown(확인도 못 함)
import { account, fishBagPeek, refreshMe } from '../../account.js';
import { bagCount } from './market.js';

export const SLOW_MS = 3000, GIVE_UP_MS = 20000, CHECK_MS = 8000;
export const SELLING = '파는 중…', SLOW_LINE = '서버가 늦어요. 조금만 기다려 주세요';
const within = (p, ms, other) => { let t; return Promise.race([p, new Promise((ok) => { t = setTimeout(ok, ms, other); })]).finally(() => clearTimeout(t)); };

export async function trySell(send, onSlow) {
  const before = bagCount(account.fishBag || []);
  const slow = setTimeout(onSlow, SLOW_MS);
  try {
    const r = await within(send(), GIVE_UP_MS, { status: 'error' });
    if (r.status !== 'error') return r;
    const bag = await within(fishBagPeek(), CHECK_MS, null);
    if (!bag) return { status: 'unknown' };
    if (bagCount(bag) >= before) return { status: 'unsold' };
    await within(refreshMe(), CHECK_MS, false); // 코인 숫자도 새로
    return { status: 'late' };
  } finally { clearTimeout(slow); }
}
