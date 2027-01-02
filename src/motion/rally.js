// 🏓 경기 중 몸·탁구채 움직임 (docs/dev/motion.md 5장). 보기만 다름: 판정·공 궤적·네트워크 메시지는 그대로
// 자세 표(준비 → 뒤로 빼기 → 치기 → 끝까지)를 따라가되, 칠 때는 채 가운데가 **진짜 공 자리에 닿도록** 팔을 옮긴다(팔이 없는 캐릭터라 자유롭게)
// 모든 빠르기는 지난 시간(dt)으로 계산 → 컴퓨터가 빠르든 느리든 같은 동작
import { Matrix4, Vector3 } from 'three';
import { HOLD } from '../physics.js';
import { STYLES, slashArm } from './slash.js';

const ARM = { x: 0.19, y: 0.98, z: 0 }; // scene.js makeCharacter의 어깨 자리
const BLADE = new Vector3(0, 0.15, -0.4); // 어깨에서 본 채 판 가운데
const REST = { fwd: 0, side: 0, twist: 0, squash: 1, ay: -0.35, ap: -0.3, ar: 0, ax: 0, ayy: 0, az: 0, ox: 0, oy: 0, oz: 0, go: 0 };
const P = (o) => ({ ...REST, ...o });
// 옆 자세(찬스볼·스매시) — 자세 값의 뜻은 poses.js
const SIDE = {
  ready: P({ squash: 0.95, fwd: 0.16 }),
  back: P({ squash: 0.88, fwd: 0.2, side: 0.16, twist: -0.8, ay: -0.55, ap: -0.55, az: 0.02, ox: 0.06, oy: 0.1, oz: -0.12 }),
  hit: P({ squash: 1.02, fwd: 0.24, twist: 0.12, ay: 0.05, ap: -0.1, az: -0.1, oy: 0.04 }),
  follow: P({ squash: 1.04, fwd: 0.14, side: -0.12, twist: 0.8, ay: 0.55, ap: 0.4, az: -0.04, ox: -0.06, oy: -0.04, oz: 0.14 }),
};
// 몸 앞에서 밀기(랠리, 시안 = strokes.js): 채와 반대 손을 배 앞에 → 짧게 당겼다가 → 앞으로 쭉. BACK = 백핸드(몸 앞·왼쪽 공), FORE = 짧은 포핸드(오른쪽 공)
const R0 = { squash: 0.92, fwd: 0.22, ay: 0, ap: 0, ar: 0.55, ax: -0.12, ayy: -0.14, az: 0.1, ox: 0.08, oy: -0.04, oz: -0.08 };
const BACK = {
  ready: P(R0),
  back: P({ ...R0, squash: 0.86, fwd: 0.3, twist: 0.2, ar: 1.05, ayy: -0.2, az: 0.24, oz: -0.02 }),
  hit: P({ ...R0, squash: 0.98, fwd: 0.2, twist: -0.06, ar: 0.5, ayy: 0, az: -0.02 }),
  follow: P({ ...R0, squash: 1.01, fwd: 0.27, twist: -0.24, ar: -0.1, ap: 0.12, ayy: 0.08, az: -0.24, oz: 0 }),
};
const FORE = {
  ready: P(R0),
  back: P({ ...R0, squash: 0.87, fwd: 0.24, side: 0.06, twist: -0.34, ar: -0.35, ax: -0.02, ayy: -0.06, az: 0.08, oy: 0.06, oz: -0.1 }),
  hit: P({ ...R0, squash: 0.99, fwd: 0.22, twist: 0.08, ar: -0.5, ax: 0, ayy: 0, az: -0.02 }),
  follow: P({ ...R0, squash: 1.03, fwd: 0.2, side: -0.08, twist: 0.52, ar: 0.1, ap: 0.3, ax: -0.08, ayy: 0.2, az: -0.12, oz: 0.04 }),
};
export const FORE_OFF = 0.18; // 포핸드는 공을 몸 가운데보다 이만큼 오른쪽에 둠 (m)
// 나: 채가 내 화면에 보이게 조금 높이 들고, 끝은 민 방향으로 쓸기 (frontFollow)
const F0 = { ay: 0, ar: 0.75, ax: -0.09, ayy: 0.05, az: 0.08 };
const FRONT = {
  ready: P({ ...F0, squash: 0.95, fwd: 0.18 }),
  back: P({ ...F0, squash: 0.89, fwd: 0.24, twist: -0.32, az: 0.17, ayy: 0, oy: 0.05, oz: -0.05 }),
  hit: P({ ...F0, squash: 1, fwd: 0.22, ar: 0.3, az: -0.04 }),
};
const SMASH = {
  back: P({ squash: 0.86, fwd: -0.34, side: 0.2, twist: -1.05, ay: -0.7, ap: 0.35, ayy: 0.16, az: 0.05, ox: 0.08, oy: 0.3, oz: -0.16 }),
  hit: P({ squash: 1.05, fwd: 0.3, twist: 0.15, ay: 0.05, ap: -0.1, oy: 0.05 }),
  follow: P({ squash: 0.94, fwd: 0.55, side: -0.16, twist: 1.0, ay: 0.6, ap: -0.7, ox: -0.05, oy: -0.08, oz: 0.18 }),
};
// 서브: 공을 띄우며 몸을 펴고(반대 손이 공을 올려 보냄) → 웅크리며 뒤로 → 앞으로 짧게
const SERVE = {
  ready: P({ squash: 0.94, fwd: 0.2, ay: -0.15, ap: -0.15, ayy: -0.04, az: 0.04 }),
  toss: P({ squash: 1.05, fwd: -0.08, side: 0.05, twist: -0.25, ay: -0.3, ap: -0.2, ayy: -0.04, az: 0.08, ox: 0.02, oy: 0.36, oz: -0.06 }),
  back: P({ squash: 0.87, fwd: 0.26, side: 0.1, twist: -0.6, ay: -0.45, ap: -0.35, az: 0.1, ox: 0.06, oy: 0.12, oz: -0.1 }),
  hit: P({ squash: 1, fwd: 0.28, twist: 0.05, ap: -0.1, az: -0.08, ox: 0.05, oz: 0.02 }),
  follow: P({ squash: 1.01, fwd: 0.34, side: -0.05, twist: 0.42, ay: 0.3, ap: 0.05, ax: -0.05, ayy: 0.02, az: -0.16, ox: 0.02, oz: 0.12, go: 0.08 }),
};
// 공 종류마다 다른 마무리 (**공에 닿은 뒤부터만** 다름: 뒤로 빼는 동작이 다르면 무엇을 칠지 미리 보여서 난이도가 바뀜)
// dist = 공 쪽으로 미는 거리(m) · time = 미는 시간 · back = 제자리까지 · keep = 미는 시간 중 공 자리에 붙어 있는 비율 · sweep = 스핀 거는 쪽으로 쓰는 거리(m)
const KINDS = {
  tok: { dist: 0.14, time: 0.16, back: 0.48, keep: 0 },
  pang: { dist: 0.44, time: 0.25, back: 0.78, keep: 0.2 },
  spin: { dist: 0.06, time: 0.27, back: 0.7, keep: 0.45, sweep: 0.5 },
  block: { dist: -0.06, time: 0.3, back: 0.62, keep: 0.7 },
  serve: { dist: 0.26, time: 0.2, back: 0.6, keep: 0, sweep: 0.24 },
  smash: { dist: 0.3, time: 0.2, back: 0.6, keep: 0 },
};
// base = 백핸드·포핸드의 끝 자세, sd = 스핀 거는 쪽(보는 쪽 기준 오른쪽 +1)
const finish = {
  tok: (hit, end) => mixPose(hit, end, 0.3),
  pang: (hit, end) => ({ ...end, squash: 1.06, fwd: end.fwd + 0.14, twist: end.twist * 1.7, side: end.side * 1.5, az: end.az - 0.08, go: 0.16, oz: end.oz + 0.1 }),
  spin: (hit, end, sd) => ({ ...mixPose(hit, end, 0.3), squash: 0.95, side: sd * 0.2, twist: -sd * 0.55, ar: -sd * 0.95, ax: hit.ax + sd * 0.3, ayy: 0.08, ox: hit.ox - sd * 0.08 }),
  block: (hit) => ({ ...hit, squash: 0.89, fwd: 0.3, side: 0, twist: 0, go: -0.05 }),
};
// 정면(내 화면에서 본 상대)에서도 한눈에 갈리는 톡·팡! (o.clear = 상대편·관전일 때만: 나와 내 팀원은 채가 올라가면 내 공을 가림, motion.md 6장)
// 앞으로 미는 건 정면에서 안 보이므로 위아래·옆·몸 모양으로 나눔. stay = 끝 자세로 멈춰 있는 때까지
const CLEAR = {
  tok: { dist: 0.08, time: 0.13, back: 0.42, keep: 0 },
  pang: { dist: 0.16, time: 0.1, stay: 0.36, back: 0.8, keep: 0 },
};
// 팡! 끝: 백핸드는 채가 바깥 위로, 포핸드는 반대쪽 이마 옆으로 감겨 올라감 (둘 다 얼굴을 안 가림)
const UP_BACK = P({ squash: 1.09, fwd: 0.02, side: 0.1, twist: -0.62, ay: -0.15, ap: 0.75, ar: -0.35, ax: -0.06, ayy: 0.02, az: -0.1, ox: -0.1, oy: -0.1, oz: 0.12, go: 0.12 });
const UP_FORE = P({ squash: 1.09, fwd: 0.04, side: -0.12, twist: 0.75, ay: 0.3, ap: 0.75, ar: 0.35, ax: -0.14, ayy: 0.02, az: -0.12, ox: -0.06, oy: -0.1, oz: 0.16, go: 0.12 });
const clearEnd = {
  tok: (hit) => ({ ...hit, squash: 0.88, fwd: 0.27, side: 0, twist: hit.twist * 0.5, az: hit.az - 0.05 }),
  pang: (hit, end, sd, fore) => mixPose(UP_BACK, UP_FORE, fore),
};
const ARMS = ['ay', 'ap', 'ar', 'ax', 'ayy', 'az'], BODY = ['side', 'twist', 'squash', 'fwd'];
const T = { wind: 0.45, strike: 0.14, snap: 0.045, near: 0.2 }; // 뒤로 빼기 시작 · 휘두르기 시작(칠 때까지) · 누른 뒤 공에 닿기까지 · 내 채가 공 쪽으로 다가가기 시작
const REACH = 0.75; // 팔을 이보다 더 옮기지는 않음 (m)

const clamp = (v, a) => Math.max(-a, Math.min(a, v));
const cl01 = (v) => Math.max(0, Math.min(1, v));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const mixPose = (a, b, k) => { const o = {}; for (const i in REST) o[i] = a[i] + (b[i] - a[i]) * k; return o; };

function frontFollow(sw) {
  const up = !!sw?.up, pw = up ? 0.6 + 0.7 * (sw.power ?? 0.5) : 0.3, mx = up ? sw.mx : 0, my = up ? sw.my : 0, spin = up && sw.spin;
  return P({ ...F0, squash: 1.03, fwd: 0.16, side: mx * 0.1 * pw, twist: -mx * 0.5 * pw, ay: -mx * 0.25 * pw, ar: spin ? -mx * 0.7 : 0.25,
    ax: F0.ax + mx * (spin ? 0.18 : 0.08) * pw, ayy: F0.ayy + Math.max(0, my) * 0.2 * pw, az: F0.az - (spin ? 0.06 : 0.2) * pw, ap: -0.3 + Math.max(0, my) * 0.35 * pw });
}

// 침(또는 헛스윙)을 알림. t = 공에 닿는 시각, t0 = 공이 출발하는 시각 (방장 시계), p = 닿는 자리(null = 헛스윙), v = 출발 속도, k = 공 종류(KINDS), sd = 스핀 거는 쪽, hs = 스매시를 모으기 시작하는 때
export function startHit(c, { t, t0 = t + HOLD, p = null, v = null, k = 'tok', sd = 0, smash = false, hs = 0 }) { c.hit = { t, t0, p, v, k: smash ? 'smash' : k, sd, smash, hs }; }

const pm = new Matrix4(), v1 = new Vector3(), v2 = new Vector3();
// 매 프레임. o = { now, dt, me, seat(내가 아니지만 내 자리에서 보는 선수: 시안), front(몸 앞 자세), ex(이 선수가 칠 공 또는 null), at·hitPos(봇이 실제로 칠 시각·그때 공 자리), ball(지금 보이는 공), serve(서브하는 중), wait(찬스볼 결과를 기다리는 중), squash(스텝으로 눌린 만큼, steps.js), lunge(뻗기·다이빙 자세, lunge.js), clear(정면에서 갈리는 톡·팡!), serveBall(서브 전 받치는 공), say(채팅 동작, sayMotion.js) }
export function rallyPose(c, o) {
  const { now, dt, ex } = o, rig = c.rig, blade = STYLES[c.paddleModel?.userData.slash]; // blade = 전용 동작이 있는 신화 탁구채 (slash.js)
  const M = (c.mo ||= { cur: { ...REST }, w: 0, fore: c.fore ? 1 : 0, tgt: new Vector3(), at: new Vector3() });
  c.stance = (c.stance || 0) + ((o.front ? 1 : 0) - (c.stance || 0)) * damp(9, dt);
  if (c.stance > 0.99 && o.front) c.stance = 1; else if (c.stance < 0.01 && !o.front) c.stance = 0;
  const st = c.stance, sw = o.me ? c.swipe : null;
  M.fore += ((c.fore ? 1 : 0) - M.fore) * damp(10, dt);
  const side = o.serve || c.hit?.k === 'serve' ? SERVE : SIDE;
  const push = (k) => { const p = mixPose(BACK[k], FORE[k], M.fore); return o.me ? mixPose(p, k === 'follow' ? frontFollow(sw) : FRONT[k], k === 'hit' ? 0.3 : k === 'back' ? 0.9 : 0.7) : p; };
  const pose = (k) => (st <= 0 ? side[k] : mixPose(side[k], push(k), st));
  const m = c.group.rotation.y ? -1 : 1; // 이 선수가 보는 쪽 (0번 편은 -z를 봄)
  let h = c.hit;
  if (h && now > h.t0 + (blade ? blade.kinds[h.k] : o.clear && !o.me && CLEAR[h.k] || KINDS[h.k]).back) h = c.hit = null;
  const kind = h?.k || 'tok', clr = o.clear && !o.me ? CLEAR[kind] : null, H = blade ? blade.kinds[kind] : clr || KINDS[kind], end = clr ? clearEnd[kind] : finish[kind], stay = H.stay || H.time;
  const remain = ex && !ex.whiffed ? (o.at ?? ex.t) - now : 9;
  let want = pose('ready'), rate = h ? 2 + 9 * cl01((now - h.t0 - stay) / 0.22) : 10, // 친 뒤엔 천천히 출발해 제자리로
    w = 0, wRate = 18, tgt = null, shake = 0, path = 1, wo = 1, mode = 'ready', su = 0; // path = 뺀 자리 → 공까지 채가 간 비율, wo = 채 면이 공 쪽을 보는 정도

  if (h && now < h.t0) {
    if (h.smash) { // 💥 크게 젖혀 모으다가(떨림) 마지막 15%에 휘둘러 출발 순간 닿음
      const a = h.hs || h.t, T = Math.max(0.01, h.t0 - a), u = cl01((now - a) / T), cut = Math.max(0.85, 1 - 0.16 / T); // 긴 컷신 뒤에도 마지막 0.16초에 휘두름
      if (u < cut) { mode = 'up'; want = SMASH.back; rate = 9; shake = u * 0.035; } else { want = SMASH.hit; rate = 26; w = ((u - cut) / (1 - cut)) ** 2; wRate = 200; tgt = h.p; }
    } else { want = pose('hit'); rate = 45; if (h.p) { w = 1; wRate = 3 / T.snap; tgt = h.p; } }
  } else if (h && now < h.t0 + stay) { // 공이 떠난 쪽으로 밀어 주며 끝까지
    want = h.smash ? (blade?.kick ? { ...SMASH.follow, ...blade.kick } : SMASH.follow) : end ? end(pose('hit'), pose('follow'), h.sd, M.fore) : pose('follow'); rate = h.k === 'pang' ? 26 : 20;
    if (h.p) { tgt = h.p; const x = cl01(((now - h.t0) / H.time - H.keep) / (1 - H.keep)); w = 1 - x * x * (3 - 2 * x); wRate = 200; }
  } else if (h && h.smash && now < h.t0 + 0.3) { want = SMASH.follow; rate = 24; }
  else if (o.wait) { mode = 'up'; want = SMASH.back; rate = 9; shake = 0.03; }
  else if (o.serve && ex && remain >= T.wind) { want = SERVE.toss; rate = 14; }
  else if (ex && remain < T.wind && remain > -0.3) {
    if (!o.me && remain < T.strike) { // 상대: 칠 때를 아니까 그 순간에 맞춰 휘두름 — 점점 빨라져 **닿는 순간이 가장 빠르게**(먼저 가서 공을 기다리면 어색함). 소식이 조금 늦으면 공을 따라감
      const u = cl01(1 - remain / T.strike);
      if (M.ex !== ex) { M.ex = ex; M.s0 = { ...M.cur }; M.p0 = M.at.clone(); }
      path = u ** 1.8; wo = u * u; mode = 'strike'; su = u;
      want = mixPose(M.s0, pose('hit'), u * u); rate = 200; w = cl01((remain + 0.25) / 0.1); wRate = 1e4;
      tgt = remain > 0 || !o.ball ? o.hitPos || ex.pos : o.ball;
    } else {
      want = pose('back'); rate = 13; mode = 'wind';
      if (o.me && remain < T.near) { tgt = ex.pos; w = 0.5 * cl01((T.near - remain) / T.near); wRate = 30; } // 나: 언제 누를지 모르니 채를 공 쪽으로 반쯤 가져가 기다림 (눌렀을 때 확 튀지 않게)
    }
  }

  const k = damp(rate, dt), cur = M.cur;
  for (const i in REST) cur[i] += (want[i] - cur[i]) * k;
  let q = o.lunge ? mixPose(cur, o.lunge.p, o.lunge.k) : cur; // 몸을 날리는 중이면 그 자세를 덮어씀 (채가 공에 닿는 건 그대로)
  // 몸을 날린 채로도 톡·팡!이 갈리게(공이 떠난 뒤부터). 뻗기 = 팔은 톡·팡!의 끝 자세로, 몸은 절반만 · 다이빙 = 톡은 뻗은 팔 그대로, 팡!은 누운 몸에서 위쪽으로 휘두름
  if (o.lunge && clr && h) {
    const a = now - h.t0, u = cl01(a / 0.08), up = kind === 'pang' ? o.lunge.k : 0;
    if (o.lunge.kind === 'dive') { const e = u * u * (3 - 2 * u) * (1 - cl01((a - 0.3) / 0.25)) * up; q.ax -= o.lunge.d * 0.4 * e; q.ayy += 0.06 * e; }
    else {
      for (const i of ARMS) q[i] += (cur[i] - q[i]) * u;
      for (const i of BODY) q[i] += (cur[i] - q[i]) * u * 0.5;
      q.ayy += 0.08 * u * up; q.ax -= 0.12 * u * up * M.fore; // 기운 머리·모자에 안 가리게 조금 더 위·바깥
    }
  }
  const say = o.say; // 💬 채팅 동작 (sayMotion.js) — 점수 사이에만
  if (say) {
    q = mixPose(q, say.p, say.k);
    if (o.serveBall) { q.ayy += Math.max(0, say.p.oy - say.p.ayy) * 0.7 * say.k; q.ax += say.p.ox * say.k; } // 서브할 사람은 반대 손에 공을 들고 있음 → 채 든 손을 대신 듦
  }
  M.w += (w - M.w) * damp(wRate, dt);
  rig.set({ fwd: q.fwd, side: q.side, twist: q.twist, squash: q.squash + (o.squash || 0), gaze: say ? 1 + (say.p.gaze - 1) * say.k : 1 });
  rig.update();

  // 채가 공을 만나는 자리·방향
  let ay = q.ay + (shake ? Math.sin(now * 43) * shake : 0), ap = q.ap, ar = q.ar;
  if (tgt) {
    M.tgt.set(tgt[0], tgt[1], tgt[2] + 0.03 * m); // 공 바로 뒤
    if (h?.p && tgt === h.p) {
      const slide = cl01((now - h.t) / Math.max(0.02, h.t0 - h.t)); // 공이 채에 머무는 동안 민 쪽으로 살짝 쓸기
      if (sw?.up && !h.smash) { M.tgt.x += sw.mx * m * 0.035 * slide; M.tgt.y += Math.max(0, sw.my) * 0.02 * slide; }
      if (h.v && now > h.t0) { const e = 1 - Math.exp(-(now - h.t0) * 14), push = h.k === 'block' ? H.dist * e : H.dist * (1 - Math.exp(-Math.hypot(...h.v) * (now - h.t0) * 2.4)), n = Math.hypot(...h.v) || 1; M.tgt.x += (h.v[0] / n) * push; M.tgt.y += (h.v[1] / n) * push * 0.7; M.tgt.z += (h.v[2] / n) * push; if (h.sd && H.sweep) { M.tgt.x += h.sd * m * H.sweep * e; M.tgt.y += 0.07 * e; } }
    }
    if (path < 1) { v1.copy(M.p0); v1.x += c.group.position.x; v1.z += c.group.position.z; M.tgt.lerpVectors(v1, M.tgt, path); }
    M.yaw = h?.v ? clamp(Math.atan2(-h.v[0] * m, Math.max(0.5, -h.v[2] * m)), 0.55) : 0;
  }
  const W = M.w, O = W * wo;
  if (W > 0.003 && !blade) {
    ay += ((M.yaw || 0) - q.twist - ay) * O; ap += (-0.12 + q.fwd - ap) * O;
  }
  c.body.position.z = -q.go; // 팡!은 한 발 내딛듯 앞으로, 블록은 살짝 밀림
  const r = c.arm.rotation; r.order = 'YXZ'; r.set(ap, ay, ar);
  const pos = c.arm.position.set(ARM.x + q.ax, ARM.y + q.ayy, ARM.z + q.az);
  if (blade) slashArm(c, M, { me: o.me || o.seat, now, dt, h, f: (h ? (h.f ??= c.fore ? 1 : -1) : c.fore ? 1 : -1), mode, u: su, rate, q, old: Math.max(say?.k || 0, o.lunge?.kind === 'dive' ? o.lunge.k : 0), oldH: o.lunge?.k || 0 });
  c.body.updateMatrix(); c.group.updateMatrix(); c.chest.updateMatrix();
  pm.copy(c.group.matrix).multiply(c.body.matrix).multiply(c.chest.matrix).invert(); // 경기장 자리 → 가슴 기준
  if (W > 0.003) {
    v1.copy(BLADE).applyEuler(r).add(pos);
    v2.copy(M.tgt).applyMatrix4(pm).sub(v1);
    if (v2.length() > REACH) v2.setLength(REACH);
    pos.addScaledVector(v2, W);
  }
  // 지금 채 가운데 자리(선수 기준)를 기억: 다음 휘두르기의 출발점
  M.at.copy(BLADE).applyEuler(r).add(pos).applyMatrix4(pm.invert()).sub(v1.set(c.group.position.x, 0, c.group.position.z)); pm.invert();
  // 반대 손: 서브 전엔 공 바로 아래, 평소엔 몸과 같이
  const hd = c.hands;
  if (hd && !hd.holding && !hd.busy) {
    if (o.serveBall) v1.set(o.serveBall[0], o.serveBall[1] - 0.065, o.serveBall[2]).applyMatrix4(pm);
    else if (blade && M.off != null) v1.set(...M.off).applyEuler(r).add(pos); // 두 손으로 쥐기·칼등 받치기
    else v1.set(hd.rest.x + q.ox, hd.rest.y + q.oy + Math.sin(now * 2.2) * 0.008, hd.rest.z + q.oz);
    hd.off.position.lerp(v1, damp(o.serveBall ? 12 : 16, dt));
  }
}

// 뼈대를 원래 모습으로 (경기 소개·승리 포즈·컷신처럼 다른 연출이 몸을 움직일 때)
export function restPose(c) {
  c.mo = null; c.say = null; c.hit = null; c.stance = 0; c.steps = null; c.lunge = null;
  if (c.rig) { c.rig.set({ fwd: 0, side: 0, twist: 0, squash: 1, gaze: 0 }); c.rig.update(); }
  c.arm.position.set(ARM.x, ARM.y, ARM.z); c.arm.rotation.z = 0;
  c.body.rotation.set(0, 0, 0); c.body.position.z = 0;
  if (c.hands && !c.hands.holding) c.hands.off.position.copy(c.hands.rest);
}

// 부드럽게 따라가기 (빠르기를 기억해서 갑자기 출발·멈춤이 없음). s = { v } · 돌려줌: 새 자리
export function glide(s, x, to, time, dt) {
  if (dt <= 0) return x;
  const w = 2 / time, e = Math.exp(-w * dt), d = x - to, tmp = (s.v + w * d) * dt;
  s.v = (s.v - w * tmp) * e;
  return to + (d + tmp) * e;
}
