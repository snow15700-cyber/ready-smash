/* 10d-ending.js — ✈️ 비행기 모드 엔딩 (12/28 사용자 확정, docs/dev/commute/rework.md 3-5 · 3-9장)
   · 여행길 도착 → '비행기 타기' → 김부장 31번째 전화(밀어서 비행기 모드) → 이륙 약 9초 → 월요일 잠금화면
   · 창밖은 따로 만든 작은 3D 장면(활주로·공항·마을·구름 위). 창 구멍 자리에만 그려서 가벼움. 달리는 화면·기록·코인과는 상관없음
   · 14A = 왼쪽 창가. 비행기는 -z로 달리고 카메라는 왼쪽(-x)에서 조금 뒤를 봄 → 풍경은 왼쪽으로 흘러감 */
const Ending = (function () {
    const $ = id => document.getElementById(id), box = $('flight'), CZ = -175;
    let W3 = null, on = false, stage = 'call', t = 0, idle = 0, done = null, snd = null, leaving = false;
    const api = { justBack: false, play, tick, prep, get on() { return on; } };

    /* ---------- 창밖 풍경 만들기 (한 번만) ---------- */
    let seed = 7;
    const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let q = Math.imul(seed ^ seed >>> 15, 1 | seed); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
    const R = (a, b) => a + rnd() * (b - a);
    const HOR = [0.745, 0.880, 0.955], SUN = new THREE.Vector3(0.42, 0.70, 0.58).normalize();
    const AP = -118;   // 터미널 가운데 (풍경 기준 z)

    function build() {
        const K = HiKit; K.prep();
        const { Pile, M4, lump, propsMat, skyMesh, TONE, f, v3, mix, clamp, U } = K;
        const S = v3(SUN.toArray()), SUNC = v3([2.35, 2.12, 1.72]), SKYC = v3([0.52, 0.67, 0.86]), H3 = v3(HOR);
        const uAlt = { value: 0 }, land = new THREE.Scene(), above = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 2 / 3, 0.2, 1200);
        land.fog = new THREE.Fog(new THREE.Color(...HOR), 70, 224);

        /* 하늘 + 먼 산줄기 두 겹 */
        const SKY = hills => `c = mix(${H3}, vec3(0.215, 0.520, 0.860), 1.0 - exp(-y * 2.9));
  vec2 q = d.xz / (y + 0.16) * 0.085 + vec2(uT * 0.0012, 0.0); float a = texture2D(uN, q).r * 0.62 + texture2D(uN, q * 2.7 + 0.3).g * 0.38, lit = texture2D(uN, q + vec2(0.012, -0.010)).r * 0.62 + texture2D(uN, q * 2.7 + 0.33).g * 0.38;
  float cl = smoothstep(0.50, 0.74, a) * smoothstep(0.04, 0.26, y); c = mix(c, mix(vec3(0.82, 0.89, 0.96), vec3(1.0), clamp(0.6 + (a - lit) * 5.0, 0.0, 1.0)), cl * ${hills ? '0.85' : '0.40'});
  ${hills ? `float az = atan(d.z, d.x), h1 = 0.050 + 0.085 * texture2D(uN, vec2(az * 0.32, 0.31)).r + 0.016 * texture2D(uN, vec2(az * 1.9, 0.7)).g, h2 = 0.014 + 0.062 * texture2D(uN, vec2(az * 0.55 + 0.4, 0.62)).r + 0.012 * texture2D(uN, vec2(az * 2.6, 0.2)).g;
  float w = fwidth(d.y) + 0.0004; vec3 m1 = mix(${H3}, vec3(0.42, 0.62, 0.74), smoothstep(0.0, 0.11, d.y) * 0.75 + 0.15), m2 = mix(${H3}, vec3(0.30, 0.54, 0.50), smoothstep(-0.01, 0.07, d.y) * 0.75 + 0.15);
  c = mix(c, m1, smoothstep(w, -w, d.y - h1)); c = mix(c, m2, smoothstep(w, -w, d.y - h2)); c = mix(c, ${H3}, smoothstep(0.004, -0.030, d.y));` : ''}`;
        const sky1 = skyMesh(SKY(true)), sky2 = skyMesh(SKY(false));
        [sky1, sky2].forEach(m => { m.material.extensions = { derivatives: true }; });

        /* 땅: 활주로 · 유도로 · 주기장 · 잔디 · 밭 (판 한 장) */
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.ShaderMaterial({ uniforms: Object.assign({}, U), extensions: { derivatives: true },
            vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `varying vec3 vW; uniform sampler2D uN, uB; uniform float uS;
${TONE}
float band(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) * smoothstep(b + w, b - w, x); }
void main() {
  vec2 p = vec2(-vW.x, vW.z - uS); float dist = length(cameraPosition - vW), px = fwidth(p.x) * 0.7 + 0.01, pz = fwidth(p.y) * 0.7 + 0.01, far = smoothstep(25.0, 110.0, dist);
  vec4 nA = texture2D(uN, p / 90.0), nB = texture2D(uN, p / 22.5), nC = texture2D(uN, p / 6.25); float g1 = mix(texture2D(uN, p / 1.5).b, 0.5, far);
  // 잔디 (깎은 줄무늬) → 멀리는 밭 조각
  vec2 b = texture2D(uB, p / 2.6).rg; float br = mix(b.r, 0.45, far);
  vec3 gr = mix(vec3(0.105, 0.235, 0.030), vec3(0.195, 0.330, 0.050), clamp(nA.r * 0.8 + nB.g * 0.4 - 0.1, 0.0, 1.0));
  gr *= (0.30 + 1.55 * br) * (0.90 + 0.12 * smoothstep(-0.1, 0.1, sin(p.x * 0.75)));
  vec2 cell = floor(vec2(p.x / 34.0, (p.y + p.x * 0.12) / 46.0)); float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453); vec2 fc = fract(vec2(p.x / 34.0, (p.y + p.x * 0.12) / 46.0));
  vec3 fld = h < 0.35 ? vec3(0.230, 0.360, 0.060) : h < 0.6 ? vec3(0.420, 0.390, 0.110) : h < 0.8 ? vec3(0.110, 0.250, 0.055) : vec3(0.330, 0.240, 0.120);
  fld *= (0.75 + 0.5 * nB.g) * (0.94 + 0.06 * sin(p.x * 3.0) * (1.0 - far)); fld = mix(vec3(0.42, 0.37, 0.24), fld, smoothstep(0.0, 0.03, min(min(fc.x, 1.0 - fc.x), min(fc.y, 1.0 - fc.y))));
  float out1 = max(smoothstep(-226.0, -230.0, p.y), smoothstep(118.0, 122.0, p.x)) ; vec3 a = mix(gr, fld, out1 * smoothstep(62.0, 66.0, p.x));
  // 활주로
  vec3 tar = vec3(0.105, 0.110, 0.122) * (0.78 + 0.28 * nB.r + 0.20 * nA.a) * (0.74 + 0.52 * g1);
  float rub = band(p.x, 2.5, 8.5, 2.0) * (0.55 + 0.45 * texture2D(uN, vec2(p.x / 3.0, p.y / 140.0)).g); vec3 rw = tar * (1.0 - 0.42 * rub);
  float wear = 0.82 + 0.18 * smoothstep(0.3, 0.55, g1 * 0.6 + nC.g * 0.5);
  float ln = band(p.x, 21.2, 22.1, px) + band(p.x, -0.45, 0.45, px) * step(0.45, fract(p.y / 50.0));
  float zb = mod(p.y, 150.0); ln += band(p.x, 9.5, 12.2, px) * band(zb, 40.0, 84.0, pz) + (band(p.x, 14.0, 15.6, px) + band(p.x, 16.4, 18.0, px)) * band(zb, 100.0, 122.0, pz);
  rw = mix(rw, vec3(0.86, 0.86, 0.82) * wear, min(ln, 1.0));
  a = mix(a, rw, smoothstep(26.0 + px, 26.0 - px, p.x + (nC.g - 0.5) * 0.25));
  // 유도로 두 줄로 이어짐 + 활주로와 잇는 길
  float link = band(abs(p.y + 150.0), -1.0, 8.0, 0.2) * band(p.x, 25.0, 50.0, 0.1), tx = max(band(p.x, 44.0, 60.0, px), link); vec3 tw = vec3(0.190, 0.192, 0.190) * (0.80 + 0.30 * nB.r) * (0.80 + 0.40 * g1);
  float yl = max(band(p.x, 51.75, 52.25, px), band(abs(p.y + 150.0), -1.0, 0.25, pz) * step(p.x, 52.0)); tw = mix(tw, vec3(0.86, 0.56, 0.04), yl * 0.95 * step(p.y, 400.0));
  a = mix(a, tw, tx * step(26.0, p.x));
  // 주기장 (네모 콘크리트 판)
  float ap = band(p.x, 68.0, 122.0, px) * band(p.y, ${f(AP - 96)}, ${f(AP + 96)}, pz); vec2 sl = abs(fract(p / 7.5) - 0.5) * 7.5;
  vec3 cc = vec3(0.400, 0.395, 0.375) * (0.84 + 0.22 * nB.r) * (0.88 + 0.24 * g1) * (1.0 - 0.22 * smoothstep(3.75 - px * 2.0 - 0.06, 3.75, max(sl.x, sl.y)) * (1.0 - far));
  a = mix(a, cc, ap);
  // 마을로 가는 길
  float rd = band(p.x, 96.0, 103.0, px) * step(p.y, -228.0); a = mix(a, mix(vec3(0.17), vec3(0.8), band(p.x, 99.3, 99.7, px) * step(0.5, fract(p.y / 8.0))), rd);
  vec3 V = normalize(cameraPosition - vW); float sp = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), ${S}), 0.0), 8.0) * 0.05;
  vec3 c = tone(a * (${SUNC} * ${f(SUN.y)} + ${SKYC}) + sp);
  gl_FragColor = vec4(mix(c, ${H3}, 0.78 * smoothstep(70.0, 224.0, dist) + 0.22 * smoothstep(224.0, 620.0, dist)), 1.0);
}` }));
        ground.rotation.x = -Math.PI / 2; ground.position.z = CZ; ground.frustumCulled = false;

        /* 물건: 터미널 · 관제탑 · 서 있는 비행기 · 유도등 · 나무 · 마을 */
        const pile = Pile(), B = (w, h, d) => new THREE.BoxGeometry(w, h, d), WHITE = [0.80, 0.81, 0.80], GLASS = [0.045, 0.115, 0.180], NAVY = [0.020, 0.060, 0.300], STEEL = [0.36, 0.38, 0.40];
        const low = (c, y0, h) => v => c.map(k => k * (0.62 + 0.38 * clamp((v.y - y0) / h)));
        const add = (g, m, z, c, k = 0) => pile.add(g, m, z, c, k);
        // 터미널
        add(B(20, 9, 104), M4(-133, 4.5, 0), AP, low(WHITE, 0, 5)); add(B(0.6, 5.2, 98), M4(-122.8, 4.6, 0), AP, GLASS); add(B(26, 0.9, 110), M4(-131, 9.6, 0), AP, [0.62, 0.64, 0.66]);
        for (let i = -12; i <= 12; i++) add(B(0.5, 5.4, 0.35), M4(-122.4, 4.6, i * 4), AP, WHITE);
        [-30, 0, 30].forEach(z => { add(B(14, 2.6, 2.8), M4(-116, 5, z), AP, low([0.70, 0.71, 0.72], 3.5, 2)); add(B(14.1, 0.9, 2.9), M4(-116, 5.3, z), AP, GLASS); add(new THREE.CylinderGeometry(0.5, 0.6, 4, 8), M4(-110.5, 2, z), AP, STEEL); });
        // 관제탑
        const cy = (a, b, h, x, y, z, c, n = 12) => add(new THREE.CylinderGeometry(a, b, h, n), M4(x, y, 0), z, c);
        cy(2.2, 3.0, 24, -140, 12, AP + 62, low(WHITE, 0, 10)); cy(5.2, 3.6, 2, -140, 24.6, AP + 62, WHITE); cy(5.4, 4.6, 3.2, -140, 27.2, AP + 62, GLASS); cy(4.2, 5.8, 1, -140, 29.3, AP + 62, WHITE); cy(0.12, 0.2, 5, -140, 32, AP + 62, [0.75, 0.10, 0.06], 5);
        // 서 있는 비행기 (기수가 터미널 쪽)
        const jet = (z, tail) => {
            const Y = 3.4, X = -96, tube = (a, b, h, x, c, y = Y, n = 16) => pile.add(new THREE.CylinderGeometry(a, b, h, n), M4(x, y, 0, 0, 0, Math.PI / 2), z, c), body = v => v.y < Y - 0.9 ? [0.42, 0.45, 0.50] : WHITE;
            tube(1.75, 1.75, 18, X, body); tube(1.75, 0.35, 6, X + 12, body, Y + 0.3); add(new THREE.SphereGeometry(1.75, 14, 10), M4(X - 9, Y, 0, 0, 0, 0, 1.7, 0.98, 1), z, body);
            pile.add(B(17, 0.42, 0.06), M4(X, Y + 0.45, 1.74), z, GLASS); pile.add(B(17, 0.42, 0.06), M4(X, Y + 0.45, -1.74), z, GLASS);
            [-1, 1].forEach(s => { pile.add(B(3.4, 0.3, 11), M4(X + 2.6, Y - 0.9, s * 6.6, 0, s * 0.42, 0), z, [0.62, 0.64, 0.67]); pile.add(new THREE.CylinderGeometry(0.85, 0.7, 3, 12), M4(X - 0.4, Y - 1.9, s * 4.6, 0, 0, Math.PI / 2), z, tail); pile.add(B(1.8, 0.22, 4.4), M4(X + 13.2, Y + 0.7, s * 2.4, 0, s * 0.4, 0), z, [0.62, 0.64, 0.67]); });
            const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(4.6, 0); sh.lineTo(6.2, 5.2); sh.lineTo(3.9, 5.2); sh.lineTo(0, 0); pile.add(new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false }), M4(X + 8.6, Y + 1.2, -0.17), z, tail);
            [[-7, 0], [2, 1.6], [2, -1.6]].forEach(([x, dz]) => pile.add(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 10), M4(X + x, 0.5, dz, Math.PI / 2), z, [0.03, 0.03, 0.03]));
        };
        jet(AP + 30, NAVY); jet(AP, [0.72, 0.09, 0.05]); jet(AP - 30, [0.03, 0.30, 0.16]);
        // 유도등 · 바람 자루 · 번호판
        for (let z = -398; z < 50; z += 14) { add(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 6), M4(-27, 0.2, 0), z, STEEL); add(new THREE.SphereGeometry(0.24, 8, 6), M4(-27, 0.5, 0), z, [1.0, 0.92, 0.62], 3); if (z % 28) add(new THREE.SphereGeometry(0.16, 6, 5), M4(-43, 0.3, 0), z, [0.16, 0.42, 1.0], 3); }
        [[-36, -138], [-36, -300], [-36, 0]].forEach(([x, z]) => { add(B(0.4, 1.5, 4), M4(x, 1.0, 0), z, [0.02, 0.02, 0.02]); add(B(0.42, 1.0, 1.5), M4(x + 0.02, 1.0, 0.9), z, [0.95, 0.62, 0.02], 0); });
        add(new THREE.CylinderGeometry(0.1, 0.14, 6, 6), M4(-34, 3, 0), -105, STEEL); [0, 1, 2, 3].forEach(i => add(new THREE.CylinderGeometry(0.52 - i * 0.07, 0.59 - i * 0.07, 0.8, 10), M4(-34, 5.7 - i * 0.07, 0.6 + i * 0.8, -Math.PI / 2 + 0.1), -105, i % 2 ? WHITE : [0.95, 0.22, 0.02], 2));
        // 나무
        const near = [1, 2, 3].map(k => lump(1, 0.13, k * 1.7)), LEAF = [[0.045, 0.160, 0.028], [0.075, 0.225, 0.034], [0.130, 0.290, 0.040]];
        const tree = (x, z, s) => {
            const base = LEAF[Math.floor(rnd() * 3)].map(c => c * R(0.85, 1.15)), yaw = R(0, 6.28);
            pile.add(new THREE.CylinderGeometry(0.24 * s, 0.44 * s, 3.2 * s, 5, 1, true), M4(x, 1.6 * s, 0), z, [0.14, 0.075, 0.036]);
            if (rnd() < 0.45) { for (let i = 0; i < 4; i++) { const r = (2.6 - i * 0.55) * s, h = 2.5 * s, y = (2 + i * 1.35) * s; pile.add(new THREE.ConeGeometry(r, h, 10, 1, true), M4(x, y + h / 2, 0, 0, yaw + i, 0), z, v => base.map(c => c * (0.40 + 0.75 * clamp(Math.hypot(v.x - x, v.z) / r))), 1); } return; }
            for (let i = 0; i < 4; i++) { const a = yaw + i * 2.1, r = (i ? 1.45 : 1.85) * s, d = i ? 1.1 * s : 0; pile.add(near[i % 3], M4(x + Math.cos(a) * d, (4.6 + (i ? 0 : 0.7)) * s, Math.sin(a) * d, 0, a, 0, r, r * 0.88, r), z, v => base.map(c => c * (0.40 + 0.75 * clamp((v.y - 2.6 * s) / (4 * s)))), 1); }
        };
        for (let i = 0; i < 250; i++) {
            const z = R(-400, 50), town = z < -226, x = town ? R(66, 210) : R(154, 230); if (town && (Math.abs(x - 99.500) < 9 || (x < 150 && rnd() < 0.55))) continue;
            tree(-x, z, R(0.9, 1.7));
        }
        for (let i = 0; i < 26; i++) tree(-R(64, 67), R(-226, -400), R(0.7, 1.1));   // 울타리 나무
        // 마을 집
        const ROOF = [[0.62, 0.13, 0.05], [0.10, 0.24, 0.44], [0.50, 0.22, 0.08], [0.13, 0.30, 0.20]];
        for (let i = 0; i < 46; i++) {
            const z = -236 - Math.floor(i / 2) * 7.2 + R(-1, 1), sd = i % 2 ? 1 : -1, x = -(99.500 + sd * (10 + (i % 6 > 3 ? 12 : 0) + R(0, 2))), w = R(5.5, 7), d = R(5, 6), h = R(3, 4.6), wall = [[0.80, 0.76, 0.66], [0.76, 0.66, 0.54], [0.74, 0.78, 0.80]][i % 3], g = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1);
            add(B(w, h, d), M4(x, h / 2, 0), z, low(wall, 0, 2)); pile.add(g, M4(x, h + 1.1, 0, 0, 0, 0, 1, 1, 1).multiply(M4(0, 0, 0, 0, 0, 0, w * 0.78, 2.2, d * 0.78)).multiply(M4(0, 0, 0, 0, Math.PI / 4, 0)), z, ROOF[i % 4]); add(B(0.1, 1.1, 1.2), M4(x + w / 2 + 0.03, h * 0.55, 0), z, GLASS);
        }
        const props = pile.build(propsMat({ S, SUNC, SKYC }));
        // 터미널 지붕 글자
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const g2 = cv.getContext('2d'); g2.fillStyle = '#1b3f8f'; g2.font = "800 168px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif"; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('김포', 256, 100);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(17, 6.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true })); sign.rotation.y = Math.PI / 2; sign.position.set(-120, 13.1, 0);

        /* 구름 뭉치: 카메라를 보는 부드러운 판 여러 장을 한 번에 (먼 것부터 순서대로) */
        const PUFF = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
            for (let i = 0; i < 70; i++) { const a = R(0, 6.28), q = Math.sqrt(rnd()), x = 128 + Math.cos(a) * q * 78, y = 142 + Math.sin(a) * q * 40 - (1 - q) * 14, r = R(16, 42) * (1.1 - q * 0.45), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.55, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
            return new THREE.CanvasTexture(c); })();
        const uC = { value: 0 }, uCamY = { value: 0 };
        function clouds(list) {
            list.sort((a, b) => a.x - b.x);
            const c = [], q = [], e = [], ix = [];
            list.forEach((o, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { c.push(o.x, o.y, o.z); q.push(a, b); e.push(o.s, o.k, o.o); }); const n = i * 4; ix.push(n, n + 1, n + 2, n, n + 2, n + 3); });
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(e, 3)); g.setIndex(ix);
            const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC, uP: { value: PUFF } },
                vertexShader: `attribute vec2 aQ; attribute vec3 aS; varying vec2 vQ; varying float vO, vD; uniform float uC;
void main() { vec3 p = position; p.z = mod(p.z + uC + 400.0, 450.0) - 400.0; vec4 v = viewMatrix * vec4(p, 1.0); v.xy += aQ * vec2(aS.x, aS.x * 0.80); vQ = vec2(aQ.x * aS.y, aQ.y) * 0.5 + 0.5; vD = -v.z; vO = aS.z * smoothstep(1.0, 9.0, vD) * smoothstep(${f(CZ - 224)}, ${f(CZ - 190)}, p.z) * smoothstep(${f(CZ + 224)}, ${f(CZ + 190)}, p.z); gl_Position = projectionMatrix * v; }`,
                fragmentShader: `varying vec2 vQ; varying float vO, vD; uniform sampler2D uP;
void main() { float a = texture2D(uP, vQ).a, u = texture2D(uP, vQ + vec2(0.03, 0.07)).a; vec3 c = mix(vec3(0.70, 0.80, 0.92), vec3(1.0, 0.995, 0.98), clamp(smoothstep(0.16, 0.66, vQ.y) + (a - u) * 0.6, 0.0, 1.0)); c = mix(c, ${H3}, smoothstep(60.0, 330.0, vD) * 0.75); gl_FragColor = vec4(c, a * vO); }` }));
            m.frustumCulled = false; m.renderOrder = 6; return m;
        }
        // 올라가며 뚫고 지나가는 구름 (높이 34~70)
        const climb = clouds(Array.from({ length: 70 }, () => ({ x: -R(7, 90), y: R(36, 74), z: R(-400, 50), s: R(7, 17), k: rnd() < 0.5 ? 1 : -1, o: R(0.55, 0.95) })));
        // 구름 위: 솜 바다 (바닥 판 + 뭉치)
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShaderMaterial({ uniforms: { uN: U.uN, uC },
            vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `varying vec3 vW; uniform sampler2D uN; uniform float uC;
void main() { vec2 p = vec2(vW.x, vW.z - uC); float a = texture2D(uN, p / 95.0).r * 0.6 + texture2D(uN, p / 34.0).g * 0.4, b = texture2D(uN, (p + vec2(3.0, 4.0)) / 95.0).r * 0.6 + texture2D(uN, (p + vec2(3.0, 4.0)) / 34.0).g * 0.4;
  vec3 c = mix(vec3(0.80, 0.88, 0.96), vec3(1.0, 0.995, 0.98), clamp(0.45 + 0.22 + (a - b) * 2.2 + (a - 0.5) * 0.7, 0.0, 1.0)); gl_FragColor = vec4(mix(c, ${H3}, smoothstep(60.0, 330.0, length(cameraPosition - vW)) * 0.85), 1.0); }` }));
        sea.rotation.x = -Math.PI / 2; sea.position.set(0, -13, CZ);
        const puffs = Array.from({ length: 460 }, () => { const d = Math.pow(rnd(), 0.8) * 320 + 14, s = R(5, 11) * (1 + d / 150); return { x: -d, y: -13 + s * R(-0.05, 0.28), z: R(-400, 50), s, k: rnd() < 0.5 ? 1 : -1, o: R(0.75, 1) }; });
        for (let i = 0; i < 16; i++) { const d = R(70, 300), z = -400 + i * 28 + R(-8, 8), h = R(9, 22) * (0.6 + d / 260); for (let j = 0; j < 11; j++) { const q = j / 10; puffs.push({ x: -d + R(-6, 6) + j * 0.3, y: -11 + h * q * R(0.6, 1), z: z + R(-1, 1) * (20 - 12 * q), s: R(8, 15) * (1.25 - q * 0.45), k: rnd() < 0.5 ? 1 : -1, o: 1 }); } }   // 솟아오른 뭉게구름
        const deck = clouds(puffs);

        /* 날개: 단면을 이어 붙인 진짜 날개 모양 + 위로 꺾인 끝(남색, 09) */
        const wing = (() => {
            const sec = [], N = 18, prof = [];
            for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = 0.5 + 0.5 * Math.cos(a), th = 0.6 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c) * 2; prof.push([c, Math.sin(a) >= 0 ? th : -th * 0.55]); }   // c 0 = 앞
            for (let i = 0; i <= 14; i++) { const u = i / 14; sec.push({ x: -0.6 - 15.4 * u, y: -3.45 + 1.55 * u + 0.35 * u * u, z: 2.5 + 5.0 * u, c: 5.0 - 3.2 * u, th: 0.30 - 0.10 * u, a: 0.09 + 0.05 * u, s: u * 0.86, v: 0 }); }
            const L = sec[sec.length - 1]; let x = L.x, y = L.y, z = L.z, c = L.c;
            for (let i = 1; i <= 9; i++) { const a = 0.14 + Math.min(1, i / 5) * 1.24, d = i <= 5 ? 0.24 : 0.52; x -= Math.cos(a) * d; y += Math.sin(a) * d; z += 0.17 * (d / 0.24) * 0.9; c = Math.max(0.95, c - 0.10 * (d / 0.24) * 0.62); sec.push({ x, y, z, c, th: 0.10, a, s: 0.86 + 0.14 * i / 9, v: 1 }); }
            const p = [], q = [], ix = [], M = N + 1;
            sec.forEach(o => prof.forEach(([cc, h]) => { const n = h * o.c * o.th * 1.5; p.push(o.x + Math.sin(o.a) * n, o.y + Math.cos(o.a) * n, o.z + cc * o.c); q.push(o.s, cc, h >= 0 ? 1 : 0); }));
            for (let i = 0; i < sec.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * M + j, b = a + M; ix.push(a, b, a + 1, b, b + 1, a + 1); }
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.computeVertexNormals();
            const lc = document.createElement('canvas'); lc.width = lc.height = 128; const lg = lc.getContext('2d'); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 128); lg.fillStyle = '#fff'; lg.font = "800 92px 'Pretendard Variable', Pretendard, sans-serif"; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText('09', 64, 68);
            const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, extensions: { derivatives: true }, uniforms: { uN: U.uN, uL: { value: new THREE.CanvasTexture(lc) }, uAlt },
                vertexShader: 'attribute vec3 aW; varying vec3 vW, vN, vP; void main() { vW = aW; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
                fragmentShader: `varying vec3 vW, vN, vP; uniform sampler2D uN, uL; uniform float uAlt;
${TONE}
float line(float x, float at, float w) { float a = fwidth(x) * 0.8; return smoothstep(w + a, w, abs(x - at)); }
void main() {
  vec3 V = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
  float s = vW.x, c = vW.y, tip = smoothstep(0.885, 0.889, s), up = step(0.5, vW.z);
  vec3 alb = vec3(0.330, 0.350, 0.385) * (0.94 + 0.12 * texture2D(uN, vec2(s * 3.0, c * 0.6)).r);
  alb = mix(alb, vec3(0.52, 0.55, 0.58), smoothstep(0.115, 0.105, c));                                   // 앞 가장자리 금속
  float cut = max(line(c, 0.11, 0.0035), max(line(c, 0.70, 0.006) * step(s, 0.80) * step(0.05, s), max(line(s, 0.52, 0.0012), line(s, 0.80, 0.0012)) * step(0.70, c)));
  cut = max(cut, line(c, 0.56, 0.0025) * step(0.10, s) * step(s, 0.52)); cut = max(cut, line(fract(s * 7.0), 0.5, 0.006) * step(0.56, c) * step(c, 0.70) * step(s, 0.52) * step(0.10, s));
  alb *= 1.0 - 0.62 * cut * (1.0 - tip); alb = mix(alb, vec3(0.25, 0.27, 0.30), step(0.70, c) * (1.0 - tip) * 0.35);
  alb = mix(alb, vec3(0.018, 0.060, 0.330), tip);
  vec2 lu = vec2((c - 0.16) / 0.66, (s - 0.915) / 0.068); if (lu.x > 0.0 && lu.x < 1.0 && lu.y > 0.0 && lu.y < 1.0) alb = mix(alb, vec3(0.92), texture2D(uL, vec2(1.0 - lu.x, lu.y)).r * tip);
  float d = max(dot(n, ${S}), 0.0), fr = 0.05 + 0.50 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0); vec3 r = reflect(-V, n);
  vec3 env = mix(mix(vec3(0.16, 0.24, 0.10), vec3(0.85, 0.92, 1.0), uAlt), mix(vec3(0.62, 0.80, 0.92), vec3(0.16, 0.42, 0.76), smoothstep(0.05, 0.7, r.y)), smoothstep(-0.12, 0.10, r.y));
  vec3 bounce = mix(vec3(0.20, 0.25, 0.16), vec3(0.95, 1.0, 1.06), uAlt);
  vec3 col = alb * (${SUNC} * d * 0.86 + mix(bounce, ${SKYC}, n.y * 0.5 + 0.5)) * (1.0 - fr * 0.6) + env * fr + vec3(1.0, 0.95, 0.85) * pow(max(dot(r, ${S}), 0.0), 60.0) * 0.55;
  gl_FragColor = vec4(tone(col), 1.0);
}` }));
            m.frustumCulled = false;
            const T = sec[13], lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b2a })); lamp.position.set(T.x - 0.75, T.y + 0.10, T.z + 0.42); m.add(lamp); m.userData.lamp = lamp;   // 왼쪽 날개 끝 = 빨간 불
            return m;
        })();
        land.add(ground, props, sign, sky1, climb); above.add(sea, sky2, deck);
        return { land, above, cam, wing, sign, ground, U, uC, uAlt };
    }
    function prep() {
        if (W3 || !window.HiKit) return;
        W3 = build();
        try { W3.land.add(W3.wing); renderer.compile(W3.land, W3.cam); renderer.compile(W3.above, W3.cam); } catch (e) {}
    }

    /* ---------- 움직임: t = 비행기 모드로 바꾼 뒤 초 ---------- */
    const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const roll = x => { const a = Math.max(0, x - 0.5); return a < 4.2 ? 4.6 * a * a : 81.1 + 38.6 * (a - 4.2); };   // 달린 거리
    const LIFT = 2.6;
    function draw() {
        const { land, above, cam, wing, sign, U, uC, uAlt } = W3, w = $('flWin').getBoundingClientRect(), c = canvas.getBoundingClientRect();
        const sky = t > 7.1, u = Math.max(0, t - LIFT), sc = sky ? above : land, s = roll(t), spd = Math.min(1, s / 60), gnd = stage === 'fly' && !u ? spd : 0;
        const alt = sky ? 0 : 2.7 * u * u * (1 - 0.06 * u), T = performance.now() / 1000, bank = 0.10 * sm(3.6, 5.6, t) * (1 - sm(9, 13, t)), pit = 0.13 * sm(LIFT - 0.2, LIFT + 1.4, t) * (1 - sm(8, 12, t));
        const shk = gnd * 0.035 + (sky ? 0 : u ? 0.008 : 0.004), jx = (Math.sin(T * 41) + Math.sin(T * 67)) * shk * 0.5, jy = (Math.sin(T * 53) + Math.sin(T * 31)) * shk * 0.5;
        if (wing.parent !== sc) sc.add(wing);
        U.uS.value = s; U.uT.value = T % 1000; uC.value = sky ? (t - 7) * 7 : s; uAlt.value = sky ? 1 : 0; sign.position.z = AP + s;
        const y = sky ? 0 : 4.6 + alt;
        // 비행기 몸(날개·카메라)을 같이 기울임. 카메라는 몸에 붙어 있어 지평선이 기울어짐
        const body = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pit, 0, bank)).setPosition(0, y, CZ), eye = new THREE.Vector3(jx * 0.3, jy * 0.5, 0).applyMatrix4(body), at = new THREE.Vector3(-8.6, -1.02, 4.5).applyMatrix4(body);
        wing.matrixAutoUpdate = false; wing.matrix.copy(body).multiply(new THREE.Matrix4().makeRotationZ(-0.035 * sm(LIFT - 0.6, LIFT + 1, t) + jy * 0.12)); wing.userData.lamp.visible = true;
        cam.position.copy(eye); cam.up.set(0, 1, 0).transformDirection(body); cam.lookAt(at); cam.aspect = w.width / w.height; cam.fov = 50; cam.updateProjectionMatrix();
        const x0 = w.left - c.left - 2, y0 = c.bottom - w.bottom - 2;
        renderer.setViewport(x0, y0, w.width + 4, w.height + 4); renderer.setScissor(x0, y0, w.width + 4, w.height + 4); renderer.setScissorTest(true);
        renderer.render(sc, cam);
        renderer.setScissorTest(false); renderer.setViewport(0, 0, container.clientWidth, container.clientHeight);
        $('flHaze').style.opacity = String(sm(5.4, 7.0, t) * (1 - sm(7.2, 8.8, t)));
    }

    /* ---------- 자리 맞추기 ---------- */
    function layout() {
        const W = box.clientWidth, H = box.clientHeight, wide = W > H * 1.05, win = $('flWin'), low = box.querySelector('.fl-low'); if (!W) return;
        const u = wide ? Math.min(1.35, Math.max(0.72, H / 640)) : Math.min(W / 390, H / 700, 1.5);
        box.style.setProperty('--u', u + 'px');
        const h = Math.min(wide ? H - 110 * u : H - 394 * u, (wide ? W * 0.36 : Math.min(W - 90 * u, 380 * u)) * 1.5), w = h / 1.5;
        const left = wide ? W * 0.30 - w / 2 : (W - w) / 2, top = wide ? (H - h) / 2 + 8 * u : 64 * u + Math.max(0, (H - 394 * u - h) / 2);
        win.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
        const lw = Math.min(wide ? W * 0.43 : W, 430 * u);
        low.style.cssText = wide ? `left:${W * 0.745 - lw / 2}px;width:${lw}px;top:${(H - 330 * u) / 2}px` : `left:${(W - lw) / 2}px;width:${lw}px;top:${Math.min(H - 330 * u, top + h)}px`;
    }
    addEventListener('resize', () => { if (on) layout(); });

    /* ---------- 소리: 전화 떨림 · 엔진 · 구름 위 '딩동' ---------- */
    function sound() {
        if (!actx) return null;
        const n = actx.sampleRate * 3, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); let v = 0;
        for (let i = 0; i < n; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; } for (let i = 0; i < 4000; i++) d[n - 1 - i] = d[n - 1 - i] * (i / 4000) + d[4000 - i] * (1 - i / 4000);
        const src = actx.createBufferSource(), lp = actx.createBiquadFilter(), g = actx.createGain(), wh = actx.createOscillator(), wg = actx.createGain();
        src.buffer = b; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 260; g.gain.value = 0; wh.type = 'sine'; wh.frequency.value = 180; wg.gain.value = 0;
        src.connect(lp); lp.connect(g); wh.connect(wg); wg.connect(g); g.connect(masterGain); src.start(); wh.start();
        return { set(vol, hz, wv, wf) { const T = actx.currentTime; g.gain.setTargetAtTime(document.hidden ? 0 : vol, T, 0.15); lp.frequency.setTargetAtTime(hz, T, 0.2); wg.gain.setTargetAtTime(wv, T, 0.2); wh.frequency.setTargetAtTime(wf, T, 0.2); }, stop() { g.gain.setTargetAtTime(0, actx.currentTime, 0.15); setTimeout(() => { try { src.stop(); wh.stop(); g.disconnect(); } catch (e) {} }, 900); } };
    }
    function buzz() {   // 책상 위 전화기처럼 부르르 두 번
        if (navigator.vibrate) try { navigator.vibrate([260, 120, 260]); } catch (e) {}
        if (!actx || isMuted) return;
        [0, 0.38].forEach(at => { const T = actx.currentTime + at, o = actx.createOscillator(), lp = actx.createBiquadFilter(), g = actx.createGain(); o.type = 'square'; o.frequency.value = 152; lp.type = 'lowpass'; lp.frequency.value = 520; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(0.16, T + 0.02); g.gain.setValueAtTime(0.16, T + 0.24); g.gain.linearRampToValueAtTime(0, T + 0.28); o.connect(lp); lp.connect(g); g.connect(masterGain); o.start(T); o.stop(T + 0.3); });
    }
    function chime() {
        if (!actx || isMuted) return;
        [[0, 660], [0.42, 528]].forEach(([at, hz]) => [1, 2.76].forEach((m, i) => { const T = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = hz * m; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(i ? 0.03 : 0.20, T + 0.008); g.gain.exponentialRampToValueAtTime(0.001, T + (i ? 0.5 : 1.5)); o.connect(g); g.connect(masterGain); o.start(T); o.stop(T + 1.6); }));
    }

    /* ---------- 흐름 ---------- */
    function play(home) {
        done = home; stage = 'call'; t = 0; idle = 0; on = true; leaving = false; api.ring = -0.5; api.dinged = false;
        $('endScreen').classList.add('hidden'); hidePetBubble(); setGrayscale(false);
        box.dataset.s = 'call'; box.classList.remove('hidden'); $('flSay').classList.remove('on'); $('flOut').classList.remove('on'); $('flKid').innerHTML = Result.KID;
        layout(); prep(); snd = sound();
        if (!W3) leave();   // 창밖을 못 만드는 기기면 바로 월요일로
    }
    function plane() { if (!on || stage !== 'call') return; stage = 'fly'; t = 0; box.dataset.s = 'fly'; if (navigator.vibrate) try { navigator.vibrate(0); } catch (e) {} thump(0.06, 900, 500, 0.12); }
    function leave() {
        if (!on || leaving) return; leaving = true; if (snd) snd.stop(); snd = null;
        const go = () => { on = false; box.classList.add('hidden'); api.justBack = true; done(); if (selectedTheme === 'morning') { endlessMode = false; updateLobbyUI(); } };   // 월요일은 '밀어서 출근'으로 시작
        if (fading) { setTimeout(() => fadeTransition(go), 1100); return; }
        fadeTransition(go);
    }
    function tick(dt) {
        if (!on) return false;
        if (!W3) return true;
        if (stage === 'call') {
            idle += dt; if (!leaving && idle - api.ring > 1.8) { api.ring = idle; buzz(); }
            if (snd) snd.set(0.10, 240, 0.004, 170);
        } else {
            t += dt;
            const p = sm(0.3, 3.4, t), up = sm(6, 9, t); if (snd) snd.set(0.10 + 0.55 * p - 0.42 * up, 240 + 760 * p - 420 * up, 0.004 + 0.016 * p - 0.017 * up, 170 + 230 * p);
            if (t > 8.4 && !api.dinged) { api.dinged = true; chime(); $('flSay').classList.add('on'); }
            if (t > 11) $('flOut').classList.add('on');
        }
        draw(); return true;
    }
    slideGo($('flSlide'), $('flSlideT'), plane);
    box.addEventListener('pointerup', e => { if (stage === 'fly' && t > 1) leave(); });   // 누르면 넘어감
    $('flOut').addEventListener('click', e => { if (e.detail === 0) leave(); });
    addEventListener('keydown', e => {
        if (!on) return;
        if ([' ', 'Spacebar', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && !fading) { if (stage === 'call') { if (e.key !== 'Escape') plane(); } else if (t > 1) leave(); } }
    }, true);
    api._t = v => { stage = 'fly'; box.dataset.s = 'fly'; t = v; };   // 시험용
    // 시험용: ?ending=1 이면 달리지 않고 바로 봄 (기록에는 아무것도 안 남음)
    if (new URLSearchParams(location.search).get('ending') === '1') addEventListener('load', () => setTimeout(() => { if (gameState !== 'LOBBY') return; document.getElementById('lobbyScreen').classList.add('hidden'); play(() => { selectedTheme = 'morning'; goLobby(); }); }, 1200));
    return api;
})();
