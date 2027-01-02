// 📦 쉿, 낚시 금지 — 진행·보상 (docs/dev/stealth-fishing.md 5장). 로그인 = 서버(supabase/191)가 기준, 손님 = 이 브라우저에만(코인 없음)
import { account, stealthCall } from '../../account.js';
import { ALL, STEALTH } from './flag.js';
import { EPISODES, FISH, ORDERS, dealOrders, nextRun, payOf, rollRun } from './rules.js';

const key = () => `smash-stealth2:${account.loggedIn ? account.nick : ''}`, blank = () => ({ stars: [], orders: [], fish: {}, jobs: 0, best: 0, gold: false });
let at = null, st = null;
export function prog() { if (at !== key()) { at = key(); try { st = { ...blank(), ...JSON.parse(localStorage.getItem(at) || '{}') }; } catch { st = blank(); } } if (freeOpen() && (st.orders.length !== 3 || !st.orders.every((k) => ORDERS[k]))) st.orders = dealOrders(); return st; }
export const fishKinds = () => Object.keys(FISH).filter((k) => prog().fish[k] > 0).length; // 모은 종류 (도감)
const save = () => { try { localStorage.setItem(at, JSON.stringify(st)); } catch { /* 이번만 */ } };
const all = () => ALL || (STEALTH && account.loggedIn && account.nick === '테스트'); // 🧪 '테스트' 계정은 모두 열림 (?stealth=all과 같음: 안 깬 편은 보상·저장 없음)
export const open = (i) => all() || i <= prog().stars.length;
export const freeOpen = () => all() || (st?.stars.length || 0) >= EPISODES.length;
function take(r, who) { if (r.status !== 'ok' || who !== key()) return r; prog(); const { stars, orders, fish, jobs, best, gold } = r; st = { stars, orders, fish, jobs, best, gold }; save(); return r; }

export async function sync() { if (account.loggedIn) { const who = key(); take(await stealthCall('me'), who); } }
/* 시작: 차례로 걸릴 물고기를 돌려줌 (k = 's1'~'s10' 또는 주문 이름) */
export async function begin(k, sunja) {
  const q = pend(), n = q.c; if (!account.loggedIn) { q.next = nextRun(q.next, n); q.c = 0; keepPend(); return sunja ? rollRun(true) : [...q.next]; }
  const who = key(); let r; for (let i = 0; i < 3; i++) { if (i) await new Promise((f) => setTimeout(f, 1000 * i)); r = take(await stealthCall('start', k, n), who); if (r.status !== 'error') break; } // 잠깐 끊기면 두 번 더
  if (r.status !== 'ok') return null; if (who === key()) { if (q.c === n) q.c = 0; if (!r.keep) q.s = []; keepPend(); } return r.run; // keep 없음 = 196 전의 서버(시작할 때마다 새로 뽑음)
}
/* 🎡 다음에 물 물고기는 낚아야만 바뀜 (리세마라 방지, 서버 196). c = 지난 시작 뒤 낚아 올린 마릿수 · s = 룰렛으로 이미 본 자리들 · next = 손님의 다음 다섯 마리 */
let pAt = null, pd = null;
function pend() { const k = `smash-stealth-next:${account.loggedIn ? account.nick : ''}`; if (pAt !== k) { pAt = k; pd = { c: 0, s: [], next: null }; try { Object.assign(pd, JSON.parse(localStorage.getItem(k) || '{}')); } catch { /* 처음부터 */ } if (!Array.isArray(pd.s)) pd.s = []; } return pd; }
function keepPend() { try { localStorage.setItem(pAt, JSON.stringify(pd)); } catch { /* 이번만 */ } }
export const sawAt = () => pend().s;
export function saw(i) { const q = pend(); if (!q.s.includes(i)) q.s.push(i); keepPend(); }
export function landed(n) { const q = pend(); q.c = Math.max(q.c, n); q.s = q.s.filter((i) => i >= q.c); keepPend(); }
/* 끝냄 → { coins, title, item } · guest 손님 · fail 저장 못 함 · locked 아직 안 열린 편(시험) */
export async function won(k, run, n, star, ticket) {
  const who = key(); await ticket;
  if (account.loggedIn) {
    for (let i = 0; i < 3; i++) {
      const r = take(await stealthCall('win', k, n, star), who); if (r.status === 'ok') { const q = pend(); if (who === key() && run.length === 5) { for (let i = n; i < q.c; i++) q.s.push(i); q.c = 0; keepPend(); } return r.got; } if (r.status === 'locked') return { locked: true };
      if (r.status !== 'error') { await sync(); return { fail: true }; } // 앞의 부름이 이미 닿았거나 시작을 못 알림
      if (i < 2) await new Promise((f) => setTimeout(f, 1500));
    }
  }
  if (who !== key()) return { fail: true }; const p = prog(), o = ORDERS[k]; for (const q of run.slice(0, n)) p.fish[q] = (p.fish[q] || 0) + 1;
  if (o) { p.best = Math.max(p.best, payOf(o, run.slice(0, n).map((q) => FISH[q].big || 0), star)); p.jobs++; p.orders = dealOrders(p.orders, k); }
  else { const e = +k.slice(1); if (e === p.stars.length + 1) p.stars.push(star); else if (p.stars[e - 1]) p.stars[e - 1] = Math.max(p.stars[e - 1], star); p.gold = p.stars.length === EPISODES.length && p.stars.every((x) => x === 3); }
  save(); return account.loggedIn ? { fail: true } : { guest: true };
}
