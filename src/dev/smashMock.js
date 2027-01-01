// 🎬 전설 스매시 컷신 모아 보기 (/smash-mock.html, docs/dev/smash.md 4장) — 진짜 경기 화면·컷신 코드를 그대로 씀
//  주소: ?k=samurai(연출) · &wear=bear(옷) · &slow=1 · &mate=1(2대2 삼위일체) · &side=1(상대 쪽에서 침) · &fin=1(못 받은 사람 마무리, &me=1 내가 못 받음) · &t=1.2(그 순간에 멈춤) · &shot=1(단추 숨김)
let vt = 1000; performance.now = () => vt; // 느린 동작·멈춤이 모두 같은 시계를 쓰게
const { createWorld, CHAR_Z, PADDLE_OFFSET } = await import('../scene.js');
const { ballPos, HIT_Z, planSmash, sideSign, simulate, TY } = await import('../physics.js');
const { SMASH_CUT } = await import('../match.js');
const { CUT_INFO } = await import('../smashCut.js');
const { OUTFITS, makeOutfit } = await import('../outfits.js');
const { dressMatchChar } = await import('../motion/bend.js');
const { rallyPose, restPose, startHit } = await import('../motion/rally.js');
const { initAudio } = await import('../audio.js');

const KINDS = ['winter', 'samurai', 'western', 'bakery', 'fishing', 'neon', 'meteor', 'triangle'];
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const st = { k: q.get('k') || 'winter', wear: q.get('wear') || '', slow: q.get('slow') === '1', mate: q.get('mate') === '1', side: q.get('side') === '1' ? 1 : 0, fin: q.get('fin') === '1', me: q.get('me') === '1' };
let freeze = q.has('t') ? +q.get('t') : null;
if (q.get('shot') === '1') document.body.classList.add('shot');
const w = createWorld($('cv'));
w.ring.visible = w.aim.visible = false;
const sec = () => vt / 1000;
let hit = null;
function fire() {
  const t = sec() + 0.5, s = st.side, m = sideSign(s), pos = [0.2 * m, TY + 0.32, m * HIT_Z];
  w.smashCut.stop(); w.smashFinish.stop(); w.smashLook.flyEnd(); w.clearTrail();
  for (const row of w.team) for (const c of row) { c.group.visible = false; if (c.rig) restPose(c); }
  const c = w.team[s][0], mate = st.mate ? w.team[s][1] : null;
  for (const x of [c, mate]) if (x) { if (x.worn2 !== st.wear) { x.worn2 = st.wear; x.setOutfit(st.wear ? makeOutfit(st.wear, x) : null); } dressMatchChar(x, true); x.setOpacity(1, 1); }
  w.smashCut.preload(st.k);
  hit = { t, t0: t + SMASH_CUT[st.k], pos, s, m, c, mate, on: false, gone: false };
}
// 💫 마무리: 실제 경기처럼 내 자리에서 봄. 서 있다가(0.5초) 당하고 → 평소 자세로
function stepFin(dt) {
  if (!hit || !hit.fin || sec() > hit.t + 2.6) { const side = st.side; st.side = st.me ? 0 : 1; fire(); st.side = side; hit.fin = true; hit.c.setOpacity(st.me ? 0.38 : 1, st.me ? 0.9 : 1); }
  const now = sec(), h = hit, { c, m } = h;
  if (!h.on && now >= h.t) { h.on = true; w.smashFinish.start(st.k, { char: c, me: st.me, now }); }
  w.setBall(h.pos, false); c.group.visible = true; c.group.position.set(-0.19 * m, 0, m * CHAR_Z); c.group.rotation.y = h.s ? Math.PI : 0; c.body.position.y = 0; c.body.rotation.set(0, 0, 0);
  rallyPose(c, { now, dt: Math.max(dt, 0.001), ball: h.pos });
  w.camera.aspect = innerWidth / innerHeight; w.updateCamera(0, 0, Math.max(dt, 0.001), 0);
  w.smashFinish.frame(now, dt, true);
  w.render();
}
function step(dt) {
  if (st.fin) { dt *= st.slow ? 0.25 : 1; vt += dt * 1000; stepFin(dt); return; }
  vt += dt * 1000 * (st.slow ? 0.25 : 1); dt *= st.slow ? 0.25 : 1;
  if (!hit || sec() > hit.t0 + 1.2) fire();
  const now = sec(), h = hit, { c, m } = h;
  if (!h.on && now >= h.t) { h.on = true; w.smashLook.start(st.k); startHit(c, { t: h.t, t0: h.t0, p: h.pos, smash: true, hs: h.t + 0.1 }); w.smashCut.start(st.k, { t: h.t, t0: h.t0, from: h.pos, side: h.s, char: c, mate: h.mate, label: CUT_INFO[st.k].name, now }); }
  if (!h.gone && now >= h.t0) { h.gone = true; const p = planSmash(h.pos, h.s, 0, 7, 0.31); h.segs = simulate(h.pos, p.v, h.t0, 'hit', { side: h.s, grade: 'perfect', smash: true, g: p.g }); w.smashLook.launch(h.pos, -m); w.smashLook.fly(h.segs, h.t0); }
  const b = h.segs ? ballPos(h.segs, now) : h.pos; w.setBall(b, true, !!h.segs); if (h.segs) w.smashLook.flyNow(now);
  [c, h.mate].forEach((x, i) => { if (!x) return; x.group.visible = true; x.group.position.set(i ? -0.75 * m : h.pos[0] - PADDLE_OFFSET.right * m, 0, m * (CHAR_Z + (i ? 0.6 : 0))); x.group.rotation.y = h.s ? Math.PI : 0; x.body.position.y = 0; x.body.rotation.set(0, 0, 0); rallyPose(x, { now, dt: Math.max(dt, 0.001), ball: b }); });
  w.camera.aspect = innerWidth / innerHeight; w.updateCamera(0, 0, Math.max(dt, 0.001), 0);
  w.smashCut.frame(now, dt, w.ball, true);
  w.render();
}
function ui() {
  const row = (label, list, on, pick) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('span'), { textContent: label }), ...list.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.className = on(v) ? 'on' : ''; b.onclick = () => { initAudio(); pick(v); ui(); hit = null; }; return b; })); return d; };
  $('bar').replaceChildren(
    row('연출', KINDS.map((k) => [k, CUT_INFO[k].name]), (v) => st.k === v, (v) => { st.k = v; }),
    row('장면', [['', '치는 컷신'], ['op', '상대가 못 받음'], ['me', '내가 못 받음']], (v) => (st.fin ? (st.me ? 'me' : 'op') : '') === v, (v) => { st.fin = !!v; st.me = v === 'me'; }),
    row('옷', [['', '기본 몸'], ...OUTFITS.filter((o) => ['suit', 'bear', 'chick', 'knight', 'cape'].includes(o.id)).map((o) => [o.id, o.name])], (v) => st.wear === v, (v) => { st.wear = v; }),
    row('빠르기', [[false, '보통'], [true, '느리게']], (v) => st.slow === v, (v) => { st.slow = v; }),
    row('경기', [[false, '1대1'], [true, '2대2']], (v) => st.mate === v, (v) => { st.mate = v; }),
  );
}
ui(); $('load').hidden = true;
const resize = () => w.camera.updateProjectionMatrix();
addEventListener('resize', resize);
// 그 순간까지 1/60초씩 돌리고 멈춤 (촬영·점검용)
function at(e) { freeze = e; fire(); if (st.fin) { hit = null; step(1 / 60); } while (sec() < hit.t + e) step(1 / 60); return hit; }
window.__cut = { w, st, step, at, get hit() { return hit; } };
let last = 0;
if (freeze != null) at(freeze);
requestAnimationFrame(function loop(ms) { requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000); last = ms; if (freeze == null) step(dt); });
