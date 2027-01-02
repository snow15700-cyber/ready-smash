// 🦴 몸 휘기 (docs/dev/motion.md): 통짜 몸과 옷을 그릴 때 같은 곡선으로 휜다 → 옷마다 따로 고칠 필요가 없음. 보기만 다름(판정·네트워크 그대로)
// 허리(BEND.y0~y1)만 둥글게 휘고, 그 위(가슴·머리·손·탁구채)는 모양 그대로 따라간다. 모든 값이 0이면 원래 모습과 같음
//   const rig = makeBend(char); rig.refresh();      // refresh: 옷을 갈아입을 때마다 (조각 합치기 charBake.js를 한다면 그 뒤에)
//   rig.set({ fwd, side, twist, squash, gaze });    // 매 프레임, 라디안. fwd + = 앞으로 숙임 · side + = 오른쪽 · twist + = 왼쪽으로 비틂 · squash 1 = 그대로, 작으면 웅크림 · gaze 1 = 얼굴은 앞을 봄
//   rig.update();                                   // 가슴·머리 자리 계산 (휘는 기준 자리는 그릴 때 저절로 맞춰짐)
import * as THREE from 'three';
import { isShared } from '../util.js';
import { bakeMatchChar, geoKey } from '../charBake.js';

export const BEND = { y0: 0.3, y1: 0.82, neck: 1.0, cut: 0.06 }; // 휘는 높이(m) · 목 높이 · 이보다 긴 면은 잘게 나눔(매끈하게 휘게)
const rigOf = new WeakMap(); // 재질·조각 → 어느 몸의 것인가
const BASE_BC = THREE.Material.prototype.onBeforeCompile;

// 아래 GLSL과 bendPoint는 같은 계산 — 한쪽을 고치면 다른 쪽도
const GLSL = `
uniform mat4 uBendInv, uBendMat; uniform vec4 uBend; uniform float uBendHead;
void bodyBend(inout vec3 p, inout vec3 n) {
  float k = uBend.w, y = p.y;
  p.xz *= mix(1.0 / sqrt(k), 1.0, smoothstep(0.85, ${BEND.neck.toFixed(2)}, y));
  float hy = uBendHead * smoothstep(0.78, ${BEND.neck.toFixed(2)}, y);
  y = y < ${BEND.neck.toFixed(2)} ? y * k : y - ${BEND.neck.toFixed(2)} * (1.0 - k);
  float Y0 = ${BEND.y0.toFixed(2)} * k, L = ${(BEND.y1 - BEND.y0).toFixed(2)} * k;
  float s = clamp((y - Y0) / L, 0.0, 1.0), over = y - clamp(y, Y0, Y0 + L);
  float tw = uBend.z * s * s * (3.0 - 2.0 * s) + hy, c = cos(tw), q = sin(tw);
  mat2 R = mat2(c, -q, q, c);
  p.xz = R * p.xz; n.xz = R * n.xz;
  vec2 d = vec2(uBend.y, -uBend.x); float th = length(d); d = th > 1e-4 ? d / th : vec2(0.0, 1.0);
  float a = th * s, ca = cos(a), sa = sin(a);
  float out1 = th > 1e-4 ? (1.0 - ca) * L / th : 0.0, up = th > 1e-4 ? sa * L / th : L * s;
  float pa = dot(p.xz, d), na = dot(n.xz, d);
  p = vec3(p.xz + d * (pa * ca + over * sa - pa + out1), 0.0).xzy + vec3(0.0, Y0 + up - pa * sa + over * ca, 0.0);
  n = vec3(n.xz + d * (na * ca + n.y * sa - na), 0.0).xzy + vec3(0.0, -na * sa + n.y * ca, 0.0);
}
`;
const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// 몸 기준 점 하나가 휘면 어디로 가나 (목 위·가슴 자리 계산용, 가운데 축만)
function axisAt(b, y0) {
  const k = b.squash, y = y0 < BEND.neck ? y0 * k : y0 - BEND.neck * (1 - k);
  const Y0 = BEND.y0 * k, L = (BEND.y1 - BEND.y0) * k;
  const s = Math.max(0, Math.min(1, (y - Y0) / L)), over = y - Math.max(Y0, Math.min(Y0 + L, y));
  const th = Math.hypot(b.fwd, b.side), dx = th > 1e-4 ? b.side / th : 0, dz = th > 1e-4 ? -b.fwd / th : 1;
  const a = th * s, h = over * Math.sin(a) + (th > 1e-4 ? ((1 - Math.cos(a)) * L) / th : 0);
  return { x: dx * h, y: Y0 + (th > 1e-4 ? (Math.sin(a) * L) / th : L * s) + over * Math.cos(a), z: dz * h, a, dx, dz, tw: b.twist * smooth(s) };
}

// 긴 면을 몸 높이 방향으로 잘게 나눈다 (통짜 캡슐은 옆면이 위아래로 한 칸뿐이라 그대로 휘면 꺾인 종이처럼 됨). 겉모양은 그대로
function cutTall(geo, toBody, max) {
  const names = Object.keys(geo.attributes), P = geo.attributes.position, v = new THREE.Vector3();
  if (!P || Object.keys(geo.morphAttributes).length || names.some((n) => geo.attributes[n].isInterleavedBufferAttribute)) return null;
  const Y = []; for (let i = 0; i < P.count; i++) Y.push(v.fromBufferAttribute(P, i).applyMatrix4(toBody).y);
  const idx = geo.index ? Array.from(geo.index.array) : Y.map((_, i) => i);
  const inSpan = (a, b) => Math.max(Y[a], Y[b]) > BEND.y0 - 0.1 && Math.min(Y[a], Y[b]) < BEND.neck;
  const long = (a, b) => (inSpan(a, b) ? Math.abs(Y[a] - Y[b]) : 0);
  let any = false; for (let i = 0; i < idx.length && !any; i += 3) any = Math.max(long(idx[i], idx[i + 1]), long(idx[i + 1], idx[i + 2]), long(idx[i + 2], idx[i])) > max;
  if (!any) return null;
  const data = names.map((n) => ({ n, a: geo.attributes[n], size: geo.attributes[n].itemSize, v: [] }));
  for (const d of data) for (let i = 0; i < d.a.count; i++) for (let c = 0; c < d.size; c++) d.v.push(d.a.getComponent(i, c));
  const mids = new Map();
  const mid = (a, b) => {
    const key = a < b ? a * 1e7 + b : b * 1e7 + a;
    if (mids.has(key)) return mids.get(key);
    const i = Y.length; Y.push((Y[a] + Y[b]) / 2);
    for (const d of data) for (let c = 0; c < d.size; c++) d.v.push((d.v[a * d.size + c] + d.v[b * d.size + c]) / 2);
    mids.set(key, i); return i;
  };
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: idx.length, materialIndex: 0 }], out = [], outG = [];
  for (const g of groups) {
    const start = out.length, st = [];
    for (let i = g.start; i + 2 < Math.min(idx.length, g.start + g.count); i += 3) st.push([idx[i], idx[i + 1], idx[i + 2]]);
    while (st.length) {
      const [a, b, c] = st.pop(), ab = long(a, b), bc = long(b, c), ca = long(c, a), m = Math.max(ab, bc, ca);
      if (m <= max) { out.push(a, b, c); continue; }
      if (m === ab) { const q = mid(a, b); st.push([a, q, c], [q, b, c]); } else if (m === bc) { const q = mid(b, c); st.push([a, b, q], [a, q, c]); } else { const q = mid(c, a); st.push([a, b, q], [q, b, c]); }
    }
    outG.push([start, out.length - start, g.materialIndex]);
  }
  const ng = new THREE.BufferGeometry();
  for (const d of data) ng.setAttribute(d.n, new THREE.Float32BufferAttribute(d.v, d.size));
  ng.setIndex(out);
  if (geo.groups.length) for (const g of outG) ng.addGroup(...g);
  return ng;
}

// clone()은 셰이더 바꾸기를 안 옮겨서 직접 (이미 휘게 한 것은 원래 셰이더로 되돌려 복사)
const raw = new WeakMap();
const copyMat = (m) => { const c = m.clone(), o = raw.get(m) || { f: m.onBeforeCompile, k: m.customProgramCacheKey }; if (o.f !== BASE_BC) { c.onBeforeCompile = o.f; c.customProgramCacheKey = o.k; } return c; };

export function makeBend(char) {
  const U = { uBendInv: { value: new THREE.Matrix4() }, uBendMat: { value: new THREE.Matrix4() }, uBend: { value: new THREE.Vector4(0, 0, 0, 1) }, uBendHead: { value: 0 } };
  const b = { fwd: 0, side: 0, twist: 0, squash: 1, gaze: 0 };
  // 가슴(chest) = 허리 위에 얹힌 것: 탁구채 팔·반대 손 / 머리(neck) = 머리·모자·얼굴·악세사리
  const chest = new THREE.Group(), neck = new THREE.Group();
  char.body.add(chest); chest.add(neck);
  neck.position.y = BEND.neck;
  const neckIn = new THREE.Group(); neckIn.position.y = -BEND.neck; neck.add(neckIn);
  // 머리·손을 가슴에 붙이기(true)·몸으로 되돌리기(false, 광장·집의 figSay.js가 동작이 끝날 때: 눕기·감정표현 등은 원래 구조를 씀)
  function attach(on) {
    (on ? neckIn : char.body).add(char.head, char.hatAt, char.faceAt, char.accAt);
    const to = on ? chest : char.body; to.add(char.arm); if (!char.hands.holding) to.add(char.hands.off); // 물건을 쥔 손은 그대로
    char.chest = on ? chest : null;
  }
  attach(true);

  const patch = (m) => {
    raw.set(m, { f: m.onBeforeCompile, k: m.customProgramCacheKey });
    const old = m.onBeforeCompile, oldKey = old === BASE_BC ? '' : m.customProgramCacheKey();
    const lit = !m.isMeshBasicMaterial && !m.isMeshDepthMaterial && !m.isPointsMaterial;
    m.onBeforeCompile = function (sh, r) {
      if (old !== BASE_BC) old.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      // 화면 자리(mvPosition)까지 다 계산된 뒤에 몸 기준으로 되돌려 휜다 → 조각이 어떻게 붙어 있든(회전·크기·여러 개 그리기) 같은 식
      const add = `
{ mat3 vr = transpose(mat3(viewMatrix)); vec3 bp = (uBendInv * vec4(vr * (mvPosition.xyz - viewMatrix[3].xyz), 1.0)).xyz, bn = vec3(0.0, 1.0, 0.0);
${lit ? '#ifndef FLAT_SHADED\nbn = normalize(transpose(mat3(uBendMat)) * (vr * vNormal));\n#endif' : ''}
bodyBend(bp, bn);
bendWorld = uBendMat * vec4(bp, 1.0); mvPosition = viewMatrix * bendWorld; gl_Position = projectionMatrix * mvPosition;
${lit ? '#ifndef FLAT_SHADED\nvNormal = normalize(mat3(viewMatrix) * (mat3(uBendMat) * bn));\n#endif' : ''}
}
`;
      const last = 'gl_Position = projectionMatrix * mvPosition;';
      let v = sh.vertexShader;
      v = v.includes('#include <project_vertex>') ? v.replace('#include <project_vertex>', '#include <project_vertex>' + add) : v.replace(last, last + add);
      v = v.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nworldPosition = bendWorld;\n#endif');
      sh.vertexShader = GLSL + v.replace('void main() {', 'void main() {\nvec4 bendWorld;');
    };
    m.customProgramCacheKey = () => 'bend' + (lit ? 1 : 0) + oldKey;
    rigOf.set(m, api);
    m.needsUpdate = true;
  };
  const depth = new THREE.MeshDepthMaterial(); // 그림자도 같이 휘게

  const rel = new THREE.Matrix4(), inv = new THREE.Matrix4();
  // 몸·옷 조각에 붙이기. 돌려줌 { meshes, before, after } = 조각 수, 나누기 전·뒤 꼭짓점 수
  // swap = 광장용(figSay.js): 재질을 갈아 끼우지 않고 휘는 재질을 따로 만들어 list로 돌려줌 [{ o, old, neu, cull }]
  const spare = new Map(); // swap: 원래 재질 → 휘는 재질
  function refresh(swap = false) {
    const { outfit } = char.parts(), stat = { meshes: 0, before: 0, after: 0, still: 0, list: [] };
    char.group.updateMatrixWorld(true); inv.copy(char.body.matrixWorld).invert();
    const list = [], own = new Map();
    const walk = (o) => { if (o === chest) return; if ((o.isMesh || o.isPoints) && o.material && !o.material.isShaderMaterial) list.push(o); for (const c of o.children) walk(c); };
    walk(char.body);
    // 머리·손·탁구채와 같이 쓰는 재질(흰 몸 = 흰 머리)은 따로 복사: 안 그러면 가슴을 따라간 머리가 한 번 더 휨
    const upper = new Set(); chest.traverse((o) => { for (const m of [].concat(o.material || [])) upper.add(m); });
    // 스스로 모양을 바꾸는 조각(펄럭이는 망토 등)은 나누지 않는다: 잠깐 돌려 보고 찾음
    const k0 = new Map(list.map((o) => [o, geoKey(o.geometry)]));
    if (outfit?.update && (!swap || list.some((o) => rigOf.get(o) !== api))) for (let i = 0; i < 12; i++) outfit.update(i * 0.21, 0.05);
    if (swap) {
      const used = new Set(); for (const o of list) for (const m of [].concat(o.material)) used.add(m);
      for (const [m, to] of spare) if (!used.has(m)) { to.dispose(); spare.delete(m); }
      const bent = (m) => { if (!m || m.isShaderMaterial) return m; let to = spare.get(m); if (!to) { to = copyMat(m); spare.set(m, to); patch(to); } return to; };
      for (const o of list) stat.list.push({ o, old: o.material, neu: Array.isArray(o.material) ? o.material.map(bent) : bent(o.material), cull: o.frustumCulled, dep: o.customDepthMaterial });
      stat.depth = depth;
    }
    for (const o of list) {
      if (rigOf.get(o) === api) continue;
      rigOf.set(o, api); stat.meshes++;
      const n = o.geometry.attributes.position?.count || 0; stat.before += n;
      if (geoKey(o.geometry) !== k0.get(o)) stat.still++;
      else if (o.isMesh && !o.isInstancedMesh) {
        const g = cutTall(o.geometry, rel.multiplyMatrices(inv, o.matrixWorld), BEND.cut);
        if (g) { if (!isShared(o.geometry)) o.geometry.dispose(); o.geometry = g; }
      }
      stat.after += o.geometry.attributes.position?.count || 0;
      if (swap) continue;
      const fix = (m) => { if (!m || m.isShaderMaterial || rigOf.get(m) === api) return m; let to = own.get(m); if (!to) { to = rigOf.has(m) || isShared(m) || upper.has(m) ? copyMat(m) : m; own.set(m, to); patch(to); } return to; };
      o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
      if (o.isMesh) o.customDepthMaterial = depth;
      o.frustumCulled = false; // 휘면 원래 크기 밖으로 나감
    }
    return stat;
  }

  const qb = new THREE.Quaternion(), qt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3(), one = new THREE.Quaternion();
  const api = {
    chest, neck, now: b, refresh, attach,
    dispose() { for (const m of spare.values()) m.dispose(); spare.clear(); depth.dispose(); },
    set(p) { for (const k in b) if (p[k] != null) b[k] = p[k]; },
    update() {
      b.squash = Math.max(0.5, Math.min(1.3, b.squash));
      const at = axisAt(b, BEND.neck);
      qt.setFromAxisAngle(UP, at.tw); qb.setFromAxisAngle(ax.set(at.dz, 0, -at.dx), at.a);
      chest.quaternion.copy(qb).multiply(qt);
      chest.position.set(0, -BEND.neck, 0).applyQuaternion(chest.quaternion); chest.position.x += at.x; chest.position.y += at.y; chest.position.z += at.z;
      const own = !!char.parts().outfit?.hideHead; // 머리까지 옷인 캐릭터(병아리 등): 얼굴은 좌우로만 돌림 (몸 위쪽을 비틀어서)
      const yaw = -at.tw * b.gaze;
      if (own) neck.quaternion.setFromAxisAngle(UP, yaw);
      else neck.quaternion.copy(one).slerp(qb.copy(chest.quaternion).invert(), b.gaze);
      U.uBend.value.set(b.fwd, b.side, b.twist, b.squash); U.uBendHead.value = own ? yaw : 0;
    },
  };
  // 휘는 기준 = 그리는 순간의 몸 자리: 나중에 다른 연출이 몸을 옮겨도 어긋나지 않게, 자리를 계산할 때마다 같이 맞춤
  chest.updateMatrixWorld = function (force) {
    U.uBendMat.value.copy(char.body.matrixWorld); U.uBendInv.value.copy(char.body.matrixWorld).invert();
    THREE.Group.prototype.updateMatrixWorld.call(this, force);
  };
  patch(depth);
  return api;
}

// 🏓 경기 선수: 조각 합치기 + 뼈대 (옷이 바뀌었을 때만 다시). charBake의 bakeMatchChar 대신 부른다
export function dressMatchChar(c, solid = false) {
  if (!c) return;
  bakeMatchChar(c, solid);
  if (!c.rig) { c.rig = makeBend(c); c.chest = c.rig.chest; }
  const { outfit } = c.parts();
  if (c.rig.worn === (outfit || 'none')) return;
  c.rig.worn = outfit || 'none';
  const op = c.opacity();
  c.rig.refresh();
  if (op) { c.group.userData.op = null; c.setOpacity(...op); } // 새로 복사한 재질도 같은 투명도로
}
