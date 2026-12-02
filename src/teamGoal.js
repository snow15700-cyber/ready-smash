// 🤝 다 같이 목표 (주간 협동 이벤트, accounts.md 8-2) — 규칙 (= supabase/59_team_goal.sql)
// 화면(ui/teamGoal.js·plazaBoards.js)과 로컬 가짜 서버(localServer.js)가 같이 쓴다.
// 진짜 서버에서는 주 목록이 표(pingpong_goal_weeks)에 있고, 1주차 시작 = SQL을 처음 실행한 때.

// approved: false면 달성해도 보상은 허락 뒤에(60). 가짜 서버에서 허락: localStorage 'smash-local-db'의 goalOk['2026-w1'] = true
// 가짜 서버용 주 목록 (start가 null이면 가짜 서버가 처음 부른 때로 고정 = SQL을 처음 실행한 때 흉내)
export const GOAL_WEEKS = [
  { id: '2026-w1', start: null, end: Date.parse('2026-12-07T00:00:00+09:00'), fishGoal: 100, runGoal: 200, runSecs: 10, pulls: 30, title: 'dreamteam', approved: false }, // 60: 1주차는 운영자가 허락한 뒤에 보상
];

// 1번으로 치는 09시 판: 끝까지 간(버리지 않은) 판 중 서버가 인정한 버틴 초가 runSecs 이상
export const goalRunOk = (secs, runSecs = 10) => Number(secs) >= runSecs;

// 마감 글자: 한국 시간 월요일 0시에 끝나면 '일요일 밤 12시까지'
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
export function goalDeadline(endsAt) {
  const k = new Date(Date.parse(endsAt) + 9 * 3600e3);
  if (k.getUTCHours() === 0 && k.getUTCMinutes() === 0) return `${DAYS[(k.getUTCDay() + 6) % 7]}요일 밤 12시까지`;
  return `${DAYS[k.getUTCDay()]}요일 ${k.getUTCHours()}시까지`;
}
