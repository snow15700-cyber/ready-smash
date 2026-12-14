// 사람 옷·모자·얼굴·탁구채의 안 움직이는 조각 합치기 (optimization.md 프레임 드랍 6-②, 광장 사람이 많을 때 가볍게)
// 꾸미면 조각이 수십 개(하와이 셔츠 +108) → 그리기도 수십 번. 같은 재질 조각을 한 모양으로 합쳐 그리기 수를 줄인다.
// 겉모습은 그대로여야 한다: 움직이는 조각은 건드리지 않는다.
//  - 움직이는지 알아보기(probe): 효과 함수(update)를 시험 삼아 몇 초 치 돌려 보며(휘두르기·걷기도 흉내) 자리·크기·보이기·모양이 바뀌는 것을 찾는다
//  - 효과 부품(userData.fx·fxKeep)·반투명·여러 재질·거울 모양 등 합치면 달라질 수 있는 것은 그대로
// 보기만 다름 — 판정·네트워크와 상관없음. ?bake=0 이면 안 함(비교용)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isShared } from './util.js';

export const BAKE_ON = new URLSearchParams(location.search).get('bake') !== '0';
const BASE_BR = THREE.Object3D.prototype.onBeforeRender, BASE_AR = THREE.Object3D.prototype.onAfterRender;
const BASE_BC = THREE.Material.prototype.onBeforeCompile;
const PLAIN = new Set(['MeshLambertMaterial', 'MeshPhongMaterial', 'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshBasicMaterial', 'MeshToonMaterial', 'MeshMatcapMaterial']);

export const objKey = (o) => [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), o.visible ? 1 : 0].join(',');
export const geoKey = (g) => Object.values(g.attributes).map((a) => a.version).join(',') + '|' + (g.index?.version ?? '-') + '|' + g.uuid;
export function matKey(m) {
  const k = [m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.opacity, m.transparent, m.visible, m.side];
  for (const t of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'bumpMap', 'envMap']) if (m[t]) k.push(m[t].uuid, ...m[t].offset.toArray(), ...m[t].repeat.toArray(), m[t].rotation);
  return k.join(',');
}
// 같은 모습으로 그려지는 재질끼리 하나로 (처음부터 따로 만든 같은 색 재질 등)
// noColor: 색만 다른 재질도 같은 열쇠로 (색은 조각마다 '꼭짓점 색'으로 옮겨 한 번에 그림)
export function sameLookKey(m, noColor = false) {
  if (!PLAIN.has(m.type) || m.onBeforeCompile !== BASE_BC || m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) return null;
  const tex = (t) => (t ? t.uuid : '');
  return [m.type, noColor ? '*' : m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.specular?.getHex(), m.shininess, m.roughness, m.metalness, m.reflectivity, m.combine,
    m.opacity, m.transparent, m.side, m.flatShading, m.vertexColors, m.depthWrite, m.depthTest, m.blending, m.alphaTest, m.fog, m.toneMapped, m.wireframe, m.visible,
    m.polygonOffset, m.colorWrite, tex(m.map), tex(m.emissiveMap), tex(m.alphaMap), tex(m.normalMap), tex(m.bumpMap), m.bumpScale, tex(m.envMap), tex(m.gradientMap), tex(m.matcap),
    tex(m.specularMap), tex(m.lightMap), tex(m.aoMap), JSON.stringify(m.userData)].join('|');
}
export const attrSig = (g, skip = null) => Object.keys(g.attributes).filter((n) => n !== skip).sort().map((n) => { const a = g.attributes[n]; return `${n}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`; }).join(',') + (g.index ? '|i' : '|n');

// root 아래에서 효과 함수(tick)가 움직이는 물건·재질 찾기. sim(i): 시험 i번째 단계에서 캐릭터 상태 바꾸기(휘두르기·걷기 흉내)
function probe(root, tick, sim) {
  const objs = [], mats = new Set(), geos = new Set();
  root.traverse((o) => { objs.push(o); for (const m of [].concat(o.material || [])) mats.add(m); if (o.geometry) geos.add(o.geometry); });
  const o0 = objs.map(objKey), m0 = new Map([...mats].map((m) => [m, matKey(m)])), g0 = new Map([...geos].map((g) => [g, geoKey(g)]));
  const moved = new Set(), matMoved = new Set(), geoMoved = new Set();
  if (tick) {
    const t0 = performance.now() / 1000 + 1;
    const N = 180, DT = 1 / 12; // 15초 치
    for (let i = 0; i < N; i++) {
      sim?.(i);
      try { tick(t0 + i * DT, DT); } catch { return null; }
      if (i % 4 === 3 || i === N - 1) {
        objs.forEach((o, j) => { if (objKey(o) !== o0[j]) moved.add(o); });
        for (const [m, k] of m0) if (matKey(m) !== k) matMoved.add(m);
        for (const [g, k] of g0) if (geoKey(g) !== k) geoMoved.add(g);
      }
    }
  }
  // 시험 뒤 새로 생긴 물건(효과가 만든 것)은 움직이는 것으로
  root.traverse((o) => { if (!objs.includes(o)) moved.add(o); });
  return { moved, matMoved, geoMoved };
}

// 삼각형 감기 방향 뒤집기 (거울 모양 조각을 합칠 때 앞뒷면이 바뀌지 않게)
export function flipWinding(g) {
  if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return; }
  for (const attr of Object.values(g.attributes)) {
    const s = attr.itemSize, a = attr.array;
    for (let i = 0; i < attr.count; i += 3) for (let k = 0; k < s; k++) { const t = a[(i + 1) * s + k]; a[(i + 1) * s + k] = a[(i + 2) * s + k]; a[(i + 2) * s + k] = t; }
  }
}

// root(옷·모자·얼굴·탁구채 그룹) 하나 합치기. keep: 합치면 안 되는 물건(모자 쓰면 숨기는 옷 조각 등). 돌려주는 값: 줄어든 그리기 수
export function bakePart(root, { tick = null, sim = null, keep = [], dry = false } = {}) {
  if (!BAKE_ON || !root || root.userData.baked) return 0;
  root.userData.baked = true;
  const pr = probe(root, tick, sim);
  if (!pr || dry) return 0; // dry: 시험만 (점검에서 합치지 않은 쪽도 같은 상태로 맞추기)
  const { moved, matMoved, geoMoved } = pr;
  const keepSet = new Set();
  for (const k of keep) k?.traverse((o) => keepSet.add(o));
  root.updateMatrixWorld(true);
  // 붙일 곳(anchor): 조각에서 위로 올라가다 처음 만나는 '움직이는 그룹'(없으면 root).
  // 통째로 흔들리는 쿠키처럼 그룹이 움직여도 그 안의 조각끼리는 자리가 그대로 → 그 그룹 안에서 합치면 같이 움직인다
  // 조각 자신이 움직이거나, 위쪽(root까지)에 숨김·keep이 있으면 null
  const anchorOf = (o) => {
    if (moved.has(o)) return null;
    let a = null;
    for (let p = o; p && p !== root; p = p.parent) {
      if (keepSet.has(p) || !p.visible) return null;
      if (!a && p !== o && moved.has(p)) a = p;
    }
    return a || root;
  };
  const invOf = new Map();
  const groups = new Map(), lookOf = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry) return;
    const anchor = anchorOf(o);
    if (!anchor) return;
    const m = o.material, g = o.geometry;
    if (o.userData.fx || o.userData.fxKeep || o.userData.keepOp || o.onBeforeRender !== BASE_BR || o.onAfterRender !== BASE_AR) return;
    if (m.transparent || m.opacity < 1 || m.isShaderMaterial || geoMoved.has(g) || Object.keys(g.morphAttributes).length || !g.attributes.position) return;
    // 같은 모습 재질은 하나로 (효과가 바꾸는 재질은 그 재질 그대로)
    // 색만 다른 재질(초록 잎 5단·알록달록 방울 등)도 한 묶음 → 합칠 때 색을 꼭짓점 색으로 (diffuse = 재질 색 × 꼭짓점 색이라 같은 모습)
    let mat = m, tint = false;
    if (!matMoved.has(m)) {
      const ck = !m.vertexColors && m.color ? sameLookKey(m, true) : null;
      const lk = sameLookKey(m);
      if (ck) { if (!lookOf.has('c:' + ck)) lookOf.set('c:' + ck, m); mat = lookOf.get('c:' + ck); tint = true; }
      else if (lk) { if (!lookOf.has(lk)) lookOf.set(lk, m); mat = lookOf.get(lk); }
    }
    const key = [anchor.uuid, mat.uuid, attrSig(g, tint ? 'color' : null), o.renderOrder, o.castShadow, o.receiveShadow, o.frustumCulled, o.layers.mask].join('#');
    if (!groups.has(key)) groups.set(key, { mat, anchor, tint, list: [] });
    groups.get(key).list.push(o);
  });
  let saved = 0;
  const gone = [];
  for (const grp of groups.values()) {
    const { anchor, tint, list } = grp;
    let { mat } = grp;
    if (list.length < 2) continue;
    // 색이 여럿이면: 흰 재질 + 꼭짓점 색 (하나뿐이면 그 재질 그대로)
    const multi = tint && new Set(list.map((o) => o.material.color.getHex())).size > 1;
    if (multi) { mat = mat.clone(); mat.color.set(0xffffff); mat.vertexColors = true; }
    else if (tint) mat = list[0].material; // 색이 하나뿐: 그 색 재질 그대로 (묶음 대표 재질은 다른 색일 수 있음)
    if (!invOf.has(anchor)) invOf.set(anchor, new THREE.Matrix4().copy(anchor.matrixWorld).invert());
    const inv = invOf.get(anchor);
    const geos = list.map((o) => {
      const g = o.geometry.clone();
      g.morphAttributes = {};
      for (const n of Object.keys(g.attributes)) if (!/^(position|normal|uv\d*|color|tangent)$/.test(n) || (tint && n === 'color')) g.deleteAttribute(n);
      if (multi) {
        const c = o.material.color, a = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      const mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(mw);
      if (mw.determinant() < 0) flipWinding(g);
      g.clearGroups();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    const o0 = list[0];
    mesh.renderOrder = o0.renderOrder; mesh.castShadow = o0.castShadow; mesh.receiveShadow = o0.receiveShadow; mesh.frustumCulled = o0.frustumCulled; mesh.layers.mask = o0.layers.mask;
    mesh.userData.bakedFrom = list.length;
    anchor.add(mesh);
    for (const o of list) { o.parent.remove(o); gone.push(o); }
    saved += list.length - 1;
  }
  // 합쳐서 안 쓰게 된 모양·재질 버리기 (아직 다른 조각이 쓰거나 같이 쓰는 것은 그대로)
  if (gone.length) {
    const used = new Set();
    root.traverse((o) => { if (o.geometry) used.add(o.geometry); for (const m of [].concat(o.material || [])) used.add(m); });
    const done = new Set();
    for (const o of gone) for (const x of [o.geometry, o.material]) if (x && !used.has(x) && !done.has(x) && !isShared(x)) { done.add(x); x.dispose(); }
  }
  return saved;
}

// 캐릭터 하나(makeCharacter)의 꾸미기 모두. 바뀐 부분만 다시 (applyLook은 바뀐 부분만 새로 만듦 — 새 그룹은 아직 안 합쳐짐)
export function bakeChar(c, dry = false) {
  if (!BAKE_ON) return 0;
  const { outfit, hat, face } = c.parts();
  const g = c.group, p0 = g.position.clone(), sw0 = c.swingT;
  // 시험하는 동안 캐릭터가 걷고 가끔 휘두르는 것처럼 (걸음에 반응하는 망토·휘두르면 움직이는 장식 찾기)
  const sim = (i) => {
    g.position.set(p0.x + Math.sin(i * 0.15) * 0.4 * (i % 60 < 40 ? 1 : 0), p0.y, p0.z + (i % 60 < 40 ? i * 0.02 : 0));
    g.updateMatrixWorld(true);
    if (i % 50 === 10) c.swingT = performance.now() / 1000;
    else if (i % 50 > 10 && i % 50 < 40) c.swingT = performance.now() / 1000 - (i % 50 - 10) / 12; // 휘두른 뒤 시간이 흐르는 것처럼
  };
  let n = 0;
  try {
    if (outfit) n += bakePart(outfit.group, { tick: outfit.update, sim, keep: outfit.hatHide, dry });
    if (hat) n += bakePart(hat.group, { tick: hat.update, sim, dry });
    if (face) n += bakePart(face.group, { tick: face.update, sim, dry });
    // 탁구채 효과(userData.tick)는 경기 화면에서만 불림 → 광장에서는 그대로 서 있는 모양 (시험으로 돌리면 그 모습에 멈춰 버림)
    if (c.paddleModel) n += bakePart(c.paddleModel, { dry });
  } finally {
    g.position.copy(p0); g.updateMatrixWorld(true); c.swingT = sw0;
  }
  return n;
}
