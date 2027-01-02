// 🗓️ 광장 주민의 하루 (docs/dev/residents.md 3장·7-2): 서버 시각만 보고 자리·방향·동작을 정함 → 모두에게 같은 자리, 네트워크 0. three 없음(node로 점검 가능)
//  한 사람 = 짧은 일과(11~14분) 여러 개. 일과 = 들르는 곳 목록, 한 곳마다 정해진 초(win) = 걸어가기 + 거기서 하는 일. 다음 일과는 바로 앞과 다르게 고름
//  곳 = [x, z, 보는 곳 x, z, 하는 일들] · 하는 일: a·b(data.js acts) · idle 서서 구경
import { RES } from './data.js';

const { floor, hypot, atan2, min, max, imul } = Math;
export const PLAZA_IDS = ['caster', 'master', 'sleuth', 'courier'];
export const CYC = { caster: { a: 16, b: 6, idle: 5 }, master: { a: 24, b: 7.5, idle: 6 }, sleuth: { a: 7, b: 12, idle: 3 }, courier: { a: 6, b: 5.5, idle: 2 } }; // 한 번 하는 초 (동작이 한 바퀴 도는 시간의 배수)
// 탁구대 둘레 6m(경기 중이면 경기장 거품) 안에는 서지 않음. 가게 문 앞·동전 던지기 안내와도 비켜 섬
const T1 = [9.2, 20.8], T2 = [21.4, 20.9], T3 = [33.6, 20.4], F = [-12, 14], SEA = [11, -4];
export const DAYS = {
  caster: { win: 95, len: 8, days: [
    [[13.2, 14.9, ...T1, 'a'], [25, 14.8, ...T2, 'ab'], [29.6, 26.9, ...T3, 'a'], [15.4, 26.8, ...T1, 'ab']], // 탁구대 중계
    [[-4.4, 20.6, ...F, 'a'], [-5.6, 8.8, ...F, 'b'], [-6.3, -3.4, -12.3, -6.8, 'a'], [-4.2, 3.6, ...SEA, 'ia'], [3.6, 13.2, ...T1, 'a']], // 분수·물가 현장 연결
    [[9.2, -21.7, 5.4, -27, 'a'], [-1.6, -15, -6.7, -19, 'ab'], [-6.3, -3.4, -12.3, -6.8, 'a'], [13.2, 14.9, ...T1, 'a'], [25, 14.8, ...T3, 'b']], // 가게 탐방
  ] },
  master: { win: 150, len: 5, days: [
    [[-6.2, 19.4, ...F, 'a'], [-17.6, 15.2, ...F, 'b'], [-6.6, 9.8, ...F, 'a']], // 분수 둘레
    [[-4.4, 3.2, ...SEA, 'a'], [-4, 12.4, ...F, 'b'], [3.4, 12.2, ...SEA, 'a']], // 물가 명상
    [[3.4, 12.2, ...SEA, 'a'], [13.6, 11.6, ...SEA, 'b'], [13.6, 14.6, ...T1, 'i'], [-4, 12.4, ...F, 'a']], // 탁구 구경
  ] },
  sleuth: { win: 120, len: 6, days: [
    [[1.5, 15, ...T1, 'b'], [-3.6, 11.6, 0, 11.5, 'a'], [-4.4, 17.2, ...F, 'b'], [-3.4, 20.8, 0.6, 22, 'a']], // 탁구대 둘레 잠복
    [[-16.4, 7.8, -17.6, -0.6, 'b'], [-9, 2.2, -11.6, 5.3, 'a'], [-7.4, -2.4, -12.3, -6.8, 'b'], [-5, 5.6, -8, 3, 'a']], // 시계탑 조사
    [[-15.4, 19.4, ...F, 'b'], [-17.8, 14.2, -21, 10, 'a'], [-16.4, 7.8, -12, 12, 'a'], [-7, 8.4, -11.6, 5.3, 'b']], // 분수 둘레 미행
  ] },
  courier: { win: 55, len: 13, days: [
    [[-6.6, -4.4, -12.3, -6.8, 'ab'], [-2, -15.6, -6.7, -19, 'ab'], [9, -21.6, 5.4, -27, 'ab'], [18, -21, 20.2, -26.7, 'ab'], [27, -19.4, 31.4, -24.6, 'ab'], [2.8, -18.6, 5.4, -27, 'b'], [-4, 2.6, ...SEA, 'a']], // 북쪽 가게들
    [[-4, 2.6, -11.6, 5.3, 'a'], [-3.8, 13, ...F, 'b'], [13.4, 14.8, 15.3, 17.7, 'ab'], [25, 14.6, 28, 12, 'ab'], [36, 14.4, 39.4, 9.8, 'ab'], [26.6, 26, ...T3, 'a'], [3.6, 24.8, 9, 25, 'b']], // 남쪽 길
    [[-25.8, 0.9, -29, -7, 'ab'], [-20.4, 5.4, -17.6, -0.6, 'ab'], [-5.4, 8.4, ...F, 'a'], [-6.6, -4.4, -12.3, -6.8, 'ab'], [-2, -15.6, -6.7, -19, 'b'], [-3.4, 20.4, ...F, 'a']], // 서쪽 집들
  ] },
};

// 정수 → 0~1 (같은 입력 → 같은 값, 어느 PC에서나)
function h01(a, b, c) { let x = (imul(a | 0, 73856093) ^ imul(b | 0, 19349663) ^ imul(c | 0, 83492791)) >>> 0; for (let i = 0; i < 2; i++) x = imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
const who = (id) => PLAZA_IDS.indexOf(id);
// 몇 번째 일과(s)에 무엇을: 앞의 것에서 1~n−1칸 건너뜀 → 같은 것이 잇따르지 않음 (64개마다 처음부터 다시 셈)
const DAY = 64, memo = new Map();
function dayOf(id, s) {
  const k = `${id}:${s}`; if (memo.has(k)) return memo.get(k); const D = DAYS[id].days, n = D.length, b = floor(s / DAY); let d = floor(h01(who(id), b, 3) * n);
  for (let i = b * DAY + 1; i <= s; i++) d = (d + 1 + floor(h01(who(id), i, 5) * (n - 1))) % n;
  if (memo.size > 60) memo.clear(); memo.set(k, d); return d;
}
export function stopAt(id, k) { const { len, days } = DAYS[id], s = floor(k / len), L = days[dayOf(id, s)]; return L[(k - s * len) % L.length]; }

// 탐정은 2.7초 걷고 1.5초 두리번거림(fine/moves.js walk) → 걸은 거리도 같이 멈춤
const SNEAK = (() => { const sm = (u) => { u = min(1, max(0, u)); return u * u * (3 - 2 * u); }, T = [0], n = 220, dt = 4.4 / n; for (let i = 0; i < n; i++) { const u = (i + 0.5) * dt; T.push(T[i] + dt * (1 - sm((u - 2.7) / 0.16) * (1 - sm((u - 4.2) / 0.16)))); } return { T, n, all: T[n] }; })();
export function walked(id, u) { // u초 동안 걸은 m
  const v = RES[id].v; if (id !== 'sleuth') return v * u; const c = floor(u / 4.4), q = ((u - c * 4.4) / 4.4) * SNEAK.n, i = min(SNEAK.n - 1, floor(q)); return v * (c * SNEAK.all + SNEAK.T[i] + (SNEAK.T[i + 1] - SNEAK.T[i]) * (q - i));
}
const ACT = { a: 'a', b: 'b', i: 'idle' };
// 거기 도착한 뒤 w초: 잠깐 서 있다가 하는 일들을 돌아가며(사이마다 쉼)
function doing(id, acts, w, seed) {
  const C = CYC[id], L = ['idle']; for (const c of acts) L.push(ACT[c], 'idle'); if (acts.length > 1 && seed > 0.5) [L[1], L[3]] = [L[3], L[1]];
  const all = L.reduce((s, m) => s + C[m], 0); w %= all; for (const m of L) { if (w < C[m]) return { move: m, u: w }; w -= C[m]; } return { move: 'idle', u: 0 };
}

// plan(a, b) = 걸어갈 점들 [..., 도착점] (광장 PLAZA.nav.plan). 길은 한 곳마다 한 번만 찾아 기억
export function createRoutine(plan) {
  const legs = {};
  const leg = (id, k) => {
    const L = legs[id]; if (L?.k === k) return L; const a = stopAt(id, k - 1), b = stopAt(id, k), P = [[a[0], a[1]], ...(a[0] === b[0] && a[1] === b[1] ? [] : plan([a[0], a[1]], [b[0], b[1]]))], D = [0];
    for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return (legs[id] = { k, P, D, b, all: D.at(-1) });
  };
  const slot = (id, ms) => { const W = DAYS[id].win, t = ms / 1000 + who(id) * 37, k = floor(t / W); return { k, u: t - k * W, W }; };
  return {
    leg, slot,
    at(id, ms) { // { x, z, yaw, move, u(그 동작을 시작한 지 몇 초) }
      const { k, u } = slot(id, ms), L = leg(id, k), d = walked(id, u), { P, D, b } = L;
      if (d < L.all) { let i = 1; while (D[i] < d) i++; const f = (d - D[i - 1]) / (D[i] - D[i - 1] || 1), p = P[i - 1], q = P[i]; return { x: p[0] + (q[0] - p[0]) * f, z: p[1] + (q[1] - p[1]) * f, yaw: atan2(q[0] - p[0], q[1] - p[1]), move: 'walk', u }; }
      let lo = 0, hi = DAYS[id].win; if (id !== 'sleuth') lo = L.all / RES[id].v; else for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (walked(id, m) < L.all) lo = m; else hi = m; } // 도착한 때
      return { x: P.at(-1)[0], z: P.at(-1)[1], yaw: atan2(b[2] - b[0], b[3] - b[1]), ...doing(id, b[4], u - lo, h01(who(id), k, 9)) };
    },
  };
}

// 👥 붐비면 줄어듦: 광장에 그려지는 사람 수(나 포함) → 밖에 있을 주민 수. 다시 나올 때는 두 명 더 빠진 뒤(왔다 갔다 하지 않게)
const quota = (n) => (n >= 8 ? 1 : n >= 6 ? 2 : 4);
export const crowd = (n, now) => { const q = quota(n); return q <= now ? q : max(now, quota(n + 2)); };
// 누가 남나: 20분마다 돌아가며
export const stay = (n, ms) => { const r = floor(ms / 1200e3) % 4; return PLAZA_IDS.map((_, i) => PLAZA_IDS[(i + r) % 4]).slice(0, n); };
