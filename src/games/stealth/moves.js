// 🦴 쉿, 낚시 금지 — 경비와 나의 몸동작 (새 몸 = src/motion/bend.js, 보기만 다름: 판정·빠르기는 guard.js·rules.js 그대로)
// 자세 값: 허리 fwd(앞 +)·side·twist·squash·gaze(1 = 고개는 앞을 봄) · up 뜨기 m · l·r = 왼손·오른손 자리 [x, y, z](가슴 기준, 앞 = −z) · tp·ty = 손전등 위아래·좌우
import * as THREE from 'three';

const { sin, cos, abs, min, max, PI } = Math, K = ['fwd', 'side', 'twist', 'squash', 'gaze', 'up', 'tp', 'ty'];
const BASE = { fwd: 0, side: 0, twist: 0, squash: 1, gaze: 1, up: 0, tp: 0, ty: 0, l: [-0.29, 0.62, -0.06], r: [0.29, 0.62, -0.06] };
/* 부드럽게 따라가는 몸. torch가 있으면 오른손은 늘 손전등을 쥠 */
export function makeMover(c, torch = null) {
  const now = { ...BASE, l: [...BASE.l], r: [...BASE.r] }, L = new THREE.Group(), R = torch || new THREE.Group(); c.rig.chest.add(L, R); let up = 0;
  const take = () => { const h = c.hands; if (!h.holding) h.holdIn(L, 0, 0, 0); if (!h.paddleHeld) h.gripPaddleIn(R, 0, 0, torch ? 0.045 : 0); };
  take();
  return {
    /* p = 가고 싶은 자세, q = 따라가는 빠르기. 걷기가 몸 높이를 매 프레임 새로 쓰는 곳(나)은 up을 더하기만 함 */
    to(p, dt, q = 10) {
      const k = 1 - Math.exp(-dt * q); take(); for (const n of K) now[n] += ((p[n] ?? BASE[n]) - now[n]) * k;
      for (const n of ['l', 'r']) for (let i = 0; i < 3; i++) now[n][i] += ((p[n] || BASE[n])[i] - now[n][i]) * k;
      c.rig.set(now); c.rig.update(); L.position.set(...now.l); R.position.set(...now.r); if (torch) R.rotation.set(now.tp, now.ty, 0); up = now.up; c.body.position.y += up;
    },
    free() { const h = c.hands; if (h.holding === L) h.release(); if (h.paddleHeld === R) h.releasePaddle(); L.removeFromParent(); R.removeFromParent(); },
  };
}

/* 👮 경비: 지금 하는 일(g.st)과 그 일을 시작한 지 몇 초(g.t) → 자세. end = 잡은 뒤 'lift'(상자를 번쩍) · 'grab'(덥석) */
const TORCH = [0.27, 0.6, -0.2];
export function guardPose(g, now, ph, end) {
  const s = sin(ph), go = g.speed > 0;
  if (end === 'eat') return { fwd: 0.5 + max(0, sin(now * 3)) * 0.14, squash: 0.95, gaze: 0.2, l: [-0.12, 0.95 + max(0, sin(now * 3)) * 0.1, -0.3], r: [...TORCH], tp: -0.6 }; // 회 한 점
  if (end === 'lift') return { fwd: -0.22, squash: 1.05 + sin(now * 9) * 0.025, l: [-0.36, 1.42, -0.12], r: [0.36, 1.42, -0.12], tp: 1.2 };
  if (end === 'grab') return { fwd: 0.62, squash: 0.94, gaze: 1, l: [-0.17, 0.86, -0.56], r: [0.2, 0.82, -0.52], tp: 0.2 };
  if (g.st === 'covered') { const k = now * 11; return { fwd: sin(k * 0.37) * 0.42, side: cos(k * 0.29) * 0.34, twist: sin(k * 0.23) * 0.6, squash: 0.94 + abs(sin(k * 0.5)) * 0.08, gaze: 0, up: abs(sin(k * 0.5)) * 0.06, l: [-0.4 + sin(k) * 0.12, 0.95 + cos(k * 0.8) * 0.26, -0.15 + sin(k * 0.7) * 0.2], r: [0.4 + cos(k * 0.9) * 0.12, 0.9 + sin(k) * 0.26, -0.15 + cos(k * 0.6) * 0.2], tp: sin(k * 0.6) * 0.9, ty: cos(k * 0.5) * 0.9 }; } // 허우적
  if (g.st === 'puff') { const k = sin(now * 9); return { fwd: 0.98 + k * 0.07, squash: 0.86 + k * 0.05, gaze: 0, l: [-0.17, 0.5 + k * 0.02, -0.34], r: [0.19, 0.5 + k * 0.02, -0.34], tp: -0.9 }; } // 무릎 짚고 헉헉
  if (g.st === 'sting') { const k = now * 10; return { fwd: 0.3 + sin(k * 0.4) * 0.3, side: sin(k * 0.3) * 0.28, twist: sin(k * 0.5) * 0.4, squash: 0.93, gaze: 0, up: abs(sin(k * 0.6)) * 0.05, l: [-0.1 + sin(k) * 0.03, 1.12, -0.26], r: [0.12 - sin(k) * 0.03, 1.1, -0.27], tp: 0.9 }; } // 두 눈 비비기
  if (g.st === 'fetch') return g.carry ? { fwd: -0.06, squash: 0.98, side: s * 0.06, l: [-0.15, 0.78, -0.38], r: [0.17, 0.78, -0.38], tp: -0.7 } : go ? { fwd: 0.5, twist: s * 0.16, l: [-0.2, 0.7, -0.42], r: [0.24, 0.7, -0.34] } : { fwd: 1.02, squash: 0.8, gaze: 0, l: [-0.14, 0.44, -0.46], r: [0.18, 0.46, -0.42], tp: -0.6 }; // 두 손으로 안고 · 주우러 · 줍기·놓아주기
  if (g.idle === 'yawn') { const k = min(1, max(0, sin(now * 1.25)) * 1.6); return { fwd: -0.3 * k, squash: 1 + 0.07 * k, gaze: 1 - k, l: [-0.14 - 0.1 * k, 0.9 + 0.5 * k, -0.24], r: [0.28, 0.62 + 0.6 * k, -0.16], tp: 0.9 * k }; } // 하품하며 기지개
  if (g.idle === 'view') return { fwd: -0.08, squash: 1, side: sin(now * 0.9) * 0.07, twist: sin(now * 0.6) * 0.16, l: [-0.13, 0.5, 0.2], r: [0.15, 0.5, 0.2], tp: -1.2 }; // 뒷짐 지고 물 구경
  if (g.idle === 'dust') return { fwd: 0.34 + sin(now * 13) * 0.03, squash: 0.95, gaze: 0.8, twist: -0.1, l: [-0.1, 0.84 + sin(now * 13) * 0.13, -0.5], r: [0.28, 0.5, -0.04], tp: -1 }; // 🦺 눈 털어 주기
  if (g.idle === 'soothe') return { fwd: 0.08, squash: 1, side: sin(now * 1.6) * 0.05, l: [-0.22, 0.92 + sin(now * 3.2) * 0.05, -0.34], r: [0.27, 0.5, -0.06], tp: -1 }; // 손바닥을 들어 다독임
  if (g.rush && go) return { fwd: 0.32, twist: s * 0.24, side: s * 0.07, squash: 0.97 + abs(s) * 0.05, l: [-0.28, 0.74, -0.16 - s * 0.16], r: [0.28, 0.74, -0.16 + s * 0.16], tp: 0.5 }; // 종종걸음
  if (g.st === 'chase') {
    if (!go && g.t < 0.5) return { fwd: -0.42, squash: 1.1, up: max(0, sin(min(1, g.t / 0.3) * PI)) * 0.16, l: [-0.42, 1.06, -0.1], r: [0.42, 0.98, -0.16], tp: 0.5 }; // 화들짝 뛰어오름
    return { fwd: 0.66, twist: s * 0.26, side: s * 0.07, squash: 0.96 + abs(s) * 0.07, l: [-0.18, 0.92 + s * 0.05, -0.5], r: [0.28, 0.7 - s * 0.07, -0.2 - s * 0.16], tp: 0.25 }; // 한 손을 뻗고 달려듦
  }
  if (g.peeking) return { fwd: 0.95 + sin(now * 5) * 0.05, squash: 0.84, gaze: 0.2, twist: sin(now * 2.6) * 0.16, l: [-0.1, 0.94, -0.24], r: [0.24, 0.62, -0.3], tp: -0.35 }; // 허리 굽혀 들여다보며 턱에 손
  if (g.st === 'ask' || g.st === 'check') return go ? { fwd: 0.34, squash: 0.92, side: s * 0.07, twist: s * 0.1, l: [-0.27, 0.66, -0.16 - s * 0.06], r: [0.24, 0.74, -0.32] } // 까치발로 살금살금 다가옴
    : { fwd: 0.3, squash: 1.03, gaze: 0.7, twist: sin(now * 1.7) * 0.14, l: [-0.13, 1.19, -0.25], r: [0.25, 0.72, -0.32] }; // 이마에 손 얹고 살핌
  if (g.st === 'search') return { fwd: go ? 0.3 : 0.14, twist: go ? s * 0.2 : sin(now * 3.4) * 0.75, squash: 0.95, gaze: go ? 1 : 0.2, side: s * 0.05, l: [-0.34, 0.74, -0.12 + s * 0.08], r: [0.25, 0.72, -0.32], ty: sin(now * 3.4) * 0.5 }; // 두리번두리번
  if (go) return { fwd: 0.07, twist: s * 0.2, side: s * 0.09, squash: 0.98 + abs(s) * 0.03, gaze: 0.9, l: [-0.3, 0.6, -0.04 + s * 0.13], r: [0.28, 0.6, -0.2], ty: sin(now * 1.3) * 0.25 }; // 어슬렁어슬렁
  const nod = max(0, sin(now * 0.9)) ** 4; return { fwd: 0.05 + nod * 0.42, squash: 1 - nod * 0.05, gaze: 1 - nod, twist: sin(now * 2.1) * 0.3 * (1 - nod), l: [-0.28, 0.62, -0.06], r: [...TORCH], tp: -nod * 0.5 }; // 서 있으면 꾸벅꾸벅
}

/* 🕵️ 나. o = { go 걷는 중, run, ph 걸음 박자, carry 짐을 듦, reel 감는 중 0~1, big, crate 큰 생선 상자를 안음, mark 경비 등 뒤, since: { throw·catch·end 몇 초 지났나 }, end 'win'·'caught'·'rot' + 끝 연출(leave.js) 'sun'·'put'·'phew', fly 차에 날아감, tired 마릿수 } */
export function myPose(o, now) {
  const s = sin(o.ph), T = o.since;
  if (o.fly) return { fwd: -0.7, squash: 1.04, gaze: 0, l: [-0.46, 1.0, 0.1], r: [0.46, 1.0, 0.1] };
  if (o.end === 'win') return T.end < 0.5 ? { fwd: 1.0, squash: 0.74, gaze: 0.5, l: [-0.19, 0.66, -0.36], r: [0.19, 0.66, -0.36] } : { fwd: 0.16, squash: 0.97, twist: sin(now * 1.4) * 0.1, l: [-0.28, 0.66, -0.08], r: [0.13, 1.17, -0.22] }; // 조심히 내려놓고 경례
  if (o.end === 'rot') return { fwd: 0.5 + sin(now * 1.6) * 0.03, squash: 0.88, gaze: 0, l: [-0.25, 0.44, -0.16], r: [0.25, 0.44, -0.16] }; // 어깨가 축
  if (o.end === 'sun') return { fwd: -0.24, squash: 1.06 + sin(now * 1.3) * 0.015, side: sin(now * 0.9) * 0.06, gaze: 0.4, l: [-0.34, 1.4, -0.06], r: [0.34, 1.4, -0.06] }; // 해를 보며 기지개
  if (o.end === 'put') return { fwd: 0.6, squash: 0.9, l: [-0.3, 0.82, -0.5], r: [0.3, 0.82, -0.5] }; // 벗은 상자를 제자리에
  if (o.end === 'phew') return { fwd: 0.06, squash: 0.98, twist: sin(now * 1.5) * 0.08, l: [-0.28, 0.62, -0.06], r: [0.1, 1.2, -0.22] }; // 이마의 땀을 닦음
  if (o.end) return { fwd: -0.45, squash: 1.04 + sin(now * 34) * 0.012, gaze: 0.6, up: max(0, sin(min(1, T.end / 0.28) * PI)) * 0.14, l: [-0.38, 1.12, -0.16], r: [0.38, 1.12, -0.16] }; // 들켜서 두 손 번쩍
  if (T.throw < 0.42) { const u = T.throw / 0.42; return u < 0.35 ? { fwd: -0.3, squash: 1.1, up: 0.2, l: [-0.34, 1.45, -0.2], r: [0.34, 1.45, -0.2] } : { fwd: 0.72, squash: 0.9, up: 0.04, l: [-0.34, 0.92, -0.58], r: [0.34, 0.92, -0.58] }; } // 펄쩍 뛰어 푹
  if (T.catch < 0.55) return { fwd: -0.5, squash: 1.08, up: 0.1, gaze: 0.5 }; // 낚아 올림
  if (o.reel > 0) return { fwd: -0.2 - (o.big ? 0.16 : 0) - sin(now * 7) * 0.07, squash: 0.88, side: sin(now * 2.3) * 0.1, twist: 0.14 }; // 뒤로 버티며 감기
  if (o.mark) return { fwd: 0.34, squash: 0.8, side: s * 0.05, l: [-0.34, 0.86, -0.42], r: [0.34, 0.86, -0.42] }; // 상자를 들고 살금살금
  const heavy = o.tired * 0.05, D = o.crate; if (D) return { fwd: 0.02, squash: 0.95 + (o.go ? abs(s) * 0.05 : sin(now * 2.2) * 0.01), side: o.go ? s * 0.17 : 0, twist: o.go ? s * 0.1 : 0, gaze: 1 }; // 생선 상자를 안고 뒤뚱뒤뚱
  if (o.go && o.run) return { fwd: 0.48 + heavy, twist: s * 0.24, squash: 0.95 + abs(s) * 0.07, l: [-0.28, 0.72, -0.1 + s * 0.22], r: [0.28, 0.72, -0.1 - s * 0.22] };
  if (o.go) return { fwd: 0.4 + heavy, squash: 0.86 - heavy * 0.4, side: s * 0.1, twist: -s * 0.14, l: [-0.24, 0.74, -0.24 + s * 0.06], r: [0.24, 0.74, -0.24 - s * 0.06] }; // 허리 숙이고 살금살금
  return { fwd: 0.22 + heavy, squash: 0.91 + sin(now * 2.2) * 0.008, twist: sin(now * 0.8) * 0.1, l: [-0.25, 0.7, -0.2], r: [0.25, 0.7, -0.2] };
}
