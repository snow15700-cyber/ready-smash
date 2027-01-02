// 시안 화면의 장면을 시각별로 찍기: OUT=폴더 node scripts/paddle/scenes.cjs look@0.5,cut@2.3,win@4.5 '&w=revolver&n=19'  (먼저 npx vite --port 5199). 가는 동안은 안 그려서 빠름
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 600 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type()==='error' && !/net::|Failed to load/.test(m.text()) && console.log('CON', m.text().slice(0,600)));
  await p.route(/jsdelivr|fonts\./, r => r.fulfill({ status: 200, body: '' }));
  const first = process.argv[3] || '';
  await p.goto('http://localhost:5199/paddle-mock.html?t=0.1&shot=1' + first);
  await p.waitForFunction(() => window.__pad, null, { timeout: 15000 }); await p.waitForTimeout(1500);
  for (const s of process.argv[2].split(',')) { const [v, t] = s.split('@'); await p.evaluate(([v, t]) => { const R = __pad.w.renderer, rr = R.render; R.render = () => {}; __pad.at(+t, v); R.render = rr; }, [v, t]); await p.waitForTimeout(300); await p.evaluate(() => __pad.w.render()); await p.screenshot({ path: `${process.env.OUT || "/tmp"}/${v}_${t}.png` }); }
  await b.close();
})();
