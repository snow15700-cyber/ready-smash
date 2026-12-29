/* 14-race-intro.js — 로비 → 주행 카메라 연출 · 게임 루프
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   첫 화면 → 주행: 이미 달리던 길에서 3-2-1 동안 속도만 올라감 (창을 연 채 출발하면 카메라가 뒤로 돌아옴)
   ========================================== */
const INTRO_DUR = 3 * COUNT_STEP + 0.1;              // 도착하는 순간 GO
const INTRO_COUNT_AT = INTRO_DUR - 3 * COUNT_STEP;
let intro = null, introFrom = null;
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);

function startIntro() {
    const car = player.meshGroup, rel = camera.position.clone().sub(car.position), pet = PetKit.current;
    introFrom = { ang: Math.atan2(rel.x, rel.z), r: Math.hypot(rel.x, rel.z), y: rel.y, look: lobbyLookAt.clone(),
        fov: camera.fov, sheetH: lobbySheetH, speed: lobbySpeed, petRot: pet ? pet.holder.rotation.y : 0 };
    const lob = document.getElementById('lobbyScreen');
    lob.classList.add('lb-leaving');
    setTimeout(() => { lob.classList.add('hidden'); lob.classList.remove('lb-leaving'); }, 460);
    initGame({ intro: true });
}
// initGame 끝에서 불림: 새로 만든 차 기준으로 출발·도착 시점을 정함
function setupIntro() {
    const f = introFrom; if (!f) return;
    if (PetKit.current) PetKit.current.holder.rotation.y = f.petRot;   // 카메라를 보던 반려동물이 천천히 앞을 봄
    const p = player.meshGroup.position, toX = p.x * 0.8, dx = toX - p.x;
    intro = { t: 0, speed: f.speed, from: f, to: { ang: Math.atan2(dx, 12), r: Math.hypot(dx, 12), y: 8, look: V3(toX, 0, -20) } };
    document.getElementById('hud').classList.add('intro-hide');
    applyIntroCamera(0);
}
function applyIntroCamera(k) {
    const f = intro.from, t = intro.to, e = smoother(k), car = player.meshGroup.position;
    let d = t.ang - f.ang; d = Math.atan2(Math.sin(d), Math.cos(d));   // 가까운 쪽으로 돌기
    const ang = f.ang + d * e, r = f.r + (t.r - f.r) * e;
    const y = f.y + (t.y - f.y) * e + Math.sin(Math.PI * e) * 1.5 * Math.min(1, Math.abs(d));   // 앞에서 돌아올 때만 살짝 떠올라 차를 넘어감
    camera.position.set(car.x + Math.sin(ang) * r, y, car.z + Math.cos(ang) * r);
    // 로비 패널 때문에 올려둔 화면 중심·시야각을 주행 값으로 되돌림
    const w = container.clientWidth, h = container.clientHeight, sh = f.sheetH * (1 - e);
    camera.fov = f.fov + (BASE_FOV - f.fov) * e;
    if (sh > 0.5) { camera.aspect = w / (h + sh); camera.setViewOffset(w, h + sh, 0, sh, w, h); }
    else { camera.clearViewOffset(); camera.aspect = w / h; }
    camera.updateProjectionMatrix();
    camera.lookAt(f.look.clone().lerp(t.look, smoother(clamp01((k - 0.55) / 0.45))));   // 도는 동안엔 차를 보다가 후반에 앞을 봄
}
function updateIntro(dt) {
    intro.t = Math.min(INTRO_DUR, intro.t + dt);
    const k = intro.t / INTRO_DUR, top = tConfig.fixedSpeed || 120 * tConfig.speedMult;   // 주행 첫 속도와 같게 → GO 때 속도가 튀지 않음
    intro.speed = intro.from.speed + (top - intro.from.speed) * k * k;          // 처음엔 천천히, 점점 빠르게
    const sp = intro.speed * dt;
    roadOffset += sp; markersGroup.position.z = roadOffset % 15;
    scrollEnvironment(sp);
    RoadCars.pass(k);
    if (k > 0.3) document.getElementById('hud').classList.remove('intro-hide');
    applyIntroCamera(k);
}
function finishIntro() {
    if (!intro) return;
    intro = null; introFrom = null; RoadCars.clear();
    document.getElementById('hud').classList.remove('intro-hide');
    camera.clearViewOffset(); camera.aspect = container.clientWidth / container.clientHeight;
    camera.fov = BASE_FOV; camera.updateProjectionMatrix();
    const x = player.meshGroup.position.x * 0.8;
    camera.position.set(x, 8, 12); camera.lookAt(x, 0, -20);
}
// ---- 주행: 현재 시각 ----
let raceLateSaid = false;
const pad2 = n => String(n).padStart(2, '0');
function resetRaceClock() {
    raceLateSaid = false;
    const ci = COURSE_INFO[selectedTheme];
    setClock(ci.startH, 59, 0, false);
    hideRaceNotices();
}
function hideRaceNotices() {
    if (window.LateFx) LateFx.reset();
}
// 정각이 지난 알림: 도로를 가리지 않게 '시계에서 퍼지는 파동 + 소리'로만 (late-fx.js)
//  60초 (빨간 파동 3줄 + 화면 가장자리 번쩍 + 뱃고동) / 이후 10초마다 노란 파동, 1분마다 빨간 파동
function showEndlessBanner(lateSec) {
    if (!lateSec) {
        playHorn();
        // 뱃고동이 잘 들리게 음악을 잠깐 절반으로. 늘린 곡(?long=1)은 이때 터지므로 줄이지 않음
        const mk = currentMusic;
        if (mk && !AUDIO_FILE[mk]) { rampMusic(musicVol(mk) * 0.5, 0.08); setTimeout(() => { if (currentMusic === mk && !musicEl.paused) rampMusic(musicVol(mk), 0.4); }, 1200); }
        setMusicRate(AUDIO_FILE[mk] ? 1 : 1.1);   // 원래 곡은 9시부터 1.1배 (네온은 21-gaiden.js가 막음)
        if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    }
    LateFx.show(lateSec);
}
// 폰 시계: 8:59:07 (앞자리 0 없음), late = 빨강
function setClock(h, m, s, late) {
    setText('clockDisplay', `${h % 24}:${pad2(m)}:${pad2(s)}`);
    document.getElementById('clockDisplay').classList.toggle('late', late);
}
function updateRaceClock() {
    const ci = COURSE_INFO[selectedTheme], sec = Math.min(59, Math.floor(gameTime));
    if (gameTime >= 60) {   // 정각이 지나도 빨간 시계가 계속 감 (09:00:18 …)
        const over = Math.floor(gameTime - 60), h = ci.startH + 1 + Math.floor(over / 3600);
        setClock(h, Math.floor(over / 60) % 60, over % 60, true);
        return;
    }
    setClock(ci.startH, 59, sec, false);
    // 남은 시간 알림·카운트다운 없음. 50초에 반려동물만 한마디
    if (gameTime >= 50 && !raceLateSaid) { raceLateSaid = true; petSay('late', true); }
}

function gameLoop() {
    let now = performance.now();
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (dt > 0.1) dt = 0.1;
    statFrame(dt);   // 평균 FPS (관리자 통계)

    if (window.Smash) Smash.drew();   // 🎬 광장 '지각이다!' 연출에 '다 그렸다' 알림
    if (Story.tick()) { tickMusicLoop(); animationId = requestAnimationFrame(gameLoop); return; }   // ❄️ 마지막 퇴근길 영상이 덮고 있으면 3D는 쉼

    if (window.Smooth) Smooth.tick(now);
    if (Leave.tick(dt)) { renderer.render(scene, camera); animationId = requestAnimationFrame(gameLoop); return; }   // 나갔다 와서 가린 채 3-2-1 (14b-leave.js)
    update(dt);
    petTime += dt;
    PetKit.tick(petTime, player.isJumping ? Math.sin(Math.max(0, 1 - player.jumpTimer) * Math.PI) : 0, dt);
    // 연출 갱신 (충돌 중엔 파편도 슬로모션)
    Drive.tick();
    Ghost.tick(dt);
    Result.tick(dt);
    updateFx(dt * (gameState === 'CRASH' && crash ? crash.fxSlow || 0.25 : 1));
    const worldSpeed = gameState === 'LOBBY' ? lobbySpeed : (gameState === 'COUNTDOWN' && intro) ? intro.speed : gameState === 'PLAYING' ? roadSpeed * player.timeScale : 0;
    if (typeof animateSleigh === 'function') animateSleigh(player.meshGroup, petTime, worldSpeed, player.isJumping, player.isGliding);
    TunedCar.tick(dt);
    updateWeather(dt, worldSpeed);
    Rush.before();
    updateSpeedFx(dt, gameState === 'PLAYING');
    Rush.after(dt);
    Juice.frame(dt); Wreck.frame(dt);
    // 화면 흔들림
    let sx = Juice.camX, sy = Juice.camY;   // 착지할 때 눌림 · 부딪힌 쪽으로 밀렸다 돌아옴
    camera.position.x += sx; camera.position.y += sy;
    if (shake > 0.01) { const jy = (Math.random() - 0.5) * shake; const jx = (Math.random() - 0.5) * shake; sx += jx; sy += jy; camera.position.x += jx; camera.position.y += jy; shake *= Math.max(0, 1 - 4 * dt); }
    renderer.render(scene, camera);
    camera.position.x -= sx; camera.position.y -= sy;
    if (petBubbleUntil) { if (performance.now() > petBubbleUntil) hidePetBubble(); else followPet(); }
    if (gameState === 'PLAYING') syncMusicToClock(gameTime);
    tickMusicLoop();   // 코스 음악 끝부분 무음 건너뛰기

    animationId = requestAnimationFrame(gameLoop);
}

