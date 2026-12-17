/* 36-lastride-world.js — '마지막 퇴근길' 주행 3D 세상 (12/17 새 이야기, 2단계)
   three.js r128 (09시 원래 엔진) · THREE만 씀 · 옛 v2 27-lastride-scenes.js 의 '40m 조각 + 한 번에 그리기' 방식을 가져와 새로 씀.
   ● 모든 것은 '이야기 시간 t'(34-lastride-story.js, 0 = PM 08:54:00) 하나로 정해짐(되감기·건너뛰기 OK):
       speedAt(route, t) → 달린 거리 D(route, t) → 길 위 어느 자리가 '몇 초에 지나는 곳'인지 → 그 시각의 장면.
   ● 장면(길 위 자리마다): office 회사 거리 · city 시내 · bridge 다리(강이 얼어 있음) · approach 시 외곽(갈림길 표지판)
       → 갈림길(240초, 그때 내 차선): big 시내 큰길(버려진 차·꺼진 신호·빙판) → home 그의 동네 · river 강변 우회로(가로등 줄)
       → home · work 신도시 공사장(가로등 없음) → dirt 흙길 → 길이 끊김.  도착하면 차가 섬(① 315 · ② 335 · ③ 295초).
   ● 하얀 벽: 북쪽(앞) 지평선의 하얀 띠가 9시까지 자라고, 끝엔 안개까지 하얘짐. 성에 = 화면 위 그림 한 장(DOM, 3D 부담 0).
   ⚡ 노트북 규칙(lastride.md 6장): 점·면 조명 0개(반구 빛 + 해 빛만) · 반복 물체는 모두 InstancedMesh(쓴 만큼만 그림)
     · 빛 번짐 = 점 묶음(Points) 3개 · 눈 = 점 묶음 하나(보통 900 · 가볍게 450) · 모든 셰이더는 판 시작 전에 미리 준비(prepare).
   쓰는 법: const w = buildLastrideWorld(scene, { lite }); w.prepare(renderer, camera);
            매 프레임 w.update(t, dt, { route, chosen, lane }) → { dist, speed, kind } · w.carLights(carMesh) · w.setQuality(0~2)
   docs/dev/commute/lastride.md 8장 2단계 */
(function () {
const S = window.LR_STORY;
const ROAD_W = 24, HALF = ROAD_W / 2;
const SEG = 40, AHEAD = 13, BEHIND = 1;          // 40m 조각 · 앞 520m · 뒤 40m
const LANES = [-9, -3, 3, 9];
const STOP_GAP = 16;                             // 집은 차가 서는 자리보다 16m 앞

/* ───────── 속도와 거리 (모두 이야기 시간에서 계산) ───────── */
const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const STOP = { big: [309, S.ARRIVE.big], river: [329, S.ARRIVE.river], short: [292.4, S.ARRIVE.short] };
function speedAt(route, t) {
    if (t <= 0) return 0;
    let v = 72 * smooth(0, 5, t);                              // 출발(주차장에서 천천히)
    v += 16 * smooth(100, 135, t);                             // 막간부터 조금 빨리 = 88
    v += 7 * smooth(212, 226, t);                              // 갈림길 앞 = 95
    if (t > 236) v += ({ big: 7, river: 13, short: 5 }[route] || 7) * smooth(236, 250, t);
    const st = STOP[route] || STOP.big;
    if (t >= st[1]) return 0;
    if (t > st[0]) v *= 1 - smooth(st[0], st[1], t);
    return v;
}
const DT = 0.05, TMAX = S.LOCK_T + 1;
const DIST = {};                                  // 길마다 거리표(0.05초 간격)
for (const r of ['big', 'river', 'short']) {
    const n = Math.ceil(TMAX / DT) + 1, a = new Float32Array(n);
    let d = 0;
    for (let i = 1; i < n; i++) { const t = i * DT; d += (speedAt(r, t - DT) + speedAt(r, t)) * 0.5 * DT; a[i] = d; }
    DIST[r] = a;
}
function distAt(route, t) {
    const a = DIST[route] || DIST.big;
    if (t <= 0) return 0;
    const f = t / DT, i = Math.floor(f);
    if (i >= a.length - 1) return a[a.length - 1];
    return a[i] + (a[i + 1] - a[i]) * (f - i);
}
function timeAtDist(route, d) {                   // 거리 → 그 자리를 지나는 시각 (끝보다 멀면 Infinity)
    const a = DIST[route] || DIST.big;
    if (d <= 0) return 0;
    if (d > a[a.length - 1]) return Infinity;
    let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m; else hi = m; }
    const span = a[hi] - a[lo];
    return (lo + (span > 1e-6 ? (d - a[lo]) / span : 0)) * DT;
}
const stopDist = route => distAt(route, S.ARRIVE[route] || S.ARRIVE.big);

// 그 시각에 지나는 자리의 장면
function kindAt(route, chosen, T) {
    if (T === Infinity) return route === 'short' ? 'cliff' : 'yard';
    if (T < 60) return 'office';
    if (T < 140) return 'city';
    if (T < 212) return 'bridge';
    if (T < S.FORK_T || !chosen) return 'approach';
    if (route === 'river') return T < 326 ? 'river' : 'home';
    if (route === 'short') return T < 272 ? 'work' : 'dirt';
    return T < 307 ? 'big' : 'home';
}
const KIND = {   // road · fog [색, 가까이, 멀리] · far = 먼 도시 그림자
    office:   { road: 'clear', fog: [0x0d182b, 50, 420], far: 1 },
    city:     { road: 'clear', fog: [0x0a1222, 44, 380], far: 1 },
    bridge:   { road: 'clear', fog: [0x0f1d33, 60, 470], far: 1 },
    approach: { road: 'clear', fog: [0x101c30, 46, 400], far: 0.6 },
    big:      { road: 'clear', fog: [0x0b1424, 40, 360], far: 1 },
    home:     { road: 'snowy', fog: [0x121d30, 44, 380], far: 0.3 },
    yard:     { road: 'none',  fog: [0x121d30, 44, 380], far: 0.3 },
    river:    { road: 'snowy', fog: [0x112036, 52, 450], far: 0.5 },
    work:     { road: 'clear', fog: [0x0b1220, 34, 300], far: 0.2 },
    dirt:     { road: 'dirt',  fog: [0x0c1322, 28, 260], far: 0 },
    cliff:    { road: 'none',  fog: [0x0c1322, 28, 260], far: 0 },
};

/* ───────── 그림(텍스처) — 처음 한 번만 만듦 ───────── */
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 2;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
}
const TEX = {};
TEX.soft = canvasTex(64, 64, g => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    gr.addColorStop(0.62, 'rgba(255,255,255,0.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
TEX.beam = canvasTex(128, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = 1 - y / h, spread = 0.22 + 0.78 * (1 - v), dx = Math.abs(x / w - 0.5) * 2 / spread;
        const a = Math.max(0, 1 - dx * dx) * Math.pow(v, 0.55) * Math.min(1, (1 - v) * 6);
        const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
});
function roadTex(mode) {
    return canvasTex(256, 512, (g, w, h) => {
        const r = seeded(mode === 'dirt' ? 313 : mode === 'snowy' ? 555 : 777);
        g.fillStyle = mode === 'dirt' ? '#2a2622' : mode === 'snowy' ? '#56677f' : '#182131';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(200,228,255,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); }
        if (mode === 'dirt') {   // 바퀴 자국 + 얼어붙은 흙
            for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,60,50' : '200,215,235'},${0.1 + r() * 0.2})`;
                g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 9, 2 + r() * 6, r() * 3, 0, 7); g.fill(); }
            [w * 0.3, w * 0.7].forEach(x => { g.fillStyle = 'rgba(20,16,14,0.55)'; g.fillRect(x - 10, 0, 20, h); });
            const ed = (x0, sd) => { const gr = g.createLinearGradient(x0, 0, x0 + sd * 60, 0);
                gr.addColorStop(0, 'rgba(215,228,245,1)'); gr.addColorStop(1, 'rgba(215,228,245,0)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 60), 0, 60, h); };
            ed(0, 1); ed(w, -1);
            return;
        }
        // 눈: 가장자리로 밀린 눈 줄기(길쭉하게) + 가운데는 고운 가루
        const snowAmt = mode === 'snowy' ? 1.6 : 0.8;
        for (let i = 0; i < 220 * snowAmt; i++) {
            const x = r() < 0.5 ? r() * 40 * r() : w - r() * 40 * r();
            g.fillStyle = `rgba(218,234,252,${0.1 + r() * 0.22})`;
            g.beginPath(); g.ellipse(x, r() * h, 0.8 + r() * 2.2, 10 + r() * 34, 0, 0, 7); g.fill();
        }
        for (let i = 0; i < 900 * snowAmt; i++) { g.fillStyle = `rgba(225,238,255,${0.05 + r() * 0.12})`; g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 2.5); }
        [[0, 1], [w, -1]].forEach(([x0, sd]) => {
            const gr = g.createLinearGradient(x0, 0, x0 + sd * 36, 0);
            gr.addColorStop(0, 'rgba(220,236,252,0.95)'); gr.addColorStop(1, 'rgba(195,216,242,0)');
            g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 36), 0, 36, h);
        });
        if (mode === 'clear') {
            g.fillStyle = 'rgba(235,190,105,0.68)'; g.fillRect(w / 2 - 5, 0, 3, h); g.fillRect(w / 2 + 2, 0, 3, h);
            g.fillStyle = 'rgba(220,234,252,0.62)';
            [w / 4, w * 3 / 4].forEach(x => { for (let y = 0; y < h; y += 128) g.fillRect(x - 2, y, 4, 58); });
        } else {   // 눈길: 앞서 간 바퀴 자국 두 줄씩
            [w * 0.2, w * 0.3, w * 0.7, w * 0.8].forEach(x => { g.fillStyle = 'rgba(30,40,58,0.35)'; g.fillRect(x - 6, 0, 12, h); });
        }
    }, true);
}
TEX.roadClear = roadTex('clear'); TEX.roadSnowy = roadTex('snowy'); TEX.roadDirt = roadTex('dirt');
function winTex(lit, seed, warm) {
    return canvasTex(128, 256, (g, w, h) => {
        const r = seeded(seed);
        g.fillStyle = '#111929'; g.fillRect(0, 0, w, h);
        const tf = g.createLinearGradient(0, 0, 0, 26); tf.addColorStop(0, 'rgba(205,226,250,0.42)'); tf.addColorStop(1, 'rgba(205,226,250,0)');
        g.fillStyle = tf; g.fillRect(0, 0, w, 26);
        const cols = 4, rows = 10, cw = w / cols, ch = h / rows;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
            const v = r();
            g.fillStyle = v < lit ? (v < lit * 0.45 ? warm[0] : warm[1]) : v < lit + 0.08 ? '#25354f' : '#090f1c';
            g.fillRect(x * cw + 5, y * ch + 6, cw - 10, ch - 11);
        }
    }, true);
}
TEX.winLit = winTex(0.34, 2026, ['#ffd28a', '#ff9f4a']);
TEX.winDark = winTex(0.0, 3030, ['#000', '#000']);
TEX.houseLit = canvasTex(64, 64, (g, w, h) => {   // 작은 집 벽(창 하나 노랗게)
    g.fillStyle = '#2a2530'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffc879'; g.fillRect(12, 22, 16, 14); g.fillStyle = '#3a2c22'; g.fillRect(38, 26, 12, 38);
});
TEX.houseDark = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#232029'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d1018'; g.fillRect(12, 22, 16, 14); g.fillStyle = '#1c1814'; g.fillRect(38, 26, 12, 38);
});
TEX.ice = canvasTex(256, 256, (g, w, h) => {
    const r = seeded(411);
    g.fillStyle = '#0c1829'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
        let x = r() * w, y = r() * h;
        g.strokeStyle = i < 6 ? 'rgba(115,205,255,0.48)' : 'rgba(65,130,190,0.28)'; g.lineWidth = i < 6 ? 2 : 1.2;
        g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 65; y += (r() - 0.5) * 65; g.lineTo(x, y); } g.stroke();
    }
    for (let i = 0; i < 45; i++) { g.fillStyle = `rgba(195,222,248,${0.04 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 28, 6 + r() * 18, r() * 3, 0, 7); g.fill(); }
}, true);
TEX.ice.repeat.set(6, 1);
TEX.blackIce = canvasTex(128, 128, g => {   // 빙판(반들반들한 얼룩)
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(170,215,255,0.55)'); gr.addColorStop(0.7, 'rgba(120,170,230,0.25)'); gr.addColorStop(1, 'rgba(120,170,230,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(230,245,255,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(30, 50); g.lineTo(90, 70); g.moveTo(50, 90); g.lineTo(80, 40); g.stroke();
});
function signTex(lines, w, h, opt = {}) {   // 초록 고속도로 표지판
    return canvasTex(w, h, (g) => {
        g.fillStyle = '#0f6a3c'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#e8f3ec'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#f2f7f3'; g.textAlign = 'center'; g.textBaseline = 'middle';
        lines.forEach(([txt, x, y, size, color]) => { g.fillStyle = color || '#f2f7f3'; g.font = `800 ${size}px Pretendard, "Malgun Gothic", sans-serif`; g.fillText(txt, x, y); });
        if (opt.frost) { const gr = g.createLinearGradient(0, 0, 0, 40); gr.addColorStop(0, 'rgba(235,245,255,.9)'); gr.addColorStop(1, 'rgba(235,245,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, 40); }
    });
}

/* ───────── 쓴 만큼만 그리는 묶음(InstancedMesh) ───────── */
const dummy = new THREE.Object3D();
function bucket(parent, geo, mat, max) {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.frustumCulled = false; m.count = 0; m.visible = false;
    parent.add(m);
    let n = 0;
    return {
        mesh: m,
        reset() { n = 0; },
        add(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0) {
            if (n >= max) return;
            dummy.position.set(x, y, z); dummy.rotation.set(0, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
            m.setMatrixAt(n++, dummy.matrix);
        },
        flush() { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; },
        all() { for (let i = n; i < max; i++) { dummy.position.set(0, -50, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); } m.count = max; m.visible = true; m.instanceMatrix.needsUpdate = true; },
    };
}
// 빛 번짐 점 묶음(가로등·비상등·창문 불빛) — 점마다 색
function glowPoints(parent, max, size) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size, map: TEX.soft, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
    const p = new THREE.Points(geo, mat); p.frustumCulled = false; parent.add(p);
    let n = 0;
    return {
        points: p, mat,
        reset() { n = 0; },
        add(x, y, z, c, k = 1) {
            if (n >= max) return;
            pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
            col[n * 3] = c.r * k; col[n * 3 + 1] = c.g * k; col[n * 3 + 2] = c.b * k; n++;
        },
        flush() { geo.setDrawRange(0, n); p.visible = n > 0; if (n) { geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; } },
    };
}

/* ───────── 세상 만들기 ───────── */
function buildLastrideWorld(scene, opts = {}) {
    const root = new THREE.Group(); scene.add(root);
    const noBend = o => { o.traverse(n => { if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => { m.userData.curved = true; }); }); return o; };

    // 빛: 반구 + 해 하나(실시간 점·면 조명 없음)
    const hemi = new THREE.HemisphereLight(0x6c8bb8, 0x18263d, 1.15); root.add(hemi);
    const sun = new THREE.DirectionalLight(0x9ec5f0, 0.9); sun.position.set(40, 80, -140); root.add(sun);
    scene.fog = new THREE.Fog(0x0d182b, 50, 420);
    scene.background = new THREE.Color(0x0d182b);
    const fogNow = { c: new THREE.Color(0x0d182b), near: 50, far: 420 };

    // ── 하늘 + 북쪽 하얀 벽(판 하나) ──
    const skyU = { uTop: { value: new THREE.Color(0x040917) }, uHor: { value: new THREE.Color(0x203452) }, uWall: { value: 0 }, uTime: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1300, 520), new THREE.ShaderMaterial({
        uniforms: skyU, depthWrite: false, fog: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `
            uniform vec3 uTop, uHor; uniform float uWall, uTime; varying vec2 vUv;
            void main(){
                float y = vUv.y;
                vec3 col = mix(uHor, uTop, smoothstep(0.0, 0.75, y));
                // 하얀 벽: 지평선의 하얀 띠가 위로 자람(가장자리는 눈보라처럼 일렁임)
                float edge = 0.2 + uWall * 0.36 + sin(vUv.x * 23.0 + uTime * 0.35) * 0.012 + sin(vUv.x * 61.0 - uTime * 0.6) * 0.006;
                float wall = 1.0 - smoothstep(edge - 0.07 - uWall * 0.08, edge, y);
                float glowB = exp(-max(0.0, y - edge) * 9.0) * 0.35;
                vec3 wc = mix(vec3(0.62, 0.70, 0.82), vec3(0.96, 0.98, 1.0), uWall);
                col = mix(col, wc, wall * (0.55 + 0.45 * uWall));
                col += wc * glowB * (0.4 + uWall);
                gl_FragColor = vec4(col, 1.0);
            }`,
    }));
    sky.position.set(0, 150, -480); root.add(noBend(sky));
    const starGeo = new THREE.BufferGeometry(), sr = seeded(991), starPos = new Float32Array(140 * 3);
    for (let i = 0; i < 140; i++) { starPos[i * 3] = (sr() - 0.5) * 900; starPos[i * 3 + 1] = 90 + sr() * 260; starPos[i * 3 + 2] = -470; }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xdceeff, size: 2.1, transparent: true, opacity: 0.85, fog: false, depthWrite: false, sizeAttenuation: false });
    const stars = new THREE.Points(starGeo, starMat); root.add(noBend(stars));
    // 먼 도시 그림자(창문 불이 하나씩 꺼짐 = 점 묶음)
    const silMat = new THREE.MeshBasicMaterial({ color: 0x0b1222, transparent: true, opacity: 1, fog: false });
    const sil = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), silMat, 26); sil.frustumCulled = false;
    const silWin = []; const sr2 = seeded(808);
    for (let i = 0; i < 26; i++) {
        const sx = -460 + i * 36 + (sr2() - 0.5) * 10, bw = 18 + sr2() * 24, bh = (18 + sr2() * 48) * (Math.abs(sx) < 90 ? 0.5 : 1);
        dummy.position.set(sx, bh * 0.5 - 4, -452); dummy.rotation.set(0, 0, 0); dummy.scale.set(bw, bh, 6); dummy.updateMatrix(); sil.setMatrixAt(i, dummy.matrix);
        for (let k = 0; k < 3; k++) silWin.push([sx + (sr2() - 0.5) * bw * 0.8, 2 + sr2() * (bh - 6), sr2()]);
    }
    root.add(noBend(sil));
    const silGlow = glowPoints(root, silWin.length, 3.2); noBend(silGlow.points); silGlow.mat.fog = false; silGlow.mat.sizeAttenuation = false;

    // ── 길 조각 ──
    const roadGeo = new THREE.PlaneGeometry(ROAD_W, SEG); roadGeo.rotateX(-Math.PI / 2);
    const roadMat = tex => { const c = tex.clone(); c.needsUpdate = true; c.repeat.set(1, SEG / 20); return new THREE.MeshLambertMaterial({ map: c, color: 0xb8cae2 }); };
    const B = {};
    const N = AHEAD + BEHIND + 1;
    B.roadClear = bucket(root, roadGeo, roadMat(TEX.roadClear), N);
    B.roadSnowy = bucket(root, roadGeo, roadMat(TEX.roadSnowy), N);
    B.roadDirt = bucket(root, roadGeo, roadMat(TEX.roadDirt), N);
    const gGeo = new THREE.PlaneGeometry(300, SEG); gGeo.rotateX(-Math.PI / 2);
    B.snow = bucket(root, gGeo, new THREE.MeshLambertMaterial({ color: 0x3a4d6b }), N);
    const iceGeo = new THREE.PlaneGeometry(300, SEG); iceGeo.rotateX(-Math.PI / 2);
    B.ice = bucket(root, iceGeo, new THREE.MeshLambertMaterial({ map: TEX.ice, color: 0x6ea2cc }), N * 2);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const lam = c => new THREE.MeshLambertMaterial({ color: c });
    B.curb = bucket(root, box, lam(0x8299bb), N * 2);
    B.rail = bucket(root, box, lam(0x455873), N * 2);
    B.bldLit = bucket(root, box, new THREE.MeshLambertMaterial({ map: TEX.winLit, color: 0x8aa0c0 }), N * 4);
    B.bldDark = bucket(root, box, new THREE.MeshLambertMaterial({ map: TEX.winDark, color: 0x55688a }), N * 4);
    B.roof = bucket(root, box, lam(0x9ab0cf), N * 6);
    B.houseLit = bucket(root, box, new THREE.MeshLambertMaterial({ map: TEX.houseLit }), N * 4);
    B.houseDark = bucket(root, box, new THREE.MeshLambertMaterial({ map: TEX.houseDark }), N * 4);
    const roofGeo = new THREE.ConeGeometry(0.75, 0.6, 4, 1); roofGeo.rotateY(Math.PI / 4);
    B.hroof = bucket(root, roofGeo, lam(0xd4e4f7), N * 4);
    B.tower = bucket(root, box, lam(0x35465e), N * 3);
    B.pole = bucket(root, new THREE.CylinderGeometry(0.14, 0.18, 1, 5), lam(0x253247), N * 3);
    B.arm = bucket(root, box, lam(0x253247), N * 2);
    B.headOn = bucket(root, box, new THREE.MeshBasicMaterial({ color: 0xffc67a }), N * 2);
    B.headOff = bucket(root, box, lam(0x1a2230), N * 3);
    const poolGeo = new THREE.PlaneGeometry(10, 12); poolGeo.rotateX(-Math.PI / 2);
    B.pool = bucket(root, poolGeo, new THREE.MeshBasicMaterial({ color: 0xffa654, map: TEX.soft, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }), N * 2);
    B.wreck = bucket(root, box, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: false }), N * 4);
    B.wreckTop = bucket(root, box, lam(0x1b2433), N * 4);
    B.wreckSnow = bucket(root, box, lam(0xc9d8ec), N * 4);
    const blackIceGeo = new THREE.PlaneGeometry(1, 1); blackIceGeo.rotateX(-Math.PI / 2);
    B.blackIce = bucket(root, blackIceGeo, new THREE.MeshBasicMaterial({ map: TEX.blackIce, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }), N * 2);
    B.cone = bucket(root, new THREE.ConeGeometry(0.35, 1, 6), lam(0xff7a22), N * 8);
    B.barrier = bucket(root, box, lam(0xd8dde6), N * 3);
    B.stripe = bucket(root, box, new THREE.MeshBasicMaterial({ color: 0xff6a1a }), N * 3);
    B.post = bucket(root, new THREE.CylinderGeometry(0.2, 0.26, 1, 5), lam(0x3b3842), N * 2);
    B.fence = bucket(root, box, lam(0x524c54), N * 2);
    B.split = bucket(root, box, new THREE.MeshBasicMaterial({ color: 0xffc04a }), N * 8);
    B.signal = bucket(root, box, lam(0x141a24), N * 2);
    B.bank = bucket(root, new THREE.SphereGeometry(1, 8, 5), lam(0xbfd0e6), N * 4);
    const wreckCols = [0x3b3848, 0x5c2e2e, 0x2c3645, 0x48444f, 0x5a5f69, 0x263a2f];
    B.wreck.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 4 * 3), 3);
    const tmpC = new THREE.Color();

    const G = {   // 빛 번짐 점 묶음
        lamp: glowPoints(root, N * 4, 9),
        warm: glowPoints(root, N * 8, 3.4),
        hazard: glowPoints(root, N * 8, 3.2),
    };
    const C = { lamp: new THREE.Color(0xffb766), warm: new THREE.Color(0xffc27a), hazard: new THREE.Color(0xff9a1f), red: new THREE.Color(0xff3020), blue: new THREE.Color(0x9fd0ff) };

    // ── 표지판 3개(갈림길 2km · 1km · 갈림길) ──
    const gantryMat = lam(0x3d4a5c);
    function gantry(tex, w, h) {
        const g = new THREE.Group();
        [-HALF - 1.2, HALF + 1.2].forEach(x => { const p = new THREE.Mesh(box, gantryMat); p.scale.set(0.5, 10.5, 0.5); p.position.set(x, 5.25, 0); g.add(p); });
        const beam = new THREE.Mesh(box, gantryMat); beam.scale.set(ROAD_W + 3, 0.5, 0.5); beam.position.set(0, 10.3, 0); g.add(beam);
        const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: 0xb9c6c0, fog: false }));
        board.position.set(0, 10.3 + h / 2 - 1.2, 0.35); g.add(board);
        g.visible = false; root.add(g); return g;
    }
    const gant = [
        { t: 230.5, g: gantry(signTex([['갈림길 2km', 256, 70, 64], ['← 강변   ↑ 시내   신도시 →', 256, 160, 40, '#cfe8d8']], 512, 230, { frost: true }), 12, 5.4) },
        { t: 237.5, g: gantry(signTex([['갈림길 1km', 256, 70, 64], ['← 강변   ↑ 시내   신도시 →', 256, 160, 40, '#cfe8d8']], 512, 230, { frost: true }), 12, 5.4) },
        { t: S.FORK_T, g: gantry(signTex([
            ['← 강변 우회로', 170, 92, 50], ['↑  시내 큰길  ↑', 512, 92, 54], ['신도시 →', 850, 78, 50], ['(내비 지름길 · 공사 중)', 850, 140, 28, '#ffd27a'],
        ], 1024, 200, { frost: true }), ROAD_W + 1, 4.7) },
    ];
    // ── 그의 집(길 끝) ──
    const house = new THREE.Group();
    const wall = new THREE.Mesh(box, lam(0x2b242c)); wall.scale.set(12, 6.4, 9); wall.position.y = 3.2; house.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(9.2, 4.4, 4), lam(0xd4e4f7)); roof.rotation.y = Math.PI / 4; roof.position.y = 8.6; house.add(roof);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), winMat); win.position.set(3, 3.4, 4.55); house.add(win);
    const doorMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.4), doorMat); door.position.set(-2.2, 1.75, 4.55); house.add(door);
    const doorLeaf = new THREE.Mesh(box, lam(0x4a3324)); doorLeaf.scale.set(0.15, 3.4, 2.0); doorLeaf.position.set(-3.2, 1.75, 5.55); house.add(doorLeaf);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(9, 18), new THREE.MeshBasicMaterial({ color: 0xffb45a, map: TEX.soft, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }));
    spill.rotation.x = -Math.PI / 2; spill.position.set(-2.2, 0.09, 12); house.add(spill);
    const step = new THREE.Mesh(box, lam(0x8899b0)); step.scale.set(3.4, 0.35, 1.4); step.position.set(-2.2, 0.17, 5.4); house.add(step);
    const cupMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
    [-2.9, -1.5].forEach(x => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.32, 8), cupMat); c.position.set(x, 0.52, 5.3); house.add(c); });
    const tracks = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 60), new THREE.MeshBasicMaterial({ map: TEX.roadSnowy, transparent: true, opacity: 0.55, color: 0x34445c, depthWrite: false }));
    tracks.rotation.x = -Math.PI / 2; tracks.position.set(6, 0.07, 26); house.add(tracks);   // ② 그의 차가 떠난 바퀴 자국
    const hglow = glowPoints(house, 3, 22); hglow.add(-2.2, 1.9, 5.2, C.warm, 1); hglow.add(3, 3.4, 5, C.warm, 0.85); hglow.flush();
    house.visible = false; root.add(house);
    // ③ 길이 끊김: 눈 더미 + 막힘 표시
    const dead = new THREE.Group();
    [[-7, 1.4, 3.2], [0, 1.9, 4.2], [7.5, 1.5, 3.4], [-14, 1.1, 2.6], [14, 1.2, 2.8]].forEach(([x, h, r]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), lam(0xc6d4e8)); s.scale.set(r * 1.6, h, r); s.position.set(x, 0, 0); dead.add(s);
    });
    const sb = new THREE.Mesh(box, lam(0xd8dde6)); sb.scale.set(8, 1.1, 0.3); sb.position.set(0, 1.5, 3.4); dead.add(sb);
    const sb2 = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0xff6a1a })); sb2.scale.set(8.05, 0.28, 0.32); sb2.position.set(0, 1.5, 3.4); dead.add(sb2);
    dead.visible = false; root.add(dead);

    // ── 눈(점 묶음 하나) ──
    const SN_MAX = 900;
    let snN = opts.lite ? 450 : SN_MAX;
    const sPos = new Float32Array(SN_MAX * 3), sVel = new Float32Array(SN_MAX), rs = seeded(1225);
    for (let i = 0; i < SN_MAX; i++) { sPos[i * 3] = (rs() - 0.5) * 80; sPos[i * 3 + 1] = rs() * 30; sPos[i * 3 + 2] = -190 + rs() * 214; sVel[i] = 0.6 + rs() * 0.9; }
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({ map: TEX.soft, color: 0xdceeff, size: 0.6, transparent: true, opacity: 0.88, depthWrite: false, fog: true });
    const snow = new THREE.Points(sGeo, sMat); snow.frustumCulled = false; root.add(snow);
    sGeo.setDrawRange(0, snN);

    /* ── 조각마다 채우기 ── */
    const litRatio = (kind, T) => kind === 'office' ? 0.85 - T / 60 * 0.55 : kind === 'city' || kind === 'big' ? 0.32 - Math.min(1, (T - 60) / 250) * 0.24
        : kind === 'approach' ? 0.18 : kind === 'home' ? 0.55 : 0;
    function fillSeg(id, z, kind, T, route, now) {
        const k = KIND[kind];
        const zc = z;   // 조각 가운데
        // 길 · 땅
        if (k.road === 'clear') B.roadClear.add(0, 0, zc);
        else if (k.road === 'snowy') B.roadSnowy.add(0, 0, zc);
        else if (k.road === 'dirt') B.roadDirt.add(0, 0, zc);
        if (kind === 'bridge') B.ice.add(0, -9.5, zc);
        else B.snow.add(0, k.road === 'none' ? 0.01 : -0.06, zc);
        if (kind === 'river') { B.ice.add(-HALF - 150 - 6, 0.02, zc); }
        const r = (s) => hash(id, s);
        // 양옆
        for (const sd of [-1, 1]) {
            const ks = sd < 0 ? 1 : 2;
            // 연석·난간
            if (kind === 'bridge') B.rail.add(sd * (HALF + 0.4), 0.7, zc, 0.6, 1.35, SEG);
            else if (kind === 'river' && sd < 0) B.rail.add(-HALF - 0.8, 0.55, zc, 0.4, 1.0, SEG);
            else if (k.road !== 'none' && kind !== 'dirt' && kind !== 'work') B.curb.add(sd * (HALF + 0.7), 0.26, zc, 1.4, 0.52, SEG);
            // 건물
            if (kind === 'office' || kind === 'city' || kind === 'big') {
                const tall = kind === 'office' ? 1 : 1.3;
                for (let j = 0; j < 2; j++) {
                    const w = 10 + r(ks * 10 + j) * 9, h = (14 + r(ks * 20 + j) * 26) * tall, d = 15 + r(ks * 30 + j) * 4;
                    const x = sd * (HALF + 7.5 + w * 0.5 + r(ks * 40 + j) * 4), bz = zc - SEG / 4 + j * SEG / 2;
                    const lit = r(ks * 50 + j) < litRatio(kind, T);
                    (lit ? B.bldLit : B.bldDark).add(x, h / 2, bz, w, h, d);
                    B.roof.add(x, h + 0.4, bz, w + 0.4, 0.8, d + 0.4);
                }
            } else if (kind === 'approach' || kind === 'home') {
                for (let j = 0; j < 2; j++) {
                    if (r(ks * 60 + j) < 0.25) continue;
                    const w = 6 + r(ks * 61 + j) * 4, h = 3.6 + r(ks * 62 + j) * 2, d = 6 + r(ks * 63 + j) * 3;
                    const x = sd * (HALF + 6 + w * 0.5 + r(ks * 64 + j) * 10), bz = zc - SEG / 4 + j * SEG / 2;
                    const lit = r(ks * 65 + j) < litRatio(kind, T);
                    (lit ? B.houseLit : B.houseDark).add(x, h / 2, bz, w, h, d, sd < 0 ? Math.PI / 2 : -Math.PI / 2);
                    B.hroof.add(x, h + 1.2, bz, w * 0.95, 4, d * 0.95);
                    if (lit) G.warm.add(x - sd * (w * 0.5 + 0.2), h * 0.55, bz - 1.6, C.warm, 0.9);
                }
            }
            // 가로등
            const lampSeg = id % 2 === 0;
            let lamp = null;   // 'on' | 'off'
            if (lampSeg) {
                if (kind === 'office') lamp = 'on';
                else if (kind === 'city') lamp = r(ks * 70) < 0.55 ? 'on' : 'off';
                else if (kind === 'bridge') lamp = id % 4 === 0 ? 'on' : 'off';
                else if (kind === 'approach') lamp = r(ks * 71) < 0.35 ? 'on' : 'off';
                else if (kind === 'big') lamp = 'off';
                else if (kind === 'river') lamp = sd < 0 ? 'on' : null;
                else if (kind === 'home') lamp = r(ks * 72) < 0.4 ? 'on' : null;
            } else if (kind === 'river' && sd < 0) lamp = 'on';   // 강변은 가로등이 촘촘한 줄
            if (lamp) {
                const px = sd * (HALF + 1.2);
                B.pole.add(px, 4.75, zc, 1, 9.5, 1);
                B.arm.add(px - sd * 1.2, 9.4, zc, 2.6, 0.14, 0.14);
                if (lamp === 'on') {
                    B.headOn.add(px - sd * 2.2, 9.25, zc, 0.9, 0.22, 0.45);
                    B.pool.add(px - sd * 2.6, 0.05, zc);
                    G.lamp.add(px - sd * 2.2, 9.0, zc, C.lamp, kind === 'river' ? 0.9 : 0.75);
                } else B.headOff.add(px - sd * 2.2, 9.25, zc, 0.9, 0.22, 0.45);
            }
            // 다리 기둥
            if (kind === 'bridge' && id % 3 === 0) B.tower.add(sd * (HALF + 2.2), 14, zc, 1.8, 30, 2.2);
            // 흙길: 기운 전봇대·울타리
            if (kind === 'dirt' || kind === 'work') {
                if (id % 2 === 0 && sd > 0) B.post.add(HALF + 5.5, 5.2, zc, 1, 10.5, 1, 0, (r(80) - 0.5) * 0.25);
                if (kind === 'dirt') B.fence.add(sd * (HALF + 2.6), 0.45, zc + (r(ks * 81) - 0.5) * 6, 0.25, 1.1, 10, 0, (r(ks * 82) - 0.5) * 0.12);
                B.bank.add(sd * (HALF + 3 + r(ks * 83) * 3), 0, zc + (r(ks * 84) - 0.5) * 20, 3 + r(ks * 85) * 3, 1 + r(ks * 86), 3);
            }
            if (kind === 'home' && r(ks * 87) < 0.6) B.bank.add(sd * (HALF + 2.5), 0, zc + (r(ks * 88) - 0.5) * 20, 3, 0.9, 4);
        }
        // 시 외곽 → 갈림길: 차선이 셋으로 갈라지는 노란 말뚝(226초부터)
        if (kind === 'approach' && T > 226) for (const x of [-6, 6]) for (let j = 0; j < 4; j++) B.split.add(x, 0.5, zc - SEG / 2 + j * 10 + 5, 0.22, 1, 0.22);
        // 큰길: 버려진 차(비상등) · 빙판 · 꺼진 신호등
        if (kind === 'big' && T > 246) {
            const nCar = r(90) < 0.35 ? 2 : r(91) < 0.8 ? 1 : 0;
            for (let j = 0; j < nCar; j++) {
                const lane = Math.floor(r(92 + j) * 4), x = LANES[lane] + (r(93 + j) - 0.5) * 1.6, cz = zc - SEG / 2 + (j + 0.3 + r(94 + j) * 0.4) * SEG / Math.max(1, nCar);
                const ang = (r(95 + j) - 0.5) * 0.7;
                const wi = wreckCount++;
                B.wreck.add(x, 0.75, cz, 2.3, 1.0, 4.6, ang);
                tmpC.setHex(wreckCols[Math.floor(r(96 + j) * wreckCols.length)]);
                B.wreck.mesh.instanceColor.setXYZ(wi, tmpC.r, tmpC.g, tmpC.b);
                B.wreckTop.add(x + Math.sin(ang) * 0.3, 1.6, cz + Math.cos(ang) * 0.3, 2.0, 0.75, 2.4, ang);
                B.wreckSnow.add(x + Math.sin(ang) * 0.3, 2.04, cz + Math.cos(ang) * 0.3, 2.05, 0.14, 2.45, ang);
                const blink = Math.sin(now * 6.3 + id) > 0 ? 1 : 0.12;
                for (const s of [-1, 1]) {   // 뒤 비상등(주황) — 앞에서 보이는 쪽
                    const bx = x + Math.cos(ang) * s * 0.95 + Math.sin(ang) * 2.3, bz = cz + Math.cos(ang) * 2.3 - Math.sin(ang) * s * 0.95;
                    G.hazard.add(bx, 0.95, bz, C.hazard, blink);
                }
            }
            if (r(97) < 0.45) { const x = LANES[Math.floor(r(98) * 4)]; B.blackIce.add(x, 0.07, zc + (r(99) - 0.5) * 20, 7, 1, 12); }
            if (id % 4 === 1) for (const sd of [-1, 1]) { B.pole.add(sd * (HALF + 0.8), 3.5, zc, 1, 7, 1); B.signal.add(sd * (HALF - 0.6), 7.2, zc, 0.5, 1.6, 0.5); }
        }
        // 공사장: 고깔 · 막이(주황 깜빡이)
        if (kind === 'work') {
            for (let j = 0; j < 4; j++) {
                const x = (r(100 + j) < 0.5 ? -1 : 1) * (HALF - 0.8 - r(101 + j) * 1.2), cz = zc - SEG / 2 + j * 10 + r(102 + j) * 4;
                B.cone.add(x, 0.5, cz);
            }
            if (r(103) < 0.55) {
                const lane = Math.floor(r(104) * 4), x = LANES[lane];
                B.barrier.add(x, 0.75, zc, 4.6, 1.1, 0.35); B.stripe.add(x, 0.75, zc + 0.02, 4.65, 0.28, 0.37);
                G.hazard.add(x - 2.1, 1.55, zc, C.hazard, Math.sin(now * 4 + id) > 0 ? 1 : 0.1);
                G.hazard.add(x + 2.1, 1.55, zc, C.hazard, Math.sin(now * 4 + id + 1.6) > 0 ? 1 : 0.1);
            }
        }
    }
    let wreckCount = 0;

    /* ── 차 불빛(전조등 빛 + 미등) ── */
    let myBeam = null, myTail = null;
    function carLights(carMesh) {
        myBeam = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 28), new THREE.MeshBasicMaterial({ color: 0xffe4b0, map: TEX.beam, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
        myBeam.rotation.x = -Math.PI / 2; myBeam.position.set(0, 0.08, -15.5); carMesh.add(myBeam);
        const tp = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xff2a1a, map: TEX.soft, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }));
        tp.rotation.x = -Math.PI / 2; tp.position.set(0, 0.07, 3.4); carMesh.add(tp); myTail = tp;
    }

    /* ── 매 프레임 ── */
    const COL = { top0: new THREE.Color(0x040917), top1: new THREE.Color(0x0b1328), hor0: new THREE.Color(0x203452), hor1: new THREE.Color(0x4a5878),
        wallFog: new THREE.Color(0x8b9db8), hemi0: new THREE.Color(0x6c8bb8), hemi1: new THREE.Color(0xa9b8cf) };
    const fogT = new THREE.Color();
    let lastT = null, snowX = 0, quality = 0, nowClock = 0, shakeEnd = 0;
    function update(t, dt, st) {
        const route = st.route || 'big', chosen = !!st.chosen;
        nowClock += dt;
        const dist = distAt(route, t), speed = speedAt(route, t);
        const dz = lastT == null || Math.abs(t - lastT) > 1 ? 0 : dist - distAt(route, lastT);
        lastT = t;
        // 조각들
        for (const k in B) B[k].reset();
        for (const k in G) G[k].reset();
        wreckCount = 0;
        const base = Math.floor(dist / SEG);
        let kindHere = 'office';
        for (let i = -BEHIND; i <= AHEAD; i++) {
            const id = base + i, d0 = id * SEG + SEG / 2;
            const z = -(d0 - dist);
            const T = timeAtDist(route, d0);
            const kind = kindAt(route, chosen, T);
            if (i === 0) kindHere = kind;
            fillSeg(id, z, kind, T === Infinity ? 999 : T, route, nowClock);
        }
        for (const k in B) B[k].flush();
        if (B.wreck.mesh.count) B.wreck.mesh.instanceColor.needsUpdate = true;
        for (const k in G) G[k].flush();
        // 표지판
        for (const g of gant) {
            const z = -(distAt(route, g.t) - dist);
            g.g.visible = z < 30 && z > -AHEAD * SEG;
            g.g.position.z = z;
        }
        // 집 / 길 끝
        const sd = stopDist(route), endZ = -(sd - dist);
        const showEnd = chosen && endZ > -AHEAD * SEG;
        house.visible = showEnd && route !== 'short';
        dead.visible = showEnd && route === 'short';
        house.position.set(0, 0, endZ - STOP_GAP);
        dead.position.set(0, 0, endZ - 9);
        tracks.visible = route === 'river';
        doorLeaf.rotation.y = route === 'river' ? -1.4 : -1.1;
        // 하얀 벽 · 하늘 · 안개
        const w = Math.max(0, Math.min(1, t / S.END_T));
        const wall = Math.pow(w, 3);
        skyU.uWall.value = wall; skyU.uTime.value = nowClock;
        skyU.uTop.value.copy(COL.top0).lerp(COL.top1, wall);
        skyU.uHor.value.copy(COL.hor0).lerp(COL.hor1, wall);
        starMat.opacity = 0.85 * (1 - smooth(0.55, 0.95, w));
        const kk = KIND[kindHere] || KIND.office;
        // 갈림길 눈발: 표지판 밑을 지난 바로 뒤에 가장 굵음(그 사이 앞길이 고른 길로 바뀜)
        const gust = chosen ? Math.max(0, 1 - Math.abs(t - S.FORK_T - 1) / 3) : smooth(238.6, 240.6, t);
        const stall = route === 'short' && t > S.ARRIVE.short ? smooth(S.ARRIVE.short, S.END_T, t) : 0;
        const a = Math.min(1, dt * 1.2);
        fogNow.c.lerp(fogT.set(kk.fog[0]), a); fogNow.near += (kk.fog[1] - fogNow.near) * a; fogNow.far += (kk.fog[2] - fogNow.far) * a;
        const white = smooth(0.8, 1, w) * 0.85;
        scene.fog.color.copy(fogNow.c).lerp(COL.wallFog, white * 0.6 + gust * 0.35);
        scene.fog.near = fogNow.near * (1 - gust * 0.85) * (1 - white * 0.5);
        scene.fog.far = fogNow.far * (1 - gust * 0.72) * (1 - white * 0.45) * (1 - stall * 0.3);
        scene.background.copy(scene.fog.color);
        silMat.opacity = kk.far * (1 - white);
        // 먼 도시 창문: 9시가 다가올수록 하나씩 꺼짐
        silGlow.reset();
        if (kk.far > 0 && quality < 2) for (const [x, y, v] of silWin) if (v > w * 1.25) silGlow.add(x, y, -449, C.warm, 0.55 * kk.far);
        silGlow.flush();
        hemi.color.copy(COL.hemi0).lerp(COL.hemi1, wall);
        hemi.intensity = 1.1 + wall * 0.5;
        sun.intensity = 0.85 + wall * 0.4;
        // 눈: 시간이 갈수록·갈림길·③에서 굵어짐
        const heavy = 0.35 + w * 0.45 + gust * 0.8 + stall * 0.8;
        const wind = 1.5 + heavy * 6, fall = 3 + heavy * 3;
        snowX += dt;
        for (let i = 0; i < snN; i++) {
            const j = i * 3, v = sVel[i];
            sPos[j] += (Math.sin(snowX * 1.3 + i) * 1.2 - wind * v * 0.3) * dt;
            sPos[j + 1] -= fall * v * dt;
            sPos[j + 2] += dz * 0.85;
            if (sPos[j + 1] < 0.2 || sPos[j + 2] > 24 || sPos[j] < -46) { sPos[j] = (rs() - 0.5) * 80 + 8; sPos[j + 1] = 8 + rs() * 22; sPos[j + 2] = -190 + rs() * 200; }
        }
        sGeo.attributes.position.needsUpdate = true;
        sMat.size = 0.55 + heavy * 0.12;
        // 내 차 불빛: ③ 시동이 꺼지면 전조등이 깜빡이다 꺼짐
        if (myBeam) {
            let on = 1;
            if (route === 'short' && t > 297) on = t < 301 ? (Math.sin(t * 40) > 0 ? 0.6 : 0.1) : Math.max(0, 1 - (t - 301) * 0.6);
            myBeam.material.opacity = 0.5 * on; myTail.material.opacity = 0.26 * Math.max(on, 0.25);
        }
        if (st.shake) shakeEnd = nowClock + 0.4;
        return { dist, speed, kind: kindHere, wall, white, gust, stall, shake: Math.max(0, shakeEnd - nowClock) };
    }

    // 판 시작 전: 모든 재질을 한 번 그려 셰이더를 미리 준비(장면이 바뀔 때 멈칫 없게)
    function prepare(renderer, camera) {
        for (const k in B) B[k].all();
        for (const g of gant) g.g.visible = true;
        house.visible = dead.visible = true;
        renderer.compile(scene, camera);
        renderer.render(scene, camera);
        for (const k in B) { B[k].reset(); B[k].flush(); }
        for (const g of gant) g.g.visible = false;
        house.visible = dead.visible = false;
    }
    function setQuality(q) {   // 0 보통 · 1 눈 절반 · 2 눈 1/4 + 먼 도시 끔
        quality = q;
        snN = Math.round((opts.lite ? 450 : SN_MAX) / (q >= 2 ? 4 : q >= 1 ? 2 : 1));
        sGeo.setDrawRange(0, snN);
        sil.visible = silGlow.points.visible = q < 2;
    }
    if (opts.lite) setQuality(0);

    return { root, update, prepare, setQuality, carLights, get quality() { return quality; }, distAt, speedAt, stopDist, kindAt };
}

window.buildLastrideWorld = buildLastrideWorld;
window.LR_WORLD = { LANES, ROAD_W, speedAt, distAt, timeAtDist, kindAt };
})();
