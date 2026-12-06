/* 21-gaiden.js — 새 코스 '출근길 외전'(가제) 게임 연결 (3단계: 버스·오토바이 움직임 + 패턴 난이도 시험)
   ⚠️ 아직 시험: 주소에 ?gaiden 이 있을 때만 로비 코스 칸에 4번째 카드가 보임. 서버(코인·랭킹)엔 안 보냄.
   원래 09시 파일은 거의 안 건드리고, 여기서 코스 정보를 더하고 함수 몇 개를 감쌈:
     applyTheme(배경 바꾸기) · scrollEnvironment(배경 흐름 + 굽은 길 + 오토바이 차선 바꾸기) · spawnEnemies(버스·오토바이 섞기)
     · createDestination(도착지: 아직 회사) · Smash.start/finish(서버 안 보냄)
   원래 파일에서 고친 곳: 03-lobby-ui.js 코스 목록·무한모드만(endlessOnly) · 12-background-update.js 충돌(e.noJump = 점프로 못 넘음)·고정 속도(fixedSpeed) · index.html 스크립트 4줄.
   docs/dev/commute/gaiden.md 3-4·3-5장 */
(function () {
const GAIDEN_ON = new URLSearchParams(location.search).has('gaiden');
window.GAIDEN_ON = GAIDEN_ON;
const K = 'gaiden';
const CURVE_LEVEL = 2;          // 굽은 길 B 중간 (사용자 확정 12/6)
const BPM = NEON_BEAT.BPM, BEAT0 = NEON_BEAT.BEAT0;

/* ---- 코스 정보 (잔소리·도착지는 5단계에서 정함 — 지금은 임시) ---- */
THEME_DB[K] = { name: '출근길 외전', sky: 0x7048a8, fogNear: 60, fogFar: 430, light: 0xffc8f0, speedMult: 0.8, scoreMult: 1.3, spawnRate: 1, windowGlow: 0, sun: false };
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

/* ---- 난이도: 속도는 그대로(드라이브 느낌), 20초마다 새 패턴이 섞임 (사용자 12/6) ----
   0단계 기본(오토바이 한 칸, 깜빡이 일찍) → 1 두 칸 한 번에 → 2 갑자기(깜빡이 짧게) → 3 두 번 바꾸기 → 4 버스 줄줄이(1·4차선) → 5 다 섞임·더 자주 */
const FIXED_SPEED = 96;               // 원래 120 → 240 (12/6 사용자: 속도 낮추고 일정하게)
THEME_DB[K].fixedSpeed = FIXED_SPEED;
THEME_DB[K].speedMult = FIXED_SPEED / 120;   // 출발 연출·속도계 막대가 같은 속도에 맞게
THEME_DB[K].spawnRate = 1;
COURSE_INFO[K].endlessOnly = true;           // 기본이 무한모드 (일반 60초 모드 없음)
const LEVELS = [
    { at: 0,   gap: 1.15, pair: 0.25, bike: ['one'] },
    { at: 20,  gap: 1.05, pair: 0.30, bike: ['one', 'two'],                         msg: '🏍️ 오토바이가 두 칸을 한 번에!' },
    { at: 40,  gap: 0.95, pair: 0.35, bike: ['one', 'two', 'sudden'],               msg: '⚡ 깜빡이 짧게 — 갑자기 끼어들어요' },
    { at: 60,  gap: 0.85, pair: 0.40, bike: ['one', 'two', 'sudden', 'double'],     msg: '↔️ 오토바이가 두 번 바꿔요' },
    { at: 80,  gap: 0.80, pair: 0.40, bike: ['two', 'sudden', 'double'], convoy: 9, msg: '🚌 버스가 줄줄이 와요 (1·4차선)' },
    { at: 100, gap: 0.65, pair: 0.50, bike: ['two', 'sudden', 'double'], convoy: 7, msg: '🔥 최고 난이도!' },
];
let level = 0, convoyTimer = 0, convoy = null, lastGT = 0;   // convoy = { lane, until(z) } : 줄줄이 버스가 막은 차선
const levelAt = t => { let i = 0; LEVELS.forEach((L, j) => { if (t >= L.at) i = j; }); return i; };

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
// 이 차선의 나오는 곳(z -170 ~ -330)에 차가 있거나, 줄줄이 버스가 막고 있으면 바쁨
function laneBusy(lane, z, span) {
    if (convoy && convoy.lane === lane) return true;
    return enemies.some(e => Math.abs(e.meshGroup.position.x - laneCenters[lane]) < 2 && Math.abs(e.meshGroup.position.z - z) < span);
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function addEnemy(kind, lane, z) {
    const v = vehicleCars(kind);
    v.mesh.position.set(laneCenters[lane], 0, z - v.length / 2);
    scene.add(v.mesh);
    const e = { meshGroup: v.mesh, width: v.width, length: v.length, passed: false, kind,
        speed: kind === 'bus' ? -12 : kind === 'bike' ? 10 + Math.random() * 10 : Math.random() * 30 - 15, v };
    if (kind === 'bus') e.noJump = true;
    enemies.push(e);
    return e;
}
// 오토바이 차선 바꾸기 계획: moves = [{ from, to, trig(시작 z), len(몇 m 동안), blinkAt(깜빡이 켜는 z) }]
function planBike(e, lane, kinds, avoid) {
    const free = l => l >= 0 && l < 4 && !avoid.includes(l) && !laneBusy(l, e.meshGroup.position.z, 60);
    const mv = (from, to, trig, len, blinkAt) => ({ from: laneCenters[from], to: laneCenters[to], dir: to > from ? 1 : -1, trig, len, blinkAt });
    const order = kinds.slice().sort(() => Math.random() - 0.5);
    for (const k of order) {
        if (k === 'two') {   // 두 칸 한 번에 (가운데 칸도 비어 있어야)
            const opts = [-1, 1].filter(d => free(lane + d) && free(lane + 2 * d));
            if (opts.length) { const d = pick(opts); return [mv(lane, lane + 2 * d, -125, 45, -1e9)]; }
        } else if (k === 'double') {   // 한 칸 갔다가 또 한 칸 (되돌아오거나 계속 가거나)
            const opts = [-1, 1].filter(d => free(lane + d));
            if (opts.length) {
                const d = pick(opts), mid = lane + d;
                const back = [mid - 1, mid + 1].filter(l => l === lane || free(l));
                if (back.length) { const to = pick(back); return [mv(lane, mid, -145, 28, -1e9), mv(mid, to, -88, 28, -112)]; }
            }
        } else {             // 'one' 기본 · 'sudden' 깜빡이 짧게 늦게
            const opts = [lane - 1, lane + 1].filter(free);
            if (opts.length) {
                const to = pick(opts);
                return k === 'sudden' ? [mv(lane, to, -80, 24, -108)] : [mv(lane, to, -100 - Math.random() * 15, 35, -1e9)];
            }
        }
    }
    return null;
}
function spawnConvoy() {
    const lane = pick([0, 3]);
    if (laneBusy(lane, -230, 70)) return false;
    const n = 3 + Math.floor(Math.random() * 3), gap = 19;   // 버스 길이 14.4 + 틈
    for (let i = 0; i < n; i++) addEnemy('bus', lane, -200 - i * gap);
    convoy = { lane, lastBus: enemies[enemies.length - 1] };
    return true;
}

const _spawn = spawnEnemies;
spawnEnemies = function (dt) {
    if (!isG()) return _spawn(dt);
    if (gameTime < lastGT) { level = 0; convoy = null; convoyTimer = 0; }   // 새 판
    lastGT = gameTime;
    const lv = levelAt(gameTime), L = LEVELS[lv];
    if (lv !== level) { level = lv; if (L.msg && gameState === 'PLAYING') showToast(L.msg); }
    if (convoy && (convoy.lastBus.meshGroup.position.z > -150 || !enemies.includes(convoy.lastBus))) convoy = null;   // 마지막 버스가 나왔으면 풀림
    enemySpawnTimer -= dt * tConfig.spawnRate;
    if (enemySpawnTimer > 0) return;
    enemySpawnTimer = L.gap;
    if (L.convoy && !convoy && (convoyTimer -= L.gap) <= 0) {
        if (spawnConvoy()) { convoyTimer = L.convoy; return; }
    }
    // 한 무리 1~2대 — 언제나 빈 차선 하나 이상 (줄줄이 버스가 있으면 1대만)
    const n = !convoy && Math.random() < L.pair ? 2 : 1;
    const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5).filter(l => !laneBusy(l, -215, 35)).slice(0, n);
    lanes.forEach(lane => {
        const r = Math.random(), kind = r < 0.2 ? 'bus' : r < 0.55 ? 'bike' : 'car';
        const e = addEnemy(kind, lane, -200 - Math.random() * 30);
        if (kind === 'bike') {
            const moves = planBike(e, lane, L.bike, lanes);
            if (moves) e.bike = { v: e.v, moves, i: 0 };
        }
    });
};

/* ---- 오토바이: 계획대로 차례차례 (거리 기준이라 프레임이 끊겨도 같음) ---- */
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function tickBikes() {
    const blinkOn = Math.floor(performance.now() / (level >= 1 ? 160 : 220)) % 2 === 0;
    enemies.forEach(e => {
        const b = e.bike; if (!b || b.i >= b.moves.length) return;
        const m = b.moves[b.i], z = e.meshGroup.position.z, t = smooth((z - m.trig) / m.len);
        if (z < m.blinkAt) { b.v.setBlink(0, false); return; }
        e.meshGroup.position.x = m.from + (m.to - m.from) * t;
        const lean = Math.sin(t * Math.PI) * Math.min(1, 35 / m.len);
        e.meshGroup.rotation.z = -m.dir * lean * 0.35;    // 기울며 들어감
        e.meshGroup.rotation.y = -m.dir * lean * 0.25;
        b.v.setBlink(m.dir, blinkOn);
        if (t >= 1) { b.i++; b.v.setBlink(0, false); e.meshGroup.rotation.set(0, 0, 0); }
    });
}

/* ---- 음악: 무한모드 60초에 1.1배 빨라지는 것 막기 (박자가 어긋나니까) ---- */
const _rate = setMusicRate;
setMusicRate = function (r) { if (isG() && r > 1) return; return _rate(r); };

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
    setTimeout(() => { if (gameState === 'LOBBY') { selectedTheme = K; applyTheme(); defaultEndless(true); updateLobbyUI(); } }, 300);
}
window.__gaiden = { get city() { return city; }, get level() { return level; }, get convoy() { return convoy; }, enemies: () => enemies };
})();
