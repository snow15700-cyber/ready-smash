/* 10b-drive.js — 달리는 화면의 글 (12/28 사용자 확정 '달리기 1번', docs/dev/commute/rework.md 3-7장)
   · 시계 아래 한 줄: 평소 '김부장 부재중 전화 3' / 재촉하는 말이 오면 4초 동안 그 말
   · 길바닥 글씨: 남은 거리, 정각, 내 최고 기록 자리. 도로 면에 칠한 것이라 차에 가려지고 도로와 같이 흘러감
   보기만 하는 것(판정·속도에 영향 없음). Drive.tick()은 gameLoop가 매 프레임 부름 */
const Drive = (function () {
    const line = document.getElementById('hudLine');
    let missed = 0, who = '', until = 0, seq = 0;
    function put(html, late) {
        line.innerHTML = html; line.classList.toggle('late', !!late);
        line.classList.remove('in'); void line.offsetWidth; line.classList.add('in');
    }
    function idle() { until = 0; if (missed) put(`${esc(who)} 부재중 전화 <span class="n">${missed}</span>`); else line.innerHTML = ''; }
    function show(html, ms, late) { put(html, late); until = performance.now() + ms; }

    /* ---- 길바닥 글씨 ---- 1km = 3600칸 (속도계 km/h = 초당 칸 수) */
    const KM = 3600, FAR = 215, POOL = [];
    const mult = () => tConfig.speedMult;
    // 지금부터 정각까지 남은 칸 수 (12-background-update.js의 속도 식을 더한 것). 정각을 넘기면 음수
    const left = t => t < 60 ? mult() * (120 * (60 - t) + 3600 - t * t) : -240 * mult() * (t - 60);
    const fixed = () => !!tConfig.fixedSpeed;   // 네온: 정각이 없으니 달린 거리
    for (let i = 0; i < 4; i++) {
        const c = document.createElement('canvas'); c.width = 640; c.height = 200;
        const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.07; m.visible = false; m.renderOrder = 1; scene.add(m); POOL.push(m);
    }
    function paint(text, z, best) {
        const m = POOL.find(o => !o.visible); if (!m) return;
        const c = m.material.map.image, g = c.getContext('2d');
        g.clearRect(0, 0, 640, 200); g.fillStyle = best ? '#ffd11a' : '#eef0f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = "150px 'Black Han Sans', 'Pretendard Variable', sans-serif"; g.fillText(text, 320, 106, 620);
        // 오래된 페인트처럼 조금 벗겨진 자국
        g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 60; i++) { g.globalAlpha = 0.25 + Math.random() * 0.5; g.fillRect(Math.random() * 640, Math.random() * 200, 1 + Math.random() * 4, 4 + Math.random() * 22); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        m.material.map.needsUpdate = true;
        // 한 글자 크기는 늘 같게(가로 640점 = 최고 기록 12칸 · 거리 9.5칸), 달리는 사람 눈에 바로 서 보이게 앞뒤로 길게
        const w = best ? 12 : 9.5; m.scale.set(w, w * 200 / 640 * 4.8, 1);
        m.position.x = best ? 0 : laneCenters[player.lane]; m.position.z = z; m.visible = true;
    }
    const kmText = v => v < 0.95 ? Math.round(v * 1000) + 'm' : (Math.round(v * 10) / 10) + 'km';
    let last = null, gone = 0, next = 0, best = 0, zero = false;
    function start() {   // GO! 순간
        gone = 0; zero = false; last = roadOffset;
        best = runEndless ? userData.endlessBest[selectedTheme] || 0 : (userData.best[selectedTheme] || 0) < 60 ? userData.best[selectedTheme] || 0 : 0;
        if (fixed()) { next = 0.5; return; }
        const km = (left(0) - FAR) / KM; paint(kmText(km), -FAR); next = km - 0.15;
        next = Math.floor(next / step() + 1e-6) * step();
    }
    const step = () => mult() >= 1.5 ? 0.5 : 0.2;   // 빠른 길은 드문드문
    let on = false;
    function tick() {
        const d = last === null ? 0 : roadOffset - last; last = roadOffset;
        if (d > 0 && d < 120) { gone += d; for (const m of POOL) if (m.visible) { m.position.z += d; if (m.position.z > 26) m.visible = false; } }
        if (until && performance.now() > until) idle();
        if (gameState !== 'PLAYING') { on = false; return; }
        if (!on) { on = true; start(); }
        // 내 최고 기록 자리 (먼저 칠하고, 겹치는 거리 글씨는 건너뜀)
        if (best > gameTime) {
            const z = fixed() ? (best - gameTime) * roadSpeed : left(gameTime) - left(best);
            if (z <= FAR) { if (best > 8) { POOL.forEach(m => { if (m.visible && Math.abs(m.position.z + z) < 45) m.visible = false; }); paint(`최고 ${best.toFixed(1)}초`, -z, true); } best = 0; }
        }
        const clear = z => !POOL.some(m => m.visible && Math.abs(m.position.z + z) < 45);
        if (fixed()) { if (gone + FAR >= next * KM) { if (clear(FAR)) paint(kmText(next), -FAR); next += 0.5; } return; }
        const L = left(gameTime);
        if (!zero) {
            if (next > 0.05) { if (L - next * KM <= FAR) { if (clear(FAR)) paint(kmText(next), -FAR); next -= step(); } }
            else if (runEndless) { if (L <= FAR) { if (clear(FAR)) paint(`${COURSE_INFO[selectedTheme].startH + 1}:00`, -FAR); zero = true; next = 0.5; } }
        } else if (FAR - L >= next * KM) { if (clear(FAR)) paint('+' + kmText(next), -FAR); next += 0.5; }
    }
    if (document.fonts && document.fonts.load) document.fonts.load("150px 'Black Han Sans'", '0123km최고초').catch(() => {});

    return {
        tick, pool: POOL,
        km(t) { const L = left(t); return fixed() ? kmText(Math.max(gone, 0) / KM) : L < 0 ? '+' + kmText(-L / KM) : kmText(L / KM); },   // t초에 멈췄을 때 남은 거리(정각 뒤엔 지나친 거리, 네온은 달린 거리)
        nag(name, text) { who = name; missed++; show(`<b>${esc(name)}</b> ${esc(text)}`, 4000); },
        say(name, text) { show(`<b>${esc(name)}</b> ${esc(text)}`, 2600); },
        late(text) { show(esc(text), 1800, true); },
        reset() { missed = 0; until = 0; line.textContent = ''; POOL.forEach(m => { m.visible = false; }); last = null; on = false; }
    };
})();
