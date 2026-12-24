// ❄️ 겨울 맞이 대단장 2 나머지 사진 (docs/dev/xmas.md 9-2장): lastride(마지막 퇴근길) · tele(텔레스트레이션 시안 화면) · fish(횟집 앞)
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/news2/etc.cjs <임시폴더>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), OUT = process.argv[2], BASE = process.env.BASE || 'http://localhost:5199';
if (!OUT) { console.log('임시폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const f = (n) => path.join(OUT, n + '.png');
async function lastride(b) {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } }); await p.route(/jsdelivr/, (r) => r.fulfill({ status: 200, body: '' }));
  await p.goto(BASE + '/until09/lastride-look.html?scene=bridge&t=8'); await p.waitForSelector('body[data-ready="1"]', { timeout: 60000 }); await p.waitForTimeout(6000);
  await p.evaluate(() => { for (const e of document.querySelectorAll('nav, button, [id*=hint], [class*=hint]')) { const t = e.getBoundingClientRect().top; if (t < 90 || t > 800) e.style.visibility = 'hidden'; } }); // 장면 고르기 단추·조작 안내
  await p.screenshot({ path: f('lastride') });
}
async function tele(b) {
  const p = await b.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 3 }); await p.goto(BASE + '/tele-mock.html?s=reveal&shot=1'); await p.waitForTimeout(1200);
  await p.screenshot({ path: f('tele'), clip: { x: 4, y: 484, width: 380, height: 330 } });
}
async function fish(b) {
  const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.goto(BASE + '/fishing.html'); await p.waitForFunction(() => window.__fish?.scene, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const u = await p.evaluate(async () => {
    window.requestAnimationFrame = () => 0;
    const THREE = await import('/node_modules/.vite/deps/three.js'), { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js'), { addHands } = await import('/src/hands.js'), { playEmote } = await import('/src/emotes.js'), { PIER } = await import('/src/campusLayout.js');
    const sc = window.__fish.scene, y = PIER.y, front = new THREE.DirectionalLight('#fff1dc', 1.6); front.position.set(2, y + 9, 60); front.target.position.set(-2, y, 42); sc.add(front, front.target); const cam = new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 900); cam.position.set(-1.2, y + 2.1, 50.2); cam.lookAt(-1.9, y + 1.45, 42);
    const L = [[{ body: 'body_uniform', head: 'head_band', face: 'face_sparkle' }, -0.7, 45.6, 'angler', 2.6], [{ body: 'body_boss_market', head: 'head_boss_towel', face: 'face_happy' }, -3.2, 44.6, 'clap', 0.9], [{ body: 'body_overalls', head: 'head_cat', face: 'face_star' }, -2.1, 45.9, 'hello', 0.9]];
    for (const [look, x, z, em, a] of L) { const c = makeCharacter('#e0333c'); applyLook(c, look); c.hands = c.hands || addHands(c); c.setHold?.(true); sc.add(c.group); c.group.position.set(x, y, z); c.group.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z) + Math.PI; c.group.updateMatrixWorld(true); const e = playEmote(c, em); for (let t = 0.03; t <= a; t += 0.03) e.tick(5 + t, Math.min(1, t * 4), 0, t); }
    const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.shadowMap.enabled = true; ren.setSize(1600, 1200, false); ren.render(sc, cam); return ren.domElement.toDataURL('image/png');
  });
  fs.writeFileSync(f('fish'), Buffer.from(u.split(',')[1], 'base64'));
}
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  await Promise.all([lastride, tele, fish].map((g) => g(b).then(() => console.log(g.name, '사진')).catch((e) => { console.log('X', g.name, e.message); process.exitCode = 1; }))); await b.close();
})();
