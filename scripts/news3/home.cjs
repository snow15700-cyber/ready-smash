// ❄️ 새해 맞이 대단장 집 안 사진·영상 (docs/dev/xmas.md 9-3장) — 실제 집·가구 모형에 캐릭터를 세워 찍음
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/news3/home.cjs <임시폴더>  → home.png(4:3) · home-wide.png(가로로 긴 카드) · furnish.png(탁구방)
//         … home.cjs <임시폴더> home video  → 4초 영상 home.mp4 (home-wide · furnish · cats도. furnish는 가구가 하나씩 놓임)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), E = require('./enc.cjs'), OUT = process.argv[2], NAME = process.argv[3], VIDEO = process.argv[4] === 'video';
if (!OUT) { console.log('임시폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const KNIT = { body: 'body_xmas_knit', head: 'head_xmas_muff', face: 'face_happy' }, PAD = { body: 'body_padding', head: 'head_beanie', face: 'face_sparkle' }, CAT = { body: 'body_overalls', head: 'head_cat', face: 'face_blush' }, UNI = { body: 'body_uniform', head: 'head_band', face: 'face_sparkle' };
const R = Math.PI / 2, WINTER = [['fireplace', 1.9, -1.98], ['firewood', 2.2, -0.95, -R], ['bookshelf', -2.2, -1.5, R, , { dex: { got: 22, total: 30 } }], ['tankBig', -2.2, 0.1, R, , 'tank'], ['paddleRack', -2.42, 0.1, R, 1.75], ['trophyCase', -2.2, 1.5, R, , { cups: { g: 4, s: 3, b: 4 } }]];
const SHOTS = { // items = [가구, x, z, 돌림, 높이, 보기 값] · who = [옷, x, z, 감정표현, 돌림]
  home: { size: [1600, 1200], vsize: [800, 600], plan: '1-A', items: [...WINTER, ['furRug', 0.75, -0.55], ['rockingChair', 1.85, 0.45, -R - 0.5], ['plant', 0.35, -1.95]], cat: [0.8, -0.5], fov: 30, at: [-0.1, 0.95, -0.35], dir: [0.32, 0.5, 1], dist: 8.9, who: [[KNIT, -0.95, 0.75, 'heart', -0.05], [PAD, -0.75, -1.35, 'hello', 0.1], [CAT, 0.35, 0.95, 'v', -0.1]] },
  'home-wide': { size: [1800, 620], vsize: [960, 330], plan: '1-A', items: [...WINTER, ['furRug', 1, -0.5], ['rockingChair', 2, 0.5, -R - 0.5]], cat: [1.15, -0.4], fov: 15.5, at: [0.05, 0.78, -0.4], dir: [0.12, 0.3, 1], dist: 8.9, who: [[KNIT, -1.05, -0.1, 'heart', -0.05], [PAD, -0.35, -0.9, 'hello', 0.1], [CAT, 0.4, 0, 'v', -0.1]] },
  furnish: { size: [1600, 1200], vsize: [800, 600], pop: true, plan: '1-B', deco: [{ w: 'w_pong', f: 'f_pale' }], items: [['ppTable', 0.1, 0.35], ['ballLamp', 0.1, 0.35], ['paddleChair', -1.75, -1.75, 0.6], ['trophyCase', 0, -2.2, 0, , { cups: { g: 6, s: 5, b: 9 } }], ['paddleRack', 1.35, -2.42, 0, 1.55, { paddles: ['paddle_pan', 'paddle_guitar', 'paddle_duck'] }], ['recordFrame', -1.05, -2.42, 0, 1.75, { rec: [['총 승리', '317승'], ['랭킹', '1위'], ['김제빵 랠리', '2048']] }], ['netDivider', 2.05, -1.5, -0.3], ['plant', -2.1, 2.0]], fov: 30, at: [0, 0.95, -0.4], dir: [0.3, 0.46, 1], dist: 8.8, who: [[UNI, -1.15, 0.55, 'v', 0], [CAT, 1.35, 0.75, 'hello', -0.1]] },
  // 🐱 우리 집 고양이 = 게임 속 움직임(homeCat.js) 그대로. cats = [고양이, 처음 자리, [[초, 할 일]…]] · pet = [초, 고양이, 쓰다듬는 사람 자리]
  cats: { size: [1600, 1200], vsize: [800, 600], plan: '1-A', items: [['bed', 1.35, -1.45], ['fireplace', -0.1, -1.98], ['furRug', -0.1, -0.35], ['bookshelf', -2.2, -1.5, R, , { dex: { got: 22, total: 30 } }], ['tankBig', -2.2, 0.1, R, , 'tank'], ['plant', -1.25, -2.0]], fov: 25, at: [0.1, 0.55, -0.55], dir: [0.12, 0.62, 1], dist: 9.7, who: [[KNIT, -1.1, 0.6, 'heart', -0.5]],
    cats: [['cheese', { x: 0.55, z: 0.75, y: 0, p: 'sit', a: 0 }, [[0.35, { x: 1.35, z: -1.0, y: 0.56, gx: 1.3, gz: -0.05, p: 'belly', a: 0.5 }]]], ['calico', { x: -0.45, z: 0.6, y: 0, p: 'sit', a: 0.2 }, []], ['tuxedo', { x: 0.1, z: -0.5, y: 0.07, p: 'loaf', a: 0.4 }, []]], pet: [0.9, 'calico', [-0.95, 0.95]] },
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto((process.env.BASE || 'http://localhost:5199') + '/blank.html');
  const pics = await p.evaluate(async ([SHOTS, VIDEO]) => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), { HOUSE_PLANS } = await import('/src/games/home/plans.js'), { houseKit, setGrid } = await import('/src/games/home/homeBuild.js'), { makeFurniture } = await import('/src/games/home/furniture.js'), N = await import('/src/games/home/furnitureNew.js'), SH = await import('/src/games/home/furnitureShow.js'), { TANK_BUILD, TANK_SAMPLE } = await import('/src/games/home/furnitureTank.js'), { makeCat } = await import('/src/games/cats/models.js'), { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js'), { addHands } = await import('/src/hands.js'), { playEmote, emoteCurve } = await import('/src/emotes.js'), { createHomeCats } = await import('/src/games/home/homeCat.js');
    const isNew = new Set(N.NEW_FURNITURE.map((f) => f.id)), isShow = new Set(SH.SHOW_FURNITURE.map((f) => f.id)), ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), out = {};
    ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    for (const [name, s] of Object.entries(SHOTS)) {
      const pops = [], ppl = []; let pet = null, live = null, lt = 0, late = [];
      const sc = new THREE.Scene(), sun = new THREE.DirectionalLight('#ffe6bf', 1.9); sc.background = new THREE.Color('#26365f'); sc.add(new THREE.HemisphereLight('#fff3de', '#c08d60', 1.5), sun);
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 }); sun.position.set(-2.5, 12, 8);
      const k = houseKit({ deco: s.deco || [] }), r = k.root; HOUSE_PLANS.find((q) => q.id === s.plan).build(k); setGrid(k, false); sc.add(r);
      for (const [id, x, z, ry, y, v] of s.items) {
        const data = v === 'tank' ? { fish: TANK_SAMPLE.tankBig } : v || undefined; let f;
        if (TANK_BUILD[id]) { f = new THREE.Group(); TANK_BUILD[id](f, data); f.traverse((o) => { if (o.isMesh && !o.userData.ns) o.castShadow = o.receiveShadow = true; }); } else f = isShow.has(id) ? SH.makeShowFurniture(id, data) : isNew.has(id) ? N.makeNewFurniture(id, data) : makeFurniture(id);
        f.position.set(x, y || 0.05, z); f.rotation.y = ry || 0; r.add(f); pops.push({ f, y: f.position.y });
      }
      const [W, H] = s.size, cam = new THREE.PerspectiveCamera(s.fov, W / H, 0.1, 200), T = new THREE.Vector3(...s.at); cam.position.copy(T).add(new THREE.Vector3(...s.dir).normalize().multiplyScalar(s.dist)); cam.lookAt(T);
      for (const [look, x, z, em, yaw] of s.who) { const c = makeCharacter('#e0333c'); applyLook(c, look); c.hands = c.hands || addHands(c); c.setHold?.(true); r.add(c.group); c.group.position.set(x, 0.05, z); c.group.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z) + Math.PI + yaw; c.group.updateMatrixWorld(true); const e = playEmote(c, em); ppl.push({ c, em, e, off: ppl.length * 0.13 }); if (!VIDEO) for (let t = 0; t < 1; t += 0.05) e.tick(5 + t, Math.min(1, t * 4), 0, Math.min(0.99, t + 0.25)); }
      if (s.cat) { const m = makeCat('cheese'), g = m.group || m.root || m; g.scale.setScalar(0.75); g.position.set(s.cat[0], 0.12, s.cat[1]); g.rotation.y = 0.3; r.add(g); pet = g; }
      if (s.cats) { live = createHomeCats({ scene: r, auth: false, start: [0, 0], items: () => [], rules: () => ({ nearest: (x, z) => [x, z], route: (a, b) => [b], ok: () => true, bounds: [-2, -2, 2, 2] }) }); live.set(s.cats.map(([id]) => ({ id }))); for (const [id, g] of s.cats) live.setGoal(id, { gx: g.x, gz: g.z, ...g }, true); live.tick(3, 0); }
      if (VIDEO) { // 한 장씩 그리기 (k = 0~1, 4초)
        const [w, h] = s.vsize, base = cam.position.clone(), side = new THREE.Vector3().crossVectors(cam.position.clone().sub(T), cam.up).normalize(); cam.aspect = w / h; cam.updateProjectionMatrix(); ren.setSize(w, h, false);
        window.__film = (k) => {
          const t = k * 4; cam.position.copy(base).addScaledVector(side, Math.sin(k * Math.PI * 2) * (s.pop ? 0.12 : 0.3)); cam.lookAt(T);
          r.traverse((o) => { if (o.userData.tick) o.userData.tick(3 + t); }); 
          if (live) { for (const [id, , plan] of s.cats) for (const [at, g] of plan) if (lt <= at && t > at) live.setGoal(id, g); const [at, id, by] = s.pet; if (lt <= at && t > at) { const st = window.setTimeout; window.setTimeout = (fn, ms) => late.push([t + ms / 1000, fn]); live.pet(id, 3 + t, ...by); window.setTimeout = st; } late = late.filter(([w, fn]) => (t >= w ? (fn(), false) : true)); live.tick(3 + t, t - lt); lt = t; }
          pet?.userData.anim(3 + t, k > 0.35 && k < 0.8 ? 'nod' : 'sit');
          if (s.pop) pops.forEach(({ f, y }, i) => { const u = Math.max(0, Math.min(1, (t - 0.25 - i * 0.24) / 0.34)), q = u <= 0 ? 0 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; f.visible = u > 0; f.scale.setScalar(Math.max(0.001, q)); f.position.y = y + (1 - u) ** 2 * 0.5; });
          for (const m of ppl) { const c = emoteCurve(m.em, 0.9 + t + m.off, 9), end = c.done || c.a === 0; m.e.tick(5 + t, end ? 1 : Math.max(1e-4, c.k), 0, c.a || 0.9); m.c.tickOutfit?.(3 + t, 1 / 24); }
          ren.render(sc, cam); return ren.domElement.toDataURL('image/jpeg', 0.95);
        }; return {};
      }
      ren.setSize(W, H, false); for (let i = 0; i < 3; i++) { r.traverse((o) => o.userData.tick?.(3 + i * 0.05)); ren.render(sc, cam); } out[name] = ren.domElement.toDataURL('image/png');
    }
    return out;
  }, [NAME ? { [NAME]: SHOTS[NAME] } : SHOTS, VIDEO]);
  if (VIDEO) { const n = E.FPS * 4; for (let i = 0; i < n; i += 8) (await p.evaluate(([i, n]) => Array.from({ length: 8 }, (_, k) => __film((i + k) / n)), [i, n])).forEach((u, k) => E.save(E.frame(OUT, NAME, i + k), u)); E.join(OUT, NAME); console.log(NAME, '영상'); }
  for (const [n, u] of Object.entries(pics)) { fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(u.split(',')[1], 'base64')); console.log(n, '사진'); } await b.close();
})().catch((e) => { console.log('X', e.message); process.exit(1); });
