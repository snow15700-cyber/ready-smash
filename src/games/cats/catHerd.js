// 🐱 고양이 떼 한꺼번에 그리기 (docs/dev/cats.md '새 고양이' 2단계) — 광장·선착장(plazaCats.js)·내 집(homeCat.js)과 시험 페이지(/cat-load-mock.html)에서 씀
// 고양이가 몇 마리든 그리기 수가 거의 그대로다:
//  · 동작을 처음에 한 번 계산해 뼈 자리를 그림(텍스처) 한 장에 담음 → 고양이마다 '몇 번째 줄'만 알려 주면 그래픽카드가 몸을 움직임 (매 프레임 뼈 계산 없음)
//  · 같은 종류끼리 한 번에(인스턴싱). 거리마다 모양 셋(가까이·중간·멀리), 화면 밖은 뺌 · 얼굴도 몸과 한 덩어리 · 테두리는 6종이 같이
//   const herd = makeHerd(300); scene.add(herd.group);
//   const c = herd.add('cheese'); c.x = 1; c.yaw = 0; c.wear = { bell: true }; c.play('loaf', t);   // c.look = [끄덕, 좌우, 갸웃] 동작 위에 고개만 더 돌리기 · c.lift 폴짝 높이
//   매 프레임 herd.update(t, camera)
import * as THREE from 'three';
import { KIT, OUTLINE } from '../fishing/models.js';
import { CAT_IDS, COATS, WEAR_COLOR } from './models.js';
import { LEN, POSES, REST, WEARS, WEAR_BONE, addPatches, catShape, makeNewCat, mixPose, patches, poseOf, wearPart } from './newCat.js';

const FPS = 30, BONES = REST.length, W = BONES * 3 + 1, MIX = 0.35, TAIL_MIX = 0.3; // 한 줄 = 뼈 15개 × 3칸 + 눈·입 1칸
const LODS = [{ hb: 0.028, hh: 0.036, seg: 0.8, far: 6 }, { hb: 0.04, hh: 0.058, seg: 0.5, far: 13 }, { hb: 0.056, hh: 0.092, seg: 0.35, far: 70 }]; // far = 이 거리(m)까지
const PATCH_MAX = 14;
const PART = { nose: 1, eye: 2, happy: 3, calm: 4, mouth: 5, yawn: 6 };

// ── 동작을 그림 한 장으로 ──
let baked = null;
function bake() {
  if (baked) return baked;
  const cat = makeNewCat('cheese'), { bones, pose } = cat.userData, clip = {};
  let rows = 0;
  for (const [name] of POSES) { const n = Math.round(LEN[name] * FPS); clip[name] = { at: rows, n, len: LEN[name] }; rows += n + 1; }
  const data = new Uint16Array(W * rows * 4), H = THREE.DataUtils.toHalfFloat; let o = 0;
  for (const [name] of POSES) {
    const { n, len } = clip[name];
    for (let i = 0; i <= n; i++) { // 마지막 줄 = 첫 줄 (한 바퀴 이어짐)
      const u = ((i % n) / n) * len; let p = poseOf(name, u, u);
      if (name !== 'climb' && name !== 'hop' && u > len - TAIL_MIX) p = mixPose(p, poseOf(name, u - len, 0), (u - len + TAIL_MIX) / TAIL_MIX); // 끝을 처음으로 녹여 이음
      pose(p); cat.updateMatrixWorld(true);
      for (const b of bones) { const e = b.matrixWorld.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o++] = H(e[c * 4 + r]); }
      data[o++] = H(p.eye[0]); data[o++] = H(p.eye[1]); data[o++] = H(p.eye[3]); data[o++] = 0;
    }
  }
  const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; // 줄 사이는 그래픽카드가 섞어 줌
  return (baked = { tex, rows, clip });
}

// ── 몸 + 얼굴을 한 덩어리로 ──
function lower(g, k) { // 둥근 조각을 면이 적게 다시
  const p = g.parameters, n = (v, min) => Math.max(min, Math.round(v * k));
  if (g.type === 'SphereGeometry') return new THREE.SphereGeometry(p.radius, n(p.widthSegments, 5), n(p.heightSegments, 3));
  if (g.type === 'TorusGeometry') return new THREE.TorusGeometry(p.radius, p.tube, n(p.radialSegments, 3), n(p.tubularSegments, 5), p.arc);
  if (g.type === 'CircleGeometry') return new THREE.CircleGeometry(p.radius, n(p.segments, 6));
  return g;
}
const shapes = LODS.map(() => null);
const shapeOf = (l) => (shapes[l] ||= catShape(LODS[l].hb, LODS[l].hh));
function geometry(d) {
  const g = new THREE.BufferGeometry(), put = (k, a, n, T = Float32Array, norm = false) => g.setAttribute(k, new THREE.BufferAttribute(new T(a), n, norm));
  put('position', d.pos, 3); put('normal', d.nor, 3); put('bone', d.si, 4, Uint8Array); put('weight', d.sw.map((v) => Math.round(v * 255)), 4, Uint8Array, true);
  if (d.part) { put('part', d.part, 1); put('pivot', d.piv, 3); put('tint', d.col, 3); }
  g.setIndex(d.idx); return g;
}
function catGeo(id, l) {
  const s = shapeOf(l), n = s.pos.length / 3, d = { pos: [...s.pos], nor: [...s.nor], idx: [...s.idx], si: [...s.si], sw: [...s.sw], part: new Array(n).fill(0), piv: new Array(n * 3).fill(0), col: new Array(n * 3).fill(0) };
  const cat = makeNewCat(id), head = cat.userData.bones[2], v = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), c = new THREE.Color();
  const take = (o, part) => {
    o.updateMatrix(); const pv = o.position.clone().add(REST[2]);
    o.traverse((q) => {
      if (!q.isMesh || (l === 2 && q.geometry.parameters.radius < 0.0125)) return; // 아주 작은 반짝이는 멀리서 뺌
      m.identity(); for (let a = q; a !== head; a = a.parent) { a.updateMatrix(); m.premultiply(a.matrix); }
      const g = lower(q.geometry, LODS[l].seg), P = g.attributes.position, N = g.attributes.normal, at = d.pos.length / 3; nm.getNormalMatrix(m); c.copy(q.material.color);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m).add(REST[2]); d.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); d.nor.push(v.x, v.y, v.z);
        d.si.push(2, 0, 0, 0); d.sw.push(1, 0, 0, 0); d.part.push(PART[part]); d.piv.push(pv.x, pv.y, pv.z); d.col.push(c.r, c.g, c.b);
      }
      for (const i of g.index.array) d.idx.push(i + at);
    });
  };
  for (const o of [...head.children]) {
    const k = o.userData.part; if (!k || (l === 2 && k === 'mouth')) continue;
    if (k === 'arc') { o.visible = true; o.rotation.z = 0; o.position.y = -0.014; take(o, 'happy'); o.rotation.z = Math.PI; o.position.y = 0.012; take(o, 'calm'); }
    else { if (k === 'eye' || k === 'yawn') o.scale.set(1, 1, k === 'eye' ? 0.6 : 1); take(o, k); }
  }
  return geometry(d);
}

// 옷 한 벌 (방울·리본·산타 모자): 색이 고양이마다 다른 곳은 tint = 흰색 + part 1, 나머지는 제 색
function wearGeo(kind) {
  const d = { pos: [], nor: [], idx: [], si: [], sw: [], part: [], piv: [], col: [] }, g = wearPart('cheese', kind), at = WEAR_BONE[kind], own = { bell: 'collar', ribbon: 'ribbon' }[kind];
  const mine = own && new THREE.Color(WEAR_COLOR.cheese[own]), v = new THREE.Vector3(), nm = new THREE.Matrix3(); g.updateMatrixWorld(true);
  g.traverse((q) => {
    if (!q.isMesh) return; const e = lower(q.geometry, 0.75), P = e.attributes.position, N = e.attributes.normal, o = d.pos.length / 3, c = q.material.color, me = mine?.equals(c); nm.getNormalMatrix(q.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(q.matrixWorld).add(REST[at]); d.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); d.nor.push(v.x, v.y, v.z);
      d.si.push(at, 0, 0, 0); d.sw.push(1, 0, 0, 0); d.part.push(me ? 1 : 0); d.piv.push(0, 0, 0); d.col.push(...(me ? [1, 1, 1] : [c.r, c.g, c.b]));
    }
    for (const i of e.index.array) d.idx.push(i + o);
  });
  return geometry(d);
}

// ── 셰이더 ── clip = (지금 줄, 앞 동작 줄, 섞기 0~1, 눈 깜빡임 어긋남)
const HEAD = `
attribute vec4 bone, weight, clip; attribute vec3 look; uniform sampler2D bones; uniform float clock; varying vec3 vRest;
uniform vec3 rest[${BONES}];
vec4 cell(float c, float row) { return textureLod(bones, vec2((c + 0.5) / ${W}.0, row), 0.0); }
void catRow(float row, inout vec3 P, inout vec3 N, vec3 p, vec3 n, float k) {
  for (int i = 0; i < 4; i++) { float w = weight[i] * k; if (w <= 0.0) continue;
    int b = int(bone[i] + 0.5); float c = float(b) * 3.0; vec4 a = cell(c, row), e = cell(c + 1.0, row), f = cell(c + 2.0, row), q = vec4(p - rest[b], 1.0);
    P += w * vec3(dot(a, q), dot(e, q), dot(f, q)); N += w * vec3(dot(a.xyz, n), dot(e.xyz, n), dot(f.xyz, n)); }
}
void catMove(vec3 p, vec3 n, out vec3 P, out vec3 N) { P = vec3(0.0); N = vec3(0.0); float s = weight.x + weight.y + weight.z + weight.w; catRow(clip.x, P, N, p, n, (1.0 - clip.z) / s); if (clip.z > 0.0) catRow(clip.y, P, N, p, n, clip.z / s);
  if (dot(look, look) > 0.0 && (abs(bone.x - 2.0) < 0.1 || bone.x > 11.5 && bone.x < 13.5)) { // 머리·귀·리본·모자만 머리 가운데를 축으로 더 돌림
    vec3 h = vec3(cell(6.0, clip.x).w, cell(7.0, clip.x).w, cell(8.0, clip.x).w); if (clip.z > 0.0) h = mix(h, vec3(cell(6.0, clip.y).w, cell(7.0, clip.y).w, cell(8.0, clip.y).w), clip.z);
    vec3 c = cos(look), d = sin(look);
    mat3 R = mat3(c.y, 0.0, -d.y, 0.0, 1.0, 0.0, d.y, 0.0, c.y) * mat3(1.0, 0.0, 0.0, 0.0, c.x, d.x, 0.0, -d.x, c.x) * mat3(c.z, d.z, 0.0, -d.z, c.z, 0.0, 0.0, 0.0, 1.0);
    P = h + R * (P - h); N = R * N;
  }
}
`;
const FACE = `attribute float part; attribute vec3 pivot, tint; varying vec4 vTint;
vec3 facePart(vec3 p) { // 눈 뜨기·감기(^ ^ / ‿)·깜빡임·하품: 안 보일 조각은 한 점으로 모음
  if (part < 1.5) return p;
  vec4 e = mix(cell(${W - 1}.0, clip.x), cell(${W - 1}.0, clip.y), clip.z);
  bool happy = e.y > 0.5, calm = !happy && (e.y < -0.5 || mod(clock + clip.w, 4.1) < 0.14); vec2 s = vec2(0.0);
  if (part < 2.5) { if (!happy && !calm) s = vec2(max(1.0, e.x), max(0.1, e.x)); }
  else if (part < 3.5) s = vec2(happy); else if (part < 4.5) s = vec2(calm);
  else if (part < 5.5) s = vec2(e.z <= 0.05); else if (e.z > 0.05) s = vec2(0.5 + e.z * 0.5, e.z);
  return s.x == 0.0 ? pivot : pivot + (p - pivot) * vec3(s, 1.0);
}`;

export function makeHerd(max = 200) {
  const { tex, rows, clip } = bake(), group = new THREE.Group(), cats = [], uni = { bones: { value: tex }, rest: { value: REST }, clock: { value: 0 } };
  const furMat = (id) => {
    const C = COATS[id], m = KIT.toon(C.base), list = patches(C); list.push([0.17, REST[2].y - 0.07, 0.24, 0.055, 0.031, 0.1, 0, new THREE.Color(C.base).lerp(new THREE.Color(0xff8fa8), 0.55).getHex()]); // 볼터치도 무늬로
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni); addPatches(s, list, PATCH_MAX);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}${FACE}`)
        .replace('#include <beginnormal_vertex>', 'vec3 catP, objectNormal; catMove(facePart(position), normal, catP, objectNormal); vRest = position; vTint = vec4(tint, step(0.5, part));')
        .replace('#include <begin_vertex>', 'vec3 transformed = catP;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vTint.rgb, step(0.5, vTint.a));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'catherd'; return m;
  };
  const line = new THREE.MeshBasicMaterial({ color: OUTLINE.uniforms.c.value.clone().convertSRGBToLinear(), side: THREE.BackSide, toneMapped: false });
  line.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', 'vec3 transformed, catN; catMove(position, normal, transformed, catN); transformed += normalize(catN) * 0.0165;');
  };
  // 그리는 묶음: 종류 6 × 거리 3 + 테두리 3 + 바닥 그림자 1. 비어 있으면 안 그림
  const batch = (geo, mat, n = max) => {
    const g = geo.clone(), clipA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); const lookA = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); clipA.setUsage(THREE.DynamicDrawUsage); lookA.setUsage(THREE.DynamicDrawUsage); g.setAttribute('clip', clipA); g.setAttribute('look', lookA);
    const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.raycast = () => {}; group.add(m); // 누르기는 쓰는 쪽이 자리로 셈
    return m;
  };
  const fur = {}, lines = LODS.map((_, l) => batch(geometry(shapeOf(l)), line));
  const furOf = (id) => (fur[id] ||= ((mat) => LODS.map((_, l) => batch(catGeo(id, l), mat)))(furMat(id))); // 그 종류가 처음 나올 때 만듦
  // 옷: 입은 고양이가 처음 나올 때 만듦. 한 가지에 그리기 2번(옷 + 테두리), 몇 마리가 입어도 같음. 멀면(13m~) 방울은 안 그림
  const wearMat = KIT.toon(0xffffff);
  wearMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}attribute float part; attribute vec3 tint, own; varying vec3 vTint;`)
      .replace('#include <beginnormal_vertex>', 'vec3 catP, objectNormal; catMove(position, normal, catP, objectNormal); vRest = position; vTint = part > 0.5 ? own : tint;').replace('#include <begin_vertex>', 'vec3 transformed = catP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  wearMat.customProgramCacheKey = () => 'catwear';
  const wears = {}, tintOf = Object.fromEntries(CAT_IDS.map((id) => [id, { bell: new THREE.Color(WEAR_COLOR[id].collar), ribbon: new THREE.Color(WEAR_COLOR[id].ribbon), hat: new THREE.Color(1, 1, 1) }]));
  const wearOf = (k) => (wears[k] ||= ((g) => { const m = batch(g, wearMat), own = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); own.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('own', own); return [m, batch(g, line)]; })(wearGeo(k)));
  const sg = new THREE.CircleGeometry(0.24, 20); sg.rotateX(-Math.PI / 2); sg.scale(0.85, 1, 1.15);
  const shade = batch(sg, new THREE.MeshBasicMaterial({ color: 0x2a2030, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const all = () => [...Object.values(fur).flat(), ...lines, ...Object.values(wears).flat(), shade];
  const row = (name, t) => { const c = clip[name], u = name === 'hop' ? Math.max(0, Math.min(1, t / c.len)) : (((t % c.len) + c.len) % c.len) / c.len; // 폴짝은 한 번만(끝에서 멈춤)
    return (c.at + u * c.n + 0.5) / rows; };
  const write = (m, c, s, sn, cs, a, b, k, y = c.y + c.lift) => {
    const i = m.count++, M = m.instanceMatrix.array, o = i * 16, A = m.geometry.attributes.clip.array, q = i * 4;
    M[o] = cs * s; M[o + 2] = -sn * s; M[o + 5] = s; M[o + 8] = sn * s; M[o + 10] = cs * s; M[o + 12] = c.x; M[o + 13] = y; M[o + 14] = c.z; M[o + 15] = 1;
    A[q] = a; A[q + 1] = b; A[q + 2] = k; A[q + 3] = c.seed; m.geometry.attributes.look.array.set(c.look, i * 3);
  };
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1), eye = new THREE.Vector3();
  const herd = {
    group, cats, seen: 0,
    add(id = 'cheese') {
      if (!CAT_IDS.includes(id)) id = 'cheese'; if (cats.length >= max) return null; furOf(id);
      const c = { id, wear: {}, x: 0, y: 0, z: 0, yaw: 0, lift: 0, look: [0, 0, 0], scale: 0.75, visible: true, seed: Math.random() * 4, now: 'sit', t0: 0, was: 'sit', w0: 0, cut: -9,
        play(name, t) { if (name === c.now || !clip[name]) return;
          const k = t - c.cut; if (k < MIX && name === c.was) { c.was = c.now; c.now = name; [c.w0, c.t0] = [c.t0, c.w0]; c.cut = t - (MIX - k); return; } // 섞이던 중에 되돌아가면 그 자리에서 거꾸로 (툭 튀지 않게)
          c.was = c.now; c.w0 = c.t0; c.now = name; c.t0 = c.cut = t; } }; // 0.35초 동안 앞 동작에서 섞여 넘어감
      cats.push(c); return c;
    },
    remove(c) { const i = cats.indexOf(c); if (i >= 0) cats.splice(i, 1); },
    update(t, camera) {
      uni.clock.value = t % 4100; camera.updateMatrixWorld(); group.updateWorldMatrix(true, false); group.worldToLocal(camera.getWorldPosition(eye)); // 고양이 자리는 부모(광장) 기준
      fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(group.matrixWorld));
      for (const k of WEARS) if (!wears[k] && cats.some((c) => c.wear[k])) wearOf(k);
      const list = all(); for (const m of list) m.count = 0; herd.seen = 0;
      const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 0.41; // 망원이면 멀어도 크게 보임 (기준 45도)
      for (const c of cats) {
        if (!c.visible) continue;
        const d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) * zoom, l = LODS.findIndex((L) => d < L.far); if (l < 0) continue;
        ball.center.set(c.x, c.y + 0.4, c.z); if (!fr.intersectsSphere(ball)) continue;
        const k = Math.max(0, 1 - (t - c.cut) / MIX), mix = k * k * (3 - 2 * k), a = row(c.now, t - c.t0), b = mix ? row(c.was, t - c.w0) : a, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
        write(fur[c.id][l], c, c.scale, sn, cs, a, b, mix); write(lines[l], c, c.scale, sn, cs, a, b, mix); write(shade, c, c.scale, sn, cs, 0, 0, 0, c.y); herd.seen++;
        for (const k of WEARS) if (c.wear[k] && (l < 2 || k !== 'bell')) { const [m, o] = wears[k]; tintOf[c.id][k].toArray(m.geometry.attributes.own.array, m.count * 3); write(m, c, c.scale, sn, cs, a, b, mix); write(o, c, c.scale, sn, cs, a, b, mix); }
      }
      for (const m of list) { m.visible = m.count > 0; if (!m.count) continue; for (const [at, n] of [[m.instanceMatrix, 16], [m.geometry.attributes.clip, 4], [m.geometry.attributes.look, 3], [m.geometry.attributes.own, 3]]) { if (!at) continue; at.clearUpdateRanges(); at.addUpdateRange(0, m.count * n); at.needsUpdate = true; } }
    },
    headOf(c, t, out) { // 지금 머리 가운데 (부모 기준) — 쓰다듬는 손 자리
      const p = poseOf(c.now, t - c.t0), x = (p.root[3] + p.head[0]) * c.scale, z = (p.root[4] + p.head[2]) * c.scale, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
      return out.set(c.x + k * x + s * z, c.y + c.lift + (p.root[0] + p.head[1]) * c.scale, c.z - s * x + k * z);
    },
    dispose() { for (const m of all()) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } group.removeFromParent(); baked?.tex.dispose(); }, // 그림은 같이 쓰는 것이라 다른 화면은 다음에 그릴 때 저절로 다시 올림 (안 비우면 치운 집 렌더러가 메모리에 남음)
  };
  return herd;
}
export const herdStats = () => ({ rows: baked?.rows, kb: baked ? Math.round((baked.rows * W * 8) / 1024) : 0, tris: LODS.map((_, l) => catGeo('cheese', l).index.count / 3 + shapeOf(l).idx.length / 3) });
