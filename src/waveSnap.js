// 🌊 가벼운 물결 (optimization.md 10번 2단계, 12/13): 떠나는 세상을 '사진 한 장 + 거리'로 찍어 두고, 물결 원 안쪽부터 사진을 걷어 낸다.
// - 떠나는 세상은 더 그리지 않고(사진 = 화면 크기 그물 한 장), 오는 세상만 그린다 → 광장 재질을 물결용으로 바꿀 필요가 없어
//   광장 셰이더 수백 개(①)를 만들지 않음. 오는 경기장의 물건 '뿅'은 그대로(경기장 재질만 물결용, 개수 적음).
// - 사진의 점마다 거리(깊이)를 같이 찍어 세상 좌표로 되돌려 놓으므로, 카메라가 움직여도 대체로 제자리에 보이고 원은 땅 위에서 퍼진다.
// - 색 = 그 순간 화면 그대로 복사(새 셰이더 없음) · 거리 = 재질 하나로 한 번 더 그림(셰이더 몇 개, 미리 준비 warm)
import * as THREE from 'three';

const GW = 192, GH = 108; // 사진 그물 칸 수
const SKY = 260; // 하늘(먼 곳)은 이 거리에 둠 — 물결이 거의 끝날 때 걷힘

const VERT = `
uniform sampler2D tDep; uniform mat4 uInv, uFix; uniform vec3 uEye; uniform vec2 uTx;
varying vec2 vUv; varying vec3 vW; varying float vEdge;
vec3 back(vec2 t) {
  float d = texture2D(tDep, t).x;
  if (d > 0.99995) { vec4 f = uInv * vec4(t * 2.0 - 1.0, 0.5, 1.0); f.xyz /= f.w; return uEye + normalize(f.xyz - uEye) * ${SKY.toFixed(1)}; }
  vec4 p = uInv * vec4(t * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w;
}
void main() {
  vUv = uv;
  vec3 w = back(uv);
  // 거리가 확 바뀌는 곳(물건 테두리): 카메라가 움직이면 늘어나 보여서 그때만 지움
  float a = distance(w, uEye), mn = a, mx = a, b;
  b = distance(back(uv + vec2(uTx.x, 0.0)), uEye); mn = min(mn, b); mx = max(mx, b);
  b = distance(back(uv - vec2(uTx.x, 0.0)), uEye); mn = min(mn, b); mx = max(mx, b);
  b = distance(back(uv + vec2(0.0, uTx.y)), uEye); mn = min(mn, b); mx = max(mx, b);
  b = distance(back(uv - vec2(0.0, uTx.y)), uEye); mn = min(mn, b); mx = max(mx, b);
  vEdge = mx > mn * 1.35 + 0.4 ? 1.0 : 0.0;
  vW = (uFix * vec4(w, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAG = `
uniform sampler2D tCol; uniform float uR, uMove;
varying vec2 vUv; varying vec3 vW; varying float vEdge;
void main() {
  if (length(vW.xz) < uR) discard;
  if (uMove > 0.5 && vEdge > 0.01) discard;
  gl_FragColor = vec4(texture2D(tCol, vUv).rgb, 1.0);
}`;

export function createWaveSnap(world) {
  const r = world.renderer, scene = world.scene;
  const dRT = new THREE.WebGLRenderTarget(GW * 2, GH * 2, { depthBuffer: true });
  dRT.depthTexture = new THREE.DepthTexture(GW * 2, GH * 2);
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });
  const geo = new THREE.PlaneGeometry(1, 1, GW, GH);
  const U = {
    tCol: { value: null }, tDep: { value: dRT.depthTexture }, uInv: { value: new THREE.Matrix4() }, uFix: { value: new THREE.Matrix4() },
    uEye: { value: new THREE.Vector3() }, uTx: { value: new THREE.Vector2(1 / GW, 1 / GH) }, uR: { value: -1 }, uMove: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wave-snap';
  mesh.frustumCulled = false; mesh.renderOrder = 9000; mesh.visible = false;
  scene.add(mesh);
  let col = null, fixRoot = null, slack = 0.05;
  const tmpCam = new THREE.PerspectiveCamera();
  const M0inv = new THREE.Matrix4(), size = new THREE.Vector2(), eye0 = new THREE.Vector3(), tmp = new THREE.Vector3();

  // 거리 그리기: 거리를 쓰지 않는 것(점·선·스프라이트·반투명 빛)은 잠깐 숨김
  function depthPass(cam) {
    const off = [];
    scene.traverseVisible((o) => {
      if (o === mesh) { off.push(o); return; }
      const m = o.material;
      if (o.isPoints || o.isLine || o.isSprite || (m && !Array.isArray(m) && m.transparent && !m.depthWrite)) off.push(o);
    });
    for (const o of off) o.visible = false;
    const bg = scene.background, sAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    scene.background = null;
    scene.overrideMaterial = depthMat;
    r.setRenderTarget(dRT);
    r.render(scene, cam);
    r.setRenderTarget(null);
    scene.overrideMaterial = null;
    scene.background = bg;
    r.shadowMap.autoUpdate = sAuto;
    for (const o of off) o.visible = true;
  }

  return {
    mesh,
    get on() { return mesh.visible; },
    // 거리 그리기 셰이더 미리 만들기 (보이는 그대로 한 번, 가벼움)
    warm() { depthPass(world.camera); },
    // 지금 화면을 찍는다. hide = 찍을 때 빼고 싶은 것(오는 세상 등) · root = 찍은 세상(그 뒤 움직이면 사진도 같이: setFrame)
    // pose = { pos, look, fov } 이면 그 자리에서 찍음 (경기 끝 → 광장: 광장 카메라 자리에서 경기장을)
    capture(hide, root, pose) {
      let cam = world.camera;
      slack = pose ? Infinity : 0.05; // 광장으로 나올 땐 카메라가 조금만 움직임 → 테두리를 안 지움 (천장 등이 하늘색 구멍으로 보였음)
      if (pose) {
        cam = tmpCam;
        cam.fov = pose.fov; cam.aspect = world.camera.aspect; cam.near = world.camera.near; cam.far = world.camera.far;
        cam.position.fromArray(pose.pos); cam.lookAt(tmp.fromArray(pose.look)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      }
      const was = hide.map((o) => o && o.visible);
      for (const o of hide) if (o) o.visible = false;
      mesh.visible = false;
      const sAuto = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      r.setRenderTarget(null);
      r.render(scene, cam); // 지난 프레임과 같은 모습 (이미 있는 셰이더만 씀)
      r.getDrawingBufferSize(size);
      if (!col || col.image.width !== size.x || col.image.height !== size.y) { col?.dispose(); col = new THREE.FramebufferTexture(size.x, size.y); }
      r.copyFramebufferToTexture(col);
      r.shadowMap.autoUpdate = sAuto;
      depthPass(cam);
      hide.forEach((o, i) => { if (o) o.visible = was[i]; });
      U.tCol.value = col;
      cam.updateMatrixWorld();
      U.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
      U.uEye.value.copy(cam.position); eye0.copy(cam.position);
      fixRoot = root || null;
      if (fixRoot) { fixRoot.updateMatrixWorld(true); M0inv.copy(fixRoot.matrixWorld).invert(); }
      U.uFix.value.identity();
      U.uR.value = -1;
      mesh.visible = true;
    },
    // 매 프레임: R = 물결 반지름(세상 좌표, 원점 = 탁구대)
    frame(R) {
      if (!mesh.visible) return;
      U.uR.value = R;
      if (fixRoot) { fixRoot.updateMatrixWorld(true); U.uFix.value.multiplyMatrices(fixRoot.matrixWorld, M0inv); }
      tmp.copy(eye0).applyMatrix4(U.uFix.value);
      U.uMove.value = tmp.distanceTo(world.camera.position) > slack ? 1 : 0;
    },
    hide() { mesh.visible = false; U.tCol.value = null; },
  };
}
