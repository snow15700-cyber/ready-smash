// 관전 (docs/dev/plaza.md 16장): 경기장 안에서 카메라와 내 캐릭터 사이를 가리는 벽·물건을 그 자리만 뚫어 보여 준다(투명 구멍) + 숨은 물건 미리 준비.
// (예전 불꽃 고리 물결은 1/2에 🚪 경기장 문으로 바꾸며 지움 — cutscene.md 4-6장)
import * as THREE from 'three';

const FRAG_HEAD = 'uniform float uCut; uniform vec3 uCam, uMe; varying vec3 vWp;';
const FRAG_BODY = `
  if (uCut > 0.5 && vWp.y > 0.12) { // 바닥은 그대로
    vec3 ab = uMe - uCam; float L = length(ab); vec3 dv = ab / max(L, 0.001);
    float tt = dot(vWp - uCam, dv);
    if (tt > 0.3 && tt < L - 0.7) { float rr = 0.55 + 0.75 * clamp(tt / L, 0.0, 1.0); if (length(vWp - (uCam + dv * tt)) < rr) discard; }
  }`;
// 재질에 구멍 셰이더를 덧붙임 (배경이 원래 쓰던 셰이더 바꾸기를 먼저 하고). st.on = false면 원래 셰이더 그대로:
// '버리기(discard)'가 있으면 그래픽 카드가 가려진 곳까지 다 칠해서, 관전할 때만 켠다 (armCut)
function patch(m, U) {
  const st = { on: false }, prev = m.onBeforeCompile, key0 = m.customProgramCacheKey, prevKey = key0 === THREE.Material.prototype.customProgramCacheKey ? () => prev.toString() : key0.bind(m); // 기본 열쇠는 셰이더 바꾸기 글자라서, 바꾸기 전 글자로
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    Object.assign(sh.uniforms, U); // 꺼져 있어도 값은 늘 넣어 둠 (three가 재질마다 마지막 값 묶음 하나를 같이 씀)
    if (!st.on) return;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('void main() {', 'void main() {' + FRAG_BODY);
  };
  m.customProgramCacheKey = () => (st.on ? 'cut' : '') + prevKey();
  return { m, st };
}
// 경기장(root)의 메시 재질을 구멍 뚫을 수 있게 준비 (한 번, 꺼진 채로)
export function prepCut(root) {
  if (root.userData.cut) return root.userData.cut;
  const U = { uCut: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMe: { value: new THREE.Vector3() } }, set = new Set();
  root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && !m.isShaderMaterial) set.add(m); });
  return (root.userData.cut = { U, mats: [...set].map((m) => patch(m, U)) });
}
export function armCut(wv, on) { for (const { m, st } of wv.mats) if (st.on !== on) { st.on = on; m.needsUpdate = true; } }
// 구멍 켜기/끄기 (cam·me = 세상 좌표)
export function setCut(wv, on, cam, me) {
  wv.U.uCut.value = on ? 1 : 0;
  if (on) { wv.U.uCam.value.copy(cam); wv.U.uMe.value.copy(me); }
}
// 숨은 물건 미리 준비 (12/13 렉 1단계): root 안에서 지금 숨어 있는(자기나 조상이 visible=false) 메시를 진짜 재질 그대로 입힌 임시 장면.
// compileAsync로 셰이더를 뒤에서 만들어 두면, 경기 중 처음 보여도 그 자리에서 만들지 않음. 진짜 장면은 그대로
export function hiddenOf(root) {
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
