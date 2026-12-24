// 🔗 광장에서 멀리 보이는 겨울 마을 그림 찍기 (docs/dev/village.md 25장) — 마을 모양을 바꾸면 다시 실행
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/village-far-pic.cjs  → public/plaza-village/day.webp · night.webp (배경은 투명)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', OUT = path.join(__dirname, '../public/plaza-village/');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html');
  const pics = await p.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), { buildWinterVillage } = await import('/src/games/village/build.js'), { makeSky } = await import('/src/games/village/sky.js'), { createClub } = await import('/src/games/village/club.js'), { LIST } = await import('/src/games/village/clubDance.js');
    const W = 2560, H = 512, scene = new THREE.Scene(), R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); R.setPixelRatio(2); R.setSize(W, H, false); R.setClearColor(0, 0); R.shadowMap.enabled = true;
    const sky = makeSky(scene, 'day'), job = buildWinterVillage(scene); let r; while (!(r = job.next()).done); sky.bind(r.value); const club = createClub(scene); // 🪩 호수의 미러볼·펭귄
    scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.geometry.parameters.radius === 700) o.visible = false; }); // 바다는 광장 바다가 보이게 뺌
    const cam = new THREE.PerspectiveCamera(21.5, W / H, 128, 900); cam.position.set(0, 36, 236); cam.lookAt(0, 9, -40); // 가까운 면 128m = 광장 쪽 다리는 잘림(광장에선 farVillage.js 다리로 이음)
    const out = {};
    for (const t of ['day', 'night']) {
      scene.background = new THREE.Color(); sky.setTime(t, true); scene.background = null; scene.children.forEach((o) => { if (!o.isLight && o !== r.value.root && o !== club.root) o.visible = false; });
      scene.fog.near = 200; scene.fog.far = t === 'day' ? 900 : 1100; if (t === 'night') { r.value.halo.material.size = 17; r.value.glow.color.multiplyScalar(2); }
      club.tick(LIST[0], 20, { seed: 1, dt: 0.05, t: 3, night: t === 'night' ? 1 : 0, px: 1 }); R.render(scene, cam); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, W, H); out[t] = c.toDataURL('image/webp', 0.86);
    }
    return out;
  });
  for (const [k, u] of Object.entries(pics)) { const f = OUT + k + '.webp'; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB'); }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
