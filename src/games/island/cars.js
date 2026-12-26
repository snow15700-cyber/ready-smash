// 새 광장 섬 — 외곽 찻길을 도는 차 (보기용, docs/dev/plaza/redesign.md). 차 모양 = 지금 게임의 09시 차 · 움직이는 규칙 = traffic.js
import * as THREE from 'three';
import { makeCar } from '../../arena-cars.js';
import { lightMat } from '../../arena-plaza.js';
import { createTraffic } from './traffic.js';

const K = 0.62; // 주차 빌딩 차와 같은 크기
export function makeRingCars(Y) {
  const group = new THREE.Group(), kinds = [['roadster', 0xd97706, 0, 1], ['pony', 0x10b981, 0.36, 1], ['santafe', 0x1d4ed8, 0.2, -1], ['sonata', 0x8b5cf6, 0.7, -1]], T = createTraffic(kinds.map(([, , s, dir]) => [s, dir]));
  kinds.forEach(([type, c], i) => { const g = new THREE.Group(), m = makeCar(type, c); m.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(lightMat) : lightMat(o.material); }); m.scale.setScalar(K); g.add(m); group.add(g); T.list[i].g = g; });
  // obs = 피할 것 (사람·내 차): plazaRide.js가 넣어 줌. yaw = 가는 쪽(0 = 북, 광장과 같음)
  const tick = (dt) => {
    T.tick(dt, api.obs);
    for (const c of T.list) {
      const y1 = Y(c.x + c.dx * 1.6, c.z + c.dz * 1.6), y0 = Y(c.x - c.dx * 1.6, c.z - c.dz * 1.6); c.y = (y0 + y1) / 2 + 0.05; c.yaw = Math.atan2(-c.dx, -c.dz) - Math.atan(c.slip);
      c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(Math.atan2(y1 - y0, 3.2), c.yaw, 0, 'YXZ');
    }
  };
  const api = { group, list: T.list, tick, push: T.push, obs: [] }; tick(0); return api;
}
