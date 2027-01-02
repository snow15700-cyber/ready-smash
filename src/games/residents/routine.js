// 🗓️ 주민의 하루 — 광장 넷·마을 넷 (docs/dev/residents.md 3장·7-2·7-3): 서버 시각만 보고 자리·방향·동작을 정함 → 모두에게 같은 자리, 네트워크 0. three 없음(node로 점검 가능)
//  한 사람 = 짧은 일과(11~14분) 여러 개. 일과 = 들르는 곳 목록, 한 곳마다 정해진 초(win) = 걸어가기 + 거기서 하는 일. 다음 일과는 바로 앞과 다르게 고름
//  곳 = [x, z, 보는 곳 x, z, 하는 일들] · 하는 일: a·b(data.js acts) · idle 서서 구경
import { RES, RESIDENTS } from './data.js';
import { CHATS, LINE_S, RAIN, SOLO, WALL, WALL_P } from './says.js';
import { pol } from '../village/map.js';

const { floor, hypot, atan2, sin, cos, min, max, imul } = Math;
export const PLAZA_IDS = ['caster', 'master', 'sleuth', 'courier'], VILLAGE_IDS = ['granny', 'singer', 'reporter', 'poet'];
export const CYC = { caster: { a: 16, b: 6, idle: 5 }, master: { a: 24, b: 7.5, idle: 6 }, sleuth: { a: 7, b: 12, idle: 3 }, courier: { a: 6, b: 5.5, idle: 2 }, granny: { a: 14, b: 15, idle: 5 }, singer: { a: 24, b: 6.5, idle: 4 }, reporter: { a: 7, b: 7, idle: 2 }, poet: { a: 22.5, b: 16, idle: 6 } }; // 한 번 하는 초 (동작이 한 바퀴 도는 시간의 배수)
// 탁구대 둘레 6m(경기 중이면 경기장 거품) 안에는 서지 않음. 가게 문 앞·동전 던지기 안내와도 비켜 섬
const T1 = [9.2, 20.8], T2 = [21.4, 20.9], T3 = [33.6, 20.4], F = [-12, 14], SEA = [11, -4];
const PARK = [41.9, 9.7], SLED = [-73.6, 31.3], sh = (a) => pol(25.4, a); // 쉼터 · 눈썰매 언덕 · 호숫가(각도 = 북쪽 0°, 시계 방향)
export const DAYS = {
  // ── 광장: 다섯 구역을 시계 방향으로 돎(가운데 → 서쪽 → 북쪽 캠퍼스 → 동쪽 → 남쪽 항구). 한 구역 800초가 넷 다 같고 시작(turn)이 달라 늘 서로 다른 구역에 있음. 한 바퀴 4000초라 날마다 같은 시각에도 다른 곳
  //  win × len = 800을 지킬 것 · 한 일과의 곳 수는 len을 나누어떨어뜨릴 것 · 구역 끝 → 다음 구역 첫 곳도 걸어갈 만하게
  caster: { win: 100, len: 8, turn: 0, days: [
    [[25, 14.8, ...T2, 'ab'], [13.2, 14.9, ...T1, 'a'], [15.4, 26.3, ...T1, 'ab'], [-4.4, 20.6, ...F, 'a']], // 탁구대 중계·분수
    [[-21.9, 17, -29, 21, 'ab'], [-25.4, -1, -29, -7, 'a'], [-37.6, -2.6, -44.6, -6.6, 'ab'], [-39.2, -22, -45, -26, 'a']], // 주차 빌딩·부동산·자동차 전시대·축구장
    [[-12.4, -38.6, -20, -44, 'a'], [-29.6, -38, -21, -43, 'b'], [-2.6, -36, -6, -41, 'ab'], [24, -37, 32, -40, 'a']], // 캠퍼스: 연못·본관·동쪽 건물
    [[40.4, -20.6, 44, -24.4, 'ab'], [36.6, -14.4, ...SEA, 'a'], [35.6, 5.4, 39.4, 9.8, 'ab'], [43.2, 11.6, 46.4, 14.6, 'a']], // 김제빵 탁구대·다리 너머 간식 트럭·모닥불
    [[11, 35.4, 11, 50, 'a'], [26, 52, 26, 59, 'ab'], [9.6, 44.6, 9, 60, 'a'], [-26.8, 49, -32.6, 51.5, 'ab']], // 전망대·동쪽 등대·항구·대어잡이 배
  ] },
  master: { win: 160, len: 5, turn: 3, days: [
    [[-6.2, 19.4, ...F, 'a'], [-4, 12.4, ...F, 'b'], [3.4, 12.2, ...SEA, 'a'], [-6.6, 9.8, ...F, 'b'], [-17.6, 15.2, ...F, 'a']], // 분수 둘레
    [[-20.6, 3.6, -17.6, -0.6, 'a'], [-25, -0.6, -29, -7, 'b'], [-36.6, -10.6, -44, -8, 'a'], [-30.9, -21.6, -24, -24, 'a'], [-20, -26, -20, -36, 'b']], // 시계탑·부동산 마당·숲속 명상
    [[-12.4, -35, -20, -43, 'a'], [-29.6, -38, -21, -43, 'b'], [2, -34.4, ...SEA, 'a'], [22, -34.6, ...SEA, 'b'], [26, -37, 32, -40, 'a']], // 연못 명상·언덕 위에서 물가 내려다보기
    [[39.6, -20, 44, -24.4, 'i'], [36.6, -14.4, ...SEA, 'a'], [38, 2.6, ...SEA, 'a'], [43.2, 11.6, 46.4, 14.6, 'b'], [35.6, 5.4, ...SEA, 'a']], // 동쪽 물가·모닥불
    [[11, 35.4, 11, 50, 'a'], [26, 45, 30, 52, 'b'], [26, 54, 40, 60, 'a'], [9.6, 43, 9, 60, 'b'], [-4, 53, -12, 60, 'a']], // 바다 명상
  ] },
  sleuth: { win: 160, len: 5, turn: 1, days: [
    [[1.5, 15, ...T1, 'b'], [-3.4, 20.8, 0.6, 22, 'a'], [-15.4, 19.4, ...F, 'b'], [-9, 2.2, -11.6, 5.3, 'a'], [-17.8, 14.2, -21, 10, 'a']], // 분수 둘레 미행
    [[-21.9, 17, -29, 21, 'a'], [-24, 1.6, -29, -7, 'b'], [-37, -9, -44.6, -6.6, 'a'], [-32.5, -20, -40, -24, 'b'], [-20, -26, -12, -22, 'a']], // 주차 빌딩·차고·숲속 조사
    [[-12.4, -35, -20, -43, 'b'], [-29.6, -40, -34, -43, 'a'], [0.6, -43, -6, -44, 'b'], [18, -40, 11, -40, 'a'], [26, -35, 32, -38, 'b']], // 캠퍼스 건물 뒤
    [[39.4, -28, 33, -25, 'b'], [37.4, -19, 33, -24, 'a'], [42, -14.6, 46, -6, 'b'], [38, 2.6, 46, 3, 'a'], [43.2, 20, 46.4, 14.6, 'b']], // 역사관 뒤·다리·모닥불
    [[25.4, 26.6, ...T2, 'b'], [13.6, 35, 14, 40, 'a'], [14, 42, 5.75, 41, 'b'], [-4, 50, -4, 58, 'a'], [-10, 42.6, -3, 41, 'b']], // 항구 상자 사이 잠복
  ] },
  courier: { win: 50, len: 16, turn: 4, days: [
    [[-20.4, 5.4, -17.6, -0.6, 'ab'], [-6.6, -4.4, -12.3, -6.8, 'ab'], [-2, -15.6, -6.7, -19, 'ab'], [9, -21.6, 5.4, -27, 'ab'], [18, -21, 20.2, -26.7, 'ab'], [-5.4, 8.4, ...F, 'a'], [13.4, 14.8, 15.3, 17.7, 'ab'], [-3.4, 20.4, ...F, 'a']], // 가게들
    [[-25.8, 0.9, -29, -7, 'ab'], [-37.6, -2.6, -44.6, -6.6, 'ab'], [-39, -16.8, -42.6, -13, 'b'], [-39.2, -28, -45, -26, 'a'], [-27, -24, -20, -24, 'ab'], [-21.9, 17, -29, 21, 'ab'], [-20.4, 5.4, -17.6, -0.6, 'b'], [-12, -27, -6, -30, 'a']], // 서쪽 집들·숲에서 길 잃기
    [[-2.6, -36, -6, -41, 'ab'], [-29.6, -38, -34, -43, 'ab'], [-37, -37, -34, -43, 'b'], [4.6, -40, 11, -40, 'ab'], [18, -40, 11, -40, 'b'], [26, -37, 32, -40, 'ab'], [37, -40, 32, -40, 'b'], [12, -34, ...SEA, 'a']], // 캠퍼스 건물마다
    [[27, -19.4, 31.4, -24.6, 'ab'], [40.4, -20.6, 44, -24.4, 'ab'], [46, -29, 44, -24.4, 'a'], [36.6, -14.4, ...SEA, 'b'], [35.6, 5.4, 39.4, 9.8, 'ab'], [36, 14.4, 39.4, 9.8, 'b'], [43.2, 20, 46.4, 14.6, 'a'], [25, 14.6, 28, 12, 'ab']], // 동쪽
    [[22, 35.4, 20, 40, 'a'], [26, 52, 26, 59, 'ab'], [9.6, 43, 5.75, 41, 'ab'], [-4, 53, -4, 58, 'b'], [-8.6, 43.4, -3, 41, 'ab'], [-20, 43, -23, 40.5, 'ab'], [-26.8, 49, -32.6, 51.5, 'ab'], [-9.6, 37, -3.7, 36.8, 'b']], // 항구
  ] },
  // ── 겨울 마을: 할머니 = 동쪽(쉼터 모닥불·동쪽 호숫가) · 가수 = 서쪽·남쪽 호숫가와 눈썰매 언덕 · 기자 = 마을 전체 · 시인 = 조용한 북쪽. 한곳에 몰리지 않게
  granny: { win: 150, len: 5, days: [
    [[36.8, 7.2, ...PARK, 'ba'], [...sh(98), 0, 0, 'a'], [36.4, 3.4, ...PARK, 'b']],
    [[...sh(98), 0, 0, 'a'], [...sh(76), 0, 0, 'a'], [36.8, 7.2, ...PARK, 'ab']],
    [[...sh(118), 0, 0, 'a'], [...sh(136), 0, 0, 'b'], [...sh(98), 0, 0, 'a']],
  ] },
  singer: { win: 110, len: 7, days: [
    [[...sh(-84), 0, 0, 'ab'], [...sh(-112), 0, 0, 'a'], [...sh(-56), 0, 0, 'b']],
    [[-57, 24, ...SLED, 'ab'], [...sh(-104), 0, 0, 'a'], [...sh(-84), 0, 0, 'ab']],
    [[...sh(-150), 0, 0, 'a'], [4, 46, 0, 0, 'ab'], [...sh(166), 0, 0, 'ab']],
  ] },
  reporter: { win: 90, len: 10, // 곳 5개를 두 바퀴 → 마지막이 늘 호숫가 근처(다음 일과까지 걸어갈 만한 거리)
    days: [
    [[-19, 30.5, -21.7, 32.2, 'ab'], [3.5, 49, 9, 52, 'ab'], [20, 41.6, 24, 46, 'b'], [...pol(34, 146), ...pol(38.4, 140), 'a'], [36.6, 11, ...PARK, 'ab']],
    [[...sh(20), 0, 0, 'ab'], [2.6, -48.6, 0, -60, 'a'], [...pol(56, 21), ...pol(65, 21), 'ab'], [...pol(56, -21), ...pol(65, -21), 'b'], [...sh(-24), 0, 0, 'a']],
    [[...pol(56, 50), 0, 0, 'b'], [2.4, -81, 0, -92, 'a'], [2.6, -112.6, 0, -120, 'ab'], [2.4, -81, 0, 0, 'b'], [...pol(34.4, -20), 0, 0, 'ab']],
  ] },
  poet: { win: 240, len: 3, days: [
    [[...sh(6), 0, 0, 'a'], [...sh(-16), 0, 0, 'b'], [-2.8, -46, 0, 0, 'ab']],
    [[-2.8, -46, 0, 0, 'b'], [...sh(6), 0, 0, 'ab'], [...sh(34), 0, 0, 'a']],
    [[...sh(34), 0, 0, 'ab'], [...sh(12), 0, 0, 'b'], [...sh(-16), 0, 0, 'ab']],
  ] },
};

// 정수 → 0~1 (같은 입력 → 같은 값, 어느 PC에서나)
function h01(a, b, c) { let x = (imul(a | 0, 73856093) ^ imul(b | 0, 19349663) ^ imul(c | 0, 83492791)) >>> 0; for (let i = 0; i < 2; i++) x = imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
const who = (id) => RESIDENTS.findIndex((r) => r.id === id);
// 몇 번째 일과(s)에 무엇을: 앞의 것에서 1~n−1칸 건너뜀 → 같은 것이 잇따르지 않음 (64개마다 처음부터 다시 셈)
const DAY = 64, memo = new Map();
function dayOf(id, s) {
  const C = DAYS[id]; if (C.turn != null) return (((s + C.turn) % C.days.length) + C.days.length) % C.days.length; // 차례대로 도는 사람
  const k = `${id}:${s}`; if (memo.has(k)) return memo.get(k); const D = DAYS[id].days, n = D.length, b = floor(s / DAY); let d = floor(h01(who(id), b, 3) * n);
  for (let i = b * DAY + 1; i <= s; i++) d = (d + 1 + floor(h01(who(id), i, 5) * (n - 1))) % n;
  if (memo.size > 60) memo.clear(); memo.set(k, d); return d;
}
export function stopAt(id, k) { const { len, days } = DAYS[id], s = floor(k / len), L = days[dayOf(id, s)]; return L[(k - s * len) % L.length]; }

// 탐정은 2.7초 걷고 1.5초 두리번거림(fine/moves.js walk) → 걸은 거리도 같이 멈춤
const SNEAK = (() => { const sm = (u) => { u = min(1, max(0, u)); return u * u * (3 - 2 * u); }, T = [0], n = 220, dt = 4.4 / n; for (let i = 0; i < n; i++) { const u = (i + 0.5) * dt; T.push(T[i] + dt * (1 - sm((u - 2.7) / 0.16) * (1 - sm((u - 4.2) / 0.16)))); } return { T, n, all: T[n] }; })();
export function walked(id, u) { // u초 동안 걸은 m
  const v = RES[id].v; if (id !== 'sleuth') return v * u * (id === 'poet' ? 0.855 : 1); /* 시인은 휘청이며 느려졌다 빨라짐 */ const c = floor(u / 4.4), q = max(0, ((u - c * 4.4) / 4.4) * SNEAK.n), i = min(SNEAK.n - 1, floor(q)); return v * (c * SNEAK.all + SNEAK.T[i] + (SNEAK.T[i + 1] - SNEAK.T[i]) * (q - i));
}
const ACT = { a: 'a', b: 'b', i: 'idle' };
// 거기 도착한 뒤 w초: 잠깐 서 있다가 하는 일들을 돌아가며(사이마다 쉼)
function doing(id, acts, w, seed) {
  const C = CYC[id], L = ['idle']; for (const c of acts) L.push(ACT[c], 'idle'); if (acts.length > 1 && seed > 0.5) [L[1], L[3]] = [L[3], L[1]];
  const all = L.reduce((s, m) => s + C[m], 0); w %= all; for (const m of L) { if (w < C[m]) return { move: m, u: w }; w -= C[m]; } return { move: 'idle', u: 0 };
}

// plan(a, b) = 걸어갈 점들 [..., 도착점] · stand(x, z) = 거기 설 수 있나 · chats = 수다를 켰나. 길은 한 번만 찾아 기억
export const MEET_S = 240, MEET_WALK = 45; // 수다 한 번의 칸(초) · 만나러 가고 돌아오는 데 쓰는 초
export function createRoutine(ids, plan, stand = () => true, chats = false) {
  const legs = new Map(), meets = new Map();
  const lens = (P) => { const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, D, all: D.at(-1) }; };
  const path = (a, b) => lens([a, ...(hypot(a[0] - b[0], a[1] - b[1]) < 0.02 ? [] : plan(a, b))]);
  const along = ({ P, D }, d) => { let i = 1; while (i < D.length - 1 && D[i] < d) i++; const f = min(1, (d - D[i - 1]) / (D[i] - D[i - 1] || 1)), p = P[i - 1], q = P[i]; return { x: p[0] + (q[0] - p[0]) * f, z: p[1] + (q[1] - p[1]) * f, yaw: atan2(q[0] - p[0], q[1] - p[1]) }; };
  const leg = (id, k) => {
    const key = `${id}:${k}`; let L = legs.get(key); if (L) return L; const a = stopAt(id, k - 1), b = stopAt(id, k); L = { ...path([a[0], a[1]], [b[0], b[1]]), b };
    let lo = 0, hi = DAYS[id].win; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (walked(id, m) < L.all) lo = m; else hi = m; } L.t = hi; // t = 도착하는 때
    if (legs.size > 60) legs.clear(); legs.set(key, L); return L;
  };
  const slot = (id, ms) => { const W = DAYS[id].win, t = ms / 1000 + who(id) * 37, k = floor(t / W); return { k, u: t - k * W, W }; };
  function base(id, ms) { // 수다를 빼고 본 하루 { x, z, yaw, move, u(그 동작을 시작한 지 몇 초) }
    const { k, u } = slot(id, ms), L = leg(id, k), d = walked(id, u); if (d < L.all) return { ...along(L, d), move: 'walk', u };
    const { P, b } = L; return { x: P.at(-1)[0], z: P.at(-1)[1], yaw: atan2(b[2] - b[0], b[3] - b[1]), ...doing(id, b[4], max(0, u - L.t), h01(who(id), k, 9)) };
  }
  // 💬 이 칸에 누가 만나나: 한 사람(host)이 머무는 동안 다른 사람(guest)이 걸어와 이야기하고 돌아감. 걸어서 닿을 수 있는 쌍만, 안 되면 다음 쌍
  function meet(n) {
    if (meets.has(n)) return meets.get(n); let out = null; const T0 = n * MEET_S, L = []; for (const h of ids) for (const g of ids) if (h !== g) L.push([h01(n, who(h), who(g) + 20), h, g]); L.sort((a, b) => a[0] - b[0]);
    for (const [q, host, guest] of L) {
      const talks = CHATS[`${host}+${guest}`] || CHATS[`${guest}+${host}`]; if (!talks) continue; const lines = talks[floor(h01(n, 7, who(host)) * talks.length)], dur = lines.length * LINE_S + 2.5, can = walked(guest, MEET_WALK - 1) * 1.5;
      for (let t = T0 + MEET_WALK + 5 + q * 15; t < T0 + MEET_S - MEET_WALK - dur - 2; t += 20) {
        const a = slot(host, t * 1000), H = base(host, t * 1000); if (a.u < leg(host, a.k).t + 1 || a.u + dur > a.W - 1) continue;
        const P0 = base(guest, (t - MEET_WALK) * 1000), P1 = base(guest, (t + dur + MEET_WALK) * 1000); if (max(hypot(P0.x - H.x, P0.z - H.z), hypot(P1.x - H.x, P1.z - H.z)) > can) continue;
        const at = [0.9, -0.9, 1.6, -1.6, 2.3, -2.3, 3.1].map((w) => [H.x + sin(H.yaw + w) * 1.25, H.z + cos(H.yaw + w) * 1.25]).find((p) => stand(...p)); if (!at) break;
        const go = path([P0.x, P0.z], at), back = path(at, [P1.x, P1.z]); if (max(go.all, back.all) > can) break;
        out = { host, guest, lines, t, dur, at, H, P0, P1, go, back }; break;
      }
      if (out) break;
    }
    if (meets.size > 6) meets.clear(); meets.set(n, out); return out;
  }
  const meetNow = (ms) => (chats ? meet(floor(ms / 1000 / MEET_S)) : null);
  function joined(id, ms, M) { // 수다에 낀 동안의 자리 (아니면 null)
    const s = ms / 1000 - M.t, e = s - M.dur, i = floor((s - 1) / LINE_S), mine = s > 1 && M.lines[i]?.[0] === id;
    if (id === M.host) return s < -1 || e > 0 ? null : { x: M.H.x, z: M.H.z, yaw: atan2(M.at[0] - M.H.x, M.at[1] - M.H.z), move: mine ? 'talk' : 'idle', u: s + 1, chat: true };
    if (id !== M.guest || s < -MEET_WALK || e > MEET_WALK) return null;
    if (s < 0) { const k = max(1, M.go.all / walked(id, MEET_WALK - 1)), d = walked(id, s + MEET_WALK) * k; if (d < M.go.all) return { ...along(M.go, d), move: 'walk', u: s + MEET_WALK, chat: true }; }
    if (e > 0) { const k = max(1, M.back.all / walked(id, MEET_WALK - 1)), d = walked(id, e) * k; return d < M.back.all ? { ...along(M.back, d), move: 'walk', u: e, chat: true } : { x: M.P1.x, z: M.P1.z, yaw: M.P1.yaw, move: 'idle', u: e, chat: true }; }
    return { x: M.at[0], z: M.at[1], yaw: atan2(M.H.x - M.at[0], M.H.z - M.at[1]), move: mine ? 'talk' : 'idle', u: s + MEET_WALK, chat: true };
  }
  return {
    leg, slot, base, meet,
    // out = 지금 밖에 있는 주민들 (둘 다 있어야 수다)
    at(id, ms, out = ids) { const M = meetNow(ms); return (M && out.includes(M.host) && out.includes(M.guest) && joined(id, ms, M)) || base(id, ms); },
    // 지금 저절로 하는 말 (수다 · 혼잣말) 또는 ''
    says(id, ms, out = ids, rain = false) {
      if (!chats) return ''; const M = meetNow(ms);
      if (M && out.includes(M.host) && out.includes(M.guest) && joined(id, ms, M)) { const s = ms / 1000 - M.t - 1, i = floor(s / LINE_S), l = s >= 0 && M.lines[i]; return l && l[0] === id && s - i * LINE_S < LINE_S - 0.3 ? l[1] : ''; }
      const t = ms / 1000 + who(id) * 41, k = floor(t / SOLO_S), u = t - k * SOLO_S - 20; return u >= 0 && u < 4.5 && h01(who(id), k, 11) < 0.6 ? h01(who(id), k, 14) < WALL_P ? WALL[id] : pick(rain && h01(who(id), k, 13) < 0.5 ? RAIN[id] : null, SOLO[id], h01(who(id), k, 12)) : '';
    },
  };
}
const pick = (a, b, k) => { const L = a || b; return L[floor(k * L.length)]; };
const SOLO_S = 150; // 혼잣말 칸(초) — 열에 여섯만 말함

// 👥 붐비면 줄어듦: 광장에 그려지는 사람 수(나 포함) → 밖에 있을 주민 수. 다시 나올 때는 두 명 더 빠진 뒤(왔다 갔다 하지 않게)
const quota = (n) => (n >= 8 ? 1 : n >= 6 ? 2 : 4);
export const crowd = (n, now) => { const q = quota(n); return q <= now ? q : max(now, quota(n + 2)); };
// 누가 남나: 20분마다 돌아가며
export const stay = (ids, n, ms) => { const r = floor(ms / 1200e3) % ids.length; return ids.map((_, i) => ids[(i + r) % ids.length]).slice(0, n); };
