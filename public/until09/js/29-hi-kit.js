/* 29-hi-kit.js — '높음' 그래픽 공용 도구 + 켜고 끄기 (docs/dev/commute/hi-look.md)
   로비 '그래픽' 단추가 높음(gfxLevel 2, 11-effects.js)일 때만 켜짐. 길·차·부딪히는 판정·장애물은 손대지 않고 겉모습만 바꿔 끼움.
   코스마다 HiKit.course({ themes, mix, build }) 로 등록 → 그 코스를 처음 고를 때 한 번 만들고, 높음일 때만 보임.
     29b-picnic-hi.js 소풍길 · 30-city-hi.js 출근길·퇴근길 */
(function () {
const Q = new URLSearchParams(location.search);
if (typeof natureScrollers === 'undefined') return;

const LEN = 900;                                  // 배경 길이. 75m 토막 12개를 섞어 이어 붙임 (06c-road-mix.js)
let seed = 20;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const V3 = THREE.Vector3;
/* ---------- 재료 그림 (켤 때 한 번) ---------- */
// 되풀이되는 잡음: r 큰 얼룩 · g 중간 얼룩 · b 고운 알갱이 · a 다른 큰 얼룩
function noiseTex() {
    const S = 256, d = new Uint8Array(S * S * 4);
    const layer = (cells) => { const g = Float32Array.from({ length: cells * cells }, rnd); return (x, y) => {
        const u = x / S * cells, v = y / S * cells, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const q = (m, n) => g[(n % cells) * cells + m % cells];
        return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
    const fbm = c => { const L = [layer(c), layer(c * 2), layer(c * 4), layer(c * 8)]; return (x, y) => (L[0](x, y) * 8 + L[1](x, y) * 4 + L[2](x, y) * 2 + L[3](x, y)) / 15; };
    const A = fbm(4), B = fbm(8), C = fbm(4), D = layer(128);
    const k = v => clamp((v - 0.5) * 1.7 + 0.5) * 255;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) d.set([k(A(x, y)), k(B(x, y)), (D(x, y) * 0.5 + rnd() * 0.5) * 255, k(C(x, y))], (y * S + x) * 4);
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
    return t;
}
// 풀결 (탁구 경기장 소풍길 picnic/ground.js 와 같은 그림): r = 밝기, g = 누런 정도
function bladeTex() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), N = 6500;
    g.fillStyle = 'rgb(82,110,0)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
    for (let i = 0; i < N; i++) {
        const x = rnd() * S, y = rnd() * S, a = -Math.PI / 2 + (rnd() - 0.5) * 2.7, L = 12 + rnd() * 20, dx = Math.cos(a) * L, dy = Math.sin(a) * L, k = 0.35 + 0.65 * (i / N), v = 95 + 130 * k * (0.55 + 0.45 * rnd()), h = 70 + rnd() * 130, w = 1.5 + rnd() * 1.6;
        for (const ox of [0, x < 34 ? S : x > S - 34 ? -S : 0]) for (const oy of [0, y < 34 ? S : y > S - 34 ? -S : 0]) {
            g.strokeStyle = `rgb(${v * 0.72 | 0},${h | 0},0)`; g.lineWidth = w; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + dx * 0.6, y + oy + dy * 0.6); g.stroke();
            g.strokeStyle = `rgb(${v | 0},${h | 0},0)`; g.lineWidth = w * 0.7; g.beginPath(); g.moveTo(x + ox + dx * 0.45, y + oy + dy * 0.45); g.lineTo(x + ox + dx, y + oy + dy); g.stroke();
        }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/* ---------- 물건 한 덩어리 ----------
   꼭짓점마다: 자리(물건 기준 z) · 물건의 z(aO, 셰이더가 흐르게 함) · 색 · 종류(aK 0 단단함 1 잎 2 천·꽃) · 흔들림(aW) */
function Pile() {
    const pos = [], nor = [], col = [], ex = [], idx = [], v = new V3(), n = new V3(), nm = new THREE.Matrix3();
    return {
        // geo를 m 자리에. col(x,y,z,n) → 색(밝기 0~1, 빛 계산용), sway(y) → 흔들림
        add(geo, m, oz, color, kind = 0, sway = null, normalFn = null) {
            const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, cnt = I ? I.count : P.count;
            nm.getNormalMatrix(m);
            let weld = geo.userData.weld;                 // 같은 점은 한 번만 넣기 (그래픽카드가 계산할 점이 줄어듦)
            if (!weld) {
                const seen = new Map(), q = (A, i) => [A.getX(i), A.getY(i), A.getZ(i)].map(x => Math.round(x * 2000)).join();
                weld = geo.userData.weld = Array.from({ length: cnt }, (_, k) => { const i = I ? I.getX(k) : k, key = q(P, i) + '|' + q(N, i); if (!seen.has(key)) seen.set(key, i); return seen.get(key); });
            }
            const at = new Map();
            for (let k = 0; k < cnt; k++) {
                const i = weld[k]; if (at.has(i)) { idx.push(at.get(i)); continue; }
                at.set(i, pos.length / 3); idx.push(pos.length / 3);
                v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
                if (normalFn) normalFn(v, n);
                const c = typeof color === 'function' ? color(v, n) : color;
                pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(c[0], c[1], c[2]); ex.push(oz, kind, sway ? sway(v) : 0);
            }
        },
        build(mat) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
            g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(ex, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
            const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
        },
    };
}
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
// 울퉁불퉁한 공 (잎 뭉치·돌)
function lump(detail, amp, k) {
    const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new V3();
    for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).normalize();
        const w = Math.sin(v.x * 4.1 + k) * Math.sin(v.y * 3.7 + k * 2.1) * Math.sin(v.z * 4.3 + k * 1.3) + 0.5 * Math.sin(v.x * 8.3 - k) * Math.sin(v.z * 7.7 + v.y * 5 + k);
        v.multiplyScalar(1 + amp * w); P.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
}

/* 한 덩어리를 75m 토막 12개로 나눔: 점 자료는 같이 쓰고 그릴 순서(index)만 따로 → 화면에 드는 토막만 그림.
   name·k = 물건의 z가 든 자리(예: 'aE'의 0번). 셰이더는 그 z에 modelMatrix[3].z(토막이 밀린 거리)를 더함. vary = modelMatrix[3].y에 0~7 (토막이 나올 때마다 다름) */
function split(mesh, name, k, mix, vary) {
    const g = mesh.geometry, A = g.attributes[name], I = g.index.array, lists = Array.from({ length: 12 }, () => []), root = new THREE.Group();
    for (let i = k; i < A.array.length; i += A.itemSize) A.array[i] = mix.norm(A.array[i]);
    for (let i = 0; i < I.length; i += 3) lists[mix.blockOf(A.array[I[i] * A.itemSize + k])].push(I[i], I[i + 1], I[i + 2]);
    lists.forEach(l => {
        const q = new THREE.BufferGeometry(); Object.entries(g.attributes).forEach(([n, a]) => q.setAttribute(n, a)); q.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1));
        const m = new THREE.Mesh(q, mesh.material); m.frustumCulled = false; m.renderOrder = mesh.renderOrder; root.add(m);
    });
    mix.add([...root.children], vary);
    root.paint = mat => root.children.forEach(m => { m.material = mat; });
    return root;
}

/* 땅 그늘 그림: 900m × SHW m 를 한 장에 (r = 해가 드는 정도) */
function shadeTex(dots, SHX, SHW, TOP) {
    const W = 512, H = 4096, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const kx = W / SHW, kz = H / LEN, blob = document.createElement('canvas'); blob.width = blob.height = 64; const b = blob.getContext('2d'), gr = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,.82)'); gr.addColorStop(0.75, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = gr; b.fillRect(0, 0, 64, 64);
    dots.forEach(([x, z, r, a]) => { r *= 1.25; const X = (x - SHX) * kx, Z = (((z - TOP) % LEN) + LEN) % LEN * kz; g.globalAlpha = a; for (const o of [0, H, -H]) if (Z + o > -r * kz && Z + o < H + r * kz) g.drawImage(blob, X - r * kx, Z + o - r * kz, 2 * r * kx, 2 * r * kz); });
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapT = THREE.RepeatWrapping; t.wrapS = THREE.ClampToEdgeWrapping; t.anisotropy = 4; return t;
}

/* ---------- 셰이더 공용 ---------- */
const U = { uCam: { value: new V3() }, uS: { value: 0 }, uR: { value: 0 }, uT: { value: 0 }, uN: { value: null }, uB: { value: null }, uSh: { value: null }, uEdge: { value: 0 }, uMix: { value: new Float32Array(8) } };
const f = x => (+x).toFixed(4), f6 = x => (+x).toFixed(8), v3 = a => `vec3(${a.map(f).join(',')})`;
// 땅 셰이더: 화면 자리 → 그 자리에 온 토막의 그늘. 토막이 만나는 줄에서는 그늘을 옅게 (서로 다른 토막이라 이어지지 않음)
const grad = renderer.capabilities.isWebGL2;      // 토막 경계에서 그림이 튀어 줄이 생기지 않게 기울기를 직접 넘김
const SHADE = (SHX, SHW, TOP) => `
float shade(vec2 w) {
  float s = (uEdge - w.y) / 75.0, j = floor(s), m = uMix[0], e = (0.5 - abs(s - j - 0.5)) * 75.0;
  for (int i = 1; i < 8; i++) if (float(i) <= j) m = uMix[i];
  vec2 k = vec2(${f(1 / SHW)}, ${f6(1 / LEN)}), q = vec2(w.x - ${f(SHX)}, w.y - m - (${f(TOP)})) * k;
  float v = ${grad ? 'textureGrad(uSh, q, dFdx(w) * k, dFdy(w) * k)' : 'texture2D(uSh, q)'}.r;
  return mix(1.0, v, smoothstep(0.0, 1.5, e));
}`;
const TONE = `vec3 tone(vec3 c) { c = c * (1.0 + c * 0.10) / (1.0 + c * 0.42); c = pow(max(c, 0.0), vec3(0.4545)); return mix(c, c * c * (3.0 - 2.0 * c), 0.22); }`;
// 물건 재질. mood = { S 해 방향, SUNC 햇빛, SKYC 하늘빛, BOUNCE 땅빛, wet 젖음, lamp 전등 밝기 } (모두 셰이더에 박히는 글자)
function propsMat(mood) {
    const { S, SUNC, SKYC } = mood, BOUNCE = mood.BOUNCE || 'vec3(0.20, 0.25, 0.10)';
    return new THREE.ShaderMaterial({
        fog: true, side: THREE.DoubleSide,
        uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), U),
        vertexShader: `attribute vec3 aC, aE; varying vec3 vC, vN, vL, vP; varying float vK; uniform float uT;
#include <fog_pars_vertex>
void main() {
  vec3 q = position; q.z += aE.x + modelMatrix[3].z;
  float ph = uT * 1.7 + aE.x * 0.7 + position.x * 0.35; q.x += aE.z * (sin(ph) + 0.4 * sin(ph * 2.7 + position.y)); q.z += aE.z * 0.6 * cos(ph * 1.3);
  vC = aC; vN = normal; vL = vec3(position.x, position.y, position.z + aE.x); vP = q; vK = aE.y;
  vec4 mvPosition = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `varying vec3 vC, vN, vL, vP; varying float vK; uniform sampler2D uN, uB;
#include <fog_pars_fragment>
${TONE}
void main() {
  vec3 n = normalize(vN), V = normalize(cameraPosition - vP); if (vK > 1.5 && dot(n, V) < 0.0) n = -n;
  if (vK > 2.5) { gl_FragColor = vec4(vC * ${f(mood.lamp || 1)}, 1.0);   // 전등
  #include <fog_fragment>
  return; }
  float leaf = step(0.5, vK) * step(vK, 1.5), cloth = step(1.5, vK); vec3 alb = vC;
  vec2 q = abs(n.y) > 0.72 ? vL.xz : abs(n.x) > abs(n.z) ? vL.zy : vL.xy;
  if (leaf > 0.5) { float b = texture2D(uB, q * 0.42).r, b2 = texture2D(uN, q * 0.16).g; alb *= 0.34 + 2.3 * b * b + 0.5 * b2; n = normalize(n + (b - 0.42) * 0.9 * vec3(0.4, 0.8, 0.3)); }
  else if (cloth < 0.5) { float g = texture2D(uN, vec2(q.x * 1.6, q.y * 0.16)).b, g2 = texture2D(uN, q * 0.35).g; alb *= 0.66 + 0.42 * g + 0.26 * g2; }
  float d = dot(n, ${S}), wrap = mix(max(d, 0.0), clamp(d * 0.62 + 0.38, 0.0, 1.0), max(leaf, cloth));
  vec3 sky = mix(${BOUNCE}, ${SKYC}, n.y * 0.5 + 0.5);
  float back = pow(clamp(dot(-V, ${S}) * 0.5 + 0.5, 0.0, 1.0), 3.0) * leaf;
  vec3 c = alb * (${SUNC} * wrap + sky * 1.05 + back * vec3(0.55, 0.60, 0.10));
  ${mood.wet ? 'vec3 rr = reflect(-V, n); c = mix(c, vec3(0.30, 0.36, 0.42) * (0.35 + 0.65 * smoothstep(-0.1, 0.7, rr.y)), (1.0 - max(leaf, cloth)) * (0.06 + 0.45 * pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 4.0)));' : ''}
  gl_FragColor = vec4(tone(c), 1.0);
  #include <fog_fragment>
}`,
    });
}
/* 차 밑 그늘 (바닥에 붙어 보이게): 부드러운 판 여러 장을 한 번에 */
function carShade() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), im = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const e = Math.max(Math.abs(x - 31.5), 0) / 32, k = Math.max(Math.abs(y - 31.5), 0) / 32, q = clamp((1 - e) / 0.42) * clamp((1 - k) / 0.26); im.data[(y * 64 + x) * 4 + 3] = q * q * (3 - 2 * q) * 165; }
    g.putImageData(im, 0, 0);
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 24);
    m.frustumCulled = false; m.count = 0; m.renderOrder = 1; const d = new THREE.Object3D();
    m.userData.tick = () => {
        let n = 0; const put = (o, w, l) => { if (n >= 24 || !o || o.position.z > 30) return; const h = Math.max(0, o.position.y); if (h > 3) return; d.position.set(o.position.x, 0.03, o.position.z); d.rotation.y = o.rotation.y; const k = 1 - h / 3; d.scale.set(w * 1.45 * k, 1, l * 1.22 * k); d.updateMatrix(); m.setMatrixAt(n++, d.matrix); };
        if (player.meshGroup && player.meshGroup.visible && player.meshGroup.parent) put(player.meshGroup, player.width, player.length);
        enemies.forEach(e => put(e.meshGroup, e.width, e.length));
        m.count = n; m.instanceMatrix.needsUpdate = true;
    };
    return m;
}


// 차체에 비칠 둘레 그림 (작게 한 번만 구움). at(방향) → 화면 색
function envOf(at) {
    const W = 128, H = 64, d = new Uint8Array(W * H * 4), dir = new V3();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const th = (j + 0.5) / H * Math.PI, ph = (i + 0.5) / W * 6.2832; dir.set(Math.sin(th) * Math.cos(ph), -Math.cos(th), Math.sin(th) * Math.sin(ph));
        d.set([...at(dir, ph).map(v => clamp(v) * 255), 255], (j * W + i) * 4);
    }
    const eq = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); eq.mapping = THREE.EquirectangularReflectionMapping; eq.magFilter = eq.minFilter = THREE.LinearFilter; eq.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(eq).texture; pm.dispose(); eq.dispose(); return env;
}
// 하늘: body = GLSL (d 방향 → c 색). 맨 뒤에 그려 가린 곳은 계산 안 함
function skyMesh(body) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uN: U.uN, uT: U.uT },
        vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: `varying vec3 vD; uniform sampler2D uN; uniform float uT;\nvoid main() { vec3 d = normalize(vD); float y = max(d.y, 0.0); vec3 c;\n${body}\ngl_FragColor = vec4(c, 1.0); }` }));
    m.frustumCulled = false; m.renderOrder = 5; return m;
}

/* ---------- 켜고 끄기 ---------- */
const courses = [];
let cur = null, cars = null;
const prep = () => { if (!U.uN.value) { U.uN.value = noiseTex(); U.uB.value = bladeTex(); } };
const _applyTheme = applyTheme;
applyTheme = function () { _applyTheme(); look(); };
function look() {
    const c = gfxLevel === 2 && courses.find(k => k.themes.includes(selectedTheme)) || null;
    if (c && !c.kit) {
        const t0 = performance.now();
        prep(); if (!cars) { cars = carShade(); cars.visible = false; scene.add(cars); }
        c.kit = c.build(); c.kit.root.visible = false;
        // 굽은 길(19-curve-road.js curveScene)이 이 재질들을 고치지 않게 표시 (고치면 셰이더 이름표가 같아져 코스끼리 뒤섞임)
        c.kit.root.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).concat(c.kit.mats || []).forEach(m => { m.userData.curved = true; }); });
        scene.add(c.kit.root); c.kit.ms = Math.round(performance.now() - t0);
    }
    if (c !== cur) {
        if (cur) { cur.kit.root.visible = false; cur.kit.old.forEach(o => { o.visible = true; }); scene.environment = null; if (cur.kit.off) cur.kit.off(); if (selectedTheme !== 'gaiden') road.visible = markersGroup.visible = true; }
        cur = c; if (cars) cars.visible = !!c;
        if (c) { c.kit.root.visible = true; c.kit.old.forEach(o => { o.visible = false; }); }
    }
    if (!c) return;
    if (c.kit.own) { scene.environment = c.kit.own(); return; }   // 네온 출근길: 안개·빛은 21-gaiden.js가 정함
    road.visible = markersGroup.visible = false;      // 21-gaiden.js applyTheme이 매번 다시 켬
    const m = c.kit.mood(selectedTheme), h = new THREE.Color(...m.fog);
    U.uSh.value = m.shade; scene.background = h; scene.fog = new THREE.Fog(h, tConfig.fogNear, tConfig.fogFar);
    ambientLight.intensity = m.amb; dirLight.color = new THREE.Color(m.light); scene.environment = m.env;
}
scene.onBeforeRender = (r, s, cam) => {                        // 그리기 직전: 흐른 거리·시간·차 밑 그늘 자리
    if (!cur) return;
    U.uCam.value.setFromMatrixPosition(cam.matrixWorld);   // 땅 재질(Lambert)에는 three.js가 카메라 자리를 안 넘겨줌
    if (cur.mix) { const m = cur.mix; U.uS.value = (m.S % LEN + LEN) % LEN; U.uEdge.value = m.edge; U.uMix.value = m.src; } U.uR.value = roadOffset % 15; U.uT.value = performance.now() / 1000 % 1000;
    cars.userData.tick(); if (cur.kit.tick) cur.kit.tick();
};
window.HiKit = { prep, LEN, U, split, SHADE, rnd, R, clamp, mix, V3, Pile, M4, lump, shadeTex, propsMat, skyMesh, envOf, TONE, f, v3, reseed: v => { seed = v; }, course: c => courses.push(c) };
window.hiLook = { get on() { return !!cur; }, get kit() { return cur && cur.kit; }, set(v) { gfxLevel = v ? 2 : 1; hiMode = true; applyTheme(); applyHiMode(); } };

/* ---------- 시험용: ?course=morning|evening|night 바로 고르기 · ?look=hi 면 높음으로 시작 + G로 보통/높음 비교 ---------- */
const go = Q.get('course'), test = Q.get('look') === 'hi';
if (test) { gfxLevel = 2; hiMode = true; applyHiMode(); }
setTimeout(() => { if (gameState !== 'LOBBY') return; if (THEME_DB[go]) { selectedTheme = go; } applyTheme(); updateLobbyUI(); }, 300);
if (test) addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) { hiLook.set(gfxLevel < 2); showToast('그래픽 ' + GFX[gfxLevel][0]); } });
})();
