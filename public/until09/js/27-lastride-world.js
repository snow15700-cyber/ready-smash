/* 27-lastride-world.js — ❄️ 마지막 퇴근길 배경 (2단계 시안, docs/dev/commute/lastride.md)
   THREE r128만 씀. 시안 페이지(lastride.html)에서 쓰고, 나중에 게임에도 그대로 넣을 것.
   buildLastRide(scene) → { setStage(n), update(dt, speed, playerX, camera), stage, S }

   가볍게 만드는 법 (기획 9장)
   - 건물 = 한 묶음(InstancedMesh) + 조명 없는 셰이더: 창 불빛·꺼짐·지붕 눈을 모두 셰이더 안에서 숫자로
   - 눈송이 = 점 묶음 한 번에 그리기, 움직임은 그래픽 칩이 계산
   - 하늘·폭풍 벽 = 판 하나씩, 그림자·후처리 없음, 멀리는 안개로 가림 */

const LR_STAGES = {
    1: { name: '시내',     time: '18:10', skyTop: 0x1e2842, skyBot: 0xd98a5c, fog: 0x6c6a82, near: 40, far: 300, snow: 0.3,  storm: 0.35, stormH: 0.16, lit: 0.72, city: 'dense',  traffic: 'busy',    cover: 0.25, amb: 0.55, speed: 55 },
    2: { name: '외곽',     time: '19:40', skyTop: 0x141b2e, skyBot: 0x57607a, fog: 0x4a5268, near: 30, far: 240, snow: 0.55, storm: 0.7,  stormH: 0.26, lit: 0.32, city: 'sparse', traffic: 'stalled', cover: 0.6,  amb: 0.45, speed: 50 },
    3: { name: '강 다리',  time: '21:30', skyTop: 0x0f1527, skyBot: 0x39425b, fog: 0x3b4357, near: 45, far: 340, snow: 0.6,  storm: 1.0,  stormH: 0.42, lit: 0.8,  city: 'bridge', traffic: 'few',     cover: 0.8,  amb: 0.4,  speed: 45 },
    4: { name: '마지막 길', time: '23:10', skyTop: 0xbfc8d5, skyBot: 0xdde3eb, fog: 0xcdd4de, near: 2,  far: 70,  snow: 1.0,  storm: 0.0,  stormH: 1.0,  lit: 0.0,  city: 'none',   traffic: 'none',    cover: 1.0,  amb: 0.85, speed: 32 }
};
const LR_LANES = [-9, -3, 3, 9];
const LR_LOOP = 640;          // 배경이 한 바퀴 도는 길이(m)
const LR_SNOW_MAX = 4000;     // 눈송이 최대 (저사양은 1/3)

/* 차 색칠 재질에 '위를 보는 면은 하얗게' (지붕·보닛에 쌓인 눈) — 숫자 하나 LR_SNOW_U */
const LR_SNOW_U = { value: 0.5 };
function lrSnowify(mat) {
    if (!mat || !mat.isMeshStandardMaterial || mat.userData.lrSnow) return;
    mat.userData.lrSnow = true;
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uLrSnow = LR_SNOW_U;
        sh.fragmentShader = 'uniform float uLrSnow;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
            { float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
              float s = smoothstep(0.55, 0.85, up) * uLrSnow;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 1.0), s); }`);
    };
}

/* 차 한 대(조각 30~45개)를 '같은 재질끼리 한 조각'으로 합침 → 그리기 횟수 약 40 → 8 (기획 9장)
   기존 createCarMesh로 한 번 만들고 합친 모양을 차종마다 저장, 새 차는 그걸 복사해 색만 바꿈 */
const LR_CAR_CACHE = {};
function lrBakeCar(type) {
    if (LR_CAR_CACHE[type]) return LR_CAR_CACHE[type];
    const src = createCarMesh(type, 0xffffff);
    const [P0, A0] = src.mesh.userData.ownMats;
    const root = src.mesh; root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const groups = new Map(), out = new THREE.Group(), rel = new THREE.Matrix4();
    root.traverse(o => {
        if (o.isSprite) { const sp = o.clone(); rel.multiplyMatrices(inv, o.matrixWorld); sp.position.setFromMatrixPosition(rel); out.add(sp); return; }
        if (!o.isMesh || Array.isArray(o.material)) return;
        rel.multiplyMatrices(inv, o.matrixWorld);
        let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(rel);
        if (!groups.has(o.material)) groups.set(o.material, []);
        groups.get(o.material).push(g);
    });
    groups.forEach((list, mat) => {
        let n = 0; list.forEach(g => { n += g.attributes.position.count; });
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let k = 0;
        list.forEach(g => { pos.set(g.attributes.position.array, k * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, k * 3); k += g.attributes.position.count; g.dispose(); });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.computeBoundingSphere();
        out.add(new THREE.Mesh(geo, mat));
    });
    return (LR_CAR_CACHE[type] = { group: out, P0, A0, length: src.length, width: src.width });
}
function lrCar(type, color) {
    const b = lrBakeCar(type), mesh = b.group.clone();
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.35 });
    const accent = new THREE.MeshStandardMaterial({ color: b.A0.color.getHex(), metalness: 0.3, roughness: 0.4 });
    lrSnowify(paint); lrSnowify(accent);
    mesh.children.forEach(o => { if (!o.isMesh) return; if (o.material === b.P0) o.material = paint; else if (o.material === b.A0) o.material = accent; else lrSnowify(o.material); });
    mesh.userData.ownMats = [paint, accent];
    return { mesh, length: b.length, width: b.width };
}

function buildLastRide(scene, opts = {}) {
    const LO = !!opts.lo;
    const S = { stage: 1, t: 0, dist: 0, litT: 0, stopSpawn: false, route: 'home', storyMode: !!opts.storyMode };
    const fogU = new THREE.Fog(0x6c6a82, 40, 300);
    scene.fog = fogU;

    /* ---------- 하늘 (판 하나, 위→아래 색 + 지평선 빛) ---------- */
    const skyU = { uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uFog: { value: new THREE.Color() } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(560, 24, 12), new THREE.ShaderMaterial({
        uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 uTop, uBot, uFog; varying vec3 vP;
            void main(){ float h = normalize(vP).y;
                vec3 c = mix(uFog, uBot, smoothstep(-0.01, 0.07, h));      // 지평선 = 안개 색 (땅과 이음새 없게)
                c = mix(c, uTop, smoothstep(0.07, 0.5, h));                 // 그 위 노을·눈구름 빛 → 위 하늘
                gl_FragColor = vec4(c, 1.0); }`
    }));
    sky.renderOrder = -10; scene.add(sky);

    /* ---------- 하얀 폭풍 벽 (투모로우) — 하늘 끝에서 피어오르는 구름 벽, 판 하나 ---------- */
    const stormU = { uTime: { value: 0 }, uAmt: { value: 0.3 }, uH: { value: 0.3 }, uFog: { value: new THREE.Color() } };
    const storm = new THREE.Mesh(new THREE.PlaneGeometry(1400, 420, 1, 1), new THREE.ShaderMaterial({
        uniforms: stormU, transparent: true, depthWrite: false, fog: false,
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform float uTime, uAmt, uH; uniform vec3 uFog; varying vec2 vU;
            float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
                return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
            float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * ns(p); p *= 2.03; a *= 0.5; } return v; }
            void main(){
                vec2 p = vec2(vU.x * 9.0, vU.y * 3.0);
                float n = fbm(p + vec2(uTime * 0.02, -uTime * 0.05));
                float top = uH * (0.75 + 0.5 * fbm(vec2(vU.x * 6.0 + uTime * 0.01, 1.7)));   // 울퉁불퉁한 윗선
                float body = smoothstep(top + 0.02, top - 0.05, vU.y);
                float a = body * uAmt * (0.75 + 0.35 * n);
                vec3 c = mix(vec3(0.70, 0.74, 0.82), vec3(1.0), n * 0.9 + vU.y * 0.5);
                c = mix(uFog, c, smoothstep(0.0, 0.35, vU.y));
                gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
            }`
    }));
    storm.position.set(0, 190, -520); storm.renderOrder = -9; scene.add(storm);

    /* ---------- 빛 ---------- */
    const amb = new THREE.AmbientLight(0xc8d2ff, 0.5); scene.add(amb);
    const moon = new THREE.DirectionalLight(0xdfe6ff, 0.55); moon.position.set(-30, 40, 20); scene.add(moon);

    /* ---------- 도로 (눈 덮인 정도는 그림으로, 굴러가는 건 그림 밀기) ---------- */
    function roadTexture(cover) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 512;   // 40m 폭 × 40m 길이
        const g = c.getContext('2d'), mx = (x) => (x + 20) / 40 * 512;
        g.fillStyle = '#2b2f3a'; g.fillRect(0, 0, 512, 512);
        // 차선 (점선)
        g.fillStyle = 'rgba(235,235,225,0.85)';
        [-6, 0, 6].forEach(x => { g.fillRect(mx(x) - 2, 0, 4, 190); g.fillRect(mx(x) - 2, 256, 4, 190); });
        g.fillRect(mx(-11.6) - 3, 0, 6, 512); g.fillRect(mx(11.6) - 3, 0, 6, 512);
        // 눈 덮기: 차가 다니는 바퀴 자국만 덜 덮임
        const tracks = []; LR_LANES.forEach(l => { tracks.push(l - 0.9, l + 0.9); });
        for (let i = 0; i < 22000 * cover + 1500; i++) {
            const x = Math.random() * 512, y = Math.random() * 512, wx = x / 512 * 40 - 20;
            let near = 9; tracks.forEach(t => { near = Math.min(near, Math.abs(wx - t)); });
            const edge = Math.abs(wx) > 11.5 ? 1 : 0;
            const keep = edge ? 0.95 : (near < 0.45 ? cover * 0.25 : cover * 0.85);
            if (Math.random() > keep) continue;
            g.fillStyle = `rgba(${228 + Math.random() * 20},${232 + Math.random() * 18},${240 + Math.random() * 15},${0.12 + Math.random() * 0.3})`;
            const r = 1 + Math.random() * 2.6; g.beginPath(); g.ellipse(x, y, r * 0.9, r * 2.2, 0, 0, Math.PI * 2); g.fill();
        }
        if (cover > 0.95) { g.fillStyle = 'rgba(230,235,242,0.55)'; g.fillRect(0, 0, 512, 512); }
        g.filter = 'none';
        const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, LR_LOOP / 40);
        tx.anisotropy = 4; return tx;
    }
    const roadMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(40, LR_LOOP), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -LR_LOOP / 2 + 40); scene.add(road);
    const roadTex = {};

    // 갓길 눈 둔덕 (긴 상자 2개) + 다리 난간
    const bankMat = new THREE.MeshLambertMaterial({ color: 0xe9eef6 });
    const banks = new THREE.Group();
    [-1, 1].forEach(s => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, LR_LOOP), bankMat);
        b.position.set(s * 15, 0.25, -LR_LOOP / 2 + 40); b.rotation.z = s * 0.08; banks.add(b);
    });
    scene.add(banks);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0xdfe6f0 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, LR_LOOP + 200), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -LR_LOOP / 2); scene.add(ground);
    // 다리 아래 얼어붙은 강 (3구간)
    const river = new THREE.Mesh(new THREE.PlaneGeometry(1200, LR_LOOP + 200), new THREE.MeshLambertMaterial({ color: 0x9fb3c8 }));
    river.rotation.x = -Math.PI / 2; river.position.set(0, -9, -LR_LOOP / 2); scene.add(river);

    // 난간 기둥·가로등 기둥 = 한 묶음
    const POSTS = 2 * Math.ceil(LR_LOOP / 4);
    const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), new THREE.MeshLambertMaterial({ color: 0x8b93a3 }), POSTS);
    const railGeo = new THREE.BoxGeometry(0.16, 0.14, LR_LOOP);
    const rails = new THREE.Group();
    [-1, 1].forEach(s => [0.55, 1.05].forEach(y => { const r = new THREE.Mesh(railGeo, postMesh.material); r.position.set(s * 12.9, y, -LR_LOOP / 2 + 40); rails.add(r); }));
    scene.add(postMesh, rails);
    const postZ = new Float32Array(POSTS);
    const LAMPS = 2 * Math.ceil(LR_LOOP / 36);
    const lampPole = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 8, 0.22), new THREE.MeshLambertMaterial({ color: 0x3a3f4b }), LAMPS);
    const lampZ = new Float32Array(LAMPS);
    const lampPos = new Float32Array(LAMPS * 3);
    const lampGeo = new THREE.BufferGeometry(); lampGeo.setAttribute('position', new THREE.BufferAttribute(lampPos, 3));
    const lampPts = new THREE.Points(lampGeo, new THREE.PointsMaterial({ map: GLOW_TEX, color: 0xffc77a, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    // 가로등 아래 바닥 빛 웅덩이 (한 묶음)
    const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,200,130,0.55)'); gr.addColorStop(1, 'rgba(255,200,130,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), LAMPS);
    scene.add(lampPole, lampPts, pool);

    /* ---------- 건물 (한 묶음, 조명 없는 셰이더) ---------- */
    const BMAX = 170;
    const bU = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uLit: { value: 0.7 }, uCover: { value: 0.3 },
        uWall: { value: new THREE.Color(0x30364a) }, uWin: { value: new THREE.Color(0xffc879) },
        uWinOff: { value: new THREE.Color(0x232a3a) }, uSnow: { value: new THREE.Color(0xe6ecf5) }
    }]);
    const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);   // 바닥이 y 0
    const bMat = new THREE.ShaderMaterial({
        uniforms: bU, fog: true, extensions: { derivatives: true },
        vertexShader: `#include <common>
            #include <fog_pars_vertex>
            varying vec3 vL; varying vec3 vN; varying float vSeed;
            void main(){
                #include <begin_vertex>
                #include <project_vertex>
                #include <fog_vertex>
                vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
                vL = position * sc; vN = normal;
                vSeed = fract(sin(instanceMatrix[3].x * 12.9898 + sc.y * 78.233 + sc.x * 3.7) * 43758.5453);
            }`,
        fragmentShader: `uniform float uLit, uCover; uniform vec3 uWall, uWin, uWinOff, uSnow;
            varying vec3 vL; varying vec3 vN; varying float vSeed;
            #include <common>
            #include <fog_pars_fragment>
            float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main(){
                vec3 col = uWall * (0.7 + 0.6 * vSeed);
                if (vN.y > 0.5) col = uSnow;
                else {
                    vec2 uv = abs(vN.x) > 0.5 ? vec2(vL.z, vL.y) : vec2(vL.x, vL.y);
                    vec2 cs = vec2(2.6, 3.3);
                    vec2 cell = floor(uv / cs), f = fract(uv / cs);
                    float win = step(0.24, f.x) * step(f.x, 0.76) * step(0.32, f.y) * step(f.y, 0.78) * step(1.0, cell.y);
                    float r = hh(cell + vec2(vSeed * 91.7, vN.x * 7.0 + vN.z * 13.0));
                    float on = step(r, uLit);
                    float tone = hh(cell.yx + 3.1);
                    vec3 lit = mix(uWin, vec3(0.80, 0.86, 1.0), step(0.82, tone)) * (0.55 + 0.4 * tone);   // 대부분 따뜻한 불, 가끔 하얀 형광등
                    vec3 wc = mix(uWinOff, lit, on);
                    // 멀리서는 창 무늬가 자글거리지 않게 평균 색으로 (fwidth = 한 화소에 창이 몇 칸 들어가는지)
                    float fw = max(fwidth(uv.x / cs.x), fwidth(uv.y / cs.y));
                    float far = smoothstep(0.25, 0.7, fw);
                    vec3 avg = mix(col, mix(uWinOff, uWin * 0.7, uLit), 0.3);
                    col = mix(mix(col, wc, win), avg, far);
                    col = mix(col, uSnow, step(f.y, 0.07) * uCover * 0.7 * (1.0 - win));   // 층마다 턱에 쌓인 눈
                }
                gl_FragColor = vec4(col, 1.0);
                #include <fog_fragment>
            }`
    });
    const bMesh = new THREE.InstancedMesh(bGeo, bMat, BMAX);
    const bInfo = [];   // { x, z, w, h, d, k(움직이는 비율) }
    scene.add(bMesh);
    const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
    function layoutBuildings(kind) {
        bInfo.length = 0;
        const add = (x, z, w, h, d, k = 1) => bInfo.push({ x, z, w, h, d, k });
        if (kind === 'dense') {
            [-1, 1].forEach(s => { for (let z = 30; z > -LR_LOOP + 30;) { const w = 10 + Math.random() * 12, d = 10 + Math.random() * 10;
                add(s * (19 + w / 2 + Math.random() * 3), z - d / 2, w, 16 + Math.random() * 55, d); z -= d + 2 + Math.random() * 4;
                if (Math.random() < 0.6) add(s * (48 + Math.random() * 30), z, 14 + Math.random() * 14, 30 + Math.random() * 70, 14 + Math.random() * 10); } });
        } else if (kind === 'sparse') {
            [-1, 1].forEach(s => { for (let z = 20; z > -LR_LOOP + 30;) { const w = 14 + Math.random() * 20, d = 12 + Math.random() * 16;
                add(s * (26 + w / 2 + Math.random() * 25), z - d / 2, w, 5 + Math.random() * 9, d); z -= d + 18 + Math.random() * 30; } });
        } else if (kind === 'bridge') {   // 강 건너 먼 아파트 (천천히 지나감)
            [-1, 1].forEach(s => { for (let z = 40; z > -LR_LOOP + 30;) { const w = 12 + Math.random() * 8, d = 10 + Math.random() * 6;
                add(s * (110 + Math.random() * 90), z, w, 28 + Math.random() * 40, d, 0.25); z -= 14 + Math.random() * 14; } });
        }
        bInfo.length = Math.min(bInfo.length, BMAX);
        bMesh.count = bInfo.length;
        writeBuildings();
    }
    function writeBuildings() {
        for (let i = 0; i < bInfo.length; i++) {
            const b = bInfo[i];
            tmpM.compose(tmpV.set(b.x, b.k < 1 ? -9 : 0, b.z), tmpQ, tmpS.set(b.w, b.h, b.d));
            bMesh.setMatrixAt(i, tmpM);
        }
        bMesh.instanceMatrix.needsUpdate = true;
    }

    /* ---------- 눈송이 (점 묶음, 움직임은 그래픽 칩이) ---------- */
    const SN = LO ? Math.round(LR_SNOW_MAX / 3) : LR_SNOW_MAX;
    const snPos = new Float32Array(SN * 3), snR = new Float32Array(SN);
    for (let i = 0; i < SN; i++) { snPos[i * 3] = Math.random() * 80 - 40; snPos[i * 3 + 1] = Math.random() * 30; snPos[i * 3 + 2] = Math.random() * 130; snR[i] = Math.random(); }
    const snGeo = new THREE.BufferGeometry();
    snGeo.setAttribute('position', new THREE.BufferAttribute(snPos, 3)); snGeo.setAttribute('aR', new THREE.BufferAttribute(snR, 1));
    const snU = { uTime: { value: 0 }, uDist: { value: 0 }, uCam: { value: new THREE.Vector3() }, uOp: { value: 0.8 }, uSize: { value: 1 }, uFar: { value: 120 }, uWind: { value: 1.5 } };
    const snow = new THREE.Points(snGeo, new THREE.ShaderMaterial({
        uniforms: snU, transparent: true, depthWrite: false, fog: false,
        vertexShader: `uniform float uTime, uDist, uSize, uFar, uWind; uniform vec3 uCam; attribute float aR; varying float vA;
            void main(){
                vec3 p = position;
                p.y = mod(p.y - uTime * (1.6 + aR * 2.2), 30.0) - 4.0;
                p.z = mod(p.z + uDist, 130.0) - 118.0;
                p.x = mod(p.x + 40.0 + sin(uTime * 0.7 + aR * 20.0) * 1.3 + uTime * uWind, 80.0) - 40.0;
                vec4 mv = viewMatrix * vec4(uCam.x + p.x, p.y, uCam.z + p.z, 1.0);
                gl_Position = projectionMatrix * mv;
                float dz = -mv.z;
                gl_PointSize = clamp(uSize * (0.45 + aR * 0.8) * 170.0 / max(dz, 0.5), 1.0, 14.0);
                vA = (1.0 - smoothstep(uFar * 0.4, uFar, dz)) * smoothstep(0.3, 1.5, dz);
            }`,
        fragmentShader: `uniform float uOp; varying float vA;
            void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.15, d) * uOp * vA; if (a < 0.01) discard; gl_FragColor = vec4(0.97, 0.98, 1.0, a); }`
    }));
    snow.frustumCulled = false; scene.add(snow);

    /* ---------- 차들 (기존 09시 차 모델) ---------- */
    const cars = [];   // { mesh, lane, rel(다가오는 빠르기 비율), haz, width, length, hit }
    const CAR_MODELS = ['santafe', 'pony', 'sonata', 'grandeur', 'roadster'];
    const CAR_COLORS = [0x9aa0aa, 0xe8e8ea, 0x2a3346, 0x6b1e24, 0x3d4a3a, 0x1b1d22, 0xb8b2a6];
    let spawnT = 0;
    function spawnCar(z) {
        const st = LR_STAGES[S.stage], kind = st.traffic;
        if (kind === 'none') return;
        const maxLanes = kind === 'busy' ? 2 : kind === 'stalled' ? 2 : 1;
        const blocked = new Set();
        const occupiedBand = new Set();
        for (let i = 0; i < cars.length; i++) {
            const dz = Math.abs(cars[i].mesh.position.z - z);
            if (dz < 34) blocked.add(cars[i].lane);
            if (dz < 48) occupiedBand.add(cars[i].lane);
        }
        if (occupiedBand.size >= maxLanes) return;
        const free = [0, 1, 2, 3].filter(l => !blocked.has(l));
        if (!free.length) return;
        const lane = free[Math.floor(Math.random() * free.length)];
        const c = lrCar(CAR_MODELS[Math.floor(Math.random() * 5)], CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
        c.mesh.position.set(LR_LANES[lane], 0, z);
        const car = { mesh: c.mesh, lane, rel: kind === 'busy' ? 0.4 + Math.random() * 0.15 : 1, haz: null, width: c.width, length: c.length, hit: false };
        if (kind === 'stalled' || kind === 'few') {   // 멈춘 차: 비상등 깜빡
            car.haz = [glowSprite(0xff9a1f, 2.2), glowSprite(0xff9a1f, 2.2)];
            car.haz[0].position.set(-0.85, 0.85, c.length / 2 + 0.05); car.haz[1].position.set(0.85, 0.85, c.length / 2 + 0.05);
            car.haz.forEach(h => c.mesh.add(h));
            c.mesh.rotation.y = (Math.random() - 0.5) * 0.35;   // 비스듬히 버려진 차
        }
        scene.add(c.mesh); cars.push(car);
    }
    function clearCars() { cars.forEach(c => removeCar(c.mesh)); cars.length = 0; }
    function removeCarAt(idx) {
        if (idx < 0 || idx >= cars.length) return;
        removeCar(cars[idx].mesh);
        cars.splice(idx, 1);
    }

    /* ---------- 4구간: 눈보라 속 노란 창 하나 ---------- */
    const home = new THREE.Group();
    const hWin = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshBasicMaterial({ color: 0xffc46a, fog: false }));
    const hGlow = glowSprite(0xffb050, 34, { fog: false });
    const hGlow2 = glowSprite(0xffd9a0, 9, { fog: false });
    hWin.position.y = 5; hGlow.position.y = 5; hGlow2.position.y = 5;
    home.add(hGlow, hWin, hGlow2); scene.add(home);

    /* ---------- 정차 신호/안내 소품 (빨간불 · 편의점 · 갈림길 표지판) ---------- */
    const cueRed = new THREE.Group();
    const redBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 0.35), new THREE.MeshLambertMaterial({ color: 0x1b1f29 }));
    redBar.position.set(0, 6.4, -24);
    const redBox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 0.5), new THREE.MeshLambertMaterial({ color: 0x12151c }));
    redBox.position.set(0, 6.1, -23.7);
    const redGlow = glowSprite(0xff3b3b, 6.5, { fog: false });
    redGlow.position.set(0, 6.1, -23.3);
    cueRed.add(redBar, redBox, redGlow);
    cueRed.visible = false; scene.add(cueRed);

    const cueStore = new THREE.Group();
    const storeBody = new THREE.Mesh(new THREE.BoxGeometry(6, 4.2, 8), new THREE.MeshBasicMaterial({ color: 0x3b3124, fog: false }));
    storeBody.position.set(17.5, 2.1, -26);
    const storeSign = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.1).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdca2, fog: false }));
    storeSign.position.set(14.45, 3.6, -26);
    const storeGlow = glowSprite(0xffcf88, 16, { fog: false });
    storeGlow.position.set(14.2, 2.4, -26);
    cueStore.add(storeBody, storeSign, storeGlow);
    cueStore.visible = false; scene.add(cueStore);

    const signCv = document.createElement('canvas'); signCv.width = 512; signCv.height = 160;
    const signTex = new THREE.CanvasTexture(signCv);
    function drawSign(hasParents) {
        const g = signCv.getContext('2d');
        g.fillStyle = '#0d5132'; g.fillRect(0, 0, 512, 160);
        g.strokeStyle = '#e5f5ec'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 144);
        g.font = '700 32px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#ffffff'; g.fillText('⬅ 대피소', 96, 80);
        g.fillStyle = '#ffffff'; g.fillText('⬆ 그의 집', 256, 80);
        g.fillStyle = hasParents ? '#ffffff' : 'rgba(255,255,255,0.28)'; g.fillText('➡ 본가', 416, 80);
        signTex.needsUpdate = true;
    }
    drawSign(false);
    const cueSign = new THREE.Group();
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 0.35), new THREE.MeshLambertMaterial({ color: 0x3b4252 }));
    signBar.position.set(0, 6.8, -28);
    const signPlate = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 3.6), new THREE.MeshBasicMaterial({ map: signTex, fog: false }));
    signPlate.position.set(0, 6.6, -27.7);
    cueSign.add(signBar, signPlate);
    cueSign.visible = false; scene.add(cueSign);

    function setStopCue(kind, cueOpts) {
        cueRed.visible = kind === 'redlight';
        cueStore.visible = kind === 'store';
        cueSign.visible = kind === 'sign';
        if (kind === 'sign') drawSign(!!(cueOpts && cueOpts.hasParents));
    }
    function setStopSpawn(v) { S.stopSpawn = !!v; }
    function setRoute(r) {
        S.route = r || 'home';
        if (S.stage === 4) {
            home.visible = S.route !== 'shelter';
            home.position.set(S.route === 'parents' ? 6 : -4, 0, -150);
        }
    }

    /* ---------- 구간 바꾸기 ---------- */
    function setStage(n) {
        S.stage = n; const st = LR_STAGES[n];
        scene.background = new THREE.Color(st.skyBot);
        skyU.uTop.value.setHex(st.skyTop); skyU.uBot.value.setHex(st.skyBot); skyU.uFog.value.setHex(st.fog);
        fogU.color.setHex(st.fog); fogU.near = st.near; fogU.far = st.far;
        stormU.uAmt.value = st.storm; stormU.uH.value = st.stormH; stormU.uFog.value.setHex(st.fog); storm.visible = st.storm > 0;
        amb.intensity = st.amb; moon.intensity = n === 4 ? 0.2 : 0.55;
        if (!roadTex[n]) roadTex[n] = roadTexture(st.cover);
        roadMat.map = roadTex[n]; roadMat.needsUpdate = true;
        const bridge = st.city === 'bridge';
        banks.visible = !bridge; ground.visible = !bridge; river.visible = bridge; postMesh.visible = rails.visible = bridge;
        bU.uLit.value = st.lit; bU.uCover.value = st.cover; S.litT = 0;
        bU.uWall.value.setHex(n === 1 ? 0x353a4e : 0x272c3c);
        layoutBuildings(st.city);
        LR_SNOW_U.value = 0.35 + st.cover * 0.6;
        snGeo.setDrawRange(0, Math.round(SN * st.snow));
        snU.uOp.value = n === 4 ? 0.95 : 0.8; snU.uFar.value = n === 4 ? 60 : 120; snU.uSize.value = n === 4 ? 1.25 : 1; snU.uWind.value = 1 + st.snow * 3;
        lampPts.visible = lampPole.visible = pool.visible = n !== 4;
        home.visible = n === 4 && S.route !== 'shelter';
        home.position.set(S.route === 'parents' ? 6 : -4, 0, -150);
        clearCars();
        spawnT = st.traffic === 'busy' ? 1.15 : st.traffic === 'stalled' ? 1.8 : 3.4;
        if (st.traffic !== 'none') {
            const stepZ = st.traffic === 'busy' ? 52 : st.traffic === 'stalled' ? 70 : 120;
            for (let z = -60; z > -260; z -= stepZ) spawnCar(z);
        }
        // 난간·가로등 자리 처음 배치
        for (let i = 0; i < POSTS; i++) postZ[i] = 40 - (i >> 1) * 4;
        for (let i = 0; i < LAMPS; i++) lampZ[i] = 40 - (i >> 1) * 36 - (i & 1) * 18;
    }

    function update(dt, speed, playerX, camera) {
        const st = LR_STAGES[S.stage];
        S.t += dt; S.dist += speed * dt;
        stormU.uTime.value = S.t;
        snU.uTime.value = S.t; snU.uDist.value = S.dist; snU.uCam.value.copy(camera.position);
        sky.position.copy(camera.position); sky.position.y = 0;
        // 도로 그림 밀기
        if (roadMat.map) roadMat.map.offset.y = (S.dist / 40) % 1;
        // 건물
        for (let i = 0; i < bInfo.length; i++) { const b = bInfo[i]; b.z += speed * dt * b.k; if (b.z > 60) b.z -= LR_LOOP; }
        if (bInfo.length) writeBuildings();
        // 3구간: 강 건너 불이 하나씩 꺼짐 (시안은 45초 반복, 이야기 모드는 꺼진 채 유지)
        if (st.city === 'bridge') {
            S.litT = S.storyMode ? Math.min(48, S.litT + dt) : (S.litT + dt) % 45;
            bU.uLit.value = Math.max(0.04, 0.8 - S.litT / 45 * 0.8);
        }
        // 난간·가로등
        if (postMesh.visible) {
            for (let i = 0; i < POSTS; i++) { postZ[i] += speed * dt; if (postZ[i] > 40) postZ[i] -= LR_LOOP;
                tmpM.makeTranslation((i & 1 ? 12.9 : -12.9), 0.55, postZ[i]); postMesh.setMatrixAt(i, tmpM); }
            postMesh.instanceMatrix.needsUpdate = true;
        }
        if (lampPts.visible) {
            for (let i = 0; i < LAMPS; i++) { lampZ[i] += speed * dt; if (lampZ[i] > 40) lampZ[i] -= LR_LOOP;
                const x = i & 1 ? 12.6 : -12.6;
                tmpM.makeTranslation(x, 4, lampZ[i]); lampPole.setMatrixAt(i, tmpM);
                tmpM.makeTranslation(x * 0.82, 0.04, lampZ[i]); pool.setMatrixAt(i, tmpM);
                lampPos[i * 3] = x * 0.92; lampPos[i * 3 + 1] = 8.1; lampPos[i * 3 + 2] = lampZ[i]; }
            lampPole.instanceMatrix.needsUpdate = true; pool.instanceMatrix.needsUpdate = true; lampGeo.attributes.position.needsUpdate = true;
        }
        // 차
        const blink = Math.floor(S.t * 2) % 2 === 0;
        for (let i = cars.length - 1; i >= 0; i--) {
            const c = cars[i]; c.mesh.position.z += speed * c.rel * dt;
            if (c.haz) c.haz.forEach(h => { h.visible = blink; });
            if (c.mesh.position.z > 30) { removeCar(c.mesh); cars.splice(i, 1); }
        }
        if (st.traffic !== 'none' && speed > 5 && !S.stopSpawn) {
            spawnT -= dt;
            if (spawnT <= 0) { spawnCar(-280); spawnT = st.traffic === 'busy' ? 1.15 : st.traffic === 'stalled' ? 1.8 : 3.4; }
        }
        // 4구간: 노란 창이 아주 천천히 다가옴 (주행 중일 때만)
        if (home.visible && speed > 0) { home.position.z = Math.min(-32, home.position.z + dt * 2.9); }
    }

    setStage(1);
    return { setStage, update, S, get stage() { return S.stage; }, cars, clearCars, removeCarAt, setStopSpawn, setRoute, setStopCue };
}
