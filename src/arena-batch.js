// 배경의 불빛 번짐·반투명 장식을 한 번에 그리기 (optimization.md 17번 4단계). 겉모습은 그대로
// 차 전조등·네온 번짐(Sprite), 빛기둥·빛 꼬리·빗방울 파문(반투명 판)은 움직이거나 비쳐서 bakeArena가 못 합침 → 하나가 그리기 1~2번.
// 원래 물건은 자리·밝기·보이기만 맡고(그리는 층 layers만 끔), 그릴 때마다 그 값을 읽어 묶음 하나로 그린다
// → 배경의 tick·경기 시작 물결(bubbleFx: 물건 줄이기)은 고칠 것 없이 그대로 따라온다.
// 묶는 조건: 그리는 순서가 바뀌어도 색이 같은 것만 = 더하기 섞기, 또는 색이 같고(투명도만 다름) 깊이를 안 쓰는 것
import * as THREE from 'three';
import { spriteBatch, tintAttr } from './fxBatch.js';

const plainBR = THREE.Object3D.prototype.onBeforeRender, plainBC = THREE.Material.prototype.onBeforeCompile;
const shown = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
const look = (m) => [m.map?.uuid || '', m.blending, m.fog, m.toneMapped, m.depthTest, m.alphaTest, m.blending === THREE.AdditiveBlending ? '' : m.color.getHexString()].join('|');

export function batchArena(a) {
  const { root } = a, groups = new Map();
  const put = (key, o) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); };
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o.material;
    if (!m || Array.isArray(m) || !m.transparent || m.depthWrite || o.children.length || o.onBeforeRender !== plainBR || m.onBeforeCompile !== plainBC) return;
    if (![THREE.AdditiveBlending, THREE.NormalBlending].includes(m.blending) || m.alphaMap) return;
    if (o.isSprite) {
      if (m.map && m.sizeAttenuation && Math.abs(o.scale.x - o.scale.y) < 1e-6 && o.center.x === 0.5 && o.center.y === 0.5) put(['S', look(m), o.renderOrder].join('#'), o);
      return;
    }
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.castShadow && !m.isMeshBasicMaterial) return;
    const g = o.geometry, p = g.parameters;
    const flat = g.type === 'PlaneGeometry' && p.widthSegments === 1 && p.heightSegments === 1; // 네모 판은 크기만 다른 같은 모양
    if (!flat && g.type !== 'RingGeometry') return;
    const shape = flat ? 'plane' : g.uuid;
    if (m.isMeshBasicMaterial && !m.vertexColors) put(['B', look(m), shape, o.renderOrder, m.side].join('#'), o);
    else if (m.isMeshLambertMaterial && o.receiveShadow !== undefined) put(['L', m.uuid, shape, o.renderOrder, o.receiveShadow].join('#'), o); // 은행잎 깔린 자리: 재질 하나를 같이 씀
  });

  const syncs = [];
  const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  let last = null, off = 0;
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const kind = key[0], m0 = list[0].material, n = list.length;
    const center = new THREE.Vector3(); // 반투명 순서를 재는 자리 = 조각들의 가운데
    inv.copy(root.matrixWorld).invert();
    for (const o of list) center.add(v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv));
    center.divideScalar(n);
    let mesh;
    if (kind === 'S') {
      const b = spriteBatch(m0.map, n, m0.blending === THREE.AdditiveBlending, root, { fog: m0.fog, toneMapped: m0.toneMapped, depthTest: m0.depthTest });
      mesh = b.mesh; mesh.geometry.boundingSphere.set(center, 500);
      syncs.push(() => {
        let i = 0;
        for (const o of list) {
          if (!shown(o, root)) continue;
          const m = o.material;
          m4.multiplyMatrices(inv, o.matrixWorld);
          b.put(i++, v.setFromMatrixPosition(m4), v2.setFromMatrixColumn(m4, 0).length(), m.rotation, m.color, m.opacity);
        }
        b.done(i);
      });
    } else {
      const flat = list[0].geometry.type === 'PlaneGeometry';
      const geo = flat ? new THREE.PlaneGeometry(1, 1) : list[0].geometry.clone();
      let mat = m0, tint = null;
      if (kind === 'B') { // 색·투명도는 조각마다
        mat = m0.clone(); mat.color.set(0xffffff); mat.opacity = 1; mat.vertexColors = true;
        mat.forceSinglePass = true; // 납작한 조각은 앞뒤를 나눠 두 번 그릴 필요가 없음
        tint = tintAttr(geo, n);
      }
      mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.boundingSphere = new THREE.Sphere(center, 500);
      mesh.receiveShadow = list[0].receiveShadow;
      const sizes = list.map((o) => (flat ? [o.geometry.parameters.width, o.geometry.parameters.height] : [1, 1]));
      syncs.push(() => {
        let i = 0;
        for (let j = 0; j < n; j++) {
          const o = list[j];
          if (!shown(o, root)) continue;
          m4.multiplyMatrices(inv, o.matrixWorld).scale(v.set(sizes[j][0], sizes[j][1], 1));
          mesh.setMatrixAt(i, m4);
          if (tint) { const m = o.material, c = m.color; tint.setXYZW(i, c.r, c.g, c.b, m.opacity); }
          i++;
        }
        mesh.count = i;
        mesh.instanceMatrix.needsUpdate = true;
        if (tint) tint.needsUpdate = true;
      });
      root.add(mesh);
    }
    mesh.renderOrder = list[0].renderOrder;
    mesh.frustumCulled = false;
    mesh.userData.noFocus = true; // 몰입 연출의 어둡게는 원래 물건 재질에서 → 읽어 옴
    mesh.userData.batch = true; // bubbleFx.js: 크기 줄이기에서 빼고 원으로 자르기만
    for (const o of list) o.layers.disableAll();
    off += n; last = mesh;
  }
  if (last) { // 맨 뒤 자식의 자리 계산 때 = 이번 그리기에서 다른 물건들의 자리가 다 정해진 뒤, 그래픽 카드로 보내기 전
    const base = last.updateMatrixWorld;
    last.updateMatrixWorld = function (force) {
      base.call(this, force);
      if (!root.visible) return;
      inv.copy(root.matrixWorld).invert();
      for (const f of syncs) f();
    };
    last.updateMatrixWorld(true);
  }
  return { from: off, to: syncs.length };
}
const v2 = new THREE.Vector3();
