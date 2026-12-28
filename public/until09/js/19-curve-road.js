/* 19-curve-road.js — '네온 출근길'(옛 가제 출근길 외전) 굽은 길 (2단계 시안, 12/6 다시 짬)
   게임 판정·조작은 곧은 길 그대로. 화면에 그릴 때만 먼 곳을 굽힘('휘는 세상' 방식).
   ● 굽이가 도로에 '붙어 있음': 멀리 지평선에서 나타나 다가오고, 내 차가 지나가면 펴짐(진짜 커브를 도는 느낌).
     → 매 프레임 '앞으로 d미터 지점의 길 방향'을 8m 간격 56칸 표(uPath)로 계산해 셰이더에 넘김.
   ● 밀기(옆으로 비스듬히 찌그러짐 = 12/6 사용자: '길 중간이 비틀려 보임') 대신 '돌리기':
     길 가운데 선을 따라 각 점을 그 지점의 방향만큼 돌려서 놓음 → 길 폭·건물 모양이 그대로.
   ● 내 차 앞 CURVE_START(6m)까지는 항상 곧음 → 내 차·바로 앞 차는 그대로.
   쓰는 법: curveScene(scene)을 가끔 불러 새 재질에 붙이고, curveTick(지금 박, 속도, 세기, 언덕)을 매 프레임.
   three.js r128 셰이더 조각(project_vertex · 스프라이트)을 바꿈. docs/dev/commute/gaiden.md 3-2장 */
(function () {
const CURVE_START = 6;       // 내 차(z 0)보다 6m 앞부터 굽음
const N = 56, STEP = 8;      // 448m 앞까지 표로 (그 뒤는 마지막 방향으로 곧게)
const PATH = []; for (let i = 0; i < N; i++) PATH.push(new THREE.Vector4());   // (옆으로, 앞으로, 방향각, 높이)
const U = { uPath: { value: PATH }, uCurveStart: { value: CURVE_START }, uStep: { value: STEP } };

const BEND = `
uniform vec4 uPath[${N}]; uniform float uCurveStart; uniform float uStep;
vec4 curveWorld(vec4 w) {
    float d = -w.z - uCurveStart;
    if (d <= 0.0) return w;
    float f = d / uStep;
    vec4 P;
    if (f >= ${N - 1}.0) {
        P = uPath[${N - 1}];
        float ex = d - ${N - 1}.0 * uStep;
        P.x += sin(P.z) * ex; P.y += cos(P.z) * ex;
        P.w += (uPath[${N - 1}].w - uPath[${N - 2}].w) / uStep * ex;
    } else {
        int i = int(floor(f));
        P = mix(uPath[i], uPath[i + 1], f - float(i));
    }
    float x = w.x;
    w.x = P.x + x * cos(P.z);
    w.z = -uCurveStart - P.y + x * sin(P.z);
    w.y += P.w;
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
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', MESH_PROJECT);
}
function curveMaterial(m) {
    if (!m || m.userData.curved || m.isSpriteMaterial) return;
    m.userData.curved = true;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = function (shader, r) { if (prev) prev.call(this, shader, r); bendShader(shader); };
    m.customProgramCacheKey = () => 'curve';
    m.needsUpdate = true;
}
/* 빛 번짐(스프라이트)은 셰이더를 고치지 않고 게임 코드가 자리만 옮김 (12/6: 고친 스프라이트 셰이더가 RTX 3050 + 크롬에서 화면 전체를 하얗게 만듦)
   그리기 직전(onBeforeRender)에 세계 자리를 셰이더와 같은 식으로 굽혀 놓고, 그린 뒤 되돌림 */
function curvePoint(x, z, out) {   // 셰이더 curveWorld와 같은 식 (y에 더할 높이는 out[2])
    const d = -z - U.uCurveStart.value;
    if (d <= 0) { out[0] = x; out[1] = z; out[2] = 0; return out; }
    const f = d / STEP;
    let px, py, pz, pw;
    if (f >= N - 1) {
        const P = PATH[N - 1], Q = PATH[N - 2], ex = d - (N - 1) * STEP;
        px = P.x + Math.sin(P.z) * ex; py = P.y + Math.cos(P.z) * ex; pz = P.z; pw = P.w + (P.w - Q.w) / STEP * ex;
    } else {
        const i = Math.floor(f), t = f - i, A = PATH[i], B = PATH[i + 1];
        px = A.x + (B.x - A.x) * t; py = A.y + (B.y - A.y) * t; pz = A.z + (B.z - A.z) * t; pw = A.w + (B.w - A.w) * t;
    }
    out[0] = px + x * Math.cos(pz); out[1] = -U.uCurveStart.value - py + x * Math.sin(pz); out[2] = pw;
    return out;
}
const tmp = [0, 0, 0];
function spBefore() {
    if (!window.CURVE_SPRITES_ON) return;
    const e = this.matrixWorld.elements; this.userData.cw = [e[12], e[13], e[14]];
    curvePoint(e[12], e[14], tmp); e[12] = tmp[0]; e[14] = tmp[1]; e[13] += tmp[2];
}
function spAfter() { const w = this.userData.cw; if (!w) return; const e = this.matrixWorld.elements; e[12] = w[0]; e[13] = w[1]; e[14] = w[2]; this.userData.cw = null; }
function curveSprite(o) {
    if (o.userData.cpuCurve) return;
    o.userData.cpuCurve = true;
    o.onBeforeRender = spBefore; o.onAfterRender = spAfter;
}
// 장면 전체 재질에 붙이기 (이미 붙은 재질은 건너뜀 → 새로 생긴 차만 처리)
function curveScene(obj) {
    obj.traverse(o => {
        if (o.isSprite) { curveSprite(o); return; }
        if (!o.material) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(curveMaterial);
    });
}

/* ---- 굽이 순서 (박 기준: 그 박에 내 차가 그 자리를 지남) ----
   한 소절 = 32박(약 17초): 곧게 8박 → 4박 동안 점점 굽음 → 12박 굽은 채 → 4박 동안 펴짐 → 곧게 4박.
   왼쪽 ↔ 오른쪽 번갈아. 언덕은 32박에 한 번 오르막·내리막이 부드럽게 이어짐(켰을 때만). */
const CURVE_LEVELS = {      // bend = 굽는 정도(1/m: 100m 달리면 몇 라디안 도는지 × 0.01) · hill = 오르내림 정도
    0: { name: '없음',   bend: 0,      hill: 0 },
    1: { name: 'A 살짝', bend: 0.0009, hill: 0.0004 },
    2: { name: 'B 중간', bend: 0.0018, hill: 0.0007 },
    3: { name: 'C 크게', bend: 0.0030, hill: 0.0010 },
};
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function bendAtBeat(beat) {        // -1 ~ 1 (왼쪽 - / 오른쪽 +)
    if (beat < 0) return 0;
    const phrase = Math.floor(beat / 32), b = beat - phrase * 32;
    let k;
    if (b < 8) k = 0; else if (b < 12) k = smooth((b - 8) / 4); else if (b < 24) k = 1; else if (b < 28) k = 1 - smooth((b - 24) / 4); else k = 0;
    return (phrase % 2 === 0 ? -1 : 1) * k;
}
const hillAtBeat = beat => beat < 0 ? 0 : Math.sin(beat / 32 * Math.PI * 2);

// 지금 박 · 속도(m/s) · BPM으로 '앞으로 d미터 지점에 내 차가 닿는 박'을 구해 그 박의 굽이를 길에 붙임
function curveTick(beat, speed, bpm, level, hills) {
    const L = CURVE_LEVELS[level] || CURVE_LEVELS[0];
    const beatsPerM = bpm / 60 / Math.max(1, speed);
    let a = 0, cx = 0, cz = 0, p = 0, y = 0;
    for (let i = 0; i < N; i++) {
        PATH[i].set(cx, cz, a, y);
        const bt = beat + (CURVE_START + (i + 0.5) * STEP) * beatsPerM;
        const ka = L.bend * bendAtBeat(bt), kp = hills ? L.hill * hillAtBeat(bt) : 0;
        const a2 = a + ka * STEP, p2 = p + kp * STEP;
        const am = (a + a2) / 2, pm = (p + p2) / 2;
        cx += Math.sin(am) * STEP; cz += Math.cos(am) * STEP; y += Math.sin(pm) * STEP;
        a = a2; p = p2;
    }
    return { bend: bendAtBeat(beat + CURVE_START * beatsPerM) };
}

curveTick(0, 100, 113.2, 0, false);   // 처음엔 곧은 길(표가 비어 있으면 화면이 깨짐)
window.curveScene = curveScene;
window.curveTick = curveTick;
window.CURVE_LEVELS = CURVE_LEVELS;
window.CURVE_U = U;
window.CURVE_GLSL = BEND;   // 자기 셰이더를 쓰는 물체용: curveWorld(세계 자리)
window.CURVE_SPRITES_ON = false;   // 네온 출근길일 때만 켬 (21-gaiden.js)
})();
