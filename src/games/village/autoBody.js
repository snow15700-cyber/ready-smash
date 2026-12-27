// 🚙 스스로 다니는 보기용 차의 모습 — 09시 차 6종의 순정(1강) 모양 (겨울 마을 autoCars.js · 광장 섬 island/cars.js가 같이 씀)
//  그림자는 차 밑에 붙은 부드러운 그늘(carMesh.js shade): 광장 그림자는 렉을 줄이려고 가끔만 다시 그려서(main.js shadowT) 움직이는 차를 못 따라감 (12/27 사용자)
import { HOME_CARS } from '../home/homeCars.js';
import { PARK_K as K, rideCar } from './carMesh.js';
import { createPose } from './carPose.js';

export const KINDS = HOME_CARS.map((c) => c.id);
export const pick = (list, rnd = Math.random) => list[Math.floor(rnd() * list.length)];
const FADE = 0.35, SHADE = { size: [1.75, 1, 1.36], up: 0.11, dark: 0.62 }; // 붙은 그림자: 차보다 조금 크게 번짐 · 찻길 바닥에 안 묻히는 높이 · 진하기

/* → { id, car, alpha, put(c, dt, now, want 0~1, night 0~1), hide(), dispose() } · c = 규칙 쪽 차 { x, z, dx, dz, v, slip } → c.y·c.yaw도 채움 */
export function autoBody(id, parent, floor) {
  const car = rideCar(id), P = createPose(floor), wb = car.axle * 2 * K, s = { x: 0, z: 0, yaw: 0, v: 0, turn: 0 }; let last = null, v0 = 0;
  car.g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.castChecked = o.userData.noCast = true; for (const m of [].concat(o.material)) m.userData.ao = true; } }); // 광장이 그림자·지붕 눈을 붙이지 않게
  car.glass.color.set(0x16222f); parent.add(car.g); car.shade.scale.set(...SHADE.size); car.shade.position.y = SHADE.up;
  const B = {
    id, car, alpha: 0,
    put(c, dt, now, want, night) {
      B.alpha += Math.max(-dt / FADE, Math.min(dt / FADE, want - B.alpha)); if (last === null) { P.snap(); s.turn = 0; v0 = c.v; }
      const yaw = Math.atan2(-c.dx, -c.dz) - Math.atan(c.slip || 0), d = last === null ? 0 : Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)); last = yaw;
      if (dt > 0) s.turn += (Math.max(-0.6, Math.min(0.6, c.v > 0.4 ? Math.atan((wb * d) / dt / c.v) : s.turn)) - s.turn) * (1 - Math.exp(-dt * 8));
      s.yaw = yaw; s.v = c.v; s.x = c.x + (Math.sin(yaw) * wb) / 2; s.z = c.z + (Math.cos(yaw) * wb) / 2;
      P.sway(s, wb, v0, dt); P.put(car, s, wb, dt, now); c.yaw = yaw; c.y = car.g.position.y; c.g = car.g; c.a = B.alpha;
      car.fade(B.alpha); car.glass.opacity = 0.86 * B.alpha; /* 빈 운전석이 안 보이게 짙은 유리 */ car.shade.material.opacity = SHADE.dark * B.alpha; car.night(night); car.brake(c.v < 0.1 || c.v < v0 - 2 * dt); v0 = c.v; car.g.visible = B.alpha > 0.02;
    },
    show() { B.alpha = 1; }, hide() { last = null; B.alpha = 0; car.fade(0); car.g.visible = false; },
    dispose() { car.dispose(); },
  };
  B.hide(); return B;
}
