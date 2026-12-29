// 경기 화면 탁구대 가볍게 그리기 (optimization.md 17번 3단계). 겉모습은 그대로
// ① 무엇이 움직이나: 탁구대는 공이 튈 때·칠 때·득점 때만 움직이는 조각이 있어서, 똑같은 탁구대를 하나 더 만들어
//    일부러 튀기고 치고 득점시켜 본다(probeTable). 진짜 탁구대는 건드리지 않음
// ② 한 덩어리로: 재질의 반짝임·빛나는 색·각진 면은 꼭짓점 값으로 옮기고(KIT), 움직이는 조각은 그 물건 자체를 '뼈'로 삼아
//    함께 그린다(SkinnedMesh — 그래픽 카드가 뼈를 따라 옮김). 그래서 tick·bounce 코드는 고칠 것이 없다
// ③ 반투명 불꽃·빛은 배경과 같은 묶음(arena-batch.js)
// 그대로 두는 것: 모양 자체가 바뀌는 것(말랑한 판), 재질 색이 바뀌는 것, 숨었다 나타나는 것, 나머지 반투명
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plainMat, snap, same, flatVal, SKIP_KEYS, subGeo, prepGeo } from './arena-bake.js';
import { batchArena } from './arena-batch.js';

const moving = new Map(); // id → probeTable 결과. 한 번 찾으면 다시 씀
const noFx = new Proxy({}, { get: () => () => {} });

// 바뀌는 조각 찾기: move = 자리만 바뀜(뼈로 따라감) · keep = 그대로 둘 것(재질·모양·보이기가 바뀜). 난수도 정해진 값이라 언제 해도 결과가 같다
const POSE = 10; // snap의 앞 10칸 = 자리·회전·크기, 그 뒤 = 보이기·재질·모양
export function probeTable(t, { seconds = 30, dt = 0.15, seed = 7 } = {}) {
  const u = t.userData, all = [];
  t.traverse((o) => all.push(o));
  for (const o of all) if (o.geometry) o.geometry.computeVertexNormals = () => {}; // 말랑한 판의 빛 계산은 여기선 필요 없음
  const first = all.map((o) => snap(o, [])), move = new Set(), keep = new Set(), tmp = [], tail = [];
  const other = (a) => { tail.length = 0; for (let i = POSE; i < a.length; i++) tail.push(a[i]); return tail; };
  const rest = first.map((a) => a.slice(POSE));
  let live = all.map((_, i) => i), s = seed;
  const random = Math.random, st = { ball: [0, 1, 0], rally: 0, heat: 0 };
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try {
    for (let i = 1; i <= seconds / dt; i++) {
      const T = i * dt, side = i & 1 ? 1 : -1;
      st.ball = [Math.sin(T * 1.7) * 0.7, 0.8 + Math.abs(Math.sin(T * 3)) * 0.3, Math.sin(T * 0.9) * 1.5]; st.rally = i % 60; st.heat = (i % 100) / 100;
      if (i % 4 === 0) u.bounce?.([Math.random() * 1.4 - 0.7, 0.76, Math.random() * 2.6 - 1.3], i % 12 === 0, noFx);
      if (i % 5 === 0) u.hit?.([Math.random() - 0.5, 1, side * 1.5], i % 10 === 0, noFx);
      if (i % 70 === 35) u.score?.({ x: 0.2, z: side * 1.6, smash: i % 140 === 35 }, noFx);
      u.tick?.(T, dt, noFx, st);
      live = live.filter((k) => { if (same(snap(all[k], tmp), first[k])) return true; if (same(other(tmp), rest[k])) { move.add(k); return true; } keep.add(k); return false; });
    }
  } finally { Math.random = random; }
  return { count: all.length, move: [...move], keep: [...keep] };
}

const DIFF = new Set(['specular', 'shininess', 'emissive', 'emissiveIntensity', 'flatShading', 'map', 'side', 'alphaTest', 'toneMapped', 'fog']);
const base = { MeshLambertMaterial: new THREE.MeshLambertMaterial(), MeshPhongMaterial: new THREE.MeshPhongMaterial(), MeshBasicMaterial: new THREE.MeshBasicMaterial() };
const KIT = {
  key(m) {
    const d = base[m.type];
    if (!d || !plainMat(m)) return null;
    for (const k of Object.keys(m)) {
      if (SKIP_KEYS.has(k) || DIFF.has(k) || k.startsWith('_') || typeof m[k] === 'function') continue;
      if (m[k]?.isTexture || flatVal(m[k]) !== flatVal(d[k])) return null;
    }
    return ['ph', m.map?.uuid, m.side, m.alphaTest, m.toneMapped, m.fog].join();
  },
  // 각진 면(flatShading)은 셰이더 대신 면마다 꼭짓점을 따로 두고 법선을 면 방향으로
  geo(g, m) {
    if (!m.flatShading) return g;
    const n = g.toNonIndexed(), c = n.attributes.position.count, idx = new Uint32Array(c);
    n.computeVertexNormals();
    for (let i = 0; i < c; i++) idx[i] = i;
    n.setIndex(new THREE.BufferAttribute(idx, 1));
    g.dispose();
    return n;
  },
  attrs(m) {
    if (m.isMeshBasicMaterial) return [['aSpec', 4, [0, 0, 0, 1]], ['aGlow', 4, [0, 0, 0, 1]]];
    const e = m.emissive.clone().multiplyScalar(m.emissiveIntensity), s = m.isMeshPhongMaterial ? m.specular : { r: 0, g: 0, b: 0 };
    return [['aSpec', 4, [s.r, s.g, s.b, m.shininess ?? 1]], ['aGlow', 4, [e.r, e.g, e.b, 0]]]; // aGlow.w = 1 → 빛을 안 받는 단색
  },
  mat(m0) {
    const m = new THREE.MeshPhongMaterial({ vertexColors: true, map: m0.map, side: m0.side, alphaTest: m0.alphaTest, toneMapped: m0.toneMapped, fog: m0.fog });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSpec;\nattribute vec4 aGlow;\nvarying vec4 vSpec;\nvarying vec4 vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpec = aSpec; vGlow = aGlow;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSpec;\nvarying vec4 vGlow;')
        .replace('#include <lights_phong_fragment>', '#include <lights_phong_fragment>\nmaterial.specularColor = vSpec.rgb; material.specularShininess = vSpec.a;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vGlow.rgb;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, vGlow.a);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'table-surf';
    return m;
  },
};


export function bakeTable(root, id, make) {
  const all = [];
  root.traverse((o) => all.push(o));
  let mv = moving.get(id);
  if (!mv) {
    const t = make();
    moving.set(id, (mv = probeTable(t)));
    t.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });
  }
  if (mv.count !== all.length) return; // 만들 때마다 조각 수가 다르면 그대로 씀
  const move = new Set(mv.move.map((i) => all[i])), keep = new Set(mv.keep.map((i) => all[i]));
  root.updateMatrixWorld(true);
  // 따라갈 뼈 = 가장 가까운 움직이는 조상(없으면 탁구대). 숨었다 나타나거나 크기가 0인 것 안은 null = 그대로
  const boneOf = (o) => {
    let bone = null;
    for (let p = o; p && p !== root; p = p.parent) {
      if (!p.visible || (keep.has(p) && !p.isMesh) || !p.matrixAutoUpdate) return null;
      if (!bone && move.has(p)) bone = p;
    }
    return bone && Math.abs(bone.matrixWorld.determinant()) < 1e-12 ? null : bone || root;
  };
  const groups = new Map();
  for (const o of all) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || keep.has(o) || o.children.length || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) continue;
    if (Object.keys(o.geometry.morphAttributes).length || o.matrixWorld.determinant() <= 0) continue;
    const multi = Array.isArray(o.material);
    const parts = multi ? o.geometry.groups.map((g) => ({ o, mat: o.material[g.materialIndex], geo: subGeo(o.geometry, g) })) : [{ o, mat: o.material, geo: o.geometry }];
    const bone = boneOf(o);
    if (!bone || !parts.length || parts.some((p) => !p.mat || p.mat.transparent || !KIT.key(p.mat))) continue;
    for (const p of parts) {
      p.bone = bone;
      const key = [KIT.key(p.mat), o.castShadow, o.receiveShadow, o.renderOrder].join('#');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
  }
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m4 = new THREE.Matrix4(), used = new Set();
  const made = [];
  for (const list of groups.values()) {
    const bones = [...new Set(list.map((p) => p.bone))], skin = bones.length > 1 || bones[0] !== root;
    const geos = list.map(({ o, mat, geo, bone }) => {
      const g = KIT.geo(prepGeo(geo, mat, m4.multiplyMatrices(inv, o.matrixWorld), mat.color, !!mat.map), mat), n = g.attributes.position.count;
      const fill = (name, size, v, A = Float32Array) => { const a = new A(n * size); for (let k = 0; k < n; k++) a.set(v, k * size); g.setAttribute(name, new THREE.BufferAttribute(a, size)); };
      for (const [name, size, v] of KIT.attrs(mat)) fill(name, size, v);
      if (skin) { fill('skinIndex', 4, [bones.indexOf(bone), 0, 0, 0], Uint16Array); fill('skinWeight', 4, [1, 0, 0, 0]); }
      return g;
    });
    const geo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!geo) throw new Error('모양 합치기');
    const src = list[0].o, mat = KIT.mat(list[0].mat), mesh = skin ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
    if (skin) { mesh.bind(new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert())), root.matrixWorld); mesh.frustumCulled = false; }
    mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow; mesh.renderOrder = src.renderOrder;
    mesh.userData.baked = list.length;
    made.push(mesh);
    for (const p of list) used.add(p.o);
  }
  if (made.length) root.add(...made);
  const geo = new Set(), mat = new Set();
  for (const o of used) { // 뼈로 쓰이는 조각은 자리만 남기고(안 그림), 나머지는 없앰
    if (move.has(o)) { const b = o; b.layers.disableAll(); b.castShadow = false; } else o.parent.remove(o);
  }
  root.traverse((o) => { if (o.geometry) geo.add(o.geometry); for (const m of [].concat(o.material || [])) mat.add(m); });
  for (const o of used) { if (!geo.has(o.geometry)) o.geometry.dispose(); for (const m of [].concat(o.material)) if (!mat.has(m)) m.dispose(); }
  batchArena({ root });
}
