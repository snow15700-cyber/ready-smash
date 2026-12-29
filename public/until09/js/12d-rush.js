/* 12d-rush.js — 아슬아슬하게 스침 · 속도감 (12/29 3단계, docs/dev/commute/juice.md)
   보기와 소리만: 점수·판정·빠르기는 그대로. ?juice=0 = 예전 모습
   스침 = 상대 차 꽁무니가 내 코앞에 온 순간의 옆 틈으로 정함 (옆 차선을 그냥 지나는 차의 틈은 3.7쯤 → 작은 바람 소리만) */
const Rush = (function () {
    const on = Juice.on, GAP = 2.9, LATE = 0.22;   // 틈이 이보다 좁거나, 그 차 앞에서 비킨 지 LATE초 안이면 '스침'
    const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const WIND = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
    let streak = 0, lastAt = -99, softAt = -99, boost = 0, fov = 0, fovV = 0, applied = 0, count = 0;

    // 0 = 아님, 1 = 옆을 지나감, 2 = 아슬아슬, 3 = 뛰어넘음, 4 = 아슬아슬하게 뛰어넘음
    function kindOf(p, e, now) {
        const dx = e.meshGroup.position.x - p.meshGroup.position.x, gap = Math.abs(dx) - (e.width + p.width) / 2;
        if (gap < 0) return p.isJumping ? (p.jumpTimer > 0.86 ? 4 : 3) : 0;
        if (gap < GAP || (now - p.laneAt < LATE && gap < 4.2 && (p.targetX - e.meshGroup.position.x) * dx < 0 && Math.abs(p.targetX - e.meshGroup.position.x) < 6.5)) return 2;
        return gap < 5 ? 1 : 0;
    }
    function wind(side, n) {   // 두 차 사이로 빠지는 바람 줄기
        if (!hiMode) return;
        const p = player.meshGroup.position;
        for (let i = 0; i < n; i++) {
            const m = new THREE.Mesh(FX_BOX, WIND); m.scale.set(0.035, 0.035, R(1.6, 3.6));
            m.position.set(p.x + side * (player.width / 2 + R(0.15, 0.9)), R(0.4, 1.9), p.z - R(2, 7));
            addPart(m, { life: R(0.14, 0.26), vel: new THREE.Vector3(side * R(0, 1.5), 0, R(38, 60)), floor: false });
        }
    }
    function near(side, over) {
        count++; streak = gameTime - lastAt < 2.2 ? Math.min(5, streak + 1) : 0; lastAt = gameTime;
        const up = Math.pow(1.09, streak), pan = side * 0.7;   // 잇달아 스치면 소리가 한 칸씩 높아짐
        Juice.hiss(3000 * up, 650, 0.3, 0.42, pan, 1.6); Juice.hiss(1100, 300, 0.26, 0.26, pan, 0.8);
        if (streak) Juice.tone(660 * up * up, 990 * up * up, 0.12, 0.05, 'sine', 0.03, pan);
        wind(over ? (Math.random() < 0.5 ? -1 : 1) : side, 7); if (over) wind(-1, 3);
        Juice.nudge(side * 1.5); Juice.kick(-side * 0.07, 0.02); boost = Math.max(boost, 0.35); fovV += 14;
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
    }
    function scan() {
        const nose = player.meshGroup.position.z - player.length / 2;
        for (const e of enemies) {
            const here = e.meshGroup.position.z + e.length / 2 >= nose;
            if (e._rush === undefined) { e._rush = here; continue; }
            if (!here || e._rush) continue;
            e._rush = true;
            const k = kindOf(player, e, gameTime), side = Math.sign(e.meshGroup.position.x - player.meshGroup.position.x) || 1;
            if (k === 2) near(side, false); else if (k === 4) near(side, true);
            else if (k && gameTime - softAt > 0.2) { softAt = gameTime; Juice.hiss(1500, 420, 0.22, k === 3 ? 0.16 : 0.06, side * 0.8, 1); }   // 그냥 지나감: 아주 작게
        }
    }
    // 정각(1) · 1분마다(0.5): 뒤로 한 번 확 밀림
    function surge(k) {
        if (selectedTheme === 'gaiden') return;   // 네온은 곡에 맞춘 연출이 따로
        boost = Math.max(boost, k); fovV += 95 * k; Juice.kick(0, -0.22 * k);
        Juice.hiss(260, 2600, 0.55, 0.42 * k, 0, 0.9); Juice.tone(58, 130, 0.5, 0.42 * k, 'sine'); wind(-1, 9); wind(1, 9);
    }
    // 속도선 세기: 전에는 빨라진 뒤에만 → 처음부터 옅게, 정각 뒤에도 2분까지 조금씩. 네온은 곡 세기대로(21-gaiden.js)
    function level(old) {
        const t = gameTime, base = selectedTheme === 'gaiden' ? old : Math.max(old, 0.16 + 0.44 * Math.min(t, 60) / 60 + 0.2 * clamp((t - 60) / 60, 0, 1));
        return Math.min(1, base * (player.timeScale < 1 ? 0.3 : 1) + boost * 0.6);
    }
    // gameLoop: 화각을 더한 것은 updateSpeedFx 앞에서 빼고 뒤에서 다시 더함 (서로 안 섞이게)
    function before() { if (applied) { camera.fov -= applied; applied = 0; } }
    function after(dt) {
        const play = gameState === 'PLAYING';
        if (play) scan(); else { streak = 0; lastAt = softAt = -99; }
        boost *= Math.exp(-2.6 * dt);
        for (let left = dt; left > 1e-6; left -= 1 / 120) { const h = Math.min(left, 1 / 120); fovV += (-fov * 64 - 13 * fovV) * h; fov += fovV * h; }
        if (!play && gameState !== 'CRASH') { fov = fovV = boost = 0; if (gameState === 'COUNTDOWN') count = 0; }
        if (Juice.calm || Math.abs(fov) < 0.005) return;
        applied = clamp(fov, -3, 8); camera.fov += applied; camera.updateProjectionMatrix();
    }
    return { on, surge, level, before, after, kindOf, get state() { return { count, streak, boost, fov: applied }; } };
})();
