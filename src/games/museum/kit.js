// 🏛️ 역사관 모양 도구 — 색별 재질 하나씩 같이 쓰기(합치기 쉽게) · 둥근 상자·막대·관 · 나무판·글자판
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cyl, sphere, glow } from '../../campusShops.js';
import { canvasTex, seeded } from '../../util.js';

export { cyl, sphere, seeded, canvasTex };
// 둥근 상자 (모서리 1칸: 상점 것 300조각 → 108조각, 수백 개라 가볍게)
export function box(p, w, h, d, m, x, y, z, r = 0) { const b = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; p.add(b); return b; }
const cache = new Map();
export const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o })); return cache.get(k); };
export const lit = (c, day = 0.35, night = 1.2) => { const k = `lit${c}${day}${night}`; if (!cache.has(k)) cache.set(k, glow(new THREE.MeshStandardMaterial({ color: c, emissive: c, roughness: 0.6 }), day, night)); return cache.get(k); };
export const group = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
const UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
// 두 점을 잇는 막대(네모 s) · 관(둥근 r)
export function bar(p, a, b, w, h, m) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, A.distanceTo(B)), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.castShadow = o.receiveShadow = true; p.add(o); aim(o, A, B); return o; }
function aim(o, A, B) { D.copy(B).sub(A).normalize(); const y = Math.atan2(D.x, D.z), x = -Math.asin(D.y); o.rotation.set(x, y, 0, 'YXZ'); }
export function rod(p, a, b, r, m, seg = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, D.copy(B).sub(A).normalize()); o.castShadow = true; p.add(o); return o; }
export function tube(p, pts, r, m, seg = 24, closed = false) { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed), seg, r, 7, closed), m); o.castShadow = true; p.add(o); return o; }
export function slab(p, pts, h, m, y, bevel = 0) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function board(p, w, h, x, y, z, draw, { ry = 0, px = 512, clear = false } = {}) { const H = Math.round((px * h) / w), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ transparent: clear, emissive: 0xffffff, emissiveIntensity: 0.0, map: canvasTex(px, H, (c) => draw(c, px, H)) })); o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; }
// 모난 덩어리를 부드럽게: 꼭짓점을 fn으로 옮긴 뒤 이음매를 합쳐 둥근 음영
export function mold(geo, fn) { const P = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); fn(v); P.setXYZ(i, v.x, v.y, v.z); } geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); const g = mergeVertices(geo, 1e-4); g.computeVertexNormals(); return g; }
export function bush(p, x, z, s = 1, y = 0) { for (const [dx, dz, k] of [[0, 0, 0.42], [0.42, 0.12, 0.33]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(k * s, 1), M(k > 0.4 ? 0x5c9a50 : 0x67a758, { flatShading: true })); b.position.set(x + dx * s, y + k * s * 0.75, z + dz * s); b.scale.y = 0.9; b.rotation.y = x * 3 + dx; b.castShadow = b.receiveShadow = true; p.add(b); } }
export function flowerPot(p, x, y, z, s = 1, cols = [0xf08a8a, 0xf7c1d0, 0xb9a2e8]) {
  const g = group(p, x, y, z); g.scale.setScalar(s); cyl(g, 0.17, 0.12, 0.22, M(0xc8703f), 0, 0.11, 0, 14); cyl(g, 0.19, 0.19, 0.06, M(0xd57d4a), 0, 0.23, 0, 14);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.13 : 0; sphere(g, 0.075, M(0x5c9a50), Math.cos(a) * r, 0.29, Math.sin(a) * r, 7); sphere(g, 0.06, M(cols[i % 3]), Math.cos(a) * r, 0.37 + (i % 2) * 0.03, Math.sin(a) * r, 8); sphere(g, 0.025, M(0xffe08a), Math.cos(a) * r * 1.2, 0.425 + (i % 2) * 0.03, Math.sin(a) * r * 1.2, 6); }
}
