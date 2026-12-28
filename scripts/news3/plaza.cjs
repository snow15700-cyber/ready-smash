// 🏝️ 광장에서 찍는 카드 (docs/dev/xmas.md 9-3장): node scripts/news3/plaza.cjs <임시폴더> <이름>   (npx vite --port 5199 를 켜 둔 채)
const R = require('./rig.cjs'), [, , OUT, NAME, EVERY] = process.argv;
const L = { // 옷차림
  a: { body: 'body_padding', head: 'head_beanie', face: 'face_happy' }, b: { body: 'body_uniform', head: 'head_band', face: 'face_sparkle' }, c: { body: 'body_overalls', head: 'head_cat', face: 'face_blush' },
  d: { body: 'body_penguin', face: 'face_happy' }, e: { body: 'body_bungeo', face: 'face_star' }, f: { body: 'body_boss_market', head: 'head_boss_towel', face: 'face_happy' },
};
const W = (id, look, from, to, delay = 0, more) => ({ id, look: L[look], from, to, delay, more });
// 준비: 단골(숨은 자리)·이름표·글자 판은 안 보이게
const quiet = (p) => p.evaluate(() => {
  __seed(); const N = __smash.npc.people, me = __smash.plaza.view.figs.get(__smash.plaza.myId);
  window.__before = () => { for (const k in N) if (N[k]?.n) N[k].n.root.visible = false; if (window.__hideMe) me.c.group.visible = false; __notags(); };
  window.__hideText = () => __smash.world.scene.traverse((o) => { if (o.isSprite && o.material.map?.image?.width > o.material.map?.image?.height * 1.3) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set() {}, configurable: true }); } });
  window.__shadow = 1; window.__hideMe = 1;
});
// 카메라가 a에서 b로 (4초). mid = 앞에서 미리 돌려 볼 초
const go = (a, b, before) => async (p, i) => p.evaluate(([a, b, k, i, before]) => {
  const m = (u, v) => u.map((x, j) => x + (v[j] - x) * k); window.__cam = { p: m(a.p, b.p), l: m(a.l, b.l), fov: a.fov + ((b.fov || a.fov) - a.fov) * k };
  if (before) (0, eval)(before)(i / 24); __step(1 / 24); return __snap(__smash.world.renderer.domElement);
}, [a, b, i / (R.FPS * R.SEC - 1), i, before]);
const run = (p, sec, n = 10) => p.evaluate(([s, n]) => { for (let i = 0; i < n; i++) __step(s / n); }, [sec, n]);

const SHOTS = {
  async isle() {
    const p = await R.plaza('&xmas=0&winter=1&sky=night', { w: 1200, h: 750 }); await quiet(p);
    await p.evaluate((l) => { __freeze(); __hideText(); __crowd(l); }, [W('n1', 'a', [18.6, 13.4], [8, 14.4]), W('n2', 'c', [19.4, 14.5], [9, 15.4]), W('n3', 'd', [0, 12.4], [11, 13.2]), W('n4', 'b', [-8.3, 4], [-8.4, -6]), W('n5', 'f', [12, -23], [2, -21.6]), W('n6', 'e', [24, -20], [30, -17]), W('n7', 'a', [2, 14], [2, 14])]);
    await run(p, 0.6);
    await R.film(p, OUT, 'isle', go({ p: [22, 4.3, 24.4], l: [5.4, 2.0, -9], fov: 44 }, { p: [16, 3.7, 24.6], l: [4.8, 2.1, -9], fov: 44 }), { vf: 'scale=1120:700', crf: 27, every: +EVERY || 1 }); await p.shut();
  },
  // 홍보 사진 (og.cjs): 안쪽 바다 건너 가게 거리
  async photo() {
    const p = await R.plaza('&xmas=0&winter=1&sky=night'); await quiet(p); const E = (n, d) => (process.env[n] ? process.env[n].split(',').map(Number) : d);
    await p.evaluate((l) => { __freeze(); __hideText(); __crowd(l); }, [W('n1', 'a', [9.4, 13.4], [4, 13.6]), W('n2', 'c', [10.4, 14.2], [5, 14.4]), W('n3', 'd', [-1, 12.6], [3, 12.8]), W('n5', 'f', [12, -23], [2, -21.6]), W('n6', 'e', [24, -20], [30, -17])]);
    await run(p, 0.8); const v = { p: E('CAM', [9, 3.1, 19.5]), l: E('LOOK', [3.2, -2.1, -9]), fov: 44 };
    await R.film(p, OUT, 'photo', go(v, v), { every: 95 }); await p.shut();
  },
  async drive() {
    const p = await R.plaza('&xmas=0&winter=1&sky=sunset&carlv=8'); await quiet(p);
    await p.evaluate(async () => { (await import('/src/scene.js')).setNameTagsHidden(true); const P = __smash.plaza; __crowd([]); P.walkTo([-40, 2]); await __smash.ride.go(); });
    await p.waitForFunction(() => __smash.ride.drv?.on, null, { timeout: 30000 });
    await p.evaluate((look) => { __crowd([{ id: 'n1', look, from: [-40, 2], more: { iride: 1, dv: { c: __smash.plaza.myId, s: 1 } } }]); }, L.c); await p.waitForTimeout(3000);
    await p.evaluate(() => { __freeze(); __hideText(); window.__hideMe = 0; __smash.ride.drv.lap(); });
    const at = +process.env.AT || 14; for (let i = 0; i < at * 10; i += 10) await p.evaluate(() => { window.__cam = null; for (let k = 0; k < 10; k++) __step(0.1); });
    console.log(await p.evaluate(() => JSON.stringify({ s: __smash.ride.drv.spot, m: __smash.ride.drv.mode, y: __smash.ride.drv.host?.()?.yaw })));
    const st = await p.evaluate(() => { const w = __smash.world; window.__pv = null; const old = window.__before; w.render = ((r) => function () { const d = __smash.ride.drv, s = d.spot, b = d.body; const q = window.__chase; if (q) { const y = b.rotation.y; const f = [-Math.sin(y), -Math.cos(y)], g = [-f[1], f[0]]; window.__cam = { p: [s.x + f[0] * q[0] + g[0] * q[1], s.y + q[2], s.z + f[1] * q[0] + g[1] * q[1]], l: [s.x + f[0] * q[3], s.y + 0.75, s.z + f[1] * q[3]], fov: 44 }; } return r.call(this); })(w.render); });
    await R.film(p, OUT, 'drive', (p, i) => p.evaluate((k) => { window.__chase = [5.6 - k * 1.2, 2.6 - k * 2, 2.0, 0]; __step(1 / 24); return __snap(__smash.world.renderer.domElement); }, i / 95), { every: +EVERY || 1 }); await p.shut();
  },
  async carup() {
    const p = await R.plaza('&xmas=0&winter=1&sky=night'); await quiet(p);
    await p.evaluate(async (l) => { const P = __smash.plaza; __crowd(l); P.walkTo([-40, 4]); }, [W('n1', 'b', [-41.6, -11.6]), W('n2', 'a', [-40.2, -11]), W('n3', 'c', [-41.6, -2.4]), W('n4', 'd', [-40.4, -1.7]), W('n5', 'e', [-39.2, -10.4])]);
    await p.waitForFunction(() => __smash.carup.P, null, { timeout: 60000 }); await p.waitForTimeout(4000);
    const at = await p.evaluate(() => { __freeze(); __hideText(); const C = __smash.carup; C.onMsg({ c: 0, f: 9, t: 10, u: 0 }, { id: 'n1', nick: '스매셔' }); const s = C.shows[0].plan; return JSON.stringify(s, (k, v) => (typeof v === 'function' ? 0 : v)); }); console.log(at.slice(0, 900));
    const T0 = +process.env.AT || 5.3; await run(p, T0, 40);
    const st = await p.evaluate(() => { const g = __smash.carup.P.root, V = g.position.constructor, f = (a) => g.localToWorld(new V(...a)).toArray(); g.updateMatrixWorld(true); return [f([-7, 3.6, 13.5]), f([0.2, 1.5, 0]), f([-4, 3, 11.8])]; }); console.log(JSON.stringify(st));
    await R.film(p, OUT, 'carup', go({ p: st[0], l: st[1], fov: 46 }, { p: st[2], l: st[1], fov: 42 }), { every: +EVERY || 1 }); await p.shut();
  },
  // 📖 길잡이 책: 탁구대 옆 책으로 다가가기
  async tips() {
    const p = await R.plaza('&xmas=0&winter=1&sky=sunset'); await quiet(p);
    await p.evaluate((l) => { __freeze(); __hideText(); __crowd(l); }, [W('n1', 'c', [14.4, 15.9], [14.4, 15.9]), W('n2', 'a', [22, 15.4], [16.6, 15.8]), W('n3', 'b', [8, 18], [9.4, 18.6])]);
    await run(p, 0.6);
    await R.film(p, OUT, 'tips', go({ p: [11.6, 2.9, 11.2], l: [15.3, 1.55, 17.7], fov: 46 }, { p: [13.2, 2.45, 12.9], l: [15.4, 1.6, 17.7], fov: 42 }), { every: +EVERY || 1 }); await p.shut();
  },
  // ✋ 평소 손에 드는 것: 낚싯대 메고·맨손·탁구채로 나란히 걷기
  async carry() {
    const p = await R.plaza('&xmas=0&winter=1&sky=sunset'); await quiet(p);
    const C = (id, look, carry, x, more) => ({ id, look: { ...L[look], ...more, ...(carry ? { carry } : {}) }, from: [x + 9, 12.4], to: [x - 9.4, 13.2], delay: 0 });
    const P = [C('n1', 'c', 'rod', 12.9, { rod: 'rod_guitar' }), C('n2', 'a', 'bare', 11.9), C('n3', 'f', 'rod', 11.0, { rod: 'rod_scallion' }), C('n4', 'b', '', 14.8)]; P.forEach((q, i) => { q.from[1] += [0, 1.5, 0.3, 1.9][i]; q.to[1] += [0, 1.5, 0.3, 1.9][i]; });
    await p.evaluate((l) => { __freeze(); __hideText(); __crowd(l); }, P);
    await run(p, 1.4, 24);
    await R.film(p, OUT, 'carry', (p, i) => p.evaluate((i) => { const F = [...__smash.plaza.view.figs.values()].filter((f) => !f.me && f.disp), m = [0, 1].map((k) => F.reduce((s, f) => s + f.disp[k], 0) / F.length); window.__cam = { p: [m[0] - 4.6, 2.0, m[1] - 3.4], l: [m[0], 1.05, m[1]], fov: 42 }; __step(1 / 24); return __snap(__smash.world.renderer.domElement); }, i), { every: +EVERY || 1 }); await p.shut();
  },
};
SHOTS[NAME]().then(() => process.exit(0)).catch((e) => { console.log('X', NAME, e.message); process.exit(1); });
