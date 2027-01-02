// 🎰 신화 탁구채 뽑기 등장 장면 (docs/dev/paddle-myth.md 13장): 탁구대 앞에서 내 캐릭터가 든 탁구채를 가까이서 훑고 → 카메라가 그대로 뒤로 빠지며 → 그 탁구채로 짝 신화 스매시(컷신 없이)
//  부르는 곳 = ui/dress.js paddleCut, 매 프레임 = main.js dressCam(꾸미기 랠리 화면을 그대로 씀, 새 3D 화면 없음). 보기만 — 판정·네트워크와 상관없음
import { Vector3 } from 'three';
import * as A from './audio.js';
import { CHAR_Z } from './scene.js';
import { MAX_X } from './stroke.js';
import { HITSTOP } from './smashAlert.js';
import { ballPos, findIdealHit, HIT_Z, planShot, planSmash, simulate } from './physics.js';
import { dressMatchChar } from './motion/bend.js';
import { FORE_OFF, rallyPose, restPose, startHit } from './motion/rally.js';

const WAKE = 1.5, HIT = 3.15, PAUSE = 1.05, END = 1.15; // 깨어남 · 공이 오는 때 · 멈춤 길이(신화 스매시와 같음) · 출발 뒤 보여 주는 시간
export const DROP_LEN = HIT + PAUSE + END;
// 가까이서 훑는 길 [탁구채에서 본 자리(m), 둘레 각(0 = 등 뒤, 90° = 오른쪽 옆), 높이 각, 거리] — 처음 → 가운데 → 끝
const PATH = {
  katana: [[[0, 0.31, 0], 158, 0, 0.36], [[0, 0.02, 0], 142, 6, 0.46], [[0, -0.16, 0], 92, 12, 0.8]],
  revolver: [[[0, 0, 0.06], 128, 6, 0.32], [[0, -0.05, 0.17], 92, 10, 0.42], [[0, -0.05, 0.2], 55, 16, 0.62]],
  gauntlet: [[[0, -0.03, 0], 128, 16, 0.36], [[0, -0.08, 0], 92, 26, 0.42], [[0, -0.1, 0], 52, 28, 0.64]],
  keytar: [[[0, 0.14, 0], 150, 14, 0.5], [[0, -0.05, 0], 178, 16, 0.74], [[0, -0.09, 0], 110, 18, 1.0]],
};
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const look = new Vector3(), pos = new Vector3(), v = new Vector3(), D = Math.PI / 180;

export function createPaddleDrop(world) {
  let S = null, ready = null; // ready = 준비가 끝난 약속(그림 준비), S = 지금 장면
  const cam = world.camera;

  function prep(it, pair) { // 덮개 아래: 선수·공 길·소품 그림까지 미리
    stop();
    const from = [-0.1, 1.0, -HIT_Z], at = (t) => simulate(from, planShot(from, 1, 'good', 1, 5, false, 1), t, 'hit', { side: 1, grade: 'good' });
    const ex0 = findIdealHit(at(0), 0, MAX_X);
    S = { it, pair, model: it.model, from, at, lead: ex0.t, p: ex0.pos, x: ex0.pos[0] - FORE_OFF, t0: null, last: 0, fov: cam.fov, n: 0 };
  }
  // 카메라: wide = 스매시를 보는 자리. 창이 세로로 길면 조금 더 뒤로
  function wide(o) {
    const far = Math.max(1, 1.25 / cam.aspect);
    o.pos.set(S.x + 0.86 * far, 1.46, CHAR_Z + 1.5 * far); o.look.set(S.x + 0.16, 0.94, CHAR_Z - 0.9);
    return o;
  }
  const W = { pos: new Vector3(), look: new Vector3() };
  function camera(e) {
    wide(W); pos.copy(W.pos); look.copy(W.look);
    const out = ss((e - 2.1) / 1.0); // 훑기 끝 → 그대로 뒤로
    if (S.anchor && out < 1) {
      const P = PATH[S.model], u = cl(e / 2.9) * 2, i = u < 1 ? 0 : 1, k = ss(u - i), a = P[i], b = P[i + 1], n = (j) => mix(a[j], b[j], k) * D;
      const c = v.set(mix(a[0][0], b[0][0], k), mix(a[0][1], b[0][1], k), mix(a[0][2], b[0][2], k)).applyMatrix4(S.anchor), r = mix(a[3], b[3], k) * Math.max(1, 1.1 / cam.aspect), y = n(1), h = n(2);
      const px = c.x + Math.sin(y) * Math.cos(h) * r, py = c.y + Math.sin(h) * r, pz = c.z + Math.cos(y) * Math.cos(h) * r;
      pos.set(mix(px, W.pos.x, out), mix(py, W.pos.y, out), mix(pz, W.pos.z, out)); look.lerpVectors(c, W.look, out);
    }
    const hold = e < HIT ? 0 : e < HIT + PAUSE ? Math.min(1, (e - HIT) / 0.15) : Math.max(0, 1 - (e - HIT - PAUSE) / 0.3) ** 2;
    if (hold) look.lerp(world.ball.position, 0.3 * hold);
    cam.up.set(0, 1, 0); cam.position.copy(pos); cam.lookAt(look); cam.fov = S.fov - 8 * hold; cam.updateProjectionMatrix();
  }

  function frame(now) { // dressCam이 꾸미기를 입힌 뒤 부름
    const s = S, c = world.team[0][0], o = world.team[1][0], dt = Math.min(0.1, now - s.last || 0.016); s.last = now;
    const e = s.t0 == null ? -1 : now - s.t0, m = c.paddleModel;
    dressMatchChar(c); dressMatchChar(o); c.fore = o.fore = true;
    if (e >= 0 && !s.in) s.in = s.at(s.t0 + HIT - s.lead);
    const hitT = s.t0 + HIT, t0 = hitT + PAUSE, served = e >= 0 && now >= s.in[0].t0;
    if (served && !s.oHit) { s.oHit = true; startHit(o, { t: s.in[0].t0, t0: s.in[0].t0, p: s.from, k: 'tok' }); A.playHit('good', s.from, null, null); }
    if (e >= WAKE && !s.woke) { s.woke = true; m?.userData.setRally?.(20); A.playHit('perfect', null, null, `${s.it.sound}_wake`); }
    if (e >= HIT && !s.hold) { // 💥 멈춤: 컷신이 아닌 보통 신화 스매시 (game.js startSmash와 같은 차례)
      s.hold = true;
      const g = planSmash(s.p, 0, 0, 7, 0.31); s.out = simulate(s.p, g.v, t0, 'hit', { side: 0, grade: 'perfect', smash: true, g: g.g });
      world.smashLook.start(s.pair); world.smashAlert.start({ t: hitT, char: c, me: true, f: -1, now });
      startHit(c, { t: hitT, t0, p: s.p, v: g.v, smash: true, hs: hitT + HITSTOP });
      const glove = s.it.sound === 'gauntlet';
      A.playSmashCharge(s.p, t0 - now, s.pair, glove ? 0.45 : 1); if (glove) A.playGloveLaser(t0 - now, s.p);
      A.playSmashLaunch(s.p, A.audioNow() + Math.max(0, t0 - now), s.pair);
    }
    if (s.hold && !s.gone) {
      const k = Math.min(1, (now - hitT) / 0.15);
      world.smashCharge = cl((now - hitT) / PAUSE); world.timeScale = now < hitT + HITSTOP ? 0.001 : 1 - 0.85 * k;
      if (now >= t0) {
        s.gone = true; world.smashCharge = 0; world.timeScale = 1; world.smashLook.chargeOff(); world.kick(1);
        world.smashLook.launch(s.p, -1); world.smashLook.fly(s.out, t0); world.hitFx(c, s.p, 'perfect'); A.playHit('smash', s.p, null, s.it.sound);
      }
    }
    if (s.gone) while (++s.n < s.out.length) { // 튀는 소리·효과
      const b = s.out[s.n], ahead = b.t0 - now;
      if (ahead > 0.06) { s.n--; break; }
      if (b.ev !== 'table' && b.ev !== 'floor') continue;
      const when = A.audioNow() + Math.max(0, ahead);
      world.ballBounce(Math.max(0, ahead), b.p, true, b.ev === 'floor');
      if (b.ev === 'floor') A.playFloor(b.speed, b.p, when, world.ballSound);
      else { A.playTable(b.speed, b.p, when, world.ballSound); if (!s.land) { s.land = true; A.playSmashBounce(b.p, when, s.pair); } }
    }
    const ball = s.gone ? ballPos(s.out, now) : s.hold ? s.p : served ? ballPos(s.in, now) : s.from;
    world.setBall(ball, e < 0 || served, s.gone); if (s.gone) world.smashLook.flyNow(now);
    for (const [q, side, x] of [[c, 0, s.x], [o, 1, -0.1]]) {
      q.group.position.set(x, 0, side ? -CHAR_Z : CHAR_Z); q.group.rotation.y = side ? Math.PI : 0; q.body.position.y = 0; q.body.rotation.set(0, 0, 0);
      rallyPose(q, { now, dt, front: false, ex: !side && served && !s.hold ? { t: hitT, pos: s.p, side: 0 } : null, hitPos: s.p, ball });
    }
    if (e >= 0 && !s.anchor && m) { m.updateWorldMatrix(true, false); s.anchor = m.matrixWorld.clone(); } // 탁구채가 선 자리 (흔들려도 카메라는 매끈하게)
    world.smashAlert.frame(now);
    camera(e);
  }

  function stop() {
    if (!S) return;
    const s = S, c = world.team[0][0]; S = null; ready = null;
    c.paddleModel?.userData.setRally?.(0); // 같은 탁구채를 이미 끼고 있으면 평소 모습으로
    world.smashCharge = 0; world.timeScale = 1; world.smashLook.chargeOff(); world.smashLook.flyEnd(); world.smashAlert.stop();
    restPose(c); restPose(world.team[1][0]);
    cam.fov = s.fov; cam.updateProjectionMatrix();
  }
  return {
    prep, frame, stop,
    get on() { return !!S; },
    // 그림 준비: 숨어 있는 것(깨어난 불꽃·스매시 소품)까지. 탁구채를 입힌 다음 프레임부터 부름
    warm() {
      if (ready) return ready;
      const c = world.team[0][0], tex = new Set();
      c.paddleModel?.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) tex.add(m[k]); });
      return (ready = Promise.all([world.prepTextures([...tex]), world.warmObjects(c.group), ...world.smashObjs.map((o) => world.warmObjects(o))]));
    },
    play() { if (S) S.t0 = performance.now() / 1000; },
    get over() { return !S || (S.t0 != null && performance.now() / 1000 - S.t0 >= DROP_LEN); },
    get debug() { return S; },
  };
}
