// 🎂 오픈 한 달 기념 도장판 규칙 (docs/dev/anniversary.md) — 서버 supabase/128_anniv_stamps.sql과 같은 숫자.
// ⚠️ 기간·칸·목표·보상을 바꾸면 128(새 번호 파일)과 로컬 가짜 서버(src/localServer.js localAnniv)도 같이.

export const ANNIV_START = Date.parse('2026-12-16T00:00:00+09:00');     // 12/16 0시(한국)
export const ANNIV_END = Date.parse('2026-12-26T00:00:00+09:00');       // 12/25 24시까지 도장
export const ANNIV_CLAIM_END = Date.parse('2026-12-29T00:00:00+09:00'); // 12/28 24시까지 보상 받기

// 16칸 (4×4 순서 그대로, 줄 = 쉬움 · 보통 · 보통 · 어려움). goal = 목표(진행 막대), how = 세는 법(Ⓐ 서버 기록 · Ⓑ 시작 사진 · Ⓒ 화면이 알림)
export const ANNIV_STAMPS = [
  { id: 'ai20', goal: 20, how: 'C' },      // 🍞 김제빵과 랠리 20번
  { id: 'cat_care', goal: 1, how: 'A' },   // 🐱 고양이 밥 주기·쓰다듬기
  { id: 'food', goal: 1, how: 'A' },       // 🍢 푸드트럭 음식
  { id: 'fish_sell', goal: 1, how: 'A' },  // 🐟 횟집에 팔기
  { id: 'duo', goal: 1, how: 'A' },        // 🏓 2대2 한 판
  { id: 'cheer3', goal: 3, how: 'C' },     // 👏 관전하며 응원 3번
  { id: 'wish', goal: 1, how: 'A' },       // 🎄 소원 한 번
  { id: 'like3', goal: 3, how: 'A' },      // 💗 소원 공감 3번
  { id: 'cm_ride', goal: 45, how: 'A' },   // 🚗 퇴근길·소풍길 45초 버티기(129, 처음엔 60초 완주)
  { id: 'snow5', goal: 5, how: 'B' },      // ❄️ 꽉 모은 눈덩이로 5번 맞히기(쓰러뜨림)
  { id: 'netcut', goal: 1, how: 'C' },     // 📸 사진 4장 → 네컷
  { id: 'bf_home', goal: 1, how: 'A' },    // 🐋 대어잡이 귀항
  { id: 'neon60', goal: 60, how: 'A' },    // 🌃 네온 출근길 60초
  { id: 'bf_act3', goal: 3, how: 'A' },    // 🐋 대어잡이 3막까지 들고 귀항
  { id: 'rally30', goal: 30, how: 'C' },   // 🏓 사람과 한 판에 랠리 30번
  { id: 'cat_heart', goal: 1, how: 'B' },  // 🐱 고양이 하트 한 칸 (6마리 모두 ♥5면 바로)
];
export const ANNIV_GOAL = Object.fromEntries(ANNIV_STAMPS.map((s) => [s.id, s.goal]));
// 보상 단계: 4·8·12·16칸 → 코인 + 무료 뽑기
export const ANNIV_TIERS = [
  { need: 4, coins: 500, free: 5 },
  { need: 8, coins: 1000, free: 10 },
  { need: 12, coins: 1500, free: 15 },
  { need: 16, coins: 2000, free: 20 },
];
// Ⓒ 화면이 알리는 종류 → 칸
export const ANNIV_EVENT_SID = { ai20: 'ai20', cheer: 'cheer3', netcut: 'netcut', rally30: 'rally30' };
// 푸드트럭 음식(분수 동전·망원경·행운 효과는 음식 아님)
export const ANNIV_FOODS = ['coffee', 'ade', 'bungeo', 'hotdog', 'can'];

export const annivOn = (ms) => ms >= ANNIV_START && ms < ANNIV_END;
