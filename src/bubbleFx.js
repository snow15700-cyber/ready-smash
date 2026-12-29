// 경기장 거품 효과 (docs/dev/plaza.md 16장, 사용자 확정 = '2 섞은 것'): 탁구대(세상 원점)에서 바깥으로 물결이 퍼지며
// 떠나는 세상(광장 또는 경기장)의 물건은 하나둘 줄어들며 땅속으로, 오는 세상의 물건은 하나둘 '뿅' 솟아난다.
// 바닥·하늘·먼 언덕처럼 큰 것은 물결 원을 경계로 안/밖을 잘라서 바꾼다. 시안은 bubble.html.
// - 합친 배경(arena-bake.js)의 메시는 꼭짓점마다 물건 가운데(piv)가 있어 그래픽 카드가 물건마다 따로 움직인다 (느린 PC도 가볍게).
// - 합치지 않은 물건(움직이는 것·반투명 등)은 자바스크립트로 물건마다 크기를 바꾼다.
import * as THREE from 'three';
import { smoothstep as ease } from './util.js';

export const WAVE_DUR = 2.0; // 초
// 물결 반지름(m): 처음 1.2초에 22m까지 천천히(가까운 물건이 하나둘), 그다음 먼 곳까지 빠르게
export const waveR = (q) => (q <= 0 ? -1 : q >= 1 ? 1e5 : q < 0.6 ? 22 * Math.pow(q / 0.6, 1.3) : 22 + ((q - 0.6) / 0.4) * 420);
const W = 5; // 물건 하나가 사라지거나 솟는 동안 물결이 가는 거리(m)
const back = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

const VERT_HEAD = `
uniform float uR, uMode, uKind; uniform mat4 uRootM;
attribute vec4 piv;
varying vec3 vWp; varying float vBig;
float bkE(float t) { float c = 1.9, u = t - 1.0; return 1.0 + (c + 1.0) * u * u * u + c * u * u; }`; // pow는 밑이 음수면 그래픽 카드마다 값이 달라서(부호가 사라져 4배로 커짐) 직접 곱함
const VERT_BODY = `
  vBig = uKind > 1.5 ? 0.0 : piv.w; // 2 = 따로 움직이는 물건(물결은 자바스크립트가), 투명 구멍만
  if (uKind < 1.5 && piv.w < 0.5 && uMode > -0.5) {
    vec3 pw = (uRootM * vec4(piv.xyz, 1.0)).xyz;
    float k = clamp((uR - length(pw.xz)) / ${W.toFixed(1)}, 0.0, 1.0);
    float s = uMode > 0.5 ? (k > 0.0 ? bkE(k) : 0.0) : 1.0 - k * k * (3.0 - 2.0 * k);
    float h = max(0.3, transformed.y - piv.y);
    transformed = piv.xyz + (transformed - piv.xyz) * max(s, 0.0);
    transformed.y -= (uMode > 0.5 ? 1.0 - k : k) * 0.35 * h;
  }`;
const FRAG_HEAD = 'uniform float uR, uMode, uCut; uniform vec3 uCam, uMe; varying vec3 vWp; varying float vBig;';
const FRAG_BODY = `
  if (vBig > 0.5 && uMode > -0.5) { float dd = length(vWp.xz); if (uMode > 0.5 ? dd > uR : dd < uR) discard; }
  // 투명 구멍: 카메라와 내 캐릭터 사이를 가리는 벽·물건은 그 자리만 뚫어서 보이게 (바닥은 그대로)
  if (uCut > 0.5 && vWp.y > 0.12) {
    vec3 ab = uMe - uCam; float L = length(ab); vec3 dv = ab / max(L, 0.001);
    float tt = dot(vWp - uCam, dv);
    if (tt > 0.3 && tt < L - 0.7) { float rr = 0.55 + 0.75 * clamp(tt / L, 0.0, 1.0); if (length(vWp - (uCam + dv * tt)) < rr) discard; }
  }`;

// 재질에 물결·투명 구멍 셰이더를 넣는다. kind: 'piv' = 합친 메시(물건마다 셰이더로) · 'big' = 원으로 자르기 · 'unit' = 투명 구멍만
// (배경이 원래 쓰던 셰이더 바꾸기가 있으면 그걸 먼저 하고 덧붙임)
// st.on = false면 원래 셰이더 그대로 (armWave): 물결 셰이더에는 '버리기(discard)'가 있어 그래픽 카드가 가려진 곳까지 다 칠한다 → 광장에서는 꺼 둠
function patch(m, U, { pivAttr, kind = pivAttr ? 'piv' : 'big' }, st = { on: true }) {
  const prev = m.onBeforeCompile, key0 = m.customProgramCacheKey, prevKey = key0 === THREE.Material.prototype.customProgramCacheKey ? () => prev.toString() : key0.bind(m); // 기본 열쇠는 셰이더 바꾸기 글자라서, 바꾸기 전 글자로
  const KU = { value: kind === 'unit' ? 2 : kind === 'big' ? 1 : 0 };
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    Object.assign(sh.uniforms, U, { uKind: KU }); // 꺼져 있어도 값은 늘 넣어 둠 (three가 재질마다 마지막 값 묶음 하나를 같이 씀)
    if (!st.on) return;
    let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (pivAttr ? VERT_HEAD : VERT_HEAD.replace('attribute vec4 piv;', 'const vec4 piv = vec4(0.0, 0.0, 0.0, 1.0);')));
    v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    v = v.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    sh.vertexShader = v;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('void main() {', 'void main() {' + FRAG_BODY);
  };
  m.customProgramCacheKey = () => (st.on ? 'wave' + kind : '') + prevKey();
  m.needsUpdate = true;
  return { m, st };
}
// 물결 셰이더 켜기/끄기: 한 번에 n개씩 (한꺼번에 바꾸면 그 프레임이 0.07초 멈춤). 두 셰이더 다 재질이 기억하므로 다시 만들지 않음. 다 됐으면 true
export function armWave(wv, on, n = Infinity) {
  if (wv.armed === on && wv.at >= wv.mats.length) return true;
  if (wv.armed !== on) { wv.armed = on; wv.at = 0; }
  for (; wv.at < wv.mats.length && n > 0; wv.at++) { const { m, st } = wv.mats[wv.at]; if (st.on !== on) { st.on = on; m.needsUpdate = true; n--; } }
  return wv.at >= wv.mats.length;
}

// 어떤 재질을 어떻게 바꿀지 정하기 (재질은 아직 안 바꿈) — prepWave와 미리 그림 준비(wavePreview)가 같이 씀
// 돌려줌: plan = [{ m: 메시, opts, copy }] (copy = 이 메시만 재질을 복사해서) · units = 자바스크립트로 움직일 물건
function planWave(root, extra) {
  const plan = [], units = [];
  const pivMats = new Set(), bigMeshes = new Set(), used = new Set(); // used = 큰 것 말고 다른 물건도 쓰는 재질
  const box = new THREE.Box3(), size = new THREE.Vector3(), ctr = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  let i = 0;
  const jitter = () => { const x = Math.sin(++i * 12.9898) * 43758.5453; return (x - Math.floor(x) - 0.5) * 3; };
  for (const o of [...root.children, ...extra]) {
    if (o.isLight) continue;
    if (o.userData.batch) { // 배경 장식 묶음(arena-batch.js): 원래 물건이 줄어드는 대로 따라오므로 원으로 자르기만 (불빛 번짐은 그대로)
      if (!o.material.isShaderMaterial) { plan.push({ m: o, opts: { pivAttr: false }, copy: true }); bigMeshes.add(o); }
      continue;
    }
    if (o.userData.piv) { // 합친 메시: 셰이더가 물건마다
      plan.push({ m: o, opts: { pivAttr: true }, copy: false });
      for (const mm of [].concat(o.material)) pivMats.add(mm);
      continue;
    }
    box.setFromObject(o);
    if (box.isEmpty()) continue;
    box.getSize(size); box.getCenter(ctr);
    if (Math.max(size.x, size.z) > 24 || Math.hypot(ctr.x, ctr.z) > 60) {
      // 큰 것: 원으로 자르기 (재질을 복사해서 이 물건만)
      o.traverse((m) => { if (m.isMesh || m.isPoints || m.isLine) { plan.push({ m, opts: { pivAttr: false }, copy: true }); bigMeshes.add(m); } });
    } else {
      const local = extra.includes(o) ? ctr.clone() : ctr.clone().applyMatrix4(inv);
      const lights = [];
      o.traverse((l) => { if (l.isLight) lights.push(l); });
      units.push({ o, c: local, own: extra.includes(o), d0: jitter(), s0: o.scale.clone(), y0: o.position.y, h: size.y, lights });
    }
  }
  // 나머지(따로 움직이는 물건) 재질: 투명 구멍만
  root.traverse((m) => { if (m.isMesh && !bigMeshes.has(m)) plan.push({ m, opts: { pivAttr: false, kind: 'unit' }, copy: false, rest: true, skip: pivMats }); });
  for (const r of [root, ...extra]) r.traverse((m) => { if (m.material && !bigMeshes.has(m)) for (const mm of [].concat(m.material)) used.add(mm); });
  // 큰 것의 재질: 다른 물건과 같이 쓰는 것만 복사하고(같은 재질은 복사본도 하나), 나머지는 그 자리에서 (12/26: 물건마다 복사해서 항구에만 700개가 생겼고,
  // 하늘·시간에 맞춰 색을 바꾸는 코드가 옛 재질을 바꿔 화면에 안 나왔음)
  return { plan, units, used };
}
// 직접 짠 셰이더 가운데 물결을 끼울 자리가 없는 것은 그대로 둠 (끼우면 셰이더가 깨져 안 그려짐)
const canPatch = (m) => !m.isShaderMaterial || (/#include <common>/.test(m.fragmentShader) && /#include <common>/.test(m.vertexShader) && /#include <begin_vertex>/.test(m.vertexShader) && /#include <project_vertex>/.test(m.vertexShader));
// clone()은 셰이더 바꾸기(onBeforeCompile)를 안 옮김 → 직접 옮김 (안 하면 바다 2단계가 판판한 파란 판이 됨, plaza/sky.md 9장)
const copyMat = (x) => { const c = x.clone(); if (x.isShaderMaterial) c.uniforms = x.uniforms; /* 시간 값 등이 계속 이어지게 */ c.onBeforeCompile = x.onBeforeCompile; c.customProgramCacheKey = x.customProgramCacheKey; return c; };
const restOk = (mm) => mm && !mm.isShaderMaterial && !mm.isRawShaderMaterial;

// 한 세상(root)을 물결 효과용으로 준비 (한 번). extra = root 밖이지만 같이 움직일 물건(경기장 탁구대 등)
// off = 처음엔 꺼 둠 (광장: 경기 시작 전에 armWave로 켬)
export function prepWave(root, extra = [], off = false) {
  if (root.userData.wave) return root.userData.wave;
  const U = { uR: { value: -1 }, uMode: { value: -1 }, uRootM: { value: root.matrixWorld }, uCut: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMe: { value: new THREE.Vector3() } };
  const done = new WeakSet(), mats = [];
  const { plan, units, used } = planWave(root, extra), copies = new Map();
  for (const { m, opts, copy, rest } of plan) {
    if (copy) {
      const cp = (x) => { if (!x || !canPatch(x) || done.has(x)) return x; if (copies.has(x)) return copies.get(x); if (!used.has(x)) { mats.push(patch(x, U, opts, { on: !off })); done.add(x); return x; } const c = copyMat(x); copies.set(x, c); mats.push(patch(c, U, opts, { on: !off })); done.add(c); return c; };
      m.material = Array.isArray(m.material) ? m.material.map(cp) : cp(m.material);
    } else for (const mm of [].concat(m.material)) {
      if (!mm || done.has(mm) || !canPatch(mm) || (rest && !restOk(mm))) continue;
      mats.push(patch(mm, U, opts, { on: !off })); done.add(mm);
    }
  }
  // 통째로 숨길 수 있는 메시 (12/13 렉 1단계): 셰이더로 줄이거나 원으로 자르는 메시는 다 사라졌거나 아직 안 솟았으면 그리지 않음
  const cull = [], seenM = new Set();
  for (const { m, rest } of plan) {
    if (rest || seenM.has(m) || m.isInstancedMesh || m.isSkinnedMesh || !m.geometry) continue;
    seenM.add(m);
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.geometry.boundingSphere && Number.isFinite(m.geometry.boundingSphere.radius)) cull.push({ m, hid: false });
  }
  root.userData.wave = { U, units, root, cull, mats, armed: !off, at: mats.length };
  return root.userData.wave;
}
// 미리 그림 준비 (12/13, optimization.md 9번): prepWave가 바꿀 재질과 똑같이 바꾼 '복사본'을 같은 모양에 입힌 임시 장면.
// renderer.compileAsync(이 장면, 카메라, 진짜 장면)으로 셰이더를 뒤에서 만들어 두면, 나중에 prepWave로 진짜 재질을 바꿔도
// 같은 셰이더를 다시 쓰므로(customProgramCacheKey가 같음) 그 자리에서 만드느라 멈추지 않는다. 진짜 장면·재질은 그대로
export function wavePreview(root, extra = []) {
  const tmp = new THREE.Scene();
  if (root.userData.wave) return tmp;
  const U = { uR: { value: -1 }, uMode: { value: -1 }, uRootM: { value: new THREE.Matrix4() }, uCut: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMe: { value: new THREE.Vector3() } };
  const { plan } = planWave(root, extra);
  const seen = new Set();
  for (const { m, opts, copy, rest, skip } of plan) {
    for (const mm of [].concat(m.material)) {
      if (!mm || !canPatch(mm) || (rest && (!restOk(mm) || skip.has(mm)))) continue;
      const key = (m.isInstancedMesh ? 'I' : m.isPoints ? 'P' : m.isLine ? 'L' : 'M') + mm.uuid + Object.keys(m.geometry.attributes).join() + (opts.kind || opts.pivAttr);
      if (seen.has(key)) continue;
      seen.add(key);
      const c = copyMat(mm); patch(c, U, opts);
      const o = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, c, 1) : m.isPoints ? new THREE.Points(m.geometry, c) : m.isLineSegments ? new THREE.LineSegments(m.geometry, c) : m.isLine ? new THREE.Line(m.geometry, c) : new THREE.Mesh(m.geometry, c);
      o.frustumCulled = false;
      tmp.add(o);
    }
  }
  return tmp;
}

// 숨은 물건 미리 준비 (12/13 렉 1단계): root 안에서 지금 숨어 있는(자기나 조상이 visible=false) 메시를 진짜 재질 그대로 입힌 임시 장면.
// compileAsync로 셰이더를 뒤에서 만들어 두면, 물결 때 처음 보여도 그 자리에서 만들지 않음. 진짜 장면은 그대로
export function waveRest(root) {
  const tmp = new THREE.Scene(), seen = new Set();
  const walk = (o, hidden) => {
    hidden = hidden || !o.visible;
    if (hidden && (o.isMesh || o.isPoints || o.isLine) && o.geometry && !o.isSkinnedMesh) {
      for (const mm of [].concat(o.material)) {
        if (!mm) continue;
        const key = (o.isInstancedMesh ? 'I' : o.isPoints ? 'P' : o.isLineSegments ? 'S' : o.isLine ? 'L' : 'M') + mm.uuid + Object.keys(o.geometry.attributes).join() + (o.geometry.morphAttributes.position ? 'm' : '');
        if (seen.has(key)) continue;
        seen.add(key);
        const x = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, mm, 1) : o.isPoints ? new THREE.Points(o.geometry, mm) : o.isLineSegments ? new THREE.LineSegments(o.geometry, mm) : o.isLine ? new THREE.Line(o.geometry, mm) : new THREE.Mesh(o.geometry, mm);
        x.frustumCulled = false;
        tmp.add(x);
      }
    }
    for (const c of o.children) walk(c, hidden);
  };
  walk(root, false);
  return tmp;
}

function lightOn(l, on) {
  if (on) { if (l.userData.waveI0 != null) { l.intensity = l.userData.waveI0; delete l.userData.waveI0; } }
  else if (l.userData.waveI0 == null) { l.userData.waveI0 = l.intensity; l.intensity = 0; }
}
// 투명 구멍 켜기/끄기 (cam·me = 세상 좌표)
export function setCut(wv, on, cam, me) {
  wv.U.uCut.value = on ? 1 : 0;
  if (on) { wv.U.uCam.value.copy(cam); wv.U.uMe.value.copy(me); }
}
// mode: 'come' = 오는 세상(물결 안쪽부터 나타남) · 'go' = 떠나는 세상(물결 안쪽부터 사라짐) · 'off' = 효과 없이 그대로
export function applyWave(wv, R, mode) {
  const { U, units, root, cull } = wv;
  U.uR.value = R;
  U.uMode.value = mode === 'come' ? 1 : mode === 'go' ? 0 : -1;
  root.updateMatrixWorld();
  const p = new THREE.Vector3();
  // 다 사라진('go') · 아직 하나도 안 솟은('come') 메시는 숨김 — 그래픽 카드가 안 보이는 것까지 그리지 않게 (12/13 렉 1단계, 겉모습 그대로)
  for (const c of cull) {
    let hide = false;
    if (mode !== 'off') {
      const bs = c.m.geometry.boundingSphere;
      p.copy(bs.center).applyMatrix4(c.m.matrixWorld);
      const r = bs.radius * c.m.matrixWorld.getMaxScaleOnAxis() + 1, d = Math.hypot(p.x, p.z);
      hide = mode === 'go' ? R - W > d + r : R < d - r;
    }
    if (hide && !c.hid && c.m.visible) { c.m.visible = false; c.hid = true; }
    else if (!hide && c.hid) { if (!c.m.visible) c.m.visible = true; c.hid = false; }
  }
  for (const u of units) {
    if (mode === 'off') { // 물결이 건드린 것만 되돌림 (원래 숨어 있던 물건까지 보이게 하지 않게)
      if (u.v0 === undefined) continue;
      u.o.scale.copy(u.s0); u.o.position.y = u.y0; u.o.visible = u.v0; u.v0 = undefined; for (const l of u.lights) lightOn(l, true); continue;
    }
    if (u.v0 === undefined) { u.v0 = u.o.visible; u.s0.copy(u.o.scale); u.y0 = u.o.position.y; }
    p.copy(u.c);
    if (!u.own) p.applyMatrix4(root.matrixWorld);
    const k = Math.min(1, Math.max(0, (R - (Math.hypot(p.x, p.z) + u.d0)) / W));
    const s = mode === 'come' ? (k > 0 ? back(k) : 0) : 1 - ease(k);
    // 빛(가로등 불빛 등)이 든 물건은 숨기지 않고 빛 세기만 0 (12/16 optimization.md 13번): 숨기면 빛 개수가 0→1→2로 바뀔 때마다
    // 빛을 받는 재질의 셰이더를 전부 새로 만들어 경기 소개 첫 프레임이 1초 가까이 멈췄다. 크기가 거의 0이라 겉모습은 그대로
    if (u.lights.length) { u.o.visible = u.v0; for (const l of u.lights) lightOn(l, s > 0.01); }
    else u.o.visible = u.v0 && s > 0.01;
    u.o.scale.copy(u.s0).multiplyScalar(Math.max(0.001, s));
    u.o.position.y = u.y0 - (mode === 'come' ? 1 - ease(k) : ease(k)) * u.h * 0.35;
  }
}
