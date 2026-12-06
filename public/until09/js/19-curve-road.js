/* 19-curve-road.js — '출근길 외전' 굽은 길 (2단계 시안)
   게임 판정·조작은 곧은 길 그대로. 화면에 그릴 때만 먼 곳을 좌우·위아래로 휘게 함('휘는 세상' 방식).
   멀어질수록(z가 작을수록) 휘는 양 = 세기 × 거리², 내 차 근처(CURVE_START 안쪽)는 안 휨 → 내 차·가까운 차는 그대로.
   쓰는 법: curveScene(scene)을 가끔 불러 새 재질에 휘기를 붙이고, curveTick(beat, dt, camera)로 매 프레임 세기를 바꿈.
   three.js r128 셰이더 조각(project_vertex · 스프라이트)을 바꿈. docs/dev/commute/gaiden.md 4장 */
(function () {
const CURVE_START = 6;      // 내 차(z 0)보다 6m 앞부터 휨
const CURVE_MAX = 280;      // 그보다 먼 곳(산·해)은 같은 양만큼만 밀림 (끝없이 휘면 산이 화면 밖으로 나감)
const U = { uCurve: { value: new THREE.Vector2(0, 0) }, uCurveStart: { value: CURVE_START }, uCurveMax: { value: CURVE_MAX } };

const BEND = `
uniform vec2 uCurve; uniform float uCurveStart; uniform float uCurveMax;
vec4 curveWorld(vec4 w) {
    float d = clamp(-w.z - uCurveStart, 0.0, uCurveMax);
    w.x += uCurve.x * d * d; w.y += uCurve.y * d * d;
    return w;
}
`;
const MESH_PROJECT = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = viewMatrix * curveWorld( modelMatrix * mvPosition );
gl_Position = projectionMatrix * mvPosition;`;

function bendShader(shader) {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader.replace('void main() {', BEND + 'void main() {');
    if (shader.vertexShader.includes('#include <project_vertex>')) {
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', MESH_PROJECT);
    } else {   // 스프라이트(빛 번짐): 가운데 점만 휘게
        shader.vertexShader = shader.vertexShader.replace(
            'vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );',
            'vec4 mvPosition = viewMatrix * curveWorld( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) );');
    }
}
function curveMaterial(m) {
    if (!m || m.userData.curved) return;
    m.userData.curved = true;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = function (shader, r) { if (prev) prev.call(this, shader, r); bendShader(shader); };
    m.customProgramCacheKey = () => 'curve';
    m.needsUpdate = true;
}
// 장면 전체 재질에 휘기 붙이기 (이미 붙은 재질은 건너뜀 → 새로 생긴 차만 처리)
function curveScene(obj) {
    obj.traverse(o => {
        if (!o.material) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(curveMaterial);
    });
}

/* ---- 굽이 순서 (음악 한 소절 = 32박 ≈ 17초마다 한 번 굽음) ----
   곧게 8박 → 4박 동안 꺾여 들어감 → 12박 유지 → 4박 동안 펴짐 → 곧게 4박. 방향은 왼쪽·오른쪽 번갈아.
   언덕은 같은 소절에 오르막·내리막 번갈아 (켰을 때만). */
const CURVE_LEVELS = {        // 거리 200m에서 옆으로 밀리는 양(m) — 시안 A·B·C
    0: { name: '없음',     side: 0,  hill: 0 },
    1: { name: 'A 살짝',   side: 18, hill: 6 },
    2: { name: 'B 중간',   side: 38, hill: 12 },
    3: { name: 'C 크게',   side: 64, hill: 18 },
};
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function bendAt(beat) {           // 0 ~ 1 (얼마나 꺾였나) + 이번 소절 번호
    const phrase = Math.floor(beat / 32), b = beat - phrase * 32;
    let k;
    if (b < 8) k = 0; else if (b < 12) k = smooth((b - 8) / 4); else if (b < 24) k = 1; else if (b < 28) k = 1 - smooth((b - 24) / 4); else k = 0;
    return { k, phrase };
}
let roll = 0;
function curveTick(beat, dt, level, hills, camera) {
    const L = CURVE_LEVELS[level] || CURVE_LEVELS[0];
    const { k, phrase } = bendAt(Math.max(0, beat));
    const dir = phrase % 2 === 0 ? -1 : 1;                 // 첫 소절 왼쪽
    const hillDir = Math.floor(phrase / 2) % 2 === 0 ? 1 : -1;   // 두 소절마다 오르막 ↔ 내리막
    U.uCurve.value.set(dir * k * L.side / (200 * 200), hills ? hillDir * k * L.hill / (200 * 200) : 0);
    // 카메라도 굽는 쪽으로 살짝 기울임 (몸이 쏠리는 느낌)
    const want = -dir * k * L.side * 0.0012;
    roll += (want - roll) * Math.min(1, dt * 4);
    if (camera) camera.rotation.z += roll;
    return { k, dir };
}

window.curveScene = curveScene;
window.curveTick = curveTick;
window.CURVE_LEVELS = CURVE_LEVELS;
window.CURVE_U = U;
})();
