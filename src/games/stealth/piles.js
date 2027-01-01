// 📦 광장 짐더미 7곳 — 늘 서 있음, 모두에게 보임 (docs/dev/stealth-fishing.md 2장 '숨을 곳'). 광장을 지을 때 island/campus.js가 세움(걷기 막기 = coverSolids). 잠입 놀이에서는 시야도 막음(sight.js)
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { SEASON_WINTER } from '../../xmas/flag.js';
import { COVERS } from './rules.js';

const { PI } = Math, mat = (color) => new THREE.MeshLambertMaterial({ color });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };

/* 📦 짐더미 (높이 약 1.25m, 반지름 0.75m). 모양 0 = 나무통 · 1 = 궤짝 */
export const PILE = { r: 0.75, h: 1.35, pile: true };
export const coverSolids = COVERS.map(([x, z]) => ({ x, z, ...PILE }));
export function makePiles() {
  const root = new THREE.Group(), wood = mat('#a8713f'), wood2 = mat('#8f5c33'), band = mat('#4b4f58'), crate = mat('#c2935a'), slat = mat('#9c703f'), net = mat('#4f7f78'), snow = mat('#f4f7fb');
  const barrel = (g, x, z, y = 0, s = 1) => { const b = new THREE.Group(); b.position.set(x, y, z); b.scale.setScalar(s); g.add(b); const P = [[0.27, 0], [0.325, 0.2], [0.34, 0.42], [0.325, 0.64], [0.27, 0.84]].map(([r, h]) => new THREE.Vector2(r, h)); put(b, new THREE.LatheGeometry(P, 18), wood, 0, 0, 0); put(b, new THREE.CylinderGeometry(0.265, 0.265, 0.02, 18), wood2, 0, 0.83, 0); for (const [h, r] of [[0.15, 0.322], [0.69, 0.322]]) put(b, new THREE.CylinderGeometry(r, r, 0.05, 18, 1, true), band, 0, h, 0); return b; };
  const box = (g, x, z, y, w, h, d, ry = 0) => { const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); put(b, new THREE.BoxGeometry(w, h, d), crate, 0, h / 2, 0); for (const s of [-1, 1]) { for (const u of [0.08, h - 0.08]) put(b, new THREE.BoxGeometry(w + 0.03, 0.09, 0.03), slat, 0, u, (s * (d + 0.01)) / 2); for (const u of [-1, 1]) put(b, new THREE.BoxGeometry(0.09, h, 0.035), slat, u * (w / 2 - 0.045), h / 2, (s * (d + 0.015)) / 2); } return b; };
  for (const [x, z, kind, yaw] of COVERS) {
    const g = new THREE.Group(); g.position.set(x, PLAZA.heightAt(x, z) - 0.02, z); g.rotation.y = yaw; root.add(g);
    if (kind === 0) { barrel(g, -0.36, 0.12); barrel(g, 0.34, 0.2); barrel(g, 0, -0.38); barrel(g, 0, 0.02, 0.84, 0.66); put(g, new THREE.TorusGeometry(0.2, 0.05, 8, 20), net, 0.34, 0.88, 0.2, PI / 2); }
    else { box(g, -0.3, 0, 0, 0.66, 0.66, 0.8, 0.06); box(g, 0.38, -0.08, 0, 0.62, 0.56, 0.72, -0.1); box(g, -0.08, -0.02, 0.66, 0.72, 0.56, 0.6, 0.28); if (SEASON_WINTER) put(g, new THREE.BoxGeometry(0.56, 0.05, 0.44), snow, -0.08, 1.235, -0.02, 0, 0.28); }
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return root;
}
