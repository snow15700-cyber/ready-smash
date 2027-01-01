// 🦴 동작 = 자세(열쇠 장면)를 이어 붙인 것 (docs/dev/motion.md). 새 동작은 자세 표만 적으면 됨
// 자세 값: 허리 fwd·side·twist·squash·gaze (bend.js) · 몸 전체 up(뜨기 m)·go(앞으로 m)·x(오른쪽으로 m)·roll(오른쪽으로 눕기)
//   탁구채 손: ay(좌우 돌리기)·ap(위아래)·ar(손목 돌리기)·ax·ayy·az(어깨 자리에서 옮기기 m) · 반대 손: ox·oy·oz(평소 자리에서 옮기기 m)
// how: 그 자세로 가는 빠르기 — 'io' 부드럽게 · 'in' 점점 빠르게(치기) · 'out' 확 갔다가 천천히(마무리)
const REST = { fwd: 0, side: 0, twist: 0, squash: 1, gaze: 1, up: 0, go: 0, x: 0, roll: 0, ay: -0.35, ap: -0.3, ar: 0, ax: 0, ayy: 0, az: 0, ox: 0, oy: 0, oz: 0 };
const EASE = { io: (u) => u * u * (3 - 2 * u), in: (u) => u * u, out: (u) => 1 - (1 - u) ** 3, lin: (u) => u };
const READY = { squash: 0.95, fwd: 0.16 };

export const MOTIONS = {
  bow: { name: '인사', len: 3, keys: [
    { t: 0 }, { t: 0.35 }, { t: 1.0, fwd: 0.95, gaze: 0.12, go: -0.04, ay: 0.1, ap: -1.2, ayy: -0.05, oz: 0.06, oy: -0.04 }, { t: 1.5, fwd: 0.95, gaze: 0.12, go: -0.04, ay: 0.1, ap: -1.2, ayy: -0.05, oz: 0.06, oy: -0.04 }, { t: 2.2 }, { t: 3 }] },
  arch: { name: '젖히기', len: 2.6, keys: [
    { t: 0 }, { t: 0.3 }, { t: 0.9, fwd: -0.6, gaze: 0.3, ay: -0.9, ap: 0.5, ox: -0.1, oy: 0.2, oz: 0.1 }, { t: 1.4, fwd: -0.6, gaze: 0.3, ay: -0.9, ap: 0.5, ox: -0.1, oy: 0.2, oz: 0.1 }, { t: 2.0 }, { t: 2.6 }] },
  twist: { name: '비틀기', len: 3.2, keys: [
    { t: 0 }, { t: 0.7, twist: -0.85, side: 0.12 }, { t: 1.0, twist: -0.85, side: 0.12 }, { t: 1.8, twist: 0.85, side: -0.12 }, { t: 2.2, twist: 0.85, side: -0.12 }, { t: 2.9 }, { t: 3.2 }] },
  swing: { name: '탁구 스윙', len: 2, paddle: true, keys: [
    { t: 0, ...READY }, { t: 0.25, ...READY },
    { t: 0.62, squash: 0.88, fwd: 0.2, side: 0.16, twist: -0.8, ay: -0.55, ap: -0.55, az: 0.02, ox: 0.06, oy: 0.1, oz: -0.12 }, // 웅크리며 모으기
    { t: 0.72, how: 'in', squash: 1.02, fwd: 0.24, side: 0, twist: 0.12, ay: 0.2, ap: -0.1, az: -0.1, ox: 0, oy: 0.04 }, // 치는 순간
    { t: 0.86, how: 'out', squash: 1.04, fwd: 0.14, side: -0.12, twist: 0.8, ay: 0.55, ap: 0.4, az: -0.04, ox: -0.06, oy: -0.04, oz: 0.14 }, // 끝까지
    { t: 1.0, squash: 1.02, fwd: 0.12, side: -0.1, twist: 0.74, ay: 0.5, ap: 0.36, ox: -0.05, oz: 0.12 }, { t: 1.5, ...READY }, { t: 2, ...READY }] },
  spike: { name: '배구 스파이크 맛보기', len: 2.6, paddle: false, tall: true, keys: [
    { t: 0, ...READY }, { t: 0.25, ...READY },
    { t: 0.6, squash: 0.8, fwd: 0.4, ap: -1.3, ay: -0.2, oz: 0.2, oy: -0.1 }, // 웅크리기
    { t: 0.95, how: 'out', up: 0.55, go: 0.12, squash: 1.06, fwd: -0.62, twist: -0.6, side: 0.1, ap: 1.9, ay: -0.1, az: 0.04, ox: 0.08, oy: 0.42, oz: -0.2 }, // 뜨면서 활처럼
    { t: 1.05, up: 0.58, go: 0.15, squash: 1.06, fwd: -0.66, twist: -0.65, side: 0.1, ap: 2.0, ay: -0.1, az: 0.04, ox: 0.08, oy: 0.44, oz: -0.2 },
    { t: 1.17, how: 'in', up: 0.52, go: 0.2, squash: 1.04, fwd: 0.35, twist: 0.25, ap: 0.95, ay: 0.05, az: -0.08, oy: 0.1 }, // 내리치기
    { t: 1.28, how: 'out', up: 0.4, go: 0.22, fwd: 0.8, twist: 0.6, ap: -0.9, ay: 0.35, oz: 0.16, oy: -0.05 },
    { t: 1.48, how: 'in', up: 0, go: 0.24, squash: 0.98, fwd: 0.5, twist: 0.3, ap: -0.9, ay: 0.2 },
    { t: 1.58, how: 'out', up: 0, go: 0.24, squash: 0.8, fwd: 0.45, ap: -0.8 }, { t: 2.1, ...READY }, { t: 2.6, ...READY }] },
};

export function poseAt(motion, t) {
  const K = motion.keys, out = {};
  let i = 0; while (i < K.length - 2 && K[i + 1].t <= t) i++;
  const a = K[i], b = K[i + 1], u = EASE[b.how || 'io'](Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))));
  for (const k in REST) { const p = a[k] ?? REST[k], q = b[k] ?? REST[k]; out[k] = p + (q - p) * u; }
  return out;
}

// 자세를 캐릭터에 입히기. amt = 허리를 쓰는 세기(0 = 안 휨: 지금처럼 통째로 기울기만)
export function applyPose(char, rig, p, amt = 1) {
  const m = (v) => v * amt;
  rig.set({ fwd: m(p.fwd), side: m(p.side), twist: m(p.twist), squash: 1 + (p.squash - 1) * amt, gaze: amt ? p.gaze : 0 });
  char.body.position.set(p.x, p.up, -p.go);
  char.body.rotation.set(amt ? 0 : -p.fwd * 0.45, amt ? 0 : p.twist * 0.3, amt ? -p.roll : -p.side * 0.5);
  char.arm.rotation.order = 'YXZ';
  char.arm.rotation.set(p.ap, p.ay, p.ar);
  char.arm.position.set(0.19 + p.ax, 0.98 + p.ayy, p.az);
  const r = char.hands.rest;
  char.hands.off.position.set(r.x + p.ox, r.y + p.oy, r.z + p.oz);
  rig.update();
}
// 채 가운데 자리 (장면 기준) — 총구 위치처럼 소품을 채에 붙일 때
export function bladeAt(c, out) { c.group.updateMatrixWorld(true); return c.arm.localToWorld(out.set(0, 0.15, -0.4)); }

// 지금 자세(경기 몸동작)에 p를 k만큼 섞음 (컷신 cutPose.js · 맞은 사람 finishPose.js). p.yaw = 몸 전체 돌기, keep = 몸 자리·방향은 안 건드림
export function blendPose(ch, p, k, keep = false) {
  if (k <= 0) return;
  const rig = ch.rig, n = rig.now, mix = (a, b) => a + (b - a) * k, r = ch.arm.rotation, a = ch.arm.position, b = ch.body, h = ch.hands;
  rig.set({ fwd: mix(n.fwd, p.fwd), side: mix(n.side, p.side), twist: mix(n.twist, p.twist), squash: mix(n.squash, p.squash), gaze: mix(n.gaze, p.gaze) });
  rig.update();
  if (!keep) { b.position.set(p.x * k, mix(b.position.y, p.up), mix(b.position.z, -p.go)); b.rotation.set(0, (p.yaw || 0) * k, mix(b.rotation.z, -p.roll)); }
  r.order = 'YXZ'; r.set(mix(r.x, p.ap), mix(r.y, p.ay), mix(r.z, p.ar));
  a.set(mix(a.x, 0.19 + p.ax), mix(a.y, 0.98 + p.ayy), mix(a.z, p.az));
  if (h && !h.holding) h.off.position.set(mix(h.off.position.x, h.rest.x + p.ox), mix(h.off.position.y, h.rest.y + p.oy), mix(h.off.position.z, h.rest.z + p.oz));
}
