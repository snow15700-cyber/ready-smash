/* 27-frost-world.js — 새 코스 '혹한 퇴근길'(키 frost) 바탕 세계 (1단계 시안, 12/11)
   눈 덮인 도로(반쯤 지워진 차선 + 바퀴 자국) · 양옆 눈벽 · 눈밭 · 하늘 · 먼 설산 · 눈보라(Points 하나).
   구간마다 바뀌는 길 옆 풍경은 28-frost-scenes.js. 네온(18)의 도구(NEON_KIT)를 같이 씀.
   좌표는 게임과 같음: 도로 가운데 x 0, 4차선 폭 24, 차는 -z로 달림(배경이 +z로 흐름), 도로 바닥 y 0.
   ⚠️ 노트북 규칙(frost.md 8장): 그림자 없음 · 빛 2개 · 달리는 중 새 물체 안 만듦 · 길게 뻗은 것은 8m 이하 조각.
   docs/dev/commute/frost.md */
(function () {
const { ROAD_W, SPAN, Z_NEAR, seeded, canvasTex } = NEON_KIT;
const HALF = ROAD_W / 2;
const CHUNK = 40;            // 흐르는 조각 길이 (5칸으로 나눔 = 8m → 굽은 길에 맞게 휨)

// 색 안 — 주소 ?pal=1|2|3
const FROST_PALETTES = {
    // ① 한파의 밤 (사용자 확정 12/11) — 더 황폐하게: 빛 바랜 회청색 · 먼 연기 기둥 · 붉은 꼬리별(종말의 신호)
    1: { name: '한파의 밤', sky: ['#4a5260', '#2c333e', '#1a1f27', '#0e1218'], fog: '#1f252e', fogNear: 35, fogFar: 280,
         snow: 0xaeb8c2, road: '#181c22', ground: 0x7e8a98, hemi: [0x9aa8ba, 0x1a1e26, 1.1], dir: [0xc0ccdc, 0.45],
         mtn: ['#1a222c', '#252e3a'], cap: '#7e8c9c', stars: true, warm: null, comet: true, smoke: true },
    2: { name: '눈 오는 해질녘', sky: ['#f2ae82', '#b08aa6', '#5c6890', '#2c3858'], fog: '#7c7e9c', fogNear: 40, fogFar: 300,
         snow: 0xe2e8f2, road: '#262c38', ground: 0xb0b6ca, hemi: [0xeee0f0, 0x4c4c60, 1.35], dir: [0xffc8a0, 0.6],
         mtn: ['#4a5276', '#5e6688'], cap: '#e0dcec', stars: false, warm: '#ffb07a' },
    3: { name: '흐린 눈 낮', sky: ['#e2e8ee', '#c8d3de', '#a9b8c8', '#8fa2b6'], fog: '#bcc8d4', fogNear: 40, fogFar: 300,
         snow: 0xeef2f6, road: '#2a313c', ground: 0xc4ccd8, hemi: [0xf4f7fb, 0x6c7684, 1.2], dir: [0xffffff, 0.45],
         mtn: ['#8a9aae', '#9eaec0'], cap: '#f2f5f8', stars: false, warm: null },
};

// 하늘: 위 → 지평선 그라데이션 + (밤) 별 + (해질녘) 지평선 노을 + 옅은 구름 띠
function skyTex(p) {
    return canvasTex(512, 1024, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, p.sky[3]); gr.addColorStop(0.45, p.sky[2]); gr.addColorStop(0.78, p.sky[1]); gr.addColorStop(1, p.sky[0]);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const r = seeded(31);
        if (p.stars) for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(220,235,255,${0.2 + r() * 0.5})`; g.fillRect(r() * w, r() * h * 0.55, 1.5, 1.5); }
        if (p.smoke) {   // 지평선 멀리 타오르는 도시: 붉은 빛 + 검은 연기 기둥
            [[0.18, 0.5], [0.62, 0.8], [0.86, 0.45]].forEach(([fx, k]) => {
                const x = fx * w, gr2 = g.createRadialGradient(x, h, 0, x, h, h * 0.22 * k + 40);
                gr2.addColorStop(0, 'rgba(255,90,40,0.35)'); gr2.addColorStop(1, 'rgba(255,90,40,0)');
                g.fillStyle = gr2; g.fillRect(0, h * 0.6, w, h * 0.4);
                for (let j = 0; j < 26; j++) { const yy = h - j * 16 * k, rr = 10 + j * 1.6; g.fillStyle = `rgba(8,10,14,${0.18 - j * 0.005})`; g.beginPath(); g.arc(x + Math.sin(j * 0.5) * j * 1.5 + j * 2, yy, rr, 0, 7); g.fill(); }
            });
        }
        if (p.comet) {   // 붉은 꼬리별: 오른쪽 위에서 비스듬히 (가만히 떠 있음 — 매일 조금씩 가까워지는 느낌)
            const cx = w * 0.86, cy = h * 0.2, ang = Math.PI * 0.82, L = 300;
            for (let j = 0; j < 60; j++) {
                const t = j / 60, x = cx + Math.cos(ang) * L * t, y = cy - Math.sin(ang) * L * t * 0.35;
                g.fillStyle = `rgba(255,${150 - t * 80},${110 - t * 70},${0.22 * (1 - t)})`; g.beginPath(); g.arc(x, y, 9 * (1 - t) + 2, 0, 7); g.fill();
            }
            const hg = g.createRadialGradient(cx, cy, 0, cx, cy, 26); hg.addColorStop(0, 'rgba(255,240,220,1)'); hg.addColorStop(0.3, 'rgba(255,140,90,0.6)'); hg.addColorStop(1, 'rgba(255,80,40,0)');
            g.fillStyle = hg; g.fillRect(cx - 30, cy - 30, 60, 60);
        }
        if (p.warm) {   // 낮게 깔린 노을 빛
            const wg = g.createRadialGradient(w * 0.7, h * 0.98, 0, w * 0.7, h * 0.98, h * 0.45);
            wg.addColorStop(0, p.warm + 'cc'); wg.addColorStop(1, p.warm + '00');
            g.fillStyle = wg; g.fillRect(0, 0, w, h);
        }
        for (let i = 0; i < 9; i++) {   // 구름 띠 (옅게)
            const y = h * (0.25 + r() * 0.5), cw = w * (0.4 + r() * 0.6), x = r() * w - cw * 0.3;
            const cg = g.createLinearGradient(0, y - 18, 0, y + 18);
            cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(0.5, 'rgba(255,255,255,0.07)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = cg; g.fillRect(x, y - 18, cw, 36);
        }
    });
}

// 먼 설산 그림 (두 줄: 뒤 = 높고 흐림, 앞 = 낮고 진함) — 눈 덮인 봉우리
function mountainTex(p, layer) {
    return canvasTex(2048, 512, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        const r = seeded(layer ? 911 : 577), pts = [];
        const n = layer ? 26 : 18;
        for (let i = 0; i <= n; i++) pts.push([i / n * w, h * (layer ? 0.42 : 0.2) + r() * h * (layer ? 0.38 : 0.45)]);
        const col = p.mtn[layer];
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(w, h); g.closePath(); g.fill();
        // 눈 모자: 봉우리 꼭대기에서 아래로 갈라지며 내려옴
        g.fillStyle = p.cap;
        for (let i = 1; i < pts.length - 1; i++) {
            const [x, y] = pts[i]; if (y > pts[i - 1][1] || y > pts[i + 1][1]) continue;   // 꼭대기만
            const dl = (pts[i - 1][0] - x), dr = (pts[i + 1][0] - x), sl = (pts[i - 1][1] - y) / dl, sr = (pts[i + 1][1] - y) / dr;
            const d = 40 + r() * 50;
            g.beginPath(); g.moveTo(x, y);
            g.lineTo(x + dr * 0.45, y + sr * dr * 0.45);
            g.lineTo(x + dr * 0.25, y + d * 0.8); g.lineTo(x + dr * 0.08, y + d * 0.55);
            g.lineTo(x - dl * -0.05, y + d); g.lineTo(x + dl * 0.2, y + d * 0.6);
            g.lineTo(x + dl * 0.45, y + sl * dl * 0.45);
            g.closePath(); g.globalAlpha = layer ? 0.75 : 0.95; g.fill(); g.globalAlpha = 1;
        }
        if (!layer) {   // 뒤 줄은 위로 갈수록 하늘에 녹아듦
            const fg = g.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, p.sky[2] + '00'); fg.addColorStop(1, p.sky[1] + '88');
            g.globalCompositeOperation = 'source-atop'; g.fillStyle = fg; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
        }
    });
}

// 눈 덮인 도로 그림 (가로 = 도로 폭 24m 전체, 세로 = 30m): 바퀴 자국 · 반쯤 지워진 차선 · 가장자리 눈
function roadTex(p) {
    const t = canvasTex(512, 640, (g, w, h) => {
        g.fillStyle = p.road; g.fillRect(0, 0, w, h);
        const r = seeded(808), U = w / ROAD_W;   // 1m = U 픽셀
        // 아스팔트 얼룩
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.04})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); }
        // 갈라진 길 + 얼음판 (황폐하게)
        for (let i = 0; i < 14; i++) {
            let x = r() * w, y = r() * h; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.5 + r() * 2; g.beginPath(); g.moveTo(x, y);
            for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 50; y += 10 + r() * 30; g.lineTo(x, y); } g.stroke();
        }
        for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(150,180,205,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 50, 30 + r() * 70, r() * 3, 0, 7); g.fill(); }
        // 차선 사이·바퀴 자국 사이에 남은 눈 (부드러운 세로 띠)
        for (let l = 0; l < 4; l++) {
            const cx = (l + 0.5) * 6 * U;
            [-2.6, 0, 2.6].forEach(o => {
                const x = cx + o * U, bw = (o === 0 ? 1.3 : 0.7) * U;
                const gr = g.createLinearGradient(x - bw, 0, x + bw, 0);
                gr.addColorStop(0, 'rgba(225,235,245,0)'); gr.addColorStop(0.5, `rgba(225,235,245,${o === 0 ? 0.22 : 0.3})`); gr.addColorStop(1, 'rgba(225,235,245,0)');
                g.fillStyle = gr; g.fillRect(x - bw, 0, bw * 2, h);
            });
            // 바퀴 자국 (젖어서 살짝 반짝)
            [-1.1, 1.1].forEach(o => { g.fillStyle = 'rgba(120,150,185,0.10)'; g.fillRect(cx + o * U - 0.35 * U, 0, 0.7 * U, h); });
        }
        // 차선 점선 (6m 칠·9m 비움, 30m에 2개) + 눈으로 지워진 자리
        for (let l = 1; l <= 3; l++) {
            const x = l * 6 * U;
            for (let k = 0; k < 2; k++) {
                const y0 = k * h / 2 + 0.1 * h, len = 6 / 30 * h;
                g.fillStyle = 'rgba(235,240,245,0.75)'; g.fillRect(x - 0.12 * U, y0, 0.24 * U, len);
                for (let j = 0; j < 7; j++) { g.fillStyle = p.road; g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(x - 0.2 * U, y0 + r() * len, 0.4 * U, 4 + r() * 18); }
                g.globalAlpha = 1;
            }
        }
        // 가장자리 실선(노랑 기 바랜) + 눈이 덮어 들어옴
        [0.4, ROAD_W - 0.4].forEach(m => { g.fillStyle = 'rgba(230,200,120,0.55)'; g.fillRect(m * U - 0.12 * U, 0, 0.24 * U, h); });
        [0, 1].forEach(sd => {
            const gr = g.createLinearGradient(sd ? w : 0, 0, sd ? w - 2.2 * U : 2.2 * U, 0);
            gr.addColorStop(0, 'rgba(225,235,245,0.95)'); gr.addColorStop(1, 'rgba(225,235,245,0)');
            g.fillStyle = gr; g.fillRect(sd ? w - 2.2 * U : 0, 0, 2.2 * U, h);
            for (let i = 0; i < 40; i++) { const y = r() * h, d = (0.6 + r() * 1.8) * U; g.fillStyle = 'rgba(225,235,245,0.6)'; g.beginPath(); g.ellipse(sd ? w : 0, y, d, 6 + r() * 20, 0, 0, Math.PI * 2); g.fill(); }
        });
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
}

// 눈송이 점 그림
function flakeTex() {
    return canvasTex(32, 32, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
}

// 눈벽 한 조각 (40m): 도로 끝에서 솟았다가 바깥쪽으로 낮아지는 울퉁불퉁한 둔덕. 이음새가 맞게 높이는 SPAN 주기 함수
function bankGeo(sd, zBase) {
    const W = 9, geo = new THREE.PlaneGeometry(W, CHUNK, 7, 5);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, TAU = Math.PI * 2;
    for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i) + W / 2;          // 0 = 도로 끝, W = 바깥
        const zw = zBase + pos.getZ(i);          // 한 바퀴(SPAN) 안 자리
        const prof = lx < 0.6 ? lx / 0.6 * 0.5 : lx < 3 ? 0.5 + (lx - 0.6) / 2.4 * 1.5 : 2 - (lx - 3) / (W - 3) * 1.5;
        const n = 1 + 0.22 * Math.sin(zw / SPAN * TAU * 7 + sd) + 0.14 * Math.sin(zw / SPAN * TAU * 19 + lx) + 0.08 * Math.sin(zw / SPAN * TAU * 43 + sd * 2);
        pos.setY(i, Math.max(0, prof * n * 1.1));
        pos.setX(i, sd * (HALF + lx));
    }
    if (sd < 0) {   // 왼쪽은 좌우가 뒤집혀 삼각형이 아래를 봄 → 꼭짓점 순서를 바꿔 위를 보게
        const idx = geo.index.array;
        for (let i = 0; i < idx.length; i += 3) { const a = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = a; }
    }
    geo.computeVertexNormals();
    return geo;
}

function buildFrostWorld(scene, palKey, opts = {}) {
    const p = FROST_PALETTES[palKey] || FROST_PALETTES[1];
    const root = new THREE.Group(); scene.add(root);
    const scrollers = [];   // 40m 조각들 (z가 Z_NEAR+30 넘으면 SPAN 뒤로)
    const addS = (o) => { root.add(o); scrollers.push(o); return o; };

    const skyT = skyTex(p), fogObj = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
    const applyEnv = () => { scene.background = skyT; scene.fog = fogObj; };
    applyEnv();
    const hemi = new THREE.HemisphereLight(p.hemi[0], p.hemi[1], p.hemi[2]); root.add(hemi);
    const dir = new THREE.DirectionalLight(p.dir[0], p.dir[1]); dir.position.set(-30, 40, 20); root.add(dir);

    // ---- 먼 설산 (굽은 길 효과에서 뺌, 600m 안) ----
    const far = new THREE.Group(); root.add(far);
    [[0, -555, 260, 0], [1, -540, 200, -10]].forEach(([layer, z, hgt, y]) => {
        const m = new THREE.MeshBasicMaterial({ map: mountainTex(p, layer), transparent: true, fog: false, depthWrite: false });
        m.userData.curved = true;
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(1500, hgt), m);
        pl.position.set(layer ? 80 : -60, y + hgt / 2 - 40, z); pl.renderOrder = -2 + layer; far.add(pl);
    });

    // ---- 도로 (가만히 두고 그림만 흐름) ----
    const roadT = roadTex(p); roadT.repeat.set(1, 900 / 30);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 900, 4, 150), new THREE.MeshLambertMaterial({ map: roadT }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -300); root.add(road);
    const curbMat = new THREE.MeshLambertMaterial({ color: 0x3a4250 });
    const curb = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 1.2, 1.2, 900, 1, 1, 150), curbMat); curb.position.set(0, -0.62, -300); root.add(curb);

    // ---- 눈밭 + 눈벽 (40m 조각) ----
    const snowMat = new THREE.MeshLambertMaterial({ color: p.snow, flatShading: true });
    const groundMat = new THREE.MeshLambertMaterial({ color: p.ground });
    const banks = [], grounds = [];
    for (let z = Z_NEAR, k = 0; z > Z_NEAR - SPAN; z -= CHUNK, k++) {
        const zc = z - CHUNK / 2;
        [-1, 1].forEach(sd => {
            const b = new THREE.Mesh(bankGeo(sd, k * CHUNK), snowMat); b.position.z = zc; addS(b); banks.push(b);
            const gnd = new THREE.Mesh(new THREE.PlaneGeometry(440, CHUNK, 4, 5), groundMat);
            gnd.rotation.x = -Math.PI / 2; gnd.position.set(sd * (HALF + 8 + 220), 0.05, zc); addS(gnd); grounds.push(gnd);
        });
    }

    // ---- 눈보라: Points 하나 (내 차 둘레 상자 안에서만 돎 → 굽은 길 효과에서 뺌) ----
    const NS = opts.low ? 350 : 700, BOX = { x: 44, y0: -1, y1: 28, z0: -150, z1: 18 };
    const sPos = new Float32Array(NS * 3), sVel = new Float32Array(NS * 2), rs = seeded(55);
    for (let i = 0; i < NS; i++) {
        sPos[i * 3] = (rs() * 2 - 1) * BOX.x; sPos[i * 3 + 1] = BOX.y0 + rs() * (BOX.y1 - BOX.y0); sPos[i * 3 + 2] = BOX.z0 + rs() * (BOX.z1 - BOX.z0);
        sVel[i * 2] = 2.2 + rs() * 2.6; sVel[i * 2 + 1] = rs() * Math.PI * 2;   // 떨어지는 빠르기 · 흔들림 위상
    }
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({ map: flakeTex(), size: 0.42, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, color: 0xffffff });
    sMat.userData.curved = true;
    const snow = new THREE.Points(sGeo, sMat); snow.frustumCulled = false; root.add(snow);
    const wind = { fall: 1, side: 1.5 };   // 화이트아웃 때 fall 2.2배 · side 크게 (2단계)

    let t = 0;
    function update(dt, speed) {
        const dz = speed * dt; t += dt;
        roadT.offset.y = (roadT.offset.y + dz / 30) % 1;
        scrollers.forEach(o => { let z = o.position.z + dz; if (z > Z_NEAR + 30) z -= SPAN; o.position.z = z; });
        if (snow.visible) {
            const fall = wind.fall, side = wind.side;
            for (let i = 0; i < NS; i++) {
                const j = i * 3;
                let y = sPos[j + 1] - sVel[i * 2] * fall * dt;
                let x = sPos[j] + (side + Math.sin(t * 1.3 + sVel[i * 2 + 1]) * 0.8) * dt;
                let z = sPos[j + 2] + dz;
                if (y < BOX.y0) y += BOX.y1 - BOX.y0;
                if (x > BOX.x) x -= BOX.x * 2; else if (x < -BOX.x) x += BOX.x * 2;
                if (z > BOX.z1) z -= BOX.z1 - BOX.z0;
                sPos[j] = x; sPos[j + 1] = y; sPos[j + 2] = z;
            }
            sGeo.attributes.position.needsUpdate = true;
        }
    }
    function setBanks(k) { banks.forEach(b => { b.visible = k > 0; b.scale.y = Math.max(0.01, k); }); }
    function setGround(on) { grounds.forEach(g => { g.visible = on; }); }
    return { root, far, update, applyEnv, setBanks, setGround, snow, wind, fog: fogObj, palette: p, bg: skyT, hemi, dir };
}

window.FROST_PALETTES = FROST_PALETTES;
window.buildFrostWorld = buildFrostWorld;
window.FROST_KIT = { HALF, CHUNK };
})();
