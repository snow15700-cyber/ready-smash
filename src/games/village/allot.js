// 🏘️ 누구 집을 어느 땅에 놓을까 (docs/dev/village.md 16장) — three·네트워크 없음
//  내 땅 번호(서버, SQL 150)는 그대로 · 접속한 사람은 한 마을에 모음 · 번호가 겹치면 늦게 온 사람만 가까운 빈 땅 · 자리가 없을 때만 둘째 마을
//  자리(vl) = 집에 들어온 사람이 광장 상태 칸으로 알리는 '마을 번호:땅' (예 '1:2-5') — 나갈 때까지 안 바뀜
const COUNT = { 1: 8, 2: 8, 3: 6 };
export const cleanSpot = (v) => { const m = typeof v === 'string' && /^([1-9]):([12]-[1-8]|3-[1-6])$/.exec(v); return m ? { n: +m[1], lot: m[2] } : null; };
export const spotKey = (s) => (s ? `${s.n}:${s.lot}` : null);
const lots = (size) => Array.from({ length: COUNT[size] }, (_, i) => `${size}-${i + 1}`);
// 내 번호 먼저 → 가까운 번호
const near = (lot) => lots(lot[0]).sort((a, b) => Math.abs(a[2] - lot[2]) - Math.abs(b[2] - lot[2]) || a[2] - b[2]);

// 내가 집에 들어갈 때 자리 고르기. claims = Map(닉네임 → {n, lot}) 지금 집에 있는 사람들 · busy = 접속했지만 집엔 없는 사람들의 땅(되도록 피함)
export function pickSpot(lot, claims, busy = new Set()) {
  for (let n = 1; n < 10; n++) { const s = pickIn(n, lot, claims, busy); if (s) return s; }
  return { n: 9, lot };
}
// 마을 n 안에서만 (🚗 친구 차로 같이 갈 때, 26-13) → 자리 | null(빈 땅 없음)
export function pickIn(n, lot, claims, busy = new Set()) {
  const taken = new Set([...claims.values()].map(spotKey)), free = near(lot).filter((l) => !taken.has(`${n}:${l}`));
  return free.length ? { n, lot: free.find((l) => l === lot || !busy.has(l)) || free[0] } : null;
}
// 마을 n에 놓을 집들 → [{ lot, house, nick, on(접속 중) }] · homes = 집 가진 모든 사람 [{nick, house, dong, lot}] (동 → 땅 순서)
export function layVillage(n, homes, claims, online) {
  const by = new Map(homes.map((h) => [h.nick, h])), out = new Map();
  const put = (lot, h, on) => out.set(lot, { lot, house: h.house, nick: h.nick, on });
  for (const [nick, s] of claims) { const h = by.get(nick); if (h && s.n === n && h.house[0] === s.lot[0] && !out.has(s.lot)) put(s.lot, h, true); } // 1. 집에 있는 사람
  if (n > 1) return [...out.values()];
  const rest = homes.filter((h) => !claims.has(h.nick) && h.lot);
  for (const h of rest) if (online.has(h.nick)) { const l = near(h.lot).find((q) => !out.has(q)); if (l) put(l, h, true); } // 2. 접속한 사람 (겹치면 가까운 빈 땅)
  for (const h of rest) if (!online.has(h.nick) && !out.has(h.lot)) put(h.lot, h, false); // 3. 남는 땅 = 접속 안 한 사람
  return [...out.values()];
}
