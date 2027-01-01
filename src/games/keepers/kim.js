// 🍞 일하는 김제빵 — 탁구대 끝을 조리대 삼아 빵 만들기 한 바퀴 60초 (docs/dev/shopkeepers.md 2장)
//  root 기준: 발밑 (0,0,0), 앞(탁구대 쪽) = -z, 탁구대 끝 = z EDGE, 윗면 = y TOP. 광장에서는 PLAZA.kim.chef(선수 자리에서 STEP_IN만큼 탁구대 쪽, arena-plaza.js)
import * as THREE from 'three';
import { CYCLE, PI, abs, add3, ball, box, bump, clamp, clockAt, cyl, ease, floor, hypot, makeBench, makeGlance, makePuff, max, min, mix, mix3, runSteps, seg, sin, cos, track } from './kit.js';

export const STEP_IN = 0.35, EDGE = -0.4, TOP = 0.762;
const BD = TOP + 0.03, C = [0, BD, -0.68]; // 도마 윗면 · 가운데
const TIN = [0.44, TOP, -0.56], BOWL = [0.5, TOP, -0.9], TRAY = [-0.5, TOP + 0.005, -0.7];
const REST = [[-0.25, 0.9, -0.42], [0.25, 0.9, -0.42]];
const SLOT = [[-0.075, -0.1], [0.075, -0.1], [-0.075, 0.1], [0.075, 0.1]]; // 쟁반 위 빵 네 자리
const PUSH = 1.5, ROLL = 1.6, SHAPE = 3.4; // 한 번 치대기 · 밀대 왕복 · 빵 하나 빚기 (초)
export const KIM_STEPS = [[9, '밀가루 뿌리기'], [16, '반죽 치대기'], [11, '밀대로 밀기'], [14, '모양 빚기'], [10, '쟁반에 올리고 손 털기']];

export function makeKim(char) {
  const B = makeBench(char, { rest: REST });
  const { props } = B, M4 = new THREE.Object3D();
  // 안 움직이는 것 한 덩어리: 나무 도마 · 밀가루 통 · 반죽 그릇 · 내려놓은 프라이팬
  const PAN = [[cyl(0.115, 0.1, 0.026, 28), '#33363d', [0.28, 0, 0]], [cyl(0.1, 0.1, 0.004, 28), '#4a4e57', [0.28, 0.014, 0]], [box(0.2, 0.016, 0.03), '#2a2c32', [0.08, 0.012, 0]]], GRIP = [-0.68, TOP + 0.014, -1.12]; // 손잡이 쥐는 곳이 원점
  const still = [
    [box(0.62, 0.03, 0.46), '#c9935a', [C[0], TOP + 0.015, C[2]]], [box(0.62, 0.031, 0.03), '#a8743f', [0, TOP + 0.015, C[2] - 0.215]], [box(0.62, 0.031, 0.03), '#a8743f', [0, TOP + 0.015, C[2] + 0.215]],
    [cyl(0.24, 0.24, 0.002, 28), '#f0e3cd', [0.01, BD + 0.001, C[2]], [0, 0, 0], [1, 1, 0.82]], // 도마에 묻은 밀가루
    [cyl(0.085, 0.075, 0.12), '#d8343c', add3(TIN, 0, 0.06, 0)], [cyl(0.088, 0.088, 0.018), '#f6efe2', add3(TIN, 0, 0.118, 0)], [cyl(0.074, 0.074, 0.01), '#ffffff', add3(TIN, 0, 0.125, 0)],
    [cyl(0.15, 0.085, 0.11, 28), '#8fb7d6', add3(BOWL, 0, 0.055, 0)], [cyl(0.155, 0.155, 0.014, 28), '#f3f7fa', add3(BOWL, 0, 0.112, 0)], [cyl(0.137, 0.137, 0.008, 28), '#6f97b8', add3(BOWL, 0, 0.117, 0)],
  ], withPan = () => PAN.map(([g, c, p]) => [g.clone(), c, add3(GRIP, ...p)]);
  const bench = B.prop([...still.map(([g, ...o]) => [g.clone(), ...o]), ...withPan()]); // 평소엔 프라이팬까지 한 덩어리(그리기 1번)
  let bare = null, pan = null, duelKey = ''; // 🎬 프라이팬을 집는 동안만: 프라이팬 없는 덩어리 + 따로 움직이는 프라이팬
  const loose = (on) => { if (on && !pan) { bare = B.prop(still); pan = B.prop(PAN, B.root); } if (pan) { bare.visible = pan.visible = on; } bench.visible = !on; };
  const dough = B.prop([[ball(1, 28, 18), '#f4e1ba'], [ball(0.34, 12, 8), '#fbf0d6', [0.3, 0.72, 0.3], [0, 0, 0], [1.3, 0.62, 1]]]);
  const pin = B.prop([[cyl(0.032, 0.032, 0.34, 18), '#dca866', [0, 0, 0], [0, 0, PI / 2]], [cyl(0.014, 0.018, 0.09, 12), '#a8743f', [0.21, 0, 0], [0, 0, PI / 2]], [cyl(0.018, 0.014, 0.09, 12), '#a8743f', [-0.21, 0, 0], [0, 0, PI / 2]]]);
  const tray = B.prop([[box(0.34, 0.01, 0.44), '#8d949e', [0, 0.005, 0]], ...[[0.34, 0.012, 0, 0.215], [0.34, 0.012, 0, -0.215]].map(([w, d, x, z]) => [box(w, 0.026, d), '#a9b0ba', [x, 0.013, z]]), ...[-0.165, 0.165].map((x) => [box(0.012, 0.026, 0.44), '#a9b0ba', [x, 0.013, 0]])]);
  const bun = []; for (let i = -3; i <= 3; i++) { const a = i * 0.36; bun.push([ball(0.05 - abs(i) * 0.0085, 14, 10), i % 2 ? '#e9c88e' : '#f3d8a4', [sin(a) * 0.1, 0.034, cos(a) * 0.1 - 0.09], [0, 0, 0], [1, 0.9, 1.1]]); } // 초승달 크루아상
  const buns = B.many(bun, 4), puff = makePuff(30, { color: '#fffaf0', size: 0.11 }); props.add(puff.m);
  const glance = makeGlance(); let show = 1, talk = 0, faced = false, last = '', busy = 0, lag = 0, sec0 = null, calm = true;

  const S = {};
  const F = [
    // ① 밀가루 두 번 뿌리고, 그릇에서 반죽을 꺼내 철퍽
    (u, len, P) => {
      P.L = add3(C, -0.24, 0.06, 0.1); P.R = [...REST[1]]; P.fwd = 0.16; P.pitch = -0.28;
      for (const a of [0.3, 2.9]) { const v = u - a; if (v > 0 && v < 2.6) {
        P.R = track(v, [[0, REST[1]], [0.45, add3(TIN, 0, 0.24, 0)], [0.7, add3(TIN, 0, 0.13, 0)], [0.95, add3(TIN, 0, 0.25, 0)], [1.35, add3(C, 0.12, 0.3, 0.02)], [2.15, add3(C, -0.12, 0.3, -0.02)], [2.6, REST[1]]]);
        if (v > 1.3 && v < 2.2) { P.R[0] += sin(v * 26) * 0.018; P.R[1] += sin(v * 33) * 0.012; } P.twist = -0.3 * bump(v, 0.1, 1.2); P.yaw = -0.35 * bump(v, 0.1, 1.2);
        for (const [q, x] of [[1.4, 0.1], [1.8, -0.04]]) if (v > q && v < q + 0.9) S.puff = [add3(C, x, 0.24, 0), v - q, 0.75];
        if (v > 1.35) P.snd = ['flour', a];
      } }
      const v = u - 5.6, D = add3(BOWL, 0, 0.11, 0); S.d = null;
      if (v > 0) { const c = track(v, [[0, D], [0.7, D], [1.3, add3(BOWL, -0.08, 0.36, 0.05)], [1.75, add3(C, 0, 0.36, 0)], [1.95, add3(C, 0, 0.07, 0)], [3.4, add3(C, 0, 0.07, 0)]]), e = seg(v, 0, 0.6) * (1 - seg(v, 2.2, 2.9));
        S.d = { p: c, s: [0.115, 0.085, 0.115] }; if (v > 1.9) { const w = bump(v, 1.9, 2.35); S.d.s = [0.115 + w * 0.035, 0.085 - w * 0.035, 0.115 + w * 0.035]; S.puff = [add3(C, 0, 0.03, 0), v - 1.93, 1.5]; }
        P.L = mix3(P.L, add3(c, -0.12, 0.02, 0.02), e); P.R = mix3(P.R, add3(c, 0.12, 0.02, 0.02), e); P.twist = -0.45 * bump(v, 0, 1.7); P.yaw = -0.3 * bump(v, 0, 1.5); P.fwd += 0.14 * bump(v, 1.6, 2.6); if (v > 1.93) P.snd = ['slam', 1]; }
    },
    // ② 치대기: 밀고(온몸으로) 접어 오고, 네 번마다 반 바퀴 돌림 → 중간에 한 번 들어서 철퍽 (장난: 공중에 휙 돌려 받기)
    (u, len, P, joke) => {
      const A = 6, Z = joke ? 11.4 : 8.6, slam = u > A && u < Z, w = u < A ? u : u - Z, n = floor(w / PUSH), v = (w / PUSH - n + 1) % 1;
      if (!slam) {
        const go = v < 0.45 ? ease(v / 0.45) : 1 - ease((v - 0.45) / 0.55), q = n * 1.2 + ease((v - 0.55) / 0.4) * 1.2;
        S.d = { p: add3(C, 0, 0.07 - go * 0.018, -go * 0.05), s: [0.115 + go * 0.012, 0.085 - go * 0.032, 0.115 + go * 0.062], r: q };
        P.L = add3(C, -0.055, 0.135 - go * 0.05, 0.1 - go * 0.17); P.R = add3(C, 0.055, 0.135 - go * 0.05, 0.1 - go * 0.17); P.fwd = 0.14 + go * 0.3; P.squash = 1 - go * 0.045; P.pitch = -0.25; P.side = sin(n * 2.1) * 0.03;
        if (v > 0.12) P.snd = ['knead', (u < A ? 0 : 100) + n];
      } else if (!joke) { // 들어서 내려치기 두 번
        const x = (u - A) / 1.3, v2 = x % 1, h = v2 < 0.62 ? ease(v2 / 0.62) : 1 - clamp((v2 - 0.62) / 0.1) ** 2, hit = v2 > 0.72 ? bump(v2, 0.72, 1) : 0, c = add3(C, 0, 0.07 + h * 0.34, h * 0.06);
        S.d = { p: c, s: [0.115 + hit * 0.04, 0.085 - hit * 0.035 + h * 0.02, 0.115 + hit * 0.04], r: 1 }; P.L = add3(c, -0.12, 0.015, 0.02); P.R = add3(c, 0.12, 0.015, 0.02); P.fwd = 0.1 + (1 - h) * 0.2; P.pitch = -0.2 + h * 0.12;
        if (v2 > 0.72) { S.puff = [add3(C, 0, 0.03, 0), (v2 - 0.72) * 1.3, 1.3]; P.snd = ['slam', floor(x)]; }
      } else { // 장난: 피자처럼 펴서 높이 던져 빙글빙글 → 고개 들어 보다가 → 두 손으로 받기
        const v2 = u - A, up = clamp((v2 - 1.1) / 2.5), air = v2 > 1.1 && v2 < 3.6, h = air ? 4 * up * (1 - up) : 0, flat = seg(v2, 0.1, 1) * (1 - seg(v2, 4.3, 5.1)), y = 0.07 + seg(v2, 0.3, 0.9) * 0.3 * (1 - seg(v2, 4.1, 4.7));
        const c = add3(C, 0, y + h * 0.78, 0.06); S.d = { p: c, s: [mix(0.115, 0.19, flat), mix(0.085, 0.026, flat), mix(0.115, 0.19, flat)], r: v2 * (air ? 9 : 1.5), tilt: air ? sin(v2 * 5) * 0.28 : 0 };
        const open = bump(v2, 1.05, 3.65), hy = BD + y + 0.02 + bump(v2, 0.9, 1.5) * 0.24; P.L = [-0.15 - open * 0.1, hy, C[2] + 0.1]; P.R = [0.15 + open * 0.1, hy, C[2] + 0.1];
        P.fwd = 0.12 - open * 0.3; P.pitch = -0.2 + open * 0.5; P.squash = 1 - 0.07 * bump(v2, 0.6, 1.15) - 0.07 * bump(v2, 3.5, 4); if (v2 > 1.1) P.snd = v2 > 4.6 ? ['slam', 9] : v2 > 3.6 ? ['knead', 999] : ['flour', 9];
        if (v2 > 4.6) S.puff = [add3(C, 0, 0.03, 0), v2 - 4.6, 1.4];
      }
      if (slam) { const k = seg(u, A, A + 0.22) * (1 - seg(u, Z - 0.22, Z)); P.L = mix3(add3(C, -0.055, 0.135, 0.1), P.L, k); P.R = mix3(add3(C, 0.055, 0.135, 0.1), P.R, k); } // 치대던 손에서 부드럽게 이어짐
    },
    // ③ 밀대: 앞뒤로 밀수록 반죽이 넓어짐
    (u, len, P) => {
      const w = clamp((u - 1.1) / (len - 2.4)), on = S.lift = seg(u, 0.3, 1) * (1 - seg(u, len - 1.1, len - 0.4)), a = (u - 1.1) / ROLL, z = on * sin(a * PI * 2) * 0.15;
      S.d = { p: add3(C, 0, mix(0.07, 0.022, w), 0), s: [mix(0.115, 0.215, w), mix(0.085, 0.02, w), mix(0.115, 0.175, w)], r: floor(max(0, a) / 2) * 0.5 * (1 - w) };
      const h = max(mix(0.19, 0.075, w) * 0.72 + 0.0, 0.07); S.pin = mix3(PIN, add3(C, 0, h, z), on); S.spin = z * 20; const g = mix3([0, 0, 0], [0, 0.005, 0.01], on);
      P.L = add3(S.pin, -0.2, 0.02 + g[1], g[2]); P.R = add3(S.pin, 0.2, 0.02 + g[1], g[2]); P.fwd = 0.2 - z * 1.1; P.pitch = -0.28; P.squash = 1 - on * 0.02; if (on > 0.9) P.snd = ['roll', floor(a * 2)];
    },
    // ④ 모양 빚기: 한 덩이 떼어 두 손으로 동글동글 → 쟁반에. 네 번
    (u, len, P) => {
      const n = min(3, floor(u / SHAPE)), v = u - n * SHAPE, left = 1 - (n + seg(v, 0.35, 0.8)) / 4, c = add3(C, 0, 0.022, 0); S.made = n + (v > 2.7 ? 1 : 0);
      S.d = left > 0.02 ? { p: c, s: [0.215 * Math.sqrt(left), 0.02, 0.175 * Math.sqrt(left)], r: 0 } : null;
      const q = SLOT[n], to = add3(TRAY, q[0], 0.07, q[1]), at = add3(C, 0.02, 0.19, 0.12), o = v * 9, rub = seg(v, 0.9, 1.1) * (1 - seg(v, 2.0, 2.2));
      const m = track(v, [[0, add3(C, 0.04, 0.12, 0.1)], [0.4, add3(C, 0.05, 0.05, 0)], [0.9, at], [2.1, at], [2.65, to], [2.8, add3(to, 0, 0.05, 0)], [SHAPE, add3(C, 0.04, 0.12, 0.1)]]);
      S.bit = v > 0.45 && v < 2.7 ? { p: add3(m, 0, 0.0, 0), k: seg(v, 0.45, 0.8), c: seg(v, 1.4, 2.1), r: o * rub } : null;
      P.L = add3(m, -0.055 + cos(o) * 0.022 * rub, 0.012 + rub * 0.03, sin(o) * 0.025 * rub); P.R = add3(m, 0.055 - cos(o) * 0.022 * rub, 0.012 - rub * 0.02, -sin(o) * 0.025 * rub);
      const t = bump(v, 2.0, 3.3); P.twist = t * 0.4; P.yaw = t * 0.25; P.fwd = 0.14 + t * 0.1; P.pitch = -0.3; P.side = sin(o * 0.5) * 0.03 * rub; if (v > 2.68) P.snd = ['knead', 200 + n];
    },
    // ⑤ 쟁반을 탁구대 밑 오븐 자리로 밀어 넣고 새 쟁반 → 손 털기
    (u, len, P) => {
      S.made = u < 2.4 ? 4 : 0; const low = [-0.1, 0.34, -0.3], via = [-0.34, TOP + 0.16, -0.46]; S.tray = track(u, [[0.5, TRAY], [1.1, via], [1.55, [-0.14, TOP + 0.02, -0.27]], [2.1, low], [2.9, low], [3.4, [-0.14, TOP + 0.02, -0.27]], [3.9, via], [4.5, TRAY]]);
      const e = seg(u, 0, 0.5) * (1 - seg(u, 4.5, 5)), s = bump(u, 1.2, 3.8); P.L = mix3(REST[0], add3(S.tray, -0.18, 0.03, 0.1), e); P.R = mix3(REST[1], add3(S.tray, 0.18, 0.03, 0.1), e);
      P.squash = 1 - s * 0.24; P.fwd = 0.1 + s * 0.35; P.twist = 0.35 * (bump(u, 0, 1.5) + bump(u, 3.3, 4.9)); P.pitch = -0.25;
      const v = u - 5.1; if (v > 0) { const n = floor(v / 0.55), q = (v / 0.55) % 1, on = v < 2.75, k = on ? abs(sin(q * PI)) : 0, y = 0.98; P.fwd = 0.02; P.pitch = -0.18 + seg(v, 2.8, 3.3) * 0.25; P.side = on ? (n % 2 ? 1 : -1) * 0.03 : 0; // 짝짝 → 흐뭇하게 끄덕
        const done = seg(v, 2.75, 3.1), a = [-0.04 - k * 0.12, y + (n % 2) * 0.03, -0.42], b = [0.04 + k * 0.12, y - (n % 2) * 0.03, -0.42]; const on0 = seg(v, 0, 0.25); P.L = mix3(mix3(REST[0], a, on0), [-0.24, 0.8, -0.2], done); P.R = mix3(mix3(REST[1], b, on0), [0.24, 0.8, -0.2], done);
        if (on && n > 0) S.puff = [[0, y, -0.42], q * 0.55, 0.8]; if (on) P.snd = ['clap', n]; if (v > 3) P.pitch += sin((v - 3) * 7) * 0.1 * (1 - seg(v, 4, 4.6)); }
    },
  ];
  const PIN = [0.02, TOP + 0.034, -1.0], steps = KIM_STEPS.map(([l, n], i) => [l, n, (u, len, P) => F[i](u, len, P, S.joke)]);
  buns.count = 4;

  function draw(P) {
    dough.visible = !!S.d; if (S.d) { dough.position.set(...S.d.p); dough.scale.set(...S.d.s); dough.rotation.set(S.d.tilt || 0, S.d.r || 0, 0); }
    pin.position.set(...(S.pin || PIN)); pin.rotation.x = S.spin || 0; const T = S.tray || TRAY; tray.position.set(...T);
    for (let i = 0; i < 4; i++) { M4.rotation.set(0, 0, 0); M4.scale.setScalar(i < S.made ? 0.84 : 0); M4.position.set(T[0] + SLOT[i][0], T[1] + 0.01, T[2] + SLOT[i][1]); if (S.bit && i === S.made) { M4.position.set(...S.bit.p); M4.scale.set(S.bit.k * mix(0.55, 0.84, S.bit.c), S.bit.k * mix(1.1, 0.84, S.bit.c), S.bit.k * mix(0.7, 0.84, S.bit.c)); M4.rotation.y = S.bit.r; } M4.updateMatrix(); buns.setMatrixAt(i, M4.matrix); }
    buns.instanceMatrix.needsUpdate = true; buns.visible = S.made > 0 || !!S.bit;
    if (S.puff && !S.lite) puff.at(...S.puff); else puff.m.visible = false;
  }
  /* 🎬 챌린지 시작·끝 (games/kimch/cutPlaza.js): 반죽을 톡톡 정리 → 왼손으로 프라이팬을 집음 → 휙 던져 오른손으로 받음. u = 0~1, 끝(put)은 거꾸로 */
  const CATCH = 0.86, hand = [0.34, 0.84, -0.12], v3 = new THREE.Vector3();
  function grabPan(P, u, snd) {
    const w = seg(u, 0, 0.1), pat = abs(sin(seg(u, 0.1, 0.34) * PI * 2)) * 0.05, d = add3(C, 0, 0.11 + pat, 0.05), lift = [-0.2, 1.02, -0.62];
    P.L = mix3(P.L, track(u, [[0.1, add3(d, -0.08, 0, 0)], [0.32, add3(d, -0.08, 0, 0)], [0.48, GRIP], [0.52, GRIP], [0.7, lift], [0.76, add3(lift, 0.06, 0.14, 0)], [1, [-0.26, 0.8, -0.2]]]), w);
    P.R = mix3(P.R, track(u, [[0.1, add3(d, 0.08, 0, 0)], [0.34, add3(d, 0.08, 0, 0)], [0.6, [0.3, 0.9, -0.35]], [0.74, add3(hand, 0, 0.16, -0.08)], [CATCH, hand], [1, hand]]), w);
    P.fwd = 0.26 * bump(u, 0.04, 0.4) + 0.42 * bump(u, 0.34, 0.66) - 0.1 * bump(u, 0.66, 0.9); P.twist = 0.3 * bump(u, 0.34, 0.66) - 0.25 * bump(u, 0.7, 1); P.squash = 1 - 0.05 * bump(u, 0.1, 0.36); P.pitch = -0.1;
    const f = clamp((u - 0.72) / (CATCH - 0.72)), at = u < 0.52 ? GRIP : u < 0.72 ? track(u, [[0.52, GRIP], [0.7, lift], [0.72, add3(lift, 0.03, 0.07, 0)]]) : mix3(add3(lift, 0.03, 0.07, 0), hand, f);
    pan.position.set(at[0], at[1] + sin(f * PI) * 0.2, at[2] - sin(f * PI) * 0.12); pan.rotation.set(0, seg(u, 0.54, 0.7) * 0.5, f * PI * 2 + seg(u, 0.54, 0.7) * 0.35);
    const k = u < 0.14 ? '' : u < 0.48 ? 'knead' : u < 0.72 ? 'clank' : 'toss'; if (k && k !== duelKey) snd?.(k); duelKey = k;
  }
  return {
    ...B, steps: KIM_STEPS,
    // sec = 시각(초) · o = { me 내 머리 자리(세계)|null, talk 말 거는 중, match 도전 중, lite 가볍게, snd(종류), duel 챌린지 연출 { kind: take 집기 · pan 들고 나를 봄 · put 내려놓기, t0, sec, mood: bow 진 인사 · proud 으쓱 } }
    tick(sec, now, dt, o = {}) {
      const D = o.duel, q0 = D ? clamp((now - D.t0) / D.sec) : 0, u = o.match || !D ? 0 : D.kind === 'pan' ? 1 : D.kind === 'put' ? 1 - q0 : q0, duel = u > 0; if (duel) o.talk = true; // 집는 동안은 하던 일을 멈춤
      // 말을 걸면 하던 일을 그 자리에서 멈춤(반죽·빵을 들고 있으면 얼른 내려놓고 나서). 끝나면 조금 빠르게 일해서 다시 모두와 같은 시각으로
      const d = sec0 == null ? 0 : sec - sec0; sec0 = sec; if (d < 0 || d > 0.5) lag = 0; else if (o.talk) lag += calm ? d : -d; else lag -= Math.sign(lag) * min(abs(lag), d * 0.25);
      if (lag > CYCLE / 2) lag -= CYCLE; else if (lag < -CYCLE / 2) lag += CYCLE;
      const { t, joke } = clockAt(sec - lag), stop = o.talk && calm; Object.assign(S, { lift: 0, d: null, pin: null, spin: 0, made: 0, bit: null, tray: null, puff: null, joke: o.joke ?? joke, lite: o.lite });
      const k0 = show; show = duel ? (u >= CATCH ? 0 : 1 - seg(u, 0.52, CATCH) * 0.999) : clamp(show + (o.match ? -dt : dt) / 0.45); loose(duel && u < CATCH); busy = show; // 도전 중: 반죽을 치우고 프라이팬
      B.props.visible = show > 0.01; B.props.position.y = -(1 - ease(show)) * 0.32; B.props.scale.setScalar(mix(0.85, 1, ease(show)));
      if (show <= 0) { if (k0 > 0) { B.hold(false); B.rig.set({ fwd: 0, side: 0, twist: 0, squash: 1, gaze: 0 }); B.rig.update(); B.rig.neck.rotation.set(0, 0, 0); char.group.position.set(0, 0, 0); if (duel && D.kind === 'take') o.snd?.('catch'); }
        if (!D && !faced) return null; faced = !!D;
        const look = glance(now, dt, B.root, o.me, !!D), a = D && !D.kind.startsWith('t') ? now - D.t0 : 0, m = D?.mood, bow = m === 'bow' ? bump(a, 0.25, 1.5) : 0; // 프라이팬을 든 채 나를 봄
        B.rig.neck.rotation.order = 'YXZ'; B.rig.neck.rotation.set(look.pitch * look.k - bow * 0.15, look.yaw * look.k, 0); B.rig.set({ fwd: bow * 0.5 - (m === 'proud' ? bump(a, 0.2, 1.3) * 0.16 : 0), side: 0, twist: 0, squash: 1, gaze: 0 }); B.rig.update(); return null; }
      B.hold(true);
      const P = runSteps(steps, t, { z: 0 }, REST), look = glance(now, dt, B.root, o.me, o.talk); draw(P);
      calm = (stop || !S.puff) && !S.bit && (S.lift === 0 || S.lift === 1) && (!S.d || S.d.p[1] < BD + 0.09) && (!S.tray || hypot(S.tray[0] - TRAY[0], S.tray[1] - TRAY[1]) < 0.01);
      talk += ((stop ? 1 : 0) - talk) * (1 - Math.exp(-dt * 8)); // 말 걸기: 손을 모으고 밀가루를 툭툭 털며 나를 봄
      if (talk > 0.01) { const q = abs(sin(now * 5)) * (1 - seg(now - (B.talkAt ??= now), 1.4, 2)), y = 0.9; P.L = mix3(P.L, [-0.07 - q * 0.07, y, -0.34], talk); P.R = mix3(P.R, [0.07 + q * 0.07, y, -0.34], talk); for (const f of ['fwd', 'side', 'twist', 'pitch']) P[f] *= 1 - talk; P.squash = mix(P.squash, 1, talk); } else B.talkAt = null;
      if (duel) { grabPan(P, u, o.snd); look.k *= 1 - bump(u, 0.02, 0.6); }
      P.up = sin(now * 2.6) * 0.006; B.pose(P, look); char.tickOutfit(now, dt);
      const key = P.snd && !o.talk ? P.step + P.snd.join() : ''; if (key && key !== last && last !== null) o.snd?.(P.snd[0]); last = key; return P;
    },
    get show() { return busy; },
  };
}
