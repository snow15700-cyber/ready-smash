/* 18-neon-city.js — '네온 출근길'(옛 가제 출근길 외전) 네온 도시 배경 (1단계 시안)
   참고 그림: 사용자가 준 AI 그림(12/6) — 네온 고가도로 + 낮은 폴리곤 빌딩 + 네온 간판 + 하늘 격자 + 먼 산.
   three.js r128 (09시 원래 엔진) · THREE만 씀 → 시안 페이지(neon.html)와 나중에 게임에서 같이 씀.
   ⚠️ 길게 뻗은 물체(도로·벽·띠·땅)는 길이 방향으로 잘게 나눠 둠 — 굽은 길(19-curve-road.js)은 꼭짓점만 휘어서.
   좌표: 게임과 같음 — 도로 가운데 x 0, 4차선 폭 24, 차는 -z로 달림(배경이 +z로 흐름). 도로 바닥 y 0.
   docs/dev/commute/gaiden.md */
(function () {
const ROAD_W = 24, LANE_W = ROAD_W / 4;
const SPAN = 520;            // 되풀이해도 티 안 나는 것(땅·기둥·가로등·터널·다리)이 한 바퀴 도는 길이. 건물·간판은 섞음(mix)
const Z_NEAR = 50;
const BPM = 113.2, BEAT0 = 0.085;   // 곡 'Neon Synthwave Drive' 분석값 (gaiden.md 2장)

// 색 안 — 주소 ?pal=1|2|3 (탁구 🌃 사이버펑크 옥상 PALETTES와 같은 이름·같은 계열)
const NEON_PALETTES = {
    1: { name: '보라 밤', sky: ['#9a6ae0', '#6a4ccc', '#3f2f9a', '#2a2275'], fog: '#4a3a9e', grid: 'rgba(170,200,255,0.30)',
         wall: [0x3b3f86, 0x463a8c, 0x2f3a7a, 0x4a3f96], deck: 0x2c2a66, under: 0x24224f, ground: 0x2c2766, hemi: [0xc2b4ff, 0x4a3a8a, 1.35], mtn: '#2b2470', sun: false },
    2: { name: '남색 밤', sky: ['#5a7ae0', '#3f5cc4', '#2a3794', '#1b246c'], fog: '#2f4196', grid: 'rgba(150,210,255,0.32)',
         wall: [0x2f4385, 0x34388c, 0x263a7a, 0x3a4296], deck: 0x232c62, under: 0x1d244f, ground: 0x232c66, hemi: [0xa9c2ff, 0x33407a, 1.4], mtn: '#1f2a6e', sun: false },
    3: { name: '분홍 노을 밤', sky: ['#ff8ac8', '#c862c8', '#6e40b0', '#2e2280'], fog: '#7048a8', grid: 'rgba(255,190,240,0.30)',
         wall: [0x4a3f88, 0x5a3a8c, 0x3d3a7a, 0x5e3f96], deck: 0x35296a, under: 0x2a214f, ground: 0x352766, hemi: [0xe0b8ff, 0x5a3a8a, 1.35], mtn: '#3a2480', sun: true },
};
const NEON = { pink: '#ff4fd8', cyan: '#4ff3ff', violet: '#b18cff', orange: '#ffb15a', blue: '#5aa8ff' };

// 같은 배치가 나오게 (색 안을 바꿔도 건물 자리는 그대로)
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

// 하늘: 위 → 지평선 그라데이션 + 오른쪽 위 격자 + 별 (+ 3안은 줄무늬 해)
function skyTex(p) {
    return canvasTex(1024, 1024, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, p.sky[3]); gr.addColorStop(0.45, p.sky[2]); gr.addColorStop(0.78, p.sky[1]); gr.addColorStop(1, p.sky[0]);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const r = seeded(7);
        for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.6, 2, 2); }
        // 격자 (참고 그림 오른쪽 위)
        g.strokeStyle = p.grid; g.lineWidth = 2;
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.62); g.stroke(); }
        for (let y = 0; y <= h * 0.62; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        const fade = g.createLinearGradient(0, h * 0.4, 0, h * 0.65);
        fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, p.sky[1]);
        g.fillStyle = fade; g.fillRect(0, h * 0.4, w, h * 0.25);
    });
}

// 빌딩 앞면 그림: 남색 벽 + 네온 테두리 칸·꽉 찬 빛 칸·가로 띠 (shadowBlur로 빛 번짐까지 그림 → 효과 없이도 빛나 보임)
function facadeTex(seed, wallHex) {
    const r = seeded(seed);
    return canvasTex(256, 512, (g, w, h) => {
        g.fillStyle = wallHex; g.fillRect(0, 0, w, h);
        // 은은한 창 줄 (어둡지 않게: 벽보다 살짝 밝은 칸)
        g.fillStyle = 'rgba(255,255,255,0.06)';
        for (let y = 20; y < h; y += 34) for (let x = 14; x < w - 20; x += 40) if (r() < 0.6) g.fillRect(x, y, 24, 18);
        const cols = [NEON.pink, NEON.cyan, NEON.violet, NEON.orange, NEON.blue];
        const pick = () => cols[Math.floor(r() * cols.length)];
        const n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
            const c = pick(), kind = r();
            const bw = 50 + r() * 140, bh = 40 + r() * 150, x = 10 + r() * (w - bw - 20), y = 10 + r() * (h - bh - 20);
            g.shadowColor = c; g.shadowBlur = 24;
            if (kind < 0.45) {        // 테두리만 (참고 그림 분홍 네모)
                g.strokeStyle = c; g.lineWidth = 8; g.strokeRect(x, y, bw, bh); g.strokeRect(x, y, bw, bh);
                g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.strokeRect(x, y, bw, bh);
            } else if (kind < 0.75) { // 꽉 찬 전광판 (보라·하늘)
                g.fillStyle = c; g.globalAlpha = 0.9; g.fillRect(x, y, bw, bh); g.globalAlpha = 1;
                g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 6, y + 6, bw - 12, bh * 0.25);
            } else {                  // 가로 띠
                g.fillStyle = c; g.fillRect(0, y, w, 7); g.fillRect(0, y, w, 7);
                g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(0, y + 2, w, 2);
            }
            g.shadowBlur = 0;
        }
    });
}

function glowTex() {
    return canvasTex(128, 128, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
}
// 가로로 흐릿한 띠 (네온 선의 번짐)
function bandTex() {
    return canvasTex(64, 4, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
}
// 길이 방향으로 꼬리가 사라지는 빛 줄기
function trailTex() {
    return canvasTex(8, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
}

// 젖은 도로 반사 줄기: 길이 방향(v)으로 한쪽 끝이 밝고 멀어질수록 흐려짐, 옆(u)은 부드러운 가장자리
function streakTex() {
    return canvasTex(32, 256, (g, w, h) => {
        for (let y = 0; y < h; y++) {
            const k = Math.pow(1 - y / h, 1.4) * (0.55 + 0.45 * Math.sin(y * 0.21) * Math.sin(y * 0.057));   // 물결에 흔들린 듯 끊김
            const gr = g.createLinearGradient(0, 0, w, 0);
            gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${Math.max(0, k).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(0, y, w, 1);
        }
    });
}
function buildNeonCity(scene, palKey, opts = {}) {   // opts.calm = 배경 한 톤 낮춤(간판 빛·빛 줄기 줄임, 시안 C) · opts.wet = 젖은 도로 반사(G)
    const p = NEON_PALETTES[palKey] || NEON_PALETTES[1];
    const root = new THREE.Group(); scene.add(root);
    const scrollers = [];          // { obj, z0 } — 매 프레임 +z로 흐르고 SPAN마다 되돌아감
    const mix = RoadMix({ base: 80, far: 470, seg: 104, n: 10 }), mixed = [];   // 건물·간판: 1040m를 104m 토막 10개로 섞음 (06c-road-mix.js)
    let from = 0;                  // 지금 짓는 건물의 z (딸린 것들이 같은 토막을 따라가게)
    const addMix = o => { into.add(o); mix.ride(o, from); mixed.push(o); return o; };
    const old = [];                // '높음' 그래픽(32-neon-hi.js)이 대신하는 것: 도로 면·벽·산·해·광택
    const pulseMats = [];          // 박자에 맞춰 밝아지는 재질 { mat, base, amp }
    const r = seeded(12345);
    let into = root;   // 빌딩 쪽은 deco 묶음에 넣음 → 장면(F)이 바뀔 때 통째로 숨김
    const add = (o, scroll) => { into.add(o); if (scroll) scrollers.push({ obj: o, z0: o.position.z }); return o; };
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
    const additive = (c, opacity, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

    const skyT = skyTex(p), fogObj = new THREE.Fog(p.fog, 60, 430);
    const applyEnv = () => { scene.background = skyT; scene.fog = fogObj; };   // 게임에서 코스를 바꿀 때 다시 부름
    applyEnv();
    const hemi = new THREE.HemisphereLight(p.hemi[0], p.hemi[1], p.hemi[2]); root.add(hemi);
    const dir = new THREE.DirectionalLight(0xffc8f0, 0.6); dir.position.set(30, 40, 20); root.add(dir);

    // ---- 먼 산 (지평선, 네온 능선) ----
    // 하늘 쪽(산·해)은 굽은 길 효과에서 뺌(userData.curved = 이미 처리함 표시) + 게임 카메라가 그리는 600m 안에 둠
    //  (12/6 🐞 해가 보였다 안 보였다: 652m에 있어서 길이 굽을 때만 600m 안으로 당겨져 보였음)
    const mtnMat = basic(p.mtn, { fog: false }); mtnMat.userData.curved = true;
    const ridge = [];
    for (let i = 0; i <= 24; i++) ridge.push([-700 + i * 60, 30 + r() * 70 + (i % 3 === 0 ? 40 : 0)]);
    const sh = new THREE.Shape(); sh.moveTo(-700, -20); ridge.forEach(([x, y]) => sh.lineTo(x, y)); sh.lineTo(740, -20);
    const mtn = new THREE.Mesh(new THREE.ShapeGeometry(sh), mtnMat); mtn.position.set(0, -25, -540); root.add(mtn); old.push(mtn);
    const edgePts = ridge.map(([x, y]) => new THREE.Vector3(x, y, 0.5));
    const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgePts), (() => { const m = new THREE.LineBasicMaterial({ color: NEON.violet, fog: false }); m.userData.curved = true; return m; })());
    mtn.add(edge);
    if (p.sun) {   // 3안: 줄무늬 해 (신스웨이브)
        const sunT = canvasTex(256, 256, (g, w) => {
            const gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, '#ffe46a'); gr.addColorStop(1, '#ff4fa8');
            g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
            g.globalCompositeOperation = 'destination-out';
            for (let i = 0; i < 7; i++) { const y = w * 0.55 + i * 16; g.fillRect(0, y, w, 3 + i * 1.6); }
        });
        const sun = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), new THREE.MeshBasicMaterial({ map: sunT, transparent: true, fog: false, depthWrite: false }));
        sun.material.userData.curved = true;
        sun.position.set(52, 34, -555); root.add(sun); old.push(sun); sun.renderOrder = -1;
    }

    // ---- 고가도로 (상판 + 밑 기둥 + 양쪽 낮은 벽) ----
    // 도로 면은 빛을 안 받는 색(Basic) → 조명이 세도 바닥이 하얗게 뜨지 않고 네온 선이 또렷함. 옆면은 조명 받음
    const deckMat = new THREE.MeshLambertMaterial({ color: p.under }), topMat = basic(opts.wet ? new THREE.Color(p.deck).multiplyScalar(0.72) : p.deck);   // 젖은 길은 조금 어둡게 → 반사가 돋보임
    const deck = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 3, 1.6, 900, 1, 1, 150), [deckMat, deckMat, topMat, deckMat, deckMat, deckMat]);
    deck.position.set(0, -0.8, -300); root.add(deck); old.push(deck);
    const underMat = new THREE.MeshLambertMaterial({ color: p.under });
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(6, 30, 3), underMat); pil.position.set(0, -16.6, z); add(pil, true);
    }
    const wallMat = new THREE.MeshLambertMaterial({ color: p.under });
    [-1, 1].forEach(sd => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 900, 1, 1, 150), wallMat); w.position.set(sd * (ROAD_W / 2 + 1.1), 0.5, -300); root.add(w); old.push(w);
        // 벽 위 네온 띠 (하늘색)
        const stripM = basic(NEON.cyan); pulseMats.push({ mat: stripM, kind: 'color', base: new THREE.Color(NEON.cyan), amp: 0.5 });
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 900, 1, 1, 150), stripM); s.position.set(sd * (ROAD_W / 2 + 1.1), 1.05, -300); root.add(s);
        const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 900, 1, 150), additive(NEON.cyan, 0.35, bandTex())); sg.rotation.x = -Math.PI / 2; sg.position.set(sd * (ROAD_W / 2 + 0.2), 0.03, -300); root.add(sg);
        pulseMats.push({ mat: sg.material, kind: 'opacity', base: 0.35, amp: 0.35 });
    });

    // ---- 차선 (네온): 가장자리 = 하늘색 실선, 가운데 3줄 = 분홍·보라 점선(흐름이 보이게) ----
    const laneGroup = new THREE.Group(); root.add(laneGroup);
    const dashCols = [NEON.pink, NEON.violet, NEON.pink];
    for (let l = 1; l <= 3; l++) {
        const x = l * LANE_W - ROAD_W / 2, col = dashCols[l - 1];
        const core = basic(0xffffff), tintMat = basic(col), glow = additive(col, 0.55, bandTex());
        pulseMats.push({ mat: glow, kind: 'opacity', base: 0.55, amp: 0.45 });
        for (let i = 0; i < 36; i++) {
            const c = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 6), core); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.04, -i * 15); laneGroup.add(c);
            const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6.6), glow); gl.rotation.x = -Math.PI / 2; gl.position.set(x, 0.03, -i * 15); laneGroup.add(gl);
            const tint = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 6.2), tintMat); tint.rotation.x = -Math.PI / 2; tint.position.set(x, 0.035, -i * 15); laneGroup.add(tint);
        }
    }
    [-1, 1].forEach(sd => {
        const x = sd * (ROAD_W / 2 - 0.4);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 900, 1, 150), basic(NEON.cyan)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, -300); root.add(m);
    });

    // ---- 도로 위 빛 줄기 (참고 그림의 긴 색 선) — 차선 판단을 방해하지 않게 옅게 ----
    const trailT = trailTex(), trails = [];
    for (let i = 0; i < 18; i++) {
        const col = [NEON.cyan, NEON.pink, NEON.violet][i % 3];
        const len = 30 + r() * 50;
        const t = new THREE.Mesh(new THREE.PlaneGeometry(0.22, len), additive(col, 0.5, trailT));
        t.rotation.x = -Math.PI / 2; t.position.set(-ROAD_W / 2 + 1 + r() * (ROAD_W - 2), 0.05, Z_NEAR - r() * SPAN);
        t.userData.v = 40 + r() * 80; t.visible = !opts.calm; root.add(t); trails.push(t);
    }

    // ---- 빌딩 (왼쪽 = 고가도로 옆으로 높이 솟음, 오른쪽 = 아래 시내에서 올라옴) ----
    const deco = new THREE.Group(); root.add(deco); into = deco;
    const facades = [];
    for (let i = 0; i < 10; i++) facades.push(facadeTex(100 + i * 31, '#' + new THREE.Color(p.wall[i % p.wall.length]).getHexString()));
    const sideMats = p.wall.map(c => new THREE.MeshLambertMaterial({ color: c }));
    const roofMat = new THREE.MeshLambertMaterial({ color: p.under });
    const FB = opts.calm ? 0.55 : 0.82;
    const faceMats = facades.map(t => { const m = basic(0xffffff, { map: t }); pulseMats.push({ mat: m, kind: 'gray', base: FB, amp: 0.18 }); return m; });
    const GROUND_Y = -32;
    // 땅: 40m 조각으로 흐름 (장면(F)이 바뀔 때 조각마다 숨길 수 있게)
    const groundMat = new THREE.MeshLambertMaterial({ color: p.ground });
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {
        const gt = new THREE.Mesh(new THREE.PlaneGeometry(900, 40, 8, 5), groundMat);
        gt.rotation.x = -Math.PI / 2; gt.position.set(0, GROUND_Y, z - 20); add(gt, true);
    }
    const glowT = glowTex();

    // ---- 젖은 도로 반사 (opts.wet, G안 12/6): 옆 빌딩 네온이 도로 가장자리에 길게 비침 + 먼 해가 가운데에 비침 ----
    const wetMats = [], streakT = opts.wet ? streakTex() : null, rw = seeded(777);   // 반사는 따로 셈 → 빌딩 배치 그대로
    const wetMat = col => { const m = additive(col, 0.3, streakT); wetMats.push(m); return m; };
    const wetPal = [wetMat(NEON.pink), wetMat(NEON.cyan), wetMat(NEON.violet), wetMat(NEON.orange)];
    function reflect(sd, z, top) {
        const L = Math.min(42, Math.max(14, (top - GROUND_Y) * 0.55)), n = 1 + (rw() < 0.5 ? 1 : 0);
        for (let i = 0; i < n; i++) {
            const w = 1.3 + rw() * 2.4;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, L, 1, Math.ceil(L / 8)), wetPal[Math.floor(rw() * wetPal.length)]);
            m.rotation.x = -Math.PI / 2;   // 눕힘: 텍스처 위쪽(밝은 끝)이 -z(먼 쪽 = 빌딩 쪽)
            m.position.set(sd * (ROAD_W / 2 - 0.8 - rw() * 4.5), 0.025, z + L / 2 - 2);
            addMix(m);
        }
    }
    if (opts.wet) {   // 먼 도로 광택: 젖은 길은 멀리 볼수록 하늘이 강하게 비침 (흐르지 않음 = 하늘이라서)
        const sheenT = canvasTex(4, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
        const sheen = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 400, 1, 50), additive(p.sky[0], 0.22, sheenT)); sheen.material.userData.k = 0.6;
        sheen.rotation.x = -Math.PI / 2; sheen.position.set(0, 0.02, -40 - 200); root.add(sheen); old.push(sheen); wetMats.push(sheen.material);
    }
    const dotMats = {};   // 옥상 점: 같은 색끼리 재질을 같이 씀 (합쳐 그리기)
    function building(sd, x, z, w, d, top) {
        const h = top - GROUND_Y;
        if (opts.wet && (sd < 0 ? Math.abs(x) < ROAD_W / 2 + 40 : top > 0) && rw() < 0.8) reflect(sd, z, top);
        const side = sideMats[Math.floor(r() * sideMats.length)], face = faceMats[Math.floor(r() * faceMats.length)];
        // 박스 면 순서: +x, -x, +y, -y, +z, -z → 도로 쪽 면과 앞(+z) 면에 네온 그림
        const mats = sd < 0 ? [face, side, roofMat, roofMat, face, side] : [side, face, roofMat, roofMat, face, side];
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
        b.position.set(x, GROUND_Y + h / 2, z); addMix(b);
        // 옥상 작은 상자 + 가끔 네온 점
        if (r() < 0.6) { const c = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 2 + r() * 3, d * 0.4), side); c.position.set(x + (r() - 0.5) * w * 0.3, top + 1.5, z); addMix(c); }
        if (r() < 0.35) {
            const col = [NEON.pink, NEON.cyan, NEON.violet][Math.floor(r() * 3)];
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
            s.scale.set(6, 6, 1); s.position.set(x, top + 4, z); addMix(s);
            const dot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.4), dotMats[col] || (dotMats[col] = basic(col))); dot.position.set(x, top + 4, z); addMix(dot);
        }
    }
    // 왼쪽: 도로 바로 옆 앞줄(높음) + 뒷줄(더 높음)
    mix.row(r, 5, 12, 22, 1, 4, (z, d) => {
        const w = 12 + r() * 8; from = z;
        building(-1, -(ROAD_W / 2 + 12 + w / 2 + r() * 4), z, w, d, 8 + r() * 32);
        if (r() < 0.8) { const w2 = 14 + r() * 10; building(-1, -(ROAD_W / 2 + 30 + w2 / 2 + r() * 6), z - r() * 6, w2, 12 + r() * 8, 30 + r() * 50); }
    });
    // 오른쪽: 고가도로보다 낮은 건물이 대부분 (참고 그림처럼 길 너머가 트임) + 가끔 높은 것
    mix.row(r, 5, 12, 24, 2, 6, (z, d) => {
        const w = 12 + r() * 10, tall = r() < 0.3; from = z;
        building(1, ROAD_W / 2 + 12 + w / 2 + r() * 8, z, w, d, tall ? 6 + r() * 20 : -16 + r() * 12);
        if (r() < 0.6) { const w2 = 14 + r() * 10; building(1, ROAD_W / 2 + 48 + w2 / 2 + r() * 10, z - r() * 6, w2, 12 + r() * 8, r() * 30); }
    });

    into = root;
    // ---- 하늘을 나는 차 (빛 꼬리) ----
    const flyers = [];
    for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 4.4), new THREE.MeshLambertMaterial({ color: 0xe6e8ff })); g.add(body);
        const col = i % 2 ? NEON.pink : NEON.cyan;
        const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 26), additive(col, 0.7, trailT)); tail.rotation.x = -Math.PI / 2; tail.position.z = 15; g.add(tail);
        const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lamp.scale.set(4, 4, 1); lamp.position.z = 2.4; g.add(lamp);
        g.position.set((i % 2 ? 1 : -1) * (30 + r() * 50), 28 + r() * 30, Z_NEAR - r() * SPAN);
        g.userData.v = 20 + r() * 40 * (i % 3 === 0 ? -1 : 1);   // 몇 대는 반대로
        if (g.userData.v < 0) g.rotation.y = Math.PI;
        root.add(g); flyers.push(g);
    }

    // 곡 세기(0~1, H안): 세질수록 간판 밝게 · 빛 줄기 · 반사 · 박자 '쿵'도 크게
    let energy = 0.5, pulse = 0;
    const fogBase = fogObj.color.clone(), fogHot = new THREE.Color('#b25cc4');
    function setEnergy(k) { energy = Math.max(0, Math.min(1, k)); }
    function update(dt, speed, musicTime) {
        const dz = speed * dt; mix.move(dz);
        laneGroup.position.z = (laneGroup.position.z + dz) % 15;
        scrollers.forEach(s => {
            let z = s.obj.position.z + dz;
            if (z > Z_NEAR + 30) z -= SPAN;
            s.obj.position.z = z;
        });
        trails.forEach(t => { t.position.z += (speed + t.userData.v) * dt * 0.6; if (t.position.z > Z_NEAR + 40) t.position.z -= SPAN; });
        flyers.forEach(f => { f.position.z += (speed * 0.5 + f.userData.v) * dt; if (f.position.z > Z_NEAR + 60) f.position.z -= SPAN; if (f.position.z < Z_NEAR - SPAN) f.position.z += SPAN; });
        // 박자: 음악 시간이 있으면 박마다 '쿵' (첫 박·셋째 박이 더 셈 — 이 곡은 킥이 1·3박)
        if (musicTime != null) {
            const b = (musicTime - BEAT0) * BPM / 60;
            if (b >= 0) { const ph = b - Math.floor(b), strong = Math.floor(b) % 2 === 0 ? 1 : 0.55; pulse = strong * Math.exp(-ph * 7); }
        } else pulse *= Math.exp(-dt * 6);
        const E = energy, amp = 0.6 + 0.8 * E;
        if (opts.calm) {
            trails.forEach(t => { t.visible = E > 0.55; t.material.opacity = 0.5 * Math.min(1, (E - 0.55) * 3); });
            fogObj.color.copy(fogBase).lerp(fogHot, E * 0.45);
        }
        wetMats.forEach(m => { m.opacity = (m.userData.k || 1) * (0.34 + 0.3 * E) * (1 + 0.6 * pulse); });
        pulseMats.forEach(pm => {
            const base = pm.kind === 'gray' && opts.calm ? FB + (0.92 - FB) * E : pm.base;
            const k = base + pm.amp * amp * pulse;
            if (pm.kind === 'opacity') pm.mat.opacity = k;
            else if (pm.kind === 'gray') pm.mat.color.setScalar(k);
            else pm.mat.color.copy(pm.base).multiplyScalar(1 + pm.amp * amp * pulse);
        });
    }
    function dispose() { scene.remove(root); }
    const decoList = scrollers.filter(t => t.obj.parent === deco).map(t => t.obj).concat(mixed);   // 장면(F)이 하나씩 숨기는 물체
    const roadList = scrollers.filter(t => t.obj.parent === root).map(t => t.obj);   // 늘 보이는 것(고가 기둥)
    return { root, mix, old, hemi, deco, decoList, roadList, laneGroup, update, dispose, applyEnv, setEnergy, get energy() { return energy; }, get pulse() { return pulse; }, fog: fogObj, palette: p };
}

window.NEON_PALETTES = NEON_PALETTES;
// 장면(22-gaiden-scenes.js)이 같이 쓰는 도구
window.NEON_KIT = { ROAD_W, SPAN, Z_NEAR, NEON, seeded, canvasTex, glowTex, facadeTex, streakTex };
window.buildNeonCity = buildNeonCity;
window.NEON_BEAT = { BPM, BEAT0 };
})();
