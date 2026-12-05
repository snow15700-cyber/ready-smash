// 항구의 작은 배 모형 — 선착장 항구(campusPier.js)와 🐋 대어잡이 시안(games/bigfish)이 같이 씀
import * as THREE from 'three';
import { addBox, std } from './arena-kit.js';

// ── 항구의 작은 배 (선착장 항구 · 🐋 대어잡이 시안 bigfish.html이 같이 씀). 뱃머리 = +x, 갑판 높이 ≈ 0.65
export function makeHarborBoat({ red = std(0xe0483e, { roughness: 0.6 }), metal = std(0x30363d, { roughness: 0.6 }) } = {}) {
  const boat = new THREE.Group(); boat.name = 'harborBoat';
  const cyl = (rt, rb, h, m, x, y, z, seg, parent) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = true; parent.add(c); return c; };
  const hullM = std(0xf6f3ea, { roughness: 0.55 }), stripe = std(0x2f6fb5, { roughness: 0.55 }), deckM = std(0xc49a6c, { roughness: 0.8 });
  addBox(boat, 4.2, 0.9, 1.9, hullM, 0, 0.15, 0);
  const bow = addBox(boat, 1.35, 0.9, 1.35, hullM, 2.1, 0.15, 0); bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 1);
  addBox(boat, 4.25, 0.16, 1.95, stripe, 0, 0.35, 0);
  addBox(boat, 4.0, 0.05, 1.7, deckM, -0.05, 0.62, 0);
  addBox(boat, 1.4, 0.95, 1.3, hullM, -0.7, 1.1, 0); // 조타실
  addBox(boat, 1.55, 0.1, 1.45, stripe, -0.7, 1.62, 0);
  addBox(boat, 0.05, 0.4, 1.0, std(0x9fd3f0, { roughness: 0.2 }), -0.02, 1.2, 0); // 앞 유리
  cyl(0.05, 0.05, 2.4, metal, -1.5, 1.8, 0, 6, boat);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.35), new THREE.MeshStandardMaterial({ color: 0xe0483e, side: THREE.DoubleSide })); flag.position.set(-1.25, 2.8, 0); boat.add(flag);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), [red, std(0xffd23f), std(0x48b06a)][i]); f.position.set(0.6 + i * 0.45, 0.78, (i - 1) * 0.5); boat.add(f); } // 부표
  return { boat, flag };
}
