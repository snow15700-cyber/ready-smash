// 🔀 랜덤 매칭 — 짝 정하는 규칙만 (docs/dev/modes.md 6장 '짝 정하기', 12/2 사용자 확정)
// 화면·네트워크 없음: 줄·탁구대 → 매칭 결과. node로 바로 시험: node scripts/rm-rules-test.mjs
//
// 각자 PC가 '지금 받아들일 수 있는 것'(ok)을 스스로 정해 광장 상태로 알림 → 짝 정하는 PC는 시간 계산을 안 함
//   (그 PC가 바뀌어도 다시 셀 필요 없음)
// 짝 정하는 순서 (줄 맨 앞 PC, 0.5초마다):
//   ① 사람 모으는 탁구대 먼저 (버튼 먼저 누른 탁구대부터) — 2대2 OK인 사람을 오래 기다린 순서로 빈 칸만큼, 실력 안 봄
//   ② 2대2 OK 4명 이상 → 2대2   ③ 1대1 OK 2명 이상 → 1대1
//   사람끼리는 오래 기다린 사람이 먼저(기준), 같이 갈 사람은 실력이 비슷한 순서. 빈 탁구대는 번호 작은 것.
//   실력 때문에 더 기다리는 일은 없음. 김제빵은 안 부름.

export const OK1 = 1, OK2 = 2; // ok 비트: 1대1 OK · 2대2 OK
export const OKB = 4, OKB2 = 8; // 🐋 대어잡이 칩: 3명 OK(바로) · 2명 OK(기다린 지 30초부터) — 탁구 비트와 따로 (bigfish.md 8-7 ④, 사용자 12/6)
export const BF_TWO = 30000;

// 고른 것 → [1대1 OK까지, 2대2 OK까지] 기다린 시간(ms)
export const WIDEN = { any: [30000, 0], '1v1': [0, 60000], '2v2': [60000, 0] };
export function okNow(pref, waited) {
  if (pref === 'bf') return OKB | (waited >= BF_TWO ? OKB2 : 0); // 대어잡이만 (탁구는 안 잡힘)
  const w = WIDEN[pref] || WIDEN.any;
  return (waited >= w[0] ? OK1 : 0) | (waited >= w[1] ? OK2 : 0);
}
// 아직 안 열린 쪽이 언제 열리나 (카드 안내용) → { mode: '1v1'|'2v2', at: ms } 또는 null
export function nextWiden(pref) {
  const w = WIDEN[pref] || WIDEN.any;
  if (w[0] > 0) return { mode: '1v1', at: w[0] };
  if (w[1] > 0) return { mode: '2v2', at: w[1] };
  return null;
}

// q: 줄 선 사람 [{id, at, ok, sk, home?}] — at = 줄 선 시각(작을수록 오래 기다림), sk = 실력 0~1(모르면 0.5)
//    home = {t, s}: 탁구대에 혼자 서서 '랜덤으로 모으기'를 누른 방장 (잡힌 사람이 그 탁구대로 옴, 방장은 그 칸 그대로)
// tables: 탁구대마다 { free, gather } — free = 빈 탁구대(사람·예약·경기 없음)
//    gather = { at, seats: [id|null ×4] } 사람 2~3명이 서서 모으는 중 (at = 버튼 누른 시각)
// 결과: null 또는 { t, p: [id|null ×4], add: [새로 가는 사람 id] } — p 칸 0·1 = A팀 · 2·3 = B팀, 0칸(가장 이른 칸)이 방장
export function decidePairs(q, tables) {
  const line = [...q].sort(byAt);
  // ① 사람 모으는 탁구대 (2~3명 서 있음): 2대2 OK인 사람을 오래 기다린 순서로 빈 칸만큼
  const gathers = tables.map((x, t) => ({ t, g: x.gather })).filter((x) => x.g).sort((a, b) => a.g.at - b.g.at || a.t - b.t);
  for (const { t, g } of gathers) {
    const empty = [0, 1, 2, 3].filter((s) => !g.seats[s]);
    if (!empty.length || empty.length > 2) continue;
    const who = line.filter((x) => x.ok & OK2 && !x.home).slice(0, empty.length);
    if (who.length < empty.length) continue;
    const p = [...g.seats];
    empty.forEach((s, i) => { p[s] = who[i].id; });
    return { t, p, add: who.map((x) => x.id) };
  }
  const free = tables.findIndex((x) => x.free && !x.gather);
  // ② 2대2   ③ 1대1
  for (const [n, bit] of [[4, OK2], [2, OK1]]) {
    const pool = line.filter((x) => x.ok & bit);
    if (pool.length < n) continue;
    const g = pickGroup(pool, n, free >= 0);
    if (!g) continue;
    const home = g.find((x) => x.home) || null;
    return { t: home ? home.home.t : free, p: seat(g, home), add: g.filter((x) => x !== home).map((x) => x.id) };
  }
  return null;
}

const byAt = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);

// pool(오래 기다린 순)에서 n명: 기준 = 가장 오래 기다린 사람, 나머지는 기준과 실력이 비슷한 순서(같으면 오래 기다린 순).
// 방장(home)은 한 무리에 한 명까지. 빈 탁구대가 없으면 방장이 낀 무리만 됨(그 탁구대로 가니까)
function pickGroup(pool, n, hasFree) {
  for (const a of pool) {
    const near = pool.filter((x) => x !== a).sort((u, v) => Math.abs(u.sk - a.sk) - Math.abs(v.sk - a.sk) || byAt(u, v));
    let home = a.home ? a : null;
    if (!home && !hasFree) home = near.find((x) => x.home) || null; // 갈 탁구대가 방장 탁구대뿐 → 가장 비슷한 방장을 먼저 넣음
    if (!hasFree && !home) return null; // 갈 곳 없음 (빈 탁구대가 생길 때까지)
    const g = [a];
    if (home && home !== a) g.push(home);
    for (const x of near) {
      if (g.length >= n) break;
      if (g.includes(x) || (x.home && home)) continue;
      g.push(x);
    }
    if (g.length === n) return g;
  }
  return null;
}

// 자리 나누기. 1대1 = 0칸 vs 2칸. 2대2 = (가장 센 + 가장 약한) vs (중간 둘), 가장 약한 사람이 0칸(방장).
// 방장(home)이 있으면 방장은 지금 칸 그대로, 그 편을 방장 쪽에
function seat(g, home) {
  const p = [null, null, null, null];
  if (g.length === 2) {
    const other = g.find((x) => x !== home);
    if (home) { p[home.home.s] = home.id; p[(home.home.s + 2) % 4] = other.id; } else { p[0] = g[0].id; p[2] = g[1].id; }
    return p;
  }
  const s = [...g].sort((a, b) => b.sk - a.sk || byAt(a, b));
  const A = [s[3], s[0]], B = [s[1], s[2]];
  if (!home) { [p[0], p[1], p[2], p[3]] = [A[0].id, A[1].id, B[0].id, B[1].id]; return p; }
  const hs = home.home.s, mySide = hs < 2 ? 0 : 1;
  const mine = A.includes(home) ? A : B, theirs = mine === A ? B : A;
  p[hs] = home.id;
  p[mySide * 2 + (1 - (hs % 2))] = mine.find((x) => x !== home).id;
  const o = (1 - mySide) * 2;
  p[o] = theirs[0].id; p[o + 1] = theirs[1].id;
  return p;
}

// 🐋 대어잡이 배 (bigfish.md 8-7 ④, 사용자 확정 12/6) — 배는 한 척, 자리 3개(SEAT 1 = 선장 → 0 → 2)
// line: 줄 선 사람(위 decidePairs와 같은 모양, 대어잡이 칩이면 ok에 OKB) · boat: { open, seats: [id|null ×3], gather }
//   open = 배가 부두에 있고 아무도 출항 준비·바다에 있지 않음(예약된 자리는 seats에 'rsv')
//   gather = 배 위 선장이 '🔀 랜덤 선원 모으기' 중
// ① 모으는 배: 빈자리만큼 대어잡이 칩 사람을 오래 기다린 순서로 (1명이라도 있으면 바로 — 꽉 차면 저절로 출항, 선장이 먼저 출항도 됨)
// ② 빈 배: 3명이면 바로 · 가장 오래 기다린 사람이 30초 넘었으면(OKB2) 2명도
// 결과: null 또는 { p: [id|null ×3] (자리별), add: [새로 가는 사람 id] }
export const BF_SEATS = [1, 0, 2];
export function decideBoat(line, boat) {
  if (!boat?.open) return null;
  const pool = [...line].sort(byAt).filter((x) => x.ok & OKB && !x.home);
  const seats = boat.seats || [null, null, null];
  if (boat.gather) {
    const empty = BF_SEATS.filter((s) => !seats[s]);
    const who = pool.slice(0, empty.length);
    if (!who.length) return null;
    const p = seats.map((x) => (x === 'rsv' ? null : x));
    who.forEach((x, i) => { p[empty[i]] = x.id; });
    return { p, add: who.map((x) => x.id) };
  }
  if (seats.some(Boolean)) return null; // 누가 타 있거나 예약됨 (모으기 아님) → 배가 빌 때까지
  const n = pool.length >= 3 ? 3 : pool.length === 2 && pool[0].ok & OKB2 ? 2 : 0;
  if (!n) return null;
  const p = [null, null, null];
  pool.slice(0, n).forEach((x, i) => { p[BF_SEATS[i]] = x.id; });
  return { p, add: pool.slice(0, n).map((x) => x.id) };
}
