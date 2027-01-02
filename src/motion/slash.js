// ⚔️🤠☄️🌃 신화 탁구채 전용 치는 동작 (docs/dev/paddle-myth.md 7·8·10·11장): 탁구채 모델에 userData.slash('katana' | 'gun' | 'glove' | 'keytar')가 있을 때만 rally.js가 팔 자세를 여기서 받아 씀. 보기만 다름
// 자세 = 손 자리 H(가슴 기준 m) + 베는 면. phi = 베는 면의 기울기(0 = 위→아래, ±90° = 가로, ±180° = 아래→위), s = 그 면을 따라 돈 각도(0 = 칼끝이 위, -90° = 앞).
// s가 줄어드는 쪽으로만 베면 늘 칼날이 앞서 감. ed = 칼 몸통을 돌린 각(EDGE = 칼날이 앞, FLAT = 칼 면이 보임)
// **공이 떠나기(t0) 전까지는 모든 공 종류가 똑같음** — 무엇을 칠지 미리 보이면 난이도가 바뀜 (motion.md 5장)
import { Euler, Quaternion, Vector3 } from 'three';

const EDGE = -Math.PI / 2, FLAT = -0.38;
const K = (H, phi, s, ed = EDGE, psi = 0) => ({ H, phi, s, ed, psi });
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
const KATANA = {
  ready: READY, wind: WIND, up: SMASH_UP, bite, smashBite, cuts: CUTS, two: (U) => [0, U.gripY - 0.085, -0.4], guard: (U) => [0, U.gripY + 0.5, -0.4],
  // rally.js KINDS와 같은 뜻 (공에서 빨리 떨어져 나와야 베는 느낌이 남)
  kinds: {
    tok: { dist: 0.06, time: 0.12, stay: 0.16, back: 0.48, keep: 0 },
    pang: { dist: 0.16, time: 0.11, stay: 0.36, back: 0.8, keep: 0 },
    spin: { dist: 0.05, time: 0.13, stay: 0.3, back: 0.74, keep: 0, sweep: 0.2 },
    block: { dist: -0.04, time: 0.3, back: 0.62, keep: 0.7 },
    serve: { dist: 0.1, time: 0.12, stay: 0.2, back: 0.6, keep: 0 },
    smash: { dist: 0.16, time: 0.1, stay: 0.3, back: 0.65, keep: 0 },
  },
  shine: { tok: 0.35, pang: 1.25, spin: 1, block: 0, serve: 0.6, smash: 1.6 }, // 칼자국 세기
};

// 🤠 리볼버: 공을 총구로 쏨. psi = 좌우(+ = 왼쪽), s = 총구 위아래(+ = 위), ed = 손가락에 걸고 도는 각
const G = (H, psi, s, ed = 0, phi = 0) => K(H, phi, s, ed, psi);
const TAU = Math.PI * 2, GUP = G([0.22, 1.12, -0.06], 0.1, 1.35), gBite = (f, u) => G([0.2, 0.86, -0.2], 0, 0.16 + 0.2 * u), gSmash = G([0.1, 1, -0.28], 0, 0.3);
const GUN = {
  ready: G([0.25, 0.84, -0.18], 0.55, 0.42), wind: { 1: G([0.32, 0.94, -0.06], 0.1, 0.85), '-1': G([0.06, 0.94, -0.14], -0.1, 0.8) }, up: GUP, bite: gBite, smashBite: gSmash,
  cuts: {
    tok: () => [[0.05, G([0.2, 0.9, -0.18], 0, 0.62)], [0.16, G([0.2, 0.88, -0.24], 0, 0.3)]], // 짧게 툭 쏘고 바로 다시 겨눔
    pang: (f) => [[0.03, gBite(f, 1)], [0.09, G([0.28, 1.08, -0.06], -0.15, 1.5)], [0.36, G([0.32, 1.14, -0.02], -0.3, 1.8)]], // 크게 쏴서 총이 어깨 위로 튀어 오름
    spin: (f, sd, me, y = me ? 1.06 : 0.92, x = me ? 0.24 : 0.4) => [[0.06, G([0.14 + 0.14 * sd, y, -0.26], -0.5 * sd, 0.25, -TAU * 0.3)], [0.3, G([0.08 + x * sd, y, -0.24], -1.3 * sd, 0.2, -TAU * 1.85)], [0.38, G([0.08 + (x + 0.02) * sd, y, -0.22], -1.35 * sd, 0.25, -TAU * 2)]], // 옆으로 흘리며 손가락에 걸고 두 바퀴
    block: () => [[0.07, G([0.3, 0.92, -0.34], 1.5, 0.12)]], // 총열을 가로로 눕혀 막기 (안 쏨)
    serve: () => [[0.05, G([0.26, 0.92, -0.18], 0, 0.7)], [0.11, G([0.26, 0.89, -0.22], 0, 0.15)], [0.16, G([0.26, 0.91, -0.18], 0, 0.6)], [0.24, G([0.26, 0.89, -0.22], 0, 0.25)]], // 허리춤에서 반대 손으로 공이치기를 튕기며
    smash: (f, sd, me) => [[0.03, gSmash], [0.1, me ? G([0.2, 1.1, -0.36], 0, 1.25) : G([0.16, 1.24, -0.02], 0, 1.9)], [0.18, me ? G([0.22, 1.1, -0.34], 0.1, 1.35) : G([0.2, 1.24, 0], 0.1, 2)], [0.5, G([0.34, me ? 1.08 : 0.98, me ? -0.44 : -0.3], 1.3, 0.25, -TAU)]], // 두 손으로 쏘고 머리 뒤까지 젖혀졌다가, 한 바퀴 돌려 멈춤 (내 화면에선 카메라를 안 가리게 덜 젖힘)
  },
  two: () => [-0.03, 0.03, -0.01], guard: () => [0, 0.11, -0.28], fan: () => [0, 0.24, -0.06],
  kinds: {
    tok: { dist: 0.03, time: 0.1, stay: 0.18, back: 0.48, keep: 0 },
    pang: { dist: 0.02, time: 0.08, stay: 0.4, back: 0.82, keep: 0 },
    spin: { dist: 0.03, time: 0.12, stay: 0.4, back: 0.8, keep: 0, sweep: 0.14 },
    block: { dist: -0.04, time: 0.3, back: 0.62, keep: 0.7 },
    serve: { dist: 0.02, time: 0.08, stay: 0.26, back: 0.64, keep: 0 },
    smash: { dist: 0.02, time: 0.07, stay: 0.56, back: 0.9, keep: 0 },
  },
  shine: { tok: 0, pang: 1.5, spin: 0, block: 0, serve: 0, smash: 2 }, // 1부터 = 공이 떠날 때 큰 불꽃
  kick: { squash: 1.05, fwd: -0.42, side: 0.05, twist: -0.3, go: -0.1, oy: 0.1, oz: -0.05 }, // 스매시 반동으로 몸이 뒤로 젖혀짐
  spins: true,
};

// ☄️ 황금 건틀렛: 늘 주먹으로 침. s = 주먹이 나가는 쪽의 위아래(-90° = 똑바로 앞, 손등은 위), psi = 좌우(+ = 왼쪽), phi = 주먹 굴림(- = 손등이 바깥으로), ed = 1 주먹
const H = (pos, phi, s, ed = 1, psi = 0) => K(pos, phi, s, ed, psi);
const gvBite = (f, u, me) => H([0.2, 0.84, -0.3], 0, (me ? -0.95 : -1.42) - 0.12 * u), gvSmash = H([0.14, 1.02, -0.34], 0, -1.95);
const GLOVE = {
  ready: H([0.27, 0.82, -0.24], 0.1, -1.1, 1, 0.2), wind: { 1: H([0.4, 0.84, 0.02], 0.25, -1.3, 1, 0.1), '-1': H([0.06, 0.84, -0.04], -0.2, -1.3, 1, -0.05) }, up: H([0.38, 1.24, 0.02], 0, -0.7), upMe: H([0.16, 1.08, -0.36], 0, -0.75), bite: gvBite, smashBite: gvSmash, smashMe: H([0.16, 1.02, -0.36], 0, -0.95), // me = 내 화면에선 주먹 앞을 조금 들어 손목 구멍 대신 손등이 보이게
  cuts: {
    tok: (f, sd, me) => [[0.05, H([0.2, 0.98, -0.4], 0, me ? -1.05 : -1.6)], [0.17, H([0.25, 0.94, -0.26], 0.1, me ? -0.85 : -1.2, 1, 0.1)]], // 잽: 짧게 톡 지르고 바로 당김
    pang: (f, sd, me) => [[0.03, gvBite(f, 1, me)], [0.1, H([0.2, me ? 0.92 : 1.02, -0.62], me ? -0.35 : -0.75, me ? -0.85 : -1.5)], [0.38, H([0.2, me ? 0.94 : 1.04, -0.64], me ? -0.45 : -0.95, me ? -0.75 : -1.42)]], // 정권: 주먹을 비틀며 끝까지 쭉 지르고 버팀
    spin: (f, sd, me, y = me ? 1.0 : 0.94, x = me ? 0.18 : 0.36, z = me ? -0.5 : -0.34) => [[0.04, H([0.2 - 0.06 * sd, 0.84, -0.36], 0, me ? -1.1 : -1.5, 1, -0.35 * sd)], [0.16, H([0.1 + x * sd, y, z], (me ? -0.2 : 0.35) * sd, me ? -1.2 : -1.5, 1, -1.15 * sd)], [0.34, H([0.1 + (x + 0.05) * sd, y + 0.05, z + 0.06], (me ? -0.3 : 0.45) * sd, -1.2, 1, -1.5 * sd)]], // 훅: 거는 쪽으로 크게 휘둘러 침
    block: (f, sd, me) => [[0.07, H([0.38, me ? 0.9 : 0.94, -0.42], me ? 0.9 : -1.2, me ? -1.3 : -1.45, 1, me ? 1.2 : 1.45)]], // 팔뚝을 가로로 세워 손등으로 막음 (손등의 별과 보랏빛 방패가 양쪽에서 다 보임)
    serve: () => [[0.05, H([0.2, 0.84, -0.36], 0, -1.2)], [0.14, H([0.18, 1.06, -0.4], 0, -0.35)], [0.24, H([0.18, 1.1, -0.38], 0, -0.2)]], // 어퍼컷: 아래에서 위로 올려침
    smash: (f, sd, me) => [[0.06, me ? H([0.42, 1.12, -0.4], 0, -0.62, 1, -0.6) : H([0.2, 1.32, -0.46], 0, -1.95)], [0.3, me ? H([0.44, 1.08, -0.4], 0, -0.66, 1, -0.7) : H([0.22, 1.3, -0.46], 0, -2)], [0.5, H([0.3, 1.2, -0.3], 0, -0.9, 1, 0.1)]], // 위에서 내리꽂는 주먹 → 주먹을 들어 올림
  },
  two: () => null, guard: (U) => [0, U.gripY - 0.01, U.gripZ - 0.08], // 반대 손은 막을 때만 손목을 받침
  kinds: {
    tok: { dist: 0.05, time: 0.1, stay: 0.18, back: 0.48, keep: 0 },
    pang: { dist: 0.24, time: 0.12, stay: 0.4, back: 0.82, keep: 0 },
    spin: { dist: 0.05, time: 0.13, stay: 0.36, back: 0.78, keep: 0, sweep: 0.2 },
    block: { dist: -0.04, time: 0.3, back: 0.62, keep: 0.7 },
    serve: { dist: 0.03, time: 0.1, stay: 0.26, back: 0.64, keep: 0 },
    smash: { dist: 0.14, time: 0.1, stay: 0.52, back: 0.86, keep: 0 },
  },
  shine: { tok: 0.3, pang: 1.2, spin: 0.95, block: 0, serve: 0.6, smash: 1.6 }, // 별빛 꼬리 세기. 1부터 = 공이 떠날 때 주먹에서 별빛이 터짐
};

// 🌃 네온 키타: 평소엔 메고 연주(왼손이 건반 위), 칠 땐 넥을 쥐고 건반 면으로 침. s = 앞뒤 기울기(- = 앞으로), phi = 옆 기울기(+ = 몸통이 왼쪽으로), ed = 긴 축으로 굴림(0 = 건반이 상대 쪽, LAP = 메고 연주, -180° = 건반이 내 쪽)
const LAP = -1, N = (pos, phi, s, ed = 0, psi = 0) => K(pos, phi, s, ed, psi);
const ktBite = (f, u) => N([0.2 - 0.02 * f, 0.68, -0.34], 0.28 - 0.5 * f, -0.18 - 0.22 * u), ktSmash = N([0.14, 0.84, -0.36], 0.05, -0.8), ktPlay = N([0.3, 0.74, -0.28], 1.3, -0.12, LAP);
const KEYTAR = {
  ready: ktPlay, wind: { 1: N([0.38, 0.74, -0.1], -0.5, 0.3, -0.45), '-1': N([0.12, 0.74, -0.24], 0.95, 0.15, -0.45) }, up: N([0.16, 1.08, -0.06], 0.1, 0.7), upMe: N([0, 0.94, -0.46], -0.2, 0.1), bite: ktBite, smashBite: ktSmash,
  cuts: {
    tok: (f) => [[0.06, N([0.2 - 0.02 * f, 0.78, -0.34], 0.28 - 0.5 * f, -0.6)], [0.17, N([0.24, 0.78, -0.3], 0.4 - 0.5 * f, -0.3, -0.3)]], // 건반 하나를 톡: 짧게 까딱하고 바로 거둠
    pang: (f, sd, me) => [[0.03, ktBite(f, 1)], [0.13, N([f > 0 ? 0.02 : 0.36, me ? 0.9 : 1.0, -0.36], 0.75 * f, 0.1, -Math.PI * 0.6)], [0.38, N([f > 0 ? 0 : 0.38, me ? 0.92 : 1.04, -0.3], 1.0 * f, 0.3, -Math.PI)]], // 크게 올려 휘둘러 반대 어깨로 넘김. 돌아간 건반이 나에게 보임
    spin: (f, sd, me, y = me ? 0.98 : 0.94, x = me ? 0.3 : 0.1, w = me ? 0.06 : 0.16) => [[0.05, N([0.18, 0.7, -0.36], 0.3 - 0.4 * sd, -0.4, -0.4)], [0.18, N([x + w * sd, y, -0.34], (me ? -0.7 : -1.1) * sd, -0.35, -TAU * 0.6)], [0.36, N([x + (w + 0.04) * sd, y + 0.03, -0.32], (me ? -0.75 : -1.3) * sd, -0.25, -TAU)]], // 거는 쪽으로 쓸면서 긴 축으로 한 바퀴
    block: () => [[0.07, N([0.34, 0.94, -0.42], 1.52, -0.05)]], // 가로로 눕혀 두 손으로 받침 (커다란 홀로그램 건반이 펼쳐짐)
    serve: () => [[0.05, N([0.22, 0.72, -0.36], 0.35, -0.55)], [0.14, N([0.26, 0.86, -0.38], 0.7, -0.1, -0.5)], [0.26, N([0.3, 0.84, -0.32], 1.0, -0.1, LAP)]], // 퉁겨 올리고 그대로 메며 건반을 훑음
    smash: (f, sd, me) => [[0.06, N([0.14, 1.06, -0.4], 0.05, -1.1)], [0.22, N([0.15, 1.1, -0.38], 0.05, -1.0)], [0.44, N([0.32, me ? 0.94 : 1.06, -0.3], 0.95, -0.1, LAP)]], // 두 손으로 기타 내려치듯 → 튕겨 올려 다시 멤
  },
  two: (U) => [0, U.gripY + 0.085, U.gripZ], guard: (U) => [0.06, 0.36, U.gripZ], fan: (U, now) => U.keyAt(0.5 + 0.4 * Math.sin(now * 11), 0.03), idle: (U, now) => U.keyAt(0.5 + 0.22 * Math.sin(now * 1.7), 0.03 + 0.035 * Math.abs(Math.sin(now * 5.2))), // idle = 메고 있을 때 왼손은 건반 위
  kinds: {
    tok: { dist: 0.05, time: 0.1, stay: 0.18, back: 0.48, keep: 0 },
    pang: { dist: 0.16, time: 0.11, stay: 0.42, back: 0.84, keep: 0 },
    spin: { dist: 0.05, time: 0.13, stay: 0.4, back: 0.8, keep: 0, sweep: 0.18 },
    block: { dist: -0.04, time: 0.3, back: 0.62, keep: 0.7 },
    serve: { dist: 0.04, time: 0.1, stay: 0.28, back: 0.66, keep: 0 },
    smash: { dist: 0.12, time: 0.1, stay: 0.52, back: 0.88, keep: 0 },
  },
  shine: { tok: 0.45, pang: 1.3, spin: 0.95, block: 0, serve: 0.6, smash: 1.7 }, // 오선 꼬리 세기. 1부터 = 공이 떠날 때 소리 물결
  spins: true,
};
export const STYLES = { katana: KATANA, gun: GUN, glove: GLOVE, keytar: KEYTAR };

const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0), q3 = new Quaternion(), q1 = new Quaternion(), q2 = new Quaternion(), v = new Vector3(), hv = new Vector3();
const toQuat = (k, out) => out.setFromAxisAngle(Y, k.psi).multiply(q3.setFromAxisAngle(Z, k.phi)).multiply(q2.setFromAxisAngle(X, k.s));
const cl = (x) => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => K(a.H.map((x, i) => lerp(x, b.H[i], k)), lerp(a.phi, b.phi, k), lerp(a.s, b.s, k), lerp(a.ed, b.ed, k), lerp(a.psi, b.psi, k));
// 컷신·승리 포즈용(mythGlove.js): 같은 자세 값을 어깨 값으로. grip = 어깨에서 본 손 자리
export const key = (H, psi = 0, s = 0, ed = 0, phi = 0) => K(H, phi, s, ed, psi);
export { mix as mixKey };
export const armOf = (k, grip) => { toQuat(k, q1); const e = new Euler().setFromQuaternion(q1, 'YXZ'); v.set(...grip).applyQuaternion(q1); return { pos: [k.H[0] - v.x, k.H[1] - v.y, k.H[2] - v.z], rot: [e.x, e.y, e.z] }; };
function along(keys, a) { // 자세 표 따라가기: 처음엔 세게, 마지막 칸은 힘이 빠지며
  for (let i = 1; i < keys.length; i++) if (a < keys[i][0] || i === keys.length - 1) { const u = cl((a - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return mix(keys[i - 1][1], keys[i][1], i === keys.length - 1 ? 1 - (1 - u) ** 2 : u); }
}

// 팔 자세를 정해 c.arm에 넣음. i = { me, now, dt, h(치는 중), f, mode('ready'|'wind'|'strike'|'up'), u(휘두른 비율), rate, q(보통 탁구채 자세), old(그 자세를 쓰는 정도: 채팅 몸짓·다이빙), oldH(손 자리만) }
export function slashArm(c, M, i) {
  const U = c.paddleModel.userData, A = STYLES[U.slash], L = (M.sl ||= { q: toQuat(A.ready, new Quaternion()), H: new Vector3(...A.ready.H), ed: A.ready.ed, q0: new Quaternion(), H0: new Vector3(), on: false }), { h, now, f } = i;
  const grip = [0, U.gripY, U.gripZ ?? -0.4];
  let key = A.ready, k = 1 - Math.exp(-i.rate * i.dt), fast = false;
  M.off = null; U.power = 0;
  if (h && now < h.t0) {
    const smashUp = h.smash && i.mode === 'up';
    key = smashUp ? (i.me && A.upMe) || A.up : h.smash ? (i.me && A.smashMe) || A.smashBite : A.bite(f, cl((now - h.t) / Math.max(0.02, h.t0 - h.t)), i.me);
    if (h.smash) M.off = A.two(U);
    U.power = smashUp ? 0 : 0.5;
  } else if (h && now < h.t0 + (A.kinds[h.k].stay || A.kinds[h.k].time)) {
    if (h.cuts !== h.k) { h.cuts = h.k; h.keys = [[0, h.smash ? (i.me && A.smashMe) || A.smashBite : A.bite(f, 1, i.me)], ...A.cuts[h.k](f, h.sd || 1, i.me)]; }
    key = along(h.keys, now - h.t0); fast = true; U.power = A.shine[h.k];
    M.off = h.k === 'smash' ? (A.spins && now > h.t0 + 0.18 ? null : A.two(U)) : h.k === 'block' ? A.guard(U) : h.k === 'serve' && A.fan ? A.fan(U, now) : null;
  } else if (i.mode === 'up') { key = (i.me && A.upMe) || A.up; M.off = A.two(U); }
  else if (i.mode === 'wind') key = A.wind[f];
  else if (A.idle && !(i.old > 0 || i.oldH > 0)) M.off = A.idle(U, now);
  toQuat(key, q1); hv.set(...key.H);
  if (i.mode === 'strike' && !h) { // 상대: 치켜든 자리 → 공 (닿는 순간이 가장 빠르게)
    if (!L.on) { L.on = true; L.q0.copy(L.q); L.H0.copy(L.H); L.e0 = L.ed; }
    toQuat(A.bite(f, 0), q1); hv.set(...A.bite(f, 0).H); U.power = 0.5;
    L.q.copy(L.q0).slerp(q1, i.u * i.u); L.H.copy(L.H0).lerp(hv, i.u * i.u); L.ed = lerp(L.e0, A.bite(f, 0).ed, cl(i.u * 2));
  } else {
    if (A.spins && !fast) L.ed = Math.atan2(Math.sin(L.ed), Math.cos(L.ed)); // 돌린 바퀴 수를 거꾸로 되감지 않게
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
