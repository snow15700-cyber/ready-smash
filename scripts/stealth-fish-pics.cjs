// 📦 쉿, 낚시 금지 물고기 그림 다시 찍기 (src/games/stealth/fishpics/*.webp). 물고기 모양(fishing/models.js)이나 종류(stealth/rules.js FISH)를 바꾸면 실행
// 쓰는 법: npm run dev를 켜 둔 채  node scripts/stealth-fish-pics.cjs [주소]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:5173', dir = path.join(__dirname, '../src/games/stealth/fishpics'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }), p = await b.newPage();
  await p.goto(`${url}/?intro=0&lite=1`, { waitUntil: 'domcontentloaded' });
  const out = await p.evaluate(async () => {
    const D = await import('/src/games/fishing/dex.js'), { FISH } = await import('/src/games/stealth/rules.js'), r = {};
    for (const id of Object.keys(FISH)) for (const sil of [false, true]) { const im = D.modelImage(id, sil, 180, true); await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 180; c.getContext('2d').drawImage(im, 0, 0); r[sil ? `${id}-dark` : id] = c.toDataURL('image/webp', 0.92); }
    return r;
  });
  for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(dir, `${k}.webp`), Buffer.from(v.split(',')[1], 'base64'));
  console.log(Object.keys(out).length, '장'); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
