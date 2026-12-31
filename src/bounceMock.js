// 🏓 탁구 바운드·기본 스매시 '예전 vs 지금 게임' (/bounce-mock.html, docs/dev/smash.md 6장) — 진짜 경기 화면 하나를 두 번 그려 나란히(왼쪽 = 물결 숨김, 오른쪽 = 예전 출발 효과 숨김). 게임과 연결 없음
//  주소: ?m=0~3(순간) · &slow=1 · &near=1 · &table=탁구대 id · &bg=배경 · &hold=1(자동 촬영용: __bounce.step(초)) · &shot=1(단추 숨김)
let vt = 1000; const realNow = performance.now.bind(performance); performance.now = () => vt; // 두 화면과 느린 동작이 같은 시계를 쓰게
const { createWorld, CHAR_Z, PADDLE_OFFSET } = await import('./scene.js');
const { ballPos, findIdealHit, HIT_Z, planShot, planSmash, sideSign, simulate, TY } = await import('./physics.js');
const { clearGrade } = await import('./plazaGrade.js');
const { createFx } = await import('./fx.js');

const MOMENTS = ['보통 랠리', '팡!', '내 스매시', '받는 스매시'];
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const st = { m: Math.max(0, Math.min(3, +q.get('m') || 0)), slow: q.get('slow') === '1', near: q.get('near') === '1' };
if (q.get('shot') === '1') document.body.classList.add('shot');
const w = createWorld($('cv')), ren = w.renderer, oldFx = createFx(w.scene); // 예전 기본 스매시 출발 효과
if (q.get('table')) w.setTable(q.get('table'));
w.ring.visible = w.aim.visible = false; ren.setScissorTest(true);

// 팔 자세(간단히): game.js를 가져오면 진짜 게임 화면까지 켜져서 여기서 따로. 뒤로 뺐다가 → 휘두름
function arm(c, now, remain, ballY) {
  const k = now - c.swingT, back = remain < 0.4 ? Math.min(1, (0.4 - remain) / 0.25) : 0;
  const yaw = k >= 0 && k < 0.35 ? 0.85 - 1.2 * Math.max(0, (k - 0.1) / 0.25) : -0.35 - 0.65 * back;
  c.arm.rotation.order = 'YXZ'; c.arm.rotation.y = yaw; c.arm.rotation.x = Math.asin(Math.max(-0.9, Math.min(0.9, (ballY - 0.98) / 0.427))) - 0.359;
}

let shots = [], idx = 0, played = 0, hold = null, endAt = 0, launched = false, seed = 7;
const sec = () => vt / 1000;
const from = (side, x = 0.2) => [x * sideSign(side), TY + 0.3, sideSign(side) * HIT_Z];
function add(side, pos, t, o = {}) {
  const segs = o.smash ? (() => { const p = planSmash(pos, side, 0, seed, 0.31); return simulate(pos, p.v, t, 'hit', { side, grade: 'perfect', smash: true, g: p.g }); })()
    : simulate(pos, planShot(pos, side, o.fast ? 'perfect' : 'good', o.dir || 0, seed, false, o.fast ? 1.35 : 1), t, 'hit', { side, grade: 'good' });
  shots.push({ side, segs, fast: !!o.fast, next: findIdealHit(segs, 1 - side) }); return shots[shots.length - 1].next;
}
function fire() {
  const t = sec() + 0.35; seed = (seed * 16807) % 2147483647; shots = []; idx = played = 0; launched = false; hold = null;
  w.smashLook.flyEnd(); w.clearTrail(); w.smashCharge = 0; w.smashZoom = 0; w.timeScale = 1; w.smashLook.start('basic');
  if (st.m < 2) { const o = { fast: st.m === 1 }, a = add(0, from(0), t, { ...o, dir: 1 }), b = a && add(1, a.pos, a.t, o); endAt = (b ? b.t : t + 1) + 0.5; }
  else { const s = st.m === 2 ? 0 : 1; hold = { t, t0: t + 0.9, side: s, pos: [...from(s)] }; hold.pos[1] += 0.2; add(s, hold.pos, hold.t0, { smash: true }); endAt = hold.t0 + 1.3; }
}
const oldLaunch = (p, fz) => {
  oldFx.hit((emit) => {
    emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 7, life: 0.35, speed: 0, up: 0, add: true });
    emit({ tex: 'ring', n: 1, color: '#ffd77a', size: 0.06, grow: 5, life: 0.5, speed: 0, up: 0, add: true, wait: 0.05 });
    emit({ tex: 'star4', n: 10, color: ['#ffffff', '#fff3b0', '#ffd77a'], size: 0.05, grow: 0.6, life: 0.45, speed: 2.6, up: 0.6, g: 3, drag: 2.5, add: true, spin: 8 });
    emit({ tex: 'dot', n: 14, color: ['#ffffff', '#fff3b0', '#ffe08a'], size: 0.014, life: 0.4, speed: 3.2, up: 0.4, g: 5, add: true });
  }, p, 2, fz);
};
const charX = [0, 0];
function step(dt) {
  dt *= st.slow ? 0.25 : 1; vt += dt * 1000; const now = sec(); if (now > endAt) fire();
  while (idx < shots.length - 1 && now >= shots[idx + 1].segs[0].t0) { idx++; played = 0; w.chars[shots[idx].side].swingT = now; }
  const S = shots[idx], { segs } = S, sm = !!segs[0].smash, holding = hold && now >= hold.t && now < hold.t0;
  if (idx === 0 && played === 0 && now >= segs[0].t0) w.chars[S.side].swingT = now;
  if (sm && !launched && now >= hold.t0) { launched = true; const dir = -sideSign(S.side); w.smashLook.launch(hold.pos, dir); oldLaunch(hold.pos, dir); w.smashLook.fly(segs, hold.t0); w.kick(1.4); }
  while (played < segs.length && now >= segs[played].t0) { const s = segs[played++], floor = s.ev === 'floor';
    if (s.ev === 'table' || floor) { const first = sm && segs.findIndex((g) => g.ev === 'table') === played - 1; w.ballBounce(0, s.p, sm, floor, S.fast); } }
  {
    const u = holding ? (now - hold.t) / (hold.t0 - hold.t) : 0, back = sm && launched ? Math.max(0, 1 - (now - hold.t0) / 0.25) : 0;
    w.smashCharge = u; w.timeScale = holding ? 0.15 : 1; w.smashZoom = holding ? Math.min(1, (now - hold.t) / 0.15) : back * back; w.setFocus(0.85 * (holding ? Math.min(1, (now - hold.t) / 0.15) : back), 0); w.slowClock(now);
    const p = now < segs[0].t0 ? [...segs[0].p] : ballPos(segs, now); if (holding) { p[0] += Math.sin(now * 97) * 0.004 * u; p[1] += Math.sin(now * 83) * 0.004 * u; }
    w.setBall(p, true, sm && launched, 0, S.fast); if (launched) w.smashLook.flyNow(now);
    for (const s of [0, 1]) { const m = sideSign(s), c = w.chars[s], nx = S.next && 1 - S.side === s ? S.next : null, mine = now < segs[0].t0 && S.side === s;
      const at = nx ? nx.pos : mine ? segs[0].p : null, tx = at ? at[0] - PADDLE_OFFSET.right * m : -PADDLE_OFFSET.right * m * 0.5; charX[s] += (tx - charX[s]) * (1 - Math.exp(-dt * 7));
      c.group.visible = true; c.group.position.set(charX[s], 0, m * CHAR_Z); c.group.rotation.y = s ? Math.PI : 0; arm(c, now, nx ? nx.t - now : mine ? (holding ? 0.02 : segs[0].t0 - now) : 9, at ? at[1] : TY + 0.25); }
    w.camera.aspect = innerWidth / 2 / innerHeight; w.camera.updateProjectionMatrix(); w.updateCamera(0, charX[0], Math.max(dt, 0.001), p[0]);
    if (st.near) { const b = segs.find((g) => g.ev === 'table')?.p || [0, TY, 0], z = Math.sign(b[2]) || 1; w.camera.position.set(b[0] + 0.55, TY + 0.55, b[2] + (z > 0 ? 0.95 : 1.05)); w.camera.lookAt(b[0], TY + 0.08, b[2]); }
  }
  oldFx.update(dt * w.timeScale);
}
const calls = [0, 0];
function draw() {
  const hw = innerWidth / 2, half = (i) => { ren.setViewport(i * hw, 0, hw, innerHeight); ren.setScissor(i * hw, 0, hw, innerHeight); }, mine = w.waves.meshes, look = ren.render.bind(ren);
  half(0); ren.render = (s, c) => { const vis = mine.map((m) => m.visible); for (const m of mine) m.visible = false; look(s, c); mine.forEach((m, i) => { m.visible = vis[i]; }); }; w.render(); ren.render = look; calls[0] = Math.max(calls[0], ren.info.render.calls); // 왼쪽 = 예전 (효과·시계도 여기서 한 번만 나아감)
  const old = w.scene.children.filter((o) => o.isSprite && o.visible); for (const o of old) o.visible = false;
  half(1); w.gradeArena(); ren.render(w.scene, w.camera); clearGrade(); calls[1] = Math.max(calls[1], ren.info.render.calls); for (const o of old) o.visible = true;
}
function ui() {
  const bar = $('bar'); bar.textContent = '';
  const row = (name, list, key, again) => { const d = document.createElement('div'), s = document.createElement('span'); s.textContent = name; d.append(s);
    for (const [v, n] of list) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.className = st[key] === v ? 'on' : ''; b.setAttribute('aria-pressed', st[key] === v);
      b.onclick = () => { st[key] = v; if (again) fire(); const u = new URL(location.href); u.searchParams.set('m', st.m); history.replaceState(null, '', u); calls[0] = calls[1] = 0; ui(); }; d.append(b); } bar.append(d); };
  row('순간', MOMENTS.map((n, i) => [i, n]), 'm', true);
  row('빠르기', [[false, '게임 그대로'], [true, '느리게']], 'slow'); row('거리', [[false, '게임 그대로'], [true, '가까이']], 'near');
}
let last = 0, n = 0, acc = 0;
function loop() { requestAnimationFrame(loop); const r = realNow(), d = r - last; last = r; acc += d; step(Math.min(0.05, d / 1000)); draw();
  if (++n && acc > 1000) { $('stat').textContent = `${Math.round((n * 1000) / acc)}fps · 그리기 최대 예전 ${calls[0]} / 지금 ${calls[1]}`; n = acc = 0; } }
ui(); fire(); step(0.001); draw(); $('load').hidden = true;
window.__bounce = { st, fire, step, draw, w, get info() { return { now: sec(), segs: shots.map((s) => s.segs.map((g) => [g.ev, +(g.t0 - sec()).toFixed(3)])), idx }; } };
if (q.get('hold') !== '1') { last = realNow(); requestAnimationFrame(loop); }
