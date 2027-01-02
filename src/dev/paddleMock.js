// ⚔️ 신화 탁구채 시안 (/paddle-mock.html, docs/dev/paddle-myth.md) — 진짜 경기 화면·컷신·승리 포즈 코드를 그대로 씀
//  주소: ?w=katana|revolver|gauntlet|keytar(탁구채) · ?v=look|slash|rally|point|cut|win|plaza|drop(장면) · &k=tok|pang|spin|block|serve|smash&hand=fore|back(베기) · &old=1(예전 밀어 치기) · &n=1|9|19(랠리 시작) · &eye=op|near(상대가 들었을 때·가까이) · &slow=1 · &t=1.2(그 순간에 멈춤) · &shot=1(단추 숨김)
let vt = 1000; performance.now = () => vt; // 느린 동작·멈춤이 모두 같은 시계를 쓰게
const { createWorld, CHAR_Z, PADDLE_OFFSET } = await import('../scene.js');
const { ballPos, HIT_Z, HOLD, findIdealHit, planShot, planSmash, sideSign, simulate, TY } = await import('../physics.js');
const { computeShot, SMASH_CUT } = await import('../match.js');
const { CUT_INFO } = await import('../smashCut.js');
const { dressMatchChar } = await import('../motion/bend.js');
const { rallyPose, restPose, startHit, FORE_OFF } = await import('../motion/rally.js');
const { blendPose } = await import('../motion/poses.js');
const { playMythicVictory } = await import('../mythicEmotes/index.js');
const { makeCharacter } = await import('../scene.js');
const { tickEmote, stopEmote } = await import('../emotes.js');
const { createPaddleDrop, DROP_LEN } = await import('../paddleDrop.js');
const { PADDLE_MODELS } = await import('../paddles.js');
const { tickCarry } = await import('../carry.js');
const { makeKatana, katanaPoint, POINT_LEN } = await import('../mythPaddles.js');
const { makeRevolver, gunPoint, GUN_POINT } = await import('../mythGun.js');
const { makeGauntlet, glovePoint, GLOVE_POINT, GLOVE_CRUSH } = await import('../mythGlove.js');
const { makeKeytar, keytarPoint, KEYTAR_POINT, KEYTAR_DROP } = await import('../mythKeytar.js');
const { MAX_X } = await import('../stroke.js');
const A = await import('../audio.js');

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
// 신화 탁구채마다: 모형 · 점수 땄을 때 동작과 길이·소리 시각 · 짝 컷신·승리 포즈 · 치는 동작 이름
const GEAR = {
  katana: { name: '적뢰도', make: makeKatana, point: katanaPoint, len: POINT_LEN, click: 0.95, cut: 'samurai', emo: 'myth_samurai', tilt: [0.1, -0.62], look: [0, 1.35, 0], size: 2.1,
    how: { tok: '손목으로 짧게 끊기', pang: '크게 올려베기', spin: '낮게 가로베기', block: '칼을 눕혀 막기', serve: '비스듬히 스쳐 베기', smash: '머리 위에서 두 손으로 내려베기' }, wake: ['칼날에 번개가 돎', '완전히 깨어남'] },
  revolver: { name: '선다운 .45', make: makeRevolver, point: gunPoint, len: GUN_POINT, click: 0.95, cut: 'western', emo: 'myth_western', tilt: [0.12, 0], look: [0, 1.3, 0], size: 4.4, mid: [0, 0.05, -0.2],
    how: { tok: '툭 쏘고 다시 겨누기', pang: '크게 쏴서 총이 튀어 오름', spin: '옆으로 흘리며 총 돌리기', block: '총열로 막기 (안 쏨)', serve: '허리춤에서 연달아 튕기기', smash: '두 손으로 쏘고 젖혀졌다 한 바퀴' }, wake: ['무늬가 노을빛으로 달아오름', '총구에 불씨가 남음'] },
  gauntlet: { name: '황금 건틀렛', make: makeGauntlet, point: glovePoint, len: GLOVE_POINT, click: GLOVE_CRUSH, cut: 'meteor', emo: 'myth_meteor', tilt: [0.12, 0], look: [0, 1.32, 0], size: 4.2, mid: [0, 0.1, -0.017],
    how: { tok: '짧은 잽', pang: '비틀어 끝까지 지르는 정권', spin: '옆으로 휘두르는 훅', block: '손등으로 막으며 보랏빛 방패', serve: '아래에서 올려치는 어퍼컷', smash: '위에서 내리꽂는 주먹' }, wake: ['별자리 선이 켜짐', '운석이 손목을 돌고 별빛이 달아오름'] },
  keytar: { name: '미드나이트 132', make: makeKeytar, point: keytarPoint, len: KEYTAR_POINT, click: KEYTAR_DROP, cut: 'neon', emo: 'myth_neon', tilt: [0.1, 0.5], look: [0.02, 1.27, 0], size: 2, mid: [0, 0.09, -0.017], spin0: Math.PI * 0.85,
    how: { tok: '건반 하나를 톡', pang: '크게 휘둘러 어깨 너머로', spin: '옆으로 쓸며 한 바퀴 돌리기', block: '눕혀 막기 + 홀로그램 건반', serve: '퉁겨 올리고 건반 훑기', smash: '두 손으로 기타처럼 내려치기' }, wake: ['네온이 켜지고 베이스가 붙음', '홀로그램이 솟고 화음과 박자가 붙음'] },
}, gear = () => GEAR[st.w];
const st = { w: q.get('w') || 'keytar', v: q.get('v') || 'slash', n: +(q.get('n') || 1), eye: q.get('eye') || 'me', k: q.get('k') || 'all', fore: q.get('hand') !== 'back', old: q.get('old') === '1' || (q.get('v') === 'plaza' && q.get('old')) || false, slow: q.get('slow') === '1' };
const freeze0 = q.has('t') ? +q.get('t') : null; let freeze = freeze0;
if (q.get('shot') === '1') document.body.classList.add('shot');
const w = createWorld($('cv')), sec = () => vt / 1000;
w.ring.visible = w.aim.visible = false;
const chars = [w.team[0][0], w.team[1][0]], zero = { fwd: 0, side: 0, twist: 0, squash: 1, gaze: 1, up: 0, go: 0, x: 0, roll: 0, ay: -0.35, ap: -0.3, ar: 0, ax: 0, ayy: 0, az: 0, ox: 0, oy: 0, oz: 0 };
let t0 = 0, S = null, win = null, look = null, held = null;
const say = (a = '', b = '') => { const [x, y] = $('count').children; if (x.textContent !== a) x.textContent = a; if (y.textContent !== b) y.textContent = b; };

function clear() {
  drop.stop(); w.camera.fov = 50;
  w.smashCut.stop(); w.smashLook.flyEnd(); w.clearTrail(); win?.clear(); win = null; S = null;
  if (look) { w.scene.remove(look); look = null; }
  if (fig) { stopEmote(fig); fig.c.group.visible = floor.visible = false; }
  for (const row of w.team) for (const c of row) { c.group.visible = false; if (c.rig) restPose(c); }
}
function arm(i) { // i번 선수가 칼을 듦
  for (const c of chars) c.setPaddleModel(null);
  const c = held = chars[i]; c.setPaddleModel(gear().make()); if (st.old) c.paddleModel.userData.slash = null; c.fx = c.sound = st.w; chars[1 - i].fx = chars[1 - i].sound = null;
  for (const x of chars) { dressMatchChar(x, true); x.setOpacity(1, 1); }
  return c;
}
function stand(c, x, s) { c.group.visible = true; c.group.position.set(x, 0, sideSign(s) * CHAR_Z); c.group.rotation.y = s ? Math.PI : 0; c.body.position.y = 0; c.body.rotation.set(0, 0, 0); }
const matchCam = (x, dt) => { w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.updateCamera(0, x, Math.max(dt, 0.001), 0); };

const ORDER = [['tok', '톡'], ['pang', '팡!'], ['spin', '스핀'], ['block', '블록'], ['serve', '서브'], ['smash', '스매시']];
const shoot = (k, side, segs, t, i, dir) => computeShot({ mode: '1v1', seed: 11, shotIdx: i, rally: 2, segs, serve: false, side, t, grade: k === 'block' ? 'block' : 'good', dir, hold: HOLD, spin: k === 'spin' ? 1 : 0, power: k === 'pang' ? 1 : k === 'tok' ? 0 : 0.5 });
const VIEW = {
  // 🔍 칼만 크게 돌려 보기: 평소 → 랠리 10 → 20 이 되풀이
  look: { start() { arm(0); look = new Group(); const m = look.model = gear().make(); m.position.set(...(gear().mid || [0, 0, 0])); look.add(m); look.scale.setScalar(gear().size); look.position.set(...gear().look); w.scene.add(look); w.setBall([0, -5, 0], false); w.ball.visible = false; },
    step(e, dt) {
      const n = Math.floor(e / 4) % 3; look.model.userData.setRally([0, 10, 20][n]) && !freeze && snd(st.w + '_wake'); look.model.userData.tick(sec());
      look.rotation.set(gear().tilt[0], e * 0.7 + (st.w === 'revolver' ? 1 : gear().spin0 || 0), gear().tilt[1]); w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.camera.fov = 40; w.camera.position.set(0, 1.5, 2.5); w.camera.lookAt(0, 1.3, 0); w.camera.updateProjectionMatrix();
      say(['평소', '랠리 10회', '랠리 20회'][n], '');
    }, stage: true },
  // ⚔️ 베기: 공 종류마다 한 번씩 (k = all이면 차례로). 나 = 아래쪽, 상대 = 위쪽
  slash: { start() {
    const s = st.eye === 'me' ? 0 : 1, m = sideSign(s); arm(s); chars[1 - s].group.visible = false; if (!s) chars[0].setOpacity(0.38, 0.9);
    held.paddleModel.userData.setRally(st.n >= 19 ? 20 : st.n >= 9 ? 10 : 0); S = { s, m, i: -1, next: 0 };
  }, step(e, dt) {
    const now = sec(), { s, m } = S, c = held;
    if (e >= S.next) { // 다음 공
      S.i++; const k = S.k = st.k === 'all' ? ORDER[S.i % ORDER.length][0] : st.k, fore = S.fore = k === 'smash' || k === 'serve' ? true : st.k === 'all' ? Math.floor(S.i / ORDER.length) % 2 ? !st.fore : st.fore : st.fore;
      const x = (fore ? 0.3 : -0.25) * m, f = [-0.1 * m, 1.0, -HIT_Z * m]; S.next = e + 2.4; S.hit = false; S.out = null; c.fore = fore;
      if (k === 'serve') { S.in = null; S.ex = { t: now + 1.1, pos: [0.16 * m, TY + 0.3, HIT_Z * m], side: s }; }
      else { S.in = simulate(f, planShot(f, 1 - s, 'good', x < 0 ? -1 : 1, 5, false, 1), now + 0.35, 'hit', { side: 1 - s, grade: 'good' }); S.ex = { ...findIdealHit(S.in, s, MAX_X), side: s }; }
      S.x = S.ex.pos[0] - (k === 'serve' ? PADDLE_OFFSET.right : fore ? FORE_OFF : 0) * m;
    }
    const k = S.k;
    if (!S.hit && now >= S.ex.t) {
      S.hit = true; const p = S.ex.pos;
      if (k === 'smash') { S.t0 = S.ex.t + 0.75; const g = planSmash(p, s, 0, 7, 0.31); S.out = simulate(p, g.v, S.t0, 'hit', { side: s, grade: 'perfect', smash: true, g: g.g }); startHit(c, { t: S.ex.t, t0: S.t0, p, v: g.v, smash: true, hs: S.ex.t }); S.from = p; if (c.sound === 'gauntlet' && freeze0 == null) A.playGloveLaser(S.t0 - now, p); }
      else if (k === 'serve') { S.t0 = S.ex.t + 0.05; const v = planShot(p, s, 'good', 0, 5, false, 1); S.out = simulate(p, v, S.t0, 'hit', { side: s, grade: 'good' }); startHit(c, { t: S.ex.t, t0: S.t0, p, v, k }); S.from = p; }
      else { const h = shoot(k, s, S.in, S.ex.t, 1, 0); S.t0 = h.t0; S.out = h.segs; S.from = h.from; startHit(c, { t: S.ex.t, t0: h.t0, p: h.from, v: h.v, k, sd: -Math.sign(h.ax || 0) * m }); }
      S.pop = false;
    }
    if (S.hit && !S.pop && now >= (k === 'smash' ? S.t0 : S.ex.t)) { S.pop = true; w.hitFx(c, S.from, k === 'block' ? 'block' : k === 'smash' || k === 'pang' ? 'perfect' : 'good'); if (freeze0 == null) A.playHit(k === 'block' ? 'block' : k === 'smash' ? 'smash' : k === 'pang' ? (c.sound === 'gauntlet' ? 'hard' : 'perfect') : 'good', S.from, undefined, c.sound, /keytar|gauntlet/.test(c.sound) && k === 'spin' ? 0.8 : 0); }
    const toss = k === 'serve' && !S.hit, u = toss ? 1 - (S.ex.t - now) / 1.1 : 0;
    const ball = toss ? [S.ex.pos[0], S.ex.pos[1] + Math.max(0, Math.sin(u * Math.PI) * 0.35), S.ex.pos[2]] : S.hit ? (now < S.t0 ? S.from : ballPos(S.out, now)) : ballPos(S.in, now);
    w.setBall(ball, true, true); stand(c, S.x, s);
    rallyPose(c, { now, dt: Math.max(dt, 0.001), me: s === 0, front: k !== 'smash' && k !== 'serve', serve: toss, ex: S.hit ? null : S.ex, hitPos: S.ex.pos, ball, clear: s === 1 });
    if (st.eye === 'near') { w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.camera.fov = 42; w.camera.position.set(S.x + 0.5, 1.45, -CHAR_Z + 2.3); w.camera.lookAt(S.x, 0.9, -CHAR_Z); w.camera.updateProjectionMatrix(); } else matchCam(s ? 0 : S.x, dt);
    const o = ORDER.find((x) => x[0] === k); say(o[1], st.old ? '보통 탁구채 동작' : gear().how[k]);
  } },
  // 🏓 랠리: 정해진 수부터 세어 올라가 10·20에서 깨어남
  rally: { start() {
    const me = st.eye === 'me' ? 0 : 1; arm(me); chars[0].setOpacity(0.38, 0.9);
    const from = [0.1, 1.0, HIT_Z]; S = { n: st.n - 1, i: 0, me, x: [-0.19, 0.19], tx: [-0.19, 0.19], cur: null, sd: 1 };
    const segs = simulate(from, planShot(from, 0, 'good', 0, 5, false, 1), sec() + 0.5, 'hit', { side: 0, grade: 'good' }); S.segs = segs; S.ex = { ...findIdealHit(segs, 1, MAX_X), side: 1 }; aimAt();
    held.paddleModel.userData.setRally(0);
  }, step(e, dt) {
    const now = sec();
    if (now >= S.ex.t) {
      const s = S.ex.side, c = chars[s]; S.i++; S.n++;
      const perfect = S.i % 3 === 0, k = ['tok', 'pang', 'spin', 'block'][Math.floor(S.i / 2) % 4], shot = shoot(k, s, S.segs, S.ex.t, S.i, [0, 1, -1, 1][S.i % 4]);
      startHit(c, { t: S.ex.t, t0: shot.t0, p: shot.from, v: shot.v, k, sd: -Math.sign(shot.ax || 0) * sideSign(s) });
      if (held.paddleModel.userData.setRally(S.n) && !freeze0) snd(st.w + '_wake');
      w.hitFx(c, shot.from, perfect ? 'perfect' : 'good'); if (freeze0 == null) A.playHit(c.sound === 'gauntlet' ? { pang: 'hard', block: 'block' }[k] || (perfect ? 'perfect' : 'good') : perfect ? 'perfect' : 'good', shot.from, undefined, c.sound, c.sound === 'gauntlet' && k === 'spin' ? 0.8 : 0);
      S.from = shot.from; S.t0 = shot.t0; S.segs = shot.segs; S.ex = { ...(shot.next || findIdealHit(shot.segs, 1 - s, MAX_X)), side: 1 - s }; aimAt();
    }
    const ball = S.t0 && now < S.t0 ? S.from : ballPos(S.segs, now); w.setBall(ball, true, true);
    for (const s of [0, 1]) {
      const c = chars[s]; S.x[s] += (S.tx[s] - S.x[s]) * (1 - Math.exp(-dt * 9)); stand(c, S.x[s], s);
      rallyPose(c, { now, dt: Math.max(dt, 0.001), me: false, seat: s === 0, front: true, ex: S.ex.side === s ? S.ex : null, hitPos: S.ex.pos, ball, clear: s === 1 });
    }
    matchCam(S.x[0], dt); say(`랠리 ${S.n}`, S.n >= 20 ? gear().wake[1] : S.n >= 10 ? gear().wake[0] : ''); if (S.n >= 32) go();
  } },
  // ⚔️ 포인트를 땄을 때의 버릇
  point: { start() { arm(0); held.paddleModel.userData.setRally(st.n >= 19 ? 20 : st.n >= 9 ? 10 : 0); w.setBall([0, -5, 0], false); S = {}; },
    step(e, dt) {
      const k = e % (gear().len + 0.9), c = held; stand(c, 0, 1); w.ball.visible = false;
      rallyPose(c, { now: sec(), dt: Math.max(dt, 0.001), ball: [0, 1, 0] });
      if (k < gear().len) blendPose(c, gear().point(c, { ...zero, squash: 0.95 + 0.05 * Math.min(1, k * 2), twist: -0.35, fwd: 0.08, gaze: 0.6 }, k), Math.min(1, k / 0.1, (gear().len - k) / 0.25));
      if (k >= gear().click && S.last < gear().click) { snd(st.w + '_click'); } S.last = k;
      w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.camera.fov = 38; w.camera.position.set(0.5, 1.25, -CHAR_Z + 2.5); w.camera.lookAt(0, 0.85, -CHAR_Z); w.camera.updateProjectionMatrix();
      say('', '점수를 땄을 때');
    }, stage: true },
  cut: { start() {
    const s = 0, m = sideSign(s), c = arm(s), t = sec() + 0.5, pos = [0.2 * m, TY + 0.32, m * HIT_Z]; held.paddleModel.userData.setRally(20);
    w.smashCut.preload(gear().cut); S = { t, t0: t + SMASH_CUT[gear().cut], pos, m, c, s };
  }, step(e, dt) {
    const now = sec(), h = S, { c, m } = h;
    if (now > h.t0 + 1.2) return go();
    if (!h.on && now >= h.t) { h.on = true; w.smashLook.start(gear().cut); startHit(c, { t: h.t, t0: h.t0, p: h.pos, smash: true, hs: h.t + 0.1 }); w.smashCut.start(gear().cut, { t: h.t, t0: h.t0, from: h.pos, side: h.s, char: c, label: CUT_INFO[gear().cut].name, now }); }
    if (!h.gone && now >= h.t0) { h.gone = true; const p = planSmash(h.pos, h.s, 0, 7, 0.31); h.segs = simulate(h.pos, p.v, h.t0, 'hit', { side: h.s, grade: 'perfect', smash: true, g: p.g }); w.smashLook.launch(h.pos, -m); w.smashLook.fly(h.segs, h.t0); w.hitFx(c, h.pos, 'perfect'); }
    const b = h.segs ? ballPos(h.segs, now) : h.pos; w.setBall(b, true, !!h.segs); if (h.segs) w.smashLook.flyNow(now);
    stand(c, h.pos[0] - PADDLE_OFFSET.right * m, h.s); rallyPose(c, { now, dt: Math.max(dt, 0.001), ball: b });
    matchCam(0, dt); w.smashCut.frame(now, dt, w.ball, true); say();
  } },
  win: { start() {
    arm(0); held.paddleModel.userData.setRally(20); w.setBall([0, -5, 0], false); w.ball.visible = false;
    win = playMythicVictory(gear().emo, { world: w, winner: chars[0], losers: [chars[1]], sound: freeze0 == null, overlayContainer: document.body, mode: 'victory', meta: { winnerName: '나', loserNames: ['상대'], score: [5, 3], rallyMax: 24 } });
  }, step(e, dt) { w.camera.aspect = innerWidth / innerHeight; if (e > win.len + 0.4) return go(); win.tick(Math.min(win.len, e), dt); say(); } },
};
// 🎰 뽑기 등장 장면: 진짜 뽑기와 같은 코드(paddleDrop.js). 빛 덮개는 진짜 뽑기에서만
VIEW.drop = { start() { arm(0); drop.prep({ model: st.w, sound: st.w }, gear().cut); for (const c of chars) c.group.visible = true; drop.play(); }, step(e, dt) { w.camera.aspect = innerWidth / innerHeight; if (e > DROP_LEN + 0.5) return go(); drop.frame(sec()); say(); } };
// 😀 광장 감정표현: 광장과 같은 차림(허리 안 휨·탁구채를 몸에 붙여 듦)으로 1초 서 있다가 → 감정표현 → 다시 서 있기
VIEW.plaza = { start() {
  if (!fig) { fig = { c: makeCharacter('#e0333c'), emo: null }; fig.c.setHold(true); w.scene.add(fig.c.group); const d = new Mesh(new CircleGeometry(3, 40), new MeshLambertMaterial({ color: '#8b8296' })); d.rotation.x = -Math.PI / 2; floor = d; w.scene.add(d); }
  stopEmote(fig); fig.c.setPaddleModel(st.old === true ? null : st.old ? GEAR[st.old]?.make() || PADDLE_MODELS[st.old]() : gear().make()); look = null; fig.c.group.visible = floor.visible = true; S = { n: -1 }; w.setBall([0, -5, 0], false); w.ball.visible = false;
}, step(e, dt) {
  const now = sec(), c = fig.c, n = Math.floor(e / 6), k = e - n * 6;
  c.group.rotation.y = { me: 0, near: 2.4 }[st.eye] ?? Math.PI; c.body.position.y = Math.sin(now * 2.2) * 0.006;
  c.hands.sway(now, 0, 0); tickCarry(c, { emo: !!fig.emo, now }); c.tickOutfit(now, dt);
  if (k >= 1 && S.n !== n) { S.n = n; fig.emo = { id: gear().emo, sound: freeze0 == null, play: null, t0: now - (k - 1) }; }
  if (fig.emo) tickEmote(fig, now, () => {});
  w.camera.aspect = innerWidth / innerHeight; w.camera.up.set(0, 1, 0); w.camera.fov = 40; w.camera.position.set(0, 1.5, 3.7); w.camera.lookAt(0, 0.95, 0); w.camera.updateProjectionMatrix(); say('', fig.emo ? '' : '광장에 서 있을 때');
}, stage: true };
let fig = null, floor = null; const drop = createPaddleDrop(w);
const snd = (k) => { if (freeze0 == null) A.playHit('perfect', null, undefined, k); };
// 다음에 칠 자리로 미리 걸어감
function aimAt() { const s = S.ex.side, m = sideSign(s), x = S.ex.pos[0], fore = (x - S.x[s]) * m > 0; chars[s].fore = fore; S.tx[s] = x + (fore ? -FORE_OFF * m : 0); }
function go() { clear(); t0 = sec(); VIEW[st.v].start(); }
function step(dt) {
  dt *= st.slow ? 0.25 : 1; vt += dt * 1000;
  const V = VIEW[st.v], stage0 = w.cutStage;
  if (V.stage) w.cutStage = { bg: dusk, show: new Set(st.v === 'plaza' ? [fig.c.group, floor] : [look || held.group]), light: null };
  else if (stage0 === mine) w.cutStage = null;
  mine = V.stage ? w.cutStage : null;
  V.step(sec() - t0, dt); w.render();
}
let mine = null;
const { CircleGeometry, Color, Group, Mesh, MeshLambertMaterial } = await import('three'), dusk = new Color('#3a3050');

function ui() {
  const row = (label, list, on, pick) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('span'), { textContent: label }), ...list.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.className = on(v) ? 'on' : ''; b.onclick = () => { A.initAudio(); pick(v); freeze = null; ui(); go(); }; return b; })); return d; };
  const rows = [
    row('탁구채', Object.entries(GEAR).map(([k, g]) => [k, g.name]), (v) => st.w === v, (v) => { st.w = v; }),
    row('장면', [['slash', '치는 동작'], ['look', '자세히'], ['rally', '랠리'], ['point', '점수 땄을 때'], ['cut', '스매시 컷신'], ['win', '승리 포즈'], ['plaza', '광장 감정표현'], ['drop', '뽑기 등장']], (v) => st.v === v, (v) => { st.v = v; if (typeof st.old === 'string') st.old = false; }),
  ];
  if (st.v === 'plaza') rows.push(row('보는 쪽', [['op', '앞에서'], ['near', '비스듬히'], ['me', '뒤에서']], (v) => st.eye === v, (v) => { st.eye = v; }), row('손에 든 것', [[false, '이 탁구채'], [true, '보통 탁구채'], ['pan', '프라이팬'], ['duck', '고무 오리']], (v) => st.old === v, (v) => { st.old = v; }));
  if (st.v === 'rally' || st.v === 'point') rows.push(row('랠리', [[1, '처음부터'], [9, '10회 무렵'], [19, '20회 무렵']], (v) => st.n === v, (v) => { st.n = v; }));
  const sl = st.v === 'slash';
  if (sl) rows.push(row('공', [['all', '차례로'], ...ORDER], (v) => st.k === v, (v) => { st.k = v; }), row('자리', [[true, '오른쪽 공'], [false, '왼쪽 공']], (v) => st.fore === v, (v) => { st.fore = v; }));
  if (sl || st.v === 'rally') rows.push(row('보는 눈', [['me', '내가 들었을 때'], ['op', '상대가 들었을 때'], ...(sl ? [['near', '가까이']] : [])], (v) => st.eye === v, (v) => { st.eye = v; }), row('동작', [[false, '전용 동작'], [true, '보통 동작']], (v) => st.old === v, (v) => { st.old = v; }));
  rows.push(row('빠르기', [[false, '보통'], [true, '느리게']], (v) => st.slow === v, (v) => { st.slow = v; }));
  $('bar').replaceChildren(...rows);
}
ui(); $('load').hidden = true; go();
function at(e, v = st.v) { st.v = v; freeze = e; go(); while (sec() - t0 < e) step(1 / 60); } // 그 순간까지 돌리고 멈춤 (촬영·점검용)
window.__pad = { go, w, st, at, step, chars, get S() { return S; } };
if (freeze != null) at(freeze);
let last = 0;
requestAnimationFrame(function loop(ms) { requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000); last = ms; if (freeze == null) step(dt); });
