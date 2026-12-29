/* 14b-leave.js — 달리다가 화면을 나갔을 때 (사용자 확정, docs/dev/commute/endless.md 3-10)
   · 일시정지 단추는 없음. 홈 화면·전화·다른 탭으로 나가면 저절로 멈춤
   · 한 판에 한 번만 이어 하기: 돌아오면 길을 가린 채 3-2-1 → 달림. 두 번째로 나가면 그 자리에서 판이 끝남
   · 가린 채 세는 동안 또 나간 것은 안 셈(길을 못 봐서 이득이 없음). 숫자만 처음부터 다시
   멈춘 동안은 gameTime·길 시계·음악이 모두 서 있어서 자취·순위·서버 확인은 그대로 (gameLoop가 tick()이 true면 그림만 그림) */
const Leave = (function () {
    const STEP = 0.8, SHOW = 0.5;   // 숫자 하나 0.8초 · 마지막 0.5초에 길이 드러남 (바로 앞차에 부딪히지 않게)
    const cover = document.createElement('div');
    cover.id = 'leaveCover'; cover.className = 'hidden';
    cover.innerHTML = '<p role="status">이어 하기는 한 판에 한 번이에요<br>또 나가면 그 자리에서 끝나요</p>';
    document.getElementById('hud').before(cover);
    let used = false, t = 0, step = -1;

    function pause() {
        used = true; gameState = 'PAUSED'; t = 0; step = -1; jumpHeld = false;
        hidePetBubble(); cover.className = '';
    }
    function end() {
        gameState = 'CRASH'; Trail.add('X'); if (RS) RS.hit = 'left';
        setTone('crash', 0.35); if (currentMusic) rampMusic(musicVol(currentMusic), 0.35);
        player.slowTimer = 0; player.timeScale = 1; player.isJumping = player.isGliding = false; player.invincibleTimer = 0;
        const g = player.meshGroup; g.visible = true; g.position.y = 0; g.rotation.x = 0;
        updateScreenFx(); Result.left(); onGameOver();
    }
    document.addEventListener('visibilitychange', () => {   // 05-audio.js가 먼저 음악을 멈춤
        if (document.hidden) {
            if (gameState === 'PLAYING') { if (used) end(); else pause(); }
        } else if (gameState === 'PAUSED') {
            t = 0; step = -1; cover.className = ''; document.getElementById('countdown').classList.add('hidden');
            if (actx) try { actx.resume(); } catch (e) {}
        }
    });
    function tick(dt) {
        if (gameState !== 'PAUSED') return false;
        t += dt;
        const s = Math.floor(t / STEP);
        if (s < 3) {
            if (s !== step) { step = s; showCount(String(3 - s), '#fff'); playBeep(false); }
            if (t > 3 * STEP - SHOW) cover.className = 'out';
        } else {
            cover.className = 'hidden'; document.getElementById('countdown').classList.add('hidden');
            gameState = 'PLAYING'; playBeep(true);
            if (currentMusic) tryPlay(musicEl);
        }
        return gameState === 'PAUSED';
    }
    return { tick, reset() { used = false; cover.className = 'hidden'; }, get used() { return used; } };
})();
