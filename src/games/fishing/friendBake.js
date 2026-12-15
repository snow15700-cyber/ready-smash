// 🎶 박자 친구들 조각 합치기 (optimization.md 7-A, 12/7). 겉모습 그대로, 그리기 수만 줄임.
// 친구들은 머리·목·집게처럼 거의 다 움직여서, 통째로 안 움직이는 것만 합치는 사람 옷(charBake.js)과 달리
// '같이 움직이는 덩어리'(가장 가까운 움직이는 부모)마다 같은 재질 조각을 하나로 합친다.
//  - 움직이는지 알아보기: 춤 함수(userData.anim)를 쉬는 동작 + 박자 동작(BEAT 흉내)으로 60초 치 돌려 봄
//  - 테두리 껍질(models.js finish: 법선으로 w만큼 부풀린 뒷면)도 덩어리마다 하나로 — 합칠 때 미리 부풀려 두고 '부풀리기 0' 재질로 그림
//  - 반투명·스프라이트·색이 바뀌는 재질·모양이 바뀌는 것은 그대로
// 보기만 다름 — 판정·네트워크와 상관없음. ?bake=0 이면 안 함(비교용)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BAKE_ON, objKey, geoKey, matKey, sameLookKey, attrSig, flipWinding } from '../../charBake.js';
import { OUTLINE } from './models.js';

// 합친 테두리: 모양에 미리 부풀려 두니 셰이더는 w = 0 (색은 원래 테두리와 같은 값을 같이 씀, 셰이더 글도 같아 새로 안 만듦)
const OUTLINE0 = new THREE.ShaderMaterial({
  uniforms: { c: OUTLINE.uniforms.c, w: { value: 0 } },
  vertexShader: OUTLINE.vertexShader, fragmentShader: OUTLINE.fragmentShader, side: OUTLINE.side,
});

// 춤 함수를 돌려 움직이는 물건·바뀌는 재질·모양 찾기. 시각은 아주 옛날(-10000초~)로: 춤 함수가 기억하는 '마지막 박 시각'이 진짜 시각보다 앞서지 않게
function probe(root) {
  const anim = root.userData.anim;
  const objs = [], mats = new Set(), geos = new Set();
  root.traverse((o) => { objs.push(o); for (const m of [].concat(o.material || [])) mats.add(m); if (o.geometry) geos.add(o.geometry); });
  const o0 = objs.map(objKey), m0 = new Map([...mats].map((m) => [m, matKey(m)])), g0 = new Map([...geos].map((g) => [g, geoKey(g)]));
  const moved = new Set(), matMoved = new Set(), geoMoved = new Set();
  const N = 720, DT = 1 / 12, T0 = -10000, SPB = 0.6; // 60초 치: 앞 20초 쉬는 동작 · 뒤 40초 박자(앞 절반은 '맞춤' 흔들기도)
  const B = { on: false, pulse: 0, accent: false, n: 0, phase: 0, side: 1, spb: SPB, hit: 0 };
  const check = () => {
    objs.forEach((o, j) => { if (objKey(o) !== o0[j]) moved.add(o); });
    for (const [m, k] of m0) if (matKey(m) !== k) matMoved.add(m);
    for (const [g, k] of g0) if (geoKey(g) !== k) geoMoved.add(g);
  };
  try {
    for (let i = 0; i < N; i++) {
      const t = T0 + i * DT, on = i >= 240;
      if (on) {
        const bt = (i - 240) * DT / SPB;
        B.on = true; B.n = Math.floor(bt); B.phase = bt - B.n; B.pulse = Math.max(0, 1 - B.phase * 2);
        B.accent = B.n % 4 === 0; B.side = B.n % 2 ? -1 : 1; B.hit = i < 480 ? Math.max(0, 1 - ((bt % 4) / 4)) : 0;
      } else Object.assign(B, { on: false, pulse: 0, accent: false, phase: 0, hit: 0 });
      anim(t, B);
      if (i % 3 === 2) check();
    }
    check();
    anim(T0 + N * DT, { on: false, pulse: 0, accent: false, n: B.n, phase: 0, side: 1, spb: SPB, hit: 0 }); // 쉬는 동작으로 돌려 둠
  } catch { return null; }
  root.traverse((o) => { if (!objs.includes(o)) moved.add(o); }); // 춤이 새로 만든 것
  return { moved, matMoved, geoMoved };
}

// 친구 하나(makeFriend로 만든 묶음) 합치기. 돌려주는 값: 줄어든 그리기 수
export function bakeFriend(root, dry = false) { // dry: 시험만 (점검에서 안 합친 쪽도 같은 상태로)
  if (!BAKE_ON || !root?.userData.anim || root.userData.baked) return 0;
  root.userData.baked = true;
  const pr = probe(root);
  if (!pr || dry) return 0;
  return bakeWithMoving(root, pr.moved, pr.matMoved, pr.geoMoved);
}

// 움직이는 덩어리(moved) 목록이 이미 정해진 모형(고양이 등)을 바로 합치기
export function bakeWithMoving(root, moved, matMoved = new Set(), geoMoved = new Set()) {
  if (!BAKE_ON || !root) return 0;
  root.userData.baked = true;
  root.updateMatrixWorld(true);
  // 조각마다 '주인' = 자기 또는 가장 가까운 움직이는 조상(없으면 root). 가는 길에 숨은 것이 있으면 안 합침
  const ownerOf = (o) => {
    for (let p = o; p && p !== root; p = p.parent) { if (!p.visible) return null; if (moved.has(p)) return p; }
    return root;
  };
  // 아래에 움직이는 것이 달린 조각은 빼면 그것도 같이 사라지니 그대로
  const movingBelow = new Set();
  for (const o of moved) for (let p = o.parent; p && p !== root; p = p.parent) movingBelow.add(p);
  const groups = new Map(), lookOf = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry?.attributes.position) return;
    if (moved.has(o) || movingBelow.has(o) || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    const owner = ownerOf(o);
    if (!owner) return;
    const m = o.material, g = o.geometry;
    const ol = m === OUTLINE;
    if (ol ? !g.attributes.normal : (m.transparent || m.opacity < 1 || m.isShaderMaterial || matMoved.has(m))) return;
    if (geoMoved.has(g) || Object.keys(g.morphAttributes).length) return;
    let mat = ol ? OUTLINE0 : m;
    if (!ol) { const lk = sameLookKey(m); if (lk) { if (!lookOf.has(lk)) lookOf.set(lk, m); mat = lookOf.get(lk); } }
    const key = [owner.uuid, mat.uuid, attrSig(g), o.renderOrder, o.castShadow, o.receiveShadow, o.frustumCulled, o.layers.mask].join('#');
    if (!groups.has(key)) groups.set(key, { owner, mat, ol, list: [] });
    groups.get(key).list.push(o);
  });
  let saved = 0;
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), n = new THREE.Vector3();
  for (const { owner, mat, ol, list } of groups.values()) {
    if (list.length < 2) continue;
    inv.copy(owner.matrixWorld).invert();
    const geos = list.map((o) => {
      const g = o.geometry.clone();
      g.morphAttributes = {};
      for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv\d*|color|tangent)$/.test(k)) g.deleteAttribute(k);
      if (ol) { // 테두리: 원래 셰이더처럼 조각 자기 공간에서 법선으로 부풀림
        const P = g.attributes.position, N = g.attributes.normal, w = OUTLINE.uniforms.w.value;
        for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(N, i); P.setXYZ(i, P.getX(i) + n.x * w, P.getY(i) + n.y * w, P.getZ(i) + n.z * w); }
      }
      rel.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(rel);
      if (rel.determinant() < 0) flipWinding(g);
      g.clearGroups();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat), o0 = list[0];
    mesh.renderOrder = o0.renderOrder; mesh.castShadow = o0.castShadow; mesh.receiveShadow = o0.receiveShadow; mesh.frustumCulled = o0.frustumCulled; mesh.layers.mask = o0.layers.mask;
    mesh.userData = { noOutline: true, noBake: true, bakedFrom: list.length };
    owner.add(mesh);
    for (const o of list) {
      // 아래 달린 것(안 합친 테두리 등)은 같은 자리 그대로 주인에게 옮김 — 모두 안 움직이는 것(movingBelow로 걸렀음)
      for (const ch of [...o.children]) if (!list.includes(ch)) owner.attach(ch);
      o.removeFromParent();
    }
    saved += list.length - 1;
  }
  return saved;
}
