// 🔗 광장에서 멀리 보이는 겨울 마을 그림 찍기 (docs/dev/village.md 25장) — 마을 모양을 바꾸면 다시 실행
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/village-far-pic.cjs  → public/plaza-village/day.webp · night.webp (배경은 투명)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', OUT = process.env.OUT || path.join(__dirname, '../public/plaza-village/');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html?lite=0');
  const pics = await p.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), { buildWinterVillage } = await import('/src/games/village/build.js'), { makeSky } = await import('/src/games/village/sky.js'), { createClub } = await import('/src/games/village/club.js'), { LIST } = await import('/src/games/village/clubDance.js'), { farCam, FAR_PIC: [W, H] } = await import('/src/games/village/farLights.js'); // 카메라·크기 = 접속 불빛 자리와 같이 씀
    const scene = new THREE.Scene(), R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); R.setPixelRatio(2); R.setSize(W, H, false); R.setClearColor(0, 0); R.shadowMap.enabled = true;
    const sky = makeSky(scene, 'day'), job = buildWinterVillage(scene); let r; while (!(r = job.next()).done); await r.value.bake(R, () => true); /* 눈·길 겉면 (vskin.js) */ sky.bind(r.value); const club = createClub(scene); // 🪩 호수의 미러볼·펭귄
    scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.geometry.parameters.radius === 700) o.visible = false; }); // 바다는 광장 바다가 보이게 뺌
    // 🏝️ 섬처럼: 양옆 땅을 바다로 내려 보내고(나무도 같이) 물 아래는 잘라 냄 → 가장자리를 흐리게 지우지 않아도 됨
    const BAY = -1.1, S = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, sink = (x, y, z) => { const k = 1 - S((Math.abs(x) + 7 * Math.sin(z * 0.07 + x * 0.02) - 100) / 62); return BAY - 3 + (y - BAY + 3) * k; }, M = new THREE.Matrix4(), v = new THREE.Vector3();
    r.value.root.traverse((o) => {
      if (o.name === 'vill-trees') { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); v.setFromMatrixPosition(M); const y = sink(v.x, v.y, v.z); if (y < BAY + 0.7) M.scale(v.set(0, 0, 0)); else M.setPosition(v.x, y, v.z); o.setMatrixAt(i, M); } o.instanceMatrix.needsUpdate = true; }
      else if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position.count > 5000) { const a = o.geometry.attributes.position; o.geometry.computeBoundingBox(); if (o.geometry.boundingBox.max.x < 200) return; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) > 90) a.setY(i, sink(a.getX(i), a.getY(i), a.getZ(i))); a.needsUpdate = true; o.geometry.computeVertexNormals(); }
      if (o.name === 'farPlaza') o.visible = false;
    });
    R.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -BAY)];
    const cam = farCam();
    const out = {};
    for (const t of ['day', 'night']) {
      scene.background = new THREE.Color(); sky.setTime(t, true); scene.background = null; scene.children.forEach((o) => { if (!o.isLight && o !== r.value.root && o !== club.root) o.visible = false; });
      scene.fog.near = 200; scene.fog.far = t === 'day' ? 900 : 1100; if (t === 'night') { r.value.halo.material.size = 17; r.value.glow.color.multiplyScalar(2); }
      club.tick(LIST[0], 20, { seed: 1, dt: 0.05, t: 3, night: t === 'night' ? 1 : 0, px: 1 }); R.render(scene, cam); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, W, H); 
      if (t === 'night') { const d = x.getImageData(0, 0, W, H), q = d.data; for (let i = 0; i < q.length; i += 4) if (q[i + 2] > q[i] * 1.1) { q[i] *= 0.88; q[i + 1] *= 0.9; } x.putImageData(d, 0, 0); } // 눈은 파랗게 — 붉은 값이 높으면 farPic.js가 불빛으로 봄
      out[t] = c.toDataURL('image/webp', 0.86);
    }
    return out;
  });
  for (const [k, u] of Object.entries(pics)) { const f = OUT + k + '.webp'; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB'); }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
