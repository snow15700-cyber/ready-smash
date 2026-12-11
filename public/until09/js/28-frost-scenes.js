/* 28-frost-scenes.js — '혹한 퇴근길'(frost) 4구간 길 옆 풍경 (1단계 시안, 12/11)
     outskirts 얼어붙은 도심 외곽: 눈 덮인 폐허 빌딩 · 부러진 송전탑 · 깜빡이는 주황 가로등 · 왼쪽 선로
     viaduct   설원 고가철교: 철 난간 · 철골 문 · 아래 협곡·빙하 · 왼쪽 나란한 고가 선로
     tunnel    산악 방설 터널: 콘크리트 아치(15m 조각) · 왼쪽 기둥 사이로 눈밭 · 고드름 · 주황 비상등
     ruins     빙결 폐허 고속도로: 무너진 고가 잔해 · 얼어붙은 큰 표지판(가까우면 투명) · 눈 덮인 폐차
   만들기: buildFrostScene(kind, world) → { root, items, fog?, bg?, banks(0~1), ground, snow, update(dz, t) }
   모두 SPAN(520m)마다 되돌아가며 흐름. 길게 뻗은 것은 8m 이하로 나눔(굽은 길). 빛은 PointLight 없이 빛나는 색 + 빛 번짐.
   docs/dev/commute/frost.md 4장 */
(function () {
const { ROAD_W, SPAN, Z_NEAR, seeded, canvasTex, glowTex } = NEON_KIT;
const HALF = ROAD_W / 2;
const WARM = '#ff6b2b', RED = '#ff2a2a';
const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
const lambert = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));
const additive = (c, opacity, map, fog = true) => new THREE.MeshBasicMaterial({ color: c, map: map || null, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog });
const glowT = glowTex();
const spriteMat = (c, op = 1) => new THREE.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
const box = (w, h, d, m, segZ = 1) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 1, 1, segZ), m);

function scroller() {
    const list = [];
    return { list, add(o) { list.push(o); return o; },
        tick(dz) { list.forEach(o => { let z = o.position.z + dz; if (z > Z_NEAR + 30) z -= SPAN; o.position.z = z; }); } };
}
// 가로등: 기둥 + 팔 + 주황 등 + 빛 번짐 + 바닥 빛 웅덩이
function streetLamp(sd, poleMat, headMat, sprMat, poolMat, broken) {
    const g = new THREE.Group(), x = sd * (HALF + 2.2);
    const pole = box(0.32, 8, 0.32, poleMat); pole.position.set(x, 4, 0); g.add(pole);
    const arm = box(2.6, 0.22, 0.28, poleMat); arm.position.set(x - sd * 1.2, 7.9, 0); g.add(arm);
    const head = box(1.0, 0.3, 0.5, headMat); head.position.set(x - sd * 2.3, 7.7, 0); g.add(head);
    const s = new THREE.Sprite(sprMat); s.scale.set(5.5, 5.5, 1); s.position.set(x - sd * 2.3, 7.4, 0); g.add(s);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(4.2, 14), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(x - sd * 3, 0.04, 0); g.add(pool);
    const cap = box(1.1, 0.18, 0.6, lambert(0xe8eef4)); cap.position.set(x - sd * 2.3, 7.95, 0); g.add(cap);   // 등 위 눈
    if (broken) { g.children.forEach(c => { if (c !== pole) c.visible = false; }); pole.rotation.z = sd * 0.35; pole.position.y = 3.4; }
    return g;
}
// 콘크리트 폐허 빌딩 앞면 그림: 어두운 창 격자 + 몇 칸만 따뜻한 불빛 + 깨진 창 + 눈 줄
function ruinTex(seed, wall) {
    const r = seeded(seed);
    return canvasTex(256, 512, (g, w, h) => {
        g.fillStyle = wall; g.fillRect(0, 0, w, h);
        for (let y = 18; y < h - 10; y += 30) {
            g.fillStyle = 'rgba(235,242,250,0.55)'; g.fillRect(0, y + 20, w, 3);   // 층마다 쌓인 눈
            for (let x = 12; x < w - 22; x += 30) {
                const k = r();
                g.fillStyle = k < 0.015 ? '#ffb070' : k < 0.03 ? '#ff7a3a' : k < 0.75 ? 'rgba(10,16,26,0.85)' : 'rgba(40,52,68,0.9)';
                g.fillRect(x, y, 18, 16);
                if (k < 0.03) { g.fillStyle = 'rgba(255,170,90,0.25)'; g.fillRect(x - 4, y - 4, 26, 24); }
            }
        }
        for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(r() * w, r() * h, 30 + r() * 60, 6 + r() * 40); }   // 그을린 자국
    });
}

// 눈 덮인 폐차 (차 모델이 있으면 씀) — 외곽·폐허 고속도로 같이 씀
const WRECK_COLS = [0x4a5058, 0x5e4a3e, 0x3e4a56, 0x66666c];
function wreck(r, snowMat) {
    const g = new THREE.Group();
    if (typeof createCarMesh === 'function') {
        const c = createCarMesh(['sonata', 'santafe', 'pony', 'grandeur'][Math.floor(r() * 4)], WRECK_COLS[Math.floor(r() * 4)]);
        c.mesh.traverse(o => { if (o.isSprite) o.visible = false; });   // 꺼진 차: 불빛 없음
        g.add(c.mesh);
    } else { const b = box(2.2, 1.4, 4.4, lambert(WRECK_COLS[0])); b.position.y = 0.9; g.add(b); }
    const cap = box(2.4, 0.7, 3.6, snowMat); cap.position.y = 1.85; cap.rotation.x = 0.05; g.add(cap);
    const drift = box(2.8, 0.9, 1.2, snowMat); drift.position.set(0, 0.4, 2.2); drift.rotation.x = 0.4; g.add(drift);
    return g;
}
// 죽은 나무 (잎 없는 가지)
function deadTree(r, mat) {
    const g = new THREE.Group(), H = 5 + r() * 5;
    const trunk = box(0.35, H, 0.35, mat); trunk.position.y = H / 2; trunk.rotation.z = (r() - 0.5) * 0.2; g.add(trunk);
    for (let i = 0; i < 4; i++) { const L = 1.5 + r() * 2.5, b = box(0.14, L, 0.14, mat); b.position.set((r() - 0.5) * 0.6, H * (0.5 + r() * 0.45), 0); b.rotation.z = (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6); b.rotation.y = r() * 3; b.translateY(L / 2); g.add(b); }
    return g;
}
// 드럼통 모닥불 (살아남은 사람들의 흔적): 통 + 주황 빛 번짐 + 바닥 빛
const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8);
function barrelFire(spr, pool, mat) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(barrelGeo, mat); b.position.y = 0.55; g.add(b);
    const s = new THREE.Sprite(spr); s.scale.set(3.2, 3.6, 1); s.position.y = 1.5; g.add(s);
    const p = new THREE.Mesh(new THREE.CircleGeometry(3, 12), pool); p.rotation.x = -Math.PI / 2; p.position.y = 0.06; g.add(p);
    return g;
}

/* ---------- 1. 얼어붙은 도심 외곽 ---------- */
function buildOutskirts() {
    const root = new THREE.Group(), sc = scroller(), r = seeded(1201);
    const walls = ['#3a4048', '#30363e', '#444a52', '#363c44'];
    const faces = walls.map((c, i) => basic(0xffffff, { map: ruinTex(300 + i * 17, c) }));
    const sides = walls.map(c => lambert(c));
    const snowMat = lambert(0xe6edf4);
    // 폐허 빌딩 (오른쪽 = 도로 가까이, 왼쪽 = 선로 너머)
    function ruin(sd, x, z, w, d, h) {
        const g = new THREE.Group();
        const f = faces[Math.floor(r() * faces.length)], s = sides[Math.floor(r() * sides.length)];
        const mats = sd < 0 ? [f, s, snowMat, s, f, s] : [s, f, snowMat, s, f, s];
        const b = box(w, h, d, mats); b.position.set(0, h / 2, 0); g.add(b);
        const cap = box(w + 0.6, 0.5, d + 0.6, snowMat); cap.position.y = h + 0.2; g.add(cap);
        if (r() < 0.9) {   // 무너진 윗층: 기울어진 덩어리 + 철근 선
            const bh = 3 + r() * 5, top = box(w * (0.4 + r() * 0.4), bh, d * 0.8, mats);
            top.position.set((r() - 0.5) * w * 0.4, h + bh / 2 - 0.5, 0); top.rotation.z = (r() - 0.5) * 0.5; g.add(top);
            const tc = box(w * 0.4, 0.35, d * 0.7, snowMat); tc.position.set(top.position.x, h + bh, 0); tc.rotation.z = top.rotation.z; g.add(tc);
        }
        g.position.set(x, 0, z); root.add(g); sc.add(g);
    }
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; ) {
        const d = 14 + r() * 14, w = 12 + r() * 10;
        if (r() < 0.75) ruin(1, HALF + 16 + w / 2 + r() * 8, z - d / 2, w, d, 10 + r() * 26);
        if (r() < 0.7) ruin(1, HALF + 50 + r() * 30, z - d / 2 - r() * 10, 16 + r() * 12, 16, 18 + r() * 40);
        if (r() < 0.6) ruin(-1, -(HALF + 52 + r() * 30), z - d / 2, w, d, 12 + r() * 34);
        z -= d + 6 + r() * 12;
    }
    // 부러진 송전탑 (오른쪽 멀리, 130m마다) + 늘어진 전선
    const steel = lambert(0x3a4454);
    for (let z = Z_NEAR - 20, i = 0; z > Z_NEAR - SPAN; z -= 130, i++) {
        const g = new THREE.Group(), H = 34;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const leg = box(0.5, H, 0.5, steel); leg.position.set(a * 2.2, H / 2, b * 2.2); leg.rotation.z = -a * 0.08; leg.rotation.x = b * 0.08; g.add(leg); });
        for (let y = 6; y < H; y += 7) { const ring = box(4.6 - y * 0.06, 0.3, 4.6 - y * 0.06, steel); ring.position.y = y; g.add(ring); }
        [H - 6, H - 12].forEach(y => { const arm = box(16, 0.5, 0.6, steel); arm.position.y = y; g.add(arm); const sn = box(16, 0.2, 0.7, snowMat); sn.position.y = y + 0.35; g.add(sn); });
        if (i % 2 === 1) { g.rotation.z = -0.32; g.position.y = -3; }   // 기울어 쓰러져 가는 탑
        g.position.set(HALF + 42, 0, z); root.add(g); sc.add(g);
    }
    // 왼쪽 선로 (빙하 장갑열차가 달릴 곳): 자갈 둑 + 침목 + 레일 두 줄 (40m 조각)
    const ballast = lambert(0xaab6c4), railMat = lambert(0x9aa6b4);
    const sleeperT = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#8e99a8'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = '#4a4036'; g.fillRect(4, y, w - 8, 7); g.fillStyle = 'rgba(235,242,250,0.6)'; g.fillRect(4, y, w - 8, 2); } });
    sleeperT.wrapT = THREE.RepeatWrapping; sleeperT.repeat.set(1, 40 / 8);
    const sleeperMat = lambert(0xffffff, { map: sleeperT });
    const TRACK_X = -(HALF + 20);
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {
        const g = new THREE.Group();
        const bed = box(8, 1.2, 40, ballast, 5); bed.position.set(TRACK_X, 0.6, 0); g.add(bed);
        const sl = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 40, 1, 5), sleeperMat); sl.rotation.x = -Math.PI / 2; sl.position.set(TRACK_X, 1.22, 0); g.add(sl);
        [-0.9, 0.9].forEach(o => { const rl = box(0.18, 0.25, 40, railMat, 5); rl.position.set(TRACK_X + o, 1.35, 0); g.add(rl); });
        g.position.z = z - 20; root.add(g); sc.add(g);
    }
    // 버려진 차 · 죽은 나무 · 드럼통 모닥불 (갓길 눈벽 위)
    const treeMat = lambert(0x2a2620), barrelMat = lambert(0x4a3020);
    const fireSpr = spriteMat(WARM, 0.9), firePool = additive(WARM, 0.3, glowT);
    for (let z = Z_NEAR - 15, i = 0; z > Z_NEAR - SPAN; z -= 30 + r() * 30, i++) {
        const sd = r() < 0.5 ? -1 : 1;
        const g = wreck(r, snowMat); g.rotation.y = (r() - 0.5) * 1.2; g.rotation.z = sd * 0.12; g.position.set(sd * (HALF + 3 + r() * 3), 0.9, z); root.add(g); sc.add(g);
        if (i % 3 === 1) { const f = barrelFire(fireSpr, firePool, barrelMat); f.position.set(sd * (HALF + 5.5), 1.2, z - 4); root.add(f); sc.add(f); }
    }
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 12 + r() * 20) {
        const sd = r() < 0.5 ? -1 : 1, t = deadTree(r, treeMat);
        t.position.set(sd * (HALF + 9 + r() * 6), 0.5, z); root.add(t); sc.add(t);
    }
    // 깜빡이는 주황 가로등 (35m마다 양쪽 번갈아, 몇 개는 꺼지거나 부러짐)
    const poleMat = lambert(0x2e3644);
    const flick = [0, 1, 2].map(() => ({ spr: spriteMat(WARM, 0.95), head: basic(0xffa060), pool: additive(WARM, 0.32, glowT) }));
    for (let i = 0, z = Z_NEAR; z > Z_NEAR - SPAN; i++, z -= 35) {
        const sd = i % 2 ? 1 : -1, f = flick[i % 3];
        const g = streetLamp(sd, poleMat, f.head, f.spr, f.pool, i % 3 === 2);
        g.position.z = z; root.add(g); sc.add(g);
    }
    const headBase = new THREE.Color(0xffa060);
    return {
        root, items: sc.list, banks: 1, ground: true, snow: true, track: TRACK_X,
        update(dz, t) {
            sc.tick(dz);
            fireSpr.opacity = 0.75 + 0.2 * Math.sin(t * 17) * Math.sin(t * 7.3); fireSpr.color.setRGB(1, 0.42 + 0.08 * Math.sin(t * 11), 0.17);
            flick.forEach((f, k) => {   // 한 묶음은 계속 깜빡, 나머지는 가끔 지직
                const on = k === 0 ? (Math.sin(t * 23) > -0.2 || Math.sin(t * 3.1) > 0.4 ? 1 : 0.15) : (Math.sin(t * (1.7 + k) + k * 2) > -0.93 ? 1 : 0.2);
                f.spr.opacity = 0.95 * on; f.pool.opacity = 0.32 * on; f.head.color.copy(headBase).multiplyScalar(0.3 + 0.7 * on);
            });
        },
    };
}

/* ---------- 2. 설원 고가철교 ---------- */
function buildViaduct() {
    const root = new THREE.Group(), sc = scroller(), r = seeded(2202), DEPTH = -70;
    const steel = lambert(0x3c4a5c), steelDark = lambert(0x2a3442), snowMat = lambert(0xe8eef5), concrete = lambert(0x6a7484);
    // 다리 밑 철골 (가만히, 길게)
    const girder = box(ROAD_W + 3, 4, 900, steelDark, 150); girder.position.set(0, -3.2, -300); root.add(girder);
    // 협곡 바닥: 눈 + 얼어붙은 빙하 강 (40m 조각)
    const iceT = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#bcd8ea'; g.fillRect(0, 0, w, h);
        const q = seeded(77);
        for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${q() < 0.5 ? '255,255,255' : '120,170,205'},${0.3 + q() * 0.4})`; g.lineWidth = 1 + q() * 2; g.beginPath(); let x = q() * w, y = q() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (q() - 0.5) * 60; y += (q() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
    });
    iceT.wrapS = iceT.wrapT = THREE.RepeatWrapping; iceT.repeat.set(4, 1);
    const iceMat = lambert(0xffffff, { map: iceT }), canyonSnow = lambert(0xd8e2ee, { flatShading: true });
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {
        const g = new THREE.Group();
        const ice = new THREE.Mesh(new THREE.PlaneGeometry(120, 40, 2, 5), iceMat); ice.rotation.x = -Math.PI / 2; ice.position.set(10, DEPTH, 0); g.add(ice);
        [-1, 1].forEach(sd => {   // 비탈 (협곡 벽): 바깥으로 올라가는 눈 비탈
            const geo = new THREE.PlaneGeometry(200, 40, 6, 5); geo.rotateX(-Math.PI / 2);
            const pos = geo.attributes.position;
            for (let i = 0; i < pos.count; i++) { const lx = pos.getX(i) + 100; pos.setY(i, Math.pow(lx / 200, 1.4) * 95 + Math.sin((z + pos.getZ(i)) * 0.05 + lx) * 2.5); pos.setX(i, sd * (70 + lx)); }
            geo.computeVertexNormals();
            const m = new THREE.Mesh(geo, canyonSnow); m.position.y = DEPTH; g.add(m);
        });
        g.position.z = z - 20; root.add(g); sc.add(g);
    }
    // 난간 (그림 한 장 = 기둥 + 가로대, 40m 조각 양쪽) + 위에 쌓인 눈
    const railT = canvasTex(512, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#4a5a6e'; for (let x = 0; x < w; x += 51) g.fillRect(x, 6, 6, h - 6); g.fillRect(0, 6, w, 6); g.fillRect(0, 30, w, 4); g.fillStyle = '#e8eef5'; g.fillRect(0, 2, w, 5); });
    railT.wrapS = THREE.RepeatWrapping; railT.repeat.set(4, 1);
    const railMat = basic(0xffffff, { map: railT, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) [-1, 1].forEach(sd => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.6, 5, 1), railMat); m.rotation.y = Math.PI / 2; m.position.set(sd * (HALF + 0.9), 0.8, z - 20); root.add(m); sc.add(m);
    });
    // 철골 문 (40m마다): 양쪽 기둥 + 윗보 + 대각 보강 + 보 위 눈 + 주황 경고등
    const warnMat = spriteMat(WARM, 0.8), warnHead = basic(WARM);
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {
        const g = new THREE.Group(), H = 11;
        [-1, 1].forEach(sd => {
            const c = box(0.8, H, 0.8, steel); c.position.set(sd * (HALF + 1.6), H / 2, 0); g.add(c);
            const br = box(0.35, 6.5, 0.35, steel); br.position.set(sd * (HALF - 1.2), H - 2.4, 0); br.rotation.z = sd * 0.85; g.add(br);
            const lamp = box(0.5, 0.5, 0.5, warnHead); lamp.position.set(sd * (HALF + 1.6), H + 0.6, 0); g.add(lamp);
            const s = new THREE.Sprite(warnMat); s.scale.set(3, 3, 1); s.position.copy(lamp.position); g.add(s);
        });
        const beam = box(ROAD_W + 4, 0.9, 0.9, steel); beam.position.y = H; g.add(beam);
        const sn = box(ROAD_W + 4, 0.3, 1.1, snowMat); sn.position.y = H + 0.55; g.add(sn);
        g.position.z = z; root.add(g); sc.add(g);
    }
    // 왼쪽 나란한 고가 선로 (상판 + 높은 교각 + 레일)
    const TRACK_X = -(HALF + 16);
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= 40) {
        const g = new THREE.Group();
        const deck = box(7, 1.6, 40, concrete, 5); deck.position.set(TRACK_X, 0.2, 0); g.add(deck);
        const sn = box(7.2, 0.25, 40, snowMat, 5); sn.position.set(TRACK_X, 1.1, 0); g.add(sn);
        [-0.9, 0.9].forEach(o => { const rl = box(0.18, 0.25, 40, steel, 5); rl.position.set(TRACK_X + o, 1.35, 0); g.add(rl); });
        const pier = box(4, -DEPTH, 3, concrete); pier.position.set(TRACK_X, DEPTH / 2 - 0.6, -20); g.add(pier);
        const pier2 = box(5, -DEPTH, 3, concrete); pier2.position.set(0, DEPTH / 2 - 5, -20); g.add(pier2);   // 도로 다리 교각
        g.position.z = z - 20; root.add(g); sc.add(g);
    }
    return {
        root, items: sc.list, banks: 0.3, ground: false, snow: true, track: TRACK_X, fog: { near: 60, far: 380 },
        update(dz, t) { sc.tick(dz); warnMat.opacity = Math.sin(t * 4) > 0 ? 0.85 : 0.15; warnHead.color.set(Math.sin(t * 4) > 0 ? WARM : '#5a2a14'); },
    };
}

/* ---------- 3. 산악 방설 터널 ---------- */
function buildTunnel() {
    const root = new THREE.Group(), sc = scroller(), SEG = 15, H = 10;
    const concT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#5a6272'; g.fillRect(0, 0, w, h); const q = seeded(9); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(0,0,0,${q() * 0.12})`; g.fillRect(q() * w, q() * h, 3 + q() * 8, 3 + q() * 8); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 3, w, 3); });
    const conc = lambert(0xffffff, { map: concT }), concDark = lambert(0x3e4554), icicleMat = lambert(0xcfe6f6, { transparent: true, opacity: 0.85 });
    const lampHead = basic(WARM), lampSpr = spriteMat(WARM, 0.9), stripMat = basic(0x8a5a3a);
    const icicleGeo = new THREE.ConeGeometry(0.16, 1, 5); icicleGeo.rotateX(Math.PI); icicleGeo.translate(0, -0.5, 0);
    const seg = (w, h) => new THREE.BoxGeometry(w, h, SEG, 1, 1, 2);
    const r = seeded(3303);
    for (let z = Z_NEAR; z > Z_NEAR - SPAN; z -= SEG) {
        const g = new THREE.Group();
        const wallR = new THREE.Mesh(seg(1.2, H), conc); wallR.position.set(HALF + 2.6, H / 2, -SEG / 2); g.add(wallR);
        const roof = new THREE.Mesh(seg(ROAD_W + 8, 1.2), concDark); roof.position.set(0, H + 0.6, -SEG / 2); g.add(roof);
        const roofSnow = new THREE.Mesh(seg(ROAD_W + 9, 0.8), lambert(0xe8eef5)); roofSnow.position.set(0, H + 1.6, -SEG / 2); g.add(roofSnow);
        [-1, 1].forEach(sd => { const hn = new THREE.Mesh(seg(3.2, 1), concDark); hn.position.set(sd * (HALF + 1.2), H - 0.9, -SEG / 2); hn.rotation.z = sd * 0.6; g.add(hn); });
        // 왼쪽: 5m마다 기둥 (사이로 눈밭이 보임) + 아래 낮은 벽
        for (let k = 0; k < 3; k++) { const c = box(1.0, H, 1.4, conc); c.position.set(-(HALF + 2.6), H / 2, -k * 5); g.add(c); }
        const low = new THREE.Mesh(seg(1.0, 1.4), conc); low.position.set(-(HALF + 2.6), 0.7, -SEG / 2); g.add(low);
        // 고드름 (왼쪽 지붕 끝)
        for (let k = 0; k < 5; k++) { const ic = new THREE.Mesh(icicleGeo, icicleMat); ic.scale.y = 0.6 + r() * 1.6; ic.position.set(-(HALF + 3.1), H, -1 - r() * (SEG - 2)); g.add(ic); }
        // 오른쪽 벽 주황 비상등 + 천장 줄
        const lamp = box(0.3, 0.5, 1.0, lampHead); lamp.position.set(HALF + 1.95, 3.2, -SEG / 2); g.add(lamp);
        const s = new THREE.Sprite(lampSpr); s.scale.set(3.2, 3.2, 1); s.position.set(HALF + 1.7, 3.2, -SEG / 2); g.add(s);
        const strip = new THREE.Mesh(seg(0.4, 0.15), stripMat); strip.position.set(HALF - 2, H - 0.1, -SEG / 2); g.add(strip);
        g.position.z = z; root.add(g); sc.add(g);
    }
    return {
        root, items: sc.list, banks: 0, ground: true, snow: false, fog: { color: '#0e1622', near: 20, far: 200 }, bg: '#0e1622', dark: true,
        update(dz, t) { sc.tick(dz); lampSpr.opacity = 0.75 + 0.15 * Math.sin(t * 2); },
    };
}

/* ---------- 4. 빙결 폐허 고속도로 ---------- */
function buildRuins() {
    const root = new THREE.Group(), sc = scroller(), r = seeded(4404);
    const conc = lambert(0x6a7282), concDark = lambert(0x4a5260), snowMat = lambert(0xe6edf4, { flatShading: true }), rebar = new THREE.LineBasicMaterial({ color: 0x6a4a3a });
    // 무너진 고가 잔해 (오른쪽·왼쪽 번갈아, 길 밖에서 기울어진 상판)
    for (let z = Z_NEAR - 30, i = 0; z > Z_NEAR - SPAN; z -= 110, i++) {
        const g = new THREE.Group(), sd = i % 2 ? 1 : -1, x = sd * (HALF + 22);
        [-10, 10].forEach(o => { const p = box(3, 14, 3, conc); p.position.set(x + o, 7, 0); g.add(p); });
        const deck = box(30, 1.6, 12, concDark); deck.position.set(x, 14, 0); g.add(deck);
        const dsn = box(30, 0.4, 12, snowMat); dsn.position.set(x, 15, 0); g.add(dsn);
        const fall = box(16, 1.6, 12, concDark); fall.position.set(x - sd * 20, 7, 0); fall.rotation.z = sd * 0.75; g.add(fall);   // 도로 쪽으로 무너져 내린 판
        const fsn = box(16, 0.4, 12, snowMat); fsn.position.set(x - sd * 20 - sd * 0.3, 7.9, 0); fsn.rotation.z = sd * 0.75; g.add(fsn);
        const pts = []; for (let k = 0; k < 8; k++) { const zz = -5 + k * 1.4; pts.push(new THREE.Vector3(x - sd * 15, 14, zz), new THREE.Vector3(x - sd * (16.5 + r() * 1.5), 14 + (r() - 0.5) * 2, zz + (r() - 0.5))); }
        g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), rebar));
        g.position.z = z; root.add(g); sc.add(g);
    }
    // 얼어붙은 큰 표지판 (도로 위, 260m마다): 가까우면(-40 → -14) 35%로 투명 · 내 차 뒤로 가면 숨김
    const signs = [];
    const signT = canvasTex(512, 160, (g, w, h) => {
        g.fillStyle = '#1f6a4a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8f0ec'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#f2f6f4'; g.font = '900 54px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('우리집 ↑ 3 km', w / 2, h * 0.38); g.font = '700 32px "Noto Sans KR", sans-serif'; g.fillText('퇴근 18:00', w / 2, h * 0.74);
        g.fillStyle = 'rgba(225,238,248,0.85)'; g.fillRect(8, 8, w - 16, 16);   // 위에 얼어붙은 눈
        const q = seeded(5); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(220,236,248,${0.2 + q() * 0.4})`; g.beginPath(); g.arc(q() * w, q() * h, 4 + q() * 14, 0, 7); g.fill(); }
    });
    for (let z = Z_NEAR - 80, i = 0; z > Z_NEAR - SPAN; z -= 260, i++) {
        const g = new THREE.Group(), mats = [];
        const add = (m) => { const mm = m.clone(); mm.transparent = true; mats.push(mm); return mm; };
        const steel = add(lambert(0x56606e)), board = add(basic(0xffffff, { map: signT })), snowM = add(snowMat), ice = add(lambert(0xcfe6f6, { opacity: 0.85 }));
        // 내 차 카메라(높이 8)보다 위로 지나가게 판 아래 끝 = 10.5
        [-1, 1].forEach(sd => { const p = box(0.7, 14.6, 0.7, steel); p.position.set(sd * (HALF + 1.8), 7.3, 0); g.add(p); });
        const beam = box(ROAD_W + 4, 0.6, 0.6, steel); beam.position.y = 14.3; g.add(beam);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(13, 4), board); b.position.set(-3, 12.5, 0.35); g.add(b);
        const sn = box(13.4, 0.5, 1, snowM); sn.position.set(-3, 14.7, 0.3); g.add(sn);
        const icg = new THREE.ConeGeometry(0.15, 1, 5); icg.rotateX(Math.PI); icg.translate(0, -0.5, 0);
        for (let k = 0; k < 10; k++) { const ic = new THREE.Mesh(icg, ice); ic.scale.y = 0.5 + r() * 1.3; ic.position.set(-9 + k * 1.3, 10.5, 0.4); g.add(ic); }
        g.position.z = z; root.add(g); sc.add(g); signs.push({ g, mats });
    }
    // 눈 덮인 폐차 (갓길 눈벽 위, 차 모델이 있으면 씀)
    // 눈에 반쯤 묻힌 공룡 뼈 (노래가 '멸종된 공룡의 시점'으로 쓰였다는 데서) — 오른쪽 멀리, 한 바퀴에 하나
    {
        const bone = lambert(0xcfc6b4), g = new THREE.Group(), N = 16;
        for (let i = 0; i < N; i++) {
            const t = i / (N - 1), x = -16 + t * 34, y = 3 + Math.sin(t * Math.PI) * 5 - (t > 0.8 ? (t - 0.8) * 10 : 0);
            const v = box(1.1, 1.0, 1.1, bone); v.position.set(x, y, 0); g.add(v);
            if (t > 0.25 && t < 0.7) [-1, 1].forEach(sd => { const rib = box(0.25, 5.5 - Math.abs(t - 0.47) * 8, 0.25, bone); rib.position.set(x, y - 2, sd * 1.2); rib.rotation.x = sd * 0.5; g.add(rib); });
        }
        const skull = box(4.2, 2.2, 1.8, bone); skull.position.set(19.5, 3.2, 0); skull.rotation.z = -0.25; g.add(skull);
        const jaw = box(3.2, 0.6, 1.4, bone); jaw.position.set(19.2, 1.4, 0); jaw.rotation.z = -0.45; g.add(jaw);
        const drift = box(40, 1.2, 7, snowMat); drift.position.set(2, 0.2, 0); g.add(drift);
        g.rotation.y = 0.35; g.position.set(HALF + 26, 0, Z_NEAR - 200); root.add(g); sc.add(g);
    }
    const wrecks = [];
    for (let z = Z_NEAR - 10; z > Z_NEAR - SPAN; z -= 26 + r() * 30) {
        const sd = r() < 0.5 ? -1 : 1, g = wreck(r, snowMat);
        g.rotation.y = (r() - 0.5) * 0.9; g.rotation.z = sd * 0.12;
        g.position.set(sd * (HALF + 3 + r() * 3), 0.9, z); root.add(g); sc.add(g); wrecks.push(g);
    }
    // 기울어진 가로등 (몇 개만 켜짐)
    const poleMat = lambert(0x2e3644), spr = spriteMat(WARM, 0.85), head = basic(0xffa060), pool = additive(WARM, 0.28, glowT);
    for (let i = 0, z = Z_NEAR - 5; z > Z_NEAR - SPAN; i++, z -= 55) {
        const g = streetLamp(i % 2 ? 1 : -1, poleMat, head, spr, pool, i % 3 !== 0);
        g.position.z = z; root.add(g); sc.add(g);
    }
    return {
        root, items: sc.list, banks: 1, ground: true, snow: true,
        update(dz, t) {
            sc.tick(dz);
            signs.forEach(s => { const z = s.g.position.z, k = z > -40 && z < 30 ? (z < -14 ? 1 - (z + 40) / 26 * 0.65 : 0.35) : 1; s.g.visible = z < 6; s.mats.forEach(m => { m.opacity = m === s.mats[3] ? 0.85 * k : k; m.depthWrite = k > 0.99; }); });
        },
    };
}

const BUILDERS = { outskirts: buildOutskirts, viaduct: buildViaduct, tunnel: buildTunnel, ruins: buildRuins };
const FROST_SCENE_NAMES = { outskirts: '얼어붙은 도심 외곽', viaduct: '설원 고가철교', tunnel: '산악 방설 터널', ruins: '빙결 폐허 고속도로' };
function buildFrostScene(kind) { return (BUILDERS[kind] || buildOutskirts)(); }
window.buildFrostScene = buildFrostScene;
window.FROST_SCENE_NAMES = FROST_SCENE_NAMES;
})();
