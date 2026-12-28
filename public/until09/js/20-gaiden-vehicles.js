/* 20-gaiden-vehicles.js — '네온 출근길'(옛 가제 출근길 외전) 버스·오토바이 모델 (3단계 시안)
   참고 그림(사용자 12/6): docs/dev/commute/img/gaiden-ref-bus.webp · gaiden-ref-bike.webp
   07-car-models.js와 같은 방식(상자 위주 낮은 폴리곤 · 앞 = -z, 뒤 = +z · CARMAT 재질 · glowSprite 빛 번짐).
   만들기: buildGaidenVehicle('bus' | 'bike', { colors: 'neon' | 'warm' }) → { mesh, width, length, height, setBlink(-1|0|1, 켜짐), tick(dt) }
   docs/dev/commute/gaiden.md 3-3장 */
(function () {
const C = { navy: 0x1c1f4a, navy2: 0x262a5e, pink: 0xff3fb4, purple: 0x8a3fd0, violet: 0x6a3cc0, cyan: 0x3ff0ff, green: 0x4dff9a };
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.45, metalness: 0.2, flatShading: true }, o));
const M = {
    navy: std(C.navy), navy2: std(C.navy2), pink: std(C.pink), purple: std(C.purple), violet: std(C.violet),
    glassD: std(0x14163a, { roughness: 0.15, metalness: 0.6 }),
    cyan: new THREE.MeshBasicMaterial({ color: C.cyan }), green: new THREE.MeshBasicMaterial({ color: C.green }),
    tire: std(0x15151c, { roughness: 0.9 }),   // 바퀴 고무 (모든 차 같이 씀)
    blinkOff: new THREE.MeshBasicMaterial({ color: 0x7a4a18 }), blinkOn: new THREE.MeshBasicMaterial({ color: 0xffa020 }),
};
// 몸통 색 안: 'neon' = 참고 그림 그대로(남색·분홍·보라) / 'warm' = 노랑·주황 (보라 도로와 반대 색 → 잘 보임, 시안 A)
const BODY = {
    neon: { navy: C.navy, navy2: C.navy2, pink: C.pink, purple: C.purple, violet: C.violet },
    warm: { navy: 0xffb41e, navy2: 0xff8c1a, pink: 0xff5a2a, purple: 0xfff2d8, violet: 0x5a3a2a },
};
const bodyCache = {};
function matsFor(key) {
    if (bodyCache[key]) return bodyCache[key];
    const b = BODY[key] || BODY.neon;
    return (bodyCache[key] = Object.assign({}, M, { navy: std(b.navy), navy2: std(b.navy2), pink: std(b.pink), purple: std(b.purple), violet: std(b.violet) }));
}

function textTex(txt, color, w = 512, h = 112) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#0c0a24'; g.fillRect(0, 0, w, h);
    g.font = `900 ${h * 0.62}px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 18;
    g.fillText(txt, w / 2, h / 2 + 3); g.fillText(txt, w / 2, h / 2 + 3);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
let routeMat = null;

function kit(root) {
    const box = (w, h, d, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
    // 낮은 폴리곤 바퀴(8각) + 초록 네온 테
    const wheel = (r, wdt, x, z, parent = root) => {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, wdt, 9), M.tire); t.rotation.z = Math.PI / 2; t.position.set(x, r, z); parent.add(t);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, wdt + 0.04, 8), M.violet); hub.rotation.z = Math.PI / 2; hub.position.set(x, r, z); parent.add(hub);
        [-1, 1].forEach(sd => { const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, r * 0.07, 4, 16), M.green); ring.rotation.y = Math.PI / 2; ring.position.set(x + sd * (wdt / 2 + 0.01), r, z); parent.add(ring); });
        return t;
    };
    // 가는 네온 줄 (start → end, 두께 t)
    const line = (mat, x, y, z, w, h, d, parent = root) => box(w, h, d, mat, x, y, z, parent);
    return { box, wheel, line };
}
function addGlows(root, list) {   // 라이트에 빛 번짐 (07-car-models.js 끝부분과 같은 방식)
    list.forEach(([o, col, sz]) => {
        const sp = glowSprite(col, sz); sp.position.copy(o.position); sp.position.z += o.position.z > 0 ? 0.15 : -0.15; o.parent.add(sp);
    });
}
function blinkers(root, box, pairs) {
    const L = [], R = [];
    pairs.forEach(([w, h, d, x, y, z, parent]) => {
        const m = box(w, h, d, M.blinkOff, x, y, z, parent || root); m.userData.keep = true; m.userData.blink = x < 0 ? -1 : 1;
        const sp = glowSprite(0xffa020, 2.2); sp.position.set(x, y, z + (z > 0 ? 0.2 : -0.2)); sp.visible = false; sp.userData.blink = x < 0 ? -1 : 1; (parent || root).add(sp);
        (x < 0 ? L : R).push([m, sp]);
    });
    return (dir, on) => [[L, -1], [R, 1]].forEach(([arr, d]) => arr.forEach(([m, sp]) => { const lit = on && dir === d; m.material = lit ? M.blinkOn : M.blinkOff; sp.visible = lit; }));
}

/* ---------- 🚌 버스 (참고 그림): 남색 몸통 + 분홍 앞머리 + 보라 창틀 + 하늘색 네온 2줄 + 초록 아래 줄·초록 바퀴 테 ----------
   모델은 길이 11.5 · 폭 2.6 · 높이 3.3m로 만들고 끝에서 키움(→ 14.4 · 3.25 · 4.3m, 승용차 약 3배). 뒤(내가 보는 쪽): 하늘색 테 뒷창 + 노선판 '09 출근' + 빨간 세로 후미등 */
function buildBus(opts = {}) {
    const M = matsFor(opts.colors);
    const root = new THREE.Group(); const { box, wheel, line } = kit(root);
    const W = 2.6, L = 11.5, H = 3.3, base = 0.5, front = -L / 2, back = L / 2, cab = 2.3;   // cab = 분홍 앞머리 길이
    // 몸통: 아래(남색) · 창 띠 · 지붕
    box(W, 1.25, L - 0.2, M.navy, 0, base + 0.62, 0.1);                          // 아래 몸통
    box(W - 0.04, 1.05, L - cab - 0.2, M.purple, 0, base + 1.78, cab / 2 + 0.1);   // 창 띠 (보라 = 창틀)
    for (let i = 0; i < 5; i++) {                                                // 창 5칸 (남색 유리)
        const z = front + cab + 0.9 + i * 1.68;
        [-1, 1].forEach(sd => box(0.04, 0.82, 1.38, M.glassD, sd * (W / 2), base + 1.8, z));
    }
    box(W, 0.55, L - cab - 0.2, M.navy2, 0, base + 2.58, cab / 2 + 0.1);          // 창 위 띠
    box(W - 0.3, 0.12, L - cab - 0.6, M.navy, 0, H + 0.04, cab / 2 + 0.1);        // 지붕
    box(1.3, 0.22, 2.0, M.violet, 0, H + 0.2, -0.6); box(1.5, 0.18, 2.4, M.navy2, 0, H + 0.18, 2.6);   // 지붕 위 판 2개
    // 분홍 앞머리 (참고 그림처럼 앞 2.3m)
    box(W, H - base - 0.05, cab, M.pink, 0, base + (H - base) / 2, front + cab / 2);
    box(W * 0.84, 1.25, 0.06, M.glassD, 0, base + 1.75, front - 0.02);            // 앞 유리
    [[0, 1.12], [0, 2.4]].forEach(([x, y]) => line(M.cyan, x, base + y, front - 0.05, W * 0.86, 0.07, 0.04));   // 앞 유리 네온 테(위·아래)
    [-1, 1].forEach(sd => line(M.cyan, sd * W * 0.42, base + 1.76, front - 0.05, 0.07, 1.3, 0.04));
    const dest = line(M.cyan, 0, base + 2.62, front - 0.05, 1.3, 0.24, 0.04);      // 앞 행선판(하늘색)
    box(W * 0.5, 0.55, 0.08, M.navy, 0, base + 0.55, front - 0.05);                 // 그릴
    for (let i = 0; i < 4; i++) box(W * 0.46, 0.04, 0.1, M.violet, 0, base + 0.36 + i * 0.13, front - 0.06);
    const heads = [-1, 1].map(sd => box(0.42, 0.18, 0.06, M.green, sd * (W / 2 - 0.35), base + 0.55, front - 0.05));
    box(W + 0.1, 0.32, 0.3, M.navy, 0, base - 0.05, front - 0.12);                  // 앞 범퍼
    [-1, 1].forEach(sd => { box(0.08, 0.5, 0.08, M.navy, sd * (W / 2 + 0.25), base + 2.1, front + 0.2); box(0.12, 0.45, 0.22, M.violet, sd * (W / 2 + 0.3), base + 1.7, front + 0.2); });   // 사이드미러
    // 옆: 하늘색 네온 2줄(창 위·창 아래) + 초록 아래 줄 + 옆 통풍구
    [-1, 1].forEach(sd => {
        const x = sd * (W / 2 + 0.02);
        line(M.cyan, x, base + 2.33, cab / 2 + 0.1, 0.05, 0.07, L - cab - 0.3);
        line(M.cyan, x, base + 1.3, 0.1, 0.05, 0.07, L - 0.4);
        line(M.green, x, base + 0.08, 0.3, 0.05, 0.06, L - 1.2);
        box(0.06, 0.45, 1.0, M.violet, x, base + 0.75, back - 1.3);
        [-3.4, 3.4].forEach(z => box(0.12, 0.2, 2.0, M.violet, sd * (W / 2 + 0.06), 1.32, z));   // 바퀴 위 펜더
    });
    // 뒤 (내 차에서 보이는 면)
    box(W, H - base, 0.1, M.navy2, 0, base + (H - base) / 2, back);
    box(W * 0.78, 0.95, 0.04, M.glassD, 0, base + 1.85, back + 0.06);
    [[1.35], [2.36]].forEach(([y]) => line(M.cyan, 0, base + y, back + 0.08, W * 0.82, 0.07, 0.04));
    [-1, 1].forEach(sd => line(M.cyan, sd * W * 0.41, base + 1.85, back + 0.08, 0.07, 1.05, 0.04));
    if (!routeMat) routeMat = new THREE.MeshBasicMaterial({ map: textTex('09 출근', '#3ff0ff') });
    const rs = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.33), routeMat); rs.position.set(0, base + 2.6, back + 0.07); root.add(rs);
    const tails = [-1, 1].map(sd => box(0.2, 0.85, 0.06, CARMAT.tail, sd * (W / 2 - 0.18), base + 0.75, back + 0.06));
    box(0.8, 0.24, 0.04, CARMAT.plate, 0, base + 0.4, back + 0.07);
    box(W + 0.06, 0.3, 0.25, M.navy, 0, base - 0.05, back + 0.08);
    line(M.green, 0, base + 0.12, back + 0.22, W * 0.9, 0.06, 0.04);
    [-3.4, 3.4].forEach(z => [-1, 1].forEach(sd => wheel(0.58, 0.42, sd * (W / 2 - 0.12), z)));
    const setBlink = blinkers(root, box, [[0.18, 0.18, 0.06, -(W / 2 - 0.18), base + 1.38, back + 0.06], [0.18, 0.18, 0.06, W / 2 - 0.18, base + 1.38, back + 0.06]]);
    addGlows(root, [...heads.map(o => [o, C.green, 1.6]), ...tails.map(o => [o, 0xff2a2a, 1.8]), [dest, C.cyan, 1.8]]);
    // 사용자 12/6 '버스는 좀 더 커도 될듯' → 폭·길이 1.25배, 높이 1.3배 (폭 3.25 · 길이 14.4 · 높이 4.3m — 점프 높이 4m보다 높음)
    root.scale.set(1.25, 1.3, 1.25); root.userData.gaidenOwn = true;
    return { mesh: root, width: W * 1.25, length: L * 1.25, height: H * 1.3, setBlink, tick() {} };
}

/* ---------- 🏍️ 오토바이 (참고 그림): 분홍·보라 카울 + 남색 앞유리·안장 + 하늘색 전조등·옆 네온 + 초록 바퀴 테 ----------
   길이 2.3m · 폭 0.8m. 타는 사람 없음(사용자 12/6) */
function buildBike(opts = {}) {
    const M = matsFor(opts.colors);
    const root = new THREE.Group(); const { box, wheel, line } = kit(root);
    const r = 0.42, zf = -0.85, zb = 0.85;
    wheel(r, 0.3, 0, zf); wheel(r, 0.34, 0, zb);
    [-1, 1].forEach(sd => { const fork = box(0.07, 0.75, 0.07, M.violet, sd * 0.16, 0.75, zf + 0.12); fork.rotation.x = 0.35; });   // 앞 포크
    const arm = box(0.12, 0.12, 0.9, M.violet, 0.2, 0.5, zb - 0.45); arm.rotation.x = -0.2;   // 뒤 스윙암
    box(0.42, 0.42, 0.55, M.navy2, 0, 0.62, 0);                                     // 엔진
    line(M.green, 0.22, 0.64, 0.0, 0.03, 0.05, 0.5);
    const tank = box(0.5, 0.36, 0.7, M.pink, 0, 1.05, -0.25); tank.rotation.x = 0.12;   // 연료통
    const side = box(0.56, 0.45, 0.75, M.purple, 0, 0.82, -0.45); side.rotation.x = 0.25;   // 옆 카울
    [-1, 1].forEach(sd => { const l = line(M.cyan, sd * 0.29, 0.86, -0.45, 0.03, 0.05, 0.62); l.rotation.x = 0.25; const l2 = line(M.cyan, sd * 0.29, 1.0, 0.25, 0.03, 0.05, 0.5); l2.rotation.x = -0.15; });
    const nose = box(0.52, 0.42, 0.42, M.pink, 0, 1.12, -0.82); nose.rotation.x = 0.35;   // 앞 카울
    const shield = box(0.44, 0.34, 0.08, M.glassD, 0, 1.4, -0.86); shield.rotation.x = -0.6;   // 앞유리(남색)
    const heads = [-0.11, 0.11].map(x => box(0.16, 0.1, 0.06, M.cyan, x, 1.06, -1.05));
    box(0.7, 0.05, 0.05, M.navy, 0, 1.3, -0.6);                                     // 핸들
    box(0.4, 0.12, 0.6, M.navy, 0, 1.12, 0.35);                                     // 안장(남색)
    const tail = box(0.34, 0.2, 0.45, M.purple, 0, 1.2, 0.8); tail.rotation.x = -0.25;   // 꼬리(보라)
    const tl = box(0.26, 0.07, 0.05, CARMAT.tail, 0, 1.17, 1.04);
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 8), M.navy2); ex.rotation.x = Math.PI / 2 - 0.2; ex.position.set(0.24, 0.55, 0.65); root.add(ex);   // 머플러
    const setBlink = blinkers(root, box, [[0.1, 0.1, 0.08, -0.24, 1.1, 1.02], [0.1, 0.1, 0.08, 0.24, 1.1, 1.02], [0.1, 0.1, 0.08, -0.3, 1.1, -0.95], [0.1, 0.1, 0.08, 0.3, 1.1, -0.95]]);
    addGlows(root, [...heads.map(o => [o, C.cyan, 1.2]), [tl, 0xff2a2a, 1.3]]);
    root.userData.gaidenOwn = true;
    return { mesh: root, width: 0.8, length: 2.3, height: 2.0, setBlink, tick() {} };
}

/* 잘 보이게 하기 (시안 B): 밝은 테두리(뒤집은 껍데기 — 각 조각을 살짝 키워 뒷면만 그림) + 바닥 주황 빛 */
const outlineMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0, side: THREE.BackSide });
let floorTex = null, floorMat = null;
function ensureFloorTex() {   // 바닥 빛 동그라미 (가운데 밝고 가장자리로 흐려짐)
    if (!floorTex) {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128); floorTex = new THREE.CanvasTexture(c);
    }
    return floorTex;
}
function highlightVehicle(v, { outline = true, floor = true } = {}) {
    if (outline) {
        const list = []; v.mesh.traverse(o => { if (o.isMesh && o.geometry.type === 'BoxGeometry' && !o.userData.hull && Math.min(o.geometry.parameters.width, o.geometry.parameters.height, o.geometry.parameters.depth) > 0.15) list.push(o); });   // 가는 네온 줄은 빼고 큰 조각만
        list.forEach(o => {
            const p = o.geometry.parameters, k = 0.09;
            const h = new THREE.Mesh(o.geometry, outlineMat); h.userData.hull = true;
            h.scale.set((p.width + k) / p.width, (p.height + k) / p.height, (p.depth + k) / p.depth); o.add(h);
        });
    }
    if (floor) {
        ensureFloorTex();
        if (!floorMat) floorMat = new THREE.MeshBasicMaterial({ map: floorTex, color: 0xff8a20, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(v.width * 2.2 + 1.2, v.length * 1.35 + 1.5), floorMat);
        pool.rotation.x = -Math.PI / 2; pool.position.y = 0.06; v.mesh.add(pool);
    }
    return v;
}
/* 게임용: 테두리까지 붙인 틀을 한 번만 만들어 재질별로 합쳐 두고, 차마다 복사 (모양 조각은 같이 씀) */
const ready = {};
window.gaidenVehicle = (kind, hl) => {
    let t = ready[kind];
    if (!t) {
        t = ready[kind] = highlightVehicle(window.buildGaidenVehicle(kind, { colors: 'neon' }), hl);
        MergeKit.group(t.mesh);
        t.mesh.userData.gaidenOwn = false;
        t.mesh.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });
    }
    const mesh = t.mesh.clone(), lamps = [];
    mesh.traverse(o => { if (o.userData.blink) lamps.push(o); });
    const setBlink = (dir, on) => lamps.forEach(o => {
        const lit = !!on && dir === o.userData.blink;
        if (o.isSprite) o.visible = lit; else o.material = lit ? M.blinkOn : M.blinkOff;
    });
    return { mesh, width: t.width, length: t.length, height: t.height, setBlink, tick() {} };
};
window.highlightVehicle = highlightVehicle;
window.gaidenFloorTex = ensureFloorTex;
window.buildGaidenVehicle = (kind, opts) => kind === 'bus' ? buildBus(opts) : buildBike(opts);
})();
