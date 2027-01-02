// 💬 내 PC에서 주민 AI 켜기 (docs/dev/residents.md 7-5) — vite.config.js에 꽂음. '게임 켜기.bat'(preview)과 npm run dev에서만 돎. 본 서비스는 api/resident.js
//  /api/resident = 한 마디 (횟수는 브라우저의 가짜 서버가 셈) · /api/resident-compare = 두 모델의 대답 (/resident-ai-mock.html)
//  키는 .env.local의 GEMINI_API_KEY (GitHub에 안 올라감, 브라우저로도 안 보냄). 없으면 연습용 대답
//  진짜 돈이 나가므로 이 PC에서 한 달 CAP달러까지만 (쓴 값 = node_modules/.resident-ai.json)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv } from 'vite';
import { MODEL, MODELS, ask } from '../src/games/residents/ai/brain.js';
import { AI_IDS, EST_USD, TIPS, check } from '../src/games/residents/ai/rules.js';
import { RES } from '../src/games/residents/data.js';

const CAP = 2;
let n = 0;
function attach(server) {
  const root = server.config.root, file = resolve(root, 'node_modules/.resident-ai.json'), month = () => new Date().toISOString().slice(0, 7);
  const spent = () => { try { const j = JSON.parse(readFileSync(file, 'utf8')); return j.month === month() ? +j.usd || 0 : 0; } catch { return 0; } };
  const pay = (usd) => { if (existsSync(resolve(root, 'node_modules'))) writeFileSync(file, JSON.stringify({ month: month(), usd: spent() + (usd ?? EST_USD) })); };
  server.middlewares.use(async (req, res, next) => {
    const path = req.url.split('?')[0]; if (path !== '/api/resident' && path !== '/api/resident-compare') return next();
    const send = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };
    const host = String(req.headers.host || ''); let from = ''; try { from = new URL(req.headers.origin).host; } catch { /* 없음 */ }
    if (req.method !== 'POST' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || from !== host) return send(403, { status: 'error' }); // 이 PC의 우리 페이지에서만
    try {
      let s = ''; for await (const c of req) { s += c; if (s.length > 4000) return send(400, { status: 'bad' }); }
      const b = JSON.parse(s), text = String(b.text || '').trim(), no = check(text); if (!AI_IDS.includes(b.id)) return send(400, { status: 'bad' }); if (no) return send(200, { status: no });
      const env = loadEnv('production', root, ['GEMINI_', 'RES_AI_']), key = (env.GEMINI_API_KEY || '').trim(), all = path.endsWith('compare');
      if (!key) return send(200, all ? { status: 'no_key' } : { status: 'ok', practice: true, say: RES[b.id].lines[n++ % RES[b.id].lines.length], move: ['talk', 'a', 'b'][n % 3], tips: TIPS[b.id], serious: false, usd: 0 });
      if (spent() >= CAP) return send(200, { status: 'budget', cap: CAP });
      const one = async (model) => { const a = await ask({ key, model, id: b.id, text, hist: b.hist, me: { known: b.known, days: b.days } }); pay(a.usd); if (!a.ok) console.log(`  AI가 대답하지 못했어요 (${model}, ${a.why})`); return { model, ...a }; };
      if (all) return send(200, { status: 'ok', list: await Promise.all(Object.keys(MODELS).map(one)) });
      const a = await one(MODELS[env.RES_AI_MODEL] ? env.RES_AI_MODEL : MODEL); return send(200, a.ok ? { status: 'ok', say: a.say, mood: a.mood, move: a.move, tips: a.tips, serious: a.serious, note: a.note, usd: a.usd } : { status: 'fail', why: a.why, usd: a.usd });
    } catch { return send(400, { status: 'bad' }); }
  });
}
export const aiLocal = { name: 'resident-ai-local', configureServer: attach, configurePreviewServer: attach };
