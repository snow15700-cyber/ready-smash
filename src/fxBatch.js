// 같은 모양 여러 개를 한 번에 그리는 도우미 (optimization.md 17번 2단계). 보기만 다름 — 겉모습은 하나씩 그릴 때와 같게
import * as THREE from 'three';

// ── 반짝이(늘 화면을 보는 그림) 묶음: three의 Sprite와 같은 셈으로 자리·크기·돌림·색·투명도를 낱낱이 가짐
// 투명도를 스스로 정하므로 userData.fx. put(i, 자리, 크기, 돌림, 색, 투명도) → done(개수)
const QUAD = new THREE.PlaneGeometry(1, 1);
const VERT = /* glsl */`
attribute vec4 aAt;
attribute vec4 aCol;
attribute float aRot;
varying vec2 vUvQ;
varying vec4 vColQ;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  vUvQ = uv; vColQ = aCol;
  vec4 mvPosition = modelViewMatrix * vec4( aAt.xyz, 1.0 );
  vec2 p = position.xy * vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) ) * aAt.w;
  float c = cos( aRot ), s = sin( aRot );
  mvPosition.xy += vec2( c * p.x - s * p.y, s * p.x + c * p.y );
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
uniform sampler2D map;
varying vec2 vUvQ;
varying vec4 vColQ;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vColQ * texture2D( map, vUvQ );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function spriteBatch(tex, max, additive, parent, opt = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = QUAD.index.clone(); // 복사: 이 모양을 버려도 다른 묶음에 영향 없게
  g.setAttribute('position', QUAD.attributes.position.clone());
  g.setAttribute('uv', QUAD.attributes.uv.clone());
  const mk = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
  const at = mk('aAt', 4), col = mk('aCol', 4), rot = mk('aRot', 1);
  g.instanceCount = 0; // 0개여도 켜 둔다: 경기 시작 전에 셰이더가 미리 준비되게 (그리기 수에는 안 들어감)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 3);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: tex } }, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, fog: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, ...opt, // opt = fog·toneMapped·depthTest
  });
  const o = new THREE.Mesh(g, m);
  o.userData.fx = true;
  o.castShadow = false;
  parent.add(o);
  return {
    mesh: o,
    put(i, p, size, r, c, a) { at.setXYZW(i, p.x, p.y, p.z, size); col.setXYZW(i, c.r, c.g, c.b, a); rot.setX(i, r); },
    done(n) { g.instanceCount = n; if (n) at.needsUpdate = col.needsUpdate = rot.needsUpdate = true; },
  };
}

// ── 같은 모양·같은 재질 조각 묶음 (InstancedMesh). set(i, 행렬) → done()
// sort: 반투명으로 겹치는 조각이면 먼 것부터 그리게 줄 세움 (바로 앞 화면의 카메라 기준). eye = 카메라를 알려 줄 물건(그려지는 메시)
const vA = new THREE.Vector3();
export function meshBatch(geo, mat, n, parent, { fx = false, sort = false, eye = null, radius = 1, center = [0, 0, 0] } = {}) {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(...center), radius); // 조각이 움직여도 다 담기게 넉넉히
  if (fx) { o.userData.fx = true; o.castShadow = false; }
  parent.add(o);
  const list = Array.from({ length: n }, () => ({ m: new THREE.Matrix4(), z: 0 })), order = [...list];
  const view = new THREE.Vector3(0, 0, 1);
  if (sort) (eye || o).onBeforeRender = (_r, _s, cam) => { view.setFromMatrixColumn(cam.matrixWorld, 2).transformDirection(vInv.copy(o.matrixWorld).invert()); };
  return {
    mesh: o,
    at: (i) => list[i].m,
    done() {
      if (sort) { for (const e of list) e.z = vA.setFromMatrixPosition(e.m).dot(view); order.sort((a, b) => a.z - b.z); }
      order.forEach((e, i) => o.setMatrixAt(i, e.m));
      o.instanceMatrix.needsUpdate = true;
    },
  };
}
const vInv = new THREE.Matrix4();
// 조각마다 색·투명도가 다를 때 (MeshBasicMaterial, vertexColors + transparent): 색 = [r,g,b,a]를 조각마다
export function tintAttr(geo, n) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4);
  a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('color', a);
  return a;
}
