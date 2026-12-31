// 🤝 경기 시작 인사·악수 (docs/dev/match-show.md 1장). 보기만 다름. 경기 소개(ui/intro.js)와 시안(motion-mock.html ?view=greet)이 같이 씀
//   greetNod(c, u)                 : 소개 때 휘두른 뒤 고개 인사 (u = 인사 시작부터 초)
//   greetPair(a, b, u, { x })      : 네트 옆(x)에 마주 서서 악수 (u = 장면이 바뀐 뒤 초). 손을 숨기는 옷이 있으면 서로 꾸벅
//   greetEnd(c)                    : 원래 자세로
// a는 +z쪽(0번 편), b는 -z쪽(1번 편)에서 네트를 사이에 두고 마주 봄. c에는 허리 뼈대(c.rig, bend.js)가 있어야 함
import { Vector3 } from 'three';
import { HAND_R, OFF_REST } from '../hands.js';

export const GREET = {
  x: 1.15, len: 1.6, gap: 0.5, bowGap: 0.62, y: 0.84, // 탁구대 가운데에서 옆으로(m) · 장면 길이(초) · 네트에서 선수까지(m) · 꾸벅할 때 · 맞잡는 높이
  hand: 1.3, touch: 0.3, shake: [0.36, 1.1], pumps: 2, amp: 0.055, // 손을 이만큼 키움 · 손이 만나는 때 · 흔드는 때 · 몇 번 · 위아래(m)
};
const cl = (v) => Math.max(0, Math.min(1, v)), ease = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
const hill = (u, a, b, c, d) => ease((u - a) / (b - a)) * (1 - ease((u - c) / (d - c))); // a→b 올라가 c→d 내려옴
const v = new Vector3(), w = new Vector3();

export const NOD = 0.75, NOD_AT = 0.45; // 고개 인사 길이 · 휘두르기 시작하고 이만큼 뒤에
export function greetNod(c, u) {
  const k = hill(u, 0, 0.26, 0.38, NOD);
  c.rig.set({ fwd: 0.42 * k, side: 0, twist: 0, squash: 1 - 0.03 * k, gaze: 1 - 0.85 * k }); c.rig.update();
}

// 채는 왼손으로 옮겨 몸 옆에, 오른손이 비도록 (악수는 오른손)
function paddleLeft(c) {
  c.arm.rotation.order = 'YXZ'; c.arm.position.set(-0.28, 0.76, 0.02); c.arm.rotation.set(-0.35, 0.18, -0.12);
}
export function greetPair(a, b, u, { x = GREET.x } = {}) {
  const bow = a.hands.own || b.hands.own, gap = bow ? GREET.bowGap : GREET.gap, G = GREET;
  const lean = bow ? 0.62 * hill(u, 0.18, 0.55, 0.85, 1.3) : 0.2 * ease(u / G.touch) + 0.08 * hill(u, 0.8, 1.05, 1.2, 1.5);
  const s = cl((u - G.shake[0]) / (G.shake[1] - G.shake[0])), slow = u > G.len ? Math.sin((u - G.len) * 2.4) * 0.018 : 0; // 상대 준비를 기다리면 손을 잡은 채 천천히
  const pump = -Math.sin(s * Math.PI * 2 * G.pumps) * G.amp * (1 - 0.35 * s) + slow; // 아래로 꾹 → 위로
  const hit = u > G.touch ? Math.exp(-(u - G.touch) * 16) : 0; // 손이 만나는 순간 살짝 눌림
  for (const [c, m] of [[a, 1], [b, -1]]) {
    c.group.position.set(x, 0, m * gap); c.group.rotation.y = m > 0 ? 0 : Math.PI;
    c.body.position.set(0, 0, 0); c.body.rotation.set(0, 0, 0);
    if (bow) { c.arm.rotation.order = 'YXZ'; c.arm.position.set(0.3, 0.8, 0.02); c.arm.rotation.set(-0.35, -0.2, 0.12); } else paddleLeft(c); // 꾸벅이면 채는 평소처럼 오른손
    c.rig.set({ fwd: lean + (bow ? 0 : pump * -0.5), side: 0, twist: bow ? 0 : 0.2 * ease(u / G.touch), squash: 0.98 - 0.02 * hit + pump * 0.25, gaze: bow ? 1 - 0.85 * cl(lean / 0.62) : 1 });
    c.rig.update(); c.group.updateMatrixWorld(true);
    if (c.hands.own) continue;
    const off = c.hands.off;
    if (bow) { off.position.copy(c.hands.rest); continue; }
    off.scale.setScalar(HAND_R * (1 + (GREET.hand - 1) * ease(u / G.touch))); // 오른손이 비었으니 오른쪽 자리에서 나옴
    w.set(-OFF_REST.x, OFF_REST.y, OFF_REST.z);
    v.set(x + 0.012 * m, G.y + pump, m * (0.04 + 0.012 * hit)); off.parent.worldToLocal(v); w.lerp(v, ease((u + 0.12) / (G.touch + 0.12)));
    off.position.copy(w);
  }
}
export function greetEnd(c) {
  c.rig.set({ fwd: 0, side: 0, twist: 0, squash: 1, gaze: 0 }); c.rig.update();
  c.hands.off.position.copy(c.hands.rest); c.hands.off.scale.setScalar(HAND_R);
}

// 악수 장면 카메라: 손 가까이에서 시작해 물러나며 넓게. sx = 카메라 쪽(+1/-1, 내 편이 왼쪽에 오게), two = 2대2(탁구대 양옆에서 두 쌍)
export function greetCam(u, sx, two) {
  const k = ease(cl(u / GREET.len) ** 0.8), mix = (p, q) => p.map((n, i) => n + (q[i] - n) * k);
  return two ? { pos: mix([sx * 2.7, 1.6, 0.3], [sx * 3.7, 2.6, 0.2]), look: mix([sx * 0.7, 0.85, 0], [0, 0.95, 0]) }
    : { pos: mix([sx * 2.4, 1.05, 0.3], [sx * 3.2, 1.45, 0.1]), look: mix([sx * 1.1, 0.9, 0], [sx * 0.8, 0.98, 0]) };
}
