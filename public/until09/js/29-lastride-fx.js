/* 29-lastride-fx.js — '마지막 퇴근길' 2단계 새 요소 중 화면 위에 그리는 것 (시안, 12/13)
   ❄️ A 성에: makeFrost(parent) → { level(0~1), update(dt, warmth), set(v) }
      · 시간이 지나면 화면 가장자리(특히 네 모서리)부터 얼음 꽃이 자라 들어옴
      · 화로·켜진 가로등 옆을 지나면(warmth > 0) 녹음 + 가장자리가 잠깐 주황빛
      · 4단계 엔딩 조건 = 집에 닿을 때의 level (따로 게이지를 만들지 않음, lastride.md 2장)
   🌡️ D 온도계: makeThermo(parent) → { update(tempC) } — 원래 09시 시계 자리(왼쪽 위)에 같은 '탁상 전자시계' 틀
   THREE 없이 2D 캔버스·DOM만. docs/dev/commute/lastride.md 4-4장 */
(function () {
const FW = 640, FH = 360;   // 성에 그림 크기(화면에 늘려 그림 — 뿌옇게 번져 보여 오히려 자연스러움)

function rnd(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// 얼음 꽃 그림(색·투명도) + '몇일 때 얼기 시작하는지' 표(thr) 를 한 번 만들어 둠
function buildFrostMaps() {
    const r = rnd(4242);
    const c = document.createElement('canvas'); c.width = FW; c.height = FH;
    const g = c.getContext('2d');
    // 1) 얼음 결정: 가장자리에서 안쪽으로 뻗는 고사리 모양 가지
    g.lineCap = 'round';
    function fern(x, y, ang, len, w, depth) {
        let px = x, py = y;
        const steps = Math.max(3, Math.floor(len / 5));
        for (let i = 0; i < steps; i++) {
            ang += (r() - 0.5) * 0.35;
            const nx = px + Math.cos(ang) * 5, ny = py + Math.sin(ang) * 5;
            g.strokeStyle = `rgba(240,248,255,${0.22 + 0.3 * (1 - i / steps)})`; g.lineWidth = w * (1 - i / steps * 0.6);
            g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
            if (depth > 0 && i % 2 === 0) [-1, 1].forEach(sd => { if (r() < 0.85) fern(nx, ny, ang + sd * (0.75 + r() * 0.25), len * (0.22 + r() * 0.18) * (1 - i / steps), w * 0.55, depth - 1); });
            px = nx; py = ny;
        }
    }
    for (let i = 0; i < 110; i++) {
        const side = Math.floor(r() * 4), u = r();
        let x, y, ang;
        if (side === 0) { x = u * FW; y = 0; ang = Math.PI / 2; } else if (side === 1) { x = u * FW; y = FH; ang = -Math.PI / 2; }
        else if (side === 2) { x = 0; y = u * FH; ang = 0; } else { x = FW; y = u * FH; ang = Math.PI; }
        fern(x, y, ang + (r() - 0.5) * 1.2, 60 + r() * 180, 1.1 + r() * 0.9, 2);
    }
    // 살짝 번지게(얼음 결이 유리에 낀 느낌) — 번진 것 + 또렷한 것 겹침
    const c2 = document.createElement('canvas'); c2.width = FW; c2.height = FH;
    const g2 = c2.getContext('2d'); g2.filter = 'blur(1.6px)'; g2.drawImage(c, 0, 0); g2.filter = 'none'; g2.globalAlpha = 0.6; g2.drawImage(c, 0, 0);
    const crystal = g2.getImageData(0, 0, FW, FH).data;
    // 2) 뿌연 얼음막(작은 값 잡음 두 겹) + 얼기 시작하는 값
    const GN = 24, grid = []; for (let i = 0; i < (GN + 1) * (GN + 1); i++) grid.push(r());
    const grid2 = []; for (let i = 0; i < 97 * 97; i++) grid2.push(r());
    const smooth = k => k * k * (3 - 2 * k);
    function vnoise(arr, n, x, y) {
        const fx = x * n, fy = y * n, ix = Math.min(n - 1, Math.floor(fx)), iy = Math.min(n - 1, Math.floor(fy)), tx = smooth(fx - ix), ty = smooth(fy - iy), W = n + 1;
        const a = arr[iy * W + ix], b = arr[iy * W + ix + 1], c2 = arr[(iy + 1) * W + ix], d = arr[(iy + 1) * W + ix + 1];
        return (a + (b - a) * tx) + ((c2 + (d - c2) * tx) - (a + (b - a) * tx)) * ty;
    }
    const thr = new Float32Array(FW * FH), base = new Uint8ClampedArray(FW * FH * 4), hazeA = new Float32Array(FW * FH), crA = new Float32Array(FW * FH);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const i = y * FW + x, u = (x / FW - 0.5) * 2, v = (y / FH - 0.5) * 2;
        const n1 = vnoise(grid, GN, x / FW, y / FH), n2 = vnoise(grid2, 96, x / FW, y / FH);
        const cr = crystal[i * 4 + 3] / 255;
        // 가운데 = 1, 가장자리·모서리 = 0 (모서리가 먼저 얼게 네제곱 둥근 네모) + 잡음 + 결정 자리는 더 먼저
        const edge = 1 - Math.pow(Math.pow(Math.abs(u), 4) + Math.pow(Math.abs(v), 4), 0.25);
        thr[i] = Math.max(0, edge * 1.05 + (n1 - 0.5) * 0.28 - cr * 0.12);
        hazeA[i] = 0.42 + n1 * 0.3 + n2 * 0.16;   // 뿌연 막(깊이 얼수록 진해짐)
        crA[i] = Math.min(1, cr * 1.2);             // 얼음 결(자라는 끝에서부터 보임)
        base[i * 4] = 200 + 50 * cr; base[i * 4 + 1] = 218 + 35 * cr; base[i * 4 + 2] = 242 + 13 * cr;
    }
    return { thr, base, hazeA, crA };
}

function makeFrost(parent) {
    const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH;
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
    const warm = document.createElement('div');   // 녹을 때 가장자리 주황빛
    warm.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse at center, rgba(255,140,50,0) 45%, rgba(255,140,50,0.55) 100%);mix-blend-mode:screen;';
    parent.appendChild(cv); parent.appendChild(warm);
    const g = cv.getContext('2d'), img = g.createImageData(FW, FH), out = img.data;
    const { thr, base, hazeA, crA } = buildFrostMaps();
    let level = 0, drawn = -1, warmShow = 0;
    const RISE = 1 / 150;   // 온기 없이 150초면 다 얼어붙음(집에 닿는 약 142초에 거의 다) — 4단계에서 시험하며 정함
    const MELT = 0.18;      // 온기 1일 때 1초에 녹는 양 — 증기 도시(16초)를 화로 쪽 차선으로 달리면 약 0.15 녹음
    function draw() {
        // 중반까지는 가장자리에만(길이 가려지지 않게), 끝으로 갈수록 빠르게 덮음: 0.45 → 약 0.33 · 0.7 → 0.6 · 0.93 → 0.92
        const L = Math.pow(level, 1.4) * 1.02;
        for (let i = 0, n = FW * FH; i < n; i++) {
            const d = L - thr[i], j = i * 4;
            if (d <= 0) { out[j + 3] = 0; continue; }
            const a = crA[i] * Math.min(1, d / 0.03) + hazeA[i] * Math.min(1, d / 0.28) * (1 - crA[i] * 0.5);
            out[j] = base[j]; out[j + 1] = base[j + 1]; out[j + 2] = base[j + 2];
            out[j + 3] = Math.min(255, a * 255);
        }
        g.putImageData(img, 0, 0); drawn = level;
    }
    return {
        get level() { return level; },
        set(v) { level = Math.max(0, Math.min(1, v)); },
        update(dt, warmth = 0) {
            level = Math.max(0, Math.min(1, level + dt * RISE - dt * warmth * MELT));
            warmShow += (Math.min(1, warmth) - warmShow) * Math.min(1, dt * (warmth > warmShow ? 12 : 2.5));
            warm.style.opacity = (warmShow * 0.8).toFixed(3);
            if (Math.abs(level - drawn) > 0.002) draw();
        },
        show(on) { cv.style.display = warm.style.display = on ? '' : 'none'; },
    };
}

// 🌡️ 온도계: 원래 09시 HUD 시계(하얀 테두리 + 까만 화면 + 빛나는 숫자) 모양 + 옆에 작은 막대 온도계
function makeThermo(parent) {
    const st = document.createElement('style');
    st.textContent = `
    .lr-thermo{position:fixed;left:16px;top:14px;z-index:3;display:flex;align-items:stretch;gap:0;pointer-events:none;font-family:"Noto Sans KR",sans-serif}
    .lr-thermo .dev{position:relative;display:flex;align-items:center;gap:10px;padding:8px 14px 8px 10px;border:2px solid #f4f4f2;border-radius:12px;background:#050608;box-shadow:0 2px 10px rgba(0,0,0,.5)}
    .lr-thermo .tube{position:relative;width:10px;height:40px;border-radius:6px;background:#1a2030;border:1.5px solid rgba(220,230,255,.55)}
    .lr-thermo .tube i{position:absolute;left:1.5px;right:1.5px;bottom:1.5px;border-radius:4px;background:#ff6a4a;transition:height .3s,background .6s}
    .lr-thermo .tube b{position:absolute;left:50%;bottom:-7px;transform:translateX(-50%);width:15px;height:15px;border-radius:50%;background:#ff6a4a;border:1.5px solid rgba(220,230,255,.55);transition:background .6s}
    .lr-thermo .num{font:900 30px/1 "Consolas","Menlo",monospace;letter-spacing:.02em;color:#cfe9ff;filter:drop-shadow(0 0 1.5px rgba(190,220,255,.8)) drop-shadow(0 0 7px rgba(110,190,255,.35));min-width:3.2em;text-align:right}
    .lr-thermo .unit{position:absolute;top:6px;right:8px;font:700 9px/1 sans-serif;letter-spacing:.06em;color:rgba(220,230,255,.55)}
    .lr-thermo.cold .num{color:#9fe0ff;animation:lrShiver 2.6s infinite}
    @keyframes lrShiver{0%,92%,100%{transform:none}94%{transform:translateX(-1px)}96%{transform:translateX(1px)}98%{transform:translateX(-1px)}}`;
    document.head.appendChild(st);
    const el = document.createElement('div'); el.className = 'lr-thermo';
    el.innerHTML = '<div class="dev"><div class="tube"><i></i><b></b></div><span class="num">-12</span><span class="unit">°C</span></div>';
    parent.appendChild(el);
    const num = el.querySelector('.num'), fill = el.querySelector('.tube i'), bulb = el.querySelector('.tube b');
    let shown = null;
    return {
        el,
        update(tempC) {
            const v = Math.round(tempC);
            if (v === shown) return; shown = v;
            num.textContent = (v < 0 ? '−' : '') + Math.abs(v);
            const k = Math.max(0, Math.min(1, (tempC + 40) / 28));   // −12°C = 가득 · −40°C = 바닥
            fill.style.height = (6 + k * 26) + 'px';
            const col = k > 0.5 ? '#ff6a4a' : k > 0.2 ? '#7fb6ff' : '#bfe8ff';
            fill.style.background = bulb.style.background = col;
            el.classList.toggle('cold', tempC <= -30);
        },
        show(on) { el.style.display = on ? '' : 'none'; },
    };
}
// 이어 달리기 시간 → 온도: 시작 −12°C → 집에 닿을 무렵(약 142초) −40°C, 그 뒤는 그대로
function lastrideTemp(t, arrive = 142) { const k = Math.max(0, Math.min(1, t / arrive)); return -12 - 28 * (k * (0.6 + 0.4 * k)); }

window.makeFrost = makeFrost;
window.makeThermo = makeThermo;
window.lastrideTemp = lastrideTemp;
})();
