// ⚔️ 검 11종(+0~+10) · 웃긴 검 6종 그림 — 손잡이가 왼쪽, 끝이 오른쪽. (0, 0) = 손잡이 끝 가운데 줄
//  강화할수록 길고 넓고 장식이 많아짐. 노랑은 +7부터(많이 강화한 검), 웃긴 검은 흑백만
import { sprite, COL } from './px.js';

const { gold, pale } = COL;
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
const tipW = (u, n, w, k = 1.5) => (u > n - w * k ? (n - u) / k : w); // 끝으로 갈수록 뾰족하게

// 손잡이(감은 끈) + 폼멜 — 모든 검이 같이 씀
function grip(u, v, end, r = 1.6, pom = 2.6) {
  if (pom && Math.hypot(u - pom, v) < pom) return Math.hypot(u - pom + 0.7, v + 0.7) < pom * 0.45 ? 0 : 0.45;
  if (u >= pom && u < end && Math.abs(v) <= r) return (Math.floor(u + v * 0.6) % 3 === 0) ? 0.9 : 0.45;
  return null;
}
const steel = (v, w) => (v < -w + 1.6 ? 0 : v > w * 0.35 ? [0.3, 1] : 0.05); // 위는 하얗게, 아래는 그늘

const BLADES = [
  // +0 연습용 목검
  { n: 46, w: 3, f: (u, v) => { if (u < 13) return Math.abs(v) <= 2 && u >= 0 ? (Math.floor(u + v) % 4 < 2 ? 0 : 0.35) : null; if (u < 15) return Math.abs(v) <= 4 ? 0.7 : null; const w = u > 43 ? 3 - (u - 43) : 3 + Math.sin(u * 0.12) * 0.4; return Math.abs(v) <= w ? (Math.abs(v - Math.sin(u * 0.25) * 1.2) < 0.5 ? 0.6 : [v > 0.6 ? 0.5 : 0.3, 1]) : null; } },
  // +1 녹슨 단검: 이가 빠지고 녹 얼룩
  { n: 48, w: 4, f: (u, v, n) => { const g = grip(u, v, 13); if (u < 13) return g; if (u < 16) return Math.abs(v) <= 5 ? 0.55 : null; const w = tipW(u, n, 3.4) - (v > 0 && [22, 23, 31, 37, 38].includes(u) ? 1.6 : 0); return Math.abs(v) <= w ? (hash(u >> 1, (v + 9) >> 1) > 0.62 ? [0.62, 1] : [0.24, 1]) : null; } },
  // +2 쇠 단검
  { n: 52, w: 4, f: (u, v, n) => { const g = grip(u, v, 13); if (u < 13) return g; if (u < 16) return Math.abs(v) <= 6 ? 0.35 : null; const w = tipW(u, n, 3.6); return Math.abs(v) <= w ? (Math.abs(v) < 0.6 && u < n - 9 ? 0.5 : steel(v, w)) : null; } },
  // +3 곧은 검
  { n: 60, w: 5, f: (u, v, n) => { const g = grip(u, v, 14); if (u < 14) return g; if (u < 17) return Math.abs(v) <= 8 ? (Math.abs(v) > 6 ? 0.8 : 0.25) : null; const w = tipW(u, n, 4.2); return Math.abs(v) <= w ? (Math.abs(v) < 0.6 && u < n - 11 ? 0.55 : steel(v, w)) : null; } },
  // +4 기사 검: 끝이 동글동글한 십자 막이
  { n: 68, w: 14, f: (u, v, n) => { const g = grip(u, v, 15, 1.8, 3.2); if (u < 13) return g; if (Math.hypot(u - 16.5, Math.abs(v) - 10) < 2.6) return 0.2; if (u < 15) return g; if (u < 18) return Math.abs(v) <= 9 ? 0.35 : null; const w = tipW(u, n, 5); return Math.abs(v) <= w ? (Math.abs(v) < 1.2 && u < n - 14 ? (Math.abs(v) < 0.6 ? 0 : 0.6) : steel(v, w)) : null; } },
  // +5 넓은 검: 두 줄 홈 + 무늬
  { n: 74, w: 8, f: (u, v, n) => { const g = grip(u, v, 16, 2, 3.4); if (u < 14) return g; const q = Math.abs(v), gw = 11 - Math.abs(u - 17.5) * 0.9; if (u < 16 && q < 2.4) return g; if (u < 20) return q <= gw ? (q > 8 ? 0.7 : 0.3) : null; const w = tipW(u, n, 7, 1.7); if (q > w) return null; if (u < n - 17 && Math.abs(q - 2.6) < 0.6) return 0.55; if (u < 48 && (u % 9 === 4 && q < 1.6)) return 0.8; return steel(v, w); } },
  // +6 톱니 대검: 아랫날이 톱니
  { n: 80, w: 9, f: (u, v, n) => { const g = grip(u, v, 17, 2, 3.4); if (u < 15) return g; const q = Math.abs(v); if (u < 17 && q < 2.4) return g; if (u < 21) return q <= 11 && !(q > 8 && u < 19) ? (q > 9 ? 0.85 : 0.4) : null; const w = tipW(u, n, 7.4, 1.5); if (v < 0 ? q > w : v > w - 1.6 + (((u + 60) % 7) / 7) * 3.4) return null; if (Math.hypot(((u - 27) % 14) - 0.5, v + 1) < 2 && u > 25 && u < 66) return 1; if (v > w - 2.4) return 0.1; return v < -w + 1.6 ? 0 : [0.28 + (v > 1.5 ? 0.22 : 0), 1]; } },
  // +7 보석 대검: 잎사귀 모양 날 + 노란 심
  { n: 86, w: 9, f: (u, v, n) => { const q = Math.abs(v), g = grip(u, v, 17, 2, 3.6); if (Math.hypot(u - 19.5, v) < 3.4) return Math.hypot(u - 18.6, v + 1) < 1.3 ? 0 : [0, 0, gold]; if (u < 15) return g; if (u < 24) { const e = 11.5 - Math.abs(u - 19) * 0.8; return q <= e && q >= Math.max(0, (u - 21) * 2) ? (Math.floor(q + u * 0.5) % 4 === 0 ? 0.8 : 0.3) : (q <= 6 ? steel(v, 7) : null); } const t = (u - 24) / (n - 24), w = Math.max(0, 6.2 + Math.sin(t * Math.PI * 1.15) * 2.6) * (t > 0.78 ? (1 - t) / 0.22 : 1); if (q > w) return null; if (q < 1.6 && t < 0.8) return [0, 0, q < 0.6 ? gold : pale]; if (Math.abs(q - 2.4) < 0.5 && t < 0.78) return 0.6; return steel(v, w); } },
  // +8 날개 대검: 막이가 깃털 날개
  { n: 92, w: 20, f: (u, v, n) => {
    const q = Math.abs(v), g = grip(u, v, 18, 2, 3.6);
    if (Math.hypot(u - 22.5, v) < 3.4) return Math.hypot(u - 21.6, v + 1) < 1.2 ? 0 : [0, 0, gold];
    for (const [th, L, W] of [[1.62, 18.5, 3], [2.0, 15.5, 2.8], [2.42, 12, 2.5]]) { // 깃털 세 장
      const du = u - 23, dv = q - 1.5, al = du * Math.cos(th) + dv * Math.sin(th), pp = Math.abs(dv * Math.cos(th) - du * Math.sin(th));
      const w = al > 0 && al < L ? W * Math.pow(1 - Math.abs((al / L) * 1.5 - 0.55) ** 2.4, 0.5) : 0;
      if (pp < w) return pp > w - 0.9 ? 0.85 : al < L * 0.45 ? [0.35, 1] : 0;
    }
    if (u < 20) return g;
    const w = tipW(u, n, u < 32 ? 6 + (u - 26) * 0.35 : 8, 1.9);
    if (u < 24 ? q > 4 : q > w) return null;
    if (u > 28 && u < n - 22) { if (q < 1) return [0, 0, gold]; if (q < 3.4 && (u + Math.floor(q)) % 8 < 3) return [0, 0, pale]; }
    if (Math.abs(q - 4.4) < 0.5 && u > 28 && u < n - 20) return 0.55;
    return steel(v, w);
  } },
  // +9 번개 대검: 날이 번개처럼 꺾임
  { n: 97, w: 14, f: (u, v, n) => { const g = grip(u, v, 18, 2, 3.8), q0 = Math.abs(v); if (Math.hypot(u - 22, v) < 3.8) return Math.hypot(u - 21, v + 1.2) < 1.4 ? 0 : [0, 0, gold]; if (u < 27) { const e = 13 - Math.abs(u - (22 + (v > 0 ? 1 : -1) * (q0 > 6 ? 2 : 0))) * 2.2; if (q0 <= e && u >= 17) return Math.floor(q0) % 3 === 0 ? 0.85 : 0.35; if (u < 19) return g; } if (u < 22) return null; const seg = (u - 26) % 22, z = (seg < 15 ? -3.4 + seg * 0.45 : 3.35 - (seg - 15) * 0.96) * (u > n - 14 ? (n - u) / 14 : 1), w = tipW(u, n, 7, 2.4), c = v - z, q = Math.abs(c); if (q > w) return null; if (u < n - 12) { if (q < 1.2) return [0, 0, gold]; if (q < 2.6) return [0, 0, pale]; if (q < 3.4) return 0.6; } return steel(c, w); } },
  // +10 스매시 대검: 막이가 탁구채, 폼멜이 탁구공
  { n: 102, w: 15, f: (u, v, n) => { const q = Math.abs(v); if (Math.hypot(u - 4, v) < 4.2) return Math.hypot(u - 3, v + 1.4) < 1.5 ? 0 : [0, 0, v > 1.6 ? gold : pale]; if (u < 18 && q <= 2.2) return u >= 7 ? (Math.floor(u + v * 0.6) % 3 === 0 ? 0.9 : 0.4) : null; const r = Math.hypot(u - 27, v * 0.92); if (r < 12.4 && u < 34) { if (r > 10.6) return 0.1; if (Math.abs(u - 19.5) < 0.6) return 0; if (Math.hypot(u - 27, v) < 4) return Math.hypot(u - 26, v + 1.3) < 1.4 ? 0 : [0, 0, gold]; return u < 19 ? 0.35 : [0.72, 1]; } if (u < 30) return null; let w = tipW(u, n, 9.6, 1.9); if (u < 44) w = Math.max(w - (44 - u) * 0.12, 5); if (u > 44 && u < 86 && (u - 44) % 21 < 5) w += (5 - ((u - 44) % 21)) * 0.7; if (q > w) return null; if (u < n - 16) { if (q < 1.4) return [0, 0, 0xffffffff | 0]; if (q < 3) return [0, 0, gold]; if (q < 4.6) return [0, 0, (u * 2 + Math.floor(q)) % 9 < 5 ? pale : gold]; if (q < 5.4) return 0.7; } else if (q < 1.4) return [0, 0, gold]; return steel(v, w); } },
];

const FUN = {
  // 🥬 대파: 왼쪽 뿌리 수염, 하얀 대, 갈라진 초록(진한 회색) 잎
  leek: { n: 88, w: 16, f: (u, v) => { if (u < 7) { const r = Math.round(v * 1.2 + Math.sin(u) * 0.8); return Math.abs(v) < 6 - u * 0.35 && ((r % 3) + 3) % 3 === 0 ? 0.55 : null; } if (u < 44) { const w = 3.9 - (u < 11 ? (11 - u) * 0.2 : 0); return Math.abs(v) <= w ? (v < -1.4 ? 0 : Math.abs(v - 1.4) < 0.5 ? 0.3 : [Math.max(0.03, (u - 30) * 0.03), 1]) : null; } const t = (u - 44) / 44; let best = null; for (const [s, L] of [[0, 1], [-1, 0.92], [1, 0.84]]) { if (t > L) continue; const c = s * (t * t * 13 + t * 3) + (s ? 0 : Math.sin(u * 0.16) * 1.6), w = 3.7 * (1 - (t / L) ** 2 * 0.8), e = Math.abs(v - c); if (e <= w) best = e > w - 1 ? 0.95 : e < 0.6 ? 0.45 : [0.62, 1]; } return best; } },
  // 🐟 고등어: 꼬리를 잡고 휘두름(머리가 오른쪽)
  fish: { n: 80, w: 13, f: (u, v) => { const q = Math.abs(v); if (u < 14) { const e = 3 + (14 - u) * 0.72; return q <= e && !(u < 7 && q < (7 - u) * 1.2) ? (Math.floor(q * 1.1 + u * 0.3) % 3 === 0 ? 0.85 : 0.45) : null; } const t = (u - 14) / 66, w = 2.6 + Math.sin(Math.min(1, t * 1.02) ** 0.85 * Math.PI) * 8.4; if (u > 30 && u < 44 && v < 0 && q > w && q < w + 4.5 - Math.abs(u - 36) * 0.5) return u % 2 ? 0.9 : 0.4; if (u > 40 && u < 50 && v > 0 && q > w && q < w + 3 - Math.abs(u - 44) * 0.6) return 0.6; if (q > w || u >= 80) return null; if (Math.hypot(u - 70, v + 1.6) < 2.7) return Math.hypot(u - 70, v + 1.6) < 1.3 ? 1 : 0; if (Math.abs(u - 62 - (v * v) / 22) < 0.7 && q < w - 1) return 0.8; if (u > 74 && v > 0.6 && v < 1.6) return 1; if (u > 49 && u < 58 && v > 1 && v < 4 - (58 - u) * 0.2 && v > 1) return 0.55; if (v < 0.4 && u < 61) return Math.floor(u + Math.sin(v * 1.3) * 2.4) % 5 < 2 ? 1 : [0.5, 1]; if (v < 1.2) return 0.25; return Math.hypot((u % 6) - 3, (v % 4) - 2) < 0.8 ? 0.2 : 0; } },
  // 🔨 뿅망치: 주름 잡힌 머리
  toy: { n: 74, w: 18, f: (u, v) => { const q = Math.abs(v); if (u < 48) return q <= 2 ? (u < 14 ? (u % 3 ? 0.55 : 0.2) : v < -0.5 ? 0 : 0.2) : null; if (u > 73) return null; const rib = (Math.floor(q) % 4) < 2; if (q <= 4) return Math.hypot(u - 60, v) < 2.6 ? 0.9 : [0.35, 1]; if (q < 13) return u >= (rib ? 48 : 50) && u <= (rib ? 73 : 71) ? (rib ? (u < 53 ? 0 : [0.2, 1]) : 0.75) : null; return q < 17 ? (u < 54 ? 0.2 : 0.55) : null; } },
  // 🥖 바게트: 칼집 다섯 줄
  bread: { n: 94, w: 9, f: (u, v) => { const t = (u - 47) / 47, w = Math.min(7.6, 8.4 * Math.pow(Math.max(0, 1 - Math.abs(t) ** 3.2), 0.6)), q = Math.abs(v); if (q > w || w < 0.5) return null; const s = ((u + v * 1.3 - 15) % 16 + 16) % 16; if (u > 10 && u < 84 && s < 5 - Math.abs(v + 1) * 0.35 && v < 5 && v > -w + 1.2) return s < 1 ? 0.85 : 0; return hash(u, v) > 0.95 ? 0.7 : [v < -3 ? 0.22 : v < 2.5 ? 0.4 : 0.6, 1]; } },
  // 📏 30cm 자: 눈금 + 숫자 + 구멍
  ruler: { n: 98, w: 8, f: (u, v) => { if (Math.abs(v) > 6.4 || u < 0 || u > 97) return null; if (Math.hypot(u - 5, v + 0.2) < 2) return Math.hypot(u - 5, v + 0.2) < 1.2 ? 1 : 0.5; if (u > 9 && u < 94 && u % 3 === 0) { const L = (u - 12) % 15 === 0 ? 5 : 2.6; if (v < -6 + L) return 1; } const D = ['', '5', '10', '15', '20', '25'], i = Math.floor((u - 6) / 15); if (i > 0 && i < 6) { const F = { 0: '757', 1: '262', 2: '624', 5: '646' }, s = D[i], cx = 12 + i * 15 - (s.length * 4 - 1) / 2, k = Math.floor((u - cx) / 4), a = Math.floor(u - cx - k * 4), b = Math.round(v - 0.4); const G = { 0: ['111', '101', '101', '111'], 1: ['010', '110', '010', '111'], 2: ['110', '001', '010', '111'], 5: ['111', '110', '001', '110'] }; if (F[s[k]] && b >= 0 && b < 4 && a >= 0 && a < 3 && G[s[k]][b][a] === '1') return 0.85; } return v > 4.4 ? [0.3, 1] : [0.05, 1]; } },
};
// ☂️ 우산: o = 0(접힘) ~ 1(펴짐). 천이 끝(오른쪽)에서 손잡이 쪽으로 펼쳐짐
const brolly = (o) => ({ n: 90, w: 30, f: (u, v) => {
  const q = Math.abs(v);
  if (u < 9 && v >= -1.5) { const r = Math.hypot(u - 8, v - 5); if (r > 3.6 && r < 6.6 && (u < 8 || v > 5)) return v > 6 ? 0.8 : 0.5; } // 둥근 손잡이
  if (u >= 8 && u < 30 && q <= 1.5) return u < 18 ? 0.55 : 0.15;
  if (u >= 84) return u < 90 && q <= 1 ? 0.8 : null;
  const s = (84 - u) / (54 - o * 26); // 0 = 끝, 1 = 천 가장자리
  if (s < 0 || s > 1.12) return q <= 1.2 && u >= 30 ? 0.3 : null;
  const W = o < 0.05 ? Math.min(5.6, 1.4 + s * 6) * (s > 0.86 ? 1 - (s - 0.86) * 2.4 : 1) : Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, s)) ** 2)) * (5.6 + o * 22);
  const edge = 1 - (o > 0.05 ? Math.abs(Math.sin((q / Math.max(1, W)) * Math.PI * 1.5)) * 0.1 : 0);
  if (q > W || s > edge) return q <= 1.2 ? 0.3 : null;
  const p = q / Math.max(1, W), rib = Math.abs(p - 0.36) < 0.05 || Math.abs(p - 0.72) < 0.04 || q < 0.6;
  if (rib) return 0.85;
  if (o < 0.05 && s > 0.62 && s < 0.7) return 0; // 접었을 때 묶은 끈
  return Math.floor((v < 0 ? 4 - p * 2.8 : 4 + p * 2.8)) % 2 ? [0.62, 1] : 0.05;
} });

const cache = new Map();
const make = (key, d) => { if (!cache.has(key)) { const H = d.w * 2 + 5; cache.set(key, sprite(d.n + 2, H, Math.round(d.n / 2), d.w + 2, (u, v) => d.f(u, v, d.n))); } return cache.get(key); };
// 기준점 = 검의 가운데 · half = 가운데에서 위 가장자리까지(망치가 닿는 높이)
export function blade(lv, funny, open = 0) {
  if (!funny) return make(lv, BLADES[lv]);
  if (funny === 'brolly') { const o = Math.round(Math.max(0, Math.min(1, open)) * 6) / 6; return make('brolly' + o, brolly(o)); }
  return make(funny, FUN[funny]);
}
export const half = (lv, funny) => (funny ? { leek: 5, fish: 11, toy: 17, bread: 8, ruler: 7, brolly: 6 }[funny] : [4, 4, 4, 5, 6, 8, 9, 9, 9, 10, 11][lv]);
