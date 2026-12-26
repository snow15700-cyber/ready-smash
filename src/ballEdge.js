// ⚫ 공 테두리 (docs/dev/gameplay.md 2장, 12/27 사용자 확정): 탁구대·배경에 묻히지 않게 공 둘레에 늘 짙은 테. 보기만 다르고 맞는 크기·판정은 그대로
//  · 공 모양 뒷면을 바깥으로 살짝 부풀려 그림 → 계란·소행성처럼 둥글지 않은 공도 그 모양 그대로 따라감
//  · 멀리 있는 작은 공도 테가 보이게 화면에서 적어도 EDGE.px 픽셀. 어두운 공은 밝은 테 (어두워진 탁구대 위에서 묻히지 않게)
import * as THREE from 'three';
import { BALL_R } from './balls.js';

const EDGE = { w: 0.0055, px: 1.5, back: 0.012 }; // 두께(m) · 가장 얇을 때(화면 픽셀) · 뒤로 미는 거리(공 앞쪽 무늬 둘레에는 안 생기게)
const LIGHT = new Set(['eight', 'dragon']);
const view = new THREE.Vector2();
const make = (color) => {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uC: { value: new THREE.Color(color).convertLinearToSRGB() }, uH: { value: 900 } },
    vertexShader: `uniform float uH;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  float px = 2.0 * max(0.05, -p.z) / (projectionMatrix[1][1] * uH); // 이 거리에서 화면 1픽셀 = 몇 m
  p.xyz += n * max(${EDGE.w.toFixed(4)}, px * ${EDGE.px.toFixed(1)});
  gl_Position = projectionMatrix * p;
  vec4 q = projectionMatrix * vec4(p.xyz + normalize(p.xyz) * ${EDGE.back.toFixed(3)}, 1.0);
  gl_Position.z = q.z / q.w * gl_Position.w;
}`,
    fragmentShader: 'uniform vec3 uC; void main() { gl_FragColor = vec4(uC, 1.0); }',
  });
  return m;
};
const DARK_M = make('#140c1c'), LIGHT_M = make('#efe0c2');
export const isEdge = (m) => m === DARK_M || m === LIGHT_M; // 여러 공이 같이 쓰므로 공을 바꿀 때 버리지 않음
const tick = (r) => { DARK_M.uniforms.uH.value = LIGHT_M.uniforms.uH.value = r.getDrawingBufferSize(view).y; };

export function addBallEdge(model, id) {
  const mat = LIGHT.has(id) ? LIGHT_M : DARK_M, list = [], s = new THREE.Vector3();
  model.updateWorldMatrix(true, true);
  const k0 = model.getWorldScale(new THREE.Vector3()).x || 1;
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.normal || [].concat(o.material).some((m) => m.transparent)) return;
    o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius * o.getWorldScale(s).x / k0 > BALL_R * 0.6) list.push(o); // 몸통만 (눈·잎 같은 작은 조각은 뺌)
  });
  for (const o of list) {
    const e = new THREE.Mesh(o.geometry, mat);
    e.name = 'ball-edge'; e.onBeforeRender = tick; o.add(e);
  }
  return list.length;
}
