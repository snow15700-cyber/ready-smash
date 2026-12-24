// ❄️ 겨울 맞이 대단장 2 사진·영상 찍기 (docs/dev/xmas.md 9-2장) — 실제 마을 3D(village-mock.html)에 캐릭터·차를 세워 찍음
// 쓰는 법: npx vite --port 5199 를 켜 둔 채
//   node scripts/news2/village.cjs <임시폴더> village-wide,rink   → 사진 <임시폴더>/이름.png
//   node scripts/news2/village.cjs <임시폴더> rink video           → 영상 <임시폴더>/이름.mp4 (ffmpeg 필요, 4초)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const OUT = process.argv[2], names = (process.argv[3] || '').split(','), VIDEO = process.argv[4] === 'video', FPS = 24, SEC = 4;
if (!OUT) { console.log('임시폴더를 적어 주세요'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const P = {
  A: { body: 'body_padding', head: 'head_beanie', face: 'face_happy' }, B: { body: 'body_xmas_knit', head: 'head_xmas_muff', face: 'face_blush' },
  C: { body: 'body_penguin', face: 'face_happy' },
  D: { body: 'body_uniform', head: 'head_band', face: 'face_sparkle' }, F: { body: 'body_xmas_santa', head: 'head_xmas_santa', face: 'face_happy' },
  G: { body: 'body_overalls', head: 'head_cat', face: 'face_sparkle' }, H: { body: 'body_bungeo', face: 'face_star' },
};
// who = [옷, x, z, 카메라 쪽에서 돌린 각, 감정표현, 얼음 위?, 탁구채 들기?] · to = 영상에서 4초 동안 카메라가 가는 곳 · car = { id, a0, a1(고리길 각도), seats }
const LINE = [['H', -4.6, 26.2, 0.1, 'dance'], ['A', -3.2, 26, 0.15, 'hello'], ['B', -1.9, 25.5, 0.05, 'heart'], ['F', -0.5, 25.5, -0.05, 'v'], ['G', 0.9, 25.8, -0.1, 'hello'], ['D', 2.2, 26, -0.1, 'v']];
const ICE = [['G', -2.5, 5.3, 0.2, 'hello', 1], ['D', -1.1, 6.1, 0.1, 'dance', 1], ['B', 0.9, 6.0, -0.1, 'dance', 1], ['A', 2.5, 5.3, -0.2, 'hello', 1]];
const ICE_W = [['G', -3.6, 2.6, 0.2, 'hello', 1], ['D', -2.3, 3.6, 0.1, 'dance', 1], ['B', 2.3, 3.6, -0.1, 'dance', 1], ['A', 3.5, 2.8, -0.2, 'hello', 1]];
const SHOTS = {
  village: { size: [1600, 1200], vsize: [800, 600], to: [0.5, 2.6, 34], cam: [0, 2.3, 33], at: [0, 2.25, -30], fov: 44, who: [['A', -2.1, 25.9, 0.15, 'hello'], ['B', -0.8, 25.4, 0.05, 'heart'], ['F', 0.7, 25.5, -0.05, 'v'], ['G', 2, 26, -0.2, 'hello']] },
  'village-wide': { size: [2000, 1250], vsize: [1120, 700], cam: [-1.2, 2.7, 34.5], to: [-0.6, 3.1, 35.6], at: [-1, 2.5, -30], fov: 37, who: LINE },
  poster: { size: [2160, 1840], cam: [-1.2, 2.55, 33.6], at: [-1.2, 6.2, -30], fov: 52, who: LINE.map((w) => (w[0] === 'F' ? ['C', ...w.slice(1)] : w)) }, // 단톡방용 그림 (poster.cjs)
  og: { size: [2400, 1260], cam: [0, 2.3, 31.3], at: [0, 3.2, -30], fov: 37, who: [['H', -2.7, 25.9, 0.1, 'dance'], ['A', -1.4, 25.7, 0.15, '', 0, 1], ['C', 0, 25.4, 0, 'dance'], ['G', 1.4, 25.7, -0.1, '', 0, 1], ['D', 2.7, 25.9, -0.1, 'v']] }, // 링크 미리보기 (poster.cjs)
  rink: { size: [1600, 1200], vsize: [800, 600], cam: [0.7, 2.1, 12.4], to: [-0.5, 2.1, 12.4], at: [-0.1, 1.45, 0], fov: 40, who: ICE },
  'rink-wide': { size: [1800, 620], vsize: [960, 330], cam: [0.5, 1.9, 13], to: [-0.5, 1.9, 13], at: [0.1, 1.2, 0], fov: 18.5, who: ICE_W },
  door: { size: [1600, 1200], lot: '1-6', fov: 42, who: [] },
  car: { size: [1600, 1200], vsize: [800, 600], fov: 44, car: { id: 'roadster', a0: 150, a1: 178, seats: ['B', 'G'] }, who: [] },
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', (e) => console.log('오류', e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.fulfill({ status: 200, body: '' }));
  await p.goto((process.env.BASE || 'http://localhost:5199') + '/village-mock.html?shot=1&time=night'); await p.waitForFunction(() => window.__village?.world, null, { timeout: 120000 });
  await p.evaluate(async () => { // 찍는 도구 한 번 만들기
    const V = window.__village, { scene, ren, cam, sky, club, world } = V, THREE = await import('/node_modules/.vite/deps/three.js');
    const { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js'), { addHands } = await import('/src/hands.js'), { playEmote, emoteCurve } = await import('/src/emotes.js'), { addBlades, LIFT } = await import('/src/games/village/skate.js'), { walkY, LOTS } = await import('/src/games/village/map.js'), { rideCar } = await import('/src/games/village/carMesh.js'), { createPose } = await import('/src/games/village/carPose.js'), { createSeat } = await import('/src/games/village/carSeat.js');
    V.setMode('orbit'); window.requestAnimationFrame = () => 0; // 시안 화면 자기 그리기는 멈춤
    let ppl = [], car = null, s = null;
    const person = (look) => { const c = makeCharacter('#e0333c'); applyLook(c, look); c.hands = c.hands || addHands(c); c.setHold?.(true); scene.add(c.group); return c; };
    const face = (c, dx, dz) => { c.group.rotation.y = Math.atan2(dx, dz) + Math.PI; };
    const ring = (deg, R) => { const a = (deg * Math.PI) / 180; return [R * Math.sin(a), -R * Math.cos(a), Math.cos(a), Math.sin(a)]; }; // 자리 x, z · 가는 쪽
    window.__film = {
      set(shot, looks) {
        s = shot; sky.setTime('night', true); for (let i = 0; i < 5; i++) sky.tick(0.2, 10 + i);
        if (s.lot) { // 집 문 앞: 길에서 집을 보는 쪽. o = 밖으로(길 쪽), r = 집을 볼 때 오른쪽
          const l = LOTS.find((q) => q.id === s.lot), [dx, dz] = world.fronts[s.lot], o = [Math.sin(l.rot), Math.cos(l.rot)], r = [o[1], -o[0]], at = (f, k) => [dx + o[0] * f + r[0] * k, dz + o[1] * f + r[1] * k], y = walkY(dx, dz);
          const c0 = at(5.6, 1.5); s.cam = [c0[0], y + 2.0, c0[1]]; const t = at(0, 0.2); s.at = [t[0], y + 1.2, t[1]]; s.fov = 50;
          s.who = [['G', ...at(1.0, -0.1), 0.1, 'hello'], ['A', ...at(1.6, 1.3), -0.1, 'hello'], ['B', ...at(1.5, -1.35), 0.1, 'heart']]; s.door = at(-1, 0);
        }
        ppl = s.who.map(([l, x, z, yaw, em, ice, pad], i) => { const c = person(looks[l]); if (pad) { c.setHold?.(false); c.blade.rotateX(Math.PI); } let y = walkY(x, z); if (ice) { addBlades(c.group).visible = true; y = -0.22 + LIFT; } c.group.position.set(x, y, z); if (s.door && i === 0) face(c, s.cam[0] - x + 3, s.cam[2] - z); else face(c, s.cam[0] - x, s.cam[2] - z); c.group.rotation.y += yaw; c.group.updateMatrixWorld(true); return { c, em, e: em ? playEmote(c, em) : null, off: i * 0.13 }; });
        if (s.car) { const g = rideCar(s.car.id), R = createPose(); scene.add(g.g); car = { g, R, seats: s.car.seats.map((l, i) => { const c = person(looks[l]), S = createSeat(c); S.on(g, i); return S; }) }; }
      },
      draw(k, W, H, type) { // k = 0~1
        const t = k * 4, dt = 1 / 24, lerp = (a, q) => a.map((v, i) => v + (q[i] - v) * k);
        let C = s.to ? lerp(s.cam, s.to) : s.cam, A = s.at;
        if (car) {
          const q = s.car, a = q.a0 + (q.a1 - q.a0) * k, [x, z, fx, fz] = ring(a, 28.5), st = { x, z, yaw: Math.atan2(-fx, -fz), v: 5, turn: -0.05 };
          car.R.put(car.g, st, car.g.axle * 2 * 0.62, dt, t); car.g.night(1); car.g.brake(false); for (const S of car.seats) { S.steer(0.15); S.place(car.R.pitch, st.yaw, car.R.lean, false); }
          const [cx, cz] = ring(a + 11, 30.6); C = [cx, walkY(cx, cz) + 1.7, cz]; A = [car.g.g.position.x, car.g.g.position.y + 0.85, car.g.g.position.z];
        }
        for (const m of ppl) { if (!m.e) { m.c.tickHands?.(3 + t, dt); continue; } const c = emoteCurve(m.em, 0.9 + t + m.off, 9), len = c.done || c.a === 0; m.e.tick(5 + t, len ? 1 : Math.max(0.0001, c.k), 0, c.a || 0.9); m.c.tickOutfit?.(3 + t, dt); }
        const cc = cam.clone(); cc.fov = s.fov; cc.aspect = W / H; cc.position.set(...C); cc.lookAt(...A); cc.updateProjectionMatrix(); cc.updateMatrixWorld(true);
        if (club) { const n = V.now(); club.tick(n.song, 41.5 + t * 2, { seed: 7, dt, t: 3 + t, night: 1, px: H / 750, near: [] }); }
        world.smoke.tick(30 + t, H / 700); sky.tick(dt, 20 + t); scene.children.find((o) => o.isPoints)?.tick?.(20 + t, cc, H / 700);
        ren.setPixelRatio(1); const z = ren.getSize(new THREE.Vector2()); if (z.x !== W || z.y !== H) ren.setSize(W, H, false);
        ren.render(scene, cc); return ren.domElement.toDataURL(type, 0.95);
      },
    };
  });
  const shot = SHOTS[names[0]], save = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  if (names.length > 1) { console.log('한 번에 하나씩 찍어요'); process.exit(1); }
  await p.evaluate(([s, l]) => __film.set(s, l), [shot, P]);
  if (!VIDEO) { const u = await p.evaluate(([w, h]) => { __film.draw(0.2, w, h, 'image/png'); return __film.draw(0.25, w, h, 'image/png'); }, shot.size); save(path.join(OUT, names[0] + '.png'), u); } else {
    const dir = path.join(OUT, names[0] + '-f'), n = FPS * SEC, [w, h] = shot.vsize; fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < n; i += 8) { const us = await p.evaluate(([i, n, w, h]) => Array.from({ length: Math.min(8, n - i) }, (_, k) => __film.draw((i + k) / n, w, h, 'image/jpeg')), [i, n, w, h]); us.forEach((u, k) => save(path.join(dir, String(i + k).padStart(3, '0') + '.jpg'), u)); }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', path.join(dir, '%03d.jpg'), '-vf', 'eq=gamma=1.14', '-c:v', 'libx264', '-crf', 27, '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(OUT, names[0] + '.mp4')].map(String), { stdio: 'inherit' });
  }
  console.log(names[0], VIDEO ? '영상' : '사진'); await b.close();
})().catch((e) => { console.log('X', e.message); process.exit(1); });
