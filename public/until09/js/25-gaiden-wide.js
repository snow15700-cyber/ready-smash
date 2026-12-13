/* 25-gaiden-wide.js — 네온 출근길: 처음 터널을 빠져나올 때 눈부신 빛과 함께 화면이 PC 화면 가득 펼쳐짐 (12/6 사용자: PC에서만, 그래픽 부하 없게)
   - 원래 게임 화면은 가로 최대 600px(세로로 긴 화면). 카메라는 위아래 시야가 고정이라, 그림판(canvas)만 창 가득 넓히면
     가운데는 그대로이고 양옆 풍경만 더 보임 → 판정·조작·박자는 그대로.
   - 펼치기: 넓히는 순간 그림판 크기를 한 번만 바꾸고(넓을 땐 해상도 배율을 조금 낮춤: 고사양 1.25 · 저사양 1), 가운데만 보이게 잘라 둔 것을
     CSS로 양옆을 열어 보여 줌 → 매 프레임 크기를 바꾸지 않아 끊김 없음.
   - 눈부심: 3D가 아니라 화면 위에 얇은 하얀 막(div) 하나의 투명도만 바꿈 → 그래픽 부하 거의 없음.
     터널 출구 1.5박 전부터 점점 밝아지다가, 나오는 박에 가장 밝고 그때 화면이 펼쳐짐, 1초쯤에 걸쳐 걷힘.
   - 판이 끝나면(달리기·충돌 연출이 아니면) 다시 좁아짐.
   - PC만: 마우스(가리키는 장치가 정밀 + 마우스 올리기 가능) + 창이 게임 칸보다 넉넉히 넓을 때. 주소 ?wide=0 끔 · ?wide=1 늘 켬(시험).
   21-gaiden.js 의 scrollEnvironment 감싼 곳에서 매 프레임 gaidenWide.tick(달리는 중, 박, 지금 장면) 을 부름.
   마지막 퇴근길(31-lastride.js)은 gaidenWide.plain(달리는 중, 펼칠 때) — 다리에 들어설 때(48초) 하얀 눈빛과 함께.
   docs/dev/commute/gaiden.md 3-11장 */
(function () {
const Q = new URLSearchParams(location.search).get('wide');
const EXIT_BEAT = 8 * 4;            // 21-gaiden.js SCENE_BARS: 8마디에 터널 → 노을
const PRE = 1.5;                    // 출구 몇 박 전부터 밝아질지
const PEAK = 0.92, FADE = 0.45;     // 가장 밝을 때 · 걷히는 빠르기(초)
const OPEN_MS = 900;                // 양옆이 열리는 시간

const isPC = () => {
    if (Q === '0') return false;
    if (Q === '1') return true;
    try { return matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth >= container.clientWidth + 160; } catch (e) { return false; }
};

let state = 'narrow';               // narrow · wide · closing
let glareT = -1, closeTimer = null;
const glare = document.createElement('div');
glare.id = 'gaidenGlare';
glare.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;display:none;' +
    'background:radial-gradient(ellipse 70% 60% at 50% 40%, rgba(255,252,240,1) 0%, rgba(255,240,250,.9) 35%, rgba(255,215,245,.55) 70%, rgba(220,200,255,.25) 100%)';
document.body.appendChild(glare);

function setGlare(o) {
    if (o <= 0.003) { if (glare.style.display !== 'none') { glare.style.display = 'none'; glare.style.opacity = 0; } return; }
    glare.style.display = 'block'; glare.style.opacity = o.toFixed(3);
}

/* 넓은 그림판 자리 잡기 (창 크기가 바뀌어도 다시 부름) */
function layout() {
    const r = container.getBoundingClientRect(), W = document.documentElement.clientWidth, H = r.height;
    renderer.setPixelRatio(Math.min(devicePixelRatio, hiMode ? 1.25 : 1));
    renderer.setSize(W, H);
    const c = renderer.domElement;
    c.style.position = 'fixed'; c.style.left = '0px'; c.style.top = r.top + 'px';
    camera.aspect = W / H; camera.updateProjectionMatrix();
    return (W - r.width) / 2;           // 한쪽에 새로 보이는 폭
}
function open() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    const c = renderer.domElement, side = layout();
    c.style.transition = 'none';
    c.style.clipPath = `inset(0 ${side}px 0 ${side}px)`;        // 처음엔 가운데만 (좁을 때와 똑같이 보임)
    void c.offsetWidth;
    c.style.transition = `clip-path ${OPEN_MS}ms cubic-bezier(.2,.8,.2,1), filter 0.35s ease`;
    c.style.clipPath = 'inset(0 0px 0 0px)';
    state = 'wide';
}
function close(now) {
    const c = renderer.domElement;
    if (state === 'wide' && !now) {
        const side = (document.documentElement.clientWidth - container.clientWidth) / 2;
        c.style.transition = 'clip-path 500ms ease, filter 0.35s ease';
        c.style.clipPath = `inset(0 ${side}px 0 ${side}px)`;
        state = 'closing';
        closeTimer = setTimeout(() => close(true), 520);
        return;
    }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    c.style.transition = ''; c.style.clipPath = ''; c.style.position = ''; c.style.left = ''; c.style.top = '';
    renderer.setPixelRatio(Math.min(devicePixelRatio, hiMode ? 1.75 : 1.25));
    renderer.setSize(container.clientWidth, container.clientHeight);
    camera.aspect = container.clientWidth / container.clientHeight; camera.updateProjectionMatrix();
    state = 'narrow';
}

// 원래 코드가 그림판 크기·카메라 비율을 게임 칸에 맞춰 되돌리는 곳들(창 크기 바꿈·고사양 바꿈·판 시작) → 넓을 땐 다시 넓게
addEventListener('resize', () => { if (state === 'wide') layout(); });
const _aq = applyQuality;
applyQuality = function () { _aq(); if (state === 'wide') layout(); };
// 판이 끝나면(결과 화면) 좁아지기 시작, 다시 하기로 새 판을 준비할 땐 그 전에 바로 좁게.
// (결과 화면·카운트다운 동안엔 tick 이 불리지 않아, 넓은 그림판에 게임 칸 비율 카메라로 그려져 화면이 옆으로 늘어나 보였음 — 12/7 사용자 제보)
const _go = onGameOver;
onGameOver = function (isWin) { if (state === 'wide') close(false); return _go.apply(this, arguments); };
const _ig = initGame;
initGame = function (opts) { if (state !== 'narrow') close(true); glareT = -1; lastBeat = -1e9; setGlare(0); return _ig.apply(this, arguments); };

let lastBeat = -1e9;
function tick(playing, beat, sceneKind) {
    const active = playing || gameState === 'CRASH';
    if (!active || !isPC()) {
        if (state === 'wide') close(false);
        setGlare(0); glareT = -1; lastBeat = -1e9;
        return;
    }
    if (beat < lastBeat - 4) { if (state !== 'narrow') close(true); glareT = -1; }   // 새 판(곡이 처음으로)
    lastBeat = beat;
    if (state === 'wide') {
        // 원래 코드가 판 시작·연출 때 비율을 게임 칸으로 되돌리면 다시 맞춤
        const c = renderer.domElement, a = c.clientWidth / Math.max(1, c.clientHeight);
        if (Math.abs(camera.aspect - a) > 0.001) { camera.aspect = a; camera.updateProjectionMatrix(); }
    }
    // 눈부심: 출구 전엔 박에 맞춰 점점, 나온 뒤엔 시간으로 걷힘
    if (glareT < 0 && state === 'narrow' && playing && beat > EXIT_BEAT - PRE && beat < EXIT_BEAT + 8) {
        const k = Math.min(1, (beat - (EXIT_BEAT - PRE)) / PRE);
        setGlare(PEAK * k * k * k);
        if (beat >= EXIT_BEAT) { glareT = performance.now(); open(); }
    } else if (glareT >= 0) {
        const s = (performance.now() - glareT) / 1000;
        setGlare(PEAK * Math.exp(-Math.max(0, s - 0.12) / FADE));
    }
    // 시험(?wide=1)으로 곡 중간부터 시작한 경우: 터널 밖이면 바로 넓게
    if (state === 'narrow' && glareT < 0 && sceneKind !== 'tunnel' && beat >= EXIT_BEAT + 8) { glareT = performance.now() - 5000; open(); }
}
/* 다른 코스용 간단 펼치기(31-lastride.js 마지막 퇴근길): 매 프레임 plain(달리는 중?, 지금 펼칠 때?) — 눈부심은 그 코스가 직접 */
function plain(playing, want) {
    const active = playing || gameState === 'CRASH';
    if (!active || !isPC()) { if (state === 'wide') close(false); return state; }
    if (state === 'wide') {
        const c = renderer.domElement, a = c.clientWidth / Math.max(1, c.clientHeight);
        if (Math.abs(camera.aspect - a) > 0.001) { camera.aspect = a; camera.updateProjectionMatrix(); }
    } else if (want && state === 'narrow') open();
    else if (!want && state === 'wide') close(false);
    return state;
}
window.gaidenWide = { tick, plain, get state() { return state; }, isPC };
})();
