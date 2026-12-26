// 새 광장 섬 — 외곽 찻길을 도는 차 (보기용, docs/dev/plaza/redesign.md). 차 모양 = 지금 게임의 09시 차 · 움직이는 규칙 = traffic.js
import * as THREE from 'three';
import { makeCar } from '../../arena-cars.js';
import { lightMat } from '../../arena-plaza.js';
import { createTraffic } from './traffic.js';

const K = 0.62; // 주차 빌딩 차와 같은 크기
export function makeRingCars(Y) {
  const own = (q) => { const m = lightMat(q).clone(); m.transparent = true; return m; }, group = new THREE.Group(), kinds = [['roadster', 0xd97706, 0, 1], ['pony', 0x10b981, 0.36, 1], ['santafe', 0x1d4ed8, 0.2, -1], ['sonata', 0x8b5cf6, 0.7, -1]], T = createTraffic(kinds.map(([, , s, dir]) => [s, dir]));
  kinds.forEach(([type, c], i) => { const g = new THREE.Group(), m = makeCar(type, c); m.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); }); m.scale.setScalar(K); g.add(m); group.add(g); Object.assign(T.list[i], { g, a: 1 }); });
  // 스르륵 (a 0~1): 재질은 차마다 따로 = 처음부터 투명 가능으로 만들어 둠 (바꿀 때 멈칫하지 않게)
  const fade = (c, a) => { if (a === c.a) return; c.a = a; c.g.visible = a > 0.02; c.g.traverse((o) => { if (o.isMesh) for (const q of [].concat(o.material)) q.opacity = (q.userData.op0 ??= q.opacity) * a; }); };
  // obs = 피할 것 (사람·내 차): plazaRide.js가 넣어 줌. yaw = 가는 쪽(0 = 북, 광장과 같음)
  const tick = (dt) => {
    T.tick(dt, api.obs); const off = api.duo; // 둘 이상이 달리면 모두 비킴(보기용 차는 저마다 다른 곳에 있어서) · 남의 차가 다가오면 그 차만 잠깐 사라짐
    for (const c of T.list) fade(c, Math.min(1, Math.max(0, c.a + (off || api.obs.some((o) => o.move && Math.hypot(o.x - c.x, o.z - c.z) < 8) ? -dt : dt) / 0.35)));
    for (const c of T.list) {
      const y1 = Y(c.x + c.dx * 1.6, c.z + c.dz * 1.6), y0 = Y(c.x - c.dx * 1.6, c.z - c.dz * 1.6); c.y = (y0 + y1) / 2 + 0.05; c.yaw = Math.atan2(-c.dx, -c.dz) - Math.atan(c.slip);
      c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(Math.atan2(y1 - y0, 3.2), c.yaw, 0, 'YXZ');
    }
  };
  const api = { group, list: T.list, tick, push: T.push, obs: [], duo: false, solid: () => T.list.filter((c) => c.a > 0.6) }; tick(0); return api;
}
