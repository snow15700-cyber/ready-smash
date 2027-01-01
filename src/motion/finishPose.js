// 💫 전설 스매시에 맞은(못 받은) 사람의 몸동작 (docs/dev/motion.md 10장). 보기만 다름. 소품·소리·시간표는 smashFinish.js
// 자세 값의 뜻 = poses.js, yaw = 몸 전체가 도는 각도. 상대는 탁구대 너머로 보여서 너무 낮게 앉으면 가려짐 → 키는 0.8배쯤까지만
import { Vector3 } from 'three';
import { blendPose, poseAt } from './poses.js';

const cl = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const lin = (x, a, b) => cl((x - a) / (b - a)), on = (e, a, b, f = 0.08) => lin(e, a, a + f) * (1 - lin(e, b - f, b));

const STAND = { fwd: 0.04, ap: -0.5 };
const LIMP = { ap: -1.15, ay: -0.2, ayy: -0.12, oy: -0.1 }; // 팔이 축
const SIT = { ...LIMP, squash: 0.8, fwd: 0.3, side: 0.08, gaze: 0.3, ayy: -0.2, oy: -0.2, oz: -0.06 }; // 털썩 앉아 고개 숙임
const DIZZY = { ...SIT, fwd: 0.1, gaze: 0.6 };
const OUT = { squash: 1.03, ay: -1.2, ap: 0.25, ax: 0.08, ox: -0.16, oy: 0.24 }; // 두 팔 벌리기
const UP = { squash: 1.03, fwd: -0.34, gaze: 0.2, ap: 0.5, ay: -0.3, oy: 0.34, oz: -0.1 }; // 위를 올려다보며 손으로 막기
const COLD = { ...UP, fwd: -0.16, ay: 0.35, ap: -0.3, ax: -0.1, ayy: -0.16, ox: 0.12, oy: 0.2, oz: -0.12 }; // 얼음 안에 손까지 들어가게
const sit = (t, to = SIT) => [{ ...to, t, how: 'in', squash: 0.68, fwd: to.fwd + 0.16 }, { ...to, t: t + 0.13, how: 'out', squash: 0.88, fwd: to.fwd - 0.06 }, { ...to, t: t + 0.3 }, { ...to, t: 1.9 }];
// 빙글 돌 때: 점점 빨라졌다 느려짐, 바깥으로 쏠림
const whirl = (p, e, a, b, n) => { p.yaw = ease(lin(e, a, b)) * Math.PI * 2 * n; };
const sway = (p, e, t, amt) => { const k = lin(e, t + 0.2, t + 0.4) * amt; p.side += Math.sin(e * 9) * k; p.fwd += Math.cos(e * 9) * k * 0.6; }; // 머리가 빙빙

const P = {
  // ❄️ 깜짝 놀란 채 얼어붙음 → 부르르 → 깨지면 몸을 감싸고 덜덜
  winter: { keys: [{ t: 0, ...STAND }, { t: 0.16, how: 'out', ...COLD }, { t: 1.36, ...COLD }, { t: 1.44, how: 'out', squash: 0.82, fwd: 0.42, gaze: 0.5, ax: -0.14, ayy: -0.14, az: -0.06, ap: 0.4, ay: 0.5, ox: 0.16, oz: -0.22 }, { t: 1.9, squash: 0.86, fwd: 0.36, gaze: 0.6, ax: -0.14, ayy: -0.14, az: -0.06, ap: 0.4, ay: 0.5, ox: 0.16, oz: -0.22 }],
    extra: (p, e) => { p.side += Math.sin(e * 62) * (e < 1.38 ? 0.03 * lin(e, 0.9, 1.3) : 0.07); } },
  // ⚔️ 가만히 → 베일 때마다 움찔 → 힘이 스르르 빠지며 무릎부터 털썩
  samurai: { keys: [{ t: 0, ...STAND }, { t: 0.48, ...STAND }, { t: 0.52, how: 'out', fwd: -0.14, twist: -0.35, side: 0.12, ap: -0.3 }, { t: 0.6, how: 'out', fwd: -0.1, twist: 0.35, side: -0.14, ap: -0.5 }, { t: 0.68, how: 'out', squash: 1.05, fwd: -0.3, ap: 0, oy: 0.1 }, { t: 0.92, ...LIMP, squash: 0.98, fwd: -0.1, side: 0.1 }, ...sit(1.06)] },
  // 🤠 총알에 뒤로 확 젖혀짐 → 두 팔 벌리고 빙글 → 털썩
  western: { keys: [{ t: 0, ...STAND }, { t: 0.05, ...STAND }, { t: 0.13, how: 'out', squash: 1.02, fwd: -0.72, gaze: 0.2, ap: 0.9, ay: -0.7, ox: -0.12, oy: 0.3, oz: -0.14 }, { t: 0.4, ...OUT, fwd: -0.3, side: 0.3 }, { t: 0.72, ...OUT, squash: 0.94, side: 0.3 }, ...sit(0.91)],
    extra: (p, e) => whirl(p, e, 0.25, 0.88, 1) },
  // 🍳 떨어지는 달걀을 올려다봄 → 철썩에 쑥 눌림 → 어이없어 비틀 → 털썩
  bakery: { keys: [{ t: 0, ...STAND }, { t: 0.18, ...UP }, { t: 0.27, ...UP }, { t: 0.33, how: 'out', squash: 0.68, fwd: 0.12, ay: -0.9, ox: -0.1, oy: -0.04 }, { t: 0.48, how: 'out', ...LIMP, squash: 1.02, fwd: 0.02 }, { t: 0.82, ...LIMP, squash: 0.96, fwd: 0.06 }, ...sit(0.97)],
    extra: (p, e) => { p.side += Math.sin(e * 20) * 0.14 * on(e, 0.34, 0.95) * (1 - lin(e, 0.4, 0.95)); } },
  // 🎣 뺨을 맞고 허리째 홱 돌아감 → 비틀비틀 제자리로 → 털썩
  fishing: { keys: [{ t: 0, ...STAND }, { t: 0.28, ...STAND, squash: 1.02, fwd: -0.14 }, { t: 0.37, how: 'out', squash: 0.95, fwd: -0.06, side: 0.42, twist: -1.15, gaze: 0, ap: 0.2, ay: -0.8, ox: -0.1, oy: 0.2 }, { t: 0.5, squash: 0.95, side: 0.4, twist: -1.05, gaze: 0, ap: -0.2, ay: -0.7, oy: 0.1 }, { t: 0.78, ...LIMP, side: -0.12, twist: 0.1 }, ...sit(0.9)],
    extra: (p, e, ch) => { if (Math.cos(ch.group.rotation.y) > 0) { const k = 1 - lin(e, 0.78, 0.9); p.side -= 2 * p.side * k; p.twist -= 2 * p.twist * k; } } }, // 고등어는 늘 같은 쪽에서 날아옴 → 보는 방향에 따라 반대로 밀림
  // 🌃 바람에 팽이처럼 두 바퀴 → 어질어질 털썩
  neon: { keys: [{ t: 0, ...STAND }, { t: 0.14, squash: 0.9, fwd: 0.1, twist: 0.5, ap: 0, oy: 0.16 }, { t: 0.34, ...OUT, side: 0.34, twist: -0.3 }, { t: 0.74, ...OUT, squash: 0.94, side: 0.26 }, ...sit(0.95, DIZZY)],
    extra: (p, e) => { whirl(p, e, 0.2, 0.93, 2); sway(p, e, 0.95, 0.16); } },
  // ☄️ 하늘을 올려다봄 → 직격에 납작 → 옆으로 축 늘어짐
  meteor: { keys: [{ t: 0, ...STAND }, { t: 0.2, ...UP, fwd: -0.5 }, { t: 0.42, ...UP, fwd: -0.56, squash: 0.94 }, { t: 0.47, how: 'in', squash: 0.52, fwd: 0.2, ay: -1.1, ayy: -0.3, ap: -0.5, ox: -0.16, oy: -0.3 }, { t: 0.66, ...LIMP, squash: 0.58, fwd: 0.3, oy: -0.25 }, { t: 1.0, ...SIT, squash: 0.74, side: 0.42, fwd: 0.24 }, { t: 1.9, ...SIT, squash: 0.74, side: 0.46, fwd: 0.26 }] },
  // △ 빛 기둥에 묶여 꼿꼿 → 찌릿찌릿 → 결계가 터지며 어질어질 털썩
  triangle: { keys: [{ t: 0, ...STAND }, { t: 0.14, squash: 1.06, ap: -1.2, ax: -0.04, oz: 0.02 }, { t: 0.46, squash: 1.08, ap: -1.2, ax: -0.04 }, { t: 0.54, how: 'out', ...OUT, squash: 1.06, fwd: -0.22 }, { t: 0.9, ...OUT, squash: 1.06, fwd: -0.34 }, ...sit(1.04, DIZZY)],
    extra: (p, e) => { const k = on(e, 0.48, 0.92); p.twist += Math.sin(e * 74) * 0.2 * k; p.side += Math.sin(e * 51) * 0.09 * k; sway(p, e, 1.04, 0.18); } },
  // 🤫 불이 꺼질 때마다 두리번 → 어둠 속에서 움츠림 → 불이 켜지면 이미 털썩
  blackout: { keys: [{ t: 0, ...STAND }, { t: 0.12, twist: 0.5, gaze: 0.2 }, { t: 0.26, twist: -0.5, gaze: 0.2 }, { t: 0.42, squash: 0.95, fwd: 0.1 }, { t: 1.08, squash: 0.93, fwd: 0.12 }, ...sit(1.16)] },
  // 🌀👁️ 빛줄기에 젖혀진 채 부르르 → 털썩
  incursion: { keys: [{ t: 0, ...STAND }, { t: 0.36, ...UP }, { t: 0.46, how: 'out', ...OUT, fwd: -0.55, gaze: 0.2, up: 0.05 }, { t: 0.84, ...OUT, fwd: -0.5, gaze: 0.2, up: 0.07 }, ...sit(0.96)], extra: (p, e) => { p.x += Math.sin(e * 90) * 0.035 * on(e, 0.42, 0.92); } },
  prism: { keys: [{ t: 0, ...STAND }, { t: 0.32, ...UP }, { t: 0.42, how: 'out', ...OUT, fwd: -0.6, gaze: 0.2, up: 0.05 }, { t: 0.84, ...OUT, fwd: -0.54, gaze: 0.2, up: 0.07 }, ...sit(0.96)], extra: (p, e) => { p.x += Math.sin(e * 95) * 0.04 * on(e, 0.38, 0.94); } },
};

// 매 프레임, rallyPose 다음·소품 그리기 전. 처음 0.06초와 끝 0.24초는 경기 자세와 섞음
// me = 내 캐릭터: 카메라가 바로 등 뒤라 덜 젖히고 팔을 덜 벌림 (화면을 가리지 않게)
export function finishBody(kind, ch, e, D, me = false) {
  const M = P[kind];
  if (!M || !ch.rig) return;
  const p = poseAt(M, Math.max(0, e)); p.yaw = 0;
  M.extra?.(p, e, ch);
  if (me) { p.fwd = Math.max(-0.2, p.fwd); p.ay = Math.max(-0.5, p.ay); p.ap = Math.min(0, p.ap); p.oy *= 0.4; p.yaw *= 0.5; if (p.yaw) p.yaw = Math.sin(p.yaw) * 0.5; }
  p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)); // 다 돌고 나서 거꾸로 되감지 않게
  blendPose(ch, p, ease(e / 0.06) * (1 - ease((e - D + 0.24) / 0.24)));
}

const v = new Vector3();
// 캐릭터 발밑에서 본 머리 자리(+ 위로 dy) — 머리 위 소품(계란·별)이 숙이고 앉는 머리를 따라가게
export function headFrom(ch, dy, out) {
  ch.hatAt.updateWorldMatrix(true, false);
  return out.set(0, dy, 0).applyQuaternion(ch.hatAt.getWorldQuaternion(out.q)).add(v.setFromMatrixPosition(ch.hatAt.matrixWorld)).sub(v.set(ch.group.position.x, 0, ch.group.position.z));
}
// 가슴에 붙은 자리 (평소 서 있을 때의 높이 y) — 총알 구멍
export function chestFrom(ch, y, out) {
  ch.rig.chest.updateWorldMatrix(true, false);
  return ch.rig.chest.localToWorld(out.set(0, y, 0)).sub(v.set(ch.group.position.x, 0, ch.group.position.z));
}
