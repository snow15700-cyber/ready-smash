// Vercel 서버 함수 POST /api/resident — 주민에게 한 마디 (docs/dev/residents.md 7-5)
//  { token, id, text, hist } → DB에 횟수·한도 확인(SQL 200 pingpong_res_begin) → AI → 쓴 금액 적기(pingpong_res_end) → 대답
//  { token, id, act: me | told | del, n } → 💛 주민이 기억하는 것 보기·꺼냄·지우기 (AI를 안 부름)
//  환경 변수(Vercel 설정에만): RES_MEMO_KEY(기억을 잠그는 열쇠, 32자 이상. 바꾸면 전에 적은 것은 못 엶. 없으면 기억만 안 됨) · GEMINI_API_KEY · RES_AI_SECRET(DB와 나눠 가진 비밀, 브라우저가 횟수·금액을 못 건드리게) · RES_AI_MODEL(골라서)
import { createHash } from 'node:crypto';
import { MODEL, MODELS, ask } from '../src/games/residents/ai/brain.js';
import { canLock, lock, unlock } from '../src/games/residents/ai/box.js';
import { AI_IDS, EST_USD, check, editMemos, kstDay, showMemos } from '../src/games/residents/ai/rules.js';

const host = (v) => { try { return new URL(v).host.toLowerCase(); } catch { return ''; } };
async function rpc(fn, args) {
  const url = process.env.VITE_SUPABASE_URL, anon = process.env.VITE_SUPABASE_ANON_KEY;
  const r = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`rpc ${r.status}`);
  return r.json();
}
export const hashOf = (q, a) => createHash('sha256').update(`${q}\n${a}`).digest('hex'); // 신고할 때 진짜 이 대답이었는지 맞춰 봄 (글은 저장 안 함)

// 💛 기억 꺼내기 → { box, pid, list } | null
async function read(secret, token, id) {
  const mk = process.env.RES_MEMO_KEY; if (!canLock(mk)) return null;
  const r = await rpc('pingpong_res_box', { p_key: secret, p_token: token }); if (r?.status !== 'ok') return null;
  const box = r.boxes?.[id] || null, list = unlock(mk, `${r.pid}:${id}`, box); if (!list) { console.warn('[resident] 기억을 못 엶 (RES_MEMO_KEY가 바뀌었나요?)'); return null; }
  return { box, pid: r.pid, list };
}
// 바꾸기: 그사이 다른 창에서 바뀌었으면 다시 읽고 한 번 더 → { list, done(바뀌었나) } | null(못 함)
async function change(secret, token, id, act, v) {
  for (let i = 0; i < 3; i++) {
    const m = await read(secret, token, id); if (!m) return null; const L = editMemos(m.list, act, v, kstDay(Date.now())); if (!L) return { list: m.list, done: false };
    const r = await rpc('pingpong_res_box', { p_key: secret, p_token: token, p_res: id, p_old: m.box, p_new: L.length ? lock(process.env.RES_MEMO_KEY, `${m.pid}:${id}`, L) : null });
    if (r?.status === 'ok') return { list: L, done: true }; if (r?.status !== 'busy') return null;
  }
  return null;
}
const show = (L) => showMemos(L, kstDay(Date.now()));

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const out = (code, o) => res.status(code).json(o);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return out(405, { status: 'error' }); }
  const from = host(req.headers?.origin);
  if (!from || from !== String(req.headers?.host || '').toLowerCase()) return out(403, { status: 'error' }); // 우리 페이지에서만
  const b = req.body;
  if (!b || typeof b !== 'object' || typeof b.token !== 'string' || b.token.length > 200 || !AI_IDS.includes(b.id) || (b.act ? !['me', 'told', 'del'].includes(b.act) : typeof b.text !== 'string') || JSON.stringify(b).length > 4000) return out(400, { status: 'bad' });
  const secret = process.env.RES_AI_SECRET, db = !!secret && !!process.env.VITE_SUPABASE_URL && !!process.env.VITE_SUPABASE_ANON_KEY;
  if (b.act) { // 💛 AI가 쉬는 중에도 보고 지울 수 있음
    if (!db) return out(200, { status: 'off' });
    try { const m = b.act === 'me' ? await read(secret, b.token, b.id) : await change(secret, b.token, b.id, b.act, b.n); return out(200, m ? { status: 'ok', memos: show(m.list) } : { status: 'fail' }); } catch { return out(200, { status: 'fail' }); }
  }
  const text = b.text.trim(), no = check(text);
  if (no) return out(200, { status: no }); // 금칙어·힘든 말은 AI에 안 보냄 (마디 수도 안 줄어듦)
  const key = process.env.GEMINI_API_KEY, model = MODELS[process.env.RES_AI_MODEL] ? process.env.RES_AI_MODEL : MODEL;
  if (!key || !db) return out(200, { status: 'off' });
  try {
    const [t, old] = await Promise.all([rpc('pingpong_res_begin', { p_key: secret, p_token: b.token, p_res: b.id, p_est: EST_USD }), read(secret, b.token, b.id).catch(() => null)]);
    if (t?.status !== 'ok') { if (t?.status === 'bad_key') console.warn('[resident] RES_AI_SECRET이 DB와 달라요'); return out(200, { status: ['no_session', 'agree', 'daily', 'budget', 'off'].includes(t?.status) ? t.status : 'off' }); }
    const a = await ask({ key, model, id: b.id, text, hist: b.hist, me: { known: old?.list.map((m) => m.memo), days: t.days } });
    if (!a.ok) console.warn('[resident]', a.why);
    await rpc('pingpong_res_end', { p_key: secret, p_ticket: t.ticket, p_usd: a.usd, p_hash: a.ok ? hashOf(text, a.say) : null }).catch(() => console.warn('[resident] 금액을 못 적음 (미리 잡은 값으로 남음)'));
    const kept = a.ok && a.note && old ? await change(secret, b.token, b.id, 'add', a.note).catch(() => null) : null; // 💛 잠가서 계정에
    return out(200, a.ok ? { status: 'ok', kept: !!kept?.done, memos: kept ? show(kept.list) : undefined, say: a.say, mood: a.mood, move: a.move, tips: a.tips, serious: a.serious, ticket: t.ticket, left: t.left } : { status: 'fail' });
  } catch { return out(200, { status: 'fail' }); }
}
