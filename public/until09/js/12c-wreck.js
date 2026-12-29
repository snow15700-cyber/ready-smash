/* 12c-wreck.js — 충돌·보험(보호막)의 손맛 (12/29 2단계, docs/dev/commute/juice.md)
   맞는 순간 멈춤 → 부딪힌 쪽대로 튕기며 느린 화면 → 땅에 내려앉아 멈춤(연기). 결과가 뜬 뒤에도 움직임이 저절로 잦아듦
   ⚠️ 판정이 끝난 뒤의 보기만. 충돌은 전과 같은 1.35초(END) 뒤에 결과로. 보험은 달리는 중이라 시간을 멈추지 않음(기록·길 시계 그대로)
   ?juice=0 = 예전 모습 (11-effects.js의 옛 연출) */
const Wreck = (function () {
    const END = 1.35, HOLD = 0.09;
    const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const GLASS = new THREE.MeshBasicMaterial({ color: 0xd6eef8, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const MINT = new THREE.MeshBasicMaterial({ color: 0x8ff0c8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const TYRE = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16), HUB = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 10);
    [TYRE, HUB].forEach(g => { g.rotateZ(Math.PI / 2); SHARED_GEO.add(g); });
    let W = null, thrown = [];

    /* ---- 튕기는 몸 하나 ---- */
    function body(o, width, length) {
        const p = o.position, r = o.rotation;
        return { o, width, length, x: p.x, y: 0, z: p.z, rx: r.x, ry: r.y, rz: r.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, squash: 0, landed: false, onLand: null };
    }
    function move(b, dt) {
        b.x = clamp(b.x + b.vx * dt, -11.5, 11.5); b.z += b.vz * dt; b.y += b.vy * dt; b.vy -= 24 * dt;
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
        if (b.y <= 0) {
            b.y = 0;
            if (b.vy < -2.5 && !b.landed) { b.landed = true; if (b.onLand) b.onLand(b); }
            b.vy = b.vy < -4 ? -b.vy * 0.28 : 0;
            const f = Math.exp(-4.2 * dt); b.vx *= f; b.vz *= f; b.wy *= f;
            const g = Math.exp(-12 * dt); b.wx = b.wx * g - b.rx * 90 * dt; b.wz = b.wz * g - b.rz * 90 * dt;   // 네 바퀴로 내려앉음
        }
        put(b);
    }
    function put(b) {
        const s = b.squash; b.o.rotation.set(b.rx, b.ry, b.rz); b.o.scale.set(1 + s * 0.25, 1 + s * 0.2, 1 - s);
        b.o.position.set(b.x, b.y + Math.abs(Math.sin(b.rz)) * b.width * 0.36 + Math.abs(Math.sin(b.rx)) * b.length * 0.3, b.z);
    }

    /* ---- 조각 ---- */
    const flat = (m, w, h, l) => { const o = new THREE.Mesh(FX_BOX, m); o.scale.set(w, h, l); return o; };
    function debris(at, away, K, pColor, eColor) {
        const low = !hiMode, V3 = (x, y, z) => new THREE.Vector3(x, y, z), spin = n => V3(R(-n, n), R(-n, n), R(-n, n));
        for (let i = 0; i < (low ? 8 : 20); i++) {   // 차체 조각
            const m = flat(new THREE.MeshStandardMaterial({ color: [pColor, eColor, 0x1c2a38, 0x18181b, 0xdddddd][i % 5], roughness: 0.5, metalness: 0.3 }), R(0.15, 0.55), R(0.06, 0.2), R(0.15, 0.6));
            m.position.copy(at); m.castShadow = true;
            addPart(m, { ownMat: true, life: 2.8, gravity: 24, vel: V3(R(-7, 7) + away * 4, R(4, 12) * K, R(-13, 5) * K), spin: spin(14) });
        }
        for (let i = 0; i < (low ? 6 : 22); i++) {   // 유리
            const m = flat(GLASS, R(0.08, 0.22), 0.02, R(0.08, 0.22)); m.position.set(at.x + R(-0.8, 0.8), at.y + 0.5, at.z);
            addPart(m, { life: R(0.9, 1.6), gravity: 20, vel: V3(R(-9, 9) + away * 3, R(3, 11), R(-12, 7)), spin: spin(20) });
        }
        for (let i = 0; i < (low ? 8 : 22); i++) {   // 불꽃
            const m = new THREE.Mesh(FX_BALL, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd166 : 0xff8a3d, transparent: true }));
            m.userData.base = R(0.05, 0.13); m.scale.setScalar(m.userData.base); m.position.copy(at);
            addPart(m, { ownMat: true, life: 0.6, gravity: 12, fadeFrom: 0.15, vel: V3(R(-10, 10) + away * 6, R(2, 10), R(-9, 7)), floor: false });
        }
        const w = new THREE.Group(); w.add(new THREE.Mesh(TYRE, CARMAT.tire), new THREE.Mesh(HUB, CARMAT.rim)); w.position.copy(at); w.children[0].castShadow = true;   // 통통 굴러가는 바퀴
        w.material = GLASS;   // addPart가 보는 재질 자리 (사라질 때 흐려지지 않음)
        addPart(w, { life: 3.4, gravity: 22, vel: V3(away * R(5, 8), R(8, 11), R(-14, -8)), spin: V3(-16, 0, 0) });
        const fl = new THREE.Mesh(FX_BALL, new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.9 }));   // 섬광 (느린 화면이라 아주 짧게)
        fl.userData.base = 0.45; fl.scale.setScalar(0.45); fl.position.copy(at); addPart(fl, { ownMat: true, life: 0.035, grow: 2.2, growTime: 0.03, fadeFrom: 0.004, baseOpacity: 0.9, floor: false });
    }

    /* ---- 소리 ---- */
    function sound(K, heavy) {
        thump(heavy ? 0.6 : 0.4, heavy ? 110 : 150, heavy ? 28 : 40, 0.9); noiseBurst(0.5, 5200, 260, 0.55 * K);
        Juice.hiss(1700, 620, 0.32, 0.5, 0, 3); Juice.tone(310, 170, 0.26, 0.12, 'square');                       // 쇠가 우그러짐
        for (let i = 0; i < 7; i++) Juice.tone(R(2600, 5200), R(2200, 3000), 0.14, 0.05, 'sine', 0.1 + i * R(0.04, 0.09), R(-0.6, 0.6));   // 유리가 쨍그랑
        Juice.hiss(6200, 3600, 0.5, 0.16, 0, 1, 0.09);
    }

    /* ---- 부딪힘 (11-effects.js startCrash) ---- */
    function hit(e, pColor, eColor) {
        const m = player.meshGroup, me = body(m, player.width, player.length), it = body(e.meshGroup, e.width, e.length);
        const fromAir = gameTime - player.landAt < 0.12, dx = it.x - me.x, half = (me.width + it.width) / 2, off = clamp(dx / half, -1, 1);
        const side = Math.abs(off) > 0.12 ? Math.sign(off) : (Math.random() < 0.5 ? -1 : 1), o = Math.abs(off);   // side = 상대가 있는 쪽
        const deep = it.z + it.length / 2 - (me.z - me.length / 2);                                              // 앞뒤로 파고든 깊이
        const flank = o > 0.3 && deep > 1.8 && (player.targetX - me.x) * side > 0.4;                             // 옆 차선 차의 옆구리를 받음
        const bus = !!e.noJump, mine = CAR_DB[currentCarIndex].model === 'santafe' ? 1.4 : 1, mass = bus ? 9 : e.kind === 'bike' ? 0.45 : it.width > 2.55 ? 1.4 : 1;
        const a = mass / (mass + mine), b = 1 - a, K = clamp(roadSpeed / 190, 0.7, 1.15);                        // a = 내가 튕기는 몫, b = 상대 몫
        // 겹친 만큼 떼어 놓고 시작 (섬광에 가려 안 보임). 버스는 안 밀림
        if (flank) { const lap = half * 0.96 - Math.abs(dx); if (lap > 0) { me.x -= side * lap * (bus ? 1 : 0.5); if (!bus) it.x += side * lap * 0.5; } }
        else { const lap = deep - 0.35; if (lap > 0) { if (bus) me.z += Math.min(lap, 1.2); it.z -= bus ? Math.max(0, lap - 1.2) : lap; } }
        if (flank) {
            me.vx = -side * (3 + 9 * a) * K; me.vy = 3.4 + 2.5 * a; me.vz = 1.5; me.wz = side * (1.5 + 2.5 * a); me.wy = -side * (2 + 5 * a);
            it.vx = side * 13 * b * K; it.vy = 6 * b; it.vz = -(3 + 8 * b); it.wz = -side * 4 * b; it.wy = -side * 6 * b;
        } else {
            me.vx = -side * o * 7 * a * K; me.vy = 3.6 + 3.4 * a; me.vz = (bus ? 5 : 2 + 5 * a) * K; me.wx = -(0.7 + 1.3 * a); me.wy = -side * (0.8 + 9 * o * a); me.wz = side * o * 3;   // 꽁무니가 들림
            it.vx = side * o * 10 * b * K; it.vy = 9 * b; it.vz = -(1.5 + 19 * b) * K; it.wx = -1.8 * b; it.wy = -side * (0.4 + 9 * o) * b; it.wz = -side * o * 3 * b;
        }
        if (fromAir) { me.vy += 3; it.vy *= 0.5; }
        const land = q => { thump(0.22, 95, 38, 0.5); Juice.hiss(900, 260, 0.2, 0.24, 0, 0.8); Juice.kick(0, -0.12); for (let i = 0; i < 14; i++) { const t = i / 14 * 6.28; Juice.puff(q.x + Math.cos(t) * q.width * 0.6, 0.2, q.z + Math.sin(t) * q.length * 0.4, Math.cos(t) * R(4, 8), R(0.5, 2), Math.sin(t) * R(3, 6), R(0.8, 1.4), R(0.4, 0.7)); } };
        me.onLand = land; if (!bus) it.onLand = land;
        const at = flank ? new THREE.Vector3(me.x + side * me.width / 2, 0.9, me.z - me.length * 0.2) : new THREE.Vector3((me.x + it.x) / 2, 0.95, me.z - me.length / 2);
        W = { t: 0, sim: 0, smoke: 0, next: 0, me, it, bus, side, cam: camera.position.clone(), look: camera.quaternion.clone(), aim: at.clone() };
        me.squash = flank ? 0 : 0.2; it.squash = flank || bus ? 0 : 0.1; put(me); put(it);
        Juice.smokeColor(0xb4b9c0); debris(at, -side * (flank ? 1 : o), K, pColor, eColor);
        Juice.kick(flank ? -side * 0.75 * K : -side * o * 0.5 * K, bus ? 0.65 : 0.5 * K); shake = 0.22;
        flashScreen('#ffffff', 0.42, 0.28); sound(K, bus);
        if (navigator.vibrate) try { navigator.vibrate([70, 30, 130]); } catch (er) {}
    }
    const qa = new THREE.Quaternion(), qm = new THREE.Matrix4(), eye = new THREE.Vector3(), tgt = new THREE.Vector3(), roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
    function pose(k) {   // 카메라가 사고 쪽으로 다가가며 살짝 기움
        const c = Juice.calm ? 0 : k; if (!c) return;
        eye.copy(W.cam); eye.x += (W.aim.x - eye.x) * 0.35; eye.y -= 1.9; eye.z -= 2.4;
        camera.position.lerpVectors(W.cam, eye, c);
        tgt.set(W.aim.x, 0.8, W.aim.z - 5); qm.lookAt(eye, tgt, camera.up); qa.setFromRotationMatrix(qm).multiply(roll.setFromAxisAngle(Z, W.side * 0.05));
        camera.quaternion.copy(W.look).slerp(qa, c);
    }
    function step(dt) {
        W.sim += dt; W.me.squash *= Math.exp(-14 * dt); W.it.squash *= Math.exp(-14 * dt);
        for (let left = dt; left > 1e-6; left -= 1 / 120) { const h = Math.min(left, 1 / 120); move(W.me, h); move(W.it, h); if (W.me.z > 4.5) W.me.z = 4.5; }   // 카메라에 너무 붙지 않게
    }
    // 12-background-update.js가 CRASH 동안 매 프레임 (updateCrash 대신)
    function tick(realDt) {
        crash.t += realDt; const t = crash.t, slow = t < HOLD ? 0.004 : t < 0.7 ? 0.27 : 0.27 + 0.45 * Math.min(1, (t - 0.7) / 0.4), dt = realDt * slow;
        crash.fxSlow = slow;
        roadSpeed *= Math.exp(-5.5 * dt); roadOffset += roadSpeed * dt; markersGroup.position.z = roadOffset % 15; scrollEnvironment(roadSpeed * dt);
        enemies.forEach(e => { if (e !== crash.enemy) e.meshGroup.position.z += (roadSpeed - e.speed) * dt; });
        step(dt);   // 네온은 scrollEnvironment가 내 차 각도를 만지므로 그 뒤에
        const k = clamp((t - HOLD) / 0.55, 0, 1); pose(1 - Math.pow(1 - k, 3));
        if (t > END) { crash = null; onGameOver(); }
    }

    /* ---- 보험: 상대 차를 가까운 길 밖·뒤쪽으로 날려서 앞을 안 가림 ---- */
    function shield(e) {
        const p = player.meshGroup.position, b = body(e.meshGroup, e.width, e.length), dx = b.x - p.x, big = !!e.noJump;
        const s = Math.abs(dx) > 0.8 ? Math.sign(dx) : p.x > 0 ? 1 : -1;
        b.vx = s * (big ? 34 : 30); b.vy = big ? 9 : 13; b.vz = 16; b.wz = -s * (big ? 3 : 8); b.wy = -s * (big ? 2 : 6); b.wx = 2; thrown.push({ b, t: 0 });
        const n = hiMode ? 26 : 10;
        for (let i = 0; i < n; i++) {   // 보호막 조각: 차를 감싼 모양에서 사방으로
            const a = i / n * Math.PI * 2, u = R(0.1, 1), c = Math.cos(a) * Math.sqrt(1 - u * u * 0.7), z = Math.sin(a) * Math.sqrt(1 - u * u * 0.7);
            const m = flat(MINT, R(0.2, 0.5), 0.03, R(0.2, 0.5)); m.position.set(p.x + c * 1.8, 0.4 + u * 1.9, p.z + z * 2.9); m.rotation.set(R(0, 3), R(0, 3), R(0, 3));
            addPart(m, { life: R(0.35, 0.7), gravity: 16, vel: new THREE.Vector3(c * R(7, 13), R(2, 7), z * R(5, 9) + 6), spin: new THREE.Vector3(R(-12, 12), R(-12, 12), R(-12, 12)) });
        }
        const bub = new THREE.Mesh(FX_BALL, new THREE.MeshBasicMaterial({ color: 0x8ff0c8, transparent: true, opacity: 0.4, depthWrite: false }));
        bub.userData.base = 2.2; bub.scale.setScalar(2.2); bub.position.set(p.x, 0.9, p.z); addPart(bub, { ownMat: true, life: 0.28, grow: 0.7, growTime: 0.28, fadeFrom: 0, baseOpacity: 0.4, floor: false });
        Juice.kick(-s * 0.3, 0.16); Juice.bump(-s);
        thump(0.3, 170, 55, 0.6); Juice.hiss(1500, 500, 0.24, 0.35, s * 0.4, 1.5); Juice.hiss(7000, 3800, 0.4, 0.2, 0, 1);
        [0, 0.05, 0.09, 0.15].forEach((t, i) => Juice.tone([1960, 2637, 3136, 3951][i], [1900, 2500, 3000, 3700][i], 0.3, 0.07, 'sine', t));
        if (navigator.vibrate) try { navigator.vibrate([40, 30, 40]); } catch (er) {}
    }
    const drop = q => { q.b.o.rotation.set(0, 0, 0); q.b.o.scale.set(1, 1, 1); removeCar(q.b.o); };
    // gameLoop가 매 프레임: 날아가는 차 · 결과가 뜬 뒤 마저 멈추기 · 연기
    function frame(dt) {
        const over = gameState === 'GAMEOVER', on = over || gameState === 'CRASH';
        if (gameState !== 'PLAYING' && !on) { thrown.forEach(drop); thrown = []; W = null; return; }
        if (thrown.length) {
            const d = gameState === 'PLAYING' ? dt * player.timeScale : on && crash ? dt * crash.fxSlow : dt;
            thrown = thrown.filter(q => { q.t += d; const b = q.b; b.x += b.vx * d; b.y += b.vy * d; b.vy -= 20 * d; b.z += b.vz * d; b.rx += b.wx * d; b.ry += b.wy * d; b.rz += b.wz * d; put(b); if (q.t < 0.9 && b.z < 14) return true; drop(q); return false; });
        }
        if (!W || !on) return;
        if (over && W.sim < 3) step(dt * 0.8);
        W.t += dt;
        if (W.t > 0.35 && W.t < 6 && (W.next -= dt) <= 0) {   // 보닛에서 피어오르는 연기 (점점 옅게)
            W.next = 0.05 + W.t * 0.03; const m = W.me, c = Math.cos(m.ry), s = Math.sin(m.ry), f = -m.length * 0.36;
            Juice.puff(m.x + s * f + R(-0.4, 0.4), m.y + 1, m.z + c * f + R(-0.3, 0.3), R(-0.6, 0.6), R(2.6, 4.4), R(-4, -2), R(0.7, 1.2), R(0.8, 1.4));
        }
    }
    return { on: Juice.on, hit, tick, shield, frame, get state() { return W && { me: W.me, it: W.it, bus: W.bus }; }, get flying() { return thrown.length; } };
})();
