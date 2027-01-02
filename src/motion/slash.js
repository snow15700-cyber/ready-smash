// ⚔️ 칼로 베기 (docs/dev/paddle-myth.md 7장): 탁구채 모델에 userData.slash가 있을 때만 rally.js가 팔 자세를 여기서 받아 씀. 보기만 다름
// 자세 = 손 자리 H(가슴 기준 m) + 베는 면. phi = 베는 면의 기울기(0 = 위→아래, ±90° = 가로, ±180° = 아래→위), s = 그 면을 따라 돈 각도(0 = 칼끝이 위, -90° = 앞).
// s가 줄어드는 쪽으로만 베면 늘 칼날이 앞서 감. ed = 칼 몸통을 돌린 각(EDGE = 칼날이 앞, FLAT = 칼 면이 보임)
// **공이 떠나기(t0) 전까지는 모든 공 종류가 똑같음** — 무엇을 칠지 미리 보이면 난이도가 바뀜 (motion.md 5장)
import { Quaternion, Vector3 } from 'three';

const EDGE = -Math.PI / 2, FLAT = -0.38;
const K = (H, phi, s, ed = EDGE) => ({ H, phi, s, ed });
const READY = K([0.25, 0.8, -0.3], 0.42, -0.4, FLAT);
const WIND = { 1: K([0.36, 0.96, -0.12], -0.5, 0.35, -0.85), '-1': K([0, 0.95, -0.2], 0.8, 0.25, -0.85) }; // 1 = 포핸드(오른쪽 어깨 위), -1 = 백핸드(왼쪽 어깨 위)
const SMASH_UP = K([0.1, 1.36, -0.06], -0.08, 0.8); // 머리 위로 치켜듦
const bite = (f, u) => K([0.2, 0.85, -0.42], -0.75 * f, -0.95 - 0.25 * u); // 공에 닿아 파고드는 중
const smashBite = K([0.1, 0.95, -0.42], -0.1, -0.85);
// 공 종류마다 다른 베기: [공이 떠난 뒤 초, 자세]. f = 포핸드 1·백핸드 -1, sd = 스핀 거는 쪽
const CUTS = {
  tok: (f) => [[0.09, K([0.2, 0.93, -0.3], -0.3 * f, -1.15, -1.1)]], // 손목만 톡 끊고 칼끝을 겨눔
  pang: (f) => [[0.03, K([0.18, 0.84, -0.42], -2.3 * f, -1.2)], [0.12, K([f > 0 ? -0.2 : 0.42, 1.04, -0.34], -2.5 * f, -2.7)], [0.36, K([f > 0 ? -0.24 : 0.46, 1.08, -0.3], -2.5 * f, -2.95)]], // 크게 올려베기
  spin: (f, sd, me, y = me ? 1.02 : 0.92) => [[0.03, K([0.16, 0.86, -0.42], 1.5 * sd, -1.1)], [0.16, K([0.06 + 0.4 * sd, y, -0.3], 1.57 * sd, -2.75)], [0.3, K([0.06 + 0.44 * sd, y, -0.26], 1.57 * sd, -2.95)]], // 낮게 가로베기
  block: () => [[0.07, K([0.34, 0.92, -0.42], 1.45, -0.1, -0.9)]], // 칼을 눕혀 막기
  serve: (f) => [[0.1, K([-0.08 * f, 0.94, -0.3], -1.15 * f, -2.3)]], // 비스듬히 스쳐 베기
  smash: (f) => [[0.07, K([0.12, 1.06, -0.36], -0.35 * f, -1.05)], [0.3, K([0.14, 1.06, -0.3], -0.35 * f, -0.72)]], // 정수리부터 내려베고 칼끝을 겨눈 채 멈춤 (더 내리면 탁구대를 뚫음)
};
// rally.js KINDS와 같은 뜻 (공에서 빨리 떨어져 나와야 베는 느낌이 남)
export const SLASH = {
  tok: { dist: 0.06, time: 0.12, stay: 0.16, back: 0.48, keep: 0 },
  pang: { dist: 0.16, time: 0.11, stay: 0.36, back: 0.8, keep: 0 },
  spin: { dist: 0.05, time: 0.13, stay: 0.3, back: 0.74, keep: 0, sweep: 0.2 },
  block: { dist: -0.04, time: 0.3, back: 0.62, keep: 0.7 },
  serve: { dist: 0.1, time: 0.12, stay: 0.2, back: 0.6, keep: 0 },
  smash: { dist: 0.16, time: 0.1, stay: 0.3, back: 0.65, keep: 0 },
};
const SHINE = { tok: 0.35, pang: 1.25, spin: 1, block: 0, serve: 0.6, smash: 1.6 }; // 칼자국 세기

const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), q1 = new Quaternion(), q2 = new Quaternion(), v = new Vector3(), hv = new Vector3();
const toQuat = (k, out) => out.setFromAxisAngle(Z, k.phi).multiply(q2.setFromAxisAngle(X, k.s));
const cl = (x) => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => K(a.H.map((x, i) => lerp(x, b.H[i], k)), lerp(a.phi, b.phi, k), lerp(a.s, b.s, k), lerp(a.ed, b.ed, k));
function along(keys, a) { // 자세 표 따라가기: 처음엔 세게, 마지막 칸은 힘이 빠지며
  for (let i = 1; i < keys.length; i++) if (a < keys[i][0] || i === keys.length - 1) { const u = cl((a - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return mix(keys[i - 1][1], keys[i][1], i === keys.length - 1 ? 1 - (1 - u) ** 2 : u); }
}

// 팔 자세를 정해 c.arm에 넣음. i = { me, now, dt, h(치는 중), f, mode('ready'|'wind'|'strike'|'up'), u(휘두른 비율), rate, q(보통 탁구채 자세), old(그 자세를 쓰는 정도: 채팅 몸짓·다이빙), oldH(손 자리만) }
export function slashArm(c, M, i) {
  const U = c.paddleModel.userData, L = (M.sl ||= { q: toQuat(READY, new Quaternion()), H: new Vector3(...READY.H), ed: FLAT, q0: new Quaternion(), H0: new Vector3(), on: false }), { h, now, f } = i;
  const grip = [0, U.gripY, -0.4];
  let key = READY, k = 1 - Math.exp(-i.rate * i.dt), fast = false;
  M.off = null; U.power = 0;
  if (h && now < h.t0) {
    const smashUp = h.smash && i.mode === 'up';
    key = smashUp ? SMASH_UP : h.smash ? smashBite : bite(f, cl((now - h.t) / Math.max(0.02, h.t0 - h.t)));
    if (h.smash) M.off = U.gripY - 0.085;
    U.power = smashUp ? 0 : 0.5;
  } else if (h && now < h.t0 + (SLASH[h.k].stay || SLASH[h.k].time)) {
    if (h.cuts !== h.k) { h.cuts = h.k; h.keys = [[0, h.smash ? smashBite : bite(f, 1)], ...CUTS[h.k](f, h.sd || 1, i.me)]; }
    key = along(h.keys, now - h.t0); fast = true; U.power = SHINE[h.k];
    M.off = h.k === 'smash' ? U.gripY - 0.085 : h.k === 'block' ? U.gripY + 0.5 : null;
  } else if (i.mode === 'up') { key = SMASH_UP; M.off = U.gripY - 0.085; }
  else if (i.mode === 'wind') key = WIND[f];
  toQuat(key, q1); hv.set(...key.H);
  if (i.mode === 'strike' && !h) { // 상대: 치켜든 자리 → 공 (닿는 순간이 가장 빠르게)
    if (!L.on) { L.on = true; L.q0.copy(L.q); L.H0.copy(L.H); L.e0 = L.ed; }
    toQuat(bite(f, 0), q1); hv.set(...bite(f, 0).H); U.power = 0.5;
    L.q.copy(L.q0).slerp(q1, i.u * i.u); L.H.copy(L.H0).lerp(hv, i.u * i.u); L.ed = lerp(L.e0, EDGE, cl(i.u * 2));
  } else {
    L.on = false; if (fast) k = 1 - Math.exp(-90 * i.dt);
    L.q.slerp(q1, k); L.H.lerp(hv, k); L.ed += (key.ed - L.ed) * k;
  }
  const r = c.arm.rotation, pos = c.arm.position; r.order = 'YXZ';
  q1.copy(L.q); hv.copy(L.H);
  if (i.old > 0 || i.oldH > 0) { // 채팅 몸짓·몸 날리기: 보통 탁구채 자세를 섞음
    r.set(i.q.ap, i.q.ay, i.q.ar); q2.setFromEuler(r);
    v.set(...grip).applyQuaternion(q2); v.x += 0.19 + i.q.ax; v.y += 0.98 + i.q.ayy; v.z += i.q.az;
    hv.lerp(v, Math.max(i.old, i.oldH)); q1.slerp(q2, i.old);
  }
  r.setFromQuaternion(q1, 'YXZ');
  pos.copy(hv).sub(v.set(...grip).applyQuaternion(q1));
  U.setEdge?.(L.ed);
}
