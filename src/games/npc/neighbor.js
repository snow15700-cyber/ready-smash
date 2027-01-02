// 🏠 이웃이 된 단골 (docs/dev/npc.md 11장): 누가 이사 왔나 · 이사 소식을 들었나 · 불이 켜진 집을 봤나 (뒤의 둘은 이 기기에만 저장)
import { account, store } from '../../account.js';
import { HOME_OPEN } from '../home/rules.js';
import { NPC } from './data.js';
import { HOMES } from './homes.js';

// 🧪 ?npchome=1 = ⑤를 안 끝냈어도 이사 온 것처럼 (게임 켜기.bat·테스트 버전에서만, 손님도). 서버 기록은 안 바뀜
export const TRY = (() => { try { const env = import.meta.env || {}; return !!(env.DEV || !env.VITE_SUPABASE_URL || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production')) && new URLSearchParams(location.search).has('npchome'); } catch { return false; } })();
export const isNeighbor = (id) => !!(HOME_OPEN && HOMES[id]) && (TRY || !!(account.loggedIn && account.npc && account.npc[id]?.step >= 5 && (!account.npcOpen || account.npcOpen.includes(id))));
export const isMoved = (id) => !!HOMES[id]?.lot && isNeighbor(id); // 겨울 마을로 떠났나 (김제빵은 광장에 그대로)
export const homeName = (id) => HOMES[id]?.where || `${NPC[id].name}의 집`;
export const neighbors = () => Object.keys(HOMES).filter(isNeighbor).map((id) => ({ id, nick: NPC[id].name }));
// what = 'told' 이사 소식 · 'lit' 불 켜지는 것을 봄
const key = (what) => `smash-npc-${what}:${account.player?.id}`, read = (what) => (store.get(key(what)) || '').split(',').filter(Boolean);
export const noted = (what, id) => read(what).includes(id);
export const note = (what, id) => { if (!noted(what, id)) store.set(key(what), [...read(what), id].join()); };
// 만날 때마다 다음 이야기 (what = 'say' 집에서 · 'walk' 산책하다가)
export function nextSay(id, what = 'say') { const k = `smash-npc-${what}:${account.player?.id}:${id}`, L = HOMES[id][what], i = (+store.get(k) || 0) % L.length; store.set(k, String(i + 1)); return L[i]; }
