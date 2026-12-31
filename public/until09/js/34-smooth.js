/* 34-smooth.js — 끊기면 선명도를 저절로 낮춤 (12/29, docs/dev/commute/hi-look.md)
   재 보니 달릴 때 드는 힘은 거의 다 '화면의 점을 칠하는 일' → 점 수만 줄이면 모양은 그대로 두고 빨라짐.
   1초 반 평균이 초당 50장보다 느리면 한 단계씩 낮춤. 두 단계를 내려도 안 빨라지면 점 때문이 아니므로(절전 모드 30장 등) 되돌리고 그만둠 */
window.Smooth = (function () {
    const STEPS = [1, 0.82, 0.68, 0.57], WAIT = 0.4, SPAN = 1.5;
    let i = 0, last = 0, sum = 0, n = 0, skip = WAIT, base = 0, baseAt = 0, off = false, was = '';
    const floor = () => window.devicePixelRatio >= 1.5 ? 0.95 : 0.8;   // 화면 점 기준으로 이보다 흐리게는 안 함
    const full = () => Math.min(window.devicePixelRatio, hiMode ? 1.75 : 1.25);
    function set(v) { i = v; prScale = STEPS[i]; applyQuality(); sum = n = 0; skip = WAIT; }
    function tick(now) {
        const dt = (now - last) / 1000; last = now;
        if (off) return;
        const st = gameState === 'LOBBY' && !pendingTheme && now - hiWarm.at > 300 && !document.getElementById('splash') ? 'L' : gameState === 'PLAYING' ? 'P' : '';
        if (st !== was || !st || dt > 0.25) { was = st; sum = n = 0; skip = WAIT; return; }   // 화면이 바뀌는 순간·딴 데 다녀온 것은 안 셈
        if ((skip -= dt) > 0) return;
        sum += dt; n++; if (sum < SPAN) return;
        const avg = sum / n; sum = n = 0;
        if (base && avg < base * 0.9) base = 0;            // 빨라졌으니 여기서부터 다시 봄
        if (avg < 0.02) { base = 0; return; }
        const more = i + 1 < STEPS.length && full() * STEPS[i + 1] >= floor();
        if (base && (i >= baseAt + 2 || !more)) { off = true; set(baseAt); return; }
        if (more) { if (!base) { base = avg; baseAt = i; } set(i + 1); }
    }
    return { tick, reset() { off = false; base = sum = n = 0; i = 0; prScale = 1; }, get level() { return i; }, get off() { return off; } };
})();
