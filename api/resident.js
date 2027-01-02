// Vercel 서버 함수 POST /api/resident — 주민에게 한 마디 (docs/dev/residents.md 7-5)
//  { token, id, text, hist } → DB에 횟수·한도 확인(SQL 200 pingpong_res_begin) → AI → 쓴 금액 적기(pingpong_res_end) → 대답
//  환경 변수(Vercel 설정에만): GEMINI_API_KEY · RES_AI_SECRET(DB와 나눠 가진 비밀, 브라우저가 횟수·금액을 못 건드리게) · RES_AI_MODEL(골라서)
import { createHash } from 'node:crypto';
import { MODEL, MODELS, ask } from '../src/games/residents/ai/brain.js';
import { AI_IDS, EST_USD, check } from '../src/games/residents/ai/rules.js';

const host = (v) => { try { return new URL(v).host.toLowerCase(); } catch { return ''; } };
async function rpc(fn, args) {
  const url = process.env.VITE_SUPABASE_URL, anon = process.env.VITE_SUPABASE_ANON_KEY;
  const r = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`rpc ${r.status}`);
  return r.json();
}
export const hashOf = (q, a) => createHash('sha256').update(`${q}\n${a}`).digest('hex'); // 신고할 때 진짜 이 대답이었는지 맞춰 봄 (글은 저장 안 함)

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const out = (code, o) => res.status(code).json(o);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return out(405, { status: 'error' }); }
  const from = host(req.headers?.origin);
  if (!from || from !== String(req.headers?.host || '').toLowerCase()) return out(403, { status: 'error' }); // 우리 페이지에서만
  const b = req.body;
  if (!b || typeof b !== 'object' || typeof b.token !== 'string' || b.token.length > 200 || !AI_IDS.includes(b.id) || typeof b.text !== 'string' || JSON.stringify(b).length > 4000) return out(400, { status: 'bad' });
  const text = b.text.trim(), no = check(text);
  if (no) return out(200, { status: no }); // 금칙어·힘든 말은 AI에 안 보냄 (마디 수도 안 줄어듦)
  const key = process.env.GEMINI_API_KEY, secret = process.env.RES_AI_SECRET, model = MODELS[process.env.RES_AI_MODEL] ? process.env.RES_AI_MODEL : MODEL;
  if (!key || !secret || !process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_ANON_KEY) return out(200, { status: 'off' });
  try {
    const t = await rpc('pingpong_res_begin', { p_key: secret, p_token: b.token, p_res: b.id, p_est: EST_USD });
    if (t?.status !== 'ok') { if (t?.status === 'bad_key') console.warn('[resident] RES_AI_SECRET이 DB와 달라요'); return out(200, { status: ['no_session', 'agree', 'daily', 'budget', 'off'].includes(t?.status) ? t.status : 'off' }); }
    const a = await ask({ key, model, id: b.id, text, hist: b.hist, me: { known: t.known, days: t.days } });
    if (!a.ok) console.warn('[resident]', a.why);
    await rpc('pingpong_res_end', { p_key: secret, p_ticket: t.ticket, p_usd: a.usd, p_hash: a.ok ? hashOf(text, a.say) : null }).catch(() => console.warn('[resident] 금액을 못 적음 (미리 잡은 값으로 남음)'));
    const kept = a.ok && a.note && (await rpc('pingpong_res_memo', { p_key: secret, p_ticket: t.ticket, p_memo: a.note.memo, p_line: a.note.line }).catch(() => null))?.status === 'ok'; // 💛 메모 (SQL 201)
    return out(200, a.ok ? { status: 'ok', kept, say: a.say, move: a.move, tips: a.tips, serious: a.serious, ticket: t.ticket, left: t.left } : { status: 'fail' });
  } catch { return out(200, { status: 'fail' }); }
}
