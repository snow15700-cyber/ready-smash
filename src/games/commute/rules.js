// 🚗 09시 → 탁구 코인 규칙 (docs/dev/commute.md 6장, 사용자 확정 11/29) — 서버 supabase/51_commute_coins.sql과 같게
export const CM_COURSES = ['morning', 'evening', 'night'];   // 출근길 · 퇴근길 · 소풍길
export const CM_MODES = ['normal', 'endless'];
export const CM_CARS = ['roadster', 'suv', 'light', 'drift', 'time'];
export const CM_DAY_MAX = 1000;   // 하루(한국 날짜) 09시 코인 상한
export const CM_SLACK = 2;        // 버틴 초는 '실제로 흐른 시간 + 2초'까지만
// 2초에 1코인, 60초까지만(무한모드도) = 최대 30 · 기본 로드스터 +20%(내림, 최대 36)
export function cmCoins(secs, car) {
  const base = Math.floor(Math.min(Math.max(secs, 0), 60) / 2);
  return car === 'roadster' ? Math.floor(base * 1.2) : base;
}
