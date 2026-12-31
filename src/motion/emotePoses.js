// 🦴 감정표현 새 동작 (docs/dev/motion.md 7장): 허리를 쓰는 몸 + 허리를 따라가는 손. 소품·효과·소리·시간은 emotes.js 표 그대로, 몸동작(pose)만 여기 것으로
// 아직 시안에서만 씀: playEmote(char, id, { bendy: BENDY[id] }) — 뼈대(char.rig)가 있는 캐릭터만
// c.bend({ fwd + = 숙임, side + = 오른쪽, twist + = 왼쪽, squash 작으면 웅크림, gaze 1 = 얼굴은 앞 }) · 손 자리는 가슴 기준(허리를 따라감) · 바닥을 짚을 땐 c.at
import * as THREE from 'three';
import { smoothstep } from '../util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cl = (x) => Math.max(0, Math.min(1, x));
const ramp = (a, s, d = 0.25) => smoothstep(cl((a - s) / d));
const bump = (a, s, d) => { const u = cl((a - s) / d); return Math.sin(Math.PI * u) ** 2; }; // s부터 d초 동안 0 → 1 → 0
const spring = (a, s, f = 16, d = 6) => (a < s ? 0 : Math.exp(-(a - s) * d) * Math.cos((a - s) * f)); // 확 갔다가 출렁이며 멈춤
const mix = (a, b, k) => a + (b - a) * k;

export const BENDY = {
  // 두 손을 배에 모으고 등을 둥글게 말며 깊이. 준비 때 살짝 폈다가
  bow: { pose(c, k) {
    c.body.position.z = 0.07 * k; // 엉덩이를 뒤로 빼 중심 잡기
    c.bend({ fwd: 1.2 * k - 0.16 * c.dip, squash: 1 - 0.03 * k, gaze: 1 - 0.95 * cl(k) });
    c.look(0, 0, -0.12 * k);
    c.L.to(V(-0.055, 0.7, -0.22)); c.R.to(V(0.055, 0.7, -0.235));
  } },

  // 왼팔(상체를 왼쪽으로 비틀며) → 오른팔 → 허리에 손 얹고 가슴 활짝. 포즈마다 움츠렸다가 '흡!'
  muscle: { pose(c, k, t) {
    const a = c.a, wa = ramp(a, 2.02, 0.2), lu = ramp(a, 0, 0.3), ru = ramp(a, 1.02, 0.2);
    const pre = bump(a, 0.8, 0.34) + bump(a, 1.8, 0.34); // 다음 포즈 전에 움츠림
    const pop = spring(a, 0.2) * (a < 0.9 ? 1 : 0) + spring(a, 1.2) * (a < 1.9 ? 1 : 0) + spring(a, 2.2); // 닿은 뒤 출렁
    const s = mix(mix(-1, 1, ru), 0, wa); // −1 왼팔 자랑 · +1 오른팔 자랑
    const puff = wa * (0.5 + 0.5 * Math.sin((a - 2.2) * 9)), shake = Math.sin(t * 38) * 0.008 * (1 - pre);
    c.bend({
      side: (0.3 * s * (1 - 0.6 * pre) + 0.06 * pop * s + shake) * k, twist: -0.5 * s * (1 - pre) * k,
      fwd: (-0.1 * (1 - wa) + 0.42 * pre - wa * (0.5 + 0.07 * puff + 0.12 * pop)) * k, squash: 1 + (-0.16 * pre + 0.05 * (1 - pre) + 0.05 * pop) * k - 0.08 * c.dip, gaze: 1,
    });
    c.body.rotation.z = 0.1 * s * k; // 엉덩이는 반대쪽으로 (짝다리)
    c.body.rotation.y = 0.65 * wa * k; // 가슴 펴기는 비스듬히 서야 정면 카메라에서도 보임 (얼굴은 앞)
    c.look((-0.55 * s * (1 - pre) - 0.6 * wa) * k, 0, (0.12 * wa - 0.2 * pre) * k); // 자랑하는 팔을 봄
    const HEAD = (q) => V(0.36 * q, 1.2, -0.04), WAIST = (q) => V(0.21 * q, 0.62, -0.07), sh = (q) => V(0.15 * q, 0.84, 0);
    c.R.set(a >= 1 ? 'fist' : 'ball');
    c.L.to(c.L.from.clone().lerp(HEAD(-1), lu).lerp(WAIST(-1), wa), [0, 0, -0.4 * (1 - wa)]);
    c.R.to(c.R.from.clone().lerp(HEAD(1), ru).lerp(WAIST(1), wa), [0, 0, 0.4 * (1 - wa) * ru]);
    c.elbow = [-1, 1].map((q) => sh(q).lerp(V(0.44 * q, 0.88, 0.02), q < 0 ? lu : ru).lerp(V(0.42 * q, 0.76, 0.06), wa));
    c.armW = [Math.max(lu, wa), Math.max(ru, wa)];
    const pulse = (s0) => ramp(a, s0 + 0.2, 0.2) * (1 + 0.06 * Math.sin(t * 30)) * (1 - 0.35 * wa);
    c.bulge = [pulse(0), pulse(1)];
  } },

  // 엉덩이는 오른쪽·왼쪽, 가슴은 반대로 남는 S자. 손가락은 하늘 ↔ 반대쪽 바닥 (마지막은 하늘에서 멈춤)
  disco: { pose(c, k, t) {
    const a = c.a, hip = a < 2.75 ? Math.sin(2 * Math.PI * a) : 1, beat = Math.abs(Math.cos(2 * Math.PI * Math.min(a, 2.75))); // 0.5초마다 엉덩이 쿡
    const up = smoothstep(cl(0.5 + 0.85 * hip)); // 1 = 하늘, 0 = 왼쪽 아래
    c.body.rotation.z = -0.24 * hip * k; // 아래쪽은 옆으로 눕고
    c.bend({ side: (-0.62 * hip) * k, twist: mix(0.5, -0.32, up) * k, fwd: mix(0.2, -0.2, up) * k, squash: 1 - (0.13 * beat) * k - 0.08 * c.dip, gaze: 1 }); // 허리에서 되꺾임
    c.R.to(V(mix(-0.2, 0.32, up), mix(0.62, 1.55, up ** 1.6), -0.08 - 0.26 * Math.sin(Math.PI * mix(0.25, 1, up))), [0, 0, mix(2.4, -0.38, up)]);
    c.L.to(V(-0.24, 0.66, -0.04), [0, 0, 0.3]); // 왼손은 허리
    c.look(mix(0.3, -0.4, up) * k, 0, mix(-0.2, 0.28, up) * k); // 손가락 끝을 따라 봄
    c.def.show(c, k, t);
  } },

  // 털썩 주저앉아 → 상체를 일으키며 두 손 번쩍 → 온몸으로 쾅 (3번) → 엎드려 흐느낌
  slump: { pose(c, k, t) {
    const a = c.a, f = ramp(a, 0, 0.3), P = 2.2 / 3, on = a > 0.3 && a < 2.5;
    const p = on ? ((a - 0.3) % P) / P : 1, up = f * (p < 0.68 ? smoothstep(p / 0.68) : 1 - ((p - 0.68) / 0.32) ** 3); // 천천히 들었다 쾅
    const hit = a > 1 ? Math.exp(-((a - 0.3) % P) * 14) * (a < 2.6 ? 1 : 0) : 0, sob = ramp(a, 2.55, 0.2) * Math.sin(t * 15);
    c.body.position.z = 0.16 * f * k;
    c.bend({ fwd: mix(1.25 + 0.012 * sob, 0.22, up) * f * k, side: 0.05 * Math.sin(a * 4) * up * k, squash: 1 - (mix(0.4, 0.34, up) + 0.06 * hit + 0.015 * sob) * f * k - 0.08 * c.dip, gaze: 1 - 0.75 * f * k });
    c.look(Math.sin(a * 11) * 0.28 * up * k, 0, mix(-0.1, 0.35, up) * f * k); // 고개를 젖히고 도리도리
    const hand = (q) => c.at((0.15 + 0.15 * up) * q, 0.05 + 0.98 * up, -0.52 + 0.24 * up);
    const from = (s, q) => s.from.clone().lerp(hand(q), f);
    c.L.to(from(c.L, -1)); c.R.to(from(c.R, 1));
  } },

  // 상체를 숙이고 달려와 → 깊이 웅크려 반대로 감았다가 → 활처럼 펴며 뛰어 돌고 → 쿵, 눌렸다가 가슴을 내밀며 쫙
  siu: { pose(c, k, t) {
    const a = c.a, L = 1.9, runW = 1 - ramp(a, 0.85, 0.2), go = a < 0.9 ? 0.8 * a / 0.9 : 0.8 + 0.2 * smoothstep(cl((a - 0.9) / 0.4));
    const crouch = ramp(a, 0.88, 0.28) * (1 - ramp(a, 1.24, 0.1)), p = cl((a - 1.3) / 0.6), air = a > 1.3 && a < L, step = Math.sin(a * Math.PI * 7);
    const arch = ramp(a, 1.26, 0.16) * (1 - ramp(a, L - 0.16, 0.16)); // 공중에서 활처럼
    const sq = a >= L ? bump(a, L - 0.09, 0.36) : 0, proud = ramp(a, L + 0.12, 0.2), pop = spring(a, L + 0.3, 14, 5), br = proud * Math.sin((a - L) * 5);
    const turn = smoothstep(p);
    c.body.rotation.y = Math.PI * turn + 0.45 * proud * k; // 마지막엔 살짝 비스듬히 (내민 가슴이 보이게)
    c.lift(((air ? 4 * p * (1 - p) : 0) + 0.06 * Math.abs(step) * runW) * k);
    c.body.position.z -= c.run * go * k;
    c.bend({
      fwd: (0.42 * runW + 0.85 * crouch - 0.62 * arch + 0.5 * sq - proud * (0.55 + 0.03 * br - 0.1 * pop)) * k,
      twist: (0.42 * step * runW - 0.8 * crouch + 0.55 * arch * (1 - p)) * k,
      squash: 1 + (-0.36 * crouch + 0.12 * arch - 0.36 * sq + 0.03 * pop) * k - 0.08 * c.dip, gaze: 1 - 0.5 * arch * k,
    });
    c.look(-0.4 * proud * k, 0, (0.2 * arch + 0.16 * proud - 0.2 * sq) * k);
    const up = ramp(a, 1.24, 0.16) * (1 - ramp(a, L - 0.14, 0.14)), down = ramp(a, L - 0.1, 0.14);
    const hand = (q, from) => from.clone().lerp(V(0.27 * q, 0.76, -0.06 + 0.2 * q * step), runW).lerp(V(0.27 * q, 0.62, 0.26), crouch).lerp(V(0.36 * q, 1.42, -0.02), up).lerp(V(0.46 * q, 0.5, 0.1), down);
    const rz = 0.5 * up * (1 - down) + 2.45 * down;
    c.L.to(hand(-1, c.L.from), [0, 0, rz]); c.R.to(hand(1, c.R.from), [0, 0, -rz]);
    c.def.show(c, k, t);
  } },

  // 공처럼 말아 부들부들 모으다가 → 펑! 가슴이 활짝 젖혀지며 두 팔이 벌어짐 → 젖힌 채 둥실
  charge: { pose(c, k, t) {
    const a = c.a, hold = ramp(a, 0, 0.35) * (1 - ramp(a, 0.98, 0.07)), tight = hold * cl(a), open = ramp(a, 0.98, 0.1), fl = ramp(a, 1.0, 0.7), pop = spring(a, 1.08, 12, 4);
    const shake = Math.sin(t * 70) * 0.014 * hold * (0.3 + a), wave = Math.sin(t * 2.4) * fl;
    c.lifted = (0.4 * fl + 0.04 * Math.sin(t * 3) * fl) * k;
    c.lift(c.lifted); c.body.position.x += shake * k;
    c.bend({ fwd: (0.45 * hold + 0.35 * tight - open * (0.52 + 0.24 * pop + 0.04 * wave)) * k, side: (shake * 3 + 0.07 * wave) * k, twist: 0.1 * wave * k, squash: 1 + (-0.2 * hold - 0.14 * tight + open * (0.06 + 0.06 * pop)) * k - 0.08 * c.dip, gaze: 1 - 0.35 * hold * k });
    c.look(0, 0, (-0.18 * hold + 0.22 * open) * k);
    const hand = (q) => V((0.1 + 0.03 * cl(a)) * q, 0.78, -0.27).lerp(V((0.44 + 0.06 * pop) * q, 0.86 + 0.03 * wave * q, 0.02), open);
    c.L.to(hand(-1), [0, 0, 0.3 + 0.7 * open]); c.R.to(hand(1), [0, 0, -0.3 - 0.7 * open]);
    c.def.show(c, k, t);
    const o = c.p.orb; // 기 덩어리는 두 손 사이 (가슴을 따라) → 펑 하면 사라짐
    o.position.copy(c.out(0, 0.79, -0.29)); o.scale.multiplyScalar(Math.max(0.001, 1 - open));
  } },
};
