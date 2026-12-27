// 🚗 달리는 차의 모양 (village.md 26장): 길 높이·기울기 · 도는 바퀴 · 돌 때·밟을 때 몸이 쏠림 — 내 차(carDrive.js)와 남의 차(otherCars.js)가 같이 씀
import { nearRoad, walkY, BRIDGE, bridgeY } from './map.js';
import { PARK_K as K } from './carMesh.js';
import { fwd } from './roadNet.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function roadFloor(px, pz) { // 바퀴가 딛는 높이: 다리 · 찻길 · 연석 위
  if (pz > BRIDGE[1] - 2 && Math.abs(px) < 6) return bridgeY(pz) + 0.03;
  const n = nearRoad(px, pz); return n ? n.y + (n.d > 3.05 ? 0.13 + 0.14 * clamp((n.d - 4.2) / 0.5, 0, 1) /* 보도 끝 눈 둔덕에 한쪽 바퀴를 걸침 */ : 0.03) : walkY(px, pz);
}
// s = { x, z(뒷바퀴 가운데), yaw, v, turn } · v0 = 지난 장면의 빠르기
export function createPose(floor = roadFloor) {
  let y = 0, tip = 0, spin = 0, lean = 0, nod = 0, roll = 0, fresh = true;
  return {
    get y() { return y; }, get tip() { return tip; }, get nod() { return nod; }, get lean() { return lean - roll; } /* 탄 사람도 같이 돎 */, get pitch() { return tip + nod; },
    snap() { fresh = true; }, flat() { lean = nod = 0; }, bump() { nod = 0.05; },
    sway(s, wb, v0, dt) { // 돌 때 바깥으로 · 밟으면 앞이 들림
      lean += (clamp((s.v * s.v * Math.tan(s.turn)) / wb, -8, 8) * 0.009 - lean) * (1 - Math.exp(-dt * 6)); nod += (clamp((s.v - v0) / Math.max(dt, 1e-3), -12, 8) * 0.0035 - nod) * (1 - Math.exp(-dt * 7));
    },
    put(car, s, wb, dt, now) {
      const f = fwd(s.yaw), y0 = floor(s.x, s.z), y1 = floor(s.x + f[0] * wb, s.z + f[1] * wb), e = fresh ? 1 : 1 - Math.exp(-dt * 16), g = car.g; fresh = false;
      y += ((y0 + y1) / 2 - y) * e; tip += (Math.atan2(y1 - y0, wb) - tip) * e;
      g.position.set(s.x + (f[0] * wb) / 2, y, s.z + (f[1] * wb) / 2); g.rotation.set(tip, s.yaw, 0); g.scale.setScalar(K);
      spin -= (s.v * dt) / (car.wr * K); for (const w of car.wheels) w.m.rotation.set(spin, w.front ? s.turn : 0, 0);
      car.tilt.rotation.set(nod, 0, -lean); car.tilt.position.y = Math.abs(s.v) > 0.5 ? Math.sin(now * 31) * 0.006 : Math.sin(now * 46) * 0.003;
      roll = car.hop(dt); // 🛹 10강 점프
      g.updateMatrixWorld(true);
    },
  };
}
