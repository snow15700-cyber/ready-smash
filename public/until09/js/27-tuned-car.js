/* 27-tuned-car.js — 🚗 '강화하시고, 출발!'에서 강화한 내 차 모습 (ready-smash docs/dev/carup.md 5-4)
   광장이 뽑아 준 숫자(src/games/carup/carShape.js)로 이 엔진(r128)에서 차를 다시 짓는다. 26-driver.js 다음에 불러오기.
   · 보기만 다름: 폭·길이(부딪힘)·빠르기·능력은 순정 차 그대로 · 남의 차(적 차량)와 갖지 않은 차는 늘 순정
   · 1강·손님·광장 밖에서 따로 연 창·눈썰매 = 순정 차 (모양을 받는 동안에도 순정 → 받으면 로비에서 바꿔 놓음) */
const TunedCar = (() => {
    let api = null;
    try { const p = window.parent; if (p && p !== window && p.smashCommute) api = p.smashCommute; } catch (e) {}
    if (!api) try { const o = window.opener; if (o && o !== window && o.smashCommute) api = o.smashCommute; } catch (e) {}
    const got = {}, asked = {};   // 차 id → 지은 재료(없으면 순정) · 물어본 차
    let waiting = 0, live = null;  // live = 13강 전용 등장 { mesh, t }

    const geom = (o, keys) => { const g = new THREE.BufferGeometry(); keys.forEach(k => g.setAttribute(k, new THREE.BufferAttribute(o[k], k === 'uv' ? 2 : 3))); return g; };
    const SOLID = ['position', 'normal', 'color', 'surf'];
    // 도장·크롬·불빛 차이는 꼭짓점마다 적힌 surf(거칠기 · 금속 · 스스로 빛남)로 → 재질 하나, 그리기 한 번. 비칠 풍경이 없으니 하늘빛만 살짝 얹음
    function paintMat() {
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
        m.defines = Object.assign({}, m.defines, { CARUP_SURF: '' });   // 굽은 길 재질(19-curve-road.js)과 셰이더가 섞이지 않게
        m.onBeforeCompile = s => {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf;')
                .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(0.22, vSurf.x);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * 0.45;')
                .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
                    vec3 cuR = reflect(-normalize(vViewPosition), normal);
                    outgoingLight += (0.10 + 0.22 * vSurf.y) * (1.0 - vSurf.x) * smoothstep(0.1, 0.9, cuR.y) * vec3(0.92, 0.96, 1.0);
                    if (vSurf.z > 0.5) outgoingLight = diffuseColor.rgb;
                    gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
        };
        return m;
    }
    let paint = null, glass = null;
    function kit(sh) {   // 받은 숫자 → 여러 번 다시 쓰는 모양·재질
        paint = paint || paintMat();
        glass = glass || new THREE.MeshStandardMaterial({ color: 0x16222f, metalness: 0.3, roughness: 0.2, transparent: true, opacity: 0.6, depthWrite: false });
        const k = { sh, body: geom(sh.body, SOLID), glass: sh.glass && geom(sh.glass, ['position', 'normal']), wings: sh.wings.map(w => ({ g: geom(w, SOLID), at: w.at })), strips: sh.strips && geom(sh.strips, SOLID) };
        k.neon = sh.neon.map((n, i) => {
            const map = new THREE.CanvasTexture(n.img);
            return { g: geom(n, ['position', 'uv']), m: new THREE.MeshBasicMaterial({ map, color: n.color, transparent: true, opacity: i ? 0.35 : 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 - i, polygonOffsetUnits: -6 - i * 2 }) };
        });
        return k;
    }
    // 날렵해진 지붕: 운전석 위 지붕 높이(머리가 들어가게, 26-driver.js mount) · 반려동물이 얼굴을 내미는 옆 창 자리(08-pets.js mount)
    const PET_WIN = { santafe: [1.55, 0.17], pony: [1.10, 0.62], sonata: [0.93, 0.62], grandeur: [1.12, 0.27] };   // [창틀 높이, z] = 08-pets.js MOUNT보다 0.1 뒤(사이드미러에 안 가리게)
    const REAL_SILL = { santafe: 1.42, pony: 0.95, sonata: 0.86, grandeur: 1.01 };   // 5강부터는 새 차체(realClosed.js) 창틀 높이 — 귀가 지붕을 뚫지 않게
    const OPEN_PET = { x: 0.46, z: 0.26, up: 0.03 };   // up = 방석을 의자에서 띄우는 틈
    function roofOf(k, model) {
        const s = Driver.SEAT[model]; if (!s) return {};
        const list = [k.body, k.glass].filter(Boolean).map(g => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
        const hit = (from, dir) => { const h = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir)).intersectObjects(list)[0]; return h && h.point; };
        const free = o => { list.forEach(m => m.material.dispose()); return o; };
        if (model === 'roadster') {   // 오픈카: 강화하면 의자가 낮아짐 → 조수석 방석 윗면을 재서 그 위에 (등받이 바로 앞)
            const q = hit([OPEN_PET.x, 9, OPEN_PET.z], [0, -1, 0]);
            return free({ roof: null, pet: q ? { x: OPEN_PET.x, y: q.y + OPEN_PET.up, z: OPEN_PET.z, deep: 1 } : null });
        }
        const up = hit([s.x, 9, s.z], [0, -1, 0]), [y0, z] = PET_WIN[model], y = k.sh.lv >= 5 ? REAL_SILL[model] : y0, side = hit([9, y + 0.22, z], [-1, 0, 0]);
        return free({ roof: up && up.y < s.roof ? up.y - 0.03 : null, pet: side ? { x: side.x, y, z } : null });
    }
    function build(k, model) {
        const car = new THREE.Group(), add = (g, m, order) => { const q = new THREE.Mesh(g, m); if (order) q.renderOrder = order; car.add(q); return q; };
        add(k.body, paint).castShadow = true;
        if (k.glass) add(k.glass, glass, 3);
        k.neon.forEach((n, i) => add(n.g, n.m, 1 + i));
        // 전조등·뒷등 번짐은 순정 차와 같은 빛 (찌그러지면 한쪽 전조등이 나감)
        const h = k.sh.head;
        [-1, 1].forEach(sd => {
            if (!(k.sh.dented && sd > 0)) { const a = glowSprite(0xfff1c0, 1.55); a.position.set(sd * h.x, h.y, h.z - 0.15); car.add(a); }
            const b = glowSprite(0xff2a2a, 1.3); b.position.set(sd * h.x, h.y, k.sh.rearZ + 0.15); car.add(b);
        });
        k.top = k.top || roofOf(k, model);
        car.userData.tuned = k; car.userData.roof = k.top.roof; car.userData.petAt = k.top.pet; car.userData.ownMats = [];
        return car;
    }

    // 이 차의 강화 모습을 광장에 물어봄 → 받으면 done()
    function ask(id, done) {
        if (!api || !api.carShape || asked[id]) return;
        asked[id] = true; waiting++;
        Promise.resolve(api.carShape(id)).then(sh => { if (sh) { got[id] = kit(sh); done(); } }).catch(e => console.warn('[강화한 차]', e)).then(() => { waiting--; });
    }
    function swap() { previewCarKey = ''; if (gameState === 'LOBBY') { refreshLobbyCar(true); updatePreviewCar(); } }

    /* 13강 전용 등장 (출발 3-2-1 동안): 빛기둥 + 바닥 고리 + 옆 날개가 펼쳐졌다 접힘 */
    const UP = 1.8, ss = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    let show = null;
    function showParts() {
        if (show) return show;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 22, 18, 1, true).translate(0, 11, 0), new THREE.ShaderMaterial({
            uniforms: { a: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            vertexShader: 'varying float vH, vE; void main(){ vH = position.y / 11.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vE = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
            fragmentShader: 'uniform float a; varying float vH, vE; void main(){ gl_FragColor = vec4(vec3(0.45, 0.9, 1.0), a * 0.6 * pow(vE, 1.6) * pow(max(0.0, 1.0 - vH * 0.5), 1.5)); }' }));
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.95, 2.2, 40).rotateX(-Math.PI / 2).translate(0, 0.1, 0), new THREE.MeshBasicMaterial({ color: 0x8fefff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        beam.renderOrder = ring.renderOrder = 5;
        return (show = { beam, ring });
    }
    function arrive(mesh) {
        stop(); const k = mesh.userData.tuned; if (!k || k.sh.lv < 13 || k.sh.dented) return;
        const S = showParts(); mesh.add(S.beam, S.ring);
        const wings = k.wings.map(w => { const q = new THREE.Mesh(w.g, paint); q.position.fromArray(w.at); q.scale.x = 0.001; mesh.add(q); return q; });
        const strips = k.strips && new THREE.Mesh(k.strips, paint); if (strips) mesh.add(strips);
        live = { mesh, t: 0, w: 0, wings, strips };
    }
    function stop() { if (!live) return; [show.beam, show.ring, ...live.wings, live.strips].forEach(o => o && o.parent && o.parent.remove(o)); live = null; }
    function tick(dt) {
        if (!live) return; const L = live; L.t += dt; const k = L.t / UP, r = Math.max(0, (k - 0.18) / 0.82);
        if (k >= 1.25) { stop(); return; }
        L.w += ((L.t < 1.35 ? 1 : 0) - L.w) * (1 - Math.exp(-dt * 8)); L.wings.forEach(m => { m.scale.x = Math.max(0.001, L.w); m.rotation.y = -Math.sign(m.position.x) * 1.4 * (1 - L.w); }); if (L.strips) L.strips.visible = L.w > 0.25;
        show.beam.material.uniforms.a.value = Math.max(0, (k < 0.25 ? k / 0.25 : 1 - ss((k - 0.25) / 0.75)) * 0.75); show.ring.scale.setScalar(0.7 + r * 2.8); show.ring.material.opacity = r > 0 ? Math.max(0, 1 - r) * 0.9 : 0;
    }

    return {
        // createCarMesh 대신 (내 차만): { mesh, width, length } — 치수는 순정
        make(car) {
            const st = createCarMesh(car.model, car.color), k = got[car.id];
            if (!k) { ask(car.id, swap); return st; }
            removeCar(st.mesh);
            return { mesh: build(k, car.model), width: st.width, length: st.length };
        },
        arrive, tick,
        get busy() { return waiting > 0; },   // 첫 차 모양을 받는 중 (smash-link.js drew가 잠깐 기다림)
    };
})();
