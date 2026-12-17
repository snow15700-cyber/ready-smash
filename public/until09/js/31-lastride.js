/* 31-lastride.js — 5번째 코스 '마지막 퇴근길' v2 게임 연결 (3단계, 12/17 — 시험 중)
   · ?lastride = 로비에 5번째 카드 표시 · ?lastride=go = 로비에서 바로 이 코스 선택
   · 장면 = 27-lastride-scenes.js (겨울 5종 · 굽은 길 B/C · A안 지평선 먼 빛)
   · 📻 라디오 = 28-lastride-radio.js · 🌙 자정 시계 = 29-lastride-fx.js · 💬 카톡 휴대폰 = 30-lastride-phone.js
   · 일반 모드 = 곡 끝까지:
       0~48초 1막(엄마 · 저난이도) → 48초 얼어붙은 강 대교(PC 와이드 확장) → 51~96초 2막(그 사람)
       → 96초 갈림길(내 차선 = 엔딩 경로) → 142초 도착 → 결과(🎬 엔딩 컷신은 4단계)
   · 충돌 = 게임오버 유지.
   docs/dev/commute/lastride.md 6장 3단계 */
(function () {
const Q = new URLSearchParams(location.search);
const LR_ON = Q.has('lastride');
window.LASTRIDE_ON = LR_ON;
const K = 'lastride';
const BPM = 89.1, BEAT0 = 0.43;
const FORK = window.LASTRIDE_FORK || 96;
const SPLIT = 102;
const ARRIVE = 142;
const TOTAL_SEC = 168.6;
const SPEED = 100;
const SIGNS = [70, 88];
const ROUTE_LANE = l => (l === 0 ? 'back' : l === 3 ? 'lake' : 'main');
const ROUTE_NAMES = { back: '← 눈 덮인 우회로', main: '↑ 정면 도심', lake: '→ 얼음 강변 지름길' };
const ENDINGS = { main: '엔딩 ① 마지막 춤', back: '엔딩 ② 엇갈린 마중', lake: '엔딩 ③ 마지막 거짓말' };
const ENDING_HINT = { main: '가장 험한 길을 버티면…', back: '가장 안전한 길 끝에는…', lake: '가장 가까워 보이는 길은…' };

/* ---- v2 장면 순서 (0~102초 공통 · 48초 얼어붙은 강 대교에서 PC 와이드 확장) ---- */
const COMMON = [['office', 24], ['city', 24], ['bridge', 28], ['city', 26]]; // = 102초
const TOURS = {
    main:    COMMON.concat([['city', 28], ['house', 38.6]]),         // ↑ 정면 도심: 눈보라 + 버려진 차 → 그의 집(불빛 켜짐)
    back:    COMMON.concat([['snowfield', 28], ['house', 38.6]]),    // ← 눈 덮인 우회로: 고요한 설원 → 그의 집(늦게 도착)
    lake:    COMMON.concat([['lake', 66.6]]),                        // → 얼음 강변 지름길: 빙판 균열 + 건너편 먼 불빛
    endless: COMMON.concat([['snowfield', 24], ['bridge', 20], ['city', 20], ['snowfield', 20]]),
};
const BLIZZ = {
    main:    [[104, 23]],
    back:    [],
    lake:    [],
    endless: [[124, 10], [186, 10]],
};

const cleared = () => ['morning', 'evening', 'night', 'gaiden'].filter(k => (userData.best[k] || 0) >= 60).length;
const seen = () => (userData.lrEndings = userData.lrEndings || {});
const seenN = () => Object.keys(ENDINGS).filter(k => seen()[k]).length;

/* ---- 코스 정보 ---- */
THEME_DB[K] = {
    name: '마지막 퇴근길', sky: 0x0d182b, fogNear: 46, fogFar: 410, light: 0x9ec5f0,
    speedMult: SPEED / 120, scoreMult: 1.5, spawnRate: 1, windowGlow: 0, sun: false,
    fixedSpeed: SPEED, goalTime: Infinity, goalSecs: ARRIVE,
};
QUOTES[K] = ['…'];
CHAR_INFO[K] = { name: '', color: '' };
COURSE_INFO[K] = {
    title: '마지막 퇴근길', who: '그 사람이 기다려요', goal: '자정까지 도착', startH: 23, level: '스토리', swatch: '#6fd8ff', neon: true, cls: 'frost',
    unlock: () => LR_ON || cleared() >= 4,
    lockText: short => (short ? '코스 4개 클리어하면 열려요' : '앞 코스 4개를 모두 클리어하면 열려요') + ` (${Math.min(4, cleared())}/4)`,
    normalText: '자정까지 · 엔딩 3개',
    endlessText: '끝나지 않는 겨울밤',
    endlessOpen: () => LR_ON || (userData.best[K] || 0) >= ARRIVE,
    recText: () => {
        const best = userData.best[K] || 0, eb = userData.endlessBest[K] || 0, n = seenN();
        if (n) return `엔딩 ${n}/3` + (eb > 0 ? ` · ∞ ${eb.toFixed(1)}s` : '');
        return best > 0 ? `최고 ${best.toFixed(1)}s` : '기록 없음';
    }
};
COURSE_NAMES[K] = '마지막 퇴근길';
VOLUME[K] = 0.6;
if (!AUDIO_KEYS.includes(K)) {
    AUDIO_KEYS.push(K);
    Object.defineProperty(BGM_SRC, K, { get: () => EMBEDDED_AUDIO ? null : 'audio/' + K + '.mp3', enumerable: true });
}
Object.defineProperty(MUSIC_LOOP, K, { get: () => (runEndless && gameState === 'PLAYING' ? { start: BEAT0 + 4 * 4 * 60 / BPM, end: BEAT0 + 55 * 4 * 60 / BPM } : null), enumerable: true });
['best', 'endlessBest'].forEach(f => { if (userData[f] && userData[f][K] == null) userData[f][K] = 0; });
if (LR_ON && !COURSE_KEYS.includes(K)) COURSE_KEYS.push(K);

/* ---- 로비 카드 & 인게임 HUD 스타일 ---- */
const css = document.createElement('style');
css.textContent = `
.lb-card.neon.frost{background:linear-gradient(135deg,#0b1120 0%,#13213a 60%,#1c2a44 100%);border-color:rgba(111,216,255,.45);box-shadow:0 0 10px rgba(111,216,255,.25)}
.lb-card.neon.frost b{color:#eaf6ff;text-shadow:0 0 6px rgba(111,216,255,.8)}
.lb-card.neon.frost span{color:#a9bcd8}
.lb-card.neon.frost .sw{background:linear-gradient(90deg,#6fd8ff,#dfe8ff,#ffd6a5)!important;box-shadow:0 0 6px #ffd6a5}
.lb-card.neon.frost.sel{border-color:#ffd6a5;box-shadow:0 0 12px rgba(255,214,165,.55),0 0 22px rgba(111,216,255,.35),inset 0 0 12px rgba(111,216,255,.2)}
.lb-card.neon.frost.locked{background:linear-gradient(135deg,#0c111c,#121a2a);border-color:rgba(111,216,255,.18);box-shadow:none}
.lb-card.neon.frost.locked b{color:#9fb2cc;text-shadow:none}
#lrBanner{position:fixed;left:50%;top:32%;transform:translate(-50%,-50%);z-index:26;pointer-events:none;padding:11px 20px;border-radius:16px;font:900 18px "Noto Sans KR",sans-serif;color:#fff;
  background:rgba(10,16,32,.78);border:1px solid rgba(255,255,255,.2);opacity:0;transition:opacity .25s;text-align:center;white-space:nowrap}
#lrBanner.show{opacity:1}#lrBanner.red{background:rgba(140,20,20,.84);border-color:#ff6a5a}
#lrDark{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:24;transition:none}
#lrFlash{position:fixed;inset:0;pointer-events:none;z-index:24;opacity:0;background:radial-gradient(ellipse at center,rgba(220,240,255,0) 30%,rgba(160,220,255,.55) 100%)}
#lrPick{position:fixed;left:50%;top:20%;transform:translateX(-50%);z-index:26;pointer-events:none;width:min(92vw,440px);box-sizing:border-box;padding:12px 12px 13px;border-radius:18px;
  background:rgba(10,16,32,.94);border:2px solid #ffd296;box-shadow:0 0 22px rgba(255,200,130,.4);text-align:center;font-family:"Noto Sans KR",sans-serif;color:#fff;display:none}
#lrPick.show{display:block;animation:lrPickIn .35s ease-out}
#lrPick .pt{font:900 15px/1.35 "Noto Sans KR",sans-serif;word-break:keep-all}
#lrPick .pt em{font-style:normal;color:#ffd89a}
#lrPick .pn{font:900 38px/1 "Consolas","Menlo",monospace;color:#ffd296;margin:6px 0 8px;text-shadow:0 0 12px rgba(255,200,130,.65)}
#lrPick .pl{display:flex;gap:6px}
#lrPick .pl span{flex:1;padding:7px 4px;border-radius:10px;background:rgba(255,255,255,.08);color:#a9bcd8;font:800 12.5px/1.25 "Noto Sans KR",sans-serif;word-break:keep-all;transition:all .15s}
#lrPick .pl span.main{flex:1.55}
#lrPick .pl small{display:block;margin-top:3px;font:700 10.5px/1.2 "Noto Sans KR",sans-serif;opacity:.85}
#lrPick .pl span.on{background:#ffd296;color:#1e1408;transform:scale(1.06);box-shadow:0 0 12px rgba(255,205,135,.75)}
@keyframes lrPickIn{from{opacity:0;transform:translate(-50%,-10px)}to{opacity:1;transform:translateX(-50%)}}
#lrGlare{position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;display:none;background:radial-gradient(ellipse 70% 60% at 50% 40%,rgba(255,255,255,1) 0%,rgba(235,245,255,.9) 40%,rgba(200,225,255,.5) 75%,rgba(160,190,230,.2) 100%)}
body.lr-run .hud-col.left > .seg-device{display:none}
body.lr-run #characterPopup{display:none!important}
.lr-cd{z-index:25!important}
.lr-ph{z-index:25!important}
.lr-end-note{margin-top:6px;font:700 13px "Noto Sans KR",sans-serif;color:#a9bcd8;text-align:center}
.lr-end-list{display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap}
.lr-end-list span{padding:6px 9px;border-radius:10px;font:700 12px "Noto Sans KR",sans-serif;background:rgba(255,255,255,.08);color:#7d8aa6}
.lr-end-list span.got{background:rgba(255,210,150,.18);color:#ffe0b2;border:1px solid rgba(255,210,150,.5)}`;
document.head.appendChild(css);

const banner = document.createElement('div'); banner.id = 'lrBanner'; document.body.appendChild(banner);
const dark = document.createElement('div'); dark.id = 'lrDark'; document.body.appendChild(dark);
const flash = document.createElement('div'); flash.id = 'lrFlash'; document.body.appendChild(flash);
const glare = document.createElement('div'); glare.id = 'lrGlare'; document.body.appendChild(glare);

/* 🧭 갈림길 5초 전 안내 */
const pickEl = document.createElement('div'); pickEl.id = 'lrPick';
pickEl.innerHTML = '<div class="pt">🧭 <em>5초 안에</em> 차선을 골라 목적지를 정하세요</div><div class="pn">5</div><div class="pl"><span data-k="back">← 눈 덮인 우회로<small>안전 · 너무 멂</small></span><span class="main" data-k="main">↑ 정면 도심<small>제일 빠름 · 눈보라</small></span><span data-k="lake">→ 강변 지름길<small>지름길 · ⛔ 통제</small></span></div>';
document.body.appendChild(pickEl);
const PICK_SEC = 5;
let pickN = -1, pickCur = '';
function tickPick(playing) {
    const left = FORK - songPos;
    const on = playing && !runEndless && route == null && left > 0 && left <= PICK_SEC;
    pickEl.classList.toggle('show', on);
    if (!on) { pickN = -1; return; }
    const n = Math.ceil(left);
    if (n !== pickN) { pickN = n; pickEl.querySelector('.pn').textContent = n; try { if (actx && !isMuted) playBeep(false); } catch (e) {} }
    const cur = ROUTE_LANE(player.lane);
    if (cur !== pickCur) { pickCur = cur; pickEl.querySelectorAll('.pl span').forEach(e => e.classList.toggle('on', e.dataset.k === cur)); }
}

/* 🖥️ PC 화면 가득 (48초 얼어붙은 강 대교 진입 시 열림) */
const WIDE_AT = 48, WIDE_PRE = 1.2;
let glareT = -1, lastWide = 'narrow';
function setGlare(o) {
    if (o <= 0.003) { if (glare.style.display !== 'none') { glare.style.display = 'none'; glare.style.opacity = 0; } return; }
    glare.style.display = 'block'; glare.style.opacity = o.toFixed(3);
}
function tickWide(active) {
    const W = window.gaidenWide;
    if (!W) return;
    const pc = active && W.isPC();
    const want = pc && songPos >= WIDE_AT;
    if (pc && W.state === 'narrow' && songPos > WIDE_AT - WIDE_PRE && songPos < WIDE_AT) {
        const k = (songPos - (WIDE_AT - WIDE_PRE)) / WIDE_PRE;
        setGlare(0.75 * k * k * k);
    }
    const before = W.state;
    W.plain(active, want);
    if (before === 'narrow' && W.state === 'wide') glareT = songPos < WIDE_AT + 1 ? performance.now() : performance.now() - 5000;
    if (glareT >= 0) { const s = (performance.now() - glareT) / 1000; setGlare(0.75 * Math.exp(-Math.max(0, s - 0.12) / 0.5)); if (s > 4) glareT = -1; }
    else if (!pc || songPos < WIDE_AT - WIDE_PRE) setGlare(0);
    if (W.state !== lastWide) { lastWide = W.state; setTimeout(placePhone, 950); }
}

let bannerUntil = 0;
function say(text, red, sec = 1.6) {
    banner.textContent = text; banner.classList.add('show'); banner.classList.toggle('red', !!red);
    bannerUntil = performance.now() + sec * 1000;
}

const isL = () => selectedTheme === K;

/* ---- 세상 (처음 고를 때 1회 생성) ---- */
let world = null, phone = null, clockHud = null, radio = null;
function ensureWorld() {
    if (world) return world;
    const bg = scene.background, fog = scene.fog;
    world = buildLastride(scene, { list: TOURS.main, blizz: BLIZZ.main }, { totalSec: TOTAL_SEC });
    scene.background = bg; scene.fog = fog;
    clockHud = makeCountdown(document.body, { totalSec: TOTAL_SEC });
    phone = makePhone(document.body, { onNew: m => chime(!!m.weak) });
    placePhone(); addEventListener('resize', placePhone);
    lastridePhoneBeat(BPM, BEAT0);
    phone.show(false); clockHud.show(false);
    return world;
}

function placePhone() {
    if (!phone) return;
    const box = document.getElementById('hud'), cont = box ? box.parentElement : null;
    const r = cont ? cont.getBoundingClientRect() : { left: 0, right: innerWidth, width: innerWidth, top: 0, height: innerHeight };
    const margin = innerWidth - r.right;
    const st = phone.el.style;
    if (margin >= 290) {
        st.right = 'auto';
        st.left = Math.round(r.right + Math.min(36, (margin - 262) / 2)) + 'px';
        st.top = Math.round(r.top + Math.min(140, r.height * 0.16)) + 'px';
    } else {
        st.left = 'auto'; st.right = '12px';
        st.top = 'calc(6.8rem + env(safe-area-inset-top, 0px))';
    }
}

function chime(weak) { if (actx && !isMuted && sfxGain) try { lastrideChimeTo(weak); } catch (e) {} }
function lastrideChimeTo(weak) {
    const t = actx.currentTime, out = actx.createGain(); out.gain.value = weak ? 0.3 : 0.48; out.connect(sfxGain);
    [[1318.5, 0], [1760, 0.1]].forEach(([f, d]) => {
        const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.2, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.4);
        o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + 0.45);
    });
}

const _applyTheme = applyTheme;
applyTheme = function () {
    _applyTheme();
    const on = isL();
    if (on) ensureWorld();
    if (world) world.root.visible = on;
    if (on) {
        road.visible = false; markersGroup.visible = false;
        cityGroup.visible = false; natureGroup.visible = false; ginkgoGroup.visible = false; sunMesh.visible = false;
        ambientLight.intensity = 0; dirLight.intensity = 0;
    }
    document.body.classList.toggle('lr-run', false);
};
const _weather = buildWeather;
buildWeather = function (theme) { if (theme === K) return clearWeather(); return _weather(theme); };
const _dest = createDestination;
createDestination = function (theme) { if (theme !== K) return _dest(theme); const g = new THREE.Group(); g.position.set(0, 0, -1e6); return g; };

/* ---- 곡 시계 ---- */
let songPos = 0, lastMT = null, lastGT = Infinity, prevSong = 0;
const musicOn = () => currentMusic === K && !musicEl.paused && musicEl.dataset.key === K;
function songTotal() { return (musicOn() && musicEl.duration && isFinite(musicEl.duration)) ? musicEl.duration : TOTAL_SEC; }
function tickSong(dtGame) {
    if (musicOn()) {
        const mt = musicEl.currentTime;
        if (lastMT == null) songPos += gameTime < 1 ? mt - songPos : 0;
        else { let d = mt - lastMT; if (d < -1) { const lp = MUSIC_LOOP[K]; d += lp ? lp.end - lp.start : songTotal(); } songPos += Math.max(0, Math.min(0.25, d)); }
        lastMT = mt;
    } else { songPos += dtGame; lastMT = null; }
}
function setRate(r, keep) {
    try { musicEl.preservesPitch = keep; musicEl.webkitPreservesPitch = keep; musicEl.mozPreservesPitch = keep; if (musicEl.playbackRate !== r) musicEl.playbackRate = r; musicEl.defaultPlaybackRate = r; } catch (e) {}
}
const _rate = setMusicRate;
setMusicRate = function (r) { if (isL() && r > 1) return; return _rate(r); };

/* ---- 한 판 상태 ---- */
let route = null, phase = 'run', arriveT = 0, signs = [], spawnT = 0, crackT = 0, crackK = 0, endShown = false;
function newRun() {
    songPos = musicOn() ? musicEl.currentTime : 0; lastMT = musicOn() ? songPos : null; prevSong = songPos;
    route = null; phase = 'run'; arriveT = 0; spawnT = 2.0; crackT = 0; crackK = 0; endShown = false;
    signs.forEach(s => scene.remove(s.g)); signs = [];
    world.time = songPos;
    world.setTour(runEndless ? TOURS.endless : TOURS.main, runEndless ? SPLIT : 0, runEndless ? BLIZZ.endless : BLIZZ.main);
    world.houseLight(1);
    phone.setRoute(null);
    let n = +(localStorage.getItem('lrTalk') || 0);
    if (Q.has('talk')) n = +Q.get('talk') || 0; else try { localStorage.setItem('lrTalk', n + 1); } catch (e) {}
    phone.setTalk(n);
    dark.style.opacity = 0;
    glareT = -1; setGlare(0); placePhone();
}

/* ---- 🪧 갈림길 안내 표지판 (70초 · 88초 · 96초) ---- */
const signTexCache = {};
function signTex(kind) {
    if (signTexCache[kind]) return signTexCache[kind];
    const c = document.createElement('canvas'); c.width = 1536; c.height = 300;
    const g = c.getContext('2d');
    const panel = (x, w, col, l1, l2, warn) => {
        g.fillStyle = col; g.fillRect(x + 6, 6, w - 12, 288);
        g.strokeStyle = 'rgba(235,245,255,.85)'; g.lineWidth = 6; g.strokeRect(x + 16, 16, w - 32, 268);
        g.fillStyle = '#f4f8ff'; g.font = '900 72px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.fillText(l1, x + w / 2, 128);
        g.fillStyle = warn || '#dfe8ff'; g.font = '800 46px "Noto Sans KR", sans-serif'; g.fillText(l2, x + w / 2, 220);
    };
    if (kind === 'fork') {
        panel(0, 384, '#24486a', '← 우회로', '38km · 안전');
        panel(384, 768, '#1d5a3c', '↑ 정면 도심', '21km · ⚠ 눈보라 경보', '#ffd27a');
        panel(1152, 384, '#5a2a24', '→ 강변 지름길', '9km · ⛔ 통행 금지', '#ff9a8a');
    } else {
        const far = kind === 'pre1' ? '3km' : '1km';
        panel(0, 1536, '#1d3a5a', `갈림길 ${far} 앞`, '← 눈 덮인 우회로 38km  ·  ↑ 정면 도심 21km ⚠  ·  → 강변 지름길 9km ⛔');
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 2;
    return (signTexCache[kind] = t);
}
function buildSign(kind) {
    const g = new THREE.Group();
    const pole = new THREE.MeshLambertMaterial({ color: 0x5a6274 }), snow = new THREE.MeshLambertMaterial({ color: 0xdfe8f4 });
    [-14.5, 14.5].forEach(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11, 0.6), pole); p.position.set(x, 5.5, 0); g.add(p); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(30, 0.7, 0.7), pole); beam.position.set(0, 10.6, 0); g.add(beam);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.35, 1.1), snow); cap.position.set(0, 11.15, -0.1); g.add(cap);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.7), new THREE.MeshBasicMaterial({ map: signTex(kind), color: 0xc4d0e2 }));
    board.position.set(0, 8.2, 0.4); g.add(board);
    [-8, 0, 8].forEach(x => { const l = glowSprite(0xffc680, 2.2); l.position.set(x, 10.9, 0.9); g.add(l); });
    if (kind === 'fork') {
        const post = new THREE.MeshLambertMaterial({ color: 0xff8a2a, emissive: 0x6a2a00 });
        [-6, 6].forEach(x => { for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.1, 6), post); p.position.set(x, 0.55, -i * 6 + 6); g.add(p); } });
    }
    return g;
}
function tickSigns() {
    if (runEndless) return;
    const want = SIGNS.map((t, i) => [t, i ? 'pre2' : 'pre1']).concat([[FORK, 'fork']]);
    want.forEach(([t, kind]) => {
        if (signs.some(s => s.kind === kind) || songPos < t - 5 || songPos > t + 0.5) return;
        const g = buildSign(kind); g.position.z = -(t - songPos) * SPEED; scene.add(g);
        signs.push({ kind, g, t });
    });
    for (let i = signs.length - 1; i >= 0; i--) {
        const s = signs[i]; s.g.position.z = -(s.t - songPos) * SPEED;
        if (s.g.position.z > 40) { scene.remove(s.g); s.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); signs.splice(i, 1); }
    }
}

/* ---- 갈림길 선택 ---- */
function pickRoute() {
    route = ROUTE_LANE(player.lane);
    world.setTour(TOURS[route], 0, BLIZZ[route]);
    phone.setRoute(route);
    say('📍 목적지: ' + ROUTE_NAMES[route], false, 2.4);
    try { if (actx && !isMuted) playBeep(true); } catch (e) {}
    setTimeout(() => {
        if (!isL() || gameState !== 'PLAYING') return;
        if (route === 'back') say('… 눈 덮인 외곽 길, 고요해졌어요', false, 2.2);
        if (route === 'lake') say('⛔ 통행 금지 — 얼음 강변 위를 달려요', true, 2.4);
    }, 2600);
}
function crack(k) {
    if (!actx || isMuted) return;
    try {
        const t = actx.currentTime, len = 0.35 + 0.4 * k, buf = actx.createBuffer(1, Math.floor(actx.sampleRate * len), actx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) { const e = Math.pow(1 - i / d.length, 3); d[i] = (Math.random() * 2 - 1) * e * (Math.random() < 0.03 ? 1 : 0.35); }
        const src = actx.createBufferSource(); src.buffer = buf;
        const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 1600; bp.Q.value = 2.5;
        const lo = actx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 220;
        const gn = actx.createGain(); gn.gain.value = 0.25 + 0.5 * k;
        src.connect(bp); bp.connect(gn); src.connect(lo); lo.connect(gn); gn.connect(sfxGain || masterGain); src.start(t);
    } catch (e) {}
}

/* ---- 매 프레임 ---- */
let curveCheck = 0;
const _scroll = scrollEnvironment;
scrollEnvironment = function (dist) {
    if (!isL() || !world) { if (radio) radio.setOn(false); return _scroll(dist); }
    const playing = gameState === 'PLAYING', ending = gameState === 'SUCCESS_ANIM';
    if (playing || ending) {
        const dt = dist / Math.max(1, roadSpeed || SPEED);
        if (playing && gameTime < lastGT) newRun();
        lastGT = gameTime;
        tickSong(dt);
        const ts = playing ? player.timeScale : 1;
        if (musicOn() && Math.abs(musicEl.playbackRate - ts) > 0.01) setRate(ts, ts >= 0.99);
        const sd = Math.max(0, songPos - prevSong); prevSong = songPos;
        world.update(sd, ending ? Math.max(0, roadSpeed) : SPEED);
        if (playing && !runEndless && route == null && songPos >= FORK) pickRoute();
        tickSigns();
        // 우회로(엔딩 ②) 도착 무렵 현관 불빛이 희미하게 남음 / 호수(엔딩 ③) 얼음 금 소리
        if (route === 'back') world.houseLight(songPos < ARRIVE - 4 ? 1 : 0.35);
        if (route === 'lake' && songPos > SPLIT + 2) {
            crackK = Math.min(1, (songPos - SPLIT) / (ARRIVE - SPLIT));
            crackT -= sd;
            if (crackT <= 0) { crack(crackK); crackT = 3.2 - 2.4 * crackK + Math.random() * 1.2; if (crackK > 0.55) flash.style.opacity = 0.35 * crackK; }
        }
        flash.style.opacity = Math.max(0, (+flash.style.opacity || 0) - sd * 1.5);

        const bz = world.blizzard();
        const sig = phone.update(songPos, { route: songPos < FORK ? null : runEndless ? 'endless' : route, blizzard: bz.b }).signal;
        if (radio) radio.setStatic(0.06 + (1 - sig) * 0.9);
        if (playing && bz.warn >= 0) say(`🌨️ 눈보라가 와요 — 앞차 미등을 보세요 (${Math.ceil(bz.warn)})`, false, 0.3);
        clockHud.update(songPos, songTotal());
    } else {
        if (world.time > 18) world.time = 2;
        world.update(Math.min(0.05, dist / SPEED || 1 / 60), SPEED * 0.28);
        if (radio) radio.setStatic(0.1);
    }
    if (!radio && actx && musicSrc && currentMusic === K) radio = makeRadioChain(actx, musicSrc, musicGain);
    if (radio) radio.setOn(currentMusic === K);
    const show = playing || ending;
    phone.show(show && (phase === 'run' || (ending && songPos < ARRIVE + 4)));
    clockHud.show(show);
    tickWide(show);
    tickPick(playing);
    document.body.classList.toggle('lr-run', show || gameState === 'COUNTDOWN');
    dark.style.opacity = ending ? Math.max(0, Math.min(1, (songPos - ARRIVE - 4) / 3.5)) : 0;
    if (performance.now() > bannerUntil) banner.classList.remove('show');
    curveTick((world.time - BEAT0) * BPM / 60, SPEED, BPM, 2, false);
    window.CURVE_SPRITES_ON = true;
    if ((curveCheck -= 1) <= 0) { curveScene(scene); curveCheck = 20; }
};

/* ---- 다른 차 스폰 (v2 난이도 곡선: 1막 엄마 구간 쉬움 → 2막 보통 → 정면 도심 최고 긴장감) ---- */
const DARK_COLS = [0x3a4252, 0x5a2a2a, 0x2a3a4a, 0x4a4a52, 0x30363f];
const MODELS = ['santafe', 'pony', 'sonata'];
const _spawn = spawnEnemies;
spawnEnemies = function (dt) {
    if (!isL()) return _spawn(dt);
    if (!world || phase !== 'run') return;
    spawnT -= dt; if (spawnT > 0) return;
    const t = songPos;
    if (!runEndless && t > FORK - 7 && t < FORK + 1) return; // 갈림길 앞 7초 비움
    if (!world.trafficAhead()) return;

    const bigRoad = route === 'main' && t > SPLIT;
    const quietRoad = (route === 'back' || route === 'lake') && t > SPLIT;
    // 난이도 곡선: 1막(0~50초) 아주 여유롭게 → 2막(50~96초) 보통 → 3막 정면 도심 험함 / 우회로·강변 고요함
    if (t < 50) spawnT = 2.0 + Math.random() * 0.7;
    else if (t < FORK) spawnT = 1.15 + Math.random() * 0.45;
    else if (bigRoad) spawnT = 0.68 + Math.random() * 0.32;
    else if (quietRoad) spawnT = 1.65 + Math.random() * 0.65;
    else spawnT = 0.95 + Math.random() * 0.4;

    const lanes = [0, 1, 2, 3].filter(l => !enemies.some(e => Math.abs(e.meshGroup.position.x - laneCenters[l]) < 1 && e.meshGroup.position.z < -150));
    lanes.sort(() => Math.random() - 0.5);
    const maxN = t < 50 ? 1 : (bigRoad ? 2 : (Math.random() < 0.3 ? 2 : 1));
    const n = Math.min(lanes.length - 1, maxN); // 빈 차선 하나는 항상 보장
    for (let i = 0; i < n; i++) {
        const stopped = bigRoad && Math.random() < 0.45;
        const c = createCarMesh(MODELS[Math.floor(Math.random() * MODELS.length)], stopped ? 0x9aa6b8 : DARK_COLS[Math.floor(Math.random() * DARK_COLS.length)]);
        c.mesh.position.set(laneCenters[lanes[i]], 0, -240 - Math.random() * 30);
        if (stopped) hazard(c.mesh); else world.trafficLight(c.mesh);
        scene.add(c.mesh);
        enemies.push({ meshGroup: c.mesh, width: c.width, length: c.length, speed: stopped ? 0 : SPEED - (45 + Math.random() * 20), passed: false, kind: stopped ? 'abandoned' : 'single' });
    }
};
const hazMat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0xffb030, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
setInterval(() => { hazMat.opacity = hazMat.opacity > 0.5 ? 0.08 : 1; }, 420);
function hazard(mesh) {
    [-0.8, 0.8].forEach(x => [2.1, -2.1].forEach(z => { const s = new THREE.Sprite(hazMat); s.scale.set(1.6, 1.6, 1); s.position.set(x, 0.85, z); mesh.add(s); }));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.25, 2.4), new THREE.MeshLambertMaterial({ color: 0xe8eef8 })); roof.position.y = 1.55; mesh.add(roof);
}

/* ---- 도착 & 결과 ---- */
const _update = update;
update = function (realDt) {
    if (!isL() || !world) return _update(realDt);
    if (gameState === 'PLAYING' && !runEndless && phase === 'run' && songPos >= ARRIVE) {
        phase = 'arrive'; arriveT = 0;
        gameState = 'SUCCESS_ANIM';
        hideRaceNotices();
        enemies.forEach(e => removeCar(e.meshGroup)); enemies = [];
        document.getElementById('controls').classList.add('hidden');
        player.slowTimer = 0; player.timeScale = 1.0; setGrayscale(false);
        player.invincibleTimer = 0; player.meshGroup.visible = true;
        player.isJumping = false; player.isGliding = false; player.glideLeft = 0;
        player.meshGroup.position.y = 0; player.meshGroup.rotation.x = 0;
        updateScreenFx();
        if (!seen()[route]) { seen()[route] = 1; saveData(); }
    }
    if (gameState === 'SUCCESS_ANIM' && phase === 'arrive') {
        arriveT += realDt;
        roadSpeed = SPEED * Math.max(0, 1 - arriveT / 5) ** 1.5;
        roadOffset += roadSpeed * realDt;
        scrollEnvironment(roadSpeed * realDt);
        const pm = player.meshGroup;
        pm.position.x = THREE.MathUtils.lerp(pm.position.x, route === 'lake' ? pm.position.x : 0, 1.5 * realDt);
        pm.rotation.z *= 0.9;
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, pm.position.x * 0.5, realDt);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 11, 0.4 * realDt);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, 18, 0.4 * realDt);
        camera.lookAt(pm.position.x * 0.5, 1, -40);
        if (songPos >= ARRIVE + 8 && !endShown) { endShown = true; onGameOver(true); }
        return;
    }
    return _update(realDt);
};

const _over = onGameOver;
onGameOver = function (isWin) {
    if (!isL()) return _over(isWin);
    phase = 'done';
    _over(isWin);
    const title = document.getElementById('endTitle');
    const box = document.getElementById('onlinePanel');
    if (runEndless) title.textContent = '끝나지 않는 겨울밤 ❄️';
    else if (isWin) title.textContent = ENDINGS[route] || '도착';
    else title.textContent = '길이 끊겼어요 ❄️';
    title.className = 'text-3xl font-black mb-4 text-center drop-shadow-2xl ' + (isWin ? 'text-amber-200' : 'text-sky-200');
    document.getElementById('finalCourse').innerHTML = `${COURSE_NAMES[K]}${runEndless ? ' <svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> 무한모드' : ''} · ${isWin ? '고른 길 ' + (ROUTE_NAMES[route] || '') : '달린 시간'}`;
    const list = ['main', 'back', 'lake'].map(k => `<span class="${seen()[k] ? 'got' : ''}">${seen()[k] ? ENDINGS[k] : '🔒 ' + ENDING_HINT[k]}</span>`).join('');
    box.innerHTML = `<h3 class="text-sky-200 text-sm font-bold mb-1 text-center">❄️ 엔딩 모음 ${seenN()}/3</h3><div class="lr-end-list">${list}</div>` +
        (isWin && !runEndless ? '<p class="lr-end-note">🎬 엔딩 컷신은 다음 단계(4단계)에서 연결돼요</p>' : '') +
        '<p class="lr-end-note" style="font-weight:500;font-size:12px">🧪 시험 코스라 코인·랭킹은 아직 없어요</p>';
    if (!runEndless && isWin && seenN() === 3) setTimeout(() => showToast('💌 엔딩 3개를 다 모았어요 — 에필로그는 4단계에서!'), 900);
};
const _rro = renderResultOnline, _reo = renderEndlessOnline;
renderResultOnline = function (...a) { if (isL()) return; return _rro(...a); };
renderEndlessOnline = function (...a) { if (isL()) return; return _reo(...a); };
if (window.Smash) {
    const _st = Smash.start, _fi = Smash.finish;
    Smash.start = function (course, ...a) { if (course === K) { Smash.run = null; return; } return _st.call(Smash, course, ...a); };
    Smash.finish = function (secs) {
        if (!isL()) return _fi.call(Smash, secs);
        const row = document.getElementById('smashCoin'); if (row) { row.textContent = '🧪 시험 코스 — 코인 없음'; row.className = 'font-bold text-gray-400'; }
    };
}
setInterval(() => { if (isL() && (gameState === 'WIN' || gameState === 'GAMEOVER') && musicOn() && musicEl.currentTime > 166) stopAllMusic(2); }, 500);

const _popup = showPopup; showPopup = function () { if (!isL()) return _popup(); };
const _petSay = petSay; petSay = function (...a) { if (isL()) return; return _petSay(...a); };
const _endless = showEndlessBanner; showEndlessBanner = function (s) { if (isL()) return; return _endless(s); };
const _clock = updateRaceClock; updateRaceClock = function () { if (isL()) return; return _clock(); };

const _defEndless = defaultEndless;
defaultEndless = function (force) { _defEndless(force); if (isL() && (userData.best[K] || 0) < ARRIVE) endlessMode = false; };
const _lobbyUI = updateLobbyUI;
updateLobbyUI = function () {
    _lobbyUI();
    if (LR_ON && !userData.lastrideOpened && COURSE_INFO[K].unlock() && !Q.has('lastride')) { userData.lastrideOpened = true; saveData(); setTimeout(() => showToast(`❄️ 새 코스 '${COURSE_NAMES[K]}'이 열렸어요`), 600); }
};
if (LR_ON && Q.get('lastride') === 'go') {
    setTimeout(() => { if (gameState === 'LOBBY') { selectedTheme = K; applyTheme(); defaultEndless(true); updateLobbyUI(); } }, 300);
}
if (LR_ON) window.__lastride = {
    get world() { return world; }, get songPos() { return songPos; }, set songPos(v) { songPos = v; prevSong = v; if (world) world.time = v; if (musicOn()) try { musicEl.currentTime = v; lastMT = v; } catch (e) {} },
    get route() { return route; }, get phase() { return phase; }, get phone() { return phone; }, TOURS, FORK, ARRIVE,
};
})();
