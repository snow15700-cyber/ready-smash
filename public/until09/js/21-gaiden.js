/* 21-gaiden.js — 새 코스 '출근길 외전'(가제) 게임 연결 (3단계: 버스·오토바이 움직임 시험)
   ⚠️ 아직 시험: 주소에 ?gaiden 이 있을 때만 로비 코스 칸에 4번째 카드가 보임. 서버(코인·랭킹)엔 안 보냄.
   원래 09시 파일은 거의 안 건드리고, 여기서 코스 정보를 더하고 함수 몇 개를 감쌈:
     applyTheme(배경 바꾸기) · scrollEnvironment(배경 흐름 + 굽은 길 + 오토바이 차선 바꾸기) · spawnEnemies(버스·오토바이 섞기)
     · createDestination(도착지: 아직 회사) · Smash.start/finish(서버 안 보냄)
   원래 파일에서 고친 곳: 03-lobby-ui.js 코스 목록 · 12-background-update.js 충돌(e.noJump = 점프로 못 넘음) · index.html 스크립트 4줄.
   docs/dev/commute/gaiden.md 3-4장 */
(function () {
const GAIDEN_ON = new URLSearchParams(location.search).has('gaiden');
window.GAIDEN_ON = GAIDEN_ON;
const K = 'gaiden';
const CURVE_LEVEL = 2;          // 굽은 길 B 중간 (사용자 확정 12/6)
const BPM = NEON_BEAT.BPM, BEAT0 = NEON_BEAT.BEAT0;

/* ---- 코스 정보 (잔소리·도착지는 5단계에서 정함 — 지금은 임시) ---- */
THEME_DB[K] = { name: '출근길 외전', sky: 0x7048a8, fogNear: 60, fogFar: 430, light: 0xffc8f0, speedMult: 1.25, scoreMult: 1.3, spawnRate: 1.4, windowGlow: 0, sun: false };
QUOTES[K] = ["(임시) 출근길 외전 잔소리 1", "(임시) 박자에 맞춰 피해 봐!", "(임시) 버스는 점프로 못 넘어!", "(임시) 오토바이 깜빡이 봤어?"];
CHAR_INFO[K] = { name: '???', color: 'border-fuchsia-500 text-fuchsia-600' };
COURSE_INFO[K] = { title: '출근길 외전 (시험)', who: '네온 도시 · 버스·오토바이', goal: '출근', startH: 8, level: '시험', swatch: '#ff4fd8' };
COURSE_NAMES[K] = '출근길 외전';
VOLUME[K] = 0.55;
// 반복 구간: 마디 경계에 맞춤 (3마디 첫 박 ~ 77마디 첫 박) — 박자가 안 밀리게
MUSIC_LOOP[K] = { start: BEAT0 + 3 * 4 * 60 / BPM, end: BEAT0 + 77 * 4 * 60 / BPM };
['best', 'endlessBest'].forEach(f => { if (userData[f] && userData[f][K] == null) userData[f][K] = 0; });

/* ---- 네온 도시 (처음 고를 때 한 번 만듦) ---- */
let city = null;
const ownGlobals = { dirI: dirLight.intensity };
function ensureCity() {
    if (city) return city;
    const bg = scene.background, fog = scene.fog;
    city = buildNeonCity(scene, '3', { calm: true });   // ③ 분홍 노을 밤 + C 배경 한 톤 낮춤 (사용자 확정 12/6)
    scene.background = bg; scene.fog = fog;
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
    }
};

/* ---- 박자 시계: 음악이 나오면 음악 위치, 아니면 혼자 셈 ---- */
let soloBeat = 0, lastNow = performance.now(), curveCheck = 0;
function beatNow() {
    const now = performance.now(), dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    if (currentMusic === K && !musicEl.paused && musicEl.dataset.key === K) return (soloBeat = (musicEl.currentTime - BEAT0) * BPM / 60);
    return (soloBeat += dt * BPM / 60);
}

const _scroll = scrollEnvironment;
scrollEnvironment = function (dist) {
    if (!isG() || !city) return _scroll(dist);
    const beat = beatNow();
    city.update(1, dist, currentMusic === K && !musicEl.paused ? musicEl.currentTime : null);   // dz = dist
    curveTick(beat, Math.max(60, roadSpeed), BPM, CURVE_LEVEL, false);
    if ((curveCheck -= 1) <= 0) { curveScene(scene); curveCheck = 20; }   // 새로 생긴 차에도 굽은 길 (20프레임마다)
    tickBikes();
};

/* ---- 버스·오토바이 섞어서 내보내기 ---- */
function vehicleCars(kind) {
    if (kind === 'bus' || kind === 'bike') {
        const v = buildGaidenVehicle(kind, { colors: 'neon' });
        highlightVehicle(v);                                     // B 테두리 + 바닥 빛 (사용자 확정 12/6)
        return v;
    }
    const t = CAR_DB[Math.floor(Math.random() * CAR_DB.length)];
    const c = createCarMesh(t.model, Math.random() * 0xffffff);
    return { mesh: c.mesh, width: c.width, length: c.length };
}
function laneBusy(lane, z, span) {
    return enemies.some(e => Math.abs(e.meshGroup.position.x - laneCenters[lane]) < 2 && Math.abs(e.meshGroup.position.z - z) < span);
}
const _spawn = spawnEnemies;
spawnEnemies = function (dt) {
    if (!isG()) return _spawn(dt);
    enemySpawnTimer -= dt * tConfig.spawnRate;
    if (enemySpawnTimer > 0) return;
    const n = Math.random() < 0.3 ? 2 : 1;
    const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5).filter(l => !laneBusy(l, -200, 30));
    const used = [];
    for (let i = 0; i < Math.min(n, lanes.length); i++) {
        const r = Math.random(), kind = r < 0.25 ? 'bus' : r < 0.55 ? 'bike' : 'car';
        const lane = lanes[i], v = vehicleCars(kind);
        const z = -200 - v.length / 2 - Math.random() * 30;
        v.mesh.position.set(laneCenters[lane], 0, z);
        scene.add(v.mesh); used.push(lane);
        const e = { meshGroup: v.mesh, width: v.width, length: v.length, passed: false, kind,
            speed: kind === 'bus' ? -12 : kind === 'bike' ? 10 + Math.random() * 10 : Math.random() * 30 - 15 };
        if (kind === 'bus') e.noJump = true;
        if (kind === 'bike') {
            // 옆 차선 중 비어 있는 쪽으로 (같은 무리·가까운 차가 있는 차선은 빼고)
            const opts = [lane - 1, lane + 1].filter(l => l >= 0 && l < 4 && !used.includes(l) && !lanes.slice(0, n).includes(l) && !laneBusy(l, z, 60));
            if (opts.length) {
                const to = opts[Math.floor(Math.random() * opts.length)];
                e.bike = { v, from: laneCenters[lane], to: laneCenters[to], dir: to > lane ? 1 : -1, trig: -100 - Math.random() * 15, done: false };
            }
        }
        enemies.push(e);
    }
    enemySpawnTimer = Math.max(0.35, 1.2 - gameTime / 60);
};

/* ---- 오토바이: 나오자마자 깜빡이 → 약 100m 앞에서 35m 동안 옆 차선으로 (거리 기준이라 프레임이 끊겨도 같음) ---- */
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function tickBikes() {
    const blinkOn = Math.floor(performance.now() / 220) % 2 === 0;
    enemies.forEach(e => {
        const b = e.bike; if (!b) return;
        const z = e.meshGroup.position.z, t = smooth((z - b.trig) / 35);
        if (!b.done) {
            e.meshGroup.position.x = b.from + (b.to - b.from) * t;
            e.meshGroup.rotation.z = -b.dir * Math.sin(t * Math.PI) * 0.35;    // 기울며 들어감
            e.meshGroup.rotation.y = -b.dir * Math.sin(t * Math.PI) * 0.25;
            b.v.setBlink(b.dir, blinkOn);
            if (t >= 1) { b.done = true; b.v.setBlink(0, false); e.meshGroup.rotation.set(0, 0, 0); }
        }
    });
}

/* ---- 도착지: 아직 회사 (5단계에서 정함) ---- */
const _dest = createDestination;
createDestination = function (theme) {
    if (theme !== K) return _dest(theme);
    const g = buildOffice(); g.position.set(0, 0, -250); return g;
};

/* ---- 서버: 시험 코스라 코인·랭킹 안 보냄 ---- */
if (window.Smash) {
    const st = Smash.start, fi = Smash.finish;
    Smash.start = function (course, ...a) { if (course === K) { Smash.run = null; return; } return st.call(this, course, ...a); };
    Smash.finish = function (secs) {
        if (!isG()) return fi.call(this, secs);
        Smash.fin = Promise.resolve(null);
        const row = document.getElementById('smashCoin');
        if (row) { row.textContent = '🧪 시험 코스라 코인 없음'; row.className = 'font-bold text-gray-400'; }
    };
}
const _ro = renderResultOnline, _eo = renderEndlessOnline;
renderResultOnline = function (...a) { if (!isG()) return _ro(...a); };
renderEndlessOnline = function (...a) { if (!isG()) return _eo(...a); };

// ?gaiden=go → 로비에서 바로 이 코스 고르기
if (GAIDEN_ON && new URLSearchParams(location.search).get('gaiden') === 'go') {
    setTimeout(() => { if (gameState === 'LOBBY') { selectedTheme = K; applyTheme(); updateLobbyUI(); } }, 300);
}
window.__gaiden = { get city() { return city; }, enemies: () => enemies };
})();
