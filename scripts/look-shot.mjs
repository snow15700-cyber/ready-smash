// 📸 경기장만 찍기 (목표 그림과 비교용, docs/dev/graphics.md 5-3장). 10~20초, 게임을 켤 필요 없음
//   node scripts/look-shot.mjs <경기장> <저장할 이름> ['[[[카메라 x,y,z],[보는 곳 x,y,z],화각], …]']   → <이름>-0.jpg, -1.jpg, …
//   자리를 안 적으면 오른쪽 뒤에서 · 왼쪽 뒤에서 · 선수 눈높이 · 반대쪽 4장. playwright가 있는 곳에서만 (Claude 클라우드)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const [id, name, v] = process.argv.slice(2);
if (!name) { console.log("예: node scripts/look-shot.mjs classroom /tmp/교실"); process.exit(1); }
const views = v ? JSON.parse(v) : [[[3.2, 2.4, 6.0], [-0.7, 1, -2.5], 62], [[-3, 2.2, 6], [0.6, 1, -2.5], 62], [[0, 1.75, 3.6], [0, 1, -2.5], 62], [[2.6, 2, -5.6], [-0.8, 1, 3], 62]];
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const srv = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }); let bad = 0;
try {
  const p = await b.newPage(); p.on('pageerror', (e) => { bad = 1; console.log('오류', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad = 1; console.log('오류', m.text().slice(0, 600)); } });
  const base = srv.resolvedUrls.local[0]; await p.route('**/look-shot-blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); await p.goto(base + 'look-shot-blank');
  const { out, info } = await p.evaluate(async (a) => (await import('/scripts/look-shot.page.js')).shots(...a), [id, views]);
  out.forEach((u, i) => writeFileSync(`${name}-${i}.jpg`, Buffer.from(u.split(',')[1], 'base64'))); console.log(id, info);
} finally { await b.close(); await srv.close(); }
process.exit(bad);
