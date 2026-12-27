// ❄️ 겨울 마을에서 찍는 카드 (docs/dev/xmas.md 9-3장): node scripts/news3/village.cjs <임시폴더> village|rink|door|snow|shelter|og   (npx vite --port 5199 를 켜 둔 채)
const R = require('./rig.cjs'), [, , OUT, NAME, EVERY] = process.argv;
const L = {
  A: { body: 'body_padding', head: 'head_beanie', face: 'face_happy' }, B: { body: 'body_xmas_knit', head: 'head_xmas_muff', face: 'face_blush' }, C: { body: 'body_penguin', face: 'face_happy' }, D: { body: 'body_uniform', head: 'head_band', face: 'face_sparkle' },
  G: { body: 'body_overalls', head: 'head_cat', face: 'face_sparkle' }, H: { body: 'body_bungeo', face: 'face_star' }, M: { body: 'body_boss_market', head: 'head_boss_towel', face: 'face_happy' },
};
(async () => {
  const p = await R.open('/village-mock.html?shot=1&time=night', { w: 320, h: 240 }); if (process.env.SIZE) await p.evaluate((a) => { window.__size = a; }, process.env.SIZE.split('x').map(Number)); if (process.env.AT) await p.evaluate((a) => { window.__og = a; }, +process.env.AT); await p.waitForFunction(() => window.__village?.world, null, { timeout: 120000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; __freeze(); __step(0); }); // 시안 화면 자기 그리기는 멈춤 (안 멈추면 불러오기가 막힘)
  await p.evaluate(async ([looks, NAME]) => {
    const V = window.__village, { scene, ren, cam, sky, club, world } = V, THREE = await import('/node_modules/.vite/deps/three.js');
    const { makeCharacter } = await import('/src/scene.js'), { applyLook } = await import('/src/items.js'), { addHands } = await import('/src/hands.js'), { playEmote, emoteCurve } = await import('/src/emotes.js'), { addBlades, LIFT } = await import('/src/games/village/skate.js'), MAP = await import('/src/games/village/map.js'), { walkY, LOTS, parkAt, pol, PARK_TABLE, SPOTS } = MAP;
    const { rideCar } = await import('/src/games/village/carMesh.js'), { createPose } = await import('/src/games/village/carPose.js'), { createSeat } = await import('/src/games/village/carSeat.js'), { createLobbyDemo } = await import('/src/lobbyDemo.js');
    V.setMode('orbit'); __seed(5); sky.setTime('night', true); for (let i = 0; i < 5; i++) sky.tick(0.2, 10 + i);
    await document.fonts.load('700 60px "Pretendard Variable"', '똑들어와~').catch(() => {});
    const ppl = [], ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const mk = (l, parent = scene) => { const c = makeCharacter('#e0333c'); applyLook(c, looks[l]); c.hands ||= addHands(c); c.setHold?.(true); c.setTag?.(null); parent.add(c.group); return c; };
    const bare = (c) => { c.blade.visible = c.handle.visible = false; if (c.paddleModel) c.paddleModel.visible = false; };
    const face = (c, dx, dz) => { c.group.rotation.y = Math.atan2(dx, dz) + Math.PI; }, ICE = -0.22 + LIFT;
    // 서 있거나 감정표현하는 사람
    const stand = (l, x, z, to, em, ice, yaw = 0) => { const c = mk(l); if (ice) addBlades(c.group).visible = true; c.group.position.set(x, ice ? ICE : walkY(x, z), z); face(c, to[0] - x, to[1] - z); c.group.rotation.y += yaw; c.group.updateMatrixWorld(true); const e = em ? playEmote(c, em) : null, off = ppl.length * 0.13; ppl.push({ c, tick(t) { if (!e) { c.tickHands?.(3 + t, 1 / 24); return; } const q = emoteCurve(em, 0.9 + t + off, 9), end = q.done || q.a === 0; e.tick(5 + t, end ? 1 : Math.max(1e-4, q.k), 0, q.a || 0.9); c.tickOutfit?.(3 + t, 1 / 24); } }); return c; };
    // 길을 따라가는 사람: at(t) → [x, z]
    const mover = (l, at, ice) => { const c = mk(l); bare(c); if (ice) addBlades(c.group).visible = true; ppl.push({ c, tick(t) { const [x, z] = at(t), [x2, z2] = at(t + 0.05); c.group.position.set(x, ice ? ICE : walkY(x, z) + Math.abs(Math.sin(t * 8 + x)) * 0.05, z); if (Math.hypot(x2 - x, z2 - z) > 1e-4) face(c, x2 - x, z2 - z); c.group.rotation.z = ice ? Math.sin(t * 5 + x) * 0.06 : 0; c.tickHands?.(3 + t, 1 / 24); c.tickOutfit?.(3 + t, 1 / 24); } }); return c; };
    const walkIn = (r, a0, a1) => (t) => pol(r, a0 + ((a1 - a0) * t) / 4);
    let C = () => [[0, 3, 30], [0, 2, 0], 45], extra = () => {};
    const S = {
      village() {
        mover('A', walkIn(34, 9, 20)); mover('G', walkIn(34.9, 7.6, 18.8)); mover('B', walkIn(33.9, 45, 33)); stand('M', ...pol(34.6, 26), pol(22, 8), 'hello');
        const g = rideCar('roadster'), P = createPose(), seats = ['D', 'M'].map((l, i) => { const c = mk(l), s = createSeat(c); s.on(g, i); return s; }); scene.add(g.g);
        extra = (t) => { const a = (-2 + t * 7.6) * Math.PI / 180, r = 28.4, st = { x: r * Math.sin(a), z: -r * Math.cos(a), yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), v: 5, turn: -0.05 }; P.put(g, st, g.axle * 1.24, 1 / 24, t); g.night(1); g.brake(false); for (const s of seats) { s.steer(0.1); s.place(P.pitch, st.yaw, P.lean, false); } };
        C = (k) => [mix([0.4, 3.3, -23.8], [2.4, 3.0, -24.6], k), [18.5, 2.6, -40], 52];
      },
      rink() {
        const cam = [0.4, 12.4]; stand('G', -2.5, 5.3, cam, 'hello', 1, 0.2); stand('D', -1.1, 6.1, cam, 'dance', 1, 0.1); stand('B', 0.9, 6, cam, 'dance', 1, -0.1); stand('A', 2.5, 5.3, cam, 'hello', 1, -0.2);
        mover('M', (t) => pol(7.4, 262 - t * 44), 1); mover('H', (t) => pol(8.2, 110 + t * 40), 1);
        C = (k) => [mix([1.0, 2.2, 12.6], [-0.8, 2.1, 12.3], k), [-0.1, 1.45, 0], 41];
      },
      door() {
        const l = LOTS.find((q) => q.id === '1-6'), [dx, dz] = world.fronts['1-6'], o = [Math.sin(l.rot), Math.cos(l.rot)], r = [o[1], -o[0]], at = (f, k) => [dx + o[0] * f + r[0] * k, dz + o[1] * f + r[1] * k], y = walkY(dx, dz), c0 = at(5.6, 1.5), T = at(0, 0.2), d = at(0, 0), c1 = at(4.9, 1.1);
        const say = (txt) => { const c = document.createElement('canvas'); c.width = 512; c.height = 200; const g = c.getContext('2d'); g.font = '700 84px "Pretendard Variable", sans-serif'; const w = g.measureText(txt).width + 90; g.fillStyle = 'rgba(30,24,45,.93)'; g.beginPath(); g.roundRect(256 - w / 2, 14, w, 132, 14); g.fill(); g.beginPath(); g.moveTo(238, 144); g.lineTo(256, 180); g.lineTo(276, 144); g.fill(); g.fillStyle = '#fff3d8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 82); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false })); m.material.map.colorSpace = THREE.SRGBColorSpace; m.position.set(d[0], y + 1.95, d[1]); m.center.set(0.5, 0.1); m.renderOrder = 99; scene.add(m); return m; };
        const g = mk('G'); bare(g); ppl.push({ c: g, tick(t) { g.tickHands?.(3 + t, 1 / 24); } }); stand('A', ...at(1.6, 1.3), c0, 'hello', 0, -0.1); stand('B', ...at(1.5, -1.35), c0, 'heart', 0, 0.1);
        const says = [[say('똑똑!'), 1.6, 2.7], [say('들어와~'), 2.8, 9]], a = at(3.1, 0.1), b = at(1, -0.1);
        extra = (t) => { const u = Math.min(1, t / 1.5), q = u * (2 - u), x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q, hit = t > 1.6 && t < 2.5 ? Math.max(0, Math.sin((t - 1.6) * Math.PI * 2 / 0.3)) : 0; g.group.position.set(x, walkY(x, z) + (u < 1 ? Math.abs(Math.sin(t * 9)) * 0.05 : 0), z); face(g, d[0] - x, d[1] - z); g.body.rotation.x = -0.14 * hit; g.arm.position.z = -0.12 * hit; for (const [m, t0, t1] of says) { const v = Math.max(0, Math.min(1, (t - t0) * 7)) * (t < t1 ? 1 : 0), k2 = v * (1 + 0.18 * Math.sin(v * Math.PI)); m.visible = v > 0; m.scale.set(2 * k2 + 1e-4, 0.78 * k2 + 1e-4, 1); } };
        C = (k) => [[...mix(c0, c1, ease(k))].flatMap((v, i) => (i ? [y + 2, v] : [v])), [T[0], y + 1.2, T[1]], 50];
      },
      snow() { // 꾹 모아 던짐 → 기차 뒤쪽이 맞고 끊어짐
        const RR = 7.6, W = 0.5, a0 = -0.62, HIT = 2.05, gap = 0.92 / RR, pos = (a, r = RR) => [Math.sin(a) * r, Math.cos(a) * r], T = ['A', 'D', 'B', 'G', 'M'].map((l, i) => { const c = mk(l); bare(c); addBlades(c.group).visible = true; return { c, i }; });
        const me = mk('C'); bare(me); const mp = [2.9, 12.1]; me.group.position.set(mp[0], ICE, mp[1]); addBlades(me.group).visible = true;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8fa6c8', emissiveIntensity: 0.35 })); ball.castShadow = true; scene.add(ball);
        const bits = Array.from({ length: 70 }, () => { const m = new THREE.Mesh(ball.geometry, ball.material); m.visible = false; scene.add(m); const a = Math.random() * 6.28, s = 1 + Math.random() * 3.4; return { m, v: [Math.cos(a) * s, 1.4 + Math.random() * 3.6, Math.sin(a) * s], s: 0.7 + Math.random() * 1.5 }; });
        const aAt = (t, i) => a0 + W * t * 1.02 - i * gap, target = pos(aAt(HIT, 2)), THROW = 1.2, hand = [mp[0], ICE + 1.62, mp[1]];
        extra = (t) => {
          for (const { c, i } of T) {
            let a = aAt(t, i), r = RR, spin = 0, tip = Math.sin(t * 5 + i) * 0.05, back = 0;
            if (i >= 2 && t > HIT) { const u = t - HIT, s = 1 - Math.exp(-u * 2.6); a = aAt(HIT, i) + (W / 2.6) * s * 0.9; r = RR + (i - 3) * -0.9 * s + (i === 2 ? 1.0 * s : 0); spin = (i % 2 ? 1 : -1) * s * (5.2 + i); tip = Math.sin(u * 13) * 0.28 * Math.exp(-u * 1.5); back = i === 2 ? -0.5 * Math.sin(Math.min(1, u / 0.5) * Math.PI) : 0; }
            const [x, z] = pos(a, r); c.group.position.set(x, ICE, z); face(c, Math.cos(a), -Math.sin(a)); c.group.rotation.y += spin; c.group.rotation.z = tip; c.group.rotation.x = back; c.tickHands?.(3 + t, 1 / 24); c.tickOutfit?.(3 + t, 1 / 24);
          }
          face(me, target[0] - mp[0], target[1] - mp[1]); const k = Math.min(1, t / THROW), S0 = 1 + 2.7 * ease(k); me.tickHands?.(3 + t, 1 / 24); me.body.rotation.x = t < THROW ? 0.16 * k : -0.3 * Math.exp(-(t - THROW) * 5);
          if (t < THROW) { ball.visible = true; ball.scale.setScalar(S0); ball.position.set(hand[0] + Math.sin(t * 60) * 0.01 * k, hand[1] + S0 * 0.06, hand[2]); }
          else if (t < HIT) { const u = (t - THROW) / (HIT - THROW); ball.position.set(hand[0] + (target[0] - hand[0]) * u, hand[1] + 0.2 + (ICE + 0.9 - hand[1]) * u + 4 * 1.0 * u * (1 - u), hand[2] + (target[1] - hand[2]) * u); } else ball.visible = false;
          const u = t - HIT; for (const b of bits) { b.m.visible = u > 0 && u < 1; if (b.m.visible) { b.m.position.set(target[0] + b.v[0] * u, Math.max(ICE, ICE + 0.9 + b.v[1] * u - 4.9 * u * u), target[1] + b.v[2] * u); b.m.scale.setScalar(b.s * (1 - u) * 1.1); } }
        };
        C = (k) => [mix([4.9, 3.0, 17.4], [4.1, 2.8, 17], k), [1.0, 1.0, 6], 35];
      },
      shelter() { // 🏓 진짜 물리로 랠리
        const g = new THREE.Group(), y = walkY(...PARK_TABLE); g.position.set(PARK_TABLE[0], y, PARK_TABLE[1]); g.rotation.y = SPOTS.park.rot + Math.PI / 2; scene.add(g);
        const a = mk('D', g), b = mk('B', g); a.setHold?.(false); b.setHold?.(false); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), new THREE.MeshBasicMaterial({ color: '#fffaf0' })), trail = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(ball.geometry, new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.45 * (1 - i / 9) })); m.scale.setScalar(0.95 - i * 0.07); g.add(m); return m; }); g.add(ball); const old = [];
        const demo = createLobbyDemo(), W = { setBall(q) { old.unshift([...q]); old.length = Math.min(old.length, 10); ball.position.set(...q); trail.forEach((m, i) => { const o = old[i + 1]; m.visible = !!o; if (o) m.position.set(...o); }); }, hitFx() {}, ballBounce() {}, smashLook: { chargeOff() {}, flyEnd() {} }, camera: cam };
        const run = () => demo.update(performance.now() / 1000, [a, b], W); for (let i = 0; i < 70; i++) { __step(1 / 24); run(); }
        const cm = parkAt(1.9, 5.4); stand('A', ...parkAt(-0.9, -1.9), cm, 'clap'); stand('G', ...parkAt(0.3, -2.1), cm, 'hello');
        extra = (t) => { run(); a.tickHands?.(3 + t, 1 / 24); b.tickHands?.(3 + t, 1 / 24); };
        const T = parkAt(0, 0.1), c2 = parkAt(2.7, 4.9); C = (k) => { const q = mix(cm, c2, k); return [[q[0], y + 2.15, q[1]], [T[0], y + 0.95, T[1]], 37]; };
      },
      og() { // 링크 미리보기 (1200×630, scripts/news3/og.cjs): 불 켜진 산장 앞길 + 친구들 + 내 차
        const A = window.__og ?? 41, q = pol(21.8, A), c = [q[0], 2.5, q[1]], to = pol(42, A); // A = 고리길 각도
        for (const [l, r, d, em, yaw] of [['H', 32.4, -9.6, 'dance', 0.15], ['A', 32.2, -6.4, 'hello', 0.1], ['C', 32.0, -3.0, 'dance', 0], ['G', 32.2, 0.3, 'hello', -0.1]]) stand(l, ...pol(r, A + d), q, em, 0, yaw);
        const g = rideCar('roadster'), P = createPose(), seats = ['D', 'M'].map((l, i) => { const c = mk(l), s = createSeat(c); s.on(g, i); return s; }); scene.add(g.g);
        extra = () => { const a = (A + 6.6) * Math.PI / 180, r = 30.9, st = { x: r * Math.sin(a), z: -r * Math.cos(a), yaw: Math.atan2(Math.cos(a), Math.sin(a)) + 0.25, v: 5, turn: 0.05 }; P.put(g, st, g.axle * 1.24, 1 / 24, 1); g.night(1); g.brake(false); for (const s of seats) { s.steer(-0.1); s.place(P.pitch, st.yaw, P.lean, false); } };
        C = () => [c, [to[0], 4.0, to[1]], 44];
      },
    };
    if (window.__cam0) { const [a, b, f] = window.__cam0; C = () => [a, b, f]; }
    S[NAME](); const cc = cam.clone(); ren.setPixelRatio(1); const [RW, RH] = NAME === 'og' ? [2400, 1260] : window.__size || [960, 720]; ren.setSize(RW, RH, false);
    window.__film = (i, n) => {
      const t = i / 24, k = i / (n - 1), [c, a, f] = C(k); __step(1 / 24); extra(t); for (const m of ppl) m.tick(t);
      cc.fov = f; cc.aspect = RW / RH; if (NAME === 'og') cc.near = 2.6; cc.position.set(...c); cc.lookAt(...a); cc.updateProjectionMatrix(); cc.updateMatrixWorld(true);
      if (club) { const n = V.now(); club.tick(n.song, 41.5 + t * 2, { seed: 7, dt: 1 / 24, t: 3 + t, night: 1, px: RH / 750, near: [] }); }
      world.smoke.tick(30 + t, RH / 700); sky.tick(1 / 24, 20 + t); scene.children.find((o) => o.isPoints)?.tick?.(20 + t, cc, RH / 700); if (window.__skip) return ''; ren.render(scene, cc); return __snap(ren.domElement, 0.95);
    };
  }, [L, NAME]);
  await p.evaluate(() => { window.__skip = false; __film(0, 96); }); await p.waitForTimeout(3000); await p.evaluate(() => { for (let i = 0; i < 45; i++) { window.__skip = i % 5 > 0; __film(0, 96); } window.__skip = false; }); // 불빛이 다 켜질 때까지
  if (NAME === 'og') { R.dataFile(require('path').join(OUT, 'og.jpg'), await p.evaluate(() => { __film(0, 96); return __film(24, 96); })); return p.shut(); }
  await R.film(p, OUT, NAME, (p, i) => p.evaluate((i) => __film(i, 96), i), { vf: 'scale=800:600,eq=gamma=1.14', every: +EVERY || 1 }); await p.shut();
})().then(() => process.exit(0)).catch((e) => { console.log('X', NAME, e.message); process.exit(1); });
