/* 27-lastride-scenes.js — 5번째 코스 '마지막 퇴근길' 장면 시안 (1단계, 12/13)
   참고 그림: docs/dev/commute/img/lastride-ref-1~7.webp (사용자가 준 AI 그림)
   three.js r128 (09시 원래 엔진) · THREE만 씀 → 시안 페이지(lastride.html)와 나중에 게임에서 같이 씀.
   좌표: 게임과 같음 — 도로 가운데 x 0, 4차선 폭 24, 차는 -z로 달림(배경이 +z로 흐름). 도로 바닥 y 0.
   만들기: buildLastride(scene, kind) → { update(dt, speed, t), fog, traffic(true/false), carLight(mesh) }
     office   🏢 마지막 퇴근 — 불 꺼져 가는 회사 거리 + 핏빛 노을
     steam    🏭 증기 도시 — 꺼져 가는 발전탑 · 증기 관 · 화로 가의 사람들
     bridge   🌉 얼어붙은 강 다리 — 얼음에 갇힌 배 · 세 개 중 하나만 켜진 가로등
     train    🚂 설원의 열차 — 옆을 같이 달리는 긴 열차 · 기운 전봇대
     house    🏠 그의 집 — 눈에 묻힌 길 끝 작은 집 · 오로라
     blizzard 🌨️ 눈보라 — 앞이 안 보이고 다른 차 불빛만
     lake     🧊 갈림길 — 얼음 호수 지름길 · '통행 금지'
   docs/dev/commute/lastride.md 4장 1단계 */
(function () {
const ROAD_W = 24, HALF = ROAD_W / 2;
const SPAN = 520, Z_NEAR = 50, SEG = 40;   // 길게 뻗은 것(도로·땅·인도·난간)은 40m 조각 → 장면이 조각마다 바뀜
const C = { amber: 0xffb45a, warm: 0xffd59a, ice: 0x6fd8ff, red: 0xff3a2a };

function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
}
const lambert = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));
const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
const additive = (c, opacity, map, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c, map: map || null, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }, o));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

// 상자 면마다 UV를 실제 크기(m) / cell 로 → 창문이 늘어나지 않게
function boxUV(geo, w, h, d, cell) {
    const uv = geo.attributes.uv, sz = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const [su, sv] = sz[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * su / cell, uv.getY(i) * sv / cell); }
    return geo;
}

/* ---------- 공용 그림 ---------- */
const TEX = {};
// 부드러운 동그라미(빛 번짐·눈송이·빛 웅덩이)
TEX.soft = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.65, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
// 연기·증기 뭉게
TEX.puff = canvasTex(128, 128, (g) => {
    const r = seeded(11);
    for (let i = 0; i < 14; i++) {
        const x = 30 + r() * 68, y = 30 + r() * 68, rad = 14 + r() * 26;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
});
// 헤드라이트가 길에 비치는 모양(차 앞으로 넓어지는 부채꼴)
TEX.beam = canvasTex(128, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = 1 - y / h;                       // 0 = 먼 쪽(위), 1 = 차 쪽(아래)
        const spread = 0.22 + 0.78 * (1 - v);      // 멀수록 넓게
        const dx = Math.abs(x / w - 0.5) * 2 / spread;
        let a = Math.max(0, 1 - dx * dx) * Math.pow(v, 0.55) * Math.min(1, (1 - v) * 6);
        const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
});

function glow(color, size, opacity = 1, fog = false) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.soft, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog }));
    s.scale.set(size, size, 1); return s;
}
// 땅에 깔리는 빛 웅덩이
function pool(color, w, l, opacity, parent, x = 0, z = 0, y = 0.06) {
    const m = mesh(new THREE.PlaneGeometry(w, l), additive(color, opacity, TEX.soft, { fog: true }), x, y, z, parent);
    m.rotation.x = -Math.PI / 2; return m;
}

// 도로: 아스팔트 + 눈 덮인 가장자리 + 바퀴 자국 + 차선 (kind: clear | snowy | buried)
function roadTex(kind) {
    return canvasTex(256, 512, (g, w, h) => {
        const r = seeded(kind.length * 31 + 5);
        g.fillStyle = kind === 'buried' ? '#7f8ca6' : '#232a38'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) { const s = r() * 0.05; g.fillStyle = `rgba(${kind === 'buried' ? '255,255,255' : '120,140,170'},${s})`; g.fillRect(r() * w, r() * h, 2, 2); }
        // 흩뿌린 눈(가장자리 쪽 많이)
        const snowAmt = kind === 'clear' ? 0.35 : kind === 'snowy' ? 0.9 : 1.4;
        for (let i = 0; i < 500 * snowAmt; i++) {
            const edge = r() < 0.7, x = edge ? (r() < 0.5 ? r() * 34 : w - r() * 34) : r() * w;
            g.fillStyle = `rgba(215,228,245,${edge ? 0.1 + r() * 0.3 * snowAmt : 0.04 + r() * 0.08 * snowAmt})`;
            g.beginPath(); g.ellipse(x, r() * h, edge ? 2 + r() * 6 : 1 + r() * 2, edge ? 3 + r() * 12 : 2 + r() * 5, 0, 0, Math.PI * 2); g.fill();
        }
        // 차선 사이 옅은 눈 줄(바퀴가 안 닿는 곳)
        for (let l = 1; l < 4; l++) { const gr = g.createLinearGradient(w * l / 4 - 14, 0, w * l / 4 + 14, 0); gr.addColorStop(0, 'rgba(200,215,235,0)'); gr.addColorStop(0.5, `rgba(200,215,235,${0.07 * snowAmt})`); gr.addColorStop(1, 'rgba(200,215,235,0)'); g.fillStyle = gr; g.fillRect(w * l / 4 - 14, 0, 28, h); }
        // 가장자리 눈 둔덕
        [[0, 1], [w, -1]].forEach(([x0, sd]) => {
            const gr = g.createLinearGradient(x0, 0, x0 + sd * 26, 0);
            gr.addColorStop(0, 'rgba(225,235,250,0.95)'); gr.addColorStop(1, 'rgba(225,235,250,0)');
            g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 26), 0, 26, h);
        });
        // 바퀴 자국(차선마다 두 줄)
        for (let l = 0; l < 4; l++) {
            const cx = w * (l + 0.5) / 4;
            [-11, 11].forEach(o => {
                g.strokeStyle = kind === 'buried' ? 'rgba(70,82,104,0.55)' : 'rgba(10,12,18,0.55)'; g.lineWidth = 5;
                g.beginPath(); g.moveTo(cx + o, 0);
                for (let y = 0; y <= h; y += 64) g.lineTo(cx + o + Math.sin(y / h * Math.PI * 2 + l) * 1.2, y);
                g.stroke();
            });
        }
        if (kind === 'buried') return;   // 눈에 묻힌 길은 차선이 안 보임
        // 차선: 가운데 두 줄 + 나머지 점선 (눈에 덜 덮여 흐림)
        const a = kind === 'clear' ? 0.85 : 0.5;
        g.fillStyle = `rgba(235,240,250,${a})`;
        g.fillRect(w / 2 - 6, 0, 3, h); g.fillRect(w / 2 + 3, 0, 3, h);
        [w / 4, w * 3 / 4].forEach(x => { for (let y = 0; y < h; y += 128) g.fillRect(x - 2, y, 4, 64); });
    }, true);
}
const ROAD_TEX_LEN = 20;   // 그림 한 장 = 20m (조각 40m에 2장)

// 눈밭 땅
function snowTex(tint = '#8291ae') {
    return canvasTex(256, 256, (g, w, h) => {
        const r = seeded(3);
        g.fillStyle = tint; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
            const x = r() * w, y = r() * h, rad = 6 + r() * 30;
            const gr = g.createRadialGradient(x, y, 0, x, y, rad);
            const v = r() < 0.5 ? '255,255,255' : '120,140,180';
            gr.addColorStop(0, `rgba(${v},0.12)`); gr.addColorStop(1, `rgba(${v},0)`);
            g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
    }, true);
}
// 얼음(진한 남색 + 얼음 조각 + 파랗게 빛나는 금) — 빛나는 금만 따로(발광 그림)
function iceTex(glowOnly) {
    return canvasTex(512, 512, (g, w, h) => {
        const r = seeded(19);
        g.fillStyle = glowOnly ? '#000' : '#0f1c2e'; g.fillRect(0, 0, w, h);
        if (!glowOnly) {
            for (let i = 0; i < 40; i++) {   // 얼음 조각(밝은 판 + 눈 덮임)
                const cx = r() * w, cy = r() * h, n = 5 + Math.floor(r() * 3), rad = 20 + r() * 60;
                g.fillStyle = r() < 0.5 ? 'rgba(170,190,215,0.35)' : 'rgba(60,85,120,0.45)';
                g.beginPath();
                for (let k = 0; k < n; k++) { const an = k / n * Math.PI * 2 + r() * 0.5, rr = rad * (0.6 + r() * 0.5); g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
                g.closePath(); g.fill();
            }
        }
        // 금: 갈라지는 선
        g.strokeStyle = glowOnly ? 'rgba(90,210,255,0.9)' : 'rgba(80,190,240,0.5)';
        g.shadowColor = '#4fd0ff'; g.shadowBlur = glowOnly ? 8 : 0;
        for (let i = 0; i < 16; i++) {
            let x = r() * w, y = r() * h; g.lineWidth = 1 + r() * 1.6;
            g.beginPath(); g.moveTo(x, y);
            const steps = 6 + Math.floor(r() * 10), dir = r() * Math.PI * 2;
            for (let k = 0; k < steps; k++) { const an = dir + (r() - 0.5) * 1.4; x += Math.cos(an) * (10 + r() * 22); y += Math.sin(an) * (10 + r() * 22); g.lineTo(x, y); }
            g.stroke();
        }
    }, true);
}
// 사무실 건물 앞면: 어두운 창 격자 + 몇 개만 켜진 노란 창 (켜진 창은 발광 그림에만)
function facadeTex(seed, lit, brick) {
    const mk = (glowOnly) => canvasTex(512, 1024, (g, w, h) => {
        const r = seeded(seed);
        const cols = 8, rows = 16, cw = w / cols, rh = h / rows;
        g.fillStyle = glowOnly ? '#000' : (brick ? '#4a302a' : '#2c3446'); g.fillRect(0, 0, w, h);
        if (!glowOnly && brick) { for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 * 8; x < w; x += 16) { g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.15})`; g.fillRect(x, y, 15, 7); } }
        for (let row = 0; row < rows; row++) for (let c = 0; c < cols; c++) {
            const x = c * cw + cw * 0.18, y = row * rh + rh * 0.2, ww = cw * 0.64, hh = rh * 0.58;
            const on = r() < lit;
            if (glowOnly) { if (on) { g.fillStyle = r() < 0.7 ? '#ffc070' : '#ffe2a8'; g.fillRect(x, y, ww, hh); } continue; }
            g.fillStyle = on ? '#ffbf6a' : (brick ? '#1a1c24' : `rgb(${44 + r() * 14},${54 + r() * 14},${76 + r() * 16})`);
            if (brick) { g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x, y + ww / 2); g.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(x + ww, y + hh); g.fill(); }
            else g.fillRect(x, y, ww, hh);
            if (!on && !brick) { g.fillStyle = 'rgba(160,190,230,0.10)'; g.fillRect(x, y, ww, hh * 0.25); }
            // 창틀 위 눈
            g.fillStyle = 'rgba(200,215,235,0.35)'; g.fillRect(x - 2, y + hh, ww + 4, 3);
        }
    }, true);
    return { map: mk(false), glow: mk(true) };
}
// 하늘: 세로 그라데이션 (stops = [[위치(0 위 ~ 1 아래), 색], ...]) + 덧그리기
function skyTex(stops, extra) {
    return canvasTex(1024, 512, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        stops.forEach(([p, c]) => gr.addColorStop(p, c));
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        if (extra) extra(g, w, h);
    });
}

/* ---------- 공용 물체 ---------- */
const MAT = {
    pole: lambert(0x2a2f3a), dark: lambert(0x161a22), snow: lambert(0xd2dcec), snowDim: lambert(0x93a3be),
    wood: lambert(0x4a3526), rust: lambert(0x6b4128), steel: lambert(0x39414f), concrete: lambert(0x56606f),
    lampHead: basic(0xfff0c8), drift: lambert(0xb4c2d8, { flatShading: true }), lampOff: lambert(0x3a3f4a), person: lambert(0x14131a),
};

// 흐르는 물체 묶음: 매 프레임 dz만큼 다가오고 지나가면 SPAN만큼 뒤로
function scroller(root) {
    const list = [];
    return {
        list,
        add(o, z) { if (z != null) o.position.z = z; root.add(o); list.push(o); return o; },
        tick(dz) { list.forEach(o => { let z = o.position.z + dz; if (z > Z_NEAR + 30) z -= SPAN; o.position.z = z; }); },
    };
}

// 가로등: lit = 켜짐(빛 원뿔 + 땅 웅덩이), flicker = 깜빡임
function streetLamp(side, lit, opts = {}) {
    const g = new THREE.Group(), h = opts.h || 9, reach = opts.reach || 3.2;
    box(0.3, h, 0.3, MAT.pole, 0, h / 2, 0, g);
    box(reach, 0.22, 0.22, MAT.pole, -side * reach / 2, h, 0, g);
    box(0.08, 0.3, 0.08, MAT.snow, 0, h + 0.2, 0, g);   // 꼭대기 눈
    const head = box(1.1, 0.25, 0.5, lit ? MAT.lampHead : MAT.lampOff, -side * reach, h - 0.15, 0, g);
    if (lit) {
        const hx = -side * reach;
        const gl = glow(C.warm, 3.2, 0.9, true); gl.position.set(hx, h - 0.4, 0); g.add(gl);
        const cone = mesh(new THREE.ConeGeometry(4.2, h - 0.4, 20, 1, true), additive(C.warm, 0.03, null, { side: THREE.DoubleSide, fog: true }), hx, (h - 0.4) / 2, 0, g);
        const p = pool(C.warm, 11, 11, 0.32, g, hx, 0);
        g.userData.lit = [gl, cone, p];
        g.userData.flicker = !!opts.flicker;
    }
    g.userData.head = head;
    return g;
}
function flickerLamps(lamps, t) {
    lamps.forEach((l, i) => {
        if (!l.userData.flicker) return;
        const on = Math.sin(t * 23 + i) + Math.sin(t * 7.3 + i * 2) > -0.6 || Math.sin(t * 1.3 + i) > 0.6;
        l.userData.lit.forEach(o => { o.visible = on; });
    });
}

// 버려진 차: 회색 몸체 + 지붕 눈 + 열린 문(가끔)
const CAR_MODELS = ['sonata', 'grandeur', 'pony', 'santafe'];
function abandonedCar(r, opts = {}) {
    const type = CAR_MODELS[Math.floor(r() * CAR_MODELS.length)];
    const shade = 0x8a95a8 + Math.floor(r() * 3) * 0x060606;
    const c = createCarMesh(type, opts.color != null ? opts.color : shade);
    // 버려진 차라 불빛은 모두 꺼짐(전조등·미등·네온 → 어두운 색, 빛 번짐 숨김)
    const dead = [CARMAT.head, CARMAT.tail, CARMAT.neonCyan, CARMAT.neonCyanGlow, CARMAT.orange];
    c.mesh.traverse(o => { if (o.isSprite) o.visible = false; else if (o.material && dead.includes(o.material)) o.material = MAT.lampOff; });
    const g = new THREE.Group(); g.add(c.mesh);
    const roofY = type === 'santafe' ? 1.9 : 1.55;
    box(c.width * 0.8, 0.22, c.length * 0.42, MAT.snow, 0, roofY, 0.15, g);           // 지붕 눈
    box(c.width * 0.9, 0.14, c.length * 0.22, MAT.snow, 0, 1.05, -c.length * 0.36, g);   // 보닛 눈
    if (r() < 0.45) { const d = box(0.08, 0.75, 1.2, MAT.steel, c.width / 2 + 0.45, 0.95, -0.1, g); d.rotation.y = -0.9; d.position.z -= 0.45; }
    if (opts.buried) { const m = mesh(new THREE.SphereGeometry(1, 10, 6), MAT.snow, 0, 0, 0, g); m.scale.set(c.width * 0.85, 0.75, c.length * 0.6); }
    g.rotation.y = (r() - 0.5) * (opts.turn ?? 0.6);
    return g;
}
// 눈 둔덕 (납작한 공)
function drift(r, w, h, l, mat = MAT.snow) {
    const geo = new THREE.IcosahedronGeometry(1, 1), pa = geo.attributes.position;
    const seed = r() * 100;   // 같은 꼭짓점은 같은 만큼 흔들기(조각 사이 틈이 안 생기게)
    const jit = (x, y, z, k) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed + k) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); pa.setXYZ(i, x * (0.85 + jit(x, y, z, 1) * 0.3), Math.max(0, y) * (0.7 + jit(x, y, z, 2) * 0.6), z * (0.85 + jit(x, y, z, 3) * 0.3)); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat === MAT.snow ? MAT.drift : mat);
    m.scale.set(w, h, l); m.position.y = -h * 0.25; m.rotation.y = r() * Math.PI; return m;
}
// 가드레일/난간: 긴 가로대(가만히) + 기둥 그림(흐르는 판)
function railTex(kind) {
    return canvasTex(256, 64, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        if (kind === 'bridge') {   // 다리 난간: 세로 살 촘촘
            g.fillStyle = '#5a6576'; for (let x = 0; x < w; x += 16) g.fillRect(x, 8, 4, h - 8);
            g.fillRect(0, 4, w, 6); g.fillStyle = '#dfe8f5'; g.fillRect(0, 0, w, 5);
        } else if (kind === 'fence') {
            g.fillStyle = '#4a3526'; for (let x = 0; x < w; x += 64) g.fillRect(x, 4, 10, h - 4);
        } else {                    // 고속도로 가드레일 기둥
            g.fillStyle = '#3e4553'; for (let x = 0; x < w; x += 128) g.fillRect(x, 10, 10, h - 10);
            g.fillStyle = '#dfe8f5'; for (let x = 0; x < w; x += 128) g.fillRect(x - 1, 6, 12, 5);
        }
    }, true);
}
// 난간 한 조각(길이 SEG) — 장면 조각(strip)마다 하나씩
const railMats = {};
function railing(parent, x, kind, h = 1.4) {
    if (!railMats[kind]) { const tex = railTex(kind); tex.repeat.set(SEG / (kind === 'bridge' ? 5 : 20), 1); railMats[kind] = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }); }
    const m = mesh(new THREE.PlaneGeometry(SEG, h), railMats[kind], x, h / 2, 0, parent);
    m.rotation.y = Math.PI / 2;
    if (kind !== 'fence') {   // 가로대(W빔) + 위에 쌓인 눈
        box(0.25, 0.35, SEG, MAT.steel, x, h * 0.75, 0, parent);
        box(0.3, 0.1, SEG, MAT.snow, x, h * 0.75 + 0.22, 0, parent);
    }
}
// 사람 실루엣(웅크림) — 주행 장면에선 작게, 불가에만
function huddled(r, sit) {
    const g = new THREE.Group();
    const body = mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.1, 7), MAT.person, 0, sit ? 0.95 : 0.95, 0, g);
    body.rotation.x = 0.35;
    mesh(new THREE.SphereGeometry(0.24, 8, 6), MAT.person, 0, sit ? 1.6 : 1.65, -0.22, g);
    if (sit) box(0.7, 0.45, 0.6, MAT.wood, 0, 0.22, 0.1, g);
    g.position.y = sit ? 0 : 0.0;
    g.rotation.y = r() * Math.PI * 2;
    return g;
}
// 화로: 쇠 바구니 + 흔들리는 불빛 + 땅 주황 웅덩이
function brazier(parent, x, z, r) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.9, 8, 1, true), MAT.dark, 0, 0.75, 0, g);
    mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.15, 8), basic(0xff7a2a), 0, 1.1, 0, g);
    const f1 = glow(0xff8a30, 2.6, 0.95, true); f1.position.y = 1.5; g.add(f1);
    const f2 = glow(0xffc070, 1.2, 1, true); f2.position.y = 1.3; g.add(f2);
    pool(0xff8a3a, 10, 10, 0.45, g, 0, 0);
    g.userData.fire = [f1, f2]; g.userData.seed = r() * 10;
    parent.add(g); return g;
}
function flickerFires(fires, t) {
    fires.forEach(f => {
        const s = f.userData.seed, k = 0.85 + Math.sin(t * 11 + s) * 0.08 + Math.sin(t * 27 + s * 3) * 0.06;
        f.userData.fire[0].scale.set(2.6 * k, 3.0 * k, 1); f.userData.fire[1].scale.setScalar(1.2 * k);
    });
}
// 피어오르는 연기/증기 (한 묶음 = 여러 뭉게가 차례로 올라가며 사라짐)
function smoke(parent, x, y, z, opts = {}) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const n = opts.n || 6, puffs = [];
    for (let i = 0; i < n; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.puff, color: opts.color || 0x9aa6bd, transparent: true, opacity: 0, depthWrite: false, fog: true }));
        g.add(s); puffs.push({ s, ph: i / n });
    }
    g.userData.smoke = { puffs, rise: opts.rise || 8, size: opts.size || 4, drift: opts.drift || 3, speed: opts.speed || 0.25, op: opts.op || 0.5 };
    parent.add(g); return g;
}
function tickSmoke(list, t) {
    list.forEach(g => {
        const d = g.userData.smoke;
        d.puffs.forEach(p => {
            const k = (t * d.speed + p.ph) % 1;
            p.s.position.set(k * d.drift, k * d.rise, k * d.drift * 0.4);
            p.s.scale.setScalar(d.size * (0.5 + k * 1.4));
            p.s.material.opacity = d.op * Math.sin(k * Math.PI);
        });
    });
}

/* ---------- 장면 1: 🏢 마지막 퇴근 ---------- */
function buildOffice(root, ctx) {
    const sc = ctx.sc, r = seeded(101), lamps = [];
    const facades = [0, 1, 2, 3, 4].map(i => facadeTex(200 + i, 0.012 + (i % 2) * 0.008));
    const mats = facades.map(f => new THREE.MeshLambertMaterial({ map: f.map, emissive: 0xffffff, emissiveMap: f.glow, color: 0xb8c0d0 }));
    // 인도(눈 덮임)
    ctx.strip(g => [-1, 1].forEach(sd => box(9, 0.3, SEG, MAT.snowDim, sd * (HALF + 4.5), 0.15, 0, g)));
    // 교차로 2개(260m마다): 가로 도로 · 횡단보도 · 전선에 매달린 신호등
    const crossTex = roadTex('clear');
    [0, -260].forEach(z0 => {
        const g = new THREE.Group();
        const cross = mesh(new THREE.PlaneGeometry(400, 22), lambert(0x1c2230), 0, 0.02, 0, g); cross.rotation.x = -Math.PI / 2;
        [-14, 14].forEach(off => { for (let i = 0; i < 11; i++) { const s = mesh(new THREE.PlaneGeometry(1.2, 4), basic(0xc8d2e2, { transparent: true, opacity: 0.7 }), -10.8 + i * 2.15, 0.04, off, g); s.rotation.x = -Math.PI / 2; } });
        // 전선 + 신호등 2개
        box(28, 0.06, 0.06, MAT.dark, 0, 10.2, -11, g);
        [-1, 1].forEach(sd => box(0.35, 11, 0.35, MAT.pole, sd * 14.5, 5.5, -11, g));
        [-3.2, 4.5].forEach((x, i) => {
            const t = box(0.9, 2.2, 0.8, MAT.dark, x, 8.9, -11, g);
            const lit = i === 0;   // 하나만 빨갛게 남음, 나머지는 꺼짐
            mesh(new THREE.CircleGeometry(0.26, 12), basic(lit ? 0xff4030 : 0x2a1a1a), x, 9.55, -10.58, g);
            mesh(new THREE.CircleGeometry(0.26, 12), basic(0x1f2418), x, 8.9, -10.58, g);
            mesh(new THREE.CircleGeometry(0.26, 12), basic(0x182018), x, 8.25, -10.58, g);
            if (lit) { const gl = glow(0xff3a2a, 1.6, 0.8, true); gl.position.set(x, 9.55, -10.4); g.add(gl); }
        });
        sc.add(g, z0);
    });
    // 빌딩(교차로 자리는 비움)
    [-1, 1].forEach(sd => {
        let z = 30;
        while (z > -SPAN + 30) {
            const w = 20 + r() * 12, d = 22 + r() * 16, h = 26 + r() * 60;
            const zc = z - d / 2;
            const nearCross = [0, -260, -520].some(c => Math.abs(zc - c) < d / 2 + 13);
            if (!nearCross) {
                const g = new THREE.Group();
                const geo = boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, 32);
                mesh(geo, mats[Math.floor(r() * mats.length)], 0, h / 2, 0, g);
                box(w + 0.4, 0.5, d + 0.4, MAT.snow, 0, h + 0.25, 0, g);          // 옥상 눈
                box(w + 1.2, 0.35, d + 1.2, MAT.snowDim, 0, 6.2, 0, g);            // 1층 차양 눈
                box(w + 0.8, 5.8, d + 0.8, lambert(0x10141c), 0, 2.9, 0, g);        // 어두운 1층
                g.position.x = sd * (HALF + 9 + w / 2);
                sc.add(g, zc);
            }
            z -= d + 1 + r() * 4;
        }
    });
    // 가로등(오른쪽 45m마다, 넷 중 하나만 켜짐 · 하나는 깜빡)
    for (let i = 0; i < 12; i++) {
        const sd = i % 2 ? 1 : -1, lit = i % 4 === 1, l = streetLamp(sd, lit, { flicker: i === 5 });
        l.position.x = sd * (HALF + 1.2); lamps.push(sc.add(l, 20 - i * 43.3));
    }
    // 길가에 버려진 차(문 열린 채)
    for (let i = 0; i < 14; i++) {
        const sd = r() < 0.5 ? -1 : 1, c = abandonedCar(r);
        c.position.x = sd * (HALF - 0.6 + r() * 1.5); c.rotation.y += sd * 0.15;
        sc.add(c, 10 - i * 37 - r() * 10);
        const d = drift(r, 2.2, 0.5, 3.5); d.position.set(c.position.x + sd * 0.8, 0, 0); sc.add(d, c.position.z + 1);
    }
    // 멀리 빌딩 실루엣(가만히, 안개 밖 · 노을 앞)
    const far = new THREE.Group();
    for (let i = 0; i < 26; i++) {
        const w = 18 + r() * 30, h = 40 + r() * 120, x = (r() - 0.5) * 700;
        if (Math.abs(x) < 24) continue;
        box(w, h, 20, basic(0x0b0d16, { fog: false }), x, h / 2 - 5, -500 - r() * 30, far);
        if (r() < 0.4) { const gl = glow(C.amber, 2.2, 0.8); gl.position.set(x + (r() - 0.5) * w * 0.6, h * (0.3 + r() * 0.5), -488); far.add(gl); }
    }
    ctx.far.add(far);
    return {
        sc, roadKind: 'clear', fog: [0x161626, 70, 330], snow: { n: 1200, fall: 3, wind: 0.2 },
        sky: skyTex([[0, '#070912'], [0.55, '#151a33'], [0.8, '#3a1d2e'], [0.9, '#a3271f'], [0.95, '#d23a22'], [1, '#2a1520']]),
        hemi: [0x4a5a8a, 0x0a0c14, 0.55], moon: [0xff8a70, 0.18],
        update(t) { flickerLamps(lamps, t); },
    };
}

/* ---------- 장면 2: 🏭 증기 도시 ---------- */
function buildSteam(root, ctx) {
    const sc = ctx.sc, r = seeded(202), lamps = [], fires = [], smokes = [];
    const facades = [0, 1, 2].map(i => facadeTex(300 + i, 0.02, true));
    const mats = facades.map(f => new THREE.MeshLambertMaterial({ map: f.map, emissive: 0xffffff, emissiveMap: f.glow, color: 0xc0a8a0 }));
    ctx.strip(g => [-1, 1].forEach(sd => box(10, 0.3, SEG, MAT.snowDim, sd * (HALF + 5), 0.15, 0, g)));
    // 벽돌 공장·집 (낮고 바짝)
    [-1, 1].forEach(sd => {
        let z = 30;
        while (z > -SPAN + 30) {
            const w = 16 + r() * 10, d = 18 + r() * 18, h = 14 + r() * 16;
            const g = new THREE.Group();
            mesh(boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, 20), mats[Math.floor(r() * 3)], 0, h / 2, 0, g);
            box(w + 0.6, 0.5, d + 0.6, MAT.snow, 0, h + 0.25, 0, g);
            box(w + 1.0, 1.0, d + 1.0, lambert(0x2a1c1a), 0, h - 0.5, 0, g);   // 처마 띠
            if (r() < 0.75) {   // 굴뚝 + 연기
                const cx = (r() - 0.5) * w * 0.5, cz = (r() - 0.5) * d * 0.5, ch = 4 + r() * 6;
                box(1.4, ch, 1.4, lambert(0x3a2622), cx, h + ch / 2, cz, g);
                smokes.push(smoke(g, cx, h + ch, cz, { color: 0x7a8296, size: 5, rise: 14, drift: 6, op: 0.35, speed: 0.12 + r() * 0.08 }));
            }
            g.position.x = sd * (HALF + 10 + w / 2);
            sc.add(g, z - d / 2);
            z -= d + 2 + r() * 5;
        }
    });
    // 길 위를 건너는 큰 증기 관(130m마다) + 이음매에서 새는 김
    for (let i = 0; i < 4; i++) {
        const g = new THREE.Group(), y = 12.5;
        [-1, 1].forEach(sd => {
            const x = sd * (HALF + 3);
            [-1.2, 1.2].forEach(dz => box(0.35, y, 0.35, MAT.steel, x, y / 2, dz, g));
            for (let k = 1; k < 4; k++) { const b = box(0.15, 3.4, 0.15, MAT.steel, x, k * 3, 0, g); b.rotation.x = 0.7 * (k % 2 ? 1 : -1); }
            // 길가로 내려가는 관
            const down = mesh(new THREE.CylinderGeometry(1.0, 1.0, y, 12), MAT.rust, x + sd * 2.6, y / 2, 0, g);
            smokes.push(smoke(g, x + sd * 2.6, 3, 0, { color: 0xb8c4d8, size: 3.5, rise: 7, drift: -sd * 3, op: 0.45, speed: 0.3 }));
        });
        const pipe = mesh(new THREE.CylinderGeometry(1.2, 1.2, ROAD_W + 12, 14), MAT.rust, 0, y, 0, g); pipe.rotation.z = Math.PI / 2;
        box(ROAD_W + 12, 0.4, 1.5, MAT.snow, 0, y + 1.25, 0, g);
        [-8, 0, 8].forEach(x => { const ring = mesh(new THREE.TorusGeometry(1.3, 0.18, 6, 14), MAT.dark, x, y, 0, g); ring.rotation.y = Math.PI / 2; });
        smokes.push(smoke(g, 4 - i * 2, y, 0, { color: 0xc8d2e4, size: 3, rise: 6, drift: 2, op: 0.4, speed: 0.35 }));
        // 관 밑 등
        const l = glow(C.warm, 2.4, 0.8, true); l.position.set(-6, y - 1.6, 0); g.add(l);
        pool(C.warm, 9, 9, 0.22, g, -6, 0);
        sc.add(g, -20 - i * 130);
    }
    // 길가: 화로 + 웅크린 사람 · 눈 덮인 장터 가판대 · 나무 상자
    for (let i = 0; i < 10; i++) {
        const sd = i % 2 ? 1 : -1, g = new THREE.Group(), zc = -i * 52 - r() * 10;
        g.position.x = sd * (HALF + 3.5);
        fires.push(brazier(g, 0, 0, r));
        const n = 1 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) { const p = huddled(r, r() < 0.5); const an = r() * Math.PI * 2; p.position.set(Math.cos(an) * 1.4, 0, Math.sin(an) * 1.4); p.lookAt(0, p.position.y, 0); g.add(p); }
        sc.add(g, zc);
    }
    for (let i = 0; i < 12; i++) {
        const sd = r() < 0.5 ? -1 : 1, g = new THREE.Group();
        [-1.6, 1.6].forEach(x => [-1, 1].forEach(z => box(0.18, 2.4, 0.18, MAT.wood, x, 1.2, z, g)));
        const roof = box(4, 0.15, 2.8, MAT.wood, 0, 2.6, 0, g); roof.rotation.x = 0.18;
        const rs = box(4.2, 0.25, 2.9, MAT.snow, 0, 2.8, 0, g); rs.rotation.x = 0.18;
        box(3.4, 0.9, 1.6, MAT.wood, 0, 0.8, 0, g); box(3.5, 0.15, 1.7, MAT.snow, 0, 1.3, 0, g);
        g.position.x = sd * (HALF + 6 + r() * 2); g.rotation.y = (r() - 0.5) * 0.3;
        sc.add(g, -15 - i * 43);
        if (r() < 0.6) { const b = box(1.2, 0.9, 1.2, MAT.wood, sd * (HALF + 2.2), 0.45, 0); b.rotation.y = r(); sc.add(b, -30 - i * 43); }
    }
    for (let i = 0; i < 10; i++) { const sd = i % 2 ? -1 : 1, l = streetLamp(sd, i % 3 === 0); l.position.x = sd * (HALF + 1); lamps.push(sc.add(l, -8 - i * 52)); }
    for (let i = 0; i < 6; i++) { const sd = r() < 0.5 ? -1 : 1, c = abandonedCar(r, { buried: r() < 0.3 }); c.position.x = sd * (HALF - 0.4); sc.add(c, -40 - i * 85); }
    // 지평선의 꺼져 가는 발전탑(가만히)
    const tower = new THREE.Group(); tower.position.set(0, 0, -470);
    const tmat = basic(0x120e14, { fog: false });
    mesh(new THREE.CylinderGeometry(26, 34, 70, 16), tmat, 0, 35, 0, tower);
    mesh(new THREE.CylinderGeometry(30, 26, 26, 16), tmat, 0, 83, 0, tower);
    for (let k = 0; k < 10; k++) { const an = k / 10 * Math.PI * 2; box(2.4, 40, 2.4, tmat, Math.cos(an) * 31, 108, Math.sin(an) * 31, tower); }
    for (let k = 0; k < 6; k++) { mesh(new THREE.TorusGeometry(35 + k * 0.3, 1.0, 4, 24), tmat, 0, 20 + k * 12, 0, tower).rotation.x = Math.PI / 2; }
    [[-12, 40], [10, 52], [-4, 22]].forEach(([x, y]) => box(5, 7, 1, basic(0xff7a3a, { fog: false }), x, y, 34, tower));
    const core = glow(0xff6a2a, 110, 0.55); core.position.set(0, 100, 10); tower.add(core);
    const core2 = glow(0xffa050, 50, 0.6); core2.position.set(0, 98, 20); tower.add(core2);
    smokes.push(smoke(tower, 0, 120, 0, { color: 0x3a2a30, size: 70, rise: 120, drift: 40, op: 0.55, speed: 0.04, n: 8 }));
    ctx.far.add(tower);
    return {
        sc, roadKind: 'snowy', fog: [0x1a2030, 50, 300], snow: { n: 1500, fall: 3.5, wind: 0.6 },
        sky: skyTex([[0, '#06080f'], [0.5, '#141a2c'], [0.82, '#2c2532'], [0.93, '#4a2a2a'], [1, '#1a2030']]),
        hemi: [0x50608a, 0x140c0a, 0.6], moon: [0xff9a6a, 0.22],
        update(t) {
            flickerFires(fires, t); tickSmoke(smokes, t);
            const k = 0.5 + 0.12 * Math.sin(t * 1.7) + 0.08 * Math.sin(t * 5.3) - (Math.sin(t * 0.6) > 0.93 ? 0.3 : 0);   // 꺼질 듯 말 듯
            core.material.userData.base = k; core2.material.userData.base = k + 0.05;
        },
    };
}

/* ---------- 장면 3: 🌉 얼어붙은 강 다리 ---------- */
function buildBridge(root, ctx) {
    const sc = ctx.sc, r = seeded(303), lamps = [];
    ctx.groundKind = 'none';
    // 아래 얼어붙은 강 + 다리 바닥 + 난간 (40m 조각)
    const ice = iceTex(false), iceG = iceTex(true);
    [ice, iceG].forEach(t => t.repeat.set(1600 / 80, SEG / 80));
    const iceMat = new THREE.MeshLambertMaterial({ map: ice, emissive: 0xffffff, emissiveMap: iceG, emissiveIntensity: 0.55 });
    const deckMat = lambert(0x2a313c);
    ctx.strip((g) => {
        const river = mesh(new THREE.PlaneGeometry(1600, SEG), iceMat, 0, -26, 0, g); river.rotation.x = -Math.PI / 2;
        box(ROAD_W + 4, 2.2, SEG, MAT.concrete, 0, -1.1, 0, g);
        box(ROAD_W + 6, 1.2, SEG, deckMat, 0, -2.8, 0, g);
        [-1, 1].forEach(sd => { box(1.6, 0.5, SEG, MAT.snow, sd * (HALF + 0.9), 0.25, 0, g); railing(g, sd * (HALF + 1.8), 'bridge'); });
    });
    // 주탑(260m마다) + 늘어진 큰 줄 + 세로 줄
    const TH = 62, TX = HALF + 4.5;
    for (let i = 0; i < 2; i++) {
        const g = new THREE.Group();
        [-1, 1].forEach(sd => {
            box(3, TH + 26, 3.6, MAT.concrete, sd * TX, (TH - 26) / 2 + 0, 0, g);
            box(3.3, 0.6, 3.9, MAT.snow, sd * TX, TH + 0.3, 0, g);
            // 큰 줄: 주탑 꼭대기 → 가운데 아래로 늘어짐 → 다음 주탑
            const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(sd * TX, TH, 0), new THREE.Vector3(sd * TX, -36, -130), new THREE.Vector3(sd * TX, TH, -260));
            mesh(new THREE.TubeGeometry(curve, 40, 0.45, 6), lambert(0x8a96aa), 0, 0, 0, g);
            for (let z = -8; z > -260; z -= 9) {
                const tt = -z / 260, y = (1 - tt) * (1 - tt) * TH + 2 * (1 - tt) * tt * -36 + tt * tt * TH;
                box(0.12, y - 1, 0.12, lambert(0x7a8496), sd * TX, (y + 1) / 2, z, g);
            }
        });
        box(TX * 2 + 3, 3, 3.4, MAT.concrete, 0, TH - 4, 0, g);
        const xb = box(TX * 2 + 3, 0.5, 3.6, MAT.snow, 0, TH - 2.3, 0, g);
        [[-1, 1], [1, -1]].forEach(([a, b]) => { const brace = box(0.8, 30, 0.8, MAT.concrete, 0, TH - 22, 0, g); brace.rotation.z = Math.atan2(TX * 2, 30) * a * 0.92; });
        sc.add(g, -60 - i * 260);
    }
    // 가로등 30m마다, 셋 중 하나만 켜짐
    for (let i = 0; i < 18; i++) {
        const sd = i % 2 ? 1 : -1, l = streetLamp(sd, Math.floor(i / 2) % 3 === 0, { flicker: i === 7, reach: 2.6 });
        l.position.x = sd * (HALF + 1.4); lamps.push(sc.add(l, 10 - i * 29));
    }
    // 눈에 묻힌 차
    for (let i = 0; i < 16; i++) {
        const sd = r() < 0.5 ? -1 : 1, c = abandonedCar(r, { buried: r() < 0.5, turn: 0.4 });
        c.position.x = sd * (HALF - 0.5 + r()); sc.add(c, -i * 33 - r() * 12);
        const d = drift(r, 2.6, 0.7, 5); d.position.x = sd * (HALF + 0.2); sc.add(d, c.position.z + 2);
    }
    // 얼음에 갇혀 기운 배
    const shipMat = lambert(0x2a3442), shipRed = lambert(0x5a2224), shipW = lambert(0x9aa6b8);
    for (let i = 0; i < 6; i++) {
        const sd = i % 2 ? 1 : -1, g = new THREE.Group(), L = 30 + r() * 40, W = 7 + r() * 5;
        box(W, 5, L, i % 3 === 0 ? shipRed : shipMat, 0, 0, 0, g);
        box(W * 0.8, 4, L * 0.25, shipW, 0, 4.5, L * 0.2, g);
        box(W * 0.6, 3, L * 0.15, shipW, 0, 8, L * 0.2, g);
        box(W + 0.4, 0.4, L, MAT.snow, 0, 2.7, 0, g);
        if (r() < 0.5) { const gl = glow(C.amber, 2.5, 0.7, true); gl.position.set(W * 0.3, 8, L * 0.2 - 2); g.add(gl); }
        g.rotation.set((r() - 0.5) * 0.15, r() * 0.6 - 0.3, sd * (0.08 + r() * 0.12));
        g.position.set(sd * (60 + r() * 120), -25, 0);
        sc.add(g, -i * 87 - r() * 30);
    }
    // 멀리 완전히 꺼진 도시(가만히)
    const far = new THREE.Group();
    for (let i = 0; i < 40; i++) { const w = 12 + r() * 26, h = 20 + r() * 70, x = (r() - 0.5) * 900; box(w, h, 20, basic(0x0a0e18, { fog: false }), x, h / 2 - 20, -520 - r() * 40, far); }
    ctx.far.add(far);
    return {
        sc, roadKind: 'snowy', fog: [0x0c1222, 60, 340], snow: { n: 900, fall: 2.5, wind: 0.4 },
        sky: skyTex([[0, '#03050a'], [0.6, '#070b16'], [0.92, '#0f1626'], [1, '#0c1222']]),
        hemi: [0x40507a, 0x05070c, 0.5], moon: [0x9ab0ff, 0.3],
        update(t) { flickerLamps(lamps, t); },
    };
}

/* ---------- 장면 4: 🚂 설원의 열차 ---------- */
function buildTrain(root, ctx) {
    const sc = ctx.sc, r = seeded(404), smokes = [];
    // 왼쪽 가드레일
    // 선로(왼쪽): 침목 그림 + 레일 2줄 (40m 조각, 가드레일도)
    // 🚂 2단계 B(ctx.opts.trainLane): 선로가 도로 맨 왼쪽 차선 안으로 → 열차가 그 차선을 길게 차지(점프로 못 넘음)
    const TX = ctx.opts.trainLane ? -9 : -(HALF + 9);
    const sleepers = canvasTex(64, 256, (g, w, h) => {
        g.fillStyle = '#8a98ae'; g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 32) { g.fillStyle = '#3a2e28'; g.fillRect(4, y, w - 8, 12); g.fillStyle = 'rgba(220,230,245,0.5)'; g.fillRect(4, y, w - 8, 3); }
    }, true);
    sleepers.repeat.set(1, SEG / 8);
    const bedMat = new THREE.MeshLambertMaterial({ map: sleepers }), railMat = lambert(0x5a6070);
    ctx.strip((g) => {
        railing(g, -(HALF + 1.5), 'guard', 1.1);
        const bed = mesh(new THREE.PlaneGeometry(4.6, SEG), bedMat, TX, 0.08, 0, g); bed.rotation.x = -Math.PI / 2;
        if (ctx.opts.trainLane) for (let k = 0; k < SEG / 4; k++) box(0.35, 0.5, 0.35, (k % 2) ? MAT.snow : basic(0xc0392b), TX + 3, 0.25, -SEG / 2 + 2 + k * 4, g);   // 선로와 도로 사이 빨강·하양 말뚝
        [-1, 1].forEach(sd => box(0.18, 0.25, SEG, railMat, TX + sd * 1.45, 0.25, 0, g));
    });
    // 열차: 기관차 + 객차 20칸 (창마다 따뜻한 불빛)
    const train = new THREE.Group(); train.position.x = TX; train.scale.setScalar(1.3); root.add(train);
    const winTex = canvasTex(512, 64, (g, w, h) => {
        g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 10; i++) { const on = (i * 7) % 10 !== 3; g.fillStyle = on ? '#ffbf70' : '#1a1410'; g.fillRect(14 + i * 50, 16, 30, 30); }
    });
    const carMat = new THREE.MeshLambertMaterial({ color: 0x2c3442 });
    const winMat = new THREE.MeshBasicMaterial({ map: winTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const CL = 15;
    for (let i = 0; i < 20; i++) {
        const z = 14 + i * (CL + 1.2);
        box(3.4, 3.8, CL, carMat, 0, 2.6, z, train);
        box(3.6, 0.3, CL, MAT.snow, 0, 4.65, z, train);
        box(3.0, 0.5, CL - 1, MAT.dark, 0, 0.55, z, train);
        [-1, 1].forEach(sd => { const w = mesh(new THREE.PlaneGeometry(CL - 1, 1.6), winMat, sd * 1.72, 3.0, z, train); w.rotation.y = sd * Math.PI / 2; });
        if (i % 3 === 0) { const gl = glow(C.amber, 4, 0.25, true); gl.position.set(1.9, 3, z); train.add(gl); }
    }
    // 기관차(앞 = -z)
    const loco = new THREE.Group(); train.add(loco);
    const lm = lambert(0x232a34);
    const boiler = mesh(new THREE.CylinderGeometry(1.8, 1.8, 11, 12), lm, 0, 2.9, -2, loco); boiler.rotation.x = Math.PI / 2;
    box(3.6, 4.6, 4.5, lm, 0, 3.0, 5.5, loco);
    box(3.8, 0.3, 4.8, MAT.snow, 0, 5.4, 5.5, loco);
    mesh(new THREE.CylinderGeometry(0.6, 0.8, 2.2, 8), lm, 0, 5.4, -5.5, loco);
    const plow = box(3.6, 1.6, 1.6, MAT.steel, 0, 0.9, -8, loco); plow.rotation.x = -0.6;
    box(3.2, 1.0, 13, MAT.dark, 0, 0.9, 0, loco);
    for (let k = -3; k <= 3; k++) [-1, 1].forEach(sd => { const wh = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 12), MAT.dark, sd * 1.6, 0.95, k * 1.9, loco); wh.rotation.z = Math.PI / 2; });
    const head = glow(0xfff0c0, 6, 0.9, true); head.position.set(0, 3.3, -7.8); loco.add(head);
    const beam = mesh(new THREE.PlaneGeometry(9, 40), additive(0xffe0a0, 0.35, TEX.beam, { fog: true }), 0, 0.12, -28, loco); beam.rotation.x = -Math.PI / 2;
    const cab = glow(C.amber, 3, 0.6, true); cab.position.set(1.9, 3.6, 5.5); loco.add(cab);
    smokes.push(smoke(loco, 0, 6.6, -5.5, { color: 0x30343e, size: 6, rise: 6, drift: 0, op: 0.7, speed: 0.6, n: 10 }));
    // 열차가 일으키는 눈보라
    smokes.push(smoke(loco, 2.5, 0.8, 0, { color: 0xc8d4e8, size: 5, rise: 2, drift: 4, op: 0.35, speed: 0.8, n: 8 }));
    // 오른쪽: 기운 전봇대 + 늘어진 전선 + 고드름
    const PX = HALF + 9;
    for (let i = 0; i < 13; i++) {
        const g = new THREE.Group();
        box(0.45, 11, 0.45, MAT.wood, 0, 5.5, 0, g);
        box(4.2, 0.3, 0.3, MAT.wood, 0, 10, 0, g);
        box(0.6, 0.2, 0.5, MAT.snow, 0, 11.1, 0, g);
        [-1.8, 0, 1.8].forEach(x => {
            const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 10.2, 0), new THREE.Vector3(x, 6.5, -20), new THREE.Vector3(x, 10.2, -40));
            mesh(new THREE.TubeGeometry(curve, 10, 0.05, 3), MAT.dark, 0, 0, 0, g);
            for (let k = 1; k < 6; k++) { const tt = k / 6, y = (1 - tt) * (1 - tt) * 10.2 + 2 * (1 - tt) * tt * 6.5 + tt * tt * 10.2; const ic = mesh(new THREE.ConeGeometry(0.07, 0.6, 4), lambert(0xcfe4ff), x, y - 0.35, -tt * 40, g); ic.rotation.x = Math.PI; }
        });
        g.rotation.z = (r() - 0.5) * 0.25 + 0.08; g.position.set(PX, -0.4, 0);
        sc.add(g, 10 - i * 40);
    }
    // 눈밭에 버려진 것들: 차 · 상자 · 가방
    for (let i = 0; i < 12; i++) {
        const g = new THREE.Group(), x = HALF + 3 + r() * 14;
        const k = r();
        if (k < 0.4) { const c = abandonedCar(r, { buried: true, turn: 2 }); g.add(c); }
        else if (k < 0.75) { const b = box(1.6, 1.3, 1.6, MAT.wood, 0, 0.6, 0, g); b.rotation.y = r(); box(1.7, 0.15, 1.7, MAT.snow, 0, 1.3, 0, g).rotation.y = b.rotation.y; }
        else { const s = box(1.1, 0.7, 0.4, lambert(0x5a3a2a), 0, 0.3, 0, g); s.rotation.set(0, r() * 3, 0.3); }
        g.position.x = r() < 0.25 ? -(HALF + 4 + r() * 6) : x;
        sc.add(g, -i * 43 - r() * 15);
    }
    for (let i = 0; i < 26; i++) { const d = drift(r, 3 + r() * 6, 0.6 + r() * 1.2, 4 + r() * 8); d.position.x = (r() < 0.5 ? -1 : 1) * (HALF + 6 + r() * 60); sc.add(d, -r() * SPAN + 40); }
    return {
        sc, roadKind: 'snowy', fog: [0x0e1526, 40, 290], snow: { n: 1600, fall: 3, wind: 1.6 },
        sky: skyTex([[0, '#020308'], [0.7, '#060a14'], [0.93, '#101a2c'], [1, '#0e1526']]),
        hemi: [0x46587e, 0x05070c, 0.55], moon: [0x9ab0ff, 0.3],
        update(t, dz, info) {
            tickSmoke(smokes, t);
            // 장면이 시작되면 뒤에서 따라와 옆에 붙고(8초), 끝나기 6초 전부터 앞으로 멀어져 사라짐
            train.visible = info.active;
            if (!info.active) return;
            const ease = k => k * k * (3 - 2 * k);
            let z = -40 - 30 * Math.sin(t * 0.12);   // 앞서거니 뒤서거니
            if (info.tIn < 8) z = 420 + (z - 420) * ease(info.tIn / 8);
            if (info.tLeft < 6) z = z + (-700 - z) * ease(1 - info.tLeft / 6);
            // 게임: 갈림길 앞에선 더 일찍 떠남(opts.trainGone = 다 떠나 있을 때(초) 목록) → 왼쪽 차선이 비어 '돌아가는 길'을 고를 수 있음
            const gone = (ctx.opts.trainGone || []).find(g => g > t - info.tIn && g <= t + info.tLeft);
            if (gone != null) { const k = Math.max(0, Math.min(1, (t - (gone - 6)) / 6)); z = z + (-700 - z) * ease(k); if (k >= 1) train.visible = false; }
            train.position.z = z;
        },
        // 🚂 2단계 B: 열차가 차지한 차선(x)과 앞뒤 끝(z, 크기 1.3배 반영) — 없으면 null
        trainBlock: () => train.visible ? { x: TX, z0: train.position.z - 11.5, z1: train.position.z + 430 } : null,
    };
}

/* ---------- 장면 5: 🏠 그의 집 ---------- */
function buildHouse(root, ctx) {
    const sc = ctx.sc, r = seeded(505), smokes = [];
    // 부러진 울타리 + 반사 기둥
    for (let i = 0; i < 24; i++) {
        const sd = i % 2 ? 1 : -1, g = new THREE.Group();
        const n = 2 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) { const p = box(0.3, 1.6 + r() * 0.4, 0.3, MAT.wood, 0, 0.8, -k * 2.4, g); p.rotation.z = (r() - 0.5) * 0.4; box(0.34, 0.12, 0.34, MAT.snow, p.position.x, 1.65, p.position.z, g); }
        [0.6, 1.2].forEach(y => { if (r() < 0.8) { const rail = box(0.12, 0.18, 2.4 * (n - 1) + 0.4, MAT.wood, 0, y, -1.2 * (n - 1), g); rail.rotation.x = (r() - 0.5) * 0.25; } });
        if (r() < 0.4) { const fallen = box(0.14, 0.18, 2.6, MAT.wood, sd * 0.6, 0.15, -2.4 * n, g); fallen.rotation.y = 0.5; }
        g.position.x = sd * (HALF + 0.8 + r() * 1.5); g.rotation.y = sd * (r() * 0.25);
        sc.add(g, 10 - i * 22);
        if (i % 3 === 0) { const rp = new THREE.Group(); box(0.3, 1.3, 0.3, basic(0xd8dee8), 0, 0.65, 0, rp); box(0.32, 0.25, 0.32, basic(0x111111), 0, 1.0, 0, rp); box(0.18, 0.12, 0.05, basic(0xff4030), 0, 1.15, 0.16, rp); rp.position.x = -sd * (HALF + 0.5); sc.add(rp, 4 - i * 22); }
    }
    for (let i = 0; i < 30; i++) { const d = drift(r, 4 + r() * 10, 0.8 + r() * 2, 5 + r() * 10); d.position.x = (r() < 0.5 ? -1 : 1) * (HALF + 3 + r() * 50); sc.add(d, -r() * SPAN + 40); }
    // 길 끝 작은 집(가만히 — 게임에선 도착지)
    const hz = -62, house = new THREE.Group(); house.position.set(0, 0, hz); house.scale.setScalar(1.8); root.add(house);
    const logs = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#3a2618'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = '#4e3422'; g.fillRect(0, y, w, 12); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 12, w, 4); } }, true);
    logs.repeat.set(3, 2);
    const wm = new THREE.MeshLambertMaterial({ map: logs });
    box(14, 7, 10, wm, 0, 3.5, 0, house);
    const roofL = box(16, 0.6, 7.2, MAT.snow, 0, 9.3, -2.5, house); roofL.rotation.x = -0.71;
    const roofR = box(16, 0.6, 7.2, MAT.snow, 0, 9.3, 2.5, house); roofR.rotation.x = 0.71;
    const gable = new THREE.Shape(); gable.moveTo(-5, 0); gable.lineTo(5, 0); gable.lineTo(0, 4.3); gable.closePath();
    [-7, 7].forEach(x => { const gm = mesh(new THREE.ShapeGeometry(gable), wm, x, 7, 0, house); gm.rotation.y = Math.PI / 2; });
    box(1.4, 4, 1.4, lambert(0x3a3030), 3.5, 10.5, 1.5, house);
    box(1.6, 0.4, 1.6, MAT.snow, 3.5, 12.6, 1.5, house);
    smokes.push(smoke(house, 3.5, 13, 1.5, { color: 0xb0b8c8, size: 2.6, rise: 9, drift: 2.5, op: 0.4, speed: 0.15 }));
    // 현관(길 쪽 = +z) · 계단 · 노란 창 하나
    box(14.5, 0.4, 3.5, wm, 0, 1.2, 6.6, house); box(14.6, 0.3, 3.6, MAT.snow, 0, 1.5, 6.6, house);
    for (let k = 0; k < 3; k++) box(2.4, 0.35, 0.8, wm, -1.5, 0.2 + k * 0.4, 9 - k * 0.6, house);
    [-6.8, -1.5 - 1.3, -1.5 + 1.3, 6.8].forEach(x => box(0.25, 4.5, 0.25, wm, x, 3.5, 8.2, house));
    box(14.8, 0.3, 3.8, wm, 0, 5.8, 6.8, house); box(15, 0.35, 4, MAT.snow, 0, 6.1, 6.8, house);
    box(1.8, 3, 0.1, lambert(0x2a1a10), -1.5, 3.1, 5.06, house);
    const win = box(2.2, 1.7, 0.1, basic(0xffc46a), 3.2, 3.4, 5.06, house);
    let lightV = 1;   // 창 불빛 0~1 (게임: 돌아가는 길이면 닿을 무렵 꺼짐)
    const wg = glow(0xffb050, 6, 0.75, true); wg.position.set(3.2, 3.4, 5.6); house.add(wg);
    const winPool = pool(0xffb050, 16, 12, 0.35, house, 2, 10);
    // 집 둘레 울타리
    [[-1], [1]].forEach(([sd]) => { for (let k = 0; k < 6; k++) { box(0.25, 1.3, 0.25, MAT.wood, sd * (5 + k * 2), 0.65, 11 - k * 0.5, house); } box(0.12, 0.15, 11, MAT.wood, sd * 10, 0.9, 9.7, house).rotation.y = Math.PI / 2 - sd * 0.05; });
    const yard = drift(r, 24, 1.6, 18); yard.position.set(0, -0.3, 0); house.add(yard);
    // 오로라(흐르는 커튼)
    const auroraTex = canvasTex(1024, 256, (g, w, h) => {
        g.filter = 'blur(7px)';
        for (let band = 0; band < 2; band++) for (let x = -20; x < w + 20; x += 2) {
            const top = 50 + band * 30 + Math.sin(x * 0.006 + band * 2) * 34 + Math.sin(x * 0.019 + band) * 12;
            const a = (0.10 + 0.10 * Math.sin(x * 0.045 + band * 3) * Math.sin(x * 0.011)) * (band ? 0.6 : 1);
            if (a <= 0) continue;
            const gr = g.createLinearGradient(0, top, 0, top + 120);
            gr.addColorStop(0, 'rgba(110,255,190,0)'); gr.addColorStop(0.25, `rgba(110,250,190,${a * 1.4})`); gr.addColorStop(0.6, `rgba(70,210,180,${a * 0.6})`); gr.addColorStop(1, 'rgba(50,140,170,0)');
            g.fillStyle = gr; g.fillRect(x, top, 3, 120);
        }
    }, true);
    const aurora = mesh(new THREE.PlaneGeometry(900, 260), additive(0xffffff, 0.9, auroraTex, { fog: false, side: THREE.DoubleSide }), 0, 190, -540, ctx.far);
    aurora.rotation.x = 0.25;
    return {
        sc, roadKind: 'buried', fog: [0x0f1828, 60, 300], snow: { n: 2200, fall: 4, wind: 1.2 }, traffic: false,
        sky: skyTex([[0, '#02040a'], [0.6, '#081020'], [0.9, '#122036'], [1, '#0f1828']], (g, w, h) => {
            const r2 = seeded(9); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r2() * 0.5})`; g.fillRect(r2() * w, r2() * h * 0.7, 1.5, 1.5); }
        }),
        hemi: [0x5a72a0, 0x06080e, 0.6], moon: [0x9adcd0, 0.28],
        update(t, dz, info) {
            tickSmoke(smokes, t);
            // 집 = 도착지: 장면이 시작되면 멀리서 다가와 8초 뒤 길 끝(z -62)에 멈춤
            house.visible = info.active || info.tNext < 6;
            house.position.z = info.active ? -62 - Math.max(0, 8 - info.tIn) * info.speed : -62 - (info.tNext + 8) * info.speed;
            auroraTex.offset.x = t * 0.004; aurora.material.userData.base = 0.75 + 0.2 * Math.sin(t * 0.4);
            wg.material.opacity = (0.65 + 0.12 * Math.sin(t * 2.1) + (Math.sin(t * 0.9) > 0.97 ? -0.4 : 0)) * lightV;   // 겨우 버티는 불빛
            win.material.color.setHex(0xffc46a).multiplyScalar(0.08 + 0.92 * lightV); winPool.material.opacity = 0.35 * lightV;
        },
        setLight(v) { lightV = Math.max(0, Math.min(1, v)); },
    };
}

/* ---------- 장면 6: 🌨️ 눈보라 ---------- */
function buildBlizzard(root, ctx) {
    const sc = ctx.sc, r = seeded(606), lamps = [];
    // 가드레일 + 반대편 차로(왼쪽 너머) (40m 조각)
    ctx.strip((g) => {
        [-1, 1].forEach(sd => railing(g, sd * (HALF + 1.5), 'guard', 1.1));
        const opp = mesh(new THREE.PlaneGeometry(22, SEG), ctx.roadMat('snowy'), -(HALF + 16), 0.02, 0, g); opp.rotation.x = -Math.PI / 2;
    });
    for (let i = 0; i < 9; i++) { const sd = i % 2 ? 1 : -1, l = streetLamp(sd, i % 2 === 0, { h: 10, reach: 3 }); l.position.x = sd * (HALF + 3); lamps.push(sc.add(l, -i * 58)); }
    for (let i = 0; i < 14; i++) {
        const sd = r() < 0.5 ? -1 : 1, c = abandonedCar(r, { buried: r() < 0.4 });
        c.position.x = sd < 0 ? -(HALF + 6 + r() * 20) : HALF + 4 + r() * 6; sc.add(c, -i * 38 - r() * 10);
    }
    for (let i = 0; i < 20; i++) { const d = drift(r, 3 + r() * 5, 0.6 + r(), 5 + r() * 6); d.position.x = (r() < 0.5 ? -1 : 1) * (HALF + 2 + r() * 12); sc.add(d, -r() * SPAN + 40); }
    // 반대편에서 오는 차 불빛(멀리 흐릿하게, 안개를 뚫고)
    const oncoming = [];
    for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        [-0.8, 0.8].forEach(x => { const h = glow(0xfff2d0, 2.6, 0.9); h.position.set(x, 0.9, 0); g.add(h); });
        g.position.set(-(HALF + 11 + (i % 2) * 6), 0, -60 - i * 120);
        ctx.root.add(g); oncoming.push(g);
    }
    return {
        sc, roadKind: 'snowy', fog: [0x2c3549, 2, 62], snow: { n: 3500, fall: 2, wind: 3, streak: true }, tailLights: true,
        sky: skyTex([[0, '#0a0f1a'], [1, '#1a2234']]),
        hemi: [0x5a6a90, 0x0a0c14, 0.7], moon: [0x9ab0ff, 0.2],
        update(t, dz, info) {
            flickerLamps(lamps, t);
            oncoming.forEach(g => { g.position.z += dz * 2.2; if (g.position.z > 30) g.position.z -= 480; });
            oncoming.forEach(g => { g.visible = info.active; });
        },
    };
}

/* ---------- 장면 7: 🧊 갈림길 · 얼음 호수 ---------- */
function buildLake(root, ctx) {
    const sc = ctx.sc, r = seeded(707);
    ctx.groundKind = 'left';   // 눈밭은 왼쪽만, 오른쪽은 얼음
    // 오른쪽 = 얼음 호수 (도로 오른쪽 가장자리부터) + 왼쪽 가드레일 (40m 조각)
    const ice = iceTex(false), iceG = iceTex(true);
    [ice, iceG].forEach(t => t.repeat.set(700 / 100, SEG / 100));
    const iceMat = new THREE.MeshLambertMaterial({ map: ice, emissive: 0xffffff, emissiveMap: iceG, emissiveIntensity: 0.8 });
    ctx.strip((g) => {
        const lake = mesh(new THREE.PlaneGeometry(700, SEG), iceMat, HALF + 4 + 350, -0.25, 0, g); lake.rotation.x = -Math.PI / 2;
        railing(g, -(HALF + 1.5), 'guard', 1.1);
    });
    // 호숫가 눈 둔덕 · 깨진 얼음 조각
    for (let i = 0; i < 22; i++) { const d = drift(r, 2 + r() * 4, 0.4 + r() * 0.6, 3 + r() * 5); d.position.x = HALF + 3 + r() * 4; sc.add(d, -r() * SPAN + 40); }
    for (let i = 0; i < 18; i++) { const s = box(2 + r() * 4, 0.35, 2 + r() * 4, lambert(0x5c7aa0), HALF + 10 + r() * 30, -0.1, 0); s.rotation.set((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.4); sc.add(s, -r() * SPAN + 40); }
    // 오른쪽 가드레일은 갈림목 앞뒤만
    // 갈림목(260m마다): 오른쪽으로 빠지는 길 + 반쯤 묻힌 '통행 금지' 표지판 + 줄무늬 막대
    for (let i = 0; i < 2; i++) {
        const g = new THREE.Group();
        const ramp = mesh(new THREE.PlaneGeometry(10, 60), ctx.roadMat('snowy', 60), HALF + 6, 0.03, -30, g); ramp.rotation.x = -Math.PI / 2; ramp.rotation.z = -0.35;
        const post = box(0.35, 7, 0.35, MAT.pole, HALF + 2, 3.2, -6, g); post.rotation.z = -0.18;
        const signTex = canvasTex(256, 128, (c, w, h) => {
            c.fillStyle = '#c9c2a8'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(90,50,30,0.5)'; for (let k = 0; k < 40; k++) c.fillRect(Math.random() * w, Math.random() * h, 6, 3);
            c.strokeStyle = '#222'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
            c.fillStyle = '#222'; c.beginPath(); c.moveTo(150, 44); c.lineTo(200, 64); c.lineTo(150, 84); c.closePath(); c.fill(); c.fillRect(60, 56, 92, 16);
        });
        const sign = mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshLambertMaterial({ map: signTex, side: THREE.DoubleSide }), HALF + 3.2, 6.2, -6, g); sign.rotation.z = -0.2;
        const stripes = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#e8c020'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; for (let k = -2; k < 4; k++) { c.beginPath(); c.moveTo(k * 24, 0); c.lineTo(k * 24 + 12, 0); c.lineTo(k * 24 + 12 + 32, h); c.lineTo(k * 24 + 32, h); c.fill(); } });
        box(0.6, 1.4, 0.6, new THREE.MeshLambertMaterial({ map: stripes }), HALF + 1.4, 0.7, -2, g);
        const sm = drift(r, 2, 0.8, 2); sm.position.set(HALF + 2, 0, -6); g.add(sm);
        // 오른쪽 가드레일 토막(갈림목 앞뒤만)
        box(0.25, 0.35, 120, MAT.steel, HALF + 1.5, 0.85, 64, g); box(0.3, 0.1, 120, MAT.snow, HALF + 1.5, 1.07, 64, g);
        box(0.25, 0.35, 100, MAT.steel, HALF + 1.5, 0.85, -80, g); box(0.3, 0.1, 100, MAT.snow, HALF + 1.5, 1.07, -80, g);
        sc.add(g, -40 - i * 260);
    }
    // 왼쪽 눈밭 너머 돌아가는 길(가만히 · 멀리)
    const loop = mesh(new THREE.PlaneGeometry(14, 700), ctx.roadMat('snowy', 700), -60, 0.03, -380, ctx.far);
    loop.rotation.x = -Math.PI / 2; loop.rotation.z = 0.12;
    for (let i = 0; i < 16; i++) { const d = drift(r, 4 + r() * 8, 0.8 + r() * 1.5, 6 + r() * 8); d.position.x = -(HALF + 6 + r() * 40); sc.add(d, -r() * SPAN + 40); }
    // 호수 건너 작은 집 불빛(가만히) — 가깝지만 닿지 않는
    const far = glow(0xffc070, 7, 0.95); far.position.set(150, 2, -470); ctx.far.add(far);
    const far2 = glow(0xffa040, 22, 0.25); far2.position.set(150, 2, -471); ctx.far.add(far2);
    box(8, 5, 6, basic(0x0a0c12, { fog: false }), 150, 2.5, -476, ctx.far);
    const refl = mesh(new THREE.PlaneGeometry(4, 80), additive(0xffa040, 0.18, TEX.soft, { fog: false }), 150, -0.2, -430, ctx.far); refl.rotation.x = -Math.PI / 2;
    return {
        sc, roadKind: 'snowy', fog: [0x0b1120, 50, 320], snow: { n: 1100, fall: 2.5, wind: 0.8 },
        sky: skyTex([[0, '#020308'], [0.75, '#060a14'], [0.94, '#0e1626'], [1, '#0b1120']]),
        hemi: [0x46587e, 0x05070c, 0.5], moon: [0x9ab0ff, 0.3],
        update(t) { far.material.userData.base = 0.8 + 0.15 * Math.sin(t * 1.3); },
    };
}

const BUILDERS = { office: buildOffice, steam: buildSteam, bridge: buildBridge, train: buildTrain, house: buildHouse, blizzard: buildBlizzard, lake: buildLake };
const LASTRIDE_SCENES = [
    ['office', '🏢 마지막 퇴근'], ['steam', '🏭 증기 도시'], ['bridge', '🌉 얼어붙은 다리'], ['train', '🚂 설원의 열차'],
    ['house', '🏠 그의 집'], ['blizzard', '🌨️ 눈보라'], ['lake', '🧊 갈림길·얼음 호수'],
];

/* ---------- 이어 달리기 순서 (장면 이음새 시안, 12/13) ----------
   tour = 장면을 차례로 지나감(초). 곡이 정해지면(3단계) 곡의 바뀌는 마디에 맞춰 다시 정함.
   home = 집으로 가는 길(엔딩 ①·②) · lake = 갈림길에서 얼음 호수 지름길(엔딩 ③)
   같은 장면이 다시 나와도 됨(12/13 사용자) — 도시 → 다리 → 설원으로 갈수록 황량해지되 사이사이 앞 장면이 한 번 더.
   한 바퀴 = 곡 길이(168.6초, 곡이 바뀌면 다시) — 곡이 끝나 갈 때(약 142초) 집에 닿고 남은 시간은 고요히.
   곡의 바뀌는 마디에 맞추는 건 3단계. */
const LASTRIDE_TOURS = {
    home: [['office', 20], ['steam', 16], ['office', 12], ['bridge', 20], ['steam', 12], ['train', 22], ['bridge', 12], ['train', 20], ['house', 34.6]],
    lake: [['office', 20], ['steam', 16], ['office', 12], ['bridge', 20], ['steam', 12], ['train', 22], ['bridge', 12], ['train', 20], ['lake', 34.6]],
};
/* 🌨️ 2단계 C 눈보라 = 장면이 아니라 갑자기 오는 일(초, 길이) — 미리 알림 BLIZZ_WARN초 전. 곡이 정해지면(3단계) 다시 맞춤 */
const LASTRIDE_BLIZZARDS = { home: [[58, 9], [120, 11]], lake: [[58, 9], [120, 11]] };
const BLIZZ_WARN = 4, BLIZZ_FOG = [0x2c3549, 2, 58];
// loopFrom = 그 초부터 끝까지만 되풀이(무한모드 '끝나지 않는 설원' — 앞부분은 한 번만). 없으면 처음부터 되풀이.
function makeTimeline(list, loopFrom = 0) {
    const total = list.reduce((a, [, d]) => a + d, 0), period = total - loopFrom;
    const wrap = (t) => loopFrom ? (t < total ? Math.max(0, t) : loopFrom + (t - loopFrom) % period) : ((t % total) + total) % total;
    function occurrence(t) {
        const base = t - wrap(t); let acc = 0;
        for (const [kind, d] of list) { if (wrap(t) < acc + d) return { kind, start: base + acc, end: base + acc + d }; acc += d; }
        return { kind: list[0][0], start: base, end: base + list[0][1] };
    }
    function untilNext(kind, t) {   // 다음에 그 장면이 시작될 때까지 남은 초
        let best = Infinity, acc = 0;
        for (const [k, d] of list) { if (k === kind) { let dt = acc - wrap(t); if (dt < 0) dt = acc >= loopFrom ? dt + period : Infinity; best = Math.min(best, dt); } acc += d; }
        return best;
    }
    return { total, loopFrom, wrap, occurrence, untilNext, at: (t) => occurrence(t).kind };
}

/* ---------- 공통 틀: 하늘 · 땅 · 도로 · 빛 · 눈 + 장면 이음새 ----------
   buildLastride(scene, 'office' 같은 장면 하나 | 'home' · 'lake' 이어 달리기)
   이음새 = 네온 출근길 3-8장 방식: 물체마다 '내 차가 그 자리에 닿는 때'의 장면일 때만 보임
   → 다음 장면 입구가 멀리서 다가오고 지나온 뒤쪽은 앞 장면이 남음. 안개·하늘·빛·눈은 천천히 바뀜. */
// 게임(31-lastride.js): which = { list, loop, blizz } 직접 순서 + opts.kinds(미리 다 만들어 둘 장면) → 갈림길에서 setTour 로 길마다 순서를 바꿈
function buildLastride(scene, which, opts = {}) {
    const custom = typeof which === 'object' && which;
    const list = custom ? custom.list : LASTRIDE_TOURS[which] || [[which, 1e6]];
    const tour = custom ? true : !!LASTRIDE_TOURS[which];
    let tl = makeTimeline(list, custom ? custom.loop || 0 : 0);
    const kinds = [...new Set(list.map(([k]) => k).concat(opts.kinds || []))];
    const root = new THREE.Group(); scene.add(root);

    // 도로 그림(눈 정도마다 하나) · 길이마다 반복 수가 달라 그림을 복제해 씀
    const roadCanvas = {}, roadMats = {};
    function roadMat(k, len = SEG) {
        const key = k + '_' + len;
        if (!roadMats[key]) {
            if (!roadCanvas[k]) roadCanvas[k] = roadTex(k);
            const t = roadCanvas[k].clone(); t.needsUpdate = true; t.repeat.set(1, len / ROAD_TEX_LEN);
            roadMats[key] = new THREE.MeshLambertMaterial({ map: t });
        }
        return roadMats[key];
    }
    const snowFull = snowTex(); snowFull.repeat.set(1600 / 40, SEG / 40);
    const snowLeft = snowFull.clone(); snowLeft.needsUpdate = true; snowLeft.repeat.set(800 / 40, SEG / 40);
    const groundMats = { full: new THREE.MeshLambertMaterial({ map: snowFull }), left: new THREE.MeshLambertMaterial({ map: snowLeft }) };

    const built = {};
    kinds.forEach(kind => {
        const sroot = new THREE.Group(); root.add(sroot);
        const far = new THREE.Group(); sroot.add(far);
        const ctx = { root: sroot, sc: scroller(sroot), far, roadMat, groundKind: 'full', opts };
        ctx.strip = (make) => { for (let i = 0; i < SPAN / SEG; i++) { const g = new THREE.Group(); make(g, i); ctx.sc.add(g, Z_NEAR + 30 - SEG / 2 - i * SEG); } };
        const s = BUILDERS[kind](sroot, ctx);
        // 도로 + 눈밭 (40m 조각)
        ctx.strip((g) => {
            const road = mesh(new THREE.PlaneGeometry(ROAD_W + 2, SEG), roadMat(s.roadKind), 0, 0.01, 0, g); road.rotation.x = -Math.PI / 2;
            if (ctx.groundKind === 'full') { const gr = mesh(new THREE.PlaneGeometry(1600, SEG), groundMats.full, 0, -0.05, 0, g); gr.rotation.x = -Math.PI / 2; }
            if (ctx.groundKind === 'left') { const gr = mesh(new THREE.PlaneGeometry(800, SEG), groundMats.left, HALF + 4 - 400, -0.05, 0, g); gr.rotation.x = -Math.PI / 2; }
        });
        // 하늘(멀리 큰 판, 안개 안 받음) — 장면마다 하나, 서로 겹쳐 바뀜
        const sky = mesh(new THREE.PlaneGeometry(1500, 460), basic(0xffffff, { map: s.sky, fog: false, depthWrite: false, transparent: true }), 0, 210, -585 + kinds.indexOf(kind) * 0.5, root);
        sky.renderOrder = -1; sky.material.userData.curved = true;   // 하늘은 굽은 길(19)에서 뺌
        // 멀리 있는 것(실루엣·탑·오로라)은 투명도로 천천히 나타남/사라짐
        const fadeMats = [];
        // 멀리 있는 것은 굽은 길(19)에서 뺌 → 길이 휘어도 지평선 그 자리에 가만히 (12/13 사용자: 정면에 있다가 갑자기 치우침)
        far.traverse(o => { if (o.isSprite) o.userData.cpuCurve = true; else if (o.material) o.material.userData.curved = true; });
        far.traverse(o => { if (o.material && !fadeMats.includes(o.material)) { fadeMats.push(o.material); if (o.material.userData.base == null) o.material.userData.base = o.material.opacity; o.material.transparent = true; } });
        built[kind] = { s, ctx, sky, fadeMats, w: null };
    });

    // 빛 · 안개 (장면 쪽으로 천천히)
    const first = built[tl.at(0)].s;
    scene.fog = new THREE.Fog(first.fog[0], first.fog[1], first.fog[2]);
    scene.background = new THREE.Color(first.fog[0]);
    const hemi = new THREE.HemisphereLight(first.hemi[0], first.hemi[1], first.hemi[2] * 1.7); root.add(hemi);
    const moon = new THREE.DirectionalLight(first.moon[0], first.moon[1] * 2); moon.position.set(-40, 80, -60); root.add(moon);
    const fill = new THREE.DirectionalLight(0x8090c0, 0.35); fill.position.set(10, 20, 40); root.add(fill);   // 뒤에서 차·건물 앞면을 살짝
    const env = { n: first.snow.n, fall: first.snow.fall, wind: first.snow.wind, streak: first.snow.streak ? 1 : 0 };
    const fogBase = { color: new THREE.Color(first.fog[0]), near: first.fog[1], far: first.fog[2] };   // 장면 안개(눈보라 덮기 전)
    // 🌨️ 눈보라(2단계 C): 이어 달리기는 정해진 때 · 버튼으로 바로(forceBlizzard) · opts.blizzard === false 면 끔
    let blizzList = opts.blizzard === false ? [] : (custom ? custom.blizz || [] : LASTRIDE_BLIZZARDS[which] || []).slice();
    let blizzB = 0;   // 0 = 없음 · 1 = 한가운데
    function blizzState(tt) {
        const m = tour ? tl.wrap(tt) : tt;
        let target = 0, warn = -1;
        blizzList.forEach(([st, d]) => {
            if (m >= st && m < st + d) target = 1;
            else if (m < st && st - m <= BLIZZ_WARN) warn = st - m;
        });
        return { target, warn };
    }
    const tmpC = new THREE.Color();

    // 눈: 점(보통) + 선(눈보라 = 빠르게 날아와 줄처럼, 눈보라 장면 쪽으로 갈수록 진하게)
    const NP = Math.max(...kinds.map(k => built[k].s.snow.streak ? 0 : built[k].s.snow.n), 1);
    const NL = Math.max(...kinds.map(k => built[k].s.snow.streak ? built[k].s.snow.n : 0), 0);
    const N = Math.max(NP, NL), pos = new Float32Array(N * 3), vel = new Float32Array(N), r = seeded(77);
    const BX = 70, BY = 34, BZ0 = -170, BZ1 = 24;
    for (let i = 0; i < N; i++) { pos[i * 3] = (r() - 0.5) * BX * 2; pos[i * 3 + 1] = r() * BY; pos[i * 3 + 2] = BZ0 + r() * (BZ1 - BZ0); vel[i] = 0.6 + r() * 0.8; }
    const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(pgeo, new THREE.PointsMaterial({ map: TEX.soft, color: 0xeef4ff, size: 0.42, transparent: true, opacity: 0.9, depthWrite: false, fog: true }));
    points.frustumCulled = false; points.material.userData.curved = true; root.add(points);
    let lines = null, streakPos = null;
    if (NL) {
        streakPos = new Float32Array(NL * 6);
        const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
        lines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.32, fog: true, depthWrite: false }));
        lines.frustumCulled = false; lines.material.userData.curved = true; root.add(lines);
    }

    // 내 차 빛: 헤드라이트가 길에 비침 + 빨간 미등 번짐 (차 메시에 붙임)
    function carLight(carMesh) {
        const beam = mesh(new THREE.PlaneGeometry(9, 30), additive(0xffd890, 0.55, TEX.beam, { fog: true }), 0, 0.08, -17, carMesh);
        beam.rotation.x = -Math.PI / 2;
        pool(0xffd890, 6, 6, 0.3, carMesh, 0, -3.5, 0.07);
        [-0.7, 0.7].forEach(x => { const hl = glow(0xfff0c8, 1.6, 0.95, true); hl.position.set(x, 0.75, -2.2); carMesh.add(hl); const tl2 = glow(0xff2a1a, 1.3, 0.9, true); tl2.position.set(x, 0.85, 2.15); carMesh.add(tl2); });
        pool(0xff2a1a, 4, 4, 0.22, carMesh, 0, 3.4, 0.07);
    }
    let t = 0, lastSpeed = 100, snap = true;   // snap = 처음 한 번은 바로 그 장면 모습으로
    // 다른 차: 뒤에서 보이는 미등(어둠·눈보라 속에서도 보이게)
    // 눈보라(2단계 C) 때만 켜지는 '안개를 뚫는 미등' — 모든 차가 같은 재질을 써서 한 번에 밝기 조절
    const blizzTail = new THREE.SpriteMaterial({ map: TEX.soft, color: 0xff2a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const blizzBeam = additive(0xffd890, 0, TEX.beam, { fog: false });
    function trafficLight(carMesh) {
        const strong = !!built[tl.at(t + 2)].s.tailLights;
        [-0.75, 0.75].forEach(x => { const g = glow(0xff2a1a, strong ? 2.2 : 1.4, 0.95, !strong); g.position.set(x, 0.85, 2.15); carMesh.add(g); });
        pool(0xff2a1a, 4, 5, 0.25, carMesh, 0, 3.6, 0.07);
        if (strong) { const hb = mesh(new THREE.PlaneGeometry(7, 22), additive(0xffd890, 0.3, TEX.beam, { fog: false }), 0, 0.08, -13, carMesh); hb.rotation.x = -Math.PI / 2; }
        else {
            [-0.75, 0.75].forEach(x => { const g = new THREE.Sprite(blizzTail); g.scale.set(2.3, 2.3, 1); g.position.set(x, 0.85, 2.15); carMesh.add(g); });
            const hb = mesh(new THREE.PlaneGeometry(7, 22), blizzBeam, 0, 0.08, -13, carMesh); hb.rotation.x = -Math.PI / 2;
        }
    }
    // 반대편에서 오는 차 불빛(눈보라 때만, 왼쪽 가드레일 너머)
    const oncoming = [];
    const onMat = new THREE.SpriteMaterial({ map: TEX.soft, color: 0xfff2d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        [-0.8, 0.8].forEach(x => { const h = new THREE.Sprite(onMat); h.scale.set(2.6, 2.6, 1); h.position.set(x, 0.9, 0); g.add(h); });
        g.position.set(-(HALF + 6 + (i % 2) * 4), 0, -60 - i * 120); g.visible = false; root.add(g); oncoming.push(g);
    }


    function update(dt, speed) {
        t += dt; const dz = speed * dt; if (speed > 30) lastSpeed = speed;   // 멈출 때(게임 도착)도 '몇 초 앞' 계산은 달리던 빠르기로
        const sp = Math.max(1, lastSpeed), occ = tl.occurrence(t);
        const k = snap ? 1 : Math.min(1, dt * 0.5);
        kinds.forEach(kind => {
            const b = built[kind];
            b.ctx.sc.tick(dz);
            if (tour) b.ctx.sc.list.forEach(o => { o.visible = tl.at(t - o.position.z / sp) === kind; });
            // 멀리 있는 것·하늘: 지평선(약 350m = 3.5초 앞)이 그 장면이면 나타남
            const target = tl.at(t + 3.5) === kind ? 1 : 0;
            b.w = b.w == null || snap ? target : b.w + (target - b.w) * Math.min(1, dt * 0.8);
            b.ctx.far.visible = b.w > 0.01;
            b.fadeMats.forEach(m => { m.opacity = m.userData.base * b.w; });
            b.sky.material.opacity = b.w; b.sky.visible = b.w > 0.01;
            const active = occ.kind === kind;
            b.s.update(t, dz, { active, tIn: t - occ.start, tLeft: occ.end - t, tNext: active ? 0 : tl.untilNext(kind, t), speed: sp });
        });
        // 안개·빛·눈: 조금 앞(1.2초)의 장면 쪽으로
        const e = built[tl.at(t + 1.2)].s;
        fogBase.color.lerp(tmpC.set(e.fog[0]), k);
        fogBase.near += (e.fog[1] - fogBase.near) * k; fogBase.far += (e.fog[2] - fogBase.far) * k;
        // 🌨️ 눈보라: 1.5초에 걸쳐 덮치고 2.5초에 걸쳐 걷힘 → 안개를 장면 안개 위에 섞음
        const bz = blizzState(t);
        blizzB += (bz.target - blizzB) * Math.min(1, dt * (bz.target ? 1 / 1.5 : 1 / 2.5) * 3);
        if (blizzB < 0.002) blizzB = 0;
        const bb = blizzB * blizzB * (3 - 2 * blizzB);
        scene.fog.color.copy(fogBase.color).lerp(tmpC.set(BLIZZ_FOG[0]), bb); scene.background.copy(scene.fog.color);
        scene.fog.near = fogBase.near + (BLIZZ_FOG[1] - fogBase.near) * bb;
        scene.fog.far = fogBase.far + (BLIZZ_FOG[2] - fogBase.far) * Math.min(1, bb * 1.4);
        blizzTail.opacity = 0.95 * bb; blizzBeam.opacity = 0.3 * bb;
        onMat.opacity = 0.9 * bb;
        oncoming.forEach(g => { g.visible = bb > 0.01; g.position.z += dz * 2.2; if (g.position.z > 30) g.position.z -= 480; });
        kinds.forEach(kind => { const b = built[kind]; b.sky.material.opacity = b.w * (1 - bb); b.fadeMats.forEach(m => { m.opacity = m.userData.base * b.w * (1 - bb); }); });
        hemi.color.lerp(tmpC.set(e.hemi[0]), k); hemi.groundColor.lerp(tmpC.set(e.hemi[1]), k); hemi.intensity += (e.hemi[2] * 1.7 - hemi.intensity) * k;
        moon.color.lerp(tmpC.set(e.moon[0]), k); moon.intensity += (e.moon[1] * 2 - moon.intensity) * k;
        const st = Math.max(e.snow.streak ? 1 : 0, bb > 0.3 ? 1 : 0);
        if (bb > 0.3) { env.fall += (2 - env.fall) * k; env.wind += (3 - env.wind) * k; }
        env.n += ((st ? 300 : e.snow.n) - env.n) * k; env.streak += (st - env.streak) * k;
        if (bb <= 0.3) { env.fall += (e.snow.fall - env.fall) * k; env.wind += (e.snow.wind - env.wind) * k; }
        // 눈
        const nP = Math.min(N, Math.round(env.n)), nL = lines ? Math.round(NL * env.streak) : 0, streaky = env.streak > 0.5;
        const n = Math.max(nP, nL);
        for (let i = 0; i < n; i++) {
            const j = i * 3, v = vel[i];
            pos[j] += Math.sin(t * 0.8 + i) * 0.02 + env.wind * v * dt * (streaky ? 4 : 1);
            pos[j + 1] -= env.fall * v * dt * (streaky ? 2.5 : 1);
            pos[j + 2] += dz * (streaky ? 1.5 : 0.85) + (streaky ? 30 * v * dt : 0);
            if (pos[j + 1] < 0 || pos[j + 2] > BZ1 || pos[j] > BX) { pos[j] = (r() - 0.5) * BX * 2; pos[j + 1] = BY * (0.3 + r() * 0.7); pos[j + 2] = BZ0 + r() * 30; }
            if (pos[j] < -BX) pos[j] += BX * 2;
            if (lines && i < NL) {
                const q = i * 6, L = 0.012 * v;
                streakPos[q] = pos[j]; streakPos[q + 1] = pos[j + 1]; streakPos[q + 2] = pos[j + 2];
                streakPos[q + 3] = pos[j] - env.wind * 12 * L; streakPos[q + 4] = pos[j + 1] + env.fall * L * 4; streakPos[q + 5] = pos[j + 2] - (speed * 0.6 + 20) * L;
            }
        }
        pgeo.setDrawRange(0, nP); pgeo.attributes.position.needsUpdate = true;
        if (lines) { lines.geometry.setDrawRange(0, nL * 2); lines.geometry.attributes.position.needsUpdate = true; lines.visible = nL > 0; }
        snap = false;
    }

    return {
        root, which, tour, get timeline() { return tl; }, fog: scene.fog, carLight, trafficLight, update,
        // 갈림길: 순서·눈보라를 바꿈(이미 만든 장면만 — opts.kinds)
        setTour(list2, loop2 = 0, blizz2) { tl = makeTimeline(list2, loop2); if (blizz2 && opts.blizzard !== false) blizzList = blizz2.slice(); },
        // 🏠 그의 집 창 불빛 0~1 (돌아가는 길 엔딩: 닿을 무렵 깜빡이다 꺼짐)
        houseLight: (v) => { if (built.house && built.house.s.setLight) built.house.s.setLight(v); },
        // 🌨️ 눈보라: b = 0~1 세기 · warn = 시작까지 남은 초(알림 중일 때만, 아니면 -1)
        blizzard: () => ({ b: blizzB, warn: blizzState(t).warn }),
        forceBlizzard: (d = 10) => { const m = tour ? tl.wrap(t) : t; blizzList.push([m + BLIZZ_WARN, d]); },
        // 🚂 열차가 막은 차선 (없으면 null) · lanesBlockedAhead = 2초 앞 장면에서 다른 차가 못 들어갈 차선 x
        trainBlock: () => (built.train && built.train.s.trainBlock && opts.trainLane) ? built.train.s.trainBlock() : null,
        trainLaneAhead: () => opts.trainLane && tl.at(t + 2) === 'train' ? -9 : null,
        get time() { return t; }, set time(v) { t = v; },
        sceneNow: () => tl.at(t),
        trafficAhead: () => built[tl.at(t + 2)].s.traffic !== false,
        // 이어 달리기가 처음으로 돌아갈 때 화면을 잠깐 어둡게 (0 = 밝음 · 1 = 깜깜)
        loopDark: () => { if (!tour) return 0; const m = tl.wrap(t); return Math.max(0, 1 - m / 1.2, 1 - (tl.total - m) / 1.2); },
    };
}

window.LASTRIDE_KIT = { ROAD_W, SPAN, TEX, glow, pool };
window.LASTRIDE_SCENES = LASTRIDE_SCENES;
window.LASTRIDE_TOURS = LASTRIDE_TOURS;
window.buildLastride = buildLastride;
})();
