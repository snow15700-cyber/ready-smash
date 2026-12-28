/* 03-lobby-ui.js — 로비 화면 · 코스/차량/반려동물 탭 · 뽑기 버튼
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   2. 로비 UI 및 가챠 로직
   ========================================== */
let currentCarIndex = 0;
let selectedTheme = 'morning';
let storySel = false;   // ❄️ '마지막 퇴근길'을 골라 둠 (selectedTheme은 그대로 — 기록·랭킹·음악 표에 없는 이야기 코스라 따로)

// 코스별 제목 · 시계 · 기다리는 사람
const COURSE_INFO = {
    morning: { title: '09시까지 출근하세요', who: '김부장이 기다려요', goal: '출근', startH: 8,  level: '쉬움', swatch: '#2563eb' },
    evening: { title: '18시까지 퇴근하세요', who: '와이프가 기다려요', goal: '퇴근', startH: 17, level: '중간', swatch: '#ea580c' },
    night:   { title: '12시까지 출국하세요', who: '우리 아이가 재촉해요', goal: '출국', startH: 11, level: '어려움', swatch: '#16a34a' }
};
let lobbyTab = 'course';
const hex6 = n => '#' + n.toString(16).padStart(6, '0');

function updateLobbyUI() {
    document.getElementById('lobbyCredit').textContent = userData.credits;
    updateNewsBadge();   // 새 패치노트가 있으면 '업데이트 소식' 버튼 반짝임
    if (!userData.ownedCars.includes(CAR_DB[currentCarIndex].id)) currentCarIndex = 0;   // 잠긴 차는 고를 수 없음
    const car = CAR_DB[currentCarIndex], ci = COURSE_INFO[selectedTheme];
    if (endlessMode && !endlessUnlocked(selectedTheme)) endlessMode = false;   // 클리어 안 한 코스로 바꾸면 일반 모드로
    if (ci.endlessOnly) endlessMode = true;   // 무한모드만 있는 코스
    if (window.previewReady) updatePreviewCar();
    storyFilm.show();
    document.getElementById('startBtn').disabled = !storySel && !userData.ownedCars.includes(car.id);
    lockDraw();   // 📱 시각·알림·앱 아이콘 (03b-lock.js)
    renderLobbyPanel();
    refreshLobbyCar();
}
function renderLobbyPanel() { if (appOpen) document.getElementById('lobbyPanel').innerHTML = PANEL[lobbyTab](); }   // 앱 화면 (03b-lock.js)

// ❄️ '마지막 퇴근길' = 이야기 코스 (누구나 바로, 12/22 사용자 확정): 달력에서 고르고, 밀면 그 화면으로(startRace)
/* 고르면 로비 뒤에 깔리는 배경 = 실제 게임 화면을 찍은 21초 반복 영상(시내 → 외곽 → 다리, 12/22 사용자). 영상이 보이는 동안 로비 3D는 쉼.
   차량·반려동물 탭에선 고른 차가 보이게 3D(눈길)로 돌아감. 장면을 바꾸면 scripts/lastride-preview.cjs로 다시 찍기 */
const storyFilm = {
    el: null, on: false, next: 0, h: 0,
    load() {
        if (this.el) return;
        const v = this.el = document.createElement('video'); v.className = 'lb-film'; v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.poster = 'img/lastride-loop.jpg'; v.src = 'img/lastride-loop.mp4';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
        document.getElementById('lobbyScreen').prepend(v);
    },
    show() {
        const on = storySel && lobbyTab === 'course'; if (on) this.load();
        if (!this.el || on === this.on) return;
        this.on = on; this.h = 0; this.el.classList.toggle('on', on); if (on) { this.next = 0; hidePetBubble(); } else this.el.pause();
    },
    tick(dt) {   // 로비 매 프레임: 아래 패널에 안 가린 자리만큼만 채움. true면 3D를 안 그려도 됨
        if (!this.on || gameState !== 'LOBBY') return false;
        const want = Math.round(container.clientHeight - (appOpen ? document.getElementById('lobbySheet').offsetHeight - 20 : 0));
        const h = this.h ? this.h + (want - this.h) * Math.min(1, dt * 8) : want;
        if (Math.abs(h - this.h) > 0.3) { this.h = h; this.el.style.height = h + 'px'; }
        if (this.el.paused && performance.now() > this.next) { this.next = performance.now() + 1000; this.el.play().catch(() => {}); }   // 절전 모드로 못 틀면 첫 장면 사진만 보임
        return true;
    }
};
setTimeout(() => { new Image().src = 'img/lastride-loop.jpg'; }, 4000);   // 눌렀을 때 바로 보이게 첫 장면만 미리
// 제목 아래 한 줄: 처음이면 소개, 엔딩을 하나라도 봤으면 못 본 엔딩 힌트를 5초마다 돌아가며 (글 = lastride-hints.js)
let storyHintN = 0;
function storyLine() {
    const l = lastrideHints(window.Smash ? Smash.ends : []);
    return l.length ? `못 본 엔딩: ${l[storyHintN % l.length]}` : '내일이 오지 않는 저녁, 그에게 가는 길';
}
function storyWho() { if (storySel) lockDraw(); }
setInterval(() => { if (storySel && gameState === 'LOBBY') { storyHintN++; storyWho(); } }, 5000);
function selectStory() {
    if (storySel || pendingTheme) return;
    storyFilm.load();
    pendingTheme = 'story';   // 화면이 바뀌는 0.28초 동안엔 다른 코스·출발을 받지 않음
    lobbyFade(() => { pendingTheme = null; if (gameState !== 'LOBBY') return; storySel = true; applyTheme(); updateLobbyUI(); });
}

// ---- 잠긴 코스 (네온 출근길: 다른 코스 2개 클리어하면 열림, COURSE_INFO[k].unlock) ----
const COURSE_KEYS = ['morning', 'evening', 'night', 'gaiden'];
const courseLocked = k => !!(COURSE_INFO[k] && COURSE_INFO[k].unlock && !COURSE_INFO[k].unlock());

// ---- 무한모드 (코스를 클리어한 사람만) ----
let endlessMode = false;
const endlessUnlocked = k => COURSE_INFO[k] && COURSE_INFO[k].endlessOpen ? COURSE_INFO[k].endlessOpen() : !!(COURSE_INFO[k] && COURSE_INFO[k].endlessOnly) || (userData.best[k] || 0) >= 60;   // endlessOpen = 코스가 직접 정함   // endlessOnly = 무한모드만 있는 코스(네온 출근길)
// 클리어한 코스는 무한모드가 기본값
//  force: 접속할 때 · 코스를 바꿀 때 → 클리어했으면 무한모드로
//  아니면(결과 화면 → 로비): 이 코스를 방금 처음 클리어했을 때만 무한모드로 바꾸고, 직접 고른 모드는 유지
const endlessAuto = {};
function defaultEndless(force) {
    const k = selectedTheme;
    if (!endlessUnlocked(k)) { endlessMode = false; return; }
    if (force || !endlessAuto[k]) endlessMode = true;
    endlessAuto[k] = true;
}
function setEndless(v) {
    if (v && !endlessUnlocked(selectedTheme)) { showToast(`${COURSE_NAMES[selectedTheme]}에 도착하면 열려요`); return; }
    if (!v && COURSE_INFO[selectedTheme] && COURSE_INFO[selectedTheme].endlessOnly) { showToast(`♾️ ${COURSE_NAMES[selectedTheme]}은 무한모드만 있어요`); return; }
    if (endlessMode === v) return;
    endlessMode = v; updateLobbyUI();
    if (v) showToast('연장근무: 시간이 지나도 계속 달려요');
}
