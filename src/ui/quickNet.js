// ⚡ 빠른 매치 모집 채널 (docs/dev/modes.md 6장 '모집 채널'): 광장 사람과 탁구 입구(/pingpong/) 사람이 같이 보는 모집판
//  · 기다리는 사람은 듣기만 함(명단에 안 올림) → 모집·참가가 바뀔 때만 소식이 오감
//  · 모집·참가 중인 사람만 명단(presence)에 올림 = 늦게 온 사람도 봄. 바뀐 순간은 메시지 'qs'로도 보내 바로 보이게 (명단은 4초에 한 번만 고칠 수 있어서)
import { srvNow } from '../account.js';
import { joinQuick } from '../net.js';
import { myId } from './room.js';

const KEEP = 8000; // 명단에 없어도 메시지를 받은 지 이만큼은 믿음 (명단이 늦게 오는 동안)
const roster = new Map(); // id → { e: 다듬은 정보 | null(거둠), n: 보낸 차례, t: 받은 때 }
let link = null, listed = new Set(), sent = '', lastN = 0, onMsg = null;

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
function clean(m) {
  if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 16 || !fin(m.n)) return null;
  const q = m.q;
  const qm = q && fin(q.at) ? (['single', 'double', 'bf'].includes(q.k) ? { k: q.k, at: q.at } : typeof q.j === 'string' && q.j.length <= 16 ? { j: q.j, at: q.at } : null) : null;
  return { id: m.id, n: m.n, e: qm && { id: m.id, nick: str(m.nick, 10) || '플레이어', pid: typeof m.pid === 'string' && m.pid.length <= 64 ? m.pid : null, mob: !!m.mob, solo: !!m.solo, look: m.look && typeof m.look === 'object' ? m.look : {}, qm } };
}
function put(raw) {
  const c = clean(raw); if (!c || c.id === myId) return;
  const o = roster.get(c.id);
  if (o && o.n > c.n) return; // 메시지보다 늦게 온 옛 명단
  if (roster.size > 200 && !o) return;
  roster.set(c.id, { e: c.e, n: c.n, t: Date.now() });
}
function onList(list) { listed = new Set(list.map((m) => m?.id)); list.forEach(put); }

// 모집·참가 중인 남들 [{ id, nick, pid, mob, solo(탁구 입구에서 옴), look, qm: {k|j, at} }]
export function quickPeople() {
  const now = Date.now(), out = [];
  for (const [id, o] of roster) {
    if (now - o.t > KEEP && !listed.has(id)) { roster.delete(id); continue; }
    if (o.e) out.push(o.e);
  }
  return out;
}
export const quickMsg = (f) => { onMsg = f; };
export const quickSend = (m) => link?.send({ ...m, id: myId });
// on = 채널에 있을 때인가 · info = 내 모집·참가 { nick, pid, mob, solo, look, q } 또는 null. 바뀐 것만 보냄 (자주 불러도 됨)
export function quickSync(on, info) {
  if (on && !link) {
    sent = '';
    const l = link = joinQuick((list) => { if (link === l) onList(list); }, (m) => {
      if (link !== l || !m) return;
      if (m.k === 'qs') put(m); else if (typeof m.id === 'string') onMsg?.(m);
    });
  } else if (!on && link) { link.leave(); link = null; roster.clear(); listed = new Set(); sent = ''; }
  if (!link) return;
  const k = info ? JSON.stringify(info) : '';
  if (k === sent) return;
  sent = k;
  const m = { ...(info || {}), id: myId, n: lastN = Math.max(lastN + 1, Math.round(srvNow())) };
  if (info) link.track(m); else link.untrack();
  link.send({ ...m, k: 'qs' });
}
