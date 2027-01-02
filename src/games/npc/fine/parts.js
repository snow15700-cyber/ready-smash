// 👗 단골 새 옷이 같이 쓰는 부품 (docs/dev/npc-fine.md). 재단 도구 = residents/tailor.js·fine/kit.js
import * as THREE from 'three';
import { shared } from '../../../util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const { sin, cos, PI } = Math;
// 두 점 사이를 n칸으로 (긴 밑단이 각지지 않게)
export const along = (a, b, n) => [...Array(n + 1)].map((_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
export const oval = (x, y, a, b, n = 20, t = 0) => [...Array(n)].map((_, i) => { const q = (i / n) * 2 * PI, u = cos(q) * a, v = sin(q) * b; return [x + u * cos(t) - v * sin(t), y + u * sin(t) + v * cos(t)]; });
// 기울여 옮기기: 이 안에서 만든 조각은 모두 p로 옮기고 r로 돌림
export function tilted(T, p, r, f) { T.mat = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)); f(); T.mat = null; }
export const turned = (pts, x, y, t) => pts.map(([a, b]) => [x + a * cos(t) - b * sin(t), y + a * sin(t) + b * cos(t)]);
// 앞(-z)으로 볼록한 반구 단추
export const dome = (r, n = 12) => new THREE.SphereGeometry(r, n, 5, 0, 2 * PI, 0, PI / 2).rotateX(-PI / 2);
// 움직이는 조각: p를 축으로 도는 그룹
export function pivot(root, mesh, p) { const g = new THREE.Group(); g.position.set(...p); mesh.position.set(-p[0], -p[1], -p[2]); g.add(mesh); root.add(g); return g; }
// 든 물건의 조각들을 지금 자세 그대로 한 덩어리로 (색은 꼭짓점에). keep = 그대로 둘 그룹
export function weld(root, keep = null) {
  const list = [], geos = []; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  (function walk(o) { if (o === keep || !o.visible) return; if (o.isMesh && !o.material.map && !o.material.transparent) list.push(o); o.children.forEach(walk); })(root);
  for (const o of list) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count, C = new Float32Array(n * 3); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); for (let i = 0; i < n; i++) o.material.color.toArray(C, i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); geos.push(g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld))); }
  if (list.length < 2) return; for (const o of list) { for (const c of [...o.children]) o.parent.add(c); o.parent.remove(o); o.geometry.dispose(); o.material.dispose(); }
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; root.add(m);
}
// 스스로 빛나는 자리: 옷 그림과 같은 자리에 빛만 그린 반 크기 그림
export function glow(T, mesh, k, paint) { const cv = document.createElement('canvas'); cv.width = cv.height = T.size / 2; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.scale(0.5, 0.5); paint(g); const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; Object.assign(mesh.material, { emissiveMap: x, emissiveIntensity: k }); mesh.material.emissive.set('#ffffff'); }
// 한 벌만 만들어 같이 쓰기: 모양·그림은 처음 한 번만 만들고(한 벌 15~60ms), 입을 때마다 메시·재질만 새로(투명도·휘기가 사람마다 달라서)
const kept = new Map();
export function once(build) {
  let B = kept.get(build); if (!B) { B = build(); for (const m of Object.values(B.mesh)) for (const x of [m.geometry, m.material, m.material.map, m.material.emissiveMap]) shared(x); kept.set(build, B); }
  const mesh = {}; for (const k in B.mesh) { const o = B.mesh[k], m = mesh[k] = new THREE.Mesh(o.geometry, o.material.clone()); m.castShadow = true; } return { ...B, mesh };
}
// 로딩 창 뒤에서 한 벌씩 미리 만들기 (놀다가 만들면 툭 끊김)
export function warmParts(list) { const q = list.filter((f) => !kept.has(f)); (function next() { const f = q.shift(); if (!f) return; once(f); setTimeout(next, 120); })(); }
