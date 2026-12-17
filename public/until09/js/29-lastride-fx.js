/* 29-lastride-fx.js — '마지막 퇴근길' v2 화면 위 HUD & 효과 (자정 시계 버전, 12/17)
   · makeCountdown(parent, opts) → { update(tSec, totalSec), show(on), el }
     원래 09시 시계 자리(왼쪽 위)에 '자정 시계(23:57:10 → 00:00:00)' HUD.
     곡 길이(totalSec)에 맞춰 자동으로 24:00:00 - 남은 시간으로 계산되므로 어떤 곡으로 바꿔도 00:00:00에 딱 맞춰 끝남.
   · makeShockFx(parent) → { pulse(intensity), flash(v), setGlare(v), update(dt) }
     충돌/자정 직전 잔광용 초경량 CSS 오버레이.
   docs/dev/commute/lastride.md */
(function () {
function makeCountdown(parent, opts = {}) {
    const totalDefault = opts.totalSec || 170;
    const st = document.createElement('style');
    st.textContent = `
    .lr-cd{position:fixed;left:16px;top:14px;z-index:3;pointer-events:none;font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif}
    .lr-cd .dev{position:relative;display:flex;flex-direction:column;gap:3px;padding:8px 14px 9px 14px;border:2px solid rgba(235,244,255,.88);border-radius:12px;background:rgba(7,10,18,.86);box-shadow:0 4px 16px rgba(0,0,0,.55);min-width:146px}
    .lr-cd .top{display:flex;align-items:center;justify-content:space-between;gap:8px;font:800 10px/1 sans-serif;letter-spacing:.08em;color:rgba(195,220,248,.78)}
    .lr-cd .dot{width:6px;height:6px;border-radius:50%;background:#9fd4ff;box-shadow:0 0 8px #9fd4ff;animation:lrCdDot 1.6s infinite ease-in-out}
    .lr-cd .num{font:900 26px/1.05 "Consolas","Menlo","SFMono-Regular",monospace;letter-spacing:.03em;color:#eef6ff;text-shadow:0 0 10px rgba(150,205,255,.35);text-align:right}
    .lr-cd.warn .dev{border-color:rgba(255,204,150,.9)}
    .lr-cd.warn .num{color:#ffe0bd;text-shadow:0 0 12px rgba(255,180,115,.5)}
    .lr-cd.warn .dot{background:#ffc078;box-shadow:0 0 8px #ffc078}
    .lr-cd.crit .dev{border-color:rgba(255,228,200,.96);box-shadow:0 0 18px rgba(255,210,165,.38)}
    .lr-cd.crit .num{color:#fff3e6;text-shadow:0 0 14px rgba(255,215,175,.75);animation:lrCdPulse .8s infinite alternate}
    .lr-cd.crit .dot{background:#fff0dc;box-shadow:0 0 10px #fff0dc;animation-duration:.6s}
    @keyframes lrCdDot{0%,100%{opacity:1}50%{opacity:.25}}
    @keyframes lrCdPulse{from{opacity:1}to{opacity:.76}}`;
    document.head.appendChild(st);

    const el = document.createElement('div');
    el.className = 'lr-cd';
    el.innerHTML = '<div class="dev"><div class="top"><span>🌙 12월의 마지막 밤</span><i class="dot"></i></div><span class="num">23:57:10</span></div>';
    parent.appendChild(el);

    const num = el.querySelector('.num');
    let lastStr = '', lastMode = '';

    // 곡 길이(totalSec)에 관계없이 끝나는 순간이 정확히 00:00:00 이 되도록 역산
    function fmtMidnight(rem) {
        if (rem <= 0.05) return '00:00:00';
        const secOfDay = 86400 - rem;
        const h = Math.floor(secOfDay / 3600) % 24;
        const m = Math.floor((secOfDay % 3600) / 60);
        const s = Math.floor(secOfDay % 60);
        if (rem < 10) {
            const d = Math.floor((secOfDay - Math.floor(secOfDay)) * 10);
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
        }
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    return {
        el,
        update(tSec, totalSec = totalDefault) {
            const rem = Math.max(0, totalSec - tSec);
            const str = fmtMidnight(rem);
            if (str !== lastStr) { num.textContent = str; lastStr = str; }
            const mode = rem <= 15 ? 'crit' : rem <= 45 ? 'warn' : '';
            if (mode !== lastMode) {
                el.classList.toggle('warn', mode === 'warn');
                el.classList.toggle('crit', mode === 'crit');
                lastMode = mode;
            }
        },
        show(on) { el.style.display = on ? '' : 'none'; },
    };
}

function makeShockFx(parent) {
    const edge = document.createElement('div');
    edge.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center, rgba(255,80,50,0) 45%, rgba(255,70,45,.6) 100%);will-change:opacity;';
    const glare = document.createElement('div');
    glare.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 38%, rgba(255,248,238,0.95) 0%, rgba(255,226,200,0.48) 45%, rgba(255,210,180,0) 85%);will-change:opacity;';
    parent.appendChild(edge);
    parent.appendChild(glare);
    let edgeV = 0, glareV = 0, lastE = -1, lastG = -1;
    return {
        pulse(intensity = 0.85) { edgeV = Math.max(edgeV, Math.min(1, intensity)); },
        flash(v = 0.8) { glareV = Math.max(glareV, Math.min(1, v)); },
        setGlare(v) { glareV = Math.max(0, Math.min(1, v)); },
        update(dt, decay = true) {
            if (decay) {
                edgeV = Math.max(0, edgeV - dt * 1.9);
                glareV = Math.max(0, glareV - dt * 1.4);
            }
            const e = Math.round(edgeV * 100) / 100, g = Math.round(glareV * 100) / 100;
            if (e !== lastE) { edge.style.opacity = e; lastE = e; }
            if (g !== lastG) { glare.style.opacity = g; lastG = g; }
        },
    };
}

/* ---------- 하위 호환 스텁 ---------- */
function makeFrost(parent) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center, rgba(255,248,240,.15) 0%, rgba(255,235,220,.85) 100%);';
    parent.appendChild(el);
    let level = 0;
    return {
        get level() { return level; },
        set(v) { level = Math.max(0, Math.min(1, v)); el.style.opacity = level.toFixed(3); },
        update() { el.style.opacity = level.toFixed(3); },
        show(on) { el.style.display = on ? '' : 'none'; },
    };
}
function makeThermo(parent) {
    const cd = makeCountdown(parent, { totalSec: 170 });
    return { el: cd.el, update(v) { cd.update(Math.max(0, (-12 - v) / 28 * 142), 170); }, show: cd.show };
}
function lastrideTemp(t, arrive = 142) { const k = Math.max(0, Math.min(1, t / arrive)); return -12 - 28 * k; }

window.makeCountdown = makeCountdown;
window.makeShockFx = makeShockFx;
window.makeFrost = makeFrost;
window.makeThermo = makeThermo;
window.lastrideTemp = lastrideTemp;
})();
