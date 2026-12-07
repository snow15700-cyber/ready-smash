/* 26-driver.js — 🧑‍✈️ 차에 내 캐릭터 태우기 (ready-smash docs/dev/commute/driver.md)
   광장(탁구)이 뽑아 준 '모양 정보'(src/games/commute/driverShape.js)로 이 엔진(r128)에서 캐릭터를 다시 짓고 운전석에 앉힌다.
   지붕 있는 차 4대는 유리를 반쯤 비치게. 보기만 다름(판정·코인 그대로). 07-car-models.js 다음에 불러오기. */
const Driver = (() => {
    // 차종별 운전석: x(왼쪽 = -)·z(앞 = -)·y(엉덩이 높이)·roof(머리가 닿으면 안 되는 높이)
    const top = t => CAR_SPECS[t].cy + CAR_SPECS[t].bh / 2;
    const SEAT = {
        roadster: { x: -0.45, z: 0.72, y: top('roadster') + 0.22, roof: top('roadster') + 1.15 },
        santafe:  { x: -0.5,  z: -0.2, y: top('santafe') - 0.2,   roof: top('santafe') + 0.95 },
        pony:     { x: -0.42, z: 0.25, y: top('pony') - 0.2,      roof: top('pony') + 0.8 },
        sonata:   { x: -0.42, z: 0.15, y: top('sonata') - 0.3,    roof: top('sonata') + 0.5 },
        grandeur: { x: -0.45, z: -0.1, y: top('grandeur') - 0.25, roof: top('grandeur') + 0.66 }
    };
    const SAME = 0.5;   // '모두 같은 크기'일 때 크기 (드리프트 머신 지붕 기준)

    function tex(t) {
        if (!t) return null;
        const x = new THREE.Texture(t.img); x.needsUpdate = true; x.flipY = t.flipY;
        x.repeat.fromArray(t.rep); x.offset.fromArray(t.off);
        if (t.wrap[0]) x.wrapS = THREE.RepeatWrapping; if (t.wrap[1]) x.wrapT = THREE.RepeatWrapping;
        return x;
    }
    const OK = { MeshStandardMaterial: 1, MeshPhysicalMaterial: 1, MeshLambertMaterial: 1, MeshPhongMaterial: 1, MeshBasicMaterial: 1, MeshToonMaterial: 1 };
    function mat(d) {
        if (!d) return new THREE.MeshBasicMaterial({ visible: false });
        const T = THREE[OK[d.type] ? (d.type === 'MeshPhysicalMaterial' ? 'MeshStandardMaterial' : d.type) : 'MeshLambertMaterial'];
        const m = new T({ color: d.color, opacity: d.opacity, transparent: d.transparent, side: d.side, vertexColors: d.vc, alphaTest: d.alphaTest });
        if ('flatShading' in m) m.flatShading = d.flat;
        if (m.emissive) { m.emissive.setHex(d.emissive); m.emissiveIntensity = d.ei; m.emissiveMap = tex(d.emissiveMap); }
        if ('roughness' in m) { m.roughness = d.rough; m.metalness = d.metal; }
        m.map = tex(d.map); m.alphaMap = tex(d.alphaMap);
        return m;
    }
    // shape → 캐릭터 그룹 (발 = y 0, 앞 = -z 로 돌려 둠)
    function build(shape) {
        const g = new THREE.Group(), inner = new THREE.Group();   // 광장 캐릭터도 앞 = -z (차와 같음)
        g.add(inner);
        shape.parts.forEach(p => {
            const geo = new THREE.BufferGeometry();
            for (const k in p.attr) geo.setAttribute(k, new THREE.BufferAttribute(p.attr[k].a, p.attr[k].n));
            if (p.index) geo.setIndex(p.index);
            p.groups.forEach(x => geo.addGroup(x.start, x.count, x.materialIndex));
            const ms = p.mats.map(mat);
            const mesh = new THREE.Mesh(geo, p.multi ? ms : ms[0]);
            mesh.castShadow = true; inner.add(mesh);
        });
        g.userData.h = shape.h;
        return g;
    }
    // 반쯤 비치는 유리 (지붕 있는 차만)
    const SEE = new THREE.MeshStandardMaterial({ color: 0x1c2a38, metalness: 0.6, roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false });
    // 튼튼한 SUV는 캐빈이 차체색 통상자(유리는 바깥에 붙은 판) → 유리 높이만큼 비워서 지붕 + 허리띠 두 조각으로
    function suvCabin(carMesh, on) {
        let cab = carMesh.userData.suvCab;
        if (!cab) {
            const t = top('santafe'), ch = 0.95;
            carMesh.traverse(o => { const p = o.geometry && o.geometry.parameters; if (!cab && p && Math.abs(p.height - ch) < 1e-6 && Math.abs(p.depth - 3.3) < 1e-6) cab = o; });
            if (!cab) return;
            const w = cab.geometry.parameters.width, d = 3.3, z = cab.position.z, lo = ch * 0.25, hi = ch * 0.15;
            const roof = new THREE.Mesh(new THREE.BoxGeometry(w, hi, d), cab.material); roof.position.set(0, t + ch - hi / 2, z);
            const belt = new THREE.Mesh(new THREE.BoxGeometry(w, lo, d), cab.material); belt.position.set(0, t + lo / 2, z);
            const pil = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, ch, 0.12), cab.material); m.position.set(sd * (w / 2 - 0.06), t + ch / 2, z - d / 2 + 0.06); return m; });
            cab.userData.open = [roof, belt, ...pil];
            cab.userData.open.forEach(m => { m.castShadow = true; carMesh.add(m); });
            carMesh.userData.suvCab = cab;
        }
        cab.visible = !on; cab.userData.open.forEach(m => m.visible = on);
    }
    function seeThrough(carMesh, model, on = true) {
        if (model === 'roadster') return;
        if (model === 'santafe') suvCabin(carMesh, on);
        carMesh.traverse(o => { if (o.isMesh && (o.material === CARMAT.glass || o.material === SEE)) o.material = on ? SEE : CARMAT.glass; });
    }
    return {
        SEAT, build, seeThrough,
        setGlass(op) { SEE.opacity = op; },
        // 차에 태우기. sameSize = 모두 같은 크기(아니면 차마다 지붕에 꼭 맞게)
        mount(carMesh, model, person, sameSize) {
            const s = SEAT[model] || SEAT.pony;
            const fit = (s.roof - s.y - 0.06) / person.userData.h;
            const k = sameSize ? SAME : Math.min(0.7, fit);
            person.scale.setScalar(k);
            person.position.set(s.x, s.y, s.z);
            carMesh.add(person); seeThrough(carMesh, model);
            return person;
        }
    };
})();
