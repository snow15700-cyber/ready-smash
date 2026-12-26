// 🔗 겨울 마을에서 멀리 보이는 광장 그림 찍기 (docs/dev/village.md 25장 3단계) — 광장·서쪽 섬 모양을 크게 바꾸면 다시 실행
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/plaza-far-pic.cjs  → public/plaza-village/plaza-day.webp · plaza-night.webp (배경은 투명, 🎄 트리 있음)
//   SEASON=w node scripts/plaza-far-pic.cjs → plaza-w-day.webp · plaza-w-night.webp (❄️ 크리스마스를 끈 겨울 = 분수)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', OUT = process.env.OUT || path.join(__dirname, '../public/plaza-village/'), SNOW = process.env.SNOW ?? '0.75', WIN = process.env.SEASON === 'w';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html?farvill=0&winter=1&xmas=' + (WIN ? 0 : 1));
  const pics = await p.evaluate(async (SNOW) => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), { buildPlaza } = await import('/src/arena-plaza.js'), { addGroundAO } = await import('/src/plazaLook.js'), { WXU } = await import('/src/plazaWeather2.js');
    const W = 1536, H = 512, scene = new THREE.Scene(), R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); R.setPixelRatio(2); R.setSize(W, H, false); R.setClearColor(0, 0); R.shadowMap.enabled = true;
    const a = buildPlaza(); scene.add(a.root); await a.ready; a.relink();
    for (const n of ['sea', 'dolphins']) a.root.getObjectByName(n).visible = false; // 바다는 마을 바다가 보이게 뺌
    a.root.traverse((o) => { if (o.geometry?.type === 'SphereGeometry' && o.geometry.parameters.radius > 20) o.visible = false; }); // 먼 언덕도 뺌
    a.root.traverse((o) => { for (const m of [].concat(o.material || [])) addGroundAO(m); }); WXU.snowTop.value = SNOW;
    a.root.getObjectByName('grass').material.color.lerp(new THREE.Color(0xf2f6fb), SNOW);
    a.tick(5);
    const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
    const cam = new THREE.PerspectiveCamera(8.7, W / H, 100, 700); cam.position.set(-311, 17, 2.4); cam.lookAt(-61, 8.5, 14); // 섬 서쪽 끝에서 250m, 가로 114m (숫자는 farPlaza.js와 짝)
    const out = {};
    for (const t of ['day', 'night']) {
      const k = t === 'night' ? 1 : 0; // 하늘빛·햇빛 = plazaSky.js P.noon / P.night, 서쪽 면이 보이게 해는 서쪽 위
      hemi.color.set(k ? '#7f93cc' : '#fffaf0'); hemi.groundColor.set(k ? '#39435f' : '#b4bcb0'); hemi.intensity = k ? 2.6 : 1.6; sun.color.set(k ? '#9fb4ff' : '#fff4e2'); sun.intensity = k ? 0.6 : 1.7; sun.position.set(-60, 70, 40);
      for (const m of a.glow) m.emissiveIntensity = m.userData.glow ? (k ? m.userData.glow[1] * 1.5 : m.userData.glow[0]) : m.userData.glowBase + k * 1.1; for (const f of a.nightFx) f(k);
      R.render(scene, cam); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, W, H); out['plaza-' + t] = c.toDataURL('image/webp', 0.86);
    }
    return out;
  }, +SNOW);
  for (const [k, u] of Object.entries(pics)) { const f = OUT + (WIN ? k.replace('plaza-', 'plaza-w-') : k) + '.webp'; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB'); }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
