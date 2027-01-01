// 🎬 전설 스매시 컷신 몸동작 (docs/dev/motion.md 9장 · smash.md 4장). 보기만 다름: 판정·공 길·시간표는 그대로
// 자세 표(값의 뜻 = poses.js)만 적으면 됨. 시각은 각 컷신 파일의 시간표(WT_*)와 같은 값을 씀
//   hit = 채 가운데가 진짜 공에 닿는 순간(없으면 공에 안 맞춤, back = 공에서 이만큼 뒤에 겨눔 m · lead = 몇 초 전부터 몇 초 전까지 다가가나) · extra = 떨림·흔들림처럼 시각으로 계산하는 것
// 무대가 끝나면(출발 0.62초 전) 경기 몸동작(rally.js)으로 돌아가 진짜로 한 번 휘두름
import { Matrix4, Vector3 } from 'three';
import { bladeAt, poseAt } from './poses.js';
import { ST } from '../smashCutSamurai.js';
import { WT_W } from '../smashCutWestern.js';
import { WT_B } from '../smashCutBakery.js';
import { WT_F } from '../smashCutFishing.js';
import { WT_N, laneAt, steerAt } from '../smashCutNeon.js';
import { WT_M } from '../smashCutMeteor.js';
import { WT_T } from '../smashCutTriangle.js';
import { WT_P } from '../smashCutPrism.js';

const ARM = [0.19, 0.98, 0]; // 어깨 자리 (rally.js와 같음)
const cl = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const lin = (x, a, b) => cl((x - a) / (b - a));
const bump = (e, at, up, down) => (e < at ? cl(1 - (at - e) / up) : 1 - ease((e - at) / down));

// 공용 자세: 평소 · 활처럼 젖혀 모으기 · 치는 순간 · 끝까지 휘두르기
const EASY = { fwd: 0.06 };
const WIND = { squash: 1.05, fwd: -0.5, side: 0.16, twist: -0.85, ay: -0.5, ap: 0.75, ayy: 0.12, az: 0.06, ox: 0.06, oy: 0.36, oz: -0.2 };
const HIT = { squash: 1.02, fwd: 0.34, twist: 0.2, ay: 0.05, ap: -0.1, oy: 0.04 };
const DONE = { squash: 0.9, fwd: 0.62, side: -0.18, twist: 1.0, ay: 0.55, ap: -0.55, ox: -0.05, oy: -0.06, oz: 0.2 };
const REST2 = { ...DONE, squash: 0.94, fwd: 0.5, twist: 0.85 };
const LOW = { squash: 0.8, fwd: 0.42, side: 0.1, twist: -0.45, ay: -0.5, ap: -0.7, ayy: -0.1, ox: -0.04, oy: -0.1, oz: 0.12 };
const swing = (hit, up = 0) => [{ ...HIT, t: hit, how: 'in', up: up * 0.5 }, { ...DONE, t: hit + 0.15, how: 'out' }, { ...REST2, t: hit + 0.6 }];

// 발도: 몸을 왼쪽으로 감고 채를 왼쪽 허리에
const IAI = { squash: 0.8, fwd: 0.5, side: -0.1, twist: 0.75, gaze: 1, ay: 0.95, ap: -0.55, ax: -0.3, ayy: -0.34, az: -0.08, ox: -0.02, oy: -0.12, oz: -0.1 };
const IAI_UP = { squash: 0.98, fwd: 0.08, side: -0.04, twist: 0.5, ay: 0.95, ap: -0.55, ax: -0.3, ayy: -0.3, az: -0.08, ox: -0.02, oy: -0.1, oz: -0.1 };
const CUT = { squash: 0.84, fwd: 0.5, side: 0.22, twist: -0.95, gaze: 0.4, ay: -0.75, ap: -0.15, ax: 0.08, ayy: -0.08, ox: -0.08, oy: 0.06, oz: 0.14 };
// 총잡이
const HOLSTER = { squash: 0.96, fwd: -0.1, side: 0.14, twist: -0.18, ay: -0.3, ap: -1.05, ax: 0.05, ayy: -0.26, az: 0.06, ox: -0.05, oy: -0.02, oz: 0.05 };
const AIM = { squash: 0.97, fwd: -0.06, side: 0.06, twist: -0.5, ay: 0.5, ap: 0, ax: -0.06, ayy: -0.06, az: -0.16, ox: 0.02, oy: -0.1, oz: 0.24 };
// 지붕 위 파도타기
const SURF = { squash: 0.86, fwd: 0.26, twist: -0.45, ay: -0.5, ap: 0.1, ax: 0.06, ox: -0.14, oy: 0.14, oz: -0.06, up: 0.22 };
const SKY = { squash: 1.06, fwd: -0.52, side: 0.06, twist: -0.15, gaze: 0.35, ay: -0.1, ap: 1.05, ayy: 0.14, az: 0.02, ox: 0.04, oy: 0.52, oz: -0.16 };

const P = {
  // ❄️ 얼음 길: 낮게 웅크려 기운을 끌어올림 → 수정이 맺힐 때 활처럼 젖힘 → '쨍!'에 내리침
  winter: { hit: 2.05, keys: [{ t: 0, ...EASY }, { t: 0.15, ...EASY }, { t: 0.6, ...LOW }, { t: 0.95, ...LOW, squash: 0.78 }, { t: 1.55, ...WIND }, { t: 1.9, ...WIND, fwd: -0.62, twist: -1 }, ...swing(2.05)],
    extra: (p, e) => { p.ay += Math.sin(e * 43) * 0.03 * lin(e, 1.3, 1.9); } },
  // ⚔️ 발도 자세로 웅크림 → (사라짐) → 벤 자세로 나타나 천천히 일어서며 허리에 채를 거둠 → '찰칵'에 고개 숙임
  samurai: { keys: [{ t: 0, ...EASY }, { t: ST.zoom, ...EASY }, { t: ST.stage, ...IAI, squash: 0.94, fwd: 0.24 }, { t: 0.85, ...IAI }, { t: ST.land - 0.12, ...IAI, squash: 0.74, fwd: 0.62, twist: 0.95 }, { t: ST.land, how: 'in', ...CUT },
    { t: ST.back + 0.08, ...CUT }, { t: 2.2, ...IAI_UP, twist: 0.3, ay: 0.5 }, { t: ST.click - 0.06, ...IAI_UP }, { t: ST.click, how: 'in', ...IAI_UP, squash: 0.95, fwd: 0.2, gaze: 0.5 }, { t: 2.6, ...IAI_UP, fwd: 0.14, gaze: 0.6 }] },
  // 🤠 허리춤에 손 → '뎅' 채를 빙글 돌려 뽑아 옆으로 서서 겨눔 → '탕!' 반동에 뒤로 휘청
  western: { hit: WT_W.shot, back: 0.24, lead: [0.24, 0.1], keys: [{ t: 0, ...EASY }, { t: 0.3, ...EASY }, { t: WT_W.stage, ...HOLSTER }, { t: 1.1, ...HOLSTER, side: 0.2 }, { t: WT_W.bell, ...HOLSTER, squash: 0.9, fwd: 0.12 }, { t: WT_W.shot - 0.12, how: 'out', ...AIM }, { t: WT_W.shot, ...AIM },
    { t: WT_W.shot + 0.05, how: 'out', ...AIM, fwd: -0.5, twist: -0.75, ap: 0.95, ayy: 0.1, az: 0.08, oy: 0.06 }, { t: WT_W.shot + 0.36, ...AIM, fwd: -0.12, ap: 0.3 }, { t: 2.6, ...AIM, fwd: -0.04, ap: 0.5, ayy: -0.02 }],
    extra: (p, e) => { if (e < WT_W.bell) p.ay += Math.sin(e * 18) * 0.08 * lin(e, WT_W.stage - 0.1, WT_W.stage); else p.ap += Math.PI * 2 * ease(lin(e, WT_W.bell, WT_W.shot - 0.12)); } },
  // 🍳 리듬 타며 요리 → 톡·톡 달걀 깨기 → 웅크렸다 웍질하며 뜀 → '캉!'
  bakery: { hit: WT_B.hit, keys: [{ t: 0, ...EASY }, { t: WT_B.zoom, ...EASY }, { t: WT_B.stage, squash: 0.94, fwd: 0.24, ay: 0, ap: -0.1, az: -0.04, ox: 0.06, oy: 0.06, oz: -0.14 }, { t: WT_B.sizzle, squash: 0.94, fwd: 0.3, ay: 0, ap: -0.1, az: -0.04, ox: 0.06, oy: 0.06, oz: -0.14 }, { t: WT_B.toss - 0.14, ...LOW, twist: -0.1 },
    { t: WT_B.toss + 0.16, how: 'out', ...WIND, up: 0.12 }, { t: WT_B.hit - 0.09, ...WIND, fwd: -0.6, up: 0.1 }, ...swing(WT_B.hit, 0.05)],
    extra: (p, e) => {
      const tap = bump(e, WT_B.tap1, 0.1, 0.14) + bump(e, WT_B.tap2, 0.1, 0.16) * 1.15, k = lin(e, WT_B.zoom, WT_B.stage) * (1 - lin(e, WT_B.sizzle, WT_B.toss - 0.14)), shake = lin(e, WT_B.sizzle, 1.45) * (1 - lin(e, 1.6, 1.72));
      p.squash -= 0.07 * tap + 0.02 * k * (1 - Math.cos(e * 16)); p.fwd += 0.16 * tap; p.oy -= 0.07 * tap; p.side += Math.sin(e * 8) * 0.1 * k + Math.sin(e * 30) * 0.06 * shake;
    } },
  // 🎣 고양이들 토스에 맞춰 좌우로 통통 → 마지막 토스에 웅크렸다 점프 → '팡!!'
  fishing: { hit: WT_F.hit, keys: [{ t: 0, ...EASY }, { t: WT_F.zoom, ...EASY }, { t: WT_F.stage, squash: 0.94, fwd: 0.16, oy: 0.1, oz: -0.08 }, { t: WT_F.toss3, squash: 0.94, fwd: 0.16, oy: 0.1, oz: -0.08 }, { t: WT_F.cat, ...LOW, squash: 0.76 },
    { t: WT_F.cat + 0.2, how: 'out', ...WIND, up: 0.3 }, { t: WT_F.hit - 0.08, ...WIND, fwd: -0.62, up: 0.3 }, ...swing(WT_F.hit, 0.3)],
    extra: (p, e) => {
      const k = lin(e, WT_F.stage, WT_F.stage + 0.15) * (1 - lin(e, WT_F.toss3 + 0.05, WT_F.cat)), w = Math.cos(((e - WT_F.toss1) / (WT_F.toss2 - WT_F.toss1)) * Math.PI); // 토스마다 반대쪽으로
      p.side += w * 0.3 * k; p.twist += w * 0.25 * k; p.squash -= 0.07 * w * w * k; p.up += 0.07 * (1 - w * w) * k;
    } },
  // 🌃 차 지붕에서 파도타기(꺾을 때마다 기울기) → 부스터 점프, 활처럼 → '부스터!!'
  neon: { hit: WT_N.hit, keys: [{ t: 0, ...EASY }, { t: WT_N.zoom, ...EASY }, { t: WT_N.stage, ...SURF }, { t: WT_N.jump - 0.16, ...SURF }, { t: WT_N.jump, ...SURF, squash: 0.74, fwd: 0.45 },
    { t: WT_N.jump + 0.2, how: 'out', ...WIND, up: 0.56 }, { t: WT_N.hit - 0.08, ...WIND, fwd: -0.64, up: 0.46 }, ...swing(WT_N.hit, 0.4)],
    extra: (p, e, c) => {
      const s = steerAt(e, c.sx) * -c.f, k = 1 - lin(e, WT_N.jump - 0.1, WT_N.jump); // 화면 기준 → 몸 기준
      p.x += laneAt(e, c.sx) * -c.f * (1 - lin(e, WT_N.jump, WT_N.hit)); p.side -= s * 1.3 * k; p.roll -= s * 0.35 * k; p.squash += Math.sin(e * 24) * 0.015 * k * lin(e, WT_N.zoom, WT_N.stage); p.oy += Math.abs(s) * 0.4 * k;
    } },
  // ☄️ 하늘로 두 손을 뻗어 떨며 버팀 → 별이 부서질 때 움찔 → 온몸으로 끌어내림
  meteor: { hit: WT_M.hit, keys: [{ t: 0, ...EASY }, { t: WT_M.snap, ...EASY }, { t: WT_M.beam + 0.12, how: 'out', ...SKY }, { t: WT_M.shatter - 0.05, ...SKY, fwd: -0.64 }, { t: WT_M.shatter + 0.06, how: 'out', ...SKY, squash: 0.96, fwd: -0.4 }, { t: WT_M.throwAt - 0.08, ...SKY, squash: 1.08, fwd: -0.68, twist: -0.5 }, ...swing(WT_M.hit)],
    extra: (p, e) => { const k = lin(e, WT_M.beam, WT_M.shatter) * (1 - lin(e, WT_M.throwAt - 0.1, WT_M.throwAt)); p.ap += Math.sin(e * 48) * 0.04 * k; p.side += Math.sin(e * 37) * 0.025 * k; } },
  // △ 셋이 돌며 안쪽으로 기울기 → 뛰어올라 활처럼 → 가운데로 한꺼번에 내리침 (자리·도는 방향은 smashCutTriangle.js)
  triangle: { keep: true, keys: [{ t: 0, ...EASY }, { t: WT_T.snap, ...EASY }, { t: WT_T.stage, ...LOW }, { t: WT_T.spin + 0.3, squash: 0.9, fwd: 0.36, side: 0.36, twist: -0.5, ay: -0.5, ap: 0, ox: -0.1, oy: 0.12 }, { t: WT_T.leap - 0.1, ...LOW, side: 0.3, squash: 0.76 },
    { t: WT_T.leap + 0.2, how: 'out', ...WIND }, { t: WT_T.hit - 0.1, ...WIND, fwd: -0.66 }, ...swing(WT_T.hit)] },
  // 👁️ 떠올라 두 팔을 벌려 모음 → 젖혔다가 → 빔을 앞으로 밀어냄
  prism: { keep: true, keys: [{ t: 0, ...EASY }, { t: WT_P.zoom, ...EASY }, { t: WT_P.stage + 0.35, squash: 1.03, fwd: -0.2, ay: -0.9, ap: 0.2, ox: -0.12, oy: 0.16 }, { t: WT_P.beam - 0.12, squash: 1.06, fwd: -0.5, gaze: 0.8, ay: -1.1, ap: 0.3, ox: -0.16, oy: 0.24, oz: 0.1 },
    { t: WT_P.beam + 0.03, how: 'in', squash: 0.94, fwd: 0.36, ay: 0.3, ap: 0.05, az: -0.12, ox: 0.16, oy: 0.1, oz: -0.28 }, { t: 2.6, squash: 0.95, fwd: 0.28, ay: 0.3, ap: 0.05, az: -0.1, ox: 0.16, oy: 0.1, oz: -0.26 }] },
};
export const hasCutBody = (kind) => !!P[kind];

const blade = new Vector3(), to = new Vector3(), m4 = new Matrix4();
// 매 프레임, rallyPose 다음·컷신 그리기 전. c = 컷신 상태(smashCut.js cur), ch = 움직일 캐릭터(친 사람·팀원)
// 처음 0.12초와 무대가 끝난 뒤 0.12초는 경기 자세와 섞어서 툭 바뀌지 않게
export function cutBody(c, ch, e, D) {
  const M = P[c.kind], rig = ch.rig, end = D - 0.62;
  if (!M || !rig) return;
  const k = ease(e / 0.12) * (1 - ease((e - end) / 0.12));
  if (k <= 0) return;
  const p = poseAt(M, Math.max(0, e));
  M.extra?.(p, e, c);
  const n = rig.now, mix = (a, b) => a + (b - a) * k, r = ch.arm.rotation, a = ch.arm.position;
  rig.set({ fwd: mix(n.fwd, p.fwd), side: mix(n.side, p.side), twist: mix(n.twist, p.twist), squash: mix(n.squash, p.squash), gaze: mix(n.gaze, p.gaze) });
  rig.update();
  if (!M.keep) { ch.body.position.set(p.x * k, mix(ch.body.position.y, p.up), mix(ch.body.position.z, -p.go)); ch.body.rotation.set(0, 0, mix(ch.body.rotation.z, -p.roll)); }
  r.order = 'YXZ'; r.set(mix(r.x, p.ap), mix(r.y, p.ay), mix(r.z, p.ar));
  a.set(mix(a.x, ARM[0] + p.ax), mix(a.y, ARM[1] + p.ayy), mix(a.z, ARM[2] + p.az));
  const h = ch.hands;
  if (h && !h.holding) h.off.position.set(mix(h.off.position.x, h.rest.x + p.ox), mix(h.off.position.y, h.rest.y + p.oy), mix(h.off.position.z, h.rest.z + p.oz));
  // 치는 순간엔 채 가운데를 진짜 공 자리로 (점점 빨라져 닿고, 금방 놓아줌)
  const [l0, l1] = M.lead || [0.1, 0];
  const w = M.hit ? (e < M.hit ? lin(e, M.hit - l0, M.hit - l1) ** 2 : 1 - ease((e - M.hit - 0.02) / 0.12)) : 0;
  if (w > 0) {
    bladeAt(ch, blade); m4.copy(rig.chest.matrixWorld).invert();
    to.set(c.p[0], c.p[1], c.p[2] - c.f * (M.back || 0.03)).applyMatrix4(m4).sub(blade.applyMatrix4(m4));
    if (to.length() > 0.5) to.setLength(0.5);
    a.addScaledVector(to, w);
  }
}
