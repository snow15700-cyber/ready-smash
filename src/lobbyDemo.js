// 로비 배경: 두 캐릭터가 끝없이 랠리를 주고받는 연출 (로비 화면에서만 작은 타구음·바운드음)
// 실제 경기와 같은 물리(planShot·simulate)를 써서 공이 진짜처럼 날아간다
import { planShot, planServe, planSmash, simulate, findIdealHit, ballPos, sideSign, rng, HIT_Z, TY } from './physics.js';
import { SMASH_PAUSE, SMASH_FLY, SMASH_CUT } from './match.js';
import { PADDLE_OFFSET, CHAR_Z } from './scene.js';
import { armPose } from './game.js';
import { dressMatchChar } from './motion/bend.js';
import { rallyPose, restPose, startHit } from './motion/rally.js';
import * as A from './audio.js';

// 치는 등급 비율 (BAD는 빼서 랠리가 예쁘게 이어지게)
const GRADES = [['perfect', 0.3], ['good', 0.5], ['block', 0.2]];

export function createLobbyDemo() {
  const r = rng(Date.now() & 0xffff);
  let segs = null; // 지금 날아가는 공
  let next = null; // 다음에 칠 사람의 타격 예정 { t, pos, side }
  let restart = 0; // 공이 끊기면 이 시각에 다시 서브
  const charX = [0, 0];
  let lastNow = 0;
  let played = 0; // 지금 공(segs)에서 소리를 낸 세그먼트 수
  // 💥 꾸미기 '스매시 연출' 보여 주기 (shop.md 8장 ②): want = 다음에 내(쪽 0)가 칠 때 스매시할 연출 id
  // hold = 멈춤 중 { pos, t, t0, look } · fly = 날아가는 스매시 { look, bounced }
  let want = null, hold = null, fly = null, zoomT0 = -9; // zoomT0 = 출발 시각 (그 뒤 0.3초 동안 화면이 원래대로)
  // 🎬 전설 컷신 보여 주기 (옷장 '🎬 컷신 보기' · 뽑기에서 전설 스매시를 얻은 뒤 한 번): wantCut = { label } · cutFov = 컷신 전 화각
  let wantCut = null, cutFov = 0;
  let bent = null; // 🦴 컷신을 보여 주는 동안만 경기처럼 허리를 쓰는 캐릭터 { c, until }
  const unbend = () => { if (bent) { restPose(bent.c); bent = null; } };

  const pickGrade = () => {
    let x = r();
    for (const [g, p] of GRADES) { if ((x -= p) <= 0) return g; }
    return 'good';
  };

  function shoot(side, from, t, serve, chars) {
    const grade = serve ? 'good' : pickGrade();
    const dir = [-1, 0, 1][Math.floor(r() * 3)];
    const seed = (r() * 1e9) >>> 0;
    const sp = serve ? planServe(from, side, grade, dir, seed) : null; // 서브는 내 쪽에 한 번 튀고 넘어감
    const v = sp ? sp.v : planShot(from, side, grade, dir, seed);
    segs = simulate(from, v, t, 'hit', { side, grade, serve: sp?.sv || null, sound: chars[side].sound });
    played = 0;
    next = findIdealHit(segs, 1 - side);
    const c = chars[side];
    c.swingT = performance.now() / 1000;
    c.swingBlock = grade === 'block';
    if (!next) restart = t + 1.2;
  }

  function serve(now, chars) {
    const x = (r() * 2 - 1) * 0.3;
    shoot(0, [x, TY + 0.28, HIT_Z], now + 0.6, true, chars);
  }

  // 다가오는 소리를 예약 (타구·탁구대·바닥·네트). sound가 false면 소리 없이 건너뛴다
  function sounds(now, on, chars, world) {
    while (played < segs.length) {
      const s = segs[played];
      const ahead = s.t0 - now;
      if (ahead > 0.06) break;
      played++;
      if (ahead < -0.1) continue;
      if (s.ev === 'hit') world.hitFx(chars[s.side], s.p, s.grade); // 전설 탁구채 효과는 소리가 꺼져 있어도 보인다
      const sm = !!segs[0].smash && fly && s.ev === 'table' && !fly.bounced; // 💥 스매시 첫 바운드
      if (sm) fly.bounced = true;
      if (s.ev === 'table' || s.ev === 'floor') world.ballBounce(Math.max(0, ahead), s.p, !!segs[0].smash, s.ev === 'floor'); // 탁구공 튈 때 효과
      if (!on) continue;
      const when = A.audioNow() + Math.max(0, ahead);
      if (s.ev === 'hit') A.playHit(s.grade, s.p, when, s.sound);
      else if (sm) { A.playTable(s.speed, s.p, when, world.ballSound); A.playSmashBounce(s.p, when, fly.look); }
      else if (s.ev === 'table') A.playTable(s.speed, s.p, when, world.ballSound);
      else if (s.ev === 'floor') A.playFloor(s.speed, s.p, when, world.ballSound);
      else if (s.ev === 'net') A.playNet(s.p, when);
    }
  }

  // 💥 멈춤 시작: 공을 친 자리에 세우고 빛을 모음 (시간은 실제 경기와 같은 구간에서)
  function startHold(n, now, world, on, chars) {
    const [p0, p1] = SMASH_PAUSE[want] || SMASH_PAUSE.basic;
    const cut = wantCut && SMASH_CUT[want] && world.smashCut ? wantCut : null;
    hold = { pos: n.pos, t: now, t0: now + (cut ? SMASH_CUT[want] : p0 + r() * (p1 - p0)), look: want, cut: !!cut };
    want = null;
    wantCut = null;
    if (fly) { world.smashLook.flyEnd(); fly = null; }
    world.smashLook.start(hold.look);
    if (cut) { // 실제 경기와 같은 ❗ 예고 + 컷신 (전용 무대라 탁구대·상대는 안 보임)
      cutFov = world.camera.fov;
      dressMatchChar(chars[0]); bent = { c: chars[0], until: hold.t0 + 0.6 };
      startHit(chars[0], { t: now, t0: hold.t0, p: n.pos, smash: true });
      world.smashAlert?.start({ t: now, char: chars[0], me: true, f: -sideSign(0), now });
      world.smashCut.start(hold.look, { t: now, t0: hold.t0, from: n.pos, side: 0, char: chars[0], mate: null, label: cut.label || '', now });
      if (on) A.playSmashLaunch(hold.pos, A.audioNow() + (hold.t0 - now), hold.look);
      return;
    }
    if (on) {
      A.playSmashCharge(hold.pos, hold.t0 - now, hold.look);
      A.playSmashLaunch(hold.pos, A.audioNow() + (hold.t0 - now), hold.look);
    }
  }
  // 💥 출발: 실제 스매시와 같은 공 길(planSmash). 상대는 못 받고 잠시 뒤 다시 서브
  function launch(chars, world) {
    const h = hold;
    hold = null;
    world.smashCharge = 0;
    world.smashLook.chargeOff();
    const [f0, f1] = SMASH_FLY;
    const ps = planSmash(h.pos, 0, [-1, 0, 1][Math.floor(r() * 3)], (r() * 1e9) >>> 0, f0 + r() * (f1 - f0));
    segs = simulate(h.pos, ps.v, h.t0, 'hit', { side: 0, grade: 'perfect', smash: true, g: ps.g, sound: chars[0].sound });
    played = 0;
    next = null;
    restart = h.t0 + 1.6;
    chars[0].swingT = performance.now() / 1000;
    chars[0].swingBlock = false;
    world.smashLook.launch(h.pos, -sideSign(0));
    world.smashLook.fly(segs, h.t0);
    zoomT0 = h.t0;
    fly = { look: h.look, bounced: false };
  }

  return {
    // 💥 꾸미기에서 스매시 연출을 고르거나 '스매시 보기'를 누름: 다음에 내가 칠 때 그 연출로 스매시
    smash(look, cut = null) { want = look || 'basic'; wantCut = cut; }, // cut = { label, now } 이면 🎬 전설 컷신으로 (now = 랠리를 기다리지 않고 바로)
    get cutting() { return !!wantCut || !!cutFov; }, // 컷신을 기다리거나 보여 주는 중 (뽑기 🔴 신화가 끝나길 기다림)
    // 꾸미기를 떠나면 멈춤·꼬리 정리
    stopSmash(world) {
      want = null;
      wantCut = null;
      unbend();
      if (cutFov) { world.smashCut.stop(); world.smashAlert?.stop(); world.camera.fov = cutFov; cutFov = 0; world.camera.updateProjectionMatrix(); }
      if (!hold && !fly && zoomT0 < 0) return; // 할 것 없음 (경기 화면의 스매시 당김은 건드리지 않음)
      if (hold) { hold = null; world.smashCharge = 0; world.smashLook.chargeOff(); }
      if (fly) { world.smashLook.flyEnd(); fly = null; }
      zoomT0 = -9;
      world.smashZoom = 0;
    },
    // chars = [쪽0 캐릭터, 쪽1 캐릭터], sound = 소리를 낼지 (로비 화면일 때만)
    update(now, chars, world, sound = false) {
      const dt = Math.min(0.1, now - lastNow || 0.016);
      lastNow = now;
      // 처음이거나, 탭을 오래 비웠다가 돌아오면 새로 시작
      if (hold && now > hold.t0 + 0.6) { hold = null; world.smashCharge = 0; world.smashLook.chargeOff(); } // 탭을 오래 비움
      if (!hold && (!segs || (next && now > next.t + 0.6) || (restart && now > restart))) {
        restart = 0;
        if (fly) { world.smashLook.flyEnd(); fly = null; }
        serve(now, chars);
      }
      // 🔴 뽑기 신화: 지금 내 캐릭터 앞에 공을 세우고 바로 컷신
      if (wantCut?.now && want && !hold) {
        if (fly) { world.smashLook.flyEnd(); fly = null; }
        const m = sideSign(0);
        next = null;
        startHold({ pos: [charX[0] + PADDLE_OFFSET.right * m, TY + 0.3, m * HIT_Z] }, now, world, sound, chars);
      }
      if (next && now >= next.t) {
        const n = next;
        next = null;
        if (want && n.side === 0) startHold(n, now, world, sound, chars);
        else shoot(n.side, n.pos, n.t, false, chars);
      }
      if (hold && now >= hold.t0) launch(chars, world);
      const t0 = segs ? segs[0].t0 : now;
      if (hold) {
        world.smashCharge = Math.max(0, Math.min(1, (now - hold.t) / (hold.t0 - hold.t)));
        const sc = world.smashCharge, p = [...hold.pos];
        p[0] += Math.sin(now * 97) * 0.004 * sc; p[1] += Math.sin(now * 83 + 1) * 0.004 * sc; // 힘을 모으며 떨림
        world.setBall(p, true);
        world.smashZoom = hold.cut ? 0 : Math.min(1, (now - hold.t) / 0.15); // 💥 화면이 공 쪽으로 살짝 당겨짐 (main.js dressCam) — 컷신은 컷신 카메라가
      } else {
        const zk = Math.max(0, 1 - (now - zoomT0) / 0.3);
        world.smashZoom = zk * zk;
        sounds(now, sound, chars, world);
        world.setBall(now >= t0 ? ballPos(segs, now) : segs[0].p, true, !!segs[0].smash);
        if (fly) world.smashLook.flyNow(now);
      }

      const k = 1 - Math.exp(-dt * 7);
      for (const s of [0, 1]) {
        const m = sideSign(s);
        const c = chars[s];
        let tx = -PADDLE_OFFSET.right * m * 0.5;
        let remain = 9, ballY = TY + 0.25;
        if (hold && s === 0) {
          tx = hold.pos[0] - PADDLE_OFFSET.right * m;
          remain = 0.02; // 멈춤 동안 공 앞에서 휘두르기 직전 자세
          ballY = hold.pos[1];
        } else if (next && next.side === s) {
          tx = next.pos[0] - PADDLE_OFFSET.right * m;
          remain = next.t - now;
          ballY = next.pos[1];
        } else if (!next && segs && segs[0].side === s && now < t0) {
          tx = segs[0].p[0] - PADDLE_OFFSET.right * m; // 서브 준비
        }
        const ox = charX[s];
        charX[s] += (tx - ox) * k;
        c.group.position.set(charX[s], 0, m * CHAR_Z);
        c.group.rotation.y = s === 0 ? 0 : Math.PI;
        if (bent && now > bent.until) unbend();
        const bend = bent?.c === c;
        if (!bend) armPose(c, now, remain, ballY);
        c.body.position.y = Math.sin(now * 2.6 + s) * 0.006;
        c.body.rotation.z = -(tx - ox) * 0.25 * m;
        if (bend) rallyPose(c, { now, dt, ball: world.ball.position.toArray() });
      }
      // 🎬 컷신: 꾸미기 카메라(main.js dressCam)가 이번 프레임 자리를 잡은 뒤 컷신 카메라가 섞임. 화각은 매 프레임 컷신 전 값에서 시작
      if (cutFov) {
        world.smashAlert?.frame(now);
        if (world.smashCut.active) {
          world.camera.fov = cutFov; world.camera.updateProjectionMatrix();
          world.smashCut.frame(now, dt, world.ball, true);
        }
        if (!world.smashCut.active && !hold) { world.camera.fov = cutFov; cutFov = 0; world.camera.updateProjectionMatrix(); }
      }
    },
  };
}
