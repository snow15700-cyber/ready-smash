/* 10a-ghost.js — 유령 차 1대1 (12/29 사용자 확정, docs/dev/commute/endless.md 3-5)
   ※ 10-destination.js 바로 앞. 매 판이 도전장이 될 수 있어서 늘 '번호로 정해지는 길'로 달리고 자취를 적어 둠
     Road   길 번호(seed) 하나로 나오는 차가 정해짐. 시각은 '길 시계'(감속하면 같이 느려짐) → 기기·프레임이 달라도 같은 차가 같은 때 옴
     Trail  내가 누른 것(차선·점프·감속·보험·사고)을 길 시계로 적음. '1' + (글자 + 앞 일과의 간격 1/100초를 36진수로)…
     Ghost  받은 자취대로 달리는 친구 차. 부딪히지 않고, 친구가 부딪힌 자리에서 멈춤
   ⚠️ 차가 나오는 규칙을 바꾸면 옛 자취와 길이 어긋남 → TRAIL_VER를 올리면 옛 도전장은 초 숫자만 겨룸 (SQL 179의 글자 규칙도 같이) */
const TRAIL_VER = '2';   // 2 = 12/29 맵마다 다른 차 규칙 (10b-traffic.js)

const Road = {
    seed: 0, t: 0, next: 0, a: 0,
    start(seed) { this.seed = this.a = seed >>> 0; this.t = this.next = 0; this.free = 1; this.van = this.vanEnd = -1; this.vanNext = 10; },
    newSeed: () => Math.floor(Math.random() * 0x7fffffff),
    rnd() { let t = this.a = (this.a + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; },
    pick(a) { return a[Math.floor(this.rnd() * a.length)]; },
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    // 네온 출근길은 곡 시간이 길 시계 (21-gaiden.js)
    now() { return selectedTheme === 'gaiden' && window.neonClock ? neonClock() : this.t; },
    speed: t => tConfig.fixedSpeed || (120 + Math.min(t, 60) * 2) * tConfig.speedMult,
    dist: t => tConfig.speedMult * (t < 60 ? 120 * t + t * t : 10800 + 240 * (t - 60)),   // 0초부터 t초까지 달린 거리 (speed를 더한 것)
    z(e) { return e.z0 + this.dist(this.t) - this.dist(e.at) - e.speed * (this.t - e.at); }   // at초에 z0에 나온 차가 지금 있는 곳
};

const Trail = (function () {
    let s = '', last = 0, on = false;
    const add = c => { if (!on) return; const t = Math.max(last, Math.round(Road.now() * 100)); s += c + (t - last).toString(36); last = t; if (c === 'X') on = false; };
    // 글자 → [{ k, t초 }] · 모르는 판이거나 이상하면 null
    function read(x) {
        if (typeof x !== 'string' || x.length > 12000 || x[0] !== TRAIL_VER || !/^.(?:[LRJDST][0-9a-z]{1,5})*X[0-9a-z]{1,6}$/.test(x)) return null;
        let t = 0; return x.slice(1).match(/[A-Z][0-9a-z]+/g).map(m => ({ k: m[0], t: (t += parseInt(m.slice(1), 36)) / 100 }));
    }
    return { start() { s = TRAIL_VER; last = 0; on = true; }, add, read, get text() { return on || s.length > 12000 ? null : s; } };
})();

const Ghost = (function () {
    const AHEAD = 9, OP = 0.5;   // 내 차 바로 앞에서 달림 (겹쳐서 안 보이지 않게)
    let me = null;   // { ev 자취, i 다음 일, mesh, tag, mats, lane, y, z, … }
    const list = m => Array.isArray(m) ? m : [m];
    function nameTag(text) {
        const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d');
        g.font = "700 32px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(20,24,28,.75)'; g.strokeText(text, 128, 25, 245); g.fillStyle = '#fff'; g.fillText(text, 128, 25, 245);
        const x = new THREE.CanvasTexture(c); x.minFilter = THREE.LinearFilter; x.generateMipmaps = false;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: x, transparent: true, depthWrite: false, fog: false }));
        s.scale.set(9.6, 1.8, 1); return s;
    }
    function clear() {
        if (!me) return; const g = me; me = null;
        scene.remove(g.root); removeCar(g.mesh); g.mats.forEach(m => m.dispose()); g.tag.material.map.dispose(); g.tag.material.dispose();
    }
    // 받은 도전장의 차를 길에 세움. 자취가 없으면(옛 링크) 아무것도 안 함
    function start(R) {
        clear(); const ev = R && R.seed != null && Trail.read(R.trail); if (!ev) return;
        const car = CAR_DB.find(c => c.id === R.car) || CAR_DB[0], c = car.model === 'sleigh' ? createCarMesh(car.model, car.color) : createEnemyCar(car.model, car.color);
        const white = new THREE.Color(0xe8f4ff), made = new Map(), root = new THREE.Group();
        const pale = m => {
            if (made.has(m)) return made.get(m);
            const x = m.clone(); x.userData = { op: m.transparent ? m.opacity : 1 }; x.transparent = true; x.opacity = 0;
            if (x.color) x.color.lerp(white, 0.6); if (x.emissive && !m.emissiveMap) x.emissive.lerp(white, 0.12);
            made.set(m, x); return x;
        };
        c.mesh.traverse(o => { if (o.material) { o.material = Array.isArray(o.material) ? o.material.map(pale) : pale(o.material); o.castShadow = o.receiveShadow = false; } });
        const tag = nameTag(R.by); tag.position.y = 3.5; root.add(c.mesh, tag);
        root.position.set(laneCenters[1], 0, -AHEAD); scene.add(root);
        me = { root, mesh: c.mesh, tag, mats: [...made.values()], ev, i: 0, lane: 1, fast: car.ability === 'FAST_MOVE', jump: null, blink: 0, op: 0, t: 0, v: null, out: false };
    }
    function step(e, i) {
        if (e.k === 'L') me.lane = Math.max(0, me.lane - 1); else if (e.k === 'R') me.lane = Math.min(3, me.lane + 1);
        else if (e.k === 'J') { const d = me.ev.slice(i + 1).find(x => x.k === 'D'); me.jump = [e.t, d ? d.t : e.t + 1]; }
        else if (e.k === 'S') me.blink = 1;
        else if (e.k === 'X') { me.v = roadSpeed; me.t = 0; }
    }
    function tick(dt) {
        if (!me || me.out) return;
        const g = me.root, play = gameState === 'PLAYING';
        me.op = Math.min(1, me.op + dt / 0.9);
        if (play) {
            const now = Road.now(), w = dt * player.timeScale;
            while (me.i < me.ev.length && me.ev[me.i].t <= now) step(me.ev[me.i], me.i++);
            if (me.v == null) {
                const x = laneCenters[me.lane]; g.position.x += (x - g.position.x) * (1 - Math.exp(-(me.fast ? 30 : 10) * w));
                me.mesh.rotation.z = (g.position.x - x) * 0.1;
                const p = me.jump ? (now - me.jump[0]) / (me.jump[1] - me.jump[0]) : 1;
                g.position.y = p > 0 && p < 1 ? Math.sin(p * Math.PI) * 4 : 0;
                me.blink = Math.max(0, me.blink - w); me.mesh.visible = !me.blink || Math.floor(me.blink * 12) % 2 === 0;
            } else {   // 사고: 돌면서 느려지고 뒤로 지나감
                me.t += w; me.v *= Math.exp(-2.4 * w); g.position.z += (roadSpeed - me.v) * w;
                me.mesh.rotation.y += 7 * w; me.mesh.rotation.z += 2 * w; g.position.y = Math.max(0, Math.sin(Math.min(1, me.t / 0.8) * Math.PI) * 1.6);
            }
        } else if (gameState === 'CRASH' || gameState === 'GAMEOVER') {   // 내가 먼저 부딪히면 그대로 앞으로 가 버림
            const w = dt * (gameState === 'CRASH' && crash ? crash.fxSlow || 0.25 : 1);
            if (me.v == null) { g.position.z -= (Road.speed(Road.t) - (gameState === 'CRASH' ? roadSpeed : 0)) * w; g.position.y = Math.max(0, g.position.y - 6 * w); }
        }
        me.mats.forEach(m => { m.opacity = OP * me.op * m.userData.op; }); me.tag.material.opacity = me.op;
        me.tag.visible = me.v == null;
        if (g.position.z > 14 || g.position.z < -300) { g.visible = false; me.out = true; }
    }
    return { start, tick, clear, get on() { return !!me; }, get state() { return me && { x: me.root.position.x, y: me.root.position.y, z: me.root.position.z, lane: me.lane, crashed: me.v != null, out: me.out }; } };
})();
