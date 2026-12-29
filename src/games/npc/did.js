// 🏔️ 마을 셋의 부탁: 방금 한 일을 서버에 알림 (docs/dev/npc.md 7장, supabase/163). 세는 것은 서버 — 너무 빠르면 'fast'라 조금 뒤 다시 보냄
import { account, npcDidCall } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { DID, DID_OF, NPC } from './data.js';
import { npcDoneToast } from './done.js';

const SUM = new Set(['dance', 'goal', 'sled', 'snowman']); // 합쳐 보내도 되는 것
const SHOW = { goal: '골', sled: '눈썰매', snowman: '눈사람', push: '완벽한 출발', train: '기차', rush: '1분 안에 넣은 골', piece: '별 조각', riddle: '수수께끼' }; // 알림 글 (춤은 다 했을 때만)
const Q = []; let busy = false, timer = 0;
// 지금 이 소식을 기다리는 부탁이 있나 → 그 사람 진행 | null
export function wants(kind) { const id = DID_OF[kind], m = account.loggedIn && account.npc?.[id]; return m && m.on && m.step < 5 && m.n < m.goal && DID[id][m.step] === kind ? m : null; }
export function npcDid(kind, v = 1) {
  const m = wants(kind); if (!m) return false;
  const last = Q.at(-1), key = `${account.player?.id}:${m.step}`;
  if (last && last.kind === kind && last.key === key && SUM.has(kind) && !last.sent) last.v = Math.min(60, last.v + v); else Q.push({ kind, v, key, tries: 0 });
  pump(); return true;
}
export const waiting = (kind, v) => Q.some((q) => q.kind === kind && q.v === v);
async function pump() {
  if (busy || timer || !Q.length) return; busy = true; const q = Q[0], m = wants(q.kind);
  if (!m || q.key !== `${account.player?.id}:${m.step}`) { Q.shift(); busy = false; return pump(); } // 그사이 다 했거나 다른 부탁
  const was = m.n; q.sent = true; const r = await npcDidCall(q.kind, q.v); q.sent = false; busy = false;
  const again = (s) => { timer = setTimeout(() => { timer = 0; pump(); }, s * 1000); };
  if (r.status === 'fast') return again(Math.min(120, r.wait || 2));
  if (r.status === 'error' && ++q.tries < 4) return again(4 * q.tries); // 인터넷이 잠깐 끊김
  if (r.status === 'ok' && SUM.has(q.kind) && r.took < q.v && r.n < r.goal) { q.v -= r.took; if (q.v > 0) return again(1.2); }
  Q.shift();
  if (r.status === 'ok') { const u = NPC[r.id].quests[r.step][2]; if (r.n >= r.goal) npcDoneToast(); else if (r.n !== was && SHOW[q.kind]) hud.toast(`${SHOW[q.kind]} ${r.n} / ${r.goal}${u}`, 1800); }
  pump();
}
