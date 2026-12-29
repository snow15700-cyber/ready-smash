/* 12b-juice.js — 차선 변경·점프·착지의 손맛 (12/29, docs/dev/commute/juice.md)
   ⚠️ 보기만 하는 것: 차의 옆 자리(position.x)·점프 시간·차 폭은 절대 건드리지 않음 → 부딪힘·유령 차·서버 확인 그대로.
      바꾸는 것 = 내 차의 기울기(rotation)·눌림(scale)·기운 만큼 살짝 들기(position.y, 부딪힘에 안 쓰임)·먼지·소리·카메라 높이
   네온 출근길은 차선 변경 연출이 따로 있어(21-gaiden.js feel) 점프·착지만.
   견주어 보기: 주소 뒤 ?juice=0 = 예전 모습 */
const Juice = (function () {
    const on = !/[?&]juice=0/.test(location.search);
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 차마다 느낌. yaw 머리 돌리기 · roll 쏠림 (라디안) · hold 핸들을 잡고 있는 시간(초) · w 출렁이는 빠르기 · z 출렁임이 잦아드는 정도(작을수록 오래)
    const BASE = { yaw: 0.26, roll: 0.27, hold: 0.12, w: 21, z: 0.32, squash: 1 };
    const FEEL = {
        santafe: { yaw: 0.22, roll: 0.32, hold: 0.14, w: 17, z: 0.28, squash: 1.2 },             // 키 큰 SUV: 묵직하게 더 쏠림
        pony: { yaw: 0.28, roll: 0.24, hold: 0.1, w: 25, z: 0.34 },                              // 가벼운 해치백: 톡톡
        sonata: { yaw: 0.46, roll: 0.2, hold: 0.2, w: 16, z: 0.34, drift: true },                // 드리프트: 몸은 먼저 가고 꼬리가 미끄러짐
        grandeur: { yaw: 0.22, roll: 0.24, hold: 0.14, w: 17, z: 0.38 },
        sleigh: { yaw: 0.22, roll: 0.22, hold: 0.14, w: 16, z: 0.4, squash: 0.5 }
    };
    const DUST = { morning: 0xc9d2da, evening: 0xe2b48c, night: 0xd9c7a0, gaiden: 0x9a8fd0 };

    /* ---- 용수철 ---- */
    const spring = () => ({ x: 0, v: 0 });
    function pull(s, to, w, z, dt) {   // 끊겨도 튀지 않게 잘게 나눠서
        for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) {
            const h = Math.min(left, 1 / 120);
            s.v += ((to - s.x) * w * w - 2 * z * w * s.v) * h; s.x += s.v * h;
        }
    }
    const limit = (v, top) => top * Math.tanh(v / top);
    const yaw = spring(), roll = spring(), pitch = spring(), sq = spring(), cam = spring(), kx = spring(), ky = spring();   // kx·ky = 부딪힌 쪽으로 밀리는 화면
    let steer = 0, held = 0, lastX = null, wasUp = false, glided = false;
    function rest() { [yaw, roll, pitch, sq, cam].forEach(s => { s.x = s.v = 0; }); steer = held = 0; lastX = null; wasUp = glided = false; }

    /* ---- 먼지: 점 묶음 하나 = 그리기 1번. 그래픽 '낮음'이면 없음 ---- */
    const N = 90, P = new Float32Array(N * 3).fill(-999), A = new Float32Array(N), S = new Float32Array(N);
    const V = new Float32Array(N * 3), life = new Float32Array(N), full = new Float32Array(N);
    let next = 0, alive = 0, dustX = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('a', new THREE.BufferAttribute(A, 1)); geo.setAttribute('s', new THREE.BufferAttribute(S, 1));
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, h: { value: 800 } },
        vertexShader: 'attribute float a; attribute float s; uniform float h; varying float vA; void main(){ vA=a; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=s*h/max(1.,-p.z); }',
        fragmentShader: 'uniform vec3 c; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=1.-smoothstep(.25,1.,d); gl_FragColor=vec4(c,vA*k); }'
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts);
    function puff(x, y, z, vx, vy, vz, size, sec) {
        if (!hiMode) return;
        const i = next; next = (next + 1) % N;
        P.set([x, y, z], i * 3); V.set([vx, vy, vz], i * 3); S[i] = size; life[i] = full[i] = sec; alive = Math.max(alive, sec);
    }
    function tickDust(dt) {
        pts.visible = hiMode;
        if (alive <= 0) return;
        alive -= dt;
        const drag = Math.exp(-3.2 * dt);
        for (let i = 0; i < N; i++) {
            if (life[i] <= 0) continue;
            life[i] -= dt;
            if (life[i] <= 0) { A[i] = 0; P[i * 3 + 1] = -999; continue; }
            V[i * 3] *= drag; V[i * 3 + 1] *= drag; V[i * 3 + 2] += 9 * dt;   // 차 뒤로 끌려감
            for (let k = 0; k < 3; k++) P[i * 3 + k] += V[i * 3 + k] * dt;
            S[i] += 1.6 * dt; const k = life[i] / full[i]; A[i] = 0.5 * k * Math.min(1, (1 - k) * 8);
        }
        ['position', 'a', 's'].forEach(k => { geo.attributes[k].needsUpdate = true; });
    }
    const R = (a, b) => a + Math.random() * (b - a);
    let owe = 0;
    function tyreDust(dir, drift, dt) {   // 미끄러지는 동안 뒷바퀴 둘에서 이어서 → 지나온 자리를 따라 줄이 남음
        const m = player.meshGroup.position, from = m.x - dir * Math.min(3, Math.abs(m.x - dustX)); owe += (drift ? 130 : 95) * dt;
        for (; owe >= 1; owe--) puff(R(Math.min(from, m.x), Math.max(from, m.x)) + (Math.random() < 0.5 ? -1 : 1) * player.width * 0.4, 0.2, m.z + player.length * R(0.32, 0.42), -dir * R(0.5, 4), R(0.5, 1.8), R(0.5, 4), R(0.35, 0.75), R(0.25, 0.5));
        dustX = m.x;
    }
    function landDust(n) {   // 바퀴 네 개 둘레로 둥글게
        const m = player.meshGroup.position;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + R(-0.1, 0.1), c = Math.cos(a), s = Math.sin(a); puff(m.x + c * player.width * 0.55, 0.2, m.z + s * player.length * 0.42, c * R(6, 11), R(0.5, 2), s * R(3, 7), R(0.7, 1.3), R(0.35, 0.65)); }
    }

    /* ---- 소리 (모두 코드로 만든 짧은 소리). 차선 변경은 자주 나므로 작게, 매번 높이를 조금 다르게 ---- */
    let noise = null;
    function hiss(from, to, sec, vol, pan, q, wait = 0) {
        if (!actx || isMuted) return;
        try {
            if (!noise) { noise = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
            const t = actx.currentTime + wait, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
            src.buffer = noise; f.type = 'bandpass'; f.Q.value = q;
            f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + sec);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.025); g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
            src.connect(f); f.connect(g); let out = g;
            if (actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
            out.connect(sfxGain || masterGain); src.start(t, Math.random() * 0.5); src.stop(t + sec + 0.02);
        } catch (e) {}
    }
    function tone(from, to, sec, vol, type, wait = 0, pan = 0) {
        if (!actx || isMuted) return;
        try {
            const t = actx.currentTime + wait, o = actx.createOscillator(), g = actx.createGain();
            o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + sec);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
            o.connect(g); let out = g; if (pan && actx.createStereoPanner) { out = actx.createStereoPanner(); out.pan.value = pan; g.connect(out); }
            out.connect(sfxGain || masterGain); o.start(t); o.stop(t + sec + 0.02);
        } catch (e) {}
    }

    /* ---- 매 프레임: 달리는 동안만 (12-background-update.js가 차를 옮긴 뒤 부름) ---- */
    function car(dt) {
        const m = player.meshGroup, model = CAR_DB[currentCarIndex].model, F = Object.assign({}, BASE, FEEL[model]);
        const neon = selectedTheme === 'gaiden', up = player.isJumping, light = model === 'sleigh';
        // 차선 변경
        if (lastX !== null && player.targetX !== lastX && !neon) {
            const dir = player.targetX > lastX ? 1 : -1, v = R(0.92, 1.1);
            steer = dir; held = F.hold;
            hiss(800 * v, 2400 * v, 0.2, 0.2, dir * 0.45, 1.3);
            dustX = m.position.x; owe = 0;
            if (!up && F.drift) hiss(2900 * v, 2100 * v, 0.3, 0.1, dir * 0.3, 9);   // 드리프트 = '끼익' 조금
        }
        lastX = player.targetX;
        if (steer && !up && !neon) tyreDust(steer, F.drift, dt);
        if ((held -= dt) <= 0) steer = 0;   // 핸들을 놓으면 용수철이 반대로 한 번 출렁
        if (!neon) {
            pull(yaw, -steer * F.yaw, F.w * 1.15, F.drift ? 0.4 : 0.6, dt); pull(roll, -steer * F.roll, F.w, F.z, dt);
            m.rotation.y = limit(yaw.x, 0.5); m.rotation.z = limit(roll.x, 0.36);   // 빠르게 연타해도 너무 꺾이지 않게
        }
        // 점프: 앞이 들리며 뜸 → 내려올 때 앞이 숙음 → 닿으면 눌렸다 튀어 오름
        if (up && !wasUp) { sq.v += 2.6 * F.squash; hiss(500, 1500, 0.26, 0.16, 0, 1); tone(150, 330, 0.2, 0.13, 'triangle'); landDust(8); }
        if (up && player.isGliding) glided = true;
        if (!up && wasUp) {
            const hard = glided ? 0.55 : 1; glided = false;
            sq.v = -5.2 * F.squash * hard; pitch.v -= 2.2 * hard; cam.v = -9 * hard;
            tone(120, 42, 0.2, 0.5 * hard, 'sine'); hiss(900, 260, 0.2, 0.26 * hard, 0, 0.8); landDust(22);
            if (navigator.vibrate) try { navigator.vibrate(18); } catch (e) {}
        }
        wasUp = up;
        const rise = up ? Math.cos(Math.max(0, 1 - player.jumpTimer) * Math.PI) : 0;   // 1 = 막 뜸, -1 = 닿기 직전
        pull(pitch, up ? (rise > 0 ? 0.24 : 0.12) * rise : 0, up ? 11 : 17, up ? 0.9 : 0.4, dt);
        if (!light) m.rotation.x = pitch.x;                       // 눈썰매는 원래 있던 활강 자세 그대로
        pull(sq, 0, 21, 0.36, dt); squeeze();
        // 기울면 한쪽 바퀴가 길에 파묻히므로 그만큼 들어 줌
        if (!up) m.position.y = neon ? 0 : Math.abs(Math.sin(m.rotation.z)) * player.width * 0.36 + (light ? 0 : Math.abs(Math.sin(m.rotation.x)) * player.length * 0.3);
    }
    function squeeze() {
        const y = Math.max(0.78, Math.min(1.14, 1 + sq.x)), w = 1 / Math.sqrt(y);
        player.meshGroup.scale.set(w, y, w);
    }
    let was = '';
    function frame(dt) {   // gameLoop가 매 프레임: 먼지 · 카메라 · 달리기가 끝난 뒤 제 모양으로
        if (!on) return;
        const st = gameState === 'PLAYING';
        if (st && was !== 'P') { mat.uniforms.c.value.setHex(DUST[selectedTheme] || 0xcccccc); mat.uniforms.h.value = renderer.domElement.height * 0.75; }
        if (!st && was === 'P' && player.meshGroup) { rest(); player.meshGroup.scale.set(1, 1, 1); }
        was = st ? 'P' : '';
        if (gameState === 'COUNTDOWN' || gameState === 'LOBBY') kx.x = kx.v = ky.x = ky.v = 0;
        pull(kx, 0, 34, 0.17, dt); pull(ky, 0, 38, 0.17, dt);
        if (st) pull(cam, 0, 17, 0.42, dt);
        tickDust(dt);
    }
    if (!on) scene.remove(pts);
    // 화면을 (x, y)만큼 밀었다가 출렁이며 돌아오게 (12c-wreck.js)
    function kick(x, y) { kx.x += x * 0.5; kx.v += x * 22; ky.x += y * 0.5; ky.v += y * 24; }
    function nudge(v) { roll.v += v; }   // 살짝 떨림 (스침)
    function bump(dir) { roll.v += dir * -3; sq.v -= 2.4; }   // 달리는 중 한 번 휘청 (보험)
    const lim = v => on && !calm ? Math.max(-1, Math.min(1, v)) : 0;
    return { on, calm, car, frame, kick, bump, nudge, puff, hiss, tone, smokeColor(c) { mat.uniforms.c.value.setHex(c); },
        get camX() { return lim(kx.x); }, get camY() { return lim(ky.x + Math.max(-0.45, Math.min(0.2, cam.x))); }, get state() { return { yaw: yaw.x, roll: roll.x, pitch: pitch.x, sq: sq.x, cam: cam.x, steer }; } };
})();
