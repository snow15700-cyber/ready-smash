/* 21-gaiden.js — 새 코스 '네온 출근길'(키 gaiden = 옛 가제 '출근길 외전') 게임 연결 (3단계 버스·오토바이 + 패턴 난이도 · 4단계 리듬 시험)
   로비 4번째 카드 = 출근길·퇴근길·소풍길 중 2개 클리어하면 열림(5단계). 주소에 ?gaiden 이 있으면 시험용으로 늘 열림 + 시험 훅 window.__gaiden. 코인·랭킹·명예의 전당은 다른 코스와 같은 서버 함수(6단계, supabase/75).
   원래 09시 파일은 거의 안 건드리고, 여기서 코스 정보를 더하고 함수 몇 개를 감쌈:
     applyTheme(배경 바꾸기) · scrollEnvironment(배경 흐름 + 굽은 길 + 오토바이 차선 바꾸기) · spawnEnemies(버스·오토바이 섞기)
     · createDestination(도착지: 무한모드만이라 안 나옴)
   원래 파일에서 고친 곳: 03-lobby-ui.js 코스 목록·무한모드만(endlessOnly) · 12-background-update.js 충돌(e.noJump = 점프로 못 넘음)·고정 속도(fixedSpeed) · index.html 스크립트 4줄.
   docs/dev/commute/gaiden.md 2·3-4·3-5·3-6장 */
(function () {
const GAIDEN_ON = new URLSearchParams(location.search).has('gaiden');
const clearedCount = () => ['morning', 'evening', 'night'].filter(k => (userData.best[k] || 0) >= 60).length;
window.GAIDEN_ON = GAIDEN_ON;
const K = 'gaiden';
const CURVE_LEVEL = 2;          // 굽은 길 B 중간 (사용자 확정 12/6)
const BPM = NEON_BEAT.BPM, BEAT0 = NEON_BEAT.BEAT0;

/* ---- 코스 정보 (5단계 사용자 확정 12/6: 이름 '네온 출근길' · 잔소리 김부장.exe(홀로그램 김부장) · 로비 제목 그대로 · 난이도 쉬움) ---- */
THEME_DB[K] = { name: '네온 출근길', sky: 0x7048a8, fogNear: 60, fogFar: 430, light: 0xffc8f0, speedMult: 0.8, scoreMult: 1.3, spawnRate: 1, windowGlow: 0, sun: false };
QUOTES[K] = [
    "박자도 못 맞추면서 무슨 출근이야!", "나때는 버스 사이로 칼같이 빠졌어!", "김부장.exe가 응답을 기다리는 중… 빨리 와!",
    "오토바이 깜빡이 못 봤어? 시말서 업로드한다!", "출근 기록은 0과 1로 다 남고 있어!", "홀로그램이라고 무시하나? 다 보여!",
    "지각하면 연봉 데이터 삭제야!", "네온 구경하러 온 거 아니지?!", "쿵, 쿵! 박자 맞춰서 피하라고!",
    "버스는 점프로 못 넘는다고 몇 번 말해!", "김대리는 벌써 접속했어!", "시스템 경고: 이 사원 또 늦음!",
    "나때는 전화선 인터넷으로도 09시에 접속했어!", "터널에서 졸면 안 돼! 다 보고 있어!", "다리 경치 볼 시간 있으면 엑셀이나 봐!",
    "업데이트 핑계 대지 마! 재부팅도 안 돼!", "음악 빨라졌지? 내 화도 빨라지는 중이야!", "로그인 09:00:00! 1초라도 늦으면 끝이야!",
    "오류 404: 이 사원의 성실함을 찾을 수 없음!", "버퍼링 걸린 것처럼 굴지 말고 달려!"
];
CHAR_INFO[K] = { name: '김부장.exe', color: 'neon-face' };
COURSE_INFO[K] = { title: '09시까지 출근하세요', who: '김부장.exe가 기다려요', goal: '출근', startH: 8, level: '쉬움', swatch: '#ff4fd8', neon: true,
    // 열리는 조건(사용자 확정 12/6): 출근길·퇴근길·소풍길 중 아무거나 2개 클리어 · 주소에 ?gaiden 이 있으면 시험용으로 늘 열림
    unlock: () => GAIDEN_ON || clearedCount() >= 2,
    lockText: short => (short ? '코스 2개 클리어하면 열려요' : '다른 코스 2개를 60초 클리어하면 열려요') + ` (${Math.min(2, clearedCount())}/2)` };
COURSE_NAMES[K] = '네온 출근길';
VOLUME[K] = 0.55;
// 곡 연결: audio/gaiden.mp3 (Pixabay 'Neon Synthwave Drive' — Alex Morgan)
if (!AUDIO_KEYS.includes(K)) { AUDIO_KEYS.push(K); Object.defineProperty(BGM_SRC, K, { get: () => EMBEDDED_AUDIO ? null : 'audio/' + K + '.mp3', enumerable: true }); }
// 반복 구간: 마디 경계에 맞춤 (3마디 첫 박 ~ 77마디 첫 박) — 박자가 안 밀리게
MUSIC_LOOP[K] = { start: BEAT0 + 3 * 4 * 60 / BPM, end: BEAT0 + 77 * 4 * 60 / BPM };
['best', 'endlessBest'].forEach(f => { if (userData[f] && userData[f][K] == null) userData[f][K] = 0; });

/* ---- 네온 도시 (처음 고를 때 한 번 만듦) ---- */
let city = null;
const ownGlobals = { dirI: dirLight.intensity };
function ensureCity() {
    if (city) return city;
    const bg = scene.background, fog = scene.fog;
    city = buildNeonCity(scene, '3', { calm: true, wet: true });   // ③ 분홍 노을 밤 + C 배경 한 톤 낮춤 (사용자 확정 12/6) + G 젖은 도로 반사
    scene.background = bg; scene.fog = fog;
    buildScenes();
    return city;
}
const isG = () => selectedTheme === K;

const _applyTheme = applyTheme;
applyTheme = function () {
    _applyTheme();
    const on = isG();
    if (on) ensureCity();
    if (city) city.root.visible = on;
    road.visible = !on; markersGroup.visible = !on;
    if (on) {
        cityGroup.visible = false; natureGroup.visible = false; ginkgoGroup.visible = false; sunMesh.visible = false;
        ambientLight.intensity = 0.15; dirLight.intensity = 0.3;   // 네온 도시가 자기 조명을 가짐
        city.applyEnv();
    } else {
        dirLight.intensity = ownGlobals.dirI;
        curveTick(0, 100, BPM, 0, false);                         // 다른 코스는 곧은 길
        if (wheelTrails) wheelTrails.visible = false;
        if (player.meshGroup) player.meshGroup.rotation.y = 0;
    }
};

const _rate = setMusicRate;
/* ---- 박자 시계 (4단계 리듬, 12/6) ----
   songPos = 이 판의 '곡 시간'(초). 음악이 나오면 음악 위치를 따라가고(반복 구간에서 되감겨도 이어서 셈),
   음악이 없으면 게임 시간으로 셈. 감속 때는 음악도 0.5배라 박자가 그대로 맞음.
   모든 차는 같은 빠르기로 다가오고 '도착 박'(e.arr)이 정해져 있어서, 매 프레임 곡 시간으로 자리를 다시 맞춤 → 렉이 와도 박자에 도착. */
const SPB = 60 / BPM;                 // 1박 = 0.530초
const APPROACH = 84;                  // 차가 다가오는 빠르기 m/s (모든 차 같음 → 1박 = 44.5m)
const BEAT_M = APPROACH * SPB;
const LOOP_LEN = MUSIC_LOOP[K].end - MUSIC_LOOP[K].start;
let songPos = 0, lastMT = null, lastGT = Infinity, curDt = 0;
const musicOn = () => currentMusic === K && !musicEl.paused && musicEl.dataset.key === K;
const beatOf = t => (t - BEAT0) / SPB;
function tickSong(dtGame) {
    if (musicOn()) {
        const mt = musicEl.currentTime;
        if (lastMT == null) {   // 음악이 (다시) 나오기 시작: 박 위치(위상)만 음악에 맞춤
            const diff = ((mt - songPos) % SPB + SPB * 1.5) % SPB - SPB / 2;
            songPos += gameTime < 1 ? mt - songPos : diff;
        } else {
            let d = mt - lastMT;
            if (d < -1) d += LOOP_LEN;                 // 반복 구간 끝 → 처음으로 되감김
            songPos += Math.max(0, Math.min(0.25, d));
        }
        lastMT = mt;
    } else { songPos += dtGame * lapRate; lastMT = null; }
}
/* 바퀴마다 곡 빠르게 (12/6 사용자: 곡이 끝나면 같은 곡 1.1 → 1.2 → 1.3배)
   차는 모두 '도착 박'에 맞춰 오므로 곡이 빨라지면 차도 저절로 촘촘해짐. 길 흐르는 속도도 같은 배로 → 풍경·굽은 길 박자 그대로.
   음 높이는 그대로(감속 0.5배 때만 낮아짐). */
const LAP_RATES = [1, 1.1, 1.2, 1.3];
let lapRate = 1, shownLap = 0, rateKeep = null;
const lapOf = t => { const bar = beatOf(t) / 4; return bar < 77 ? 0 : 1 + Math.floor((bar - 77) / 74); };
function setRateG(r, keep) {
    try {
        rateKeep = keep; musicEl.preservesPitch = keep; musicEl.webkitPreservesPitch = keep; musicEl.mozPreservesPitch = keep;
        if (musicEl.playbackRate !== r) musicEl.playbackRate = r;
        musicEl.defaultPlaybackRate = r;
    } catch (e) {}
}

/* 혼자 박 세기 (로비 등 달리지 않을 때 굽은 길용) */
let soloBeat = 0, lastNow = performance.now(), curveCheck = 0;
function beatNow() {
    const now = performance.now(), dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    if (musicOn()) return (soloBeat = (musicEl.currentTime - BEAT0) * BPM / 60);
    return (soloBeat += dt * BPM / 60);
}

const _scroll = scrollEnvironment;
scrollEnvironment = function (dist) {
    if (!isG() || !city) return _scroll(dist);
    const playing = gameState === 'PLAYING';
    if (playing) {
        const dt = dist / Math.max(1, roadSpeed);
        if (gameTime < lastGT) newRun();
        lastGT = gameTime;
        tickSong(dt);
        const lap = lapOf(songPos);
        lapRate = LAP_RATES[Math.min(lap, LAP_RATES.length - 1)];
        if (lap > shownLap) { shownLap = lap; showToast(`🔁 ${lap + 1}바퀴째! 곡 ×${lapRate}${lap >= LAP_RATES.length - 1 ? " (최고)" : ""}`); }
        syncEnemies(dt);
        soloBeat = beatOf(songPos); lastNow = performance.now();
    }
    if (!playing) lapRate = 1;
    THEME_DB[K].fixedSpeed = FIXED_SPEED * lapRate;   // 다음 프레임 roadSpeed
    // 감속(타임 컨트롤러) 때 음악도 같이 0.5배 (사용자 확정) · 바퀴 배속
    const ts = playing ? player.timeScale : 1, rate = ts * lapRate, keep = ts >= 0.99;
    if (musicOn() && (Math.abs(musicEl.playbackRate - rate) > 0.01 || rateKeep !== keep)) setRateG(rate, keep);
    const beat = playing ? beatOf(songPos) : beatNow();
    city.update(1, dist, playing ? songPos : musicOn() ? musicEl.currentTime : null);   // 네온이 박마다 '쿵'
    tickScenes(dist, beat);
    curveTick(beat, Math.max(60, roadSpeed / lapRate), BPM, CURVE_LEVEL, false);
    if ((curveCheck -= 1) <= 0) { curveScene(scene); curveCheck = 20; }   // 새로 생긴 차에도 굽은 길 (20프레임마다)
    tickBikes();
    feel(dist, playing, beat);
    neonFx(dist, playing, beat);
    if (DBG) dbgApply();
};
// 도착 박에 맞춰 자리 다시 맞춤 (이 뒤에 원래 코드가 (roadSpeed - speed) × dt 만큼 옮기므로 그만큼 빼 둠)
function syncEnemies(dt) {
    enemies.forEach(e => { if (e.arr != null) e.meshGroup.position.z = -APPROACH * (e.arr - songPos) - (roadSpeed - e.speed) * dt; });
}

/* ---- F 구간마다 풍경 (12/6 사용자: 조용 = 터널, 터짐 = 다리·도심, 자연스럽게 이어지기) ----
   곡이 실제로 바뀌는 마디에 장면을 붙임(12/6 고침: 예전엔 8마디 평균이라 최대 17초 늦었음).
   0~17초 전주 🌀 터널 · 17~34 베이스 들어옴 🌇 노을 · 34~59 꽉 참 🌉 다리 · 59~78 잠깐 숨 쉬고 최고 🏙️ 도심
   · 78~119 중간 🌇 노을 · 119~140 다시 터짐 🌉 다리 · 140~163 최고 🏙️ 도심 · 끝 → 반복(3마디)은 다시 터널.
   자연스럽게: 물체마다 '내 차가 그 자리에 닿는 박'의 장면일 때만 보임(굽은 길과 같은 방식) → 터널 입구·다리 시작이 앞에서 다가오고 뒤에는 앞 장면이 남음. */
const SCENE_BARS = [[0, 'tunnel'], [8, 'city'], [16, 'bridge'], [28, 'downtown'], [37, 'city'], [56, 'bridge'], [66, 'downtown']];
function sceneAtBeat(b) {
    if (b < 0) return 'tunnel';
    let bar = b / 4;
    if (bar >= 77) bar = 3 + (bar - 3) % 74;
    let k = 'tunnel';
    for (const [at, sc] of SCENE_BARS) if (bar >= at) k = sc;
    return k;
}
let SCENES = null, fogW = 0, farK = 0;
const fogCol = new THREE.Color(), fogNF = { near: 60, far: 430 };
function buildScenes() {
    SCENES = { city: buildGaidenScene('city', city) };
    ['tunnel', 'bridge', 'downtown'].forEach(k => { SCENES[k] = buildGaidenScene(k, city); city.root.add(SCENES[k].root); });
}
function tickScenes(dist, beat) {
    if (!SCENES) return;
    const bpm = BPM / 60 / Math.max(60, (roadSpeed || 0) / lapRate);
    Object.entries(SCENES).forEach(([k, S]) => {
        S.update(dist, city.pulse, energySm, beat);
        S.items.forEach(o => { o.visible = sceneAtBeat(beat + (-o.position.z) * bpm) === k; });
    });
    // 먼 시내 불빛(다리): 지평선 쪽이 다리일 때 서서히
    const B = SCENES.bridge;
    farK += ((sceneAtBeat(beat + 420 * bpm) === 'bridge' ? 1 : 0) - farK) * 0.03;
    B.far.forEach(o => { o.visible = farK > 0.02; });
    B.farMats[0].opacity = farK; B.farMats[1].opacity = farK * (0.25 + 0.2 * energySm);
    // 안개: 지금 있는 장면 색으로 천천히
    const cur = SCENES[sceneAtBeat(beat + 8 * bpm)], f = cur.fog;
    fogW += ((f ? 1 : 0) - fogW) * 0.04;
    if (f) { fogCol.lerp(new THREE.Color(f.color), 0.06); fogNF.near += (f.near - fogNF.near) * 0.04; fogNF.far += (f.far - fogNF.far) * 0.04; }
    city.fog.color.lerp(fogCol, fogW);
    city.fog.near = 60 + (fogNF.near - 60) * fogW; city.fog.far = 430 + (fogNF.far - 430) * fogW;
}

/* ---- 손맛·속도감·곡 세기 (12/6 사용자 고름: D · E · H) ----
   D 차선 바꿀 때 차가 더 기울고 코를 돌림 + '슝' 소리 + 뒷바퀴 빛 꼬리 · 박마다 화면이 살짝 '둥'(화각)
   E 실제 속도 96 그대로, 카메라 조금 낮게·시야 조금 넓게 + 화면 가장자리 속도선(원래 135km/h 넘어야 켜지던 것)
   H 곡 세기(마디마다 미리 잰 값)에 따라 간판 밝기·빛 줄기·반사·'쿵' 크기가 바뀜 */
// 곡 세기 0~1 (마디마다, gaiden.mp3를 재서 4마디 평균 — 0~7 전주 조용 · 20~38 · 56~70 가장 셈)
const ENERGY = [0.09,0.1,0.1,0.1,0.09,0.09,0.04,0.05,0.36,0.37,0.37,0.37,0.55,0.53,0.53,0.53,0.83,0.83,0.83,0.83,1.0,0.83,0.83,0.83,0.83,0.83,0.84,0.84,0.57,0.94,0.94,0.94,0.93,0.93,0.94,0.93,0.95,0.58,0.58,0.57,0.58,0.57,0.57,0.57,0.58,0.57,0.58,0.57,0.58,0.57,0.58,0.57,0.59,0.55,0.54,0.55,0.83,0.82,0.82,0.82,0.82,0.83,0.82,0.82,0.93,0.92,0.92,0.91,0.92,0.93,0.91,0.63,0.87,0.87,0.87,0.88,0.89,0.18];   // 마디마다 곡 구간 세기 × 소리 변화량(12/6 다시 잼, 평균 안 냄 → 늦지 않음)
function energyAt(t) {   // t = 곡 시간(반복해도 이어진 값) → 곡 안 마디
    let bar = (t - BEAT0) / (4 * SPB);
    if (bar >= 77) bar = 3 + (bar - 3) % 74;
    const i = Math.max(0, Math.floor(bar)), f = bar - i;
    return (ENERGY[i] || 0) * (1 - f) + (ENERGY[i + 1] || 0) * f;
}
let dbgEnergy = null, energySm = 0.5, camK = 0, fovBump = 0, lastTarget = null, wheelTrails = null;
const xHist = [];   // 내 차 옆 위치 기록 [시간, x]
const TR_N = 16, TR_LEN = 11;
function makeWheelTrails() {
    const g = new THREE.Group(), FM = bikeMats();
    const mk = () => {
        const pos = new Float32Array((TR_N + 1) * 6), col = new Float32Array((TR_N + 1) * 6), idx = [];
        for (let i = 0; i <= TR_N; i++) { const k = Math.pow(1 - i / TR_N, 1.2); for (let j = 0; j < 2; j++) col.set([0.3 * k, 0.95 * k, 1 * k], (i * 2 + j) * 3); if (i < TR_N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
        const m = new THREE.Mesh(geo, FM.trail); m.frustumCulled = false; g.add(m); return pos;
    };
    g.userData.L = mk(); g.userData.R = mk();
    scene.add(g); return g;
}
function whoosh(dir) {   // '슝' — 잡음을 띠 필터로 훑음 (왼쪽/오른쪽 소리 방향)
    if (!actx || isMuted) return;
    try {
        const t = actx.currentTime, len = 0.22, buf = actx.createBuffer(1, Math.floor(actx.sampleRate * len), actx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = actx.createBufferSource(); src.buffer = buf;
        const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(700, t); bp.frequency.exponentialRampToValueAtTime(2600, t + len);
        const gn = actx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.32, t + 0.04); gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
        let out = gn;
        if (actx.createStereoPanner) { const pn = actx.createStereoPanner(); pn.pan.value = dir * 0.5; gn.connect(pn); out = pn; }
        src.connect(bp); bp.connect(gn); out.connect(sfxGain || masterGain); src.start(t); src.stop(t + len + 0.02);
    } catch (e) {}
}
function feel(dist, playing, beat) {
    // H 곡 세기
    const e = dbgEnergy != null ? dbgEnergy : playing ? energyAt(songPos) : 0.55;
    energySm += (e - energySm) * 0.05;
    city.setEnergy(energySm);
    const pm = player.meshGroup;
    camK += ((playing ? 1 : 0) - camK) * 0.04;
    if (!pm) return;
    if (!playing) { if (wheelTrails) wheelTrails.visible = false; pm.rotation.y *= 0.8; lastTarget = null; return; }
    // D 기울기·코 돌리기 (원래 기울기 0.1 → 0.25)
    const dx = pm.position.x - player.targetX;
    pm.rotation.z = Math.max(-0.35, Math.min(0.35, dx * 0.25));
    pm.rotation.y = Math.max(-0.3, Math.min(0.3, dx * 0.07));
    if (lastTarget != null && player.targetX !== lastTarget) whoosh(player.targetX > lastTarget ? 1 : -1);
    lastTarget = player.targetX;
    // E 카메라: 조금 낮고 가깝게 (출발 직후 1초쯤에 걸쳐 바뀜)
    camera.position.y = 8 - 1.8 * camK; camera.position.z = 12 - 1.2 * camK;
    camera.lookAt(camera.position.x, 0.4 * camK, -20 - 10 * camK);
    // D 뒷바퀴 빛 꼬리: 지나온 옆 위치를 따라 휨
    if (!wheelTrails) wheelTrails = makeWheelTrails();
    wheelTrails.visible = true;
    const now = songPos; xHist.push(now, pm.position.x);
    while (xHist.length > 4 && xHist[0] < now - 0.6) xHist.splice(0, 2);
    const xAt = t => { if (t <= xHist[0]) return xHist[1]; for (let i = xHist.length - 4; i >= 0; i -= 2) if (xHist[i] <= t) { const k = (t - xHist[i]) / Math.max(1e-6, xHist[i + 2] - xHist[i]); return xHist[i + 1] + (xHist[i + 3] - xHist[i + 1]) * k; } return xHist[1]; };
    const back = 2.1, y = 0.12, W = 0.24;
    [['L', -0.85], ['R', 0.85]].forEach(([k, off]) => {
        const P = wheelTrails.userData[k];
        for (let i = 0; i <= TR_N; i++) {
            const d = i * TR_LEN / TR_N, x = xAt(now - d / 26) + off;
            P.set([x - W / 2, y, back + d], i * 6); P.set([x + W / 2, y, back + d], i * 6 + 3);
        }
    });
    wheelTrails.children.forEach(m => { m.geometry.attributes.position.needsUpdate = true; });
    // D 박마다 '둥' (첫·셋째 박 더 세게, 곡이 셀수록 크게)
    const ph = beat - Math.floor(beat), strong = Math.floor(beat) % 2 === 0 ? 1 : 0.5;
    fovBump = (1.6 * strong * Math.exp(-ph * 9) * (0.5 + energySm)) + 5 * camK;   // + E 시야 5° 넓게
}
// E 속도선·화각: 외전은 속도가 낮아도 곡 세기만큼 켬 (원래 함수가 roadSpeed로 세기를 정해서 잠깐 바꿔 부름)
const _speedFx = updateSpeedFx;
let appliedBump = 0;
updateSpeedFx = function (dt, active) {
    if (!isG()) { if (appliedBump) { camera.fov -= appliedBump; appliedBump = 0; camera.updateProjectionMatrix(); } return _speedFx(dt, active); }
    camera.fov -= appliedBump;
    const rs = roadSpeed;
    if (active) roadSpeed = 135 + 140 * (0.35 + 0.45 * energySm);
    _speedFx(dt, active);
    roadSpeed = rs;
    appliedBump = active ? fovBump : 0;
    camera.fov += appliedBump; camera.updateProjectionMatrix();
};

/* ---- 난이도: 속도는 그대로(드라이브 느낌), 20초마다 새 패턴이 섞임 (사용자 12/6) ----
   0단계 기본(오토바이 한 칸, 깜빡이 일찍) → 1 두 칸 한 번에 → 2 갑자기(깜빡이 짧게) → 3 두 번 바꾸기 → 4 버스 줄줄이(1·4차선) → 5 다 섞임·더 자주 */
const FIXED_SPEED = 96;               // 원래 120 → 240 (12/6 사용자: 속도 낮추고 일정하게)
THEME_DB[K].fixedSpeed = FIXED_SPEED;
THEME_DB[K].speedMult = FIXED_SPEED / 120;   // 출발 연출·속도계 막대가 같은 속도에 맞게
COURSE_INFO[K].endlessOnly = true;           // 기본이 무한모드 (일반 60초 모드 없음)
// gaps = 다음 무리까지 박 수(돌아가며) · pair = 2대 무리 확률(짝수 박, 마디 첫 박은 +0.15) · convoy = 줄줄이 버스 간격(박)
const LEVELS = [
    { at: 0,   gaps: [2],    pair: 0.25, bike: ['one'] },
    { at: 20,  gaps: [2],    pair: 0.30, bike: ['one', 'two'],                          msg: '🏍️ 오토바이가 두 칸을 한 번에!' },
    { at: 40,  gaps: [2],    pair: 0.35, bike: ['one', 'two', 'sudden'],                msg: '⚡ 깜빡이 짧게 — 갑자기 끼어들어요' },
    { at: 60,  gaps: [2, 1], pair: 0.35, bike: ['one', 'two', 'sudden', 'double'],      msg: '↔️ 오토바이가 두 번 바꿔요' },
    { at: 80,  gaps: [2, 1], pair: 0.40, bike: ['two', 'sudden', 'double'], convoy: 16, msg: '🚌 버스가 줄줄이 와요 (1·4차선)' },
    { at: 100, gaps: [1],    pair: 0.45, bike: ['two', 'sudden', 'double'], convoy: 12, msg: '🔥 최고 난이도!' },
];
let level = 0, nextArr = null, gapI = 0, nextConvoyB = 0, lastGroupB = null;
const RES = [];   // 차선 예약: { b(도착 박), lane } — 모든 차가 같은 빠르기라 도착 박 = 길 위 자리
const levelAt = t => { let i = 0; LEVELS.forEach((L, j) => { if (t >= L.at) i = j; }); return i; };

/* ---- 🏍️ 오토바이 잘 보이게 (12/6 사용자 고름: A 크게(1.6배) · C 빛 꼬리 · E 바닥 빛 · G 갈 길 화살표) ----
   겉 묶음(outer)은 기울지 않고 자리만 옮김 → 꼬리·바닥 빛·화살표는 여기에. 오토바이 몸(inner)만 기울고 1.6배. */
const BIKE_SCALE = 1.6, TRAIL_N = 20, TRAIL_LEN = 16, TRAIL_W = 1.3;
const fxMats = {};
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); }
function bikeMats() {
    if (fxMats.trail) return fxMats;
    const add = o => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, o));
    fxMats.trail = add({ vertexColors: true });
    const floorTex = gaidenFloorTex();
    fxMats.pool = add({ map: floorTex, color: 0xffa040 });
    fxMats.poolBlink = add({ map: floorTex, color: 0xffffa0 });
    // 갈 길: 하늘색 › › › (오른쪽 방향으로 그림, 왼쪽은 뒤집음)
    fxMats.arrow = add({ map: canvasTex(256, 64, (g, w, h) => {
        g.strokeStyle = '#7ff8ff'; g.lineWidth = 9; g.lineJoin = 'round'; g.shadowColor = '#3ff0ff'; g.shadowBlur = 12;
        for (let i = 0; i < 3; i++) { const x = 40 + i * 80; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 26, h / 2); g.lineTo(x, h - 12); g.stroke(); }
    }) });
    return fxMats;
}
function makeBike() {
    const v = buildGaidenVehicle('bike', { colors: 'neon' });
    highlightVehicle(v, { floor: false });                     // 테두리만 (바닥 빛은 아래에서 크게)
    const inner = v.mesh, outer = new THREE.Group(), FM = bikeMats();
    inner.scale.setScalar(BIKE_SCALE);                          // A 1.6배
    outer.add(inner); outer.userData.gaidenOwn = true;
    // E 바닥 빛: 크고 진하게, 깜빡이 켜지면 노랗게 번쩍
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 9.5), FM.pool);
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.07; outer.add(pool);
    // C 빛 꼬리: 지나온 자리를 따라 휘는 띠 (분홍 → 어둡게, 더하기 빛이라 검정 = 안 보임)
    const pos = new Float32Array((TRAIL_N + 1) * 2 * 3), col = new Float32Array((TRAIL_N + 1) * 2 * 3), idx = [];
    for (let i = 0; i <= TRAIL_N; i++) {
        const k = Math.pow(1 - i / TRAIL_N, 0.9);
        [[1, 0.3, 0.9], [1, 0.3, 0.9]].forEach(([r, g, b], j) => col.set([r * k, g * k + (i < 2 ? 0.3 : 0), b * k], (i * 2 + j) * 3));
        if (i < TRAIL_N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setIndex(idx);
    const trail = new THREE.Mesh(tg, FM.trail); trail.frustumCulled = false; outer.add(trail);
    // G 갈 길 화살표 (깜빡이 켜졌을 때만, 오토바이에서 시작해 같이 움직임 · 도착 칸 네모는 12/6 사용자: '미리 비쳐 보임' → 뺌)
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(1, 3.6), FM.arrow); arrow.rotation.x = -Math.PI / 2; arrow.position.y = 0.1; arrow.visible = false; outer.add(arrow);
    const setBlink = (dir, on) => { v.setBlink(dir, on); pool.material = dir && on ? FM.poolBlink : FM.pool; };
    return { mesh: outer, inner, width: v.width * BIKE_SCALE, length: v.length * BIKE_SCALE, setBlink, fx: { trail, pos, arrow } };
}
// 사라질 때 이 차만의 모양 조각 정리 (재질은 같이 쓰므로 그대로 · 빛 번짐 스프라이트는 공용 조각이라 건너뜀)
const _removeCar = removeCar;
removeCar = function (mesh) {
    if (mesh && mesh.userData.gaidenOwn) mesh.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    return _removeCar(mesh);
};

function vehicleCars(kind) {
    if (kind === 'bike') return makeBike();
    if (kind === 'bus') {
        const v = buildGaidenVehicle(kind, { colors: 'neon' });
        highlightVehicle(v);                                     // B 테두리 + 바닥 빛 (사용자 확정 12/6)
        return v;
    }
    const t = CAR_DB[Math.floor(Math.random() * CAR_DB.length)];
    const c = createCarMesh(t.model, Math.random() * 0xffffff);
    return { mesh: c.mesh, width: c.width, length: c.length };
}
const reserved = (lane, B, w) => RES.some(r => r.lane === lane && Math.abs(r.b - B) < w);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.sort(() => Math.random() - 0.5);
const zAtBeats = k => -BEAT_M * k;   // 도착 k박 전의 자리
function addEnemy(kind, lane, B) {
    const v = vehicleCars(kind);
    const e = { meshGroup: v.mesh, width: v.width, length: v.length, passed: false, kind, speed: roadSpeed - APPROACH, v, arr: BEAT0 + B * SPB, beat: B };
    v.mesh.position.set(laneCenters[lane], 0, -APPROACH * (e.arr - songPos) - APPROACH * curDt);   // 이 뒤 원래 코드가 이만큼 옮김
    scene.add(v.mesh);
    if (kind === 'bus') e.noJump = true;
    enemies.push(e);
    return e;
}
// 오토바이 차선 바꾸기 (박 기준): 가운데(선을 넘는 순간)가 도착 mid박 전 = 박자 위. dur = 몇 박 동안. blink = 가운데 몇 박 전부터 깜빡이(null = 처음부터)
function planBike(lane, kinds, free) {
    const mv = (from, to, mid, dur, blink) => ({ from: laneCenters[from], to: laneCenters[to], dir: to > from ? 1 : -1,
        trig: zAtBeats(mid + dur / 2), len: BEAT_M * dur, blinkAt: blink == null ? -1e9 : zAtBeats(mid + blink) });
    for (const k of shuffle(kinds.slice())) {
        if (k === 'two') {   // 두 칸 한 번에 (3박 전, 1박 동안)
            const opts = [-1, 1].filter(d => free(lane + d) && free(lane + 2 * d));
            if (opts.length) { const d = pick(opts); return { path: [lane, lane + d, lane + 2 * d], moves: [mv(lane, lane + 2 * d, 3, 1.0, null)] }; }
        } else if (k === 'double') {   // 4박 전 한 칸 → 2박 전 또 한 칸 (깜빡이는 3박 전부터)
            const opts = [-1, 1].filter(d => free(lane + d));
            if (opts.length) {
                const d = pick(opts), m = lane + d, back = [m - 1, m + 1].filter(l => l === lane || free(l));
                if (back.length) { const to = pick(back); return { path: [...new Set([lane, m, to])], moves: [mv(lane, m, 4, 0.7, null), mv(m, to, 2, 0.7, 1)] }; }
            }
        } else {             // 'one' 2박 전 (깜빡이 처음부터) · 'sudden' 2박 전, 반 박 만에 (깜빡이는 1박 전부터)
            const opts = [lane - 1, lane + 1].filter(free);
            if (opts.length) {
                const to = pick(opts);
                return { path: [lane, to], moves: [k === 'sudden' ? mv(lane, to, 2, 0.5, 1) : mv(lane, to, 2, 0.8, null)] };
            }
        }
    }
    return null;
}
// 빈 차선 규칙: 이 박에 빈 차선이 있고, 바로 앞 무리(1.5박 안)와 '둘 다 빈 차선'이 하나는 있어야 (한 번에 피할 길)
function freeLanes(B, extra) { return [0, 1, 2, 3].filter(l => !reserved(l, B, 0.6) && !extra.includes(l)); }
function okFree(B, extra) {
    const f = freeLanes(B, extra);
    if (!f.length) return false;
    if (lastGroupB == null || B - lastGroupB > 1.5) return true;
    const fp = freeLanes(lastGroupB, []);
    return f.some(l => fp.includes(l));
}
function tryConvoy(B) {
    const n = 3 + Math.floor(Math.random() * 3);   // 반 박(22m)마다 한 대 — 버스 14.4m + 틈
    for (const lane of shuffle([0, 3])) {
        let ok = true;
        for (let i = 0; i < n && ok; i++) if (reserved(lane, B + i * 0.5, 1) || !okFree(B + i * 0.5, [lane])) ok = false;
        if (!ok) continue;
        for (let i = 0; i < n; i++) { RES.push({ b: B + i * 0.5, lane }); addEnemy('bus', lane, B + i * 0.5); }
        lastGroupB = B + (n - 1) * 0.5;
        return true;
    }
    return false;
}
function spawnGroup(B) {
    const L = LEVELS[level], down = B % 4 === 0;
    if (L.convoy && B >= nextConvoyB && tryConvoy(B)) { nextConvoyB = B + L.convoy; return; }
    const n = Math.random() < (B % 2 === 0 ? L.pair + (down ? 0.15 : 0) : L.pair * 0.4) ? 2 : 1;
    const placed = [], taken = () => placed.flatMap(p => p.path);
    for (const lane of shuffle([0, 1, 2, 3]).filter(l => !reserved(l, B, 1))) {
        if (placed.length >= n) break;
        if (taken().includes(lane)) continue;   // 🐞 같은 무리 오토바이가 옮겨 갈 차선엔 놓지 않음 (12/6 사용자: 오토바이가 다른 차와 겹침)
        const r = Math.random(), kind = r < (down ? 0.35 : 0.15) ? 'bus' : r < 0.6 ? 'bike' : 'car';   // 마디 첫 박엔 버스가 잘 나옴
        let p = { kind, lane, path: [lane], moves: [] };
        if (kind === 'bike') {
            const plan = planBike(lane, L.bike, l => l >= 0 && l < 4 && !reserved(l, B, 1.2) && !taken().includes(l));
            if (plan) Object.assign(p, plan);
        }
        if (!okFree(B, taken().concat(p.path))) continue;
        placed.push(p);
    }
    placed.forEach(p => {
        p.path.forEach(l => RES.push({ b: B, lane: l }));
        const e = addEnemy(p.kind, p.lane, B);
        if (p.kind === 'bike') e.bike = { v: e.v, moves: p.moves, i: 0, hist: [] };
    });
    if (placed.length) lastGroupB = B;
}
function newRun() {
    level = 0; gapI = 0; nextConvoyB = 0; lastGroupB = null; RES.length = 0;
    songPos = musicOn() ? musicEl.currentTime : 0; lastMT = musicOn() ? songPos : null;
    nextArr = null; shownLap = 0;
}

const LEAD = 6;   // 도착 6박(약 3.2초, 267m) 전에 나타남
const _spawn = spawnEnemies;
spawnEnemies = function (dt) {
    if (!isG()) return _spawn(dt);
    curDt = dt;
    const lv = levelAt(gameTime), L = LEVELS[lv];
    if (lv !== level) { level = lv; gapI = 0; if (L.msg && gameState === 'PLAYING') showToast(L.msg); }
    const nowB = beatOf(songPos);
    if (nextArr == null || nextArr < nowB + 2) nextArr = Math.ceil(nowB + LEAD);
    while (nextArr - nowB <= LEAD) {
        spawnGroup(nextArr);
        nextArr += L.gaps[gapI++ % L.gaps.length];
    }
    for (let i = RES.length - 1; i >= 0; i--) if (RES[i].b < nowB - 2) RES.splice(i, 1);
};

/* ---- 오토바이: 계획대로 차례차례 (거리 기준이라 프레임이 끊겨도 같음) ---- */
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function tickBikes() {
    const blinkOn = Math.floor(performance.now() / (level >= 1 ? 160 : 220)) % 2 === 0;
    enemies.forEach(e => {
        const b = e.bike; if (!b) return;
        const g = e.meshGroup, z = g.position.z, fx = b.v.fx, body = b.v.inner;
        const m = b.i < b.moves.length ? b.moves[b.i] : null;
        let showArrow = false;
        if (m && !m.checked && z >= m.blinkAt) {   // 깜빡이 켜기 직전 한 번 더: 지나갈 차선에 가까운 차가 있으면 안 바꿈
            m.checked = true;
            const lo = Math.min(m.from, m.to) - 1, hi = Math.max(m.from, m.to) + 1, z0 = z;
            if (enemies.some(o => o !== e && Math.abs(o.meshGroup.position.x - m.from) > 1 && o.meshGroup.position.x > lo && o.meshGroup.position.x < hi && Math.abs(o.meshGroup.position.z - z0) < (o.length + e.length) / 2 + 6)) {
                b.moves.length = b.i; b.v.setBlink(0, false); fx.arrow.visible = false; return;
            }
        }
        if (m && z >= m.blinkAt) {
            const t = smooth((z - m.trig) / m.len);
            g.position.x = m.from + (m.to - m.from) * t;
            const lean = Math.sin(t * Math.PI) * Math.min(1, 35 / m.len);
            body.rotation.z = -m.dir * lean * 0.35;    // 몸만 기울며 들어감
            body.rotation.y = -m.dir * lean * 0.25;
            b.v.setBlink(m.dir, blinkOn);
            showArrow = true;
            // G 화살표: 지금 자리 → 옮겨 갈 차선
            const dx = m.to - g.position.x, w = Math.abs(dx);
            fx.arrow.visible = w > 0.6; fx.arrow.scale.x = Math.max(0.01, w - 0.6) * Math.sign(dx || 1);
            fx.arrow.position.x = dx / 2;
            if (t >= 1) { b.i++; b.v.setBlink(0, false); body.rotation.set(0, 0, 0); showArrow = false; }
        } else if (m) b.v.setBlink(0, false);
        if (!showArrow) fx.arrow.visible = false;
        // C 꼬리: 지나온 x를 기억했다가(z 기준) 뒤쪽 띠 모양으로
        const h = b.hist; h.push(z, g.position.x);
        while (h.length > 4 && h[0] < z - TRAIL_LEN * 3 - 5) h.splice(0, 2);
        const xAt = zq => { if (zq <= h[0]) return h[1]; for (let i = h.length - 4; i >= 0; i -= 2) if (h[i] <= zq) { const k = (zq - h[i]) / Math.max(1e-6, h[i + 2] - h[i]); return h[i + 1] + (h[i + 3] - h[i + 1]) * k; } return h[1]; };
        const P = fx.pos, xn = g.position.x;
        for (let i = 0; i <= TRAIL_N; i++) {
            const d = i * TRAIL_LEN / TRAIL_N, dx = xAt(z - d * 3) - xn, y = 0.55 + 0.25 * (1 - i / TRAIL_N);
            P.set([dx - TRAIL_W / 2, y, d + 1.4], i * 6); P.set([dx + TRAIL_W / 2, y, d + 1.4], i * 6 + 3);
        }
        fx.trail.geometry.attributes.position.needsUpdate = true;
    });
}

/* ---- 음악: 무한모드 60초에 1.1배 빨라지는 것 막기 (박자가 어긋나니까) ---- */
setMusicRate = function (r) { if (isG() && r > 1) return; return _rate(r); };

/* ---- 네온 입자 (12/6 사용자 고름: B 빛 망울 + C 디지털 조각 + E 불티, 네온 빗방울은 취소) — 고사양 켰을 때만 (다른 코스 날씨와 같음) ----
   B 흐릿하고 큰 분홍·보라·하늘 동그라미가 화면 가까이를 천천히 지나감(길보다 느리게) · 박마다 살짝 밝게 · 곡이 셀수록 진하게.
   C 작은 네모 빛 조각이 길 옆 공중에 떠서 길과 같이 흐름 · 박마다 몇 개가 '번쩍' + 옆으로 툭 튐(글리치) · 곡이 셀수록 많이.
   E 차선 바꿀 때 뒷바퀴에서 불꽃 · 옆 차선 차를 아슬아슬하게 스치면 그쪽으로 불꽃이 더 많이. */
const BOKEH_N = [13, 9, 5], BOKEH_SIZE = [2.2, 3.6, 5.6], PIX_N = 220, SP_N = 180;
const NEON_COLS = [[1, 0.35, 0.8], [0.35, 0.85, 1], [0.7, 0.45, 1], [1, 0.75, 0.35]];
let fxRoot = null, bokeh = null, pix = null, sparks = null, lastFxBeat = 0;
function makeNeonFx() {
    fxRoot = new THREE.Group(); scene.add(fxRoot);
    // B 빛 망울: 크기 3가지(크기마다 한 묶음)
    const bt = canvasBokeh();
    bokeh = BOKEH_N.map((n, li) => {
        const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), base = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { bokehAt(pos, i, -90 + Math.random() * 100); base.set(NEON_COLS[(i + li) % NEON_COLS.length], i * 3); }
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const m = new THREE.PointsMaterial({ size: BOKEH_SIZE[li], map: bt, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        m.userData.curved = true;
        const pts = new THREE.Points(g, m); pts.frustumCulled = false; fxRoot.add(pts);
        return { pts, base, ph: Float32Array.from({ length: n }, () => Math.random() * 6.28) };
    });
    // C 디지털 조각: 텍스처 없는 네모 점
    {
        const g = new THREE.BufferGeometry(), pos = new Float32Array(PIX_N * 3), col = new Float32Array(PIX_N * 3);
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const m = new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        m.userData.curved = true;
        const pts = new THREE.Points(g, m); pts.frustumCulled = false; fxRoot.add(pts);
        pix = { pts, base: new Float32Array(PIX_N * 3), flash: new Float32Array(PIX_N), shift: new Float32Array(PIX_N) };
        for (let i = 0; i < PIX_N; i++) { pixAt(i, -170 + Math.random() * 185); pix.base.set(NEON_COLS[i % NEON_COLS.length], i * 3); }
    }
    // E 불티
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SP_N * 3).fill(-99), 3));
    sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SP_N * 3), 3));
    const sm = new THREE.PointsMaterial({ size: 0.7, map: NEON_KIT.glowTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    sm.userData.curved = true;
    const pts = new THREE.Points(sg, sm); pts.frustumCulled = false; fxRoot.add(pts);
    sparks = { pts, v: new Float32Array(SP_N * 3), life: new Float32Array(SP_N), max: new Float32Array(SP_N), c: new Float32Array(SP_N * 3), next: 0 };
}
function canvasBokeh() {   // 가운데는 옅고 가장자리가 살짝 진한 흐릿한 동그라미 (사진 속 번진 불빛)
    return NEON_KIT.canvasTex(128, 128, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.72, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
}
function bokehAt(P, i, z) {   // 길 가운데는 비우고 양옆·위쪽에
    const side = Math.random() < 0.5 ? -1 : 1;
    P[i * 3] = side * (5 + Math.random() * 22); P[i * 3 + 1] = 1.5 + Math.random() * 16; P[i * 3 + 2] = z;
}
function pixAt(i, z) {
    const P = pix.pts.geometry.attributes.position.array, side = Math.random() < 0.5 ? -1 : 1;
    const q = v => Math.round(v / 0.45) * 0.45;   // 칸에 맞춘 자리 (디지털 느낌)
    P[i * 3] = q(side * (13.5 + Math.random() * 12)); P[i * 3 + 1] = q(0.8 + Math.random() * 13); P[i * 3 + 2] = z;
    pix.shift[i] = 0;
}
function emitSparks(x, y, z, n, vx0, vxR, vy0, vyR, vz0, vzR, cols) {
    const S = sparks, P = S.pts.geometry.attributes.position.array;
    for (let j = 0; j < n; j++) {
        const i = S.next; S.next = (S.next + 1) % SP_N;
        P.set([x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.4], i * 3);
        S.v.set([vx0 + (Math.random() - 0.5) * vxR, vy0 + Math.random() * vyR, vz0 + Math.random() * vzR], i * 3);
        S.max[i] = S.life[i] = 0.35 + Math.random() * 0.4;
        S.c.set(cols[Math.floor(Math.random() * cols.length)], i * 3);
    }
}
const SPARK_HOT = [[1, 0.85, 0.4], [1, 0.6, 0.2], [1, 1, 0.85]], SPARK_NEON = [[1, 1, 0.9], [0.45, 0.95, 1], [1, 0.5, 0.9], [1, 0.8, 0.35]];
let lastSparkTarget = null;
function neonFx(dist, playing, beat) {
    const on = isG() && hiMode;
    if (!on) { if (fxRoot) fxRoot.visible = false; return; }
    if (!fxRoot) makeNeonFx();
    fxRoot.visible = true;
    const dt = Math.min(0.05, dist > 0 && roadSpeed > 0 ? dist / roadSpeed : 1 / 60), E = energySm;
    const pulse = city.pulse || 0;
    // B 빛 망울: 길보다 느리게 흘러옴 + 살랑
    bokeh.forEach((B, li) => {
        const P = B.pts.geometry.attributes.position.array, C = B.pts.geometry.attributes.color.array, n = BOKEH_N[li];
        const k = (0.12 + 0.18 * E) * (1 + 0.5 * pulse) * (li === 2 ? 0.7 : 1);
        for (let i = 0; i < n; i++) {
            P[i * 3 + 2] += dist * (0.25 + 0.12 * li); B.ph[i] += dt * 0.6;
            P[i * 3 + 1] += Math.sin(B.ph[i]) * dt * 0.4;
            if (P[i * 3 + 2] > 12) bokehAt(P, i, -90 - Math.random() * 20);
            const tw = 0.75 + 0.25 * Math.sin(B.ph[i] * 1.7);
            C[i * 3] = B.base[i * 3] * k * tw; C[i * 3 + 1] = B.base[i * 3 + 1] * k * tw; C[i * 3 + 2] = B.base[i * 3 + 2] * k * tw;
        }
        B.pts.geometry.attributes.position.needsUpdate = true; B.pts.geometry.attributes.color.needsUpdate = true;
    });
    // C 디지털 조각: 길과 같이 흐름 · 박마다 몇 개 번쩍 + 옆으로 툭
    {
        const P = pix.pts.geometry.attributes.position.array, C = pix.pts.geometry.attributes.color.array;
        const nOn = Math.floor(PIX_N * (0.4 + 0.6 * E));
        const newBeat = Math.floor(beat) !== Math.floor(lastFxBeat); lastFxBeat = beat;
        for (let i = 0; i < PIX_N; i++) {
            P[i * 3 + 2] += dist;
            if (P[i * 3 + 2] > 14) pixAt(i, P[i * 3 + 2] - 185);
            if (newBeat && Math.random() < 0.12 + 0.2 * E) {
                pix.flash[i] = 1;
                const step = (Math.random() < 0.5 ? -1 : 1) * 0.45 * (1 + Math.floor(Math.random() * 3));
                P[i * 3] += step; pix.shift[i] += step;
                if (Math.abs(pix.shift[i]) > 2) { P[i * 3] -= pix.shift[i]; pix.shift[i] = 0; }   // 너무 멀리 가면 제자리로
            }
            pix.flash[i] = Math.max(0, pix.flash[i] - dt * 4);
            const k = i < nOn ? 0.22 + 1.1 * pix.flash[i] : 0;
            C[i * 3] = pix.base[i * 3] * k; C[i * 3 + 1] = pix.base[i * 3 + 1] * k; C[i * 3 + 2] = pix.base[i * 3 + 2] * k;
        }
        pix.pts.geometry.attributes.position.needsUpdate = true; pix.pts.geometry.attributes.color.needsUpdate = true;
    }
    // E 불티
    const pm = player.meshGroup, S = sparks, SP = S.pts.geometry.attributes.position.array, SC = S.pts.geometry.attributes.color.array;
    if (playing && pm) {
        if (lastSparkTarget != null && player.targetX !== lastSparkTarget) {   // 차선 바꿈: 반대쪽 뒷바퀴에서
            const dir = player.targetX > lastSparkTarget ? 1 : -1;
            emitSparks(pm.position.x - dir * 0.9, 0.15, pm.position.z + 1.9, 22, -dir * 4, 4, 1.5, 3.5, 0, 4, SPARK_HOT);
        }
        lastSparkTarget = player.targetX;
        const pz = pm.position.z, px = pm.position.x;
        enemies.forEach(e => {   // 아슬아슬: 옆 차선 차가 내 옆을 지나가는 순간
            const z = e.meshGroup.position.z, prev = e._fxZ; e._fxZ = z;
            if (prev == null || !(prev < pz && z >= pz)) return;
            const dx = e.meshGroup.position.x - px;
            if (Math.abs(dx) < 2 || Math.abs(dx) > laneWidth * 1.2) return;
            const side = Math.sign(dx);
            emitSparks(px + side * 1.3, 0.6, pz, 40, side * 5, 6, 2, 5, -1, 4, SPARK_NEON);
        });
    } else lastSparkTarget = null;
    for (let i = 0; i < SP_N; i++) {
        if (S.life[i] <= 0) continue;
        S.life[i] -= dt;
        if (S.life[i] <= 0) { SP[i * 3 + 1] = -99; SC.fill(0, i * 3, i * 3 + 3); continue; }
        S.v[i * 3 + 1] -= 22 * dt;
        SP[i * 3] += S.v[i * 3] * dt; SP[i * 3 + 1] += S.v[i * 3 + 1] * dt; SP[i * 3 + 2] += S.v[i * 3 + 2] * dt + dist * 0.12;   // 길보다 천천히 뒤로 (너무 빨리 화면 밖으로 안 나가게)
        if (SP[i * 3 + 1] < 0.05) { SP[i * 3 + 1] = 0.05; S.v[i * 3 + 1] *= -0.35; S.v[i * 3] *= 0.7; }
        const k = Math.pow(S.life[i] / S.max[i], 1.5);
        SC[i * 3] = S.c[i * 3] * k; SC[i * 3 + 1] = S.c[i * 3 + 1] * k; SC[i * 3 + 2] = S.c[i * 3 + 2] * k;
    }
    S.pts.geometry.attributes.position.needsUpdate = true; S.pts.geometry.attributes.color.needsUpdate = true;
}

/* ---- 날씨: 소풍길 꽃잎·풀잎이 따라오던 것 끔 (원래 buildWeather는 출근·퇴근 말고는 모두 소풍길 꽃잎) ---- */
const _weather = buildWeather;
buildWeather = function (theme) { if (theme === K) return clearWeather(); return _weather(theme); };

/* ---- 도착지: 아직 회사 (5단계에서 정함) ---- */
const _dest = createDestination;
createDestination = function (theme) {
    if (theme !== K) return _dest(theme);
    const g = buildOffice(); g.position.set(0, 0, -250); return g;
};

/* ---- 지각 연출 빼기 (사용자 12/6: 처음부터 무한모드라 60초 '지각 확정'·10초마다 '지각 n초째'·빨간 시계 없음, 난이도·바퀴 알림만) ----
   시계는 08:59:00부터 그대로 흘러감(빨갛게 안 됨), 시계 아래 = 몇 바퀴째. */
const _endlessBanner = showEndlessBanner;
showEndlessBanner = function (s) { if (!isG()) return _endlessBanner(s); };
const _raceClock = updateRaceClock;
updateRaceClock = function () {
    if (!isG()) return _raceClock();
    const t = Math.floor(gameTime), m = 59 + Math.floor(t / 60), h = 8 + Math.floor(m / 60);
    setText('clockDisplay', `${pad2(h % 24)}:${pad2(m % 60)}:${pad2(t % 60)}`);
    document.getElementById('clockDisplay').classList.remove('late'); document.getElementById('clockGoal').parentElement.classList.remove('late');
    setText('clockGoal', gameTime < 60 ? '출근 09:00' : `🔁 ${shownLap + 1}바퀴째`);
};

// 처음 열렸을 때 한 번 알림 (로비에 돌아올 때)
const _lobbyUI = updateLobbyUI;
updateLobbyUI = function () {
    _lobbyUI();
    if (!GAIDEN_ON && !userData.gaidenOpened && COURSE_INFO[K].unlock()) {
        userData.gaidenOpened = true;
        saveData();
        setTimeout(() => showToast(`🌃 새 코스 '${COURSE_NAMES[K]}'이 열렸어요!`), 600);
    }
};
// ?gaiden=go → 로비에서 바로 이 코스 고르기
if (GAIDEN_ON && new URLSearchParams(location.search).get('gaiden') === 'go') {
    setTimeout(() => { if (gameState === 'LOBBY') { selectedTheme = K; applyTheme(); defaultEndless(true); updateLobbyUI(); } }, 300);
}
if (GAIDEN_ON) window.__gaiden = { set songPos(v) { songPos = v; }, sceneAtBeat, SCENE_BARS, get lapRate() { return lapRate; }, get scenes() { return SCENES; }, set energy(v) { dbgEnergy = v; energySm = v ?? energySm; }, addEnemy, planBike, get city() { return city; }, get level() { return level; }, get songPos() { return songPos; }, get beat() { return beatOf(songPos); }, BEAT0, SPB, APPROACH, enemies: () => enemies, get bokeh() { return bokeh; }, get pix() { return pix; }, get sparks() { return sparks; }, emitSparks };
/* ---- 🩺 진단 버튼 (?dbg, 12/6 'RTX 3050에서 네온 출근길이 하얗게' — 효과를 하나씩 꺼서 범인 찾기) ---- */
const DBG = new URLSearchParams(location.search).has('dbg');
const dbgOff = {}, dbgHidden = new Map();
const DBG_ITEMS = [
    ['fx', '입자(빛망울·조각·불티)'], ['points', '점 전부'], ['sprite', '빛 번짐 스프라이트'],
    ['spCity', '└ 도시 빛 번짐만'], ['spOther', '└ 다른 빛 번짐만(해·차 불빛 등)'], ['spBend', '└ 빛 번짐 굽히기'], ['add', '더하기 빛(반사·빛줄기)'],
    ['curve', '굽은 길'], ['sky', '하늘 그림'], ['fog', '안개'], ['shadow', '그림자'], ['city', '네온 도시 전체'], ['scene', '터널·다리·도심 풍경'],
];
let dbgTick = 0;
function dbgMatch(o, key) {
    const ms = o.material ? [].concat(o.material) : [];
    if (key === 'points') return o.isPoints;
    if (key === 'sprite') return o.isSprite;
    if (key === 'spCity' || key === 'spOther') { if (!o.isSprite) return false; let p = o, inCity = false; while (p) { if (city && p === city.root) { inCity = true; break; } p = p.parent; } return key === 'spCity' ? inCity : !inCity; }
    if (key === 'add') return !o.isPoints && !o.isSprite && ms.some(m => m.blending === THREE.AdditiveBlending);
    return false;
}
function dbgApply() {
    const hideNow = new Set();
    if (dbgOff.fx && fxRoot) hideNow.add(fxRoot);
    if (dbgOff.city && city) hideNow.add(city.root);
    if (dbgOff.scene && SCENES) Object.values(SCENES).forEach(S => S && S.root && hideNow.add(S.root));
    const KS = ['points', 'sprite', 'add', 'spCity', 'spOther'];
    if (KS.some(k => dbgOff[k])) scene.traverse(o => { KS.forEach(k => { if (dbgOff[k] && dbgMatch(o, k)) hideNow.add(o); }); });
    CURVE_U.uSpriteCurve.value = dbgOff.spBend ? 0 : 1;
    dbgHidden.forEach((was, o) => { if (!hideNow.has(o)) { o.visible = was; dbgHidden.delete(o); } });
    hideNow.forEach(o => { if (!dbgHidden.has(o)) dbgHidden.set(o, o.visible); o.visible = false; });
    if (dbgOff.curve) CURVE_U.uCurveStart.value = 1e6; else if (CURVE_U.uCurveStart.value > 1e5) CURVE_U.uCurveStart.value = 6;
    if (dbgOff.sky) { if (!(scene.background && scene.background.isColor)) { dbgOff._sky = scene.background; scene.background = new THREE.Color('#2e2280'); } }
    else if (dbgOff._sky) { scene.background = dbgOff._sky; dbgOff._sky = null; }
    if (dbgOff.fog) { if (scene.fog) { dbgOff._fog = scene.fog; scene.fog = null; } } else if (dbgOff._fog) { scene.fog = dbgOff._fog; dbgOff._fog = null; }
    dirLight.castShadow = hiMode && !dbgOff.shadow;
}
if (DBG) {
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:6px;top:120px;z-index:400;display:grid;gap:3px;max-width:46%;font:700 11px/1.2 sans-serif';
    DBG_ITEMS.forEach(([k, label]) => {
        const b = document.createElement('button');
        const draw = () => { b.textContent = (dbgOff[k] ? '⬛ 끔 ' : '🟩 켬 ') + label; b.style.background = dbgOff[k] ? '#7f1d1d' : 'rgba(0,0,0,.7)'; };
        b.style.cssText = 'color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:6px;padding:4px 6px;text-align:left;cursor:pointer';
        b.onclick = () => { dbgOff[k] = !dbgOff[k]; draw(); };
        draw(); box.appendChild(b);
    });
    document.getElementById('game-container').appendChild(box);
}
})();
