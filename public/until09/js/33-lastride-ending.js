/* 33-lastride-ending.js — '마지막 퇴근길' 엔딩 컷신 (5단계, 12/13~)
   12/13 사용자 확정: 필터 = B 붓결 유화(32번 f 2) · 움직임 = 그림 한 장 + 줌(컷마다 한 번 그려 두고 천천히 줌·흘림).
   사람은 안 나옴 — 흔적(발자국·목도리·머그컵·차·불빛)과 휴대폰 문자로만. 눈송이·문자·성에는 그림 위에 코드로.
   makeLastrideEnding(renderer, { ending: 1, onCue(kind) }) → {
     draw(x, y, w, h, dt)   기기 픽셀 칸에 지금 컷을 그림(시간도 dt만큼 감)
     jump(i) · restart() · get cut · get t · get total · get done · cuts
   }
   지금 있는 것: 엔딩 ① 꺼진 불빛(6컷) · ② 함께 얼어붙기(7컷) · ③ 닿지 않는 길(6컷). 에필로그는 다음 순서.
   필요: three r128 · 07 차 모델 · 27 장면(buildLastride) · 29 makeFrost · 32 makeLastridePaint. docs/dev/commute/lastride.md 4-8장 */
(function () {
const FILTER = 2;   // B 붓결 유화 (사용자 확정 12/13)
const lam = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));
const bas = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
const box = (w, h, d, mat, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
function rnd(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); return t; }

/* ---------- 바깥 무대: 그의 집(27번 house) + 멈춘 빨간 차 + 발자국 + 살짝 열린 문·목도리 ---------- */
function buildOutside() {
    const scene = new THREE.Scene();
    const world = buildLastride(scene, 'house', { trainLane: false, blizzard: false });
    world.time = 30;   // 집이 길 끝(z -62)에 도착해 있는 때
    world.root.traverse(o => { if (o.isPoints || o.isLineSegments) o.visible = false; });   // 장면 눈은 끄고 위에 얹음
    const lights = []; world.root.traverse(o => { if (o.isLight) lights.push(o); });
    const car = createCarMesh('pony', 0xa3232b); car.mesh.position.set(-3.5, 0, -30); car.mesh.rotation.y = -0.08; scene.add(car.mesh);
    world.carLight(car.mesh);
    // 집 자리(27번과 같은 자리·크기) — 소품을 집 기준 좌표로 붙임
    const hg = new THREE.Group(); hg.position.set(0, 0, -62); hg.scale.setScalar(1.8); scene.add(hg);
    // 현관까지 이어진 그의 발자국 — 눈에 거의 덮임(옅은 움푹 자국)
    const r = rnd(321), fpMat = new THREE.MeshBasicMaterial({ color: 0x1c2640, transparent: true, opacity: 0.8, depthWrite: false });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x9fb2d8, transparent: true, opacity: 0.45, depthWrite: false });
    const foot = new THREE.CircleGeometry(0.5, 12);
    const fp1 = new THREE.Group(); scene.add(fp1);   // 엔딩 ① 그의 발자국(한 줄) — 엔딩 ②에선 숨김
    // 집 마당 눈 둔덕(27번 drift)이 넓게 깔려 있어 → 발자국은 아래로 광선을 쏴 눈 표면에 붙임
    world.update(0, 0); scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), solids = [];
    world.root.traverse(o => { if (o.isMesh && o.visible && !o.material.transparent) solids.push(o); });
    const groundAt = (x, z, top = 20) => { ray.set(new THREE.Vector3(x, top, z), down); const h = ray.intersectObjects(solids, false)[0]; return h ? h.point.y : 0; };
    for (let i = 0; i < 26; i++) {
        const k = i / 25, x = -1.0 + (-2.6 + 1.0) * k + (i % 2 ? 0.28 : -0.28), z = -33 - k * 12.6;
        const fill = 1 - k * 0.5;   // 차 쪽(나중 것처럼 보이는 쪽)일수록 더 덮임
        const gy = groundAt(x, z); const f = mesh(foot, fpMat, x, gy + 0.05, z, fp1); f.rotation.x = -Math.PI / 2; f.rotation.z = (r() - 0.5) * 0.2; f.scale.set(0.34, 0.78, 1);
        f.material = fpMat.clone(); f.material.opacity = 0.8 * (1 - fill * 0.5);
        const rim = mesh(foot, rimMat, x, gy + 0.04, z - 0.08, fp1); rim.rotation.x = -Math.PI / 2; rim.scale.set(0.45, 0.92, 1);
    }
    // 살짝 열린 문: 문틀 안은 깜깜, 문짝은 안쪽으로 조금 열림, 문고리에 빨간 목도리
    const dark = box(1.8, 3, 0.04, bas(0x020306), -1.5, 3.1, 5.13, hg);
    const pivot = new THREE.Group(); pivot.position.set(-2.4, 3.1, 5.14); pivot.rotation.y = -0.42; hg.add(pivot);   // 바깥쪽으로 살짝 열림(틈으로 깜깜한 안)
    box(1.8, 3, 0.12, lam(0x5a3a22), 0.9, 0, 0.06, pivot);
    box(0.12, 0.12, 0.12, lam(0xd0a850), 1.6, -0.1, 0.16, pivot);   // 놋쇠 손잡이
    const scarf = new THREE.Group(); scarf.position.set(1.6, -0.12, 0.24); scarf.scale.setScalar(0.62); pivot.add(scarf);
    const scarfMat = lam(0xa01a1e, { emissive: 0x3a0406 }), fringeMat = lam(0x6a0c10, { emissive: 0x200204 });   // 어둠 속에서도 빨강이 보이게(조금 스스로 빛남)
    [[-0.05, 1.1, 0.02], [0.08, 0.85, -0.04]].forEach(([dx, len, rz], s) => {
        const tail = new THREE.Group(); tail.position.x = dx; tail.rotation.z = rz; scarf.add(tail);
        box(0.22, len, 0.05, scarfMat, 0, -len / 2, 0, tail);
        for (let k = 0; k < 4; k++) box(0.03, 0.12, 0.03, fringeMat, -0.08 + k * 0.055, -len - 0.06, 0, tail);
        for (let k = 1; k < 5; k++) box(0.225, 0.02, 0.055, fringeMat, 0, -len * k / 5, 0.001, tail);   // 뜨개 줄무늬
    });
    box(0.3, 0.12, 0.08, scarfMat, 0, 0, 0, scarf);   // 손잡이에 걸린 부분
    // 문지방으로 들이친 눈
    const drift = mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xdfe8f8), -1.6, 1.38, 5.6, hg); drift.scale.set(1.0, 0.18, 0.7);
    const doorProps = [dark, pivot, drift];
    const e2 = buildTogether(scene, hg, car, groundAt, world);
    return {
        scene, world, lights, car,
        set(state) {   // 컷마다: 창 불빛 · 문 열림 · 빛 밝기 (+ 엔딩 ② 소품·눈 쌓임)
            world.houseLight(state.light);
            doorProps.forEach(o => { o.visible = !!state.door; });
            fp1.visible = !state.e2;
            e2.set(state);
            lights.forEach(l => { if (l.userData.base != null) l.intensity = l.userData.base; });   // 27번이 맞춘 밝기로 되돌린 뒤
            world.update(0, 0);
            lights.forEach(l => { l.userData.base = l.intensity; l.intensity *= state.dim || 0.55; });   // 컷신은 주행보다 어둡게
            e2.after(state);   // 27번 update가 덮어쓴 오로라 밝기를 컷에 맞게
        },
        tick() {},
    };
}

/* ---------- 엔딩 ② 함께 얼어붙기 소품: 활짝 열린 문·빛·겹친 그림자 둘 · 발자국 두 줄 · 담요·목도리·머그컵 두 개 · 오로라(바깥쪽 하늘) · 쌓이는 눈 ---------- */
function plaidTex() {
    const t = canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, w, h);
        [[0, '#2e4a3c'], [64, '#2e4a3c']].forEach(([o, c]) => { g.fillStyle = c; g.globalAlpha = 0.55; g.fillRect(o + 8, 0, 18, h); g.fillRect(0, o + 8, w, 18); });
        g.globalAlpha = 0.35; g.fillStyle = '#3a2a1e'; for (let i = 0; i < w; i += 32) { g.fillRect(i + 40, 0, 4, h); g.fillRect(0, i + 40, w, 4); }
        g.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}
function steamTex() {
    return canvasTex(64, 160, (g, w, h) => {
        g.filter = 'blur(6px)'; g.lineCap = 'round';
        [[0.45, 0.7], [0.6, 0.45]].forEach(([cx, a], k) => {
            g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 7 - k * 2; g.beginPath();
            for (let y = h - 8; y > 10; y -= 4) { const x = w * cx + Math.sin(y * 0.07 + k * 2) * 9 * (1 - y / h + 0.3); y === h - 8 ? g.moveTo(x, y) : g.lineTo(x, y); }
            g.stroke();
        });
    });
}
// 문에서 쏟아지는 빛(문 쪽 좁고 밝음 → 앞으로 넓고 옅게) · 겹친 그림자 둘(발 = 문 쪽, 머리 = 멀리)
function doorLightTex() {
    return canvasTex(256, 512, (g, w, h) => {
        g.filter = 'blur(10px)';
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,200,120,1)'); gr.addColorStop(0.5, 'rgba(255,170,80,0.55)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(w * 0.36, 0); g.lineTo(w * 0.64, 0); g.lineTo(w * 0.98, h); g.lineTo(w * 0.02, h); g.closePath(); g.fill();
    });
}
function shadowTex() {
    return canvasTex(256, 512, (g, w, h) => {
        g.filter = 'blur(4px)'; g.fillStyle = 'rgba(6,4,3,0.82)';
        function fig(cx, lean, sc) {   // 길게 늘어진 사람 그림자(위 = 발)
            g.save(); g.translate(cx, h * 0.12); g.rotate(lean); g.scale(sc, 1);
            g.fillRect(-19, 0, 15, h * 0.36); g.fillRect(4, 0, 15, h * 0.36);   // 두 다리
            g.beginPath(); g.moveTo(-26, h * 0.34); g.lineTo(26, h * 0.34); g.lineTo(34, h * 0.62); g.lineTo(-34, h * 0.62); g.closePath(); g.fill();   // 몸
            g.beginPath(); g.ellipse(0, h * 0.7, 22, 36, 0, 0, 7); g.fill();   // 머리
            g.restore();
        }
        fig(w * 0.42, 0.08, 1); fig(w * 0.6, -0.07, 0.92);   // 서로 기대 겹친 둘
    });
}
function buildTogether(scene, hg, car, groundAt, world) {
    const W = (x, y, z) => new THREE.Vector3(x * 1.8, y * 1.8, -62 + z * 1.8);   // 집 기준 좌표 → 세상
    // 땅(눈 둔덕·현관·계단) 모양을 따라 덮는 판
    function drape(cx, cz, w, l, mat, lift, sx = 16, sz = 32) {
        const geo = new THREE.PlaneGeometry(w, l, sx, sz), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = cx + p.getX(i), z = cz - p.getY(i); p.setXYZ(i, x, groundAt(x, z, 8) + lift, z); }
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, mat); scene.add(m); return m;
    }
    // 1) 활짝 열린 문 + 쏟아지는 빛 + 겹친 그림자 둘
    const open = new THREE.Group(); hg.add(open);
    const inTex = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c87a34'); gr.addColorStop(0.6, '#ffc070'); gr.addColorStop(1, '#ffe0a8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    box(1.8, 3, 0.04, bas(0xffffff, { map: inTex }), -1.5, 3.1, 5.13, open);
    const dpiv = new THREE.Group(); dpiv.position.set(-2.4, 3.1, 5.14); dpiv.rotation.y = -1.25; open.add(dpiv);   // 문짝은 바깥으로 활짝
    box(1.8, 3, 0.12, lam(0x5a3a22), 0.9, 0, 0.06, dpiv);
    const dglow = LASTRIDE_KIT.glow(0xffb050, 8, 0.75, true); dglow.position.set(-1.5, 3.0, 5.7); open.add(dglow);
    const doorLamp = new THREE.PointLight(0xffa850, 0, 22, 1.6); doorLamp.position.copy(W(-1.5, 3.0, 6.6)); scene.add(doorLamp);
    const dl = W(-1.5, 0, 5.2), DL = 15;
    const pourMat = new THREE.MeshBasicMaterial({ map: doorLightTex(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const pour = drape(dl.x, dl.z + DL / 2, 6.5, DL, pourMat, 0.07);
    const shMat = new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false });
    const shadows = drape(dl.x - 0.2, dl.z + 5.6, 5.2, 9.5, shMat, 0.09); shadows.renderOrder = 2;
    // 2) 발자국 두 줄: 차에서 온 그녀 + 계단에서 내려온 그 → 만나서 나란히 계단 위로
    const fp2 = new THREE.Group(); scene.add(fp2);
    const foot = new THREE.CircleGeometry(0.5, 12);
    const fMat = new THREE.MeshBasicMaterial({ color: 0x1c2640, transparent: true, opacity: 0.8, depthWrite: false });
    const rMat = new THREE.MeshBasicMaterial({ color: 0xa8bce0, transparent: true, opacity: 0.4, depthWrite: false });
    function track(a, b, n, side0) {
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), px = -dz / len, pz = dx / len, rz = Math.atan2(-dx, -dz);
        for (let i = 0; i < n; i++) {
            const k = i / (n - 1), s = (i + side0) % 2 ? 0.26 : -0.26, x = a[0] + dx * k + px * s, z = a[1] + dz * k + pz * s, y = groundAt(x, z, 8);
            const f = mesh(foot, fMat, x, y + 0.06, z, fp2); f.rotation.x = -Math.PI / 2; f.rotation.z = rz; f.scale.set(0.32, 0.74, 1);
            const rr = mesh(foot, rMat, x, y + 0.05, z, fp2); rr.rotation.x = -Math.PI / 2; rr.rotation.z = rz; rr.scale.set(0.43, 0.9, 1);
        }
    }
    const M = [-3.4, -41.5], S = [-2.7, -44.6];
    track([-5.0, -31.5], M, 14, 0);   // 그녀: 차 → 만나는 곳
    track(S, [M[0] + 0.5, M[1] - 0.4], 6, 1);   // 그: 계단 → 만나는 곳(밖으로 마중)
    track([M[0] - 0.45, M[1] - 0.2], [-3.2, -47.0], 9, 0);   // 함께: 만나는 곳 → 계단 위
    track([M[0] + 0.5, M[1] - 0.6], [-2.25, -47.0], 9, 1);
    // 3) 계단 위(현관 끝): 담요 · 빨간 목도리 · 머그컵 두 개(김)
    const top = new THREE.Group(); hg.add(top);
    const plaid = lam(0xffffff, { map: plaidTex() });
    const bl = mesh(new THREE.SphereGeometry(1, 18, 8), plaid, -2.12, 1.66, 7.85, top); bl.scale.set(0.55, 0.1, 0.34); bl.rotation.y = 0.12;   // 두툼하게 놓인 담요
    const bl2 = mesh(new THREE.SphereGeometry(1, 16, 8), plaid, -2.22, 1.74, 7.8, top); bl2.scale.set(0.38, 0.09, 0.24); bl2.rotation.y = -0.25;   // 개어 둔 한 겹
    const blHang = box(0.95, 0.55, 0.06, plaid, -2.05, 1.4, 8.39, top); blHang.rotation.z = 0.04;
    const scarfMat = lam(0xa01a1e, { emissive: 0x3a0406 }), fringeMat = lam(0x6a0c10, { emissive: 0x200204 });
    [[-2.0, 7.62, 1.3, 0.36], [-1.82, 7.82, 0.2, 0.32], [-1.6, 7.95, 0.9, 0.3]].forEach(([x, z, ry, l]) => { const b = box(0.15, 0.035, l, scarfMat, x, 1.79, z, top); b.rotation.y = ry; });   // 담요 위에 구불구불 놓인 목도리
    const sc2 = box(0.18, 0.62, 0.04, scarfMat, -1.42, 1.38, 8.43, top);   // 현관 앞으로 늘어진 끝
    for (let k = 0; k < 4; k++) box(0.025, 0.1, 0.025, fringeMat, -1.49 + k * 0.045, 1.02, 8.44, top);
    const mugM = lam(0xe6eaf0), coffee = bas(0x2a1a10), stMat = new THREE.SpriteMaterial({ map: steamTex(), color: 0xeef2fa, transparent: true, opacity: 0.7, depthWrite: false });
    const mugs = [], caps = [], steams = [];
    [[-1.12, 8.06, 0.5], [-0.84, 7.96, 2.4]].forEach(([x, z, ry]) => {
        const g = new THREE.Group(); g.position.set(x, 1.65, z); g.rotation.y = ry; top.add(g); mugs.push(g);
        mesh(new THREE.CylinderGeometry(0.085, 0.078, 0.17, 18), mugM, 0, 0.085, 0, g);
        const c = mesh(new THREE.CircleGeometry(0.075, 18), coffee, 0, 0.15, 0, g); c.rotation.x = -Math.PI / 2;
        const hd = mesh(new THREE.TorusGeometry(0.05, 0.016, 6, 14), mugM, 0.095, 0.085, 0, g); hd.rotation.y = Math.PI / 2;
        const cap = mesh(new THREE.SphereGeometry(0.088, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xe8eef8), 0, 0.165, 0, g); caps.push(cap);
        const st = new THREE.Sprite(stMat); st.scale.set(0.22, 0.55, 1); st.position.set(x, 1.65 + 0.48, z); top.add(st); steams.push(st);
    });
    // 쌓이는 눈: 머그컵 둘레 둔덕 · 현관 끝 둔덕 · (마지막) 집 앞·차를 덮는 눈
    const snowM = lam(0xe2eaf8);
    const hemi = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const mugMound = mesh(hemi, snowM, -0.98, 1.6, 8.0, top);
    const porchMound = mesh(hemi, snowM, -1.6, 1.6, 7.95, top);
    const frontDrift = mesh(hemi, snowM, -1.0, 0.2, 9.6, hg);
    const tip = new THREE.Group(); hg.add(tip); box(0.17, 0.42, 0.04, scarfMat, 0, 0.12, 0, tip); for (let k = 0; k < 4; k++) box(0.025, 0.09, 0.025, fringeMat, -0.06 + k * 0.04, -0.12, 0, tip);
    tip.rotation.set(0.5, 0.3, -0.45);
    const carSnow = new THREE.Group(); car.mesh.add(carSnow);
    box(1.6, 0.38, 2.0, snowM, 0, 1.48, 0.25, carSnow); box(1.7, 0.3, 1.2, snowM, 0, 1.0, -1.55, carSnow); box(1.7, 0.3, 1.0, snowM, 0, 1.05, 1.7, carSnow);
    [-1, 1].forEach(sd => { const d = mesh(hemi, snowM, sd * 1.15, -0.1, 0.2, carSnow); d.scale.set(0.9, 1.05, 2.8); });
    const rear = mesh(hemi, snowM, 0, -0.1, 2.6, carSnow); rear.scale.set(1.6, 1.1, 1.2);
    // 4) 바깥쪽(길 쪽, +z) 하늘 · 땅 · 오로라 — 현관에서 내다보는 컷(4~6)용
    const back = new THREE.Group(); scene.add(back);
    const skyB = mesh(new THREE.PlaneGeometry(1800, 520), bas(0xffffff, { fog: false, depthWrite: false, map: canvasTex(256, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#02040a'); gr.addColorStop(0.6, '#081020'); gr.addColorStop(0.92, '#14243c'); gr.addColorStop(1, '#0f1828');
        g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rnd(5); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.75, 1, 1); }
    }) }), 0, 230, 640, back); skyB.rotation.y = Math.PI; skyB.renderOrder = -1;
    const groundB = mesh(new THREE.PlaneGeometry(1800, 640), lam(0xc8d4ea), 0, -0.07, 400, back); groundB.rotation.x = -Math.PI / 2;
    let srcAurora = null; world.root.traverse(o => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 900) srcAurora = o; });
    const aurMats = [];
    if (srcAurora) {
        [[0xffffff, 0, 0, 175, 560, 1], [0xb880ff, 0.37, 80, 215, 600, 0.7], [0x80ffd0, 0.71, -140, 150, 580, 0.6]].forEach(([c, off, x, y, z, a]) => {
            const tx = srcAurora.material.map.clone(); tx.needsUpdate = true; tx.offset.x = off; tx.wrapS = THREE.RepeatWrapping;
            const m = new THREE.MeshBasicMaterial({ map: tx, color: c, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
            m.userData.a = a; aurMats.push(m);
            for (let k = 0; k < 2; k++) { const pl = mesh(new THREE.PlaneGeometry(1100, 320), m, x + k * 6, y - 40 - k * 4, z, back); pl.rotation.set(-0.3, Math.PI, 0); }
        });
    }
    const aurGlow = drape(-2, -34, 40, 26, new THREE.MeshBasicMaterial({ color: 0x40d8a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, map: LASTRIDE_KIT.TEX.soft }), 0.1, 12, 12);   // 눈에 비친 오로라
    // 5) 새벽(마지막 컷): 집 뒤 지평선의 옅은 빛
    const dawn = mesh(new THREE.PlaneGeometry(1600, 260), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(64, 128, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(120,150,200,0.5)'); gr.addColorStop(0.85, 'rgba(255,190,190,0.9)'); gr.addColorStop(1, 'rgba(255,220,200,0.6)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }) }), 0, 70, -575, scene); dawn.renderOrder = 0;
    // 차 불빛(27번 carLight가 붙인 더하기 빛) — 마지막 컷에 천천히 꺼짐
    const carGlows = []; car.mesh.traverse(o => { if (o.material && o.material.blending === THREE.AdditiveBlending) { o.material = o.material.clone(); o.material.userData.b = o.material.opacity; carGlows.push(o.material); } });
    const hemiTop = (o, x, z) => { const dx = (x - o.position.x) / o.scale.x, dz = (z - o.position.z) / o.scale.z; return o.position.y + o.scale.y * Math.sqrt(Math.max(0, 1 - dx * dx - dz * dz)); };
    const groups = [open, fp2, top, back, frontDrift, tip, carSnow];
    groups.forEach(g => { g.visible = false; }); pour.visible = shadows.visible = aurGlow.visible = dawn.visible = false;
    return {
        set(s) {
            const on = !!s.e2, pile = s.pile || 0, bury = s.bury || 0;
            open.visible = pour.visible = on && !!s.open; shadows.visible = on && !!s.shadows;
            doorLamp.intensity = open.visible ? 2.4 : 0;
            fp2.visible = on && !!s.tracks && bury < 0.5;
            top.visible = on && !!s.props;
            back.visible = on && !!s.back; aurGlow.visible = back.visible;
            steams.forEach(st => { st.visible = (s.steam || 0) > 0.02; st.material.opacity = 0.7 * (s.steam || 0); });
            caps.forEach(c => { c.visible = pile > 0.02; c.scale.set(1, 0.25 + pile * 0.7, 1); });
            mugMound.visible = pile > 0.3; mugMound.scale.set(0.32 + pile * 0.12, Math.max(0.01, (pile - 0.3) * 0.4), 0.26 + pile * 0.1);
            porchMound.visible = pile > 0.3; porchMound.scale.set(0.9, Math.max(0.01, (pile - 0.3) * 0.38), 0.55);
            frontDrift.visible = on && bury > 0; frontDrift.scale.set(10.5, 0.3 + bury * 1.45, 4.2);
            tip.visible = on && bury > 0;
            if (tip.visible) { const x = -1.35, z = 8.5; tip.position.set(x, hemiTop(frontDrift, x, z) + 0.04, z); }
            carSnow.visible = on && bury > 0;
            dawn.visible = on && (s.dawn || 0) > 0; dawn.material.opacity = (s.dawn || 0) * 0.7;
            const head = s.head == null ? 1 : s.head; carGlows.forEach(m => { m.opacity = m.userData.b * head; });
            aurMats.forEach(m => { m.opacity = m.userData.a * (s.aurora == null ? 1 : s.aurora); });
            aurGlow.material.opacity = 0.12 * (s.aurora == null ? 1 : s.aurora);
        },
        after(s) {   // 집 뒤(원래) 오로라: 마지막 컷엔 거의 꺼짐
            if (srcAurora && s.e2 && s.auroraBack != null) srcAurora.material.opacity *= s.auroraBack;
        },
        car,
    };
}

/* ---------- 엔딩 ③ 닿지 않는 길 무대: 27번 얼음 호수 + 호수 위 빨간 차 · 금 가는 얼음 · 열린 문·목도리 · 발자국 한 줄 · 눈보라 ---------- */
function crackTex() {
    return canvasTex(512, 512, (g, w, h) => {
        const r = rnd(909); g.lineCap = 'round';
        function crack(x, y, a, len, lw, d) {
            g.beginPath(); g.moveTo(x, y);
            for (let i = 0; i < len / 10; i++) { a += (r() - 0.5) * 0.5; x += Math.cos(a) * 10; y += Math.sin(a) * 10; g.lineTo(x, y); if (d > 0 && r() < 0.12) crack(x, y, a + (r() < 0.5 ? 0.8 : -0.8), len * 0.4, lw * 0.6, d - 1); }
            g.lineWidth = lw * 3; g.strokeStyle = 'rgba(80,170,255,0.25)'; g.stroke(); g.lineWidth = lw; g.strokeStyle = 'rgba(190,235,255,0.95)'; g.stroke();
        }
        for (let i = 0; i < 9; i++) crack(w / 2, h / 2, i / 9 * Math.PI * 2 + r() * 0.4, 170 + r() * 80, 4, 3);
    });
}
function buildLakeStage() {
    const scene = new THREE.Scene();
    const world = buildLastride(scene, { list: [['lake', 1e6]] }, { trainLane: false, blizzard: false, noLakeFork: true });   // 'lake'는 코스 이름이라 장면 하나만 고름
    world.root.traverse(o => { if (o.isPoints || o.isLineSegments) o.visible = false; });
    world.update(0, 0);
    const lights = []; world.root.traverse(o => { if (o.isLight) lights.push(o); });
    // 하늘 판이 차 쪽(x 60)에서 끝이 보이지 않게 넓힘
    const skies = []; world.root.traverse(o => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 1500) { o.scale.x = 4; skies.push(o); } });
    // 건너편 집 불빛(27번 것은 너무 작아 컷신용으로 하나 더 · 안개 안 받음)
    const farLight = new THREE.Group(); farLight.position.set(150, 2.5, -470); scene.add(farLight);
    const farCore = LASTRIDE_KIT.glow(0xffc070, 26, 1, false), farHalo = LASTRIDE_KIT.glow(0xffa040, 120, 0.35, false); farLight.add(farCore, farHalo);
    const ICE = -0.25, CX = 60, CZ = -30;
    // 호수 위 빨간 차 (건너편 집 불빛 쪽을 봄)
    const carG = new THREE.Group(); carG.position.set(CX, ICE, CZ); carG.rotation.y = -0.2; scene.add(carG);
    const car = createCarMesh('pony', 0xa3232b); carG.add(car.mesh);
    world.carLight(car.mesh);
    const carGlows = []; car.mesh.traverse(o => { if (o.material && o.material.blending === THREE.AdditiveBlending) { o.material = o.material.clone(); o.material.userData.b = o.material.opacity; carGlows.push(o.material); } });
    // 열린 운전석 문(왼쪽) · 얼음 위 빨간 목도리
    const doorPiv = new THREE.Group(); doorPiv.position.set(-0.92, 0.75, -0.55); carG.add(doorPiv);
    box(0.07, 0.62, 1.15, lam(0xa3232b), 0, 0, 0.575, doorPiv);
    box(0.05, 0.3, 0.9, bas(0x0c1018), 0.02, 0.43, 0.55, doorPiv);   // 창
    const scarfMat = lam(0xa01a1e, { emissive: 0x3a0406 }), fringeMat = lam(0x6a0c10, { emissive: 0x200204 });
    const scarf = new THREE.Group(); scarf.position.set(CX - 2.6, ICE + 0.03, CZ + 0.8); scarf.rotation.y = 0.6; scene.add(scarf);
    [[0, 0, 0.9, 0.2], [0.35, 0.42, 0.6, -0.5], [0.2, -0.55, 0.5, 0.9]].forEach(([x, z, l, ry]) => { const b = box(0.24, 0.05, l, scarfMat, x, 0, z, scarf); b.rotation.y = ry; });
    for (let k = 0; k < 4; k++) box(0.03, 0.03, 0.12, fringeMat, 0.12 + k * 0.06, 0, -0.85, scarf);
    // 금 가는 얼음(파랗게 빛남) — 바퀴 아래에서 퍼짐
    const crackMat = new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const cracks = mesh(new THREE.PlaneGeometry(1, 1), crackMat, CX - 0.7, ICE + 0.02, CZ + 0.6, scene); cracks.rotation.x = -Math.PI / 2;
    const crackGlow = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: LASTRIDE_KIT.TEX.soft, color: 0x3a90ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), CX - 0.7, ICE + 0.015, CZ + 0.6, scene); crackGlow.rotation.x = -Math.PI / 2;
    // 발자국 한 줄: 운전석 문 → 건너편 불빛 쪽
    const fp = new THREE.Group(); scene.add(fp);
    const foot = new THREE.CircleGeometry(0.5, 12), prints = [];
    const ax = CX - 1.6, az = CZ - 0.2, dx = 150 - ax, dz = -470 - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, rz = Math.atan2(-ux, -uz);
    for (let i = 0; i < 110; i++) {
        const d = 0.6 + i * 0.62, s = i % 2 ? 0.24 : -0.24, x = ax + ux * d - uz * s, z = az + uz * d + ux * s;
        const m = new THREE.MeshBasicMaterial({ color: 0xc8d8f0, transparent: true, opacity: 0.85, depthWrite: false });   // 얼음 위 눈가루에 찍힌 하얀 발자국
        const f = mesh(foot, m, x, ICE + 0.03, z, fp); f.rotation.x = -Math.PI / 2; f.rotation.z = rz; f.scale.set(0.3, 0.7, 1);
        prints.push({ m, k: i / 110, j: (i * 37 % 11) / 11 });
    }
    const BLIZZ_C = new THREE.Color(0x56647e);
    return {
        scene, world, car: { mesh: carG },
        set(s) {
            const tilt = s.tilt || 0;   // 0 = 바로 섬 · 1 = 앞이 꺼져 기욺
            car.mesh.position.set(0, -0.45 * tilt, 0); car.mesh.rotation.set(-0.13 * tilt, 0, 0.1 * tilt);
            doorPiv.position.y = 0.75 - 0.45 * tilt;
            doorPiv.visible = !!s.door; doorPiv.rotation.y = -1.05; scarf.visible = !!s.door;
            const c = s.crack || 0; cracks.visible = crackGlow.visible = c > 0.01;
            cracks.scale.set(1.5 + 13 * c, 1.5 + 13 * c, 1); crackGlow.scale.set(3 + 10 * c, 3 + 10 * c, 1); crackGlow.material.opacity = 0.35 + 0.3 * c;
            fp.visible = (s.prints || 0) > 0;
            const er = s.erase || 0;   // 0 → 1: 멀리서부터 바람에 지워짐
            prints.forEach(p => { const gone = Math.max(0, Math.min(1, (er * 1.35 - (1 - p.k) * 0.6 - p.j * 0.3) / 0.4)); p.m.opacity = 0.85 * (1 - gone); });
            const head = s.head == null ? 1 : s.head; carGlows.forEach(m => { m.opacity = m.userData.b * head; });
            lights.forEach(l => { if (l.userData.base != null) l.intensity = l.userData.base; });
            world.update(0, 0);
            lights.forEach(l => { l.userData.base = l.intensity; l.intensity *= s.dim || 0.6; });
            const fv = s.far == null ? 1 : s.far, b = s.blizz || 0;
            farCore.material.opacity = fv * (1 - b * 0.35); farHalo.material.opacity = 0.35 * fv;
            // 눈보라: 안개를 희뿌옇게·가깝게, 하늘도 안개 색으로
            if (b > 0) { scene.fog.color.lerp(BLIZZ_C, b); scene.fog.near = 50 - 46 * b; scene.fog.far = 320 - 250 * b; scene.background.copy(scene.fog.color); skies.forEach(k => { k.material.opacity *= 1 - b; }); }
        },
        tick() {},
    };
}

/* ---------- 안쪽 무대: 그의 방(어두움·식은 머그컵 두 개·꺼진 난로·빈 의자·성에 낀 창·휴대폰) ---------- */
function frostTex() {
    // 창 판 비율(1.3 × 1.1)과 같은 그림 · 가운데 십자 창살을 피해 한 칸 안에
    return canvasTex(1024, 866, (g, w, h) => {
        const r = rnd(77);
        g.fillStyle = 'rgba(190,210,240,0.6)'; g.fillRect(0, 0, w, h);
        g.lineCap = 'round';
        function fern(x, y, a, len, lw, d) {   // 얼음 결
            for (let i = 0; i < len / 8; i++) {
                a += (r() - 0.5) * 0.4; const nx = x + Math.cos(a) * 8, ny = y + Math.sin(a) * 8;
                g.strokeStyle = `rgba(245,250,255,${0.5 - i / len * 2.5})`; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
                if (d > 0 && i % 3 === 0) fern(nx, ny, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.35, lw * 0.6, d - 1);
                x = nx; y = ny;
            }
        }
        for (let i = 0; i < 110; i++) fern(r() * w, r() < 0.5 ? 0 : h, r() * Math.PI * 2, 100 + r() * 220, 3, 2);
        // 손가락으로 지운 자국(그 자리로 바깥 어둠이 보임)
        g.globalCompositeOperation = 'destination-out';
        g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineJoin = 'round';
        const drips = [];
        // 오른쪽 아래 칸 한쪽에만: 손가락으로 그린 작은 하트(테두리) — 글자는 안 씀(12/13 사용자)
        const hx = w * 0.72, hy = h * 0.7, hs = 80;
        g.lineWidth = 15; g.beginPath();
        g.moveTo(hx, hy + hs * 0.9);
        g.bezierCurveTo(hx - hs * 1.3, hy + hs * 0.05, hx - hs * 0.75, hy - hs * 0.95, hx, hy - hs * 0.3);
        g.bezierCurveTo(hx + hs * 0.8, hy - hs * 0.95, hx + hs * 1.25, hy + hs * 0.1, hx + 4, hy + hs * 0.88);
        g.stroke();
        drips.push([hx - hs * 0.7, hy + hs * 0.2, 40], [hx + 6, hy + hs * 0.95, 55]);
        // 지운 자국 아래로 흘러내린 물방울
        drips.forEach(([x, y, len]) => { g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + len); g.stroke(); g.beginPath(); g.arc(x + 2, y + len + 2, 4.5, 0, 7); g.fill(); });
    });
}
function buildRoom() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x03050a); scene.fog = new THREE.Fog(0x03050a, 6, 16);
    scene.add(new THREE.HemisphereLight(0x3a4c70, 0x0a0806, 0.55));
    const moon = new THREE.DirectionalLight(0x8fb0e8, 0.9); moon.position.set(1.4, 3.2, -6); moon.target.position.set(0, 0, 0.5); scene.add(moon, moon.target);
    const fill = new THREE.PointLight(0x5a74a8, 0.4, 8); fill.position.set(0, 2.4, 2.5); scene.add(fill);
    const planks = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2a1c13'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = x % 64 ? '#2f2016' : '#26180f'; g.fillRect(x, 0, 30, h); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 30, 0, 2, h); } });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(3, 3);
    const floor = mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshLambertMaterial({ map: planks }), 0, 0, 0, scene); floor.rotation.x = -Math.PI / 2;
    const logs = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2a1e16'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = '#33251b'; g.fillRect(0, y, w, 12); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 12, w, 4); } });
    logs.wrapS = logs.wrapT = THREE.RepeatWrapping; logs.repeat.set(4, 2);
    const wallM = new THREE.MeshLambertMaterial({ map: logs });
    const back = mesh(new THREE.PlaneGeometry(9, 4.2), wallM, 0, 2.1, -3, scene);
    const left = mesh(new THREE.PlaneGeometry(9, 4.2), wallM, -4, 2.1, 0, scene); left.rotation.y = Math.PI / 2;
    const right = mesh(new THREE.PlaneGeometry(9, 4.2), wallM, 4, 2.1, 0, scene); right.rotation.y = -Math.PI / 2;
    // 창(뒷벽): 바깥 남색 밤 + 성에(이름 지운 자국) + 나무 틀
    const wx = 1.3, wy = 2.0, WW = 1.3, WH = 1.1;
    mesh(new THREE.PlaneGeometry(WW, WH), bas(0x0c1a34), wx, wy, -2.99, scene);
    const outGlow = mesh(new THREE.PlaneGeometry(WW, WH), new THREE.MeshBasicMaterial({ map: LASTRIDE_KIT.TEX.soft, color: 0x3a5a90, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), wx + 0.2, wy + 0.2, -2.985, scene);
    const frost = mesh(new THREE.PlaneGeometry(WW, WH), new THREE.MeshBasicMaterial({ map: frostTex(), transparent: true, depthWrite: false }), wx, wy, -2.975, scene);
    const fm = lam(0x3b2a1c);
    box(WW + 0.16, 0.08, 0.1, fm, wx, wy + WH / 2 + 0.04, -2.96, scene); box(WW + 0.16, 0.12, 0.18, fm, wx, wy - WH / 2 - 0.05, -2.92, scene);
    box(0.08, WH, 0.1, fm, wx - WW / 2 - 0.04, wy, -2.96, scene); box(0.08, WH, 0.1, fm, wx + WW / 2 + 0.04, wy, -2.96, scene);
    box(0.04, WH, 0.06, fm, wx, wy, -2.96, scene); box(WW, 0.04, 0.06, fm, wx, wy, -2.96, scene);
    // 창으로 들어온 달빛 자국(바닥·탁자)
    const moonPool = mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshBasicMaterial({ map: LASTRIDE_KIT.TEX.soft, color: 0x6f90c8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }), 0.7, 0.01, -0.6, scene); moonPool.rotation.x = -Math.PI / 2;
    // 탁자 · 식은 머그컵 두 개 · 휴대폰
    const wood = lam(0x4a3020);
    box(1.8, 0.08, 1.0, wood, 0, 0.78, -0.6, scene);
    [[-0.8, -0.35], [0.8, -0.35], [-0.8, -0.85], [0.8, -0.85]].forEach(([x, z]) => box(0.07, 0.74, 0.07, wood, x, 0.37, z, scene));
    const mugM = lam(0xe6eaf0), coffee = bas(0x1a120c);
    function mug(x, z, rot) {
        const g = new THREE.Group(); g.position.set(x, 0.82, z); g.rotation.y = rot; scene.add(g);
        mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.15, 18), mugM, 0, 0.075, 0, g);
        const top = mesh(new THREE.CircleGeometry(0.066, 18), coffee, 0, 0.13, 0, g); top.rotation.x = -Math.PI / 2;
        const h = mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 14), mugM, 0.085, 0.075, 0, g); h.rotation.z = Math.PI / 2; h.rotation.y = Math.PI / 2;
        return g;
    }
    mug(-0.18, -0.5, 0.4); mug(0.16, -0.7, 2.6);
    const phone = new THREE.Group(); phone.position.set(0.5, 0.825, -0.42); phone.rotation.y = -0.35; scene.add(phone);
    box(0.09, 0.012, 0.18, bas(0x0a0a0c), 0, 0, 0, phone);
    const screen = mesh(new THREE.PlaneGeometry(0.08, 0.165), bas(0x9fb8e8), 0, 0.007, 0, phone); screen.rotation.x = -Math.PI / 2;
    const screenGlow = mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: LASTRIDE_KIT.TEX.soft, color: 0x6f8fd0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.004, 0, phone); screenGlow.rotation.x = -Math.PI / 2;
    // 빈 의자(탁자에서 빠져 있음)
    const chair = new THREE.Group(); chair.position.set(0.9, 0, 0.35); chair.rotation.y = -0.5; scene.add(chair);
    box(0.5, 0.05, 0.5, wood, 0, 0.47, 0, chair);
    [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([x, z]) => box(0.05, 0.47, 0.05, wood, x, 0.235, z, chair));
    for (let k = 0; k < 3; k++) box(0.05, 0.55, 0.04, wood, -0.15 + k * 0.15, 0.78, 0.23, chair);
    box(0.5, 0.06, 0.05, wood, 0, 1.06, 0.23, chair);
    // 꺼진 난로(검은 무쇠 · 연통 · 재만)
    const iron = lam(0x17171b);
    const stove = new THREE.Group(); stove.position.set(-2.7, 0, -2.2); scene.add(stove);
    box(0.85, 0.75, 0.7, iron, 0, 0.55, 0, stove);
    [[-0.35, -0.28], [0.35, -0.28], [-0.35, 0.28], [0.35, 0.28]].forEach(([x, z]) => box(0.08, 0.18, 0.08, iron, x, 0.09, z, stove));
    box(0.4, 0.3, 0.02, bas(0x0d0d10), 0, 0.55, 0.36, stove); box(0.36, 0.05, 0.03, bas(0x3a3a3e), 0, 0.44, 0.365, stove);   // 차가운 문 · 재
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 10), iron, 0, 2.5, -0.1, stove);
    // 벽 귀퉁이 성에(푸른 기운)
    [[-3.98, 0.4, 0, Math.PI / 2], [3.98, 0.4, 0, -Math.PI / 2]].forEach(([x, y, z, ry]) => { const m = mesh(new THREE.PlaneGeometry(9, 1.4), new THREE.MeshBasicMaterial({ color: 0x9ab8e8, transparent: true, opacity: 0.08, depthWrite: false }), x, y, z, scene); m.rotation.y = ry; });
    return { scene, phone, screen, screenGlow, set() {}, tick() {} };
}

/* ---------- 컷 목록: 엔딩 ① 꺼진 불빛 (lastride.md 2-1장 콘티) ---------- */
// cam = [위치, 바라보는 곳] · zoom = [처음, 끝] · drift = 끝에 옆/위로 흐른 양(그림 비율) · snow = 그림 위 눈송이
function lightCut1(t) { if (t < 1.2) return 0.9 + 0.1 * Math.sin(t * 5); if (t < 3.9) { const k = (t - 1.2) / 2.7, f = Math.sin(t * 23) * Math.sin(t * 7.3); return Math.max(0, (1 - k) * (f > 0.1 ? 1 : 0.25)); } return 0; }
const ENDINGS = {
    1: [
        { id: 1, stage: 'out', dur: 5.5, cam: [[3, 3.2, -9], [-0.5, 3.2, -70]], fov: 46, zoom: [1, 1.1], drift: [0.02, 0.008], snow: 1, light: lightCut1, cap: '멈춘 빨간 차 · 창 불빛이 깜빡이다 꺼짐' },
        { id: 2, stage: 'out', dur: 4, cam: [[0.4, 1.9, -31], [-2.3, 0.2, -43]], fov: 52, zoom: [1.04, 1.13], drift: [-0.015, 0.01], snow: 0.8, light: () => 0, dim: 0.6, cap: '현관까지 그의 발자국 · 눈에 거의 덮임' },
        { id: 3, stage: 'out', dur: 4.5, cam: [[-1.6, 5.8, -43.5], [-2.9, 5.0, -53]], fov: 46, zoom: [1, 1.08], drift: [-0.01, -0.006], snow: 1.2, light: () => 0, door: true, dim: 1.05, cap: '살짝 열린 문 · 들이친 눈 · 문고리의 빨간 목도리' },
        { id: 4, stage: 'room', dur: 5, cam: [[-1.6, 1.55, 2.3], [0.1, 0.8, -0.8]], fov: 48, zoom: [1, 1.1], drift: [0.015, 0.0], cap: '어두운 방 · 식은 머그컵 두 개 · 꺼진 난로' },
        { id: 5, stage: 'room', dur: 4, cam: [[1.3, 2.0, -1.55], [1.3, 2.0, -3]], fov: 44, zoom: [1, 1.08], drift: [0.012, -0.008], cap: '창 성에 한쪽에 손가락으로 그린 작은 하트' },
        { id: 6, stage: 'room', dur: 7.5, cam: [[0.8, 1.8, 0.4], [0.3, 0.8, -0.5]], fov: 38, zoom: [1, 1.12], drift: [-0.01, -0.01], phone: true, cap: '탁자 위 휴대폰 · 답장 \'읽지 않음\' → 얼어붙음' },
    ],
    // ② 함께 얼어붙기 (2-1장 콘티 7컷) — state(t) = 바깥 무대 소품·눈 쌓임·불빛 (e2 = 엔딩 ② 소품 켬)
    2: [
        { id: 1, stage: 'out', dur: 5, cam: [[3, 3.2, -9], [-0.5, 3.2, -70]], fov: 46, zoom: [1, 1.1], drift: [0.02, 0.008], snow: 0.8,
          state: () => ({ e2: 1, light: 1 }), cap: '멈춘 차 · 창 불빛은 아직 켜져 있음' },
        { id: 2, stage: 'out', dur: 4.5, cam: [[-0.6, 9.2, -39.5], [-2.7, 1.8, -47.5]], fov: 50, zoom: [1, 1.09], drift: [0, 0.012], snow: 1.1, dim: 0.75,
          state: () => ({ e2: 1, light: 1, open: 1, shadows: 1 }), cap: '활짝 열린 문 · 쏟아지는 빛 속 겹친 그림자 둘' },
        { id: 3, stage: 'out', dur: 4.5, cam: [[-0.2, 2.6, -39.5], [-2.5, 2.4, -47.5]], fov: 46, zoom: [1.02, 1.1], drift: [-0.012, 0.006], snow: 0.9, dim: 0.75,
          state: () => ({ e2: 1, light: 1, open: 1, tracks: 1, props: 1 }), cap: '계단을 함께 오른 발자국 두 줄 · 맨 위 담요와 빨간 목도리' },
        { id: 4, stage: 'out', dur: 5, cam: [[-2.4, 3.55, -50.6], [-1.2, 6.2, -20]], fov: 50, zoom: [1, 1.08], drift: [0.012, 0.01], snow: 0.7,
          state: () => ({ e2: 1, light: 1, open: 1, tracks: 1, props: 1, back: 1, steam: 1, aurora: 1 }), cap: '계단 위 김 나는 머그컵 두 개 · 오로라' },
        { id: 5, stage: 'out', dur: 4, cam: [[-1.75, 3.4, -49.6], [-1.6, 3.6, -40]], fov: 40, zoom: [1, 1.08], drift: [-0.008, 0.006], snow: 1.1,
          state: () => ({ e2: 1, light: 1, open: 1, tracks: 1, props: 1, back: 1, steam: 0.4, pile: 0.45, aurora: 0.9 }), cap: '머그 위로 쌓이는 눈 · 옅어지는 김' },
        { id: 6, stage: 'out', dur: 5, cam: [[-2.6, 4.6, -51.2], [-1.0, 3.2, -30]], fov: 48, zoom: [1, 1.07], drift: [0.01, -0.006], snow: 1.4,
          state: (t) => { const k = Math.min(1, t / 4.2); return { e2: 1, light: 1 - k, open: 1, props: 1, back: 1, pile: 0.95, aurora: 0.8 - 0.65 * k }; }, cap: '묻혀 가는 머그 · 꺼져 가는 오로라와 창 불빛' },
        { id: 7, stage: 'out', dur: 7.5, cam: [[4.5, 4.6, -15], [-9, 2.2, -52]], fov: 44, zoom: [1, 1.1], drift: [-0.012, 0.004], snow: 0.9, dim: 0.85, msg: 'car', white: true,
          state: (t) => ({ e2: 1, light: 0, props: 1, pile: 1, bury: 1, dawn: Math.min(1, t / 5), head: Math.max(0, 1 - t / 3.6), auroraBack: 0.15 }), cap: '눈에 묻힌 집과 빨간 차 · 꺼지는 헤드라이트 · 목도리 끝 · 전송 실패' },
    ],
    // ③ 닿지 않는 길 (2-1장 콘티 6컷) — 무대 = 27번 얼음 호수. 발자국은 얼음 위 눈가루에 찍힌 하얀 자국
    3: [
        { id: 1, stage: 'lake', dur: 5, cam: [[55.5, 5, -12], [82, 0.5, -200]], fov: 46, zoom: [1, 1.1], drift: [0.015, 0.006], snow: 0.7,
          state: () => ({}), cap: '얼음 호수 위 빨간 차 · 멀리 집 불빛' },
        { id: 2, stage: 'lake', dur: 4, cam: [[56.6, 0.6, -26.4], [59.6, -0.3, -28.9]], fov: 52, zoom: [1, 1.1], drift: [-0.01, 0.008], snow: 0.8, dim: 0.75,
          state: (t) => ({ crack: Math.min(1, 0.08 + t / 3.2) }), cap: '바퀴 아래 파랗게 금 가는 얼음' },
        { id: 3, stage: 'lake', dur: 4.5, cam: [[54.5, 2.4, -25.5], [60, -0.2, -31]], fov: 46, zoom: [1, 1.08], drift: [0.01, -0.006], snow: 1, dim: 0.75,
          state: () => ({ crack: 1, tilt: 1, door: 1 }), cap: '기운 차 · 열린 운전석 문 · 얼음 위 빨간 목도리' },
        { id: 4, stage: 'lake', dur: 5, cam: [[57, 3.4, -22], [76, 0, -110]], fov: 48, zoom: [1, 1.08], drift: [0.012, 0.004], snow: 2, wind: 3,
          state: () => ({ crack: 1, tilt: 1, door: 1, prints: 1, blizz: 0.75 }), cap: '차에서 불빛 쪽으로 이어진 발자국 한 줄 · 눈보라' },
        { id: 5, stage: 'lake', dur: 4.5, cam: [[60.2, 1.3, -37], [66, -0.2, -66]], fov: 44, zoom: [1, 1.07], drift: [-0.008, 0.004], snow: 2.2, wind: 4,
          state: (t) => ({ crack: 1, tilt: 1, door: 1, prints: 1, blizz: 0.85, erase: Math.min(1, t / 4.3) }), cap: '눈에 지워지는 발자국' },
        { id: 6, stage: 'lake', dur: 7, cam: [[50, 6, 2], [84, 0.5, -200]], fov: 46, zoom: [1, 1.1], drift: [0.012, 0.006], snow: 1.6, wind: 2.5,
          state: (t) => ({ crack: 1, tilt: 1, door: 1, blizz: 0.6, head: Math.max(0, 1 - t / 3.4), far: t > 4.3 && t < 4.75 ? 0.05 : 1 }), cap: '꺼지는 헤드라이트 · 멀리 창 불빛이 한 번 깜빡' },
    ],
};
const FADE_IN = 0.6, FADE_OUT = 0.45;

function makeLastrideEnding(renderer, opts = {}) {
    const which = opts.ending || 1, cuts = ENDINGS[which];
    const BUILD = { out: buildOutside, room: buildRoom, lake: buildLakeStage }, stages = {};
    cuts.forEach(c => { if (!stages[c.stage]) stages[c.stage] = BUILD[c.stage](); });   // 그 엔딩에 쓰는 무대만
    const paint = makeLastridePaint(renderer);
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 1500);   // 멀리(하늘 판 z -585)까지 — 옆을 보면 600에선 하늘이 비스듬히 잘림
    // 그림 위 눈송이(필터 밖)
    const snowScene = new THREE.Scene(), SN = 2000, sPos = new Float32Array(SN * 3), sVel = new Float32Array(SN), r = rnd(11);
    const snowCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    for (let i = 0; i < SN; i++) { sPos[i * 3] = (r() - 0.5) * 40; sPos[i * 3 + 1] = (r() - 0.5) * 24; sPos[i * 3 + 2] = -4 - r() * 40; sVel[i] = 0.5 + r(); }
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const snowMat = new THREE.PointsMaterial({ map: LASTRIDE_KIT.TEX.soft, color: 0xe8f0ff, size: 0.36, transparent: true, opacity: 0.85, depthWrite: false });
    const snow = new THREE.Points(sGeo, snowMat); snow.frustumCulled = false; snowScene.add(snow);
    function tickSnow(dt, t, wind = 1) {
        for (let i = 0; i < SN; i++) { const j = i * 3; sPos[j] += (0.9 + Math.sin(t * 0.7 + i) * 0.4) * sVel[i] * dt * wind * wind; sPos[j + 1] -= 1.5 * sVel[i] * dt; if (sPos[j + 1] < -12) { sPos[j + 1] = 12; sPos[j] = (r() - 0.5) * 40; } if (sPos[j] > 20) sPos[j] -= 40; }
        sGeo.attributes.position.needsUpdate = true;
    }
    // 화면 위(DOM): 어둡게 넘어가기 · 휴대폰 문자 · 성에
    const host = opts.parent || document.body;
    const dark = document.createElement('div'); dark.style.cssText = 'position:fixed;inset:0;background:#000;pointer-events:none;z-index:3;opacity:1';
    const st = document.createElement('style');
    st.textContent = `.lre-ph{position:fixed;z-index:1;pointer-events:none;transform:translate(-50%,-100%);display:flex;flex-direction:column;gap:.5em;font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif;transition:opacity .6s}
    .lre-ph .m{max-width:15em;padding:.55em .8em;border-radius:1em;font-weight:500;line-height:1.4;word-break:keep-all;opacity:0;transform:translateY(.4em);transition:opacity .5s,transform .5s}
    .lre-ph .m.on{opacity:1;transform:none}
    .lre-ph .him{align-self:flex-start;background:rgba(222,232,255,.16);color:#eef3ff;border-top-left-radius:.3em;backdrop-filter:blur(4px)}
    .lre-ph .row{align-self:flex-end;display:flex;align-items:flex-end;gap:.35em}
    .lre-ph .me{background:#ffb45a;color:#2a1606;border-top-right-radius:.3em}
    .lre-ph .one{font-weight:800;color:#ffcf7a;font-size:.85em;opacity:0;transition:opacity .4s}
    .lre-ph .row.on .one{opacity:1}
    .lre-ph .row.on .me{opacity:1;transform:none}
    .lre-ph .fail{width:1.2em;height:1.2em;border-radius:50%;background:#e0483c;color:#fff;font-weight:900;font-size:.8em;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .4s}
    .lre-ph .row.on .fail{opacity:1}
    .lre-ph .failtxt{align-self:flex-end;font-size:.72em;font-weight:700;color:#ff8a7a;opacity:0;transition:opacity .5s}
    .lre-ph .failtxt.on{opacity:1}`;
    host.appendChild(st);
    const ph = document.createElement('div'); ph.className = 'lre-ph';
    ph.innerHTML = '<div class="m him">도착하면 손부터 녹여 줄게</div><div class="row"><span class="one">1</span><div class="m me">거의 다 왔어</div></div>';
    const ph2 = document.createElement('div'); ph2.className = 'lre-ph';   // 엔딩 ②: 그녀가 보낸 마지막 문자 — 전송 실패
    ph2.innerHTML = '<div class="row"><span class="fail">!</span><div class="m me">우리 둘은 얼어붙지 않을 거야</div></div><div class="failtxt">전송 실패</div>';
    const white = document.createElement('div'); white.style.cssText = 'position:fixed;inset:0;background:#f4f7fc;pointer-events:none;z-index:3;opacity:0';
    host.appendChild(ph); host.appendChild(ph2); host.appendChild(dark); host.appendChild(white);
    const frost = makeFrost(host); frost.show(false);
    const phHim = ph.querySelector('.him'), phRow = ph.querySelector('.row');
    const ph2Row = ph2.querySelector('.row'), ph2Fail = ph2.querySelector('.failtxt'); ph2.style.display = 'none';

    let ci = 0, t = 0, done = false, baked = null, bakedKey = '', phoneNdc = null;
    const v3 = new THREE.Vector3(), cueSent = {};
    function placeCam(c) { camera.position.set(...c.cam[0]); camera.lookAt(v3.set(...c.cam[1])); camera.fov = c.fov || 46; }
    function stateOf(c, tc) { const s = c.state ? c.state(tc) : { light: c.light ? c.light(tc) : 0, door: c.door }; s.dim = c.dim; return s; }
    const keyOf = (s) => JSON.stringify(s, (k, v) => typeof v === 'number' ? Math.round(v * 20) : v);
    function cue(kind) { if (!cueSent[ci + kind]) { cueSent[ci + kind] = 1; if (opts.onCue) opts.onCue(kind); } }

    function draw(x, y, w, h, dt) {
        const c = cuts[ci];
        if (!done) {
            t += dt;
            if (t >= c.dur) { if (ci < cuts.length - 1) { ci++; t = 0; } else { done = true; t = c.dur; } }
        }
        const cc = cuts[ci], tc = Math.min(t, cc.dur), S = stages[cc.stage];
        S.tick(dt);
        const s = stateOf(cc, tc);
        // 그림 한 장: 컷이 바뀔 때·창 불빛이 바뀔 때·칸 크기가 바뀔 때만 다시 그림
        const key = ci + '_' + w + 'x' + h + '_' + (cc.state ? keyOf(s) : Math.round(s.light * 50));
        if (key !== bakedKey) {
            if (cc.stage !== 'room') S.set(s);
            placeCam(cc); camera.aspect = w / h; camera.updateProjectionMatrix();
            baked = paint.bake(S.scene, camera, FILTER, w, h, baked);
            bakedKey = key;
            if (cc.phone && stages.room) { stages.room.phone.getWorldPosition(v3); v3.project(camera); phoneNdc = [v3.x, v3.y]; }
            if (cc.msg === 'car') { stages.out.car.mesh.getWorldPosition(v3); v3.y += 2.4; v3.project(camera); phoneNdc = [v3.x, v3.y]; }
        }
        const k = Math.min(1, tc / cc.dur), e = k * k * (3 - 2 * k);
        const zoom = cc.zoom[0] + (cc.zoom[1] - cc.zoom[0]) * e, ox = cc.drift[0] * e, oy = cc.drift[1] * e;
        paint.show(baked, x, y, w, h, zoom, ox, oy);
        // 눈송이(바깥 컷만)
        if (cc.snow) {
            tickSnow(dt, performance.now() / 1000, cc.wind || 1); snowMat.opacity = 0.85 * Math.min(1, cc.snow);
            snow.geometry.setDrawRange(0, Math.min(SN, Math.round(900 * Math.max(1, cc.snow))));   // ③ 눈보라 컷만 더 많이
            snowCam.aspect = w / h; snowCam.updateProjectionMatrix();
            renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
            renderer.render(snowScene, snowCam); renderer.setScissorTest(false);
        }
        // 어둡게 넘어가기 (첫 컷은 천천히 밝아짐 · 마지막 컷은 끝까지 어두워짐)
        const fin = ci === 0 ? 1.2 : FADE_IN;
        let d = Math.max(0, 1 - tc / fin);
        if (ci < cuts.length - 1) d = Math.max(d, 1 - (cc.dur - tc) / FADE_OUT);
        else if (!cc.white) d = Math.max(d, Math.min(1, (tc - (cc.dur - 1.6)) / 1.4));
        dark.style.opacity = d.toFixed(3);
        white.style.opacity = cc.white ? Math.max(0, Math.min(1, (tc - (cc.dur - 2.4)) / 2.0)).toFixed(3) : '0';   // ② 마지막: 하얗게
        // 휴대폰 문자 + 성에 (컷 6)
        const pr = opts.pixelRatio || 1;
        if (cc.phone && phoneNdc) {
            // 그림 안 휴대폰 자리(줌·흘림 반영) 바로 위에 말풍선
            const u = ((phoneNdc[0] * 0.5 + 0.5) - 0.5 - ox) * zoom + 0.5, vv = ((phoneNdc[1] * 0.5 + 0.5) - 0.5 - oy) * zoom + 0.5;
            ph.style.display = ''; ph.style.left = ((x + u * w) / pr) + 'px'; ph.style.top = ((opts.cssHeight || innerHeight) - (y + vv * h) / pr - h * 0.04 / pr) + 'px';
            ph.style.fontSize = Math.max(12, h / pr * 0.028) + 'px';
            phHim.classList.toggle('on', tc > 0.7); phRow.classList.toggle('on', tc > 2.1);
            if (tc > 0.7) cue('him'); if (tc > 2.1) cue('me');
            frost.show(true); frost.set(Math.max(0, Math.min(1, (tc - 3.3) / 3.2))); frost.update(0, 0);
        } else { ph.style.display = 'none'; phHim.classList.remove('on'); phRow.classList.remove('on'); frost.show(false); frost.set(0); }
        if (cc.msg === 'car' && phoneNdc) {   // ② 컷 7: 묻힌 차(그녀 휴대폰) 위에 '전송 실패'
            const u = ((phoneNdc[0] * 0.5 + 0.5) - 0.5 - ox) * zoom + 0.5, vv = ((phoneNdc[1] * 0.5 + 0.5) - 0.5 - oy) * zoom + 0.5;
            ph2.style.display = ''; ph2.style.left = ((x + u * w) / pr) + 'px'; ph2.style.top = ((opts.cssHeight || innerHeight) - (y + vv * h) / pr) + 'px';
            ph2.style.fontSize = Math.max(12, h / pr * 0.028) + 'px';
            ph2Row.classList.toggle('on', tc > 1.4); ph2Fail.classList.toggle('on', tc > 3.0);
            if (tc > 1.4) cue('me');
        } else { ph2.style.display = 'none'; ph2Row.classList.remove('on'); ph2Fail.classList.remove('on'); }
    }
    return {
        draw, cuts, stages,
        jump(i) { ci = Math.max(0, Math.min(cuts.length - 1, i)); t = 0; done = false; bakedKey = ''; Object.keys(cueSent).forEach(k => delete cueSent[k]); },
        restart() { this.jump(0); },
        get cut() { return ci; }, get t() { return t; }, set t(v) { t = v; },
        get total() { return cuts.reduce((a, c) => a + c.dur, 0); },
        get done() { return done; },
    };
}
window.makeLastrideEnding = makeLastrideEnding;
window.LASTRIDE_ENDING_CUTS = ENDINGS;
})();
