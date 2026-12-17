/* 27-lastride-scenes.js — 5번째 코스 '마지막 퇴근길' v2 (1단계 · 꽁꽁 언 겨울밤 + 지평선 너머의 먼 빛, 12/17)
   three.js r128 (09시 원래 엔진) · THREE만 사용.
   🎨 분위기 (원인 미언급 · 서정적 포스트 아포칼립스 겨울밤):
     - 땅·도로·도시 = 꽁꽁 언 짙은 남색·얼음 회청색·눈 덮인 갓길/지붕·꺼져 가는 가로등
     - 하늘 = 깊고 고요한 겨울 밤하늘과 별 → 자정(00:00)이 가까워질수록 지평선 너머로만
              설명할 수 없는 창백하고 따뜻한 빛이 아주 서서히 번져 올라옴 (운석·불티 없음)
     - 입자 = 차가운 겨울 눈송이만 고요하게 내림 (후반부 지평선 빛을 은은하게 머금음)
   ⚡ 노트북 성능 규칙:
     - 실시간 조명(PointLight) 0개 (HemisphereLight 1 + DirectionalLight 1, 그림자 0)
     - 하늘 그라데이션 셰이더 1 + 별 Points 1 + 눈송이 Points 1 + InstancedMesh 도심 (~13 드로우콜!)
   docs/dev/commute/lastride.md */
(function () {
const ROAD_W = 24, HALF = ROAD_W / 2;
const SPAN = 480, Z_NEAR = 40, SEG = 40;
const DEFAULT_TOTAL = 170; // 곡 길이에 따라 외부에서 totalSec 전달 가능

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

// 꽁꽁 언 포스트 아포칼립스 겨울 도로 (빙판 아스팔트 + 두꺼운 눈 갓길 + 얼어붙은 바퀴 자국)
TEX.road = canvasTex(256, 512, (g, w, h) => {
    const r = seeded(777);
    g.fillStyle = '#182131'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
        g.fillStyle = `rgba(190,220,255,${r() * 0.065})`;
        g.fillRect(r() * w, r() * h, 2, 2);
    }
    for (let i = 0; i < 380; i++) {
        const edge = r() < 0.72;
        const x = edge ? (r() < 0.5 ? r() * 44 : w - r() * 44) : r() * w;
        g.fillStyle = `rgba(215,232,252,${edge ? 0.14 + r() * 0.34 : 0.05 + r() * 0.1})`;
        g.beginPath();
        g.ellipse(x, r() * h, edge ? 3 + r() * 8 : 1.5 + r() * 3, edge ? 5 + r() * 14 : 3 + r() * 7, 0, 0, Math.PI * 2);
        g.fill();
    }
    for (let l = 1; l < 4; l++) {
        const gr = g.createLinearGradient(w * l / 4 - 16, 0, w * l / 4 + 16, 0);
        gr.addColorStop(0, 'rgba(205,224,248,0)');
        gr.addColorStop(0.5, 'rgba(205,224,248,0.16)');
        gr.addColorStop(1, 'rgba(205,224,248,0)');
        g.fillStyle = gr; g.fillRect(w * l / 4 - 16, 0, 32, h);
    }
    [[0, 1], [w, -1]].forEach(([x0, sd]) => {
        const gr = g.createLinearGradient(x0, 0, x0 + sd * 34, 0);
        gr.addColorStop(0, 'rgba(218,234,252,0.95)');
        gr.addColorStop(0.55, 'rgba(195,216,242,0.55)');
        gr.addColorStop(1, 'rgba(195,216,242,0)');
        g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 34), 0, 34, h);
    });
    for (let l = 0; l < 4; l++) {
        const cx = w * (l + 0.5) / 4;
        g.fillStyle = 'rgba(8,13,24,0.48)';
        g.fillRect(cx - 14, 0, 7, h);
        g.fillRect(cx + 7, 0, 7, h);
    }
    g.fillStyle = 'rgba(235,190,105,0.68)';
    g.fillRect(w / 2 - 5, 0, 3, h); g.fillRect(w / 2 + 2, 0, 3, h);
    g.fillStyle = 'rgba(220,234,252,0.62)';
    [w / 4, w * 3 / 4].forEach(x => { for (let y = 0; y < h; y += 128) g.fillRect(x - 2, y, 4, 58); });
}, true);

// 꽁꽁 언 정전 빌딩 창문 (서리 낀 벽, 극소수만 따뜻한 주황빛)
TEX.win = canvasTex(128, 256, (g, w, h) => {
    const r = seeded(2026);
    g.fillStyle = '#111929'; g.fillRect(0, 0, w, h);
    const topFrost = g.createLinearGradient(0, 0, 0, 26);
    topFrost.addColorStop(0, 'rgba(205,226,250,0.42)');
    topFrost.addColorStop(1, 'rgba(205,226,250,0)');
    g.fillStyle = topFrost; g.fillRect(0, 0, w, 26);

    const cols = 4, rows = 10, cw = w / cols, ch = h / rows;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const lit = r();
            if (lit < 0.11) g.fillStyle = lit < 0.04 ? '#ffca7a' : '#ff9842';
            else if (lit < 0.18) g.fillStyle = '#25354f';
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

/* ---------- 1. 고요한 겨울 밤하늘 + 지평선 너머의 설명할 수 없는 먼 빛 (드로우콜 1) ---------- */
function buildWinterSky(parent) {
    const uniforms = {
        uTop: { value: new THREE.Color(0x040917) },
        uMid: { value: new THREE.Color(0x0e1b33) },
        uHor: { value: new THREE.Color(0x203452) },
        uProgress: { value: 0 },
        uTime: { value: 0 },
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
            uniform float uProgress, uTime;
            varying vec2 vUv;
            void main() {
                float y = clamp(vUv.y, 0.0, 1.0);
                vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.38, y));
                col = mix(col, uTop, smoothstep(0.30, 0.88, y));

                // 아주 희미하고 차가운 겨울 오로라 결 (초~중반 고요한 정서)
                float wave = sin(vUv.x * 9.0 + uTime * 0.12) * 0.5 + sin(vUv.x * 16.0 - uTime * 0.08) * 0.5;
                float band = exp(-pow((y - (0.58 + wave * 0.04)) * 7.5, 2.0));
                float auroraVis = (1.0 - smoothstep(0.65, 1.0, uProgress)) * 0.11;
                col += vec3(0.32, 0.62, 0.78) * band * auroraVis;

                // A안 핵심: 자정이 가까워질수록 지평선 너머로만 설명할 수 없는 창백하고 따뜻한 빛이 서서히 번짐
                float pGlow = smoothstep(0.42, 1.0, uProgress);
                float cx = (vUv.x - 0.5) * 1.45;
                float horizonCore = exp(-y * (4.6 - pGlow * 1.4)) * exp(-cx * cx * 2.2);
                vec3 paleWarm = mix(vec3(0.82, 0.72, 0.68), vec3(1.0, 0.92, 0.82), smoothstep(0.75, 1.0, uProgress));
                col += paleWarm * horizonCore * pGlow * 0.78;

                // 자정 직전 하늘 전체가 아주 서서히 창백하게 밝아지는 잔광
                float lateWash = smoothstep(0.84, 1.0, uProgress) * exp(-y * 1.9) * 0.35;
                col += vec3(0.98, 0.94, 0.88) * lateWash;

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1100, 420), mat);
    plane.position.set(0, 130, -470);
    parent.add(plane);

    // 맑고 차가운 겨울 별 (자정 직전 먼 빛이 차오르며 서서히 흐려짐)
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

/* ---------- 2. ❄️ 고요하게 내리는 겨울 눈송이 (드로우콜 1, 풀 재사용) ---------- */
function buildSnow(parent) {
    const SN = 260;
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
        map: TEX.soft, color: 0xdceeff, size: 0.62, transparent: true, opacity: 0.88,
        depthWrite: false, fog: true
    });
    const snowPts = new THREE.Points(sGeo, sMat);
    parent.add(snowPts);

    const snowC0 = new THREE.Color(0xdceeff), snowC1 = new THREE.Color(0xfff1e2);

    function update(dt, dz, t, p) {
        for (let i = 0; i < SN; i++) {
            const j = i * 3, v = sVel[i];
            sPos[j] += (Math.sin(t * 1.3 + i) * 1.5 - 2.0 * v) * dt;
            sPos[j + 1] -= (3.5 * v) * dt;
            sPos[j + 2] += dz * 0.82;
            if (sPos[j + 1] < 0.2 || sPos[j + 2] > 24 || sPos[j] < -44) {
                sPos[j] = (r() - 0.5) * 76 + 8;
                sPos[j + 1] = 10 + r() * 20;
                sPos[j + 2] = -185 + r() * 28;
            }
        }
        sGeo.attributes.position.needsUpdate = true;
        sMat.color.copy(snowC0).lerp(snowC1, smoothstep(0.6, 1.0, p));
    }
    return { snowPts, update };
}

/* ---------- 3. 초경량 얼어붙은 겨울 도로 + 포스트 아포칼립스 도심 (InstancedMesh 배치) ---------- */
function buildRoadAndCity(parent) {
    const segCount = Math.ceil(SPAN / SEG) + 1;
    const totalLen = segCount * SEG;
    const dummy = new THREE.Object3D();

    const roadGeo = new THREE.PlaneGeometry(ROAD_W, totalLen, 1, segCount * 2);
    roadGeo.rotateX(-Math.PI / 2);
    const roadTexCopy = TEX.road.clone(); roadTexCopy.needsUpdate = true;
    roadTexCopy.repeat.set(1, totalLen / 20);
    const roadMat = new THREE.MeshLambertMaterial({ map: roadTexCopy, color: 0xb8cae2 });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.set(0, 0, Z_NEAR - totalLen * 0.5);
    parent.add(roadMesh);

    const groundGeo = new THREE.PlaneGeometry(240, totalLen, 1, segCount);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ color: 0x384b68 }));
    groundMesh.position.set(0, -0.06, Z_NEAR - totalLen * 0.5);
    parent.add(groundMesh);

    const curbGeo = new THREE.BoxGeometry(1.4, 0.52, SEG);
    const curbInst = new THREE.InstancedMesh(curbGeo, new THREE.MeshLambertMaterial({ color: 0x7f98ba }), segCount * 2);
    parent.add(curbInst);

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

    const silCount = 24;
    const silInst = new THREE.InstancedMesh(unitBox, new THREE.MeshBasicMaterial({ color: 0x0b1222, fog: false }), silCount);
    const sr = seeded(808);
    for (let i = 0; i < silCount; i++) {
        const sx = -420 + i * 36 + (sr() - 0.5) * 10;
        const centerDip = Math.abs(sx) < 95 ? 0.45 : 1.0;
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

/* ---------- 색상 팔레트: 깊은 겨울밤 → 지평선 너머로 창백하고 따뜻한 먼 빛 ---------- */
const COL = {
    top0: new THREE.Color(0x040917), top1: new THREE.Color(0x081124), top2: new THREE.Color(0x161c30),
    mid0: new THREE.Color(0x0e1b33), mid1: new THREE.Color(0x1a2640), mid2: new THREE.Color(0x3b354a),
    hor0: new THREE.Color(0x203452), hor1: new THREE.Color(0x3a425c), hor2: new THREE.Color(0x8c706b),
    fog0: new THREE.Color(0x0d182b), fog1: new THREE.Color(0x182338), fog2: new THREE.Color(0x3b3544),
    hemiS0: new THREE.Color(0x6c8bb8), hemiS1: new THREE.Color(0xb8a49c),
    hemiG0: new THREE.Color(0x18263d), hemiG1: new THREE.Color(0x2b2b3a),
    dir0: new THREE.Color(0x9ec5f0), dir1: new THREE.Color(0xffe0c4),
};

function lerp3(out, c0, c1, c2, p) {
    if (p < 0.6) out.copy(c0).lerp(c1, p / 0.6);
    else out.copy(c1).lerp(c2, (p - 0.6) / 0.4);
    return out;
}

/* ---------- 외부 진입점: buildLastride(scene, which, opts) ---------- */
const LASTRIDE_SCENES = [
    ['winter', '❄️ 마지막 퇴근길 (고요한 겨울밤)'],
];
const LASTRIDE_TOURS = {
    home: [['winter', DEFAULT_TOTAL]],
    lake: [['winter', DEFAULT_TOTAL]],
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

    scene.fog = new THREE.Fog(0x0d182b, 46, 420);
    scene.background = new THREE.Color(0x0d182b);

    const sky = buildWinterSky(root);
    const snow = buildSnow(root);
    const road = buildRoadAndCity(root);
    noCurve(sky.plane); noCurve(sky.stars);
    noCurve(snow.snowPts);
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
    const tl = makeTimeline([['winter', totalSec]]);

    function update(dt, speed = 100) {
        t += dt;
        const tWrap = ((t % totalSec) + totalSec) % totalSec;
        const p = clamp01(tWrap / totalSec);
        const dz = speed * dt;

        lerp3(sky.uniforms.uTop.value, COL.top0, COL.top1, COL.top2, p);
        lerp3(sky.uniforms.uMid.value, COL.mid0, COL.mid1, COL.mid2, p);
        lerp3(sky.uniforms.uHor.value, COL.hor0, COL.hor1, COL.hor2, p);
        sky.uniforms.uProgress.value = p;
        sky.uniforms.uTime.value = t;
        sky.starMat.opacity = Math.max(0, 0.85 * (1 - smoothstep(0.55, 0.98, p)));

        lerp3(scene.fog.color, COL.fog0, COL.fog1, COL.fog2, p);
        scene.background.copy(scene.fog.color);
        hemi.color.copy(COL.hemiS0).lerp(COL.hemiS1, p);
        hemi.groundColor.copy(COL.hemiG0).lerp(COL.hemiG1, p);
        hemi.intensity = 1.1 + p * 0.4;
        dir.color.copy(COL.dir0).lerp(COL.dir1, p);
        dir.intensity = 0.88 + p * 0.55;

        snow.update(dt, dz, t, p);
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
        sceneNow: () => 'winter',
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
