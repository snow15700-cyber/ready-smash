/* 26-driver.js — 🧑‍✈️ 차에 내 캐릭터 태우기 (ready-smash docs/dev/commute/driver.md)
   광장(탁구)이 뽑아 준 '모양 정보'(src/games/commute/driverShape.js)로 이 엔진(r128)에서 캐릭터를 다시 짓고 운전석에 앉힌다.
   지붕 있는 차 4대는 유리를 반쯤 비치게. 보기만 다름(판정·코인 그대로). 07-car-models.js 다음에 불러오기. */
const Driver = (() => {
    // 차종별 운전석: x(왼쪽 = -)·z(앞 = -)·y(이보다 아랫몸은 잘라 냄 = 차체 윗면 바로 아래)·roof(머리 꼭대기 한계)
    const top = t => CAR_SPECS[t].cy + CAR_SPECS[t].bh / 2;
    const SEAT = {
        roadster: { x: -0.45, z: 0.72, y: top('roadster') - 0.05, roof: top('roadster') + 1.15 },
        santafe:  { x: -0.5,  z: -0.2, y: top('santafe') - 0.05, roof: top('santafe') + 0.81 },
        pony:     { x: -0.42, z: 0.25, y: top('pony') - 0.05, roof: top('pony') + 0.8 },
        sonata:   { x: -0.42, z: 0.15, y: top('sonata') - 0.05, roof: top('sonata') + 0.5 },
        grandeur: { x: -0.45, z: -0.1, y: top('grandeur') - 0.05, roof: top('grandeur') + 0.66 },
        sleigh:   { x: 0,     z: 0.14, y: 0.74, roof: 2.08 }
    };
    let shape, last = null;   // ride(): 광장에서 받은 모양 · 마지막으로 태운 차
    const people = {};        // 차종마다 지어 둔 캐릭터 (다시 쓰기)
    const SIZE = 1.4;   // 캐릭터 크기 (광장 = 1, 12/7 사용자 '너무 작아' → 시안 지금 1 · 크게 1.4 · 아주 크게 1.8). 머리가 지붕 바로 아래 오게 앉히고, 차체 속에 묻히는 아랫몸은 잘라 냄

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
    // cut 아래(캐릭터 좌표)에만 있는 삼각형은 버림 — 차체 아래로 삐져나오지 않게
    function trim(p, cut) {
        const pos = p.attr.position.a, idx = p.index || Array.from({ length: pos.length / 3 }, (_, i) => i);
        const groups = p.groups.length ? p.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
        const out = [], ng = [];
        groups.forEach(gr => {
            const st = out.length;
            for (let i = gr.start; i < gr.start + gr.count; i += 3) {
                const a = idx[i], b = idx[i + 1], c = idx[i + 2];
                if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]) >= cut) out.push(a, b, c);
            }
            if (out.length > st) ng.push({ start: st, count: out.length - st, materialIndex: gr.materialIndex });
        });
        return { index: out, groups: p.groups.length ? ng : [] };
    }
    function build(shape, cut = -1e9) {
        const g = new THREE.Group(), inner = new THREE.Group();   // 광장 캐릭터도 앞 = -z (차와 같음)
        g.add(inner);
        shape.parts.forEach(p => {
            const geo = new THREE.BufferGeometry();
            for (const k in p.attr) geo.setAttribute(k, new THREE.BufferAttribute(p.attr[k].a, p.attr[k].n));
            const t = trim(p, cut);
            if (!t.index.length) return;
            geo.setIndex(t.index);
            t.groups.forEach(x => geo.addGroup(x.start, x.count, x.materialIndex));
            const ms = p.mats.map(mat);
            const mesh = new THREE.Mesh(geo, p.multi ? ms : ms[0]);
            mesh.castShadow = true; inner.add(mesh);
        });
        g.userData.h = shape.h;
        return g;
    }
    // 반쯤 비치는 유리 (지붕 있는 차만)
    const SEE = new THREE.MeshStandardMaterial({ color: 0x1c2a38, metalness: 0.6, roughness: 0.15, transparent: true, opacity: 0.65, depthWrite: false });   // 진하게 (12/7 사용자 확정)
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
        if (model === 'roadster' || model === 'sleigh') return;
        if (model === 'santafe') suvCabin(carMesh, on);
        carMesh.traverse(o => { if (o.isMesh && (o.material === CARMAT.glass || o.material === SEE)) o.material = on ? SEE : CARMAT.glass; });
    }
    return {
        SEAT, build, seeThrough,
        setGlass(op) { SEE.opacity = op; },
        // 차에 태우기: 머리 꼭대기 = 지붕 바로 아래. size = 크기 배수(기본 SIZE)
        mount(carMesh, model, shape, size = SIZE) {
            const s = SEAT[model] || SEAT.pony;
            // 발 높이 (차체 속으로 들어가도 됨): 지붕 있는 차 = 머리 꼭대기가 지붕 바로 아래(12/7 사용자 '위치를 좀 내려')
            // 오픈카·썰매 = 지붕 한계 안에서 머리·어깨(위 45%)는 차체 위로
            const low = (carMesh.userData.roof || s.roof) - 0.06 - shape.h * size;   // roof = 강화해서 낮아진 지붕 (27-tuned-car.js)
            const y = (model === 'roadster' || model === 'sleigh') ? Math.max(low, s.y - shape.h * size * 0.55) : low;
            const person = build(shape, (s.y - y) / size);   // 차체 윗면(s.y)보다 아래는 잘라 냄
            person.scale.setScalar(size);
            person.position.set(s.x, y, s.z);
            carMesh.add(person); seeThrough(carMesh, model);
            return person;
        },
        // 게임에서: 내 차에 태우기 (10-destination.js·13-lobby-cinema.js가 반려동물 태운 뒤 부름)
        // 모양은 광장(window.parent.smashCommute.driverShape)에서 한 번 받아 둠. 광장 밖에서 따로 열면 안 태움
        ride(carMesh, model) {
            last = { carMesh, model };
            if (shape === undefined) {
                shape = null;
                let api = null; try { const p = window.parent; if (p && p !== window && p.smashCommute) api = p.smashCommute; } catch (e) {} if (!api) try { const o = window.opener; if (o && o !== window && o.smashCommute) api = o.smashCommute; } catch (e) {}
                if (!api || !api.driverShape) return;
                api.driverShape().then(sh => { shape = sh; if (last) this.ride(last.carMesh, last.model); }).catch(() => {});
                return;
            }
            if (!shape) return;
            const key = model + (carMesh.userData.tuned ? '+' : '');   // 강화한 차는 지붕 높이가 달라 따로
            if (!people[key]) people[key] = this.mount(carMesh, model, shape);
            else { carMesh.add(people[key]); seeThrough(carMesh, model); }
        }
    };
})();
