// 여러 조각을 색을 꼭짓점에 칠한 한 덩어리 모양으로 합치기 (그리기 1번)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const col = new THREE.Color(), dummy = new THREE.Object3D();
// 조각 [모양, 색, 자리, 돌리기, 크기] 여러 개 → 한 덩어리 모양
export function weld(parts) {
  return mergeGeometries(parts.map(([g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1]) => {
    dummy.position.set(...p); dummy.rotation.set(...r); if (Array.isArray(s)) dummy.scale.set(...s); else dummy.scale.setScalar(s); dummy.updateMatrix();
    const q = g.index ? g.toNonIndexed() : g.clone(); g.dispose(); q.applyMatrix4(dummy.matrix); q.deleteAttribute('uv'); col.set(c);
    const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q;
  }));
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);

// 꼭짓점 색 그대로 은은히 빛나는 재질 옵션 (밤에도 제 색이 보임, 검은 것은 검게)
export const selfLit = (k) => ({ emissive: new THREE.Color(0xffe2b8), emissiveIntensity: k, onBeforeCompile: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;'); } });

// 이미 만든 모형(음식 등)을 재질 묶음별로 한 번씩만 그리게. 안 비치는 것은 모두 한 덩어리, 비치는 것은 재질마다. 김(움직이는 것)은 뺌. 원래 모형은 그대로 둠
export function pack(src, glow = null) {
  const out = new THREE.Group(), by = new Map(); src.updateMatrixWorld(true); const inv = src.matrixWorld.clone().invert();
  src.traverse((o) => {
    const m = o.material; if (!o.isMesh || m.map || (m.transparent && !m.depthWrite && m.isMeshBasicMaterial)) return;
    const key = m.transparent ? m : 'solid', q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(inv.clone().multiply(o.matrixWorld)); if (m.flatShading) q.computeVertexNormals();
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') q.deleteAttribute(k);
    if (!q.attributes.color) { const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) m.color.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (!by.has(key)) by.set(key, []); by.get(key).push(q);
  });
  for (const [k, L] of by) { const mesh = new THREE.Mesh(mergeGeometries(L), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...glow, ...(k === 'solid' ? {} : { transparent: true, opacity: k.opacity, depthWrite: k.depthWrite }) })); mesh.userData.noBake = true; out.add(mesh); L.forEach((q) => q.dispose()); }
  return out;
}
