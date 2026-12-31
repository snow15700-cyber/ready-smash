/* 22-gaiden-scenes.js — '네온 출근길'(옛 가제 출근길 외전) F안: 곡 구간마다 바뀌는 풍경 (시안, 12/6)
   네온 도시(18)의 도로·하늘은 그대로 두고, 길 옆 꾸밈만 장면마다 바꿈.
     city     노을 고가도로 (지금 모습 — 18번의 deco 묶음)
     tunnel   빛 터널: 박마다 빛 고리가 번쩍, 벽·천장 네온 줄
     bridge   바다 위 다리: 큰 주탑·케이블 · 아래 밤바다 + 먼 시내 불빛 반사
     downtown 전광판 도심: 바짝 붙은 높은 빌딩 · 큰 전광판 · 세로 한글 간판 · 도로 위 표지판
   만들기: buildGaidenScene(kind, city) → { root, update(dz, pulse, energy, beat), fog?, bg? }
   땅·터널·다리는 SPAN(520m)마다 되돌아가며 흐르고, 건물·간판은 토막을 섞음(city.mix). 길게 뻗은 것은 굽은 길(19)을 위해 길이 방향으로 잘게 나눔.
   docs/dev/commute/gaiden.md 3-8장 */
(function () {
const { ROAD_W, SPAN, Z_NEAR, NEON, seeded, canvasTex, glowTex, facadeTex } = NEON_KIT;
const HALF = ROAD_W / 2;
const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
const additive = (c, opacity, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const LONG = (w, h, segX = 1) => new THREE.BoxGeometry(w, h, 900, segX, 1, 150);   // 900m 길이(굽게 150조각)

// 흐르는 물체 묶음: 매 프레임 dz만큼 다가오고 지나가면 SPAN만큼 뒤로
function scroller() {
    const list = [];
    return {
        list,
        add(o) { list.push(o); return o; },
        tick(dz) { list.forEach(o => { if (o.userData.home !== undefined) return; let z = o.position.z + dz; if (z > Z_NEAR + 30) z -= SPAN; o.position.z = z; }); },
    };
}
// 글자 전광판 그림
function signTex(lines, color, bg, w = 512, h = 256, vertical = false) {
    return canvasTex(w, h, (g) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.strokeStyle = color; g.lineWidth = 10; g.shadowColor = color; g.shadowBlur = 22; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
        const font = s => `900 ${s}px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
        if (vertical) {
            const ch = [...lines[0]], sz = Math.min(w * 0.7, (h - 40) / ch.length * 0.9);
            g.font = font(sz);
            ch.forEach((c, i) => { const y = 20 + (h - 40) * (i + 0.5) / ch.length; g.fillText(c, w / 2, y); g.fillText(c, w / 2, y); });
        } else {
            const sz = Math.min(h * 0.62 / lines.length, (w - 70) / Math.max(...lines.map(l => [...l].length)) / 0.95);
            g.font = font(sz);
            lines.forEach((l, i) => { const y = h * (i + 0.5) / lines.length + 4; g.fillText(l, w / 2, y); g.fillText(l, w / 2, y); });
        }
    });
}

/* ---------- 빛 터널 ---------- */
function buildTunnel(city) {
    const root = new THREE.Group(), sc = scroller(), H = 13;
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x1a1240 });
    const stripC = basic(NEON.cyan), stripP = basic(NEON.pink), stripV = basic(NEON.violet);
    // 15m 조각 하나 = 벽 둘 + 천장 + 긴 네온 줄 (조각마다 흐르고, 장면이 바뀔 때 조각마다 숨김)
    const SEG = 15, seg = (w, h) => new THREE.BoxGeometry(w, h, SEG, 1, 1, 2);
    function segment(g) {
        [-1, 1].forEach(sd => { const w = new THREE.Mesh(seg(1, H), wallMat); w.position.set(sd * (HALF + 3), H / 2, -SEG / 2); g.add(w); });
        const ceil = new THREE.Mesh(seg(ROAD_W + 7, 1), wallMat); ceil.position.set(0, H + 0.5, -SEG / 2); g.add(ceil);
        [[-1, 3, stripC], [1, 3, stripC], [-1, 9, stripP], [1, 9, stripP]].forEach(([sd, y, m]) => { const t = new THREE.Mesh(seg(0.15, 0.25), m); t.position.set(sd * (HALF + 2.4), y, -SEG / 2); g.add(t); });
        [-4, 4].forEach(x => { const t = new THREE.Mesh(seg(0.3, 0.12), stripV); t.position.set(x, H - 0.1, -SEG / 2); g.add(t); });
    }
    // 빛 고리: 15m마다 (벽 + 천장을 감싸는 네모 테), 4개마다 색이 바뀌고 박마다 번쩍
    const ringMats = [basic(NEON.pink), basic(NEON.cyan), basic(NEON.violet), basic(NEON.orange)];
    const ringBase = ringMats.map(m => m.color.clone());
    const glowMat = ringMats.map(m => additive(m.color, 0.35));
    for (let i = 0, z = Z_NEAR; z > Z_NEAR - SPAN; i++, z -= 15) {
        const g = new THREE.Group(), m = ringMats[Math.floor(i / 2) % 4], gm = glowMat[Math.floor(i / 2) % 4];
        segment(g);
        [-1, 1].forEach(sd => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.5), m); b.position.set(sd * (HALF + 2.3), H / 2, 0); g.add(b); });
        const top = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 5, 0.5, 0.5), m); top.position.set(0, H - 0.2, 0); g.add(top);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W + 6, 2.4), gm); halo.position.set(0, H - 0.6, 0.3); g.add(halo);
        // 바닥에 비친 고리 (젖은 길)
        const refl = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 1.4), gm); refl.rotation.x = -Math.PI / 2; refl.position.set(0, 0.03, 0); g.add(refl);
        g.position.z = z; root.add(g); sc.add(g);
    }
    return {
        root, items: sc.list, fog: { color: '#2a1850', near: 30, far: 330 },
        update(dz, pulse, E) {
            sc.tick(dz);
            const k = 0.55 + (0.3 + 0.4 * E) * pulse;
            ringMats.forEach((m, i) => m.color.copy(ringBase[i]).multiplyScalar(k));
            glowMat.forEach(m => { m.opacity = 0.12 + 0.35 * pulse; });
        },
    };
}

/* ---------- 바다 위 다리 ---------- */
function buildBridge(city) {
    const root = new THREE.Group(), sc = scroller(), r = seeded(4242), SEA_Y = -30;
    // 밤바다 + 반짝이는 물결 줄
    const seaT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#1a1650'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${150 + r() * 100},${120 + r() * 80},255,${0.08 + r() * 0.2})`; g.fillRect(r() * w, r() * h, 8 + r() * 30, 1.5); }
    });
    seaT.wrapS = seaT.wrapT = THREE.RepeatWrapping; seaT.repeat.set(6, 0.4);
    const seaMat = new THREE.MeshBasicMaterial({ map: seaT });
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {   // 40m 조각 (흐르면서 장면마다 숨김)
        const t = new THREE.Mesh(new THREE.PlaneGeometry(1400, 40, 8, 5), seaMat); t.rotation.x = -Math.PI / 2; t.position.set(0, SEA_Y, z - 20); root.add(t); sc.add(t);
    }
    // 먼 시내 불빛 (지평선) + 바다에 비친 불빛 기둥
    const skyline = canvasTex(1024, 256, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        for (let x = 0; x < w; ) {
            const bw = 14 + r() * 36, bh = 30 + r() * 180 * (0.4 + 0.6 * Math.sin(x / w * Math.PI));
            g.fillStyle = '#2a2070'; g.fillRect(x, h - bh, bw, bh);
            for (let y = h - bh + 6; y < h - 4; y += 8) for (let xx = x + 3; xx < x + bw - 4; xx += 6) if (r() < 0.35) { g.fillStyle = [NEON.pink, NEON.cyan, '#ffe0a0', NEON.violet][Math.floor(r() * 4)]; g.fillRect(xx, y, 3, 3); }
            x += bw + 2;
        }
    });
    const skyMat = new THREE.MeshBasicMaterial({ map: skyline, transparent: true, fog: false, depthWrite: false }); skyMat.userData.curved = true;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 160), skyMat); sky.position.set(-60, SEA_Y + 70, -520); root.add(sky);
    const far = [sky];
    const reflMat = new THREE.MeshBasicMaterial({ map: skyline, transparent: true, opacity: 0.35, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }); reflMat.userData.curved = true;
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(900, 160), reflMat); refl.scale.y = -1.2; refl.position.set(-60, SEA_Y - 20, -515); root.add(refl); far.push(refl);
    // 주탑 (260m마다 한 쌍) + 케이블 (탑 꼭대기 → 상판, 부채꼴)
    const towerMat = new THREE.MeshLambertMaterial({ color: 0x3a2f7a }), edgeMat = basic(NEON.cyan), capMat = basic(NEON.pink);
    const cableMat = new THREE.LineBasicMaterial({ color: NEON.cyan, transparent: true, opacity: 0.85 });
    for (let k = 0; k < 2; k++) {
        const g = new THREE.Group(), TH = 75;
        [-1, 1].forEach(sd => {
            const x = sd * (HALF + 3.5);
            const t = new THREE.Mesh(new THREE.BoxGeometry(2.6, TH + 32, 3.4), towerMat); t.position.set(x, (TH - 32) / 2, 0); g.add(t);
            [-1, 1].forEach(e => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.25, TH + 32, 0.25), edgeMat); l.position.set(x + e * 1.35, (TH - 32) / 2, 1.75); g.add(l); });
            const cap = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 3.8), capMat); cap.position.set(x, TH + 0.6, 0); g.add(cap);
            const pts = [];
            for (let j = 1; j <= 9; j++) { const dz = j * 13; [-1, 1].forEach(d => { pts.push(new THREE.Vector3(x, TH - j * 1.2, 0), new THREE.Vector3(x - sd * 0.5, 1.2, d * dz)); }); }
            g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
        });
        [20, 52].forEach(y => { const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 9, 1.6, 2.4), towerMat); beam.position.set(0, y, 0); g.add(beam); const s = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 9, 0.2, 0.2), capMat); s.position.set(0, y - 0.9, 1.25); g.add(s); });
        g.position.z = Z_NEAR - 60 - k * SPAN / 2; g.userData.alone = true; root.add(g); sc.add(g);
    }
    // 난간 가로등 (30m마다, 주황·분홍 번갈아) + 바다에 비친 빛
    const glowT = glowTex(), poleMat = new THREE.MeshLambertMaterial({ color: 0x2a2460 });
    const lampMats = [NEON.orange, NEON.pink].map(c => new THREE.SpriteMaterial({ map: glowT, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    for (let i = 0, z = Z_NEAR; z > Z_NEAR - SPAN; i++, z -= 30) [-1, 1].forEach(sd => {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 0.3), poleMat); pole.position.set(sd * (HALF + 1.6), 3.5, 0); g.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2, 0.25, 0.3), poleMat); arm.position.set(sd * (HALF + 0.7), 7, 0); g.add(arm);
        const s = new THREE.Sprite(lampMats[i % 2]); s.scale.set(5, 5, 1); s.position.set(sd * HALF, 6.8, 0); g.add(s);
        g.position.z = z; root.add(g); sc.add(g);
    });
    return {
        root, items: sc.list, far, farMats: [skyMat, reflMat], hideCity: true, fog: { color: '#5a3a9a', near: 80, far: 520 },
        update(dz, pulse, E) {
            sc.tick(dz);
            cableMat.opacity = 0.55 + 0.45 * pulse;
            reflMat.opacity = 0.25 + 0.2 * E;
        },
    };
}

/* ---------- 전광판 도심 ---------- */
const BILLBOARDS = [
    [['09:00', '지각 금지'], NEON.pink], [['출근', 'NEON'], NEON.cyan], [['SMASH!'], NEON.orange], [['HURRY', 'UP'], NEON.violet],
    [['커피', '1+1'], '#ffe46a'], [['월요일', '싫어'], NEON.blue], [['야근', 'NO'], NEON.pink], [['NEON', 'CITY'], NEON.cyan],
];
const VSIGNS = [['치킨', NEON.orange], ['노래방', NEON.pink], ['PC방', NEON.cyan], ['24시', '#ffe46a'], ['편의점', NEON.blue], ['분식', NEON.pink], ['당구장', NEON.violet], ['호텔', NEON.cyan]];
function buildDowntown(city) {
    const root = new THREE.Group(), sc = scroller(), r = seeded(9090), GY = -32, mix = city.mix;
    const facades = []; for (let i = 0; i < 6; i++) facades.push(new THREE.MeshBasicMaterial({ color: 0xa8a8b8, map: facadeTex(500 + i * 17, ['#2a2560', '#33285e', '#232657'][i % 3]) }));
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x2c2766 }), roofMat = new THREE.MeshLambertMaterial({ color: 0x221d50 });
    const bbMats = BILLBOARDS.map(([l, c]) => additive(0xffffff, 0.95, signTex(l, c, '#120a30')));
    const vMats = VSIGNS.map(([t, c]) => new THREE.MeshBasicMaterial({ map: signTex([t], c, '#140c34', 96, 320, true) }));
    const pulseMats = [];
    // 땅 (40m 조각)
    const gMat = new THREE.MeshLambertMaterial({ color: 0x1e1a48 });
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) { const t = new THREE.Mesh(new THREE.PlaneGeometry(900, 40, 8, 5), gMat); t.rotation.x = -Math.PI / 2; t.position.set(0, GY, z - 20); root.add(t); sc.add(t); }
    // 바짝 붙은 높은 빌딩 줄 (양쪽)
    [-1, 1].forEach(sd => {
        mix.row(r, 5, 14, 24, 0.5, 2.5, (z, d) => {                 // 건물·간판은 토막을 섞음 (06c-road-mix.js)
            const put = o => { root.add(o); mix.ride(o, z); sc.list.push(o); }, w = 14 + r() * 8, top = 45 + r() * 80, h = top - GY, x = sd * (HALF + 7 + w / 2 + r() * 2);
            const face = facades[Math.floor(r() * facades.length)];
            const mats = sd < 0 ? [face, sideMat, roofMat, roofMat, face, sideMat] : [sideMat, face, roofMat, roofMat, face, sideMat];
            const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); b.position.set(x, GY + h / 2, z); put(b);
            // 큰 전광판 (도로 쪽 면)
            if (r() < 0.55) {
                const bw = Math.min(d - 2, 10 + r() * 6), bh = bw * 0.5, m = bbMats[Math.floor(r() * bbMats.length)];
                const p = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), m); p.rotation.y = -sd * Math.PI / 2; p.position.set(x - sd * (w / 2 + 0.2), 10 + r() * 30, z); put(p);
            }
            // 세로 한글 간판 (도로 쪽으로 튀어나옴)
            if (r() < 0.7) {
                const m = vMats[Math.floor(r() * vMats.length)], vh = 9 + r() * 6;
                const v = new THREE.Mesh(new THREE.BoxGeometry(0.5, vh, 2.6), [m, m, sideMat, sideMat, sideMat, sideMat]);
                v.rotation.y = Math.PI / 2; v.position.set(x - sd * (w / 2 + 1.6), 4 + vh / 2 + r() * 6, z + d * 0.3); put(v);
            }
        });
    });
    // 도로 위 초록 표지판 다리 (130m마다) — 출근길 신호등처럼 카메라 위로 지나가게 높이 달고, 가까이 오면 반투명
    //  (06-scene.js fadeTrafficLight와 같음: z -40에서 시작 → z -14에서 35%) · 표지판마다 재질을 따로 둬야 가까운 것만 반투명
    const signs = [['광화문 ↑', '네온시티 →'], ['회사 1.2km ↑', '지각 ←'], ['네온 출근길 ↑', '집 ✕']];
    const signTexs = signs.map(pair => pair.map(t => signTex([t], '#7dffb0', '#0c3a2a', 512, 160)));
    // 지나간 표지판 다리가 다시 앞에 설 때 다른 문구로 (바로 앞 것과는 다르게)
    let lastSign = 0;
    function newSign(t) { lastSign = (lastSign + 1 + Math.floor(Math.random() * (signs.length - 1))) % signs.length; t.mats.slice(1).forEach((m, i) => { m.map = signTexs[lastSign][i]; }); }
    const gantries = [], SIGN_Y = 10.4, BEAM_Y = 11.9;
    for (let k = 0; k < 4; k++) {
        const g = new THREE.Group(), mats = [];
        const gm = new THREE.MeshLambertMaterial({ color: 0x3a3470, transparent: true }); mats.push(gm);
        [-1, 1].forEach(sd => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, BEAM_Y + 0.4, 0.8), gm); p.position.set(sd * (HALF + 0.8), (BEAM_Y + 0.4) / 2, 0); g.add(p); });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 2, 0.8, 0.8), gm); beam.position.set(0, BEAM_Y, 0); g.add(beam);
        signTexs[k % signs.length].forEach((tex, i) => {
            const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true }); mats.push(m); pulseMats.push(m);
            const p = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 3), m); p.position.set((i ? 1 : -1) * 5.6, SIGN_Y, 0.5); g.add(p);
        });
        g.position.z = Z_NEAR - 40 - k * SPAN / 4; root.add(g); sc.add(g);
        g.userData.alone = true; gantries.push({ g, mats, alpha: 1, z: g.position.z });
    }
    function fadeGantry(t) {
        const z = t.g.position.z, a = z < -40 ? 1 : z > -14 ? 0.35 : 1 - 0.65 * (z + 40) / 26;
        if (Math.abs(a - t.alpha) < 0.01) return;
        t.alpha = a; t.mats.forEach(x => { x.opacity = a; x.depthWrite = a > 0.99; });
    }
    // 바닥에 비친 전광판 빛 (도로 가장자리)
    return {
        root, items: sc.list, hideCity: true, fog: { color: '#4a2f8a', near: 50, far: 400 },
        update(dz, pulse, E) {
            sc.tick(dz);
            gantries.forEach(t => { if (t.g.position.z < t.z - 100) newSign(t); t.z = t.g.position.z; fadeGantry(t); });
            bbMats.forEach(m => { m.opacity = 0.75 + 0.25 * pulse; });
            const k = 0.85 + 0.3 * pulse; pulseMats.forEach(m => m.color.setScalar(k));
        },
    };
}

function buildGaidenScene(kind, city) {
    if (kind === 'tunnel') return buildTunnel(city);
    if (kind === 'bridge') return buildBridge(city);
    if (kind === 'downtown') return buildDowntown(city);
    return { root: new THREE.Group(), items: city.decoList, update() {} };   // city = 18번 그대로 (빌딩 묶음)
}
window.buildGaidenScene = buildGaidenScene;
window.GAIDEN_SIGNS = { BILLBOARDS, VSIGNS };
window.GAIDEN_SCENES = [['city', '🌇 노을 고가도로(지금)'], ['tunnel', '🌀 빛 터널'], ['bridge', '🌉 바다 위 다리'], ['downtown', '🏙️ 전광판 도심']];
})();
