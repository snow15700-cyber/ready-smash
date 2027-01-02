// 🚪 접속 화면 그림 찍기 (docs/dev/entry.md) — 실제 광장을 찍고, '공이 닿은 곳부터 깨어나는 순서' 그림(map)도 같이 만듦
// 쓰는 법: npx vite --port 5199 를 켜 둔 채
//   node scripts/entry-pics.cjs plaza [x|w|n] [시간대…]  → public/entry/ (게임이 쓰는 것. x = 🎄 크리스마스 · w = ❄️ 겨울만 · n = 평소 · 시간대를 안 적으면 6개 모두)  광장 모양을 바꾸면 다시 찍기
//   node scripts/entry-pics.cjs plaza [xp|wp|np] [시간대…] → 📱 휴대폰을 세워 든 화면용 (900×1600, 카메라 따로 = plazaP·plazaPN)
//   앞에 ISLE=1 을 붙이면 🏗️ 새 광장 섬 → public/entry/isle/ (카메라 = isle·isleN·isleP·islePN)
//   node scripts/entry-pics.cjs evening | noon | home  → public/mock/entry/ (시안 페이지용)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', OUT = path.join(__dirname, '../public/mock/entry/'), WHAT = process.argv[2] || 'evening';
const ISLE = process.env.ISLE === '1';
const SPOT = require('./entry-spots.json'); // 카메라·공이 닿는 곳 (시안 페이지 src/entryMock.js와 같이 씀)
const save = (n, u) => { fs.writeFileSync(OUT + n, Buffer.from(u.split(',')[1], 'base64')); console.log(n, Math.round(fs.statSync(OUT + n).size / 1024) + 'KB'); };
// 화면 점마다 3D 자리를 재서 → R = 깨어나는 순서(0~1) · G = 하늘(1)
const mapFn = `(THREE, ren, scene, cam, spots, hide, W = 1600, H = 900) => {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType }), off = [];
  scene.traverse((o) => { const m = [].concat(o.material || [])[0]; if (o.visible && (o.isSprite || o.isPoints || o.isLine || (m && m.transparent && o.name !== 'sea') || hide(o))) { off.push(o); o.visible = false; } });
  const bg = scene.background, over = scene.overrideMaterial; scene.background = null;
  scene.overrideMaterial = new THREE.ShaderMaterial({ side: 2, vertexShader: 'varying vec3 w; void main(){ vec4 p = vec4(position, 1.); \\n#ifdef USE_INSTANCING\\n p = instanceMatrix * p;\\n#endif\\n p = modelMatrix * p; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 w; void main(){ gl_FragColor = vec4(w, 1.); }' });
  const old = ren.getRenderTarget(), cc = new THREE.Color(), ca = ren.getClearAlpha(); ren.getClearColor(cc); ren.setRenderTarget(rt); ren.setClearColor(0, 0); ren.clear(); ren.render(scene, cam);
  const px = new Float32Array(W * H * 4); ren.readRenderTargetPixels(rt, 0, 0, W, H, px); ren.setRenderTarget(old); ren.setClearColor(cc, ca);
  scene.overrideMaterial = over; scene.background = bg; for (const o of off) o.visible = true;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), n = spots.length;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const s = ((H - 1 - j) * W + i) * 4, d = (j * W + i) * 4, a = px[s + 3], X = px[s], Y = px[s + 1], Z = px[s + 2]; let v = 1, sky = 0;
    if (!a || Math.hypot(X, Y, Z) > 85) sky = 1;
    else for (let k = 0; k < n; k++) { const q = spots[k], r = Math.hypot(X - q.at[0], (Y - q.at[1]) * 0.7, Z - q.at[2]); if (r < q.r || k === n - 1) { v = (k + Math.min(k === n - 1 ? 1 : 0.96, r / q.r)) / n; break; } }
    im.data[d] = Math.round(v * 255); im.data[d + 1] = sky * 255; im.data[d + 2] = 0; im.data[d + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL('image/webp', 1); // 1 = 무손실 (PNG는 .gitignore라 안 올라감)
}`;
const LAUNCH = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] };

async function plaza(b) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.addInitScript(() => { localStorage.setItem('smash-howto-seen', '1'); });
  await p.goto(`${BASE}/?intro=0&lite=0&debug=1&wx=clear&sky=${WHAT}`);
  await p.waitForSelector('#login-nick', { state: 'attached' });
  await p.evaluate(() => { const n = document.querySelector('#login-nick'); n.value = '손님'; n.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#btn-guest').click(); });
  await p.waitForFunction(() => window.__smash?.world?.plaza && window.__smash.world.isWarm, null, { timeout: 80000 });
  await p.addStyleTag({ content: '.howto-pop,#news3,#news-win,#toast{display:none!important}' });
  await p.waitForTimeout(7000);
  await p.evaluate(() => { document.body.classList.remove('news-cover'); });
  await p.waitForTimeout(3000); await p.evaluate(() => { window.__smashPause = true; }); await p.waitForTimeout(700);
  await p.addStyleTag({ content: 'html,body{background:transparent!important}#c{visibility:hidden!important}' });
  const shot = await p.screenshot({ type: 'png', omitBackground: true, timeout: 60000 }); // 새 HUD만 (투명)
  const r = await p.evaluate(async ([S, mapSrc, shot]) => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), w = __smash.world, k = w.camera, cv = w.renderer.domElement;
    const webp = (src, q = 0.84) => { const c = document.createElement('canvas'); c.width = 1600; c.height = 900; c.getContext('2d').drawImage(src, 0, 0, 1600, 900); return c.toDataURL('image/webp', q); };
    const im = new Image(); im.src = 'data:image/png;base64,' + shot; await im.decode();
    w.renderer.shadowMap.needsUpdate = true; w.render(); const inn = webp(cv); // 들어간 뒤 = 게임 카메라 그대로
    w.scene.traverse((o) => { if (o.isSprite && o.material.map?.image?.width > o.material.map?.image?.height * 1.3) o.visible = false; }); // 이름표·안내 글
    k.position.set(...S.cam.p); k.fov = S.cam.fov; k.aspect = 16 / 9; k.updateProjectionMatrix(); k.up.set(0, 1, 0); k.lookAt(...S.cam.l); k.updateMatrixWorld(); w.renderer.shadowMap.needsUpdate = true; w.render();
    const pic = webp(cv); return { pic, inn, hud: webp(im, 0.9), map: eval(mapSrc)(THREE, w.renderer, w.scene, k, S.spots, () => false) };
  }, [SPOT.plaza, mapFn, shot.toString('base64')]);
  save(`plaza-${WHAT}.webp`, r.pic); save(`plaza-in-${WHAT}.webp`, r.inn); if (WHAT === 'evening') { save('plaza-map.webp', r.map); save('plaza-hud.webp', r.hud); }
}

// 게임이 쓰는 광장 그림: 시간대마다 한 장 + 순서 그림 한 장
async function real(b, sea, list) {
  const tall = sea.endsWith('p'), [W, H] = tall ? [900, 1600] : [1600, 900], OUT2 = process.env.OUT || path.join(__dirname, ISLE ? '../public/entry/isle/' : '../public/entry/'); fs.mkdirSync(OUT2, { recursive: true });
  for (const [i, sky] of list.entries()) {
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => console.log('오류', e.message));
    await p.addInitScript(() => { localStorage.setItem('smash-howto-seen', '1'); });
    await p.goto(`${BASE}/?intro=0&lite=0&debug=1&wx=clear&sky=${sky}&xmas=${sea[0] === 'x' ? 1 : 0}&winter=${sea[0] === 'n' ? 0 : 1}&isle=${ISLE ? 1 : 0}`);
    await p.waitForFunction(() => window.__smash?.world?.plaza && window.__smash.world.isWarm, null, { timeout: 80000 });
    await p.evaluate(() => window.__smash.world.plaza.ready); await p.waitForTimeout(6000);
    await p.evaluate(() => { window.__smashPause = true; }); await p.waitForTimeout(700);
    const S = SPOT[(ISLE ? { x: 'isle', n: 'isleN', w: 'isleN', xp: 'isleP', np: 'islePN', wp: 'islePN' } : { x: 'plaza', n: 'plazaN', w: 'plazaW', xp: 'plazaP', np: 'plazaPN', wp: 'plazaPN' })[sea]];
    const r = await p.evaluate(async ([S, mapSrc, map, W, H]) => {
      const THREE = await import('/node_modules/.vite/deps/three.js'), w = __smash.world, k = w.camera, cv = w.renderer.domElement;
      w.scene.traverse((o) => { if (o.isSprite && o.material.map?.image?.width > o.material.map?.image?.height * 1.3) o.visible = false; });
      { // 본관 전광판: 늘 같은 예시 글 (안 그러면 서버를 기다리는 '불러오는 중…'이 그림에 남음)
        const o = w.plaza.root.getObjectByName('scoreboard'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 384;
        g.fillStyle = '#0b1020'; g.fillRect(0, 0, 1024, 384); g.strokeStyle = '#ff8a3d'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 374); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#ffe08a'; g.font = 'bold 64px Jua, sans-serif'; g.fillText('1번 탁구대  김OO 7 : 5 이OO', 512, 130); g.fillStyle = '#9fe0ff'; g.font = 'bold 56px Jua, sans-serif'; g.fillText('오늘의 1등  박OO  12승', 512, 260);
        if (o) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; o.material.map = t; if (o.material.emissiveMap) o.material.emissiveMap = t; o.material.needsUpdate = true; } else console.error('전광판을 못 찾음');
      }
      k.position.set(...S.cam.p); k.fov = S.cam.fov; k.aspect = W / H; k.updateProjectionMatrix(); k.up.set(0, 1, 0); k.lookAt(...S.cam.l); k.updateMatrixWorld(); w.renderer.shadowMap.needsUpdate = true; w.render();
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(cv, 0, 0, W, H);
      return { pic: c.toDataURL('image/webp', 0.82), map: map && eval(mapSrc)(THREE, w.renderer, w.scene, k, S.spots, () => false, W, H) };
    }, [S, mapFn, i === 0, W, H]);
    const put = (n, u) => { fs.writeFileSync(OUT2 + n, Buffer.from(u.split(',')[1], 'base64')); console.log(n, Math.round(fs.statSync(OUT2 + n).size / 1024) + 'KB'); };
    put(`${sea}-${sky}.webp`, r.pic); if (r.map) put(`${sea}-map.webp`, r.map);
    await p.close();
  }
}

async function home(b) {
  const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html');
  const out = await p.evaluate(async ([S, mapSrc]) => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), { HOUSE_PLANS } = await import('/src/games/home/plans.js'), { houseKit, setGrid } = await import('/src/games/home/homeBuild.js'), { makeFurniture } = await import('/src/games/home/furniture.js'), N = await import('/src/games/home/furnitureNew.js'), SH = await import('/src/games/home/furnitureShow.js'), { TANK_BUILD, TANK_SAMPLE } = await import('/src/games/home/furnitureTank.js'), { makeCat } = await import('/src/games/cats/models.js'), { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js');
    const isNew = new Set(N.NEW_FURNITURE.map((f) => f.id)), isShow = new Set(SH.SHOW_FURNITURE.map((f) => f.id));
    const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.setSize(1600, 900, false);
    const sc = new THREE.Scene(), hemi = new THREE.HemisphereLight('#fff3de', '#c08d60', 1.15), sun = new THREE.DirectionalLight('#ffe6bf', 1.45); sc.background = new THREE.Color('#2a2348'); sc.add(hemi, sun);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 }); sun.position.set(-2.5, 12, 8);
    const k = houseKit({ deco: [] }), r = k.root; HOUSE_PLANS.find((q) => q.id === S.plan).build(k); setGrid(k, false); sc.add(r);
    for (const [id, x, z, ry, y] of S.items) {
      let f; if (TANK_BUILD[id]) { f = new THREE.Group(); TANK_BUILD[id](f, { fish: TANK_SAMPLE[id] }); f.traverse((o) => { if (o.isMesh && !o.userData.ns) o.castShadow = o.receiveShadow = true; }); }
      else f = isShow.has(id) ? SH.makeShowFurniture(id) : isNew.has(id) ? N.makeNewFurniture(id) : makeFurniture(id);
      f.position.set(x, y || 0.05, z); f.rotation.y = ry || 0; r.add(f);
    }
    const c = makeCharacter('#e0333c'); applyLook(c, S.me.look); r.add(c.group); c.group.position.set(S.me.at[0], 0.05, S.me.at[1]); c.group.rotation.y = S.me.yaw;
    const m = makeCat('cheese'), g = m.group || m.root || m; g.scale.setScalar(0.75); g.position.set(S.cat[0], 0.12, S.cat[1]); g.rotation.y = 0.3; r.add(g);
    const lamps = S.lights.map(([x, y, z, col, i, d]) => { const l = new THREE.PointLight(col, i, d, 1.6); l.position.set(x, y, z); r.add(l); return l; });
    const cam = new THREE.PerspectiveCamera(S.cam.fov, 16 / 9, 0.1, 200), at = (q) => { cam.position.set(...q.p); cam.fov = q.fov; cam.updateProjectionMatrix(); cam.lookAt(...q.l); cam.updateMatrixWorld(); };
    const snap = () => { for (let i = 0; i < 3; i++) { r.traverse((o) => o.userData.tick?.(3 + i * 0.05)); ren.render(sc, cam); } return ren.domElement.toDataURL('image/webp', 0.86); };
    const o = {}; at(S.cam); o['home.webp'] = snap(); o['home-map.webp'] = eval(mapSrc)(THREE, ren, sc, cam, S.spots, () => false);
    at(S.inn); o['home-in.webp'] = snap(); return o;
  }, [SPOT.home, mapFn]);
  for (const [n, u] of Object.entries(out)) save(n, u);
}
(async () => { const b = await chromium.launch(LAUNCH); const PH = ['morning', 'noon', 'afternoon', 'sunset', 'evening', 'night'], a = process.argv.slice(3); await (WHAT === 'plaza' ? real(b, a[0] || 'x', a.length > 1 ? a.slice(1) : PH) : (WHAT === 'home' ? home : plaza)(b)); await b.close(); })().catch((e) => { console.log('X', e.message); process.exit(1); });
