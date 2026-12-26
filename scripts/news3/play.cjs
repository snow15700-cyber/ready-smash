// 🏓 로그인한 진짜 게임 화면에서 찍는 카드 (docs/dev/xmas.md 9-3장): node scripts/news3/play.cjs <임시폴더> arena|quiet|mobile|fish   (npx vite --port 5199 를 켜 둔 채 · 서버 설정이 없어 브라우저 안 가짜 서버로 로그인)
const R = require('./rig.cjs'), path = require('path'), [, , OUT, NAME, EVERY] = process.argv, O = { every: +EVERY || 1 };
const LOOK = { head: 'head_beanie', body: 'body_padding', face: 'face_happy' };
const fs = require('fs'), KEEP = path.join(OUT, 'login.json');
const opt = (o = {}) => (fs.existsSync(KEEP) ? { store: JSON.parse(fs.readFileSync(KEEP)), user: async () => {}, ...o } : { user: join, ...o }); // 한 번 로그인한 것을 임시폴더에 적어 두고 다시 씀
const join = async (p) => {
  await p.evaluate(async (look) => { const A = await import('/src/account.js'); await A.signup('연두', '1234'); await A.testCoins(99999); for (const [cat, id] of Object.entries(look)) { await A.buyItem(id, 'coins').catch(() => {}); await A.equipItem(cat, id).catch(() => {}); } }, LOOK);
  fs.writeFileSync(KEEP, await p.evaluate(() => JSON.stringify({ ...localStorage }))); await p.reload({ waitUntil: 'domcontentloaded' });
};
const T0 = Date.now(), log = (m) => process.env.LOG && console.log(m, Math.round((Date.now() - T0) / 1000));
const shot = (p) => p.screenshot({ type: 'jpeg', quality: 92 }), tick = (p) => p.evaluate(() => __step(1 / 24));
const run = async (p, s, d = 0.05) => { for (let t = 0; t < s; t += d) await p.evaluate((d) => { window.__skip = true; __step(d); window.__skip = false; }, d); };
const HIDE = '#perf-panel{display:none!important}';
const menuPart = async (name, size, btn, n) => { // 광장에 서 있다가 메뉴를 엶
  const p = await R.plaza('&xmas=0&winter=1&sky=evening', opt({ ...size, wait: 2500 })); await p.addStyleTag({ content: HIDE }); await p.evaluate(() => { __freeze(); __seed(); }); await run(p, 1.5);
  await R.film(p, OUT, name, async (p, i) => { if (i === 16) await p.evaluate((b) => (document.querySelector(b) || [...document.querySelectorAll('button')].find((e) => /메뉴/.test(e.textContent) && e.offsetParent)).click(), btn); await tick(p); return i % O.every ? '' : shot(p); }, { ...O, n, vf: 'scale=trunc(iw/2)*2:trunc(ih/2)*2' }); await p.shut();
};
const matchPart = async (name, size, n) => { // 저절로 치는 혼자 하기 (화면 글자 그대로)
  const p = await R.plaza('&film=smash&filmui=1&chanceAt=999&xmas=0&winter=1', opt({ ...size, wait: 500 })); log('들어옴'); await p.evaluate(() => { window.__skip = true; }); await p.waitForFunction(() => /started|serve|hit/.test(window.__film?.state), null, { timeout: 90000 });
  await p.addStyleTag({ content: HIDE }); await p.evaluate(() => { __freeze(); __seed(); const w = __smash.world, f = w.setArena, sf = w.setFocus; f.call(w, 'bakery'); w.setArena = () => {}; w.setFocus = () => sf.call(w, 0, 0); }); await p.waitForTimeout(1200); log('경기'); await run(p, 9); log('달림'); await p.waitForTimeout(500);
  await R.film(p, OUT, name, async (p, i) => { await tick(p); return i % O.every ? '' : shot(p); }, { ...O, n, vf: 'scale=trunc(iw/2)*2:trunc(ih/2)*2' }); await p.shut();
};
const merge = (name, L) => { const d = path.join(OUT, name + '-f'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); let k = 0; for (const n of L) for (const f of fs.readdirSync(path.join(OUT, n + '-f')).sort()) fs.copyFileSync(path.join(OUT, n + '-f', f), path.join(d, String(k++).padStart(3, '0') + '.jpg')); R.join(OUT, name, 'scale=800:600', 26); R.sheet(OUT, name); };
const SHOTS = {
  // 경기장 10곳을 도는 랠리
  async arena() {
    const p = await R.plaza('&film=smash&chanceAt=999&xmas=0&winter=1', opt({ wait: 500 })); await p.evaluate(() => { window.__skip = true; }); await p.waitForFunction(() => window.__film?.state === 'started' || window.__film?.state === 'serve' || window.__film?.state === 'hit', null, { timeout: 60000 });
    log('경기 시작');
    const L = ['gym', 'classroom', 'bakery', 'beach', 'training', 'picnic', 'evening', 'parking', 'commute', 'snow'];
    await p.evaluate(() => { __freeze(); __seed(); const w = __smash.world, f = w.setArena; window.__set = (id) => f.call(w, id); w.setArena = () => {}; const sf = w.setFocus; w.setFocus = () => sf.call(w, 0, 0); });
    await p.addStyleTag({ content: HIDE }); for (const id of L) { await p.evaluate((id) => __set(id), id); await p.waitForTimeout(500); log(id); } // 그림이 다 올 때까지
    await p.evaluate((id) => __set(id), L[0]); await run(p, 7); log('달림');
    const n = 140; await R.film(p, OUT, 'arena', async (p, i) => { if (i % 14 === 0) await p.evaluate((id) => __set(id), L[i / 14]); await tick(p); return i % O.every ? '' : shot(p); }, { ...O, n }); await p.shut();
  },
  // 광장 → 메뉴 / 경기 — 조용한 화면 (두 번 찍어 이어 붙임)
  async quietA() { await menuPart('quietA', { w: 1040, h: 780 }, '.qh-bars', 44); },
  async quietB() { await matchPart('quietB', { w: 1040, h: 780 }, 52); },
  async quiet() { merge('quiet', ['quietA', 'quietB']); },
  // 휴대폰: 세로 광장 → 돌려서 가로 경기
  async mobileA() { await menuPart('mobileA', { w: 390, h: 844, mobile: true, dpr: 1.5 }, '#menu-m', 50); },
  async mobileB() { await matchPart('mobileB', { w: 844, h: 390, mobile: true, dpr: 1.5 }, 50); },
  async mobile() {
    const p = await R.open('/blank.html'), u = (n, i) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(OUT, n + '-f', String(i).padStart(3, '0') + '.jpg')).toString('base64'), ez = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    await R.film(p, OUT, 'mobile', (p, i) => { const k = ez((i - 46) / 12), land = k > 0.5, src = land ? u('mobileB', Math.max(0, i - 46)) : u('mobileA', Math.min(49, i)); return p.evaluate(async ([src, k, land, i]) => {
      const im = new Image(); im.src = src; await im.decode(); const c = window.__c ||= Object.assign(document.createElement('canvas'), { width: 960, height: 720 }), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
      const bg = g.createLinearGradient(0, 0, 960, 720); bg.addColorStop(0, '#4a3f68'); bg.addColorStop(1, '#1e182d'); g.fillStyle = bg; g.fillRect(0, 0, 960, 720); g.translate(480, 360);
      const L = 676 + (892 - 676) * k, D = L * 390 / 844, a = -Math.PI / 2 * k; g.rotate(a); // 세로 틀 기준: 길이 L, 폭 D
      g.shadowColor = '#0008'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#0e0b16'; g.beginPath(); g.roundRect(-D / 2 - 11, -L / 2 - 11, D + 22, L + 22, 44); g.fill(); g.shadowColor = 'transparent';
      g.save(); g.beginPath(); g.roundRect(-D / 2, -L / 2, D, L, 34); g.clip(); if (land) { g.rotate(Math.PI / 2); g.drawImage(im, -L / 2, -D / 2, L, D); } else g.drawImage(im, -D / 2, -L / 2, D, L);
      const dim = Math.sin(k * Math.PI); if (dim > 0) { g.fillStyle = `rgba(14,11,22,${dim})`; g.fillRect(-L, -L, L * 2, L * 2); } g.restore(); return c.toDataURL('image/jpeg', 0.95);
    }, [src, k, land, i]); }, O); await p.shut();
  },
  // 던지기 → 낚아 올림 → 횟집에서 비쌀 때 팔기
  async fishA() {
    const p = await R.open('/fishing.html?bob=bob_duck', { w: 960, h: 720 }); await p.waitForFunction(() => window.__fish, null, { timeout: 60000 }); await p.addStyleTag({ content: 'body>*:not(canvas){display:none!important}' }); await p.waitForTimeout(2500);
    await p.evaluate(() => { document.documentElement.classList.add('quiet-hud'); __freeze(); __seed(4); }); const go = async (s) => { for (let t = 0; t < s; t += 0.04) await p.evaluate(() => __step(0.04)); }; await go(0.4);
    await R.film(p, OUT, 'fishA', async (p, i) => {
      if (i === 3) await p.evaluate(() => __fish.cast(0, 0.55)); if (i === 28) { await p.evaluate(() => { __fish.S.mode = 'ready'; }); console.log(await p.evaluate(() => { __fish.catchNow(); return __fish.S.fish?.id + ' ' + __fish.S.mode; })); }
      await tick(p); return i % O.every ? '' : shot(p);
    }, { ...O, n: 60 }); await p.shut();
  },
  async fishB() {
    const p = await R.plaza('&xmas=0&winter=1&sky=noon', opt({ w: 960, h: 720, dpr: 1.5, wait: 1500 })); await p.addStyleTag({ content: HIDE });
    await p.evaluate(async () => {
      window.__skip = false; const D = JSON.parse(localStorage.getItem('smash-local-db')), pl = Object.values(D.players || D).find((q) => q && typeof q === 'object' && 'coins' in q) || Object.values(D).find((q) => q?.coins != null), M = await import('/src/games/fishing/market.js'), { SPECIES } = await import('/src/games/fishing/rules.js');
      const { account } = await import('/src/account.js'), bag = []; let n = 0; M.MARKET_FISH.slice(0, 6).forEach((id, k) => { const s = SPECIES.find((q) => q.id === id), lo = s.min ?? s.cm?.[0] ?? 20, hi = s.max ?? s.cm?.[1] ?? 60; const one = [0.9, 0.7, 0.45, 0.2].slice(0, 4 - (k % 3)).map((u) => ({ i: ++n, cm: Math.round((lo + (hi - lo) * u) * 10) / 10, at: new Date().toISOString() })); bag.push({ id, q: 2, n: one.length, one }); });
      const S = await import('/src/games/fishing/shop.js'); Object.defineProperty(account, 'fishBag', { get: () => bag, set() {}, configurable: true }); S.openShop({});
    });
    await p.waitForTimeout(2500); await p.evaluate(() => { __freeze(); __seed(); }); await run(p, 1);
    const L = await p.evaluate(() => [...document.querySelectorAll('#fshop button, #fshop [data-id], #fshop .row')].map((b) => `${b.className}|${b.textContent.trim().slice(0, 20)}|${JSON.stringify(b.dataset)}`).slice(0, 30)); if (process.env.LOG) console.log(L.join('\n'));
    await R.film(p, OUT, 'fishB', async (p, i) => { if (i === 16 || i === 32) await p.evaluate((k) => document.querySelectorAll('#fshop .tk')[k].click(), i === 16 ? 1 : 0); await tick(p); return i % O.every ? '' : p.screenshot({ type: 'jpeg', quality: 92, clip: { x: 165, y: 125, width: 630, height: 472 } }); }, { ...O, n: 48 }); await p.shut();
  },
  async fish() { merge('fish', ['fishA', 'fishB']); },
  // 살펴보기: URLTAIL·W·H·MOBILE·JS로 아무 화면이나 한 장
  async peek() {
    const E = process.env, p = await R.plaza('&xmas=0&winter=1' + (E.TAIL || ''), opt({ w: +E.W || 960, h: +E.H || 720, mobile: !!E.MOBILE, wait: 1500 })); await p.evaluate(() => { __freeze(); __seed(); });
    const J = (E.JS || '').split('@@'); for (let i = 0; i < J.length; i++) { if (J[i]) console.log(JSON.stringify(await p.evaluate(J[i])) ?? ''); for (let k = 0; k < 8; k++) { await run(p, 0.25); await p.waitForTimeout(80); } await tick(p); await p.screenshot({ path: path.join(OUT, `${E.AS || 'peek'}-${i}.jpg`), type: 'jpeg' }); } await p.shut();
  },
};
SHOTS[NAME]().then(() => process.exit(0)).catch((e) => { console.log('X', NAME, e.message); process.exit(1); });
