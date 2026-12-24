// ❄️ 겨울 맞이 대단장 2 나머지 사진 (docs/dev/xmas.md 9-2장): lastride(마지막 퇴근길) · tele(텔레스트레이션 시안 화면) · fish(횟집 앞)
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/news2/etc.cjs <임시폴더> [이름] [video]   (video = 4초 영상 이름.mp4)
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
async function fish(b) {
  const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.goto(BASE + '/fishing.html'); await p.waitForFunction(() => window.__fish?.scene, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const u = await p.evaluate(async (VIDEO) => {
    window.requestAnimationFrame = () => 0;
    const THREE = await import('/node_modules/.vite/deps/three.js'), { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js'), { addHands } = await import('/src/hands.js'), { playEmote, emoteCurve } = await import('/src/emotes.js'), { PIER } = await import('/src/campusLayout.js');
    const sc = window.__fish.scene, y = PIER.y, front = new THREE.DirectionalLight('#fff1dc', 1.6); front.position.set(2, y + 9, 60); front.target.position.set(-2, y, 42); sc.add(front, front.target); const cam = new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 900); cam.position.set(-1.2, y + 2.1, 50.2); cam.lookAt(-1.9, y + 1.45, 42);
    const ppl = [], L = [[{ body: 'body_uniform', head: 'head_band', face: 'face_sparkle' }, -0.7, 45.6, 'angler', 2.6], [{ body: 'body_boss_market', head: 'head_boss_towel', face: 'face_happy' }, -3.2, 44.6, 'clap', 0.9], [{ body: 'body_overalls', head: 'head_cat', face: 'face_star' }, -2.1, 45.9, 'hello', 0.9]];
    for (const [look, x, z, em, a] of L) { const c = makeCharacter('#e0333c'); applyLook(c, look); c.hands = c.hands || addHands(c); c.setHold?.(true); sc.add(c.group); c.group.position.set(x, y, z); c.group.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z) + Math.PI; c.group.updateMatrixWorld(true); const e = playEmote(c, em); ppl.push({ c, em, e }); if (VIDEO && em !== 'angler') { c.blade.visible = c.handle.visible = false; if (c.paddleModel) c.paddleModel.visible = false; } if (!VIDEO) for (let t = 0.03; t <= a; t += 0.03) e.tick(5 + t, Math.min(1, t * 4), 0, t); }
    const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.shadowMap.enabled = true; if (VIDEO) { ren.setSize(800, 600, false); window.__film = (t) => { ppl.forEach((m, i) => { if (i === 0) { const a = Math.min(2.62, t * 0.8 + 0.02); m.e.tick(5 + t, Math.min(1, t * 5), 0, a); } else { const a = Math.max(0, t - 1.95 - i * 0.12), c = emoteCurve(m.em, a, 9); m.e.tick(5 + t, a > 0 ? Math.max(1e-4, c.k) : 1e-4, 0, c.a || 1e-3); } m.c.tickOutfit?.(3 + t, 1 / 24); }); ren.render(sc, cam); return ren.domElement.toDataURL('image/jpeg', 0.95); }; return ''; }
    ren.setSize(1600, 1200, false); ren.render(sc, cam); return ren.domElement.toDataURL('image/png');
  }, VIDEO);
  if (VIDEO) { const n = E.FPS * 4; for (let i = 0; i < n; i += 8) (await p.evaluate(([i, F]) => Array.from({ length: 8 }, (_, k) => __film((i + k) / F)), [i, E.FPS])).forEach((v, k) => E.save(E.frame(OUT, 'fish', i + k), v)); E.join(OUT, 'fish'); return; }
  fs.writeFileSync(f('fish'), Buffer.from(u.split(',')[1], 'base64'));
}
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  await Promise.all([lastride, tele, fish].filter((g) => !ONLY || g.name === ONLY).map((g) => g(b).then(() => console.log(g.name, VIDEO ? '영상' : '사진')).catch((e) => { console.log('X', g.name, e.message); process.exitCode = 1; }))); await b.close();
})();
