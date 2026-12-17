/* 27-lastride-scenes.js — 5번째 코스 '마지막 퇴근길' v2 (1단계 · 꽁꽁 언 포스트 아포칼립스 겨울 + 운석 하늘, 12/17)
   three.js r128 (09시 원래 엔진) · THREE만 사용.
   🎨 시각 대비 ("얼음 vs 불"):
     - 땅·도로·도시 = 꽁꽁 언 짙은 남색·얼음 회청색·눈 덮인 갓길/지붕·꺼져 가는 가로등
     - 하늘 = 얼어붙은 겨울 밤하늘을 찢고 내려오는 타오르는 거대 붉은 운석 + 유성우
     - 입자 = 차가운 눈송이(초반~끝) + 후반부 운석 불티가 눈송이와 섞여 내리는 장관
   ⚡ 노트북 성능 규칙 (실측 최적화):
     - 실시간 조명(PointLight) 0개 (HemisphereLight 1 + DirectionalLight 1, 그림자 0)
     - 하늘 그라데이션 = 셰이더 1장 (드로우콜 1)
     - 거대 운석 = 용암 암석 코어 + 백열 테두리 + 후광 + 불꽃 꼬리 (드로우콜 5)
     - 유성우 파편(LineSegments 1) + 눈송이(Points 1) + 불티(Points 1) = 풀 재사용 (매 프레임 생성 0)
     - 도로·설원·눈 둔덕·빌딩·눈 지붕·가로등·지평선 실루엣 = InstancedMesh 통합 (배경 전체 ~16 드로우콜!)
   docs/dev/commute/lastride.md 6장 1단계 */
(function () {
const ROAD_W = 24, HALF = ROAD_W / 2;
const SPAN = 480, Z_NEAR = 40, SEG = 40;
const DEFAULT_TOTAL = 170; // 2분 50초 (T-02:50 → 00:00)

function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
// 19-curve-road.js 굽힘 제외 도우미: 메시는 material.userData.curved, 스프라이트는 userData.cpuCurve 로 건너뜀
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

// 운석 암석 표면 (어두운 현무암 + 갈라진 용암 불빛 → 밝은/차가운 하늘 위에서도 강렬한 대비)
TEX.meteor = canvasTex(128, 128, (g, w, h) => {
    const r = seeded(404);
    g.fillStyle = '#221218'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(10,6,12,0.58)' : 'rgba(68,28,26,0.45)';
        g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 14, 0, Math.PI * 2); g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
        let x = r() * w, y = r() * h;
        g.strokeStyle = i < 6 ? '#fff2c8' : '#ff6424';
        g.lineWidth = i < 6 ? 1.8 : 2.8;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 34; y += (r() - 0.5) * 34; g.lineTo(x, y); }
        g.stroke();
    }
});

// 운석 불꽃 꼬리
TEX.tail = canvasTex(128, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 2) {
        const v = 1 - y / h;
        const halfW = (0.12 + (1 - v) * 0.38) * w;
        const x0 = w * 0.5 - halfW;
        const rg = g.createLinearGradient(x0, 0, x0 + halfW * 2, 0);
        rg.addColorStop(0, 'rgba(255,255,255,0)');
        rg.addColorStop(0.5, 'rgba(255,255,255,1)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg;
        g.globalAlpha = Math.pow(v, 0.72);
        g.fillRect(x0, y, halfW * 2, 2);
    }
    g.globalCompositeOperation = 'source-in';
    g.globalAlpha = 1;
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0.0, 'rgba(255,252,235,0.98)');
    gr.addColorStop(0.2, 'rgba(255,175,82,0.86)');
    gr.addColorStop(0.55, 'rgba(230,68,35,0.40)');
    gr.addColorStop(1.0, 'rgba(120,20,30,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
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

// 꽁꽁 언 포스트 아포칼립스 겨울 도로 (빙판 아스팔트 + 두꺼운 눈 갓길 + 얼어붙은 바퀴 자국 + 차선)
TEX.road = canvasTex(256, 512, (g, w, h) => {
    const r = seeded(777);
    g.fillStyle = '#182131'; g.fillRect(0, 0, w, h);
    // 미세 얼음 결정 / 성에 질감
    for (let i = 0; i < 2200; i++) {
        g.fillStyle = `rgba(190,220,255,${r() * 0.065})`;
        g.fillRect(r() * w, r() * h, 2, 2);
    }
    // 도로 위 흩날려 쌓인 눈 패치
    for (let i = 0; i < 380; i++) {
        const edge = r() < 0.72;
        const x = edge ? (r() < 0.5 ? r() * 44 : w - r() * 44) : r() * w;
        g.fillStyle = `rgba(215,232,252,${edge ? 0.14 + r() * 0.34 : 0.05 + r() * 0.1})`;
        g.beginPath();
        g.ellipse(x, r() * h, edge ? 3 + r() * 8 : 1.5 + r() * 3, edge ? 5 + r() * 14 : 3 + r() * 7, 0, 0, Math.PI * 2);
        g.fill();
    }
    // 차선 사이 옅은 눈 줄 (바퀴가 밟지 않은 곳)
    for (let l = 1; l < 4; l++) {
        const gr = g.createLinearGradient(w * l / 4 - 16, 0, w * l / 4 + 16, 0);
        gr.addColorStop(0, 'rgba(205,224,248,0)');
        gr.addColorStop(0.5, 'rgba(205,224,248,0.16)');
        gr.addColorStop(1, 'rgba(205,224,248,0)');
        g.fillStyle = gr; g.fillRect(w * l / 4 - 16, 0, 32, h);
    }
    // 양옆 두꺼운 눈 갓길
    [[0, 1], [w, -1]].forEach(([x0, sd]) => {
        const gr = g.createLinearGradient(x0, 0, x0 + sd * 34, 0);
        gr.addColorStop(0, 'rgba(218,234,252,0.95)');
        gr.addColorStop(0.55, 'rgba(195,216,242,0.55)');
        gr.addColorStop(1, 'rgba(195,216,242,0)');
        g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 34), 0, 34, h);
    });
    // 어두운 빙판 바퀴 자국
    for (let l = 0; l < 4; l++) {
        const cx = w * (l + 0.5) / 4;
        g.fillStyle = 'rgba(8,13,24,0.48)';
        g.fillRect(cx - 14, 0, 7, h);
        g.fillRect(cx + 7, 0, 7, h);
    }
    // 눈에 반쯤 덮여 흐릿한 중앙 황색 복선 & 흰 점선
    g.fillStyle = 'rgba(235,190,105,0.68)';
    g.fillRect(w / 2 - 5, 0, 3, h); g.fillRect(w / 2 + 2, 0, 3, h);
    g.fillStyle = 'rgba(220,234,252,0.62)';
    [w / 4, w * 3 / 4].forEach(x => { for (let y = 0; y < h; y += 128) g.fillRect(x - 2, y, 4, 58); });
}, true);

// 꽁꽁 언 포스트 아포칼립스 빌딩 창문 (대부분 정전, 서리 낀 벽, 극소수만 따뜻한 주황빛)
TEX.win = canvasTex(128, 256, (g, w, h) => {
    const r = seeded(2026);
    g.fillStyle = '#111929'; g.fillRect(0, 0, w, h);
    // 위쪽 눈/서리 덮인 테두리
    const topFrost = g.createLinearGradient(0, 0, 0, 26);
    topFrost.addColorStop(0, 'rgba(205,226,250,0.42)');
    topFrost.addColorStop(1, 'rgba(205,226,250,0)');
    g.fillStyle = topFrost; g.fillRect(0, 0, w, 26);

    const cols = 4, rows = 10, cw = w / cols, ch = h / rows;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const lit = r();
            if (lit < 0.11) g.fillStyle = lit < 0.04 ? '#ffca7a' : '#ff9842'; // 유일한 온기(주황 창문)
            else if (lit < 0.18) g.fillStyle = '#25354f'; // 얼어붙은 창문 반사
            else g.fillStyle = '#090f1c';
            g.fillRect(col * cw + 5, row * ch + 6, cw - 10, ch - 11);
        }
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

/* ---------- 1. 얼어붙은 겨울 밤하늘 + 붉은 운석 산란 셰이더 (드로우콜 1) ---------- */
function buildMeteorSky(parent) {
    const uniforms = {
        uTop: { value: new THREE.Color(0x040917) },
        uMid: { value: new THREE.Color(0x101c34) },
        uHor: { value: new THREE.Color(0x283652) },
        uMeteorPos: { value: new THREE.Vector2(0.53, 0.50) },
        uProgress: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
        uniforms,
        depthWrite: false,
        fog: false,
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uTop, uMid, uHor;
            uniform vec2 uMeteorPos;
            uniform float uProgress;
            varying vec2 vUv;
            void main() {
                float y = clamp(vUv.y, 0.0, 1.0);
                // 상단은 끝까지 차가운 빙결 남색 유지 → 운석의 붉은빛과 극명한 대비!
                vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.36, y));
                col = mix(col, uTop, smoothstep(0.28, 0.85, y));
                // 운석 주변 붉고 뜨거운 대기 산란 광채
                vec2 d = (vUv - uMeteorPos) * vec2(1.85, 1.0);
                float dist = length(d);
                float halo = exp(-dist * (4.4 - uProgress * 1.5)) * (0.34 + uProgress * 0.72);
                col += vec3(1.0, 0.36, 0.14) * halo;
                // 충돌 임박 시 지평선 빙설 위로 번지는 붉은-주황 잔광
                float horizonGlow = exp(-y * 5.2) * smoothstep(0.45, 1.0, uProgress) * 0.58;
                col += vec3(1.0, 0.52, 0.28) * horizonGlow;
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1100, 420), mat);
    plane.position.set(0, 130, -470);
    parent.add(plane);

    // 차가운 겨울 밤별 (초반에 선명, 후반 운석 빛에 서서히 묻힘)
    const r = seeded(991);
    const starN = 90, starPos = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
        starPos[i * 3] = (r() - 0.5) * 860;
        starPos[i * 3 + 1] = 65 + r() * 210;
        starPos[i * 3 + 2] = -462;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xd8eeff, size: 2.2, transparent: true, opacity: 0.82, fog: false, depthWrite: false });
    const stars = new THREE.Points(starGeo, starMat);
    parent.add(stars);

    return { uniforms, starMat, plane, stars };
}

/* ---------- 2. 다가오는 거대 붉은 운석 (드로우콜 5) ---------- */
function buildMeteor(parent) {
    const group = new THREE.Group();
    parent.add(group);

    // 1) 대기권 마찰 불꽃 꼬리
    const tailMat = new THREE.MeshBasicMaterial({
        map: TEX.tail, color: 0xff823e, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    const tailGeo = new THREE.PlaneGeometry(1, 1);
    tailGeo.translate(0, 0.46, 0);
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.rotation.z = -0.62;
    tail.position.z = -2;
    group.add(tail);

    // 2) 바깥쪽 거대 붉은 후광
    const outerGlowMat = new THREE.SpriteMaterial({
        map: TEX.soft, color: 0xff3c18, transparent: true, opacity: 0.68,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const outerGlow = new THREE.Sprite(outerGlowMat);
    outerGlow.position.z = -1;
    group.add(outerGlow);

    // 3) 백열 대기 마찰 테두리 (코어 바로 뒤)
    const rimGlowMat = new THREE.SpriteMaterial({
        map: TEX.soft, color: 0xffcf82, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const rimGlow = new THREE.Sprite(rimGlowMat);
    rimGlow.position.set(0, 0, -0.6);
    group.add(rimGlow);

    // 4) 어두운 암석 + 용암 균열 코어
    const coreGeo = new THREE.IcosahedronGeometry(1, 1);
    const coreMat = new THREE.MeshBasicMaterial({ map: TEX.meteor, color: 0xffffff, fog: false });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.z = 1.2;
    group.add(core);

    // 5) 앞면 아래쪽 백열 충돌면 빛
    const hotEdgeMat = new THREE.SpriteMaterial({
        map: TEX.soft, color: 0xfff5d6, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const hotEdge = new THREE.Sprite(hotEdgeMat);
    group.add(hotEdge);

    function update(p, t) {
        const ease = p * p * 0.55 + p * 0.45;
        const x = 28 * (1 - ease * 0.82);
        const y = 132 - ease * 36;
        const z = -435;
        group.position.set(x, y, z);

        const pulse = 1 + Math.sin(t * 6.5) * (0.015 + p * 0.025);
        const r = (4.8 + Math.pow(p, 1.75) * 32) * pulse;
        core.scale.setScalar(r * 0.68);
        core.rotation.set(t * 0.22, t * 0.3, 0);

        rimGlow.scale.set(r * 2.5, r * 2.5, 1);
        outerGlow.scale.set(r * 5.8, r * 5.8, 1);
        outerGlowMat.opacity = 0.52 + p * 0.42;

        hotEdge.position.set(-r * 0.34, -r * 0.34, r * 0.9);
        hotEdge.scale.set(r * 1.1, r * 1.1, 1);

        tail.scale.set(r * (2.3 + p * 0.9), r * (9.5 + p * 5.0), 1);
        tailMat.opacity = 0.62 + p * 0.36;

        return {
            u: clamp01(0.5 + x / 1100),
            v: clamp01((y - (130 - 210)) / 420)
        };
    }

    return { group, update };
}

/* ---------- 3. 유성우 파편 풀 (드로우콜 1) ---------- */
function buildDebrisShower(parent) {
    const COUNT = 20;
    const pos = new Float32Array(COUNT * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffcf8e, transparent: true, opacity: 0.78, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const lines = new THREE.LineSegments(geo, mat);
    parent.add(lines);

    const r = seeded(31415);
    const items = [];
    for (let i = 0; i < COUNT; i++) items.push({ x: 0, y: -999, vx: 0, vy: 0, life: 0, delay: r() * 2.5 });

    function update(dt, p) {
        const activeCount = Math.floor(3 + p * (COUNT - 3));
        for (let i = 0; i < COUNT; i++) {
            const it = items[i], j = i * 6;
            if (i >= activeCount) { pos[j] = pos[j + 1] = pos[j + 2] = pos[j + 3] = pos[j + 4] = pos[j + 5] = 0; continue; }
            if (it.life <= 0) {
                it.delay -= dt * (0.8 + p * 2.2);
                if (it.delay <= 0) {
                    it.x = -180 + r() * 440;
                    it.y = 85 + r() * 110;
                    const spd = 70 + r() * 90 + p * 50;
                    it.vx = -spd * 0.58; it.vy = -spd * 0.82;
                    it.life = 0.65 + r() * 0.9;
                    it.delay = 0.35 + r() * (2.2 - p * 1.5);
                } else { pos[j] = pos[j + 1] = pos[j + 2] = pos[j + 3] = pos[j + 4] = pos[j + 5] = 0; continue; }
            }
            it.life -= dt; it.x += it.vx * dt; it.y += it.vy * dt;
            const tailK = 0.14 + p * 0.11;
            pos[j] = it.x; pos[j + 1] = it.y; pos[j + 2] = -425;
            pos[j + 3] = it.x - it.vx * tailK; pos[j + 4] = it.y - it.vy * tailK; pos[j + 5] = -425;
        }
        geo.attributes.position.needsUpdate = true;
        mat.opacity = 0.4 + p * 0.52;
    }
    return { lines, update };
}

/* ---------- 4. ❄️ 눈송이 + 🔥 붉은 불티 혼합 입자 (드로우콜 2, 풀 재사용) ---------- */
function buildSnowAndEmbers(parent) {
    // 4-A. 차가운 겨울 눈송이 (처음부터 끝까지 흩날림, 후반엔 붉은빛이 살짝 물듦)
    const SN = 240;
    const sPos = new Float32Array(SN * 3), sVel = new Float32Array(SN);
    const r = seeded(1225);
    for (let i = 0; i < SN; i++) {
        sPos[i * 3] = (r() - 0.5) * 78;
        sPos[i * 3 + 1] = r() * 28;
        sPos[i * 3 + 2] = -180 + r() * 204;
        sVel[i] = 0.65 + r() * 0.85;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
        map: TEX.soft, color: 0xdceeff, size: 0.62, transparent: true, opacity: 0.85,
        depthWrite: false, fog: true
    });
    const snowPts = new THREE.Points(sGeo, sMat);
    parent.add(snowPts);

    // 4-B. 운석 붉은 불티 (중후반부터 눈송이 사이로 섞여 내림!)
    const EN = 95;
    const ePos = new Float32Array(EN * 3), eVel = new Float32Array(EN);
    for (let i = 0; i < EN; i++) {
        ePos[i * 3] = (r() - 0.5) * 72;
        ePos[i * 3 + 1] = r() * 26;
        ePos[i * 3 + 2] = -180 + r() * 204;
        eVel[i] = 0.6 + r() * 0.9;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const eMat = new THREE.PointsMaterial({
        map: TEX.soft, color: 0xff8c42, size: 0.78, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: true
    });
    const emberPts = new THREE.Points(eGeo, eMat);
    parent.add(emberPts);

    const snowC0 = new THREE.Color(0xdceeff), snowC1 = new THREE.Color(0xffd2be);

    function update(dt, dz, t, p) {
        // 눈송이 업데이트
        for (let i = 0; i < SN; i++) {
            const j = i * 3, v = sVel[i];
            sPos[j] += (Math.sin(t * 1.4 + i) * 1.6 - 2.2 * v) * dt;
            sPos[j + 1] -= (3.6 * v) * dt;
            sPos[j + 2] += dz * 0.82;
            if (sPos[j + 1] < 0.2 || sPos[j + 2] > 24 || sPos[j] < -44) {
                sPos[j] = (r() - 0.5) * 76 + 8;
                sPos[j + 1] = 10 + r() * 20;
                sPos[j + 2] = -185 + r() * 28;
            }
        }
        sGeo.attributes.position.needsUpdate = true;
        // 후반부 운석 빛에 눈송이가 은은한 붉은빛을 머금음 ("눈이 다 빨갛게 보여")
        sMat.color.copy(snowC0).lerp(snowC1, smoothstep(0.45, 1.0, p));

        // 불티 업데이트 (중반 p>0.3부터 서서히 등장)
        const ep = smoothstep(0.3, 0.95, p);
        const activeE = Math.floor(ep * EN);
        emberPts.visible = activeE > 0;
        if (activeE > 0) {
            for (let i = 0; i < activeE; i++) {
                const j = i * 3, v = eVel[i];
                ePos[j] += (Math.sin(t * 1.2 + i) * 1.4 - 1.5) * dt;
                ePos[j + 1] += (0.2 - v * 1.3) * dt;
                ePos[j + 2] += dz * 0.74;
                if (ePos[j + 1] < 0.2 || ePos[j + 2] > 24 || ePos[j] < -44) {
                    ePos[j] = (r() - 0.5) * 70; ePos[j + 1] = 8 + r() * 20; ePos[j + 2] = -185 + r() * 25;
                }
            }
            eGeo.setDrawRange(0, activeE);
            eGeo.attributes.position.needsUpdate = true;
            eMat.opacity = 0.25 + ep * 0.65;
        }
    }
    return { snowPts, emberPts, update };
}

/* ---------- 5. 초경량 얼어붙은 겨울 도로 + 포스트 아포칼립스 도심 (InstancedMesh 배치) ---------- */
function buildRoadAndCity(parent) {
    const segCount = Math.ceil(SPAN / SEG) + 1; // 13
    const totalLen = segCount * SEG;
    const dummy = new THREE.Object3D();

    // 1) 빙결 도로 (1 드로우콜)
    const roadGeo = new THREE.PlaneGeometry(ROAD_W, totalLen, 1, segCount * 2);
    roadGeo.rotateX(-Math.PI / 2);
    const roadTexCopy = TEX.road.clone(); roadTexCopy.needsUpdate = true;
    roadTexCopy.repeat.set(1, totalLen / 20);
    const roadMat = new THREE.MeshLambertMaterial({ map: roadTexCopy, color: 0xb8cae2 });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.set(0, 0, Z_NEAR - totalLen * 0.5);
    parent.add(roadMesh);

    // 2) 얼어붙은 설원 바닥 (1 드로우콜)
    const groundGeo = new THREE.PlaneGeometry(240, totalLen, 1, segCount);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ color: 0x384b68 }));
    groundMesh.position.set(0, -0.06, Z_NEAR - totalLen * 0.5);
    parent.add(groundMesh);

    // 3) 눈 쌓인 연석/눈 둔덕 (1 드로우콜)
    const curbGeo = new THREE.BoxGeometry(1.4, 0.52, SEG);
    const curbInst = new THREE.InstancedMesh(curbGeo, new THREE.MeshLambertMaterial({ color: 0x7f98ba }), segCount * 2);
    parent.add(curbInst);

    // 4) 양옆 정전된 겨울 빌딩 + 눈 덮인 지붕 (InstancedMesh 3종 → 3 드로우콜)
    const r = seeded(1217);
    const bldListA = [], bldListB = [], allBlds = [];
    for (let i = 0; i < segCount; i++) {
        const z = Z_NEAR - i * SEG;
        [-1, 1].forEach(sd => {
            const w = 10 + r() * 9, h = 14 + r() * 24, d = 18 + r() * 12;
            const item = { x: sd * (HALF + 7.5 + w * 0.5 + r() * 4), y: h * 0.5, z: z + (r() - 0.5) * 12, w, h, d };
            allBlds.push(item);
            if (r() < 0.72) bldListA.push(item); else bldListB.push(item);
        });
    }
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const bldInstA = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ map: TEX.win, color: 0x7a92b5 }), Math.max(1, bldListA.length));
    const bldInstB = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color: 0x162033 }), Math.max(1, bldListB.length));
    const roofSnowInst = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color: 0x8ea6c7 }), allBlds.length);
    parent.add(bldInstA, bldInstB, roofSnowInst);

    // 5) 꺼져 가는 가로등 (포스트 아포칼립스 느낌: 절반 정도만 따뜻한 주황빛 생존)
    const lampList = [];
    for (let i = 0; i < segCount; i += 2) {
        const z = Z_NEAR - i * SEG;
        [-1, 1].forEach(sd => lampList.push({ sd, z, lit: r() < 0.58 }));
    }
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x253247 });
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 9.5, 5), poleMat, lampList.length);
    const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), poleMat, lampList.length);
    const litList = lampList.filter(l => l.lit);
    const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.22, 0.45), new THREE.MeshBasicMaterial({ color: 0xffc67a }), Math.max(1, litList.length));
    const poolGeo = new THREE.PlaneGeometry(10, 12); poolGeo.rotateX(-Math.PI / 2);
    const poolInst = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({
        color: 0xffa654, map: TEX.soft, transparent: true, opacity: 0.26,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: true
    }), Math.max(1, litList.length));
    parent.add(poleInst, armInst, lampInst, poolInst);

    // 6) 지평선 얼어붙은 도시 실루엣 (InstancedMesh 1개)
    const silCount = 24;
    const silInst = new THREE.InstancedMesh(unitBox, new THREE.MeshBasicMaterial({ color: 0x0b1222, fog: false }), silCount);
    const sr = seeded(808);
    for (let i = 0; i < silCount; i++) {
        const sx = -420 + i * 36 + (sr() - 0.5) * 10;
        const centerDip = Math.abs(sx) < 95 ? 0.42 : 1.0;
        const bw = 20 + sr() * 24, bh = (16 + sr() * 44) * centerDip;
        dummy.position.set(sx, bh * 0.5 - 4, -448);
        dummy.scale.set(bw, bh, 6);
        dummy.updateMatrix();
        silInst.setMatrixAt(i, dummy.matrix);
    }
    silInst.instanceMatrix.needsUpdate = true;
    parent.add(silInst);

    let scroll = 0;
    function wrapZ(z) {
        let v = z + scroll;
        const minZ = Z_NEAR - totalLen;
        while (v > Z_NEAR + SEG) v -= totalLen;
        while (v < minZ) v += totalLen;
        return v;
    }

    function syncInstances() {
        let ci = 0;
        for (let i = 0; i < segCount; i++) {
            const z = wrapZ(Z_NEAR - i * SEG);
            [-HALF - 0.7, HALF + 0.7].forEach(cx => {
                dummy.position.set(cx, 0.24, z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                curbInst.setMatrixAt(ci++, dummy.matrix);
            });
        }
        curbInst.instanceMatrix.needsUpdate = true;

        bldListA.forEach((b, i) => {
            dummy.position.set(b.x, b.y, wrapZ(b.z)); dummy.scale.set(b.w, b.h, b.d); dummy.updateMatrix();
            bldInstA.setMatrixAt(i, dummy.matrix);
        });
        bldInstA.instanceMatrix.needsUpdate = true;

        bldListB.forEach((b, i) => {
            dummy.position.set(b.x, b.y, wrapZ(b.z)); dummy.scale.set(b.w, b.h, b.d); dummy.updateMatrix();
            bldInstB.setMatrixAt(i, dummy.matrix);
        });
        bldInstB.instanceMatrix.needsUpdate = true;

        allBlds.forEach((b, i) => {
            dummy.position.set(b.x, b.h + 0.45, wrapZ(b.z)); dummy.scale.set(b.w + 0.4, 0.9, b.d + 0.4); dummy.updateMatrix();
            roofSnowInst.setMatrixAt(i, dummy.matrix);
        });
        roofSnowInst.instanceMatrix.needsUpdate = true;

        let li = 0;
        lampList.forEach((l, i) => {
            const z = wrapZ(l.z), px = l.sd * (HALF + 1.2);
            dummy.position.set(px, 4.75, z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            poleInst.setMatrixAt(i, dummy.matrix);
            dummy.position.set(px - l.sd * 1.2, 9.4, z); dummy.updateMatrix();
            armInst.setMatrixAt(i, dummy.matrix);
            if (l.lit) {
                dummy.position.set(px - l.sd * 2.2, 9.25, z); dummy.updateMatrix();
                lampInst.setMatrixAt(li, dummy.matrix);
                dummy.position.set(px - l.sd * 2.6, 0.05, z); dummy.updateMatrix();
                poolInst.setMatrixAt(li, dummy.matrix);
                li++;
            }
        });
        poleInst.instanceMatrix.needsUpdate = true;
        armInst.instanceMatrix.needsUpdate = true;
        lampInst.instanceMatrix.needsUpdate = true;
        poolInst.instanceMatrix.needsUpdate = true;
    }
    syncInstances();

    function update(dz) {
        scroll = (scroll + dz) % totalLen;
        roadTexCopy.offset.y = (roadTexCopy.offset.y + dz / 20) % 1;
        syncInstances();
    }
    return { silInst, update };
}

/* ---------- 색상 팔레트: 꽁꽁 언 겨울 남색 → 운석 임박 빙결+붉은 대비 ---------- */
const COL = {
    // 상단 하늘은 끝까지 차가운 얼음 남색 계열 유지 (붉은 운석이 압도적으로 도드라짐)
    top0: new THREE.Color(0x040917), top1: new THREE.Color(0x0a1024), top2: new THREE.Color(0x1b0e1e),
    mid0: new THREE.Color(0x101d36), mid1: new THREE.Color(0x231b35), mid2: new THREE.Color(0x521d28),
    hor0: new THREE.Color(0x283a58), hor1: new THREE.Color(0x6b2f38), hor2: new THREE.Color(0xc2492c),
    fog0: new THREE.Color(0x0f1a2e), fog1: new THREE.Color(0x231c2e), fog2: new THREE.Color(0x4b2124),
    hemiS0: new THREE.Color(0x6c8bb8), hemiS1: new THREE.Color(0xb85e4c),
    hemiG0: new THREE.Color(0x18263d), hemiG1: new THREE.Color(0x2e2230),
    dir0: new THREE.Color(0x9ec5f0), dir1: new THREE.Color(0xff9e66),
};

function lerp3(out, c0, c1, c2, p) {
    if (p < 0.55) out.copy(c0).lerp(c1, p / 0.55);
    else out.copy(c1).lerp(c2, (p - 0.55) / 0.45);
    return out;
}

/* ---------- 외부 진입점: buildLastride(scene, which, opts) ---------- */
const LASTRIDE_SCENES = [
    ['meteor', '☄️❄️ 얼어붙은 퇴근길 (v2 1단계)'],
];
const LASTRIDE_TOURS = {
    home: [['meteor', DEFAULT_TOTAL]],
    lake: [['meteor', DEFAULT_TOTAL]],
};

function makeTimeline(list) {
    let total = 0;
    const spans = list.map(([kind, dur]) => { const s = { kind, start: total, end: total + dur }; total += dur; return s; });
    return {
        total,
        wrap: (t) => total > 0 ? ((t % total) + total) % total : 0,
        at: () => spans[0].kind,
        occurrence: () => spans[0],
        untilNext: () => 999,
    };
}

function buildLastride(scene, which = 'home', opts = {}) {
    const totalSec = opts.totalSec || DEFAULT_TOTAL;
    const root = new THREE.Group();
    scene.add(root);

    const hemi = new THREE.HemisphereLight(0x6c8bb8, 0x18263d, 1.15);
    root.add(hemi);
    const dir = new THREE.DirectionalLight(0x9ec5f0, 0.9);
    dir.position.set(40, 80, -140);
    root.add(dir);

    scene.fog = new THREE.Fog(0x0f1a2e, 46, 420);
    scene.background = new THREE.Color(0x0f1a2e);

    const sky = buildMeteorSky(root);
    const meteor = buildMeteor(root);
    const debris = buildDebrisShower(root);
    const weather = buildSnowAndEmbers(root);
    const road = buildRoadAndCity(root);
    noCurve(meteor.group);
    noCurve(sky.plane); noCurve(sky.stars);
    noCurve(debris.lines);
    noCurve(weather.snowPts); noCurve(weather.emberPts);
    noCurve(road.silInst);

    function carLight(carMesh) {
        const hb = new THREE.Mesh(
            new THREE.PlaneGeometry(8.5, 26),
            new THREE.MeshBasicMaterial({ color: 0xffe4b0, map: TEX.beam, transparent: true, opacity: 0.46, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })
        );
        hb.rotation.x = -Math.PI / 2; hb.position.set(0, 0.08, -14.5);
        carMesh.add(hb);
        [-0.72, 0.72].forEach(x => {
            const g = glow(0xff2a1a, 1.4, 0.95, true);
            g.position.set(x, 0.82, 2.15);
            carMesh.add(g);
        });
        pool(0xff2a1a, 4, 4, 0.24, carMesh, 0, 3.4, 0.07);
    }

    function trafficLight(carMesh) {
        [-0.75, 0.75].forEach(x => {
            const g = glow(0xff2a1a, 1.5, 0.95, true);
            g.position.set(x, 0.85, 2.15);
            carMesh.add(g);
        });
        pool(0xff2a1a, 4, 5, 0.25, carMesh, 0, 3.6, 0.07);
    }

    let t = 0;
    const tl = makeTimeline([['meteor', totalSec]]);

    function update(dt, speed = 100) {
        t += dt;
        const tWrap = ((t % totalSec) + totalSec) % totalSec;
        const p = clamp01(tWrap / totalSec);
        const dz = speed * dt;

        lerp3(sky.uniforms.uTop.value, COL.top0, COL.top1, COL.top2, p);
        lerp3(sky.uniforms.uMid.value, COL.mid0, COL.mid1, COL.mid2, p);
        lerp3(sky.uniforms.uHor.value, COL.hor0, COL.hor1, COL.hor2, p);
        sky.uniforms.uProgress.value = p;
        sky.starMat.opacity = Math.max(0, 0.82 * (1 - smoothstep(0.2, 0.72, p)));

        lerp3(scene.fog.color, COL.fog0, COL.fog1, COL.fog2, p);
        scene.background.copy(scene.fog.color);
        hemi.color.copy(COL.hemiS0).lerp(COL.hemiS1, p);
        hemi.groundColor.copy(COL.hemiG0).lerp(COL.hemiG1, p);
        hemi.intensity = 1.1 + p * 0.45;
        dir.color.copy(COL.dir0).lerp(COL.dir1, p);
        dir.intensity = 0.88 + p * 0.65;

        const muv = meteor.update(p, t);
        sky.uniforms.uMeteorPos.value.set(muv.u, muv.v);
        debris.update(dt, p);
        weather.update(dt, dz, t, p);
        road.update(dz);
    }

    return {
        root, which, tour: true, timeline: tl, totalSec, fog: scene.fog,
        carLight, trafficLight, update,
        progress: () => clamp01((((t % totalSec) + totalSec) % totalSec) / totalSec),
        setTour() {},
        houseLight() {},
        blizzard: () => ({ b: 0, warn: -1 }),
        forceBlizzard() {},
        trainBlock: () => null,
        trainLaneAhead: () => null,
        get time() { return t; }, set time(v) { t = Math.max(0, v); },
        sceneNow: () => 'meteor',
        trafficAhead: () => true,
        loopDark: () => {
            const m = ((t % totalSec) + totalSec) % totalSec;
            return Math.max(0, 1 - m / 1.0, 1 - (totalSec - m) / 1.0);
        },
    };
}

window.LASTRIDE_KIT = { ROAD_W, SPAN, TEX, glow, pool };
window.LASTRIDE_SCENES = LASTRIDE_SCENES;
window.LASTRIDE_TOURS = LASTRIDE_TOURS;
window.buildLastride = buildLastride;
})();
