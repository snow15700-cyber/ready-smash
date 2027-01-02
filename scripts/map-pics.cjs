// 🗺️ 지도 조감도 찍기 (docs/dev/map.md) — 진짜 광장·겨울 마을을 하늘에서 비스듬히 찍고, 화면 점마다 3D 자리를 재서 건물만 따로 오려 냄
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/map-pics.cjs plaza|village [때=sunset]  → public/map/<이름>-<때>.webp + 건물 조각 + <이름>.json(자리)
//   광장·마을 모양을 바꾸면 다시 찍기 · RAW=1 = 바탕만 빨리(카메라 시험)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', FIN = process.env.OUT || path.join(__dirname, '../public/map/'), OUT = fs.mkdtempSync(path.join(require('os').tmpdir(), 'map-raw-')) + '/', [what = 'plaza', time = 'sunset'] = process.argv.slice(2), RAW = process.env.RAW === '1';
const S = JSON.parse(JSON.stringify(require('./map-spots.json')[what])), W = 1600, H = 900, K = RAW ? 1 : 2; // K = 몇 배로 크게 찍나
if (process.env.CAM) { const a = process.env.CAM.split(',').map(Number); S.cam = { p: a.slice(0, 3), l: a.slice(3, 6), fov: a[6] }; }
const cut = ({ S, W, H, K, RAW, what }) => { // 페이지 안: shoot(cam) → 캔버스, scene, ren
  const { THREE, ren, scene, cam, shoot, ground } = window.MP, w = W * K, h = H * K, web = (c, q = 0.86) => c.toDataURL('image/webp', q);
  const grab = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(ren.domElement, 0, 0, w, h); return c; };
  cam.position.set(...S.cam.p); cam.fov = S.cam.fov; cam.aspect = W / H; cam.near = 5; cam.far = 3000; cam.up.set(0, 1, 0); cam.updateProjectionMatrix(); cam.lookAt(...S.cam.l); cam.updateMatrixWorld(true);
  shoot(); const pic = grab(), out = { pic: web(pic, 0.84), pins: [] }, V = new THREE.Vector3();
  const at = (x, y, z) => { V.set(x, y, z).project(cam); return [((V.x + 1) / 2) * 100, ((1 - V.y) / 2) * 100].map((n) => +n.toFixed(2)); };
  if (RAW) return out;
  // 점마다 3D 자리 (물·빛·연기처럼 비치는 것은 빼고)
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType }), off = [];
  scene.traverse((o) => { const m = [].concat(o.material || [])[0]; if (o.visible && (o.isSprite || o.isPoints || o.isLine || (m && m.transparent))) { off.push(o); o.visible = false; } });
  const bg = scene.background; scene.background = null; scene.overrideMaterial = new THREE.ShaderMaterial({ side: 2, vertexShader: 'varying vec3 w; void main(){ vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 w; void main(){ gl_FragColor = vec4(w, 1.); }' });
  const tone = ren.toneMapping; ren.toneMapping = 0; ren.setRenderTarget(rt); ren.setClearColor(0, 0); ren.clear(); ren.render(scene, cam); const px = new Float32Array(w * h * 4); ren.readRenderTargetPixels(rt, 0, 0, w, h, px); ren.setRenderTarget(null); ren.toneMapping = tone; scene.overrideMaterial = null; scene.background = bg; for (const o of off) o.visible = true;
  const src0 = pic.getContext('2d').getImageData(0, 0, w, h).data;
  for (const b of S.spots) {
    const [x, y, z] = b.at, c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0), [hx, hz] = b.box || [0, 0], m = new Uint8Array(w * h); let src = src0, x0 = w, x1 = -1, y0 = h, y1 = -1;
    if (b.box || b.r) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = ((h - 1 - j) * w + i) * 4; if (!px[p + 3]) continue; const X = px[p] - x, Y = px[p + 1] - y, Z = px[p + 2] - z; if (Y < (b.floor ?? 0.12) || Y > b.tall) continue; if (ground && !b.flat && px[p + 1] < ground(px[p], px[p + 2]) + 0.2) continue; if (b.r) { if (Math.hypot(X, Z) > b.r) continue; }
      else if (Math.abs(X * c - Z * s) > hx || Math.abs(X * s + Z * c) > hz) continue; m[j * w + i] = 1; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
    }
    if (b.solo) { // 앞 건물에 가려진 집: 그 집 네모만 남기고 다시 찍음 (비친 곳 = 조각 밖)
      const P = (nx, ny, nz, d) => new THREE.Plane(new THREE.Vector3(nx, ny, nz), d - (nx * x + ny * y + nz * z)), bg2 = scene.background; scene.background = null; ren.setClearColor(0, 0); ren.clippingPlanes = [P(c, 0, -s, hx), P(-c, 0, s, hx), P(s, 0, c, hz), P(-s, 0, -c, hz), P(0, 1, 0, -(b.floor ?? 0.12))]; shoot(); ren.clippingPlanes = []; scene.background = bg2;
      const F = at(x, y + 2, z), im = (src = grab().getContext('2d').getImageData(0, 0, w, h).data); x0 = w; x1 = -1; y0 = h; y1 = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const on = (m[j * w + i] = im[(j * w + i) * 4 + 3] > 200 && Math.hypot(i / w - F[0] / 100, ((j / h - F[1] / 100) * 9) / 16) < 0.07 ? 1 : 0); if (on) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } }
    }
    const pin = { id: b.id, name: b.name, foot: at(x, y, z), ...(b.deco ? { deco: 1 } : {}), ...(b.off ? { off: b.off } : {}) };
    if (x1 > x0) {
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2); const cw = x1 - x0 + 1, ch = y1 - y0 + 1, q = document.createElement('canvas'); q.width = cw; q.height = ch; const g = q.getContext('2d'), im = g.createImageData(cw, ch);
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const p = (j + y0) * w + i + x0, d = (j * cw + i) * 4; let a = 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) a += m[p + dx + dy * w] || 0; im.data[d] = src[p * 4]; im.data[d + 1] = src[p * 4 + 1]; im.data[d + 2] = src[p * 4 + 2]; im.data[d + 3] = m[p] ? (a * 255) / 5 : 0; }
      g.putImageData(im, 0, 0); pin.box = [x0 / w, y0 / h, cw / w, ch / h].map((n) => +(n * 100).toFixed(3)); pin.pic = web(q, 0.9);
    }
    out.pins.push(pin);
  }
  return out;
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); p.setDefaultTimeout(280000); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html?lite=0&winter=1&xmas=0');
  if (what === 'plaza') {
    await p.evaluate(async ([W, H, K, time]) => { // 마을과 같은 하늘빛으로 (게임의 실제 노을은 너무 붉어서 건물이 안 보임)
      const THREE = await import('/node_modules/.vite/deps/three.js'), { buildIsland } = await import('/src/games/island/build.js'), { bakeSnow } = await import('/src/games/island/real.js'), { makeSky } = await import('/src/games/village/sky.js');
      const ren = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); ren.setPixelRatio(K); ren.setSize(W, H, false); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), kind = { sunset: 'dusk', noon: 'day' }[time] || time, sky = makeSky(scene, kind), w = buildIsland(scene, 'winter'); await w.real.ready; w.root.updateMatrixWorld(true); bakeSnow(ren, scene, w.real);
      Object.assign(sky.sun.shadow.camera, { left: -82, right: 82, top: 70, bottom: -74 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(0, 0, 0); sky.sun.shadow.mapSize.set(4096, 4096); sky.bind({ ...w, skin: null });
      const { DESIGNS } = await import('/src/games/stars/starSpot.js'), { STAR_RING } = await import('/src/campusLayout.js'), ring = DESIGNS.a.make(); ring.group.position.set(STAR_RING.x, 0, STAR_RING.z); ring.group.rotation.y = STAR_RING.yaw; scene.add(ring.group); // 🌟 별 고리 (게임은 arena-plaza.js가 세움)
      if (w.farPic) w.farPic.visible = false; const k = w.halo.visible ? Math.min(1, w.halo.material.opacity * 1.15) : 0; w.real.night(k); ring.group.traverse((o) => { const g = o.material?.userData?.glow; if (g) o.material.emissiveIntensity = g[0] + (g[1] - g[0]) * k; });
      window.MP = { THREE, ren, scene, cam, shoot: () => { w.water.tick(20, k); w.smoke.tick(20, K); ring.tick(3); w.real.tick(20, cam); scene.fog.near = 260; scene.fog.far = 1300; sky.sun.shadow.needsUpdate = true; ren.render(scene, cam); } };
    }, [W, H, K, time]);
  } else {
    await p.evaluate(async ([W, H, K, time]) => {
      const { buildHomeWinter } = await import('/src/games/home/homeWinter.js'), THREE = await import('/node_modules/.vite/deps/three.js'), ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, stencil: true }); ren.setPixelRatio(K); ren.setSize(W, H, false); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
      const v = await buildHomeWinter('2-C', 'day', () => true, { walk: true, ren }), cam = new THREE.PerspectiveCamera(); v.sky.setTime({ sunset: 'dusk', noon: 'day' }[time] || time, true); v.tick(20, 0.05); window.MP = { THREE, ren, scene: v.scene, cam, ground: (await import('/src/games/village/map.js')).groundY, shoot: () => { v.sky.sun.shadow.needsUpdate = true; v.scene.fog.near = 260; v.scene.fog.far = 1300; v.drawOut(ren, cam, 20); } };
    }, [W, H, K, time]);
  }
  const CAM_USED = S.cam;
  const r = await p.evaluate(cut, { S, W, H, K, RAW, what }), put = (n, u) => { fs.writeFileSync(OUT + n, Buffer.from(u.split(',')[1], 'base64')); console.log(n, Math.round(fs.statSync(OUT + n).size / 1024) + 'KB'); };
  put(`${what}-${time}.webp`, r.pic); if (!RAW) { for (const q of r.pins) if (q.pic) { put(`${what}-${time}-${q.id}.webp`, q.pic); delete q.pic; } else console.log('조각 없음', q.id); fs.writeFileSync(OUT + what + '.json', JSON.stringify({ cam: CAM_USED, pins: r.pins })); }
  if (RAW) console.log('바탕만:', OUT); else { fs.mkdirSync(FIN, { recursive: true }); await require('./map-bake.cjs').bake(b, what, time, OUT, FIN); fs.rmSync(OUT, { recursive: true }); } // 색·하늘빛·그림자를 미리 입혀 public/map/에
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
