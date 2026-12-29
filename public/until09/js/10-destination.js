/* 10-destination.js — 길 바꾸기(applyTheme) · 출발 준비(initGame) · 조작 · 적 차 · 판 끝(onGameOver)
   (도착지는 없앰: 12/29 '아무도 도착하지 못하는 출근', docs/dev/commute/endless.md)
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

function applyTheme() {
    tConfig = THEME_DB[selectedTheme];
    // 소풍길은 도시 대신 자연 배경
    cityGroup.visible = !tConfig.nature;
    ginkgoGroup.visible = selectedTheme === 'evening';   // 은행나무 가로수는 퇴근길에만
    natureGroup.visible = !!tConfig.nature;
    ambientLight.intensity = tConfig.nature ? 0.85 : (selectedTheme === 'evening' ? 0.65 : 0.75);
    // 창문 불빛·가로등·노을
    const glow = tConfig.windowGlow || 0;
    buildingMats.forEach(m => m.emissiveIntensity = glow);
    lampHeadMat.emissiveIntensity = glow;
    sunMesh.visible = !!tConfig.sun;
    dirLight.position.set(tConfig.sun ? -60 : -50, tConfig.sun ? 22 : 40, tConfig.sun ? -50 : 10);
    dirLight.target.position.set(0, 0, -14);
    buildWeather(selectedTheme);
    applyHiMode();
    scene.background = new THREE.Color(tConfig.sky);
    scene.fog = new THREE.Fog(tConfig.sky, tConfig.fogNear, tConfig.fogFar);
    dirLight.color = new THREE.Color(tConfig.light);
}

function initGame(opts = {}) {
    intro = null;
    prepareTrack(selectedTheme);
    if (typeof drawAirportSign === 'function') { drawAirportSign(AIRPORT_KM); signShown = AIRPORT_KM; }
    if (!opts.intro) stopAllMusic();   // 카메라 연출 땐 로비 음악이 페이드아웃 중이라 끊지 않음
    const carInfo = CAR_DB[currentCarIndex];

    applyTheme();

    // 플레이어 셋업
    if(player.meshGroup) removeCar(player.meshGroup);
    const pCar = TunedCar.make(carInfo);   // 🚗 강화했으면 강화한 모습 (27-tuned-car.js)
    player.meshGroup = pCar.mesh;
    player.width = pCar.width;
    player.length = pCar.length;
    // 차 모델은 앞이 -z(진행 방향)라 회전 없이 카메라에 뒷모습이 보임
    scene.add(player.meshGroup);
    PetKit.setLobby(false);
    PetKit.mount(player.meshGroup, carInfo.model, userData.pet);   // 반려동물 탑승
    Driver.ride(player.meshGroup, carInfo.model);   // 🧑‍✈️ 내 캐릭터 운전석에 (26-driver.js)
    TunedCar.arrive(player.meshGroup);   // ✨ 13강 전용 등장 (3-2-1 동안)
    lobbyCarKey = '';

    // 능력 초기화
    player.ability = carInfo.ability;
    player.lane = 1; player.laneAt = player.landAt = -99;
    player.targetX = laneCenters[player.lane];
    player.meshGroup.position.set(player.targetX, 0, 0);
    player.isJumping = false;
    player.isGliding = false;
    player.glideLeft = 0;
    jumpHeld = false;
    player.timeScale = 1.0;
    player.skillTimer = 0;
    player.slowTimer = 0;
    player.slowLeft = SLOW_USES;
    beginRun();   // 서버에 판 시작 기록 (기록 조작 방어 · 통계)
    if (window.Smash) Smash.start(selectedTheme, 'endless', CAR_DB[currentCarIndex].id, userData.pet);   // 🏓 탁구 코인 판 번호 (smash-link.js)
    statRunStart();   // 관리자 통계용 이번 판 기록 (stats-collect.js)
    endlessAnnounced = false;
    lastEndless = null;
    player.invincibleTimer = 0;
    player.meshGroup.visible = true;
    setGrayscale(false);
    updateSkillUI();

    player.jumpsLeft = (player.ability === 'EXTRA_JUMP') ? 3 : (player.ability === 'TIME_SLOW') ? 0 : 2;
    player.hasShield = (player.ability === 'SHIELD');

    // UI 반영
    document.getElementById('shieldIcon').classList.toggle('hidden', !player.hasShield);
    document.getElementById('skillBtn').classList.toggle('hidden', player.ability !== 'TIME_SLOW');
    // [수정] 타임 컨트롤러: 점프 버튼·점프 표시 숨김, 스킬 버튼을 점프 자리 크기로
    const noJump = (player.ability === 'TIME_SLOW');
    document.getElementById('jumpBtn').classList.toggle('hidden', noJump);
    updateJumpUI(); // 재시작 시 점프 표시 초기화

    document.getElementById('screenFx').className = "absolute inset-0 pointer-events-none hidden z-10";

    // 캐릭터 팝업 초기화
    nextPopupTime = 5;
    Drive.reset();

    // 상태 초기화
    gameTime = 0;
    enemies.forEach(e => removeCar(e.meshGroup));
    enemies = [];
    enemySpawnTimer = 0;

    clearFx(); crash = null;
    prewarmFx();
    camera.clearViewOffset(); camera.aspect = container.clientWidth / container.clientHeight;
    camera.fov = BASE_FOV; camera.updateProjectionMatrix();
    resetRaceClock();
    hidePetBubble();

    // 화면 전환
    if (!opts.intro) document.getElementById('lobbyScreen').classList.add('hidden');   // 연출 땐 로비 UI가 미끄러져 나간 뒤 숨김
    document.getElementById('endScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('controls').classList.add('hidden');

    // 카메라를 시작 위치로 
    camera.position.set(player.meshGroup.position.x * 0.8, 8, 12);
    camera.lookAt(camera.position.x, 0, -20);
    // 바로 시작하지 않고 3-2-1 카운트다운
    gameState = 'COUNTDOWN';
    countdownTimer = opts.intro ? -INTRO_COUNT_AT : fading ? -0.5 : 0; // 연출: 카메라가 도착하는 순간 GO / 페이드: 화면이 밝아진 뒤 3-2-1
    countdownStep = -1;
    if (opts.intro) setupIntro();   // 첫 화면부터 로비 시점에서 출발 (게임 시점이 한 프레임도 안 보이게)
    lastTime = performance.now();
    if(animationId) cancelAnimationFrame(animationId);
    gameLoop();
}

// 컨트롤 이벤트
function moveLeft() {
    if (gameState !== 'PLAYING') return;
    if (player.lane > 0) { player.lane--; player.laneAt = gameTime; player.targetX = laneCenters[player.lane]; if (RS) RS.lc++; }
}
function moveRight() {
    if (gameState !== 'PLAYING') return;
    if (player.lane < NUM_LANES - 1) { player.lane++; player.laneAt = gameTime; player.targetX = laneCenters[player.lane]; if (RS) RS.lc++; }
}
function doJump() {
    if (gameState !== 'PLAYING' || player.ability === 'TIME_SLOW') return;
    if (player.jumpsLeft > 0 && !player.isJumping) {
        player.isJumping = true; player.jumpTimer = 1.0; player.jumpsLeft--;
        player.glideLeft = (player.ability === 'GLIDE_BONUS') ? GLIDE_MAX : 0;
        player.isGliding = false;
        userData.stats.jumps++; if (RS) RS.j++; if (Math.random() < 0.6) petSay('jump');
        updateJumpUI();
        updateScreenFx();
    }
}
function useSkill() {
    if (gameState !== 'PLAYING' || player.ability !== 'TIME_SLOW') return;
    if (player.slowLeft > 0 && player.slowTimer <= 0) {   // 판당 2회 (감속 중엔 다시 못 씀)
        // [수정1] setTimeout 대신 타이머로 관리 (재시작/게임오버 시 꼬이지 않음)
        player.slowLeft--;
        userData.stats.slows++; if (RS) RS.sl++;   // 거북이 입양 조건 (판이 끝날 때 저장됨)
        updateJumpUI();
        player.timeScale = 0.5;
        player.slowTimer = SLOW_DURATION;
        setGrayscale(true);
        updateScreenFx();
        updateSkillUI();
    }
}

function setGrayscale(on) { canvas.classList.toggle('grayscale-fx', on); }

// 화면 효과: 점프 > 쉴드 무적 > 감속 순으로 우선 표시
function updateScreenFx() {
    const fx = document.getElementById('screenFx');
    const base = "absolute inset-0 pointer-events-none z-10 ";
    if (player.isJumping) fx.className = base + "invincible-overlay";
    else if (player.invincibleTimer > 0) fx.className = base + "shield-overlay";
    else if (player.slowTimer > 0) fx.className = base + "timeslow-overlay";
    else fx.className = base + "hidden";
}

// 스킬 버튼에 쿨타임 표시
function updateSkillUI() {
    // 감속 중: 남은 초 / 남은 횟수는 막대 / 다 쓰면 흐리게
    setText('slowLeft', player.slowTimer > 0 ? player.slowTimer.toFixed(1) : '');
    document.getElementById('skillBtn').style.setProperty('--n', player.slowLeft);
    document.getElementById('skillBtn').classList.toggle('none', !(player.slowTimer > 0 || player.slowLeft > 0));
}

document.getElementById('leftBtn').addEventListener('touchstart', (e) => { e.preventDefault(); moveLeft(); });
document.getElementById('rightBtn').addEventListener('touchstart', (e) => { e.preventDefault(); moveRight(); });
document.getElementById('jumpBtn').addEventListener('touchstart', (e) => { e.preventDefault(); jumpHeld = true; doJump(); });
document.getElementById('jumpBtn').addEventListener('touchend', () => { jumpHeld = false; });
document.getElementById('jumpBtn').addEventListener('touchcancel', () => { jumpHeld = false; });
document.getElementById('skillBtn').addEventListener('touchstart', (e) => { e.preventDefault(); useSkill(); });
document.getElementById('leftBtn').addEventListener('mousedown', moveLeft);
document.getElementById('rightBtn').addEventListener('mousedown', moveRight);
document.getElementById('jumpBtn').addEventListener('mousedown', () => { jumpHeld = true; doJump(); });
document.getElementById('jumpBtn').addEventListener('mouseup', () => { jumpHeld = false; });
document.getElementById('jumpBtn').addEventListener('mouseleave', () => { jumpHeld = false; });
document.getElementById('skillBtn').addEventListener('mousedown', useSkill);

// 결과 화면에서 스페이스바 = 노란 단추 (PC)
//  · 부딪히는 순간 누르고 있던 스페이스바로 바로 재시작되지 않게: 꾹 누름(repeat) 무시 + 결과가 뜨고 0.6초 뒤부터
//  · 팝업(닉네임 · 랭킹 · 도전장 등)이 열려 있을 땐 무시
let resultShownAt = 0;
const RESULT_MODALS = ['tieModal', 'newsModal', 'noticeModal', 'nickModal', 'rankModal', 'adoptModal', 'gachaModal', 'adminModal'];
function resultSpaceRetry(e) {
    if (gameState !== 'GAMEOVER') return false;
    const end = document.getElementById('endScreen');
    if (!end || end.classList.contains('hidden')) return false;
    if (window.Smash && Smash.hold) return false;   // 가입·로그인 창(33-account.js)이 위에 떠 있음
    if (Result.sheetOpen()) return false;   // 명단·보내기 창에서는 고른 단추 그대로
    e.preventDefault();   // 결과 화면이 스크롤되거나, 포커스된 버튼이 함께 눌리지 않게
    if (e.repeat || performance.now() - resultShownAt < 600) return true;
    if (RESULT_MODALS.some(id => { const m = document.getElementById(id); return m && !m.classList.contains('hidden'); })) return true;
    Result.main();   // 노란 단추와 같음 = 다시
    return true;
}
window.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if ((e.key === ' ' || e.key === 'Spacebar') && resultSpaceRetry(e)) return;
    if (e.key === 'ArrowLeft') moveLeft();
    if (e.key === 'ArrowRight') moveRight();
    if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        jumpHeld = true;
        // 타임 컨트롤러는 스페이스바 = 시간 감속, 나머지 차량은 점프 (활강은 꾹 누르기)
        if (!e.repeat) {
            if (player.ability === 'TIME_SLOW') useSkill(); else doJump();
        }
    }
});
window.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Spacebar') jumpHeld = false; });
window.addEventListener('blur', () => { jumpHeld = false; });

// 남은 횟수: 꺾쇠 아래 짧은 막대 (타임 컨트롤러는 감속)
function updateJumpUI() {
    if (player.ability === 'TIME_SLOW') { updateSkillUI(); return; }
    document.getElementById('jumpBtn').style.setProperty('--n', player.jumpsLeft);
    document.getElementById('jumpBtn').classList.toggle('none', player.jumpsLeft < 1);
}

// ---- 무한모드 3대 패턴 ----
// 빈 차선 1개를 남기고 3대가 '조금씩 시간차'를 두고 옴. 충돌 판정은 우리 차 앞부분만이라
// 앞차가 지나간 직후 그 차선으로 비집고 들어가는 식으로 피할 수 있음 (극악 컨트롤)
const TRIPLE_GAP_MIN = 0.2, TRIPLE_GAP_MAX = 0.28;   // 차와 차 사이 시간차(초)
function spawnTriple() {
    const gapLane = Math.floor(Math.random() * NUM_LANES);
    const lanes = [0, 1, 2, 3].filter(l => l !== gapLane).sort(() => Math.random() - 0.5);   // 오는 순서도 랜덤
    const gapT = TRIPLE_GAP_MIN + Math.random() * (TRIPLE_GAP_MAX - TRIPLE_GAP_MIN);
    const step = gapT * roadSpeed;   // 세 대 모두 같은 속도(speed 0)로 와서 오는 동안 시간차가 그대로 유지됨
    lanes.forEach((l, i) => {
        const eType = BASE_CARS[Math.floor(Math.random() * BASE_CARS.length)];
        const eCar = createEnemyCar(eType.model, Math.random() * 0xffffff);
        eCar.mesh.position.set(laneCenters[l], 0, -200 - i * step);
        scene.add(eCar.mesh);
        enemies.push({ meshGroup: eCar.mesh, width: eCar.width, length: eCar.length, speed: 0, passed: false, kind: 'triple' });
    });
    // 패턴이 다 지나갈 때까지 다음 차를 쉬어서 빈 차선이 막히지 않게 (타이머가 spawnRate배로 줄어드니 미리 곱해둠)
    enemySpawnTimer = (2 * gapT + 0.4) * tConfig.spawnRate;
}

function spawnEnemies(dt) {
    enemySpawnTimer -= (dt * tConfig.spawnRate);
    if (enemySpawnTimer <= 0) {
        // 60초 이후: 3대 패턴 + 2대 동시 출현이 점점 잦아짐
        const over = gameTime - 60;
        if (over >= 0 && Math.random() < Math.min(0.3, 0.12 + over * 0.004)) { spawnTriple(); return; }
        const pTwo = over >= 0 ? Math.min(0.6, 0.45 + over * 0.003) : 0.3;
        let numCars = Math.random() < pTwo ? 2 : 1;
        let available = [0,1,2,3].sort(() => Math.random() - 0.5);

        for(let i=0; i<numCars; i++) {
            let eType = BASE_CARS[Math.floor(Math.random()*BASE_CARS.length)];
            let eCar = createEnemyCar(eType.model, Math.random() * 0xffffff);
            eCar.mesh.position.set(laneCenters[available[i]], 0, -200 - (Math.random()*50));
            scene.add(eCar.mesh);
            enemies.push({ meshGroup: eCar.mesh, width: eCar.width, length: eCar.length, speed: (Math.random()*30) - 15, passed: false, kind: numCars === 2 ? 'pair' : 'single' });
        }
        // 난이도에 따른 생성 간격 감소
        let diff = Math.max(0.3, 1.2 - (gameTime / 60));
        enemySpawnTimer = diff;
    }
}

// 프레임이 끊겨 한 번에 많이 움직였을 때도 충돌을 놓치지 않도록, 직전 위치~현재 위치 사이를 함께 검사
function sweptCollision(p, e, prevZ) {
    const pFrontZ = p.meshGroup.position.z - (p.length * 0.3);
    const pLeft = p.meshGroup.position.x - (p.width * 0.4), pRight = p.meshGroup.position.x + (p.width * 0.4);
    const eLeft = e.meshGroup.position.x - (e.width * 0.4), eRight = e.meshGroup.position.x + (e.width * 0.4);
    const backBefore = prevZ - (e.length * 0.4), frontNow = e.meshGroup.position.z + (e.length * 0.4);
    return pLeft < eRight && pRight > eLeft && backBefore < pFrontZ && frontNow > pFrontZ;
}
function checkCollision(p, e) {
    const pFrontZ = p.meshGroup.position.z - (p.length * 0.3);
    const pLeft = p.meshGroup.position.x - (p.width * 0.4);
    const pRight = p.meshGroup.position.x + (p.width * 0.4);

    const eFront = e.meshGroup.position.z + (e.length * 0.4);
    const eBack = e.meshGroup.position.z - (e.length * 0.4);
    const eLeft = e.meshGroup.position.x - (e.width * 0.4);
    const eRight = e.meshGroup.position.x + (e.width * 0.4);

    return (pLeft < eRight && pRight > eLeft && pFrontZ < eFront && pFrontZ > eBack);
}

function onGameOver() {
    gameState = 'GAMEOVER';
    document.getElementById('countdown').classList.add('hidden');
    // 결과 화면: 코스 음악을 끊지 않고 그대로 유지
    setGrayscale(false);
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');

    const course = selectedTheme, secs = Math.floor(gameTime * 10) / 10;
    hideRaceNotices();
    const metBefore = PET_INFO.filter(p => !userData.pets.includes(p.id) && p.met()).map(p => p.id);
    userData.stats.runs++;
    if (course === 'evening') userData.stats.eveningEndless++;   // 햄스터 입양 조건
    if (userData.pet) userData.petTime[userData.pet] = (userData.petTime[userData.pet] || 0) + gameTime;   // 함께 달린 시간
    // 탁구 코인은 서버가 계산 (smash-link.js Smash.finish, commute.md 6장)
    if (RS) RS.cr = Math.floor(Math.min(gameTime, 60));
    const prevBest = myBest(course), isRecord = secs > prevBest;
    if (isRecord) userData.far[course] = secs;
    // 서버와 같은 칸도: best = 60초까지(입양 조건·네온 열림), endlessBest = 60초를 넘긴 최고
    userData.best[course] = Math.max(userData.best[course] || 0, Math.min(secs, 60));
    if (secs >= 60) userData.endlessBest[course] = Math.max(userData.endlessBest[course] || 0, secs);
    lastEndless = { secs, isRecord };
    saveData();
    statSnap();   // 관리자 통계용 이용자 요약
    const newlyMet = PET_INFO.filter(p => !userData.pets.includes(p.id) && p.met() && !metBefore.includes(p.id));
    if (newlyMet.length) setTimeout(() => showToast(`${newlyMet.map(p => p.species).join(', ')} 입양 조건을 채웠어요. 할인가로 데려올 수 있어요`), 900);

    resultShownAt = performance.now();
    Result.show({ course, endless: true, secs, isRecord, prevBest, best: Math.max(secs, prevBest) });   // 문자 (10c-result.js)
    if (window.Smash) Smash.finish(secs);   // 🏓 탁구 코인 정산 (서버가 계산, smash-link.js)
    window.lastResult = { course, endless: true, secs, isRecord, prevBest, best: Math.max(secs, prevBest), chat: Result.chat };   // 보낼 그림·도전장용
    if (window.onResultShown) try { onResultShown(); } catch (e) {}
    renderEndlessOnline(secs, isRecord);
    LiveRank.load(course, afterFinish());   // 다음 판의 '지금 n위'에 쓸 순위표를 새로
}

// 대사 셔플 백: 한 바퀴 다 나오기 전엔 같은 대사가 다시 안 나오고,
// 바퀴가 바뀔 때도 직전 대사가 연속으로 나오지 않음
const quoteBags = {}, lastQuote = {};
function nextQuote(theme) {
    if (!quoteBags[theme] || quoteBags[theme].length === 0) {
        const bag = [...QUOTES[theme]];
        for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        if (bag.length > 1 && bag[bag.length - 1] === lastQuote[theme]) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
        quoteBags[theme] = bag;
    }
    const q = quoteBags[theme].pop();
    lastQuote[theme] = q;
    return q;
}

function showPopup() {
    const q = nextQuote(selectedTheme);
    const qKey = selectedTheme + ':' + QUOTES[selectedTheme].indexOf(q);
    if (!userData.stats.quotes.includes(qKey)) userData.stats.quotes.push(qKey);
    Drive.nag(CHAR_INFO[selectedTheme].name, q);   // 시계 아래 한 줄 → 4초 뒤 부재중 전화 하나 늘어남
    const qIdx = QUOTES[selectedTheme].indexOf(q);
    setTimeout(() => { if (gameState === 'PLAYING') petSay('nag', true, qIdx); }, 1300);   // 잔소리에 맞춰 대답 (떠 있던 다른 대사는 덮어씀)
}

