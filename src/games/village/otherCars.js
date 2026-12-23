// 🚗 남이 모는 차 그리기 (docs/dev/village.md 26-12의 3-1): 받은 몸(carLink.js)을 굴려 차를 놓고, 그 사람 캐릭터를 운전석에 앉힘
//  가까운 NEAR대만 자세히(바퀴·유리·불빛), 나머지는 한 덩어리(그리기 1번) · FAR m 밖은 안 그림 · 서로·사람은 통과 (12/23 사용자 확정)
import { rideCar, PARK_K } from './carMesh.js';
import { HOME_CAR } from '../home/homeCars.js';
import { createSeat } from './carSeat.js';
import { createPose } from './carPose.js';
import { adiff } from './roadNet.js';
import { carCenter, lostCar, rollCar, startCar } from './carLink.js';

const NEAR = 4, FAR = 90, SNAP = 9; // 자세히 그리는 수 · 보이는 거리 m · 이보다 어긋나면 바로 옮김 m
const NIGHT = { night: 1, dusk: 0.55 };

// c = 그 사람 캐릭터. b는 carLink cleanCar의 몸
export function createOtherCar(scene, c) {
  let car = null, b = null, ox = 0, oz = 0, oy = 0, v0 = 0; const S = createSeat(c), P = createPose(), s = { x: 0, z: 0, yaw: 0, v: 0, turn: 0 };
  return {
    get b() { return b; }, get car() { return car; }, d: 0,
    // 새 소식: 늦은 만큼(age ms) 앞으로 감고, 화면과의 차이는 살살 없앰
    set(q, age, now) {
      const id = Object.hasOwn(HOME_CAR, q.id) ? q.id : 'roadster', first = !b;
      if (car?.id !== id) { if (car) { S.off(0); car.dispose(); } car = rideCar(id); scene.add(car.g); S.on(car); P.snap(); }
      startCar(q, car.axle * 2 * PARK_K, car.half * PARK_K); rollCar(q, age / 1000); q.at = q.heard = now;
      ox = s.x - q.x; oz = s.z - q.z; oy = adiff(s.yaw, q.yaw); if (first || Math.hypot(ox, oz) > SNAP) { ox = oz = oy = 0; v0 = q.v; P.snap(); }
      b = q;
    },
    reseat() { S.on(car); }, // 옷·탁구채를 바꿔 입음
    tick(dt, now, t) { // → 차 가운데 [x, z]
      lostCar(b, t); rollCar(b, (t - b.at) / 1000); b.at = t;
      const e = Math.exp(-dt * 4); ox *= e; oz *= e; oy *= e;
      s.x = b.x + ox; s.z = b.z + oz; s.yaw = b.yaw + oy; s.v = b.v; s.turn = b.turn;
      P.sway(s, b.wb, v0, dt); v0 = b.v; P.put(car, s, b.wb, dt, now);
      car.brake(b.brakeOn || Math.abs(b.v) < 0.1); S.steer(b.turn);
      return carCenter({ ...s, wb: b.wb });
    },
    get yaw() { return s.yaw; },
    sit() { S.place(P.pitch, s.yaw, P.lean, false); }, // 캐릭터 몸 움직임을 정한 뒤
    dispose() { if (car) { S.off(s.yaw); car.dispose(); } S.dispose(); car = b = null; },
  };
}
// 가까운 차부터 자세히: list = [{ ride, d(나와의 거리) }]
export function shareDetail(list, sky) {
  const n = NIGHT[sky] || 0; list.sort((p, q) => p.d - q.d);
  list.forEach(({ ride, d }, i) => { ride.car.g.visible = d < FAR; ride.car.low(i >= NEAR); ride.car.night(n); });
}
