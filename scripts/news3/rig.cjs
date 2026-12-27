// 🎬 새해 맞이 대단장 카드 영상 찍는 틀 (docs/dev/xmas.md 9-3장) — 실제 게임 화면의 시계를 멈추고 1/24초씩 넘기며 한 장씩 찍음
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const FPS = 24, SEC = 4, BASE = process.env.BASE || 'http://localhost:5199';
const LAUNCH = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] };
// 페이지 안: __freeze() 뒤로는 rAF·타이머·시계가 __step(초)로만 감. CSS 움직임도 같이
const clock = () => {
  const R = { raf: requestAnimationFrame.bind(window), st: setTimeout.bind(window), si: setInterval.bind(window), ct: clearTimeout.bind(window), pn: performance.now.bind(performance), dn: Date.now.bind(Date) };
  let frozen = false, off = 0, at = 0, dAt = 0, id = 1e7, q = [], tm = new Map(); const OD = Date;
  const pn = () => (frozen ? at : R.pn() + off), dn = () => (frozen ? dAt : R.dn() + off);
  performance.now = pn; window.Date = class extends OD { constructor(...a) { if (a.length) super(...a); else super(dn()); } static now() { return Math.round(dn()); } };
  window.requestAnimationFrame = (f) => { const n = ++id; q.push([n, f]); if (!frozen) R.raf(() => { if (!frozen) run(); }); return n; };
  window.cancelAnimationFrame = (n) => { q = q.filter((e) => e[0] !== n); };
  const run = () => { const l = q; q = []; for (const [, f] of l) { try { f(pn()); } catch (e) { console.error('rAF ' + (e.stack || e)); } } };
  window.setTimeout = (f, ms = 0, ...a) => { if (!frozen) return R.st(f, ms, ...a); const n = ++id; tm.set(n, { at: at + (+ms || 0), f: () => f(...a) }); return n; };
  window.setInterval = (f, ms = 0, ...a) => { if (!frozen) return R.si(f, ms, ...a); const n = ++id; tm.set(n, { at: at + ms, every: Math.max(4, ms), f: () => f(...a) }); return n; };
  window.clearTimeout = window.clearInterval = (n) => { if (!tm.delete(n)) R.ct(n); };
  window.__real = R; window.__freeze = () => { at = pn(); dAt = dn(); frozen = true; };
  window.__thaw = () => { off += at - (R.pn() + off); frozen = false; for (const t of tm.values()) R.st(t.f, Math.max(0, t.at - at)); tm.clear(); R.raf(run); };
  window.__step = (s) => {
    const ms = s * 1000; at += ms; dAt += ms;
    for (const a of document.getAnimations()) { try { if (a.playState === 'running') a.pause(); if (a.__n3 || a.playState === 'paused') { a.__n3 = 1; const e = a.effect?.getComputedTiming().endTime; const t = (+a.currentTime || 0) + ms; if (e !== Infinity && t >= e) a.finish(); else a.currentTime = t; } } catch {} }
    for (const [n, t] of [...tm].sort((a, b) => a[1].at - b[1].at)) if (tm.has(n) && t.at <= at) { if (t.every) t.at = at + t.every; else tm.delete(n); try { t.f(); } catch (e) { console.error('타이머 ' + (e.stack || e)); } }
    run();
  };
  window.__snap = (cv, q = 0.94) => (typeof cv === 'string' ? document.querySelector(cv) : cv).toDataURL('image/jpeg', q);
  let s = 11; window.__seed = (n = 11) => { s = n; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; };
  try { localStorage.setItem('smash-howto-seen', '1'); } catch {}
};
async function open(url, { w = 960, h = 720, dpr = 1, mobile = false, init, store } = {}) {
  if (process.env.SIZE && !/mock/.test(url)) [w, h] = process.env.SIZE.split('x').map(Number); // 큰 사진용 (og.cjs)
  const b = await chromium.launch(LAUNCH), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...(mobile ? { isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36' } : {}) }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('오류', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load|WebSocket/.test(m.text())) console.log('콘솔', m.text().slice(0, 300)); });
  await c.route(/fonts\.(googleapis|gstatic)/, (r) => { // 글꼴은 curl로 받아 둠 (브라우저는 프록시를 안 거침)
    if (process.env.FONT === '0') return r.fulfill({ status: 200, contentType: 'text/css', body: '' });
    const u = r.request().url(), d = path.join(require('os').tmpdir(), 'news3-font'), f = path.join(d, require('crypto').createHash('md5').update(u).digest('hex')); fs.mkdirSync(d, { recursive: true });
    try { if (!fs.existsSync(f)) execFileSync('curl', ['-sfL', '-m', '20', '-A', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36', '-o', f, u]); r.fulfill({ status: 200, contentType: /gstatic/.test(u) ? 'font/woff2' : 'text/css', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }); } catch { r.fulfill({ status: 200, contentType: 'text/css', body: '' }); }
  });
  await c.route('**/blank.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' }));
  await c.addInitScript(clock); if (init) await c.addInitScript(init); if (store) await c.addInitScript((o) => { for (const [k, v] of Object.entries(o)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, store);
  await p.goto(BASE + url, { timeout: 90000, waitUntil: 'domcontentloaded' }); p.shut = () => b.close(); return p;
}
// 손님으로 광장에 들어가기
async function plaza(tail = '', o = {}) {
  const p = await open('/?intro=0&debug=1&fps=0&wx=clear' + tail, o);
  await p.waitForSelector('#login-nick', { state: 'attached', timeout: 60000 });
  if (o.user) await o.user(p); else await p.evaluate(() => { const n = document.querySelector('#login-nick'); n.value = '손님'; n.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#btn-guest').click(); });
  await p.waitForFunction(() => window.__smash?.world?.plaza && window.__smash.world.isWarm, null, { timeout: 200000 });
  await p.addStyleTag({ content: '#news3,#news-win,.howto-pop{display:none!important}' });
  await p.evaluate(() => { const f = () => { document.body.classList.remove('news-cover'); document.querySelectorAll('.howto-pop').forEach((e) => e.classList.add('hidden')); }; f(); __real.si(f, 200); });
  await p.waitForTimeout(o.wait || 6000);
  await p.evaluate(() => { // __cam = 이번 장 카메라 { p, l, fov } — 게임이 정한 카메라 대신
    const w = __smash.world, r = w.render; w.render = function () { if (window.__skip) return; const c = window.__cam, k = w.camera; if (c) { k.position.set(...c.p); k.up.set(0, 1, 0); k.fov = c.fov || 45; k.lookAt(...c.l); k.updateProjectionMatrix(); k.updateMatrixWorld(true); if (window.__shadow) w.renderer.shadowMap.needsUpdate = true; } window.__before?.(); return r.apply(this, arguments); };
    window.__crowd = (L) => { // [{ id, look, from:[x,z], to, delay, dv }] 가짜 사람
      const P = __smash.plaza, now = Date.now(); P.fakeList([{ id: P.myId, nick: '나', at: P.pz.at }, ...L.map((q, i) => ({ id: q.id, nick: q.nick || '친구', look: q.look, at: 1 + i }))]);
      for (const q of L) P.fakeState({ k: 'st', id: q.id, w: { from: q.from, to: q.to || q.from, t: now + (q.delay || 0) * 1000 }, seat: null, ...(q.more || {}) });
    };
    window.__notags = () => { for (const f of __smash.plaza.view.figs.values()) f.c.group.traverse((o) => { if (o.isSprite && o.material.map?.image?.width > o.material.map?.image?.height * 1.3) o.visible = false; }); };
  });
  return p;
}
const dataFile = (f, u) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); };
// 한 장씩: step(p, i, t) → data URL 또는 스크린샷 버퍼
async function film(p, out, name, step, { n = FPS * SEC, vf = 'scale=800:600', crf = 26, every = 1 } = {}) {
  const d = path.join(out, name + '-f'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  const t0 = Date.now(); let k = 0;
  for (let i = 0; i < n; i++) { if (every > 1) await p.evaluate((v) => { window.__skip = v; }, i % every !== 0); const u = await step(p, i, i / FPS); if (i % every) continue; const f = path.join(d, String(k++).padStart(3, '0') + '.jpg'); if (typeof u === 'string') dataFile(f, u); else fs.writeFileSync(f, u); }
  if (every === 1) join(out, name, vf, crf); sheet(out, name); console.log(name, k + '장', Math.round((Date.now() - t0) / 1000) + '초', every === 1 ? Math.round(fs.statSync(path.join(out, name + '.mp4')).size / 1024) + 'KB' : '');
}
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a.map(String)], { stdio: 'inherit' });
const join = (out, name, vf, crf) => ff('-framerate', FPS, '-i', path.join(out, name + '-f', '%03d.jpg'), '-vf', vf, '-c:v', 'libx264', '-crf', crf, '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(out, name + '.mp4'));
const sheet = (out, name) => { const n = fs.readdirSync(path.join(out, name + '-f')).length, s = Math.max(1, Math.floor(n / 8)); ff('-i', path.join(out, name + '-f', '%03d.jpg'), '-vf', `select='not(mod(n,${s}))',scale=480:-2,tile=4x2`, '-frames:v', 1, '-q:v', 4, path.join(out, name + '-sheet.jpg')); };
module.exports = { FPS, SEC, BASE, open, plaza, film, join, sheet, dataFile, ff };
