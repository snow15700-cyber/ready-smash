/* 29b-picnic-hi.js — 소풍길 '높음' 그래픽 (12/27, docs/dev/commute/hi-look.md)
   - 나무·꽃·깃발 자리는 지금 배경(natureScrollers)에서 그대로 읽어 옴
   - 땅(잔디·길·모래·강)은 판 한 장 + 셰이더 하나, 물건은 모두 한 덩어리(그리기 1번), 75m 토막을 섞어 이어 붙임 (06c-road-mix.js)
   - 그늘은 길이 900m짜리 그늘 그림에 미리 칠해 둠 (달리는 중 계산 없음) */
(function () {
if (!window.HiKit) return;
const { U, split, SHADE, rnd, R, clamp, mix, V3, Pile, M4, lump, shadeTex, propsMat, skyMesh, envOf, TONE, f, v3 } = HiKit;
const SUN = new V3(-50, 40, 24).normalize();      // dirLight(-50,40,10) → 목표(0,0,-14) 와 같은 방향: 차 그림자와 풍경 그늘이 맞음
const TOP = ROAD_Z0;                                      // 물건을 놓는 자리: TOP ~ 50 (900m)
const HORIZON = [0.745, 0.880, 0.955], ZENITH = [0.250, 0.560, 0.880];   // 화면 색 그대로

/* ---------- 지금 배경에서 자리 읽기 ---------- */
function readPlaces() {
    const P = { trees: [], flowers: [], flags: [] };
    natureScrollers.forEach(o => {
        if (!o.isGroup) return;
        const c = o.children[0], p = o.position;
        if (c.material === trunkMat) P.trees.push({ x: p.x, z: p.z, s: c.geometry.parameters.radiusTop / 0.35, pine: o.children.length > 2, tone: leafMats.indexOf(o.children[1].material) });
        else if (c.material === stemMat) P.flowers.push({ x: p.x, z: p.z, c: petalMats.indexOf(o.children[1].material) });
        else if (c.material === woodPoleMat) P.flags.push(p.z);
    });
    return P;
}

const LEAF = [[0.040, 0.150, 0.028], [0.070, 0.215, 0.034], [0.125, 0.285, 0.040]];
const BARK = [0.150, 0.075, 0.034], WOOD = [0.300, 0.150, 0.066];
const PETAL = [[0.86, 0.10, 0.30], [0.95, 0.60, 0.05], [0.88, 0.86, 0.78], [0.92, 0.22, 0.06], [0.36, 0.17, 0.72]];
const FLAG = [[0.75, 0.045, 0.045], [0.90, 0.42, 0.02], [0.05, 0.48, 0.13], [0.05, 0.20, 0.72], [0.80, 0.07, 0.30], [0.86, 0.84, 0.78]];

function buildProps(P, mat) {
    const pile = Pile(), dots = [];               // dots = 땅에 칠할 그늘 [x, z, 반지름x, 반지름z, 진하기, 기울기]
    const near = [1, 2, 3].map(k => lump(2, 0.13, k * 1.7)), far = [1, 2, 3].map(k => lump(1, 0.12, k * 1.7));
    const shadeDir = [-SUN.x / SUN.y, -SUN.z / SUN.y];   // 1m 높이마다 그늘이 밀리는 거리
    const drop = (x, z, y, r, a) => dots.push([x + shadeDir[0] * y, z + shadeDir[1] * y, r, a]);
    const railNear = (z, m = 4) => Math.abs(z + 245) < m;

    // 넓은잎나무·바늘잎나무
    function tree(x, z, s, pine, tone, detail) {
        const base = LEAF[tone].map(c => c * R(0.88, 1.12)), warm = [0.250, 0.330, 0.045], yaw = R(0, 6.28);
        const trunk = new THREE.CylinderGeometry(0.24 * s, 0.46 * s, 3.2 * s, detail ? 8 : 5, 3, true), lean = R(-0.05, 0.05);
        pile.add(trunk, M4(x, 1.6 * s, 0, 0, yaw, lean), z, (v) => BARK.map(c => c * (0.65 + 0.5 * clamp(v.y / 2) - 0.45 * clamp((v.y - 2 * s) / s))), 0);
        if (detail) for (let i = 0; i < 4; i++) { const a = yaw + i * 1.6; pile.add(new THREE.ConeGeometry(0.17 * s, 0.9 * s, 5), M4(x + Math.cos(a) * 0.42 * s, 0.22 * s, Math.sin(a) * 0.42 * s, Math.sin(a) * 0.75, 0, -Math.cos(a) * -0.75), z, BARK.map(c => c * 0.7), 0); }
        const sway = v => clamp((v.y - 2) / 8) * 0.12;
        if (pine) {
            const tiers = detail ? 6 : 4, seg = detail ? 16 : 10;
            for (let t = 0; t < tiers; t++) {
                const k = t / (tiers - 1), r = (2.75 - 2.05 * k) * s, y0 = (2.0 + 4.0 * k) * s, h = (2.5 - 0.5 * k) * s;
                const g = new THREE.ConeGeometry(r, h, seg, 3, true), A = g.attributes.position;
                for (let i = 0; i < A.count; i++) {   // 가지 끝이 들쭉날쭉하고 살짝 처지게
                    const px = A.getX(i), py = A.getY(i), pz = A.getZ(i), q = 0.5 - py / h, a = Math.atan2(pz, px), j = Math.round((a / 6.2832 + 1) * seg) % 2;
                    const m = 1 + q * (j ? 0.10 : -0.13), bend = Math.sin(q * 3.14) * -0.10;
                    A.setXYZ(i, px * (m + bend), py - (j ? 0.18 : 0) * q * q * h, pz * (m + bend));
                }
                g.computeVertexNormals();
                pile.add(g, M4(x, y0 + h / 2, 0, 0, yaw + t * 0.5, lean), z, (v) => {
                    const e = clamp(Math.hypot(v.x - x, v.z) / r), u = clamp((v.y - y0) / h);
                    return mix(base.map(c => c * (0.30 + 0.75 * e)), warm, 0.22 * e * (1 - u) + 0.08 * k);
                }, 1, sway);
            }
            drop(x, z, 0.3, 2.5 * s, 0.75); [0.2, 0.45, 0.7, 0.95].forEach(k => drop(x, z, (2 + 5.4 * k) * s, (2.7 - 2.1 * k) * s, 0.62));
            return;
        }
        const n = detail ? 7 : 4, cy = 4.7 * s, set = detail ? near : far;
        for (let i = 0; i < n; i++) {
            const a = yaw + i * 6.283 / (n - 1), top = i === 0, r = (top ? 1.75 : R(1.15, 1.45)) * s, d = top ? 0 : 1.15 * s;
            const X = x + Math.cos(a) * d, Y = cy + (top ? 0.65 : R(-0.55, 0.35)) * s, Z = Math.sin(a) * d;
            pile.add(set[i % 3], M4(X, Y, Z, 0, R(0, 6), 0, r, r * 0.88, r), z, (v, nn) => {
                const h = clamp((v.y - cy + 2 * s) / (4 * s)), out = clamp(Math.hypot(v.x - x, (v.y - cy), v.z) / (2.4 * s));
                return mix(base.map(c => c * (0.34 + 0.44 * h + 0.34 * out * out)), warm, 0.26 * h * h * out);
            }, 1, sway, (v, nn) => { nn.multiplyScalar(0.62).add(new V3(v.x - x, v.y - cy, v.z).multiplyScalar(0.38 / (2.2 * s))).normalize(); });
        }
        drop(x, z, 0.3, 1.9 * s, 0.7);
        for (let i = 0; i < 9; i++) drop(x + R(-1.5, 1.5) * s, z + R(-1.5, 1.5) * s, cy, R(0.9, 1.7) * s, 0.42);
    }
    P.trees.forEach(t => tree(t.x, t.z, t.s, t.pine, t.tone, Math.abs(t.x) < 23));
    for (let i = 0; i < 240; i++) { const sd = i % 3 ? -1 : 1; tree(sd < 0 ? -R(46, 105) : R(59, 112), R(TOP, 50), R(0.9, 1.7), rnd() < 0.55, i % 3, false); }   // 뒤쪽 숲

    // 덤불 (나무 사이)
    for (let i = 0; i < 180; i++) {
        const left = rnd() < 0.72, x = left ? -R(19, 44) : R(37.5, 52), z = R(TOP, 50), s = R(0.5, 1.15), tone = LEAF[i % 3]; if (railNear(z, 5) && left) continue;
        for (let k = 0; k < 3; k++) pile.add(far[k], M4(x + (k - 1) * 0.75 * s, 0.42 * s, R(-0.3, 0.3), 0, R(0, 6), 0, R(0.7, 1) * s, R(0.6, 0.8) * s, 0.85 * s), z, v => mix(tone.map(c => c * (0.4 + 0.75 * clamp(v.y / s))), [0.25, 0.33, 0.045], 0.18 * clamp(v.y / s)), 1, v => clamp(v.y) * 0.03);
        drop(x, z, 0.3, 1.5 * s, 0.6);
    }
    // 꽃: 자리는 지금 그대로, 둘레에 작은 들꽃을 더함
    const ball = new THREE.SphereGeometry(0.35, 9, 7), small = new THREE.OctahedronGeometry(0.13, 1), stem = new THREE.CylinderGeometry(0.03, 0.045, 0.66, 4, 1, true);
    const bladeAt = (x, z, h, a, lean, c) => {
        const w = 0.05 + h * 0.05, dx = Math.cos(a), dz = Math.sin(a), g = new THREE.BufferGeometry();
        const p0 = [-dz * w, 0, dx * w], p1 = [dz * w, 0, -dx * w], q = [dx * lean * 0.4, h * 0.6, dz * lean * 0.4], t = [dx * lean, h, dz * lean], q0 = [q[0] - dz * w * 0.6, q[1], q[2] + dx * w * 0.6], q1 = [q[0] + dz * w * 0.6, q[1], q[2] - dx * w * 0.6];
        g.setAttribute('position', new THREE.Float32BufferAttribute([].concat(p0, p1, q0, q0, p1, q1, q0, q1, t), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill([dx * 0.3, 0.9, dz * 0.3]).flat(), 3));
        g.userData.weld = [0, 1, 2, 2, 1, 5, 2, 5, 8];   // 같은 점 목록은 늘 같으므로 미리 적어 둠 (수천 번 찾지 않게)
        pile.add(g, M4(x, 0, 0), z, v => c.map(k => k * (0.35 + 0.9 * clamp(v.y / h))), 2, v => v.y * v.y * 0.12);
    };
    const GR = [[0.120, 0.260, 0.030], [0.170, 0.320, 0.045], [0.085, 0.205, 0.028]];
    P.flowers.forEach(f => {
        const c = PETAL[f.c], h = R(0.92, 1.12);
        pile.add(stem, M4(f.x, 0.33 * h, 0, 0, 0, 0, 1, h, 1), f.z, [0.06, 0.17, 0.03], 0, v => v.y * 0.05);
        pile.add(ball, M4(f.x, 0.74 * h, 0, R(-0.2, 0.2), 0, R(-0.2, 0.2), 1, 0.84, 1), f.z, v => { const u = clamp((v.y / h - 0.44) / 0.6); return mix(c.map(k => k * 0.42), c, u); }, 2, v => v.y * 0.05);
        for (let k = 0; k < 2; k++) bladeAt(f.x, f.z, 0.42, R(0, 6.28), 0.2, GR[k]);
        drop(f.x, f.z, 0.5, 0.42, 0.55); drop(f.x, f.z, 0.05, 0.3, 0.4);
    });
    const verge = () => rnd() < 0.55 ? -R(12.6, rnd() < 0.6 ? 17 : 27) : R(12.6, 17.7);
    for (let i = 0; i < 1240; i++) {
        const x = verge(), z = R(TOP, 50); if (railNear(z)) continue;
        const c = PETAL[Math.floor(rnd() * 5)], h = R(0.22, 0.42);
        pile.add(small, M4(x, h, 0, 0, R(0, 3), 0, 1, 0.72, 1), z, v => c.map(k => k * (0.6 + 1.6 * (v.y - h + 0.1))), 2, v => v.y * 0.05);
        bladeAt(x, z, h, R(0, 6.28), 0.05, GR[i % 3]);
    }
    for (let i = 0; i < 3000; i++) {
        const x = verge(), z = R(TOP, 50); if (railNear(z)) continue;
        const a = R(0, 6.28); for (let k = 0; k < 4; k++) bladeAt(x + R(-0.1, 0.1), z, R(0.28, 0.62), a + k * 1.6, R(0.08, 0.3), GR[(i + k) % 3]);
    }
    // 깃발 줄: 기둥·줄 자리 그대로, 깃발은 천처럼 살짝 휨
    P.flags.forEach((z, k) => {
        [-1, 1].forEach(sd => {
            pile.add(new THREE.CylinderGeometry(0.13, 0.2, ROPE_Y + 0.2, 10, 6), M4(sd * ROPE_HALF, ROPE_Y / 2, 0), z, v => WOOD.map(c => c * (0.55 + 0.45 * clamp(v.y / 1.5))), 0);
            pile.add(new THREE.SphereGeometry(0.2, 8, 6), M4(sd * ROPE_HALF, ROPE_Y + 0.12, 0), z, WOOD, 0);
            drop(sd * ROPE_HALF, z, 0.1, 0.55, 0.6); for (let y = 1; y < 10; y += 0.8) drop(sd * ROPE_HALF, z, y, 0.26, 0.32);
        });
        for (let i = 0; i < 28; i++) {
            const a = new V3(-ROPE_HALF + i * ROPE_HALF / 14, 0, 0), b = new V3(-ROPE_HALF + (i + 1) * ROPE_HALF / 14, 0, 0); a.y = ropeY(a.x); b.y = ropeY(b.x);
            const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()), new V3(1, 1, 1));
            pile.add(new THREE.CylinderGeometry(0.045, 0.045, a.distanceTo(b), 5, 1, true), m, z, [0.70, 0.66, 0.56], 0);
        }
        for (let x = -12.6, i = 0; x <= 12.7; x += 1.8, i++) {
            const g = new THREE.PlaneGeometry(0.9, 1.15, 4, 4), A = g.attributes.position;
            for (let j = 0; j < A.count; j++) { const u = 0.5 - A.getY(j) / 1.15, px = A.getX(j) * (1 - u); A.setXYZ(j, px, -u * 1.15, Math.sin(u * 2.4 + i) * 0.10 * u + Math.cos(px * 5) * 0.05); }
            g.computeVertexNormals(); const c = FLAG[(i + k) % FLAG.length], y = ropeY(x);
            pile.add(g, M4(x, y, 0, 0, 0, (x / ROPE_HALF) * 0.12), z, v => c.map(q => q * (0.72 + 0.28 * clamp((y - v.y) / 0.25))), 2, v => (y - v.y) * 0.16);
        }
    });
    // 나무 울타리 (강 쪽 꽃밭 뒤, 이정표·건널목 자리는 비움)
    const FX = 17.55, post = new THREE.BoxGeometry(0.26, 1.15, 0.26, 1, 2, 1), rail = new THREE.BoxGeometry(0.1, 0.17, 3.05, 1, 1, 1);
    for (let i = 0; i < 300; i++) {
        const z = TOP + i * 3, skip = q => railNear(q, 6) || [155, 335, 605, 785].some(s => Math.abs(q + s) < 6), tint = R(0.8, 1.15); if (skip(z)) continue;
        pile.add(post, M4(FX, 0.56, 0, 0, R(-0.08, 0.08), R(-0.03, 0.03)), z, v => WOOD.map(c => c * tint * (0.5 + 0.55 * clamp(v.y / 0.8))), 0); drop(FX, z, 0.1, 0.42, 0.55); drop(FX, z, 0.7, 0.24, 0.35);
        if (!skip(z + 3)) [0.45, 0.88].forEach((y, k) => pile.add(rail, M4(FX, y, 1.5, R(-0.012, 0.012)), z, WOOD.map(c => c * R(0.85, 1.15) * (k ? 1.05 : 0.85)), 0));
        if (!skip(z + 3)) for (let q = 0; q < 3; q += 0.4) drop(FX, z + q, 0.7, 0.24, 0.16);
    }
    // 강가 돌 + 조각배
    const rock = [1, 2, 3].map(k => { const g = lump(1, 0.20, k * 2.3); g.computeVertexNormals(); return g; });
    for (let i = 0; i < 300; i++) {
        const left = rnd() < 0.6, x = left ? 20.4 + R(-0.9, 0.9) : 33.8 + R(-0.9, 0.9), z = R(TOP, 50), s = Math.pow(rnd(), 2) * 0.75 + 0.16, t = R(0.8, 1.15);
        pile.add(rock[i % 3], M4(x, s * 0.16, 0, 0, R(0, 6), 0, s * R(1, 1.4), s * 0.55, s), z, v => [0.27, 0.27, 0.255].map(c => c * t * (0.45 + 0.65 * clamp(v.y / s * 2.2))), 0); drop(x, z, 0.1, s * 1.5, 0.6);
    }
    const hull = (() => {
        const L = 14, W = 8, p = [], at = (i, j, r) => { const u = i / L * 2 - 1, a = j / W * Math.PI, w = Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.6), h = 0.78 + 0.38 * u * u; return [Math.cos(a) * 0.82 * w * r, h - Math.pow(Math.sin(a), 0.7) * 0.72 * r * (0.35 + 0.65 * w), u * 2.3 * (0.96 + 0.04 * r)]; };
        const quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
        for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { quad(at(i, j, 1), at(i, j + 1, 1), at(i + 1, j + 1, 1), at(i + 1, j, 1)); quad(at(i + 1, j, 0.88), at(i + 1, j + 1, 0.88), at(i, j + 1, 0.88), at(i, j, 0.88)); }
        for (let i = 0; i < L; i++) for (const j of [0, W]) { const q = [at(i, j, 1), at(i + 1, j, 1), at(i + 1, j, 0.88), at(i, j, 0.88)]; j ? quad(...q) : quad(...q.reverse()); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
    })();
    [-60, -190, -300, -385, -470, -585, -700, -810].forEach((z, i) => {
        const x = 23.4 + i % 2 * 0.8, ry = [0.35, -0.2, 0.5, 0.1][i % 4] * (i < 4 ? 1 : -1), c = [[0.33, 0.15, 0.06], [0.10, 0.27, 0.36], [0.33, 0.15, 0.06], [0.45, 0.10, 0.07]][(i + (i >> 2)) % 4], m = M4(x, -0.12, 0, 0, ry, 0, 1.25);
        pile.add(hull, m, z, v => c.map(q => q * (0.45 + 0.7 * clamp(v.y / 0.9)) * (Math.abs(v.y * 7 % 1) < 0.14 ? 0.6 : 1)), 0);
        [-0.8, 0.7].forEach(d => pile.add(new THREE.BoxGeometry(1.45, 0.08, 0.36), m.clone().multiply(M4(0, 0.6, d)), z, WOOD, 0)); drop(x, z, 0.3, 1.9, 0.6); drop(x, z + 1.2, 0.3, 1.4, 0.4); drop(x, z - 1.2, 0.3, 1.4, 0.4);
    });
    return { mesh: pile.build(mat), dots };
}

const SHX = -60, SHW = 128;
const SUNC = v3([2.55, 2.28, 1.80]), SKYC = v3([0.50, 0.66, 0.86]), S = v3(SUN.toArray());

function groundMat() {
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', 'varying vec3 vW;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `varying vec3 vW; uniform sampler2D uN, uB, uSh; uniform float uS, uT, uR; uniform vec3 uCam; uniform float uEdge, uMix[8];
${TONE}
${SHADE(SHX, SHW, natureMix.Z0)}
#include <common>`).replace(/vec3 outgoingLight = [^;]+;/, `
vec2 p = vec2(vW.x, vW.z - uS); vec3 Vd = uCam - vW; float dist = length(Vd); Vd /= dist;
vec2 aa = fwidth(vW.xz) + 0.0001; float px = aa.x; float farK = smoothstep(20.0, 120.0, dist);
vec4 nA = texture2D(uN, p / 90.0), nB = texture2D(uN, p / 22.5), nC = texture2D(uN, p / 6.25);
float bake = shade(vW.xz);
if (abs(p.x) < 12.0) bake = mix(1.0, bake, 0.55);   // 길 위 나무 그늘은 옅게 (차가 잘 보이게)
float sun = min(bake, getShadowMask()), wob = (nB.g - 0.5) * 0.9 + (nC.g - 0.5) * 0.35;
float ax = abs(p.x), road = 12.0 - ax; vec3 alb, extra = vec3(0.0); float spec = 0.0;
if (road < 0.35) {
  // 잔디
  vec2 b = mix(texture2D(uB, p / 2.25).rg, texture2D(uB, vec2(p.x + p.y * 0.32, p.y) / 3.6).rg, 0.36);
  vec3 g0 = mix(vec3(0.095, 0.215, 0.028), vec3(0.185, 0.315, 0.045), clamp(nA.r * 0.8 + nB.g * 0.4 - 0.1, 0.0, 1.0));
  g0 = mix(g0, vec3(0.340, 0.385, 0.085), smoothstep(0.45, 0.85, b.g) * 0.38);
  alb = g0 * (0.10 + 2.9 * b.r * b.r + 0.60 * b.r) * (0.86 + 0.28 * nC.r);
  alb = mix(alb, alb * 1.15 + vec3(0.020, 0.030, 0.004), pow(1.0 - Vd.y, 3.0));
  // 모래 둑과 강 (오른쪽)
  float mid = abs(p.x - 27.0), sand = 8.7 - mid + wob * 0.7, riv = 6.5 - mid + wob * 0.45;
  if (sand > -0.3) {
    vec3 sd = mix(vec3(0.60, 0.455, 0.265), vec3(0.77, 0.61, 0.39), nB.r) * (0.80 + 0.26 * nC.b + 0.16 * texture2D(uN, p / 1.5).b);
    sd *= mix(0.52, 1.0, smoothstep(0.05, 0.8, -riv));
    alb *= 1.0 - 0.30 * smoothstep(0.35, 0.0, abs(sand + 0.12));
    alb = mix(alb, sd, smoothstep(0.0, 0.12 + px, sand + (b.r - 0.45) * 0.5));
  }
  if (riv > 0.0) {
    vec2 q = vec2(p.x, p.y * 0.55); float w = uT;
    float a1 = texture2D(uN, q / 11.0 + vec2(w * 0.010, -w * 0.035)).g, b1 = texture2D(uN, q / 4.5 + vec2(-w * 0.03, -w * 0.09)).g, c1 = texture2D(uN, q / 1.9 + vec2(w * 0.07, -w * 0.12)).g;
    float am = mix(0.30, 0.05, farK); vec3 n = normalize(vec3((a1 + b1 * 0.6 + c1 * 0.35 - 0.975) * am, 1.0, (a1 - b1 * 0.8 + c1 * 0.3 - 0.25) * am)), r = reflect(-Vd, n); r.y = abs(r.y);
    vec3 body = mix(vec3(0.34, 0.40, 0.29), mix(vec3(0.075, 0.36, 0.42), mix(vec3(0.010, 0.145, 0.260), vec3(0.030, 0.250, 0.370), a1), smoothstep(0.5, 2.8, riv)), smoothstep(-0.05, 0.8, riv));
    vec3 sky = mix(vec3(0.40, 0.68, 0.80), vec3(0.10, 0.36, 0.70), smoothstep(0.05, 0.6, r.y));
    sky = mix(sky, vec3(0.035, 0.150, 0.120), (1.0 - smoothstep(0.16, 0.34, r.y + (a1 - 0.5) * 0.2)) * 0.62 * smoothstep(-1.5, 1.5, p.x - 27.0 + (b1 - 0.5) * 4.0));
    float fr = min(0.04 + 0.96 * pow(1.0 - clamp(dot(Vd, n), 0.0, 1.0), 4.0), 0.62);
    vec3 wc = mix(body, sky, fr) * mix(0.62, 1.0, sun);
    wc += vec3(1.0, 0.97, 0.88) * smoothstep(0.66, 0.80, b1 * 0.6 + c1 * 0.45) * 0.55 * (1.0 - farK * 0.6);
    float foam = smoothstep(0.13 + px, 0.0, abs(riv - 0.14 - 0.08 * sin(w * 0.9 + p.y * 0.5) + (b1 - 0.5) * 0.2)); wc = mix(wc, vec3(0.90, 0.95, 0.93), foam * 0.6);
    float kk = smoothstep(0.0, 0.05 + px, riv); extra = wc * kk; alb *= 1.0 - kk;
  }
}
if (road > -0.55) {
  // 길: 고운 알갱이 + 바퀴 지나간 자리 + 차선 (자리·크기는 지금과 같음: 폭 0.3 · 길이 5 · 15m마다)
  float g1 = texture2D(uN, p / 1.5).b, g2 = nC.b * 0.5 + 0.25;
  float lane = abs(fract(p.x / 6.0) - 0.5) * 6.0, tr = smoothstep(0.75, 0.0, abs(lane - 0.95));
  vec3 a = vec3(0.098, 0.103, 0.118) * (0.80 + 0.26 * nB.r + 0.20 * nA.a) * (0.72 + 0.56 * mix(g1 * g2 * 2.0, 0.5, farK)) * (1.0 - 0.13 * tr);
  float wear = 0.80 + 0.20 * smoothstep(0.30, 0.55, g1 * 0.6 + nC.g * 0.5);
  float zz = mod(vW.z - uR + 7.5, 15.0) - 7.5, xx = abs(abs(ax - 3.0) - 3.0);
  float dash = clamp((0.15 - xx) / aa.x + 0.5, 0.0, 1.0) * min(1.0, 0.3 / aa.x) * clamp((2.5 - abs(zz)) / aa.y + 0.5, 0.0, 1.0);
  float edge = clamp((0.09 - abs(ax - 11.45)) / aa.x + 0.5, 0.0, 1.0) * min(1.0, 0.18 / aa.x);
  a = mix(a, vec3(0.88, 0.87, 0.82) * wear, max(dash, edge * 0.85));
  vec3 dirt = vec3(0.30, 0.235, 0.145) * (0.7 + 0.6 * g1);
  float ragged = road < 0.45 ? (texture2D(uB, p / 2.25).r - 0.42) * 0.8 + (nC.g - 0.5) * 0.35 : 0.0;
  a = mix(dirt, a, smoothstep(0.02, 0.10 + px, road - 0.05));
  float on = smoothstep(-0.10, 0.02 + px, road + 0.02 - ragged * smoothstep(0.4, 0.0, road)); alb = road > 0.35 ? a : mix(alb, a, on);
  spec = pow(max(dot(reflect(-Vd, vec3(0.0, 1.0, 0.0)), ${S}), 0.0), 6.0) * 0.05 * step(0.0, road);
}
vec3 amb = ${SKYC} * (0.62 + 0.38 * bake);
vec3 outgoingLight = tone(alb * (${SUNC} * ${f(SUN.y)} * sun + amb) + spec * sun + extra);`);
    };
    m.customProgramCacheKey = () => 'picnic-hi-ground';
    return m;
}
function mountains() {
    const src = natureGroup.children.filter(o => o.geometry && o.geometry.type === 'ConeGeometry' && mountainMats.includes(o.material)), pile = [], nn = [], ex = [];
    const add = (x, z, r, h, k) => {
        const SEG = 26, ROW = 13, pt = (i, j) => {
            const a = i % SEG / SEG * 6.2832, t = j / ROW, ridge = Math.abs(Math.sin(a * 2.5 + k * 1.7)) * 0.5 + Math.abs(Math.sin(a * 4 + k)) * 0.28, jag = Math.sin((i % SEG) * 127.1 + j * 311.7 + k * 74.7) * 43758.5 % 1;
            const rr = r * Math.pow(t, 0.92 + 0.12 * Math.sin(k)) * (0.90 + 0.20 * ridge * (1 - t * 0.4)) + (j ? jag * r * 0.05 : 0);
            return new V3(x + Math.cos(a) * rr, h * (1 - t) + (j && j < ROW ? jag * h * 0.034 : 0) - 2, z + Math.sin(a) * rr);
        };
        const tri = (a, b, c) => { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); [a, b, c].forEach(q => { pile.push(q.x, q.y, q.z); nn.push(n.x, n.y, n.z); ex.push(h, k); }); };
        for (let j = 0; j < ROW; j++) for (let i = 0; i < SEG; i++) { const a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j + 1), d = pt(i + 1, j); (i + j) % 2 ? (tri(b, a, c), j && tri(c, a, d)) : (j && tri(b, a, d), tri(c, b, d)); }
    };
    src.forEach((o, i) => { const g = o.geometry.parameters; add(o.position.x, o.position.z, g.radius, g.height, i + 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pile, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(ex, 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uN: U.uN },
        vertexShader: 'attribute vec2 aE; varying vec3 vN, vP; varying vec2 vE; void main() { vN = normal; vP = position; vE = aE; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 vN, vP; varying vec2 vE; uniform sampler2D uN; ${TONE}
void main() {
  vec3 n = normalize(vN); if (dot(n, cameraPosition - vP) < 0.0) n = -n;
  float h = (vP.y + 2.0) / vE.x, w = texture2D(uN, vP.xy * vec2(0.020, 0.011) + vE.y * 0.37).g, w2 = texture2D(uN, vec2(vP.x * 0.05 + vP.z * 0.03, vP.y * 0.02)).r;
  float grey = step(0.5, fract(vE.y * 0.5 + 0.25));
  vec3 g = mix(vec3(0.115, 0.260, 0.110), vec3(0.200, 0.245, 0.255), grey) * (0.72 + 0.55 * w2); g = mix(vec3(0.060, 0.165, 0.060), g, smoothstep(0.02, 0.22, h));
  float sn = smoothstep(0.0, 0.03, h - (0.70 + (w - 0.5) * 0.30 - clamp((vE.x - 70.0) / 500.0, 0.0, 0.1)) + n.y * 0.05);
  vec3 alb = mix(g, vec3(0.86, 0.90, 0.96), sn), c = tone(alb * (${SUNC} * max(dot(n, ${S}), 0.0) * 0.95 + ${SKYC} * (0.62 + 0.3 * n.y)));
  gl_FragColor = vec4(mix(c, ${v3(HORIZON)}, mix(0.80, 0.30, smoothstep(-5.0, 62.0, vP.y))), 1.0);
}` }));
    m.frustumCulled = false; return m;
}
const SKY = `c = mix(${v3(HORIZON)}, ${v3(ZENITH)}, 1.0 - exp(-y * 2.6));
  vec2 q = d.xz / (y + 0.16) * 0.085 + vec2(uT * 0.0012, 0.0); float a = texture2D(uN, q).r * 0.62 + texture2D(uN, q * 2.7 + 0.3).g * 0.38, lit = texture2D(uN, q + vec2(0.012, -0.010)).r * 0.62 + texture2D(uN, q * 2.7 + 0.33).g * 0.38;
  float cl = smoothstep(0.50, 0.72, a) * smoothstep(0.03, 0.22, y); c = mix(c, mix(vec3(0.80, 0.87, 0.95), vec3(1.0, 0.995, 0.98), clamp(0.6 + (a - lit) * 5.0, 0.0, 1.0)), cl * 0.88);
  float s = max(dot(d, ${S}), 0.0); c += vec3(1.0, 0.92, 0.72) * (pow(s, 8.0) * 0.16 + pow(s, 900.0));
`;

HiKit.course({
    themes: ['night'], mix: natureMix,
    build() {
        const root = new THREE.Group(), props = buildProps(readPlaces(), propsMat({ S, SUNC, SKYC }));
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 660), groundMat()); ground.rotation.x = -Math.PI / 2; ground.position.z = -280; ground.receiveShadow = true; ground.renderOrder = 4;   // 나중에 그려서 가린 곳은 계산 안 함
        root.add(split(props.mesh, 'aE', 0, natureMix), ground, mountains(), skyMesh(SKY));
        const mood = { fog: HORIZON, amb: 0.5, light: 0xfff0d0, shade: shadeTex(props.dots, SHX, SHW, natureMix.Z0), env: envOf((d, ph) => {
            const y = d.y, glow = Math.pow(Math.max(0, d.dot(SUN)), 24), hill = 0.16 + 0.06 * Math.sin(ph * 5);
            const c = y < 0 ? mix([0.20, 0.23, 0.17], [0.13, 0.14, 0.14], clamp(-y * 3)) : y < hill ? [0.26, 0.36, 0.28] : mix([0.60, 0.68, 0.74], [0.24, 0.42, 0.62], clamp(y * 1.5));
            return c.map(v => v + glow * 0.8);
        }) };
        // 새 것이 대신하는 예전 배경 (이정표·건널목은 그대로 씀)
        return { root, old: natureGroup.children.filter(o => !natureMovers.includes(o)), mood: () => mood };
    },
});
})();
