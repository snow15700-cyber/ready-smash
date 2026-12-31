// 🏓 새 탁구 동작 (docs/dev/motion.md 6장): 채를 몸 앞에 두고 밀어 치기 + 멀리 빠지는 공(뻗기·다이빙). 시안 표 — 경기에 들어간 것: 백핸드·포핸드(rally.js)·스텝(steps.js)·뻗기·다이빙(lunge.js가 이 표를 그대로 씀)
// 자세 값은 poses.js와 같고, 몸 전체 x(오른쪽으로 간 거리 m)·roll(오른쪽으로 눕기, 라디안)을 더 씀
// hit = 공에 닿는 때(0.1초 머문 뒤 출발) · ball = 닿는 자리(선수 기준) · out = 날아가는 속도 · miss = 못 닿음
import { Vector3 } from 'three';

const R = { squash: 0.92, fwd: 0.22, ay: 0, ap: 0, ar: 0.55, ax: -0.12, ayy: -0.14, az: 0.1, ox: 0.08, oy: -0.04, oz: -0.08 }; // 준비: 웅크리고 두 손을 배 앞에
const K = (t, o = {}, how) => ({ t, ...R, ...(how ? { how } : null), ...o });
// 엎드린 자세: 탁구채 팔은 머리 위쪽으로 뻗고, 반대 손은 바닥 쪽
const LIE = { squash: 1, fwd: 0.05, side: 0, twist: 0, roll: 1.5, up: 0.19, ar: 0, ax: -0.3, ayy: 0.46, az: 0, ox: 0.12, oy: 0.1, oz: -0.1 };
const FLY = { squash: 1.06, fwd: 0.12, side: 0.22, ar: 0, ax: -0.12, ayy: 0.42, az: 0, ox: -0.02, oy: -0.22, oz: 0.12 };
const RUN = [K(2.45, { x: 1.42 }), K(3.5, { x: 1.42 })]; // 돌아오기는 스텝(BACK3)으로
const BACK3 = (t) => [[t, t + 0.19, 0, -0.5], [t + 0.21, t + 0.4, -0.5, -0.98], [t + 0.42, t + 0.6, -0.98, -1.42]];
// 스텝 = [뜨는 때, 딛는 때, 어디서, 어디로(m), 뜨는 높이]: 치는 동작 위에 얹음. 같은 자리 = 상대가 칠 때 살짝 뛰는 준비 스텝
const SPLIT = [0.02, 0.17, 0, 0, 0.016];

export const STROKES = {
  back: { name: '백핸드', sub: '몸 앞·왼쪽 공', len: 2.1, hit: 0.8, view: -0.22, flip: true, steps: [SPLIT, [0.21, 0.38, 0, -0.26], [0.41, 0.6, -0.26, -0.5], [1.22, 1.4, -0.5, -0.24], [1.43, 1.62, -0.24, 0]], ball: [-0.54, 1.0, -0.42], out: [0.5, 1.5, -4.4], keys: [
    K(0), K(0.35),
    K(0.66, { squash: 0.86, fwd: 0.3, twist: 0.2, ar: 1.05, ayy: -0.2, az: 0.24, oz: -0.02 }), // 배 쪽으로 당기기
    K(0.8, { squash: 0.97, fwd: 0.2, twist: -0.05, ar: 0.55, ayy: -0.02, az: 0 }, 'in'), K(0.9, { squash: 0.98, fwd: 0.2, twist: -0.08, ar: 0.45, ayy: 0, az: -0.03 }),
    K(1.08, { squash: 1.01, fwd: 0.27, twist: -0.24, ar: -0.1, ap: 0.12, ayy: 0.08, az: -0.24, oz: 0 }, 'out'), K(1.2, { squash: 1, fwd: 0.26, twist: -0.22, ar: -0.05, ap: 0.1, ayy: 0.06, az: -0.2, oz: 0 }), // 보내는 쪽으로 끝까지 밀기
    K(1.65), K(2.1)] },
  fore: { name: '짧은 포핸드', sub: '오른쪽 공', len: 2.1, hit: 0.8, view: 0.3, steps: [SPLIT, [0.21, 0.38, 0, 0.28], [0.41, 0.6, 0.28, 0.54], [1.22, 1.4, 0.54, 0.26], [1.43, 1.62, 0.26, 0]], ball: [0.72, 1.0, -0.42], out: [-0.5, 1.5, -4.4], keys: [
    K(0), K(0.35),
    K(0.64, { squash: 0.87, fwd: 0.24, side: 0.06, twist: -0.34, ar: -0.35, ax: -0.02, ayy: -0.06, az: 0.08, ox: 0.08, oy: 0.06, oz: -0.1 }), // 몸 옆까지만
    K(0.8, { squash: 0.98, fwd: 0.22, twist: 0.04, ar: -0.6, ax: 0, ayy: 0, az: 0 }, 'in'), K(0.9, { squash: 0.99, fwd: 0.22, twist: 0.1, ar: -0.45, ax: -0.02, ayy: 0.02, az: -0.03 }),
    K(1.08, { squash: 1.03, fwd: 0.2, side: -0.08, twist: 0.52, ar: 0.1, ap: 0.3, ax: -0.08, ayy: 0.2, az: -0.12, oz: 0.04 }, 'out'), K(1.2, { squash: 1.01, fwd: 0.2, side: -0.06, twist: 0.46, ar: 0.1, ap: 0.26, ax: -0.08, ayy: 0.18, az: -0.1, oz: 0.02 }), // 이마 앞에서 끝
    K(1.65), K(2.1)] },
  reach: { name: '크게 뻗기', sub: '옆으로 0.9~1.5m', len: 2.7, hit: 1.0, side: true, steps: [SPLIT, [1.72, 1.92, 0, -0.32], [1.95, 2.15, -0.32, -0.62]], ball: [1.15, 0.95, -0.4], out: [-1.3, 1.6, -4.2], keys: [
    K(0), K(0.25, { squash: 0.84, side: 0.1 }), K(0.5, { x: 0.2, up: 0.05, side: 0.2, squash: 1 }), K(0.68, { x: 0.32, up: 0, side: 0.22, squash: 0.9 }),
    K(0.86, { x: 0.42, up: 0.05, roll: 0.16, side: 0.3, twist: -0.2, ar: -0.7, ax: 0.14, ayy: -0.05, az: 0.1, ox: -0.06, oy: 0.08, oz: 0 }),
    K(1.0, { x: 0.48, roll: 0.34, side: 0.42, fwd: 0.26, squash: 0.88, twist: -0.05, ar: -0.5, ax: 0.2, ayy: 0.08, az: 0, ox: -0.14, oy: 0.16, oz: 0.06 }, 'in'), K(1.1, { x: 0.52, roll: 0.36, side: 0.42, fwd: 0.26, squash: 0.86, ar: -0.4, ax: 0.2, ayy: 0.1, az: -0.04, ox: -0.14, oy: 0.18, oz: 0.06 }),
    K(1.34, { x: 0.62, roll: 0.24, side: 0.3, fwd: 0.24, squash: 0.84, twist: 0.4, ar: -0.1, ax: 0.05, ayy: 0.16, az: -0.12, ox: -0.1, oy: 0.1 }, 'out'),
    K(1.65, { x: 0.62 }), K(2.7, { x: 0.62 })] },
  dive: { name: '다이빙', sub: '옆으로 1.5m 넘게', len: 3.5, hit: 1.0, side: true, wide: true, steps: [SPLIT, ...BACK3(2.5)], ball: [1.62, 0.86, -0.4], out: [-1.7, 2.1, -4.2], keys: [
    K(0), K(0.28, { squash: 0.76, fwd: 0.34, side: 0.18 }), // 웅크리기
    K(0.55, { x: 0.1, up: 0.02, squash: 1.06, roll: 0.35, side: 0.2, ar: 0.1, ayy: 0.05 }, 'in'), // 박차고
    K(0.86, { ...FLY, x: 0.22, up: 0.32, roll: 0.95 }, 'out'), K(1.0, { ...FLY, x: 0.32, up: 0.32, roll: 1.12 }), K(1.1, { ...FLY, x: 0.38, up: 0.29, roll: 1.2, side: 0.16 }), // 몸을 날려 치기
    K(1.26, { ...LIE, x: 0.54 }, 'in'), K(1.62, { ...LIE, x: 0.98 }, 'out'), K(1.72, { ...LIE, x: 0.99 }), // 쿵 → 미끄러지기
    K(1.94, { ...LIE, x: 1.14, roll: 1.05, up: 0.13, side: -0.38, squash: 0.92, ox: 0.4, oy: -0.1, oz: -0.05, ayy: 0, ax: -0.1 }), // 손 짚고 밀기
    K(2.2, { x: 1.4, roll: 0.24, up: 0, side: -0.1, squash: 0.74, fwd: 0.4 }), ...RUN] },
  miss: { name: '놓친 다이빙', sub: '못 닿고 엎어짐', len: 4, hit: 1.0, side: true, wide: true, steps: [SPLIT, ...BACK3(3)], miss: true, ball: [2.0, 0.92, -0.42], keys: [
    K(0), K(0.28, { squash: 0.76, fwd: 0.34, side: 0.18 }), K(0.55, { x: 0.1, up: 0.02, squash: 1.06, roll: 0.35, side: 0.2, ar: 0.1, ayy: 0.05 }, 'in'),
    K(0.86, { ...FLY, x: 0.38, up: 0.3, roll: 0.95, ayy: 0.46 }, 'out'), K(1.02, { ...FLY, x: 0.52, up: 0.28, roll: 1.2, ayy: 0.56 }),
    K(1.2, { ...LIE, x: 0.66, ayy: 0.54 }, 'in'), K(1.28, { ...LIE, x: 0.74, up: 0.25, roll: 1.42, ayy: 0.5 }, 'out'), K(1.36, { ...LIE, x: 0.82 }, 'in'), K(1.66, { ...LIE, x: 1.0 }, 'out'), // 통 튀고 미끄러짐
    K(1.9, { ...LIE, x: 1.0, ayy: 0.4, ap: -0.2 }), K(2.02, { ...LIE, x: 1.0, side: -0.2, ayy: 0.44 }), K(2.2, { ...LIE, x: 1.0, ayy: 0.36, ap: -0.3 }), // 고개 들었다가 털썩
    K(2.46, { ...LIE, x: 1.14, roll: 1.05, up: 0.13, side: -0.38, squash: 0.92, ox: 0.4, oy: -0.1, oz: -0.05, ayy: 0, ax: -0.1 }), K(2.72, { x: 1.4, roll: 0.24, side: -0.1, squash: 0.74, fwd: 0.4 }),
    ...RUN.map((k) => ({ ...k, t: k.t + 0.5 }))] },
};

// 스텝을 자세 위에 얹기: 가는 쪽으로 기울며 떴다가, 딛는 순간 살짝 눌림
export function addSteps(p, steps, t) {
  if (!steps) return p;
  const q = { ...p };
  let x = 0;
  for (const [a, b, x0, x1, h = 0.028] of steps) {
    if (t < a) { if (h && t > a - 0.05) q.squash -= 0.03 * ((t - a + 0.05) / 0.05); break; }
    const u = Math.min(1, (t - a) / (b - a)), dir = Math.sign(x1 - x0);
    x = x0 + (x1 - x0) * u * u * (3 - 2 * u);
    if (!h) continue;
    if (u < 1) { const k = Math.sin(Math.PI * u); q.up += h * k; q.side += dir * 0.08 * k; q.squash += -0.03 * (1 - u) ** 3 + 0.015 * k; }
    else if (t < b + 0.16) { const v = (t - b) / 0.16; q.squash -= 0.045 * Math.sin(Math.PI * Math.min(1, v * 1.5)) * (1 - v); }
  }
  q.x += x; return q;
}
// 여러 공을 이어서: 오른쪽 → 왼쪽 → 먼 왼쪽 → 오른쪽 → 왼쪽 → 아주 먼 오른쪽
export const RALLY = [['fore', 1], ['back', 1], ['reach', -1], ['fore', 1], ['back', 1], ['dive', 1]].map(([k, dir]) => ({ m: STROKES[k], dir }));
export const RALLY_LEN = RALLY.reduce((n, r) => n + r.m.len, 0);
export function rallyAt(t) { for (const r of RALLY) { if (t < r.m.len) return { ...r, t }; t -= r.m.len; } return { ...RALLY[0], t: 0 }; }

// 왼쪽으로: 몸은 거꾸로, 손 자리는 눕는 만큼만 거꾸로(서 있을 땐 늘 오른손에 채)
export function mirrorPose(p) {
  const u = Math.max(0, Math.min(1, Math.abs(p.roll) / 0.35)), k = u * u * (3 - 2 * u), mix = (a, b) => a + (b - a) * k;
  return { ...p, x: -p.x, roll: -p.roll, side: -p.side, twist: -p.twist, ar: mix(p.ar, -p.ar), ay: mix(p.ay, -p.ay), ax: mix(p.ax, -0.38 - p.ax), ox: mix(p.ox, 0.6 - p.ox) };
}

const a = new Vector3(), b = new Vector3();
// 채 가운데를 target(char.group의 부모 기준)에 맞춤. w = 0~1. 채 면은 탁구대 쪽을 봄
export function meetBall(c, rig, p, target, w) {
  if (w <= 0) return;
  c.arm.rotation.y += (-p.twist - c.arm.rotation.y) * w; c.arm.rotation.x += (-0.1 + p.fwd - c.arm.rotation.x) * w;
  c.group.updateMatrixWorld(true);
  a.set(0, 0.15, -0.4); c.arm.localToWorld(a);
  b.copy(target); c.group.parent.localToWorld(b);
  rig.chest.worldToLocal(a); rig.chest.worldToLocal(b);
  c.arm.position.addScaledVector(b.sub(a), w);
}

// 시안용 공: 네트를 넘어 와서 탁구대에 튀고 → 닿는 자리 → 돌아감. 안 보일 때는 null
const TOP = 0.79, G = 9.8, FLY_IN = 0.3;
export function ballAt(m, t, dir = 1) {
  const x1 = m.ball[0] * (m.side ? dir : 1), [, y1, z1] = m.ball, tb = m.hit - FLY_IN, bx = Math.sign(x1) * Math.min(0.62, Math.abs(x1) * 0.55), bz = -1.15;
  if (t < tb - 0.36) return null;
  if (t < tb) { const u = 1 - (tb - t) / 0.36, s = (tb - t); return [bx * u * u, TOP + s * 1.9 - 0.5 * G * s * s * 0.5, bz - (1 - u) * 1.5]; }
  if (t < m.hit || (m.miss && t < m.hit + 0.5)) { const s = t - tb, vy = (y1 - TOP + 0.5 * G * FLY_IN ** 2) / FLY_IN; return [bx + ((x1 - bx) * s) / FLY_IN, Math.max(0.03, TOP + vy * s - 0.5 * G * s * s), bz + ((z1 - bz) * s) / FLY_IN]; }
  if (m.miss) return null;
  if (t < m.hit + 0.1) return [x1, y1, z1];
  const s = t - m.hit - 0.1; if (s > 0.55) return null;
  return [x1 + m.out[0] * (m.side ? dir : 1) * s, y1 + m.out[1] * s - 0.5 * G * s * s * 0.6, z1 + m.out[2] * s];
}
// 채가 공에 붙는 정도: 점점 빨라져 닿고, 머물고, 떠난 뒤 놓아줌
export function meetK(m, t) {
  if (m.miss) return 0;
  const s = t - m.hit;
  if (s < -0.13) return 0;
  if (s < 0) return ((s + 0.13) / 0.13) ** 2.2;
  if (s < 0.1) return 1;
  const u = Math.min(1, (s - 0.1) / 0.18); return 1 - u * u * (3 - 2 * u);
}
