// 🏠 내 집 가구 모양 도우미 (furniture.js 기본 가구 · furnitureNew.js 새 가구가 같이 씀)
import * as THREE from 'three';
import { smoothPts } from '../../outfits.js';

export const C = { wood: 0xd5a06a, woodDark: 0xb98450, cream: 0xfbf3e2, mint: 0xa9d8c9, red: 0xe0333c, blue: 0x3f6fb5, sky: 0x9cc8e6, peach: 0xf2b294, ball: 0xff8a3d, navy: 0x2f3d5c, terracotta: 0xd9825b, leaf: 0x5fa64f, white: 0xffffff, gold: 0xf2c14e };

export function cyl(p, rt, rb, h, m, x, y, z, seg = 16) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; p.add(c);
  return c;
}
export function ball(p, r, m, x, y, z, seg = 12) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), m);
  s.position.set(x, y, z); s.castShadow = true; p.add(s);
  return s;
}
export function lathe(p, pts, m, x, y, z, seg = 24) {
  const l = new THREE.Mesh(new THREE.LatheGeometry(smoothPts(pts, 24).map(([r, yy]) => new THREE.Vector2(r, yy)), seg), m);
  l.position.set(x, y, z); l.castShadow = true; l.receiveShadow = true; p.add(l);
  return l;
}
// 윗변이 둥글게 솟은 판 (침대 머리판·의자 등받이)
export function archPanel(p, w, h, t, bulge, m, x, y, z) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.quadraticCurveTo(0, h + bulge * 2, -w / 2, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -(t - 0.02) / 2);
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; p.add(mesh);
  return mesh;
}
