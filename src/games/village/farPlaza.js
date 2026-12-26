// 🔗 겨울 마을에서 멀리 보이는 광장 (docs/dev/village.md 25장 3단계): 마을 문 앞 돌다리 → 바다 건너 진짜 광장을 찍은 그림(낮·밤, scripts/plaza-far-pic.cjs)
// 걷는 곳은 다리 앞쪽(BRIDGE 끝 GATE)까지, 그 뒤는 보기만. 다리는 마을 덩어리('far')에 합쳐져 그리기 0번 추가 · 차단기 막대 1번 · 그림 1번
import * as THREE from 'three';
import { ROAD, BRIDGE, bridgeY } from './map.js';
import { farPicture } from './farPic.js';
import { SEASON_XMAS } from '../../xmas/flag.js';
import { ISLE } from '../island/flag.js';

const PIC = ISLE ? { n: 'isle', w: 132, z: 1, y: 10 } : { n: 'plaza', w: 114, z: 14, y: 8.5 }; // 🏗️ 새 광장 섬 : 옛 광장 — 그림 이름·폭 m·가운데 [z, 높이] (scripts/plaza-far-pic.cjs와 짝)
const END = 334, K = 1.35, W = PIC.w * K, TOP = bridgeY(END); // 다리 끝 z · 그림 크기 배수(멀어도 알아보게) · 그림 폭 m · 섬 땅 높이
const half = (z) => 1 - 0.42 * Math.max(0, Math.min(1, (z - 140) / (END - 140))); // 섬 쪽 다리 폭으로 조금씩 좁아짐

export function farPlaza(night) { // 그림: 섬 다리 입구(광장 z 2.4)가 다리 끝(x 0)에 오게
  const o = farPicture(...['day', 'night'].map((t) => `${PIC.n}${SEASON_XMAS ? '' : '-w'}-${t}`), { w: W, h: W / 3, night, haze: '0.3', shore: null, ends: 0, dim: 0 });
  o.name = 'farPlaza'; o.rotation.y = Math.PI; o.position.set(-(PIC.z - 2.4) * K, TOP + PIC.y * K, END); return o;
}

// 돌다리: 난간·옆면·교각 전부 + 걷는 길(ROADS.plaza) 뒤로 이어지는 길바닥. lamps에 가로등, boxes에 걷기 막는 곳을 더함
export function farBridge(P, C, lamps, boxes) {
  const pos = [], col = [], c = new THREE.Color(), w = ROAD.half + ROAD.walk, zs = [];
  for (let z = BRIDGE[0] - 1; z < BRIDGE[1] - 2; z += 3) zs.push(z); for (let z = BRIDGE[1] - 1; z < END - 2; z += 5) zs.push(z); zs.push(END); // 걷는 길바닥(ROADS.plaza)은 BRIDGE 끝 1m 앞까지
  const quad = (a, b, d, e, hex) => { c.set(hex); for (const p of [a, b, d, a, d, e]) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < zs.length - 1; i++) {
    const a = zs[i], b = zs[i + 1], ya = bridgeY(a), yb = bridgeY(b), ha = half(a), hb = half(b), walk = b <= BRIDGE[1] - 1;
    const A = (o, d) => [o * ha, ya + d, a], B = (o, d) => [o * hb, yb + d, b], flat = (o0, o1, d, hex) => quad(A(o0, d), B(o0, d), B(o1, d), A(o1, d), hex); // o0 < o1 = 위를 봄
    if (!walk) { const g1 = ROAD.half - 0.55; flat(-g1, g1, 0.02, C.asphalt); flat(-ROAD.half, -g1, 0.02, C.slush); flat(g1, ROAD.half, 0.02, C.slush); if (i % 2) flat(-0.08, 0.08, 0.05, C.line); for (const s of [-1, 1]) flat(...(s < 0 ? [-w, -ROAD.half] : [ROAD.half, w]), ROAD.curb, C.walk); }
    for (const s of [-1, 1]) {
      const wall = (o, d0, d1, hex, right) => (right ? quad(A(o, d0), A(o, d1), B(o, d1), B(o, d0), hex) : quad(A(o, d0), B(o, d0), B(o, d1), A(o, d1), hex)); // right = +x 쪽을 봄
      wall(s * w, 0, 0.92, C.stone, s < 0); wall(s * (w + 0.42), -1.1, 0.92, C.stone2, s > 0); flat(s * w - (s < 0 ? 0.5 : 0.08), s * w + (s < 0 ? 0.08 : 0.5), 0.98, C.bank);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  P.frame(0, 0, 0); P.put('far', g, null);
  for (let z = BRIDGE[0] + 6, i = 0; z < END - 6; z += 17, i++) { // 교각 + 걷는 곳 뒤 가로등
    const y = bridgeY(z), h = y + 2.6, k = half(z); P.box('far', (w + 1.1) * 2 * k, h, 2, C.stone2, 0, y - 0.9 - h / 2, z); P.box('far', (w + 1.4) * 2 * k, 0.45, 2.6, C.stone, 0, y - 1.15, z);
    if (z > BRIDGE[1] + 6) lamps.push([(i % 2 ? 1 : -1) * 4.4 * k, y + 0.1, z]);
  }
  // 🚧 걷는 곳 끝: 돌기둥 + 내려진 차단기 + 🚫 그림판 (섬 쪽 입구 farVillage.js와 짝, 앞에서 [광장으로])
  const z = BRIDGE[1] + 2.6, y = bridgeY(z); for (const s of [-1, 1]) {
    P.box('far', 1, 2, 1, C.stone, s * 4.5, y + 1, z); P.box('far', 1.24, 0.22, 1.24, C.bank, s * 4.5, y + 2.1, z);
    P.box('glow', 0.3, 0.42, 0.3, C.glow, s * 4.5, y + 2.42, z); P.light(s * 4.5, y + 2.45, z);
  }
  const n = 13, L = 8, f = z - 0.1; P.frame(0, 0, 0); for (let i = 0; i < n; i++) P.box('bar', L / n, 0.24, 0.14, i % 2 ? 0xf7f4ee : 0xd8342c, -(L / n) * (i + 0.5), 0, 0);
  P.box('bar', L, 0.06, 0.18, C.bank, -L / 2, 0.15, 0); P.box('bar', L, 0.1, 0.1, C.wood, -L / 2, -0.55, 0);
  const disc = (r, hex, d) => P.put('bar', new THREE.CircleGeometry(r, 24), hex, -L / 2, 0, -0.09 - d, Math.PI); disc(0.55, 0xffffff, 0); disc(0.48, 0xd8342c, 0.015); P.box('bar', 0.62, 0.17, 0.02, 0xffffff, -L / 2, 0, -0.12);
  boxes.push({ x: 0, z, rot: 0, x0: -7, x1: 7, z0: -0.5, z1: 3 }); // 걸어서는 못 지나감
  return [L / 2, y + 1.15, f]; // 차단기 축(동쪽 끝) — 막대('bar')는 이 점을 원점으로 따로 그림, 차가 지나갈 때 올라감(carDrive.js)
}
