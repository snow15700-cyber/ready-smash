/* 33-lastride-ending.js — '마지막 퇴근길' 엔딩 컷신 (5단계, 12/13~)
   12/13 사용자 확정: 필터 = B 붓결 유화(32번 f 2) · 움직임 = 그림 한 장 + 줌(컷마다 한 번 그려 두고 천천히 줌·흘림).
   사람은 안 나옴 — 흔적(발자국·목도리·머그컵·차·불빛)과 휴대폰 문자로만. 눈송이·문자·성에는 그림 위에 코드로.
   makeLastrideEnding(renderer, { ending: 1, onCue(kind) }) → {
     draw(x, y, w, h, dt)   기기 픽셀 칸에 지금 컷을 그림(시간도 dt만큼 감)
     jump(i) · restart() · get cut · get t · get total · get done · cuts
   }
   지금 있는 것: 엔딩 ① 꺼진 불빛(6컷). ② ③ 에필로그는 다음 순서.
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
    // 집 마당 눈 둔덕(27번 drift)이 넓게 깔려 있어 → 발자국은 아래로 광선을 쏴 눈 표면에 붙임
    world.update(0, 0); scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), solids = [];
    world.root.traverse(o => { if (o.isMesh && o.visible && !o.material.transparent) solids.push(o); });
    const groundAt = (x, z) => { ray.set(new THREE.Vector3(x, 20, z), down); const h = ray.intersectObjects(solids, false)[0]; return h ? h.point.y : 0; };
    for (let i = 0; i < 26; i++) {
        const k = i / 25, x = -1.0 + (-2.6 + 1.0) * k + (i % 2 ? 0.28 : -0.28), z = -33 - k * 12.6;
        const fill = 1 - k * 0.5;   // 차 쪽(나중 것처럼 보이는 쪽)일수록 더 덮임
        const gy = groundAt(x, z); const f = mesh(foot, fpMat, x, gy + 0.05, z, scene); f.rotation.x = -Math.PI / 2; f.rotation.z = (r() - 0.5) * 0.2; f.scale.set(0.34, 0.78, 1);
        f.material = fpMat.clone(); f.material.opacity = 0.8 * (1 - fill * 0.5);
        const rim = mesh(foot, rimMat, x, gy + 0.04, z - 0.08, scene); rim.rotation.x = -Math.PI / 2; rim.scale.set(0.45, 0.92, 1);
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
    return {
        scene, world, lights, car,
        set(state) {   // 컷마다: 창 불빛 · 문 열림 · 빛 밝기
            world.houseLight(state.light);
            doorProps.forEach(o => { o.visible = !!state.door; });
            lights.forEach(l => { if (l.userData.base != null) l.intensity = l.userData.base; });   // 27번이 맞춘 밝기로 되돌린 뒤
            world.update(0, 0);
            lights.forEach(l => { l.userData.base = l.intensity; l.intensity *= state.dim || 0.55; });   // 컷신은 주행보다 어둡게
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
};
const FADE_IN = 0.6, FADE_OUT = 0.45;

function makeLastrideEnding(renderer, opts = {}) {
    const which = opts.ending || 1, cuts = ENDINGS[which];
    const stages = { out: buildOutside(), room: buildRoom() };
    const paint = makeLastridePaint(renderer);
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 600);
    // 그림 위 눈송이(필터 밖)
    const snowScene = new THREE.Scene(), SN = 900, sPos = new Float32Array(SN * 3), sVel = new Float32Array(SN), r = rnd(11);
    const snowCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    for (let i = 0; i < SN; i++) { sPos[i * 3] = (r() - 0.5) * 40; sPos[i * 3 + 1] = (r() - 0.5) * 24; sPos[i * 3 + 2] = -4 - r() * 40; sVel[i] = 0.5 + r(); }
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const snowMat = new THREE.PointsMaterial({ map: LASTRIDE_KIT.TEX.soft, color: 0xe8f0ff, size: 0.36, transparent: true, opacity: 0.85, depthWrite: false });
    const snow = new THREE.Points(sGeo, snowMat); snow.frustumCulled = false; snowScene.add(snow);
    function tickSnow(dt, t) {
        for (let i = 0; i < SN; i++) { const j = i * 3; sPos[j] += (0.9 + Math.sin(t * 0.7 + i) * 0.4) * sVel[i] * dt; sPos[j + 1] -= 1.5 * sVel[i] * dt; if (sPos[j + 1] < -12) { sPos[j + 1] = 12; sPos[j] = (r() - 0.5) * 40; } if (sPos[j] > 20) sPos[j] -= 40; }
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
    .lre-ph .row.on .me{opacity:1;transform:none}`;
    host.appendChild(st);
    const ph = document.createElement('div'); ph.className = 'lre-ph';
    ph.innerHTML = '<div class="m him">도착하면 손부터 녹여 줄게</div><div class="row"><span class="one">1</span><div class="m me">거의 다 왔어</div></div>';
    host.appendChild(ph); host.appendChild(dark);
    const frost = makeFrost(host); frost.show(false);
    const phHim = ph.querySelector('.him'), phRow = ph.querySelector('.row');

    let ci = 0, t = 0, done = false, baked = null, bakedKey = '', phoneNdc = null;
    const v3 = new THREE.Vector3(), cueSent = {};
    function placeCam(c) { camera.position.set(...c.cam[0]); camera.lookAt(v3.set(...c.cam[1])); camera.fov = c.fov || 46; }
    function stateOf(c, tc) { return { light: c.light ? c.light(tc) : 0, door: c.door, dim: c.dim }; }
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
        const key = ci + '_' + w + 'x' + h + '_' + Math.round(s.light * 50);
        if (key !== bakedKey) {
            if (cc.stage === 'out') S.set(s);
            placeCam(cc); camera.aspect = w / h; camera.updateProjectionMatrix();
            baked = paint.bake(S.scene, camera, FILTER, w, h, baked);
            bakedKey = key;
            if (cc.phone) { stages.room.phone.getWorldPosition(v3); v3.project(camera); phoneNdc = [v3.x, v3.y]; }
        }
        const k = Math.min(1, tc / cc.dur), e = k * k * (3 - 2 * k);
        const zoom = cc.zoom[0] + (cc.zoom[1] - cc.zoom[0]) * e, ox = cc.drift[0] * e, oy = cc.drift[1] * e;
        paint.show(baked, x, y, w, h, zoom, ox, oy);
        // 눈송이(바깥 컷만)
        if (cc.snow) {
            tickSnow(dt, performance.now() / 1000); snowMat.opacity = 0.85 * Math.min(1, cc.snow);
            snowCam.aspect = w / h; snowCam.updateProjectionMatrix();
            renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
            renderer.render(snowScene, snowCam); renderer.setScissorTest(false);
        }
        // 어둡게 넘어가기 (첫 컷은 천천히 밝아짐 · 마지막 컷은 끝까지 어두워짐)
        const fin = ci === 0 ? 1.2 : FADE_IN;
        let d = Math.max(0, 1 - tc / fin);
        if (ci < cuts.length - 1) d = Math.max(d, 1 - (cc.dur - tc) / FADE_OUT);
        else d = Math.max(d, Math.min(1, (tc - (cc.dur - 1.6)) / 1.4));
        dark.style.opacity = d.toFixed(3);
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
    }
    return {
        draw, cuts,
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
