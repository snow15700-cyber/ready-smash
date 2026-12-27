// 🎬 시안·전용 화면에서 찍는 카드 (docs/dev/xmas.md 9-3장): node scripts/news3/etc.cjs <임시폴더> <이름>   (npx vite --port 5199 를 켜 둔 채)
const R = require('./rig.cjs'), [, , OUT, NAME, EVERY] = process.argv, O = { every: +EVERY || 1 };
const ease = '(t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }';
const CAR2 = process.env.CAR2 || 'light'; // pet 두 번째 차
const SHOTS = {
  // ✨ 1강 → 5강 → 9강 부스터 → 10강 점프 → 13강 날개
  async carlook() {
    const p = await R.open('/carup-mock.html?shot=1&time=dusk&drive=1&car=roadster&lv=1'); await p.waitForFunction(() => window.__carupMock); await p.waitForTimeout(1500);
    await p.evaluate(() => document.fonts.load('700 60px "Pretendard Variable"', '강0123456789')).catch(() => {});
    await p.evaluate(() => { __freeze(); __seed(); window.__cv = document.getElementById('cv'); window.__o = Object.assign(document.createElement('canvas'), { width: 960, height: 720 }); });
    const CUT = [[0, 1], [14, 5], [30, 9], [46, 10], [70, 13]];
    await R.film(p, OUT, 'carlook', (p, i) => p.evaluate(([i, CUT]) => {
      const M = __carupMock, c = CUT.filter((q) => q[0] <= i).pop(), t = (i - c[0]) / 24;
      if (c[0] === i) { M.setState({ lv: c[1], boost: c[1] >= 9, doors: false, drive: true }); if (c[1] === 10) M.triggerJump(); }
      const a = 0.62 + (i / 96) * 0.5, r = c[1] === 13 ? 8.6 : 7.9; M.setCam([Math.sin(a) * r, 2.5, Math.cos(a) * r], [0, c[1] === 10 ? 1.3 : 0.95, 0]);
      __step(1 / 24); const g = __o.getContext('2d'); g.drawImage(__cv, 0, 0, 960, 720);
      const f = Math.max(0, 1 - t / 0.16); if (i && f > 0) { g.fillStyle = `rgba(255,244,220,${f * 0.75})`; g.fillRect(0, 0, 960, 720); }
      g.font = '700 74px "Pretendard Variable", sans-serif'; g.fillStyle = '#fff3d8'; g.shadowColor = '#120e20cc'; g.shadowBlur = 16; g.fillText(c[1] + '강', 48, 106); g.shadowBlur = 0; return __snap(__o);
    }, [i, CUT]), O); await p.shut();
  },
  // 🏛️ 1관 → 3관 → 5관 → 6관 섬 모형 (걸으며 둘러봄)
  async museum() {
    const p = await R.open('/museum-mock.html?v=room6&shot=1&campus=0'); await p.waitForFunction(() => window.__mus, null, { timeout: 60000 });
    await p.evaluate(() => __freeze()); // 시안 화면 자기 그리기는 멈춤
    await p.evaluate(async (look) => {
      const THREE = await import('/node_modules/.vite/deps/three.js'), { ROOMS, BRIGHT } = await import('/src/games/museum/rooms.js'), { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js');
      const ren = new THREE.WebGLRenderer({ antialias: true }); ren.setSize(960, 720, false); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
      const sun = new THREE.DirectionalLight('#ffe9c8', 1.35), hemi = new THREE.HemisphereLight('#fff6e6', '#8f7a66', 1.35), sc = new THREE.Scene(); sc.background = new THREE.Color('#2a2438'); sun.position.set(-4, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sc.add(hemi, sun);
      const me = makeCharacter('#e0333c'); applyLook(me, look); sc.add(me.group); const cam = new THREE.PerspectiveCamera(44, 4 / 3, 0.1, 100), made = {};
      const get = (n) => { if (!made[n]) { made[n] = ROOMS[n][1]({ front: true }); sc.add(made[n].group); } return made[n]; };
      window.M = { get, draw(n, C, P, t, spin) { for (const k in made) made[k].group.visible = +k === n; const r = get(n), b = BRIGHT[n]; hemi.intensity = 1.35 * b; sun.intensity = 1.35 * (1 + (b - 1) * 0.6); r.tick?.(t, 1 / 24); me.group.visible = !!P; if (P) { me.group.position.set(P[0], Math.abs(Math.sin(t * 8)) * 0.05, P[1]); me.group.rotation.y = P[2]; } cam.fov = C[2]; cam.position.set(...C[0]); cam.lookAt(...C[1]); cam.updateProjectionMatrix(); ren.render(sc, cam); return ren.domElement.toDataURL('image/jpeg', 0.94); } };
      for (const n of [0, 2, 4, 5]) { get(n); await get(n).ready; } window.__rm = ROOMS.map(([r]) => [r.title, r.half]);
    }, { body: 'body_padding', head: 'head_beanie', face: 'face_happy' });
    console.log(await p.evaluate(() => JSON.stringify(__rm))); await p.waitForTimeout(3000);
    const CUT = [[0, 0], [24, 2], [46, 4], [66, 5]], m = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const CAM = { 0: [[[-4.6, 2.5, 3.5], [1.2, 0.85, -1.4]], [[-3.4, 2.35, 3.5], [0.9, 0.85, -1.4]]], 2: [[[4.6, 2.5, 3.5], [-1.2, 0.85, -1.4]], [[3.4, 2.35, 3.5], [-0.9, 0.85, -1.4]]], 4: [[[-4.6, 2.5, 3.5], [1.2, 0.85, -1.4]], [[-3.4, 2.35, 3.5], [0.9, 0.85, -1.4]]], 5: [[[2.8, 3.3, 4.2], [0, 0.6, 0]], [[1.2, 2.7, 3.7], [0, 0.6, 0]]] };
    const LEN = { 0: 24, 2: 22, 4: 20, 5: 30 };
    await R.film(p, OUT, 'museum', (p, i) => { const [s, n] = CUT.filter((q) => q[0] <= i).pop(), k = (i - s) / LEN[n], [A, B] = CAM[n], sd = n === 2 ? 1 : -1; return p.evaluate((a) => M.draw(...a), [n, [m(A[0], B[0], k), m(A[1], B[1], k), n === 5 ? 35 : 47], n === 5 ? null : [sd * (3.1 - k * 0.5), 0.4 - k * 0.5, sd * 0.9], 3 + i / 24]); }, O); await p.shut();
  },
  // 🎰 동전 → 손잡이 → 캡슐 → 등장 (진짜 뽑기 화면)
  async gacha() {
    const p = await R.open('/gacha-mock.html?g=legend&n=1&pool=char&auto=1' + ('&item=' + (process.env.ITEM || 'body_bear')), { w: 1100, h: 825 }); await p.waitForFunction(() => window.__gm, null, { timeout: 60000 }); await p.evaluate(() => { __freeze(); __seed(); }); await p.addStyleTag({ content: '.lab{display:none!important}' }); await p.waitForTimeout(3000);
    let at = 0; const go = async (to) => { while (at < to - 1e-6) { const d = Math.min(0.1, to - at); await p.evaluate((d) => __step(d), d); at += d; } };
    const CUT = process.env.CUT ? JSON.parse(process.env.CUT) : [[0, 1.3], [28, 6.0], [54, 9.4]]; // [몇 장째부터, 그때의 시각(초)] — 지루한 기다림은 건너뜀
    await R.film(p, OUT, 'gacha', async (p, i) => { const [s, t] = CUT.filter((q) => q[0] <= i).pop(); await go(t + (i - s) / 24); return i % O.every ? '' : p.screenshot({ type: 'jpeg', quality: 92 }); }, { ...O, vf: 'crop=940:705,scale=800:600' }); await p.shut();
  },
  // 🎣 낚싯대 10종을 훑고 → 찌 8종
  async gear() {
    const p = await R.open('/fish-items.html?tab=rod&view=all'); await p.waitForFunction(() => window.__items, null, { timeout: 60000 }); await p.waitForTimeout(2500);
    await p.evaluate(() => { const I = __items; I.renderer.setAnimationLoop(null); __freeze(); __seed(); I.renderer.setPixelRatio(1); I.renderer.setSize(960, 720, false); I.cam.clearViewOffset(); window.__hit = new Set(); });
    await R.film(p, OUT, 'gear', (p, i) => p.evaluate((i) => {
      const I = __items, c = I.cam, B = 58, bob = i >= B, k = bob ? (i - B) / (95 - B) : i / B, e = k * k * (3 - 2 * k); I.st.tab = bob ? 'bob' : 'rod';
      const L = bob ? I.floats : I.rack, x = bob ? -1.35 + 3.0 * e : -2.3 + 4.75 * e;
      L.forEach((r, n) => { const X = bob ? r.o.position.x : r.o.root.position.x, key = (bob ? 'b' : 'r') + n; if (X < x + 0.25 && !__hit.has(key)) { __hit.add(key); if (bob) r.o.userData.hit?.(true); else r.o.hit(true); } });
      I.step(1 / 24); const WY = -1.1;
      if (!bob) for (const r of L) { const u = Math.max(0, 1 - Math.abs(r.o.root.position.x - x) / 0.5); r.o.root.position.y = 0.33 + u * u * (3 - 2 * u) * 0.22; r.o.root.scale.setScalar(1 + u * 0.06); }
      else for (const r of L) { const u = Math.max(0, 1 - Math.abs(r.o.position.x - x) / 0.45); r.o.position.y += u * u * 0.12; }
      c.fov = bob ? 34 : 40; c.aspect = 4 / 3; if (bob) { c.position.set(x + 0.25, WY + 0.95, 8.6); c.lookAt(x, WY + 0.18, 6); } else { c.position.set(x + 0.5, 1.95, 4.3); c.lookAt(x, 1.55, 0); }
      c.updateProjectionMatrix(); if (window.__skip) return ''; I.renderer.render(I.scene, c); return __snap(I.renderer.domElement);
    }, i), O); await p.shut();
  },
  // 🎸 진짜 줄다리기를 박자에 딱 맞게 (전설 낚싯대 3종)
  async legend() {
    const p = await R.open('/fishing.html?rod=rod_guitar&bob=bob_mirror'); await p.waitForFunction(() => window.__fish, null, { timeout: 60000 }); await p.addStyleTag({ content: 'body>*:not(canvas){display:none!important}' }); await p.waitForTimeout(2500);
    await p.evaluate(() => { document.documentElement.classList.add('quiet-hud'); __freeze(); __seed(); const F = __fish; F.TUNE.fish = 'random'; window.__auto = () => { const R = F.S.R; if (!R) return; const t = F.rt(); for (const n of R.notes) if (!n.res && t >= n.t - 0.021) { n.len = 0; F.hit(); } }; window.__fight = (rod) => { if (F.S.mode !== 'ready') return F.S.mode; F.setGear({ rod, bob: 'bob_disco' }); return F.fightAt(1); }; });
    const go = async (s) => { for (let t = 0; t < s; t += 0.04) await p.evaluate(() => { __step(0.04); __auto(); }); };
    const CUT = [[0, 'rod_guitar'], [36, 'rod_eq'], [66, 'rod_galaxy']];
    await R.film(p, OUT, 'legend', async (p, i) => {
      const c = CUT.find((q) => q[0] === i); if (c) { await p.evaluate(() => { __fish.S.mode = 'ready'; __fish.S.R = null; }); await go(0.2); const r = await p.evaluate((r) => __fight(r), c[1]); if (r !== true) console.log('줄다리기', r); await go(+process.env.PRE || 5); }
      await p.evaluate(() => { __step(1 / 24); __auto(); }); return i % O.every ? '' : p.screenshot({ type: 'jpeg', quality: 92 });
    }, { ...O, vf: 'crop=820:615:110:0,scale=800:600' }); await p.shut();
  },
  // 🌅 공이 튀며 새 광장 섬을 깨움 (진짜 접속 화면 그림 파일)
  async entry() {
    const p = await R.open('/blank.html'); await p.addStyleTag({ url: 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&display=swap' });
    await p.evaluate(async () => {
      await document.fonts.load('700 62px "Gowun Batang"', '준비하시고, 스매시!');
      const { createShow } = await import('/src/ui/entryShow.js'), SPOT = await (await fetch('/scripts/entry-spots.json')).json(), W = 960, H = 720;
      const gl = document.createElement('canvas'), cv = document.createElement('canvas'), out = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const show = createShow(gl, cv, { v: 1, at: 'plaza', short: false, calm: false, pics: { pic: '/entry/isle/w-evening.webp', map: '/entry/isle/w-map.webp' }, scene: SPOT.isleN, m: false }, () => {}); show.size(W, H, 1); show.start(); show.prog(1);
      window.__show = show; for (let i = 0; i < 60; i++) { show.frame(performance.now() / 1000); await new Promise((r) => setTimeout(r, 50)); }
      __freeze(); show.reset(); show.start(); window.__draw = (i) => { __step(1 / 24); if (i === 1) show.prog(5); show.frame(performance.now() / 1000); const g = out.getContext('2d'); g.fillStyle = '#1e182d'; g.fillRect(0, 0, W, H); g.drawImage(gl, 0, 0, W, H); g.drawImage(cv, 0, 0, W, H); const a = Math.min(1, i / 10); g.globalAlpha = a; g.font = '700 58px "Gowun Batang"'; g.fillStyle = '#efe0c2'; g.shadowColor = '#120e20cc'; g.shadowBlur = 14; g.fillText('준비하시고, 스매시!', 48, 662); g.shadowBlur = 0; g.globalAlpha = 1; return __snap(out); };
    });
    await R.film(p, OUT, 'entry', (p, i) => p.evaluate((i) => __draw(i), i), O); await p.shut();
  },
  // 🧭 김제빵의 부탁 → 단골 수첩 → 보상 (숨은 곳은 안 보여 줌)
  async npc() {
    const p = await R.open('/npc-mock.html?view=talk&npc=baker&stage=1', { w: 960, h: 720 }); await p.waitForFunction(() => window.__npc, null, { timeout: 60000 }); await p.addStyleTag({ content: '.mk{display:none!important}html{--s:.95!important}.nm{display:none!important}' }); await p.waitForTimeout(2500);
    await p.evaluate(() => { __freeze(); __seed(); });
    const CUT = { 0: { view: 'talk', stage: 1, step: 0, talking: true }, 38: { view: 'book', prog: 'start', sel: 'baker' }, 66: { view: 'item' } };
    await R.film(p, OUT, 'npc', async (p, i) => { await p.evaluate(([c, i]) => { if (c) Object.assign(__npc.st, c); document.documentElement.style.setProperty('--s', __npc.st.view === 'book' ? '.8' : '.95', 'important'); if (c) { Object.assign(__npc.st, c); __npc.draw(); } __step(1 / 24); }, [CUT[i], i]); return i % O.every ? '' : p.screenshot({ type: 'jpeg', quality: 92 }); }, O); await p.shut();
  },
  // 🐾 09시 출근길을 달리는 내 강화 차 + 조수석 반려동물
  async pet() {
    const p = await R.open('/blank.html'); await p.evaluate(async (eq) => {
      const [{ driverShape }, { carShape }] = await Promise.all([import('/src/games/commute/driverShape.js'), import('/src/games/carup/carShape.js')]); const shape = driverShape(eq);
      window.smashCommute = new Proxy({ xmas: false, driverShape: () => shape, carShape: async (id) => carShape(id, +new URLSearchParams(location.search).get('lk') || 18), who: () => null, me: async () => null }, { get: (o, k) => (k in o ? o[k] : async () => null) });
      const f = document.createElement('iframe'); f.src = '/until09/'; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0'; document.body.append(f);
    }, { body: 'body_padding', head: 'head_beanie', face: 'face_happy' });
    await p.waitForTimeout(6000); const f = p.frames().find((q) => /until09/.test(q.url()));
    await f.evaluate((c2) => { userData.pet = 'corgi'; userData.ownedCars = CAR_DB.map((c) => c.id); currentCarIndex = CAR_DB.findIndex((c) => c.id === c2); refreshLobbyCar(true); }, CAR2); await p.waitForTimeout(1500); await f.evaluate(() => { currentCarIndex = 0; refreshLobbyCar(true); }); await p.waitForTimeout(2500);
    await f.evaluate(() => {
      const st = document.createElement('style'); st.textContent = 'body *{visibility:hidden!important}canvas.keep3d{visibility:visible!important}'; document.head.append(st); renderer.domElement.classList.add('keep3d');
      for (let e = renderer.domElement; e && e !== document.body; e = e.parentElement) e.style.cssText += ';position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;transform:none!important;border:0!important;border-radius:0!important'; dispatchEvent(new Event('resize')); renderer.setPixelRatio(1); renderer.setSize(960, 720, false);
      __freeze(); __seed(); const r = renderer.render; window.__c = null; renderer.render = function (s, c) { if (window.__skip) return; if (s === scene && c === camera && window.__c) { const q = window.__c; c.position.set(...q.p); c.fov = q.f; c.aspect = 4 / 3; c.clearViewOffset(); c.lookAt(...q.l); c.updateProjectionMatrix(); c.updateMatrixWorld(true); } return r.call(this, s, c); };
      window.__go = (id) => { currentCarIndex = CAR_DB.findIndex((c) => c.id === id); refreshLobbyCar(true); };
    });
    const X = await f.evaluate(() => laneCenters[1]);
    await R.film(p, OUT, 'pet', async (p, i) => {
      const B = 50, two = i >= B, k = two ? (i - B) / 45 : i / 49, a = two ? 1.25 - k * 0.35 : 0.75 - k * 0.4, d = two ? 5 - k * 0.5 : 6.3 - k * 0.8, l = two ? [X + 0.5, 1.15, -0.1] : [X, 0.75, -0.2]; if (i === B) await f.evaluate((c) => __go(c), CAR2);
      await f.evaluate((o) => { window.__skip = o.skip; window.__c = o.c; __step(1 / 24); }, { skip: i % O.every !== 0, c: { p: [X + Math.sin(a) * d, two ? 1.75 : 2.05, -Math.cos(a) * d], l, f: 42 } });
      return i % O.every ? '' : p.screenshot({ type: 'jpeg', quality: 92 });
    }, O); await p.shut();
  },
};
SHOTS[NAME]().then(() => process.exit(0)).catch((e) => { console.log('X', NAME, e.message); process.exit(1); });
