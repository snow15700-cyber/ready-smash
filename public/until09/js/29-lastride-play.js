/* 29-lastride-play.js — ❄️ 마지막 퇴근길 3단계 이야기 틀 (+ 2단계 시안 호환)
   - 기본(/until09/lastride.html): A 운전석 1인칭(눈높이 2.0m·4° 내려다봄) 이야기 플레이
   - ?mock=1 또는 ?view= / ?freeze=: 기존 2단계 시안 모드
   - ?fast=1: 구간·대기 시간 단축 / ?dev=1: 구간·엔딩 점프 시험 패널 */
(function () {
    const q = new URLSearchParams(location.search);
    const IS_MOCK = q.get('mock') === '1' || q.has('view') || q.has('freeze');
    const FAST = q.get('fast') === '1';
    const DEV = q.get('dev') === '1';
    const EYE = +(q.get('eye') || 2.0);
    const PITCH = +(q.get('pitch') || 4);
    const LO = q.get('lo') === '1';
    const VIEW = IS_MOCK ? (q.get('view') || 'a') : 'a';
    const FREEZE = q.get('freeze');
    if (q.get('ui') === '0') document.documentElement.classList.add('noui');

    const SCR = window.LR_SCRIPT;
    const STORAGE_ENDINGS = 'lastride_endings_v1';
    const STORAGE_MUTED = 'lastride_muted_v1';
    const $ = id => document.getElementById(id);

    /* ---------- 3D 장면 + A 운전석 ---------- */
    const canvas = $('gameCanvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LO });
    renderer.setPixelRatio(Math.min(devicePixelRatio, LO ? 1.25 : 1.75));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(VIEW === 'a' ? 64 : 70, 1, 0.05, 1200);
    scene.add(camera);
    function resize() {
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    resize();

    const world = buildLastRide(scene, { lo: LO, storyMode: !IS_MOCK });

    // 내 차 (B 시안용) + 헤드라이트 바닥 빛
    const me = lrCar('pony', 0x7a1f2b);
    scene.add(me.mesh);
    me.mesh.visible = VIEW === 'b';
    const beamTex = (() => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 256;
        const g = c.getContext('2d');
        const gr = g.createLinearGradient(0, 256, 0, 0);
        gr.addColorStop(0, 'rgba(255,244,214,0.55)');
        gr.addColorStop(0.5, 'rgba(255,244,214,0.22)');
        gr.addColorStop(1, 'rgba(255,244,214,0)');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(24, 256); g.lineTo(40, 256); g.lineTo(64, 0); g.lineTo(0, 0); g.closePath(); g.fill();
        return new THREE.CanvasTexture(c);
    })();
    const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 34).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    scene.add(beam);

    // A 운전석 (카메라에 붙임)
    const cab = new THREE.Group();
    camera.add(cab);
    cab.visible = VIEW === 'a';
    const cabMat = new THREE.MeshLambertMaterial({ color: 0x15171c });
    const cabMat2 = new THREE.MeshLambertMaterial({ color: 0x22252c });
    function box(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = cab) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
        parent.add(m); return m;
    }
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x7a1f2b, roughness: 0.4, metalness: 0.3 });
    lrSnowify(hoodMat);
    box(2.4, 0.14, 2.4, hoodMat, 0.42, -0.9, -2.8, 0.05);
    box(3.2, 0.42, 0.6, cabMat, 0.3, -0.7, -1.05);
    box(3.2, 0.05, 0.75, cabMat2, 0.3, -0.49, -1.2, 0.08);
    box(0.07, 1.7, 0.07, cabMat, -1.06, 0.12, -1.02, 0, 0, -0.3);
    box(0.07, 1.9, 0.07, cabMat, 1.62, 0.12, -1.32, 0, 0, 0.3);
    box(3.4, 0.12, 0.4, cabMat, 0.3, 0.66, -1.05);
    box(0.15, 0.04, 0.02, cabMat2, 0.32, 0.52, -1.0);

    const wheelGrp = new THREE.Group();
    wheelGrp.position.set(0, -0.56, -0.62);
    wheelGrp.rotation.x = -0.32;
    cab.add(wheelGrp);
    wheelGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 8, 32), cabMat2));
    box(0.2, 0.035, 0.03, cabMat2, 0, 0, 0, 0, 0, 0, wheelGrp);

    box(0.42, 0.1, 0.06, cabMat2, 0, -0.47, -0.98, -0.3);
    const glowLine = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.006), new THREE.MeshBasicMaterial({ color: 0x5cc8ff }));
    glowLine.position.set(0, -0.445, -0.95); glowLine.rotation.x = -0.3; cab.add(glowLine);

    // 대피소 고장 주황 경고등
    const warnLamp = new THREE.Mesh(
        new THREE.CircleGeometry(0.016, 12),
        new THREE.MeshBasicMaterial({ color: 0xff9a1f, fog: false })
    );
    warnLamp.position.set(-0.14, -0.432, -0.942);
    warnLamp.rotation.x = -0.3;
    warnLamp.visible = false;
    cab.add(warnLamp);

    // 와이퍼 2개
    const wipers = [-0.35, 0.75].map(x => {
        const piv = new THREE.Group(); piv.position.set(x, -0.47, -1.5); cab.add(piv);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.018, 0.02), cabMat);
        arm.position.x = 0.45; piv.add(arm); return piv;
    });

    // 거치대 폰
    const phoneCv = document.createElement('canvas'); phoneCv.width = 256; phoneCv.height = 480;
    const phoneTex = new THREE.CanvasTexture(phoneCv);
    const phone = new THREE.Group(); phone.position.set(0.4, -0.3, -0.72); phone.rotation.set(-0.08, -0.3, 0); cab.add(phone);
    phone.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.012), cabMat));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.226), new THREE.MeshBasicMaterial({ map: phoneTex, fog: false }));
    scr.position.z = 0.0065; phone.add(scr);
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), cabMat2);
    holder.position.set(0.4, -0.44, -0.76); cab.add(holder);

    function drawPhone(time, list) {
        const g = phoneCv.getContext('2d');
        g.fillStyle = '#0d1018'; g.fillRect(0, 0, 256, 480);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 58px Pretendard, sans-serif';
        g.fillText(time, 128, 92);
        g.font = '20px Pretendard, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.6)';
        g.fillText('12월 17일 목요일', 128, 122);
        g.textAlign = 'left';
        (list || []).slice(-2).forEach((m, i) => {
            const y = 150 + i * 160;
            g.fillStyle = 'rgba(255,255,255,0.16)';
            g.beginPath();
            if (g.roundRect) g.roundRect(10, y, 236, 148, 18); else g.rect(10, y, 236, 148);
            g.fill();
            g.fillStyle = m[0].includes('엄마') ? 'rgba(252,165,165,0.9)' : 'rgba(255,214,150,0.85)';
            g.font = '700 22px Pretendard, sans-serif';
            g.fillText(m[0], 24, y + 34);
            g.fillStyle = '#fff'; g.font = '700 28px Pretendard, sans-serif';
            const words = String(m[1]).split(' ');
            let line = '', ly = y + 74;
            words.forEach(w => {
                const t = line ? line + ' ' + w : w;
                if (g.measureText(t).width > 206) { g.fillText(line, 24, ly); ly += 34; line = w; }
                else line = t;
            });
            g.fillText(line, 24, ly);
        });
        phoneTex.needsUpdate = true;
    }

    function fmtClock(minsTotal) {
        const m = Math.max(0, Math.floor(minsTotal));
        return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    }

    /* =====================================================================
       모드 A: 2단계 시안 호환 (?mock=1 또는 ?view= / ?freeze=)
       ===================================================================== */
    if (IS_MOCK) {
        let STAGE = +(q.get('stage') || 1);
        if (!LR_STAGES[STAGE]) STAGE = 1;
        $('lr-mockbar').classList.remove('hidden');
        $('perf').classList.remove('hidden');
        $('hint').classList.remove('hidden');
        $('clock').classList.remove('hidden');
        $('lr-start').classList.add('hidden');
        $('lr-top-right').classList.add('hidden');

        const MSG = {
            1: [['♥', '나 집이야'], ['♥', '뉴스 봤지'], ['♥', '길 막히면 천천히 와. 나 어디 안 가']],
            2: [['♥', '라면 물 올려놓을까'], ['♥', '물 다 졸겠다 ㅎㅎ'], ['📞 엄마', '부재중 전화 2통']],
            3: [['♥', '입력 중…'], ['♥', '아니야 조심히 와'], ['♥', '근데 우리 내일 뭐 할까']],
            4: [['♥', '보여? 창밖에 눈'], ['♥', '엄청 예쁘다'], ['♥', '불 켜 놓을게. 멀리서도 보이게']]
        };
        const toast = $('toast');
        let lane = 1, px = LR_LANES[1], msgI = 0, msgT = 0, mins = 0, simT = 0;
        let last = performance.now(), fpsN = 0, fpsT = 0, fps = 0;

        function mockClock() {
            const [h, m] = LR_STAGES[STAGE].time.split(':').map(Number);
            return fmtClock(h * 60 + m + mins);
        }
        function showMockMsg() {
            const list = MSG[STAGE], m = list[msgI % list.length];
            if (VIEW === 'a') drawPhone(mockClock(), list.slice(0, (msgI % list.length) + 1).slice(-3));
            else {
                toast.querySelector('.h span').textContent = m[0];
                toast.querySelector('.m').textContent = m[1];
                toast.classList.remove('hide');
            }
        }
        if (VIEW === 'b') toast.classList.remove('hidden');
        $('frost').style.opacity = VIEW === 'a' ? (STAGE === 4 ? 1 : 0.35 + STAGE * 0.12) : 0;

        function go(k, v) { q.set(k, v); location.search = q; }
        document.querySelectorAll('[data-stage]').forEach(b => { b.classList.toggle('sel', +b.dataset.stage === STAGE); b.onclick = () => go('stage', b.dataset.stage); });
        document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('sel', b.dataset.view === VIEW); b.onclick = () => go('view', b.dataset.view); });
        const loB = document.querySelector('[data-lo]'); loB.classList.toggle('sel', LO); loB.onclick = () => go('lo', LO ? '0' : '1');
        addEventListener('keydown', e => {
            if (e.key === 'ArrowLeft' || e.key === 'a') lane = Math.max(0, lane - 1);
            if (e.key === 'ArrowRight' || e.key === 'd') lane = Math.min(3, lane + 1);
        });

        world.setStage(STAGE);
        showMockMsg();
        function stepMock(dt) {
            simT += dt;
            const speed = LR_STAGES[STAGE].speed;
            const slide = STAGE === 3 ? 2.2 : STAGE === 4 ? 2.6 : 7;
            px += (LR_LANES[lane] - px) * Math.min(1, dt * slide);
            me.mesh.position.set(px, 0, 0);
            me.mesh.rotation.y = (px - LR_LANES[lane]) * 0.04;
            beam.position.set(px, 0.03, -19);
            world.update(dt, speed, px, camera);
            mins += dt * 0.5;
            if ((msgT += dt) > 3.2) {
                msgT = 0; msgI++; showMockMsg();
                if (VIEW === 'b') setTimeout(() => toast.classList.add('hide'), 2600);
            }
            const wp = (simT % 2.4) / 0.9, a = wp < 1 ? Math.sin(wp * Math.PI) * 1.75 : 0;
            wipers[0].rotation.z = a; wipers[1].rotation.z = a;
            if (VIEW === 'a') {
                const sway = Math.sin(simT * 1.3) * 0.004;
                camera.position.set(px - 0.38, EYE + sway, 0.1);
                camera.lookAt(px - 0.38 + (LR_LANES[lane] - px) * 0.25, EYE - Math.tan(PITCH * Math.PI / 180) * 30, -30);
                camera.rotateZ((LR_LANES[lane] - px) * -0.006);
            } else {
                camera.position.set(px * 0.8, 8, 12);
                camera.lookAt(px * 0.8, 0, -20);
            }
        }
        function frameMock(now) {
            const dt = Math.min(0.05, (now - last) / 1000); last = now;
            if (FREEZE == null) stepMock(dt);
            $('clock').querySelector('.t').textContent = mockClock();
            renderer.render(scene, camera);
            fpsN++; fpsT += dt;
            if (fpsT > 0.5) {
                fps = fpsN / fpsT; fpsN = 0; fpsT = 0;
                const i = renderer.info.render;
                $('perf').textContent = `${fps.toFixed(0)} fps · 그리기 ${i.calls}번 · 삼각형 ${(i.triangles / 1000).toFixed(1)}k`;
            }
            requestAnimationFrame(frameMock);
        }
        if (FREEZE != null) {
            const n = Math.round(+FREEZE * 30);
            for (let i = 0; i < n; i++) stepMock(1 / 30);
        }
        requestAnimationFrame(frameMock);
        window.__lr = { world, scene, camera, renderer, step: stepMock, mode: 'mock' };
        return;
    }

    /* =====================================================================
       모드 B: 3단계 이야기 틀 (기본)
       ===================================================================== */
    let audioCtx = null;
    let muted = false;
    try { muted = localStorage.getItem(STORAGE_MUTED) === '1'; } catch (e) {}

    function ensureAudio() {
        if (!audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) try { audioCtx = new AC(); } catch (e) {}
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
    }
    function updateMuteIcon() {
        $('lr-mute').textContent = muted ? '🔇' : '🔊';
    }
    function toggleMute() {
        muted = !muted;
        try { localStorage.setItem(STORAGE_MUTED, muted ? '1' : '0'); } catch (e) {}
        updateMuteIcon();
    }
    updateMuteIcon();
    $('lr-mute').onclick = () => { ensureAudio(); toggleMute(); };

    function tone(freq, dur, type = 'sine', gain = 0.05, delay = 0, freqEnd = null) {
        if (muted || !audioCtx) return;
        const t = audioCtx.currentTime + delay;
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (freqEnd != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(t); o.stop(t + dur + 0.02);
    }
    const playMsgSfx = () => { tone(587, 0.14, 'sine', 0.045, 0); tone(880, 0.2, 'sine', 0.035, 0.09); };
    const playSendSfx = () => { tone(440, 0.07, 'triangle', 0.03, 0, 560); };
    const playRingSfx = () => { tone(520, 0.12, 'triangle', 0.04, 0); tone(520, 0.12, 'triangle', 0.04, 0.18); };
    function playCrashSfx() {
        if (muted || !audioCtx) return;
        tone(110, 0.28, 'sawtooth', 0.09, 0, 38);
        try {
            const len = Math.floor(audioCtx.sampleRate * 0.22);
            const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
            const src = audioCtx.createBufferSource(); src.buffer = buf;
            const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
            const g = audioCtx.createGain(); g.gain.value = 0.14;
            src.connect(lp); lp.connect(g); g.connect(audioCtx.destination);
            src.start();
        } catch (e) {}
    }

    /* ---------- 엔딩 모음 (localStorage) ---------- */
    function loadCollection() {
        try {
            const arr = JSON.parse(localStorage.getItem(STORAGE_ENDINGS) || '[]');
            return Array.isArray(arr) ? arr.filter(n => [1, 2, 3, 4].includes(n)) : [];
        } catch (e) { return []; }
    }
    function saveEndingCollected(n) {
        const set = new Set(loadCollection());
        set.add(n);
        const arr = [...set].sort((a, b) => a - b);
        try { localStorage.setItem(STORAGE_ENDINGS, JSON.stringify(arr)); } catch (e) {}
        return arr;
    }

    /* ---------- 게임 상태 ---------- */
    const state = {
        phase: 'START',
        stage: 1,
        route: 'home',      // 'home' | 'shelter' | 'parents'
        honest: 0,
        mom: 'ignore',      // 'call' | 'text' | 'ignore'
        momLove: false,
        item: 'none',       // 'hotpack' | 'choco' | 'tangerine' | 'none'
        penaltyMins: 0,
        crashIdx: 0,
        driveT: 0,
        driveDur: 50,
        speed: 0,
        targetSpeed: 0,
        lane: 1,
        px: LR_LANES[1],
        jumpY: 0,
        isJumping: false,
        jumpT: 0,
        jumpsLeft: 2,
        invuln: 0,
        hitShake: 0,
        hitSlow: 0,
        wipersStopped: false,
        wiperAngle: 0,
        curMin: 18 * 60 + 10,
        lastPhoneStr: '',
        phoneMsgs: [],      // 3D 거치대 폰용 최근 문자
        thread: [],         // 빨간불 폰 대화 기록 [{ cls, who, text }]
        endingId: null,
        callTimerSec: 48 * 60 + 12,
        callTimerId: null,
        breakingDown: false
    };

    /* ---------- 중앙 타이머 스케줄러 (리플레이 시 좀비 타이머 방지) ---------- */
    let runId = 0;
    let activeWait = null;
    let activeTimers = new Set();
    let notifTimer = null;
    let subTimer = null;
    let simT = 0;
    let lastNow = performance.now();
    let driveResolve = null;

    function abortRun() {
        runId++;
        activeTimers.forEach(id => clearTimeout(id));
        activeTimers.clear();
        if (activeWait) { const fn = activeWait; activeWait = null; fn(false); }
        if (driveResolve) { const fn = driveResolve; driveResolve = null; fn(false); }
        if (state.callTimerId) { clearInterval(state.callTimerId); state.callTimerId = null; }
        clearTimeout(notifTimer);
        clearTimeout(subTimer);
    }

    function wait(ms, skippable = true, minFastMs = 90) {
        const myRun = runId;
        const dur = FAST ? Math.max(minFastMs, Math.round(ms * 0.25)) : ms;
        return new Promise(resolve => {
            let done = false;
            const finish = (ok) => {
                if (done) return;
                done = true;
                activeTimers.delete(tid);
                if (activeWait === skipFn) activeWait = null;
                resolve(ok && myRun === runId);
            };
            const skipFn = (ok = true) => finish(ok);
            const tid = setTimeout(() => finish(true), dur);
            activeTimers.add(tid);
            if (skippable) activeWait = skipFn;
        });
    }

    function skipWait() {
        if (activeWait) {
            const fn = activeWait;
            activeWait = null;
            fn(true);
        }
    }

    /* ---------- UI 도우미 ---------- */
    const OVERLAYS = ['lr-start', 'lr-prologue', 'lr-title', 'lr-phone', 'lr-call', 'lr-sign', 'lr-store', 'lr-shutter', 'lr-ending', 'lr-result'];
    function hideOverlays() {
        OVERLAYS.forEach(id => $(id).classList.add('hidden'));
        $('lr-white').classList.remove('on');
    }
    function setHudVisible(v) {
        $('clock').classList.toggle('hidden', !v);
        $('lr-stage-bar').classList.toggle('hidden', !v);
        $('lr-controls').classList.toggle('hidden', !v);
    }
    function refreshJumpsUI() {
        const box = $('lr-jumps');
        box.innerHTML = '';
        for (let i = 0; i < 2; i++) {
            const d = document.createElement('span');
            d.className = 'lr-jdot' + (i >= state.jumpsLeft ? ' used' : '');
            d.textContent = 'J';
            box.appendChild(d);
        }
    }
    function updateClockUI(forcePhone = false) {
        const s = fmtClock(state.curMin);
        $('clock').querySelector('.t').textContent = s;
        if (forcePhone || s !== state.lastPhoneStr) {
            state.lastPhoneStr = s;
            drawPhone(s, state.phoneMsgs);
        }
    }
    function pushPhoneCard(who, text) {
        state.phoneMsgs.push([who, text]);
        if (state.phoneMsgs.length > 6) state.phoneMsgs.shift();
        drawPhone(fmtClock(state.curMin), state.phoneMsgs);
    }
    function showNotif(who, text, opts = {}) {
        const el = $('lr-notif');
        el.classList.remove('hide', 'missed');
        if (opts.missed) el.classList.add('missed');
        el.querySelector('.h span').textContent = who;
        el.querySelector('.h time').textContent = fmtClock(state.curMin);
        const msgEl = el.querySelector('.m');
        if (opts.typing) {
            msgEl.innerHTML = '<span class="lr-dots"><span></span><span></span><span></span></span> 입력 중…';
        } else {
            msgEl.textContent = text;
            pushPhoneCard(who, text);
            if (!opts.silent) { opts.missed ? playRingSfx() : playMsgSfx(); }
        }
        clearTimeout(notifTimer);
        notifTimer = setTimeout(() => el.classList.add('hide'), opts.dur || 3800);
    }
    function hideNotif() {
        clearTimeout(notifTimer);
        $('lr-notif').classList.add('hide');
    }
    function showSub(text, kind = 'radio', dur = 4400) {
        const el = $('lr-sub');
        el.className = kind;
        el.textContent = kind === 'radio' ? `📻 ${text}` : text;
        clearTimeout(subTimer);
        if (dur > 0) subTimer = setTimeout(() => el.classList.add('hide'), dur);
    }
    function hideSub() {
        clearTimeout(subTimer);
        $('lr-sub').classList.add('hide');
    }
    function popPenalty() {
        const p = $('clock-pen');
        p.classList.remove('pop');
        void p.offsetWidth;
        p.classList.add('pop');
    }

    function addThreadMsg(targetEl, cls, who, text, id) {
        const div = document.createElement('div');
        div.className = 'lr-cmsg ' + cls;
        if (id) div.dataset.mid = id;
        if (cls === 'sys') {
            div.textContent = text;
        } else {
            if (who && cls !== 'me') {
                const b = document.createElement('span');
                b.className = 'who';
                b.textContent = who;
                div.appendChild(b);
            }
            const t = document.createElement('span');
            t.textContent = text;
            div.appendChild(t);
        }
        targetEl.appendChild(div);
        targetEl.scrollTop = targetEl.scrollHeight;
        return div;
    }
    function addTypingBubble(targetEl, who) {
        const div = document.createElement('div');
        div.className = 'lr-cmsg typing-bubble';
        div.innerHTML = `<span class="who">${who}</span><span class="lr-dots"><span></span><span></span><span></span></span> 입력 중…`;
        targetEl.appendChild(div);
        targetEl.scrollTop = targetEl.scrollHeight;
        return div;
    }

    function updateStartCollection() {
        const col = loadCollection();
        $('lr-start-col').textContent = `엔딩 모음 ${col.length}/4`;
    }

    /* ---------- 입력: 차선 · 점프 · 스와이프 ---------- */
    function moveLane(dir) {
        if (state.phase !== 'DRIVE' || state.breakingDown) return;
        state.lane = Math.max(0, Math.min(3, state.lane + dir));
    }
    function triggerJump() {
        if (state.phase !== 'DRIVE' || state.breakingDown || state.stage === 4) return;
        if (state.isJumping || state.jumpsLeft <= 0) return;
        state.isJumping = true;
        state.jumpT = 0;
        state.jumpsLeft--;
        refreshJumpsUI();
        tone(220, 0.14, 'triangle', 0.04, 0, 390);
    }

    addEventListener('keydown', e => {
        ensureAudio();
        if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
        if (state.phase === 'DRIVE') {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { moveLane(-1); e.preventDefault(); }
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { moveLane(1); e.preventDefault(); }
            if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { triggerJump(); e.preventDefault(); }
        } else if (['PROLOGUE', 'TITLE', 'ENDING'].includes(state.phase)) {
            if (e.key === ' ' || e.key === 'Enter') { skipWait(); e.preventDefault(); }
        }
    });

    $('lr-btn-left').addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); moveLane(-1); });
    $('lr-btn-right').addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); moveLane(1); });
    $('lr-btn-jump').addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); triggerJump(); });

    let swipeX = null;
    canvas.addEventListener('pointerdown', e => { ensureAudio(); if (state.phase === 'DRIVE') swipeX = e.clientX; });
    canvas.addEventListener('pointerup', e => {
        if (swipeX == null || state.phase !== 'DRIVE') { swipeX = null; return; }
        const dx = e.clientX - swipeX;
        if (Math.abs(dx) > 36) moveLane(dx > 0 ? 1 : -1);
        swipeX = null;
    });

    /* ---------- 충돌 판정 (+5분, 게임 오버 없음) ---------- */
    function triggerCrash(carIdx = -1) {
        if (carIdx >= 0 && world.cars[carIdx]) {
            world.removeCarAt(carIdx);
        }
        state.invuln = 1.8;
        state.hitShake = 0.55;
        state.hitSlow = 0.9;
        state.penaltyMins = Math.min(38, state.penaltyMins + 5);
        const st = SCR.stages[state.stage];
        if (st) {
            const p = state.driveDur > 0 ? Math.min(1, state.driveT / state.driveDur) : 0;
            state.curMin = Math.min(1430, st.baseMin + st.driveMin * p + state.penaltyMins);
        } else {
            state.curMin = Math.min(1430, state.curMin + 5);
        }
        updateClockUI(true);
        popPenalty();
        playCrashSfx();
        const fx = $('lr-hitfx');
        fx.classList.add('on');
        setTimeout(() => fx.classList.remove('on'), 220);
        const msg = SCR.crashThoughts[state.crashIdx % SCR.crashThoughts.length];
        state.crashIdx++;
        showSub(msg, 'thought', 3000);
        updateDevInfo();
    }

    function checkCarCollisions(prevZs) {
        if (state.stage === 4 || state.invuln > 0 || state.jumpY > 1.25 || state.speed < 8) return;
        const pw = 2.0, pl = 3.8, pz = 0;
        const pFrontZ = pz - pl * 0.3;
        const pLeft = state.px - pw * 0.4, pRight = state.px + pw * 0.4;
        for (let i = world.cars.length - 1; i >= 0; i--) {
            const c = world.cars[i];
            const ez = c.mesh.position.z, ex = c.mesh.position.x;
            const ew = c.width || 2.2, el = c.length || 4.2;
            const eLeft = ex - ew * 0.4, eRight = ex + ew * 0.4;
            if (pLeft >= eRight || pRight <= eLeft) continue;
            const eFront = ez + el * 0.4, eBack = ez - el * 0.4;
            const prevZ = prevZs.get(c) != null ? prevZs.get(c) : ez;
            const overlap = pFrontZ < eFront && pFrontZ > eBack;
            const swept = (prevZ - el * 0.4) < pFrontZ && eFront > pFrontZ;
            if (overlap || swept) {
                triggerCrash(i);
                return;
            }
        }
    }

    /* ---------- 장면별 흐름 ---------- */
    function resetState() {
        state.stage = 1;
        state.route = 'home';
        state.honest = 0;
        state.mom = 'ignore';
        state.momLove = false;
        state.item = 'none';
        state.penaltyMins = 0;
        state.crashIdx = 0;
        state.driveT = 0;
        state.driveDur = 50;
        state.speed = 0;
        state.targetSpeed = 0;
        state.lane = 1;
        state.px = LR_LANES[1];
        state.jumpY = 0;
        state.isJumping = false;
        state.jumpT = 0;
        state.jumpsLeft = 2;
        state.invuln = 0;
        state.hitShake = 0;
        state.hitSlow = 0;
        state.wipersStopped = false;
        state.breakingDown = false;
        state.curMin = SCR.stages[1].baseMin;
        state.lastPhoneStr = '';
        state.phoneMsgs = [];
        state.thread = [];
        state.endingId = null;
        warnLamp.visible = false;
        world.setRoute('home');
        world.setStopCue(null);
        world.setStopSpawn(false);
        hideNotif();
        hideSub();
        updateDevInfo();
    }

    async function runPrologue() {
        const myRun = runId;
        state.phase = 'PROLOGUE';
        hideOverlays();
        setHudVisible(false);
        $('frost').style.opacity = 0;
        const pro = SCR.prologue;
        const tvBox = $('lr-tv-lines');
        const feed = $('lr-pro-chat');
        tvBox.innerHTML = '';
        feed.innerHTML = '';
        $('lr-pro-time').textContent = pro.time;
        $('lr-pro-chat-title').textContent = pro.chatTitle;
        $('lr-prologue').classList.remove('hidden');

        // TV 뉴스 3줄 먼저
        for (const line of pro.news) {
            const p = document.createElement('div');
            p.className = 'news-line';
            p.textContent = line;
            tvBox.appendChild(p);
            requestAnimationFrame(() => p.classList.add('show'));
            if (!(await wait(1200, true))) return;
        }
        // 팀 단톡
        for (const ev of pro.chatEvents) {
            if (ev.type === 'msg') {
                const cls = ev.who === '김부장' ? 'bf' : '';
                addThreadMsg(feed, cls, ev.who, ev.text, ev.id);
                playMsgSfx();
                if (!(await wait(ev.delay || 1000, true))) return;
            } else if (ev.type === 'delete') {
                const target = feed.querySelector(`[data-mid="${ev.id}"]`);
                if (target) {
                    target.className = 'lr-cmsg sys';
                    target.textContent = ev.text;
                } else {
                    addThreadMsg(feed, 'sys', '', ev.text);
                }
                if (!(await wait(ev.delay || 1500, true))) return;
            } else if (ev.type === 'typing') {
                const b = addTypingBubble(feed, ev.who);
                if (!(await wait(ev.dur || 2500, true))) return;
                b.remove();
            }
        }
        // 남자친구 문자 + 자동 답장
        if (!(await wait(800, true))) return;
        addThreadMsg(feed, 'bf', pro.bfMsg.who, pro.bfMsg.text);
        playMsgSfx();
        if (!(await wait(1300, true))) return;
        addThreadMsg(feed, 'me', '나', pro.meAuto);
        playSendSfx();
        if (!(await wait(1400, true))) return;

        if (myRun !== runId) return;
        await runTitleCard();
    }

    async function runTitleCard() {
        const myRun = runId;
        state.phase = 'TITLE';
        hideOverlays();
        $('lr-title-h').textContent = SCR.prologue.titleCard.title;
        $('lr-title-p').textContent = SCR.prologue.titleCard.sub;
        $('lr-title').classList.remove('hidden');
        if (!(await wait(2400, true))) return;
        if (myRun !== runId) return;
        await runFullFromStage(1);
    }

    function driveStage(n) {
        const myRun = runId;
        const st = SCR.stages[n];
        state.phase = 'DRIVE';
        state.stage = n;
        state.driveT = 0;
        state.driveDur = FAST ? (n === 4 ? 6 : 8) : st.dur;
        state.jumpsLeft = 2;
        state.isJumping = false;
        state.jumpY = 0;
        state.jumpT = 0;
        state.invuln = 0;
        state.hitSlow = 0;
        state.breakingDown = false;
        state.wipersStopped = false;
        warnLamp.visible = false;

        hideOverlays();
        world.setRoute(state.route);
        world.setStage(n);
        world.setStopCue(null);
        world.setStopSpawn(false);
        state.targetSpeed = LR_STAGES[n].speed;
        state.speed = LR_STAGES[n].speed;

        $('frost').style.opacity = n === 4 ? 1 : 0.35 + n * 0.12;
        $('lr-stage-name').textContent = `${n}. ${st.name}`;
        $('lr-ice').classList.toggle('hidden', n !== 3);
        $('lr-jumps').classList.toggle('hidden', n === 4);
        $('lr-btn-jump').classList.toggle('hidden', n === 4);
        $('lr-progress-fill').style.width = '0%';
        refreshJumpsUI();
        setHudVisible(true);
        state.curMin = Math.min(1430, st.baseMin + state.penaltyMins);
        updateClockUI(true);
        updateDevInfo();

        // 이벤트 목록 구성
        const evs = [];
        if (n === 1 || n === 2) {
            st.events.forEach(e => evs.push({ ...e, fired: false }));
        } else if (n === 3) {
            if (state.mom === 'ignore') {
                SCR.stages[2].choice.ignoreFollowUp.forEach((m, idx) => {
                    evs.push({ at: 0.02 + idx * 0.09, kind: 'msg', who: m.who, text: m.text, fired: false });
                });
            }
            st.radioEvents.forEach(e => evs.push({ ...e, fired: false }));
            (st.routeEvents[state.route] || []).forEach(e => evs.push({ ...e, fired: false }));
        } else if (n === 4) {
            (st.routeEvents[state.route] || []).forEach(e => evs.push({ ...e, fired: false }));
        }
        state._events = evs;

        return new Promise(resolve => {
            driveResolve = (ok) => {
                driveResolve = null;
                resolve(ok && myRun === runId);
            };
        });
    }

    function openPhoneOverlay(who, statusText, initialLines = []) {
        hideOverlays();
        setHudVisible(true);
        $('lr-controls').classList.add('hidden');
        const feed = $('lr-phone-thread');
        feed.innerHTML = '';
        $('lr-phone-who').textContent = who;
        $('lr-phone-status').textContent = statusText;
        $('lr-phone-draft').innerHTML = '';
        $('lr-phone-draft').classList.add('hidden');
        $('lr-phone-opts').innerHTML = '';
        $('lr-phone-go').classList.add('hidden');
        initialLines.forEach(l => addThreadMsg(feed, l.cls || '', l.who, l.text));
        $('lr-phone').classList.remove('hidden');
        return feed;
    }

    async function playPhoneReplies(feed, replies) {
        for (const r of replies) {
            if (r.type === 'typing') {
                const b = addTypingBubble(feed, r.who);
                if (!(await wait(r.dur || 2000, false, 180))) return false;
                b.remove();
            } else if (r.type === 'typingGhost') {
                const b = addTypingBubble(feed, r.who);
                if (!(await wait(r.dur || 2500, false, 220))) return false;
                b.remove();
                if (!(await wait(450, false, 120))) return false;
            } else if (r.type === 'msg') {
                const cls = r.who === '엄마' ? 'mom' : 'bf';
                addThreadMsg(feed, cls, r.who, r.text);
                pushPhoneCard(r.who, r.text);
                playMsgSfx();
                if (!(await wait(r.delay || 900, false, 150))) return false;
            }
        }
        return true;
    }

    function waitButton(btn, label) {
        const myRun = runId;
        btn.textContent = label;
        btn.classList.remove('hidden');
        return new Promise(resolve => {
            btn.onclick = () => {
                btn.onclick = null;
                btn.classList.add('hidden');
                resolve(myRun === runId);
            };
        });
    }

    async function runPhoneChoice(choiceCfg, contextLines, onReplySelect) {
        state.phase = 'CHOICE';
        state.targetSpeed = 0;
        state.speed = 0;
        world.setStopSpawn(true);
        world.setStopCue('redlight');
        hideNotif();
        hideSub();

        const feed = openPhoneOverlay(choiceCfg.who, '● 빨간불 정차', contextLines);
        const optsEl = $('lr-phone-opts');
        const draftEl = $('lr-phone-draft');

        const picked = await new Promise(resolve => {
            choiceCfg.options.forEach(opt => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'lr-btn';
                b.textContent = opt.label;
                b.onclick = () => {
                    optsEl.querySelectorAll('button').forEach(x => { x.disabled = true; });
                    resolve(opt);
                };
                optsEl.appendChild(b);
            });
        });

        optsEl.innerHTML = '';
        if (onReplySelect) {
            const done = await onReplySelect(picked, feed, draftEl);
            if (!done) return false;
            if (done === 'skipGo') { updateDevInfo(); return true; }
        } else {
            if (picked.hesitate) {
                draftEl.classList.remove('hidden');
                draftEl.innerHTML = `<span>${picked.label}</span><span class="lr-cursor"></span>`;
                if (!(await wait(picked.hesitate, false, 350))) return false;
                draftEl.classList.add('hidden');
            }
            if (picked.honest) state.honest += picked.honest;
            addThreadMsg(feed, 'me', '나', picked.label);
            pushPhoneCard('나', picked.label);
            playSendSfx();
            if (!(await wait(450, false, 100))) return false;

            let replies = picked.replies || [];
            if (picked.id === 'tomorrow') {
                replies = picked.repliesBase.concat(state.honest >= 2 ? picked.repliesHonest2 : picked.repliesHonest1);
            }
            if (!(await playPhoneReplies(feed, replies))) return false;
        }
        updateDevInfo();
        return waitButton($('lr-phone-go'), '초록불 · 출발');
    }

    async function runMomCall() {
        const myRun = runId;
        state.phase = 'CALL';
        hideOverlays();
        setHudVisible(true);
        $('lr-controls').classList.add('hidden');
        const cfg = SCR.stages[2].choice.momCall;
        $('lr-call-who').textContent = cfg.who;
        $('lr-call-timer').textContent = '통화 중…';
        $('lr-call-ring').classList.add('hidden');
        $('lr-call-opts').innerHTML = '';
        $('lr-call-end').classList.add('hidden');
        const feed = $('lr-call-feed');
        feed.innerHTML = '';
        $('lr-call').classList.remove('hidden');

        let sec = 0;
        if (state.callTimerId) clearInterval(state.callTimerId);
        state.callTimerId = setInterval(() => {
            sec++;
            $('lr-call-timer').textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
        }, 1000);

        for (const l of cfg.lines) {
            const div = document.createElement('div');
            if (l.who === '생각') { div.className = 'lr-call-line thought'; div.textContent = l.text; }
            else if (l.who === '침묵') { div.className = 'lr-call-line silence'; div.textContent = l.text; }
            else {
                div.className = 'lr-call-line' + (l.who === '나' ? ' me' : l.who === '아빠' ? ' dad' : '');
                div.innerHTML = `<b>${l.who}</b><span></span>`;
                div.querySelector('span').textContent = l.text;
            }
            feed.appendChild(div);
            feed.scrollTop = feed.scrollHeight;
            if (!(await wait(l.delay || 1000, true, 120))) return false;
        }

        const optsEl = $('lr-call-opts');
        const pick = await new Promise(resolve => {
            cfg.lastWords.forEach(w => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'lr-btn';
                b.textContent = w.label;
                b.onclick = () => { optsEl.innerHTML = ''; resolve(w); };
                optsEl.appendChild(b);
            });
        });
        state.momLove = !!pick.momLove;
        const myDiv = document.createElement('div');
        myDiv.className = 'lr-call-line me';
        myDiv.innerHTML = `<b>나</b><span></span>`;
        myDiv.querySelector('span').textContent = pick.label;
        feed.appendChild(myDiv);
        feed.scrollTop = feed.scrollHeight;
        playSendSfx();
        if (!(await wait(600, false, 120))) return false;

        for (const r of pick.replies) {
            const d = document.createElement('div');
            d.className = 'lr-call-line';
            d.innerHTML = `<b>${r.who}</b><span></span>`;
            d.querySelector('span').textContent = r.text;
            feed.appendChild(d);
            feed.scrollTop = feed.scrollHeight;
            if (!(await wait(r.delay || 1000, false, 140))) return false;
        }
        if (state.callTimerId) { clearInterval(state.callTimerId); state.callTimerId = null; }
        if (myRun !== runId) return false;
        return waitButton($('lr-call-end'), '통화 종료 · 출발');
    }

    async function runCrossroad() {
        state.phase = 'CROSSROAD';
        state.speed = 0; state.targetSpeed = 0;
        state.curMin = Math.min(1430, SCR.crossroad.baseMin + state.penaltyMins);
        updateClockUI(true);
        world.setStopSpawn(true);
        const hasParents = state.mom === 'call';
        world.setStopCue('sign', { hasParents });
        hideOverlays();
        setHudVisible(true);
        $('lr-controls').classList.add('hidden');
        showSub(SCR.crossroad.radio, 'radio', 0);

        $('lr-sign-parents-lbl').classList.toggle('off', !hasParents);
        const optsEl = $('lr-sign-opts');
        optsEl.innerHTML = '';
        $('lr-sign').classList.remove('hidden');

        const picked = await new Promise(resolve => {
            SCR.crossroad.options.forEach(opt => {
                if (opt.requireMomCall && !hasParents) return;
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'lr-btn lr-sign-btn';
                b.innerHTML = `<span class="dir">${opt.dir}</span><span><b>${opt.label}</b><small>${opt.sub}</small></span>`;
                b.onclick = () => resolve(opt);
                optsEl.appendChild(b);
            });
        });

        state.route = picked.id;
        world.setRoute(state.route);
        hideSub();
        updateDevInfo();

        const feed = openPhoneOverlay('♥', '길 안내 선택', []);
        addThreadMsg(feed, 'me', '나', picked.sendText);
        pushPhoneCard('나', picked.sendText);
        playSendSfx();
        if (!(await wait(450, false, 100))) return false;
        if (!(await playPhoneReplies(feed, picked.replies))) return false;
        return waitButton($('lr-phone-go'), '출발');
    }

    async function runShutterAndChoice4() {
        const sh = SCR.stages[3].shutter;
        state.phase = 'SHUTTER';
        state.speed = 0; state.targetSpeed = 0;
        world.setStopSpawn(true);
        world.setStopCue('redlight');
        hideOverlays();
        setHudVisible(true);
        $('lr-controls').classList.add('hidden');
        $('lr-shutter-sign').textContent = sh.sign;
        $('lr-shutter-desc').textContent = sh.desc;
        $('lr-shutter-thought').textContent = sh.thought;
        $('lr-shutter').classList.remove('hidden');
        const ok = await waitButton($('lr-shutter-btn'), '♥에게 알리기');
        if (!ok) return false;

        const feed = openPhoneOverlay('♥', '● 정차', []);
        addThreadMsg(feed, 'me', '나', sh.meText);
        pushPhoneCard('나', sh.meText);
        playSendSfx();
        if (!(await wait(400, false, 100))) return false;
        if (!(await playPhoneReplies(feed, sh.replies))) return false;
        const ok2 = await waitButton($('lr-phone-go'), '답장하기');
        if (!ok2) return false;
        return runPhoneChoice(SCR.stages[3].choice, [
            { cls: 'bf', who: '♥', text: '근데 우리 내일 뭐 할까' }
        ]);
    }

    async function runStore() {
        state.phase = 'STORE';
        state.speed = 0; state.targetSpeed = 0;
        state.curMin = Math.min(1430, SCR.store.baseMin + state.penaltyMins);
        updateClockUI(true);
        world.setStopSpawn(true);
        world.setStopCue('store');
        hideOverlays();
        setHudVisible(true);
        $('lr-controls').classList.add('hidden');
        hideNotif();
        hideSub();

        const items = state.route === 'parents' ? SCR.store.itemsParents : SCR.store.itemsDefault;
        $('lr-store-note').textContent = SCR.store.note;
        const optsEl = $('lr-store-opts');
        optsEl.innerHTML = '';
        $('lr-store-thought').classList.add('hidden');
        $('lr-store-go').classList.add('hidden');
        $('lr-store').classList.remove('hidden');

        const picked = await new Promise(resolve => {
            items.forEach(it => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'lr-btn lr-sign-btn';
                b.innerHTML = `<span class="dir">${it.icon}</span><span><b>${it.label}</b><small>${it.sub}</small></span>`;
                b.onclick = () => {
                    optsEl.querySelectorAll('button').forEach(x => { x.disabled = true; });
                    resolve(it);
                };
                optsEl.appendChild(b);
            });
        });
        state.item = picked.id;
        updateDevInfo();
        const th = $('lr-store-thought');
        th.textContent = SCR.store.thought;
        th.classList.remove('hidden');
        return waitButton($('lr-store-go'), '차로 돌아가기');
    }

    async function runShelterBreakdown() {
        const myRun = runId;
        state.breakingDown = true;
        state.targetSpeed = 0;
        warnLamp.visible = true;
        const cfg = SCR.stages[4].shelterBreakdown;
        showSub(cfg.thought1, 'thought', 3000);
        if (!(await wait(2600, false, 350))) return false;
        state.wipersStopped = true;
        showSub(cfg.thought2, 'thought', 3200);
        if (!(await wait(2400, false, 350))) return false;

        // 수신 전화
        state.phase = 'CALL';
        hideOverlays();
        setHudVisible(true);
        $('lr-controls').classList.add('hidden');
        $('lr-call-who').textContent = cfg.callFrom;
        $('lr-call-timer').textContent = '걸려오는 전화…';
        $('lr-call-feed').innerHTML = '';
        $('lr-call-opts').innerHTML = '';
        $('lr-call-end').classList.add('hidden');
        const ringBtn = $('lr-call-ring');
        ringBtn.classList.remove('hidden');
        $('lr-call').classList.remove('hidden');
        playRingSfx();

        await new Promise(resolve => {
            ringBtn.onclick = () => { ringBtn.onclick = null; ensureAudio(); playSendSfx(); resolve(); };
        });
        if (myRun !== runId) return false;
        $('lr-white').classList.add('on');
        if (!(await wait(1100, false, 200))) return false;
        return runEnding(3);
    }

    function fmtCallTimer(sec) {
        const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function resolveEndingId() {
        if (state.route === 'shelter') return 3;
        if (state.route === 'parents') return 4;
        return state.honest >= 2 ? 1 : 2;
    }

    function lineAllowed(l) {
        if (l.ifItem && l.ifItem !== state.item) return false;
        if (l.ifHonestMin != null && state.honest < l.ifHonestMin) return false;
        if (l.ifHonestMax != null && state.honest > l.ifHonestMax) return false;
        if (l.ifMomLove && !state.momLove) return false;
        return true;
    }

    async function runEnding(forceId) {
        const myRun = runId;
        const id = forceId || resolveEndingId();
        state.endingId = id;
        state.phase = 'ENDING';
        if (state.callTimerId) { clearInterval(state.callTimerId); state.callTimerId = null; }
        hideOverlays();
        setHudVisible(false);
        hideNotif();
        hideSub();
        $('frost').style.opacity = 0;

        const end = SCR.endings[id];
        $('lr-end-bg').className = end.tone || 'warm';
        $('lr-end-quote').classList.add('hidden');
        $('lr-end-visual').classList.remove('hidden');
        $('lr-end-sub').classList.remove('hidden');
        $('lr-end-next').classList.remove('hidden');
        $('lr-ending').classList.remove('hidden');

        let timerEl = null;
        if (id === 3) {
            state.callTimerSec = 48 * 60 + 12;
        }

        for (let ci = 0; ci < end.cuts.length; ci++) {
            const cut = end.cuts[ci];
            $('lr-end-cut').textContent = `${end.num} ${end.name} · ${cut.title} (${ci + 1}/${end.cuts.length})`;
            $('lr-end-desc').textContent = cut.desc;

            // 보조 위젯(엔딩 ② 작성 중 폰 / 엔딩 ③ 지도 거리 · 통화 타이머)
            const w = $('lr-end-widget');
            w.innerHTML = '';
            w.classList.add('hidden');
            timerEl = null;

            if (cut.phoneDraft) {
                w.classList.remove('hidden');
                w.innerHTML = `<div class="lr-draft-box"><div class="lr-draft-meta">${cut.phoneDraft.time}</div><div class="lr-draft-text">${cut.phoneDraft.text}</div></div>`;
            } else if (cut.mapSteps || cut.mapFixed || cut.showCallTimer) {
                w.classList.remove('hidden');
                if (cut.mapSteps || cut.mapFixed) {
                    const startKm = cut.mapSteps ? cut.mapSteps[0] : cut.mapFixed;
                    const himPct = cut.mapFixed ? 50 : 100;
                    w.innerHTML += `<div class="lr-map-km" id="lr-map-km">${startKm}</div><div class="lr-map-line"><span class="lr-map-dot me"></span><span class="lr-map-dot him" id="lr-map-him" style="left:${himPct}%"></span></div>`;
                }
                if (cut.showCallTimer) {
                    w.innerHTML += `<div style="font-size:12px;color:#fca5a5;margin-top:8px">♥ 통화 중</div><div class="lr-end-call-timer" id="lr-end-ct">${fmtCallTimer(state.callTimerSec)}</div>`;
                    timerEl = w.querySelector('#lr-end-ct');
                    if (!state.callTimerId) {
                        state.callTimerId = setInterval(() => {
                            state.callTimerSec++;
                            const el = $('lr-end-ct');
                            if (el) el.textContent = fmtCallTimer(state.callTimerSec);
                        }, 1000);
                    }
                }
            }

            const lines = (cut.lines || []).filter(lineAllowed);
            const sub = $('lr-end-sub');
            if (!lines.length) {
                sub.innerHTML = '<span class="stage">…</span>';
                if (!(await wait(2800, true, 300))) return;
            } else {
                for (let li = 0; li < lines.length; li++) {
                    const l = lines[li];
                    if (cut.mapSteps && li > 0) {
                        const stepIdx = Math.min(cut.mapSteps.length - 1, Math.floor((li / lines.length) * cut.mapSteps.length));
                        const kmEl = $('lr-map-km'), himEl = $('lr-map-him');
                        if (kmEl) kmEl.textContent = cut.mapSteps[stepIdx];
                        if (himEl) himEl.style.left = `${100 - stepIdx * 18}%`;
                    }
                    if (l.who === '생각') sub.innerHTML = `<span class="thought">${l.text}</span>`;
                    else if (l.who === '지문') sub.innerHTML = `<span class="stage">${l.text}</span>`;
                    else sub.innerHTML = `<span class="who">${l.who}</span><span>${l.text}</span>`;
                    if (!(await wait(l.hold ? l.hold * 1000 : 2300, true, 160))) return;
                }
            }
        }

        // 마지막 가운데 문장
        $('lr-end-visual').classList.add('hidden');
        $('lr-end-sub').classList.add('hidden');
        const qEl = $('lr-end-quote');
        qEl.innerHTML = end.quote.join('<br>');
        qEl.classList.remove('hidden');
        if (!(await wait(3800, true, 400))) return;

        if (state.callTimerId) { clearInterval(state.callTimerId); state.callTimerId = null; }
        $('lr-white').classList.add('on');
        if (!(await wait(1150, false, 200))) return;
        if (myRun !== runId) return;
        showResult(id);
    }

    function showResult(id) {
        state.phase = 'RESULT';
        const col = saveEndingCollected(id);
        const end = SCR.endings[id];
        hideOverlays();
        setHudVisible(false);

        if (id === 3) {
            $('lr-res-remain').textContent = '우리 사이에 남은 거리 1.2km';
        } else {
            const arrivalMin = Math.min(1430, 23 * 60 + 12 + state.penaltyMins);
            const remain = 24 * 60 - arrivalMin;
            $('lr-res-remain').textContent = `${fmtClock(arrivalMin)} 도착 — 우리에게 남은 시간 ${remain}분`;
        }
        $('lr-res-title').textContent = `엔딩 ${end.num} ${end.name}`;
        $('lr-res-col').textContent = `엔딩 모음 ${col.length}/4`;
        $('lr-res-closing').textContent = SCR.closing;

        const slots = $('lr-res-slots');
        slots.innerHTML = '';
        [1, 2, 3, 4].forEach(n => {
            const got = col.includes(n);
            const d = document.createElement('div');
            d.className = 'lr-slot' + (got ? ' got' : '');
            d.textContent = got ? `${SCR.endings[n].num} ${SCR.endings[n].name}` : `${SCR.endings[n].num} ???`;
            slots.appendChild(d);
        });
        $('lr-result').classList.remove('hidden');
        updateStartCollection();
    }

    async function runFullFromStage(startStage) {
        const myRun = runId;
        if (startStage <= 1) {
            if (!(await driveStage(1))) return;
            if (!(await runPhoneChoice(SCR.stages[1].choice, [
                { cls: 'bf', who: '♥', text: '나 집이야' },
                { cls: 'bf', who: '♥', text: '뉴스 봤지' },
                { cls: 'bf', who: '♥', text: '길 막히면 천천히 와. 나 어디 안 가' }
            ]))) return;
        }
        if (startStage <= 2) {
            if (!(await driveStage(2))) return;
            const ok2 = await runPhoneChoice(SCR.stages[2].choice, [
                { cls: 'mom', who: '엄마', text: '부재중 전화 2통' }
            ], async (opt, feed) => {
                state.mom = opt.mom;
                if (opt.mom === 'call') {
                    return (await runMomCall()) ? 'skipGo' : false;
                } else if (opt.mom === 'text') {
                    addThreadMsg(feed, 'me', '나', opt.sendText);
                    pushPhoneCard('나', opt.sendText);
                    playSendSfx();
                    if (!(await wait(400, false, 100))) return false;
                    return playPhoneReplies(feed, opt.replies);
                } else {
                    addThreadMsg(feed, 'sys', '', '전화를 그냥 두고 출발했다.');
                    return true;
                }
            });
            if (!ok2) return;
        }
        if (startStage <= 2.5) {
            if (!(await runCrossroad())) return;
        }
        if (startStage <= 3) {
            if (!(await driveStage(3))) return;
            if (state.route === 'shelter') {
                if (!(await runShutterAndChoice4())) return;
            } else {
                const ctx = state.route === 'parents'
                    ? [{ cls: 'bf', who: '♥', text: '어머니한테 안부 전해 줘' }, { cls: 'bf', who: '♥', text: '근데 우리 내일 뭐 할까' }]
                    : [{ cls: 'bf', who: '♥', text: '아니야 조심히 와' }, { cls: 'bf', who: '♥', text: '근데 우리 내일 뭐 할까' }];
                if (!(await runPhoneChoice(SCR.stages[3].choice, ctx))) return;
            }
        }
        if (startStage <= 3.5) {
            if (!(await runStore())) return;
        }
        if (startStage <= 4) {
            if (!(await driveStage(4))) return;
            if (state.route === 'shelter') {
                await runShelterBreakdown();
                return;
            }
            if (myRun !== runId) return;
            $('lr-white').classList.add('on');
            if (!(await wait(1100, false, 200))) return;
            await runEnding();
        }
    }

    function startNewRun() {
        ensureAudio();
        abortRun();
        resetState();
        runPrologue();
    }

    function backToStart() {
        abortRun();
        resetState();
        state.phase = 'START';
        hideOverlays();
        setHudVisible(false);
        world.setStage(1);
        world.setStopSpawn(true);
        updateStartCollection();
        $('lr-start').classList.remove('hidden');
    }

    // 클릭으로 대기 건너뛰기
    $('lr-prologue').addEventListener('click', e => { if (e.target.id !== 'lr-pro-skip') skipWait(); });
    $('lr-pro-skip').addEventListener('click', e => {
        e.stopPropagation();
        ensureAudio();
        abortRun();
        runTitleCard();
    });
    $('lr-title').addEventListener('click', () => skipWait());
    $('lr-ending').addEventListener('click', () => skipWait());
    $('lr-btn-start').addEventListener('click', startNewRun);
    $('lr-res-retry').addEventListener('click', startNewRun);
    $('lr-res-home').addEventListener('click', backToStart);

    /* ---------- ?dev=1 시험 패널 ---------- */
    function updateDevInfo() {
        if (!DEV) return;
        const el = $('lr-dev-info');
        if (el) el.textContent = `길:${state.route} 솔직:${state.honest} 엄마:${state.mom} 템:${state.item} +${state.penaltyMins}분`;
    }
    function jumpTo(target) {
        ensureAudio();
        abortRun();
        if (target === 'prologue') { resetState(); runPrologue(); return; }
        if (target === 's1') { state.stage = 1; runFullFromStage(1); return; }
        if (target === 's2') { state.stage = 2; runFullFromStage(2); return; }
        if (target === 'cross') { runFullFromStage(2.5); return; }
        if (target === 's3') { state.stage = 3; runFullFromStage(3); return; }
        if (target === 'store') { runFullFromStage(3.5); return; }
        if (target === 's4') { state.stage = 4; runFullFromStage(4); return; }
        if (target === 'crash') { triggerCrash(-1); return; }
        if (target === 'e1' || target === 'e2' || target === 'e3' || target === 'e4') {
            runEnding(+target[1]);
        }
    }
    if (DEV) {
        const panel = $('lr-dev');
        panel.classList.remove('hidden');
        panel.querySelectorAll('[data-jump]').forEach(b => {
            b.onclick = () => jumpTo(b.dataset.jump);
        });
        updateDevInfo();
    }

    /* ---------- 초기 상태 & 메인 루프 ---------- */
    backToStart();

    function tickEvents(progress) {
        const list = state._events;
        if (!list) return;
        for (const ev of list) {
            if (ev.fired || progress < ev.at) continue;
            ev.fired = true;
            if (ev.kind === 'radio') {
                showSub(ev.text, 'radio', 4600);
            } else if (ev.kind === 'msg') {
                showNotif(ev.who, ev.text);
            } else if (ev.kind === 'missed') {
                showNotif(ev.who, ev.text, { missed: true, dur: 4500 });
            } else if (ev.kind === 'typingGhost') {
                showNotif(ev.who, '', { typing: true, dur: FAST ? Math.max(250, ev.dur * 0.25) : ev.dur });
            }
        }
    }

    function step(dt) {
        simT += dt;
        const driving = state.phase === 'DRIVE';
        if (driving) {
            if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
            if (state.hitSlow > 0) state.hitSlow = Math.max(0, state.hitSlow - dt);
            const slowMul = state.hitSlow > 0 ? 0.55 : 1;
            const goalSpeed = state.breakingDown ? 0 : state.targetSpeed * slowMul;
            state.speed += (goalSpeed - state.speed) * Math.min(1, dt * (state.breakingDown ? 1.1 : 3.2));

            if (!state.breakingDown) {
                state.driveT += dt;
                const progress = Math.min(1, state.driveT / state.driveDur);
                $('lr-progress-fill').style.width = `${(progress * 100).toFixed(1)}%`;
                const st = SCR.stages[state.stage];
                state.curMin = Math.min(1430, st.baseMin + st.driveMin * progress + state.penaltyMins);
                updateClockUI(false);
                tickEvents(progress);

                if (state.stage === 4 && state.route === 'shelter' && progress >= 0.45 && driveResolve) {
                    const fn = driveResolve; driveResolve = null; fn(true);
                } else if (progress >= 1 && driveResolve) {
                    const fn = driveResolve; driveResolve = null; fn(true);
                }
            }
        } else if (state.phase === 'START') {
            state.speed = 18;
        } else {
            state.speed += (0 - state.speed) * Math.min(1, dt * 4);
        }

        // 차선 이동 (3구간 결빙 미끄러움)
        const slide = state.stage === 3 ? 2.2 : state.stage === 4 ? 2.6 : 7;
        const prevPx = state.px;
        state.px += (LR_LANES[state.lane] - state.px) * Math.min(1, dt * slide);
        const latVel = (state.px - prevPx) / Math.max(dt, 0.001);
        wheelGrp.rotation.z = -latVel * 0.035;

        // 점프
        if (state.isJumping) {
            state.jumpT += dt;
            const dur = 0.82;
            if (state.jumpT >= dur) { state.isJumping = false; state.jumpY = 0; }
            else state.jumpY = Math.sin((state.jumpT / dur) * Math.PI) * 3.2;
        } else {
            state.jumpY = 0;
        }

        beam.position.set(state.px, 0.03, -19);

        // 충돌 전 위치 기록
        const prevZs = new Map();
        if (driving && state.stage !== 4) {
            for (const c of world.cars) prevZs.set(c, c.mesh.position.z);
        }

        world.update(dt, state.speed, state.px, camera);

        if (driving && state.stage !== 4) checkCarCollisions(prevZs);

        // 와이퍼
        if (!state.wipersStopped) {
            const wp = (simT % 2.4) / 0.9;
            state.wiperAngle = wp < 1 ? Math.sin(wp * Math.PI) * 1.75 : 0;
        }
        wipers[0].rotation.z = state.wiperAngle;
        wipers[1].rotation.z = state.wiperAngle;

        // 주황 경고등 점멸
        if (warnLamp.visible) {
            warnLamp.material.color.setHex(Math.floor(simT * 3) % 2 === 0 ? 0xff9a1f : 0x5c3208);
        }

        // 카메라 (A 운전석 1인칭 확정값)
        let sx = 0, sy = 0, rollExtra = 0;
        if (state.hitShake > 0) {
            state.hitShake = Math.max(0, state.hitShake - dt);
            const k = state.hitShake;
            sx = (Math.random() - 0.5) * 0.28 * k;
            sy = (Math.random() - 0.5) * 0.16 * k;
            rollExtra = (Math.random() - 0.5) * 0.06 * k;
        }
        const sway = Math.sin(simT * 1.3) * 0.004;
        camera.position.set(state.px - 0.38 + sx, EYE + sway + state.jumpY * 0.55 + sy, 0.1);
        camera.lookAt(
            state.px - 0.38 + (LR_LANES[state.lane] - state.px) * 0.25,
            EYE + state.jumpY * 0.45 - Math.tan(PITCH * Math.PI / 180) * 30,
            -30
        );
        camera.rotateZ((LR_LANES[state.lane] - state.px) * -0.006 + rollExtra);
    }

    function frame(now) {
        const dt = Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;
        step(dt);
        renderer.render(scene, camera);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    window.__lr = {
        mode: 'story',
        state,
        world,
        jumpTo,
        triggerCrash,
        skipWait,
        getPerf: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
        getCollection: loadCollection,
        clearCollection: () => { try { localStorage.removeItem(STORAGE_ENDINGS); } catch (e) {} updateStartCollection(); }
    };
})();
