// 🚗 직접 운전 한 걸음 (docs/dev/village.md 26장) — three 없음, 화면 없이 점검: node src/games/village/checkDrive.mjs
// s = { x, z, yaw, v, turn, stop, brakeOn } (자리 = 뒷바퀴 가운데)를 바로 고침 · k = { gas, brk, side(왼쪽 +1), off(내리려고 멈추는 중) } · wb = 앞뒤 바퀴 사이 · half = 차 폭의 절반
import { nearRoad, ROADS } from './map.js';
import { fwd, yawOf, adiff } from './roadNet.js';

// 느낌 숫자 (시작값 — 사용자가 타 보고 고침)
export const CAR = {
  max: 12, acc: 6.5, brake: 13, coast: 2.4, back: 4, // m/초 · m/초²
  steer: 0.66, side: 7.5, // 핸들 끝까지 꺾은 각(라디안) · 빠를 때 옆으로 버티는 힘(클수록 급하게 돎)
  curb: 14, rub: 0.25, // 연석: 정면으로 받을수록 빨리 멈춤 · 스치며 갈 때 살짝 느려짐
  cam: 7.2, pitch: 0.3, // 카메라 거리 · 내려다보는 각
  boost: 1.3, jetUp: 3, jetDown: 0.8, // 🔥 9강 부스터: 끝까지 데웠을 때 최고 빠르기 배수 · 다 데우는 초 · 떼면 식는 초 (carup.md 5-7)
};
export const TOP = CAR.max * CAR.boost; // 어떤 차든 이보다 빠를 수 없음
// 🔥 부스터 데우기: s.jet(켬) → s.j 0~1 (오래 누를수록 큼) → 지금 최고 빠르기 배수. 받는 쪽(carLink.js)도 같은 계산
export function heatUp(s, dt, go = true) { s.j = Math.min(1, Math.max(0, (s.j || 0) + (s.jet && go ? dt / CAR.jetUp : -dt / CAR.jetDown))); return 1 + (CAR.boost - 1) * s.j; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 달리는 찻길: 마을이 기본 · 새 광장 섬 = island/roads.js. lines = 길 이름 → 점들 · half = 길 폭의 절반 · loop = 끝이 없는 고리인가
// room(n, x, z) = 찻길 옆으로 더 나갈 수 있는 m (roadRoom.js, 지도를 다 지은 뒤 openRoom으로 켬)
let side = null; export const openRoom = (f) => { side = f; };
export const VILLAGE = { nearRoad, lines: ROADS, half: () => 3, loop: () => false, room: (n, x, z) => (side ? side(n, x, z) : 0) };

/* → 연석을 받은 세기(m/초, 0 = 안 받음) — 소리·흔들림용 */
export function driveStep(s, { gas, brk, side, off }, dt, wb, half, way = VILLAGE) {
  const nearRoad = way.nearRoad;
  const max = CAR.max * heatUp(s, dt, !brk && !off);
  if (gas) s.v += (s.v < 0 ? CAR.brake : CAR.acc * (1.15 - (0.85 * s.v) / max)) * dt;
  else if (brk && s.v > 0) { s.v = Math.max(0, s.v - CAR.brake * dt); s.stop = 0; }
  else if (brk && !off) { s.stop += dt; if (s.stop > 0.22) s.v = Math.max(-CAR.back, s.v - 5 * dt); }
  else s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), (off ? CAR.brake : CAR.coast) * dt);
  s.v = clamp(s.v, -CAR.back, max); s.brakeOn = brk && s.v >= 0;
  const lim = Math.min(CAR.steer, Math.atan((wb * CAR.side) / Math.max(1, s.v * s.v))); let want = side * lim;
  if (!side && s.v > 2) { // 핸들을 놓으면 앞쪽 길 방향으로 살짝 맞춤
    const f = fwd(s.yaw), n = nearRoad(s.x + f[0] * (wb + 1.5 + s.v * 0.45), s.z + f[1] * (wb + 1.5 + s.v * 0.45));
    if (n) { let a = yawOf(n.B[0] - n.A[0], n.B[1] - n.A[1]); if (Math.abs(adiff(a, s.yaw)) > Math.PI / 2) a += Math.PI; const e = adiff(a, s.yaw); if (Math.abs(e) < 0.9) want = clamp((e * wb) / (1.2 + s.v * 0.3), -lim, lim); }
  }
  s.turn += (want - s.turn) * (1 - Math.exp(-dt * (side ? 7 : 9)));
  const f0 = fwd(s.yaw); s.yaw += (s.v / wb) * Math.tan(s.turn) * dt; const f = fwd(s.yaw); s.x += ((f0[0] + f[0]) / 2) * s.v * dt; s.z += ((f0[1] + f[1]) / 2) * s.v * dt;
  // 달릴 수 있는 폭 안으로: 앞·뒤 바퀴 자리를 길 폭(+ 옆으로 더 나갈 수 있는 만큼 room) 안으로 밀어 넣고 차 방향을 다시 맞춤 (갈림길 모퉁이는 적어도 1m 넉넉히)
  const F = [s.x + f[0] * wb, s.z + f[1] * wb], B = [s.x, s.z], go = Math.sign(s.v); let hit = false, into = 0; // into = 연석 쪽으로 파고드는 정도 (0 나란히 ~ 1 정면)
  for (const q of [F, B]) {
    const n = nearRoad(...q); if (!n) continue;
    const n2 = nearRoad(q[0], q[1], n.id), L = way.half(n.id) - half - 0.05 + Math.max(way.room?.(n, q[0], q[1]) || 0, clamp((7 - (n2?.d ?? 99)) / 3, 0, 1)); if (n.d <= L) continue;
    hit = true; into = Math.max(into, (go * (f[0] * (q[0] - n.x) + f[1] * (q[1] - n.z))) / n.d);
    const m = Math.min(n.d - L, (Math.abs(s.v) * 1.5 + 4) * dt) / n.d; /* 가까운 길이 바뀌어 폭이 갑자기 좁아져도 툭 튀지 않고 스르륵 밀려 들어옴 */ q[0] += (n.x - q[0]) * m; q[1] += (n.z - q[1]) * m;
  }
  if (!hit) return 0;
  s.yaw = yawOf(F[0] - B[0], F[1] - B[1]); const g = fwd(s.yaw); s.x = (F[0] + B[0]) / 2 - (g[0] * wb) / 2; s.z = (F[1] + B[1]) / 2 - (g[1] * wb) / 2;
  // 빠르기는 '닿은 각도'로만 줄임. (움직인 거리 ÷ 시간으로 구하면 자투리 시간(0.001초)에 값이 튀어 급정거함 — 12/23)
  const was = Math.abs(s.v); into = Math.min(1, into); s.v *= Math.exp(-dt * (CAR.rub + CAR.curb * (1 - Math.sqrt(1 - into * into))));
  if (into < 0.7) s.turn *= Math.exp(-dt * 5 * into); // 비스듬히 닿으면 핸들이 살짝 풀려 연석을 따라감
  if (gas && s.v >= 0 && s.v < 2) { // 연석을 받고도 W를 누르면 차머리를 돌려 빠져나옴: 가까운 길 방향으로 · 정면이면 누른 핸들 쪽 · 길 끝(다리 차단기)이면 되돌아 나옴
    const n = nearRoad(...F), l = way.lines[n.id], end = !way.loop(n.id) && [l[0], l.at(-1)].some((q) => Math.hypot(q[0] - n.x, q[1] - n.z) < 0.6) && !((nearRoad(n.x, n.z, n.id)?.d ?? 99) < 3);
    let e;
    if (end) { const a = Math.hypot(l[0][0] - n.x, l[0][1] - n.z) < 0.6 ? l[1] : l.at(-2); e = adiff(yawOf(a[0] - n.x, a[1] - n.z), s.yaw); if (side && Math.abs(e) > 1 && Math.sign(e) !== side) e = side * (Math.PI * 2 - Math.abs(e)); }
    else { e = adiff(yawOf(n.B[0] - n.A[0], n.B[1] - n.A[1]), s.yaw); if (Math.abs(e) > Math.PI / 2) e -= Math.sign(e) * Math.PI; if (side && Math.abs(e) > 1.2 && Math.sign(e) !== side) e += side * Math.PI; }
    s.yaw += clamp(e, -1.6 * dt, 1.6 * dt); s.v = Math.max(s.v, 0.8);
  }
  return into * was;
}
