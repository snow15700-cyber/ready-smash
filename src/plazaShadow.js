// 광장 그림자 가볍게 (optimization.md '프레임 드랍' ①, 11/29)
// 광장은 그림자를 0.5초마다 한꺼번에 다시 그린다(main.js shadowT). 합친(bake) 물건도 재질마다 따로라 그림자 그리기가 수십 번.
// 그림자 그릴 때는 색·재질이 필요 없으니, 안 움직이는 합친 물건의 모양만 구역마다 하나로 다시 합쳐 '그림자 전용 모형'을 만든다.
//   - 그림자 전용 모형은 레이어 1에만 있음 → 화면(카메라 레이어 0)에는 안 보이고, 해의 그림자 카메라(레이어 0+1)만 봄
//   - 원래 물건은 castShadow = false (화면에는 그대로 보이고 그림자는 받음) → 겉모습 그대로, 그림자 그리기만 줄어듦
// 대상: 광장 맨 위(root)에 바로 붙은 합친 메시(움직이거나 숨었다 나타나는 것은 bake가 이미 뺌). 비친 그림(알파 테스트)·변형 재질은 그대로 둠.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const LAYER = 1;
const CELL = 24; // 그림자 칸(±22m)에 맞춘 구역 크기: 멀리 있는 덩어리는 그림자 카메라 밖이라 안 그림

export function addShadowProxies(root, sun) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m4 = new THREE.Matrix4(), c = new THREE.Vector3();
  const groups = new Map();
  const sources = [];
  for (const c of root.children) {
    if (c.userData.staticShadow) sources.push(...c.children);
    else sources.push(c);
  }
  for (const o of sources) {
    if (!o.isMesh || !o.castShadow || !o.userData.baked || o.isInstancedMesh || o.isSkinnedMesh || !o.visible) continue;
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.customDepthMaterial) continue;
    const mats = [].concat(o.material);
    if (mats.length !== 1) continue;
    const mt = mats[0];
    if (!mt.visible || mt.alphaTest > 0 || mt.alphaMap || mt.displacementMap || mt.clippingPlanes?.length) continue;
    const g = o.geometry;
    if (!g?.attributes.position || Object.keys(g.morphAttributes).length) continue;
    m4.multiplyMatrices(inv, o.matrixWorld);
    g.boundingSphere || g.computeBoundingSphere();
    c.copy(g.boundingSphere.center).applyMatrix4(m4);
    const key = [Math.floor(c.x / CELL), Math.floor(c.z / CELL), mt.side, mt.shadowSide ?? 'd'].join(',');
    if (!groups.has(key)) groups.set(key, { side: mt.side, shadowSide: mt.shadowSide, list: [] });
    groups.get(key).list.push({ o, m: m4.clone() });
  }
  let from = 0, made = 0;
  const proxies = [], origs = [];
  for (const { side, shadowSide, list } of groups.values()) {
    const geos = list.map(({ o, m }) => {
      const src = o.geometry, ng = new THREE.BufferGeometry();
      ng.setAttribute('position', src.attributes.position.clone());
      if (src.index) ng.setIndex(src.index.clone());
      ng.applyMatrix4(m); // 모양만 (색·법선·UV 없음)
      return ng;
    });
    // 인덱스가 있는 것과 없는 것은 같이 못 합침 → 없는 쪽으로 맞춤
    const mixed = geos.some((g) => g.index) && geos.some((g) => !g.index);
    const ready = mixed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos;
    const merged = mergeGeometries(ready, false);
    geos.forEach((g) => g.dispose()); if (mixed) ready.forEach((g) => g.dispose());
    if (!merged) continue; // 못 합치면 원래대로 둠
    merged.computeBoundingSphere();
    const mat = new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false });
    mat.shadowSide = shadowSide;
    const proxy = new THREE.Mesh(merged, mat);
    proxy.layers.set(LAYER);
    proxy.castShadow = true; proxy.receiveShadow = false;
    proxy.matrixAutoUpdate = false;
    proxy.name = 'shadowProxy';
    proxy.userData.noBake = true; proxy.userData.castChecked = true;
    root.add(proxy); proxies.push(proxy);
    for (const { o } of list) { origs.push(o); o.castShadow = false; o.userData.castChecked = true; } // castChecked: 나중에 plazaCasters(scene.js)가 다시 켜지 않게
    from += list.length; made++;
  }
  sun.shadow.camera.layers.enable(LAYER); // 그림자 카메라는 레이어 0(움직이는 물건) + 1(그림자 전용 모형)
  // 점검용: use(false) = 예전처럼 원래 물건이 그림자 (같은 화면에서 비교)
  const use = (on) => { for (const p of proxies) p.visible = on; for (const o of origs) o.castShadow = !on; };
  return { from, made, use };
}
