// 🐋 대어잡이 장면 소품 (bigfish.md 2f 이어지는 장면): 선착장(나무 부두 + 작은 '바다 횟집') · 지나가는 부표
// 좌표: 부두는 x 방향으로 길게, 배는 부두 앞(+z)에 붙음. 높이 0 = 물 근처
import * as THREE from 'three';
import { canvasTex } from '../../util.js';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
function box(p, w, h, d, m, x, y, z) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
function cyl(p, r, h, m, x, y, z, seg = 8) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }

export function makeDock() {
  const g = new THREE.Group(); g.name = 'dock';
  const wood = M(0xb88a5a), woodD = M(0x8a6040), post = M(0x6e4c32);
  // 부두 판 (x −16 ~ 16, 폭 3.4) + 판 사이 줄
  const TOP = 0.9;
  box(g, 32, 0.22, 3.4, wood, 0, TOP - 0.11, 0);
  for (let x = -15.5; x <= 15.5; x += 1) box(g, 0.05, 0.225, 3.42, woodD, x, TOP - 0.11, 0);
  for (let x = -15; x <= 15; x += 3) for (const z of [-1.5, 1.5]) cyl(g, 0.16, 3, post, x, TOP - 1.4, z);
  // 배 묶는 기둥 + 밧줄 고리
  for (const x of [-3, 3]) { cyl(g, 0.14, 0.45, M(0x3b3b44), x, TOP + 0.22, 1.45); const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 16), M(0xd8c48e)); r.rotation.x = Math.PI / 2; r.position.set(x, TOP + 0.3, 1.45); g.add(r); }
  // 작은 '바다 횟집' (부두 뒤쪽): 베이지 벽 · 짙은 지붕 · 빨간 노렌 · 초롱
  const hut = new THREE.Group(); hut.position.set(-6.5, TOP, -0.4); g.add(hut);
  box(hut, 4.2, 2.4, 2.4, M(0xf1e4c8), 0, 1.2, 0);
  for (const sx of [-1, 1]) box(hut, 0.18, 2.5, 2.5, M(0x7a5236), sx * 2.05, 1.25, 0); // 나무 기둥
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.4, 1.1, 4, 1), M(0x3a3f55)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.8); roof.position.y = 2.95; roof.castShadow = true; hut.add(roof);
  const noren = canvasTex(512, 160, (c, w, h) => {
    c.fillStyle = '#c8323c'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = w / 4; x < w; x += w / 4) c.fillRect(x - 2, 40, 4, h);
    c.fillStyle = '#fff6e8'; c.font = 'bold 84px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('바다 🍣 횟집', w / 2, h / 2 + 6);
  });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), new THREE.MeshStandardMaterial({ map: noren, roughness: 0.9, side: THREE.DoubleSide }));
  nm.position.set(0, 1.85, 1.22); hut.add(nm);
  box(hut, 1.2, 1.4, 0.05, M(0x4a3426), 0, 0.7, 1.21); // 문
  const lantern = M(0xff5a4a, { emissive: 0x8a1810, roughness: 0.6 });
  for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), lantern); l.scale.y = 1.3; l.position.set(sx * 1.85, 2.15, 1.35); hut.add(l); }
  // 가로등 · 구명 튜브 · 상자
  for (const x of [2, 10]) { cyl(g, 0.06, 2.6, M(0x30343c), x, TOP + 1.3, -1.3); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), M(0xfff2c0, { emissive: 0x806020 })); lamp.position.set(x, TOP + 2.65, -1.3); g.add(lamp); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.11, 8, 20), M(0xff6a3a)); ring.position.set(-3.6, TOP + 1.1, 0.83); hut.add(ring);
  box(g, 0.8, 0.6, 0.8, M(0x6aa0d8), 6, TOP + 0.3, -0.8); box(g, 0.7, 0.5, 0.7, M(0xe0a040), 6.9, TOP + 0.25, -0.6);
  return g;
}

// 바다 위 부표 (주황 + 작은 깃발) — 배가 달리는 느낌을 주려고 옆으로 흘려 보냄
export function makeBuoy(color = 0xff7a2e) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), M(color, { roughness: 0.5 })); b.scale.y = 0.8; b.castShadow = true; g.add(b);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.14, 12, 1, true), M(0xffffff)); band.position.y = 0.1; g.add(band);
  cyl(g, 0.03, 1.4, M(0x30343c), 0, 0.9, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.3), new THREE.MeshStandardMaterial({ color: 0xffd23a, side: THREE.DoubleSide })); flag.position.set(0.23, 1.45, 0); g.add(flag);
  return g;
}
