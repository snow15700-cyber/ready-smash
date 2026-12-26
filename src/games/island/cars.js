// 새 광장 섬 — 외곽 찻길을 도는 차 (보기용, docs/dev/plaza/redesign.md). 차 모양 = 지금 게임의 09시 차
import * as THREE from 'three';
import { makeCar } from '../../arena-cars.js';
import { lightMat } from '../../arena-plaza.js';

const K = 0.62, V = 7.5; // 주차 빌딩 차와 같은 크기 · 초속 m
export function makeRingCars(q, Y) {
  const group = new THREE.Group(), n = q.length - 1, len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const L = len[n], at = (s, side) => { s = ((s % L) + L) % L; let i = 1; while (len[i] < s) i++; const t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1), a = q[i - 1], b = q[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * t - dz * side, a[1] + (b[1] - a[1]) * t + dx * side, dx, dz]; };
  const list = [['roadster', 0xd97706, 0, 1], ['pony', 0x10b981, 0.36, 1], ['santafe', 0x1d4ed8, 0.2, -1], ['sonata', 0x8b5cf6, 0.7, -1]].map(([type, c, s, dir]) => { const g = new THREE.Group(), m = makeCar(type, c); m.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(lightMat) : lightMat(o.material); }); m.scale.setScalar(K); g.add(m); group.add(g); return { g, s: s * L, dir, x: 0, z: 0, yaw: 0, y: 0 }; });
  const tick = (dt) => { for (const c of list) { c.s += c.dir * V * dt; const p = at(c.s, 1.2 * c.dir), f = at(c.s + c.dir * 1.6, 1.2 * c.dir), b = at(c.s - c.dir * 1.6, 1.2 * c.dir), y1 = Y(f[0], f[1]), y0 = Y(b[0], b[1]); c.x = p[0]; c.z = p[1]; c.y = (y0 + y1) / 2 + 0.05; c.yaw = Math.atan2(f[0] - b[0], f[1] - b[1]); c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(Math.atan2(y1 - y0, 3.2), c.yaw + Math.PI, 0, 'YXZ'); } };
  tick(0); return { group, list, tick, length: L };
}
