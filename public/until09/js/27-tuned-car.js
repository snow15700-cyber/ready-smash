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

    /* 13강 전용 등장 (출발 3-2-1 동안): 눈바람이 차를 감싸고 돌다가 걷히며 옆 날개가 펼쳐졌다 접힘 (광장의 src/games/carup/bigFx.js createVeil과 같은 모양, r128용) */
    const UP = 2.3;
    let show = null;
    function showParts() {
        if (show) return show;
        const U = { k: { value: 0 }, now: { value: 0 }, day: { value: 1 }, size: { value: 1 }, tone: { value: new THREE.Color() } };
        const NOISE = `float h3(vec3 p){ return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
        const wall = (r, layer) => {   // 원통 한 겹 (바깥·안쪽 두 겹)
            const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r, 2.5, 40, 6, true).translate(0, 1.25, 0), new THREE.ShaderMaterial({
                uniforms: Object.assign({ layer: { value: layer } }, U), transparent: true, depthWrite: false, side: THREE.DoubleSide,
                vertexShader: 'varying vec3 vP; varying float vF; void main(){ vP = vec3(position.x, uv.y, position.z); vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(p.xyz))); gl_Position = projectionMatrix * p; }',
                fragmentShader: `uniform float k, now, day, layer; uniform vec3 tone; varying vec3 vP; varying float vF;
${NOISE}
void main(){ float y = vP.y, a = atan(vP.x, vP.z) + now * (2.8 + layer * 1.1) + y * 1.5; vec3 q = vec3(cos(a) * 1.7, sin(a) * 1.7, y * 4.6 - now * 0.9 + layer * 9.0);
  float n = ns(q) * 0.55 + ns(q * 2.3 + 5.0) * 0.3 + ns(vec3(cos(a) * 6.0, sin(a) * 6.0, y * 15.0)) * 0.15, cut = mix(0.25, 1.0, smoothstep(0.38, 0.95, k + y * 0.1)) + 0.34 * smoothstep(0.35, 1.0, y);
  float w = smoothstep(cut, cut + 0.27, n) * smoothstep(0.0, 0.12, k - y * 0.1) * (1.0 - smoothstep(0.55, 1.0, y)) * smoothstep(0.0, 0.16, y) * smoothstep(0.12, 0.8, vF) * 0.92; if (w < 0.004) discard;
  vec3 c = mix(vec3(0.66, 0.73, 0.88), vec3(1.0), clamp(0.25 + n + y * 0.2, 0.0, 1.0)) * mix(0.78, 1.0, day); gl_FragColor = vec4(mix(c, tone, (1.0 - smoothstep(0.0, 0.4, y)) * 0.38), w); }`
            })); m.renderOrder = 5; m.frustumCulled = false; return m;
        };
        // 같이 도는 눈 알갱이 (자리는 셰이더가 계산)
        const N = 70, seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
        const flakes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
            vertexShader: 'uniform float k, now, size; varying float vA; void main(){ float a = position.x * 6.2832 + now * (2.2 + position.z * 1.6), r = 1.0 + position.z * 0.25 + smoothstep(0.4, 1.0, k) * 0.7; vA = smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.6, 0.97, k)); vec4 p = modelViewMatrix * vec4(sin(a) * r, fract(position.y + now * 0.35) * 2.6, cos(a) * r, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = size * (0.05 + 0.06 * position.z) / max(0.5, -p.z); }',
            fragmentShader: 'varying float vA; void main(){ float d = distance(gl_PointCoord, vec2(0.5)); gl_FragColor = vec4(vec3(1.0), vA * smoothstep(0.5, 0.2, d)); }' }));
        flakes.renderOrder = 6; flakes.frustumCulled = false;
        const root = new THREE.Group(); root.add(wall(1, 0), wall(0.86, 1), flakes); root.position.y = 0.05;
        return (show = { root, U });
    }
    // 배경이 밝은가 0~1 (밤 코스에선 눈도 조금 어둡게)
    const bright = () => { const c = scene.fog && scene.fog.color || scene.background; return c && c.isColor ? Math.min(1, (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 1.6) : 0.3; };
    function arrive(mesh) {
        stop(); const k = mesh.userData.tuned; if (!k || k.sh.lv < 13 || k.sh.dented) return;
        const S = showParts(), b = new THREE.Box3(); k.body.computeBoundingBox(); b.copy(k.body.boundingBox);
        S.root.scale.set((b.max.x - b.min.x) / 2 + 0.75, 1, (b.max.z - b.min.z) / 2 + 0.6); S.U.k.value = 0; S.U.day.value = bright(); S.U.tone.value.copy(k.neon[0] ? k.neon[0].m.color : new THREE.Color(0xffffff)); mesh.add(S.root);
        const wings = k.wings.map(w => { const q = new THREE.Mesh(w.g, paint); q.position.fromArray(w.at); q.scale.x = 0.001; q.visible = false; mesh.add(q); return q; });
        const strips = k.strips && new THREE.Mesh(k.strips, paint); if (strips) { strips.visible = false; mesh.add(strips); }
        live = { mesh, t: 0, w: 0, wings, strips };
    }
    function stop() { if (!live) return; [show.root, ...live.wings, live.strips].forEach(o => o && o.parent && o.parent.remove(o)); live = null; }
    function tick(dt) {
        if (!live) return; const L = live, U = show.U; L.t += dt; const k = L.t / UP;
        if (L.t >= 3) { stop(); return; }
        L.w += ((L.t > 0.95 && L.t < 2.4 ? 1 : 0) - L.w) * (1 - Math.exp(-dt * 8)); L.wings.forEach(m => { m.visible = L.w > 0.02; m.scale.x = Math.max(0.001, L.w); m.rotation.y = -Math.sign(m.position.x) * 1.4 * (1 - L.w); }); if (L.strips) L.strips.visible = L.w > 0.25;
        show.root.visible = k < 1; U.k.value = Math.min(1, k); U.now.value = L.t; U.size.value = renderer.domElement.height * 0.9;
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
