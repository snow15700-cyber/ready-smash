// 📷 겨울 마을을 늘 같은 자리에서 찍고 무게 재기 (graphics.md 5-5장) — npx vite --port 5199 를 켜 둔 채
// 쓰는 법: node scripts/village-shot.cjs <저장할 폴더> [자리=street,lane,lake,top] [때=day,dusk,night] [주소 꼬리표=skin=0]
//   크기 바꾸기: W=960 H=540 DPR=1 · 자리 시험: CAM="x,y,z,보는x,보는y,보는z,화각"
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', [out = '.', spots = 'street,lane,lake,top', times = 'day,dusk,night', tail = ''] = process.argv.slice(2);
const W = +process.env.W || 1344, H = +process.env.H || 756, DPR = +process.env.DPR || 2, CAM = process.env.CAM ? process.env.CAM.split(',').map(Number) : null;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('오류', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('오류', m.text().slice(0, 300)); });
  await p.route('**/blank.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html?' + tail);
  const info = await p.evaluate(async ({ W, H, DPR }) => {
    const { buildHomeWinter } = await import('/src/games/home/homeWinter.js'), { LOOK_SPOTS } = await import('/src/games/village/lookSpots.js'), THREE = await import('/node_modules/.vite/deps/three.js'); // 게임과 같은 짓기 (집 없이 마을만)
    const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, stencil: true }); R.setPixelRatio(DPR); R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    const t = performance.now(), v = await buildHomeWinter('2-C', 'day', () => true, { walk: true, ren: R }), ms = performance.now() - t, cam = new THREE.PerspectiveCamera(55, W / H, 0.3, 900);
    window.VS = { R, v, cam, LOOK_SPOTS }; return { build: Math.round(ms) };
  }, { W, H, DPR });
  console.log('짓는 시간', info.build + 'ms');
  for (const time of times.split(',')) for (const s of CAM ? ['cam'] : spots.split(',')) {
    const r = await p.evaluate(({ time, s, CAM }) => {
      const { R, v, cam, LOOK_SPOTS } = window.VS, c = CAM ? ['', CAM.slice(0, 3), CAM.slice(3, 6), CAM[6]] : LOOK_SPOTS[s];
      cam.position.set(...c[1]); cam.lookAt(...c[2]); cam.fov = c[3]; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      v.sky.setTime(time === 'day' ? null : time, true); v.tick(20, 0.05); v.drawOut(R, cam, 20); // 첫 장 = 그림자까지
      const g = R.getContext(), px = new Uint8Array(4), ts = []; for (let i = 0; i < 4; i++) { const t = performance.now(); v.drawOut(R, cam, 20); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); ts.push(performance.now() - t); }
      return { calls: R.info.render.calls, tri: R.info.render.triangles, ms: Math.min(...ts), png: R.domElement.toDataURL('image/jpeg', 0.92) };
    }, { time, s, CAM });
    fs.writeFileSync(path.join(out, `${s}-${time}.jpg`), Buffer.from(r.png.split(',')[1], 'base64'));
    console.log(`${s} ${time}: 그리기 ${r.calls}회 · 삼각형 ${(r.tri / 1000).toFixed(0)}k · 한 장 ${r.ms.toFixed(0)}ms(그래픽카드 없는 환경, 비율만)`);
  }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
