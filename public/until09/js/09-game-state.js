/* 09-game-state.js — 게임 상태 · 출발 준비(initGame)
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   4. 게임 상태 및 핵심 로직
   ========================================== */
let gameState = 'LOBBY';
let gameTime = 0;
let score = 0;
let lastTime = performance.now();
const COUNT_STEP = 0.5;   // 숫자 하나당 0.5초 (빠른 카운트)
let countdownTimer = 0, countdownStep = -1;

// [최적화] 화면 글자는 내용이 바뀔 때만 다시 씀
const textCache = {};
function setText(id, txt) {
    if (textCache[id] === txt) return;
    textCache[id] = txt;
    const el = document.getElementById(id);
    el.textContent = txt;
}

function showCount(text, color) {
    const el = document.getElementById('countText');
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('count-pop'); void el.offsetWidth; el.classList.add('count-pop'); // 애니메이션 재시작
    document.getElementById('countdown').classList.remove('hidden');
}

function updateCountdown(realDt) {
    countdownTimer += realDt;
    if (countdownTimer < 0) return;   // 시작 전 대기 (카메라 연출·페이드 중엔 숫자 없음)
    const step = Math.floor(countdownTimer / COUNT_STEP); // 0:3, 1:2, 2:1, 3:GO
    if (step !== countdownStep) {
        countdownStep = step;
        if (step < 3) { showCount(String(3 - step), '#fff'); playBeep(false); }
        else if (step === 3) {
            finishIntro();   // 카메라 연출 마무리 (게임 시점에 정확히 맞춤)
            showCount({ evening: '퇴근', night: '출발' }[selectedTheme] || '출근', '#fff');
            setTimeout(() => { if (gameState === 'PLAYING') petSay('start', true); }, 700);
            playBeep(true);
            gameState = 'PLAYING';
            document.getElementById('controls').classList.remove('hidden');
            playMusic(selectedTheme); // 출발과 동시에 코스별 배경음악
            setTimeout(() => { if (countdownStep === 3) document.getElementById('countdown').classList.add('hidden'); }, 500);
        }
    }
}
let animationId;
let roadSpeed = 100;
let roadOffset = 0;

// 테마 설정
let tConfig;

// 플레이어 상태
let destinationMesh = null;
let successAnimTimer = 0;
let nextPopupTime = 0;

let player = {
    meshGroup: null, width: 0, length: 0,
    lane: 1, targetX: 0,
    jumpsLeft: 2, isJumping: false, jumpTimer: 0,
    isGliding: false, glideLeft: 0,   // 🛷 루돌프 눈썰매 공중 활강
    ability: '', hasShield: false,
    invincibleTimer: 0,          // [수정3] 점프와 분리된 무적 타이머
    timeScale: 1.0, skillTimer: 0,
    slowTimer: 0,                // [수정1] 감속 효과 남은 시간
    slowLeft: 0                  // 타임 컨트롤러: 남은 감속 횟수 (쿨타임 대신 판당 2회)
};
const GLIDE_MAX = 1.35;          // 🛷 점프 1회당 최대 활강 시간(초)
const GLIDE_GRAVITY = 0.22;      // 🛷 활강 중 하강 속도 배율
let jumpHeld = false;
const SLOW_DURATION = 3.0;
const SLOW_USES = 2;
let runEndless = false;          // 이번 판이 무한모드인지 (60초가 지나도 계속)
let endlessAnnounced = false;    // 60초 '지각' 알림을 이미 띄웠는지
let endlessNextBanner = 70;      // 다음 '지각 n초째' 알림 시각
const SHIELD_INVINCIBLE = 1.0;
let enemies = [];
let enemySpawnTimer = 0;

