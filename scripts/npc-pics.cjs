// 🧭 단골 수첩 얼굴 그림 찍기 → src/games/npc/pics/<id>.webp (docs/dev/npc.md 9장)
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/npc-pics.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:5199', OUT = path.join(__dirname, '../src/games/npc/pics/');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route('**/blank.html*', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(BASE + '/blank.html?lite=0');
  const pics = await p.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js'), { NPCS } = await import('/src/games/npc/data.js'), { createNpc } = await import('/src/games/npc/people.js'), out = {};
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 0.9, 0.05, 20), l = new THREE.DirectionalLight('#fff1dc', 2);
    r.setSize(720, 800, false); s.add(new THREE.HemisphereLight('#fffaf0', '#b7b3c8', 1.9), l); l.position.set(-3, 5, 5); c.position.set(0, 1.3, 2.05); c.lookAt(0, 1.12, 0);
    for (const n of NPCS) {
      const p = createNpc(n.id); p.tick(0.4, 0.016, true); p.char.group.children.forEach((o) => { if (o !== p.char.body) o.visible = false; }); p.char.arm.visible = false; p.char.hands.setShown(n.id === 'star');
      p.root.scale.setScalar(1); p.root.rotation.y = 0.32; s.add(p.root); r.render(s, c); s.remove(p.root);
      const k = document.createElement('canvas'); k.width = 360; k.height = 400; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 360, 400); out[n.id] = k.toDataURL('image/webp', 0.9);
    }
    return out;
  });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, u] of Object.entries(pics)) { fs.writeFileSync(OUT + k + '.webp', Buffer.from(u.split(',')[1], 'base64')); console.log(k, Math.round(fs.statSync(OUT + k + '.webp').size / 1024) + 'KB'); }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
