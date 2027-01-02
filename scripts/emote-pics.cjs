// 🔴 신화 감정표현 8종 목록 그림 '주인공 포스터' 찍기 (cosmetics-series.md 7장). 장면·조명·소품 = emote-pics.page.js
// 쓰기: npx vite --port 5199 를 켜고 → node scripts/emote-pics.cjs <폴더> [winter,samurai]   (폴더 = src/thumbs 면 게임에 바로 들어감)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2], only = process.argv[3];
if (!out) { console.log('저장할 폴더를 적어 주세요 (예: src/thumbs)'); process.exit(1); }
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank-emote', (r) => r.fulfill({ contentType: 'text/html', body: '<body><script type="module" src="/scripts/emote-pics.page.js"></script></body>' }));
  await p.goto((process.env.BASE || 'http://localhost:5199') + '/blank-emote');
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  fs.mkdirSync(path.join(out, 'big'), { recursive: true });
  for (const k of only ? only.split(',') : await p.evaluate(() => window.KEYS)) {
    const [big, small] = (await p.evaluate((i) => window.poster(i), k)).map((u) => Buffer.from(u.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(out, 'big', `emote_myth_${k}.webp`), big); fs.writeFileSync(path.join(out, `emote_myth_${k}.webp`), small);
    console.log(k, big.length, small.length);
  }
  await b.close();
})();
