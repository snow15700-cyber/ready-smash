/* 07b-big-cars.js — 낮길에 나오는 큰 차 (10b-traffic.js가 부름, 12/29): 출근길 시내버스 · 여행길 캠핑카 · 끼어드는 차의 깜빡이
   07-car-models.js와 같은 방식(상자 위주, 앞 = -z, 색칠하는 곳 = PAINT_PLACEHOLDER). 재질별로 합친 틀을 enemyTemplates에 넣어 두면 createEnemyCar('bus' | 'van', 색)으로 나옴 */
(function () {
    function kit() {
        const car = new THREE.Group();
        const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); car.add(m); return m; };
        const wheels = (r, w, x, zs) => zs.forEach(z => [-1, 1].forEach(s => {
            const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), CARMAT.tire); t.rotation.z = Math.PI / 2; t.position.set(s * x, r, z); car.add(t);
            const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 8), CARMAT.rim); h.rotation.z = Math.PI / 2; h.position.set(s * x, r, z); car.add(h);
        }));
        return { car, box, wheels };
    }
    const P = PAINT_PLACEHOLDER, M = CARMAT;
    // 시내버스: 길이 12 · 폭 3 · 높이 4.3 (점프 4m로 못 넘음)
    function bus() {
        const { car, box, wheels } = kit(), W = 3, L = 12, f = -L / 2, b = L / 2;
        box(W, 1.5, L, P, 0, 1.3, 0); box(W - 0.06, 1.35, L - 0.1, M.glass, 0, 2.7, 0); box(W, 0.55, L, P, 0, 3.62, 0); box(W - 0.4, 0.14, L - 0.8, M.white, 0, 3.96, 0);
        box(1.7, 0.34, 2.6, M.white, 0, 4.13, 1.6);   // 에어컨
        for (let i = 0; i < 7; i++) box(W + 0.02, 1.35, 0.14, P, 0, 2.7, f + 1.5 + i * 1.52);   // 창 사이 기둥
        box(W + 0.03, 0.2, L - 0.3, M.white, 0, 1.75, 0);   // 옆 흰 띠
        // 뒤 (달리면서 보는 쪽)
        box(W, 0.5, 0.12, P, 0, 2.2, b); [-1, 1].forEach(s => box(0.24, 1.35, 0.14, P, s * (W / 2 - 0.12), 2.7, b));
        box(1.5, 0.42, 0.08, M.black, 0, 3.6, b + 0.02); box(1.2, 0.2, 0.06, M.orange, 0, 3.6, b + 0.06);   // 노선판
        [-1, 1].forEach(s => box(0.3, 0.75, 0.08, M.tail, s * (W / 2 - 0.25), 1.35, b + 0.03));
        for (let i = 0; i < 4; i++) box(1.5, 0.06, 0.06, M.plastic, 0, 1.15 + i * 0.16, b + 0.02);
        box(0.8, 0.24, 0.06, M.plate, 0, 0.85, b + 0.04); box(W + 0.04, 0.32, 0.3, M.plastic, 0, 0.62, b); box(W + 0.04, 0.32, 0.3, M.plastic, 0, 0.62, f);
        [-1, 1].forEach(s => box(0.42, 0.24, 0.06, M.head, s * (W / 2 - 0.4), 1.05, f - 0.02));
        wheels(0.6, 0.42, W / 2 - 0.15, [-3.7, 3.4]);
        return { car, width: W, length: L };
    }
    // 캠핑카: 길이 7.2 · 폭 2.7 · 높이 3.3. 흰 몸통 + 색 줄, 뒤에 자전거
    function van() {
        const { car, box, wheels } = kit(), W = 2.7, L = 7.2, f = -L / 2, b = L / 2;
        box(W, 2.2, 5.2, M.white, 0, 1.9, 1.0); box(W, 0.7, 1.5, M.white, 0, 2.65, f + 1.2);   // 집칸 + 운전석 위 침대칸
        box(W - 0.2, 0.75, 1.9, P, 0, 1.1, f + 0.95); box(W - 0.35, 0.72, 1.3, M.glass, 0, 1.85, f + 1.15);   // 운전석
        box(W + 0.03, 0.3, 5.22, P, 0, 1.35, 1.0); box(W + 0.03, 0.12, 5.22, P, 0, 1.75, 1.0);   // 색 줄
        [-1, 1].forEach(s => { box(0.05, 0.6, 1.2, M.glass, s * W / 2, 2.35, 0.2); box(0.05, 0.6, 0.9, M.glass, s * W / 2, 2.35, 2.3); });
        box(0.9, 0.16, 1.1, M.plate, 0, 3.06, 0.4); box(0.5, 0.12, 0.5, M.plastic, 0.6, 3.05, 2.4);
        // 뒤: 창 + 자전거 + 사다리
        box(1.5, 0.6, 0.05, M.glass, 0, 2.45, b + 0.02);
        [-0.55, 0.55].forEach(x => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), M.black); t.position.set(x, 1.45, b + 0.22); car.add(t); });
        const bar = (x, y, w, r) => { box(w, 0.06, 0.06, M.orange, x, y, b + 0.22).rotation.z = r; }; bar(-0.15, 1.75, 0.75, 0); bar(-0.32, 1.6, 0.5, 0.9); bar(0.12, 1.6, 0.6, -0.8); bar(0.45, 1.7, 0.5, 1.2);
        box(2.0, 0.08, 0.35, M.plastic, 0, 0.98, b + 0.18);
        [-1, 1].forEach(s => box(0.24, 0.5, 0.06, M.tail, s * (W / 2 - 0.2), 1.05, b + 0.03));
        box(0.7, 0.22, 0.05, M.plate, 0, 0.75, b + 0.05); box(W, 0.28, 0.24, M.plastic, 0, 0.6, b); box(W - 0.2, 0.28, 0.24, M.plastic, 0, 0.6, f);
        [-1, 1].forEach(s => box(0.38, 0.22, 0.06, M.head, s * (W / 2 - 0.45), 1.05, f - 0.02));
        wheels(0.45, 0.34, W / 2 - 0.12, [-2.3, 2.1]);
        return { car, width: W, length: L };
    }
    // 틀은 출발할 때 미리 만들어 둠 (달리는 중에 끊기지 않게)
    const make = { bus, van };
    window.readyBigCar = kind => { if (enemyTemplates[kind]) return; const t = make[kind](); enemyTemplates[kind] = { mesh: window.MergeKit ? MergeKit.group(t.car) : t.car, width: t.width, length: t.length }; };

    // 깜빡이: 가는 쪽 모서리에 검은 테 + 노란 등 (노을 안개에 안 묻히게 fog 끔) + 주황 빛 번짐. 모양·재질은 모두 같이 씀
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), CASE = box(1.0, 0.86, 0.14), LAMP = box(0.76, 0.62, 0.1), SIDE = box(0.1, 0.34, 1.5);
    const YEL = new THREE.MeshBasicMaterial({ color: 0xffee3a, fog: false }), DARK = new THREE.MeshBasicMaterial({ color: 0x17120c, fog: false });
    window.CutLamp = { add(e, dir) {
        const g = new THREE.Group(), z = e.length / 2 + 0.12, x = dir * (e.width / 2 - 0.2), put = (geo, mat, a, b, c, to) => { const m = new THREE.Mesh(geo, mat); m.position.set(a, b, c); to.add(m); };
        put(CASE, DARK, x, 1.0, z, e.meshGroup);
        put(LAMP, YEL, x, 1.0, z + 0.04, g); put(SIDE, YEL, dir * (e.width / 2 + 0.05), 1.0, z - 1.3, g);
        const glow = glowSprite(0xff7a00, 3.6); glow.position.set(x + dir * 0.5, 1.05, z - 0.3); g.add(glow); e.meshGroup.add(g);
        e.lamp = t => { g.visible = t * 3.2 % 1 < 0.62; };
    } };
})();
