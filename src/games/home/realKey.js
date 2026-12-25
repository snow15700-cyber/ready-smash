// 🔑 부동산 지붕의 큰 금 열쇠 — 광장 섬 부동산(plazaBuildings.js)과 겨울 마을 부동산(village/shops.js)이 같이 씀 (12/25 사용자: 둘이 똑같게)
import * as THREE from 'three';
import { rbox } from './homeBuild.js';

function cyl(p, rt, rb, h, m, x, y, z, seg) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; p.add(c);
  return c;
}
// 큰 금 열쇠 (참고 0-7: 지붕 위 비스듬히) — 머리 = 집 모양 오각형 + 집 모양 구멍, 자루 + 이 2개. 납작하게 누운 상태(+x = 자루 끝)
export function bigKey() {
  const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xf7c843, metalness: 0.3, roughness: 0.28, emissive: 0x6a4a00, emissiveIntensity: 0.35 });
  gold.userData.glow = [0.35, 1.25]; // 밤에 조금 더 반짝 (광장 밤 불빛)
  const house = (w, h, roof) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - roof); s.lineTo(0, h / 2); s.lineTo(-w / 2, h / 2 - roof); s.lineTo(-w / 2, -h / 2); return s; };
  const head = house(1.05, 1.2, 0.42); head.holes.push(house(0.56, 0.68, 0.24));
  const hg = new THREE.ExtrudeGeometry(head, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  hg.rotateZ(Math.PI / 2); // 집 뾰족한 쪽 = −x (자루 반대)
  hg.rotateX(-Math.PI / 2); // 납작하게 눕힘
  const h = new THREE.Mesh(hg, gold); h.castShadow = true; g.add(h);
  const shaft = cyl(g, 0.11, 0.11, 1.95, gold, 0, 0, 0, 16); shaft.rotation.z = Math.PI / 2; shaft.position.set(0.55 + 0.97, 0.07, 0);
  for (const x of [0.6, 0.78]) { const r = cyl(g, 0.15, 0.15, 0.07, gold, x, 0.07, 0, 16); r.rotation.z = Math.PI / 2; }
  const end = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), gold); end.position.set(2.5, 0.07, 0); g.add(end);
  rbox(g, 0.18, 0.13, 0.42, gold, 2.28, 0.06, 0.25, 0.03); rbox(g, 0.18, 0.13, 0.3, gold, 1.98, 0.06, 0.2, 0.03); rbox(g, 0.12, 0.13, 0.14, gold, 2.28, 0.06, 0.5, 0.03); // 이 (아래쪽 = 처마 쪽으로)
  return g;
}
