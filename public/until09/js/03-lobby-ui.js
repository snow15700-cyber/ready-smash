/* 03-lobby-ui.js — 길 목록 · 잠긴 길 · 내 최고 기록 · 화면 다시 그리기(updateLobbyUI)
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */
let currentCarIndex = 0;
let selectedTheme = 'morning';

// 길마다: 첫 화면의 큰 제목 · 길 이름 · 시계 (끝은 없음: 부딪힐 때까지)
const COURSE_INFO = {
    morning: { title: '09시까지<br>출근하세요', front: '비 오는 출근길', startH: 8 },
    evening: { title: '18시까지<br>퇴근하세요', front: '노을 지는 퇴근길', startH: 17 },
    night:   { title: '12시까지<br>탑승하세요', front: '화창한 여행길', startH: 11 }
};
const COURSE_KEYS = ['morning', 'evening', 'night', 'gaiden'];   // gaiden = 네온 출근길 (21-gaiden.js)
const courseLocked = k => !!(COURSE_INFO[k] && COURSE_INFO[k].unlock && !COURSE_INFO[k].unlock());
// 가장 멀리 간 초. far = 이 기기의 모든 판, 나머지 둘은 서버와 맞추는 칸(best = 60초까지, endlessBest = 60초를 넘긴 것)
const myBest = k => Math.max(userData.far[k] || 0, userData.endlessBest[k] || 0, userData.best[k] || 0);
const hex6 = n => '#' + n.toString(16).padStart(6, '0');

function updateLobbyUI() {
    document.getElementById('lobbyCredit').textContent = userData.credits;
    updateNewsBadge();
    if (!userData.ownedCars.includes(CAR_DB[currentCarIndex].id)) currentCarIndex = 0;   // 잠긴 차는 고를 수 없음
    if (window.previewReady) updatePreviewCar();
    frontDraw();   // 03b-front.js
    renderLobbyPanel();
    refreshLobbyCar();
}
function renderLobbyPanel() { if (appOpen) document.getElementById('lobbyPanel').innerHTML = PANEL[lobbyTab](); }   // 차·반려동물·설정 창
