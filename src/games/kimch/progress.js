// 🍞 챌린지 진행 (docs/dev/kimch.md 5장): 깬 단계·들은 수업은 서버(SQL 183, 로그인), 진 횟수·하얀 빵은 이 브라우저. 손님은 모두 이 브라우저에만
import { account, kimchCall } from '../../account.js';

const key = () => `smash-kimch:${account.loggedIn ? account.nick : ''}`; // 닉네임별 (손님은 빈칸)
let at = null, st = null;
const blank = () => ({ stage: 0, lessons: 0, lose: {}, breads: 0, seen: {} });
export function prog() {
  if (at !== key()) { at = key(); try { st = { ...blank(), ...JSON.parse(localStorage.getItem(at) || '{}') }; } catch { st = blank(); } }
  return st;
}
export const save = () => { try { localStorage.setItem(at, JSON.stringify(st)); } catch { /* 저장 안 되는 브라우저: 이번만 */ } };
const take = (r) => { if (r.status !== 'ok') return r; const p = prog(); if (r.stage > p.stage) p.stage = r.stage; p.lessons |= r.lessons; save(); return r; };

// 서버와 맞추기. 서버에 없는 진행(인터넷이 끊긴 동안 깬 것)은 이 브라우저 것 그대로 보임
export async function sync() { if (account.loggedIn) take(await kimchCall('me', 0)); }
export async function begin(n) { if (account.loggedIn) take(await kimchCall('start', n)); }
// 이김: { coins, title, guest } — 코인·칭호는 서버가 첫 통과 때만 줌
export async function won(n) {
  const p = prog(); if (n > p.stage) p.stage = n; p.lose[n] = 0; save();
  if (!account.loggedIn) return { guest: true };
  const r = take(await kimchCall('win', n));
  return r.status === 'ok' ? { ...r.got } : { fail: true };
}
export async function learned(k) {
  const p = prog(); p.lessons |= 1 << (k - 1); save();
  if (!account.loggedIn) return { guest: true };
  const r = take(await kimchCall('lesson', k));
  return r.status === 'ok' ? { ...r.got } : { fail: true };
}
export function lost(n) { const p = prog(); p.lose[n] = (p.lose[n] || 0) + 1; if (n <= 8) p.breads++; save(); return p.lose[n]; }
