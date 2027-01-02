// ⚔️ 신화 탁구채 시안 (/paddle-mock.html, docs/dev/paddle-myth.md) — 진짜 경기 화면·컷신·승리 포즈 코드를 그대로 씀
//  주소: ?v=look|rally|point|cut|win(장면) · &style=black|silver(칼 모양) · &n=1|9|19(랠리 시작) · &eye=op(상대 눈) · &slow=1 · &t=1.2(그 순간에 멈춤) · &shot=1(단추 숨김)
let vt = 1000; performance.now = () => vt; // 느린 동작·멈춤이 모두 같은 시계를 쓰게
const { createWorld, CHAR_Z, PADDLE_OFFSET } = await import('../scene.js');
const { ballPos, HIT_Z, HOLD, findIdealHit, planShot, planSmash, sideSign, simulate, TY } = await import('../physics.js');
const { computeShot, SMASH_CUT } = await import('../match.js');
const { CUT_INFO } = await import('../smashCut.js');
const { dressMatchChar } = await import('../motion/bend.js');
const { rallyPose, restPose, startHit, FORE_OFF } = await import('../motion/rally.js');
const { blendPose } = await import('../motion/poses.js');
const { playMythicVictory } = await import('../mythicEmotes/index.js');
const { makeKatana, katanaPoint, POINT_LEN } = await import('../mythPaddles.js');
const { MAX_X } = await import('../stroke.js');
const A = await import('../audio.js');

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const st = { v: q.get('v') || 'look', style: q.get('style') || 'black', n: +(q.get('n') || 1), op: q.get('eye') === 'op', slow: q.get('slow') === '1' };
const freeze0 = q.has('t') ? +q.get('t') : null; let freeze = freeze0;
if (q.get('shot') === '1') document.body.classList.add('shot');
const w = createWorld($('cv')), sec = () => vt / 1000;
w.ring.visible = w.aim.visible = false;
const chars = [w.team[0][0], w.team[1][0]], zero = { fwd: 0, side: 0, twist: 0, squash: 1, gaze: 1, up: 0, go: 0, x: 0, roll: 0, ay: -0.35, ap: -0.3, ar: 0, ax: 0, ayy: 0, az: 0, ox: 0, oy: 0, oz: 0 };
let t0 = 0, S = null, win = null, look = null, held = null;
const say = (a = '', b = '') => { const [x, y] = $('count').children; if (x.textContent !== a) x.textContent = a; if (y.textContent !== b) y.textContent = b; };

function clear() {
  w.smashCut.stop(); w.smashLook.flyEnd(); w.clearTrail(); win?.clear(); win = null; S = null;
  if (look) { w.scene.remove(look); look = null; }
  for (const row of w.team) for (const c of row) { c.group.visible = false; if (c.rig) restPose(c); }
}
function arm(i) { // i번 선수가 칼을 듦
  for (const c of chars) c.setPaddleModel(null);
  const c = held = chars[i]; c.setPaddleModel(makeKatana(st.style)); c.fx = 'katana'; c.sound = 'katana'; chars[1 - i].fx = chars[1 - i].sound = null;
  for (const x of chars) { dressMatchChar(x, true); x.setOpacity(1, 1); }
  return c;
}
function stand(c, x, s) { c.group.visible = true; c.group.position.set(x, 0, sideSign(s) * CHAR_Z); c.group.rotation.y = s ? Math.PI : 0; c.body.position.y = 0; c.body.rotation.set(0, 0, 0); }
const matchCam = (x, dt) => { w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.updateCamera(0, x, Math.max(dt, 0.001), 0); };

const VIEW = {
  // 🔍 칼만 크게 돌려 보기: 평소 → 랠리 10 → 20 이 되풀이
  look: { start() { arm(0); look = makeKatana(st.style); look.scale.setScalar(2.1); look.position.set(0, 1.35, 0); w.scene.add(look); w.setBall([0, -5, 0], false); w.ball.visible = false; },
    step(e, dt) {
      const n = Math.floor(e / 4) % 3; look.userData.setRally([0, 10, 20][n]) && !freeze && snd('katana_wake'); look.userData.tick(sec());
      look.rotation.set(0.1, e * 0.7, -0.62); w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.camera.fov = 40; w.camera.position.set(0, 1.5, 2.5); w.camera.lookAt(0, 1.3, 0); w.camera.updateProjectionMatrix();
      say(['평소', '랠리 10회', '랠리 20회'][n], '');
    }, stage: true },
  // 🏓 랠리: 정해진 수부터 세어 올라가 10·20에서 깨어남
  rally: { start() {
    const me = st.op ? 1 : 0; arm(me); chars[0].setOpacity(0.38, 0.9);
    const from = [0.1, 1.0, HIT_Z]; S = { n: st.n - 1, i: 0, me, x: [-0.19, 0.19], tx: [-0.19, 0.19], cur: null, sd: 1 };
    const segs = simulate(from, planShot(from, 0, 'good', 0, 5, false, 1), sec() + 0.5, 'hit', { side: 0, grade: 'good' }); S.segs = segs; S.ex = { ...findIdealHit(segs, 1, MAX_X), side: 1 }; aimAt();
    held.paddleModel.userData.setRally(0);
  }, step(e, dt) {
    const now = sec();
    if (now >= S.ex.t) {
      const s = S.ex.side, c = chars[s]; S.i++; S.n++;
      const perfect = S.i % 3 === 0, pow = [0.2, 0.9, 0.5][S.i % 3], shot = computeShot({ mode: '1v1', seed: 11, shotIdx: S.i, rally: 2, segs: S.segs, serve: false, side: s, t: S.ex.t, grade: 'good', dir: [0, 1, -1, 1][S.i % 4], hold: HOLD, spin: 0, power: pow });
      startHit(c, { t: S.ex.t, t0: shot.t0, p: shot.from, v: shot.v, k: pow > 0.8 ? 'pang' : 'tok', sd: 0 });
      if (held.paddleModel.userData.setRally(S.n) && !freeze0) snd('katana_wake');
      w.hitFx(c, shot.from, perfect ? 'perfect' : 'good'); if (freeze0 == null) A.playHit(perfect ? 'perfect' : 'good', shot.from, undefined, c.sound);
      S.from = shot.from; S.t0 = shot.t0; S.segs = shot.segs; S.ex = { ...(shot.next || findIdealHit(shot.segs, 1 - s, MAX_X)), side: 1 - s }; aimAt();
    }
    const ball = S.t0 && now < S.t0 ? S.from : ballPos(S.segs, now); w.setBall(ball, true, true);
    for (const s of [0, 1]) {
      const c = chars[s]; S.x[s] += (S.tx[s] - S.x[s]) * (1 - Math.exp(-dt * 9)); stand(c, S.x[s], s);
      rallyPose(c, { now, dt: Math.max(dt, 0.001), me: false, front: true, ex: S.ex.side === s ? S.ex : null, hitPos: S.ex.pos, ball, clear: s === 1 });
    }
    matchCam(S.x[0], dt); say(`랠리 ${S.n}`, S.n >= 20 ? '완전히 깨어남' : S.n >= 10 ? '칼날에 번개가 돎' : ''); if (S.n >= 32) go();
  } },
  // ⚔️ 포인트를 땄을 때의 버릇
  point: { start() { arm(0); held.paddleModel.userData.setRally(st.n >= 19 ? 20 : st.n >= 9 ? 10 : 0); w.setBall([0, -5, 0], false); S = {}; },
    step(e, dt) {
      const k = e % (POINT_LEN + 0.9), c = held; stand(c, 0, 1); w.ball.visible = false;
      rallyPose(c, { now: sec(), dt: Math.max(dt, 0.001), ball: [0, 1, 0] });
      if (k < POINT_LEN) blendPose(c, katanaPoint(c, { ...zero, squash: 0.95 + 0.05 * Math.min(1, k * 2), twist: -0.35, fwd: 0.08, gaze: 0.6 }, k), Math.min(1, k / 0.1, (POINT_LEN - k) / 0.25));
      if (k >= 0.95 && S.last < 0.95) { snd('katana_click'); } S.last = k;
      w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.camera.fov = 38; w.camera.position.set(0.5, 1.25, -CHAR_Z + 2.5); w.camera.lookAt(0, 0.85, -CHAR_Z); w.camera.updateProjectionMatrix();
      say('', '점수를 땄을 때');
    }, stage: true },
  cut: { start() {
    const s = 0, m = sideSign(s), c = arm(s), t = sec() + 0.5, pos = [0.2 * m, TY + 0.32, m * HIT_Z]; held.paddleModel.userData.setRally(20);
    w.smashCut.preload('samurai'); S = { t, t0: t + SMASH_CUT.samurai, pos, m, c, s };
  }, step(e, dt) {
    const now = sec(), h = S, { c, m } = h;
    if (now > h.t0 + 1.2) return go();
    if (!h.on && now >= h.t) { h.on = true; w.smashLook.start('samurai'); startHit(c, { t: h.t, t0: h.t0, p: h.pos, smash: true, hs: h.t + 0.1 }); w.smashCut.start('samurai', { t: h.t, t0: h.t0, from: h.pos, side: h.s, char: c, label: CUT_INFO.samurai.name, now }); }
    if (!h.gone && now >= h.t0) { h.gone = true; const p = planSmash(h.pos, h.s, 0, 7, 0.31); h.segs = simulate(h.pos, p.v, h.t0, 'hit', { side: h.s, grade: 'perfect', smash: true, g: p.g }); w.smashLook.launch(h.pos, -m); w.smashLook.fly(h.segs, h.t0); w.hitFx(c, h.pos, 'perfect'); }
    const b = h.segs ? ballPos(h.segs, now) : h.pos; w.setBall(b, true, !!h.segs); if (h.segs) w.smashLook.flyNow(now);
    stand(c, h.pos[0] - PADDLE_OFFSET.right * m, h.s); rallyPose(c, { now, dt: Math.max(dt, 0.001), ball: b });
    matchCam(0, dt); w.smashCut.frame(now, dt, w.ball, true); say();
  } },
  win: { start() {
    arm(0); held.paddleModel.userData.setRally(20); w.setBall([0, -5, 0], false); w.ball.visible = false;
    win = playMythicVictory('myth_samurai', { world: w, winner: chars[0], losers: [chars[1]], sound: freeze0 == null, overlayContainer: document.body, mode: 'victory', meta: { winnerName: '나', loserNames: ['상대'], score: [5, 3], rallyMax: 24 } });
  }, step(e, dt) { w.camera.aspect = innerWidth / innerHeight; if (e > win.len + 0.4) return go(); win.tick(Math.min(win.len, e), dt); say(); } },
};
const snd = (k) => { if (freeze0 == null) A.playHit('perfect', null, undefined, k); };
// 다음에 칠 자리로 미리 걸어감
function aimAt() { const s = S.ex.side, m = sideSign(s), x = S.ex.pos[0], fore = (x - S.x[s]) * m > 0; chars[s].fore = fore; S.tx[s] = x + (fore ? -FORE_OFF * m : 0); }
function go() { clear(); t0 = sec(); VIEW[st.v].start(); }
function step(dt) {
  dt *= st.slow ? 0.25 : 1; vt += dt * 1000;
  const V = VIEW[st.v], stage0 = w.cutStage;
  if (V.stage) w.cutStage = { bg: dusk, show: new Set([look || held.group]), light: null };
  else if (stage0 === mine) w.cutStage = null;
  mine = V.stage ? w.cutStage : null;
  V.step(sec() - t0, dt); w.render();
}
let mine = null;
const { Color } = await import('three'), dusk = new Color('#3a3050');

function ui() {
  const row = (label, list, on, pick) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('span'), { textContent: label }), ...list.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.className = on(v) ? 'on' : ''; b.onclick = () => { A.initAudio(); pick(v); freeze = null; ui(); go(); }; return b; })); return d; };
  const rows = [
    row('장면', [['look', '칼 자세히'], ['rally', '랠리'], ['point', '점수 땄을 때'], ['cut', '스매시 컷신'], ['win', '승리 포즈']], (v) => st.v === v, (v) => { st.v = v; }),
    row('칼날', [['black', '검은 칼날'], ['silver', '은빛 칼날']], (v) => st.style === v, (v) => { st.style = v; }),
  ];
  if (st.v === 'rally' || st.v === 'point') rows.push(row('랠리', [[1, '처음부터'], [9, '10회 무렵'], [19, '20회 무렵']], (v) => st.n === v, (v) => { st.n = v; }));
  if (st.v === 'rally') rows.push(row('보는 눈', [[false, '내가 들었을 때'], [true, '상대가 들었을 때']], (v) => st.op === v, (v) => { st.op = v; }));
  rows.push(row('빠르기', [[false, '보통'], [true, '느리게']], (v) => st.slow === v, (v) => { st.slow = v; }));
  $('bar').replaceChildren(...rows);
}
ui(); $('load').hidden = true; go();
function at(e, v = st.v) { st.v = v; freeze = e; go(); while (sec() - t0 < e) step(1 / 60); } // 그 순간까지 돌리고 멈춤 (촬영·점검용)
window.__pad = { w, st, at, step, chars, get S() { return S; } };
if (freeze != null) at(freeze);
let last = 0;
requestAnimationFrame(function loop(ms) { requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000); last = ms; if (freeze == null) step(dt); });
