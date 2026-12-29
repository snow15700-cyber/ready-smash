/* 10b-drive.js — 달리는 화면의 글 (12/29 사용자 확정, docs/dev/commute/endless.md 그림 1의 2·3번)
   · 큰 시계 아래 첫 줄 = 버틴 초와 지금 순위
   · 둘째 줄 = 도전 중이면 '민수까지 12.3초', 재촉하는 말이 오면 잠깐 그 말. 쌓인 것은 숫자로만 '김부장 (12)'
     (도전 중엔 짧게 보여 주고, 따라잡기 직전이면 지나간 뒤로 미룸)
   · 길바닥 글씨는 내 최고 기록 자리 하나만. 도로 면에 칠한 것이라 차에 가려지고 도로와 같이 흘러감
   보기만 하는 것(판정·속도에 영향 없음). Drive.tick()은 gameLoop가 매 프레임 부름 */
const Drive = (function () {
    const line = document.getElementById('hudLine');
    let missed = 0, said = [], who = '', until = 0, shown = '', wait = null, reply = '', beat = false;
    const name = () => `${esc(who)} (${missed})`;
    function put(html, pop) {
        if (html === shown) return;
        line.innerHTML = shown = html;
        if (pop) { line.classList.remove('in'); void line.offsetWidth; line.classList.add('in'); }
    }
    function show(html, ms) { put(html, true); until = performance.now() + ms; }
    const CLOSE = 5;   // 따라잡기 몇 초 전부터 재촉을 미룰지
    const near = () => { const r = rival(); return r && gameTime > r.t - CLOSE && gameTime < r.t + 1.5; };
    function idle() {
        const r = rival();
        if (r) { const d = r.t - gameTime; put(d > 0 ? `${esc(r.by)}까지 ${d.toFixed(1)}초` : `${esc(r.by)}보다 ${(-d).toFixed(1)}초 더`); }
        else put(missed ? name() : '');
    }

    /* ---- 길바닥의 '최고 61.2초' ---- */
    const FAR = 215, mult = () => tConfig.speedMult, fixed = () => !!tConfig.fixedSpeed;   // 네온은 속도가 늘 같음
    // t초부터 정각까지 남은 칸 수 (12-background-update.js의 속도 식을 더한 것). 정각을 넘기면 음수
    const left = t => t < 60 ? mult() * (120 * (60 - t) + 3600 - t * t) : -240 * mult() * (t - 60);
    const mark = (() => {
        const c = document.createElement('canvas'); c.width = 640; c.height = 200;
        const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.07; m.scale.set(12, 18, 1); m.visible = false; m.renderOrder = 1; scene.add(m); return m;
    })();
    function paint(text, z) {
        const g = mark.material.map.image.getContext('2d');
        g.clearRect(0, 0, 640, 200); g.fillStyle = '#ffd11a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = "150px 'Black Han Sans', 'Pretendard Variable', sans-serif"; g.fillText(text, 320, 106, 620);
        g.globalCompositeOperation = 'destination-out';   // 오래된 페인트처럼 조금 벗겨진 자국
        for (let i = 0; i < 60; i++) { g.globalAlpha = 0.25 + Math.random() * 0.5; g.fillRect(Math.random() * 640, Math.random() * 200, 1 + Math.random() * 4, 4 + Math.random() * 22); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        mark.material.map.needsUpdate = true; mark.position.z = z; mark.visible = true;
    }
    let last = null, best = 0, on = false;
    function tick() {
        const d = last === null ? 0 : roadOffset - last; last = roadOffset;
        if (d > 0 && d < 120) { if (mark.visible) { mark.position.z += d; if (mark.position.z > 26) mark.visible = false; } }
        if (gameState !== 'PLAYING') { on = false; return; }
        if (!on) { on = true; best = myBest(selectedTheme); }
        const t = Math.floor(gameTime * 10) / 10;
        setText('hudSecs', t.toFixed(1) + '초'); setText('hudRank', LiveRank.text(selectedTheme, t));
        if (until && performance.now() > until) until = 0;
        if (!until && reply && !wait && !near()) { show(reply, rival() ? 2000 : 2600); reply = ''; }   // 반려동물이 이어받아 대답
        if (wait && !until && !near()) { const w = wait; wait = null; show(w, reply ? 1900 : 2500); }
        const r = rival();
        if (r && !beat && gameTime > r.t) { beat = true; playBeep(true); show(`<b>${esc(r.by)}님을 넘었어요</b>`, 1600); }
        if (!until) idle();
        if (best > gameTime) {
            const z = fixed() ? (best - gameTime) * roadSpeed : left(gameTime) - left(best);
            if (z <= FAR) { if (best > 8) paint(`최고 ${best.toFixed(1)}초`, -z); best = 0; }
        }
    }
    if (document.fonts && document.fonts.load) document.fonts.load("150px 'Black Han Sans'", '0123최고초').catch(() => {});

    return {
        tick,
        nag(n, text, answer) {
            who = n; missed++; said.push(text); reply = answer || '';
            const html = `<b>${name()}</b> ${esc(text)}`;
            if (near()) wait = html; else show(html, reply ? 1900 : rival() ? 2500 : 4000);
        },
        say(n, text) { show(`<b>${esc(n)}</b> ${esc(text)}`, 2600); },
        nags: () => said.slice(),   // 이번 판에 온 재촉 (결과 문자에서 다시 봄)
        reset() { missed = 0; said = []; until = 0; wait = null; beat = false; put(''); setText('hudSecs', ''); setText('hudRank', ''); mark.visible = false; last = null; on = false; }
    };
})();
