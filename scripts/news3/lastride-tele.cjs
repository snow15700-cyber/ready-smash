// ❄️ 새해 맞이 대단장 나머지 (docs/dev/xmas.md 9-3장): lastride(마지막 퇴근길) · tele(텔레스트레이션 시안 화면)
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/news3/lastride-tele.cjs <임시폴더> [이름] [video]   (video = 4초 영상 이름.mp4)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), E = require('./enc.cjs'), OUT = process.argv[2], ONLY = process.argv[3], VIDEO = process.argv[4] === 'video', BASE = process.env.BASE || 'http://localhost:5199';
if (!OUT) { console.log('임시폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const f = (n) => path.join(OUT, n + '.png');
async function lastride(b) {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } }); await p.route(/jsdelivr/, (r) => r.fulfill({ status: 200, body: '' }));
  if (VIDEO) await p.addInitScript(() => { let s = 11; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; });
  await p.goto(BASE + '/until09/lastride-look.html?scene=bridge&t=8'); await p.waitForSelector('body[data-ready="1"]', { timeout: 60000 }); await p.waitForTimeout(6000);
  await p.evaluate(() => { for (const e of document.querySelectorAll('nav, button, [id*=hint], [class*=hint]')) { const t = e.getBoundingClientRect().top; if (t < 90 || t > 800) e.style.visibility = 'hidden'; } }); // 장면 고르기 단추·조작 안내
  if (!VIDEO) { await p.screenshot({ path: f('lastride') }); return; }
  for (let i = 0; i < E.FPS * 4; i++) { await p.evaluate(async () => { const L = __look; for (let k = 0; k < 5; k++) { L.step(1 / 120); for (let j = 0; j < 8; j++) await 0; } L.show(); }); const g = E.frame(OUT, 'lastride', i); fs.mkdirSync(path.dirname(g), { recursive: true }); await p.screenshot({ path: g, type: 'jpeg', quality: 92 }); }
  E.join(OUT, 'lastride', 'scale=800:600');
}
async function tele(b) {
  const p = await b.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 3 }); await p.goto(BASE + '/tele-mock.html?s=reveal&shot=1'); await p.waitForTimeout(1200);
  if (VIDEO) { // 고양이가 한 획씩 그려지고, 다 그리면 😂가 늘어남
    for (let i = 0; i < E.FPS * 4; i++) {
      await p.evaluate((t) => {
        const cv = document.querySelector('canvas[data-rv-idx="1"]'), seg = (s) => { let L = 0; for (let i = 4; i < s.length; i += 2) L += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]); return Math.max(24, L); }, all = SAMPLE_CAT_CHICKEN.map(seg), sum = all.reduce((a, b) => a + b, 0), out = [];
        let left = sum * Math.min(1, Math.max(0, (t - 0.15) / 2.5));
        SAMPLE_CAT_CHICKEN.forEach((s, n) => { if (left <= 0) return; if (left >= all[n]) { out.push(s); left -= all[n]; return; } const o = s.slice(0, 4); let L = left; left = 0; for (let i = 4; i < s.length && L > 0; i += 2) { const d = Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]) || 1, k = Math.min(1, L / d); o.push(s[i - 2] + (s[i] - s[i - 2]) * k, s[i - 1] + (s[i + 1] - s[i - 1]) * k); L -= d; } out.push(o); });
        renderStrokes(cv, out); const b = [...cv.closest('.rev-card').querySelectorAll('.rx')], n = Math.max(0, Math.min(6, Math.floor((t - 2.7) / 0.14))); b[0].textContent = '😂 ' + n; b[1].textContent = '🤔 ' + (t > 3 ? 1 : 0); b[2].textContent = '👀 ' + (t > 0.8 ? (t > 1.6 ? 2 : 1) : 0);
      }, i / E.FPS);
      const g = E.frame(OUT, 'tele', i); fs.mkdirSync(path.dirname(g), { recursive: true }); await p.screenshot({ path: g, type: 'jpeg', quality: 94, clip: { x: 4, y: 484, width: 380, height: 330 } });
    }
    E.join(OUT, 'tele', 'scale=760:660', 24); return;
  }
  await p.screenshot({ path: f('tele'), clip: { x: 4, y: 484, width: 380, height: 330 } });
}
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  await Promise.all([lastride, tele].filter((g) => !ONLY || g.name === ONLY).map((g) => g(b).then(() => console.log(g.name, VIDEO ? '영상' : '사진')).catch((e) => { console.log('X', g.name, e.message); process.exitCode = 1; }))); await b.close();
})();
