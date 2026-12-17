/* 27-lastride-scenes.js — 5번째 코스 '마지막 퇴근길' v2 (3단계 · 배경 5종 + 장면 전환 + 눈보라, 12/17)
   three.js r128 (09시 원래 엔진) · THREE만 사용.
   장면 5종 (꽁꽁 언 포스트 아포칼립스 겨울밤 · 원인 미언급 · A안 먼 빛):
     office    🏢 얼어붙은 퇴근길 (회사 거리 — 눈 덮인 갓길, 정전 빌딩, 몇 개 남은 주황 창문)
     city      🏙️ 정전된 겨울 도심 (더 어둡고 높은 정전 빌딩, 희미한 가로등)
     bridge    🌉 얼어붙은 강 대교 (탁 트인 겨울밤 + 아래 꽁꽁 언 검은 얼음 강·파란 금 — PC 와이드 확장!)
     snowfield ❄️ 눈 덮인 설원 우회로 (고요한 눈밭·기운 전봇대·반쯤 묻힌 울타리 — 엔딩 ② 우회로)
     lake      🧊 통제된 얼음 강변 지름길 (얼음판 위 파란 균열 + 건너편 그의 집 불빛 — 엔딩 ③ 지름길)
     house     🏠 그의 집 앞 눈 덮인 골목 (눈길 끝 따뜻한 노란 창문 하나 — 도착 장면)
   ⚡ 노트북 성능 규칙:
     - 실시간 조명(PointLight) 0개 · 그림자 0개
     - 모든 반복 소품 InstancedMesh 통합 (장면당 ~6~14 드로우콜)
     - 40m 조각 단위로 현재 타임라인 장면에 따라 자연스럽게 전환
   docs/dev/commute/lastride.md 5장 · 6장 3단계 */
(function () {
const ROAD_W = 24, HALF = ROAD_W / 2;
const SPAN = 480, Z_NEAR = 40, SEG = 40;
const SEG_N = Math.ceil(SPAN / SEG) + 1; // 13
const TOTAL_LEN = SEG_N * SEG;
const DEFAULT_TOTAL = 168.6;
const BLIZZ_WARN = 3.5;

function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
function noCurve(o) {
    o.traverse(n => {
        if (n.isSprite) n.userData.cpuCurve = true;
        if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => { m.userData.curved = true; });
    });
    return o;
}

function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 2;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
}

/* ---------- 공용 텍스처 (초기 1회만 생성) ---------- */
const TEX = {};

TEX.soft = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.28, 'rgba(255,255,255,0.62)');
    gr.addColorStop(0.65, 'rgba(255,255,255,0.14)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});

TEX.beam = canvasTex(128, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = 1 - y / h;
        const spread = 0.22 + 0.78 * (1 - v);
        const dx = Math.abs(x / w - 0.5) * 2 / spread;
        const a = Math.max(0, 1 - dx * dx) * Math.pow(v, 0.55) * Math.min(1, (1 - v) * 6);
        const i = (y * w + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
});

// 도로 텍스처 3종 (clear: 눈 갓길 아스팔트 / snowy: 눈 덮인 설원길 / ice: 빙판 얼음 강변)
function makeRoadTex(mode) {
    return canvasTex(256, 512, (g, w, h) => {
        const r = seeded(mode === 'ice' ? 999 : mode === 'snowy' ? 555 : 777);
        g.fillStyle = mode === 'ice' ? '#12243a' : mode === 'snowy' ? '#586982' : '#182131';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1800; i++) {
            g.fillStyle = `rgba(200,228,255,${r() * (mode === 'ice' ? 0.1 : 0.065)})`;
            g.fillRect(r() * w, r() * h, 2, 2);
        }
        if (mode === 'ice') {
            // 얼음 균열 (푸른빛 금)
            g.lineCap = 'round';
            for (let i = 0; i < 18; i++) {
                let x = r() * w, y = r() * h;
                g.strokeStyle = i < 7 ? 'rgba(135,220,255,0.62)' : 'rgba(85,165,220,0.35)';
                g.lineWidth = i < 7 ? 2.2 : 1.3;
                g.beginPath(); g.moveTo(x, y);
                for (let s = 0; s < 5; s++) { x += (r() - 0.5) * 48; y += 16 + r() * 42; g.lineTo(x, y); }
                g.stroke();
            }
            return;
        }
        const snowAmt = mode === 'snowy' ? 1.3 : 0.65;
        for (let i = 0; i < 360 * snowAmt; i++) {
            const edge = r() < 0.7;
            const x = edge ? (r() < 0.5 ? r() * 48 : w - r() * 48) : r() * w;
            g.fillStyle = `rgba(218,234,252,${edge ? 0.16 + r() * 0.34 : 0.06 + r() * 0.12})`;
            g.beginPath(); g.ellipse(x, r() * h, edge ? 3 + r() * 8 : 2 + r() * 3, edge ? 5 + r() * 14 : 3 + r() * 7, 0, 0, Math.PI * 2); g.fill();
        }
        [[0, 1], [w, -1]].forEach(([x0, sd]) => {
            const gr = g.createLinearGradient(x0, 0, x0 + sd * 36, 0);
            gr.addColorStop(0, 'rgba(220,236,252,0.95)'); gr.addColorStop(1, 'rgba(195,216,242,0)');
            g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 36), 0, 36, h);
        });
        for (let l = 0; l < 4; l++) {
            const cx = w * (l + 0.5) / 4;
            g.fillStyle = mode === 'snowy' ? 'rgba(42,54,74,0.45)' : 'rgba(8,13,24,0.48)';
            g.fillRect(cx - 14, 0, 7, h); g.fillRect(cx + 7, 0, 7, h);
        }
        if (mode === 'clear') {
            g.fillStyle = 'rgba(235,190,105,0.68)';
            g.fillRect(w / 2 - 5, 0, 3, h); g.fillRect(w / 2 + 2, 0, 3, h);
            g.fillStyle = 'rgba(220,234,252,0.62)';
            [w / 4, w * 3 / 4].forEach(x => { for (let y = 0; y < h; y += 128) g.fillRect(x - 2, y, 4, 58); });
        }
    }, true);
}
TEX.roadClear = makeRoadTex('clear');
TEX.roadSnowy = makeRoadTex('snowy');
TEX.roadIce = makeRoadTex('ice');

// 빌딩 창문 2종 (office: 주황 불빛 약간 / city: 거의 완전 정전)
function makeWinTex(litChance, seed) {
    return canvasTex(128, 256, (g, w, h) => {
        const r = seeded(seed);
        g.fillStyle = '#111929'; g.fillRect(0, 0, w, h);
        const topFrost = g.createLinearGradient(0, 0, 0, 26);
        topFrost.addColorStop(0, 'rgba(205,226,250,0.42)'); topFrost.addColorStop(1, 'rgba(205,226,250,0)');
        g.fillStyle = topFrost; g.fillRect(0, 0, w, 26);
        const cols = 4, rows = 10, cw = w / cols, ch = h / rows;
        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
            const v = r();
            if (v < litChance) g.fillStyle = v < litChance * 0.4 ? '#ffca7a' : '#ff9842';
            else if (v < litChance + 0.08) g.fillStyle = '#25354f';
            else g.fillStyle = '#090f1c';
            g.fillRect(col * cw + 5, row * ch + 6, cw - 10, ch - 11);
        }
    }, true);
}
TEX.winOffice = makeWinTex(0.14, 2026);
TEX.winCity = makeWinTex(0.04, 3030);

// 얼어붙은 강 표면 (다리 아래 · 호수 주변)
TEX.iceRiver = canvasTex(256, 256, (g, w, h) => {
    const r = seeded(411);
    g.fillStyle = '#0c1829'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
        let x = r() * w, y = r() * h;
        g.strokeStyle = i < 6 ? 'rgba(115,205,255,0.48)' : 'rgba(65,130,190,0.28)';
        g.lineWidth = i < 6 ? 2 : 1.2;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 65; y += (r() - 0.5) * 65; g.lineTo(x, y); }
        g.stroke();
    }
    for (let i = 0; i < 45; i++) {
        g.fillStyle = `rgba(195,222,248,${0.04 + r() * 0.1})`;
        g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 28, 6 + r() * 18, r() * 3, 0, Math.PI * 2); g.fill();
    }
}, true);

function glow(color, size, opacity = 1, fog = false) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX.soft, color, transparent: true, opacity,
        blending: THREE.AdditiveBlending, depthWrite: false, fog
    }));
    s.scale.set(size, size, 1);
    return s;
}
function pool(color, w, l, opacity, parent, x = 0, z = 0, y = 0.06) {
    const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, l),
        new THREE.MeshBasicMaterial({ color, map: TEX.soft, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })
    );
    m.position.set(x, y, z); m.rotation.x = -Math.PI / 2;
    if (parent) parent.add(m);
    return m;
}

/* ---------- 1. 고요한 겨울 밤하늘 + 지평선 너머의 먼 빛 (A안, 드로우콜 2) ---------- */
function buildWinterSky(parent) {
    const uniforms = {
        uTop: { value: new THREE.Color(0x040917) },
        uMid: { value: new THREE.Color(0x0e1b33) },
        uHor: { value: new THREE.Color(0x203452) },
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uBlizz: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
        uniforms, depthWrite: false, fog: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
            uniform vec3 uTop, uMid, uHor;
            uniform float uProgress, uTime, uBlizz;
            varying vec2 vUv;
            void main() {
                float y = clamp(vUv.y, 0.0, 1.0);
                vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.38, y));
                col = mix(col, uTop, smoothstep(0.30, 0.88, y));
                float wave = sin(vUv.x * 9.0 + uTime * 0.12) * 0.5 + sin(vUv.x * 16.0 - uTime * 0.08) * 0.5;
                float band = exp(-pow((y - (0.58 + wave * 0.04)) * 7.5, 2.0));
                float auroraVis = (1.0 - smoothstep(0.65, 1.0, uProgress)) * 0.12;
                col += vec3(0.32, 0.62, 0.78) * band * auroraVis;
                float pGlow = smoothstep(0.42, 1.0, uProgress);
                float cx = (vUv.x - 0.5) * 1.45;
                float horizonCore = exp(-y * (4.6 - pGlow * 1.4)) * exp(-cx * cx * 2.2);
                vec3 paleWarm = mix(vec3(0.82, 0.72, 0.68), vec3(1.0, 0.92, 0.82), smoothstep(0.75, 1.0, uProgress));
                col += paleWarm * horizonCore * pGlow * 0.78;
                float lateWash = smoothstep(0.84, 1.0, uProgress) * exp(-y * 1.9) * 0.35;
                col += vec3(0.98, 0.94, 0.88) * lateWash;
                // 눈보라 땐 하늘이 희뿌연 안개 색으로 묻힘
                col = mix(col, vec3(0.16, 0.22, 0.32), uBlizz * 0.92);
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1100, 420), mat);
    plane.position.set(0, 130, -470);
    parent.add(plane);

    const r = seeded(991);
    const starN = 110, starPos = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
        starPos[i * 3] = (r() - 0.5) * 860;
        starPos[i * 3 + 1] = 65 + r() * 215;
        starPos[i * 3 + 2] = -462;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xdceeff, size: 2.1, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
    const stars = new THREE.Points(starGeo, starMat);
    parent.add(stars);

    return { uniforms, starMat, plane, stars };
}

/* ---------- 2. ❄️ 눈송이 + 눈보라 줄눈 (풀 재사용, 드로우콜 1~2) ---------- */
function buildSnow(parent) {
    const SN = 280;
    const sPos = new Float32Array(SN * 3), sVel = new Float32Array(SN);
    const r = seeded(1225);
    for (let i = 0; i < SN; i++) {
        sPos[i * 3] = (r() - 0.5) * 78; sPos[i * 3 + 1] = r() * 28; sPos[i * 3 + 2] = -180 + r() * 204;
        sVel[i] = 0.65 + r() * 0.85;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({ map: TEX.soft, color: 0xdceeff, size: 0.62, transparent: true, opacity: 0.88, depthWrite: false, fog: true });
    const snowPts = new THREE.Points(sGeo, sMat);
    parent.add(snowPts);

    // 눈보라 때만 켜지는 바람결 줄눈 (LineSegments 1개)
    const LN = 110;
    const lPos = new Float32Array(LN * 6);
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
    const lMat = new THREE.LineBasicMaterial({ color: 0xdcecff, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const streakLines = new THREE.LineSegments(lGeo, lMat);
    streakLines.visible = false;
    parent.add(streakLines);

    const snowC0 = new THREE.Color(0xdceeff), snowC1 = new THREE.Color(0xfff1e2);

    function update(dt, dz, t, p, blizz) {
        const wind = 2.0 + blizz * 14.0;
        const fall = 3.5 + blizz * 5.0;
        for (let i = 0; i < SN; i++) {
            const j = i * 3, v = sVel[i];
            sPos[j] += (Math.sin(t * 1.3 + i) * 1.4 - wind * v) * dt;
            sPos[j + 1] -= fall * v * dt;
            sPos[j + 2] += dz * (0.82 + blizz * 0.55);
            if (sPos[j + 1] < 0.2 || sPos[j + 2] > 24 || sPos[j] < -44) {
                sPos[j] = (r() - 0.5) * 76 + 10; sPos[j + 1] = 10 + r() * 20; sPos[j + 2] = -185 + r() * 28;
            }
            if (i < LN && blizz > 0.05) {
                const q = i * 6;
                lPos[q] = sPos[j]; lPos[q + 1] = sPos[j + 1]; lPos[q + 2] = sPos[j + 2];
                lPos[q + 3] = sPos[j] + 1.4 * blizz; lPos[q + 4] = sPos[j + 1] + 0.45 * blizz; lPos[q + 5] = sPos[j + 2] - 2.4 * blizz;
            }
        }
        sGeo.attributes.position.needsUpdate = true;
        sMat.color.copy(snowC0).lerp(snowC1, smoothstep(0.6, 1.0, p));
        streakLines.visible = blizz > 0.05;
        if (streakLines.visible) {
            lGeo.attributes.position.needsUpdate = true;
            lMat.opacity = blizz * 0.55;
        }
    }
    return { snowPts, streakLines, update };
}

/* ---------- 3. 타임라인 & 장면 6종 설정 ---------- */
const LASTRIDE_SCENES = [
    ['office', '🏢 얼어붙은 퇴근길'],
    ['city', '🏙️ 정전된 도심'],
    ['bridge', '🌉 얼어붙은 강 대교'],
    ['snowfield', '❄️ 눈 덮인 우회로'],
    ['lake', '🧊 얼음 강변 지름길'],
    ['house', '🏠 그의 집'],
];
const LASTRIDE_TOURS = {
    home: [['office', 24], ['city', 24], ['bridge', 28], ['city', 26], ['bridge', 26], ['house', 40.6]],
    back: [['office', 24], ['city', 24], ['bridge', 28], ['city', 26], ['snowfield', 26], ['house', 40.6]],
    lake: [['office', 24], ['city', 24], ['bridge', 28], ['city', 26], ['lake', 66.6]],
};

// 장면별 환경값 (안개·조명·도로·교통)
const ENV = {
    office:    { fog: [0x0d182b, 48, 410], road: 'clear', traffic: true },
    city:      { fog: [0x091120, 40, 360], road: 'clear', traffic: true },
    bridge:    { fog: [0x0f1d33, 55, 450], road: 'clear', traffic: true },
    snowfield: { fog: [0x142238, 45, 390], road: 'snowy', traffic: true },
    lake:      { fog: [0x0c1b2e, 45, 420], road: 'ice',   traffic: true },
    house:     { fog: [0x121d30, 42, 380], road: 'snowy', traffic: false },
};

function makeTimeline(list, loopFrom = 0) {
    let total = 0;
    const spans = list.map(([kind, dur]) => { const s = { kind, start: total, end: total + dur }; total += dur; return s; });
    const loopLen = Math.max(1, total - loopFrom);
    function wrap(t) {
        if (total <= 0) return 0;
        if (loopFrom > 0 && t >= total) return loopFrom + ((t - loopFrom) % loopLen);
        return ((t % total) + total) % total;
    }
    function occurrence(t) {
        const m = wrap(t);
        for (let i = 0; i < spans.length; i++) if (m < spans[i].end) return spans[i];
        return spans[spans.length - 1];
    }
    return {
        total, wrap, occurrence,
        at: (t) => occurrence(t).kind,
        untilNext: () => 999,
    };
}

/* ---------- 4. 초경량 5종 배경 통합 빌더 (InstancedMesh + 조각별 장면 전환) ---------- */
function buildScenesWorld(parent) {
    const dummy = new THREE.Object3D();
    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    const unitBox = new THREE.BoxGeometry(1, 1, 1);

    // 4-1. 도로 조각 3종 (clear / snowy / ice — 40m씩 13개, 해당 장면 조각만 표시)
    const roadSegGeo = new THREE.PlaneGeometry(ROAD_W, SEG, 1, 2);
    roadSegGeo.rotateX(-Math.PI / 2);
    const makeRoadMat = (tex, col) => { const c = tex.clone(); c.needsUpdate = true; c.repeat.set(1, SEG / 20); return new THREE.MeshLambertMaterial({ map: c, color: col }); };
    const roadMats = {
        clear: makeRoadMat(TEX.roadClear, 0xb8cae2),
        snowy: makeRoadMat(TEX.roadSnowy, 0xc4d4ea),
        ice:   makeRoadMat(TEX.roadIce,   0xa8d4f2),
    };
    const roadInst = {
        clear: new THREE.InstancedMesh(roadSegGeo, roadMats.clear, SEG_N),
        snowy: new THREE.InstancedMesh(roadSegGeo, roadMats.snowy, SEG_N),
        ice:   new THREE.InstancedMesh(roadSegGeo, roadMats.ice,   SEG_N),
    };
    parent.add(roadInst.clear, roadInst.snowy, roadInst.ice);

    // 4-2. 땅 2종 (설원 바닥 / 얼음 강 바닥)
    const groundSegGeo = new THREE.PlaneGeometry(260, SEG);
    groundSegGeo.rotateX(-Math.PI / 2);
    const snowGroundInst = new THREE.InstancedMesh(groundSegGeo, new THREE.MeshLambertMaterial({ color: 0x354866 }), SEG_N);
    const iceRiverMat = new THREE.MeshLambertMaterial({ map: TEX.iceRiver, color: 0x6ea2cc });
    TEX.iceRiver.repeat.set(8, 2);
    const iceGroundInst = new THREE.InstancedMesh(groundSegGeo, iceRiverMat, SEG_N);
    parent.add(snowGroundInst, iceGroundInst);

    // 4-3. 눈 둔덕 연석 (도심/설원/집) & 다리 난간 (다리)
    const curbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.52, SEG), new THREE.MeshLambertMaterial({ color: 0x7f98ba }), SEG_N * 2);
    const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 1.35, SEG), new THREE.MeshLambertMaterial({ color: 0x455873 }), SEG_N * 2);
    parent.add(curbInst, railInst);

    // 4-4. 빌딩 (office / city 공용 InstancedMesh 3종 + 눈 지붕)
    const r = seeded(1217);
    const segProps = [];
    for (let i = 0; i < SEG_N; i++) {
        const sides = [-1, 1].map(sd => {
            const w = 10 + r() * 9, h = 14 + r() * 26, d = 18 + r() * 12;
            return { sd, w, h, d, x: sd * (HALF + 7.5 + w * 0.5 + r() * 4), dz: (r() - 0.5) * 12, lit: r() < 0.58, tilt: (r() - 0.5) * 0.24 };
        });
        segProps.push({ baseZ: Z_NEAR - i * SEG, sides, idx: i });
    }
    const bldOfficeInst = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ map: TEX.winOffice, color: 0x7c94b8 }), SEG_N * 2);
    const bldCityInst   = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ map: TEX.winCity,   color: 0x4f6280 }), SEG_N * 2);
    const roofSnowInst  = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color: 0x8ea6c7 }), SEG_N * 2);
    parent.add(bldOfficeInst, bldCityInst, roofSnowInst);

    // 4-5. 다리 주탑 & 상단 빔 (bridge 장면, 3조각마다 1쌍)
    const towerMat = new THREE.MeshLambertMaterial({ color: 0x35465e });
    const towerInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 30, 2.2), towerMat, SEG_N * 2);
    const towerTopInst = new THREE.InstancedMesh(new THREE.BoxGeometry(ROAD_W + 6, 1.6, 1.8), towerMat, SEG_N);
    parent.add(towerInst, towerTopInst);

    // 4-6. 설원 전봇대 + 반쯤 묻힌 울타리 (snowfield / house 장면)
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x3b3842 });
    const woodPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.24, 11, 5), woodMat, SEG_N * 2);
    const fenceInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 1.1, 10), new THREE.MeshLambertMaterial({ color: 0x524c54 }), SEG_N * 2);
    parent.add(woodPoleInst, fenceInst);

    // 4-7. 가로등 (office / city / bridge)
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x253247 });
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 9.5, 5), poleMat, SEG_N * 2);
    const armInst  = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), poleMat, SEG_N * 2);
    const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.22, 0.45), new THREE.MeshBasicMaterial({ color: 0xffc67a }), SEG_N * 2);
    const poolGeo  = new THREE.PlaneGeometry(10, 12); poolGeo.rotateX(-Math.PI / 2);
    const poolInst = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({
        color: 0xffa654, map: TEX.soft, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending, fog: true
    }), SEG_N * 2);
    parent.add(poleInst, armInst, lampInst, poolInst);

    // 4-8. 지평선 도시 실루엣 (office / city / bridge에서 은은히 보임)
    const silCount = 24;
    const silMat = new THREE.MeshBasicMaterial({ color: 0x0b1222, transparent: true, opacity: 1, fog: false });
    const silInst = new THREE.InstancedMesh(unitBox, silMat, silCount);
    const sr = seeded(808);
    for (let i = 0; i < silCount; i++) {
        const sx = -420 + i * 36 + (sr() - 0.5) * 10;
        const centerDip = Math.abs(sx) < 100 ? 0.45 : 1.0;
        const bw = 20 + sr() * 24, bh = (16 + sr() * 44) * centerDip;
        dummy.position.set(sx, bh * 0.5 - 4, -448);
        dummy.rotation.set(0, 0, 0); dummy.scale.set(bw, bh, 6); dummy.updateMatrix();
        silInst.setMatrixAt(i, dummy.matrix);
    }
    silInst.instanceMatrix.needsUpdate = true;
    parent.add(silInst);

    // 4-9. 🏠 그의 집 (house 장면 진입 시 멀리서 다가와 길 끝에 멈춤 · 호수 건너편 먼 불빛도 겸용)
    const houseGroup = new THREE.Group();
    const hWall = new THREE.Mesh(new THREE.BoxGeometry(11, 6.2, 8.5), new THREE.MeshLambertMaterial({ color: 0x2b242c }));
    hWall.position.y = 3.1; houseGroup.add(hWall);
    const hRoof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 4.2, 4), new THREE.MeshLambertMaterial({ color: 0xd4e4f7 }));
    hRoof.rotation.y = Math.PI / 4; hRoof.position.y = 8.1; houseGroup.add(hRoof);
    const hWinMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
    const hWin = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), hWinMat);
    hWin.position.set(2.2, 3.2, 4.3); houseGroup.add(hWin);
    const hDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.3), new THREE.MeshBasicMaterial({ color: 0x4a3324 }));
    hDoor.position.set(-2.0, 1.7, 4.3); houseGroup.add(hDoor);
    const hGlow = glow(0xffb858, 18, 0.72, false);
    hGlow.position.set(2.2, 3.4, 5.2); houseGroup.add(hGlow);
    const hPool = pool(0xffb454, 14, 16, 0.32, houseGroup, 1.5, 10, 0.08);
    houseGroup.position.set(0, 0, -280);
    houseGroup.visible = false;
    parent.add(houseGroup);

    // 강 건너편 먼 그의 집 불빛 (lake 장면에서 내내 보이지만 닿지 않음)
    const lakeBeacon = glow(0xffbe64, 12, 0.85, false);
    lakeBeacon.position.set(34, 6, -340);
    lakeBeacon.visible = false;
    parent.add(lakeBeacon);

    let scroll = 0, houseLit = 1;
    function wrapZ(z) {
        let v = z + scroll;
        const minZ = Z_NEAR - TOTAL_LEN;
        while (v > Z_NEAR + SEG) v -= TOTAL_LEN;
        while (v < minZ) v += TOTAL_LEN;
        return v;
    }

    function setHouseLight(v) {
        houseLit = clamp01(v);
        hWinMat.color.setRGB(0.18 + 0.82 * houseLit, 0.14 + 0.64 * houseLit, 0.15 + 0.28 * houseLit);
        hGlow.material.opacity = 0.72 * houseLit;
        hPool.material.opacity = 0.32 * houseLit;
    }

    function update(dz, t, sp, tl, occ) {
        scroll = (scroll + dz) % TOTAL_LEN;

        // 지평선 실루엣 투명도 (도심/다리에서 보이고 설원/호수/집에선 옅어짐)
        const aheadKind = tl.at(t + 3.2);
        const silTarget = (aheadKind === 'office' || aheadKind === 'city' || aheadKind === 'bridge') ? 0.95 : 0.22;
        silMat.opacity += (silTarget - silMat.opacity) * 0.06;

        // 조각별 장면 판단 & InstancedMesh 갱신
        for (let i = 0; i < SEG_N; i++) {
            const spg = segProps[i];
            const z = wrapZ(spg.baseZ);
            const kind = tl.at(t - z / Math.max(20, sp));
            const rType = (ENV[kind] || ENV.office).road;

            // 도로 3종
            dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.position.set(0, 0, z); dummy.updateMatrix();
            roadInst.clear.setMatrixAt(i, rType === 'clear' ? dummy.matrix : zeroM);
            roadInst.snowy.setMatrixAt(i, rType === 'snowy' ? dummy.matrix : zeroM);
            roadInst.ice.setMatrixAt(i,   rType === 'ice'   ? dummy.matrix : zeroM);

            // 땅 2종 (bridge·lake = 얼음 강, 나머지 = 설원)
            const isIceG = kind === 'bridge' || kind === 'lake';
            dummy.position.set(0, kind === 'bridge' ? -9.5 : -0.08, z); dummy.updateMatrix();
            iceGroundInst.setMatrixAt(i, isIceG ? dummy.matrix : zeroM);
            dummy.position.set(0, -0.06, z); dummy.updateMatrix();
            snowGroundInst.setMatrixAt(i, isIceG ? zeroM : dummy.matrix);

            // 다리 상단 빔 (3조각마다)
            const hasTower = kind === 'bridge' && (spg.idx % 3 === 0);
            if (hasTower) {
                dummy.position.set(0, 26, z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                towerTopInst.setMatrixAt(i, dummy.matrix);
            } else {
                towerTopInst.setMatrixAt(i, zeroM);
            }

            // 좌우 소품
            for (let s = 0; s < 2; s++) {
                const idx2 = i * 2 + s;
                const p = spg.sides[s];
                const sd = p.sd;

                // 연석 vs 다리 난간
                if (kind === 'bridge') {
                    dummy.position.set(sd * (HALF + 0.4), 0.7, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                    railInst.setMatrixAt(idx2, dummy.matrix);
                    curbInst.setMatrixAt(idx2, zeroM);
                } else if (kind === 'lake') {
                    railInst.setMatrixAt(idx2, zeroM);
                    curbInst.setMatrixAt(idx2, zeroM);
                } else {
                    dummy.position.set(sd * (HALF + 0.7), 0.24, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                    curbInst.setMatrixAt(idx2, dummy.matrix);
                    railInst.setMatrixAt(idx2, zeroM);
                }

                // 빌딩 (office / city)
                const isOff = kind === 'office', isCity = kind === 'city';
                if (isOff || isCity) {
                    const hMult = isCity ? 1.22 : 1.0;
                    const bh = p.h * hMult;
                    dummy.position.set(p.x, bh * 0.5, z + p.dz); dummy.rotation.set(0, 0, 0); dummy.scale.set(p.w, bh, p.d); dummy.updateMatrix();
                    bldOfficeInst.setMatrixAt(idx2, isOff ? dummy.matrix : zeroM);
                    bldCityInst.setMatrixAt(idx2, isCity ? dummy.matrix : zeroM);
                    dummy.position.set(p.x, bh + 0.45, z + p.dz); dummy.scale.set(p.w + 0.4, 0.9, p.d + 0.4); dummy.updateMatrix();
                    roofSnowInst.setMatrixAt(idx2, dummy.matrix);
                } else {
                    bldOfficeInst.setMatrixAt(idx2, zeroM);
                    bldCityInst.setMatrixAt(idx2, zeroM);
                    roofSnowInst.setMatrixAt(idx2, zeroM);
                }

                // 다리 주탑
                if (hasTower) {
                    dummy.position.set(sd * (HALF + 2.2), 14, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                    towerInst.setMatrixAt(idx2, dummy.matrix);
                } else {
                    towerInst.setMatrixAt(idx2, zeroM);
                }

                // 설원 전봇대 / 울타리
                if (kind === 'snowfield' || kind === 'house') {
                    if (spg.idx % 2 === 0 && sd === 1) {
                        dummy.position.set(HALF + 5.5, 5.2, z); dummy.rotation.set(0, 0, p.tilt); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                        woodPoleInst.setMatrixAt(idx2, dummy.matrix);
                    } else woodPoleInst.setMatrixAt(idx2, zeroM);
                    dummy.position.set(sd * (HALF + 2.8), 0.45, z + p.dz * 0.5); dummy.rotation.set(0, 0, p.tilt * 0.5); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                    fenceInst.setMatrixAt(idx2, dummy.matrix);
                } else {
                    woodPoleInst.setMatrixAt(idx2, zeroM);
                    fenceInst.setMatrixAt(idx2, zeroM);
                }

                // 가로등 (office·city·bridge에서 2조각마다)
                const hasLamp = (kind === 'office' || kind === 'city' || kind === 'bridge') && (spg.idx % 2 === 0);
                if (hasLamp) {
                    const px = sd * (HALF + 1.2);
                    const lit = kind === 'bridge' ? (spg.idx % 6 === 0) : (kind === 'city' ? (p.lit && spg.idx % 4 === 0) : p.lit);
                    dummy.position.set(px, 4.75, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                    poleInst.setMatrixAt(idx2, dummy.matrix);
                    dummy.position.set(px - sd * 1.2, 9.4, z); dummy.updateMatrix();
                    armInst.setMatrixAt(idx2, dummy.matrix);
                    if (lit) {
                        dummy.position.set(px - sd * 2.2, 9.25, z); dummy.updateMatrix();
                        lampInst.setMatrixAt(idx2, dummy.matrix);
                        dummy.position.set(px - sd * 2.6, 0.05, z); dummy.updateMatrix();
                        poolInst.setMatrixAt(idx2, dummy.matrix);
                    } else {
                        lampInst.setMatrixAt(idx2, zeroM);
                        poolInst.setMatrixAt(idx2, zeroM);
                    }
                } else {
                    poleInst.setMatrixAt(idx2, zeroM); armInst.setMatrixAt(idx2, zeroM);
                    lampInst.setMatrixAt(idx2, zeroM); poolInst.setMatrixAt(idx2, zeroM);
                }
            }
        }

        [roadInst.clear, roadInst.snowy, roadInst.ice, snowGroundInst, iceGroundInst,
         curbInst, railInst, bldOfficeInst, bldCityInst, roofSnowInst,
         towerInst, towerTopInst, woodPoleInst, fenceInst,
         poleInst, armInst, lampInst, poolInst].forEach(inst => { inst.instanceMatrix.needsUpdate = true; });

        // 🏠 그의 집 접근 연출 (house 장면 시작 후 12초 동안 -300 → -36 으로 다가와 정지)
        if (occ.kind === 'house') {
            houseGroup.visible = true;
            const k = clamp01((t - occ.start) / 13);
            houseGroup.position.z = -310 + k * 274;
        } else {
            houseGroup.visible = false;
        }

        // 🧊 호수 건너 먼 불빛 (lake 장면에서 내내 깜빡이며 보임)
        lakeBeacon.visible = occ.kind === 'lake';
        if (lakeBeacon.visible) {
            lakeBeacon.material.opacity = 0.72 + Math.sin(t * 2.8) * 0.14;
        }
    }

    return { silInst, lakeBeacon, update, setHouseLight };
}

/* ---------- 색상 팔레트 ---------- */
const COL = {
    top0: new THREE.Color(0x040917), top1: new THREE.Color(0x081124), top2: new THREE.Color(0x161c30),
    mid0: new THREE.Color(0x0e1b33), mid1: new THREE.Color(0x1a2640), mid2: new THREE.Color(0x3b354a),
    hor0: new THREE.Color(0x203452), hor1: new THREE.Color(0x3a425c), hor2: new THREE.Color(0x8c706b),
    hemiS0: new THREE.Color(0x6c8bb8), hemiS1: new THREE.Color(0xb8a49c),
    hemiG0: new THREE.Color(0x18263d), hemiG1: new THREE.Color(0x2b2b3a),
    dir0: new THREE.Color(0x9ec5f0), dir1: new THREE.Color(0xffe0c4),
    blizzFog: new THREE.Color(0x1c283b),
};
function lerp3(out, c0, c1, c2, p) {
    if (p < 0.6) out.copy(c0).lerp(c1, p / 0.6);
    else out.copy(c1).lerp(c2, (p - 0.6) / 0.4);
    return out;
}

/* ---------- 외부 진입점: buildLastride(scene, which, opts) ---------- */
function buildLastride(scene, which = 'home', opts = {}) {
    let tl, blizzList = [];
    if (which && typeof which === 'object' && which.list) {
        tl = makeTimeline(which.list, which.loop || 0);
        if (which.blizz) blizzList = which.blizz.slice();
    } else if (LASTRIDE_TOURS[which]) {
        tl = makeTimeline(LASTRIDE_TOURS[which], 0);
    } else if (ENV[which]) {
        tl = makeTimeline([[which, opts.totalSec || DEFAULT_TOTAL]], 0);
    } else {
        tl = makeTimeline(LASTRIDE_TOURS.home, 0);
    }
    const totalSec = opts.totalSec || tl.total || DEFAULT_TOTAL;

    const root = new THREE.Group();
    scene.add(root);

    const hemi = new THREE.HemisphereLight(0x6c8bb8, 0x18263d, 1.15);
    root.add(hemi);
    const dir = new THREE.DirectionalLight(0x9ec5f0, 0.9);
    dir.position.set(40, 80, -140);
    root.add(dir);

    const fogBase = { color: new THREE.Color(0x0d182b), near: 46, far: 410 };
    scene.fog = new THREE.Fog(0x0d182b, 46, 410);
    scene.background = new THREE.Color(0x0d182b);

    const sky = buildWinterSky(root);
    const snow = buildSnow(root);
    const worldS = buildScenesWorld(root);
    noCurve(sky.plane); noCurve(sky.stars);
    noCurve(snow.snowPts); noCurve(snow.streakLines);
    noCurve(worldS.silInst); noCurve(worldS.lakeBeacon);

    // 눈보라 때 안개를 뚫고 보이는 앞차 미등 재질 (공유)
    const blizzTailMat = new THREE.SpriteMaterial({ map: TEX.soft, color: 0xff2a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

    function carLight(carMesh) {
        const hb = new THREE.Mesh(
            new THREE.PlaneGeometry(8.5, 26),
            new THREE.MeshBasicMaterial({ color: 0xffe4b0, map: TEX.beam, transparent: true, opacity: 0.46, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })
        );
        hb.rotation.x = -Math.PI / 2; hb.position.set(0, 0.08, -14.5);
        carMesh.add(hb);
        [-0.72, 0.72].forEach(x => { const g = glow(0xff2a1a, 1.4, 0.95, true); g.position.set(x, 0.82, 2.15); carMesh.add(g); });
        pool(0xff2a1a, 4, 4, 0.24, carMesh, 0, 3.4, 0.07);
    }
    function trafficLight(carMesh) {
        [-0.75, 0.75].forEach(x => {
            const g = glow(0xff2a1a, 1.5, 0.95, true); g.position.set(x, 0.85, 2.15); carMesh.add(g);
            const bg = new THREE.Sprite(blizzTailMat); bg.scale.set(2.3, 2.3, 1); bg.position.set(x, 0.85, 2.15); carMesh.add(bg);
        });
        pool(0xff2a1a, 4, 5, 0.25, carMesh, 0, 3.6, 0.07);
    }

    function blizzState(tNow) {
        let target = 0, warn = -1;
        for (let i = 0; i < blizzList.length; i++) {
            const [s, d] = blizzList[i];
            if (tNow >= s && tNow <= s + d) target = 1;
            else if (tNow >= s - BLIZZ_WARN && tNow < s) warn = Math.max(warn, s - tNow);
        }
        return { target, warn };
    }

    let t = 0, lastSpeed = 100, blizzB = 0;
    const tmpC = new THREE.Color();

    function update(dt, speed = 100) {
        t += dt;
        if (speed > 30) lastSpeed = speed;
        const m = tl.wrap(t);
        const p = clamp01(m / totalSec);
        const dz = speed * dt;
        const occ = tl.occurrence(t);

        // 하늘 & 지평선 먼 빛
        lerp3(sky.uniforms.uTop.value, COL.top0, COL.top1, COL.top2, p);
        lerp3(sky.uniforms.uMid.value, COL.mid0, COL.mid1, COL.mid2, p);
        lerp3(sky.uniforms.uHor.value, COL.hor0, COL.hor1, COL.hor2, p);
        sky.uniforms.uProgress.value = p;
        sky.uniforms.uTime.value = t;

        // 눈보라 보간
        const bz = blizzState(m);
        blizzB += (bz.target - blizzB) * Math.min(1, dt * (bz.target ? 2.0 : 1.2));
        if (blizzB < 0.002) blizzB = 0;
        const bb = blizzB * blizzB * (3 - 2 * blizzB);
        sky.uniforms.uBlizz.value = bb;
        sky.starMat.opacity = Math.max(0, 0.85 * (1 - smoothstep(0.55, 0.98, p)) * (1 - bb));
        blizzTailMat.opacity = 0.95 * bb;

        // 장면 안개 보간 + 눈보라 안개 합성
        const e = ENV[tl.at(t + 1.2)] || ENV.office;
        const k = Math.min(1, dt * 1.4);
        fogBase.color.lerp(tmpC.set(e.fog[0]), k);
        fogBase.near += (e.fog[1] - fogBase.near) * k;
        fogBase.far  += (e.fog[2] - fogBase.far) * k;
        scene.fog.color.copy(fogBase.color).lerp(COL.blizzFog, bb);
        scene.background.copy(scene.fog.color);
        scene.fog.near = fogBase.near + (4 - fogBase.near) * bb;
        scene.fog.far  = fogBase.far  + (64 - fogBase.far) * bb;

        hemi.color.copy(COL.hemiS0).lerp(COL.hemiS1, p);
        hemi.groundColor.copy(COL.hemiG0).lerp(COL.hemiG1, p);
        hemi.intensity = 1.1 + p * 0.4;
        dir.color.copy(COL.dir0).lerp(COL.dir1, p);
        dir.intensity = 0.88 + p * 0.55;

        snow.update(dt, dz, t, p, bb);
        worldS.update(dz, t, lastSpeed, tl, occ);
    }

    return {
        root, which, tour: true, get timeline() { return tl; }, totalSec, fog: scene.fog,
        carLight, trafficLight, update,
        progress: () => clamp01(tl.wrap(t) / totalSec),
        setTour(list2, loop2 = 0, blizz2) { tl = makeTimeline(list2, loop2); if (blizz2) blizzList = blizz2.slice(); },
        houseLight: (v) => worldS.setHouseLight(v),
        blizzard: () => ({ b: blizzB, warn: blizzState(tl.wrap(t)).warn }),
        forceBlizzard: (d = 10) => { blizzList.push([tl.wrap(t) + BLIZZ_WARN, d]); },
        trainBlock: () => null,
        trainLaneAhead: () => null,
        get time() { return t; }, set time(v) { t = Math.max(0, v); },
        sceneNow: () => tl.at(t),
        trafficAhead: () => (ENV[tl.at(t + 2)] || ENV.office).traffic !== false,
        loopDark: () => {
            const m = tl.wrap(t);
            return Math.max(0, 1 - m / 1.0, 1 - (tl.total - m) / 1.0);
        },
    };
}

window.LASTRIDE_KIT = { ROAD_W, SPAN, TEX, glow, pool };
window.LASTRIDE_SCENES = LASTRIDE_SCENES;
window.LASTRIDE_TOURS = LASTRIDE_TOURS;
window.buildLastride = buildLastride;
})();
