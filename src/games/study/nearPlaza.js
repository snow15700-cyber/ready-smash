// 🏠 창 바로 앞의 건물·나무·가로등 = 진짜 모형 (docs/dev/study.md 2-1)
// 사진(outside.js)은 찍은 자리에서 안 보이던 면이 없어서, 가까운 것은 걸을 때 뭉개짐 → 가까운 것만 광장 모형을 나눠 그대로 그리고, 사진에서는 뺌
//  · 모양은 새로 안 만듦: 광장의 꼭짓점을 같이 쓰고 '가까운 조각 번호'만 따로 → 여러 개가 한 덩어리인 것도 나뉨
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { resting } from './bake.js';
import { AT } from './outside.js';
import { SIZE } from './room.js';

const LAYER = 5, FAR = 34, Z = AT.z + 0.6, X0 = AT.x, X1 = AT.x + SIZE.end; // 유리에서 34m 안 (본관 자기 벽은 빼고)
const isNear = (x, z) => { if (z < Z) return false; const dx = x < X0 ? X0 - x : x > X1 ? x - X1 : 0, dz = z - Z; return dx * dx + dz * dz < FAR * FAR; };
const cache = new WeakMap(), v = new THREE.Vector3(), a = new THREE.Vector3(), m4 = new THREE.Matrix4(), box = new THREE.Box3();

function split(o) { // → { near, far } 같은 재질의 쌍둥이. 전부 멀면 null, 전부 가까우면 'all'
  const g = o.geometry, W = o.matrixWorld, twin = (make) => { const q = make(); q.matrixAutoUpdate = false; q.matrix.copy(W); q.matrixWorld.copy(W); q.renderOrder = o.renderOrder; q.receiveShadow = o.receiveShadow; q.frustumCulled = false; q.raycast = () => {}; return q; };
  if (o.isInstancedMesh) {
    if (!g.boundingSphere) g.computeBoundingSphere(); const N = [], F = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.copy(g.boundingSphere.center).applyMatrix4(m4).applyMatrix4(W); (isNear(v.x, v.z) ? N : F).push(i); } if (!N.length) return null; if (!F.length) return 'all';
    const inst = Object.entries(g.attributes).filter(([, q]) => q.isInstancedBufferAttribute), sub = (list) => { let h = g; if (inst.length) { h = new THREE.BufferGeometry(); h.index = g.index; Object.assign(h.attributes, g.attributes); h.groups = g.groups; for (const [k, q] of inst) { const s = q.itemSize, d = new q.array.constructor(list.length * s); list.forEach((i, j) => { for (let c = 0; c < s; c++) d[j * s + c] = q.array[i * s + c]; }); h.attributes[k] = new THREE.InstancedBufferAttribute(d, s, q.normalized); } } return twin(() => { const q = new THREE.InstancedMesh(h, o.material, list.length); list.forEach((i, j) => { o.getMatrixAt(i, m4); q.setMatrixAt(j, m4); }); if (o.instanceColor) { const c = new THREE.Color(); list.forEach((i, j) => { o.getColorAt(i, c); q.setColorAt(j, c); }); } return q; }); };
    return { near: sub(N), far: sub(F) };
  }
  const P = g.attributes.position, ix = g.index, n = ix ? ix.count : P.count, k = o.isPoints ? 1 : o.isLine ? 2 : 3; if (Array.isArray(o.material) || (o.isLine && !o.isLineSegments)) return null;
  const N = [], F = [], end = Math.min(n, g.drawRange.start + g.drawRange.count); for (let i = g.drawRange.start; i + k <= end; i += k) { v.set(0, 0, 0); for (let j = 0; j < k; j++) v.add(a.fromBufferAttribute(P, ix ? ix.getX(i + j) : i + j)); v.divideScalar(k).applyMatrix4(W); const hit = v.y > 0.2 && isNear(v.x, v.z) && v.y > PLAZA.heightAt(v.x, v.z) + 0.2, L = hit ? N : F; for (let j = 0; j < k; j++) L.push(ix ? ix.getX(i + j) : i + j); }
  if (!N.length) return null; if (!F.length) return 'all'; const part = (list) => { const h = new THREE.BufferGeometry(); Object.assign(h.attributes, g.attributes); h.setIndex(P.count > 65535 ? new THREE.Uint32BufferAttribute(list, 1) : new THREE.Uint16BufferAttribute(list, 1)); return twin(() => new (o.isPoints ? THREE.Points : o.isLine ? THREE.LineSegments : THREE.Mesh)(h, o.material)); };
  return { near: part(N), far: part(F) };
}
const shown = (o, top) => { for (let q = o; q && q !== top; q = q.parent) if (!q.visible) return false; return true; };

export async function nearPlaza(world, skip) {
  const top = world.plaza.root, scene = world.scene; let S = cache.get(top);
  if (!S) {
    S = { whole: [], pairs: [], near: new THREE.Group(), far: new THREE.Group() }; top.updateMatrixWorld(true); const list = []; top.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.name !== 'shadowProxy' && !skip.has(o)) list.push(o); }); const rest = resting();
    for (const o of list) {
      let q = o; while (q && q !== top && !skip.has(q)) q = q.parent; if (q !== top) continue; const mat = [].concat(o.material)[0]; if (!mat.visible || mat.colorWrite === false) continue;
      await rest();
      if (o.isSprite) { v.setFromMatrixPosition(o.matrixWorld); if (isNear(v.x, v.z)) S.whole.push(o); continue; }
      if (o.isInstancedMesh) { o.computeBoundingBox(); box.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); } box.applyMatrix4(o.matrixWorld); if (box.max.y < 0.2 || box.max.z < Z || box.min.z > Z + FAR || box.max.x < X0 - FAR || box.min.x > X1 + FAR) continue;
      const c = box.getCenter(v), r = split(o, c); if (r === 'all') S.whole.push(o); else if (r) { S.pairs.push([o, r.near, r.far]); r.near.layers.set(LAYER); S.near.add(r.near); S.far.add(r.far); }
    }
    S.near.name = 'study-near'; S.far.name = 'study-far'; S.near.visible = S.far.visible = false; for (const g of [S.near, S.far]) { g.matrixAutoUpdate = false; g.matrixWorldAutoUpdate = false; } cache.set(top, S);
  }
  scene.add(S.near, S.far); const cam = new THREE.PerspectiveCamera(56, 1, 0.3, 160), lights = []; cam.layers.set(LAYER); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false; scene.traverse((o) => { if (o.isLight) lights.push(o); }); let hid = null;
  return {
    get tris() { let n = 0; for (const o of [...S.whole, ...S.pairs.map((p) => p[1])]) if (o.geometry) n += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); return Math.round(n); }, get parts() { return S.whole.length + S.pairs.length; },
    // 찍는 동안: 가까운 것을 뺀 광장
    cut() { if (hid) return; hid = new Set(); for (const [o, n, f] of S.pairs) { n.visible = f.visible = shown(o, top); if (o.visible) { hid.add(o); o.visible = false; } } for (const o of S.whole) { if (o.visible) { hid.add(o); o.visible = false; } } S.far.visible = true; },
    back() { if (!hid) return; for (const o of hid) o.visible = true; hid = null; S.far.visible = false; for (const o of S.whole) o.layers.enable(LAYER); for (const o of lights) o.layers.enable(LAYER); },
    // 매 화면: 방의 카메라와 같은 자리에서 가까운 것만
    draw(ren, c) {
      cam.projectionMatrix.copy(c.projectionMatrix); cam.projectionMatrixInverse.copy(c.projectionMatrixInverse); cam.matrixWorld.copy(c.matrixWorld); cam.matrixWorld.elements[12] += AT.x; cam.matrixWorld.elements[13] += AT.y; cam.matrixWorld.elements[14] += AT.z; cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      const bg = scene.background, au = scene.matrixWorldAutoUpdate; scene.background = null; scene.matrixWorldAutoUpdate = false; const off = hid ? S.whole.filter((o) => hid.has(o)) : []; for (const o of off) o.visible = true; /* 다시 찍는 중에도 안 사라지게 */ S.near.visible = true; ren.render(scene, cam); S.near.visible = false; for (const o of off) o.visible = false; scene.background = bg; scene.matrixWorldAutoUpdate = au;
    },
    dispose() { this.back(); for (const o of S.whole) o.layers.disable(LAYER); for (const o of lights) o.layers.disable(LAYER); S.near.removeFromParent(); S.far.removeFromParent(); },
  };
}
