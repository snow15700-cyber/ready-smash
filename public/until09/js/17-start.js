/* 17-start.js — 게임 시작 (다른 파일을 다 불러온 뒤 실행)
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

// 앱 시작 시 데이터 로드 및 로비 렌더링
loadData();
if (!COURSE_KEYS.includes(userData.lastCourse) || courseLocked(userData.lastCourse)) userData.lastCourse = 'morning';
selectedTheme = userData.lastCourse; updateLobbyUI(); LiveRank.load(selectedTheme);   // 지난번에 달리던 길 그대로
applyTie();   // 이스터에그로 받은 김부장 넥타이 (착용 중이면)
RoadCars.fill();
showNotice();   // 기존 플레이어: 업데이트 안내 
// 시네마틱 로비 시작: 코스 배경 + 내 차 + 반려동물
applyTheme();
refreshLobbyCar(true);
lastTime = performance.now();
gameLoop();
try { if (STORY_IN_LIST && sessionStorage.getItem('cm-story')) { sessionStorage.removeItem('cm-story'); if (!challenge) { Story.show(true); updateLobbyUI(); } } } catch (e) {}   // 이야기를 보고 돌아왔으면 그 자리로
// 로딩 화면은 네 길을 다 준비한 뒤 31-warm.js가 닫음
Friends.start();   // 친구 목록 · 받은 초대 (02b-friends.js)
