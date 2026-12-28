// 🛣️ '09시 길 새 그래픽' 카드 (docs/dev/xmas.md 9-3장): node scripts/news3/until09.cjs <임시폴더> [코스:초,초…]  (서버는 스스로 켬 · PHOTO=1이면 글자 없는 사진, og.cjs용)
// 소풍길 → 출근길 → 퇴근길 → 네온(터널·고가도로·다리·도심), 모두 그래픽 '높음'. 코스 4개를 동시에 찍고 이름을 새겨 한 영상으로
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { FPS, join, sheet } = require('./rig.cjs');
const [, , OUT, SHEET] = process.argv, W = 1280, H = 720, N = 24, ROOT = path.join(__dirname, '../../public');
const CUT = [['night', 18.2, '소풍길'], ['morning', 8.6, '출근길'], ['evening', 12.8, '퇴근길'], ['gaiden', 10, '네온 출근길 · 터널'], ['gaiden', 24, '네온 출근길 · 고가도로'], ['gaiden', 42.9, '네온 출근길 · 다리'], ['gaiden', 63.2, '네온 출근길 · 도심']]; // [코스, 시작(초), 이름]
const FONT = fs.readFileSync(path.join(__dirname, '../../node_modules/pretendard/dist/public/static/Pretendard-Bold.otf')).toString('base64');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(p)] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
async function shoot(b, theme, cuts, save) { // cuts = [[시작 초, 장 수, 꼬리표]]
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => console.log('ERR', theme, e.message));
  await p.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await p.addInitScript(() => { let s = 7; window.__seed = (v) => { s = v; }; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await p.goto(`http://localhost:${srv.address().port}/until09/?look=hi${theme === 'gaiden' ? '&gaiden=go&wide=1' : ''}`); await p.waitForTimeout(2500); await p.evaluate(async (u) => { document.fonts.add(await new FontFace('PV', `url(data:font/otf;base64,${u})`).load()); }, FONT);
  await p.evaluate(([theme, W, H]) => {
    musicEl.play = () => Promise.resolve(); musicEl.pause(); window.requestAnimationFrame = () => 0; cancelAnimationFrame(animationId); checkCollision = () => false; sweptCollision = () => false; __seed(11);
    selectedTheme = theme; endlessMode = true; applyTheme(); initGame(); cancelAnimationFrame(animationId); runEndless = true; if (gameState === 'COUNTDOWN') intro = null;
    const o = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = o.getContext('2d'); let F = 0;
    window.__run = () => { __seed(++F * 7919); update(1 / 24); updateFx(1 / 24); TunedCar.tick(1 / 24); updateWeather(1 / 24, roadSpeed); updateSpeedFx(1 / 24, gameState === 'PLAYING'); };
    window.__to = (t) => { while (gameState !== 'PLAYING' || gameTime < t) __run(); };
    window.__shot = (name, i) => { // 어느 코스나 넓은 화면으로
      renderer.setPixelRatio(1.4); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.render(scene, camera); g.drawImage(renderer.domElement, 0, 0, W, H);
      g.font = '44px PV'; g.fillStyle = '#fff'; g.shadowColor = '#000b'; g.shadowBlur = 14; g.textAlign = 'center'; g.fillText(name, W / 2, 176); g.shadowBlur = 0;
      const f = Math.max(0, 1 - i / 4); if (f > 0) { g.fillStyle = `rgba(255,248,235,${f * 0.6})`; g.fillRect(0, 0, W, H); } return o.toDataURL('image/jpeg', 0.93); };
  }, [theme, W, H]);
  for (const [t, n, name, k0] of cuts) { await p.evaluate((t) => __to(t), t); for (let i = 0; i < n; i++) save(k0 + i, await p.evaluate(([a, i]) => { const u = __shot(a, i); __run(); return u; }, [name, process.env.PHOTO ? 9 : i])); }
  await p.close();
}
(async () => {
  await new Promise((r) => srv.listen(0, r)); const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }), name = 'roads', d = path.join(OUT, name + '-f'); fs.mkdirSync(d, { recursive: true });
  const put = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  if (SHEET) { const [th, ts] = SHEET.split(':'); await shoot(b, th, ts.split(',').map((t, k) => [+t, 1, process.env.PHOTO ? '' : t + '초', k]), (k, u) => put(path.join(OUT, `t-${th}-${String(k).padStart(2, '0')}.jpg`), u)); }
  else {
    const by = {}; CUT.forEach(([th, t, n], k) => (by[th] = by[th] || []).push([t, N, n, k * N])); await Promise.all(Object.entries(by).map(([th, c]) => shoot(b, th, c, (k, u) => put(path.join(d, String(k).padStart(3, '0') + '.jpg'), u))));
    join(OUT, name, 'scale=1120:630', 32); sheet(OUT, name); console.log(name, CUT.length * N / FPS + '초', Math.round(fs.statSync(path.join(OUT, name + '.mp4')).size / 1024) + 'KB');
  }
  await b.close(); srv.close();
})().catch((e) => { console.log('X', e.message); process.exit(1); });
