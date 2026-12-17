/* 29-lastride-fx.js — '마지막 퇴근길' v2 화면 위 HUD & 효과 (1단계, 12/17)
   · makeCountdown(parent, opts) → { update(tSec, totalSec), show(on), el }
     원래 09시 시계 자리(왼쪽 위)에 '충돌까지 남은 시간(T-02:50)' HUD.
     30초 미만이면 소수점 첫째 자리(T-00:29.4) + 붉은 경고 맥동.
   · makeShockFx(parent) → { pulse(intensity, color), flash(v), update(dt) }
     충격파·충돌·충돌 임박 섬광용 초경량 CSS 오버레이 (캔버스 픽셀 루프 0).
   · (하위 호환) makeFrost / makeThermo / lastrideTemp 는 31·33번 v2 교체 전까지 안전 스텁 유지.
   docs/dev/commute/lastride.md 5장 1단계 */
(function () {
function makeCountdown(parent, opts = {}) {
    const totalDefault = opts.totalSec || 170;
    const st = document.createElement('style');
    st.textContent = `
    .lr-cd{position:fixed;left:16px;top:14px;z-index:3;pointer-events:none;font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif}
    .lr-cd .dev{position:relative;display:flex;flex-direction:column;gap:3px;padding:8px 14px 9px 14px;border:2px solid rgba(255,244,238,.9);border-radius:12px;background:rgba(8,6,12,.86);box-shadow:0 4px 16px rgba(0,0,0,.55);min-width:138px}
    .lr-cd .top{display:flex;align-items:center;justify-content:space-between;gap:8px;font:800 10px/1 sans-serif;letter-spacing:.08em;color:rgba(255,186,154,.85)}
    .lr-cd .dot{width:7px;height:7px;border-radius:50%;background:#ff6b4a;box-shadow:0 0 8px #ff6b4a;animation:lrCdDot 1.2s infinite ease-in-out}
    .lr-cd .num{font:900 28px/1.05 "Consolas","Menlo","SFMono-Regular",monospace;letter-spacing:.03em;color:#fff2e8;text-shadow:0 0 10px rgba(255,120,74,.45);text-align:right}
    .lr-cd.warn .dev{border-color:#ff7b54}
    .lr-cd.warn .num{color:#ffb48a;text-shadow:0 0 12px rgba(255,95,55,.65)}
    .lr-cd.crit .dev{border-color:#ff3b2f;box-shadow:0 0 18px rgba(255,55,40,.45)}
    .lr-cd.crit .num{color:#ff5a4a;text-shadow:0 0 14px rgba(255,50,40,.85);animation:lrCdPulse .55s infinite alternate}
    .lr-cd.crit .dot{background:#ff2e22;box-shadow:0 0 10px #ff2e22;animation-duration:.45s}
    @keyframes lrCdDot{0%,100%{opacity:1}50%{opacity:.28}}
    @keyframes lrCdPulse{from{opacity:1}to{opacity:.72}}`;
    document.head.appendChild(st);

    const el = document.createElement('div');
    el.className = 'lr-cd';
    el.innerHTML = '<div class="dev"><div class="top"><span>☄️ IMPACT</span><i class="dot"></i></div><span class="num">T-02:50</span></div>';
    parent.appendChild(el);

    const num = el.querySelector('.num');
    let lastStr = '', lastMode = '';

    function fmt(rem) {
        const r = Math.max(0, rem);
        if (r < 30) {
            const s = Math.floor(r), d = Math.floor((r - s) * 10);
            return `T-00:${String(s).padStart(2, '0')}.${d}`;
        }
        const m = Math.floor(r / 60), s = Math.floor(r % 60);
        return `T-${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    return {
        el,
        update(tSec, totalSec = totalDefault) {
            const rem = Math.max(0, totalSec - tSec);
            const str = fmt(rem);
            if (str !== lastStr) { num.textContent = str; lastStr = str; }
            const mode = rem <= 30 ? 'crit' : rem <= 75 ? 'warn' : '';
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
    edge.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center, rgba(255,80,40,0) 45%, rgba(255,70,35,.65) 100%);will-change:opacity;';
    const glare = document.createElement('div');
    glare.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 34%, rgba(255,244,225,1) 0%, rgba(255,160,100,.65) 45%, rgba(255,80,40,0) 85%);will-change:opacity;';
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

/* ---------- 하위 호환 스텁 (31-lastride.js / 33-lastride-ending.js v2 교체 전 안전 유지) ---------- */
function makeFrost(parent) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center, rgba(255,248,240,.15) 0%, rgba(255,230,210,.85) 100%);';
    parent.appendChild(el);
    let level = 0;
    return {
        get level() { return level; },
        set(v) { level = Math.max(0, Math.min(1, v)); el.style.opacity = level.toFixed(3); },
        update(dt) { el.style.opacity = level.toFixed(3); },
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
